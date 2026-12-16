import {plates} from './scales.mjs';
import {wisp} from './locks.mjs';
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow} from './core.mjs';
function trunk(g){
 const {L,Y,W,B,head,kid,high}=g;
 const profile=[[-1.077,-.12,.001,.001],[-1.037,-.09,.174,.21],[-.925,-.055,.287,.333],[-.712,-.045,.355,.39],[-.535,-.046,.34,.375],[-.315,-.052,.308,.342],[-.115,-.069,.328,.372],[.111,-.084,.378,.428],[.345,-.083,.424,.465],[.57,-.06,.439,.49],[.741,-.055,.377,.432],[.888,-.061,.289,.341],[.965,-.057,.154,.205],[1,-.03,.001,.001]];
 g.patch('Coat',t=>blend('Root','Chest',ease(-.47,.36,curve(profile,t)[0])),64,60,(t,u)=>{
  const [z,y,w,h]=curve(profile,t),a=tau*u,x=sin(a),v=-cos(a),back=sat(v);
  const ridge=.017*bell(x,0,.235)*(1-.66*bell(z,.22,.46))*back;
  const col=at(coal,.38+.21*v+.07*sin(z*11+v*4)-.127*bell(x,0,.26)*back+.10*bell(z,.36,.25)*back);
  return [[W*w*x,Y+B*(y+h*v+ridge+(kid?-.1*sat(-v):0)),L*z],tint(col,0x877e82,.28*ease(.62,1,-v)),[sin(z*4.6-.794*v),.5+.45*cos(a*3+z*.37)]];
 });
 const n=[[0,Y-.12*B,.44*L],[0,Y+.117*B,.585*L],head(0,-.171,-.177),head(0,.047,-.147),head(0,.161,-.087)];
 g.tube('Coat',t=>t<.53?blend('Chest','Neck',ease(.16,.53,t)):blend('Neck','Head',ease(.53,.87,t)),t=>curve(n,t),30,44,(t,x,z)=>{
  const r=curve([[.395],[.406],[.283],[.204],[.044]],t)[0]*W;
  return [x*r,z*r*1.1,tint(0x282639,0x7d8187,.69*ease(.47,1,z))];
 });
}
function leg(g,s,fore){
 const {L,Y,W,B,kid,high}=g;
 const k=kid?.86:high?1.09:1;
 const id=(fore?'Fore':'Hind')+(s<0?'L':'R'),root=fore?'Chest':'Root';
 const x=s*W*(fore?.323:.273),start=fore?.581:-.653,mid=fore?.343:-.44,end=fore?.62:-.89,foot=fore?.682:-.748;
 const top=[x,Y-.062*B,start*L],knee=[x*1.075,Y*.603,mid*L],heel=[x*1.09,fore?.297*k:.361*B,end*L],ankle=[x*1.128,.114*k,foot*L],toe=[x*1.128,.076*k,foot*L+.137*k];
 const pts=[top,knee,heel,ankle],bones=[id+'Upper',id+'Lower',id+'Hock',id+'Paw'];
 pts.forEach((p,i)=>g.bone(bones[i],i?bones[i-1]:root,p));
 g.legs.push({id,root,fore,s,pts,bones,k});
 const layers=fore?
 [[.312,.001,.001,.51],[.247,.151,.208,.51],[.098,.214,.267,.54],[0,.237,.273,start],[-.23,.235,.251,.521],[-.41,.204,.211,.416],[-.505,.188,.196,mid],[-.627,.181,.18,.453],[-.717,.16,.154,.528],[-.877,.132,.136,end],[-.986,.142,.144,.654],[-1.057,.136,.128,foot],[-1.10,.058,.068,foot]]:
 [[.292,.001,.001,-.655],[.215,.147,.206,-.664],[.09,.213,.266,-.667],[0,.236,.297,start],[-.17,.239,.303,-.594],[-.34,.213,.268,-.459],[-.5,.18,.195,mid],[-.591,.145,.151,-.549],[-.68,.139,.152,-.72],[-.811,.129,.135,end],[-.902,.124,.128,-.857],[-1.05,.125,.133,foot],[-1.109,.054,.052,foot]];
 const C=t=>curve(layers,t);
 const weights=t=>{
  const q=t*12;if(q<3)return blend(root,bones[0],ease(.9,3,q));
  if(q<7.7)return blend(bones[0],bones[1],ease(4.44,7.53,q));
  if(q<10.5)return blend(bones[1],bones[2],ease(8.06,9.98,q));
  return blend(bones[2],bones[3],ease(10.47,12,q))
 };
 const ring=(t,a)=>{
  const [v,w,h,z]=C(t),q=t*12,r=lerp(W,k,ease(6,10,q)),f=sin(a),d=-cos(a);
  let y=q<3?Y+B*(v-.062):q<=6?lerp(top[1],knee[1],(-v)/(fore?.505:.50)):q<=9?lerp(knee[1],heel[1],(-v-(fore?.505:.5))/(fore?.372:.311)):lerp(heel[1],.062*k,(-v-(fore?.877:.811))/(fore?.223:.298));
  const ax=x*(.65+.35*ease(.15,3.98,q)+.124*ease(3,10,q));
  const muscle=.028*sin(d*6+v*8)*bell(q,4.23,2.4);
  return [ax+f*w*r*(1+muscle),y,z*L+d*h*r];
 };
 g.patch('Coat',weights,54,34,(t,u)=>{
  const a=u*tau;return [ring(t,a),at(coal,.349+.138*sin(a)*s+.111*cos(a*3+9*t)+.063*sin(23*t)+.056*t),[sin(2*a+.41*sin(11*t)),.5+.49*cos(t*PI*4)]];
 });
 // 玄鳞只长在四肢的外侧。每一片都独立顺着腿的曲面弯折。
 plates(g,s,fore,ring,weights,k);
 paw(g,s,ankle,bones[3],k,fore);
}
function paw(g,s,[X,Y,Z],bone,k,fore){
 const {kid,high}=g;const r=k*(kid?1.148:fore?1.142:1.027);
 const p=(x,y,z)=>[X+x*r,y*r,Z+z*r];
 const coat=(x,y,z)=>at(coal,.381+.191*y+.131*z+.095*sin(8*x));
 const flat=(x,y,z)=>[x,max(-.79,y),z];
 g.oval('Coat',bone,p(0,.124,.053),scale([.174,.126,.184],r),coat,[],17,24,flat);
 const pad=kid?0x976f77:0x211c28;
 g.oval('Pad',bone,p(0,.056,.067),scale([.118,.056,.105],r),pad,[],10,16);
 for(let i=0;i<4;i++){
  const a=(i-1.5),x=a*.091,z=.193-.027*a*a,w=.058-.003*abs(a);
  g.oval('Coat',bone,p(x,.09,z),scale([w,.098-abs(a)*.008,.105],r),coat,[0,.124*a,0],15,19,flat);
  g.oval('Pad',bone,p(x,.027,z+.019),scale([w*.782,.027,.063],r),tint(pad,0xb3838b,kid?.286:.036),[],9,14);
  const length=kid?.027:high?.103:.083;
  g.sweep(kid?'Ivory':'Gold',bone,[p(x,.112,z+.057),p(x+a*.007,.112,z+.078),p(x+a*.01,.092,z+.082+length*.54),p(x+a*.018,.047,z+.082+length)],[0,1,0],t=>r*.038*(1-t**1.8),t=>r*.042*(1-t**2),(t,x,y)=>kid?tint(0x90827a,0xffefd4,t):at(gold,.19+.63*t+.12*y),11,9);
 }
}
function tail(g){
 const {Y,L,W,B,kid,high}=g;
 const P=kid?[[0,.735,-.52],[-.16,.584,-.724],[-.434,.591,-.753],[-.627,.67,-.706],[-.72,.847,-.71],[-.659,.948,-.662],[-.594,1.018,-.62]]:
 [[0,Y+.079*B,-.94*L],[-.073,Y-.161*B,-1.214*L],[-.204,Y-.236*B,-1.394*L],[-.331,Y-.211*B,-1.568*L],[-.369,Y-.058*B,-1.465*L],[-.378,Y+.129*B,-1.307*L],[-.332,Y+.245*B,-1.411*L]];
 const f=t=>curve(P,t);
 for(let i=0;i<=6;i++)g.bone('Tail'+i,i?'Tail'+(i-1):'Root',P[i]);
 const bone=t=>chain('Tail',6,t);
 g.tube('Coat',bone,f,54,19,(t,x,z)=>{
  const a=(.06+.031*(1-ease(0,.245,t))+.016*t)*W*(1-ease(.742,.946,t)*.99);return [x*a,z*a,tint(at(coal,.394+.18*z+.12*t),0x105462,ease(.561,.812,t))]
 },[1,0,0]);
 g.tube('Mane',t=>bone(.671+.329*t),t=>f(.671+.329*t),28,16,(t,x,z)=>{
  const r=(.047+.056*sin(PI*t))*W*ease(1,.79,t);
  return [x*r,z*r,at(sea,.276+.36*t+.08*z),[x,t]]
 },[1,0,0]);
 const O=P[5],size=kid?.794:high?1.147:1;
 for(let i=0;i<24;i++){
  const a=i/24*tau,r=.129*size,dx=r*cos(a),dy=r*sin(a),d=g.rand();
  const c=add(P[6],scale([-.018,.024+.086*d,-.039],size)),sign=kid?1:-1;
  const path=[f(.66),add(f(.733),[dx*.343,dy*.28,-dy*.468]),add(O,[dx*.746,dy*.396,-dy*.779]),add(c,[dx,dy*.914,dy*.114]),add(c,[dx*.94,dy*1.12+.043,sign*.154*size]),add(c,[dx*.719,dy*.992-.026*size,sign*.29*size]),add(c,[dx*.68,dy*1.09-.286*size*d,sign*(.582-.169*d)*size])];
  wisp(g,t=>bone(.711+.289*ease(0,.49,t)),path,[cos(a),sin(a),0],.069*size,.057*size,sea,d*.153+.083,i%3?1:2);
 }
}
export function physique(g){
 trunk(g);for(const s of sides){leg(g,s,true);leg(g,s,false)}tail(g)
}
