/** 通用参数曲面。使用右手坐标系，正前方为 +Z。 */
export const {PI, sin, cos, sqrt, abs, exp, max, min, floor, round, hypot} = Math;
export const tau=2*PI, sat=x=>max(0,min(1,x)), lerp=(a,b,t)=>a+(b-a)*t;
export const pow=(x,k)=>Math.sign(x)*abs(x)**k;
export function ease(a,b,x) {const t=sat((x-a)/(b-a)); return t*t*(3-2*t);}
export const bell=(x,y,r,s=r)=>exp(-((x/r)**2+(y/s)**2));
export const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const scale=(a,t)=>a.map(v=>v*t), mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const unit=a=>scale(a,1/(hypot(...a)||1));
export const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
export const rgb=c=>Array.isArray(c)?c:[c>>16&255,c>>8&255,c&255];
export const tint=(a,b,t)=>mix(rgb(a),rgb(b),sat(t));
export function rotate([x,y,z],[pitch=0,yaw=0,roll=0]){
 const u=x*cos(roll)-y*sin(roll),v=x*sin(roll)+y*cos(roll);
 const h=v*cos(pitch)-z*sin(pitch),d=z*cos(pitch)+v*sin(pitch);
 return [u*cos(yaw)+d*sin(yaw),h,d*cos(yaw)-u*sin(yaw)];
}
export function curve(path,t){
 const n=path.length-1, a=sat(t)*n,i=min(n-1,floor(a)),u=a-i;
 const A=path[max(0,i-1)],B=path[i],C=path[i+1],D=path[min(n,i+2)];
 return B.map((p,j)=>p+.5*u*(C[j]-A[j]+u*(2*A[j]-5*p+4*C[j]-D[j]+u*(3*(p-C[j])+D[j]-A[j]))));
}
export function chain(name,segments,u) {
 const x=segments*sat(u),i=min(segments-1,floor(x)),t=x-i;
 return [[name+i,1-t],[name+(i+1),t]];
}

export class Shape {
 constructor(){
  this.bones=[];
  this.parts=new Map();
  this.bone('base',null,[0,0,0]);
 }
 bone(name,parent,p){
  if(this.bones.some(b=>b.name===name))throw Error('重复关节 '+name);
  this.bones.push({name,parent,p});
 }
 // u 沿纬线自下向上，v 绕一周。合并同材质以减少游戏里的绘制调用。
 patch(kind,bone,n,m,point,flip=false){
  if(!this.parts.has(kind))this.parts.set(kind,{kind,pos:[],colors:[],links:[],index:[],normal:[],fiber:[]});
  const g=this.parts.get(kind), start=g.links.length;
  (g.patches??=[]).push([start,g.index.length]);
  for(let i=0;i<=n;i++)for(let j=0;j<m;j++){
   const u=i/n, v=j/m, [p,c,fur=1]=point(u,v,i,j);
   const id=start+m*i+j;
   g.pos.push(...p);
   g.colors.push(...rgb(c));
   g.links.push(typeof bone==='function'?bone(u,v,i,j):[[bone,1]]);
   g.fiber.push(fur);
   g.normal.push(0,0,0);
   if(i===n)continue;
   const next=start+i*m+(j+1)%m;
   if(flip)g.index.push(id,id+m,next,next,id+m,next+m);
   else g.index.push(id,next,id+m,next,next+m,id+m);
  }
 }
 oval(kind,bone,center,radii,color,rot=[0,0,0],n=24,m=36,warp=null,fur=1){
  this.patch(kind,bone,n,m,(u,v)=>{
   const a=tau*v,b=(u-.5)*PI,r=max(.0001,cos(b));
   const w=[r*sin(a),sin(b),r*cos(a)];
   const d=warp?warp(...w):w;
   const p=add(center,rotate(radii.map((x,i)=>x*d[i]),rot));
   return [p,typeof color==='function'?color(...w,p):color,fur];
  });
 }
 // 沿中心线移动截面，在空间内平行传递朝向，避免拐弯处扭结。
 tube(kind,bone,path,n,m,section,guide=[0,0,1]){
  const points=Array.from({length:n+1},(_,i)=>path(i/n));
  let forward=guide;
  const frames=points.map((p,i)=>{
   const t=unit(sub(points[min(i+1,n)],points[max(i-1,0)]));
   const r=cross(t,forward);
   const x=unit(hypot(...r)<.001?cross(t,[0,1,0]):r);
   forward=unit(cross(x,t));
   return {x,z:forward,t,p};
  });
  this.patch(kind,bone,n,m,(u,v,i)=>{
   const {x,z,p,t}=frames[i],a=tau*v;
   const [rx,rz,c,fur=1,slide=0]=section(u,sin(a),cos(a),frames[i]);
   return [add(add(p,scale(x,rx)),add(scale(z,rz),scale(t,slide))),c,fur];
  });
 }
 line(kind,bone,path,color,width,n=24,m=8){
  this.tube(kind,bone,path,n,m,(u,x,z)=>{
   const r=typeof width==='function'?max(.0001,width(u)):width;
   return [r*x,r*z,color,0];
  });
 }
 normals(){
  for(const g of this.parts.values()){
   const q=g.pos,r=g.normal;
   for(let j=0;j<g.index.length;j+=3){
    const a=3*g.index[j],b=3*g.index[j+1],c=3*g.index[j+2];
    const x=q[b]-q[a],y=q[b+1]-q[a+1],z=q[b+2]-q[a+2];
    const u=q[c]-q[a],v=q[c+1]-q[a+1],w=q[c+2]-q[a+2];
    for(const i of [a,b,c]){r[i]+=y*w-z*v;r[i+1]+=z*u-x*w;r[i+2]+=x*v-y*u;}
   }
   for(let i=0;i<r.length;i+=3){
    if(g.kind==='Down'){
     const n=this.downNormals[Math.floor(i/36)],v=unit([r[i],r[i+1],r[i+2]]);
     const s=n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<0?-1:1;
     for(let j=0;j<3;j++)r[i+j]=s*n[j]*.93+.07*v[j];
    }
    const d=hypot(r[i],r[i+1],r[i+2]);
    if(d===0)r[i+1]=1;
    else {r[i]/=d;r[i+1]/=d;r[i+2]/=d;}
   }
  }
 }
}
