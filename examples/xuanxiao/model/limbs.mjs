import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
import {blade} from './wing.mjs';
function arm(g,d,fore){
 const {kid,high,k}=g;
 const left=d<0;
 const i=kid?(fore?6:9):fore?6:left?10.3:12.98,s=g.C(i);
 const anchor='S'+Math.round(i),r=kid?.849:high?1:.919;
 const id=(fore?'Fore':'Hind')+(left?'L':'R');
 const tags=[id+'Upper',id+'Wrist',id+'Paw'];
 // 探爪与钩爪的肩肘错开。两条后肢分别从腰弯和下一个腰峰发力。
 const positions=kid?(fore?(left?[[-.095,.505,.188],[-.133,.318,.288],[-.08,.113,.496]]:
  [[.188,.515,.178],[.338,.66,.234],[.574,1.007,.39]]):
  left?[[-.462,.298,-.121],[-.429,.163,.072],[-.362,.118,.306]]:[[-.167,.316,-.273],[.041,.186,-.146],[.237,.113,.109]]):
  fore?(left?[[.189,2.307,.502],[-.067,2.117,.769],[.128,1.891,.983]]:[[.586,2.241,.137],[.881,2.117,.306],[1.13,2.348,.544]]):
  left?[[-1.207,1.531,-.046],[-1.247,1.319,.093],[-1.133,1.094,.223]]:[[.147,1.338,-.14],[.41,1.259,.063],[.621,1.153,.286]];
 const [A,B,E]=positions.map(([x,y,z])=>kid?[x,y,z]:[x*k*(high?1:.926),k*(y*(high?1:1.074)+(fore?.099:.054)),(z+(fore?.069:left?-.263:-.182))*k]);
 for(let j=0;j<3;j++)g.bone(tags[j],j?tags[j-1]:anchor,[A,B,E][j]);
 const path=[mix(s,A,.383),A,mix(A,B,.52),B,mix(B,E,.57),E];
 const bone=t=>t<.38?blend(anchor,tags[0],ease(.031,.28,t)):t<.777?blend(tags[0],tags[1],ease(.423,.697,t)):blend(tags[1],tags[2],ease(.802,1,t));
 const forward=[.032,.337,.944],f=t=>curve(path,t),W=t=>curve([[.068],[.117],[.102],[.073],[.057],[.053]],t)[0]*r*(kid?1.179:.919);
 g.tube('Scale',bone,f,26,19,(t,x,y)=>[W(t)*x,W(t)*y,tint(at(jade,.266+.206*t+.156*y+.087*sin(t*49)),0xf7f6ed,kid?ease(.493,.863,t):0)],forward);
 const T=unit(sub(E,B)),X=unit(cross(T,forward)),Y=unit(cross(X,T));
 for(const u of (kid?[.771]:[.415,.486,.692,.756])){
  const n=unit(sub(f(u+.009),f(u-.009))),x=unit(cross(n,forward)),y=unit(cross(x,n));
  const P=t=>add(f(u),add(scale(x,W(u)*1.08*sin(t*tau)),scale(y,W(u)*1.08*cos(t*tau))));
  g.wire('Gold',()=>bone(u),P,.0069*k,goldTone,23,6,n);
 }
 if(!kid){
  for(let j=0;j<5;j++){
   const shift=scale(X,(j-2)*.028);
   const v=[add(f(.433),shift),add(add(shift,B),[.033*d,.021,.029]),add(B,[.104*d,.053-(j-2)*.021,-.08]),add(B,[.188*d,.097-(j-2)*.041,-.204])];
   wisp(g,t=>bone(.493+t*.189),v,[d*.21,.516,.857],.036,.024,snow,.24,1)
  }
  if(high){
   const a=[A,add(mix(A,B,.671),[.024*d,.076,.056]),add(B,[.092*d,.031,.067]),add(B,[.148*d,.052,-.015]),add(B,[.261*d,.136,-.167])];
   blade(g,t=>bone(.25+.432*t),a,[d*.56,.31,.781],.036*r)
  }
 }
 const palm=tags[2];
 if(kid){
  const highPaw=fore&&!left;
  const p=frame(E,r,highPaw?[-1.209,-.19,-.077]:[0,.21*d,0]);
  g.oval('Ivory',palm,p(),scale([.124,.115,.134],r),0xf0f0ef,highPaw?[-1.21,0,0]:[],16,19);
  g.oval('Pad',palm,p(0,-.098,.027),scale([.071,.029,.064],r),0xc68382,highPaw?[-1.21,0,0]:[],11,13);
  for(let j=-1;j<2;j++){
   const x=j*.071;
   g.oval('Ivory',palm,p(x,0,.112-.016*abs(j)),scale([.059,.085,.081],r),0xf5f2ea,[],14,16);
   g.oval('Pad',palm,p(x,-.078,.127),scale([.034,.024,.044],r),0xe79688,highPaw?[-1.209,0,0]:[],10,11);
   g.sweep('Gold',palm,[p(x,0,.149),p(x,.01,.186),p(x,-.028,.223)],[0,1,0],t=>.019*(1-t),t=>.027*(1-t),goldTone,9,7)
  }
 }else{
  // 从腕骨的局部正轴建立掌面；张开的四指沿弧排布，最后一节向掌心勾回。
  const open=fore&&!left;
  // 腕方的四个锚点决定张力。掌骨分别指向观察者、上方和两侧，末节向掌心弯。
  const h=fore?1.148:.96;
  const from=q=>add(E,scale(q,r*h));
  const pose=open?
   [[-.096,-.071,.079,-.027,-.085,.024],[-.004,.15,.051,.081,.013,-.009],[.135,.069,.132,.068,-.078,-.01],[.083,-.066,.153,.046,-.091,-.021]]:
   fore?
   [[-.135,-.013,.138,-.017,-.099,.019],[-.026,-.09,.206,.025,-.119,-.026],[.115,-.049,.183,.026,-.105,-.043],[.186,.026,.097,.04,-.096,-.011]]:
   left?
   [[-.162,-.021,.079,-.028,-.081,.002],[-.038,-.131,.162,.015,-.075,-.008],[.115,-.07,.116,.032,-.082,-.02],[.099,.028,-.064,.06,-.041,-.052]]:
   [[-.116,-.061,.12,-.033,-.089,.012],[-.012,-.123,.192,.005,-.089,-.007],[.117,-.098,.131,.037,-.08,-.021],[.18,.003,.04,.058,-.074,.011]];
  const palmEnd=from(open?[.032,.023,.082]:fore?[.04,-.014,.09]:left?[-.027,-.047,.07]:[.042,-.06,.051]);
  const c0=mix(E,palmEnd,.647);
  const N=unit(sub(E,B)),up=unit(cross([1,0,0],N));
  // 掌丘向四根手指分流，虎口内收，鳞背外鼓。
  g.oval('Scale',palm,c0,scale(open?[.067,.07,.058]:[.089,.055,.06],r*h),(x,y,z)=>at(jade,.416+.137*y+.133*z+.062*cos(8*x+2*y)+.037*sin(17*y-3*x)),open?[-.08,.14,-.522]:[.28,-.04,.082],18,27,(x,y,z)=>[x*(1+.139*z),y-.13*z*(1-y*y),z*(1-.116*x*x)]);
  const palmLine=[mix(E,B,.28),E,palmEnd];
  g.wire('Scale',palm,palmLine,t=>r*(.043+.014*t+.005*cos(8*t)),(t,x,z)=>at(jade,.314+.109*t+.072*cos(t*11.3)+.089*z),16,10);
  for(const [j,row] of pose.entries()){
   const [x,y,z,i,b,c]=row;
   const tip=from([x,y,z]),back=from([x+i,y+b,z+c]),hook=unit([i,b,c]);
   const lateral=open?[x*.313,y*.29,.011]:[.24*x,.009,z*.11];
   const q=add(mix(c0,tip,.538),scale([lateral[0]*.37,.026,lateral[2]*.637],r));
   const P=[c0,add(mix(c0,q,.446),scale(lateral,r*.277)),q,add(mix(q,tip,.59),[.002,.007,.004]),tip];
   const pal=(t,x,z)=>at(jade,.313+.189*t+.107*z+.071*cos(26*t)+.042*sin(16*x+4*t));
   const radius=t=>r*((.041-.0221*t+.0043*sin(PI*t*4+.633))*(1-.98*ease(.949,1,t)));
   const joint=id+'Talon'+j;
   g.bone(joint,palm,q);
   const finger=t=>blend(palm,joint,ease(.28,.667,t));
   // 由指骨方向与屈指方向求旋转轴，收爪时弯向掌内。
   const inward=unit(sub(c0,back)),axis1=unit(cross(sub(tip,q),inward));
   (g.digits??=[]).push({name:joint,axis:axis1,index:j,fore,open});
   g.wire('Scale',finger,P,radius,pal,24,13,up);
   for(const u of [.381,.643,.832]){
    const f=curve(P,u),D=unit(sub(curve(P,u+.007),curve(P,u-.007)));
    const X=unit(cross(D,up)),Z=unit(cross(X,D));
    const surface=t=>add(f,add(scale(X,1.023*radius(u)*sin(t*tau)),scale(Z,1.023*radius(u)*cos(t*tau))));
    g.wire('Gold',()=>finger(u),surface,t=>r*.00121*(.71+.28*cos(t*tau)),goldTone,16,5,D);
    g.sweep('Scale',()=>finger(u),[mix(f,c0,.154),f,curve(P,u+.091)],Z,t=>.861*radius(u)*sin(PI*t)**.471,t=>1.147*radius(u)*sin(PI*t)**.6,(t,x,y)=>at(jade,.33+.194*t+.118*y),9,8)
   }
   const bend=open&&j===1?[.046,.102,.018]:open&&j===0?[-.083,.022,.063]:open&&j===2?[.091,.02,.031]:[.048*Math.sign(x),.008,.077];
   const start=mix(q,tip,.744),apex=add(mix(tip,back,.447),scale(bend,r));
   const ring=t=>mix(mix(start,apex,t),mix(apex,back,t),t);
   const axis=unit(cross(sub(back,start),sub(apex,start)));
   const R=t=>r*.0267*(.579+.433*ease(0,.134,t))*(1-t**1.384);
   const surf=g.sweep('Gold',joint,ring,axis,R,t=>R(t)*.784,(t,x,z)=>at(brass,.213+.311*t+.216*z-.101*x+.154*cos(5.1*x)),27,14,{warp:(t,x,z)=>[x,z*(1-.331*x*x)]});
   if(!g.lite)g.wire('Gold',joint,t=>surf(t,.21),t=>.00145*(1-t*t),0xffecb2,21,5);
  }
 }
}
export function limbs(g){for(const d of sides){arm(g,d,true);arm(g,d,false)}}
