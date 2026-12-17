import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
import {blade} from './wing.mjs';
function stone(g,bone,f,w,h){
 const shape=y=>sqrt(max(.0001,1-y*y))*(.92-.51*y);
 const pt=(x,y,z=0)=>f(w*x,y*h,z*w*.653);
 g.patch('Gem',bone,19,18,(u,v)=>{
  const y=2*u-1,x=shape(y)*sin(tau*v),z=shape(y)*cos(tau*v);
  return [pt(x,y,z),at([0x051231,0x024990,0x13c9ef,0xeaffff],.539-.327*y+.141*z+.085*sin(v*37))]
 });
 const loop=t=>{const y=cos(t*tau);return pt(1.047*sin(t*tau)*(.92-.51*y),1.043*y,.037)};
 g.wire('Gold',bone,loop,.13*w*f.k,goldTone,35,7,f.vec([0,0,1]));
 g.oval('Glow',bone,pt(-.37,.157,.723),scale([.104*w,.226*w,.086*w],f.k),0xd6ffff,[0,0,-.331],9,10);
}
function crown(g){
 const {head:p,kid,high}=g,K=p.k;
 const pos=p(0,kid?.203:.21,kid?.301:.321);
 stone(g,'Head',frame(pos,K,[-.42,0,0]),kid?.038:high?.051:.046,kid?.049:high?.09:.071);
 if(kid)return;
 for(const d of sides){
  const B=(x,y,z)=>p(d*x,y,z),front=[.289*d,.319,.863];
  blade(g,'Head',[B(.0,.045,.311),B(.068,.123,.339),B(.09,.226,.286),B(.058,.306,.217),B(.113,.423,.127)],front,.019*K);
  blade(g,'Head',[B(.063,.132,.325),B(.093,.195,.302),B(.182,.247,.171),B(.252,.31,-.004),B(.281,.383,-.111)],front,.029*K);
  g.wire('Gold','Head',t=>B(.138+.03*cos(7*t)*(1-t),.17+.031*sin(7*t)*(1-t),.277-.014*cos(7*t)),.0052*K,goldTone,24,6);
  if(high){
   blade(g,'Head',[B(.012,.237,.304),B(.047,.331,.236),B(.036,.409,.198),B(.0,.556,.096)],front,.021*K,true);
   blade(g,'Head',[B(.092,.127,.326),B(.204,.191,.248),B(.258,.314,.163),B(.249,.407,.066),B(.312,.506,-.011)],front,.03*K);
   for(let j=0;j<3;j++){
    const a=j*.031;
    blade(g,'Head',[B(.22,.012-a,.158),B(.313,.029-a,.174),B(.381,.077-a,.068),B(.419,.112-a,-.043),B(.524,.18-.044*j,-.124)],front,.025*K);
   }
   for(let j=0;j<5;j++)g.oval('Gold','Head',B(.083+.02*j,.236+.02*j,.283-.018*j),scale([.007,.008,.007],K),0xffcf6e,[],6,9)
  }
 }
}
function beard(g,d){
 const {head:p,kid,high}=g,K=p.k,M=kid?.662:1;
 const P=kid?[[.113,-.068,.417],[.212,-.114,.473],[.329,-.133,.533],[.419,-.144,.56],[.475,-.103,.54],[.477,-.126,.593]]:
 [[.095,-.058,.529],[.236,-.016,.583],[.46,.04,.624],[.772,-.014,.683],[1.038,-.127,.713],[1.203,-.116,.705],[1.257,-.025,.681],[1.197,.079,.646],[1.062,.137,.61],[.994,.083,.582]];
 const smooth=x=>ease(.34,1.3,x);const path=P.map(([x,y,z])=>p(x*d,y*(d>0?1:.84)+(kid||d>0?0:.414*smooth(x)),z+(d>0||kid?0:.231*smooth(x))));
 for(let j=0;j<5;j++)g.bone('Thread'+d+'_'+j,j?'Thread'+d+'_'+(j-1):'Head',curve(path,j/5));
 const link=t=>chain('Thread'+d+'_',4,(t-.047)*1.14).filter(q=>q[1]>.0001);
 g.wire('Whisker',link,path,t=>K*(kid?.0028:.0078)*(.091+.924*(1-t**2.95)),(t,x,z)=>tint(0xffe6af,0xe5faff,.39+.427*t),55,7,[0,1,0]);
}
import {grow} from './flow.mjs';
export function crest(g){grow(g);for(const d of sides)beard(g,d);crown(g)}
export {halo} from './tidewheel.mjs';
