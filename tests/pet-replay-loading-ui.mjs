// 受控时钟模拟的是浏览器舞台的消息边界，战报回算和 React 播放器走真实实现。
import assert from 'node:assert/strict';
import {mock} from 'node:test';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

const outfile=resolve('.test-output/pet-replay-loading-ui.mjs');
await build({stdin:{contents:`
 export {PetBattleReplay} from './app/pet-battle';
 export {petMaxHp,fight,battleRulesVersion} from './lib/domain/pet-battle-rules';
 export {teamFight} from './lib/domain/pet-team-battle';
`,resolveDir:resolve('.')},outfile,banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},
 bundle:true,platform:'node',format:'esm',jsx:'automatic',alias:{'@':resolve('.')},
 external:['react','react/*','react-dom','react-dom/*'],loader:{'.css':'empty','.webp':'empty','.png':'empty'},logLevel:'error'});
const {PetBattleReplay,petMaxHp,fight,teamFight,battleRulesVersion:v}=await import(pathToFileURL(outfile).href);
const pet=(playerId,kind)=>{const hp=petMaxHp(kind,'adult',3);return {playerId,petId:playerId+'-'+kind,kind,name:'',stage:'adult',level:3,max:hp,hp}};
const attacker=pet('a','fire'),defender=pet('b','qing'),seed=4242;
const one=fight(attacker,defender,seed,v);
const single={id:'one',at:1,v,seed,attacker,defender,winner:one.winner,knockout:one.knockout,coins:0,attackerName:'我',defenderName:'南桥',side:0};
const attackers=[pet('a','tiger'),pet('a','water')],defenders=[defender,pet('b','qilin')];
const many=teamFight(attackers,defenders,seed,v);
const team={...single,id:'team',attacker:attackers[0],winner:many.end.winner,knockout:many.end.reason==='knockout',
 team:{attackers,defenders,ends:many.sides.map(s=>s.pets.map(p=>p.hp)),played:[[true,true],[true,true]]}};

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.location={origin:'https://club.example'};
const listeners=new Set();
globalThis.addEventListener=(name,fn)=>{if(name==='message')listeners.add(fn)};
globalThis.removeEventListener=(name,fn)=>{if(name==='message')listeners.delete(fn)};
mock.timers.enable({apis:['setTimeout']});
let ui;
const frames=[];
const mount=log=>act(()=>{
 ui=create(React.createElement(PetBattleReplay,{log,onClose(){}}),{createNodeMock(el){
  if(el.type!=='iframe')return null;
  const sent=[],frame={src:el.props.src,sent,contentWindow:{postMessage:m=>sent.push(m)}};
  frames.push(frame);return frame;
 }});
});
const unmount=()=>{act(()=>ui.unmount());assert.equal(listeners.size,0)};
const advance=ms=>act(()=>mock.timers.tick(ms));
const signal=(node,type,origin=location.origin)=>act(()=>{for(const receive of listeners)receive({origin,source:node.contentWindow,data:{type:'arena:'+type}})});
const text=n=>typeof n==='string'?n:n.children?.map(text).join('')??'';
const click=label=>act(()=>ui.root.findAllByType('button').find(n=>text(n)===label).props.onClick());
const steps=node=>node.sent.filter(m=>m.type==='arena:step');
const hasFrame=()=>ui.root.findAllByType('iframe').length===1;

try{
 // 单挑丢失整个文档时没有任何消息。等满八秒转图文，同一次重试保留倍速；旧舞台不能误触发重试。
 mount(single);const old=frames.at(-1);
 advance(7999);assert.ok(hasFrame());assert.match(text(ui.root),/正在加载/);
 advance(1);advance(500);assert.ok(!hasFrame());assert.match(text(ui.root),/图文回放/);assert.match(text(ui.root),/第 1 回合/);
 click('1 倍速');click('重试 3D');const fresh=frames.at(-1);assert.notEqual(fresh,old);
 signal(old,'ready');signal(fresh,'ready','https://other.example');advance(750);assert.equal(steps(fresh).length,0);
 signal(fresh,'ready');advance(500);assert.equal(steps(fresh).length,1);assert.match(text(ui.root),/2 倍速/);
 assert.equal(steps(old).length,0);unmount();

 // 团体未收到首发舞台的回应并非播放完毕；不要先请求最后出场的两只灵宠。
 const count=frames.length;mount(team);const first=frames.at(-1);
 advance(600);advance(1950);assert.ok(hasFrame());assert.equal(frames.length,count+1);assert.doesNotMatch(text(ui.root),/再看一遍/);
 signal(first,'ready');assert.equal(steps(first).length,1);
 // 击倒后换宠，上一帧发来的消息不能把新舞台当成已经准备好。
 for(let i=0;i<100&&frames.length===count+1;i++)advance(1800);
 const next=frames.at(-1);assert.notEqual(first.src,next.src);
 signal(first,'ready');advance(2000);assert.ok(hasFrame());assert.equal(steps(next).length,0);
 signal(next,'ready');assert.equal(steps(next).length,1);
 click('跳过');assert.ok(!hasFrame());assert.match(text(ui.root),/再看一遍/);
 click('再看一遍');advance(600);advance(7400);assert.ok(!hasFrame());assert.match(text(ui.root),/图文回放/);
 click('重试 3D');const retry=frames.at(-1);advance(600);signal(first,'ready');assert.equal(steps(retry).length,0);
 signal(retry,'ready');assert.equal(steps(retry).length,1);unmount();

 // 有明确报错无需等满八秒；真正没有 WebGL 的设备不提示无意义的重试。
 mount(single);signal(frames.at(-1),'error');assert.match(text(ui.root),/重试 3D/);
 click('重试 3D');signal(frames.at(-1),'nowebgl');advance(500);
 assert.match(text(ui.root),/设备暂不支持/);assert.doesNotMatch(text(ui.root),/重试 3D/);unmount();
 mount(single);click('跳过');advance(8500);assert.doesNotMatch(text(ui.root),/加载失败/);unmount();
 console.log('回放等待、重试、倍速、旧消息隔离与图文模式通过');
}finally{mock.timers.reset()}
