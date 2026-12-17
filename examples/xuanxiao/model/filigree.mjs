/** 短绒、刻槽和沿甲片布置的翻边，所有装饰随主骨架。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,blend,sides,bell,sqrt,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {lock} from './flow.mjs';
import {blade} from './wing.mjs';
function frontlet(g){
 const {head:p,kid,high}=g,K=p.k;
 for(const d of sides){
  const Q=(x,y,z)=>p(d*x,y,z);
  if(kid){
   const path=[Q(.127,.151,.293),Q(.166,.166,.296),Q(.207,.182,.266),Q(.23,.184,.198),Q(.282,.17,.13)];
   blade(g,'Head',path,[.37*d,.523,.796],.016*K,true);
   const v=[Q(.274,.331,.019),Q(.324,.38,-.012),Q(.322,.447,-.054),Q(.29,.473,-.103)];
   g.wire('Horn','Head',v,t=>.027*K*(1-t**1.5),goldTone,14,9);
   for(let i=0;i<8;i++){
    const u=i/7;
    const P=[Q(.128,-.081+.037*u,.227),Q(.19,-.077+.076*u,.248),Q(.259,-.069+.105*u,.251),Q(.284,-.055+.112*u,.234),Q(.361,-.041+.169*u,.171),Q(.394+.047*sin(i*3),-.112+.285*u,.106)];
    lock(g,'Head',P,.019*K,.013*K,[.677*d,.163,.811],.23,i===4?1:0,1)
   }
   continue
  }
  for(let i=0;i<4;i++){
   const k=i*.018;
   const a=[Q(.017+k,.088,.324-.21*k),Q(.066+k,.118,.322-.61*k),Q(.109+k,.153,.29-.74*k),Q(.179+k,.227,.221-.87*k),Q(.209+k,.307,.106-.71*k)];
   g.wire('Gold','Head',a,t=>.004*K*sin(t*PI)**.443,goldTone,26,6);
  }
  const v=[Q(0,.026,.356),Q(.022,.064,.354),Q(.08,.091,.337),Q(.112,.147,.308),Q(.169,.171,.249)];
  blade(g,'Head',v,[.442*d,.372,.84],.013*K);
  const ornament=[Q(0,.045,.367),Q(.031,.083,.355),Q(0,.124,.345)];
  g.wire('Gold','Head',ornament,.004*K,goldTone,13,6);
  if(high){
   for(let j=0;j<4;j++){
    const b=.017*j;
    const path=[Q(.093+b,.186,.274),Q(.127+b,.244,.193),Q(.177+b,.318,.118),Q(.231+b,.352,.019),Q(.268+b,.396,-.071),Q(.257+b,.521-.023*j,-.146)];
    g.wire('Gold','Head',path,t=>K*.007*sin(t*PI)**.442,goldTone,21,6);
   }
   for(let j=0;j<5;j++){
    const b=.026*j;
    const path=[Q(.149+b,.128,.288-b*.441),Q(.158+b,.141,.279-b*.62),Q(.184+b,.166,.226-b*.496),Q(.193+b,.226,.143),Q(.211+b,.239,.094)];
    blade(g,'Head',path,[.39*d,.32,.88],.01*K)
   }
  }
  for(let j=0;j<11;j++){
   const u=j/10;
   const P=[Q(.137,-.017-.119*u,.246),Q(.194,-.041-.088*u,.203),Q(.242,-.03-.11*u,.152),Q(.292,.016-.124*u,.116),Q(.362+.043*sin(j*6.71),.079-.152*u,.097)];
   lock(g,'Head',P,.016*K,.009*K,[.671*d,.13,.742],.103,j===2?1:0,1)
  }
  const h=[Q(.094,-.093,.222),Q(.184,-.109,.209),Q(.233,-.087,.195),Q(.269,-.037,.181),Q(.319,-.027,.149)];
  g.wire('Gold','Head',h,t=>.006*K*sin(t*PI)**.56,goldTone,20,7)
 }
 if(!kid){
  const P=[p(0,.079,.363),p(0,.086,.36),p(0,.106,.355)];
  g.oval('Gem','Head',P[1],scale([.019,.026,.011],K),0x0cccee,[-.28,0,0],9,10);
 }
}
function cuffs(g){
 const {high,kid}=g;
 const atBone=name=>g.bones.find(t=>t.name===name).p;
 for(const branch of ['ForeL','ForeR','HindL','HindR']){
  const d=branch.endsWith('L')?-1:1;
  const wrist=branch+'Wrist',paw=branch+'Paw',B=atBone(wrist),C=atBone(paw);
  const axis=unit(sub(C,B)),X=unit(cross(axis,[0,.25,1])),Z=unit(cross(X,axis));
  const top=(u,a,h)=>add(mix(B,C,u),add(scale(X,h*sin(a)),scale(Z,h*cos(a))));
  const rows=kid?5:8,N=g.lite?6:9;
  for(let j=0;j<rows;j++){
   // 幼崽保留圆爪成品的腕鳞起点和宽度，成年与化形沿独立指节收口。
   const u=kid?.073+j*.09:.016+j*.114;
   const w=(.074-.024*u)*(kid||high?1:.925);
   for(let i=0;i<N;i++){
    const rand=.5+.5*sin(j*23.071+i*5.87);
    const a=2*PI*(i+.433*(j%2))/N;
    const P=(t,x,z)=>kid
     ?top(u+(.198-.076*x*x)*t,a+x*3.59/N,w+.0045*t+.002*z+.0054*(1-x*x))
     :top(u+(.196-.077*x*x+.032*(rand-.5))*t,a+x*3.59/N,w+.0041*t+.002*z+.0047*(1-x*x)-.002*rand);
    g.patch('Scale',wrist,5,8,(t,v)=>{
     const x=sin(v*tau),y=cos(v*tau);
     const col=at(jade,.273+.261*t+.121*y+.147*rand);
     return [P(t,x,y),kid?tint(col,0xfffcf4,ease(.114,.55,u)):col]
    });
    if(!g.lite&&high)g.wire('Gold',wrist,t=>P(1,t*2-1,.54),t=>.0019*sin(PI*t),goldTone,7,5)
   }
  }
 }
}
function currents(g){
 if(g.kid)return;
 const {C,skin,surf}=g;
 for(let j=0;j<68;j++){
  const t=2.05+j*.241,n=g.rand(),m=g.rand(),b=(j%2?1:-1)*.611;
  const a=PI+b;
  const pts=Array.from({length:6},(_,q)=>{
   const u=q/5,T=t+u*(.594+.747*n);
   const h=-.033+(.138+.104*m)*u+.036*sin(PI*u);
   return surf(T,a+.257*sin(u*4.38+73.34*t),h)
  });
  const dir=unit(sub(surf(t,a),C(t)));
  lock(g,u=>skin(t+.944*u),pts,.016+.018*m,.017,dir,.048+.11*n,0,j%3===0?1:0)
 }
}
export function filigree(g){frontlet(g);cuffs(g);currents(g)}
