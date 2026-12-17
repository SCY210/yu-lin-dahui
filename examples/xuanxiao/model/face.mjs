import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
import {blade} from './wing.mjs';
import {volume} from './muzzle.mjs';
function eyes(g,d){
 const {head:p,kid,high}=g,K=p.k;
 const e=frame(p(d*(kid?.195:.159),kid?.032:.029,kid?.31:.241),K,[-.049,d*(kid?.608:.464),d*(kid?.107:.458)]);
 const w=kid?.108:.113,h=kid?.088:.043,r=kid?.086:.038;
 const bone='Eye'+d,aim='Gaze'+d,pupil='Pupil'+d,reflex='Reflex'+d;
 const Q=(x,y,z=0)=>e(x*d*w,y*h,.009+.029*(1-x*x-.811*y*y)+z);
 const iris=(u,v,z=0)=>Q((u*r-.01)/w,(v*r+.001)/h,.003+z);
 g.bone(bone,'Head',e());g.bone(aim,bone,iris(0,0));g.bone(pupil,aim,iris(0,.039,.004));g.bone(reflex,aim,iris(0,.45,.006));
 const F=(x,y)=>kid?y*(.983-.163*x*x)+.024*x:y*(1-.58*abs(x)**1.11)+.077*x*x-.035;
 const H=(x,d)=>F(x,d*sqrt(max(.0,1-x*x)));
 for(const bg of [1,0]){
  const D=bg?1.154:1;
  g.patch(bg?'Ink':'Glass',bone,12,52,(t,u)=>{
   const x=t*sin(tau*u),y=F(x,t*cos(tau*u));
   return [Q(x*D,y*D,bg?-.006:0),bg?0x04151a:tint(0x082339,kid?0xfffffe:0x42dbdb,(kid?.656:.394)-.347*y)];
  },d<0)
 }
 g.patch('Iris',aim,17,52,(t,u)=>{
  const x=t*sin(tau*u),y=t*cos(tau*u);return [iris(x,y),0xffffff,[x,.5-.5*y]]
 },d<0);
 g.patch('Ink',pupil,11,38,(t,u)=>{
  const x=t*sin(tau*u),y=t*cos(tau*u);
  return [iris(x*(kid?.61:.18)*(kid?1:1-.51*abs(y)),y*(kid?.659:.809)+.07,.0031),tint(0x010b23,0x114061,.129*y)];
 },d<0);
 const points=kid?[[-.427,.427,.194],[-.131,.626,.072],[.431,-.442,.059],[-.408,-.496,.078]]:[[-.336,.421,.164],[-.01,.528,.068],[.449,-.553,.058]];
 for(const [x,y,z] of points)g.oval('Glow',reflex,iris(x*d,y,.008),scale([z*r,z*r,.004],K),0xf3ffff,[],7,10);
 for(const j of sides)g.wire('Ink',bone,t=>{const x=sin(PI*(t-.5));return Q(x,H(x,j),.005)},t=>K*(.0028+.008*sin(PI*t))*(j>0?1.217:.492),0x071114,33,7);
 for(let i=0;i<5;i++){
  const t=i*.052,x=.939-t,y=H(x,1);
  const a=Q(x,y,.004),b=Q(x+.154,y+.049,.014),c=Q(x+.326,y+(kid?.203:.341),.025);
  g.wire('Ink',bone,[a,b,c],t=>.0066*K*(1-t),0x07161b,13,6);
 }
 const B=(x,y,z)=>p(d*x,y,z);
 const height=kid?.176:.118;
 for(let i=0;i<(kid?4:7);i++){
  const y=height+.0083*i,q=g.rand();
  const P=[B(.071,y-.063,.255),B(.11,y-.032,kid?.337:.282),B(.201,y+.024,kid?.31:.239),B(.289,y+.06+.025*q,.151),B(.341+q*.072,y+.108,-.052)];
  wisp(g,'Head',P,[d*.529,.37,.721],K*(kid?.024:.03),K*.021,snow,.152+q*.132,1)
 }
 if(!kid){
  blade(g,'Head',[B(.051,.031,.327),B(.148,.089,.302),B(.235,.148,.247),B(.307,.18,.091),B(.39,.283,-.059)],[d*.413,.211,.92],.024*K);
  blade(g,'Head',[B(.113,-.038,.255),B(.207,-.038,.245),B(.288,.026,.191),B(.354,.067,.098),B(.433,.159,-.056)],[d*.572,0,.79],.012*K);
  for(let i=0;i<3;i++)g.oval('Gold','Head',B(.197+i*.019,-.063+.008*i,.229-.011*i),scale([.006,.005,.006],K),0xffcf6f,[],6,6)
 }
}
function horns(g,d){
 const {head:p,kid,high}=g,K=p.k;
 const B=(x,y,z)=>p(d*x,y,z);
 const P=kid?[[.181,.237,.088],[.283,.328,.017],[.383,.378,-.074],[.409,.424,-.131],[.384,.492,-.153]]:
 [[.152,.152,.025],[.204,.254,-.062],[.254,.39,-.203],[.352,.464,-.385],[.392,.581,-.537],[.316,.671,-.701]];
 const R=t=>K*(kid?.067:.053)*(.988-.382*t-.606*t**3)*(1+.036*sin(58*t));
 g.sweep('Horn','Head',P.map(a=>B(...a)),[0,0,1],R,t=>.889*R(t),(t,x,z)=>at(brass,.316+.272*z+.26*t+.081*sin(x*11+t*4)),32,14);
 if(!kid){
  for(const [j,T] of [
   [[.204,.279,-.067],[.271,.31,-.156],[.427,.37,-.26],[.499,.399,-.38],[.556,.51,-.47]],
   [[.311,.439,-.316],[.264,.482,-.424],[.169,.591,-.58],[.18,.674,-.626]],
   [[.372,.541,-.476],[.486,.57,-.593],[.521,.687,-.719]],
   [[.387,.352,-.235],[.442,.312,-.394],[.511,.353,-.494]]
  ].entries()){
   const r=t=>K*(j===0?.036:.025)*(1-t**1.59);
   g.sweep('Horn','Head',T.map(a=>B(...a)),[0,0,1],r,r,(t,x,y)=>at(brass,.421+.222*y+.239*t),19,11)
  }
 }
 for(const v of [.134,.23,.419]){
  const path=P.map(a=>B(...a)),pt=curve(path,v);
  const T=unit(sub(curve(path,v+.01),curve(path,v-.01))),X=unit(cross(T,[0,0,1])),Y=unit(cross(X,T));
  g.wire('Gold','Head',t=>add(pt,add(scale(X,1.04*R(v)*cos(t*tau)),scale(Y,.93*R(v)*sin(t*tau)))),.007*K,goldTone,23,6,T)
 }
 const ear='Ear'+d;
 const E=[B(.156,.063,-.098),B(.296,.07,-.074),B(.451,.091,-.083),B(.549,.164,-.128)];
 g.sweep('Mane',ear,E,[d*.231,.242,.935],t=>(kid?.134:.081)*K*sin(t*PI)**.621,t=>.039*K*sin(t*PI), (t,x,y)=>tint(at(jade,.343+.409*t),kid?0xe9a899:0xbfe9e8,sat(y)**2),21,18)
}
export function face(g){volume(g);for(const d of sides){eyes(g,d);horns(g,d)}}
