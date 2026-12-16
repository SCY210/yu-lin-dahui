import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,goldTone} from './core.mjs';
const slate=[0x090d1c,0x1a1f2e,0x33394c,0x51566a,0x898595];
export function plates(g,s,fore,ring,weights,k){
 const {kid,high}=g;
 if(!fore&&kid)return;
 const shell=(t0,angle,du,dv,outer=0)=>{
  const t=(u,v)=>t0+dv*(v-.186*u*u);
  const surface=(u,v,h=0)=>{
   const a=angle+s*u*du;
   const out=[sin(a),outer*.38,-cos(a)];
   const r=(.001+.015*v+.006*(1-u*u)+h+outer*.018)*k;
   return add(ring(t(u,v),a),scale(out,r))
  };
  const top=(u)=>.971-.233*abs(u)**1.43;
  g.patch(kid?'Gold':'Plate',(v,j)=>weights(t(sin(tau*j),v*top(sin(tau*j)))),5,12,(v,j)=>{
   const u=sin(tau*j),b=cos(tau*j),shade=.106+.322*v+.087*b+.078*cos(7*u);
   return [surface(u,v*top(u),b*.0058),kid?at(gold,.31+v*.49):at(slate,shade)];
  },s===1);
  const edge=x=>surface(x,top(x),.002);
  g.wire('Gold',f=>weights(t(2*f-1,top(2*f-1))),f=>edge(2*f-1),f=>(.002+.0032*sin(PI*f)**.52)*k,goldTone,9,5);
 };
 const rows=kid?2:high?8:fore?7:5;
 for(let row=0;row<rows;row++){
  const center=(kid?.705:high?.524:fore?.558:.653)+row*(kid?.052:high?.047:.046);
  const count=kid?3:high?8:6;
  for(let j=0;j<count;j++){
   const off=j-(count-1)/2+(row%2?.24:-.2),ang=s*(PI*.675+off*.457);
   shell(center-.013*abs(off),ang,.257,kid?.06:.067)
  }
 }
 if(kid)return;
 // 肩甲与髋甲从上臂最高点向外铺排，下缘用卷云纹收束。
 const N=high?6:fore?4:3;
 for(let i=0;i<N;i++){
  const cols=high?7:5;
  for(let j=0;j<cols;j++){
   const v=j-(cols-1)/2+(i%2?.234:-.213),offset=fore?.037:-.053;
   shell(.123+i*.044+v*offset*.34,s*(PI*.49+.348*v),.197,.063,1)
  }
 }
 for(const sign of sides){
  const f=t=>.087+t*(.078+N*.04);
  const a=t=>s*(1.54+sign*(.61+.462*sin(t*PI)-.19*t));
  const line=t=>add(ring(f(t),a(t)),scale([sin(a(t)),.47,-cos(a(t))],.024*k));
  g.wire('Gold',t=>weights(f(t)),line,t=>.014*k*(.19+sin(PI*t)),goldTone,32,8);
  if(high||fore){
   const scroll=t=>{
    const ang=a(.5)+sign*(.25+.212*cos(6.6*t))*(1-.74*t);
    const u=f(.54)+.049*sin(t*6.6)*(1-.83*t);
    return add(ring(u,ang),scale([sin(ang),.46,-cos(ang)],.034*k))
   };
   g.wire('Gold',()=>weights(f(.5)),scroll,t=>k*(.011-.006*t),goldTone,27,6);
  }
 }
}
