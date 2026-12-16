/* 掣雷猴：独立幼崽、成年、化形。只替换模型、图鉴预览动作和造型说明。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit,{PI,TAU,clamp,rise,frac,smooth,sideList}=Z.t;
const {sin,cos,hypot,pow,sqrt,min,max,abs,exp}=Math;
const kind='thundermonkey',label='掣雷猴';
const coat=[0x222433,0x333345,0x443d54,0x51445c,0x4d4159,0x364058];
const belly=[0x7d695b,0xa48b76,0xc3ac96,0xe2cbb0,0xe9d5bd];
const cheek=[0x806970,0xab9389,0xd5bda9,0xeedbc9];
const skin=[0x815b56,0xab786c,0xcc9785,0xeab39e,0xca9a8b];
const ear=[0x704854,0x8e5361,0xc47e79,0xdb9588,0x9c6465,0x553749];
const indigo=[0x211d37,0x382651,0x4e376d,0x79668b,0x8f6ca7];
const slate=[0x181929,0x29334b,0x4b617b,0x5e7590,0x64678f];
const teal=[0x182737,0x263e58,0x396470,0x4b8e8f,0x76aeb1];
const haze=[0x2d233a,0x483a5c,0x5c4c6a,0x76617e,0x93748e];
const palettes=[indigo,teal,slate,haze,teal,indigo];
const vein=[0x9b6249,0xc28b60,0xe1b991,0xae7350,0x865547];
const mineral=[
 [0x161b31,0x2c3755,0x414065,0x6878a2,0x9f87bb],
 [0x152536,0x273b57,0x41667a,0x4c838a,0x74a7aa],
 [0x1e1c35,0x393154,0x574c74,0x816b9b,0xb094b2],
 [0x171f35,0x293554,0x4c6184,0x8497ac,0x8c8baa],
];
const forms={
 baby:{
  modelScale:.94,frame:.66,headAt:[0,.727,.264],headScale:[.971,.985,.929],
  pivot:[.343,-.257],stride:.213,speed:.329,stepHeight:.081,
  trunk:[[-.416,.328,.001,.001],[-.377,.327,.133,.154],[-.295,.333,.207,.218],[-.17,.35,.212,.233],
   [-.048,.413,.18,.211],[.112,.5,.191,.195],[.237,.558,.181,.178],[.32,.619,.13,.12],[.416,.665,.001,.001]],
  fore:[.165,.509,.143,.248,.288,1,.093,.063,.287],hind:[.147,.301,-.222,.181,.197,-1,.106,.056,-.264],
  tail:[[0,.335,-.325,.043],[.076,.318,-.447,.041],[.199,.387,-.548,.036],[.349,.519,-.58,.032],
   [.445,.673,-.545,.029],[.433,.816,-.49,.026],[.346,.921,-.462,.022],[.366,1.041,-.44,.017],
   [.463,1.133,-.414,.01],[.521,1.169,-.4,.001]],
  crests:5,plates:8,leaf:.082,width:.027,palm:.87,fur:.64,eye:1.04,strand:.84,brace:.077,
 },
 adult:{
  modelScale:1.01,frame:.79,headAt:[0,.819,.329],headScale:[1,.963,.993],
  pivot:[.413,-.286],stride:.291,speed:.496,stepHeight:.112,
  trunk:[[-.586,.392,.001,.001],[-.528,.409,.15,.166],[-.422,.421,.213,.223],[-.312,.447,.225,.236],
   [-.168,.505,.201,.217],[.012,.584,.211,.202],[.177,.666,.235,.216],[.308,.728,.213,.182],
   [.414,.763,.161,.136],[.496,.793,.001,.001]],
  fore:[.211,.647,.194,.338,.378,1,.127,.072,.428],hind:[.181,.402,-.334,.24,.247,-1,.131,.066,-.379],
  tail:[[0,.409,-.477,.051],[.089,.407,-.605,.048],[.292,.486,-.735,.044],[.524,.627,-.76,.04],
   [.664,.815,-.7,.039],[.703,1.037,-.607,.034],[.639,1.246,-.528,.032],
   [.456,1.394,-.453,.029],[.219,1.471,-.372,.026],[.012,1.477,-.336,.019],[-.194,1.422,-.32,.0008]],
  crests:9,plates:11,leaf:.212,width:.063,palm:1.078,fur:.96,eye:.94,strand:1.094,brace:0,
 },
 ascend:{
  modelScale:1.03,frame:1.01,headAt:[0,.954,.477],headScale:[1.132,1.06,1.108],
  pivot:[.507,-.31],stride:.34,speed:.582,stepHeight:.116,
  trunk:[[-.658,.474,.001,.001],[-.603,.47,.176,.175],[-.504,.477,.256,.242],[-.379,.502,.297,.278],
   [-.229,.574,.269,.292],[-.046,.675,.267,.296],[.126,.724,.312,.296],[.298,.789,.326,.274],
   [.442,.853,.251,.21],[.537,.873,.147,.149],[.621,.923,.001,.001]],
  fore:[.275,.735,.258,.394,.43,1,.155,.104,.577],hind:[.244,.466,-.405,.289,.292,-1,.159,.09,-.441],
  tail:[[0,.482,-.544,.073],[.104,.445,-.662,.065],[.354,.539,-.821,.059],[.632,.687,-.857,.057],
   [.876,.935,-.809,.054],[.946,1.199,-.723,.05],[.896,1.484,-.629,.048],
   [.707,1.727,-.553,.045],[.446,1.887,-.473,.042],[.132,1.946,-.391,.039],[-.188,1.908,-.28,.032],
   [-.449,1.813,-.14,.026],[-.686,1.675,-.055,.019],[-.805,1.544,-.045,.0007]],
  crests:12,plates:15,leaf:.367,width:.122,palm:1.282,fur:1.34,eye:.9,strand:1.23,brace:0,
 },
};
const face=[[-.232,.026,.001,.001],[-.192,.042,.163,.148],[-.137,.039,.223,.201],[-.049,.032,.249,.223],
 [.059,.027,.244,.215],[.121,.02,.224,.183],[.155,.017,.195,.155],[.182,.005,.167,.138],
 [.206,-.018,.14,.112],[.235,-.053,.111,.077],[.255,-.071,.078,.049],[.272,-.062,.041,.03],[.279,-.058,.001,.001]];
const notes={
 baby:'细尾上挑，额绒分叉；会歪头摊掌，像在等一颗灵果。',
 adult:'肩臂和手指伸长，尾鳞一层层展开，探掌时会抬腕收指。',
 ascend:'青紫鬃束从额顶铺向肩背，单尾上披层叠晶鳞，金色雷脉顺鳞而生。',
};
function frontal(c){
 const samples=Array.from({length:61},(_,i)=>c.A.profile(face,1-.0108*i));
 return (x,y)=>{
  let old=0;
  for(let i=1;i<samples.length;i++){
   const [z,cy,a,b]=samples[i],q=1-(x/a)**2-((y-cy)/b)**2;
   if(q>=0)return z+(samples[i-1][0]-z)*q/(q-old||1);
   old=q;
  }
  return .068;
 };
}
function build(K,stage,opt={}){
 const F=forms[stage];if(!F)throw Error('掣雷猴只支持幼崽、成年和化形');
 const juvenile=stage==='baby',divine=stage==='ascend';
 const c=Z.tools(K,divine?'ascend':'baby',opt),{A,V,group,orb,tube,skin:surface,paint,T,mirror}=c;
 const {g,body}=A;
 const pivot=group(body,0,F.pivot[0],F.pivot[1],'肩脊'),torso=group(pivot,0,-F.pivot[0],-F.pivot[1],'躯干');
 torso.userData.part='belly';
 const pelt=group(torso,0,0,0,'基底毛皮');
 surface(pelt,coat,F.trunk,0,45,41,(p,u,a,b)=>{
  const wave=.006*pow(abs(a),.66)*sin(77*u+6*a+2*b)*sin(63*u-7*b);
  return p.add(V(a*wave,b*wave,0));
 });
 paint(pelt,(col,ink,x,y,z,u,q)=>{
  // 奶油色胸腹不是一块贴皮；从喉底向肩部逐渐长回深色毛。
  const chest=(1-rise(abs(x),.114+sin(y*11)*.018,.231))*rise(z,-.25,.331);
  col.lerp(ink.setHex(0xdac0a6),.855*chest);
  col.lerp(ink.setHex(0x211e31),.21*rise(abs(x),.18,.34)*(1-rise(y,.35,.65)));
 });
 // 少量密度分区的短护毛覆盖外轮廓。桌宠降低密度，不用半透明毛壳。
 for(let i=0;i<(c.compact?36:c.touch?99:171);i++){
  const t=.12+.80*((i*.61803398875)%1),phi=TAU*((i*.38912944)%1),u=cos(phi),q=sin(phi);
  const [z,y,w,h]=A.profile(F.trunk,t),len=(.018+.046*(.5+.5*sin(i*2.39)))*F.fur;
  const n=V(u*.67,q*.88,.04).normalize(),dir=V(u*.19,-.48,-.77).normalize();
  c.bristle(pelt,V(w*u,y+h*q,z),dir,n,len,.0033+.0025*sin(i*3.79),
   z>.11&&q<-.16&&abs(u)<.66?[0xbfa28e,0xd1b7a3]:[0x493e52,0x72627d],i);
 }
 const head=group(torso,...F.headAt,'头'),look=group(head,0,0,0,'猴脸');
 head.userData.part='head';head.scale.set(...F.headScale);
 const top=group(look,0,.261,0,'头顶触点'),crest=group(look,0,0,0,'前额鬃'),mane=group(torso,0,0,0,'肩鬃');
 const faceMesh=group(look,0,0,0,'桃心脸盘'),eyes=[],wings=[],earRest=[];
 surface(faceMesh,coat,face,0,44,49);
 paint(faceMesh,(col,ink,x,y,z)=>{
  const a=abs(x),brow=hypot((a-.084)/.106,(y-.041)/.141),
   chin=hypot(a/(.122+.045*rise(y,-.11,.011)),(y+.037)/.124),field=min(brow,chin);
  const front=rise(z,.071,.156),rim=front*(1-rise(field,.977,1.19)),core=front*(1-rise(field,.897,1.062));
  col.lerp(ink.setHex(0x74606a),.89*rim);
  col.lerp(ink.setHex(0xe4c3ae),.93*core);
  col.lerp(ink.setHex(0xb8796e),.7*core*exp(-pow((z-.254)/.05,2)-pow((y+.05)/.068,2)));
  col.lerp(ink.setHex(0xc49384),.49*core*exp(-pow((a-.147)/.036,2)-pow((y+.036)/.07,2)));
  col.lerp(ink.setHex(0xf4dcc4),.44*core*exp(-pow((y-.14)/.07,2)));
  col.lerp(ink.setHex(0x986f66),.51*core*exp(-pow((a-.092)/.073,2)-pow((y-.046)/.054,2)));
  col.lerp(ink.setHex(0x67444d),.22*core*exp(-pow((a-.11)/.064,2)-pow((y-.077)/.029,2)));
 });
 const zAt=frontal(c);
 function seam(o,colors,points,m=6,width=1){
  const line=points.map(([x,y,r,d=.0035])=>[x,y,zAt(x,y)+d,r*width]);
  tube(o,colors,line,.655,m,8,Math.max(12,line.length*3),[0,0,1]);
 }
 function eye(o){
  const x=.099,y=.043,rx=(juvenile?.048:.05)*F.eye,ry=(juvenile?.046:divine?.032:.039)*F.eye,at=zAt(x,y), slant=divine?.24:.14;
  const e=group(o,x,y,at,'琥珀眼');eyes.push(e);
  const point=(u,v)=>{
   const X=rx*u,Y=ry*(v*(1-.23*u*u)+slant*u);
   return V(X,Y,zAt(x+X,y+Y)-at+.0055+.012*(1-u*u-v*v));
  };
  A.patch(e,0x171222,17,36,6,(t,u,v)=>point(u*t,v*t));
  paint(e,(col,ink,X,Y,Z,a,r)=>{
   const u=X/rx,v=(Y/ry-slant*u)/(1-.23*u*u),d=hypot((u+.03)*1.03,(v+.005)*.93);
   col.setHex(0xbe742d).lerp(ink.setHex(0xffc867),.57*rise(-v,-.07,.886));
   col.lerp(ink.setHex(0x15101a),1-rise(d,juvenile?.593:.51,juvenile?.66:.574));
   col.lerp(ink.setHex(0x221b22),rise(r,.69,.977));
  });
  const a=point(-.283,.38),r=rx*.154;
  orb(e,0xfef1db,a.x,a.y,a.z+.002,r,r*.79,r*.55,5,0,0,9,7);
  if(!c.compact){const b=point(.32,-.32);orb(e,0xdaaa95,b.x,b.y,b.z+.003,r*.44,r*.43,r*.41,5,0,0,7,5);}
  const u=rx*.99,v=ry*.79;
  seam(o,[0x462e39,0x633f43,0x4b3339],[[x-u,y-.004,.001],[x-u*.54,y+v*.83,.0026],
   [x-.003,y+v,.0033],[x+u*.48,y+v*.94,.0031],[x+u,y+.012,.001]],6);
 }
 // 短吻的低矮鼻翼、鼻孔与嘴角都贴着同一张面弧。
 const noseY=-.029,noseZ=zAt(0,noseY);
 orb(look,[0x674147,0x9e6d64,0xd09280,0xa36c60],0,noseY,noseZ-.005,.033,.02,.023,6,0,0,20,13);
 const jaw=group(look,0,-.074,.167,'下颌'),mouth=group(look,0,-.086,.27,'嘴');
 orb(jaw,[0xa16a65,0xc28a7f,0xb77971],0,-.022,.056,.073,.028,.03,6,0,0,22,12);
 const lip=group(look,0,0,0,'唇缘');
 seam(lip,[0x43252d,0x55353d,0x6a4146],
  [[-.096,-.059,.001],[-.072,-.081,.0038],[-.041,-.098,.0049],[0,-.101,.0061],
   [.038,-.094,.0057],[.069,-.08,.0048],[.098,-.057,.001]],6);
 for(const s of sideList){
  const side=mirror(look,s);side.userData.staticFeather=true;eye(side);
  const e=c.ear(look,[juvenile?.217:.222,.031,-.032],s,
    [juvenile?.088:.086,juvenile?.122:.123,-.71,.44,.38,.034,.030,-.10],ear,coat,wings);
  earRest.push({e,s});
  orb(side,0x412630,.016,noseY-.003,noseZ+.014,.008,.0037,.0032,6,-.26,.19,9,7);
  seam(side,cheek,[[.036,.112,0],[.071,.123,.0078],[.112,.119,.0072],[.145,.106,.0048],[.172,.092,0]],1);
  // 颧部细绒从面弧开始，自然盖过耳根与鬓角的接缝。
  for(let i=0;i<6;i++){
   if(c.compact&&i%2===1)continue;
   const d=i/5,y=.052-.132*d,r=.019+.012*sin(PI*d),f=.75+.25*sin(2.4*i+1.3);
   lock(side,cheek,[[.138+.053*(1-d),y,zAt(.138+.053*(1-d),y)-.01,r*.64],
    [.192+.034*(1-d),y-.017,.113,r],
    [.22+.033*(1-d),y-.04,.088,r*.83],
    [.236+.043*(1-d),y-.055-.031*f,.06,r*.62],
    [.226+.066*(1-d),y-.074-.049*f,-.007,0]],.942,8,15,1,!c.touch&&i%2===0);
  }
 }
 // 毛束主体有厚度，根藏进原有曲面；细绒只出现在约定的高光边缘。
 function lock(o,colors,path,depth=.68,n=9,m=12,style=1,fine=true){
  tube(o,colors,path,depth,style,n,m,[1,0,.26]);
  if(!fine||c.compact)return;
  for(let j=0;j<(c.touch?1:2);j++){
   const seed=.5+j*2.39,tip=F.fur*.021;
   const strand=path.map(([x,y,z,r],i)=>{
    const t=i/(path.length-1),d=r*(.79+.16*sin(j*2.1+t*4))+tip*t*t;
    return [x+cos(seed+t*.51)*d,y+sin(seed)*d*.74,z+sin(seed+1)*d*.76,
     i===path.length-1?0:r*(.09+.018*j)];
   });
   tube(o,colors,strand,.78,1,5,9,[0,1,.24]);
  }
 }
 // 额峰沿头皮向后掀开。两层毛束错开根部、走向和长度。
 for(let j=0;j<F.crests;j++){
  const h=j/(F.crests-1)*2-1,x=.167*h,s=j%2===0?1:-1;
  const f=(1-.59*abs(h))*(.91+.1*sin(j*2.39)),d=F.strand*.102*f;
  const p=j%3===0?crest:look,w0=.057-(juvenile?.003:.013)*abs(h);
  lock(p,palettes[j%palettes.length],[
   [x*.79,.133+.029*abs(h),.103-.049*abs(h),w0*.38],
   [x*.85,.197,.067,w0*.82],
   [x*1.04-.022,.234+d,-.013,w0],
   [x*1.17-.047,.238+d*1.42,-.071-d*.54,w0*.814],
   [x*1.43-.066-s*.02,.221+d*1.48,-.114-d*1.37,w0*.54],
   [x*1.61-.044-s*.039,.229+d*1.89,-.128-d*2.11,0],
  ],.773,11,19);
  if(!juvenile&&j%2===1){
   lock(look,palettes[(j+3)%6],[
    [x*.63,.164,-.045,.027],[x*.87,.214,-.089,.046],
    [x*1.36,.231+d*.42,-.176,w0*.766],[x*1.49+.026,.216+d*.92,-.239-d*.6,w0*.472],
    [x*1.73+.034,.231+d*1.29,-.249-d*1.44,.0001],
   ],.68,9,15,1,divine);
  }
 }
 // 主体毛峰之间补短而细的分叉护毛，保留软边而非整齐平板。
 for(let j=0;j<(c.compact?14:c.touch?28:51);j++){
  const u=(j*.61803399)%1,x=(u-.5)*.341,v=(.5+.5*sin(j*2.4));
  const y=.18+.045*v-(abs(x)*.13),z=zAt(x,y)-.01;
  const col=palettes[j%palettes.length],side=x<0?-1:1;
  c.bristle(look,V(x,y,z),V(.29*side,.794,-.528).normalize(),V(.2*side,.31,.89).normalize(),
   (.052+v*.083)*F.strand,.004+.003*v,[col[1],col[3]],v);
 }
 // 肩颈长毛错落搭接。化形增加披鬃体积，而不是给幼崽整体放大。
 for(const s of sideList){
  const f=mirror(mane,s);f.userData.staticFeather=true;
  const n=divine?7:juvenile?2:4;
  for(let i=0;i<n;i++){
   const q=i/(n-1), y=F.headAt[1]-.07-.268*q, z=F.headAt[2]-.107-.12*q,
    x=(divine?.159:.137)+q*(divine?.149:.105), h=F.fur*(1-.28*q), m=.065*h;
   lock(f,i<2?palettes[(i+2)%6]:palettes[(i+3)%6],[
    [x*.69,y+.029,z,m*.45],[x*.88,y+.013,z-.03,m],
    [x+.037*h,y+.023*h,z-.139*h,m*1.03],[x+.046*h,y+.048*h,z-.243*h,m*.49],
    [x+.072*h,y+.029+h*.067*cos(i*2.5),z-.31*h,0]
   ],.685,9,14,1,!c.touch||i<4);
  }
 }
 // 胸前细绒沿躯干曲面取样，从锁骨渐变到胸腹。保留天然白领的锯齿边。
 for(let i=0;i<(c.compact?29:c.touch?81:132);i++){
  const u=(i*.61803398875)%1,t=.43+.435*((i*.39502941)%1),ring=-PI*(.29+.393*u);
  const a=cos(ring),b=sin(ring),[z,y,w,h]=A.profile(F.trunk,t);
  const n=V(a*.57,b*.61,.667).normalize(),dir=V(a*.45,-.91,-.153).normalize();
  const wide=.0038+(.5+.5*sin(i*1.39))*.003;
  c.bristle(pelt,V(w*a,y+h*b,z).addScaledVector(n,.006),dir,n,(.039+.067*u)*F.fur,
   wide,[0xb19a89,0xe2cbbb],i);
 }
 const tail=Z.tail(c,torso,F.tail,[0x3c3048,0x484059,0x54516d,0x394765,0x283a54],{
  amp:divine?.109:.072,kick:divine?.136:.082,m:divine?78:60,n:14,
  paint(col,ink,x,y,z,u,t){col.lerp(ink.setHex(0x1c2032),.34*rise(sin(68*t+4*u),.3,1)*rise(t,.08,.91));},
 });
 // 矿质尾鳞与基底共用同一条曲线和位移权重，翻尾时没有悬浮配件。
 // 每片都用闭合截面成形；雷纹走在截面之上，光效关闭也能看到形体。
 const tailData=A.raw(tail.root),tailPoint=u=>V(...A.profile(F.tail,clamp(u)).slice(0,3));
 for(let j=0;j<F.plates;j++){
  const q=(j+1)/F.plates, t=.106+.86*(divine?pow(q,.75):q), p=tailPoint(t), axis=tailPoint(t+.006).sub(tailPoint(t-.006)).normalize();
  const radial=V(axis.y,-axis.x,0).normalize(),side=V().crossVectors(radial,axis).normalize();
  const rad=A.profile(F.tail,t)[3],s=j%2===0?1:-1;
  const len=F.leaf*(.3+.74*pow(q,.95)),width=F.width*(.38+.71*q),curve=(divine?.49:.38)*q;
  const before=tailData.p.length/3, pairs=q>.57&&!juvenile?2:1, memo=V(), u0=tailPoint(max(0,t-.021));
  for(let a=0;a<pairs;a++){
   const f=a===0?1:.64, flank=(a===0?s:-s)*width*.59;
   const plane=radial.clone().multiplyScalar(a===0?.92:.64)
    .addScaledVector(side,(a===0?.4:.76)*s).normalize();
   const normal=V().crossVectors(axis,plane).normalize();
   if(normal.z<0)normal.negate();
   const point=(h,x,y,out=0)=>{
    const stem=sin(h*PI*.92),b=pow(1-h,1.05)*sqrt(max(.00005,h))*(h<.37?1.78:1.74);
    const L=len*f, W=width*f;
    return memo.copy(u0).addScaledVector(axis,L*(h-.066))
     .addScaledVector(side,flank*(.30+.7*h))
     .addScaledVector(radial,rad*(.51+.376*stem)+L*curve*h*h)
     .addScaledVector(plane,x*W*b)
     .addScaledVector(normal,y*W*b*.33+out);
   };
   A.patch(tail.root,mineral[(j+a)%4],c.q(16,11),c.q(19,11),4,(t,u,v)=>point(t,u,v));
   if(q>(juvenile?.916:.45)&&a===0){
    const gold=(arr,r)=>{
     const pts=arr.map(([h,u],i)=>{
      const v=point(h,u,sqrt(max(.0,1-u*u)),.0009);
      return [v.x,v.y,v.z,i===arr.length-1?0:r];
     });
     tube(tail.root,vein,pts,.76,4,6,11);
    };
    const r=width*(c.compact?.04:.036),d=sin(j*3.1)*.14;
    gold([[.105,-.134],[.28,d],[.41,-.09],[.56,.146],[.71,.07],[.88,.18],[.976,.037]],r);
    if(!c.compact){
     gold([[.41,-.09],[.52,-.35],[.63,-.3],[.77,-.69],[.85,-.56]],r*.74);
     gold([[.56,.146],[.64,.42],[.73,.41],[.833,.68]],r*.62);
    }
   }
  }
  const after=tailData.p.length/3;
  for(let k=before;k<after;k++){
   const x=tailData.p[k*3]-p.x,y=tailData.p[k*3+1]-p.y,z=tailData.p[k*3+2]-p.z;
   const h=clamp(t+(x*axis.x+y*axis.y+z*axis.z)*.62),f=1-h;
   tailData.gait.push(3*h*f*f,3*h*h*f,h*h*h,0);
  }
 }
 // 掌、腕、屈指和拇指分开。四指保持抓握方向，脚趾更短，前后掌不复用比例。
 const limbs=[],digits=[];
 for(const s of sideList)for(const fore of [true,false]){
  const D=fore?F.fore:F.hind,[x,y,z,upper,lower,knee,w0,w1,rest]=D;
  const a=group(torso,s*x,y,z,fore?'前肩':'后髋'),b=group(a,0,-upper,0,fore?'前肘':'后膝'),paw=group(b,0,-lower,0,fore?'掌腕':'踝');
  a.userData.part=b.userData.part=paw.userData.part='belly';
  tube(a,coat,[[0,w0*.69,0,w0*.13],[0,w0*.48,0,w0*.74],[0,.008,0,w0],[0,-upper*.25,.008,w0*.92],
   [0,-upper*.56,0,w0*.815],[0,-upper*.91,.013,w1*.973],[0,-upper-.028,.01,w1*.63]],1.03,0,19,23);
  tube(b,coat,[[0,.047,-.005,w1*.44],[0,.014,0,w1*.961],[0,-lower*.214,.009,w1*.92],
   [0,-lower*.481,.003,w1*.76],[0,-lower*.766,.012,w1*.626],[0,-lower*.936,.001,w1*.436],[0,-lower+.006,.009,w1*.25]],1.11,0,17,22);
  const handScale=F.palm*(fore?1:.9);
  if(!c.compact)orb(b,coat,0,0,.005,w1*.827,w1*.836,w1*.843,0,0,0,14,12);
  orb(paw,skin,0,.041*handScale,.022*handScale,.064*handScale,.041*handScale,.09*handScale,6,0,0,17,13);
  // 轻量档以整组屈掌代替逐指独立绘制；后足脚趾随踝关节整组转动。
  const curl=c.compact&&fore?group(paw,0,0,.042*handScale,'屈掌'):paw;
  const dz=curl===paw?0:curl.position.z;
  if(curl!==paw)digits.push({finger:curl,fore,s,j:1});
  for(let j=0;j<4;j++){
   const off=j-1.54,w=handScale*(.017-.0014*abs(off)),length=handScale*(.108-.016*abs(off))*(fore?1:.8);
   const finger=group(curl,off*.029*handScale,.042*handScale,.079*handScale-dz,'指根');
   if(c.compact||!fore)finger.userData.staticFeather=true;
   tube(finger,skin,[[0,0,-.027*handScale,w*.73],[0,.01*handScale,0,w], [off*.007,.003,length*.396,w*.9],
    [off*.012,-.01*handScale,length*.81,w*.783],[off*.015,-.018*handScale,length*.987,w*.405],
    [off*.014,-.019*handScale,length*1.018,0]],.94,6,9,12,[1,0,0]);
   if(!c.compact)orb(finger,0xd6ac97,off*.014,-.006*handScale,length*.86,w*.62,.004*handScale,w*.81,6,0,0,8,7);
   if(!c.compact&&fore)digits.push({finger,fore,s,j});
  }
  const th=group(curl,-s*.039*handScale,.036*handScale,.011*handScale-dz,'对生拇指');
  if(c.compact||!fore)th.userData.staticFeather=true;
  tube(th,skin,[[0,.002,0,.015*handScale],[-s*.026*handScale,.006*handScale,.013*handScale,.021*handScale],
   [-s*.041*handScale,0,.041*handScale,.017*handScale],[-s*.037*handScale,-.013*handScale,.063*handScale,.011*handScale],
   [-s*.017*handScale,-.015*handScale,.079*handScale,.0006]],.84,6,9,12,[1,0,0]);
  if(!c.compact&&fore)digits.push({finger:th,fore,s,j:-1});
  // 肩和髋的体毛跨过各自的关节边缘，手部保持轻盈而不是织物袖套。
  const f0=mirror(a,s);f0.userData.staticFeather=true;
  for(let i=0;i<(c.compact?3:juvenile?4:7);i++){
   const u=i/(c.compact?2:juvenile?3:6),w=w0*(.29+.077*sin(i*2.2));
   const y=upper*(.075-.38*u),f=fore?1:.81;
   lock(f0,i%3===0?haze:coat,[
    [w0*f*(.59+.15*u),y,.042-.105*u,w*.57],
    [w0*f*(.92+.19*u),y-.017,.035-.09*u,w],
    [w0*f*(1.015+.178*u),y-.042,.014-.087*u,w*.746],
    [w0*f*(.944+.106*u),y-.079,-.027-.108*u,.0001],
   ],.77,8,11,1,i%2===0&&!juvenile);
  }
  if(fore&&(!juvenile||s===1)){
   const f=mirror(b,s);f.userData.staticFeather=true;
   for(let j=0;j<(divine?4:juvenile?1:2);j++){
    const y=-lower*(.11+.17*j), r=w1*(divine?.51:.38), x=w1*.63;
    lock(f,palettes[j%palettes.length],[[x,y,.026,r*.39],[x*1.23,y-.023,.041,r],
     [x*1.55,y-.053,.014,r*.93],[x*1.76,y-.076,-.023,r*.61],[x*2.12,y-.092,-.041-r*.6,0]],.65,10,15,1,j===0);
   }
  }
  limbs.push({a,b,paw,x,y,z,s,fore,upper,lower,knee,rest,phase:fore===(s===1)?0:.5});
 }
 const hand=group(limbs[2].paw,0,.047,.085,'持物点');
 g.scale.setScalar(F.modelScale);
 const v=V(),inv=new T.Matrix4(),mat=new T.Matrix4();
 const down=V(0,-1,0),dir=V(),upperDir=V(),lowerDir=V(),pole=V(),
   q2=new T.Quaternion(),iq=new T.Quaternion(),target=new T.Quaternion(),feetEuler=new T.Euler();
 let t=0,walk=0,step=.125,lookAim=0,charge=0,motion=null;
 function bookMotion(key){
  if(key==='idle'){motion=null;return true;}
  if(!['walk','look','signature'].includes(key))return false;
  motion={key,time:0,duration:key==='walk'?3.26:key==='look'?2.7:2.52};return true;
 }
 const blend=(a,b,k,dt)=>a+(b-a)*(1-exp(-k*dt));
 function update(now,dt=.016,s={}){
  dt=clamp(dt,0,.079);t+=dt*(s.sleep?.33:1);
  let on=0,k='';
  if(motion){
   motion.time+=dt;k=motion.key;
   on=rise(motion.time,0,.38)*(1-rise(motion.time,motion.duration-.52,motion.duration));
   if(motion.time>=motion.duration)motion=null;
  }
  const pace=s.sleep?0:k==='walk'?on:clamp((s.walkSpeed||0)*1.24);
  walk=blend(walk,pace,11,dt);lookAim=blend(lookAim,k==='look'?on:s.looking?.41:0,7.5,dt);
  charge=blend(charge,k==='signature'?on:['cast','lunge'].includes(s.act)?.92:0,10,dt);
  const q=charge,b=sin(t*2.51),phase=step*TAU,wave=sin(t*7.1),reach=q*(.73+.27*cos(t*5.79));
  step+=walk*F.speed*dt/F.stride;
  pivot.position.set(0,F.pivot[0]+b*.009-q*.026,F.pivot[1]+q*.046);
  pivot.rotation.x=-q*.097+.032*walk*sin(phase*2);
  look.rotation.set(.024*b-q*.091-.029*lookAim,.041*sin(t*1.61)+.219*lookAim*sin(t*2.28)+.11*q*wave,
    .034*lookAim*sin(t*2.93)+.022*b+juvenile*.049);
  crest.rotation.x=-q*.079+.051*b;crest.rotation.z=.019*sin(t*3.7);
  mane.rotation.x=-q*.027+.012*sin(t*3.17);
  for(const {e,s:side} of earRest)e.rotation.set(.033*sin(2.84*t+side)+q*.147,side*.074*lookAim,side*(.033+.094*lookAim)*sin(t*3.49));
  const blink=(t+.581)%3.46;
  for(const eye of eyes)eye.scale.y=s.sleep?.085:blink<.13?max(.08,abs(blink-.061)/.066):1;
  jaw.rotation.x=.019*b+q*.134;
  pivot.updateMatrix();torso.updateMatrix();mat.multiplyMatrices(pivot.matrix,torso.matrix);inv.copy(mat).invert();
  for(const l of limbs){
   const {fore,s:side,upper,lower,knee,x,rest,a,b,paw}=l;
   const f=frac(step+l.phase),arc=f<=.63?0:(f-.63)/.37;
   const shift=(.371-f+(arc===0?0:smooth(arc)))*F.stride;
   const heel=pow(max(0,sin(PI*arc)),1.57)*F.stepHeight*walk;
   const raised=fore&&side===1,attacking=fore&&side===1;
   const lift=raised?F.brace*(1-walk)*(1-q):0;
   const ay=attacking?reach*(juvenile?.221:.258):0,az=attacking?reach*(divine?.161:.092):0;
   const spread=(fore?(divine?.078:.032):.026)*side,press=fore&&!juvenile&&side===1?.036:0;
   v.set(side*x+spread,.003+heel+ay+lift,rest+shift+az+press).applyMatrix4(inv).sub(a.position);
   const d=clamp(v.length(),.023,upper+lower-.002), ca=clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1);
   dir.copy(v).normalize();pole.set(.031*side,-.11,-knee);
   pole.addScaledVector(dir,-pole.dot(dir)).normalize();
   upperDir.copy(dir).multiplyScalar(ca).addScaledVector(pole,sqrt(max(0,1-ca*ca)));
   lowerDir.copy(dir).multiplyScalar(d).addScaledVector(upperDir,-upper).normalize();
   a.quaternion.setFromUnitVectors(down,upperDir);q2.setFromUnitVectors(down,lowerDir);
   b.quaternion.copy(a.quaternion).invert().multiply(q2);
   const wrist=raised?(juvenile?-.573*(1-walk):0)-reach*.655:0;
   target.setFromEuler(feetEuler.set(-pivot.rotation.x-.37*heel+wrist,
     (fore?.15:.19)*side+(raised?reach*.341:0),
     raised?(juvenile?.257:0)*(1-walk)+reach*.408:0,'YXZ'));
   paw.quaternion.copy(iq.copy(q2).invert().multiply(target));
  }
  for(const {finger,fore,s:side,j} of digits){
   const hand=fore&&side===1, curl=hand?reach*(.32+.38*sin(t*5.79+j*.32)):0;
   finger.rotation.x=.076*walk*sin(phase+side*.4+j*.13)+curl+.021*sin(t*3.6+j);
   if(j===-1)finger.rotation.y=side*(curl*.46+.21*walk);
  }
  tail.move(t,phase*.23,q,walk);
 }
 update(0,.016);
 const model=Z.setupSpecial(c,{id:kind,frameY:F.frame},{g,body,head,tail:tail.root,eyes,wings,jaw,crest,top,mouth,hand,update,bookMotion});
 const materials=new Set();
 g.traverse(o=>{if(o.isMesh&&o.material.uniforms?.fibers)materials.add(o.material);});
 for(const m of materials){
  // 共用着色器只在本模型实例减弱硬边白光；肤质保留暖色，而不是整只变成塑料。
  m.fragmentShader=m.fragmentShader.replace('(.11+.21*grain)*satin+.22*rim','(.075+.21*grain)*satin+.108*rim')
   .replace('pow(b,2.)*.65+.26*pow(fr,3.)','pow(b,2.)*.315+.126*pow(fr,3.)')
   .replace('if(mode<.5)grain*=.55;',`if(mode<.5) {
    vec2 fp=vec2(1.43*vLocal.x+.64*vLocal.y+.21*vLocal.z, .38*vLocal.z+.06*vLocal.x+.05*vLocal.y);
    fp.x+=.026*sin(vLocal.z*33.+vLocal.y*7.);
    grain=grain*.14+(texture2D(fibers,fp).r-.5)*.19;
   } else {grain=grain*.39+(texture2D(fibers,vec2(phase,t*.13)).r-.5)*.12;}`);
 }
 model.yaw=-.529;model.centerY=F.pivot[0];
 Object.defineProperty(model,'bookBusy',{get:()=>!!motion});
 g.name=label;g.userData.zodiacForm=stage;g.userData.zodiacKind=kind;g.userData.stage=stage;
 const dispose=g.userData.dispose;let released=false;
 g.userData.dispose=()=>{
  if(released)return;released=true;
  const geo=new Set(),mats=new Set();
  for(const parent of [model.racket,model.stars])parent?.traverse(o=>{
   if(o.isMesh){geo.add(o.geometry);for(const mat of [].concat(o.material))if(mat!==K.outlineMat)mats.add(mat);}
  });
  geo.forEach(m=>m.dispose());mats.forEach(m=>m.dispose());dispose();
 };
 return model;
}
(w.LingPets=w.LingPets||{})[kind]={
 label,name:label,egg:{shell:0xc3a17e,spot:0x6a8bab,glow:0xa6cde2},stageNotes:notes,previewYaw:-.529,build,
};
})(window);
