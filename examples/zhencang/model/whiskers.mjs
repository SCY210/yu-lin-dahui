import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,mix} from './core.mjs';
import {marks} from './painting.mjs';
// 4 条主须各自起于外侧毛囊，前段沿法线离开脸，后段才向侧方弯折。
// 下巴的短绒由下颌曲面和脸部毛流贴图表现。
export function whiskers(g,s){
 const {head:p,kid,high,snout:S}=g;
 const M=p.k*(kid?.743:high?1.06:1);
 const roots=marks(kid),name='Vibrissa'+s;
 g.bone(name,'Head',S(s*.137,-.219,.027));
 const flow=[
  [4,.194,.053,.027,-.012],
  [3,.267,.044,-.001,.014],
  [8,.292,.016,-.046,-.016],
  [12,.224,-.016,-.096,-.021]
 ];
 for(const [j,[id,len,rise,drop,end]] of flow.entries()){
  const [x,y]=roots[id],a=S(s*x,y,-.00066);
  const L=len*(1+.035*sin(j*77.6+s*2));
  const P=t=>{
   const dx=L*t*(.784+.216*t),dy=2*(1-t)*t*rise+t*t*(drop+.006*sin(j*3.93+s*1.52));
   const dz=.057*(1-Math.exp(-7*t))-.051*t*t+end*t*t;
   return add(a,scale([dx*s,dy,dz],M))
  };
  g.wire('Whisker',t=>blend('Head',name,ease(.122,.951,t)),P,t=>p.k*(kid?.00067:.00091)*(1-t**1.19)+.000053,
   t=>at([0x443337,0xb7afac,0xe9e5d7,0xb2b2bc,0x646473],t),34,6,[0,1,0]);
 }
}
