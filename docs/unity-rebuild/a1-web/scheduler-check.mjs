import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=resolve(process.env.A1_PUBLIC||'pet-refresh-dec18/run/public');
const motion=readFileSync(src+'/lingchong/motion.js','utf8');
const pct=(x,p)=>x.toSorted((a,b)=>a-b)[Math.ceil(p*x.length)-1];
function simulate(hz,target,hiddenAt=Infinity){
 const raf=new Map(),timers=new Map(),events={};let count=0,time=0;
 const painted=[], window={matchMedia:()=>({matches:false}),addEventListener:(k,fn)=>events[k]=fn};
 const document={hidden:false,addEventListener:(k,fn)=>events[k]=fn};
 vm.runInNewContext(motion,{window,document,performance:{now:()=>time},
   requestAnimationFrame:fn=>{raf.set(++count,fn);return count;},cancelAnimationFrame:i=>raf.delete(i),
   setTimeout:(fn,delay)=>{timers.set(++count,[time+delay,fn]);return count;},clearTimeout:i=>timers.delete(i)});
 let quiet=0,downshift=null;
 const kick=window.LingMotion.loop({},(now,elapsed)=>{
  painted.push(time);
  if(time<5000) return target;
  quiet+=1000*elapsed;
  if(quiet<=1000)return target;
  if(downshift===null)downshift=time;
  return 12;
 });
 kick();
 for(let i=0;i<9*hz;i++){
  const ts=i*1000/hz;
  for(const [k,[due,f]] of [...timers])if(due<=ts){timers.delete(k);time=due;f();}
  time=ts;
  if(!document.hidden&&time>=hiddenAt){document.hidden=true;events.visibilitychange();}
  const todo=[...raf.values()];raf.clear();for(const fn of todo)fn(time);
 }
 if(hiddenAt<Infinity)return {painted:painted.filter(t=>t>=hiddenAt).length,pending:raf.size+timers.size};
 const x=painted.filter(t=>t>=1000&&t<5000);const gaps=x.slice(1).map((t,i)=>t-x[i]);const y=painted.filter(t=>t>=6500);
 return {hz,target,fps:x.length/4,p95:+pct(gaps,.95).toFixed(2),idleAfterMs:+(downshift-5000).toFixed(1),idleFps:+((y.length-1)*1000/(y.at(-1)-y[0])).toFixed(2)};
}
for(const hz of [60,90,120,144])for(const target of [30,60]){
 const a=simulate(hz,target);
 assert.ok(Math.abs(a.fps-target)<=.5,JSON.stringify(a));assert.ok(Math.abs(a.idleAfterMs-1000)<=100);
 assert.deepEqual(simulate(hz,target,2500),{painted:0,pending:0});
 console.log(JSON.stringify(a));
}
