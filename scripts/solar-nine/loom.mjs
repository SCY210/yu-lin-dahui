/** 共用的羽轴、鳞片、珠宝和关节工具。绘制时以原画的正面像素为横纵单位，Z 为朝向观察者的深度。
 * 打包前转为右手系。生成的所有形体都有独立的背面，蒙皮和材质不需要原画。 */
import {Shape,PI,tau,sin,cos,abs,min,max,hypot,sat,ease,lerp,scale,add,rgb,tint,pow,curve} from '../chaoling-plush/geometry.mjs';
export * from '../chaoling-plush/geometry.mjs';
export const G=[0x813922,0xe29a48,0xffdb88,0xfff1c1], ice=[0x162f68,0x346ab6,0x7fdaff,0xf5ffff],
 ruby=[0x6a1429,0xc52927,0xfe7233,0xffedb2],night=[0x191329,0x2d233f,0x5c476c,0x926682];
export function grad(p,t){
 if(typeof p==='number')return rgb(p);
 const x=sat(t)*(p.length-1),i=min(p.length-2,Math.floor(x));
 return tint(p[i],p[i+1],x-i);
}
export const along=(f,p)=>p.map(([x,y,z=0])=>f(x,y,z));
export const fwd=[0,0,1];
export function space(center,yaw=0,tilt=0,roll=0,k=1){
 const g=([x,y,z])=>{
  const u=x*cos(roll)-y*sin(roll),v=y*cos(roll)+x*sin(roll);
  const h=v*cos(tilt)-z*sin(tilt),d=z*cos(tilt)+v*sin(tilt);
  return [u*cos(yaw)+d*sin(yaw),h,d*cos(yaw)-u*sin(yaw)];
 };
 const fn=(x=0,y=0,z=0)=>add(center,scale(g([x,y,z]),k));
 fn.dir=g;fn.k=k;return fn;
}
export function lineWeights(name,segments,t){
 const a=sat(t)*segments,j=min(segments-1,a|0),f=a-j;
 return [[name+j,1-f],[name+(j+1),f]];
}
export function spine(g,name,parent,points,n){
 for(let i=0;i<=n;i++)g.bone(name+i,i?name+(i-1):parent,curve(points,i/n).slice(0,3));
 return t=>lineWeights(name,n,t);
}
export class Creature extends Shape {
 constructor(kind,stage,spec,detail=1){
  super();this.kind=kind;this.stage=stage;this.spec=spec;this.detail=detail;
  this.bones[0].p=[spec.cx,spec.floor,0];this.seed=1937513;
 }
 patch(kind,bone,n,m,point,flip=false){
  if(this.detail>=1||kind==='Silk'||kind==='Armor')return super.patch(kind,bone,n,m,point,flip);
  const a=Math.max(4,Math.round(n*(kind==='Glass'?.655:this.detail)));
  const b=Math.max(5,Math.round(m*(kind==='Glass'?.647:this.detail)));
  return super.patch(kind,bone,a,b,(u,v)=>point(u,v,Math.round(n*u),Math.round(m*v)),flip);
 }
 rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 finish(){
  const {cx,floor,size}=this.spec,r=size/3;
  const point=([x,y,z])=>[(x-cx)/r,(floor-y)/r,z/r];
  for(const b of this.bones)b.p=point(b.p);
  for(const m of this.parts.values()){
   const p=m.pos;
   for(let i=0;i<p.length;i+=3){
    p[i]=(p[i]-cx)/r;p[i+1]=(floor-p[i+1])/r;p[i+2]/=r;
   }
   for(let j=0;j<m.index.length;j+=3){
    const t=m.index[j];m.index[j]=m.index[j+1];m.index[j+1]=t;
   }
  }
  this.normals();
 }
}
export function wire(g,mat,bone,path,r,col,n=20,m=7){
 const line=typeof path==='function'?path:t=>curve(path,t);
 g.tube(mat,bone,line,n,m,(t,x,z)=>{
  const w=max(.035,typeof r==='function'?r(t):r);
  const color=typeof col==='function'?col(t,x,z):col;
  return [w*x,w*z,color,[x,t]];
 });
}
export function ring(g,mat,bone,p,w,h,r,col,n=88,m=8){
 wire(g,mat,bone,t=>p(w*sin(t*tau),-h*cos(t*tau),0),r,col,n,m);
}
export function jewel(g,bone,p,r,h,pal=ice,rim=true,drop=0,n=22){
 // p 是珠宝基座的局部坐标系，周缘包金，透色宝石具有弧面高光。
 const local=(x,y,z)=>p(x*(1+drop*y)*r,h*y,z*r*.76);
 g.patch('Gem',bone,Math.ceil(n*.7),n,(t,u)=>{
  const a=u*tau,b=(t-.5)*PI,s=max(.0004,cos(b));
  const x=s*sin(a),y=sin(b),z=s*cos(a);
  let color=grad(pal,.23+.49*(y*.5+.5)+.113*z-.14*x);
  color=tint(color,pal[3],.38*ease(.62,1,y)+.41*ease(.56,.96,-x));
  return [local(x,y,z),color];
 });
 if(rim)wire(g,'Gold',bone,t=>local(1.021*sin(t*tau),-1.024*cos(t*tau),.015),r*(p.k||1)*.113,0xe9a954,n*2,7);
 const q=p.k||1;
 g.oval('Shine',bone,local(-.29,-.39,.861),[.166*r*q,.119*r*q,.091*r*q],0xfffae9,[0,0,0],6,9);
}
// 沿羽轴逐截面扫出两缘薄、中脊厚的体积，根部叠色，尖端向外卷起。
export function plume(g,bone,path,width,palette,opt={}){
 const {guide=fwd,material='Silk',depth=.43,n=13,m=10,bend=0,twist=0,
   taper=.84,accent=0,soft=false}=opt;
 const pts=typeof path==='function'?path:t=>curve(path,t);
 const size=typeof width==='function'?width:t=>width*max(.00017,sin(PI*(.005+.995*t)))**taper*(1.17-.38*t);
 const R=max(5,Math.round(n*g.detail)),L=max(6,Math.round(m*g.detail));
 const variation=g.rand()*.066-.033;
 g.tube(material,bone,t=>pts(t).slice(0,3),R,L,(t,a,b)=>{
  const r=max(.031,size(t));
  const x=pow(a,.884),z=pow(b,1.26),angle=twist*(t-.4);
  const u=x*(1+.045*sin(t*9)),v=z*depth+bend*a*a;
  const tone=sat(.042+.866*t+.165*abs(x)**2-.091*abs(x)+variation);
  let color=typeof palette==='function'?palette(t,x,b):grad(palette,tone);
  color=scale(rgb(color),(.935+variation+.11*max(0,b)+.044*cos(t*5+x*4)));
  if(accent)color=tint(color,accent,ease(.825,1,abs(x))*ease(.18,.79,t)*.65);
  return [r*(u*cos(angle)-v*sin(angle)),r*(v*cos(angle)+u*sin(angle)),color,[x,t],soft?0:-r*.29*x*x];
 },guide);
}
export function band(g,bone,points,r,palette=G,guide=fwd,n=23,m=10){
 g.tube('Gold',bone,t=>curve(points,t),n,m,(t,x,z)=>{
  const w=typeof r==='function'?r(t):r;
  return [max(.04,w)*x,max(.04,w)*z,grad(palette,.38+.39*z+.093*x+.074*sin(t*8))];
 },guide);
}
export function chainLine(g,bone,path,r,count,beads=0){
 wire(g,'Gold',bone,path,t=>r*(.8+.197*sin(PI*t)),0xe49e49,count*2,5);
 if(beads)for(let i=1;i<count;i++){
  const t=i/count,p=path(t),q=r*(i%4?1.26:2.1);
  g.oval('Gold',bone,p,[q,q*.88,q],i%4?0xf9bd6c:0xffdd94,[],4,6);
 }
}
// 两个正交截面上的非圆眼眶。高光、眼线、虹膜都随眨眼骨骼闭合。
export function eye(g,bone,base,opt){
 const {side:s,x:cx,y:cy,w,h,slope=0,round=.78,palette,iris=.34,look=0,pupil=.51,baby=false}=opt;
 const at=(u,v,d=0)=>{
  const x=cx+w*u,y=cy+h*v+slope*u;
  return base(s*x,y,d);
 };
 const arch=u=>max(.0001,1-u*u)**round;
 const shape=(u,v)=>v*arch(u)*(v<0?1:.815);
 const dim=(u,v,k)=>at(u,shape(u,v),h*k);
 g.patch('Glass',bone,baby?44:34,baby?36:30,(t,q)=>{
  const u=2*t-1,v=-sin(q*tau),front=cos(q*tau);
  const z=.058+.373*max(0,front)*arch(u);
  const px=(u-look)*w/(h*iris),py=(shape(u,v)+(baby?.121:.037))/iris;
  const l=hypot(px,py);
  const a=Math.atan2(py,px);
  let col=tint(0x754153,0xffedde,.18+.78*(v*.5+.5));
  const fiber=.049*sin(24*a+2*l)+.054*sin(37*a);
  const color=grad(palette,.334+.509*(py+.324)+fiber+(baby?.073:0));
  col=tint(col,0x271529,ease(1.053,.932,l));
  col=tint(col,color,ease(.963,.839,l));
  col=tint(col,0x160d20,ease(pupil+.079,pupil-.013,hypot(px*(baby?1:1.26),py)));
  col=tint(col,0x190f20,.86*ease(-.27,-1,v));
  col=tint(col,0x170b1e,ease(baby?.889:.781,.996,abs(v)));
  if(baby)col=tint(col,palette[3],.41*ease(.35,.839,py)*ease(.982,.694,l));
  return [dim(u,v,z),col];
 },s<0);
 // 上睑外挑，眼头至眼尾是一条有厚度的弧线。
 wire(g,'Ink',bone,t=>{
  const u=lerp(-1,1.247,t);
  const y=u<.88?-arch(u):lerp(-arch(.88),-.71,(u-.88)/.367);
  return at(u,y,.067*h);
 },t=>h*.164*max(.0001,sin(PI*t))**.61,0x24101e,24,7);
 wire(g,'Ink',bone,t=>dim(t*2-1,1,.072),t=>h*.072*max(.001,sin(PI*t))**.49,0x522536,23,6);
 for(const [u,v,size] of [[look-.245*s*h/w,-.338,.175],[look+.292*s*h/w,.308,.062]]){
  const pt=dim(u,v,.441*arch(u));
  const k=opt.unit??1;
  g.oval('Shine',bone,pt,[size*h*k,size*.773*h*k,.087*h*k],0xfff9f2,[],7,10);
 }
}
