import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,goldTone} from './core.mjs';
import {locks} from "./locks.mjs";
function horn(g,s){
 const {head:p,kid,high}=g,K=p.k;
 const Q=(x,y,z)=>p(s*x,y,z);
 const nodes=kid?[[.189,.251,.023],[.274,.367,.104],[.32,.46,.104],[.293,.548,.09],[.206,.601,.038]]:
 high?[[.197,.253,.061],[.293,.417,.047],[.506,.515,-.025],[.667,.709,-.078],[.652,.929,-.163],[.462,1.107,-.106]]:
 [[.194,.25,.043],[.321,.395,.034],[.561,.468,.011],[.689,.603,-.016],[.672,.768,-.059],[.524,.914,-.123]];
 const P=nodes.map(a=>Q(...a)),rad=kid?.091:high?.124:.108;
 const R=t=>K*rad*(1-.18*t-.82*t**2.05)*(1+.029*cos(t*46));
 const surf=g.sweep('Horn','Head',P,[0,0,1],R,t=>R(t)*.942,
 (t,x,y,v)=>t>.892?at(gold,(t-.89)*7+.18*y):at(coal,.217+.113*cos(10*PI*v+t*3)+.12*y+.245*t),
 44,26,{warp:(t,x,z,a)=>{const a1=1+.046*cos(5*a+1.54*t);return [x*a1,z*a1]}});

 for(const t of (kid?[.23,.43]:[.16,.204,.407,.635])){
  const path=u=>surf(t+.043*cos(3*u*tau+t*6),u*tau);
  g.wire('Gold','Head',path,(kid?.005:t===.204?.011:.005)*K,goldTone,33,7,unit(sub(curve(P,t+.01),curve(P,t-.01))));
 }
 for(let i=0;i<3;i++){
  const a=i*tau/3;
  const line=t=>surf(.129+.66*t,a+s*(.071+.811*t+.487*sin(t*tau)));
  const guide=t=>unit(sub(line(t),curve(P,.129+.66*t)));
  const R=t=>K*rad*(.026+.161*sin(PI*t)**.66+.079*sin(t*PI*5));
  const form=g.sweep('Gold','Head',line,guide,R,t=>R(t)*.447,(t,x,y)=>at(gold,.44+.29*y+.13*cos(x*9+t*6)),32,10);
  for(const d of sides){
   g.wire('Gold','Head',u=>surf(.151+.552*u,a+s*(.34+.789*u+.385*sin(PI*2*u)+d*(.326*sin(PI*u)**1.37+.157*sin(3*PI*u)))),u=>K*rad*(.012+.033*sin(PI*u)),goldTone,25,6);
  }
  g.wire('Gold','Head',u=>surf(.281+.173*u+.107*cos(u*tau),a+s*(.457+.462*sin(u*tau)*(1-u))),u=>K*rad*(.063-.039*u),goldTone,24,6);
  if(!kid){
   const A=.237+i*.128,point=surf(A,s*-.96),out=unit(sub(point,curve(P,A)));
   const path=[point,add(point,scale(out,.037*K)),add(point,scale([-.054*s,.072,.006],K))];
   g.sweep('Horn','Head',path,[0,0,1],t=>K*.024*(1-t),t=>K*.029*(1-t),t=>at(gold,.196+.616*t),12,8)
  }
 }
 return P[P.length-1];
}
export function mantle(g){
 g.tips=sides.map(s=>horn(g,s));locks(g);
}
