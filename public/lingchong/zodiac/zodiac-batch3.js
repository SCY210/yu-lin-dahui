/* 第三批：报晓鸡 / 守夜犬 / 福泉猪。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit,{register,quad,tools,setupSpecial,hoof,t:{PI,TAU,rise,frac,clamp,smooth,sideList}}=Z;
const {sin,cos,abs,max,pow,hypot,atan2,acos,exp}=Math;
const bone=[0x675a4b,0x90806b,0xbcaa8e,0xd4c0a3];
const slate=[0x3e403a,0x4c4940,0x5d584c,0x776b59,0x5f564a];
const buff=[0x705543,0x907658,0xb39973,0xc3aa83,0x9e886e];
const pig=[0x76565b,0x97777a,0xb89190,0xc6a0a0,0x9e7f81];
const rose=[0x754f55,0x996c72,0xb78a8c,0xcfa4a0,0xa18082];
const comb=[0x6a362d,0x90423d,0xb95a4e,0xc36d5f,0xa24e43];
const poultry=[0x624638,0x915c3e,0xb07646,0xca9a5d,0xb48852];
const reflect=[0x263e35,0x36554a,0x4d6353,0x66745c];
const amber=[0x73543c,0xa67646,0xc39262,0x9e7553];

const rooster={id:'dawnRooster',sign:'鸡',label:'报晓鸡',batch:3,view:-.98,signature:'振翼报晓',
 note:'红冠、单独开合的喙与青黑镰尾。两翅襟羽张开时，喉部仍会独立鼓起。',frameY:.72};
register(rooster,function(K,stage,options,spec){
 const c=tools(K,stage,options),{A,V,group,tube,skin,paint,orb,facial,mirror}=c,{g,body}=A;
 const frame=group(body,0,0,0,'羽躯');frame.userData.part='belly';
 const path=[[-.529,.581,.001,.001],[-.424,.581,.158,.165],[-.308,.604,.219,.235],
  [-.17,.617,.243,.252],[-.03,.633,.212,.231],[.137,.681,.167,.187],[.254,.748,.149,.153],
  [.325,.834,.11,.14],[.364,.906,.084,.144],[.409,.947,.001,.002]];
 skin(frame,poultry,path,0,36,37);
 paint(frame,(C,F,x,y,z,u,q)=>{C.lerp(F.setHex(0x7d5842),.49*(1-rise(y,.532,.742)));
  C.lerp(F.setHex(0xcd9d62),.65*rise(z,-.18,.337)*rise(y,.67,.91));
 });
 const neck=group(frame,0,.834,.273,'脖颈'),head=group(neck,0,.191,.078,'鸡首');
 head.userData.part='head';
 tube(neck,poultry,[[0,-.153,-.066,.116],[0,-.061,-.027,.143],[0,.065,.016,.116],
  [0,.181,.076,.087],[0,.262,.111,.065]],.823,0,17,26,[0,0,1]);
 const face=[[-.167,.011,.001,.001],[-.123,.023,.081,.087],[-.072,.03,.125,.11],
  [.007,.026,.13,.113],[.081,.017,.106,.092],[.133,.008,.075,.061],[.163,-.001,.001,.001]];
 skin(head,[0x915c3e,0xb48651,0xc8a063,0xd8b374],face,0,29,39);
 const crest=group(head,0,0,0,'鸡冠'),mouth=group(head,0,-.012,.219,'喙'),jaw=group(head,0,-.038,.106,'下喙'),
  top=group(head,0,.341,.017,'头顶');
 // 一片连肉冠，经三段几何弧起伏，不堆三颗球。
 const cap=[];
 for(let j=0;j<=12;j++){
  const q=j/12,z=-.104+.219*q,cy=.094+.154*sin(q*PI)+.028*abs(sin(q*3.47*PI));
  cap.push([z,cy-.025,.01+.017*sin(q*PI),.057+.025*sin(q*PI)]);
 }
 skin(crest,comb,cap,0,34,32);
 skin(head,amber,[[.098,.004,.014,.026],[.132,.001,.067,.039],[.186,-.012,.059,.037],
  [.233,-.022,.042,.024],[.293,-.035,.001,.002]],0,22,29);
 skin(jaw,[0x704739,0x9e6745,0xb67e51],[[.016,-.016,.031,.011],[.051,-.017,.059,.026],
  [.105,-.017,.041,.018],[.17,-.001,.001,.001]],0,16,24);
 const eyes=[];
 for(const s of sideList){
  const f=mirror(head,s);
  const mask=group(f,.086,.009,.071);
  mask.rotation.y=.27;
  orb(mask,comb,0,-.019,0,.042,.056,.075,0,.04,0,17,13);
  facial(face,head,f,{y:.042,z:.078,ry:.031,rz:.035,col:0x9b713a,pupil:[.74,.81]},eyes);
  tube(jaw,comb,[[s*.024,-.014,.016,.016],[s*.047,-.045,.04,.031],
   [s*.051,-.091,.033,.026],[s*.043,-.119,.061,.001]],.69,0,9,13);
  orb(head,0x76593d,s*.041,.006,.173,.006,.003,.009,6,0,0,7,5);
 }
 const wings=[],flypanels=[];
 for(const s of sideList){
  const wing=group(frame,s*.192,.664,.146,'翼根'),f=mirror(wing,s);
  wing.userData.part='wing';wing.userData.s=s;wings.push(wing);
  const tip=group(f,.008,-.042,-.193,'飞羽翼尖');
  for(let j=0;j<7;j++){
   const k=j/6,y=.099-.225*k,x=.048-.023*k;
   const o=j<3?f:tip,y0=j<3?y:y+.044;
   const z=j<3?-.013:.178, pal=j%3===0?[0x684735,0xa77546,0xc48f55]:[0x5a4136,0x76533b,0xab7b48,0x9b693d];
   tube(o,pal,[[0,y0,z,.016],[x,y0-.012,z-.215,.071],[x*.8,y0-.021,z-.363,.066],
    [.042,y0-.039,z-.497-.083*k,.046],[.029,y0-.07,z-.581-.102*k,0]],.43,2,11,15,[1,0,0]);
  }
  flypanels.push({wing,tip,s});
 }
 const tail=group(frame,0,.744,-.401,'青黑镰尾');
 tail.userData.part='tail';
 const quills=[];
 for(let j=0;j<9;j++){
  const k=j/8,f=k*2-1;
  const o=group(tail,.043*f,0,0,'镰羽');
  const h=.427-.161*abs(f);
  tube(o,j%3===0?[0x263c33,0x3e6252,0x667561,0x85916c]:reflect,
   [[0,0,0,.034],[f*.052,h*.379,-.095,.055],[f*.116,h*.896,-.227,.061],
   [f*.172,h*1.07,-.418,.064],[f*.201,h*.875,-.588,.039],[f*.221,h*.604,-.687-.055*k,0]],.47,2,12,23,[1,0,0]);
  quills.push({o,f});
 }
 const legs=[],stride=.208;
 for(const s of sideList){
  const hip=group(body,s*.105,.552,-.117,'腿根'),shin=group(hip,0,-.264,0,'跗跖'),foot=group(shin,0,-.292,0,'鸡趾');
  for(const a of [hip,shin,foot])a.userData.part='belly';
  tube(hip,[0x987551,0xb18a5c,0xbd9867],[[0,.079,0,.021],[0,.006,0,.064],[0,-.099,.003,.048],
   [0,-.201,.008,.035],[0,-.27,.02,.025]],.84,0,13,16);
  tube(shin,amber,[[0,.035,0,.026],[0,-.006,.009,.031],[0,-.146,-.006,.021],[0,-.238,-.016,.026],[0,-.287,-.021,.016]],.89,0,11,19);
  for(let i=0;i<5;i++){
   const y=-.052-i*.046;c.orb(shin,[0x986942,0xc8955b],0,y,.031-.002*i,.024,.007,.008,0,0,0,10,7);
  }
  for(let j=-1;j<=1;j++){
   const z=.146-.031*abs(j);
   tube(foot,amber,[[j*.013,.03,.009,.017],[j*.029,.024,.06,.021],[j*.053,.017,z,.0155],
    [j*.058,.012,z+.039,.006],[j*.061,.007,z+.053,0]],.75,0,8,11);
  }
  tube(foot,amber,[[0,.022,-.007,.016],[-s*.018,.015,-.051,.015],[-s*.026,.014,-.088,.011],[-s*.03,.011,-.11,0]],.84,0,7,9);
  legs.push({hip,shin,paw:foot,s,phase:s>0?0:.5});
 }
 const hand=group(frame,.081,.597,.158,'持物点');
 let pos=0,steps=.081,w0=0,sing=0,look=0,time=0,cmd=null;
 const ease=(a,b,k,d)=>a+(b-a)*(1-exp(-k*d));
 function act(k){if(k==='idle'){cmd=null;return true}if(!['walk','signature','look'].includes(k))return false;
  cmd={k,t:0,len:3.01};return true}
 function update(_,dt=.016,s={}){
  dt=clamp(dt,0,.075);time+=dt*(s.sleep?.33:1);let k='',a=0;
  if(cmd){cmd.t+=dt;k=cmd.k;a=rise(cmd.t,0,.43)*(1-rise(cmd.t,cmd.len-.49,cmd.len));if(cmd.t>=cmd.len)cmd=null}
  w0=ease(w0,k==='walk'?a:clamp((s.walkSpeed||0)*1.21),10,dt);
  sing=ease(sing,k==='signature'?a:0,11,dt);look=ease(look,k==='look'?a:0,7,dt);
  const dx=.351*w0*dt;pos+=dx;steps+=dx/stride;
  const f=steps*TAU;
  frame.rotation.z=.049*w0*cos(f);frame.position.y=.008*cos(2.2*time)+.021*w0*sin(2*f);
  neck.rotation.set(-.286*sing+.066*w0*sin(f),.11*sin(time*2.39)+.378*look*sin(time*3.12),.071*sin(time*2.84));
  neck.position.y=.834+.058*sing;
  head.rotation.x=-.214*sing+.081*w0*sin(f+.93);
  crest.rotation.z=.081*w0*sin(f+.52)+.129*sing*sin(time*8.39);
  if(s.prototype){
   jaw.rotation.x=.552*sing*(.43+.56*max(0,sin(time*6.67)));
   let b=frac((time+.37)/3.17);
   for(const e of eyes)e.scale.y=b<.051?max(.08,abs(b-.025)/.026):1;
  }
  for(const {wing,tip,s} of flypanels){
   const f0=sing*(.39+.61*pow(abs(sin(time*7.58)),1.73));
   wing.rotation.set(-.11*f0,s*.381*f0,-s*.737*f0);
   tip.rotation.set(.122*sing*sin(time*8.69),s*.177*f0,-s*.181*f0);
  }
  tail.rotation.z=.161*w0*sin(f-.41)+.171*sing*sin(time*3.79);
  tail.rotation.x=-.19*sing;
  for(const {o,f} of quills)o.rotation.z=.091*f*sin(time*2.74)+.186*f*sing;
  for(const l of legs){
   const p=frac(steps+l.phase),a=p<.66?0:(p-.66)/.34,dz=(.383-p+smooth(a))*stride;
   const lift=.12*pow(max(0,sin(a*PI)),1.83)*w0;
   const z=.093+dz,y=lift-.544,d=clamp(hypot(y,z),.023,.552),a0=atan2(-z,-y);
   const upper=.264,lower=.292;
   l.hip.rotation.x=a0-acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
   l.shin.rotation.x=acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
   l.paw.rotation.x=-l.hip.rotation.x-l.shin.rotation.x-.37*lift;l.contact=p<=.66;
  }
 }
 update(0,.016,{prototype:true});
 const fx={prototypeFx:{legs,get distance(){return pos},get walk(){return w0},get phase(){return steps},signature:spec.signature}};
 const result=setupSpecial(c,spec,{g,body,head,tail,eyes,wings,jaw,crest,top,mouth,hand,update,bookMotion:act,fx});
 Object.defineProperty(result,'bookBusy',{get:()=>!!cmd});
 return result;
});

register({
 id:'nightDog',sign:'犬',label:'守夜犬',batch:3,view:-.855,signature:'仰头守望',
 note:'墨背、斜立双耳与淡色双眉，夜里不乱吠，只会抬头听风。',scale:1.04,pivot:[.487,-.367],speed:.427,stride:.279,stepHeight:.133,
 coat:slate,faceCoat:[0x47443c,0x595247,0x74675a,0x886f5a,0x755f4e],
 trunk:[[-.642,.504,.001,.001],[-.536,.522,.141,.15],[-.416,.552,.238,.253],[-.232,.551,.246,.235],
  [-.036,.539,.19,.199],[.123,.555,.203,.217],[.277,.575,.236,.251],[.409,.631,.215,.252],
  [.538,.721,.161,.181],[.646,.797,.104,.119],[.687,.826,.001,.001]],
 headAt:[0,.825,.537],topY:.526,face:[[-.236,.023,.001,.001],[-.169,.059,.126,.133],
  [-.073,.056,.202,.171],[-.013,.051,.23,.184],[.046,.028,.204,.156],
  [.127,-.02,.163,.119],[.208,-.063,.127,.097],[.271,-.078,.109,.079],
  [.334,-.079,.077,.055],[.381,-.078,.001,.001]],
 eye:{y:.071,z:.138,ry:.044,rz:.059,col:0x9a714c,brow:[0x6f5842,0xb09066],slant:.15,vertical:true,pupil:[.63,.88]},
 nose:{kind:'dog',z:.344,y:-.069,w:.078,h:.051,p:.071,col:[0x332a28,0x473b3a,0x665350],
  pale:[0x594637,0x987657,0xb59a78]},
 ear:{at:[.145,.123,-.127],form:[.081,.171,-.287,.66,.68,.97,.014],
  tint:[0x5a4d48,0x817062,0xa28774,0x746759,0x4c453d],back:slate},
 legs:{front:[.142,.457,.311,.214,.284,1,.087,.054],back:[.143,.464,-.401,.234,.286,-1,.123,.052],
  frontZ:.366,backZ:-.447,shin:buff,
  paw:{type:'paw',w:.089,len:.134,h:.071,col:buff}},
 tail:{path:[[0,.613,-.49,.082],[.103,.61,-.693,.075],[.275,.669,-.867,.062],
  [.439,.813,-.941,.058],[.562,.945,-.928,.052],[.615,1.021,-.846,.038],[.634,1.026,-.778,.017],[.627,1.01,-.731,.001]],
  coat:slate,amp:.19,kick:.17,adorn(c,p){
   for(let j=0;j<4;j++)c.tube(p,[0x6c5a49,0x9d8a6e,0xbeaa8a],[[0,0,-.04,.024],
    [.029*j,.007,.003,.026],[.046*j,-.021,.049,0]],.63,1,7,9)
  }},
 bodyPaint(c,f,x,y,z){c.lerp(f.setHex(0xb19873),.9*(1-rise(y,.31,.535))*(.8+.2*cos(z*5.2)));},
 facePaint(c,f,x,y,z){
  const patch=.77*exp(-pow((abs(x)-.147)/.069,2)-pow((y-.109)/.068,2))*rise(z,.028,.19);
  c.lerp(f.setHex(0xc5a070),patch);
  c.lerp(f.setHex(0xa28667),.87*(1-rise(y,-.065,.024))*rise(z,-.08,.09));
 },
 faceDetail(c,p){
  for(let j=0;j<11;j++){const h=j/10;
   c.bristle(p,c.V(.131+.057*h,-.048-.056*h,.172-.099*h),c.V(.18,-.529,-.816).normalize(),
    c.V(.708,-.188,.57).normalize(),.046+.044*h,.009,[0x786450,0xa99075],h);
  }
 },
 bodyDetail(c,b){
  for(const s of sideList)for(let j=0;j<17;j++){
    const u=j/16;
    c.bristle(b,c.V(s*(.055+.135*u),.578-.157*u,.523-.063*u),c.V(s*.098,-.903,-.414).normalize(),
      c.V(s*.29,.16,.922).normalize(),.106-.026*u,.012,[0x8e7152,0xb09977],u);
  }
 },
 pose(t,p,w,a){return {head:-.403*p,pitch:-.086*p,bodyY:.024*p,ear:-.255*p,jaw:.225*p,yaw:.181*p*sin(2.73*t)}}
},quad);

register({
 id:'springPig',sign:'猪',label:'福泉猪',batch:3,view:-.96,signature:'低鼻拱地',
 note:'玫灰短鬃、小折耳和浅粉圆鼻，拱地时先屈前腿，再抬鼻嗅探。',scale:1.09,pivot:[.338,-.387],speed:.312,stride:.197,stepHeight:.087,frameY:.516,
 coat:pig,faceCoat:[0x8a6a6d,0xb5898a,0xc39c97,0xd1a9a3,0xbf9891],
 trunk:[[-.679,.395,.001,.001],[-.604,.437,.159,.178],[-.499,.454,.278,.26],
  [-.322,.471,.336,.313],[-.136,.446,.338,.303],[.085,.432,.318,.266],
  [.274,.442,.284,.245],[.434,.464,.233,.234],[.529,.502,.172,.181],[.613,.533,.001,.001]],
 headAt:[0,.526,.427],topY:.357,face:[[-.227,.034,.001,.001],[-.182,.046,.138,.151],
  [-.107,.046,.235,.198],[-.027,.034,.256,.197],[.061,.014,.236,.166],
  [.114,-.013,.209,.132],[.19,-.054,.185,.107],[.275,-.073,.153,.089],[.342,-.074,.133,.071],[.378,-.079,.001,.001]],
 eye:{y:.043,z:.127,ry:.037,rz:.043,col:0x825c52,brow:[0x8b6a62,0xbc9482],pupil:[.87,.76]},
 nose:{kind:'muzzle',z:.348,y:-.07,w:.159,h:.089,p:.054,tilt:.109,
  col:[0x9a6369,0xc68a8e,0xdb9d9a,0xe5ada1],naris:0x523835,sheen:0xedbeb2,pale:[0x98767b,0xbc9a96,0xd3aaa1]},
 ear:{at:[.167,.126,-.123],form:[.116,.132,-.646,.771,.36,.91,.016],
  tint:[0x957176,0xb08181,0xcf9d9b,0xdbafab,0xab8b89],back:pig},
 legs:{front:[.159,.308,.287,.148,.194,1,.093,.058],back:[.174,.347,-.444,.161,.219,-1,.112,.057],
  frontZ:.314,backZ:-.485,shin:rose,
  paw:{type:'hoof',cloven:true,w:.07,len:.088,h:.073,col:[0x655454,0x877075,0x9a7c7d]}},
 tail:{path:[[0,.528,-.565,.046],[.065,.487,-.699,.032],[.161,.49,-.766,.022],
  [.218,.543,-.805,.019],[.217,.612,-.823,.016],[.169,.657,-.815,.013],[.122,.657,-.783,.011],
  [.09,.611,-.77,.009],[.117,.566,-.773,.007],[.159,.563,-.791,.005],[.176,.595,-.803,0]],amp:.041,kick:.069,coat:rose},
 bodyPaint(c,f,x,y,z,u,q){
   c.lerp(f.setHex(0xe4c6b8),.64*(1-rise(y,.287,.449)));
   const blot=exp(-pow((z+.221)/.181,2)-pow((y-.535)/.146,2))*rise(abs(x),.094,.25);
   c.lerp(f.setHex(0x86696a),.37*blot+.13*(.5+.5*cos(z*106+u*52)));
 },
 facePaint(c,f,x,y,z){c.lerp(f.setHex(0xd0a6a2),.65*rise(z,.089,.323));},
 bodyDetail(c,b){
  const cs=[0x9a7b79,0xc9a69f],n=c.compact?25:58;
  for(let j=0;j<n;j++){
   const v1=frac(j*.631),h=frac(j*.375+.071),z=-.545+1.01*v1,x=.297*cos(h*PI),y=.45+.261*sin(h*PI);
   c.bristle(b,c.V(x,y,z),c.V(.085*cos(h*PI),.083,-.984).normalize(),c.V(.46*cos(h*PI),.88,.037).normalize(),
    .037+.033*sin(j*6.214),.008,cs,h);
  }
 },
 pose(t,p,w,a){const k=p*max(.35,sin(t*4.77));return {head:.298*k,pitch:.122*p,bodyY:-.038*p,bodyZ:.033*p,ear:.23*p,roll:.11*p*sin(t*4.4)}}
},quad);
})(window);
