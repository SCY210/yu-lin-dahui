import {DurableObject} from 'cloudflare:workers';
import {loadClubStateForWrite} from './club-maintenance';
import {sharedRealmLedger} from './club-view-shared';
import {countedGames} from './domain/pets';
import {realmLedger} from './domain/realm-rating';
import {save} from './store';
import {duelMatchBlock,petDuelMatch} from './domain/pet-duel';
import {duelSizes,type DuelSize} from './domain/pet-duel-rules';

/** 约战匹配大厅 (docs/PET_DUEL.md): one Durable Object for the club. Whoever looks for a duel connects by WebSocket with a
 * ticket from /api/pet-duel/match and waits here; as soon as two different members wait for the same size, the one who
 * waited longer becomes side 0, the duel is written to the club as accepted (petDuelMatch), and both are told to go to
 * its room (lib/pet-duel-room.ts). Nobody waits longer than matchWaitMs. Waiting costs nothing: the club is read only
 * when two meet. */
export const matchWaitMs=3*60000;
const ticketMs=60000;
type Seeker={playerId:string;name:string;size:DuelSize;since:number};
export type LobbyMessage={t:'waiting';size:DuelSize;since:number;waiting:Record<DuelSize,number>;now:number}|{t:'matched';duelId:string}|{t:'timeout'}|{t:'replaced'}|{t:'error';message:string};
const seekerOf=(ws:WebSocket)=>ws.deserializeAttachment() as Seeker|null;
const say=(ws:WebSocket,m:LobbyMessage)=>{try{ws.send(JSON.stringify(m))}catch{/* gone */}};

export class PetDuelLobby extends DurableObject<Cloudflare.Env>{
 constructor(ctx:DurableObjectState,env:Cloudflare.Env){super(ctx,env);ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))}
 /** Sockets this object closed itself; they may still be listed until the close completes. */
 private closed=new WeakSet<WebSocket>();
 private bye(ws:WebSocket,m:LobbyMessage,code=1000){say(ws,m);this.closed.add(ws);try{ws.close(code,m.t)}catch{/* gone */}}
 /** Those still waiting, longest first. */
 private seekers(){
  return this.ctx.getWebSockets().filter(ws=>!this.closed.has(ws)&&ws.readyState!==2&&ws.readyState!==3).map(ws=>({ws,s:seekerOf(ws)})).filter((x):x is {ws:WebSocket;s:Seeker}=>!!x.s).sort((a,b)=>a.s.since-b.s.since);
 }
 waiting():Record<DuelSize,number>{
  const out={1:0,2:0,3:0} as Record<DuelSize,number>;for(const {s} of this.seekers())out[s.size]++;return out;
 }

 async fetch(req:Request){
  const url=new URL(req.url),now=Date.now();
  if(url.pathname==='/ticket'&&req.method==='POST'){
   const b=await req.json() as Omit<Seeker,'since'>;
   const token=crypto.randomUUID();await this.ctx.storage.put('ticket:'+token,{...b,at:now});
   return Response.json({token});
  }
  if(url.pathname==='/count')return Response.json({waiting:this.waiting()});
  // 出征 asks whether its target is looking for a duel (lib/pet-duel-seeking.ts): nobody may attack them meanwhile
  if(url.pathname==='/seeking'&&req.method==='POST'){const {playerId}=await req.json() as {playerId?:string};return Response.json({seeking:!!playerId&&this.seekers().some(x=>x.s.playerId===playerId)})}
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
  const key='ticket:'+(url.searchParams.get('t')??''),ticket=await this.ctx.storage.get<Omit<Seeker,'since'>&{at:number}>(key);
  if(!ticket||now-ticket.at>ticketMs)return new Response('no ticket',{status:403});
  await this.ctx.storage.delete(key);
  const pair=new WebSocketPair();
  await this.join(pair[1],ticket);
  return new Response(null,{status:101,webSocket:pair[0]});
 }
 /** Someone starts looking: an older search of theirs (another tab) gives way, then maybe they meet someone. */
 async join(ws:WebSocket,t:Omit<Seeker,'since'>){
  for(const old of this.seekers())if(old.s.playerId===t.playerId)this.bye(old.ws,{t:'replaced'},4000)
  this.ctx.acceptWebSocket(ws);ws.serializeAttachment({playerId:t.playerId,name:t.name,size:t.size,since:Date.now()} satisfies Seeker);
  await this.ctx.blockConcurrencyWhile(()=>this.tick());
 }
 async webSocketMessage(ws:WebSocket,data:string|ArrayBuffer){if(data==='cancel'){this.closed.add(ws);ws.close(1000,'cancel');await this.ctx.blockConcurrencyWhile(()=>this.tick())}}
 async webSocketClose(){await this.ctx.blockConcurrencyWhile(()=>this.tick())}
 async webSocketError(){await this.ctx.blockConcurrencyWhile(()=>this.tick())}
 async alarm(){await this.ctx.blockConcurrencyWhile(()=>this.tick())}

 /** Send off whoever waited too long, pair whoever can be paired, tell the rest how things stand, and wake up again for
 * the next one to time out (or soon, to try a pair again that the club was too busy for). */
 private async tick(){
  const now=Date.now();let retry=false;
  for(const {ws,s} of this.seekers())if(now>=s.since+matchWaitMs)this.bye(ws,{t:'timeout'})
  for(const size of duelSizes){
   for(;;){
    const all=this.seekers().filter(x=>x.s.size===size),a=all[0],b=all.find(x=>x.s.playerId!==a?.s.playerId);
    if(!a||!b)break;
    const met=await this.meet(a,b,size);
    if(met==='busy'){retry=true;break}
   }
  }
  const waiting=this.waiting();
  for(const {ws,s} of this.seekers())say(ws,{t:'waiting',size:s.size,since:s.since,waiting,now});
  const next=this.seekers().map(x=>x.s.since+matchWaitMs);if(retry)next.push(now+3000);
  if(next.length)await this.ctx.storage.setAlarm(Math.min(...next));else await this.ctx.storage.deleteAlarm();
 }
 /** Two meet: the duel goes into the club's records, then both go to its room. Whoever may no longer duel (a sortie
 * used up elsewhere, a pet hurt meanwhile) is told why and leaves; the other keeps waiting. */
 private async meet(a:{ws:WebSocket;s:Seeker},b:{ws:WebSocket;s:Seeker},size:DuelSize):Promise<'met'|'dropped'|'busy'>{
  // a copy of the shared state to change, the shared one as it was (lib/club-maintenance.ts loadClubStateForWrite)
  let s,previous;
  try{({state:s,previous}=await loadClubStateForWrite('petDuelMatch'))}catch{return 'busy'}
  const now=Date.now(),history=Object.isFrozen(previous)?sharedRealmLedger(previous,now):realmLedger(s,now);
  let dropped=false;
  for(const x of [a,b]){const why=duelMatchBlock(s,s.players.find(p=>p.id===x.s.playerId),size,now,countedGames(s,history.byPlayer.get(x.s.playerId)));if(why){this.bye(x.ws,{t:'error',message:why});dropped=true}}
  if(dropped)return 'dropped';
  const id=crypto.randomUUID();
  try{petDuelMatch(s,a.s.playerId,b.s.playerId,size,id,now,history);await save(s,'pet-duel-match:'+id,previous)}catch{return 'busy'}
  // open the room now: its clock runs even if neither comes in, and then it closes the duel (lib/pet-duel-room.ts)
  const rooms=this.env.PET_DUEL,names=[a,b].map(x=>s.players.find(p=>p.id===x.s.playerId)?.name??'');
  if(rooms)try{await rooms.get(rooms.idFromName(id)).fetch('https://pet-duel/open',{method:'POST',body:JSON.stringify({duelId:id,players:[a.s.playerId,b.s.playerId],names,size})})}catch{/* entering opens it too */}
  for(const x of [a,b])this.bye(x.ws,{t:'matched',duelId:id})
  return 'met';
 }
}
