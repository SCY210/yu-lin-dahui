import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,goldTone,mix} from './core.mjs';
function seal(g,i,Q){
 const bone='Sigil'+i;
 g.bone(bone,'Orbit',Q());
 const ring=(r,k)=>g.wire('Rune',bone,t=>Q(r*sin(t*tau),r*cos(t*tau),0),k,0xffcf72,52,5,Q.vec([0,0,1]));
 ring(.166,.0042);ring(.184,.0021);ring(.221,.0018);
 const node=(t,r,z=.001)=>Q(r*sin(t),r*cos(t),z);
 for(let j=0;j<16;j++){
  const t=tau*j/16,big=j%4===0;
  g.wire('Rune',bone,[node(t-.098,.19),node(t,big?.279:.217),node(t+.098,.19)],big?.0042:.0027,0xffc661,6,4,Q.vec([0,0,1]));
  g.wire('Rune',bone,[node(t-.112,.181),node(t,j%2?.159:.137),node(t+.112,.181)],.0026,0xffdb8a,6,4,Q.vec([0,0,1]));
  if(big)g.oval('Rune',bone,node(t,.213),[.012,.012,.012],0xffefa4,[],5,7);
 }
 if(i%2===0){
  // 三股风眼呈回旋状，和棱角分明的雷纹交替。
  for(let j=0;j<3;j++){
   const spin=t=>{
    const a=2.0943951*j+t*2.664-.484,r=.128*(1-t)**.824+.008;
    return Q(r*cos(a),r*sin(a),.002)
   };
   g.tube('Rune',bone,spin,23,7,(t,x,y)=>{
    const w=.0186*sin(PI*t)**.86+.002;
    return [x*w,y*w,0xb8fff0]
   },Q.vec([0,0,1]));
   g.wire('Rune',bone,t=>{
    const a=2.0943951*j+t*1.562-.291,r=.127-.074*t;
    return Q(r*cos(a),r*sin(a),.004)
   },t=>.0039*sin(PI*t),0xe2fff2,16,5);
  }
  return
 }
 const path=[[.064,.125],[-.046,.005],[.027,.007],[-.052,-.121]];
 for(let j=0;j<3;j++){
  const [a,b]=path.slice(j,j+2),A=Q(...a,.002),B=Q(...b,.002);
  g.tube('Rune',bone,t=>mix(A,B,t),4,7,(t,x,y)=>{
   const w=.015*(j===0?t:j===1?1:1-t)+.002;
   return [x*w,y*w,0xfff0ac]
  },Q.vec([0,0,1]));
 }
}
function arc(g,bone,P,Q,w,n,fork){
 let points=[P,Q];
 for(let i=0;i<n;i++){
  const list=[];
  for(let j=0;j<points.length-1;j++){
   const a=points[j],b=points[j+1],m=mix(a,b,.411+g.rand()*.18);
   const v=scale([g.rand()-.5,g.rand()-.5,g.rand()-.5],hypot(...sub(b,a))*.432);
   list.push(a,add(m,v))
  }
  points=[...list,Q];
 }
 g.wire('Bolt',bone,points,t=>w*(.36+.72*sin(PI*t)),0xffeeff,points.length*2,5);
 g.wire('Aura',bone,points,t=>2.79*w*(.41+.636*sin(PI*t)),0xbc73ff,points.length*2,5);
 for(let j=0;j<fork;j++){
  const a=points[Math.floor((.11+.78*g.rand())*points.length)];
  arc(g,bone,a,add(a,scale([g.rand()-.5,g.rand()-.41,g.rand()-.5],w*67)),w*.461,3,0);
 }
}
export function storm(g){
 const {kid,high,head:p}=g;
 if(kid){
  const Q=[.156,1.407,1.111];

  g.spark=Q;
  g.bone('Light','base',Q);
  g.oval('Bolt','Light',Q,[.019,.019,.019],0xf9eeff,[],8,10);
  for(let i=0;i<6;i++)arc(g,'Light',Q,add(Q,scale([g.rand()-.5,g.rand()-.5,g.rand()-.5],.31)),.0043,3,0);
 }else{
  const [a,b]=g.tips;
  g.bone('Light','Head',mix(a,b,.5));
  arc(g,'Light',a,b,.0058,5,4);
  const mid=add(mix(a,b,.436),[0,.162,.024]);
  arc(g,'Light',a,mid,.0032,4,2);arc(g,'Light',mid,b,.0032,4,2)
 }
 if(high){
  const K=frame([.251,2.082,.242],1,[0,-.851,0]);
  g.bone('Orbit','Chest',K());
  const R=1.443;
  const point=(a)=>K(sin(a)*R,cos(a)*R,0);
  for(let j=0;j<2;j++)g.wire('Rune','Orbit',t=>K(sin((t-.5)*3.836)*(R+.026*j),cos((t-.5)*3.836)*(R+.026*j),0),j?.0013:.0028,0xffc275,96,5,K.vec([0,0,1]));
  for(let i=0;i<6;i++){
   const a=[-1.813,-1.311,-.812,.812,1.311,1.813][i];
   seal(g,i,frame(point(a),1,[0,-.851,0]));
  }
 }
 const O=[0,kid?.362:.542,0];g.bone('Wind','base',O);
 for(let j=0;j<3;j++){
  const height=kid?.259:.468,R=kid?.994:1.524;
  const F=t=>{
   const a=2.0944*j+t*2.844,r=R*(.764+.367*t);
   return [r*.663*sin(a),.024+height*(t+.604*sin(1.412*a)**2),r*cos(a)];
  };
  g.sweep('Wind','Wind',F,t=>[sin(2.0944*j+t*2.844),0,cos(2.0944*j+t*2.844)],t=>.017*sin(PI*t)**.81,t=>.006*sin(PI*t),(t,x,z)=>tint(0x169a9a,0xc0fff0,sat(.57+.36*x+.263*sin(t*9))),48,7);
  g.wire('Wind','Wind',t=>add(F(t),[0,.041+.074*sin(t*5.7),0]),t=>.004*sin(PI*t),0x92fcea,40,4);
 }
}
