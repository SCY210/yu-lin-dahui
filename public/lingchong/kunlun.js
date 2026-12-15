/* 昆仑三护法的写实造型。Q 版及孵化与互动文案仍由原有 pets 脚本负责。 */
(function(scope){
'use strict';
const {sin,cos,abs,min,max,PI}=Math,tau=2*PI;
const moon=[0x243450,0x829cbb,0xc0d9ea,0xf1fffa],snow=[0x718094,0xb6c1cc,0xe8eced,0xfffcf4],
 pearl=[0x968675,0xdac6a9,0xffedcd,0xfffcf4],smoke=[0x14162d,0x2a3450,0x535f7e,0x96a6bf],
 ash=[0x252031,0x545365,0x807f8d,0xc6cad5],onyx=[0x100d17,0x1d1924,0x2a2a3a,0x4f5661],
 ivory=[0x797081,0xcabda9,0xede4cf,0xfff9ec],coral=[0x452a39,0xb05d5b,0xf2bc9e],
 frost=[0x152044,0x255482,0x649fd3,0x93ebfa,0xdbfffe],mint=[0x062b36,0x07636f,0x20b2b1,0xcffff2],
 leaf=[0x122b31,0x125746,0x4d9763,0xafd56a],jade=[0x071f2c,0x075542,0x21a273,0xb6f3a5],
 copper=[0x29121a,0x7b381b,0xe99628,0xffe68d];

// 同屏同阶的护法共享不可变网格，不共享关节和受击材质。离场时最后一只负责释放。
const cache=new Map();
function build(K,kind,stage,compact=false){
 const touch=!compact&&!!scope.LingMotion?.mobile;
 const key=kind+':'+stage+':'+(compact?'small':touch?'touch':'full'),ready=cache.get(key);
 const A=scope.LingShanhai.atelier(K.THREE,stage,compact,ready?.geometries);
 const {g,body,V,C,group,patch,profile,high,baby,gold,ink,white}=A;
 // 触屏近景按轮廓分配采样点。眼睛、耳廓、关节仍用同一骨架，细线不做高密度圆管。
 function res(n,lo){return touch?max(lo,Math.round(n*.46)):n}
 function tube(o,pal,p,d,mode,n,m,up){
  A.tube(o,pal,p,d,mode,res(n,3),res(m,p.length-1),up);
 }
 function loft(o,pal,p,mode,n,m){
  A.loft(o,pal,p,mode,res(n,5),res(m,p.length));
 }
 function loop(o,x,y,z,rx,ry,r,tilt,pal,n){
  if(!touch)return A.loop(o,x,y,z,rx,ry,r,tilt,pal,n);
  const pts=[],count=max(9,Math.ceil(n*.68));
  for(let i=0;i<=count;i++){
   const a=tau*i/count,b=ry*sin(a);
   pts.push([x+rx*cos(a),y+b*cos(tilt),z+b*sin(tilt)]);
  }
  A.wire(o,pal,pts,r,3,3,count);
 }
 function dot(o,c,x,y,z,r){
  if(touch)A.oval(o,c,x,y,z,r,r,r,5,0,0,6,3);
  else A.dot(o,c,x,y,z,r);
 }
 const wolf=kind==='wolf',panda=kind==='panda',cat=kind==='leopard';
 const rank=(a,b,c)=>baby?a:high?c:b;
 const root=group(body),neck=group(root),head=group(neck),jaw=group(head,0,-.116,.154),crest=group(head),
   mouth=group(head),top=group(head),tail=group(root),hand=group(root);
 const eyes=[],wings=[],motion=[],sides=[-1,1];
 head.userData.part='head';tail.userData.part='tail';
 const fixed=o=>{o.userData.staticFeather=true;return o};
 function half(parent,s,x=0,y=0,z=0){
  const n=fixed(group(parent,x*s,y,z));n.scale.x=s;return n;
 }
 function oval(o,col,x,y,z,a,b,c,mode=0,tilt=0,turn=0){
  const r=max(a,b,c),n=r<.042?8:r<.119?12:r<.215?16:24;
  A.oval(o,col,x,y,z,a,b,c,mode,tilt,turn,res(n,6),res(Math.ceil(n*.652),4));
 }
 function rim(o,p,w=.008,col=gold,mode=3){
  A.wire(o,col,p,w,mode,touch?3:5,touch?p.length:max(8,p.length*2));
 }
 function arc(o,pal,p,d=.61,mode=1){
  tube(o,pal,p,d,mode,8,max(8,(p.length-1)*3));
 }
 // 毛尖从侧缘分岔，主束保留体积；小窗只减采样和细丝，动作与触点不换骨架。
 function tuft(o,pal,p,d=.72,tip=snow){
  arc(o,pal,p,d);
  if(compact||touch)return;
  for(let j=0;j<3;j++){
   const h=[-.81,.57,.84][j];
   const q=p.map(([x,y,z,r],i)=>{
    const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1];
    const f=i/(p.length-1),k=h*(r+.026*f*f)/(Math.hypot(dx,dy)||1);
    return [x-dy*k,y+dx*k,z+r*d*(j===1?.83:.591)+.022*f*f*(j-1),.001+r*(j===1?.061:.043)];
   });
   tube(o,j===1?tip:pal,q,1,1,4,8);
  }
 }
 function crystal(o,pal,x,y,z,r){
  const n=fixed(group(o,x,0,z));
  loft(n,pal,[[y-r*1.54,0,0,0],[y-r*.144,r,r*.733,0],[y+r*.204,r*.874,r*.577,0],[y+r*1.59,0,0,0]],4,8,7);
  dot(o,white,x-r*.281,y+r*.19,z+r*.61,r*.123);
 }
 function crescent(o,x,y,z,r,col){
  const p=[];
  for(let j=0;j<=8;j++){
   const u=j/8,a=PI*(1.31*u-.155);
   p.push([x-r*cos(a),y-r*sin(a),z+.326*r*sin(a),r*(.012+.204*sin(PI*u))]);
  }
  tube(o,col,p,.52,3,7,18);
 }
 function gaze(f,x,y,z,slant,size,col){
  const orbit=group(f,x,y,z);orbit.rotation.set(0,panda?.29:.427,slant,'YXZ');
  orbit.scale.setScalar(size*(baby?1.109:1));
  const lid=group(orbit,0,0,0,'眼睑');eyes.push(lid);
  const a=baby||panda?.094:.106,h=baby||panda?.077:.057;
  patch(lid,ink,res(7,4),res(22,14),6,(t,u,v)=>V(a*1.19*u*t,h*1.12*v*t*(1-.36*u*u),.031*(1-t*t)));
  patch(lid,col,res(8,4),res(24,16),1,(t,u,v)=>V(-.005+a*u*t,h*.951*v*t*(1-.31*u*u),.027+.024*(1-t*t)),
   (t,u,v)=>.77-.48*v+.172*cos(19*u+7*v));
  const sizeX=baby||panda?.049:wolf?.032:.026;
  oval(lid,0x110e1c,-.015,.009,.047,sizeX,h*.891,.014,6);
  dot(lid,white,-.044,.027,.063,.017);dot(lid,0xf8ecbc,.016,-.024,.059,.009);
  if(!panda){
   arc(lid,ink,[[-.112,.003,.013,.002],[-.059,h*.899,.029,.012],[.057,h*.924,.022,.018],[.157,.08,-.02,0]],.43,6);
   arc(lid,snow,[[-.079,-.036,.016,0],[.052,-h*1.18,.013,.011],[.14,-.014,-.006,0]],.64);
  }
 }
 function ears(s){
  const f=group(head,s*(panda?.312:cat?.241:.218),panda?.269:cat?.227:.191,panda?-.076:-.046,'耳');
  f.userData.s=s;f.userData.part='wing';wings.push(f);
  const e=half(f,s);
  if(wolf){
   const h=baby?.367:.398;
   const edge=[[0,.006,-.04,.126],[.052,.114,-.051,.149],[.104,h*.76,-.069,.073],[.161,h,-.104,0]];
   tuft(e,smoke,edge,.715,moon);
   arc(e,coral,[[.021,.056,.053,.019],[.067,.106,.067,.078],[.139,h*.876,-.047,0]],.41);
   for(let j=0;j<4;j++)arc(e,j%2?moon:snow,[[.034,.024,.073,.02],[.044+j*.029,.087,.067,.03],
    [.09+.041*j,.129+.019*j,.036,.014],[.084+j*.041,.192+j*.016,-.042,0]]);
  }else if(cat){
   oval(e,smoke,.023,.039,0,.135,.149,.081,0,-.451);
   oval(e,snow,.037,.06,-.061,.069,.056,.023,0,.31);
   oval(e,coral,.031,.04,.039,.096,.107,.052,0,-.44);
   for(let j=0;j<4;j++)arc(e,snow,[[0,.003,.074,.026],[.041*j,.061,.084,.031],[.028*j,.13,.066,0]]);
  }else{
   oval(e,onyx,.003,.017,-.011,.168,.172,.12,0,-.639);
   oval(e,0x252334,.011,.029,.067,.104,.104,.044,6);
   for(let j=0;j<5;j++){
    const a=j*.513;
    arc(e,onyx,[[0,.021,-.015,.064],[.109*cos(a),.019+.102*sin(a),.031,.057],[.177*cos(a),.03+.179*sin(a),.064,0]]);
   }
  }
 }
 function paw(o,s,col,wide=false){
  const w=wide?.131:.092;
  oval(o,col,0,.071,.032,w*1.202,.086,.134);
  if(wide)for(const k of sides)oval(o,smoke,k*.057,.124,.076,.019,.012,.026,6);
  for(let k=-1;k<=1;k++){
   const z=.127-.017*abs(k);
   oval(o,col,k*w*.66,.056,z,w*.515,.056,.086);
   if(wolf&&!baby)arc(o,ivory,[[k*.06,.048,z+.031,.021],[k*.067,.043,z+.087,.015],[k*.073,.027,z+.106,0]],.92,4);
  }
  if(!baby)for(let k=0;k<3;k++){
   const x=s*(.038+.026*k);
   arc(o,col,[[.016*s,.144,.012,.021],[x,.18,-.054,.043],[x*1.38,.239+.019*k,-.142,.023],[x*1.62,.25+.041*k,-.191,0]]);
  }
 }
 // 雪豹的腕口、脚背和四趾用一张连续曲面：趾缝压进毛皮而不是把脚趾接成圆珠。
 function snowPaw(foot,s,front){
  const fur=[0xc9d2d7,0xf5f4ed,0xe9eff0,0xf1f3ee,0xc3cfda];
  // 高度、横宽、后沿、前沿。后沿沿跟腱升高，最宽处在趾掌不是腕口。
  const path=[
   [.006,.001,-.024,-.023],[.008,.061,-.078,.119],[.02,.105,-.105,.171],[.036,.133,-.118,.205],
   [.062,.14,-.121,.208],[.084,.133,-.109,.192],[.105,.112,-.084,.146],[.127,.086,-.072,.09],
   [.151,.071,-.06,.068],[.177,.066,-.057,.061],[.202,.061,-.061,.05],[.226,.036,-.033,.029],
   [.242,.001,-.019,-.018]];
  const width=rank(.981,1,1.012)*(front?1:.931),sole=rank(.931,1,1.021)*(front?1:1.04);
  const smooth=x=>x*x*(3-2*x);
  const blend=(a,l,h)=>{const u=max(0,min(1,(a-l)/(h-l)));return smooth(u)};
  function groove(x){
   const a=(x+.065)/.019,b=(x+.003)/.016,c=(x-.062)/.019;
   return max(Math.exp(-a*a),Math.exp(-b*b),Math.exp(-c*c));
  }
  function surface(t,u,v){
   const [y,w,heel,toe]=profile(path,t),x=u*w*(.966+.034*v);
   const z=(heel+toe)*.5+(toe-heel)*.5*(v>0?Math.pow(v,.783):v);
   const frontRise=blend(v,-.16,.64)*blend(y,.016,.047)*(1-blend(y,.083,.133));
   const seam=groove(x)*frontRise;
   return V(x*width,y-.01*seam,sole*(z-.024*seam)-.019*s*x);
  }
  patch(foot,fur,compact?44:touch?13:20,compact?45:touch?19:31,0,surface,
   (t,u,v)=>{
    const [y,w]=profile(path,t),x=u*w*(.966+.034*v);
    return .94+.06*max(0,v)-.34*groove(x)*blend(v,-.17,.54)*blend(y,.016,.047)*(1-blend(y,.096,.156));
   });
 }
 // 雪豹头骨：用同一张曲面定位眼眶、泪线和额斑。斑纹只染在毛面上，不做悬起的黑珠。
 function snowFace(){
  const fur=[0xa0b0c2,0xecf1f3,0xf3f4f2,0xd4dee6,0xaab8cc,0x8293ad];
  const slate=[0x243146,0x313d52,0x55647b],velvet=[0x756473,0xc99491,0xf2d6c6];
  const shape=[[.001,.001,.017],[.276,.216,.041],[.357,.285,.027],[.369,.298,.012],
   [.36,.297,0],[.326,.269,-.006],[.266,.214,-.017],[.177,.153,-.029],[.001,.001,-.034]];
  const section=y=>profile(shape,min(1,max(0,(y+.282)/.597)));
  const sq=x=>x*x;
  // 鼻梁向前自然抬起，嘴边的两片白绒仍然连在脸上；耳根和颧骨处收浅。
  const muzzle=(x,y)=>.04*Math.exp(-sq(x/.096)-sq((y+.101)/.087))
   +.075*Math.exp(-sq((abs(x)-.082)/.101)-sq((y+.153)/.068));
  function skin(x,y,lift=0){
   const [w,d,z]=section(y);
   return z+d*Math.sqrt(max(0,1-sq(x/w)))+muzzle(x,y)+lift;
  }
  function mark(f,x,y,a,b,angle,col=slate){
   patch(f,col,2,compact?17:touch?7:13,0,(t,u,v)=>{
    const dx=u*a*t,dy=v*b*t,X=x+dx*cos(angle)-dy*sin(angle),Y=y+dy*cos(angle)+dx*sin(angle);
    return V(X,Y,skin(X,Y,.003));
   });
  }
  function trace(f,p,pal,depth=.68,mode=1){
   arc(f,pal,p.map(([x,y,r,d])=>[x,y,skin(x,y,d||.003),r]),depth,mode);
  }
  patch(head,fur,compact?42:touch?15:30,compact?68:touch?29:54,0,(t,u,v)=>{
   const y=.597*t-.282,[w,d,z]=section(y),x=-v*w;
   return V(x,t>.875?.316-.076*(1-t)*8*(1-t)*8:y,z+u*d+(u>0?muzzle(x,y)*min(1,u*2):0));
  });
  const nose=skin(0,-.099)+.031, bridge=fixed(group(head,0,-.098,nose+.005));
  // 宽而短的玫瑰色鼻镜，浅粉鼻脊下留两道暗色鼻孔。
  loft(bridge,[0x302435,0x392937,0x744654,0xd78e88,0x503745],
   [[-.045,0,0,.001],[-.027,.035,.017,.007],[.004,.066,.029,0],[.021,.057,.024,-.007],[.029,0,0,-.017]],0,18,11);
  oval(bridge,0xf6d8cb,-.018,.012,.024,.016,.004,.004,5);
  const lip=skin(0,-.18)+.011;
  oval(head,ink,0,-.184,lip-.069,.119,.021,.073,6);
  oval(jaw,[0x8e9ca9,0xe2e6e5,0xfffcf4],0,-.084,lip-.249,.123,.051,.098);
  oval(jaw,coral,0,-.07,lip-.25,.069,.021,.107);
  for(const s of sides){
   const f=half(head,s);
   oval(f,[0xb0becd,0xe3e8ea,0xfffcf4,0xf5f2e8],.071,-.149,lip-.047,.107,.061,.084,0,.033,.126);
   oval(f,0x281f2e,.043,-.104,nose+.023,.014,.006,.008,6,.29);
   arc(f,ink,[[0,-.127,nose+.011,.006],[.003,-.17,lip+.022,.006],[.053,-.205,lip+.01,.005],[.116,-.192,lip-.004,.005],[.151,-.162,lip-.033,0]],.9,6);
   for(const [x,y] of [[.078,-.127],[.105,-.134],[.091,-.15],[.123,-.15]])dot(f,smoke,x,y,lip-.046+.084*Math.sqrt(max(0,1-sq((x-.071)/.107)-sq((y+.149)/.061))),.005);
   for(let i=0;i<3;i++){
    const y=-.136-.014*i,x=.104+.009*i;
    arc(f,snow,[[x,y,lip+.022,.0025],[.207,y+.016-.009*i,.38,.0024],[baby?.294:.342,y+.023-.031*i,.317,0]],1);
   }
   if(!baby)arc(f,ivory,[[.096,-.177,lip-.023,.014],[.099,-.198,lip-.025,.014],[.089,-.222,lip-.029,0]],.9,3);
   // 泪沟、眼线和眉间的短纹沿眼眶生长。深色留在眼角，不把眉毛做成两片厚甲。
   trace(f,[[.094,.019,.004],[.088,-.016,.009],[.114,-.065,.013],[.146,-.112,.009],[.151,-.14,0]],slate);
   if(!baby)trace(f,[[.09,.071,0],[.139,.095,.009],[.188,.113,.013],[.228,.114,.008],[.26,.106,0]],slate);
   trace(f,[[.219,.047,.004],[.26,.072,.012],[.306,.107,0]],slate);
   if(!baby)trace(f,[[.183,-.029,0],[.215,-.029,.008],[.279,.009,.006],[.302,.031,0]],smoke);
   for(const [x,y,a,b,w] of [[.053,.111,.011,.022,.47],[.082,.159,.013,.024,.54],[.135,.18,.015,.022,.99],
    [.114,.232,.012,.009,.87],[.045,.244,.011,.013,.34],[.191,.157,.012,.021,1.08],[.253,.1,.009,.013,.77],
    [.196,-.066,.012,.015,.49],[.244,-.044,.015,.014,.18],[.269,-.079,.012,.011,.14],[.212,-.111,.013,.011,.19],
    [.296,-.043,.009,.018,.072],[.282,.032,.011,.009,.29],[.179,-.099,.007,.008,0]]){
    if(!compact||a>=.011)mark(f,x,y,a,b,w);
   }
   const ex=baby?.151:.157,ey=baby?.016:.02,ez=skin(ex,ey),a=baby?.078:.073,h=baby?.072:.052;
   const lid=group(f,ex,ey,ez,'眼睑');eyes.push(lid);
   // 眼球在独立的眼睑关节内，沿鼻梁曲率弯折，眨眼时仍留出细眼线。
   const lens=(u,v,t)=>{
    const x=u*t*a,y=v*t*h*(1-(baby?.12:.35)*u*u)+x*(baby?.021:.181);
    return V(x,y,skin(ex+x,ey+y,.006+.027*(1-t*t))-ez);
   };
   patch(lid,ink,compact?9:touch?4:6,compact?49:touch?18:32,6,(t,u,v)=>lens(u,v,t*1.1));
   const iris=[0x0b2637,0x2e727f,0x5bc8c2,0x89e2cc,0x256675,0x17334a];
   patch(lid,iris,compact?11:touch?5:9,compact?48:touch?18:33,1,(t,u,v)=>{
    const p=lens(u,v,t*.927);p.z+=.003;return p;
   },(t,u,v)=>.93-.46*v*t+.12*cos(15*u+8*v));
   const px=baby?.698:.578,py=baby?.733:.78;
   patch(lid,0x0b1626,compact?9:touch?4:6,compact?44:touch?15:24,6,(t,u,v)=>{
    const p=lens(px*u-.073,py*v+.03,t);
    p.x-=.006*(1-t);p.z+=.009;return p;
   });
   const sparkle=(u,v,r,c)=>{
    const p=lens(u,v,1);
    dot(lid,c,p.x,p.y,p.z+.011,r);
   };
   sparkle(-.315,.396,baby?.016:.012,white);sparkle(.212,-.335,.005,0xb7f9ec);
   // 脸颊是贴着颧骨向后收的短绒。细毛只在桌面近景生成，侧脸不伸出长角。
   for(let j=0;j<6;j++){
    const t=j/5,y=.059-.185*t,x=.291-.023*t,z=skin(x,y)-.068;
    const p=[[x-.061,y,z,.023],[x+.008,y-.024,z-.027,.068],[.334-.025*t,y-.035-.045*t,z-.088,.057],
      [.372-.04*t+.011*cos(4*j),y-.053-.064*t,z-.135,.031],[.407-.061*t,y-.035-.087*t+.019*cos(4*j),z-.191,0]];
    const color=j===0?[0x8995ad,0xb2c6d9,0x90abc5]:j===2?[0xaabfd3,0xfaf8ee,0xc2cfda]:[0xadbdca,0xeaf0f1,0xfefdfa];
    if(j%2)tuft(f,color,p,.924);else arc(f,color,p,.908);
   }
   // 圆、矮、背面留白眼斑。耳绒顺着耳缘长，腾出里面的暖灰粉色。
   const ear=group(head,s*(baby?.234:.247),baby?.202:.19,-.059,'耳');
   ear.userData.s=s; ear.userData.part='wing';wings.push(ear);
   const e=half(ear,s),er=baby?.119:.103;
   oval(e,smoke,.023,.039,0,er,er*1.07,.064,0,-.37,.18);
   oval(e,snow,.021,.063,-.052,er*.53,er*.43,.016,0,.17,.18);
   oval(e,snow,.027,.039,.023,er*.869,er*.914,.052,0,-.442,.18);
   oval(e,velvet,.024,.049,.043,er*.657,er*.638,.036,0,-.39,.18);
   for(let j=0;j<4;j++)arc(e,snow,[[-.024+.016*j,-.015,.026,.008],[.002+.016*j,.014,.067,.017],
    [.024+.017*j,.054+.012*cos(2*j),.078,0]],.728);
  }
  const front=skin(0,.162);
  crystal(crest,mint,0,.162,front+.011,baby?.028:.034);
  if(high)for(let k=-1;k<=1;k++){
   const jewel=fixed(group(crest,k*.078,.275-.023*abs(k),.111));jewel.rotation.z=-k*.389;
   crystal(jewel,frost,0,.057,0,.055-.013*abs(k));
  }
  top.position.set(0,.484,-.011);mouth.position.set(0,-.166,nose+.041);
 }
 function face(){
  if(cat)return snowFace();
  loft(head,wolf?moon:snow,[[-.267,0,0,.041],[-.196,.212,.211,.039],[-.096,.294,.252,.029],
   [.062,.34,.292,0],[.178,.305,.236,-.02],[.257,.211,.171,-.051],[.317,0,0,-.074]],0,24,20);
  const nose=wolf?rank(.387,.493,.528):baby?.345:.374;
  tube(head,snow,[[0,.079,.077,.131],[0,.004,.221,.162],[0,-.061,nose-.114,.134],
    [0,-.108,nose,.089],[0,-.106,nose+.04,0]],.756,0,15,14,[0,1,0]);
  oval(head,ink,0,-.179,nose-.112,.14,.037,.119,6);
  oval(jaw,snow,0,-.112,nose-.263,.14,.058,.139);
  oval(jaw,coral,0,-.08,nose-.238,.092,.032,.108);
  const cap=fixed(group(head,0,-.076,nose));
  if(cat)cap.scale.set(.793,.759,.855);
  loft(cap,ink,[[-.068,.022,.023,.013],[-.024,.082,.041,.013],[.003,.094,.044,0],[.026,.061,.036,-.018],[.032,0,0,-.019]],6,16,10);
  oval(head,0x9393a1,-.027,-.062,nose+.032,.023,.006,.003,5);
  if(cat)oval(head,coral,0,-.078,nose+.043,.046,.017,.007,6);
  for(const s of sides){
   const f=half(head,s);
   const iris=wolf?(high?frost:copper):mint;
   oval(f,snow,.069,-.145,nose-.054,.105,.069,.085);
   arc(f,ink,[[0,-.116,nose+.017,0],[0,-.174,nose+.022,.006],[.081,-.196,nose,.005],[.152,-.169,nose-.052,0]],.72,6);
   for(let i=0;i<3;i++){
    const u=i/2;
    dot(f,smoke,.081+.027*i,-.133-.026*u,nose+.021-.024*u,.006);
    if(!baby)arc(f,snow,[[.09,-.137-.027*u,nose+.014,.004],[.214,-.132-.031*u,nose+.034,.003],
      [.364,-.161-.051*u,nose+.067,0]],1,1);
   }
   if(!baby)arc(f,ivory,[[.108,-.163,nose-.041,.022],[.112,-.202,nose-.045,.021],[.087,-.258,nose-.044,0]],.941,3);
   tuft(f,cat?snow:smoke,[[.021,.151,.236,0],[.084,.176,.204,.063],[.222,.201,.077,.069],
      [.302,.283,-.059,.04],[.373,wolf?.387:.267,-.166,0]],.658,moon);
   arc(f,cat?smoke:moon,[[.037,.074,.285,.017],[.166,.118,.251,.061],[.267,.128,.156,.056],
      [.358,.177,-.017,0]],.565);
   gaze(f,cat?.171:.164,.035,cat?.251:.263,baby?.031:wolf?.211:.186,cat?.857:.941,iris);
   if(wolf){
    arc(f,smoke,[[.086,.027,.275,0],[.171,-.032,.264,.017],[.227,-.066,.209,.015],[.319,-.032,.137,0]],.69);
    tuft(f,snow,[[.06,.062,.28,.009],[.143,.127,.259,.029],[.264,.162,.148,.029],
     [.293,.156,.032,.017],[.36,.196,-.134,0]],.62);
   }else{
    // 颊边泪纹和额上断斑分开画，不能压住活动眼睑。
    arc(f,onyx,[[.086,.016,.287,.007],[.106,-.027,.294,.013],[.144,-.088,.257,.012],[.173,-.152,.221,0]],.686);
    for(let i=0;i<4;i++){
     const x=.077+.049*i;
     oval(f,smoke,x,.17+.03*sin(i*1.6),.233-.025*i-.009*i*i,.022,.028,.017,6,-.33);
     oval(f,smoke,.216+.028*i,-.061+.023*sin(i*2),.214-.029*i,.017,.024,.016,6,.29);
    }
   }
   const n=baby?4:wolf?11:7;
   for(let i=0;i<n;i++){
    const t=i/(n-1),y=.119-.315*t,z=.136-.041*sin(3*t),a=(wolf?.541:.401)*(baby?.851:1);
    const p=[[.135,y,z-.087,.056],[.24,y-.034,z,.088],[.334,y-.065-.052*t,z-.046,.068],
      [a*.849,y-.051-.099*t+.045*sin(i*1.63),z-.207,.046],[a+.038*sin(12*t),y+.075-.25*t+.041*cos(1.71*i),z-.431-.113*t,0]];
    const color=i===0||wolf&&i===5?smoke:i%3===0?moon:snow;
    if(i%2)tuft(f,color,p,.813);else arc(f,color,p,.842);
   }
   ears(s);
  }
  if(wolf){
   for(const s of sides){
    const f=half(head,s);
    tuft(f,smoke,[[0,.122,.261,.008],[.066,.199,.199,.045],[.104,.263,.083,.045],
     [.156,.327,-.121,.03],[.172,.436,-.279,0]],.727,moon);
   }
   if(!baby){
    crescent(crest,0,.244,.269,.074,high?moon:gold);
    crystal(crest,high?frost:gold,0,.209,.287,.019);
    for(const s of sides){
     const n=half(head,s);
     arc(n,moon,[[.034,.137,.279,.016],[.055,.231,.212,.037],[.09,.289,.111,.045],[.11,.386,-.096,0]],.834);
    }
   }
  }else{
   crystal(crest,mint,0,.196,.231,baby?.032:.041);
   if(high)for(let k=-1;k<=1;k++){
    const p=fixed(group(crest,k*.095,.311-.035*abs(k),.111));p.rotation.z=-k*.45;
    crystal(p,frost,0,.049,0,.059-.013*abs(k));
   }
  }
  top.position.set(0,wolf?.633:.484,-.011);mouth.position.set(0,-.166,nose+.052);
 }
 // 梅花斑按躯干的经纬线描边。斑点贴合腰线，转身时不会浮在皮毛以外。
 function trunk(hip,len,r){
  const skin=group(root,0,hip,0);
  const path=cat?[[.051,0,0],[.077,.832,.072],[.057,1.022,.076],[.031,.941,.071],[.033,.879,.062],
   [.04,.921,.068],[.061,1.067,.074],[.043,.959,.092],[.024,0,0]]:[[.048,0,0],[.074,.789,.116],[.046,1.027,.123],[.027,.916,.093],[.043,.805,.059],
   [.02,.836,.077],[.053,1.017,.087],[.04,.861,.08],[.017,0,0]];
  const surface=(t,x,y,offset=0)=>{
   const [h,w,d]=profile(path,t);
   return V(x*(r*w+offset),h+y*(r*(w+d)+offset),len*(.5-t));
  };
  // 轻量躯干不能过度抽稀，否则细小的环斑会掉进弦面。
  patch(skin,snow,compact?63:touch?22:34,compact?54:touch?18:26,0,(t,x,y)=>surface(t,x,y));
  const data=A.raw(skin),dye=C(wolf?0x425979:0x747787),cream=C(0xfff6e1),fluff=C(0xd7e3ea);
  for(let i=0;i<data.p.length;i+=3){
   const x=data.p[i],y=data.p[i+1],z=data.p[i+2];
   const u=min(1,max(0,(y/r+.091+.111*cos(19*z)+.039*sin(31*x))*.911));
   const c=fluff.clone().lerp(dye,u*(wolf?.993:.59)).lerp(cream,min(1,max(0,-y/r-.134)));
   data.c[i]=c.r;data.c[i+1]=c.g;data.c[i+2]=c.b;
  }
  if(cat){
   // 断环按躯干上的弧长铺设。用低起伏浅灰底和深色缺口替代悬在皮肤上的管圈。
   for(const s of sides)for(let row=0;row<(compact?3:4);row++)for(let j=0;j<7;j++){
    if(compact&&(j===0||j===6&&row===0))continue;
    const n=j+row*7+(s<0?2:0),a=-.401+row*(compact?.748:.54)+.094*cos(3*j+row*2);
    const f=.142+.112*j+.048*(row%2)+.012*sin(n*3);
    const w=(baby?.044:.036)+.006*cos(n*2.7),h=(baby?.142:.175)+.027*sin(n*1.584);
    const rot=n*2.493,hue=high&&n%4===0?[0x596d8d,0x395b83,0x84b7c3]:[0x718294,0x364459,0x5b6272];
    patch(skin,hue,2,compact?24:touch?12:18,0,(t,x,y)=>{
     const u=Math.atan2(y,x)+rot,cut=.612+.372*cos(u-rot);
     const grain=1+.12*sin(3*u+n)+.075*cos(5*u-n);
     const size=grain*(.62+(t-.5)*(.64+.17*cos(3.2*u+n))*cut);
     const b=a+sin(u)*h*size;
     return surface(f+cos(u)*w*size,s*cos(b),sin(b),.004+.001*sin(t*PI));
    });
   }
  }else for(const s of sides){
   const f=half(skin,s);
   for(let j=0;j<6;j++){
    const z=.362-.11*j,y=r*(.374+.076*sin(j*2.298));
    arc(f,j%3?moon:smoke,[[r*.63,y+.069,z,.012],[r*.89,y,z-.048,.065],
      [r*.915,y-.068,z-.111,.053],[r*.98,y-.097,z-.249,0]],.724);
   }
  }
 }
 function quadruped(){
  const hip=rank(.482,cat?.602:.755,cat?.681:.876),length=rank(.964,cat?1.567:1.482,cat?1.749:1.566);
  const r=baby?.284:wolf?.307:.288;
  trunk(hip,length,r);
  const y=hip+rank(.27,cat?.257:.421,cat?.312:.493),z=length*.451;
  neck.position.set(0,y,z);head.scale.setScalar(cat?rank(1.12,1.023,1.045):rank(1.086,.934,.97));
  if(cat)motion.push((t,b,k,w)=>{
   neck.rotation.y+=.21*(1-w);neck.rotation.z+=baby?.074*(1-k):0;
   neck.position.y=y+.011*b-.048*w+.037*k;
  });
  tube(root,snow,[[0,hip-.121,.272,r*.7],[0,hip+.051,.346,r],[0,y-.203,z-.183,r*.93],[0,y+.031,z,.137]],1.127,0,18,16);
  face();
  for(const s of sides){
   const f=half(root,s);
   const n=cat?0:baby?5:12;
   for(let i=0;i<n;i++){
    const t=i/(n-1),ang=t*1.75,dx=sin(ang),dz=cos(ang),a=y-.081-.042*i/n;
    const end=hip-(wolf?.343:.224)+.317*t+.041*cos(12*t)+.042*sin(i*1.76);
    const points=[[.107*dx,a,z+.076*dz-.119,.026],[.237*dx,a-.103,z+.19*dz-.177,.106],
     [.327*dx,end+.226,z+.279*dz-.221,.103],[.381*dx,end+.091,z+.277*dz-.277,.059],
     [.427*dx+.051*sin(11*t),end,z+.311*dz-.335-.196*t-.038*cos(i*1.27),0]];
    if(i%2)tuft(f,wolf?(i%4===1?snow:moon):snow,points,.792,snow);else arc(f,i===6&&wolf?moon:snow,points,.891);
   }
   if(cat)for(let i=0;i<5;i++){
    const t=i/4,xe=.018+t*.274,back=.116*t;
    const p=[[xe*.584,y-.026,z-.071,.024],[xe,y-.119,z-.02-back,.082],
     [xe+.042,y-.188,z+.057-back,.105],[xe+.058,y-.283+t*.054,z+.082-back,.069],
     [xe+.09*t,y-.463+.118*t+.026*cos(i*3),z+.033-back,0]];
    const pal=i%2?snow:[0x8497a7,0xdee6ea,0xf7f8f2,0xc0ccd6];
    if(i===2)tuft(f,pal,p,.786);else arc(f,pal,p,.81);
   }
   if(!baby){
    rim(f,[[0,hip+.118,z+.174],[.139,hip+.207,z+.103],[.261,hip+.247,z-.087],[.249,hip+.337,z-.166]],.012);
    const color=wolf?frost:mint;
    arc(f,color,[[.021,hip+.126,z+.151,.012],[.074,hip+.087,z+.169,.027],
      [.124,hip+.057,z+.159,.019],[.193,hip+.082,z+.094,0]],.721,4);
   }
  }
  if(!baby){
   const jewel=group(root,0,hip+(cat?.009:.064),z+(cat?.186:.211),'佩玉');
   loop(jewel,0,0,0,.078,.078,.011,0,gold,20);
   crystal(jewel,wolf?frost:mint,0,-.01,0,.052);
   arc(jewel,wolf?smoke:mint,[[0,-.069,0,.011],[0,-.126,0,.027],[.012,-.218,.031,0]],.711);
   motion.push((t,b,k)=>{jewel.rotation.z=.173*b;jewel.rotation.x=-.267*k});
  }
  // 前肘略向后收，后肢有两次折转。迈步时脚腕抵消上臂的俯仰，脚尖跟着抬起。
  for(const s of sides)for(const fore of [1,-1]){
   const front=fore===1;
   const lifted=high&&s===1&&front;
   const forward=cat&&!baby&&front&&s===-1;
   const x=(front?.169:.18)*s,z=fore*length*(front?.253:.301);
   const leg=group(root,x,hip,z,'步足');
   const dz=lifted?.288:forward?.237:front?.091:-.081;
   const h=lifted?.148:0,depth=front?.113:.148;
   if(cat)tube(leg,snow,[[0,.211,0,.022],[0,.039,0,depth*1.13],[s*.036,-hip*.231,front?-.009:.047,depth],
    [s*.041,-hip*.504,front?-.056:.139,depth*.763],[s*.018,-hip*.67+h*.6,front?dz*.389:-.117,.076],
    [s*.022,-hip+h+.145,dz-.023,.072],[s*.025,-hip+h+.093,dz-.012,.048],[s*.026,-hip+h+.064,dz-.005,0]],1.107,0,13,16);
   else tube(leg,moon,[[0,.211,0,.022],[0,.039,0,depth*1.13],[s*.036,-hip*.231,front?-.009:.047,depth],
    [s*.041,-hip*.504,front?-.056:.139,depth*.763],[s*.016,-hip*.687+h*.62,front?dz*.389:-.117,.067],
    [s*.028,-hip+h+.112,dz,.064],[s*.031,-hip+h+.038,dz,0]],1.137,0,13,16);
   const foot=group(leg,s*.028,-hip+h,dz,'足掌');
   if(cat)snowPaw(foot,s,front);else paw(foot,s,snow);
   // 腿上的点斑直接写入腿部毛色。原来独立的小球在屈膝时会露出轮廓。
   if(cat&&!A.prepared){
    const {p,c,g}=A.raw(leg),ash=C(0x596378),base=C(0);
    for(let i=0;i<p.length/3;i++){
     const t=g[4*i+1],u=g[4*i];
     if(t<.08||t>.784)continue;
     const a=sin(21*u+15*t)+cos(42*t-7*u);
     if(a>.89)base.fromArray(c,3*i).lerp(ash,min(1,(a-.89)*1.8)).toArray(c,3*i);
    }
   }
   if(!baby&&front){
    const n=fixed(group(foot,0,cat?.15:.158,cat?.009:-.037));n.rotation.x=PI/2;
    if(cat){
     loop(n,0,0,0,.077,.074,high?.008:.006,0,high?gold:moon,16);
     if(high)loop(n,0,0,-.029,.082,.08,.008,0,mint,16);
    }else{
     loop(n,0,0,0,.084,.093,.011,0,high?gold:moon,16);
     if(high)loop(n,0,0,-.036,.088,.099,.009,0,frost,16);
    }
   }
   if(cat)motion.push((t,b,k,w,phase)=>{
    const a=phase+(s===fore?0:PI),u=max(0,sin(a)),swing=u*u*w;
    const angle=.223*cos(a)*w,pitch=-.237*swing,hingeY=hip+.025*k*(front?1:-.39);
    // 支撑相的脚底不随肩胛起伏；摆动相抬跟、抬趾，踝口始终与小腿重叠。
    const bounce=.012*abs(w*sin(phase)),soleY=h*Math.pow(1-w,3)+.113*swing-bounce;
    const extension=(hingeY-sin(angle)*dz-soleY)/((hip-h)*cos(angle));
    leg.rotation.x=angle;leg.position.y=hingeY;leg.scale.y=extension;
    foot.rotation.x=Math.atan2(sin(pitch-angle),extension*cos(pitch-angle));
   });
   else motion.push((t,b,k,w,phase)=>{
    const a=phase+(s===fore?0:PI),u=max(0,sin(a));
    const stride=.174*cos(a)*w;
    leg.rotation.x=stride;foot.rotation.x=-stride+.283*u*w;
    leg.position.y=hip+.054*k*(front?1:-.41);
    leg.scale.y=1-(u*u*.1-h)*w/hip;
   });
  }
  hand.position.set(.248,hip*.34,length*.284+.261);
  tail.position.set(0,hip+.101,-length*.357);tail.name=wolf?'逐月尾':'环斑尾';
  if(wolf)wolfTail();else catTail();
  if(high){iceSky(hip);cloud(length*.483,.012)}
 }
 function wolfTail(){
  tail.scale.setScalar(rank(.617,.884,1));
  const n=rank(5,9,13);
  for(let i=0;i<n;i++){
   const u=i/(n-1),f=u*2-1;
   const o=group(tail,0,0,0,'霜尾束');
   if(i%3)fixed(o);
   const p=[[0,.019,0,.039],[.027+.103*f,.122-.062*f,-.307,.109],[.158+.209*f,.103+.026*f,-.595,.141],
    [.324+.251*f,.081+.197*f,-.799,.135],[.563+.19*f,.226+.264*f,-.956,.133],
    [.666+.231*f,.467+.207*f,-.921,.103],[.583+.297*f,.703+.143*f,-.814,.054],
    [.348+.321*f,.789+.133*f+.071*sin(i*2.15),-.839+.072*f,0]];
   const pal=i%3===0?[0x6985a7,0xf5f2e7,0xacc4d7,0x476483]:[0xadbed0,0xfffcf4,0xeaf0f3,0x65819a];
   if(i%2)tuft(o,pal,p,.833,moon);else arc(o,pal,p,.901);
   if(i%3===0)motion.push((t,b,k)=>{o.rotation.x=.114*sin(t*2.176+u)+.078*k;o.rotation.z=f*.084*b});
  }
 }
 function catTail(){
  // 后腿后方低垂再横扫；圆钝尾端与根部几乎等粗。骨架整体摆尾，末段延迟跟随。
  tail.scale.setScalar(rank(.65,.906,.95));
  const path=[[0,0,.041,.117],[.045,-.06,-.227,.133],[.191,-.222,-.441,.142],
   [.426,-.336,-.537,.142],[.688,-.369,-.516,.145],[.886,-.321,-.386,.15],
   [1.027,-.189,-.182,.147],[1.057,-.009,-.105,.143],[1.009,.12,-.109,.121],
   [.94,.18,-.147,.071],[.904,.196,-.167,0]];
  if(baby)for(const p of path){p[1]+=.22*max(0,p[0]-.12);p[3]*=1.09}
  if(high)for(const p of path)p[1]+=.102*p[0];
  const [x,y,z]=path[path.length-1],q=high?group(tail,x,y,z,'尾霜'):null;
  A.tube(tail,snow,path,1,1,compact?31:touch?11:18,compact?91:touch?42:68,[0,1,0]);
  if(!A.prepared){
   const data=A.raw(tail),{c,g}=data;
   const bands=[.183,.284,.39,.501,.61,.725,.847,.982];
   const grey=C(0x364554),white=C(0xeff4f1),ice=C(0x78cad6),slate=C(0xb7c5d0),tmp=C(0);
   data.gait=[];
   for(let j=0;j<c.length/3;j++){
    const u=g[4*j],t=g[4*j+1],k=t+.013*sin(3*u+12*t);
    const shade=min(1,max(0,(t-.2)/.71));
    tmp.copy(white).lerp(slate,.16+.15*u+.27*(1-t));
    for(let n=0;n<bands.length;n++){
     const b=bands[n];
     const width=.018+.017*shade;
     const opacity=min(1,max(0,(width+.011-abs(k-b))/.014));
     const broken=n<5&&sin(4*u+7*n)>.45?.16:1;
     tmp.lerp(high&&n===6?ice:grey,opacity*broken*.96);
    }
    tmp.toArray(c,3*j);
    data.gait.push(shade*shade,0,0,0);
   }
  }
  if(high)for(let i=-1;i<=1;i++){
   const p=[[-.008,-.036,0,.021],[-.057,.029,.013,.038],[-.088+.036*i,.107,.007,.028],
    [-.125+.084*i,.226-.072*abs(i),-.061,0]];
   tuft(q,i?moon:frost,p,.71,frost);
  }
  motion.push((t,b,k,w,phase)=>{
   const tip=A.steps[0];
   tip.set(.041*sin(t*1.754),.074*sin(t*1.833-.75)+.134*k,.099*sin(t*1.43)+.055*w*cos(phase));
   if(q){q.position.set(x+tip.x,y+tip.y,z+tip.z);q.rotation.z=.162*b-.394*k;}
   tail.rotation.z=.057*sin(t*1.67)+.041*w*sin(phase);
  });
 }
 function iceSky(hip){
  const color=wolf?frost:mint;
  const disk=group(root,wolf?.174:-.025,hip+.383,-.263,wolf?'霜月':'雪花');
  const radius=wolf?.858:.791;
  if(wolf){
   for(const j of [0,1])loop(disk,0,0,0,radius-.043*j,radius-.043*j,j?.008:.017,0,j?gold:frost,48);
   crescent(disk,.39,.61,.042,.168,moon);
  }
  for(let j=0;j<(wolf?12:6);j++){
   const a=j*(wolf?PI/6:PI/3),q=fixed(group(disk));q.rotation.z=a;
   if(wolf){
    const y=radius+(j%3===0?.209:.122);
    arc(q,j%3?moon:frost,[[0,radius-.069,0,.008],[0,radius+.006,0,.036],[.031,y-.067,0,.021],[.068,y,0,0]],.58,4);
    if(j%3===0)crystal(q,frost,-.049,.766,.029,.035);
   }else{
    arc(q,frost,[[0,.064,0,.018],[0,.366,0,.039],[0,radius,0,.026],[0,.947,0,0]],.918,4);
    for(const s of sides)for(const y of [.449,.627]){
     arc(q,mint,[[0,y,0,.022],[s*.078,y+.083,.006,.034],[s*.187,y+.113,.017,0]],.752,4);
    }
    crystal(q,frost,0,.841,.038,.053);
    rim(q,[[0,.504,-.015],[.127,.461,-.011],[.238,.413,-.019],[.346,.349,-.015],[.436,.252,-.015]],.009,moon,4);
   }
  }
  if(cat){
   loop(disk,0,0,0,.73,.73,.009,0,frost,44);
   loop(disk,0,0,0,.286,.286,.017,0,snow,24);
   crystal(disk,mint,0,0,0,.128);
   for(let j=0;j<6;j++){
    const q=fixed(group(disk));q.rotation.z=(j+.5)*PI/3;
    arc(q,moon,[[0,.121,0,.027],[0,.331,.008,.058],[0,.514,.006,.034],[0,.659,0,0]],.621,4);
    for(const s of sides)rim(q,[[0,.318,0],[.097*s,.531,0],[0,.722,0]],.009,moon,4);
   }
  }
  motion.push((t,b,k)=>{disk.rotation.z=t*(wolf?.086:-.134)+.212*k;disk.position.y=hip+.383+.039*b});
  for(const s of sides){
   const ribbon=group(root,s*.171,hip+.247,.353,'风带');
   ribbon.scale.x=s;
   const p=wolf?[[0,0,0,.032],[.207,.042,-.221,.067],[.317,-.103,-.438,.049],
     [.449,-.078,-.731,.086],[.567,.159,-.972,.061],[.596,.301,-1.207,.037],[.454,.336,-1.407,0]]:
    [[0,0,0,.027],[.207,.016,-.195,.044],[.354,.159,-.486,.049],
      [.406,.138,-.847,.041],[.451,-.049,-1.051,.026],[.516,-.011,-1.221,0]];
   tuft(ribbon,color,p,.407,moon);
   const edge=p.map(([x,y,z,r])=>[x,y+r*.777,z+.019]);
   rim(ribbon,edge,.006,moon,4);
   motion.push((t,b,k)=>{ribbon.rotation.x=.12*sin(t*1.831+s)+.23*k;ribbon.rotation.z=.117*b});
  }
 }
 function cloud(length,y){
  const q=group(root,0,y,0,'云台');
  const pal=panda?[0x236452,0x58ab84,0xdff4cf,0xfffdf3]:[0x4b698f,0x7d9bb8,0xc0d4df,0xfffff6];
  oval(q,pal,0,-.061,0,.383,.059,length,0);
  for(let j=0;j<12;j++){
   const a=j*PI/6,u=cos(a),v=sin(a);
   const w=.155+.061*cos(a*3);
   oval(q,pal,.342*u,-.041,length*.883*v,w,.062+.027*sin(a*5),w*1.129);
   if(j%2===0)arc(q,panda?jade:moon,[[.281*u,-.023,length*.72*v,.023],
    [.414*u,-.064,length*.861*v,.079],[.548*u,-.032,length*.968*v,.052],
    [.693*u,.074,length*.871*v,0]],.471);
  }
 }
 function bambooLeaf(o,p,wide=.047){
  arc(o,leaf,p.map((a,i)=>[...a,[.004,wide,.633*wide,0][i]]),.331,4);
  if(!compact)rim(o,p.map(([x,y,z])=>[x,y,z+.004]),.003,0xaec958,1);
 }
 function staff(paw){
  const n=group(paw,.036,.034,.013,'竹杖');
  const start=rank(-.243,-.696,-.431),end=rank(.522,1.128,.875),count=rank(4,7,6);
  for(let i=0;i<count;i++){
   const h=start+(end-start)*i/count,k=start+(end-start)*(i+1)/count;
   tube(n,high?jade:leaf,[[0,h,0,.044],[0,h+.029,0,.04],[0,(h+k)*.5,0,.032],[0,k-.024,0,.04],[0,k,0,.043]],1,4,10,7);
   loop(n,0,h+.011,0,.042,.042,.007,PI/2,i%3===0?gold:leaf,12);
   if(i%2!==0)continue;
   rim(n,[[.012,h+.009,.014],[.029,(h+k)*.5,.018],[.026,k,.024]],.005,leaf,4);
  }
  for(const s of sides){
   const f=half(n,s,0,end-(s>0?.089:.184),0);
   arc(f,leaf,[[.004,0,.011,.014],[.061,.12,-.054,.014],[.159,.162,-.093,.009],[.318,.291,-.111,0]],.77,4);
   for(let j=0;j<4;j++){
    const a=j/3,x=.051+.151*a,h=.073+.117*a,k=j%2?-.113:.088;
    bambooLeaf(f,[[x,h,-.073],[x+.09,h+.077+k,-.032],
     [x+.198,h+.061+1.47*k,-.004],[x+.242-.112*a,h-.011+1.964*k,.026]],.034+.011*a);
   }
  }
  if(!baby){
   const tassel=group(n,.04,end-.161,.042,'竹坠');
   rim(tassel,[[0,0,0],[.041,-.068,.011],[.055,-.152,.025]],.008);
   crystal(tassel,high?jade:copper,.058,-.177,.027,.039);
   for(let j=-1;j<2;j++)arc(tassel,high?gold:copper,[[.058,-.219,.037,.006],[.058+.016*j,-.267,.046,.014],
    [.067+.034*j,-.344,.037,0]]);
   motion.push((t,b,k)=>{tassel.rotation.z=.211*b+.239*k});
  }
  motion.push((t,b,k,w)=>{n.rotation.z=-.208-.016*b-.031*k;n.rotation.x=.021*b-.171*w});
 }
 function pandaSky(){
  // 后环由八截翠竹相接，太极在竹环内单独转动。
  const ring=group(root,-.073,.924,-.419,'八节竹环');
  const r=.947;
  for(let i=0;i<8;i++){
   const a=tau*i/8,p=[];
   for(let j=0;j<=5;j++){
    const angle=a+.7854*j/5;
    p.push([r*cos(angle),r*sin(angle),.013,j===0||j===5?.044:.029]);
   }
   tube(ring,jade,p,1,4,11,13);
   const joint=fixed(group(ring,r*cos(a),r*sin(a),.013));joint.rotation.z=a;
   loop(joint,0,0,0,.045,.045,.013,PI/2,gold,14);
   arc(joint,leaf,[[.012,0,0,.017],[.099,-.041,-.019,.051],[.172,-.132,-.039,.028],[.176,-.229,-.031,0]],.47,4);
  }
  loop(ring,0,0,0,.844,.844,.008,0,gold,48);
  const seal=group(ring,-.761,.24,.093,'太极');
  const R=.213;
  loop(seal,0,0,0,R,R,.012,0,gold,32);
  loop(seal,0,0,0,R+.029,R+.029,.007,0,jade,31);
  for(const s of sides){
   const side=fixed(group(seal));if(s===-1)side.rotation.z=PI;
   // 外圆和相切的两道半圆沿同一高度取样，两片阴阳鱼共用边缘。
   patch(side,s===1?jade:ivory,res(30,18),res(8,4),4,(t,u,v)=>{
    const y=2*t-1;
    const edge=Math.sqrt(max(0,1-y*y)),inner=Math.sign(y)*Math.sqrt(max(0,.25-(abs(y)-.5)**2));
    return V(R*(inner+(edge-inner)*(.5+.5*u)),R*y,.012*v);
   });
   dot(side,s===1?ivory[2]:jade[1],0,-R*.5,.014,.042);
  }
  motion.push((t,b,k)=>{seal.rotation.z=-.31*t+.412*k;ring.rotation.z=.043*b});
  for(let i=0;i<6;i++){
   const q=group(root,0,.214,.127,'落叶');
   bambooLeaf(q,[[0,0,0],[.046,.102,.008],[.13,.137,-.006],[.197,.168,.03]],.043);
   motion.push((t,b,k)=>{
    const u=(t*.147+i/6)%1,a=3.882*i+t*.454;
    q.position.set((i%2?1:-1)*(.669+.187*cos(a)),1.926-u*1.984,sin(a)*.447-.197);
    q.rotation.set(.49*b,t*.743+i,1.841*i+t*1.127);q.scale.setScalar(.76*sin(PI*u)+.178*k);
   });
   q.position.set((i%2?1:-1)*.719,.348+i*.301,-.14);
  }
 }
 function pandaBody(){
  const h=rank(.428,.713,.542),headY=h+rank(.373,.521,.511);
  const torso=group(root,0,h,0);
  torso.scale.setScalar(baby?.754:1);
  loft(torso,ivory,[[-.468,0,0,0],[-.356,.291,.312,0],[-.144,.392,.412,.018],
   [.033,.374,.387,.019],[.298,.327,.278,0],[.481,.226,.221,0],[.542,0,0,0]],0,25,24);
  loft(torso,onyx,[[.031,.361,.376,.014],[.116,.389,.39,.01],[.279,.394,.337,.019],
    [.347,.337,.314,.001],[.434,.261,.232,0]],0,24,16);
  neck.position.set(0,headY,.072);head.scale.setScalar(baby?1.082:.992);
  loft(head,ivory,[[-.301,0,0,.021],[-.242,.295,.249,.036],[-.097,.436,.347,.031],[.031,.437,.365,.036],
   [.217,.363,.321,-.027],[.344,.236,.241,-.071],[.404,0,0,-.074]],0,28,21);
  jaw.position.set(0,-.176,.269);
  oval(jaw,ivory,0,-.048,.088,.146,.069,.093);
  oval(head,ink,0,-.177,.38,.123,.039,.079,6);
  oval(jaw,coral,0,-.011,.133,.071,.037,.044);
  for(const s of sides){
   const f=half(head,s);
   // 水滴状眼圈向外下垂，内眼角收尖，露出面颊的米白绒毛。
   const orbit=fixed(group(f,.196,.021,.327));orbit.rotation.y=.431;
   loft(orbit,onyx,[[-.19,0,0,0],[-.127,.106,.037,0],[-.036,.138,.059,.009],
     [.064,.127,.063,.01],[.141,.088,.034,0],[.178,0,0,-.012]],6,19,15);
   oval(f,onyx,.254,-.062,.279,.139,.111,.049,6,-.797,.562);
   gaze(f,.162,.042,.382,.074,.896,[0x41232a,0x965428,0xe49738,0xf5c67f]);
   oval(f,pearl,.064,-.127,.387,.112,.088,.083);
   rim(f,[[.001,-.137,.467],[.009,-.168,.458],[.067,-.192,.458],[.127,-.154,.447]],.006,onyx,6);
   for(let i=0;i<3;i++)dot(f,smoke,.078+.025*i,-.102-.019*i,.471-.006*i,.005);
   for(let i=0;i<5;i++){
    const a=i/4;
    tuft(f,ivory,[[.273,-.041-.116*a,.176,.041],[.366,.003-.147*a,.111,.089],
      [.424,-.032-.127*a,.04,.052],[.468+.021*sin(a*8),.049-.236*a,-.026,0]],.721,pearl);
   }
   ears(s);
  }
  const muzzle=fixed(group(head,0,-.094,.477));
  loft(muzzle,onyx,[[-.049,.011,.011,0],[-.016,.079,.033,0],[.007,.09,.032,0],
   [.033,.061,.023,-.01],[.04,0,0,-.013]],6,15,12);
  oval(head,0x939098,-.018,-.077,.506,.031,.009,.006,5);
  for(let j=-1;j<=1;j++){
   const h=.412-.027*abs(j);
   bambooLeaf(crest,[[0,.312,-.003],[j*.068,h+.027,-.04],
    [j*.164,h+.091,-.063],[j*.224,h+.121-.081*abs(j),-.162]],.051);
  }
  if(high){
   const orb=group(head,0,.604,-.031,'玉珠');
   oval(orb,jade,0,0,0,.085,.085,.085,4);
   loop(orb,0,0,0,.119,.119,.008,.623,gold,24);dot(orb,white,-.034,.036,.068,.017);
   motion.push((t,b,k)=>{orb.position.y=.639+.027*b+.113*k;orb.rotation.z=.463*t});
  }
  mouth.position.set(0,-.186,.507);top.position.set(0,high?.801:.559,0);
  for(const s of sides){
   const arm=group(root,s*(baby?.194:.289),h+(baby?.143:.224),.004,'抱竹臂');
   const bent=s===1||high;
   const joint=V((bent?.13:.112)*s,bent?-.196:-.421,bent?.338:.072);
   tube(arm,onyx,[[0,.091,0,.034],[.053*s,.017,0,.151],[.117*s,-.106,.037,.14],
     [.152*s,bent?-.193:-.244,.157,.127],[joint.x,joint.y,joint.z,.112]],1.069,0,15,19);
   const paw=group(arm,...joint.toArray(),'熊掌');
   oval(paw,onyx,0,0,0,.121,.133,.127);
   for(let j=-1;j<=1;j++){
    oval(paw,onyx,-.036*s,j*.059,.087,.078,.045,.046);
    arc(paw,ivory,[[-.064*s,j*.06,.097,.012],[-.093*s,j*.063,.114,.011],[-.109*s,j*.06,.111,0]],.797,3);
   }
   if(s===1){
    staff(paw);paw.add(hand);hand.position.set(0,.026,.13);
   }else if(high)for(let k=0;k<6;k++){
    const a=k*tau/6;oval(paw,k%2?jade:gold,.048,.103*sin(a),-.051+.104*cos(a),.031,.031,.031,4);
   }
   const foot=group(root,s*(high?.276:.195),high?.204:0,high?.291:.062,'足掌');
   oval(foot,onyx,0,high?.064:h*.46,-.064,.16,high?.17:h*.482,high?.282:.143);
   oval(foot,onyx,0,.079,.083,.162,.088,.177);
   if(high){
    foot.rotation.x=-.658;
    oval(foot,0x8e6e72,0,.043,.245,.061,.041,.013);
    for(let i=-1;i<=1;i++)oval(foot,0xa97b77,i*.044,.09,.251,.021,.018,.012);
   }
   motion.push((t,b,k,w,p)=>{
    arm.rotation.x=.026*b+.166*w*s*cos(p)+k*(s===1?-.427:-.257);
    arm.rotation.z=s*(.031*b+.064*k);
    foot.position.y=(high?.204:0)+.078*w*max(0,s*sin(p));
    foot.rotation.z=-.107*s*w*cos(p);
   });
  }
  tail.position.set(0,h-.204,-.33);oval(tail,ivory,0,0,0,.124,.133,.134);
  if(!baby){
   for(const s of sides){
    const f=half(root,s);
    const y=h+.16;
    const path=[[.003,y-.078,.429],[.101,y-.034,.386],[.203,y+.021,.329],[.29,y+.131,.214]];
    rim(f,path,.011,gold);
    for(let i=1;i<6;i++){
     const [x,y,z]=profile(path,i/6);
     oval(f,i%2?jade:gold,x,y,z,.022,.023,.024,4);
    }
   }
   const jewel=group(root,0,h+.053,.438,'叶佩');
   loop(jewel,0,0,0,.067,.067,.009,0,gold,18);
   crystal(jewel,jade,0,-.008,.026,.043);
   motion.push((t,b,k)=>{jewel.rotation.z=.139*b-.265*k});
  }
  if(high){pandaSky();cloud(.512,.091)}
 }
 if(panda)pandaBody();else quadruped();
 const atlas=A.finish(),entry=ready||{geometries:atlas.geometries,users:0};
 if(!ready)cache.set(key,entry);
 entry.users++;
 g.traverse(o=>{
  if(!o.isMesh)return;
  let p=o.parent;
  while(p&&!p.userData.part)p=p.parent;
  o.userData.part=p?.userData.part||'belly';
 });
 const bounds=K.bounds(g),span=bounds.getSize(V()),scale=min(rank(1.46,1.942,2.184)/span.y,rank(2.173,2.663,2.942)/max(span.x,span.z));
 const base=-bounds.min.y+.016,facing=panda?-.163:cat?-.687:-.509;
 g.scale.setScalar(scale);root.position.y=base;root.rotation.y=facing;
 const lift=high?.193:0,height=span.y*scale;
 let time=.386,phase=0,stride=0,cast=0,disposed=false;
 function update(t,dt=.016,state={}){
  dt=min(.08,max(0,dt));
  const move=state.sleep?0:min(1,1.37*(state.walkSpeed||0));
  const action=['lunge','cast','cheer','buff','flap'].includes(state.act)?1:0;
  stride+=(move-stride)*(1-Math.exp(-dt*9));cast+=(action-cast)*(1-Math.exp(-dt*8));
  time+=dt*(state.sleep?.37:1);phase+=dt*(6.33+stride*3.1);
  const breath=sin(time*2.186),roll=stride*sin(phase);
  root.position.y=base+.012*abs(roll);
  neck.rotation.set(.024*breath-(panda?.061:.142)*cast,.046*sin(time*1.72)+.047*roll,.034*breath);
  tail.rotation.z=.14*sin(time*1.84)+.053*roll;
  for(const w of wings)w.rotation.x=.046*sin(time*3.63+w.userData.s)-.113*cast;
  for(const fn of motion)fn(time,breath,cast,stride,phase);
 }
 // 宽造型和试用八兽共用擂台留白，避免受击后仰和结算时切掉头尾。
 g.userData.kunlun=true;
 g.userData.dispose=()=>{
  if(disposed)return;disposed=true;
  atlas.dispose();
  if(--entry.users)return;
  for(const geo of entry.geometries.values())geo.dispose();
  cache.delete(key);
 };
 return {g,body,head,tail,crest,jaw,hand,mouth,top,eyes,blush:[],wings,update,lift,hover:false,localBreathing:true,
  frameY:height*.507+lift,modelHeight:height,centerY:span.y*.47,forwardYaw:facing,walkYaw:facing,
  pitchK:baby?1.18:1,lookK:.49,headDown:.167,trialFraming:true,bouncy:high?.47:.663,footprint:baby?.793:1};
}
scope.LingKunlun={build};
})(window);
