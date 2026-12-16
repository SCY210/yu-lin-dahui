import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot} from './core.mjs';
// 短毛按表面面积取样，毛流从鼻尖向颊侧散开，从胸前顺肩、脊线往后。
export function pelt(g){
 if(g.lite)return;
 g.downNormals=[];
 const mesh=g.parts.get('Coat'),id=mesh.index,head=g.head(),kid=g.kid;
 let seed=50519;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const sample=(i,list)=>list.slice(3*i,3*i+3);
 for(let i=0;i<id.length;i+=3){
  const [a,b,c]=id.slice(i,i+3);
  const p=sample(a,mesh.pos),dx=sub(sample(b,mesh.pos),p),dy=sub(sample(c,mesh.pos),p);
  const n=cross(dx,dy),area=hypot(...n)*.5;
  if(area<.0000008)continue;
  const N=unit(n),joint=mesh.links[a][0][0];
  const face=/Head|Ear|Chin/.test(joint),leg=/Fore|Hind/.test(joint),toe=joint.endsWith('Paw'),tail=joint.startsWith('Tail');
  const count=Math.floor(area*(face?756:leg?386:368)*(kid?1.153:1)*(g.lite?.073:1)+rand());
  if(!count)continue;
  for(let k=0;k<count;k++){
   let u=rand(),v=rand();if(u+v>1){u=1-u;v=1-v}
   const root=add(p,add(scale(dx,u),scale(dy,v))),[x,y,z]=root;
   const s=x<0?-1:1,dist=sub(root,head).map(a=>a/g.H);
   if(y<.057)continue;
   let flow=[.05*s,-.69,-.87],length=.063,width=.013,loft=.013;
   if(leg){
    flow=[s*.056,-1,/.Upper/.test(joint)?-.46:toe?.54:-.15];
    length=toe?.039:.069;width=toe?.009:.015;loft=toe?.009:.016;
   }else if(face){
    const [X,Y,Z]=dist;
    const cheek=abs(X)>.227&&Z>.043;
    const brow=Y>.031&&Y<.184&&Z>.218;
    if(Z>.274&&abs(Y-.013)<(kid?.075:.038)&&abs(X)>.079&&abs(X)<.267)continue;
    if(Z>.263&&Y>-.299)continue;
    flow=[s*(.22+abs(X)*2),brow?1:Y>.127?.4:Y<-.19?-.83:-.124,-.56];
    length=cheek?.086:brow?.048:.031;
    width=cheek?.015:.008;loft=cheek?.024:.009;
   }else if(tail){flow=[s,-.26,-.53];width=.014;loft=.017;length=.057}
   const T=unit(cross(cross(N,flow),N)),X=unit(cross(T,N));
   if(hypot(...X)<.01)continue;
   const skew=(rand()-.5)*.51;
   const len=length*(.628+rand()*.84),h=loft*(.421+rand()*.717),w=width*(.43+.719*rand());
   const dir=add(scale(T,len),scale(X,skew*len));
   const col=sample(a,mesh.colors),bright=.943+.371*rand();
   const links=mesh.links[a];g.downNormals.push(N);
   g.patch('Down',()=>links,2,4,(t,a)=>{
    const f=sin(tau*a+.7854),b=cos(tau*a+.7854);
    const V=add(add(root,scale(dir,t)),add(scale(N,h*(-.168+1.36*t+.198*sin(PI*t)+b*.176)),scale(X,w*f*(1-.817*t*t))));
    return [V,scale(col,bright*(.849+t*.242+.041*b)),[f,t]];
   })
  }
 }
}
