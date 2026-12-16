/* 寅 · 醒山，丑 · 碧犁，卯 · 露华，辰 · 云泽。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const cream=[0x563225,0xb68b53,0xf5dfaa,0xfff8e6],warm=[0x2d1f24,0x663428,0xb65925,0xf09832,0xfbd491],
 dusk=[0x0b121e,0x18202d,0x233541,0x516574],sun=[0x6d301a,0xe68c20,0xffe6a1];
const tigerBody=[[-1.004,.692,.001,.001],[-.898,.702,.228,.201],[-.725,.736,.315,.295],[-.543,.762,.342,.308],
 [-.352,.769,.311,.278],[-.12,.748,.278,.268],[.05,.744,.292,.289],[.281,.761,.344,.352],[.446,.798,.394,.387],
 [.608,.865,.373,.351],[.771,.919,.313,.309],[.894,.964,.249,.244],[.993,.941,.154,.159],[1.08,.94,.001,.001]];
const tigerFace=[[-.362,.037,.001,.001],[-.292,.028,.213,.204],[-.202,.034,.318,.261],
 [-.1,.035,.354,.269],[.011,.023,.354,.238],[.111,.006,.325,.206],[.191,-.015,.281,.169],
 [.238,-.037,.241,.15],[.312,-.063,.212,.133],[.361,-.087,.151,.106],[.39,-.089,.001,.001]];
const tigerLeg=klegs(B.wakingTiger.legs,.162,.11,.159,-.13,1.255,1.24,1.399,1.284);
tigerLeg.shin=[0x8e4225,0xda8329,0xc68643,0xcfb289,0xfff0cc];
tigerLeg.paw.col=[0x945f38,0xc7a779,0xf2ddbe,0xfff4d0];
family({
 id:'wakingTiger',title:'寅 · 镇岳',note:'重肩压低，虎须与鬃尖翻起，抬头发出一声山啸。',view:-.637,signature:'山啸',scale:.94,
 pivot:[.637,-.55],speed:.566,stride:.359,stepHeight:.142,frameY:.835,tilt:.641,
 surface:[68,54,49,47],coat:[0x673923,0xcb702b,0xdf8536,0xc65d22,0xe78b2b,0xb45426],faceCoat:[0x5c2e1d,0xa44e21,0xdd8127,0xf8a638,0xd37528],
 trunk:tigerBody,face:tigerFace,headAt:[0,1.033,.836],topY:.491,
 eye:{z:.221,y:.051,ry:.047,rz:.058,col:0xffc333,luster:.26,focus:[.258,-.062],pupil:[.31,.8],slant:.366,vertical:true},
 nose:{kind:'cat',z:.353,y:-.061,w:.089,h:.052,p:.064,whisker:true,pale:cream,col:[0x241d21,0x482623,0x744437]},
 ear:{...B.wakingTiger.ear,at:[.24,.196,-.16],form:[.114,.119,-.432,.65,.49,.185,.028]},
 legs:tigerLeg,
 tail:{path:[[0,.758,-.847,.112],[.03,.685,-1.053,.111],[.13,.478,-1.206,.094],[.313,.331,-1.311,.088],
 [.57,.267,-1.383,.084],[.809,.308,-1.368,.076],[.978,.439,-1.276,.064],[1.012,.631,-1.172,.057],
 [.973,.769,-1.079,.049],[.884,.832,-1.048,.019],[.839,.847,-1.032,.001]],coat:[0x914622,0xdd8029,0xefa942,0xd27525,0x281e20],amp:.107,kick:.21,m:63,
 paint(c,f,x,y,z,u,q){c.lerp(f.setHex(0x171820),.98*rise(cos(q*51.57+u*.44+.23*sin(45*q)),-.05,.46))},
 adorn(c,p){sweep(c,p,dusk,[.065,-.048,-.028],[-.186,.027,.059],.041,4,[.053,.777,.193],-.013,.054)}},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xffeac6),.95*(1-rise(y,.506+.064*sin(z*7.7),.644+.054*sin(z*7.7))));
  const angle=(z+.126*sin(y*5.7-2.9*z)+.039*sin(y*16.4+3.1*z))*26.88;
  const r=rise(y,.489+.156*sin(12*z),.781);
  c.lerp(f.setHex(0x211920),.988*rise(cos(angle),.64-r*.791,.831-r*.412)*r);
  c.lerp(f.setHex(0x20202a),.71*rise(y,.884,1.076)*(1-rise(abs(x),.008,.109)));
 },
 facePaint(c,f,x,y,z){
  const u=abs(x);
  c.lerp(f.setHex(0xffeacd),.96*(1-rise(y,-.09,.025))*rise(u+.34*z,-.04,.162));
  c.lerp(f.setHex(0x2f1e1b),.92*rise(u,.177,.253)*(1-rise(z,.14,.196))*rise(cos(51*z+24*y+.51*cos(y*32)),.167,.854));
  const mask=exp(-pow((z-.201)/.102,2)-pow((y-.059-.37*(.192-z))/.051,2));
  c.lerp(f.setHex(0x20161a),.964*mask);
  c.lerp(f.setHex(0x211a1b),.83*rise(y,.132,.178)*rise(cos(62*z+14*u),.223,.696)*(1-rise(u,.11,.18)));
 },
 legPaint(c,f,x,y,z,u,q){c.lerp(f.setHex(0x231f28),.93*rise(cos(q*21.49+.533*u),.18,.82)*(1-rise(q,.78,.9)))},
 faceDetail(c,p){
  // 白眉和泪线依虹膜位置走，头骨轮廓决定两侧弧度。
  seam(c,p,tigerFace,[[.112,.14,.02],[.156,.13,.74],[.209,.103,1],[.245,.084,.79],[.272,.052,.1]],cream,.017,1);
  seam(c,p,tigerFace,[[.199,.035,.1],[.217,.009,.87],[.221,-.021,.76],[.262,-.056,0]],dusk,.012,1);
  seam(c,p,tigerFace,[[.065,.104,.02],[.107,.11,.84],[.142,.092,.65],[.145,.076,.02]],dusk,.023,1);
  for(let i=0;i<5;i++){
   const h=i/4,z=.179-.022*i,y=.031-.139*h,x=c.on(tigerFace,y,z,-.022);
   plume(c,p,i===0||i===3?[0x211c22,0x30222b,0xa0653a]:cream,[[x,y,z,.031],[x+.037,y-.018,z-.049,.061],[x+.073,y-.025-.048*h,z-.135,.059],
    [x+.088,y-.071-.093*h,z-.239,.029],[x+.105,y-.052-.18*h,z-.301,0]],.54,[1,0,0]);
  }
  plume(c,p,ivory,[[.098,-.128,.324,.018],[.109,-.172,.338,.026],[.105,-.203,.353,.016],[.102,-.238,.386,0]],.97,[1,0,0],4);
  c.orb(p,cream,.079,-.121,.335,.106,.064,.067,0,.074,-.1);
  c.orb(p,cream,.061,-.167,.279,.091,.054,.084,0,.074,.1);
  for(let j=0;j<3;j++)for(let i=0;i<2;i++)c.orb(p,0x684229,.107+.015*j+.009*i,-.107-.014*i,.399-j*.004-.003*i,.0034,.0036,.0032);
  // 耳后向后扫出的铜色眉锋，避开眼睛和雪白的虎须。
  plume(c,p,[0x281a1c,0x914018,0xf1ad37,0xffdc87],[[.117,.172,.105,.032],[.196,.203,.033,.036],[.262,.236,-.083,.049],[.331,.295,-.189,.028],[.372,.383,-.358,0]],.555,[1,0,0],3,18);
 },
 headDetail(c,p){coronet(c,p,tigerFace,.116,.17,amber,1.171)},
 bodyDetail(c,b,head,tail,legs){
  const m=[];
  for(const s of [-1,1]){
   const f=c.mirror(b,s),g=c.group(f,.253,1.052,.659,'肩鬃');m.push(g);
   // 大小错落的两行肩鬃在同一片肩根，不用圆球冒充毛团。
   for(let j=0;j<7;j++){
    const u=j/6,y=.127-.426*u,x=.065+.067*sin(PI*u);
    const col=j===0||j===4?dusk:(j===1||j===5?warm:cream);
    plume(c,g,col,[[-.045,y,.085,.043],[x-.03,y+.016,.029,.093],[x+.054,y+.012,-.071,.098],
     [x+.09,y+.006-u*.11,-.216,.066],[x+.095,.158-.614*u,-.352+.062*sin(j*2.9),.041],[x+.072,.251-.687*u,-.51+.073*sin(j*2.3),0]],.729,[1,0,0],1,16);
   }
   for(let i=0;i<3;i++){
    const y=.051-.108*i;
    reed(c,g,[[.036,y,.042],[.164,y+.011,-.078],[.198,y-.012,-.185],[.217,y+.017,-.29],[.217,y+.061,-.374]],i===1?amber:gold,i===1?5:3,.009);
   }
   sweep(c,f,cream,[.132,.872,.921],[.171,.412,.527],.171,7,[.804,0,-.57],.116,-.049);
   const shoulder=c.group(f,.373,.931,.584,'山纹肩拓');shoulder.rotation.z=.203;
   c.orb(shoulder,dusk,.02,0,0,.066,.132,.139,0,.07,0,17,14);
   c.orb(shoulder,gold,.057,.007,0,.051,.098,.101,3,0,0,16,12);
   c.orb(shoulder,amber,.087,.013,.002,.033,.068,.071,4,0,0,16,10);
  }
  sweep(c,b,dusk,[0,1.137,.725],[0,1.319,-.282],.185,7,[1,.012,.05],.073,.164);
  wrapBand(c,legs,gold,amber,1.296);
  return {update(t,q,w,a){for(let j=0;j<m.length;j++)m[j].rotation.x=.023*sin(t*3.57+j)+w*.09*sin(a+.7*j)+q*(.17+.119*sin(t*5.94));}};
 },
 pose(t,p,w,a){const k=p*sin(t*4.74);return{pitch:(.067+.028*sin(4*t))*p,head:-.26*p+.155*k,yaw:.098*k,bodyY:-.068*p,bodyZ:.063*p,ear:-.336*p,jaw:.47*p+.1*k}}
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const basalt=[0x142127,0x243b3d,0x405753,0x58766a,0x3c5a51],oldJade=[0x0b2f3c,0x145159,0x348e8a,0x8bc4af,0xe5dcad],
 cliff=[0x122632,0x31443c,0x738771,0x98a48a,0x606d55],brass=[0x4b2c1e,0x83532d,0xb98546,0xeac381,0xb78445],mercury=[0x16323b,0x216c6e,0x58aa9a,0x9fe0c0];
const oxFace=[[-.39,.051,.003,.003],[-.335,.062,.27,.25],[-.244,.081,.33,.298],[-.103,.073,.385,.318],[-.005,.047,.38,.291],
 [.087,.018,.34,.244],[.185,-.053,.286,.19],[.284,-.15,.229,.173],[.372,-.176,.214,.134],[.466,-.178,.154,.096],[.533,-.173,.001,.001]];
const oxTorso=[[-1.055,.801,.001,.001],[-.943,.813,.296,.298],[-.763,.816,.418,.407],[-.544,.836,.45,.43],[-.326,.842,.444,.415],[-.021,.858,.452,.45],[.188,.918,.482,.49],[.355,.985,.503,.552],[.479,1.035,.469,.558],[.59,1.069,.426,.47],[.743,1.013,.395,.408],[.837,.991,.321,.333],[.951,.989,.219,.245],[1.028,.989,.01,.01]];
const oxLegs=klegs(B.qingliOx.legs,.185,.133,.188,-.231,1.445,1.39,1.38,1.373);
oxLegs.shin=[0x172125,0x263230,0x526663,0x708282];oxLegs.paw.col=[0x10232b,0x2a3e45,0x5b625a,0x34362f];
family({
 id:'qingliOx',title:'丑 · 辟岳',note:'双角如两弯青玉，前蹄刨开土浪，肩背一沉再将犁角推出。',view:-.701,signature:'回垄',
 scale:.815,pivot:[.73,-.691],speed:.421,stride:.305,stepHeight:.115,headAt:[0,1.079,.821],topY:.752,frameY:.83,
 surface:[55,48,42,45],coat:basalt,faceCoat:[0x1e2d2b,0x31443b,0x638271,0x799381,0x668270,0x444942],trunk:oxTorso,face:oxFace,
 eye:{z:.136,y:.085,ry:.044,rz:.059,col:0xedba59,luster:.22,pupil:[.72,.44],slant:.38},
 nose:{kind:'muzzle',z:.448,y:-.18,w:.247,h:.142,p:.153,tilt:.09,col:[0x382e2b,0x544741,0x6a5750,0x827268],naris:0x1c1514,pale:ivory},
 ear:{at:[.29,.138,-.191],form:[.158,.213,-1.367,.692,.708,.77,.033,-.18],tint:[0x4d3023,0x725046,0x9a7261,0x7d6856],back:cliff},
 legs:oxLegs,
 tail:{path:[[0,.997,-.852,.101],[.047,.908,-1.057,.069],[.151,.633,-1.175,.057],[.282,.412,-1.216,.054],
   [.417,.337,-1.202,.042],[.551,.334,-1.126,.025]],amp:.118,kick:.173,coat:cliff,
   adorn(c,p){sweep(c,p,basalt,[-.057,.006,-.037],[.249,-.081,.181],.086,5,[-.242,.967,-.123],.09,.041);plume(c,p,basalt,[[-.047,.018,-.033,.013],[.057,-.009,.045,.089],[.14,-.024,.112,.064],[.242,-.089,.168,.002]],.76,[1,0,0]);reed(c,p,[[-.032,.039,-.021],[.055,.052,.091],[.142,.03,.146],[.204,-.025,.197]],brass)}},
 bodyPaint(c,f,x,y,z){c.lerp(f.setHex(0xb7bc99),.65*(1-rise(y,.428,.697)));c.lerp(f.setHex(0x121f1d),rise(y,.72,1.337)*.6);},
 facePaint(c,f,x,y,z){
  c.lerp(f.setHex(0xcaac79),.8*(1-rise(abs(x),.008,.123))*rise(z,.08,.28));
  c.lerp(f.setHex(0x101f1a),.8*exp(-pow((z-.125)/.071,2)-pow((y-.094)/.054,2))*.93);
 },
 faceDetail(c,p){
   // Wide water-buffalo horns, ridged at the root and translucent toward the edge.
   const horn=[[.17,.162,-.171,.082],[.301,.224,-.187,.158],[.466,.247,-.216,.137],[.654,.267,-.271,.112],
    [.841,.344,-.366,.091],[.963,.482,-.449,.067],[.992,.632,-.473,.045],[.953,.761,-.457,.028],[.871,.863,-.395,0]];
   c.tube(p,oldJade,horn,.807,4,19,37,[0,0,1]);
   for(const j of [0,1,2]){
    const x=.322+.047*j,r=.153-.007*j,y=.227+.006*j,z=-.19-.011*j;
    c.tube(p,brass,[[x-.026,y,z,r*.946],[x-.015,y,z,r*1.04],[x,y,z,r*1.071],[x+.014,y,z,r*1.035],[x+.025,y,z,r*.94]],.805,3,14,9,[0,0,1]);
   }
   reed(c,p,[[.399,.283,-.061],[.57,.304,-.128],[.748,.361,-.211],[.89,.448,-.337],[.945,.579,-.405],[.943,.737,-.437],[.873,.86,-.393]],gold,3,.009);
   seam(c,p,oxFace,[[.055,.186,.08],[.099,.159,.79],[.13,.14,1],[.169,.108,.73],[.206,.056,.03]],brass,.021,3);
   seam(c,p,oxFace,[[.079,.067,.05],[.121,.019,.79],[.183,.007,1],[.236,-.041,.46],[.275,-.115,.05]],ivory,.011,1);
   sweep(c,p,basalt,[.257,.003,.064],[.347,-.309,-.237],.139,5,[.283,-.753,.649],.105,-.038);
 },
 headDetail(c,p){
   const H=c.group(p,0,-.213,.544,'鼻环');
   const path=[];for(let i=0;i<19;i++){const a=i*TAU/18;path.push([.078*sin(a),-.068+.083*cos(a),.019-.017*cos(a),.012])}
   c.tube(H,brass,path,.99,3,8,24);
   for(const s of [-1,1]){
    const R=c.mirror(p,s);
    plume(c,R,brass,[[.003,.103,.207,.007],[.055,.218,.074,.028],[.179,.306,-.077,.052],[.246,.307,-.211,.022],[.294,.282,-.286,.002]],.67,[0,1,0],3);
    reed(c,R,[[.003,.116,.216],[.079,.17,.138],[.151,.184,.078],[.224,.218,-.018],[.287,.231,-.083]],gold,3,.012);
   }
   coronet(c,p,oxFace,.187,.105,ice,1.61);
   sweep(c,p,basalt,[0,-.242,.266],[0,-.446,.122],.165,6,[1,0,0],-.086,-.043);
   return {update(t,q,w,a){H.rotation.x=.174*sin(t*3)+w*.269*sin(a)+q*.364}};
 },
 bodyDetail(c,b,head,tail,legs){
   const mantle=[];
   for(const s of [-1,1]){
    const f=c.mirror(b,s),g=c.group(f,.347,1.225,.558,'铜犁肩甲');mantle.push(g);
    for(let i=0;i<4;i++){
     const x=.016+.045*i,y=.112-.134*i,off=.071*sin(i*1.18),z=-.008*i;
     const path=[[x-.152,y-.027,z+.13,.009],[x-.016,y+.008,z+.019,.128],[x+.082,y+.036,z-.143,.168],
      [x+.136,y+.047,z-.296,.127],[x+.156,y+.101+off,z-.477,.064],[x+.143,y+.217+off,z-.636,.003]];
     c.tube(g,i===0?cliff:oldJade,path,.477,3,12,15,[1,0,0]);
     reed(c,g,path.map(([u,v,z,r])=>[u+r*.431,v-r*.36,z]),brass,3,i===0?.016:.011);
    }
    sweep(c,f,basalt,[.095,.862,.914],[.171,.304,.427],.169,5,[.75,.13,-.515],.084,-.051);
   }
   const crest=[];
   for(let j=0;j<7;j++){
    const z=.715-.154*j,[,y,,r]=c.find(oxTorso,z),height=.125+.098*sin(j*1.17);
    plume(c,b,cliff,[[0,y+r-.185,z+.024,.081],[0,y+r-.008,z,.122],[0,y+r+height*.42,z-.124,.073],[0,y+r+height*.72,z-.227,.019],[0,y+r+height,z-.323,0]],.73,[1,0,0],1,13);
   }
   wrapBand(c,legs,brass,ice,1.049);
   return {update(t,p,w,a){mantle.forEach((g,i)=>{g.rotation.x=.026*sin(t*2.7+i)+w*.053*sin(a+PI*i)+.092*p})}};
 },
 pose(t,p,w,a){return {head:.241*p+.065*sin(6.7*t)*p,bodyY:-.053*p,pitch:.066*p,bodyZ:.024*p,ear:-.248*p,roll:.04*p*sin(4*t),jaw:.032*p}},
 customFeet(l,s,t){const k=l.fore&&l.s===1?pow(max(0,sin(t*7.26)),2)*s.q:0;return [0,.143*k,.13*k]}
});

const pearl=[0x657980,0x93afaf,0xc0ccc3,0xe9e5d6,0xc1beb1],mist=[0x526b78,0x88afae,0xc1d8ce,0xf6f1db],
 drape=[0x135e68,0x288493,0x54b8bf,0xaceed9,0xf1ffde];
const hareFace=[[-.242,.028,.002,.001],[-.194,.047,.141,.129],[-.138,.061,.176,.162],[-.027,.058,.191,.179],
 [.063,.021,.171,.158],[.117,.005,.158,.132],[.16,-.021,.129,.107],[.218,-.05,.085,.066],[.252,-.049,.039,.037],[.264,-.043,.001,.001]];
const hareLegs=klegs(B.dewRabbit.legs,.128,.145,.134,-.118,1.31,1.21,1.238,1.19);
hareLegs.shin=pearl;hareLegs.joint=mist;hareLegs.rearpaw.len=.234;hareLegs.paw.col=hareLegs.rearpaw.col=[0x758486,0xacc4bf,0xfffaeb];
const hareBody=[[-.783,.511,.001,.001],[-.698,.521,.169,.207],[-.554,.523,.277,.315],[-.393,.543,.335,.329],[-.182,.553,.302,.272],[-.031,.574,.238,.225],[.105,.612,.202,.216],[.233,.607,.198,.237],[.343,.655,.193,.263],[.442,.745,.181,.228],[.517,.829,.156,.154],[.603,.893,.126,.127],[.677,.909,.001,.001]];
family({
 id:'dewRabbit',title:'卯 · 霜华',note:'双耳循声转向，长后腿蓄力蹬起，颈边的水绫随动作舒开。',view:-.889,signature:'听风',cy:.565,vfit:.71,scale:1.021,
 pivot:[.538,-.433],speed:.612,stride:.35,stepHeight:.16,singlePhase:true,stance:.681,topY:.883,
 coat:pearl,faceCoat:[0x7e8a8b,0x9aaaa9,0xbbc5c0,0xe6e1d4,0xe8dfce],
 trunk:hareBody,face:hareFace,headAt:[0,.938,.534],surface:[48,45,43,43],
 eye:{z:.107,y:.049,ry:.041,rz:.052,col:0x4bf1de,luster:.3,pupil:[.743,.79],slant:.134},
 nose:{...B.dewRabbit.nose,z:.242,y:-.051,w:.033,h:.024,p:.024,col:[0x633234,0x945755,0xd5837a],pale:mist},
 ear:{at:[.091,.139,-.086],form:[.094,.413,-.247,.149,.86,.27,.043,-.66],tint:[0x354f60,0x477f83,0x68afad,0xb2d9c6,0x74beb6,0x46837f],back:pearl},
 legs:hareLegs,
 tail:{path:[[0,.491,-.592,.088],[.023,.567,-.711,.134],[.042,.658,-.854,.138],[.034,.779,-.94,.09],[.023,.861,-.939,.009]],
  amp:.056,kick:.12,coat:mist,adorn(c,p){sweep(c,p,mist,[.01,-.136,.056],[-.052,.128,-.073],.097,6,[1,.06,-.22],.011,.023)}},
 bodyPaint(c,f,x,y,z){
  c.lerp(f.setHex(0xfffbe9),.9*(1-rise(y,.397,.607)));
  c.lerp(f.setHex(0x496a6d),.64*rise(y,.618,.877)*(1-rise(abs(x),.104,.255)));
  const h=exp(-pow((y-.661-.071*sin(z*9))/.026,2))*rise(z,-.689,-.461)*(1-rise(z,-.291,.021));
  c.lerp(f.setHex(0x42998d),.82*h);
 },
 facePaint(c,f,x,y,z){c.lerp(f.setHex(0xffffff),.72*(1-rise(y,-.065,.017)));c.lerp(f.setHex(0x426263),.37*rise(abs(x),.088,.165)*rise(y,.06,.113));},
 faceDetail(c,p){
  seam(c,p,hareFace,[[.009,.12,.02],[.037,.117,1],[.093,.096,.76],[.133,.075,.05]],mist,.012,1);
  seam(c,p,hareFace,[[.04,.042,.01],[.074,.01,1],[.12,.001,.7],[.151,-.025,.01]],ice,.007,4);
  sweep(c,p,mist,[.115,.008,.109],[.174,-.094,-.098],.066,5,[0,-.81,.5],.018,.011);
  bead(c,p,.168,-.017,.061,.013,ice);
 },
 headDetail(c,p){
  coronet(c,p,hareFace,.137,.129,ice,.785);
  for(const s of [-1,1]){const F=c.mirror(p,s);
   plume(c,F,ice,[[.11,.144,-.021,.021],[.144,.173,-.063,.028],[.195,.214,-.145,.021],[.201,.24,-.219,0]],.38,[1,0,0],4);
  }
 },
 bodyDetail(c,b,head,tail,legs){
  const straps=[],anchors=[];
  for(const s of [-1,1]){
   const f=c.mirror(b,s),P=c.group(f,.158,.764,.388,'朝露绫');straps.push(P);
   sweep(c,f,mist,[.09,.776,.593],[.101,.331,.321],.131,6,[.74,0,-.584],.038,-.049);
   for(let i=0;i<3;i++){
    const x=.049*i,y=.044-.079*i,z=-.021*i;
    const silk=[[.001,y,.051,.007],[.047,y+.02,-.029,.073],[.104+x,y+.118,-.184,.061],[.158+x,y+.135,-.416,.056],
      [.188+x,y+.09-.04*i,-.601,.054],[.223+x,y+.076-.043*i,-.781,.048],[.213+x,y+.155-.07*i,-.988,.032],
      [.172+x,y+.281-.095*i,-1.106+.131*i,.014],[.15+x,y+.363-.112*i,-1.104+.159*i,0]];
    c.tube(P,i===1?mist:drape,silk,.302,2,11,30,[1,0,0]);
    if(i===1||i===0)reed(c,P,silk.map(([x,y,z,r])=>[x+.285*r,y+r*.36,z]),i===1?gold:ice,i===1?3:4,.0046);
   }
   const earMark=[];
   head.traverse(o=>{if(o.name==='活动耳根'&&o.userData.s===s)earMark.push(o.children[0])});
   if(earMark.length){
    const H=earMark[0];reed(c,H,[[0,.106,.023],[0,.192,.054],[0,.348,.03],[0,.51,.051],[0,.661,.038],[0,.724,0]],ice,4,.005);
    bead(c,H,0,.232,.057,.015,ice);anchors.push(H);
   }
   for(let i=0;i<3;i++){
    const z=-.552+.054*i;
    seam(c,f,hareBody,[[z-.077,.592-.026*i,.01],[z,.524-.022*i,.67],[z+.079,.522-.029*i,1],[z+.114,.599-.03*i,0]],i===1?gold:ice,.007,4);
   }
  }
  const knot=c.group(b,0,.739,.58,'露坠');ring(c,knot,[0,.023,-.145],.209,.156,.014,-.053,gold);bead(c,knot,0,-.064,.023,.039,ice,1.25);
  return {update(t,q,w,a,look){
    straps.forEach((g,i)=>{g.rotation.x=.054*sin(3.21*t+i*.83)+q*.166+w*.116*sin(a+i*.59);g.rotation.y=-.065-.13*q-.08*w;});
    anchors.forEach((g,i)=>{g.rotation.x=-.633+.35*q+.073*sin(t*1.966+2*i)-w*.124+.178*look});
    knot.rotation.x=.064*sin(t*2.93)+.177*q;
  }};
 },
 pose(t,p,w,a){return {pitch:-.255*p,head:.19*p,bodyY:.011*p,ear:-.036*p,roll:.098*p*sin(t*4.77),bodyZ:-.061*p}},
 customFeet(l,u,t){return l.fore?[0,(.199+.043*sin(t*6.92+l.s))*u.q,-.137*u.q]:[0,0,-.042*u.q]}
});
})(window);
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow,exp}=Math;
const {family,gold,ice,ivory,ink,amber,sweep,plume,reed,coronet,bead,wrapBand,ring,seam,klegs}=w.AscKit;
const B=w.ZodiacModels;
const rainBody=[[-1.191,.615,.002,.003,.138],[-1.087,.577,.131,.126,.11],[-.918,.557,.218,.193,.071],[-.739,.593,.256,.214,.032],
 [-.55,.609,.228,.201,-.047],[-.326,.571,.214,.187,-.077],[-.138,.513,.218,.216,-.105],[.045,.499,.239,.23,-.074],
 [.241,.546,.269,.263,-.028],[.423,.661,.253,.294,.015],[.545,.825,.208,.298,.031],[.599,.992,.193,.28,.036],
 [.646,1.176,.189,.241,.034],[.735,1.32,.201,.237,.018],[.874,1.382,.161,.161,.014],[.957,1.376,.001,.001,.008]];
const rainFace=[[-.327,.037,.001,.001],[-.248,.047,.184,.198],[-.126,.083,.234,.207],[-.027,.073,.262,.196],[.067,.041,.256,.169],
 [.156,.018,.235,.127],[.229,.008,.196,.112],[.318,.002,.18,.102],[.417,.007,.172,.097],[.489,.04,.133,.079],[.574,.052,.001,.001]];
const ocean=[0x0d2937,0x19566a,0x17606c,0x117777,0x2c8a83,0x155879,0x1d7f81],cloud=[0x15404f,0x266371,0x51b2b1,0xbbf0d7,0xffedde],foam=[0x74968b,0xb3c6b2,0xf5ebc7,0xfff9df],
 moss=[0x2d3527,0x676541,0xab844b,0xd7b56d,0xffecba],verm=[0x9a2424,0xe45327,0xfb9751,0xffeb9f];
const legs=klegs(B.rainDragon.legs,.087,.078,.099,-.145,1.289,1.216,1.221,1.31);
legs.paw.col=cloud;legs.paw.claw=0xfebd53;legs.shin=[0x102f41,0x194f5e,0x2f8791,0x6abfaf];
family({
 id:'rainDragon',title:'辰 · 行云',note:'双枝龙角上挑，须、背鬣与尾鳍分开摆动，布雨时双爪前探。',view:-1.002,signature:'布雨',scale:.738,
 cy:.528,tilt:.584,pivot:[.474,-.748],speed:.586,stride:.287,stepHeight:.133,headAt:[0,1.372,.823],topY:.791,frameY:.959,
 surface:[75,50,48,44],coat:ocean,faceCoat:[0x15233e,0x25515b,0x219287,0x32877e,0x668771,0x458673],
 trunk:rainBody,face:rainFace,
 eye:{z:.169,y:.068,ry:.049,rz:.07,col:0xffae38,luster:.22,pupil:[.331,.824],slant:.26,focus:[.19,-.036]},
 nose:{kind:'muzzle',z:.485,y:.012,w:.173,h:.083,p:.102,tilt:.11,col:[0x15353f,0x316674,0x8db090],naris:0x172b32,pale:ivory},
 ear:{at:[.175,.126,-.14],form:[.088,.173,-.99,.972,.798,.843,.043,-.27],tint:[0x143c54,0x1b687b,0x77cab1,0xf0f0b2],back:ocean},
 legs,
 tail:{path:[[.106,.565,-1.022,.162],[.182,.608,-1.213,.145],[.337,.592,-1.402,.121],[.592,.508,-1.565,.109],[.856,.477,-1.643,.091],
 [1.029,.541,-1.635,.086],[1.135,.69,-1.586,.081],[1.157,.899,-1.41,.066],[1.066,1.025,-1.249,.055],[.936,1.125,-1.161,.031]],
 amp:.149,kick:.204,m:54,n:16,coat:ocean,paint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0x9bd5bb),.58*rise(cos(45*q+.4*u),.42,1));
 },
 adorn(c,p){
   for(let j=0;j<7;j++){
    const u=j/6,dx=u-.5;
    const path=[[.028,-.044,-.026,.018],[-.056,.023,.003,.056],[-.136,.122+dx*.17,.041+dx*.097,.074],[-.294,.188+dx*.37,.044+dx*.166,.067],[-.421,.215+dx*.5,.109+dx*.226,.048],[-.568+.19*abs(dx),.322+dx*.605,.212+dx*.388,.022],[-.541+.205*abs(dx),.385+dx*.63,.24+dx*.403,.001]];
    c.tube(p,j===3?moss:j%2===0?cloud:ocean,path,.53,2,9,16,[1,0,0]);
   }
 }},
 bodyPaint(c,f,x,y,z,u,q){
  const [d,Y,W,H,X]=Zig(rainBody,q),v=(y-Y)/H,L=(x-X)/W;
  const band=cos(113.1*q+2.6*cos(10*L));
  c.lerp(f.setHex(0x112f47),.477*rise(band,.138,.965));
  c.lerp(f.setHex(0x90d6bb),.267*rise(band,.933,1));
  c.lerp(f.setHex(0xead8a8),.9*(1-rise(v,-.675,-.489))*(.916+.08*cos(113.1*q)));
  c.lerp(f.setHex(0x06324a),.39*rise(v,.46,.974));
 },
 facePaint(c,f,x,y,z){
  c.lerp(f.setHex(0xf8ebcb),.93*(1-rise(y,-.067,.028)));
  c.lerp(f.setHex(0x112c49),.79*exp(-pow((z-.139)/.124,2)-pow((y-.069-.34*(.174-z))/.069,2)));
 },
 faceDetail(c,p,s){
  // Palm-branch crown, not a helmet; two long tines and two forward forks.
  const path=[[.083,.142,-.118,.029],[.167,.215,-.183,.066],[.225,.312,-.282,.061],[.284,.387,-.428,.053],
   [.304,.424,-.601,.039],[.36,.536,-.746,.028],[.393,.679,-.767,.008],[.388,.711,-.762,.001]];
  c.tube(p,moss,path,.84,3,14,26);
  for(const [x,y,z,h] of [[.217,.299,-.268,.288],[.291,.408,-.488,.23],[.33,.453,-.62,.164]]){
    c.tube(p,moss,[[x,y,z,.022],[x+.027,y+.049,z-.005,.034],[x+.06,y+h*.54,z-.013,.024],[x+.079,y+h*.83,z-.071,.014],[x+.068,y+h,z-.103,.001]],.86,3,8,13);
  }
  reed(c,p,[[.169,.207,-.138],[.265,.279,-.258],[.314,.37,-.415],[.347,.435,-.626],[.369,.582,-.708],[.38,.656,-.769]],gold);
  seam(c,p,rainFace,[[.028,.168,.1],[.078,.151,.93],[.132,.129,1],[.188,.11,.867],[.24,.088,.01]],gold,.021);
  seam(c,p,rainFace,[[.005,.047,.03],[.073,.022,.8],[.133,.008,.88],[.218,.026,.057]],moss,.01);
  for(let i=0;i<5;i++){
   const h=i/4;
   c.tube(p,i%2===1?cloud:foam,[[.156,.084-.139*h,.059,.022],[.248,.085-.126*h,-.019,.051],[.316,.136-.221*h,-.119,.061],[.37,.132-.32*h,-.29,.047],[.406,.143-.36*h,-.472,.034],[.421,.237-.433*h,-.577+.118*sin(i*1.3),0]],.51,1,9,16,[1,0,0]);
  }
  plume(c,p,ivory,[[.156,-.051,.367,.019],[.158,-.085,.377,.032],[.158,-.131,.409,.024],[.146,-.162,.45,.001]],.95,[1,0,0],4);
 },
 headDetail(c,p){
  const whisk=[];
  for(const s of [-1,1]){
   const f=c.mirror(p,s),o=c.group(f,.13,.021,.442,'龙须');whisk.push(o);
   const path=[[0,0,0,.026],[.093,-.012,.084,.018],[.202,-.027,.114,.014],[.366,-.072,.125,.013],[.565,-.147,.071,.011],[.692,-.182,-.104,.01],[.73,-.112,-.298,.009],[.68,.016,-.397,.006],[.59,.055,-.421,0]];
   c.tube(o,[0xaf6533,0xe7d8a6,0xffe6aa,0xeaa947],path,.8,4,8,34);
   bead(c,o,.071,-.009,.07,.028,verm);
   sweep(c,f,foam,[.055,-.053,.23],[.079,-.319,-.02],.103,4,[.592,.075,-.28],.036,-.034);
  }
  coronet(c,p,rainFace,.16,.071,verm,1.04);
  return {update(t,q,w,a){
   whisk.forEach((g,i)=>g.rotation.set(.176*sin(2.27*t+i)+q*.32,.063*sin(t*3.46+i)+w*.07*sin(a)+q*.044,-.053+.162*cos(2.71*t+i)+q*.21));
  }};
 },
 bodyDetail(c,b,head,tail,legs){
  const fins=[];
  // Dorsal fins follow the S-neck in profile coordinates, not a linear strip.
  for(let j=0;j<15;j++){
   const u=.085+.061*j,[z,y,r,h,x]=c.A.profile(rainBody,u),height=.117+.143*rise(u,.36,.83)+.051*sin(j*1.621);
   const crest=c.group(b,x,y+h-.037,z,'行云鬣');fins.push(crest);
   const L=[[0,-.071,.091,.028],[0,.007,.051,.081],[.008,.044,-.036,.084],[.005,height*.42,-.151,.062],[0,height*.68,-.277,.037],[0,height,-.312-.111*u,.001]];
   plume(c,crest,j%5===3?moss:cloud,L,.561,[1,0,0],2,14);
  }
  for(const s of [-1,1]){
   const F=c.mirror(b,s),P=[];
   for(let i=0;i<21;i++){
    const u=.109+i*.038,[z,y,rx,h,x]=c.A.profile(rainBody,u);
    P.push([s*x+rx*.922,y-.407*h,z]);
   }
   reed(c,F,P,ivory,3,.009);
  }
  for(const l of legs){
   const el=c.mirror(l.shin,l.s);sweep(c,el,cloud,[.037,.021,.014],[.108,.125,-.312],.076,4,[0,.82,.16],.016,.053);
  }
  return {update(t,p,w,a){fins.forEach((f,i)=>{f.rotation.x=.066*sin(t*2.7-.41*i)+p*(.139+.143*sin(6.11*t-.472*i));f.rotation.z=.122*sin(2.2*t+.49*i)+.1*w*sin(a-.73*i)})}};
 },
 pose(t,p,w,a){return {head:-.126*p,pitch:-.081*p,yaw:.327*p*sin(t*2.422),bodyY:.015*p,roll:.098*p*sin(t*2.7),ear:.107*p,jaw:.34*p}},
 customFeet(l,s,t){return l.fore?[0,(.224+.079*sin(t*3.49+l.s))*s.q,.156*s.q]:[0,0,0]}
});
function Zig(path,u){
 const a=u*(path.length-1),k=min(Math.floor(a),path.length-2);return path[k].map((e,i)=>e+(a-k)*(path[k+1][i]-e))
}
})(window);
