/* 巳 · 盘香  午 · 流焰  未 · 织云  申 · 掣雷 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {tools,setupSpecial,t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const mahogany=[0x261424,0x522036,0x8a3448,0x9f4f45,0x65303b],carmine=[0x411627,0x88223a,0xd64436,0xee7d45,0xffcb76],
 cinder=[0x180f1d,0x311826,0x451b2b,0x1a1523],slate=[0x1c2834,0x2c3542,0x643747,0x915659],
 bronze=[0x4c2635,0xa94a2a,0xe29d4e,0xffdc86,0xc57844];
family({
 id:'incenseSnake',title:'巳 · 熏霞',note:'盘身卷成香篆，颈扇随吐信张开。侧鳞上一圈圈鎏金斑纹向外舒展。',view:-.534,signature:'隐刺',frameY:.861,cy:.524,vfit:.682,hfit:.66
},function(K,stage,options,spec){
 const c=tools(K,stage,options),{A,V,group,tube,skin,paint,orb,facial,mirror}=c,{g,body}=A;
 const coil=group(body,0,0,0,'盘曲蛇身');coil.userData.part='tail';
 const path=[[1.069,.38,-.248,.001],[1.174,.434,-.271,.023],[1.269,.378,-.319,.042],[1.259,.264,-.395,.064],
 [1.124,.142,-.466,.094],[.879,.121,-.456,.121],[.683,.137,-.569,.143],[.391,.158,-.771,.168],[.038,.171,-.794,.182],
 [-.323,.175,-.726,.186],[-.655,.177,-.529,.193],[-.761,.182,-.22,.19],[-.722,.174,.071,.184],
 [-.494,.18,.313,.191],[-.168,.171,.419,.171],[.171,.177,.418,.163],[.444,.191,.251,.162],
 [.512,.234,.051,.157],[.433,.339,-.196,.155],[.271,.441,-.282,.151],[.128,.591,-.23,.145],[.036,.76,-.133,.144],
 [.006,.958,-.031,.153],[.004,1.173,.066,.156],[.001,1.34,.174,.152],[0,1.397,.292,.147],[0,1.382,.401,.133]];
 tube(coil,[0xe39c42,0x833343,0x382134,0x853346,0x442034,0x753331,0xc15a37],path,.934,0,30,192,[0,1,0]);
 paint(coil,(c,f,x,y,z,u,q)=>{
  c.lerp(f.setHex(0xf6c482),.88*(1-rise(y,.078,.164)));
  const h=cos(137*q+1.86*cos(u*4.4)),v=cos(u*23+PI*Math.floor(21*q));
  c.lerp(f.setHex(0x261624),.85*rise(h,.052,.728)*(.45+.55*rise(abs(u),.1,.56)));
  c.lerp(f.setHex(0xec9353),.52*rise(v,.71,.985));
  c.lerp(f.setHex(0xf9bd69),(.7+.112*cos(167*q))*(1-rise(abs(u),.361,.57))*rise(q,.785,.872));
 });
 const {p,g:grain}=A.raw(coil),d=A.raw(coil);d.gait=[];
 function weight(t){const a=1-t;return [a*a*a,3*a*a*t,3*a*t*t,t*t*t]}
 for(let i=0;i<p.length/3;i++){const t=grain[i*4+1];d.gait.push(...weight(t));}
 const L=path[path.length-1],head=group(body,L[0],L[1],L[2],'蛇首');
 head.userData.part='head';
 const mask=[[-.28,.001,.001,.001],[-.199,.035,.15,.097],[-.101,.032,.222,.136],[-.022,.028,.254,.146],
  [.085,.018,.254,.13],[.196,.004,.205,.107],[.307,-.021,.151,.078],[.378,-.021,.102,.056],[.427,-.03,.001,.001]];
 skin(head,[0x34202d,0x8a3242,0xcb5542,0x963c37,0x713142],mask,0,44,45);
 paint(head,(c,f,x,y,z)=>{c.lerp(f.setHex(0xf1ba86),.81*(1-rise(y,-.045,.017)));
  c.lerp(f.setHex(0x39212c),.78*rise(cos(z*29.12-y*13),.44,.971)*rise(abs(x),.079,.176));});
 const eyes=[],wings=[],jaw=group(head,0,-.058,.214,'口'),mouth=group(head,0,-.061,.405,'口头触点'),top=group(head,0,.409,.017,'头顶');
 for(const s of sideList){
  const f=mirror(head,s);
  facial(mask,head,f,{y:.041,z:.217,ry:.044,rz:.059,col:0xffae22,luster:.22,pupil:[.22,.85],vertical:true,slant:.29},eyes);
  seam(c,f,mask,[[.076,.125,.02],[.136,.119,.8],[.212,.087,1],[.275,.046,.2]],bronze,.019,3);
  seam(c,f,mask,[[.031,.004,.02],[.094,-.01,1],[.15,-.025,.82],[.216,-.015,.01]],cinder,.013,1);
  tube(f,[0x552931,0x75374c],[[.016,-.069,.414,.002],[.078,-.074,.379,.004],[.135,-.083,.295,.004],[.183,-.066,.197,.004],[.216,-.046,.102,0]],.84,6,6,15);
  plume(c,f,bronze,[[.105,.098,.107,.041],[.151,.143,.044,.038],[.182,.211,-.108,.036],[.181,.259,-.245,.02],[.159,.318,-.302,0]],.76,[1,0,0],3);
  orb(f,0x3c1f26,.078,.006,.374,.013,.008,.013,6,.12,-.19,7,5);
  // Raised shoulder fin, broad at the top. Its actual pivot follows cervical segment 23.
  const W=group(body,0,1.177,.066,'颈扇');W.userData.s=s;wings.push(W);W.userData.part='wing';
  const H=mirror(W,s);
  const blade=[[0,-.602,-.276,.004],[.126,-.448,-.253,.138],[.242,-.244,-.187,.204],
    [.33,-.052,-.093,.218],[.322,.151,-.053,.221],[.258,.253,-.067,.155],[.152,.26,-.091,.052],[.066,.198,-.124,.003]];
  tube(H,mahogany,blade,.332,0,25,33,[0,0,1]);
  paint(H,(col,palette,x,y,z,u,q)=>{
   const d=Math.hypot((x-.339)*1.463,y-.033+.103*(x-.315));
   col.lerp(palette.setHex(0x280f22),.742*(1-rise(d,.121,.173)));
   col.lerp(palette.setHex(0xff9f49),rise(d,.126,.159)*(1-rise(d,.176,.198)));
   col.lerp(palette.setHex(0xdd742e),.39*rise(sin(53*q+u*.44),.6,.885));
  });
  const flame=[[.141,-.443,-.197,.012],[.326,-.265,-.132,.038],[.531,-.046,-.093,.038],[.58,.116,-.094,.034],[.527,.226,-.107,.023],[.411,.307,-.09,.016],[.379,.393,-.068,.001]];
  plume(c,H,bronze,flame,.51,[0,0,1],3,23);
  for(let j=0;j<3;j++){
   const height=.14-.12*j,z=-.089-.032*j;
   plume(c,H,j===0?carmine:mahogany,[[.317,height-.185,z,.006],[.47,height-.162,z-.03,.079],[.552,height-.056,z-.099,.071],[.624,height+.053,z-.174,.043],[.619,height+.202-.061*j,z-.207,0]],.53,[0,0,1],1,13);
  }
  reed(c,H,[[.079,-.452,-.155],[.254,-.231,-.084],[.391,-.105,-.027],[.447,.063,.029],[.399,.17,.037],[.317,.169,.034],[.246,.077,.029],[.251,.002,.023],[.294,-.026,.018],[.352,.035,.037],[.342,.089,.056]],gold,3,.009);
  bead(c,H,.337,.064,.045,.04,carmine,1.342);
 }
 coronet(c,head,mask,.171,.102,carmine,1.135);
 orb(jaw,[0x804d3f,0xcd8862,0xe4b985],0,-.007,.011,.158,.044,.175,0,.02,0,21,15);
 const tongue=group(mouth,0,-.004,0,'分叉舌');
 tube(tongue,[0x672b3e,0xbe4650,0xef7779],[[0,0,-.033,.013],[0,-.005,.111,.011],[0,-.037,.192,.009]],.37,0,7,8);
 for(const s of sideList)tube(tongue,[0xbf3941,0xe96573],[[0,-.037,.192,.009],[s*.022,-.042,.239,.006],[s*.047,-.021,.318,0]],.47,0,6,8);
 const hand=group(body,.09,.151,.14,'触点'),crest=group(head,0,.043,0,'额冠');
 let time=0,dist=0,phase=0,step=0,show=0,scan=0,cmd=null;
 const pose=(k)=>{if(k==='idle'){cmd=null;return true}if(!['walk','look','signature'].includes(k))return false;
  cmd={k,t:0,len:k==='walk'?3.19:2.61};return true};
 const ease=(v,w,k,dt)=>v+(w-v)*(1-exp(-k*dt));
 const joint=weight(23/(path.length-1)),offset=V();
 function update(t,dt=.016,s={}){
  dt=clamp(dt,0,.079);time+=dt*(s.sleep?.33:1);let k='',a=0;
  if(cmd){cmd.t+=dt;k=cmd.k;a=rise(cmd.t,0,.48)*(1-rise(cmd.t,cmd.len-.49,cmd.len));if(cmd.t>=cmd.len)cmd=null}
  step=ease(step,k==='walk'?a:clamp((s.walkSpeed||0)*1.17),11,dt);
  show=ease(show,k==='signature'?a:0,11,dt);scan=ease(scan,k==='look'?a:0,9,dt);
  const dz=.422*step*dt;dist+=dz;phase+=dt*(1.71+3.46*step);
  const strike=show*pow(max(0,sin(time*6.3)),5);
  for(let i=0;i<4;i++){
   const k=i/3,t0=phase-i*1.584;
   A.steps[i].set((.049+.223*step)*sin(t0),i===3?.129*show-.053*step-.185*strike:.004*(i===2?show:0),
    (.015+.053*step)*cos(t0+.17)+i*.018*show+(i===3?.261*strike:0));
  }
  offset.set(0,0,0);for(let i=0;i<4;i++)offset.addScaledVector(A.steps[i],joint[i]);
  for(const W of wings){
   W.position.set(.004,1.173,.066).add(offset);W.scale.y=1+.088*show-.021*step;
   W.rotation.set(-.052*show+.123*strike,W.userData.s*(.24-.48*show+.093*cos(phase-.73)),.054*sin(time*2.7));
   W.scale.x=1+.133*show;
  }
  const f=A.steps[3];
  head.position.set(L[0]+f.x,L[1]+f.y,L[2]+f.z);
  head.rotation.set(-.112*show+.161*strike+.093*step*sin(phase-.91), .312*step*sin(phase-1.42)+.268*scan*sin(time*2.7),.028*cos(time*2.5));
  const n=show*(.49+.51*pow(max(0,sin(time*14.2)),3));
  tongue.visible=n>.043||scan>.83&&sin(time*7)>.69;
  tongue.scale.setScalar(.42+.68*n);
  if(s.prototype){jaw.rotation.x=.021+.146*n;for(const e of eyes)e.scale.y=1;}
 }
 update(0,.016,{prototype:true});
 const fx={get bookBusy(){return !!cmd},prototypeFx:{get distance(){return dist},get walk(){return step},get phase(){return phase},segments:A.steps,signature:spec.signature}};
 const result=setupSpecial(c,spec,{g,body,head,tail:coil,eyes,wings,jaw,crest,top,mouth,hand,update,bookMotion:pose,fx});
 Object.defineProperty(result,'bookBusy',{get:()=>!!cmd});
 return result;
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const fire=[0x3f1223,0x8c1f24,0xea4323,0xff732c,0xffcb53,0xffebaa],ash=[0x180f18,0x321f26,0x53242b,0x742f2a,0xac482a,0xe76532],russet=[0x321d26,0x69232a,0x9c3e30,0xbc5839,0x943629,0x672031],
 ember=[0x971f1c,0xe74123,0xff8a29,0xffe6a3],gilt=[0x733125,0xc45c2b,0xffbd53,0xffdd9d,0xc57844];
const raceChest=[[-1.137,1.008,.001,.001],[-1.042,1.026,.156,.238],[-.888,1.048,.309,.354],[-.711,1.033,.362,.377],[-.512,.995,.334,.347],
 [-.288,.957,.298,.301],[-.049,.957,.29,.298],[.132,1.004,.307,.328],[.318,1.041,.349,.388],[.492,1.059,.341,.427],
 [.593,1.145,.279,.463],[.673,1.249,.243,.445],[.753,1.42,.217,.414],[.838,1.538,.173,.307],[.897,1.613,.096,.168],[.947,1.648,.001,.001]];
const raceHead=[[-.34,.036,.001,.001],[-.266,.098,.139,.174],[-.181,.116,.192,.192],[-.039,.089,.224,.198],[.067,.037,.203,.171],
 [.193,-.043,.182,.142],[.308,-.141,.163,.118],[.428,-.193,.148,.104],[.528,-.224,.126,.088],[.591,-.231,.001,.001]];
const steedLegs=klegs(B.emberHorse.legs,.298,.163,.302,-.149,1.43,1.315,1.278,1.239);
steedLegs.shin=[0x441d23,0x6a2c25,0x813524,0x3b2420,0x180f16];steedLegs.paw.col=[0x211920,0x37221c,0x66412c,0x7f3b1b];
family({
 id:'emberHorse',title:'午 · 燎原',note:'赤鬃沿着长颈逐层翻起，抬蹄一踏，焰尾向上扬。',view:-.969,signature:'焰踏',scale:.762,
 cy:.539,vfit:.694,tilt:.452,pivot:[.834,-.678],speed:.937,stride:.526,stepHeight:.186,headAt:[0,1.709,.773],topY:.653,frameY:.952,
 surface:[57,45,43,43],coat:russet,faceCoat:[0x401822,0x78252a,0xa8442e,0xb55638,0x963029,0x622627],
 trunk:raceChest,face:raceHead,
 eye:{z:.132,y:.067,ry:.049,rz:.058,col:0xf0ac43,luster:.27,pupil:[.772,.66],slant:.3,focus:[.14,-.066]},
 nose:{...B.emberHorse.nose,z:.52,y:-.227,w:.155,h:.096,p:.099,tilt:.137,col:[0x26171b,0x3c2427,0x5a3431],naris:0x160f15,pale:russet},
 ear:{...B.emberHorse.ear,at:[.133,.239,-.143],form:[.069,.148,-.174,.622,.565,.843,.043,-.19],back:russet},
 legs:steedLegs,
 tail:{path:[[0,1.2,-.927,.091],[.034,1.25,-1.118,.149],[.094,1.234,-1.366,.155],[.169,1.082,-1.565,.142],
 [.217,.934,-1.757,.101],[.245,.861,-1.955,.072],[.282,.887,-2.034,.04]],
 amp:.194,kick:.217,m:56,n:16,coat:fire,
 adorn(c,p){
   for(let j=0;j<7;j++){
    const u=j/6,dx=u-.5;
    const path=[[-.084,.097,.347,.014],[-.04,.011+.088*dx,.182,.071],[.006,.002+dx*.193,.033,.075],[.052,.073+dx*.331,-.117,.067],[.067,.178+dx*.391,-.207,.042],[.021+.129*dx,.279+dx*.453,-.248+.145*sin(j*2.114),.015],[.03+.127*dx,.371+dx*.53,-.201+.193*sin(j*2.114),.001]];
    c.tube(p,j%3===0?ash:fire,path,.743,1,9,16,[1,0,0]);
   }
 }},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xe79f62),.65*(1-rise(y,.728,.916)));
  c.lerp(f.setHex(0x501923),.49*rise(y,1.098,1.453));
  const swirl=exp(-pow((y-1.189-.097*sin(z*9))/.012,2))*rise(z,-.931,-.679)*(1-rise(z,-.357,-.09));
  c.lerp(f.setHex(0xffda73),swirl*.86);
 },
 facePaint(c,f,x,y,z){
  const k=1-rise(abs(x)+.016*sin(z*26),.023,.051);
  c.lerp(f.setHex(0xffe7b6),.86*k*rise(z,-.081,.169)*rise(y+z*.661,-.017,.1));
  c.lerp(f.setHex(0x361c24),.83*rise(z,.352,.51));
 },
 faceDetail(c,p){
  seam(c,p,raceHead,[[.016,.156,.02],[.052,.154,1],[.117,.126,.91],[.183,.074,.02]],ember,.018,1);
  seam(c,p,raceHead,[[.037,.018,.02],[.121,-.044,.86],[.186,-.087,.97],[.266,-.12,.14]],gilt,.009);
  for(let i=0;i<3;i++){
   const h=i/2;
   plume(c,p,fire,[[.083,.209,-.053,.009],[.117,.229,-.112,.045],[.132+.026*i,.296,-.261,.045],
    [.16+.016*i,.34-h*.112,-.364,.024],[.166+.026*i,.451-h*.162,-.457,0]],.5,[1,0,0],1,13);
  }
 },
 headDetail(c,p){
  coronet(c,p,raceHead,.144,.082,ember,1.028);
  for(let i=0;i<4;i++){
   const x=-.054+i*.036;
   plume(c,p,i%2===0?ash:fire,[[x,.236,-.199,.035],[x+.026,.296,-.101,.043],[x+.087,.274,.007,.034],
    [x+.095,.206,.066,.013],[x+.069,.179,.104,0]],.66,[0,1,0],1,12);
  }
 },
 bodyDetail(c,b,head,tail,legs){
  const mane=[],swirls=[];
  // Primary crest follows the raised neck; secondary locks sweep around its sides, not through the skull.
  for(let j=0;j<9;j++){
   const u=j/8,z=.596-.846*u,y=1.773-.574*u+.092*sin(PI*u);
   const root=c.group(b,0,y,z,'燎原鬃');mane.push(root);
   for(let i=-1;i<2;i++){
    const L=.512+.175*sin(j*2.313),rise=.331-.139*u+.064*sin(j*.99),x=.072*i;
    const path=[[x,-.185,.177,.045],[x*1.126,-.047,.042,.083],[x*1.49,.051,-.071,.101],
     [x*1.847,.104-.079*abs(i),-.252,.069],[x*1.987,.218-.104*abs(i),-L*.796,.041],[x*1.76,rise-.136*abs(i),-L,0]];
    c.tube(root,i===0||j%3===0?fire:ash,path,.71,1,8,14,[1,0,0]);
   }
  }
  for(const s of [-1,1]){
   const f=c.mirror(b,s);
   for(let j=0;j<3;j++){
    const z=.101+.128*j;
    seam(c,f,raceChest,[[z-.396,1.154-.049*j,.05],[z-.116,1.159-.071*j,1],[z+.008,1.113-.044*j,.78],[z+.129,1.017-.051*j,.646],[z+.225,.937-.05*j,.06]],j===1?fire:gilt,.012,3);
   }
   for(let j=0;j<3;j++){
    const h=.053*j;
    plume(c,f,fire,[[.042,1.225-h,-.924,.028],[.149,1.253-h,-1.089,.084],[.22,1.219-h,-1.294,.096],
     [.293,1.088-.073*j,-1.491,.076],[.322,1.011-.112*j,-1.589,.043],[.328,1.056-.154*j,-1.734,.002]],.713,[1,0,0],1,19);
   }
  }
  for(const l of legs){
   const f=c.mirror(l.shin,l.s),g=c.group(f,.027,-l.lower*.693,0,'踏火');swirls.push(g);
   for(let j=0;j<3;j++){
    const x=.044*j;
    plume(c,g,j===1?fire:ember,[[x*.4,-.067,.035,.01],[x*.5+.011,-.023,-.01,.036],[x*.76+.024,.036,-.084,.041],[x*.86+.031,.12,-.17+.024*j,.024],[x*.81+.017,.181+.043*j,-.217+.076*j,.001]],.56,[1,0,0],1,12);
   }
  }
  wrapBand(c,legs,gilt,ember,.672);
  return {update(t,q,w,a){
   mane.forEach((f,i)=>{f.rotation.x=.066*sin(t*3.71-.51*i)+q*(.12+.09*sin(6.11*t-.472*i));f.rotation.z=.116*sin(3.21*t+.49*i)+.1*w*sin(a-.73*i)});
   swirls.forEach((f,i)=>{f.rotation.x=.087*sin(4.773*t+i)+.192*q*sin(9.4*t+i)});
  }};
 },
 pose(t,p,w,a){const k=p*pow(max(0,sin(3.04*t)),1.44);return {head:.118*k-.112*p,pitch:-.117*p-.094*k,bodyY:.012*p,bodyZ:-.034*p,roll:.077*p*sin(t*2.7),ear:.177*p,jaw:.136*p}},
 customFeet(l,s,t){const k=pow(max(0,sin(3.04*t+l.s*.36)),1.48);return l.fore?[0,(.187+.26*k)*s.q,(.089+.096*l.s+.166*k)*s.q]:[0,0,-.013*s.q]}
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const cloud=[0x756784,0xaaa3b6,0xd7d3d5,0xffefd7,0xfbf0de],sunrise=[0x554355,0x896885,0xc88987,0xf8c58f,0xffebaf],lace=[0x82758b,0xb5a6bf,0xe9dde0,0xffedd7],agate=[0x4c365d,0x806694,0xb490b3,0xe7abc5];
const wool=[[-.964,.668,.001,.001],[-.834,.718,.242,.235],[-.686,.773,.378,.359],[-.462,.831,.431,.409],
 [-.288,.857,.432,.397],[-.067,.89,.421,.389],[.155,.916,.449,.454],[.357,.961,.453,.474],[.514,1.054,.394,.451],[.642,1.138,.29,.357],[.716,1.212,.177,.233],[.817,1.216,.001,.001]];
const ramHead=[[-.281,.019,.001,.001],[-.228,.073,.193,.181],[-.156,.083,.22,.209],[-.035,.059,.239,.196],[.096,.009,.202,.176],
 [.174,-.049,.172,.143],[.27,-.102,.139,.118],[.366,-.136,.122,.098],[.436,-.139,.001,.001]];
const ramLegs=klegs(B.cloudSheep.legs,.242,.111,.193,-.127,1.549,1.341,1.328,1.293);
ramLegs.shin=[0x8b7b76,0xb09d96,0x9a8b7c,0x4a4248];ramLegs.paw.col=[0x292335,0x463c47,0x6a5648,0x8a6547];
family({
 id:'cloudSheep',title:'未 · 云锦',note:'盘角外侧长出卷云纹，抬头时肩绒迎风鼓起，喉下的云坠随之摆动。',view:-.922,signature:'续草',scale:.91,
 cy:.518,tilt:.681,pivot:[.661,-.579],speed:.452,stride:.304,stepHeight:.128,headAt:[0,1.277,.676],topY:.618,frameY:.877,
 surface:[66,59,39,42],coat:cloud,faceCoat:[0x715946,0xb19273,0xd3b997,0xd8bc98,0xb59278],
 trunk:wool,face:ramHead,warpBody(v,u,x,y){
  const k=.029+.023*cos(y*13.4+u*41.131)*cos(u*39.8+x*13.327)+.009*cos(y*33+x*31+u*83);
  v.x+=k*x;v.y+=k*y;return v
 },
 eye:{z:.131,y:.047,ry:.043,rz:.06,col:0xf8ae50,luster:.22,pupil:[.87,.39],slant:.18,focus:[.082,-.022]},
 nose:{...B.cloudSheep.nose,z:.382,y:-.131,w:.108,h:.061,p:.073,tilt:.072,col:[0x4a3841,0x795654,0xa07061],naris:0x3c2a2a,pale:ivory},
 ear:{...B.cloudSheep.ear,at:[.175,.07,-.147],form:[.106,.198,-1.92,.403,.595,.701,.026,.173],back:cloud},
 legs:ramLegs,
 tail:{path:[[0,.913,-.718,.096],[.012,.944,-.871,.109],[.065,1.005,-1.053,.118],[.168,1.119,-1.171,.089],[.233,1.244,-1.172,.057],[.234,1.303,-1.079,.024],[.221,1.301,-1.033,.001]],
  amp:.093,kick:.07,coat:cloud,
  adorn(c,p){sweep(c,p,lace,[-.063,-.106,-.129],[.055,.046,.138],.079,4,[.832,-.443,0],.025,.074)}},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xfef1de),.86*rise(y,.67,1.083));
  c.lerp(f.setHex(0xc9adc5),.34*(1-rise(y,.532,.757)));
 },
 facePaint(c,f,x,y,z){c.lerp(f.setHex(0xede0c6),.83*(1-rise(abs(x),.019,.097))*rise(y+z*.518,-.019,.087));c.lerp(f.setHex(0x946752),.482*rise(z,.131,.29));},
 faceDetail(c,p){
   const H=[],marks=[];
   for(let j=0;j<=32;j++){
    const u=j/32,a=PI*(2.32*u+.207),r=.319-.19*u+.041*sin(PI*u);
    const x=.17+.333*rise(u,0,.362)+.135*u-.031*rise(u,.705,1),y=.108+sin(a)*r,z=-.073+cos(a)*r-.066*(1-u);
    H.push([x,y,z,.114*(1-.82*u)+.003*cos(33*PI*u)]);
   }
   H[0]=[.096,.137,.037,.075];H[1]=[.146,.212,.064,.107];H[2]=[.176,.306,.036,.114];H[31][3]=.011;H[32][3]=0;
   c.tube(p,[0x614342,0x9c5e37,0xf4bd62,0xf1d697,0xbd7739,0x825131,0x6b4031],H,.928,3,14,66,[1,0,0]);
   for(let j=3;j<28;j+=3){
    const W=H.slice(j-1,j+2),Q=[.33,.44,.55,.65,.76].map((t,i)=>{const a=c.A.profile(W,t);a[3]*=[.958,1.025,1.089,1.038,.947][i];return a});
    c.tube(p,gold,Q,.937,3,10,6,[1,0,0]);
   }
   seam(c,p,ramHead,[[.025,.143,.01],[.074,.133,.87],[.139,.109,.74],[.199,.045,.02]],lace,.017,1);
   seam(c,p,ramHead,[[.051,.012,.02],[.099,-.003,.549],[.154,-.027,1],[.182,-.104,.01]],agate,.009,1);
   sweep(c,p,ivory,[.047,-.136,.289],[.072,-.419,.066],.09,4,[.63,-.312,.254],.065,-.057);
 },
 headDetail(c,p){
   for(const s of [-1,1]){
    const f=c.mirror(p,s);
    for(let i=0;i<3;i++){
     const x=.072*i,y=.245-.028*i;
     plume(c,f,lace,[[.04,y-.072,-.157,.041],[x+.014,y-.003,-.097,.102],[x+.013,y+.04,.003,.082],[x+.044,y+.054,.103,.071],[x+.076,y+.099,.089,.048],[x+.071,y+.12,.034,.002]],.76,[1,0,0],1,13);
    }
   }
   coronet(c,p,ramHead,.132,.156,agate,1.119);
 },
 bodyDetail(c,b,head,tail,legs){
  const tufts=[];
  for(const s of [-1,1]){
   const f=c.mirror(b,s);
   // Outward-turning cloud scrolls along a continuous, low-relief fleece shell.
   for(let i=0;i<6;i++){
    const z=.454-.203*i,[,y,r,h]=c.find(wool,z);
    const g=c.group(f,r*.742,y+.039,z,'卷云绒');tufts.push(g);g.rotation.y=.118*sin(3.11*i+.44);g.rotation.z=-.131*cos(3.27*i);g.scale.y=1+.086*cos(4.21*i);
    const x=r*.221;
    for(let k=0;k<2;k++){
     const d=-.221*k+.049*sin(2.42*i),a=x-.049*k;
     const path=[[a-.182,d+.073,.166,.051],[a-.063,d+.166,.045,.146],[a,d+.174,-.052,.128],[a+.061,d+.119,-.161,.096],
       [a+.097,d+.021,-.177,.074],[a+.105,d-.018,-.111,.044],[a+.098,d+.018,-.068,.022],[a+.088,d+.058,-.064,0]];
     c.tube(g,k===0?cloud:lace,path,.93,1,10,17,[1,0,0]);
     if(i%2===0&&k===1)reed(c,g,path.map(([x,y,z,r])=>[x+r*.938,y,z]),sunrise,3,.009);
    }
   }
   sweep(c,f,cloud,[.144,.932,.699],[.167,.467,.481],.156,5,[.76,.11,-.57],-.016,-.022);
  }
  const knot=c.group(b,0,.922,.717,'云坠');ring(c,knot,[0,.111,-.302],.453,.332,.014,-.153,sunrise);bead(c,knot,0,-.074,.022,.053,agate,1.27);
  wrapBand(c,legs,sunrise,agate,.852);
  return {update(t,q,w,a){
   tufts.forEach((g,i)=>{g.rotation.x=.021*sin(2.23*t-.566*i)+.121*q*sin(7.7*t-.42*i)+w*.037*sin(a-.412*i);g.scale.x=1+.088*q*sin(6.11*t-.482*i)});
   knot.rotation.x=.127*sin(t*3.1)+q*.32;
  }};
 },
 pose(t,p,w,a){const k=p*sin(t*8.112);return {head:-.207*p,pitch:-.019*p+.014*k,roll:.148*k,yaw:.24*p,ear:.217*k}}
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const dust=[0x4c342e,0x765030,0xa86632,0xc79356,0xe7be77],lapis=[0x121628,0x232e51,0x405e81,0x6da6cc,0xa5eef7],ringGold=[0x69352a,0xb46028,0xeeae45,0xf6da85],
 lightning=[0x174379,0x2d99ca,0x7fe0fc,0xdedff5],umber=[0x221b1d,0x44332f,0x6d5147,0x694238];
const boltBody=[[-.739,.593,.001,.001],[-.592,.592,.183,.199],[-.416,.63,.259,.26],[-.236,.646,.275,.25],[-.047,.687,.263,.236],
 [.074,.743,.26,.278],[.21,.821,.283,.345],[.361,.899,.341,.373],[.483,.939,.328,.338],[.591,.962,.227,.259],[.713,1.016,.139,.166],[.787,1.02,.001,.001]];
const boltFace=[[-.286,.011,.001,.001],[-.201,.036,.142,.156],[-.121,.064,.224,.228],[-.02,.056,.266,.241],
 [.076,.046,.263,.216],[.157,.033,.229,.173],[.199,.015,.157,.157],[.216,-.011,.127,.123],[.244,-.053,.104,.09],[.267,-.056,.001,.001]];
const apeLegs=klegs(B.thunderMonkey.legs,.405,.148,.166,-.111,1.613,1.377,1.412,1.147);
apeLegs.frontZ=.533;apeLegs.backZ=-.471;apeLegs.front[4]=.522;apeLegs.front[3]=.415;apeLegs.shin=[0x35283b,0x684232,0x855536,0x45323a,0x2f292c];apeLegs.paw.col=umber;apeLegs.rearpaw.col=umber;
family({
 id:'thunderMonkey',title:'申 · 惊蛰',note:'前臂长过后腿，起势抬腕，左右交替探掌；雷纹与长尾贴着发力节奏翻转。',view:-.682,signature:'双枝',scale:.942,
 tilt:.534,cy:.568,vfit:.698,hfit:.64,pivot:[.553,-.462],stride:.402,speed:.658,stepHeight:.153,singlePhase:true,headAt:[0,1.122,.595],topY:.593,frameY:.814,
 surface:[53,46,43,43],coat:dust,faceCoat:[0x42281e,0x794425,0xb27b43,0xcf9057,0xc28b68,0x875745],
 trunk:boltBody,face:boltFace,eye:{z:.181,y:.056,ry:.042,rz:.031,col:0x84e7ff,luster:.218,pupil:[.62,.76],slant:.464,focus:[.15,-.093]},
 ear:{...B.thunderMonkey.ear,at:[.27,.086,-.072],form:[.119,.15,-.942,.238,.49,.06,.026,-.089],back:dust},
 nose:{...B.thunderMonkey.nose,z:.246,y:-.029,w:.062,h:.031,p:.031,col:[0x30202a,0x573337,0x9a6d53],naris:0x250e16,pale:dust},
 legs:apeLegs,
 tail:{path:[[0,.678,-.615,.088],[.158,.546,-.819,.079],[.434,.372,-1.019,.071],[.721,.347,-1.051,.061],
 [.918,.505,-1.022,.058],[.976,.751,-.888,.053],[.919,.937,-.749,.049],[.868,1.128,-.794,.045],
 [.933,1.267,-.966,.043],[1.028,1.285,-1.129,.034],[1.078,1.182,-1.21,.027],[1.058,1.096,-1.19,.01]],
  amp:.131,kick:.124,m:58,coat:[0x734423,0xb07c41,0xe39c4f,0x9a6437,0x342639,0x4788c5],
  paint(c,f,x,y,z,u,q){c.lerp(f.setHex(0x51332e),.813*rise(sin(53*q),.43,1))},
  adorn(c,p){sweep(c,p,lightning,[.016,.071,-.011],[-.135,-.051,.122],.047,4,[.441,.807,.179],.071,-.034)}},
 bodyPaint(c,f,x,y,z){c.lerp(f.setHex(0xf6d091),.88*(1-rise(y,.458,.748)));c.lerp(f.setHex(0x423243),.8*rise(y,.807,1.292))},
 facePaint(c,f,x,y,z){
  const u=abs(x),heart=exp(-pow((u-.094)/.131,2)-pow((y-.042)/.142,2));
  c.lerp(f.setHex(0xffd0a6),.96*rise(heart,.101,.653)*rise(z,.039,.127));
  c.lerp(f.setHex(0x352638),.59*rise(z,.029,.145)*exp(-pow((y+.275*z-.103)/.058,2)));
  c.lerp(f.setHex(0x844c3e),.75*(1-rise(y,-.127,-.069))*rise(z,.17,.312));
 },
 faceDetail(c,p){
   seam(c,p,boltFace,[[.048,.173,.1],[.102,.139,1],[.153,.11,.73],[.195,.078,.02]],ringGold,.022,1);
   seam(c,p,boltFace,[[.084,-.057,.05],[.117,-.027,1],[.155,-.054,.72],[.179,-.013,.09]],lightning,.011,4);
   for(let j=0;j<5;j++){
    const u=j/4,y=.076-.183*u;
    const L=[[.137,y,.136,.013],[.189,y,.086,.06],[.249,y+.031,.007,.069],[.309,y+.031-.062*u,-.039,.056],[.342+.032*sin(3.21*j),y+.096-u*.152,-.131-.077*u,.001]];
    plume(c,p,j===2?lapis:dust,L,.597,[1,0,0],1,13);
   }
 },
 headDetail(c,p){
  for(let i=-3;i<=3;i++){
   const h=i/3,x=.168*h,r=1-.36*abs(h);
   plume(c,p,i===0?lightning:i%2===0?lapis:dust,[[x*.64,.141,.129,.026],[x*.75,.248,.082,.051],[x*.963,.287,-.036,.061],
    [x*1.14,.271+.096*r,-.164,.053],[x*1.161,.273+.179*r,-.224,.032],[x*1.211,.271+.241*r,-.288-.073*sin(2.42*i),0]],.756,[1,0,0],1,13);
  }
  coronet(c,p,boltFace,.17,.123,lightning,1.095);
  reed(c,p,[[-.081,-.089,.234],[-.045,-.103,.249],[0,-.106,.254],[.046,-.104,.249],[.081,-.087,.234]],0x552c2a,1,.005);
 },
 bodyDetail(c,b,head,tail,legs){
  const hands=[],knuckles=[];
  for(const s of [-1,1]){
    const f=c.mirror(b,s);
    sweep(c,f,ivory,[.121,.953,.685],[.134,.567,.334],.146,6,[.685,-.27,-.489],.067,-.076);
    for(let i=0;i<5;i++){
     const y=1.109-.078*i;
     plume(c,f,i%2===0?lapis:dust,[[.139,y,.511,.028],[.295,y+.066,.453,.084],[.358,y+.069,.343,.098],[.431,y+.106,.237,.061],[.468,y+.195,.109+.047*cos(4.09*i),.001]],.659,[1,0,0],1,13);
    }
  }
  for(const l of legs){
   if(!l.fore)continue;
   const f=c.mirror(l.shin,l.s),G=c.group(f,.016,-.284,0,'护臂');hands.push(l);
   c.tube(G,lapis,[[0,-.157,0,.071],[0,-.134,0,.094],[0,-.079,0,.1],[0,.044,0,.113],[0,.108,0,.129],[0,.131,0,.076]],
    1.047,3,14,13);
   for(let j=0;j<3;j++){
    const y=.025-.061*j;
    reed(c,G,[[.096,y-.022,.049],[.112,y+.031,.008],[.113,y-.017,-.036],[.082,y+.062,-.083]],lightning,5,.008);
   }
   for(let j=0;j<4;j++){
    const x=(j-1.5)*.032;
    const g=c.group(l.paw,x,.031-.003*abs(j-1.5),.107,'指根');knuckles.push({g,l,j});
    c.tube(g,umber,[[0,.013,-.012,.013],[0,.008,.013,.022],[0,.005,.041,.016],[x*.15,-.005,.074-.011*abs(j-1.5),.001]],.88,1,7,9,[1,0,0]);
   }
   c.tube(l.paw,umber,[[l.s*.042,.038,.023,.02],[l.s*.07,.038,.062,.025],[l.s*.081,.023,.087,.015],[l.s*.072,.011,.129,0]],.64,1,8,10);
  }
  wrapBand(c,legs,ringGold,lightning,.891);
  return {update(t,q,w,a){
   for(const l of hands){l.paw.rotation.x+=q*(-.671+.237*sin(t*6.1+l.s*PI*.5));l.paw.rotation.z=l.s*q*.238}
   for(const {g,l,j} of knuckles){g.rotation.x=q*(.35+.347*sin(t*6.1+l.s*PI*.5+j*.23))+.09*w*sin(a+.13*j)}
  }};
 },
 pose(t,p,w,a){return {head:.124*p,pitch:-.192*p,bodyZ:-.109*p,roll:.115*p*sin(6.1*t),yaw:.263*p*cos(6.1*t),ear:.106*p}},
 customFeet(l,s,t){const k=.5+.5*sin(t*6.1+l.s*PI*.5);return l.fore?[0,(.354+.193*k)*s.q,(-.161+.589*k)*s.q]:[0,0,0]}
});
})(window);
