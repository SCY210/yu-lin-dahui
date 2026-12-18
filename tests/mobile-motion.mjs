// 在可控时钟下运行实际渲染循环，不需要显卡、线上账号或业务数据。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {transformSync} from 'esbuild';
const read=name=>readFileSync('public/lingchong/'+name,'utf8').replaceAll('\r\n','\n');
const motion=read('motion.js');
function part(s,start,end){
 const a=s.indexOf(start),b=s.indexOf(end,a);
 assert.ok(a>=0&&b>a,start);return s.slice(a,b);
}
for(const scene of ['desk','stage','garden','arena','raid']){
 const html=read(scene+'.html');
 assert.match(html,/<script src="motion\.js\?v=\w+"><\/script>/);
 assert.match(html,/LingMotion\.loop|motion\.loop/);
 for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(script[1]);
}
const desk=part(read('desk.html'),'  const motion = window.LingMotion;', "  toParent({ type: 'desk:ready'");
const stage=part(read('stage.html'),'const motion = window.LingMotion;', '/* ---------- hatching and growth');
const arenaHtml=read('arena.html');
const cadence=part(arenaHtml,'function arenaCadence(', 'async function loadModels()');
const arena=cadence+'\nlet gameTime=0, stopUntil=0, speed=1;const cues=[];function advanceCues(){}\n'
 +part(arenaHtml,'  const frameRate = arenaCadence(', '  P.forEach((p, i) => introFx(')+'\nkick();';
const snow=transformSync(part(readFileSync('app/christmas.tsx','utf8'),'function SnowFall(', 'return <canvas ref=')+'}',{loader:'tsx'}).code+';SnowFall({heavy:false})';
function test(scene,hz,{touch=true,reduced=false,walking=false,sleep=false,action=false}={}){
 let time=0,id=0,painted=0,callbacks=0,marks=0,observer,cleanup;
 const frames=new Map(),timers=new Map(),events=new Map();
 const handler=(name,fn)=>events.set(name,fn);
 const ctx=new Proxy({clearRect:()=>painted++,arc:()=>marks++,stroke:()=>marks++},{get:(t,k)=>t[k]??(()=>{})});
 const canvas={getContext:()=>ctx},navigator={maxTouchPoints:touch?5:0};
 const window={navigator,innerWidth:390,innerHeight:844,devicePixelRatio:3,matchMedia:q=>({matches:q.includes('coarse')?touch:reduced}),addEventListener:handler,removeEventListener:n=>events.delete(n)};
 const document={hidden:false,addEventListener:handler,removeEventListener:n=>events.delete(n)};
 const S={walk:walking?1:0,sleep},A={act:action};
 const globals={window,document,navigator,canvas,stageEl:canvas,S,A,cur:{},B:{},scene:{},camera:{},
  sleeping:()=>S.sleep,modelLoading:false,growPending:false,fruit:null,shot:null,drag:null,
  performance:{now:()=>time},renderer:{render:()=>painted++},update:()=>action,resize(){},
  requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:k=>frames.delete(k),
  setTimeout:(f,ms)=>{timers.set(++id,{f,at:time+ms});return id},clearTimeout:k=>timers.delete(k),
  ResizeObserver:class{observe(){}},IntersectionObserver:class{constructor(f){observer=on=>f([{isIntersecting:on}])}observe(){}},
  useRef:()=>({current:canvas}),useEffect:f=>{cleanup=f()}};
 runInNewContext(motion+'\n'+scene,globals);
 const step=seconds=>{
  for(let i=0;i<seconds*hz;i++){
   const next=time+1000/hz;
   for(const [k,v] of timers)if(v.at<=next){timers.delete(k);time=v.at;v.f()}
   time=next;
   const pending=[...frames.values()];frames.clear();
   for(const f of pending){callbacks++;f(time)}
   assert.ok(frames.size+timers.size<=1,'不能产生多个绘制循环');
  }
 };
 step(60);
 const stats={frames:painted,callbacks,marks,pixels:canvas.width*canvas.height};
 document.hidden=true;events.get('visibilitychange')?.();step(1);
 assert.equal(painted,stats.frames);assert.equal(frames.size+timers.size,0);
 if(observer){
  observer(false);document.hidden=false;events.get('visibilitychange')();step(1);
  assert.equal(painted,stats.frames,'画面在屏幕外时不重绘');
  S.sleep=false;observer(true);step(1);assert.ok(painted>stats.frames,'回到屏幕内恢复绘制');
  events.get('pagehide')();assert.equal(frames.size+timers.size,0);
  events.get('pageshow')();step(1);assert.ok(painted>stats.frames+1);
 }else if(!reduced){
  document.hidden=false;events.get('visibilitychange')();step(1);
  assert.ok(painted>stats.frames);cleanup();assert.equal(frames.size+timers.size,0);
 }
 return stats;
}
for(const hz of [60,120]){
 const snowStats=test(snow,hz);
 assert.equal(snowStats.pixels,390*844);
 assert.equal(snowStats.marks,snowStats.frames*18*2);
 const result={snow:snowStats.frames,desk:test(desk,hz).frames,walk:test(desk,hz,{walking:true}).frames,
  stage:test(stage,hz).frames,playing:test(stage,hz,{action:true}).frames};
 for(const [key,fps] of Object.entries({snow:20,desk:10,walk:24,stage:10,playing:30}))
  assert.ok(Math.abs(result[key]-60*fps)<=1,JSON.stringify({hz,key,result}));
 for(const scene of [stage,desk]){
  const asleep=test(scene,hz,{sleep:true});assert.equal(asleep.frames,1);assert.equal(asleep.callbacks,1);
 }
 console.log('PASS 手机前台一分钟绘制次数',hz,result);
 for(const [touch,reduced,target] of [[false,false,60],[true,false,30],[false,true,30]]){
  const active=test(arena,hz,{touch,reduced,action:true});
  assert.ok(Math.abs(active.frames-60*target)<=1,JSON.stringify({hz,touch,reduced,active}));
  const idle=test(arena,hz,{touch,reduced});
  assert.ok(Math.abs(idle.frames-(target+59*(touch?10:12)))<=2,'约一秒后待机降频');
 }
}
// 不把低频待机、重载首帧或恢复前的时间算成持续丢帧。
const rate=runInNewContext(cadence+'; arenaCadence({mobile:false,reduced:false})');
assert.equal(rate(0,0,true),60);
assert.equal(rate(0.6,0.6,true),60);
for(let i=1;i<=44;i++)assert.equal(rate(.6+i/30,1/30,true),60);
assert.equal(rate(2.11,1/30,true),30);
assert.equal(rate(3,0,false),30);
assert.equal(rate(4,1/30,false),12);
assert.equal(rate(5,1/12,true),30);
assert.equal(rate(12.12,1/30,true),60);
for(let i=1;i<=120;i++)assert.equal(rate(12.12+i/60,1/60,true),60);
assert.equal(rate(40,0,true),60);
assert.equal(rate(40.02,.02,true),60);
console.log('PASS 双宠擂台触屏、减动、桌面、待机、慢帧降档和恢复');
assert.equal(test(snow,60,{reduced:true}).frames,0);
assert.equal(test(snow,60,{touch:false}).frames,3600);
