import {DurableObject} from 'cloudflare:workers';
import {loadClubStateForWrite} from './club-maintenance';
import {raw,save} from './store';
import {madridDateTime} from './time-planning';
import {appendPetLedger} from './domain/treasure-ledger';
import {petCatalog} from './domain/pet-catalog';
import {actInput,botAct,elementOf,elements,newGame,play,stopGame,type El,type Game,type Seat} from './domain/lingyuan';
import {lingyuanRulesOf,ticketsOn,useTicket,type TicketRecord} from './domain/lingyuan-tickets';

/** 灵园争霸的房间 (docs/LINGYUAN.md)：一桌一个 Durable Object，另有一个名叫 hall 的同类对象记着现在开着的桌子。
 * 进房要拿 /api/lingyuan 发的票；在房里选灵宠、房主补傀儡、开局；之后每一步都在房里算（lib/domain/lingyuan.ts），
 * 轮到的人 20 秒不动、或人不在，就由灵宠傀儡替他走。结束时按名次发灵兽币，写进宗门（只写一次，失败由闹钟重试）。
 * 房间的状态存在自己的存储里，挂起再唤醒也接得上。 */
export type PetChoice={id:string;kind:string;stage:string;name:string;el:El};
export type Member={playerId:string;name:string;pets:PetChoice[];pet?:string;/** 开局时用掉了灵园帖：这一局有奖励 */ticket?:boolean;
 /** 用掉的是哪种帖、哪天用的，房主提前结束时照原样退回；退过了记 refunded */paid?:'free'|'bought';paidDay?:string;refunded?:boolean};
type Meta={id:string;created:number;maxRounds:number};
type Room={phase:'lobby'|'playing'|'over';host:string;members:Member[];bots:number;game?:Game;
 /** 这一步的截止时间：到了就替轮到的人走 */due?:number;dueSeq?:number;absent:Record<string,number>;active:number;
 settled?:boolean;rewards?:Record<string,number>;note?:string;tries?:number;emote:Record<string,number>};
export type RoomInfo={id:string;host:string;names:string[];bots:number;phase:Room['phase'];maxRounds:number;created:number;round?:number};
export type LingyuanClientMessage={t:'pet';id:string}|{t:'bot';add:boolean}|{t:'rounds';n:number}|{t:'start'}|{t:'leave'}|{t:'act';act:unknown}|{t:'emote';i:number}|{t:'end'};
export const turnMs=20000,botMs=1100,awayMs=1500,lobbyMs=15*60000,hopMs=180;
export const roundChoices=[12,20,30];
export const emotes=['发财了','求放过','手下留情','哈哈哈','我的灵地！','天助我也'];
const botNames=['青竹傀儡','石灯傀儡','纸鹤傀儡','铜铃傀儡'];
const playerOf=(ws:WebSocket)=>String(ws.deserializeAttachment()?.playerId??'');
const secure=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const dayOf=(t:number)=>madridDateTime(t).slice(0,10);

async function readTickets(playerId:string){
 const row=await raw().prepare('SELECT payload FROM pet_lingyuan WHERE player_id=?').bind(playerId).first<{payload:string}>();
 return row?{text:row.payload,rec:JSON.parse(row.payload) as TicketRecord}:null;
}
/** 放进宗门保存的同一批语句：记录和读到的不一样就报错，整批回滚（别人刚用掉或买了帖子），调用方重读再来 */
export function ticketWrite(playerId:string,old:string|null,next:TicketRecord){
 return [raw().prepare("SELECT CASE WHEN COALESCE((SELECT payload FROM pet_lingyuan WHERE player_id=?),'')=? THEN 1 ELSE json('lingyuan-ticket-changed') END").bind(playerId,old??''),
  raw().prepare('INSERT INTO pet_lingyuan(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET payload=excluded.payload').bind(playerId,JSON.stringify(next))];
}
export const ticketRaced=(error:unknown)=>/UNIQUE constraint failed: commits|malformed JSON|lingyuan-ticket-changed/.test(String(error));
/** 按读到的内容条件写，被抢先就重读再来 */
export async function updateTickets(playerId:string,change:(r:TicketRecord)=>TicketRecord|null,day:string){
 for(let i=0;i<5;i++){
  const row=await readTickets(playerId),next=change(ticketsOn(row?.rec,day));if(!next)return null;
  const text=JSON.stringify(next);
  const r=row?await raw().prepare('UPDATE pet_lingyuan SET payload=? WHERE player_id=? AND payload=?').bind(text,playerId,row.text).run()
   :await raw().prepare('INSERT INTO pet_lingyuan(player_id,payload) VALUES(?,?) ON CONFLICT(player_id) DO NOTHING').bind(playerId,text).run();
  if((r.meta?.changes??0)>0)return next;
 }
 return null;
}

export class LingyuanRoom extends DurableObject<Cloudflare.Env>{
 constructor(ctx:DurableObjectState,env:Cloudflare.Env){super(ctx,env);ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))}
 private meta(){return this.ctx.storage.get<Meta>('meta')}
 private async room(){return this.ctx.storage.get<Room>('room')}
 private present(playerId:string,gone?:WebSocket){return this.ctx.getWebSockets().some(ws=>ws!==gone&&playerOf(ws)===playerId)}

 async fetch(req:Request){
  const url=new URL(req.url);
  if(url.pathname.startsWith('/hall/'))return this.hall(url,req);
  if(url.pathname==='/open'&&req.method==='POST'){
   const b=await req.json() as {id:string;maxRounds:number;player:Omit<Member,'pet'|'ticket'>};
   return this.ctx.blockConcurrencyWhile(async()=>{
    if(await this.meta())return new Response('taken',{status:409});
    const meta:Meta={id:b.id,created:Date.now(),maxRounds:roundChoices.includes(b.maxRounds)?b.maxRounds:20};
    const room:Room={phase:'lobby',host:b.player.playerId,members:[{...b.player,pet:b.player.pets[0]?.id}],bots:0,absent:{},active:Date.now(),emote:{}};
    await this.ctx.storage.put('meta',meta);await this.store(room,meta);
    return Response.json({token:await this.ticket(b.player.playerId)});
   });
  }
  if(url.pathname==='/ticket'&&req.method==='POST'){
   const b=await req.json() as {player:Omit<Member,'pet'|'ticket'>};
   return this.ctx.blockConcurrencyWhile(async()=>{
    const meta=await this.meta(),room=await this.room();
    if(!meta||!room)return Response.json({error:'这一桌已经散了'},{status:404});
    const seated=room.members.some(m=>m.playerId===b.player.playerId);
    if(!seated&&room.phase==='lobby'){
     if(room.members.length+room.bots>=4)return Response.json({error:'这一桌坐满了'},{status:409});
     room.members.push({...b.player,pet:b.player.pets[0]?.id});room.active=Date.now();
     await this.store(room,meta);this.send(room,meta);
    }
    // 开局后进来的不是这一桌的人：只能看
    return Response.json({token:await this.ticket(b.player.playerId),watch:!seated&&room.phase!=='lobby'});
   });
  }
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
  const meta=await this.meta(),player=meta&&await this.ctx.storage.get<string>('ticket:'+(url.searchParams.get('t')??''));
  if(!meta||!player)return new Response('no ticket',{status:403});
  const pair=new WebSocketPair();
  await this.join(pair[1],player);
  return new Response(null,{status:101,webSocket:pair[0]});
 }
 /** 带着票连上来：回到桌上（掉线回来接着自己走），或者观战 */
 async join(ws:WebSocket,player:string){
  this.ctx.acceptWebSocket(ws);ws.serializeAttachment({playerId:player});
  await this.ctx.blockConcurrencyWhile(async()=>{
   const meta=await this.meta(),room=await this.room();if(!meta||!room)return;
   delete room.absent[player];this.schedule(room);await this.store(room,meta);this.send(room,meta);
  });
 }
 private async ticket(playerId:string){
  const token=crypto.randomUUID();await this.ctx.storage.put('ticket:'+token,playerId);return token;
 }

 async webSocketMessage(ws:WebSocket,data:string|ArrayBuffer){
  if(typeof data!=='string'||data.length>2000)return;
  let msg:LingyuanClientMessage;try{msg=JSON.parse(data)}catch{return}
  const who=playerOf(ws);
  await this.ctx.blockConcurrencyWhile(async()=>{
   const meta=await this.meta(),room=await this.room();if(!meta||!room)return;
   try{
    if(msg.t==='emote'){
     const now=Date.now(),seat=room.members.some(m=>m.playerId===who);
     if(!seat||!Number.isInteger(msg.i)||!emotes[msg.i]||now-(room.emote[who]??0)<2500)return;
     room.emote[who]=now;await this.ctx.storage.put('room',room);
     const name=room.members.find(m=>m.playerId===who)!.name;
     for(const x of this.ctx.getWebSockets())try{x.send(JSON.stringify({t:'emote',playerId:who,name,text:emotes[msg.i]}))}catch{/* gone */}
     return;
    }
    if(room.phase==='lobby')await this.lobby(room,meta,who,msg);
    else if(room.phase==='playing'&&msg.t==='act'){
     const g=room.game!,seat=g.seats.findIndex(s=>s.playerId===who);
     if(seat<0)throw new Error('你不在这一桌');
     play(g,seat,actInput.parse(msg.act),secure);
     this.afterMove(room);
    }else if(room.phase==='playing'&&msg.t==='end'){
     // 房主结束这一局（2026-12-16 宗主）：按现在的身家排名次，不发奖励，开局用掉的灵园帖退回
     if(room.host!==who)throw new Error('只有房主能结束这一局');
     stopGame(room.game!);room.note='房主提前结束了这一局：不发奖励，开局用掉的灵园帖已退回';
     this.afterMove(room);
    }else return;
   }catch(error){ws.send(JSON.stringify({t:'error',message:error instanceof Error&&!/[a-z]{4}/i.test(error.message)?error.message:'操作无效'}));return}
   if((room.phase as Room['phase'])==='over'&&!room.settled)await this.settle(room,meta);
   await this.store(room,meta);this.send(room,meta);
  });
 }
 private async lobby(room:Room,meta:Meta,who:string,msg:LingyuanClientMessage){
  const me=room.members.find(m=>m.playerId===who);if(!me)throw new Error('你不在这一桌');
  const host=room.host===who;room.active=Date.now();
  if(msg.t==='pet'){if(!me.pets.some(p=>p.id===msg.id))throw new Error('只能带自己的灵宠');me.pet=msg.id}
  else if(msg.t==='bot'){
   if(!host)throw new Error('只有房主能加减傀儡');
   if(msg.add){if(room.members.length+room.bots>=4)throw new Error('坐满了');room.bots++}else room.bots=Math.max(0,room.bots-1);
  }else if(msg.t==='rounds'){if(!host)throw new Error('只有房主能改局数');if(!roundChoices.includes(msg.n))throw new Error('局数不对');meta.maxRounds=msg.n;await this.ctx.storage.put('meta',meta)}
  else if(msg.t==='leave'){
   room.members=room.members.filter(m=>m.playerId!==who);
   if(!room.members.length){room.phase='over';room.note='大家都走了，这一桌散了';room.settled=true}
   else if(host)room.host=room.members[0].playerId;
   if(room.members.length+room.bots>4)room.bots=4-room.members.length;
  }else if(msg.t==='start'){
   if(!host)throw new Error('只有房主能开局');
   if(room.members.length+room.bots<2)throw new Error('至少两位（可以加傀儡）才能开局');
   await this.begin(room,meta);
  }
 }
 /** 开局：两位以上真人时每人用掉一张灵园帖（没帖子的照样玩，只是不领奖），排座位、抽先后 */
 private async begin(room:Room,meta:Meta){
  const now=Date.now(),day=dayOf(now),ranked=room.members.length>=2;
  if(ranked)for(const m of room.members){
   let paid:Member['paid'];
   m.ticket=!!await updateTickets(m.playerId,r=>{const next=useTicket(r);paid=next&&!r.freeUsed?'free':'bought';return next},day).catch(()=>null);
   if(m.ticket){m.paid=paid;m.paidDay=day}
  }
  const kinds=petCatalog.filter(p=>p.pool==='draw');
  const seats:Omit<Seat,'cash'|'pos'|'jail'|'shield'>[]=[
   ...room.members.map(m=>{const p=m.pets.find(x=>x.id===m.pet);return {name:m.name,playerId:m.playerId,el:p?.el??elements[Math.floor(secure()*elements.length)],...(p?{pet:{kind:p.kind,stage:p.stage,name:p.name}}:{})}}),
   ...Array.from({length:room.bots},(_,i)=>{const k=kinds[Math.floor(secure()*kinds.length)];return {name:botNames[i],bot:true as const,el:elementOf(k.element),pet:{kind:k.id,stage:'adult',name:k.name}}}),
  ];
  room.game=newGame(seats,meta.maxRounds,secure);room.phase='playing';
  this.afterMove(room);
 }
 /** 一步走完：结束了就结算；否则给下一步定截止时间（傀儡和不在的人很快替走，在场的人 20 秒） */
 private afterMove(room:Room){
  const g=room.game!;
  if(g.phase==='over'){room.phase='over';room.due=undefined;return}
  this.schedule(room);
 }
 private schedule(room:Room,gone?:WebSocket){
  const g=room.game;if(room.phase!=='playing'||!g)return;
  const s=g.seats[g.turn],away=!s.playerId||!this.present(s.playerId,gone),wait=(g.last?.path.length??0)*hopMs,now=Date.now();
  const want=now+(s.bot?botMs:away?awayMs:turnMs)+wait;
  if(room.dueSeq!==g.seq||room.due===undefined){room.due=want;room.dueSeq=g.seq;return}
  // 同一步里有人进出：人走了就快点替他走；轮到的人回来了，给他最多 8 秒，反复进出也拖不了多久
  room.due=away||s.bot?Math.min(room.due,want):Math.max(room.due,Math.min(want,now+8000));
 }

 async webSocketClose(ws:WebSocket){await this.gone(ws)}
 async webSocketError(ws:WebSocket){await this.gone(ws)}
 private async gone(ws:WebSocket){
  const who=playerOf(ws);
  await this.ctx.blockConcurrencyWhile(async()=>{
   const meta=await this.meta(),room=await this.room();if(!meta||!room)return;
   if(this.present(who,ws))return;
   room.absent[who]=Date.now();this.schedule(room,ws);
   await this.store(room,meta);this.send(room,meta,ws);
  });
 }

 async alarm(){
  await this.ctx.blockConcurrencyWhile(async()=>{
   const meta=await this.meta(),room=await this.room(),now=Date.now();if(!meta||!room)return;
   if(room.phase==='lobby'&&now>=room.active+lobbyMs){room.phase='over';room.note='太久没开局，这一桌散了';room.settled=true}
   if(room.phase==='playing'&&room.due&&now>=room.due){
    const g=room.game!;
    try{play(g,g.turn,botAct(g,secure),secure)}catch{play(g,g.turn,g.phase==='roll'?{t:'roll'}:{t:'pass'},secure)}
    room.due=undefined;this.afterMove(room);
   }
   if(room.phase==='over'&&!room.settled)await this.settle(room,meta);
   await this.store(room,meta);this.send(room,meta);
  });
 }
 /** 按名次发灵兽币：只给用了灵园帖、今天还没领满的真人；宗门那边一次写完 */
 private async settle(room:Room,meta:Meta){
  const g=room.game;if(!g){room.settled=true;return}
  if(g.stopped){await this.refund(room);return}
  try{
   for(let attempt=0;attempt<5;attempt++){
    const {state:s,previous}=await loadClubStateForWrite('petLingyuan'),now=Date.now(),day=dayOf(now),rules=lingyuanRulesOf(s);
    const rewards:Record<string,number>={},statements:D1PreparedStatement[]=[];
    for(const m of room.members){
     if(!m.ticket)continue;
     const rank=g.ranking!.findIndex(i=>g.seats[i].playerId===m.playerId),amount=rules.rewards[rank]??0;
     const row=await readTickets(m.playerId),rec=ticketsOn(row?.rec,day);
     // 记账人写领奖的人自己的账号（流水的 actor 要是真账号），和别的自动奖励一样
     const payee=s.accounts.find(a=>a.playerId===m.playerId);
     if(amount<=0||rec.rewarded>=rules.rewardGames||!payee){rewards[m.playerId]=0;continue}
     appendPetLedger(s,{playerId:m.playerId,delta:amount,kind:'prize',reason:`灵园争霸第 ${rank+1} 名`,actor:payee.id,at:now,requestId:`lingyuan:${meta.id}:${m.playerId}`},'reuse-request');
     rewards[m.playerId]=amount;
     statements.push(...ticketWrite(m.playerId,row?.text??null,{...rec,rewarded:rec.rewarded+1}));
    }
    if(!Object.values(rewards).some(v=>v>0)){room.rewards=rewards;room.settled=true;return}
    try{await save(s,'lingyuan:'+meta.id,previous,statements);room.rewards=rewards;room.settled=true;return}
    catch(error){if(!ticketRaced(error))throw error}
   }
   throw new Error('busy');
  }catch{room.tries=(room.tries??0)+1;room.note='奖励正在发放，请稍候'}
 }
 /** 房主提前结束：退回开局用掉的灵园帖（今天的免费帖当天退回、过了当天就不退；买的帖子加回去），不发奖励。
  * 每人退过就记下，失败由闹钟重试，不会退两次。 */
 private async refund(room:Room){
  let failed=false;const now=Date.now(),day=dayOf(now);
  for(const m of room.members){
   if(!m.ticket||m.refunded)continue;
   const give=(r:TicketRecord):TicketRecord|null=>m.paid==='free'?(m.paidDay===r.day&&r.freeUsed?{...r,freeUsed:false}:null):{...r,bought:r.bought+1};
   try{const next=await updateTickets(m.playerId,give,day);if(next||m.paid==='free')m.refunded=true;else failed=true}catch{failed=true}
  }
  room.rewards=Object.fromEntries(room.members.map(m=>[m.playerId,0]));
  if(failed){room.tries=(room.tries??0)+1;return}
  room.settled=true;
 }
 private nextAlarm(room:Room){
  if(room.phase==='lobby')return room.active+lobbyMs;
  if(room.phase==='playing')return room.due;
  return room.settled?undefined:Date.now()+Math.min(600000,5000*2**Math.min(7,room.tries??0));
 }
 private async store(room:Room,meta:Meta){
  if(room.settled&&room.note==='奖励正在发放，请稍候')room.note=undefined;
  await this.ctx.storage.put('room',room);
  const next=this.nextAlarm(room);
  if(next===undefined)await this.ctx.storage.deleteAlarm();else await this.ctx.storage.setAlarm(next);
  await this.report(room,meta);
 }
 /** 告诉 hall 这一桌现在的样子：开局后和散了都从列表里拿掉开局的人以外不能进的桌子 */
 private async report(room:Room,meta:Meta){
  const info:RoomInfo|null=room.phase==='over'?null:{id:meta.id,host:room.members.find(m=>m.playerId===room.host)?.name??'',names:room.members.map(m=>m.name),bots:room.bots,
   phase:room.phase,maxRounds:meta.maxRounds,created:meta.created,...(room.game?{round:room.game.round}:{})};
  const key=JSON.stringify(info);if(key===await this.ctx.storage.get<string>('reported'))return;
  try{
   const ns=this.env.LINGYUAN;if(!ns)return;
   await ns.get(ns.idFromName('hall')).fetch('https://lingyuan/hall/put',{method:'POST',body:JSON.stringify({id:meta.id,info})});
   await this.ctx.storage.put('reported',key);
  }catch{/* the list catches up on the next change */}
 }
 /** 每个人看到同一桌；只有自己能看到自己的灵宠可选 */
 private send(room:Room,meta:Meta,skip?:WebSocket){
  const present=Object.fromEntries(room.members.map(m=>[m.playerId,this.present(m.playerId,skip)]));
  for(const ws of this.ctx.getWebSockets()){
   if(ws===skip)continue;
   const me=playerOf(ws),mine=room.members.find(m=>m.playerId===me);
   try{ws.send(JSON.stringify({t:'room',id:meta.id,me,host:room.host,phase:room.phase,maxRounds:meta.maxRounds,bots:room.bots,
    members:room.members.map(m=>{const p=m.pets.find(x=>x.id===m.pet);return {playerId:m.playerId,name:m.name,pet:p?{kind:p.kind,stage:p.stage,name:p.name,el:p.el}:null,present:present[m.playerId],ticket:m.ticket??null}}),
    pets:room.phase==='lobby'?mine?.pets??[]:[],pet:mine?.pet??null,watch:!mine,
    game:room.game??null,due:room.due??null,settled:!!room.settled,rewards:room.rewards??null,note:room.note??null,now:Date.now()}))}catch{/* closed meanwhile */}
  }
 }

 /** hall：开着的桌子。桌子自己报上来，散了就拿掉；太久没动静的也拿掉。 */
 private async hall(url:URL,req:Request){
  return this.ctx.blockConcurrencyWhile(async()=>{
   const rooms=(await this.ctx.storage.get<Record<string,RoomInfo&{at:number}>>('rooms'))??{},now=Date.now();
   for(const [id,r] of Object.entries(rooms))if(now-r.at>2*3600000)delete rooms[id];
   if(url.pathname==='/hall/put'&&req.method==='POST'){
    const b=await req.json() as {id:string;info:RoomInfo|null};
    if(b.info)rooms[b.id]={...b.info,at:now};else delete rooms[b.id];
    await this.ctx.storage.put('rooms',rooms);
    return new Response(null,{status:204});
   }
   return Response.json(Object.values(rooms).sort((a,b)=>b.created-a.created).slice(0,30));
  });
 }
}
