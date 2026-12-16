/* 衔灯鼠 · 化形 · 引灯行夜。单独的本地模型；无蛋池、技能、成长奖励或游戏目录改动。 */
(function(scope){
'use strict';
const G=scope.AscKit;
const PI=Math.PI,TAU=PI*2,{sin,cos,min,max,abs,pow,hypot,sqrt,exp,atan2,acos,floor}=Math;
const limit=(v,a=0,b=1)=>max(a,min(b,v)),between=(v,a,b)=>limit((v-a)/(b-a)),smooth=x=>{x=limit(x);return x*x*(3-2*x)};
const rise=(x,a,b)=>smooth(between(x,a,b)),frac=x=>x-floor(x);
const tone={
 bark:[0x201e24,0x343338,0x434047,0x624b45,0x825c40,0x5d443c],
 flank:[0x514438,0x7f6852,0xa18365,0xaa8764,0x7d695b],
 cap:[0x382c2b,0x4f4139,0x69513c,0xa06d40,0xc89055,0x795332],
 cream:[0x8c745b,0xaa8e6e,0xc3a783,0xdfc3a0],
 paws:[0x79594b,0xa77b68,0xb88b75,0x9b785e],
 peach:[0x6a443e,0x8b5a4f,0xaa7768,0xbd8b79,0x876b56],
 bronze:[0x442d27,0x6a452d,0x977044,0xb48651,0x805133],
 tin:[0x594032,0x6d4e3a,0x755941,0x876947],
 grey:[0x3e2626,0x735046,0x8b674b,0x9a6945,0xffce74],
 eye:[0x1b1716,0x322423,0x49332b,0x522f26,0x2d201d],
 ink:[0x1a1618,0x221b1d,0x332220],
 nose:[0x4e3434,0x744f46,0x98675d,0xac7e6d]
};
function build(K,stage='ascend',options={}){
 if(stage!=='ascend')throw new Error('该造型只用于化形');
 const {THREE:T}=K,touch=!!(options.touch??scope.LingMotion?.mobile),compact=!!options.compact;
 const A=scope.LingShanhai.atelier(T,stage,compact);
 const {g,body,V,C,group,patch,profile,raw,rand}=A;
 const res=(a,b)=>touch&&!compact?max(b,Math.round(a*.69)):a;
 const tube=(p,col,path,depth=.84,mode=1,n=10,m=max(8,path.length*3),up)=>A.tube(p,col,path,depth,mode,res(n,5),res(m,6),up);
 const orb=(p,col,x,y,z,rx,ry,rz,mode=0,rx0=0,ry0=0,n=16,m=12)=>A.oval(p,col,x,y,z,rx,ry,rz,mode,rx0,ry0,res(n,7),res(m,5));
 const tm=(o,s)=>{const a=group(o);a.scale.x=s;return a};
 const fixed=(p,x=0,y=0,z=0)=>{const a=group(p,x,y,z);a.userData.staticFeather=true;return a};
 const e0=V(),inv=new T.Matrix4(),up=V(0,1,0),quat=new T.Quaternion();
 const hipY=.33,tipZ=.398,headY=.726,bodyScale=1.08;
 const pivot=group(body,0,hipY,-.291,'胸颈俯仰');
 const head=group(pivot,0,headY-hipY,tipZ+.291,'头');
 head.userData.part='head';
 const look=group(head,0,0,0,'鼠首'),crest=group(look,0,0,0,'颈背短绒');
 const jaw=group(look,0,-.067,.259,'下颌'),mouth=group(look,0,-.031,.338,'触点'),top=group(look,0,.402,.008,'头顶');
 const eyes=[],wings=[],muscles=[];
 let t=0,cycle=.084,travel=0,run=0,stand=0,sniff=0,light=0,motion=null,sleep=false,disposed=false;
 function dye(o,blend){
  const b=raw(o),clr=C(0),to=C(0);
  for(let j=0;j<b.p.length/3;j++){
   const k=j*3;clr.fromArray(b.c,k);
   blend(clr,to,b.p[k],b.p[k+1],b.p[k+2],b.g[j*4],b.g[j*4+1],j);
   clr.toArray(b.c,k);
  }
 }
 // 色与形都沿肩胛向后铺。每条护毛仅两面、三节，丝尖轻薄不形成厚重甲片。
 const hues={
  grey:[0x645347,0x856f59,0x9d8166],dark:[0x4f4138,0x715c4a,0x977952],
  chest:[0x988269,0xc9ae8b,0xe5ccab],belly:[0x7c6654,0xaf9678,0xd4b694],
  brow:[0x685040,0x9c7951,0xb89c75]
 };
 function strandBatch(o,items){
  const d=raw(o),pal=Object.fromEntries(Object.entries(hues).map(([k,arr])=>[k,arr.map(C)])),cl=C(0),S=V(),u=V(),n=V();
  items.forEach((f,i)=>{
   const {at,dir,normal,wide,len,seed,key}=f,base=d.p.length/3;
   // 毛片在本地曲面自然弯曲，并在出根处逐渐拔起。以不透明几何避免手机透明叠绘。
   S.crossVectors(dir,normal).normalize();
   for(let j=0;j<=4;j++){
    const q=j/4,a=q*q*(3-2*q),tw=sin(seed*18.7+q*2)*wide*q*.65;
    const spread=wide*(.8+q*.5)*(1-pow(q,1.37))+.00015;
    for(let k=0;k<3;k++){
     const x=k-1;
     u.copy(at).addScaledVector(dir,len*q).addScaledVector(S,spread*x+tw)
     .addScaledVector(normal,-.011+(len*.31)*a+.003*cos(x*PI*.5)*sin(q*PI));
     d.p.push(u.x,u.y,u.z);
     const colors=pal[key]||pal.grey;
     cl.copy(colors[0]).lerp(colors[1],.17+.77*rise(q,.05,.67));
     cl.lerp(colors[2],.409*rise(q,.27,.87)+.09*(seed-.5));cl.toArray(d.c,d.c.length);
     d.g.push(x*.56, q, 1, .66+.31*rise(q,0,.5));
     if(j&&k){const l=base+j*3+k;d.i.push(l-4,l,l-3,l-4,l-1,l);}
    }
   }
  });
 }
 function torso(){
  const o=group(pivot,0,0,0,'躯干表面');o.userData.part='belly';
  // 侧看后腰是完整椭圆，前胸有抬升，但颈后压出一道弧。
  const path=[
   [-.513,.025,.001,.001],[-.427,.059,.139,.147],[-.329,.077,.229,.196],
   [-.183,.081,.271,.242],[-.031,.066,.235,.189],[.118,.049,.21,.169],
   [.26,.092,.183,.192],[.378,.131,.189,.224],[.461,.183,.203,.237],
   [.539,.219,.189,.233],[.595,.259,.166,.196],[.655,.307,.133,.158],[.716,.355,.107,.115],[.775,.381,.001,.002]
  ];
  const bodyTap=(t,u,v)=>{
   const [z,y,w,h]=profile(path,t);
   // 肩、背、肋骨高度关联，避免球形臀部和另接一个球形肚子。
   const fur=y+h*v+.005*(sin(t*16.1+u*19.7)+sin(t*47.7-u*5.2))*going(v,-.89,1);
   return V(u*w,fur,z);
  };
  function shade(t,u,v){return .91+.08*rise(v,-.4,.75)+.022*cos(29*t+13*u);}
  patch(o,tone.bark,res(38,25),res(44,29),0,bodyTap,shade);
  dye(o,(c,o,x,y,z,u,q,i)=>{
   const lower=.08-.03*cos(z*7.1)+.104*rise(z,.235,.49)+.017*sin(21*x+23*z);
   const tau=1-rise(y,lower-.079,lower+.066);
   c.lerp(o.setHex(0xe4cdb0),.94*tau);
   const salt=.13*rise(y,.12,.27)+.2*sin(z*417+x*37)*sin(z*89+x*112)*rise(y,.079,.218);
   c.lerp(o.setHex(0xb19370),max(0,salt));
   c.lerp(o.setHex(0x68594d),.41*exp(-pow((z+.14)/.36,2))*exp(-pow((y-.101)/.102,2)));
  });
  const fur=[],N=compact?23:touch?77:126;
  for(let j=0;j<N;j++){
   const k=(j+.5)/N,v=frac(j*.618033+.41),phase=TAU*(v*.68+.07),u=sin(phase),r=cos(phase);
   const f=.07+.85*frac(j*.7638+.03),at=bodyTap(f,u,r),dir=V(u*.085,-.15+.09*sin(j*4.22),-1).normalize();
   const n=V(u,.71*r,.13*cos(f*PI)).normalize(),seed=rand(),drop=1-rise(r,-.2,.46);
   if(r<-.71&&j%3===0)continue;
   fur.push({at,dir,normal:n,wide:.005+.005*seed,len:.031+.045*rand()+.024*(1-drop),seed,key:drop>.72?'belly':j%7?'grey':'brow'});
  }
  for(const s of [-1,1])for(let i=0;i<(compact?15:32);i++){
   const h=i/31,k=frac(i*.612),f=.725+.196*frac(i*.517);
   const phi=-.193-k*1.151,v=sin(phi),u=s*cos(phi),at=bodyTap(f,u,v);
   fur.push({at,dir:V(s*(.012+.085*h),-.81,-.376).normalize(),normal:V(s*.777,.644*v,.185).normalize(),
    wide:.008+.0024*sin(i*1.89),len:.063+.029*rand(),seed:rand(),key:'chest'});
  }
  strandBatch(o,fur);
  return o;
 }
 // 用中心面纵向剖面确定鼻梁和侧眼；前脸不靠额头/鼻头几个球拼接。
 const cheekPath=[
  [-.266,-.077,.002,.001],[-.221,-.026,.108,.103],[-.155,-.005,.168,.143],
  [-.084,.008,.201,.161],[-.015,.009,.207,.159],
  [.054,.009,.194,.147],[.112,-.004,.172,.131],[.171,-.009,.143,.106],
  [.216,-.013,.12,.084],[.251,-.013,.093,.067],[.285,-.011,.071,.053],
  [.31,-.009,.055,.041],[.329,-.006,.018,.02],[.339,-.003,.001,.001]
 ];
 function faceSection(z){
  // 给定纵深 z，在同一条曲线上反求高度和宽度，保证眼与口鼻都落到真正的头骨面。
  let l=0,h=1;for(let i=0;i<19;i++){const m=(l+h)*.5;if(profile(cheekPath,m)[0]<z)l=m;else h=m}
  return profile(cheekPath,(l+h)*.5);
 }
 function side(xY,z,lift=0){
  const y=xY,[,h,w,v]=faceSection(z);
  return w*sqrt(max(.001,1-pow((y-h)/v,2)))+lift;
 }
 function face(){
  const cap=look;patch(cap,tone.cap,res(34,24),res(44,28),0,(t,u,v)=>{
   const [z,y,w,h]=profile(cheekPath,t);
   return V(u*w,y+h*v,z);
  });
  dye(cap,(c,cc,x,y,z,u,t,i)=>{
   const split=-.049+.04*rise(z,-.18,.26)+.011*sin(z*18-x*13);
   const mix=.915*(1-rise(y,split-.037,split+.026));
   c.lerp(cc.setHex(0xe4c49d),mix);
   const z2=rise(z,-.145,.15)*(1-rise(z,.235,.355));
   c.lerp(cc.setHex(0xb28b63),.36*z2*rise(y,.036,.101)*exp(-pow(abs(x)/.124,2)));
   c.lerp(cc.setHex(0x695447),.24*exp(-pow((y-.044)/.066,2))*exp(-pow((z-.124)/.115,2))*rise(abs(x),.086,.16));
  });
  const fn=[];
  for(const s of [-1,1]){
   const f=tm(cap,s),yEye=.054,zEye=.142;
   // 眼球只在可见孔处鼓出，小巧的深褐色眼珠和少量湿润反光。
   const ey=.035,ez=.044;
   const ex=side(yEye,zEye),e=group(f,ex,yEye,zEye,'活动眼睑');eyes.push(e);
   function eye(u,v,t,d){
    const zz=ez*u*t,yy=ey*v*t*(1-.41*u*u)-.062*zz;
    return V(side(yy+yEye,zEye+zz,.004+.011*(1-t*t)+d)-ex,yy,zz);
   }
   patch(e,[0x302320,0x402c22,0x544035],res(9,6),res(35,21),6,(t,u,v)=>eye(u,v,t*1.04,-.003));
   patch(e,tone.eye,res(9,5),res(31,19),6,(t,u,v)=>eye(u,v,t*.913,0));
   patch(e,tone.ink,res(7,4),res(28,16),6,(t,u,v)=>eye(u*.749+.053,v*.797+.038,t,.0015));
   for(const [u,v,r,C] of [[.267,.32,.009,0xf6e7c8],[-.258,-.194,.0034,0xa8937f]]){
    const p=eye(u,v,1,.0055);orb(e,C,p.x,p.y,p.z,r*.38,r*.85,r,5,0,0,8,7);
   }
   const q=[[yEye+.022,zEye-.039,.001],[yEye+.038,zEye-.015,.006],[yEye+.043,zEye+.012,.006],[yEye+.037,zEye+.036,0]];
   tube(f,[0x625040,0xa78059,0xbc986e],q.map(([y,z,r])=>[side(y,z,.001),y,z,r]),.46,1,6,9);
   // 口角与触须也沿吻部侧面绘制。
   const lip=[[-.032,.33,.002],[-.052,.305,.003],[-.062,.273,.0038],[-.065,.234,.002],[-.057,.199,0]];
   tube(f,[0x6e4f43,0x6a5043,0x9b795a],lip.map(([y,z,r])=>[side(y,z,.0029),y,z,r]),.62,6,6,10);
   for(let j=0;j<7;j++){
    const k=j/6,y=-.021-.050*k,z=.279+.013*cos(j*2.7),x=side(y,z)+.006;
    const points=[[x,y,z,.002],[x+.059,y+.025-.039*k,z+.066-.015*k,.0018],
     [x+.132-.019*k,y+.07-.125*k,z+.121-.01*k,.0013],
     [x+.195-.023*k,y+.116-.202*k,z+.167-.019*k,0]];
    if(!compact||j%2===0)tube(f,[0xae997a,0xd2b99a,0xe9d2b2],points,.74,1,5,12);
   }
   for(let j=0;j<5;j++){
    const y=-.033-.014*(j%3),z=.251+.015*(j%4);
    orb(f,0x85705e,side(y,z,.003),y,z,.0026,.004,.0045,6,0,0,6,5);
   }
   const n=compact?16:touch?32:44;
   for(let j=0;j<n;j++){
    const seed=rand(),z=.264-.464*frac(j*.713),y=-.12+.241*frac(j*.619+.09);
    if((abs(y-yEye)/.072+abs(z-zEye)/.091)<1.07||abs(y-faceSection(z)[1])>faceSection(z)[3]*.985)continue;
    const x=side(y,z,0);
    const normal=V(s*.77,y*4,.31).normalize(),dir=V(s*.1,-.38+.52*seed,-1).normalize();
    fn.push({at:V(s*x,y,z),dir,normal,wide:.005+.004*seed,len:.029+.041*rand(),seed,key:y<-.05?'chest':'brow'});
   }
   ear(s);
  }
  strandBatch(cap,fn);
  orb(cap,tone.nose,0,-.003,.331,.033,.021,.029,0,.13,0,18,14);
  orb(cap,[0xb5876a,0xd0a188],-.009,.008,.351,.013,.004,.004,5,0,0,10,7);
  for(const s of [-1,1])orb(cap,[0x3f2926,0x57372c],s*.02,-.007,.355,.006,.0033,.006,6,s*.26,s*.24,9,7);
  orb(jaw,tone.cream,0,.01,-.015,.058,.022,.054,0,.34,0,16,10);
  // 零件收在下颌内，张口时才隐约露出。
  for(const s of [-1,1])orb(jaw,[0x8c745b,0xddc3a0],s*.008,.005,.027,.006,.008,.006,0,0,0,8,6);
 }
 function ear(s){
  const outer=group(look,s*(s===1?.152:.143),s===1?.091:.109,s===1?-.113:-.146,'耳根');
  outer.userData.s=s;outer.userData.part='wing';wings.push(outer);
  const canvas=tm(outer,s);canvas.rotation.set(-.29,.868*s,-.466*s,'YXZ');
  const wx=s===1?.131:.108,hy=s===1?.162:.161;
  const earPoint=(t,u,v,front)=>{
   const x=t*u*wx*(1+.133*v),y=.08+t*v*hy*(.936+.157*u);
   const z=-.019+.019*v*t-.013*u*t+(front?.016*sqrt(max(0,1-t*t))+.048*sin(t*PI)*pow(t,.51):-.037*sqrt(max(0,1-t*t)));
   return V(x,y,z);
  };
  const make=(p,col,f)=>patch(p,col,res(14,8),res(32,19),0,(t,u,v)=>earPoint(t,u,v,f),
    (t,u,v)=>.84+.16*rise(v,-.45,.81));
  make(canvas,[0x725947,0x937759,0xa08263,0x8f7358],false);
  make(canvas,[0x624b41,0x8f685a,0xad8171,0xbc9481,0xb9997e,0x9a7e61,0x7a614c],true);
  const hairs=[];
  for(let j=0;j<(compact?8:17);j++){
   const k=j/16,t=.826+.078*sin(j*1.32),a=PI*(.02+.89*k);
   const at=earPoint(t,cos(a),sin(a),true);
   hairs.push({at,dir:V(.48*cos(a),.84*sin(a),-.19).normalize(),normal:V(.06,.172,.984),wide:.0031,len:.015+.015*rand(),seed:rand(),key:'brow'});
  }
  strandBatch(canvas,hairs);
  // 耳根一小片浅绒遮住与眉后交接，不填充整个耳窝。
  tube(canvas,tone.flank,[[.008,-.024,-.015,.016],[.012,.003,.008,.039],
   [.02,.041,.016,.027],[.038,.079,.003,0]],.60,1,8,9);
 }
 function pawMesh(o,front){
  const f=front?1:1.10,path=[
   [.003,.001,-.017,-.015],[.006,.022,-.025,.049],[.01,.035,-.028,.072],
   [.022,.042,-.032,.094],[.034,.041,-.028,.079],[.046,.034,-.023,.051],
   [.065,.022,-.019,.026],[.081,.015,-.016,.014],[.092,.001,-.011,-.01]
  ];
  const notch=x=>max(exp(-pow((x-.017)/.009,2)),exp(-pow((x+.005)/.008,2)),exp(-pow((x+.024)/.008,2)));
  patch(o,tone.paws,res(25,15),res(32,22),0,(t,u,v)=>{
   const [y,w,z0,z1]=profile(path,t),x=u*w*f,z=(z0+z1)*.5+(z1-z0)*.5*(v>0?pow(v,.65):v);
   const split=notch(x)*rise(v,.2,.77)*rise(y,.005,.016)*(1-rise(y,.033,.052));
   return V(x,y-.005*split,z*f-.008*split);
  },(t,u,v)=>.99-.20*notch(u*.041)*rise(v,.14,.7)*(1-rise(t,.39,.66)));
  if(!compact)for(let k=0;k<4;k++){
   const x=(k-1.5)*.021*f,z=(.079+.013*sin(PI*k/3))*f;
   orb(o,[0x9a705b,0xc29472,0xc1a080],x,.018,z,.005,.0046,.011,0,.05,0,8,6);
  }
 }
 function limb(s,front){
  const upper=front?.188:.182,lower=front?.233:.218;
  const x=s*(front?.127:.158),y=front?.044:hipY-.016,z=front?.473:-.511;
  const shoulder=group(front?pivot:body,x,y,z,front?'前肩':'后髋'),
   knee=group(shoulder,0,-upper,0,front?'前肘':'后膝'),paw=group(knee,0,-lower,0,front?'前爪':'后爪');
  shoulder.userData.part=knee.userData.part=paw.userData.part='belly';
  const w=front?.056:.113,sw=front?.036:.05;
  tube(shoulder,front?tone.cream:tone.flank,[[0,.087,.001,.02],[0,.055,-.003,w*.75],
   [0,.008,0,w],[s*.008,-upper*.41,0,w*.806],[s*.005,-upper*.85,.001,sw*.97],
   [0,-upper-.024,.01,.021]],1.16,0,12,16);
  tube(knee,[0x806950,0x9f8463,0xb79974,0x9f7d67],[[0,.04,-.003,.024],[0,.006,0,sw],
   [0,-lower*.32,.002,sw*.825],[s*.004,-lower*.62,.003,sw*.55],
   [0,-lower+.03,.008,sw*.474],[0,-lower+.002,.011,.008]],1.17,0,11,14);
  const hairs=[];
  for(let j=0;j<(compact?8:17);j++){
   const nn=rand(),d=.035+.116*rand(),ang=TAU*frac(j*.418);
   hairs.push({at:V((w*.92-d*.28)*cos(ang),.034-d, (w*.96-d*.11)*sin(ang)),
    dir:V(.11*cos(ang),-.974,-.13).normalize(),normal:V(cos(ang),.23,sin(ang)),
    wide:.0045+.003*nn,len:.037+.048*nn,seed:nn,key:front?'chest':'grey'});
  }
  strandBatch(shoulder,hairs);
  pawMesh(paw,front);
  // 对角两组相差半步，.66 周期是支撑期，所以任何时刻至少两爪落地。
  return {shoulder,knee,paw,front,s,upper,lower,x,baseline:front?.224:-.544,
    phase:(s>0)===front?0:.5};
 }
 const STEP=.236,STANCE=.66;
 function setFeet(){
  pivot.updateMatrix();inv.copy(pivot.matrix).invert();
  for(const l of muscles){
   const {shoulder,knee,paw,upper,lower,x,baseline,front,s,phase}=l;
   const p=frac(cycle+phase),step=p<=STANCE?0:(p-STANCE)/(1-STANCE),standing=front&&stand>.003;
   // 支撑期脚下点对世界不动：位移与机身前移抵消；摆动期用端点速度相同的三次曲线。
   const pos=p<=STANCE?(.371-p)*STEP:(.371-STANCE+smooth(step)-.34*step*(1-step)*(1-2*step))*STEP;
   const lift=.064*sin(PI*step)**2*run;
   const y=.003+lift+(standing?stand*(.296+.015*sin(t*4+s)):0);
   e0.set(x,y,baseline+pos+(standing?-.154*stand:0));
   if(front)e0.applyMatrix4(inv);
   e0.sub(shoulder.position);
   const gy=e0.y,gz=e0.z,d=limit(hypot(gy,gz),.026,upper+lower-.002);
   const axis=atan2(-gz,-gy),sgn=front?1:-1;
   shoulder.rotation.x=axis+sgn*acos(limit((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
   knee.rotation.x=-sgn*acos(limit((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
   paw.rotation.x= -shoulder.rotation.x-knee.rotation.x-(front?pivot.rotation.x:0)-.4*lift-(standing?.26*stand:0);
   paw.rotation.z=standing?-s*.17*stand:0;
   l.soleY=y;l.planted=p<=STANCE&&!standing;
  }
 }

 const disposable=[];
 function lantern(on){
  const cl=[0x4d3025,0x84502f,0xaa7545,0x8b613d],pr=PI/6;
  function lathe(p,col,path,mode,n,m){
   patch(p,col,res(n,9),res(m,19),mode,(t,u,v)=>{
    const [y,r,d]=profile(path,t),a=atan2(v,u),w=1+d*cos(6*a);
    return V(r*u*w,y,r*v*w);
   });
  }
  const cap=group(on,0,-.083,0,'单盏铜灯');
  cap.userData.part='tail';
  const clasp=[];
  for(let j=0;j<=17;j++){const a=j/17*TAU;clasp.push([.022*cos(a),-.033+.034*sin(a),.0025*sin(a),.0055])}
  // 挂环顶端就是尾尖停放处。
  const grip=group(on,0,0,0,'尾灯扣');
  tube(grip,cl,clasp,.91,4,6,20);
  // SVG 不是模型；六瓣铜灯轮廓、灯罩与扣环各为实际曲面。
  lathe(cap,tone.bronze,[[-.024,.071,.032],[-.014,.085,.043],[-.006,.084,.043],[.001,.073,.028],[.018,.046,.023],[.023,.019,0]],4,12,31);
  const y=-.19;
  lathe(on,tone.bronze,[[y-.052,.018,.019],[y-.044,.052,.023],[y-.031,.066,.029],[y-.025,.067,.04],[y-.018,.065,.047]],4,11,32);
  tube(on,tone.tin,[[0,y-.045,0,.008],[0,y-.066,0,.009],[.002,y-.096,0,.001]],.93,4,6,10);
  for(let i=0;i<6;i++){
   const a=pr+i*TAU/6,c=cos(a),s=sin(a);
   tube(on,cl,[[.071*c,-.103,.071*s,.0046],[.085*c,-.124,.085*s,.0041],
    [.09*c,-.164,.09*s,.004],[.065*c,-.212,.065*s,.0048]],.95,4,5,11);
  }
  const geometry=new T.BufferGeometry();
  const pos=[],uv=[],indices=[];
  const series=[[.0,.07],[.16,.086],[.39,.092],[.68,.083],[.88,.070],[1,.062]];
  for(let j=0;j<series.length;j++)for(let i=0;i<=36;i++){
   const [u,r]=series[j],p=(i/36)*TAU+pr,w=r*(1+.035*cos(p*6));
   pos.push(w*cos(p),-.103-.111*u,w*sin(p));uv.push(i/36,u);
   if(j&&i){const k=j*37+i;indices.push(k-38,k-1,k,k-38,k,k-37)}
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const uniforms={t:{value:0},bright:{value:.86}};
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
   vertexShader:'varying vec2 q; varying vec3 v,n; void main(){q=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:`varying vec2 q;varying vec3 v,n;uniform float t,bright;
    void main(){float rim=abs(dot(normalize(n),normalize(v)));
      float v0=pow(max(0.,sin(q.y*3.141593)),1.28);
      float k=.51+.188*sin(q.x*37.699+q.y*2.1)+.015*cos(q.x*196.+q.y*109.);
      float f=smoothstep(.22,.74,v0*(.92+.113*sin(t*3.13)+.061*sin(t*6.84))+k*.31);
      vec3 color=mix(vec3(.39,.216,.13),vec3(.99,.52,.225),.46+.47*f);
      color=mix(color,vec3(1.,.839,.566),bright*f*.74*pow(rim,.52));
      gl_FragColor=vec4(color,1.);
    }`
  });
  const glass=new T.Mesh(geometry,mat);glass.userData.part='tail';
  on.add(glass);disposable.push(geometry,mat);
  const data=new Uint8Array(32*32*4);
  for(let j=0;j<1024;j++){
   const x=(j%32-15.5)/15.5,y=((j/32|0)-15.5)/15.5,d=x*x+y*y;
   data.set([255,193,118,Math.round(98*max(0,1-d)*exp(-4*d))],j*4);
  }
  const tex=new T.DataTexture(data,32,32);tex.needsUpdate=true;
  const sm=new T.SpriteMaterial({map:tex,color:0xff9f64,depthWrite:false,transparent:true,opacity:.44,blending:T.AdditiveBlending});
  const sprite=new T.Sprite(sm);sprite.position.y=-.17;sprite.scale.setScalar(.41);K.fx(sprite);on.add(sprite);
  disposable.push(tex,sm);
  return (dt)=>{
   uniforms.t.value=dt;uniforms.bright.value=sleep?.24:.75+.425*light;
   sm.opacity=(sleep?.17:.65)+(.14+.27*light)*(.5+.5*sin(dt*2.17+.4));
   sprite.scale.setScalar(.436+.043*sin(dt*2.14)+.132*light);
  };
 }

 function tailRig(){
  const tail=group(body,0,.315,-.702,'柔尾');tail.userData.part='tail';
  const path=[[0,.015,.069,.052],[.023,-.026,-.141,.044],[.061,.045,-.276,.037],
   [.12,.237,-.341,.029],[.137,.422,-.266,.024],[.16,.577,-.085,.019],
   [.192,.735,.003,.018],[.242,.936,-.051,.015],[.32,1.025,-.244,.014],
   [.382,1.003,-.422,.012],[.404,.931,-.49,.011]];
  A.tube(tail,tone.grey,path,.873,1,res(14,8),res(53,34),[0,1,0]);
  const m=raw(tail);m.gait=[];
  const sm=C(0x6c4a41),tip=C(0xae8364),med=C(0x907260),vs=C(0);
  for(let i=0;i<m.p.length/3;i++){
   const u=m.g[i*4],t=m.g[i*4+1],f=cos(t*151.8-3.1*u);
   vs.fromArray(m.c,i*3).lerp(med,.33+u*.17)
    .lerp(f<0?sm:tip,.12*abs(f)*rise(t,.08,.29));
   vs.toArray(m.c,i*3);
   m.gait.push(3*t*(1-t)**2,3*t*t*(1-t),t**3,0);
  }
  const end=path[path.length-1],susp=group(tail,end[0],end[1],end[2],'尾灯挂点'),
   hanger=group(susp,0,0,0,'垂灯');
  const sparkle=lantern(hanger);
  hanger.scale.setScalar(1.36);
  // 六瓣灯沿逐瓣卷起，灯下流苏轻摆，尾梢与灯扣共用挂点。
  const lobes=[];
  for(let i=0;i<6;i++){
   const h=group(hanger,0,-.09,0,'灯檐');h.rotation.y=TAU*i/6;
   const petal=group(h,0,0,.032,'焰瓣');lobes.push(petal);
   tube(petal,[0x342527,0xbd6126,0xffd982],[[0,.013,-.012,.003],[0,.007,.009,.025],[0,.004,.044,.038],[0,-.001,.066,.025],[0,.017,.089,0]],.273,3,9,10,[0,1,0]);
   tube(petal,[0xffb259,0xfff4b7],[[0,.015,.006,.002],[0,.015,.037,.004],[0,.008,.062,.002],[0,.019,.088,0]],.657,5,5,8,[0,1,0]);
  }
  const knot=group(hanger,0,-.251,0,'流苏');
  orb(knot,[0x114044,0x76cfc4,0xfff7ce],0,-.026,0,.019,.029,.019,4,0,0,12,10);
  for(let s of [-1,0,1])tube(knot,[0xa94722,0xe38534,0xffce71],[[0,-.041,0,.004],[s*.008,-.064,0,.007],[s*.006,-.086,.008,.006],[s*.02,-.105-.025*(1-abs(s)),.019,.001]],.71,1,6,9);

  function follow(){
   const f=sin(t*2.41-.39),g=sin(t*2.18+.417);
   A.steps[0].set(.018*f+.004*sin(cycle*TAU),.013*g,-.025*run);
   A.steps[1].set(.032*g,.029*f,.016*g+.018*run);
   A.steps[2].set(.039*g+.015*sin(cycle*TAU)*run,.03*f-.035*run,.021*g+.023*sniff);
   susp.position.set(end[0]+A.steps[2].x,end[1]+A.steps[2].y,end[2]+A.steps[2].z);
   tail.updateWorldMatrix(true,false);tail.getWorldQuaternion(quat).invert();
   hanger.quaternion.setFromUnitVectors(up,e0.copy(up).applyQuaternion(quat));
   hanger.rotateZ(.029*f+.074*run*sin(cycle*TAU-.4));
   hanger.rotateX(.049*g+.088*run*sin(cycle*TAU+.307));
   for(const e of lobes)e.rotation.x=-.36*light;
   knot.rotation.x=.123*sin(t*2.3)+run*.28*sin(cycle*TAU-.71);
   knot.rotation.z=.19*cos(t*2.82)+.23*light;
   sparkle(t);
  }
  return {tail,susp,hanger,follow};
 }
 torso();face();
 for(const s of [-1,1])for(const front of [true,false])muscles.push(limb(s,front));
 const TAIL=tailRig();
 const c={A,V,C,group,tube,orb,compact,find:(_,z)=>faceSection(z)};
 G.coronet(c,look,cheekPath,.1,.132,G.ice,.69);
 const silky=[];
 // 下颌绒延长成霜白胸襟。肩绒与蝉翼式披帛分别固定于俯仰骨架，不随灯一起摆。
 for(const s of [-1,1]){
  const h=tm(pivot,s);
  G.sweep(c,h,[0x6d5342,0xc9a572,0xffedd0],[.084,.302,.657],[.131,.005,.508],.095,5,[1,.37,-.02],.03,-.013);
  G.sweep(c,h,[0x82552e,0xb88541,0xffdf8d],[.123,.352,.616],[.208,.263,.21],.081,4,[.18,.53,.069],.032,.076);
  const f=group(h,.149,.215,.568,'夜行披帛');silky.push(f);
  for(let i=0;i<2;i++){
   const y=i===0?.06:-.021,d=i===0?.018:.075;
   const knots=[[0,.058,0,.017],[.069,.024+y,-.151,.053],[.103,-.026+y,-.294,.073],[.126,-.035+y,-.441-d,.062],[.173,.005+y,-.578-d,.039],[.174,.116+y,-.72-d,.02],[.14,.133+y,-.793-d,0]];
   tube(f,i===0?[0x143036,0x256568,0x3da19c,0x7bcec2]:[0x1b2832,0x1f555d,0x468d88,0xe8c389],knots,.27,2,11,21,[1,0,0]);
   G.reed(c,f,knots.map(([x,y,z,r])=>[x+.2*r,y+r*.94,z]),G.gold,3,.0068);
  }
  const z=group(h,.165,.214,.576,'铜玉纽');G.bead(c,z,.025,.016,-.025,.031,G.ice);
  const f2=tm(look,s);
  G.sweep(c,f2,[0x684337,0xb67c48,0xf3cb79],[.122,.054,-.082],[.149,.132,-.393],.053,4,[.1,.64,0],.024,.037);
  G.reed(c,f2,[[.13,.089,.111],[.166,.081,.071],[.183,.065,.037],[.19,.06,-.053]],G.amber,5,.0049);
  G.sweep(c,f2,[0x9a784e,0xe4c89e,0xffeed1],[.159,-.031,.059],[.185,-.11,-.206],.071,5,[.236,.655,.012],.008,-.026);
 }
 G.ring(c,pivot,[0,.246,.57],.183,.164,.015,-.123);
 G.bead(c,pivot,0,.113,.725,.033,G.ice,1.25);
 const forelocks=group(look,0,.126,.023,'霜锋');
 G.sweep(c,forelocks,[0x684131,0xab7346,0xf7cd75],[0,0,.018],[0,.13,-.246],.072,5,[1,.2,0],.04,.051);

 const theHand=group(muscles[2].paw,0,.059,.071,'持物点');
 const atlas=A.finish();
 const lampPos=V(),lampWorld=V();
 let cloth,lastFrame=-1,lastCamera=null;
 g.traverse(o=>{
  if(o.isMesh&&o.material.uniforms?.fibers){
   cloth=o.material;
   o.onBeforeRender=(renderer,scene,camera)=>{
    if(lastFrame===renderer.info.render.frame&&lastCamera===camera)return;
    lastFrame=renderer.info.render.frame;lastCamera=camera;
    TAIL.hanger.localToWorld(lampWorld.set(0,-.15,0));
    lampPos.copy(lampWorld).applyMatrix4(camera.matrixWorldInverse);
    cloth.uniforms.flypower.value=sleep?.17:.66+.62*light;
   };
  }
  if(!o.isMesh||o.userData.part)return;
  let p=o.parent;while(p&&!p.userData.part)p=p.parent;o.userData.part=p?.userData.part||'belly';
 });
 if(cloth){
  cloth.uniforms.flypower={value:.66};cloth.uniforms.flylamp={value:lampPos};
  cloth.fragmentShader=cloth.fragmentShader
   .replace('uniform sampler2D fibers;uniform float flash;','uniform sampler2D fibers;uniform float flash;uniform float flypower;uniform vec3 flylamp;')
   .replace('pow(b,2.)*.65+.26*pow(fr,3.)','pow(b,2.)*.29+.138*pow(fr,3.)')
   .replace('if(mode<.5)grain*=.55;',[
    'if(mode<.5){vec2 lp=vec2(vLocal.x+.362*vLocal.y,vLocal.z-.181*vLocal.y);',
    'float phase=lp.x+.016*sin(8.*lp.y+4.*lp.x);',
    'float fine=texture2D(fibers,vec2(5.1*phase,2.76*lp.y)).r-.5;',
    'float fleck=texture2D(fibers,vec2(10.43*phase,6.1*lp.y)).b-.5;',
    'grain=.323*grain+.193*fine+.073*fleck;}'
   ].join(''))
   .replace('vec3 high=max(col-.79,vec3(0.));','vec3 m=flylamp+vV;float att=.72/(.78+6.*dot(m,m));col+=vec3(.98,.52,.18)*max(0.,dot(n,normalize(m)))*att*flypower;vec3 high=max(col-.79,vec3(0.));');
 }
 const actions={
  stand:[2.78,.53],sniff:[2.17,.42],walk:[2.78,.52],light:[2.76,.39]
 };
 function command(kind){
  if(kind==='idle'){motion=null;return true;}
  if(!Object.hasOwn(actions,kind))return false;
  const [duration,fade]=actions[kind];motion={kind,pos:0,duration,fade};return true;
 }
 function motionEase(v,w,s,dt){return v+(w-v)*(1-exp(-s*dt))}
 function update(now,dt=.016,s={}){
  dt=limit(dt,0,.072);sleep=!!s.sleep;t+=dt*(sleep?.35:1);let k='',env=0;
  if(motion){
   motion.pos+=dt;const {pos,duration,fade,kind}=motion;k=kind;
   env=rise(pos,0,fade)*(1-rise(pos,duration-fade,duration));
   if(pos>=duration)motion=null;
  }
  run=motionEase(run,sleep?0:k==='walk'?env:limit(1.38*(s.walkSpeed||0)),11,dt);
  const distance=dt*.401*run;
  cycle+=distance/STEP;travel+=distance*bodyScale;
  stand=motionEase(stand,k==='stand'?env:0,10,dt);
  sniff=motionEase(sniff,k==='sniff'?env:s.looking?.41:0,9,dt);
  light=motionEase(light,k==='light'||k==='stand'?env:s.act==='cast'?.65:0,8,dt);
  for(const o of silky)o.rotation.x=.081*sin(t*3.57)+.139*run*sin(cycle*TAU-.38)+.372*stand;
  forelocks.rotation.x=.073*sin(t*3.3)+.19*stand;
  const riseBody=.004*sin(t*2.53)+.014*run*sin(cycle*4*PI);
  pivot.rotation.set(-.451*stand+.023*sin(cycle*4*PI)*run-.012*sniff,0,0);
  pivot.position.set(0,hipY+.027*stand+riseBody,-.291-.034*stand);
  look.rotation.set(-.135+.238*stand-.092*sniff-.041*sin(t*12.7)*sniff, .028*sin(t*1.31)+.145*sniff*sin(t*3.03),.02*sin(t*2.11));
  look.position.set(0,.004*sin(t*2.34),.018*sniff+.011*sin(t*9.4)*sniff);
  if(s.prototype){
   let blink=1;const p=frac((t+.51)/3.43);
   if(sleep)blink=.09;else if(p<.043)blink=max(.08,abs(p-.0205)/.0225);
   for(const eye of eyes)eye.scale.y=blink;
   jaw.rotation.x=.021+.062*sniff*(.4+.6*sin(t*10));
  }
  for(const [i,w] of wings.entries()){
   const s=w.userData.s,p=pow(max(0,sin(t*3.21+i*1.8)),12);
   w.rotation.set(.042*sin(t*2.18+i)-.154*p+.124*sniff*sin(t*3.2+i*.9),
    s*(.049*sin(t*1.83+i)+.102*sniff*cos(t*4.7+i)),s*.091*p+.033*sin(t*3.26+i));
  }
  setFeet();TAIL.follow();
 }
 g.scale.setScalar(bodyScale);
 update(0,.016,{prototype:true});
 g.userData.previewLantern=true;
 g.userData.dispose=()=>{
  if(disposed)return;disposed=true;atlas.dispose();
  for(const geo of atlas.geometries.values())geo.dispose();
  for(const a of disposable)a.dispose()
 };
 const bounds=K.bounds(g);
 const fx={get distance(){return travel},muscles,swing:TAIL.hanger,tailTip:TAIL.susp,
 get run(){return run},get stand(){return stand},get light(){return light},get phase(){return cycle}};
 return {g,body,head,tail:TAIL.tail,jaw,eyes,wings,blush:[],crest,top,mouth,hand:theHand,
  update,bookMotion:command,get bookBusy(){return !!motion},hover:false,centerY:.57,frameY:.55,modelHeight:bounds.max.y-bounds.min.y,
  forwardYaw:0,walkYaw:0,headDown:.16,lookK:.71,bouncy:.54,footprint:.85,prototypeFx:fx};
}
function going(x,a,b){return rise(x,a,b)}
G.family({id:'lanternMouse',view:-.927,signature:'子夜提灯',special:'stand',look:'sniff',note:'细尾高挑六瓣铜灯，后足起身时灯瓣与披帛同时张开。'},build);
})(window);
