// 灵园争霸 page (app/pet-lingyuan.tsx) with a stand-in API and socket: the guide, the hall (tickets, opening a table, the
// list), the lobby (pets, bots, start), a turn (buttons only on one's own turn, buying, the 御水 step picker, choosing a plot
// after 山门), quick words and the results.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/pet-lingyuan.tsx'],outfile:'.test-output/lingyuan-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},external:['react','react/*'],loader:{'.css':'empty'}});
await build({stdin:{contents:"export {newGame,board,stopGame} from './lib/domain/lingyuan';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/lingyuan-ui-domain.mjs',bundle:true,platform:'node',format:'esm'});
const {default:PetLingyuan}=await import(pathToFileURL(resolve('.test-output/lingyuan-ui.mjs')).href);
const d=await import(pathToFileURL(resolve('.test-output/lingyuan-ui-domain.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
globalThis.document={hidden:false};globalThis.location={origin:'https://club.example'};
let queue=[];const realSet=globalThis.setTimeout;
globalThis.setTimeout=(f,ms)=>{const t={f,ms};queue.push(t);return t};globalThis.clearTimeout=t=>{queue=queue.filter(x=>x!==t)};
globalThis.setInterval=()=>0;globalThis.clearInterval=()=>{};
const flush=async()=>{for(let n=0;n<50&&queue.length;n++){const run=queue;queue=[];await act(async()=>{run.forEach(t=>t.f())})}};
const settle=()=>act(async()=>{await new Promise(r=>realSet(r,0))});
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
const buttons=r=>r.root.findAll(n=>n.type==='button');
const button=(r,label)=>buttons(r).find(b=>text(b.props.children).includes(label));
const click=async(r,label)=>{const b=button(r,label);assert.ok(b,'no button '+label);await act(async()=>{b.props.onClick()});await settle();await flush()};

const rules={ticketPrice:40,rewards:[100,50,20,10],rewardGames:2,buyPerDay:5};
let hall={me:'p1',tickets:1,freeUsed:false,boughtToday:0,rewardsLeft:2,rules,balance:120,roundChoices:[12,20,30],
 rooms:[{id:'11111111-1111-4111-8111-111111111111',host:'Fictional B',names:['Fictional B'],bots:1,phase:'lobby',maxRounds:20,created:1}]};
const posts=[];
globalThis.fetch=async(url,init)=>{
 const body=init?.body?JSON.parse(init.body):null;if(body)posts.push(body);
 const out=!body?hall:body.action==='buy'?(hall={...hall,tickets:2,balance:80,boughtToday:1}):body.action==='create'?{room:'22222222-2222-4222-8222-222222222222',token:'tk'}:body.action==='join'?{room:body.room,token:'tk'}:hall;
 return {ok:true,json:async()=>out};
};
// one fake socket per connection; the test plays the room
const sockets=[];
globalThis.WebSocket=class{constructor(url){this.url=url;this.sent=[];sockets.push(this);realSet(()=>this.onopen?.(),0)}send(m){if(m!=='ping')this.sent.push(JSON.parse(m))}close(){this.closed=true}};
const ws=()=>sockets.at(-1);
const push=async m=>{await act(async()=>{ws().onmessage({data:JSON.stringify(m)})});await settle();await flush()};

let r;await act(async()=>{r=create(React.createElement(PetLingyuan,{actor:'member1'}))});await flush();await settle();
// the guide opens once; then the hall
assert.match(text(r.toJSON()),/灵园争霸/);await click(r,'跳过');assert.equal(store.get('yulin-hint:lingyuan-intro-1:member1'),'1');
assert.match(text(r.toJSON()),/灵园帖/);assert.match(text(r.toJSON()),/Fictional B的一桌/);
await click(r,'规则');assert.match(text(r.toJSON()),/神通/);assert.match(text(r.toJSON()),/第 1 名 100/);
assert.equal(button(r,'宗主'),undefined);
await click(r,'花 40 灵兽币买 1 张');assert.equal(posts.at(-1).action,'buy');assert.match(text(r.toJSON()),/80/);

// open a table: the socket connects with the ticket and the table is remembered for a reload
await click(r,'标准开桌');
const opened=posts.find(p=>p.action==='create');assert.equal(opened.maxRounds,20);assert.equal(posts.at(-1).action,'join','the table fetches its ticket');
assert.equal(store.get('yulin-lingyuan-room:member1'),'22222222-2222-4222-8222-222222222222');
await settle();await flush();
assert.match(ws().url,/\/api\/lingyuan\/ws\?room=22222222-2222-4222-8222-222222222222&t=tk$/);
const member=(playerId,name,pet)=>({playerId,name,pet,present:true,ticket:null});
const firePet={id:'ly-pet',kind:'fire',stage:'adult',name:'小火',el:'火'},waterPet={id:'ly-w',kind:'water',stage:'adult',name:'小水',el:'水'};
const base={t:'room',id:'22222222-2222-4222-8222-222222222222',me:'p1',host:'p1',maxRounds:20,bots:0,pets:[firePet,waterPet],pet:'ly-pet',watch:false,game:null,due:null,settled:false,rewards:null,note:null,now:Date.now()};
await push({...base,phase:'lobby',members:[member('p1','Fictional A',firePet)]});
assert.match(text(r.toJSON()),/练习局/);assert.equal(button(r,'至少两位').props.disabled,true);
await click(r,'加傀儡');assert.deepEqual(ws().sent.at(-1),{t:'bot',add:true});
const picker=r.root.find(n=>n.type==='select');await act(async()=>{picker.props.onChange({target:{value:'ly-w'}})});
assert.deepEqual(ws().sent.at(-1),{t:'pet',id:'ly-w'});
await push({...base,phase:'lobby',bots:1,pet:'ly-w',members:[member('p1','Fictional A',waterPet),member('p2','Fictional B',null)]});
assert.match(text(r.toJSON()),/每人用一张灵园帖/);assert.match(text(r.toJSON()),/御水/);
await click(r,'开局');assert.deepEqual(ws().sent.at(-1),{t:'start'});

// the game: the player to move sees the buttons, the others do not
const g=d.newGame([{name:'Fictional A',playerId:'p1',el:'水',pet:{kind:'water',stage:'adult',name:'小水'}},{name:'Fictional B',playerId:'p2',el:'风'},{name:'青竹傀儡',bot:true,el:'土',pet:{kind:'fire',stage:'adult',name:'x'}}],20,()=>0);
g.seats.sort((a,b)=>(a.bot?2:a.playerId==='p1'?0:1)-(b.bot?2:b.playerId==='p1'?0:1));
const playing=(game,extra={})=>({...base,phase:'playing',bots:1,pets:[],members:[member('p1','Fictional A',waterPet),member('p2','Fictional B',null)],game,due:Date.now()+15000,...extra});
await push(playing(g));
assert.equal(r.root.findAll(n=>n.props?.role==='gridcell').length,32);
assert.ok(button(r,'掷骰子'));
await click(r,'掷骰子');assert.deepEqual(ws().sent.at(-1),{t:'act',act:{t:'roll'}});
// 御水: pick the steps
await click(r,'神通「御水」');await click(r,'4');assert.deepEqual(ws().sent.at(-1),{t:'act',act:{t:'skill',steps:4}});
// landing on a free plot: buy or pass
const g2=structuredClone(g);g2.phase='buy';g2.pending={tile:4,cost:120};g2.seats[0].pos=4;g2.last={seq:1,seat:0,dice:[1,3],path:[1,2,3,4],text:['Fictional A掷出 1+3。']};g2.seq=1;
g2.log=[{seq:1,seat:0,text:'Fictional A掷出 1+3。'},{seq:1,seat:0,text:'流云坪还没有主人，120 灵石。'}];
await push(playing(g2));
assert.match(text(r.toJSON()),/流云坪还没有主人/);
await click(r,'花 120 买下流云坪');assert.deepEqual(ws().sent.at(-1),{t:'act',act:{t:'buy'}});
// after 山门: the plots that can grow light up and a tap builds there
const g3=structuredClone(g2);g3.phase='grow';g3.pending=undefined;g3.owner[1]=0;g3.owner[2]=0;g3.seq=2;g3.last={seq:2,seat:0,path:[],text:[]};
await push(playing(g3));
const lit=r.root.findAll(n=>n.props?.role==='gridcell'&&String(n.props.className).includes('grow'));
assert.equal(lit.length,2);
await act(async()=>{lit[1].props.onClick()});assert.deepEqual(ws().sent.at(-1),{t:'act',act:{t:'build',tile:2}});
// someone else's turn: no buttons, the clock shows
const g4=structuredClone(g3);g4.phase='roll';g4.turn=1;g4.seq=3;
await push(playing(g4));
assert.equal(button(r,'掷骰子'),undefined);assert.match(text(r.toJSON()),/轮到.*Fictional B/s);assert.match(text(r.toJSON()),/\d+s/);
// quick words show over the speaker for a moment
await click(r,'求放过');assert.deepEqual(ws().sent.at(-1),{t:'emote',i:1});
await act(async()=>{ws().onmessage({data:JSON.stringify({t:'emote',playerId:'p2',name:'Fictional B',text:'哈哈哈'})})});
assert.match(text(r.root.find(n=>n.props?.className==='ly-bubble')),/哈哈哈/);
await flush();assert.equal(r.root.findAll(n=>n.props?.className==='ly-bubble').length,0,'and fades');
// 房主结束这一局：只有房主看得到，先确认再发；不是房主没有这个按钮；提前结束的结算写明不发奖励、帖子退回
const realConfirm=globalThis.confirm;globalThis.confirm=()=>true;
try{await click(r,'结束这一局');assert.deepEqual(ws().sent.at(-1),{t:'end'})}finally{globalThis.confirm=realConfirm}
await push(playing(g4,{host:'p2'}));assert.equal(button(r,'结束这一局'),undefined);
const gStop=structuredClone(g4);d.stopGame(gStop);
await push(playing(gStop,{phase:'over',settled:true,rewards:{p1:0,p2:0},due:null}));
assert.match(text(r.toJSON()),/房主提前结束了这一局/);assert.equal(button(r,'结束这一局'),undefined);
// the end: ranks and rewards, then back to the hall
const g5=structuredClone(g4);g5.phase='over';g5.ranking=[1,0,2];g5.seq=9;
await push(playing(g5,{phase:'over',settled:true,rewards:{p1:50,p2:100},members:[{...member('p1','Fictional A',waterPet),ticket:true},{...member('p2','Fictional B',null),ticket:true}]}));
const result=r.root.find(n=>n.props?.['aria-label']==='对局结束');
assert.match(text(result),/第 1 名.*Fictional B.*\+100 灵兽币/s);assert.match(text(result),/\+50 灵兽币/);assert.match(text(result),/傀儡/);
await click(r,'回大厅');
assert.equal(store.get('yulin-lingyuan-room:member1'),undefined);assert.match(text(r.toJSON()),/开一桌/);
console.log('PASS 灵园争霸页面：引导、大厅买帖开桌、选宠加傀儡开局、自己回合才有按钮、御水选步、买地、山门加盖点格子、喊话气泡、结算回大厅');
