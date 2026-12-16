/* 酉 · 报晓  戌 · 守夜  亥 · 福泉。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit,{tools,setupSpecial,t:{PI,TAU,rise,frac,clamp,smooth,sideList}}=Z;
const {sin,cos,abs,max,pow,hypot,atan2,acos,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const comb=[0x691921,0xb41f21,0xe2352b,0xff7844,0xffba57];
const poultry=[0x301b24,0x79301f,0xae4928,0xda832e,0xffc867,0xffd68c];
const peacock=[0x13182b,0x153144,0x295a61,0x338e87,0x65caa0,0x356f7a],petrol=[0x150f22,0x24233c,0x294355,0x426876,0x2d4559],light=[0x744126,0xbd6e35,0xf5c367,0xffdf99];
family({id:'dawnRooster',title:'酉 · 逐阳',view:-.932,signature:'破雾鸣',cy:.519,hfit:.608,vfit:.666,frameY:.904,
 note:'长镰羽分层垂下，破雾鸣时双翼向外展开，喙、冠与喉羽各自动作。'},function(K,stage,options,spec){
 const c=tools(K,stage,options),{A,V,group,tube,skin,paint,orb,facial,mirror}=c,{g,body}=A;
 const frame=group(body,0,0,0,'羽躯');frame.userData.part='belly';
 const path=[[-.811,.778,.001,.001],[-.638,.784,.219,.228],[-.451,.816,.319,.344],[-.227,.837,.352,.392],
  [-.037,.861,.349,.383],[.106,.905,.287,.349],[.243,.973,.251,.317],[.349,1.083,.235,.293],
  [.431,1.177,.199,.236],[.514,1.301,.133,.188],[.574,1.336,.001,.001]];
 skin(frame,poultry,path,0,48,41);
 paint(frame,(C,F,x,y,z,u,q)=>{C.lerp(F.setHex(0x302032),.783*(1-rise(y,.553,.938)));
  C.lerp(F.setHex(0xe9a64c),.65*rise(z,-.18,.337)*rise(y,.67,.91));
 });
 const neck=group(frame,0,1.187,.422,'脖颈'),head=group(neck,0,.341,.11,'鸡首');
 head.userData.part='head';
 tube(neck,poultry,[[0,-.191,-.113,.186],[0,-.09,-.065,.233],[0,.077,.007,.19],[0,.191,.051,.157],[0,.304,.098,.136],[0,.373,.122,.083]],.962,0,19,29,[0,0,1]);
 const face=[[-.226,.012,.001,.001],[-.169,.019,.106,.099],[-.116,.046,.16,.152],[-.027,.04,.173,.166],
  [.068,.021,.153,.133],[.139,.015,.111,.094],[.213,.003,.001,.001]];
 skin(head,[0x872d21,0xb75629,0xe0a44c,0xfacd69],face,0,32,36);
 const crest=group(head,0,0,0,'鸡冠'),mouth=group(head,0,-.016,.299,'喙'),jaw=group(head,0,-.032,.137,'下喙'),
  top=group(head,0,.544,.017,'头顶');
 // A single wavy comb base. The points bend back toward the tail feathers.
 const cap=[];
 for(let j=0;j<=16;j++){
  const q=j/16,z=-.218+.414*q,cy=.118+.112*sin(q*PI)+.028*abs(sin(q*3.47*PI));
  cap.push([z,cy-.024,.008+.035*sin(q*PI),.026+.096*sin(q*PI)]);
 }
 skin(crest,comb,cap,0,41,21);
 for(let i=0;i<5;i++){
  const z=-.137+.069*i,h=.181+.053*sin(PI*i/4)+.011*i;
  const L=[[0,.141,z,.028],[0,.207,z-.013,.066],[0,.308,z-.068,.071],[.008,.176+h,z-.124,.043],[.012,.219+h,z-.181,.019],[.016,.31+h-.031*i,z-.209,.001]];
  plume(c,crest,i===0||i===4?comb:[0x691921,0xb21f25,0xe23623,0xff6e3e],L,.561,[1,0,0],1,13);
 }
 skin(head,light,[[.131,.009,.014,.026],[.187,.011,.1,.047],[.257,-.007,.085,.047],[.328,-.036,.058,.033],[.402,-.084,.001,.002]],0,22,29);
 skin(jaw,[0x804539,0xd78b35,0xe8a135],[[.016,-.016,.031,.011],[.073,-.032,.083,.029],[.167,-.037,.056,.026],[.236,-.036,.001,.001]],0,16,24);
 const eyes=[];
 for(const s of sideList){
  const f=mirror(head,s);
  const mask=group(f,.104,-.027,.058);mask.rotation.y=.27;
  orb(mask,comb,0,-.017,0,.055,.077,.093,0,.04,0,16,11);
  facial(face,head,f,{y:.057,z:.084,ry:.034,rz:.044,col:0xffba4e,pupil:[.66,.821],slant:.19,luster:.218,focus:[.146,-.047]},eyes);
  seam(c,f,face,[[.011,.133,.02],[.044,.117,1],[.073,.099,.761],[.122,.062,.1]],gold,.017,3);
  tube(jaw,comb,[[s*.036,-.02,.022,.023],[s*.07,-.068,.046,.043],[s*.071,-.131,.047,.039],[s*.048,-.184,.078,.001]],.69,0,9,13);
  orb(head,0x69402c,s*.061,.024,.227,.008,.004,.014,6,0,0,7,5);
  for(let i=0;i<4;i++){
   const y=.019-.046*i;
   plume(c,f,i%2===0?poultry:comb,[[.107,y,.021,.011],[.147,y,-.041,.039],[.186,y-.016,-.122,.047],
    [.193,y-.042*i,-.232,.026],[.199,y+.053-.057*i,-.323-.024*i,.001]],.61,[1,0,0],2,10);
  }
  const N=mirror(neck,s);
  for(let j=0;j<7;j++){
   const t=j/6,x=.143*sin(t*PI),z=.196-.366*t;
   tube(N,j%3===0?light:poultry,[[x*.66,.259,z*.354+.065,.018],[x,.13,z*.608+.049,.066],[x*1.292,.01,z*.824+.019,.079],
    [x*1.671,-.129,z,.079],[x*1.921,-.235,z-.081*t,.054],[x*2.15,-.343,z-.28*t,0]],.603,2,9,14,[1,0,0]);
  }
 }
 const wings=[],flypanels=[];
 for(const s of sideList){
  const wing=group(frame,s*.263,.952,.196,'翼根'),f=mirror(wing,s);
  wing.userData.part='wing';wing.userData.s=s;wings.push(wing);
  const tip=group(f,.051,-.049,-.343,'飞羽翼尖');
  for(let j=0;j<11;j++){
   const k=j/10,y=.149-.369*k,x=.106+.066*sin(k*PI);
   const o=j<4?f:tip,y0=j<4?y:y+.044;
   const z=j<4?-.024:.329,pal=j%4===0?light:j%2===0?peacock:petrol;
   const L=[[0,y0,z,.029],[x,y0-.012,z-.257,.101],[x*.892,y0+.022,z-.509,.092],
    [.096,y0+.043-.053*k,z-.711-.087*k,.062],[.058,y0+.018-.162*k,z-.916-.091*k,.041],[.03,y0+.131-.259*k,z-1.036-.076*k,.001]];
   tube(o,pal,L,.57,2,10,17,[1,0,0]);
   if(j===4||j===8)reed(c,o,L.map(([x,y,z,r])=>[x+r*.544,y,z]),amber,3,.006);
  }
  for(let j=0;j<6;j++){
   const h=.116-.069*j;
   plume(c,f,j%2===0?comb:poultry,[[.019,h,.059,.011],[.094,h+.003,-.04,.081],[.177,h+.017,-.161,.089],
    [.225,h-.026,-.289,.071],[.243,h-.04,-.421,.044],[.219,h-.038,-.502-.083*sin(1.121*j),.001]],.536,[1,0,0],2,14);
  }
  flypanels.push({wing,tip,s});
 }
 const tail=group(frame,0,1.027,-.561,'青黑镰尾');
 tail.userData.part='tail';
 const quills=[];
 for(let j=0;j<13;j++){
  const k=j/12,f=k*2-1;
  const o=group(tail,.074*f,0,0,'镰羽');
  const h=1.003-.577*abs(f),spread=1-.434*abs(f),radius=.111-.026*abs(f);
  const L=[[0,-.119,.135,.064],[f*.047,h*.188,-.065,.091],[f*.117,h*.681,-.249,radius],
   [f*.172,h*.926,-.531*spread,radius*.896],[f*.251,h*.978,-.818*spread,radius*.805],
   [f*.296,h*.841,-1.093*spread,radius*.776],[f*.332,h*.528,-1.324*spread,radius*.624],
   [f*.376,h*.163,-1.449*spread,radius*.431],[f*.396,-.137,-1.491*spread,radius*.247],
   [f*.419,-.313+.131*sin(PI*3.2*k),-1.586*spread,.001]];
  tube(o,j%5===1?light:j%3===0?petrol:peacock,L,.46,2,11,29,[1,0,0]);
  if(j%2===1)reed(c,o,L.map(([x,y,z,r])=>[x+Math.sign(f)*r*.463,y+.092*r,z]),j===1||j===11?gold:ice,3,.006);
  quills.push({o,f});
 }
 const legs=[],stride=.287;
 for(const s of sideList){
  const hip=group(body,s*.149,.715,-.172,'腿根'),shin=group(hip,0,-.343,0,'跗跖'),foot=group(shin,0,-.402,0,'鸡趾');
  for(const a of [hip,shin,foot])a.userData.part='belly';
  tube(hip,petrol,[[0,.121,0,.021],[0,.021,0,.109],[0,-.126,.013,.095],[0,-.253,.011,.061],[0,-.349,.003,.032]],.89,0,13,16);
  tube(shin,light,[[0,.035,0,.034],[0,-.006,.009,.049],[0,-.176,-.006,.034],[0,-.33,-.011,.037],[0,-.401,-.013,.028]],.89,0,11,19);
  for(let i=0;i<6;i++)orb(shin,light,0,-.059-i*.05,.037-.002*i,.03,.011,.01,0,0,0,9,7);
  for(let j=-1;j<=1;j++){
   const z=.209-.022*abs(j);
   tube(foot,light,[[j*.013,.03,.009,.024],[j*.037,.029,.076,.026],[j*.073,.022,z,.019],[j*.091,.016,z+.041,.009],[j*.093,.007,z+.057,0]],.75,0,8,11);
  }
  tube(foot,light,[[0,.022,-.007,.022],[-s*.018,.015,-.064,.017],[-s*.028,.014,-.102,.011],[-s*.031,.011,-.14,0]],.84,0,7,9);
  legs.push({hip,shin,paw:foot,s,phase:s>0?0:.5});
 }
 const hand=group(frame,.093,.891,.224,'持物点');
 g.scale.setScalar(.779);
 let pos=0,steps=.081,w0=0,sing=0,look=0,time=0,cmd=null;
 const ease=(a,b,k,d)=>a+(b-a)*(1-exp(-k*d));
 function act(k){if(k==='idle'){cmd=null;return true}if(!['walk','signature','look'].includes(k))return false;
  cmd={k,t:0,len:3.01};return true}
 function update(_,dt=.016,s={}){
  dt=clamp(dt,0,.075);time+=dt*(s.sleep?.33:1);let k='',a=0;
  if(cmd){cmd.t+=dt;k=cmd.k;a=rise(cmd.t,0,.43)*(1-rise(cmd.t,cmd.len-.49,cmd.len));if(cmd.t>=cmd.len)cmd=null}
  w0=ease(w0,k==='walk'?a:clamp((s.walkSpeed||0)*1.21),10,dt);
  sing=ease(sing,k==='signature'?a:0,11,dt);look=ease(look,k==='look'?a:0,7,dt);
  const dx=.481*w0*dt;pos+=dx;steps+=dx/stride;
  const f=steps*TAU;
  frame.rotation.z=.049*w0*cos(f);frame.position.y=.008*cos(2.2*time)+.021*w0*sin(2*f);
  neck.rotation.set(-.286*sing+.066*w0*sin(f),.11*sin(time*2.39)+.378*look*sin(time*3.12),.071*sin(time*2.84));
  neck.position.y=1.187+.079*sing;
  head.rotation.x=-.214*sing+.081*w0*sin(f+.93);
  crest.rotation.z=.081*w0*sin(f+.52)+.129*sing*sin(time*8.39);
  if(s.prototype){
   jaw.rotation.x=.552*sing*(.43+.56*max(0,sin(time*6.67)));
   let b=frac((time+.37)/3.17);
   for(const e of eyes)e.scale.y=b<.051?max(.08,abs(b-.025)/.026):1;
  }
  for(const {wing,tip,s} of flypanels){
   const f0=sing*(.39+.61*pow(abs(sin(time*7.58)),1.73));
   wing.rotation.set(-.11*f0,-s*.897*f0,s*.479*f0);
   tip.rotation.set(.122*sing*sin(time*8.69),-.213*f0,.232*f0);
  }
  tail.rotation.z=.161*w0*sin(f-.41)+.171*sing*sin(time*3.79);
  tail.rotation.x=.066*sing;
  for(const {o,f} of quills)o.rotation.z=.091*f*sin(time*2.74)+.186*f*sing;
  for(const l of legs){
   const p=frac(steps+l.phase),a=p<.66?0:(p-.66)/.34,dz=(.383-p+smooth(a))*stride;
   const lift=.12*pow(max(0,sin(a*PI)),1.83)*w0;
   const z=.082+dz,y=lift-.708,d=clamp(hypot(y,z),.023,.743),a0=atan2(-z,-y);
   const upper=.343,lower=.402;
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
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const moon=[0x554042,0x92755f,0xcbab82,0xdccaaa,0xffecc9],night=[0x0b121e,0x1b2537,0x222e43,0x2d3e53,0x172539],
 frost=[0x25354b,0x526387,0x93acc2,0xe6e1d8],flint=[0x162136,0x254058,0x486684,0x6a8298],blue=[0x152e5d,0x3b77b0,0x87ceeb,0xe4f3ec];
const mastiff=[[-.949,.764,.001,.001],[-.852,.772,.21,.23],[-.702,.804,.319,.342],[-.541,.831,.328,.318],[-.303,.818,.287,.265],
 [-.12,.84,.259,.264],[.028,.867,.264,.316],[.206,.87,.312,.369],[.397,.913,.353,.397],[.54,1.012,.326,.403],
 [.639,1.135,.257,.325],[.743,1.19,.196,.243],[.872,1.244,.113,.142],[.954,1.231,.001,.001]];
const hound=[[-.321,.027,.001,.001],[-.238,.071,.172,.181],[-.115,.069,.256,.238],[-.037,.033,.272,.239],
 [.057,.029,.242,.205],[.146,-.01,.196,.159],[.234,-.057,.162,.117],[.31,-.069,.136,.105],[.431,-.076,.103,.071],[.506,-.086,.001,.001]];
const legs=klegs(B.nightDog.legs,.341,.135,.302,-.233,1.467,1.401,1.273,1.28);
legs.shin=[0x1e2b3c,0x4b5560,0x927860,0xc3aa82,0xe3c59e];legs.paw.col=moon;
family({
 id:'nightDog',title:'戌 · 晚巡',note:'玄色背毛压低，双耳竖起，听见声响便将长尾挑向身后，昂首长啸。',view:-.853,signature:'门哨',scale:.813,
 tilt:.491,cy:.524,hfit:.608,vfit:.698,pivot:[.712,-.636],stride:.441,speed:.752,stepHeight:.161,headAt:[0,1.28,.732],topY:.684,frameY:.959,
 surface:[57,46,43,43],coat:night,faceCoat:[0x141d2a,0x28374a,0x395064,0x32455e,0x232e43],
 trunk:mastiff,face:hound,eye:{z:.132,y:.067,ry:.04,rz:.054,col:0xffae4e,luster:.218,pupil:[.522,.76],slant:.273,focus:[.184,-.093]},
 ear:{...B.nightDog.ear,at:[.145,.144,-.118],form:[.106,.227,-.234,.599,.726,.99,.023,-.235],back:night,tint:[0x273c4d,0x536171,0x93746b,0xb9988d,0x605766]},
 nose:{...B.nightDog.nose,z:.45,y:-.069,w:.082,h:.056,p:.08,col:[0x0a1018,0x0f1926,0x2e3344],pale:moon},
 legs,
 tail:{path:[[0,.875,-.742,.135],[.131,.829,-.97,.146],[.34,.838,-1.23,.177],[.588,.922,-1.343,.189],
 [.783,1.092,-1.336,.146],[.887,1.275,-1.273,.139],[.857,1.412,-1.134,.132],[.744,1.517,-.995,.098],[.595,1.512,-.861,.056]],
  amp:.16,kick:.174,n:18,m:49,coat:[0x152237,0x1a283e,0x38485b,0x55647b,0xb59674,0xffe6c6],
  paint(c,f,x,y,z,u,q){c.lerp(f.setHex(0x23293d),.311*rise(sin(22*u+q*7.1),-.2,.99))},
  adorn(c,p){
   for(let i=0;i<8;i++){
    const u=i/7-.5,x=.107*u;
    const L=[[.122+x*.56,-.094,-.149,.021],[.079+x*.67,.061*u,-.066,.048],
     [-.062+x*.719,.148*u,.021,.054],[-.156+x,.193*u-.024,.122,.043],[-.218+x*.813,.235*u+.014,.202,.028],[-.259+x*.566,.251*u+.053+.034*cos(1.667*i),.219+.096*sin(2.76*i),.001]];
    c.tube(p,moon,L,1.12,1,9,16,[1,0,0]);
   }
  }},
 bodyPaint(c,f,x,y,z){
  c.lerp(f.setHex(0xdeb685),.93*(1-rise(y,.532+.109*sin(4*z),.773+.126*sin(4*z))));
  c.lerp(f.setHex(0x101727),.71*rise(y,.83,1.173)*(1-rise(abs(x),.029,.25)));
 },
 facePaint(c,f,x,y,z){
  c.lerp(f.setHex(0xd7b98b),.92*(1-rise(y,-.045,.039))*rise(z,-.041,.217));
  c.lerp(f.setHex(0x1c1c2b),.84*exp(-pow((z-.127)/.068,2)-pow((y-.071)/.054,2)));
 },
 faceDetail(c,p){
   seam(c,p,hound,[[.061,.167,.04],[.096,.152,1],[.137,.119,.92],[.177,.095,.15]],moon,.018,1);
   seam(c,p,hound,[[.016,.031,.01],[.067,-.007,.82],[.145,-.018,.71],[.19,-.028,.13]],frost,.014,1);
   for(let i=0;i<5;i++){
    const u=i/4,y=.076-.191*u;
    const L=[[.132,y,.137,.018],[.218,y,.049,.048],[.272,y+.011,-.051,.065],[.327,y+.009-.091*u,-.159,.062],[.357+.031*sin(3.21*i),y+.061-u*.152,-.28-.076*u,.001]];
    plume(c,p,i===0||i===3?night:i===4?moon:flint,L,.647,[1,0,0],1,13);
   }
 },
 headDetail(c,p){
  // Amber crescent, open above the brows.
  const path=[];
  for(let i=0;i<=12;i++){
   const h=i/12,dx=(h-.5)*.216,z=.05+.13*sin(PI*h),[,y,r,v]=c.find(hound,z);
   path.push([dx,y+v*sqrt(max(.001,1-(dx/r)**2))+.012,z,.003+.016*sin(PI*h)]);
  }
  c.tube(p,gold,path,.621,3,9,22);
  bead(c,p,0,.24,.062,.015,blue,1.25);
 },
 bodyDetail(c,b,head,tail,legs){
  const plumes=[];
  for(const s of [-1,1]){
    const f=c.mirror(b,s);
    sweep(c,f,moon,[.096,1.051,.879],[.114,.401,.581],.171,7,[.702,-.27,-.489],.067,-.043);
    plume(c,f,moon,[[.048,1.083,.836,.019],[.099,1.003,.791,.115],[.094,.823,.726,.132],[.092,.68,.641,.118],[.082,.501,.551,.002]],.76,[1,0,0],1,13);
    const g=c.group(f,.228,1.184,.559,'夜裘');plumes.push(g);
    for(let i=0;i<8;i++){
     const y=.171-.081*i,k=i/7;
     const L=[[-.139,y,.157,.021],[.015,y+.029,.049,.093],[.113,y+.061-.084*k,-.058,.09],
      [.17,y+.106-.188*k,-.218,.059],[.161,y+.163-.188*k,-.358+.069*sin(i*1.73),.023],[.148,y+.182-.167*k,-.427+.084*sin(i*1.86),.001]];
     c.tube(g,i===5?moon:i%2===0?night:flint,L,.683,1,9,13,[1,0,0]);
     if(i===2||i===6)reed(c,g,L.map(([x,y,z,r])=>[x+r*.686,y,z]),i===2?blue:gold,3,.0055);
    }
    for(let i=0;i<3;i++){
     const z=-.767+i*.085,y=.84+i*.074;
     seam(c,f,mastiff,[[z-.07,y+.125,.1],[z,y+.041,1],[z+.062,y,.8],[z+.134,y-.03,.01]],i===1?moon:flint,.009,1);
    }
    reed(c,f,[[.029,.789,.878],[.161,.827,.826],[.255,.911,.753],[.324,1.089,.628],[.283,1.221,.524]],gold,3,.014);
  }
  const knot=c.group(b,0,.782,.872,'星铃');c.orb(knot,gold,0,0,0,.086,.091,.042,3);bead(c,knot,0,-.013,.044,.058,blue,1.134);
  for(const l of legs){
   const f=c.mirror(l.shin,l.s);sweep(c,f,flint,[.031,.057,.003],[.066,.115,-.183],.064,4,[.251,.981,.076],.071,.011);
  }
  return {update(t,q,w,a){
   knot.rotation.x=.129*sin(t*3.1)+q*.32;
   plumes.forEach((g,i)=>{g.rotation.x=.05*sin(t*2.88+i)+q*.193+w*.069*sin(a+i*.69)});
  }};
 },
 pose(t,p,w,a){return {head:-.516*p,pitch:-.027*p,bodyY:.008*p,ear:-.255*p,jaw:.47*p,yaw:.139*p*sin(2.73*t)}}
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const peach=[0x724955,0x96626b,0xc38986,0xd1998c,0xba7c79,0x884a56],coral=[0x5d2635,0xa33647,0xe76768,0xffa595],
 sand=[0x935659,0xc28b73,0xebbaa0,0xffe6c6],surf=[0x163f54,0x166d80,0x36afb0,0x96edcf,0xffe7c7],lake=[0x1d3c5a,0x23576b,0x4a9595,0x97c6ba];
const hill=[[-1.001,.612,.001,.001],[-.881,.641,.209,.204],[-.736,.681,.348,.347],[-.591,.693,.411,.409],[-.393,.717,.451,.454],
 [-.197,.74,.447,.444],[.016,.751,.441,.437],[.219,.79,.447,.45],[.429,.811,.42,.417],[.562,.797,.363,.343],[.691,.749,.295,.277],[.833,.732,.001,.001]];
const boar=[[-.322,.062,.001,.001],[-.253,.068,.216,.224],[-.173,.073,.321,.313],[-.06,.049,.356,.303],[.071,.019,.326,.255],
 [.177,-.022,.272,.216],[.289,-.064,.219,.172],[.38,-.079,.194,.132],[.458,-.079,.149,.112],[.527,-.061,.001,.001]];
const legs=klegs(B.springPig.legs,.196,.152,.172,-.192,1.575,1.379,1.464,1.52);
legs.shin=[0x71434a,0x9a5d5e,0xb97775,0x9e665c];legs.paw.col=[0x4c3331,0x6d5149,0x8c6254];
family({
 id:'springPig',title:'亥 · 涌泉',note:'卷尾与粉鼻保留，拱泉时前肩下沉，水鬃翻卷，几滴泉珠随后落回鬃间。',view:-.788,signature:'拱泉',scale:.904,
 tilt:.739,cy:.532,hfit:.608,vfit:.716,pivot:[.519,-.593],stride:.321,speed:.525,stepHeight:.129,headAt:[0,.8,.695],topY:.65,frameY:.791,
 surface:[58,48,42,43],coat:peach,faceCoat:[0x743c4b,0xb47172,0xce9382,0xe2a58b,0xd4977c],
 trunk:hill,face:boar,eye:{z:.198,y:.053,ry:.044,rz:.054,col:0x9f4d28,luster:.218,pupil:[.699,.75],slant:.192,focus:[.093,-.064]},
 ear:{...B.springPig.ear,at:[.239,.18,-.134],form:[.164,.194,-.678,.762,.525,.671,.033,-.18],back:peach,tint:[0x84414a,0xbd6e71,0xe8a888,0xd28277,0x83484e]},
 nose:{...B.springPig.nose,z:.468,y:-.069,w:.202,h:.123,p:.093,tilt:.057,col:[0x9d4754,0xd37877,0xea9a8b,0xffb49a],pale:sand},
 legs,
 tail:{path:[[0,.784,-.794,.069],[.09,.742,-.993,.055],[.254,.748,-1.207,.042],[.404,.824,-1.278,.037],[.448,.963,-1.281,.034],
  [.406,1.093,-1.232,.029],[.277,1.147,-1.175,.028],[.174,1.064,-1.119,.024],[.172,.949,-1.102,.021],
  [.243,.89,-1.14,.017],[.311,.914,-1.176,.016],[.313,.978,-1.185,.005]],
  amp:.051,kick:.06,n:12,m:41,coat:peach,adorn(c,p){bead(c,p,0,.006,0,.036,surf,1.055)}},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xf4cbb0),.799*(1-rise(y,.397,.665)));
  const h=exp(-pow((z+.384)/.208,2)-pow((y-.821)/.124,2))*rise(abs(x),.094,.25);
  c.lerp(f.setHex(0x783c4b),.419*h+.083*(.5+.5*cos(z*83+u*52)));
  c.lerp(f.setHex(0x6d3b53),.72*rise(y,.981,1.241));
 },
 facePaint(c,f,x,y,z){
  c.lerp(f.setHex(0xfad4bb),.9*(1-rise(y,-.161,-.011)));
  c.lerp(f.setHex(0x913841),.548*exp(-pow((z-.166)/.099,2)-pow((y+.052)/.063,2)));
 },
 faceDetail(c,p){
   seam(c,p,boar,[[.071,.178,.08],[.116,.143,1],[.176,.117,.95],[.213,.094,.1]],sand,.022,1);
   seam(c,p,boar,[[.001,.079,.03],[.059,.024,.923],[.109,.021,1],[.14,-.037,.6],[.179,-.059,.01]],coral,.014,1);
   c.tube(p,ivory,[[.154,-.161,.236,.037],[.223,-.164,.301,.056],[.278,-.129,.358,.055],[.303,-.059,.392,.04],[.304,.008,.386,.023],[.284,.072,.361,.001]],.809,4,13,22,[1,0,0]);
   sweep(c,p,sand,[.214,-.054,.151],[.338,-.251,-.181],.133,5,[.413,-.771,.421],.061,-.027);
 },
 headDetail(c,p){
  coronet(c,p,boar,.211,.106,ice,1.185);
  for(let i=-1;i<=1;i++){
   const x=.071*i;
   plume(c,p,i===0?surf:lake,[[x,.24,-.037,.019],[x*1.12,.314,-.087,.064],[x*1.337,.349,-.173,.075],
    [x*1.443,.38,-.299,.047],[x*1.507,.451-.069*abs(i),-.361,.016],[x*1.618,.483-.068*abs(i),-.327,.002]],.813,[1,0,0],1,13);
  }
 },
 bodyDetail(c,b,head,tail,legs){
  const plumes=[],pearls=[];
  for(let j=0;j<7;j++){
    const z=.467-.164*j,[,y,,h]=c.find(hill,z),g=c.group(b,0,y+h-.037,z,'泉鬃');plumes.push(g);
    const r=1-.047*j;
    for(let i=-1;i<=1;i++){
     const x=.089*i;
     const L=[[x,-.128,.074,.009],[x*1.233,-.034,-.012,.112],[x*1.456,.121*r,-.166,.102],
      [x*1.549,.177*r,-.29,.072],[x*1.701,.281*r+.066*cos(j*2.15),-.369,.044],[x*1.821,.357*r+.077*cos(j*2.15),-.311,.001]];
     c.tube(g,i===0?surf:lake,L,.691,2,9,16,[1,0,0]);
    }
    const Q=c.group(g,.074*sin(4.09*j),.266*r,-.251,'泉珠');bead(c,Q,0,0,0,.037,surf,1.17);pearls.push(Q);
  }
  for(const s of [-1,1]){
    const f=c.mirror(b,s);
    for(let i=0;i<3;i++){
     const z=.27-.184*i;
     const L=[];
     for(let j=0;j<11;j++){
       const u=j/10,a=PI*(-.4+1.79*u),r=.193-.139*u;
       L.push([z+cos(a)*r-.081*u,.86+sin(a)*r-.045*i,.081+sin(PI*u)]);
     }
     seam(c,f,hill,L,i===1?ice:gold,.012,i===1?4:3);
    }
    const q=c.group(f,.437,.812,.166,'泉眼');
    c.orb(q,gold,0,0,0,.031,.072,.073,3,0,0,13,9);
    bead(c,q,.025,0,0,.044,surf,1.01);
  }
  wrapBand(c,legs,gold,ice,1.253);
  return {update(t,q,w,a){
   plumes.forEach((g,i)=>{g.rotation.x=.066*sin(t*3.47-i*.77)+q*.269*sin(5.491*t-i*.873)+w*.084*sin(a+i*.69)});
   pearls.forEach((g,i)=>{const F=frac(t*1.43-i*.173);g.visible=q>.162;g.position.y=.137+(4*F*(1-F))*.304*q;g.position.z=-.193-.182*F;g.scale.setScalar(.36+.77*q)});
  }};
 },
 pose(t,p,w,a){const k=p*max(-.473,sin(t*4.77));return {head:.261*k,pitch:.119*p,bodyY:-.047*p,bodyZ:.042*p,ear:.24*p,roll:.087*p*sin(t*4.4)}}
});
})(window);
