/** 双角承冠，云纹引雷。金线、内嵌玉和冠架是独立的参数曲面。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,goldTone,mix} from './core.mjs';
const metal=[0x502613,0x885022,0xd18d37,0xf5c467,0xffedb5];
const jade=[0x041228,0x034553,0x159487,0x9cfff1];
function line(g,bone,path,r,n=28,guide=[0,0,1]){
 g.wire('Gold',bone,path,t=>typeof r==='function'?r(t):r*(.247+.753*sin(PI*t)**.489),goldTone,n,6,guide);
}
function blade(g,bone,P,w,h,dir=[0,0,1],kind='Gold'){
 const f=t=>(.106+.894*ease(.014,.26,t))*(1-ease(.337,1,t))**.596;
 const surf=g.sweep(kind,bone,P,dir,t=>w*f(t),t=>h*f(t),
 (t,x,y)=>at(kind==='Gold'?metal:jade,.219+.449*y+.181*x+.088*sin(9*t)+.079*cos(17*x)),26,12,{warp:(t,x,z)=>[x,z*(1-.64*abs(x))]});
 for(const s of sides)line(g,bone,t=>surf(t,.891*s),t=>w*.092*f(t),22,dir);
 return surf;
}
function inset(g,bone,P,w,h,light=true){
 const p=(a,b,c)=>P(a*w*(1-.714*abs(b)),b*h,c*w*.581);
 g.patch('Gem',bone,12,10,(t,u)=>{
  const y=2*t-1,r=1-.912*y*y;
  const x=sin(u*tau),z=cos(u*tau);
  return [p(r*x,y,r*z),at(jade,.611-.342*y+.182*x-.212*abs(z)+.099*cos(u*5*tau))];
 });
 const loop=t=>{const y=cos(t*tau);return p(sin(t*tau)*(1.06-.36*y*y),y*1.074,.039)};
 g.wire('Gold',bone,loop,w*.123*P.k,goldTone,43,7,P.vec([0,0,1]));
 if(light){
  const A=[[.39,.679,.867],[-.41,-.09,1.152],[.31,.014,1.15],[-.36,-.648,.851]].map(a=>p(...a));
  for(let i=0;i<3;i++)g.wire('Glow',bone,t=>mix(A[i],A[i+1],t),t=>P.k*w*(.032+.066*(i===0?t:i===2?1-t:1)),0xffecad,7,5)
 }
 g.oval('Glow',bone,p(-.31,.377,.836),scale([.104*w,.09*w,.043*w],P.k),0xd6ffef,[],6,9)
}
function faceFiligree(g,s){
 const {head:p,snout:S,high,kid}=g;
 const z=(x,y,d=.004)=>S(x*s,y,d);
 // 睑尾下方的风纹顺颊骨收尖，内侧暗纹衬出眼窝的深度
 const bone='Head',K=p.k;
 if(kid)return;
 for(let j=0;j<2;j++){
  const a=.016*j;
  const P=[z(.245,.007-a,-.003),z(.26,-.026-a),z(.235-a,-.071-a),z(.225-a,-.106-a),z(.246,-.13-a,-.009)];
  line(g,bone,P,(high?.0049:.0029)*K,24,[s*.624,0,1]);
 }
 const D=high?.008:.004;
 const P=[z(.255,.023),z(.298,.055),z(.312,.092),z(.316,.127),z(.331,.151)];
 blade(g,bone,P,D*K,.004*K,[s*.717,.1,.713]);
 if(high){
  for(let j=0;j<3;j++){
   const h=.024*j;
   const C=z(.267+h*.53,-.043-h);
   g.oval('Gold',bone,C,scale([.0056,.009-j*.001,.0047],K),0xf7d590,[0,s*.724,-.513*s],8,8);
  }
 }
}
export function diadem(g){
 const {head:p,high,kid}=g,K=p.k,bone='Head';
 for(const s of sides)faceFiligree(g,s);
 if(kid){
  const P=[g.snout(0,.176,.007),g.snout(-.016,.134,.006),g.snout(.014,.138,.006),g.snout(0,.09,.006)];
  for(let i=0;i<3;i++)line(g,bone,t=>mix(P[i],P[i+1],t),t=>.004*K*(i===0?t:i===2?1-t:1),8);
  return
 }
 const h=high?1:.767;
 const Q=(x,y,z)=>p(x*h,.076+(y-.076)*h,z);
 const main=frame(Q(0,.232,.404),K*h,[-.034,0,0]);
 inset(g,bone,main,.058,.103);
 for(const s of sides){
  const R=(x,y,z)=>Q(x*s,y,z);
  // 额冠的下沿以金钩接在双角根部
  const path=[[.003,.071,.369],[.062,.172,.403],[.096,.244,.384],[.208,.299,.309],[.301,.402,.163],[.346,.423,.034]].map(a=>R(...a));
  blade(g,bone,path,.031*K*h,.023*K*h);
  const border=[[.005,.147,.416],[.056,.193,.426],[.073,.251,.409],[.048,.327,.343],[.094,.416,.281]].map(a=>R(...a));
  blade(g,bone,border,.019*K*h,.016*K*h);
  const twine=t=>{
   const a=t*7.9-2.345,r=.049*(1-.881*t);
   return R(.141+r*cos(a),.266+r*sin(a),.369-.036*cos(a))
  };
  line(g,bone,twine,t=>K*h*(.0091-.006*t),30);
  const wind=[[.047,.138,.398],[.126,.196,.37],[.184,.224,.315],[.242,.265,.251],[.289,.349,.19]].map(a=>R(...a));
  line(g,bone,wind,.008*K*h,26);
  if(!high)continue;
  // 以垂直的中央峰和两侧的云翼形成冠的剪影，开放双角中间的空间。
  const C=(x,y,z)=>p(x*s,y,z);
  const outer=[[.079,.229,.361],[.133,.347,.315],[.232,.451,.201],[.307,.541,.134],[.314,.617,.032],[.372,.689,-.042]].map(a=>C(...a));
  blade(g,bone,outer,.037*K,.019*K);
  const inner=[[.031,.277,.392],[.092,.385,.318],[.126,.46,.231],[.113,.573,.181],[.037,.704,.123],[.002,.815,.083]].map(a=>C(...a));
  blade(g,bone,inner,.032*K,.019*K);
  line(g,bone,t=>{
   const u=PI*t*2.412-1.621,r=.069*(1-.847*t);
   return C(.188+r*cos(u),.465+r*sin(u),.208-.026*cos(u)-.06*(r*sin(u)));
  },.012*K,38);
  const wing=[[.032,.294,.388],[.117,.391,.313],[.209,.459,.245],[.262,.581,.146],[.282,.678,.092]].map(a=>C(...a));
  blade(g,bone,wing,.026*K,.013*K,[0,0,1],'Gem');
  line(g,bone,[[.16,.299,.322],[.269,.367,.245],[.311,.439,.163],[.34,.514,.074]].map(a=>C(...a)),.008*K,22);
  for(let j=0;j<6;j++){
   const t=.112+j*.122;
   const v=add(curve(outer,t),scale([.009*s,.011,.021],K));
   g.oval('Gold',bone,v,scale([.009,.009,.009],K),0xffda86,[],7,8)
  }
  // 颊边垂饰，沿侧鬃外缘悬挂
  const stud=C(.531,.108,.168);
  const pennant='Pendant'+s;g.bone(pennant,bone,stud);
  inset(g,bone,frame(stud,K,[0,s*.69,0]),.038,.052,false);
  for(const a of sides){
   const chain=[C(.53,.103,.169),C(.554+a*.019,.022,.184),C(.571+a*.015,-.069,.191),C(.579,-.126,.194)];
   line(g,pennant,chain,.005*K,17);
   for(let j=1;j<=4;j++)g.oval('Gold',pennant,curve(chain,j/5),scale([.007,.008,.007],K),0xffdf8d,[],6,7);
  }
  inset(g,pennant,frame(C(.579,-.182,.202),K,[0,s*.776,0]),.029,.073,false);
 }
 if(high){
  const mainline=p.seq([[0,.29,.379],[0,.443,.308],[0,.56,.235],[0,.703,.156],[0,.852,.072]]);
  blade(g,bone,mainline,.034*K,.02*K);
  inset(g,bone,frame(p(0,.522,.269),K,[-.51,0,0]),.055,.122,false);
  const crest=frame([0,g.Y-.149,.965*g.L+.202],1,[.096,0,0]);
  inset(g,'Chest',crest,.042,.084,true)
 }
}
