import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,goldTone} from './core.mjs';
import {wisp} from './locks.mjs';
const bronze=[0x4c251c,0x88502b,0xc58a44,0xffdb8a,0xfff4c8];
function carving(g,bone,P,dir,w,h){
 const shape=t=>(.33+.67*ease(0,.224,t))*(1-ease(.431,1,t))**.486;
 const surface=g.sweep('Gold',bone,P,dir,t=>w*shape(t),t=>h*shape(t),
 (t,x,z)=>at(bronze,.51+.24*z-.149*sin(11*x+t*2)+.087*sin(t*16)),24,12,
 {warp:(t,x,z)=>[x,z*(1-.528*abs(x))]});
 for(const s of sides){
  g.wire('Gold',bone,t=>surface(t,.889*s+.143*sin(t*tau)),t=>w*.089*shape(t),goldTone,22,6);
 }
}
function jewel(g,bone,q,r,h){
 const P=(u,v,z)=>q(r*u*(1-.568*abs(v)),v*h,r*z*.489);
 g.patch('Gem',bone,12,12,(u,v)=>{
  const a=tau*v,b=(u-.5)*PI;
  return [P(sin(a)*cos(b),sin(b),cos(a)*cos(b)),at([0x022437,0x075462,0x56e4d7,0xf5ffd6],.463-.391*sin(b)+.113*cos(a*3+1))];
 });
 g.wire('Gold',bone,t=>P(1.09*sin(t*tau),1.08*cos(t*tau),.19),r*q.k*.164,goldTone,36,8,q.vec([0,0,1]));
 g.oval('Glow',bone,P(-.229,.412,.914),scale([r*.19,r*.136,r*.056],q.k),0xffffe8,[],7,10);
}
export function regalia(g){
 if(!g.high)return;
 const {L,Y,B,W,head:p}=g;
 const root=[0,Y-.184,.965*L];
 const F=frame(root,1,[.096,0,0]);
 const mid='Chest';
 for(const s of sides){
  const Q=(x,y,z)=>F(x*s,y,z);
  const cpath=[[.02,-.16,.031],[.123,-.047,.062],[.279,.042,.016],[.398,.173,-.083],[.503,.349,-.258],[.542,.419,-.544],[.364,.363,-.83],[.177,.366,-.972]];
  const path=cpath.map(a=>Q(...a));
  carving(g,mid,path,t=>[s*sin(t*PI),.363*t,cos(t*PI)],.064,.026);
  const pin=[[0,-.139,.072],[.094,-.013,.09],[.096,.105,.087],[.04,.184,.076],[.057,.267,.045]];
  carving(g,mid,pin.map(a=>Q(...a)),[s*.176,0,1],.037,.024);
  for(let i=0;i<3;i++){
   const off=i*.111;
   const C=(x,y,z)=>Q(x+off,y+off*.86,z-i*i*.032);
   const path=[C(.086,-.066,.062),C(.172,.017,.067),C(.166,.114,.071),C(.133,.172,.051),C(.176,.267,.016)];
   carving(g,mid,path,[s*.353,0,1],.028,.017);
   const swirl=t=>{
    const a=PI*(t*2.166-.19),r=.053*(1-.861*t);
    return C(.187+r*cos(a),.073+r*sin(a),.09);
   };
   g.wire('Gold',mid,swirl,t=>.009*(1-.451*t),goldTone,32,7);
  }
  // 颊边和耳后两簇金羽
  for(let j=0;j<3;j++){
   const y=.198-.099*j;
   carving(g,'Head',p.seq([[s*.317,y-.073,.109],[s*.451,y-.027,.12],[s*.553,y+.012,.071],[s*.638,y+.126,-.066],[s*(.743-.033*j),y+.149-.028*j,-.203]]),[s*.541,.33,.741],.026,.012);
  }
  // 腕部的流云护臂
  const fore=g.legs.find(leg=>leg.fore&&leg.s===s);
  const elbow=fore.pts[1],bone=fore.bones[1],Z=(x,y,z)=>add(elbow,[s*x,y,z]);
  const curl=t=>{const a=t*7.79-.38,r=.112*(1-t*.926);return Z(.222,-.163+r*sin(a),.109+r*cos(a))};
  g.wire('Gold',bone,curl,t=>.023*(1-.756*t),goldTone,34,8,[s,0,0]);
  carving(g,bone,[Z(.201,-.232,.196),Z(.224,-.132,.034),Z(.211,-.108,-.079),Z(.211,-.138,-.186),Z(.177,-.081,-.355)],[s,0,0],.051,.022);
  for(let j=0;j<8;j++){
   const y=-.232+j*.023;
   const P=[Z(.127,y,.062),Z(.184,y,-.089),Z(.172,y+.07,-.215),Z(.182,y+.049,-.348),Z(.138,y+.157,-.463-g.rand()*.13)];
   wisp(g,bone,P,[s,0,0],.043,.034,sea,.074,1);
  }
 }
 carving(g,mid,[F(0,.148,.115),F(0,.015,.153),F(0,-.097,.122),F(0,-.232,.007)],[0,0,1],.079,.031);


}
