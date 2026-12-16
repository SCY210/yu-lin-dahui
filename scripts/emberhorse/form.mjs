/** 流焰马。世界坐标向前为 +Z，向上为 +Y，地面为零。
 * 三阶分别决定骨长、肩髋宽度、前后蹄错位、颈长和颅骨。 */
import {Shape,PI,tau,min,max,sin,cos,sat,tint,lerp,scale,add,sub,unit,cross,curve,ease} from '../chaoling-plush/geometry.mjs';
export * from '../chaoling-plush/geometry.mjs';
export function grad(p,t){
 const v=sat(t)*(p.length-1),i=min(p.length-2,Math.floor(v));
 return tint(p[i],p[i+1],v-i);
}
export function local(center,rx=0,ry=0,rz=0,k=1){
 const dir=([x,y,z])=>{
  const u=x*cos(rz)-y*sin(rz),v=y*cos(rz)+x*sin(rz);
  const a=v*cos(rx)-z*sin(rx),b=z*cos(rx)+v*sin(rx);
  return [u*cos(ry)+b*sin(ry),a,b*cos(ry)-u*sin(ry)];
 };
 const fn=(x=0,y=0,z=0)=>add(center,scale(dir([x,y,z]),k));
 fn.dir=dir;fn.k=k;return fn;
}
export function basis(center,x,y,n,k=1){
 const dir=([a,b,c])=>add(add(scale(x,a),scale(y,b)),scale(n,c));
 const p=(a=0,b=0,c=0)=>add(center,scale(dir([a,b,c]),k));
 p.k=k;p.dir=dir;return p;
}
export function surfaceFrame(at,x,y,reverse=false){
 const u=unit(sub(at(x+.001,y),at(x-.001,y))),v=unit(sub(at(x,y+.001),at(x,y-.001)));
 const n=scale(unit(cross(u,v)),reverse?-1:1);
 return basis(at(x,y),u,scale(unit(cross(n,u)),reverse?-1:1),n);
}
export const along=(f,p)=>p.map(([x,y,z])=>f(x,y,z));
export const gold=[0x6d2e23,0xcb7138,0xfabf62,0xffe6a3],jade=[0x082639,0x106768,0x4ac6a7,0xf2ffe5],carnelian=[0x540f27,0xac1425,0xf84b21,0xffcd6d];
export function combine(...terms){
 const pairs=new Map();
 for(const [bone,w] of terms)if(w>.00001)pairs.set(bone,(pairs.get(bone)||0)+w);
 const a=[...pairs].sort((a,b)=>b[1]-a[1]).slice(0,4);
 const sum=a.reduce((s,p)=>s+p[1],0);
 if(!sum)return [['barrel',1]];
 return a.map(([name,w])=>[name,w/sum]);
}
export function blend(a,b,t){
 return t<=.0001?[[a,1]]:t>=.9999?[[b,1]]:[[a,1-t],[b,t]];
}
export function segments(prefix,n,u){
 const a=n*sat(u),i=min(n-1,Math.floor(a));return blend(prefix+i,prefix+(i+1),a-i);
}
export class Steed extends Shape{
 constructor(stage,compact){
  super();this.stage=stage;this.compact=compact;
  this.kid=stage==='baby';this.high=stage==='ascend';
  this.rng=3584817;
  const [length,girth,leg,body,neck,poll,head,tilt,hoof]=
   this.kid?[.626,.773,.609,.733,.706,.707,.985,.838,.88]:
    this.high?[1.033,1.035,1.185,1.029,1.212,1.086,1.108,.943,1.104]:
     [.993,.978,1.112,.976,1.086,1.023,1.023,.903,1.037];
  Object.assign(this,{L:length,W:girth,leg,body,neck,H:head,tilt,hoof});
  const Y=y=>y<=.82?y*leg:.82*leg+(y-.82)*body;
  const N=y=>y<1.46?Y(y):Y(1.46)+(y-1.46)*neck;
  const Z=(z,y)=>z*lerp(length,poll,ease(1.38,1.97,y));
  this.Y=Y;this.N=N;this.Z=Z;
  this.skull=[0,N(2.039),Z(.951,2.039)];
  this.fore=local(this.skull,tilt,this.kid?.197:.107,this.kid?.022:0,head);
  this.bone('barrel','base',[0,Y(1.187),-.072*length]);
  this.bone('withers','barrel',[0,Y(1.257),.462*length]);
  this.bone('neck','withers',[0,N(1.713),Z(.633,1.713)]);
  this.bone('skull','neck',this.skull);
  this.bone('crest','skull',this.fore(0,.189,-.062));
  this.bone('top','skull',[0,this.skull[1]+.465*head,this.skull[2]]);
  this.bone('hand','barrel',[.263*girth,Y(1.081),.682*length]);
  this.legs=[];
 }
 rand(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296}
 patch(kind,bone,n,m,point,flip=false){
  if(this.compact){n=max(4,Math.round(n*.55));m=max(6,Math.round(m*.57));}
  return super.patch(kind,bone,n,m,point,flip);
 }
 tube(kind,bone,path,n,m,section,guide=[0,0,1]){
  // 与低精模型同步截面数，避免截面索引和弧线坐标脱节。
  const q=this.compact;
  if(q){n=max(5,Math.round(n*.55));m=max(6,Math.round(m*.57));}
  this.compact=false;
  try{return super.tube(kind,bone,path,n,m,section,guide)}finally{this.compact=q}
 }
}
export function wire(g,mat,bone,path,r,color,n=22,m=8,guide){
 const fn=typeof path==='function'?path:t=>curve(path,t);
 g.tube(mat,bone,fn,n,m,(t,x,y)=>{
  const w=max(.000078,typeof r==='function'?r(t):r);
  const c=typeof color==='function'?color(t,x,y):color;
  return [w*x,w*y,c,[x,t]];
 },guide);
}
export function band(g,bone,p,w,h,r,col,n=48){
 wire(g,'Gilt',bone,t=>p(w*sin(t*tau),h*cos(t*tau),0),r,col,n,8,p.dir([0,0,1]));
}
export function gem(g,bone,p,w,h,colors=jade,drop=0,n=22){
 const center=(x,y,z)=>p(x*(1-drop*y)*w,h*y,z*w*.739);
 g.patch('Stone',bone,Math.ceil(n*.75),n,(t,u)=>{
  const a=u*tau,b=(t-.5)*PI,s=max(.0005,cos(b));
  const x=s*sin(a),y=sin(b),z=s*cos(a);
  const c=grad(colors,.44-.31*y+.084*z-.104*x);
  return [center(x,y,z),tint(c,colors[3],.46*ease(.646,1,-y))];
 });
 wire(g,'Gilt',bone,t=>center(1.04*sin(t*tau),1.04*cos(t*tau),.015),w*p.k*.116,0xe69d47,n*2,8,p.dir([0,0,1]));
 g.oval('Glint',bone,center(-.256,.351,.937),scale([.148*w,.104*w,.074*w],p.k),0xffffed,[],7,10);
}
export function neckWeights(g,y){
 return y<g.N(1.80)?blend('withers','neck',ease(g.N(1.526),g.N(1.80),y)):
   blend('neck','skull',ease(g.N(1.884),g.N(2.113),y));
}
