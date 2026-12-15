import {isFieldId,pickField,type FieldId} from './domain/pet-fields';
import {DurableObject} from 'cloudflare:workers';
import {loadClubState,loadClubStateForWrite} from './club-maintenance';
import {petBattleBanned} from './domain/pet-battle-ban';
import {save} from './store';
import {closePetDuel,duelRoster,settlePetDuel} from './domain/pet-duel';
import {liveDuel,duelsOf} from './domain/pet-duel-store';
import {applyDuelMove,cupRound,duelTurnMs,duelWaitingFor,forfeitDuel,startDuel,timeoutMove,type DuelFighter,type DuelMove,type DuelState} from './domain/pet-duel-rules';
import {sharedRealmLedger} from './club-view-shared';
import {realmLedger} from './domain/realm-rating';
import {countedGames} from './domain/pets';
import {battleRulesVersion} from './domain/pet-battle-rules';
import {petManualSettle} from './domain/pet-battle';
import {petAttackStatements} from './pet-attack-store';
import {manualFight,manualMoveOf,manualTurnMs,type ManualMove} from './domain/pet-manual-battle';
import {cupGameResult,cupOf,cupRules,startCupGame,type CupGameSetup} from './domain/pet-cup';

/** 灵宠约战的对战房间 (docs/PET_DUEL.md): one Durable Object per duel. Both players connect by WebSocket with a ticket from
 * /api/pet-duel; the room waits for both, lets each pick their pets, takes their moves in turn with 20 seconds for each,
 * plays the plain attack when time runs out, hands the win over when someone stays away 20 seconds, and once it is over
 * writes the result to the club (settlePetDuel) and tells both. Its state lives in its own storage, so it survives
 * hibernation between moves. */
export type DuelRoomMeta={duelId:string;players:[string,string];names:[string,string];size:number;created:number;/** 自己出招的斗法（2026-12-13）：只有出征的一方在房间里，守家一方自动出招 */battle?:true;
 /** 灵宠大赛的一局（lib/domain/pet-cup.ts）：开房就开打，一招限时 moveMs，不在房间的一方轮到时自动出招，不判离场认输；别人可以观战 */cup?:true};
/** 灵宠大赛：这一局的双方、阵容、种子和场地安排，只在房间里。 */
type CupSetup=Omit<CupGameSetup,'names'>;
/** 自己出招：开打时双方的样子和种子，只在房间里（lib/domain/pet-manual-battle.ts）。 */
type ManualSetup={battleId:string;playerId:string;attackers:DuelFighter[];defenders:DuelFighter[];seed:number;v:number;/** 斗法场地（v72） */field?:FieldId};
type Room={/** 大赛：一招限时 */moveMs?:number;/** 大赛：这一方没有灵宠，直接判负 */empty?:0|1;phase:'waiting'|'picking'|'fighting'|'over';rosters?:[DuelFighter[],DuelFighter[]];picks:[string[]|null,string[]|null];
 duel?:DuelState;deadline?:number;absent:[number|null,number|null];settled?:boolean;coins?:number;note?:string;/** failed tries to write the result: each waits longer */tries?:number;/** 自己出招：出征一方到现在的每一招 */moves?:ManualMove[]};
export type DuelClientMessage={t:'pick';pets:string[]}|{t:'move';move:DuelMove}|{t:'forfeit'};
/** The room gives up on a duel nobody started this long after it was opened. */
const openMs=5*60000;
/** 0 和 1 是两边，2 是大赛观战的人 */
const sideOf=(ws:WebSocket)=>Number(ws.deserializeAttachment()?.side) as 0|1|2;

export class PetDuelRoom extends DurableObject<Cloudflare.Env>{
 constructor(ctx:DurableObjectState,env:Cloudflare.Env){super(ctx,env);ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))}
 private async meta(){return this.ctx.storage.get<DuelRoomMeta>('meta')}
 // 守方可能在出征者第一招前就已获胜。开房和唤醒旧房间都先认终局，不能再为它补超时招式。
 private checkEnd(room:Room){
  if(room.phase==='fighting'&&room.duel?.end)this.after(room);
  return room;
 }
 private async room(){return this.checkEnd((await this.ctx.storage.get<Room>('room'))??{phase:'waiting',picks:[null,null],absent:[null,null]})}
 private present(side:0|1){return this.ctx.getWebSockets().some(ws=>sideOf(ws)===side)}

 async fetch(req:Request){
  const url=new URL(req.url);
  if(url.pathname==='/battle'&&req.method==='POST')return this.openBattle(await req.json() as ManualSetup&{names:[string,string]});
  if(url.pathname==='/cup'&&req.method==='POST')return this.openCup(await req.json() as CupGameSetup&{playerId:string});
  if((url.pathname==='/ticket'||url.pathname==='/open')&&req.method==='POST'){
   const b=await req.json() as {duelId:string;playerId?:string;players:[string,string];names:[string,string];size:number};
   let meta=await this.meta();
   if(!meta){meta={duelId:b.duelId,players:b.players,names:b.names,size:b.size,created:Date.now()};await this.ctx.storage.put('meta',meta);await this.ctx.storage.setAlarm(Date.now()+openMs)}
   // opened by the lobby: the room just starts its clock
   if(url.pathname==='/open')return new Response(null,{status:meta.duelId===b.duelId?204:409});
   if(!b.playerId)return new Response('no player',{status:400});
   if(meta.duelId!==b.duelId||!meta.players.includes(b.playerId))return new Response('not yours',{status:403});
   const token=crypto.randomUUID();await this.ctx.storage.put('ticket:'+token,b.playerId);
   return Response.json({token});
  }
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
  const meta=await this.meta(),player=meta&&await this.ctx.storage.get<string>('ticket:'+(url.searchParams.get('t')??''));
  if(!meta||!player)return new Response('no ticket',{status:403});
  const pair=new WebSocketPair();
  await this.join(pair[1],meta,player);
  return new Response(null,{status:101,webSocket:pair[0]});
 }
 /** A player's socket joins: they are back, and with both in, the duel can start. */
 async join(ws:WebSocket,meta:DuelRoomMeta,player:string){
  // 大赛观战的人（不是两边之一）：side 2，只看不动
  const index=meta.players.indexOf(player),side=(index<0?2:index) as 0|1|2;
  this.ctx.acceptWebSocket(ws);ws.serializeAttachment({side});
  await this.ctx.blockConcurrencyWhile(async()=>{
   const room=await this.room();
   if(side!==2){room.absent[side]=null;if(meta.cup)this.cupClock(room)}
   if(room.phase==='waiting'&&this.present(0)&&this.present(1))await this.begin(room);
   if(room.phase==='over'&&!room.settled)await this.settle(room,meta);
   await this.store(room);this.send(room,meta);
  });
 }

 async webSocketMessage(ws:WebSocket,data:string|ArrayBuffer){
  if(typeof data!=='string'||data.length>2000)return;
  let msg:DuelClientMessage;try{msg=JSON.parse(data)}catch{return}
  const side=sideOf(ws);if(side!==0&&side!==1)return;
  await this.ctx.blockConcurrencyWhile(async()=>{
   const room=await this.room(),meta=(await this.meta())!;
   try{
    if(meta.battle){if(room.phase==='fighting')await this.manualMove(room,msg.t==='forfeit'?{type:'forfeit'}:msg.t==='move'?manualMoveOf(msg.move):undefined)}
    else if(msg.t==='pick'&&room.phase==='picking'){
     const mine=room.rosters![side],ids=Array.isArray(msg.pets)?msg.pets.filter(x=>typeof x==='string'):[];
     if(ids.length!==meta.size||new Set(ids).size!==ids.length||!ids.every(x=>mine.some(p=>p.petId===x)))throw new Error(`要选 ${meta.size} 只不同的灵宠`);
     room.picks[side]=ids;if(room.picks[0]&&room.picks[1])await this.fight(room,meta);
    }else if(msg.t==='move'&&room.phase==='fighting'){applyDuelMove(room.duel!,side,msg.move);this.after(room,meta)}
    else if(msg.t==='forfeit'&&room.phase==='fighting'){forfeitDuel(room.duel!,side,'forfeit');this.after(room,meta)}
   }catch(error){ws.send(JSON.stringify({t:'error',message:error instanceof Error?error.message:'操作无效'}));return}
   if(room.phase==='over'&&!room.settled)await this.settle(room,meta);
   await this.store(room);this.send(room,meta);
  });
 }
 async webSocketClose(ws:WebSocket){await this.gone(ws)}
 async webSocketError(ws:WebSocket){await this.gone(ws)}
 private async gone(ws:WebSocket){
  const side=sideOf(ws);if(side!==0&&side!==1)return;
  await this.ctx.blockConcurrencyWhile(async()=>{
   const room=await this.room(),meta=await this.meta();if(!meta)return;
   if(!this.ctx.getWebSockets().some(x=>x!==ws&&sideOf(x)===side)&&room.phase!=='over'){room.absent[side]=Date.now();if(meta.cup)this.cupClock(room);await this.store(room);this.send(room,meta)}
  });
 }

 async alarm(){
  await this.ctx.blockConcurrencyWhile(async()=>{
   const room=await this.room(),meta=await this.meta(),now=Date.now();if(!meta)return;
   // 旧闹钟可能在重连或换阶段后送达。未到期时只校正下一次唤醒，不延长回合或重复写入。
   const next=this.nextAlarm(room,meta);
   if(room.phase!=='over'&&(next===undefined||next>now)){
    if(next===undefined)await this.ctx.storage.deleteAlarm();else await this.ctx.storage.setAlarm(next);
    return;
   }
   if(room.phase==='over'&&room.settled){await this.ctx.storage.deleteAlarm();return}
   if(room.phase==='waiting'&&now>=meta.created+openMs){room.phase='over';room.note='约战没有开始，已关闭'}
   if(room.phase==='picking'&&room.deadline&&now>=room.deadline){
    for(const i of [0,1] as const)room.picks[i]??=room.rosters![i].slice(0,meta.size).map(p=>p.petId);
    await this.fight(room,meta);
   }
   if(room.phase==='fighting'&&meta.battle){
    // left the room: the rest is played for them at once; out of time: this one move is picked for them
    if(room.absent[0]!==null&&now>=room.absent[0]+manualTurnMs){const setup=await this.setup();if(setup)room.duel=manualFight(setup.attackers,setup.defenders,setup.seed,setup.v,room.moves??[],true,undefined,setup.field)}
    else if(room.deadline&&now>=room.deadline)await this.manualMove(room,{type:'auto'});
    if(room.duel?.end){room.phase='over';room.deadline=undefined}
   }else if(room.phase==='fighting'&&meta.cup){
    // 大赛：到时间（或不在房间的一方轮到了）就替他出一招
    const st=room.duel!,who=duelWaitingFor(st);
    if(who!==undefined&&room.deadline&&now>=room.deadline)applyDuelMove(st,who,timeoutMove(st,who));
    this.after(room,meta);
   }else if(room.phase==='fighting'){
    const st=room.duel!;
    for(const i of [0,1] as const)if(room.absent[i]!==null&&now>=room.absent[i]!+duelTurnMs&&!st.end)forfeitDuel(st,i,'left');
    const who=duelWaitingFor(st);
    if(who!==undefined&&room.deadline&&now>=room.deadline){applyDuelMove(st,who,timeoutMove(st,who))}
    this.after(room,meta);
   }
   if(room.phase==='over'&&!room.settled)await this.settle(room,meta);
   await this.store(room);this.send(room,meta);
  });
 }

 private async setup(){return this.ctx.storage.get<ManualSetup>('battle')}
 /** 自己出招: the club has set the fight up (lib/domain/pet-battle.ts petManualStart); the first ticket opens the room
  * with both sides and the seed, and the fight is on at once. */
 private async openBattle(b:ManualSetup&{names:[string,string]}){
  return this.ctx.blockConcurrencyWhile(async()=>{
   let meta=await this.meta();
   if(!meta){
    meta={duelId:'battle:'+b.battleId,players:[b.playerId,''],names:b.names,size:b.attackers.length,created:Date.now(),battle:true};
    await this.ctx.storage.put('battle',{battleId:b.battleId,playerId:b.playerId,attackers:b.attackers,defenders:b.defenders,seed:b.seed,v:b.v,...(isFieldId(b.field)?{field:b.field}:{})} satisfies ManualSetup);
    await this.ctx.storage.put('meta',meta);
    // not in yet: counted as away until the socket joins, so a room nobody comes to is played out (alarm)
    const room:Room={phase:'fighting',picks:[null,null],absent:[Date.now(),null],moves:[],duel:manualFight(b.attackers,b.defenders,b.seed,b.v,[],false,undefined,isFieldId(b.field)?b.field:undefined),deadline:Date.now()+manualTurnMs};
    await this.store(this.checkEnd(room));
   }
   if(!meta.battle||meta.players[0]!==b.playerId)return new Response('not yours',{status:403});
   const token=crypto.randomUUID();await this.ctx.storage.put('ticket:'+token,b.playerId);
   return Response.json({token});
  });
 }
 /** 自己出招: one more move of the attacker's, played with the fight so far; one not allowed is turned down. */
 private async manualMove(room:Room,move:ManualMove|undefined){
  if(!move)throw new Error('操作无效');
  const setup=await this.setup();if(!setup)throw new Error('这场斗法不在了');
  const moves=[...(room.moves??[]),move];
  room.duel=manualFight(setup.attackers,setup.defenders,setup.seed,setup.v,moves,false,undefined,setup.field);
  room.moves=moves;this.after(room);
  if(!room.duel.end)room.deadline=Date.now()+manualTurnMs;
 }
 /** Both are in: read who may fight from the club, as it is now. */
 private async begin(room:Room){
  // the shared maintained state, read only (2026-12-12): no full read and decode of the club for each duel step
  const meta=(await this.meta())!,s=await loadClubState({incremental:true,shared:true}),now=Date.now(),d=duelsOf(s).find(x=>x.id===meta.duelId);
  if(!d||d.status!=='accepted'||!liveDuel(d,now))return;
  if(this.banBlocks(room,meta,s))return;
  // 双方进房后仍然按当前状态确认阵容，但整场只回放一次比赛历史。
  const ledger=Object.isFrozen(s)?sharedRealmLedger(s,now):realmLedger(s,now);
  const roster=(id:string)=>{const p=s.players.find(x=>x.id===id);return p?duelRoster(s,p,now,countedGames(s,ledger.byPlayer.get(id))):[]};
  room.rosters=structuredClone([roster(meta.players[0]),roster(meta.players[1])]);
  if(room.rosters.some(r=>r.length<meta.size)){room.phase='over';room.note='有一方能出战的灵宠不够了，约战取消';return}
  room.phase='picking';room.deadline=now+duelTurnMs;
 }
 private banBlocks(room:Room,meta:DuelRoomMeta,s:Awaited<ReturnType<typeof loadClubState>>){
  if(!meta.players.some(id=>petBattleBanned(s,id)))return false;
  room.phase='over';room.deadline=undefined;room.note='有一方暂时不能参加斗法，约战已关闭';return true;
 }
 private async fight(room:Room,meta:DuelRoomMeta){
  // Selection may have begun before the owner changed eligibility.
  const s=await loadClubState({incremental:true,shared:true});
  if(this.banBlocks(room,meta,s))return;
  const team=(i:0|1)=>room.picks[i]!.map(id=>room.rosters![i].find(p=>p.petId===id)!);
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  // 场地（v72）开打时才抽，选阵时谁也不知道
  const field=pickField(seed,Date.now(),s.settings.petFields);
  room.duel=startDuel([{playerId:meta.players[0],pets:team(0)},{playerId:meta.players[1],pets:team(1)}],seed,battleRulesVersion,field==='plain'?undefined:{field});
  room.phase='fighting';room.deadline=Date.now()+duelTurnMs;
 }
 /** After a move: over, or the next one has 20 seconds (大赛按这一届的限时). */
 private after(room:Room,meta?:DuelRoomMeta){
  if(room.duel!.end){room.phase='over';room.deadline=undefined}
  else if(meta?.cup)this.cupClock(room);
  else room.deadline=Date.now()+duelTurnMs;
 }
 /** 大赛：轮到的人在房间就给满一招的时间，不在就 2 秒后替他出。 */
 private cupClock(room:Room){
  const st=room.duel;if(room.phase!=='fighting'||!st||st.end)return;
  const who=duelWaitingFor(st);if(who===undefined)return;
  room.deadline=Date.now()+(room.absent[who]!==null?cupRules.awayMoveMs:room.moveMs??cupRules.moveSec*1000);
 }
 /** 灵宠大赛的一局：俱乐部那边排阵已经结束（lib/domain/pet-cup.ts cupGameSetup），第一张票开房，开房即开打。
  * 两边都还没进来时都算不在，房间会替他们出招；观战的人拿的票不是两边之一。 */
 private async openCup(b:CupGameSetup&{playerId:string}){
  return this.ctx.blockConcurrencyWhile(async()=>{
   let meta=await this.meta();
   const duelId=`cup:${b.cupId}:${b.matchId}:${b.n}`;
   if(!meta){
    meta={duelId,players:b.players,names:b.names,size:Math.max(b.teams[0].length,b.teams[1].length),created:Date.now(),cup:true};
    const setup:CupSetup={cupId:b.cupId,matchId:b.matchId,n:b.n,players:b.players,teams:b.teams,seed:b.seed,bv:b.bv,cup:b.cup,moveMs:b.moveMs};
    await this.ctx.storage.put('cup',setup);
    await this.ctx.storage.put('meta',meta);
    const room:Room={phase:'fighting',picks:[null,null],absent:[Date.now(),Date.now()],moveMs:b.moveMs};
    if(!b.teams[0].length||!b.teams[1].length){room.phase='over';room.note='有一方没有能上场的灵宠';room.empty=b.teams[0].length?0:1}
    else{room.duel=startCupGame(setup);this.cupClock(room)}
    await this.store(this.checkEnd(room));
   }
   if(!meta.cup||meta.duelId!==duelId)return new Response('not this game',{status:409});
   const token=crypto.randomUUID();await this.ctx.storage.put('ticket:'+token,b.playerId);
   return Response.json({token});
  });
 }
 /** Write the result to the club, or close the duel there when it never got to a fight; tried again by the alarm if the
  * club is busy. */
 private async settle(room:Room,meta:DuelRoomMeta){
  const note=room.note;
  try{
   // a copy of the shared state to change, the shared one as it was (lib/club-maintenance.ts loadClubStateForWrite)
   const {state:s,previous}=await loadClubStateForWrite('petDuelSettle'),now=Date.now();
   const setup=meta.battle?await this.setup():undefined;
   const cup=meta.cup?await this.ctx.storage.get<CupSetup>('cup'):undefined;
   if(cup){
    const c=cupOf(s),result=room.duel??(room.empty===undefined?undefined:(1-room.empty) as 0|1);
    if(c?.id===cup.cupId&&result!==undefined&&cupGameResult(c,cup.matchId,cup.n,result,now))await save(s,'pet-cup:'+meta.duelId,previous);
    room.coins=0;
   }else if(setup){
    const already=!!s.players.find(p=>p.id===setup.playerId)?.pets?.battles?.some(b=>b.id===setup.battleId);
    const log=petManualSettle(s,setup.playerId,setup.battleId,room.moves??[],now);
    if(log&&!already)await save(s,'pet-manual:'+setup.battleId,previous,petAttackStatements(s,previous,setup.playerId));
    room.coins=log&&log.winner===0?log.coins:0;
   }else if(room.duel){
    const log=settlePetDuel(s,meta.duelId,room.duel,now);
    if(log)await save(s,'pet-duel:'+meta.duelId,previous);
    room.coins=log?.coins??0;
   }else if(closePetDuel(s,meta.duelId,now,note??'约战已关闭'))await save(s,'pet-duel-close:'+meta.duelId,previous);
   room.settled=true;
  }catch{room.tries=(room.tries??0)+1;if(room.duel)room.note='结果正在保存，请稍候'}
 }
 // 只有正在交手时才会处理离场超时。等人和选宠期间使用各自的截止时间，
 // 否则过去的离场时间会被重复设成闹钟，房间却始终无法推进。
 private nextAlarm(room:Room,meta:DuelRoomMeta){
  if(room.phase==='waiting')return meta.created+openMs;
  if(room.phase==='picking')return room.deadline;
  if(room.phase==='over')return room.settled?undefined:Date.now()+Math.min(600000,5000*2**Math.min(7,room.tries??0));
  const times=room.deadline?[room.deadline]:[];
  if(meta.battle){
   if(room.absent[0]!==null)times.push(room.absent[0]+manualTurnMs);
  }else if(!meta.cup)for(const t of room.absent)if(t!==null)times.push(t+duelTurnMs);
  return times.length?Math.min(...times):undefined;
 }
 private async store(room:Room){
  await this.ctx.storage.put('room',room);
  const meta=await this.meta(),next=meta&&this.nextAlarm(room,meta);
  if(next===undefined)await this.ctx.storage.deleteAlarm();
  else await this.ctx.storage.setAlarm(next);
 }
 /** Each player sees the room from their side: their own pets to pick from, never the random numbers to come. */
 private send(room:Room,meta:DuelRoomMeta){
  for(const ws of this.ctx.getWebSockets()){
   const watch=sideOf(ws)===2,side=(watch?0:sideOf(ws)) as 0|1;
   // 大赛：以后要换的场地只在房间里，页面只拿到现在这块和以前的
   const cup=room.duel?.cup,shown=cup?{...cup,fields:cup.fields.slice(0,Math.min(cup.fields.length,Math.floor((cupRound(room.duel!)-1)/cup.every)+1))}:undefined;
   const duel=room.duel&&{...room.duel,rng:0,pearlSeed:undefined,...(shown?{cup:shown}:{})};
   try{ws.send(JSON.stringify({t:'room',you:side,watch,cup:!!meta.cup,moveMs:room.moveMs??null,phase:room.phase,size:meta.size,names:meta.names,present:[this.present(0),this.present(1)],
    absent:room.absent,deadline:room.deadline??null,roster:room.phase==='picking'?room.rosters?.[side]??[]:[],picked:[!!room.picks[0],!!room.picks[1]],
    duel,settled:!!room.settled,coins:room.coins??0,note:room.note??null,now:Date.now()}))}catch{/* closed meanwhile */}
  }
 }
}
