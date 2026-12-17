import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
// 从枕骨到尾尖。脊柱分两条关节链，胸椎为双翼受力中心。
// 胸椎、颈弧、双 S 和尾端沿原画主线布置。成年收翼时颈与腰相应拉长。
const great=[
 [.249,3.319,.462,.137],[.063,3.253,.239,.159],[-.045,3.071,.099,.156],[-.011,2.822,.062,.167],[.212,2.656,.076,.209],
 [.451,2.486,.112,.281],[.4,2.248,.242,.303],[.057,2.073,.28,.238],[-.49,2.063,.228,.199],[-.981,1.967,.107,.173],
 [-1.183,1.683,-.073,.165],[-1.01,1.366,-.192,.153],[-.534,1.268,-.253,.147],[.059,1.366,-.208,.14],[.688,1.58,-.122,.132],
 [1.124,1.477,-.024,.121],[1.312,1.095,.071,.104],[1.166,.831,.128,.088],[.802,.665,.159,.079],[.349,.59,.19,.068],[-.168,.526,.234,.053],[-.525,.37,.242,.018]];
const small=[
 [.071,1.315,.264,.17],[.05,1.214,.164,.171],[.039,1.069,.121,.155],[.043,.934,.131,.172],[.071,.821,.166,.206],
 [.067,.688,.159,.231],[.003,.545,.096,.261],[-.12,.443,-.086,.278],[-.266,.385,-.227,.253],[-.409,.346,-.266,.216],
 [-.55,.309,-.237,.186],[-.628,.259,-.11,.156],[-.681,.19,.021,.141],[-.698,.141,.161,.123],[-.656,.109,.339,.115],
 [-.579,.092,.535,.102],[-.448,.079,.715,.088],[-.247,.071,.848,.074],[-.072,.081,.909,.067],[.084,.081,1.003,.054],[.196,.085,1.048,.042],[.238,.074,1.126,.016]];
export function frameBody(g){
 const {kid,high,k,H}=g;
 const nodes=kid?small.map(([x,y,z,r],i)=>[x,y-.12*ease(8,3,i),z,r*(1-.186*ease(11,15,i))]):great.map(([x,y,z,r],i)=>[k*x*(high?1:.926),k*(y*(high?1:1.074)+.139*ease(13,2,i)+.064*ease(15,9,i)),(z+.122*ease(4,7,i)-.466*ease(7.5,11,i)+.648*ease(13,17,i)-.156*ease(18,21,i))*k,r*k*(high?1:1.024)]);
 g.nodes=nodes;g.bone('Root','base',nodes[5].slice(0,3));
 for(let i=5;i>=0;i--)g.bone('S'+i,i===5?'Root':'S'+(i+1),nodes[i].slice(0,3));
 for(let i=6;i<nodes.length;i++)g.bone('S'+i,'S'+(i-1),nodes[i].slice(0,3));
 g.bone('Head','S0',nodes[0].slice(0,3));
 g.head=frame(nodes[0].slice(0,3),H);
 g.bone('Jaw','Head',g.head(0,-.116,.038));g.bone('Crest','Head',g.head(0,.179,-.04));
 for(const d of sides){
  g.bone('Ear'+d,'Head',g.head(d*.189,.06,-.082));
  g.bone('Silk'+d,'Head',g.head(d*.234,.063,-.117))
 }
 const N=nodes.length-1,C=t=>curve(nodes,t/N).slice(0,3);
 g.C=C;
 const frames=[],steps=N*80;let total=0,last=C(0),lastSide=null;
 for(let j=0;j<=steps;j++){
  const t=j/80,p=C(t),T=unit(sub(C(t+.001),C(t-.001)));
  let guide=kid?[.277,-.84*ease(2,7,t),1-.81*ease(4,8,t)]:[.097,-.746*ease(5,8,t),1];
  if(!kid&&t>7)guide=[0,-.72+.57*bell(t-10,0,1.9)+.48*bell(t-16,0,1.7),1];
  let X=unit(cross(T,guide));
  if(lastSide&&X.reduce((a,b,i)=>a+b*lastSide[i],0)<0)X=scale(X,-1);
  lastSide=X;
  const Z=unit(cross(X,T)),r=curve(nodes,t/N)[3];
  total+=hypot(...sub(p,last));last=p;
  frames.push({p,X,Z,T,r,total})
 }
 const F=t=>{
  const u=sat(t/N)*steps,i=min(steps-1,floor(u)),a=frames[i],b=frames[i+1],v=u-i;
  return {p:mix(a.p,b.p,v),X:mix(a.X,b.X,v),Z:mix(a.Z,b.Z,v),T:mix(a.T,b.T,v),r:lerp(a.r,b.r,v)}
 };
 const roll=t=>kid?-.233:(-.715-.091*ease(2,4.3,t)+.356*ease(5.5,8,t)+.802*ease(9.49,11,t)+.016*ease(11.4,12.83,t)-.881*ease(16.29,17.74,t));
 const surf=(t,a,off=0)=>{a+=roll(t);
  const {p,X,Z,r}=F(t);return add(p,add(scale(X,(r+off)*sin(a)),scale(Z,(r+off)*cos(a))));
 };
 g.F=F;g.surf=surf;g.skin=t=>chain('S',N,t/N).filter(v=>v[1]>.0001);
 const tt=dist=>{
  let i=0,k=steps;
  while(k>i+1){const j=(i+k)>>1;if(frames[j].total<dist)i=j;else k=j}
  return sat((i+(dist-frames[i].total)/(frames[k].total-frames[i].total))/steps)*N
 };
 g.patch('Jade',t=>g.skin(t*N),232,46,(t,v)=>{
  const a=v*tau,n=cos(a),under=ease(.808,.872,n),s=.367+.168*sin(a*3+12*t)+.104*cos(a*6);
  return [surf(N*t,a),tint(at(jade,s),0x89765a,under)]
 });
 // 各片鳞在同一套脊椎权重上，相邻行错半鳞，腹甲用连续白色横节。
 let row=0;
 for(let start=.018;start<total-.009;){
  const u=tt(start),R=F(u).r,h=max(kid?.042:.052,R*(kid?.319:.367)),count=g.lite?11:16;
  if(u>20.84)break;
  const arc=(tau-1.231)/count;
  for(let i=0;i<count;i++){
   const a=.616+(i+.5+(row%2?.164:-.164))*arc;
   const shade=(g.rand()-.392)*.224;
   const map=(v,x)=>tt(start+h*(v*(1.281-.418*abs(x)**1.73)-.197*x*x));
   const width=v=>arc*.593*(1-.18*v*v);
   const P=(v,x,z)=>surf(map(v,x),a+x*width(v),R*(.008+.034*v*v+.014*(1-x*x)+.009*z));
   g.patch('Scale',(v,q)=>g.skin(map(v,sin(q*tau))),g.lite?5:6,10,(v,q)=>{
    const x=sin(q*tau),z=cos(q*tau);
    let col=at(jade,.223+.311*v+.073*z+shade-.103*x*x);
    if(v>.983)col=tint(col,at(brass,.487+.22*z),high?.747:.361);
    return [P(v,x,z),col];
   });
   if(!g.lite&&(high||i%4===0))g.wire('Gold',f=>g.skin(map(1,2*f-1)),f=>P(1,2*f-1,.37),f=>R*(.005+.0053*sin(PI*f)),goldTone,6,4)
  }
  const belly=(v,x)=>tt(start+h*(v*1.226-.437*x*x));
  g.patch('Ivory',(v,q)=>g.skin(belly(v,sin(tau*q))),7,24,(v,q)=>{
   const x=sin(tau*q),z=cos(tau*q);
   return [surf(belly(v,x),x*.704,R*(.036+.038*v+.021*z)),at([0x9d8870,0xded7c7,0xf5f2e7,0xfffcf5],.208+.598*v+.16*z-.133*x*x)]
  });
  for(const d of sides)g.wire('Gold',v=>g.skin(belly(v,d)),v=>surf(belly(v,d),d*.699,R*(.06+.016*v)),R*.0175,goldTone,7,5);
  start+=h;row++
 }
}
export function ridge(g){
 const {C,F,kid,high,surf,skin}=g;
 for(let j=0;j<(kid?0:47);j++){
  const t=1.43+j*(kid?.753:.365),{T,Z,X,r}=F(t),L=(kid?.17:high?.32:.256)*(.7+.5*g.rand());
  const D=scale(Z,-1);
  const a=PI+(g.rand()-.5)*.443;
  const pt=(dt,h,x)=>add(surf(t+dt,a,h),scale(X,x));
  const P=[pt(0,-.086,0),pt(.14,.016,0),pt(.31,L*.307,.032),pt(.579,L*.31,-.023),pt(.888,L*.464,.012)];
  wisp(g,u=>skin(t+.835*u),P,D,r*.246,r*.168,snow,.206,1);
  if(high&&j%3===0)g.sweep('Gold',u=>skin(t+.194*u),[pt(0,-.034,0),pt(.08,.071,0),pt(.266,.128,.002),pt(.487,.22,.006)],X,t=>.047*(1-t),t=>.033*(1-t),goldTone,12,8)
 }
 plumes(g)
}
import {plumes} from './flow.mjs';
