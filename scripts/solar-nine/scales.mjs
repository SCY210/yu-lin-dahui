import {PI, sin,cos,tau,abs,hypot,sat,lerp,scale,add,sub,cross,unit,mix,curve,ease,max,min,tint,grad} from './loom.mjs';

export const bodyInk=[0x130c21,0x231439,0x402465,0x7450a0];
export const river=[0x101324,0x1c2045,0x323d77,0x3d72af];
export const blaze=[0x291223,0x561530,0x982637,0xe55136];
export const glacier=[0x182446,0x33468a,0x5d88d8,0xc0eaff];
export const fire=[0x321021,0x751930,0xcc292b,0xff9831];
const choose=(a,b)=>a===1?(b?blaze:fire):b?river:glacier;

// 用弧长等距采样中心线。沿弯曲的脊柱传递局部正交标架，避免尾巴卷起时突然翻面。
export function surface(path,normal,flatten=1){
 const n=(path.length-1)*15,points=[],sums=[0];
 let length=0;
 for(let i=0;i<=n;i++){
  const p=curve(path,i/n);
  points.push(p);
  if(i)length+=hypot(...sub(p,points[i-1]).slice(0,3));
  if(i)sums.push(length);
 }
 let guide=normal;
 const frames=points.map((pos,i)=>{
  const t=unit(sub(points[min(i+1,n)],points[max(i-1,0)]).slice(0,3));
  const u=cross(t,guide);
  const x=unit(hypot(...u)<.00001?cross(t,[0,1,0]):u);
  guide=unit(cross(x,t));
  return {x,z:guide};
 });
 const section=v=>{
  const d=length*sat(v);
  let a=0,b=n;
  while(b-a>1){const j=(a+b)>>1;if(sums[j]>d)b=j;else a=j;}
  const t=sat((d-sums[a])/(sums[b]-sums[a]));
  const [u,w,k,r]=mix(points[a],points[b],t);
  const f=frames[a],to=frames[b];
  const x=unit(mix(f.x,to.x,t)),z=unit(mix(f.z,to.z,t));
  const p=[u,w,k];
  const at=(theta,extra=0)=>add(add(p,scale(x,sin(theta)*(r+extra))),scale(z,cos(theta)*(r*flatten+extra)));
  return {p,x,z,r,at};
 };
 return {section,length};
}
// 每一行鳞甲错开半格。用两道相邻的弧确定鳞片边界，整层网格连续，颈部弯折时不会张开黑缝。
function lap(a,t){
 let j=Math.floor(t),b=t-j;
 const ix=a-(j%2)*.5;
 let x=(ix-Math.floor(ix))*2-1;
 const l=abs(x);
 if(b<.41*l**1.49){x+=x<0?1:-1;b++;j--;}
 const d=abs(x),edge=.41*d**1.49,end=1+.41*(1-d)**1.49;
 const v=sat((b-edge)/(end-edge));
 return [x,v,Math.floor(a-j*.5),j];
}
export function scaledTube(g,binding,skin,opt={}){
 const {section}=skin;
 const {mode='neck',el=0,cols=10,rows=12,k=1,belly=true,main=false,turn=0}=opt;
 const c=mode==='coil'?bodyInk:mode==='torso'?bodyInk:choose(el,true);
 const coil=mode==='coil',torso=mode==='torso';
 const twin=opt.twin,kid=g.stage==='baby';
 const width=main?(kid?.702:.643):torso?.56:twin?.578:.452;
 const repeat=coil?Math.round(rows*.92):Math.round(rows*.927);
 const n=repeat*(g.detail<1?3:main||torso?9:6),m=cols*(g.detail<1?3:main||torso?7:5);
 const rings=Array.from({length:n+1},(_,i)=>section(i/n));
 g.patch('Armor',binding,n,m+1,(u,v,i,j)=>{
  // 环缝藏在背后。使用展开坐标，纹理与骨骼一起弯曲。
  const h=rings[i],phase=tau*j/m-PI,tx=phase-turn*ease(.08,.69,u);
  const a=abs(Math.atan2(sin(tx),cos(tx)));
  const w=width*(.67+.33*ease(.08,.33,u))*(1-.18*ease(.75,.966,u));
  const mask=belly?ease(w+.165,w-.11,a)*ease(main?.07:.162,main?.223:.383,u)*ease(.986,.861,u):0;
  const arc=min(1,a/w),ridge=repeat*u-(main?.647:.492)*arc**.897;
  const sy=coil?(1-u)*repeat:u*repeat,sx=j/m*cols+.061*sin(7*u);
  const [tile,vv,key,row]=lap(sx,sy);
  const wave=.5+.5*cos(tile*PI),spot=.5+.5*sin(7.826*key+1.784*row);
  const bump=wave*(.31+.69*(1-vv))*ease(0,.122,vv)*ease(1,.94,vv);
  const hi=ease(.237,.01,vv)*ease(.006,.062,vv)*wave;
  const value=.355+.169*bump+.133*spot-.091*vv+.21*hi;
  let col=grad(c,value);
  if(!coil&&!torso){
   col=tint(grad(bodyInk,value),col,ease(.221,.833,u)*(twin||main?.796:1));
   col=tint(col,grad(choose(el,false),value+.135),ease(.477,.979,u)*.96);
  }
  if(coil){
   const cap=ease(.04,.75,cos(phase));
   col=tint(col,0x725ae1,.124*cap*ease(.25,.68,u));
   col=tint(col,0xff9459,.163*ease(.41,.935,-cos(phase)));
  }
  const groove=ridge-Math.floor(ridge),edge=1-ease(.0,.32,groove);
  const ink=el&&!main&&!twin?[0x341425,0x5c2434,0x963c46,0xca6460,0xffaf7b]:
   [0x190f31,0x3d2c50,0x735284,0xa284b1,0xf1dfef];
  const brightness=.393+.238*(1-arc)+.113*edge-.08*groove;
  const glow=grad(ink,brightness+(main?(kid?.094:.091):torso?.009:twin?.057:-.029));
  col=tint(col,glow,mask*(torso?.669:main||twin?.976:.774));
  if(kid&&main&&!torso)col=tint(col,0xffc7a6,.263*mask*ease(.37,.69,u));
  const relief=lerp(.035*bump,.011+.022*edge+.031*ease(.384,0,arc),mask);
  const r=min(112*k,h.r)*relief;
  const coords=[sx/12-1,sy/96,mask,(ridge+1)/96];
  return [h.at(phase,r),col,coords];
 });
 // patch 的周向索引默认闭合。这里首尾位置相同但皮纹坐标不同，删除零面积的封口面。
 const geo=g.parts.get('Armor');
 const start=geo.index.length-n*(m+1)*6;
 const patch=geo.index.splice(start);
 for(let i=0;i<n;i++)for(let j=0;j<m*6;j++)geo.index.push(patch[i*(m+1)*6+j]);
}
