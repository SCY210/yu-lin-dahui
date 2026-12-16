/** 震苍 · 造型与骨架。Y 向上，Z 向前。所有点和轴用绑定空间坐标。 */
import {Shape,PI,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,abs,hypot} from './geometry.mjs';
export * from './geometry.mjs';
export const sides=[-1,1], gold=[0x724022,0xb16c30,0xedb960,0xffefb7], coal=[0x060610,0x161622,0x333340,0x615e69],sea=[0x030916,0x072331,0x105462,0x43adaf,0xbbfbf6];
export const at=(a,t)=>{const u=sat(t)*(a.length-1),k=min(a.length-2,Math.floor(u));return tint(a[k],a[k+1],u-k)};
export const val=(a,t)=>typeof a==='function'?a(t):a;
export const blend=(a,b,u)=>u<.001?[[a,1]]:u>.999?[[b,1]]:[[a,1-u],[b,u]];
export function frame(o,k=1,rot=[0,0,0]){
 const f=(x=0,y=0,z=0)=>add(o,scale(rotate([x,y,z],rot),k));
 f.k=k;f.vec=x=>rotate(x,rot);f.seq=p=>p.map(a=>f(...a));return f;
}
export class Hou extends Shape {
 constructor(stage,lite=false){
  super();this.stage=stage;this.kid=stage==='baby';this.high=stage==='ascend';this.lite=lite;
  const [L,Y,W,H,F,A,B]=this.kid?[.686,.749,.814,.995,.616,1.252,.754]:this.high?[1.164,1.45,1.119,.89,.915,2.088,1.12]:[1.028,1.299,1,.801,.928,1.812,1];
  Object.assign(this,{L,Y,W,H,B});
  this.seed=376125;
  this.head=frame([0,A,F],H);
  this.hip=[0,Y-.035*B,-.64*L];this.shoulder=[0,Y,.57*L];
  this.bone('Root','base',this.hip);
  this.bone('Chest','Root',this.shoulder);
  this.bone('Neck','Chest',[0,Y+.18*B,.66*L]);
  this.bone('Head','Neck',this.head(0,0,-.055));
  this.bone('Crest','Head',this.head(0,.29,.12));
  this.bone('Chin','Head',this.head(0,-.175,.126));
  for(const s of sides){
   this.bone('Ear'+s,'Head',this.head(s*.295,.146,-.03));
   this.bone('Plume'+s,'Chest',this.head(.266*s,.021,-.389));
   this.bone('Mantle'+s,'Head',this.head(.39*s,.09,-.03));
  }
  this.legs=[];
 }
 rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 patch(kind,bone,n,m,point,flip=false){
  if(this.lite&&!this.thread){n=max(3,Math.round(n*.6));m=max(5,Math.round(m*.615))}
  super.patch(kind,bone,n,m,point,flip)
 }
 tube(kind,bone,path,n,m,section,guide=[0,0,1]){
  if(this.lite){n=max(4,Math.round(n*.6));m=max(4,Math.round(m*.6))}
  this.thread=true;super.tube(kind,bone,path,n,m,section,guide);this.thread=false;
 }
 wire(kind,bone,P,w,c,n=22,m=8,guide){
  this.tube(kind,bone,typeof P==='function'?P:t=>curve(P,t),n,m,(t,x,y)=>{
   const a=max(.00008,val(w,t));return[x*a,y*a,typeof c==='function'?c(t,x,y):c,[x,t]];
  },guide)
 }
 // 有向截面。对铜饰线、角上的镶边以及毛尖使用同一局部标架。
 sweep(kind,bone,P,guide,w,h,col,n=18,m=12,opt={}){
  const pt=typeof P==='function'?P:t=>curve(P,t);
  const surface=(t,a)=>{
   const p=pt(t),dir=unit(sub(pt(sat(t+.002)),pt(sat(t-.002))));
   const g=val(guide,t),tmp=cross(dir,g),X=unit(hypot(...tmp)<.0001?cross(dir,[1,0,0]):tmp),Z=unit(cross(X,dir));
   const b=a+val(opt.twist||0,t),x=sin(b),z=cos(b);
   const v=opt.warp?opt.warp(t,x,z,a):[x,z];
   return add(p,add(scale(X,max(.00007,val(w,t))*v[0]),scale(Z,max(.00007,val(h,t))*v[1])));
  };
  this.patch(kind,bone,n,m,(t,u)=>[surface(t,tau*u),typeof col==='function'?col(t,sin(tau*u),cos(tau*u),u):col,[sin(tau*u),t]]);
  return surface;
 }
}
export const goldTone=(t,x,z)=>at(gold,.55+.23*z+.15*sin(t*9+x*3));
export function plait(g,bone,P,dir,w,h,palette=sea,options={}){
 const {tip=1,bulge=.29,twist=.26,lit=.04,reach=.86,kind='Mane',n=17,m=12,root=.42}=options;
 const shape=t=>(root+(1-root)*ease(-.02,bulge,t))*(1-ease(bulge*.68,1,t))**(.45*tip);
 const body=g.sweep(kind,bone,P,dir,t=>w*shape(t),t=>h*shape(t),
  (t,x,z,u)=>at(palette,sat(lit+.07+.47*t+.137*z+.103*sin(PI*t)+.06*cos(6*PI*u+.97*t)-.18*ease(reach,1,t))),
  n,m,{twist:t=>twist*(t-.35),warp:(t,x,z,a)=>[x,z*(1+.085*cos(6*a+t*1.7))]});
 return body;
}
