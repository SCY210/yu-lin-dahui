/* 第二批：盘香蛇 / 流焰马 / 织云羊 / 掣雷猴。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit,{register,quad,tools,setupSpecial,t:{PI,TAU,rise,frac,clamp,sideList}}=Z;
const {sin,cos,pow,max,min,exp,abs}=Math;
const ivory=[0x554435,0x927c5d,0xc0ad83,0xddd0ac];
const grey=[0x645b51,0x897b6e,0xb19c85,0xc9b29b,0x9c8973];
const cream=[0xb1a18c,0xc9bbaa,0xe2d9c6,0xe9e0ca,0xd4c7b1];
const dusk=[0x383c32,0x565541,0x746b4e,0x8a7756,0x5b5945];
const rust=[0x5e3a32,0x875341,0xa97053,0xb47c5b,0x885b4b];
const mane=[0x352a29,0x5c3a32,0x814239,0xa8593c,0xb96c47];
const monkey=[0x53463d,0x746251,0x8c755c,0xa38c71,0x8d7a64];
const pawDark=[0x53493e,0x6a584b,0x8d7465,0xa68b75];

const snakeInfo={id:'incenseSnake',sign:'蛇',label:'盘香蛇',batch:2,view:-.74,signature:'抬颈吐信',
 note:'一圈香木色盘身，颈部抬起才露出细窄分叉舌。蜿蜒时整个身段连续变形。',frameY:.55};
register(snakeInfo,function(K,stage,options,spec){
 const c=tools(K,stage,options),{A,V,group,tube,skin,paint,orb,facial,mirror}=c,{g,body}=A;
 const coil=group(body,0,0,0,'盘曲蛇身');coil.userData.part='tail';
 const path=[[.504,.04,-.476,.003],[.636,.068,-.589,.031],[.714,.089,-.841,.055],[.563,.108,-.923,.083],
  [.325,.109,-.834,.102],[.101,.113,-.667,.117],[-.144,.124,-.56,.133],[-.411,.14,-.59,.138],
  [-.635,.146,-.399,.135],[-.584,.144,-.142,.133],[-.346,.142,.006,.136],[-.093,.138,-.008,.134],
  [.192,.134,-.156,.128],[.371,.136,-.107,.12],[.39,.161,.129,.114],[.268,.252,.323,.105],
  [.116,.432,.409,.098],[-.009,.579,.491,.096],[-.025,.646,.603,.11],[-.014,.651,.68,.069]];
 const green=[0x473d2e,0x5b5940,0x776b4b,0x82734f,0x706448,0x4c553f];
 tube(coil,green,path,.91,0,23,96,[0,1,0]);
 paint(coil,(c,f,x,y,z,u,q)=>{
  c.lerp(f.setHex(0xb0a280),.8*(1-rise(y,.078,.151)));
  const h=cos(91*q+.75*cos(u*5.3)),v=cos(u*22+PI*Math.floor(18*q));
  c.lerp(f.setHex(0x3e382b),.7*rise(h,.565,.928)*(.35+.65*rise(abs(u),.1,.56)));
  c.lerp(f.setHex(0x9e865d),.40*rise(v,.71,.985));
 });
 const {p,g:grain}=A.raw(coil),d=A.raw(coil);d.gait=[];
 function weight(t){const a=1-t;return [a*a*a,3*a*a*t,3*a*t*t,t*t*t]}
 for(let i=0;i<p.length/3;i++){const t=grain[i*4+1];d.gait.push(...weight(t));}
 const L=path[path.length-1],head=group(body,L[0],L[1],L[2],'蛇首');
 head.userData.part='head';
 const mask=[[-.17,.003,.001,.001],[-.111,.04,.088,.071],[-.049,.029,.121,.092],
  [.045,.013,.149,.095],[.128,-.001,.143,.078],[.203,-.012,.122,.058],[.261,-.019,.091,.044],[.295,-.021,.001,.001]];
 skin(head,[0x534d37,0x827451,0x947f58,0xa18966,0x77704e],mask,0,41,38);
 paint(head,(c,f,x,y,z)=>{c.lerp(f.setHex(0xb8a889),.75*(1-rise(y,-.032,.043)));
  c.lerp(f.setHex(0x4c4a35),.71*rise(sin(z*111-y*21.1),.68,.971)*rise(abs(x),.059,.121));});
 const eyes=[],wings=[],jaw=group(head,0,-.061,.132,'口'),mouth=group(head,0,-.041,.268,'口头触点'),top=group(head,0,.209,.017,'头顶');
 for(const s of sideList){
  const f=mirror(head,s);
  facial(mask,head,f,{y:.047,z:.169,ry:.034,rz:.043,col:0x9c7d43,vertical:true,slant:.15},eyes);
  const W=group(f,0,0,0,'鳞片');
  W.userData.s=s;wings.push(W);
  tube(f,[0x453e30,0x5d5038,0x796548],[[.129,.065,.185,.002],[.14,.073,.152,.009],[.143,.085,.131,.011],[.118,.092,.084,0]],.48,1,7,10);
  tube(f,[0x645541,0x514433],[[.016,-.053,.282,.002],[.053,-.057,.256,.004],[.116,-.071,.198,.004],[.146,-.049,.143,.002],[.118,-.026,.067,0]],.84,6,6,11);
  orb(f,0x514437,.069,.004,.26,.011,.006,.01,6,.12,-.19,7,5);
 }
 orb(jaw,[0x746e54,0xaa9670,0xcaad85],0,.005,.033,.124,.038,.129,0,.02,0,21,15);
 const tongue=group(mouth,0,-.004,0,'分叉舌');
 tube(tongue,[0x523637,0x84484f,0xb66b74],[[0,0,-.023,.008],[0,-.003,.045,.009],[0,-.014,.097,.007]],.37,0,7,8);
 for(const s of sideList)tube(tongue,[0x8e4f59,0xb66b74],[[0,-.014,.096,.007],[s*.012,-.019,.134,.004],[s*.023,-.019,.158,0]],.47,0,6,8);
 const hand=group(body,.09,.151,.14,'触点'),crest=group(head,0,.043,0,'额冠');
 let time=0,dist=0,phase=0,step=0,show=0,scan=0,cmd=null;
 const pose=(k)=>{if(k==='idle'){cmd=null;return true}if(!['walk','look','signature'].includes(k))return false;
  cmd={k,t:0,len:k==='walk'?3.19:2.61};return true};
 const ease=(v,w,k,dt)=>v+(w-v)*(1-exp(-k*dt));
 function update(t,dt=.016,s={}){
  dt=clamp(dt,0,.079);time+=dt*(s.sleep?.33:1);let k='',a=0;
  if(cmd){cmd.t+=dt;k=cmd.k;a=rise(cmd.t,0,.48)*(1-rise(cmd.t,cmd.len-.49,cmd.len));if(cmd.t>=cmd.len)cmd=null}
  step=ease(step,k==='walk'?a:clamp((s.walkSpeed||0)*1.17),11,dt);
  show=ease(show,k==='signature'?a:0,11,dt);scan=ease(scan,k==='look'?a:0,9,dt);
  const dz=.288*step*dt;dist+=dz;phase+=dt*(1.71+3.46*step);
  for(let i=0;i<4;i++){
   const k=i/3,t0=phase-i*1.14;
   A.steps[i].set((.021+.153*step)*sin(t0),i===3?.154*show-.035*step:.007*(i===2?show:0),
    (.015+.043*step)*cos(t0+.17)+i*.014*show);
  }
  const f=A.steps[3];
  head.position.set(L[0]+f.x,L[1]+f.y,L[2]+f.z);
  head.rotation.set(-.201*show+.093*step*sin(phase-.91), .312*step*sin(phase-1.42)+.268*scan*sin(time*2.7),.028*cos(time*2.5));
  const n=show*pow(max(0,sin(time*14.2)),3);
  tongue.visible=n>.043||scan>.83&&sin(time*7)>.69;
  tongue.scale.setScalar(.42+.62*n);
  if(s.prototype){jaw.rotation.x=.021+.073*n;for(const e of eyes)e.scale.y=1;}
 }
 update(0,.016,{prototype:true});
 const fx={get bookBusy(){return !!cmd},prototypeFx:{get distance(){return dist},get walk(){return step},get phase(){return phase},segments:A.steps,signature:spec.signature}};
 const result=setupSpecial(c,spec,{g,body,head,tail:coil,eyes,wings,jaw,crest,top,mouth,hand,update,bookMotion:pose,fx});
 Object.defineProperty(result,'bookBusy',{get:()=>!!cmd});
 return result;
});

register({
 id:'emberHorse',sign:'马',label:'流焰马',batch:2,view:-.99,signature:'扬鬃扬蹄',
 note:'狭长的马脸、高肩长腿和栗红鬃，抬前蹄时鬃尾顺风折动。',scale:1.04,pivot:[.71,-.51],stride:.325,speed:.517,stepHeight:.148,frameY:.797,
 coat:rust,faceCoat:[0x715043,0x996c55,0xb17e5e,0xc49976,0xa4775c],
 trunk:[[-.831,.731,.001,.001],[-.73,.749,.181,.199],[-.58,.765,.293,.277],[-.378,.744,.286,.268],
  [-.173,.716,.227,.212],[.035,.702,.216,.224],[.199,.741,.253,.265],[.362,.766,.255,.31],
  [.499,.849,.223,.326],[.587,.962,.153,.279],[.651,1.049,.099,.197],[.715,1.081,.001,.001]],
 headAt:[0,1.188,.507],topY:.486,
 face:[[-.297,.024,.001,.001],[-.239,.061,.123,.119],[-.155,.076,.176,.169],
  [-.041,.058,.191,.157],[.042,.016,.172,.143],[.166,-.044,.147,.122],[.293,-.115,.124,.106],
  [.397,-.161,.118,.074],[.479,-.17,.088,.055],[.52,-.173,.001,.001]],
 eye:{y:.082,z:.125,ry:.043,rz:.06,col:0x805738,brow:[0x624b3d,0xa38160],pupil:[.856,.66]},
 nose:{kind:'muzzle',z:.474,y:-.156,w:.112,h:.067,p:.076,tilt:.264,pale:[0x675044,0x97806e,0xb19880],
  col:[0x4b3b38,0x6f5750,0x8a7064,0xa58674],naris:0x352b2b},
 ear:{at:[.133,.182,-.159],form:[.055,.128,-.174,.64,.59,.78,.021],
  tint:[0x695047,0x9c745f,0xad8069,0x997660,0x865c47],back:rust},
 legs:{front:[.147,.644,.308,.304,.377,1,.116,.061],back:[.171,.657,-.587,.321,.379,-1,.145,.065],
  frontZ:.366,backZ:-.648,shin:[0x8d604b,0xa67455,0x574039,0x423431],
  paw:{type:'hoof',w:.083,len:.121,h:.111,col:[0x2d2927,0x553f38,0x6e5547,0x4f3d37]}},
 tail:{path:[[0,.892,-.672,.128],[.069,.86,-.901,.108],[.16,.736,-1.052,.085],[.25,.557,-1.175,.07],
  [.343,.44,-1.22,.058],[.415,.354,-1.184,.039],[.438,.327,-1.143,0]],
  amp:.138,kick:.18,coat:mane,adorn(c,p){
   for(let j=0;j<5;j++){
    const u=j/4,f=u-.5;c.tube(p,mane,[[f*.012,.102,.017,.024],[f*.065,.028,-.045,.036],
     [f*.107,-.031,-.084,.019],[f*.162,-.073,-.143,0]],.53,1,8,11)
   }
  }},
 facePaint(c,f,x,y,z){
  const mark=rise(y,.006,.133)*(1-rise(abs(x)+.016*sin(z*31),.009,.052))*rise(z,-.081,.208);
  c.lerp(f.setHex(0xddb592),.79*mark);
  c.lerp(f.setHex(0x604e47),.49*rise(z,.299,.435));
 },
 bodyPaint(c,f,x,y,z){c.lerp(f.setHex(0x705048),.54*(1-rise(y,.577,.77)));},
 bodyDetail(c,b,head){
  const strands=[];
  for(let i=0;i<8;i++){
   const u=i/7,z=.549-.608*u,y=1.285-.252*u+.052*cos(i*1.7),x=.072+.031*sin(6.7*u),
     o=c.group(b,x,y-.08,z,'鬃根');
   c.tube(o,mane,[[0,0,.117,.026],[.014,.092,.044,.077],[.075,.075,-.063,.089],
    [.132,-.016,-.151,.053],[.147,-.131-.029*sin(i*.7),-.235,0]],.69,1,10,14);
   strands.push(o);
  }
  return {update(t,p,m,a){for(let i=0;i<strands.length;i++){
   const o=strands[i];o.rotation.x=.112*sin(t*3.1-i*.37)+.19*m*sin(a-i*.16)+.2*p;
   o.rotation.z=.091*sin(t*2.03-i*.21)+.16*p;
  }}};
 },
 pose(t,p,w,a){return {pitch:-.1*p,head:.153*p,ear:-.162*p,roll:.087*p*sin(4*t),bodyY:.016*p}},
 customFeet(l,s,t){const p=l.fore&&l.s===1?pow(max(0,sin(t*4.3)),2)*s.q:0;return [0,.201*p,.035*p]}
},quad);

function curlyFleece(c,b){
 // 低矮的真实毛束从羊绒连续外壳上起，不额外挂几颗圆圈。
 const N=c.compact?28:c.touch?95:154;
 for(let j=0;j<N;j++){
  const t=frac(j*.632),f=frac(j*.541+.21),alpha=f*PI*1.72-.361,z=-.565+1.01*t,dx=cos(alpha),v=sin(alpha);
  if(v<-.18)continue;
  const x=dx*(.349-.056*abs(2*t-1)),y=.55+.301*v-.014*abs(2*t-1);
  c.bristle(b,c.V(x,y,z),c.V(dx*.22,-.08,-1).normalize(),c.V(dx,.98*v,.147).normalize(),
   .067+.035*sin(j*2.7),.0105,[0xa99e8d,0xcac1b2],f);
 }
}
register({
 id:'cloudSheep',sign:'羊',label:'织云羊',batch:2,view:-.82,signature:'抖绒回头',
 note:'卷绒压在肩背和臀部，短蹄与小盘角保留真实羊羔的比例。',scale:1.04,pivot:[.455,-.411],speed:.31,stride:.218,stepHeight:.09,
 warpBody(v,u,x,y){const q=.016+.019*cos(y*12.7+u*42.1)*cos(u*53.2+x*15.3);v.x+=q*x;v.y+=q*y;return v},surface:[47,52,32,39],
 coat:cream,faceCoat:[0x635846,0x8b7b63,0xa39277,0xbdab8d,0xaca186],
 trunk:[[-.716,.511,.001,.001],[-.624,.519,.185,.197],[-.501,.538,.327,.292],
  [-.309,.557,.382,.317],[-.086,.558,.36,.324],[.153,.564,.34,.318],[.344,.588,.307,.297],
  [.499,.626,.23,.251],[.621,.654,.135,.174],[.694,.701,.001,.001]],
 headAt:[0,.825,.52],topY:.411,face:[[-.219,.013,.001,.001],[-.167,.057,.127,.133],
  [-.116,.061,.177,.167],[-.035,.041,.199,.158],[.051,.004,.171,.143],[.154,-.041,.144,.123],
  [.229,-.081,.119,.1],[.31,-.093,.091,.072],[.363,-.081,.001,.001]],
 eye:{y:.038,z:.13,ry:.043,rz:.06,col:0x9a8251,pupil:[.91,.54],brow:[0x625746,0x9f9077]},
 nose:{kind:'muzzle',z:.316,y:-.077,w:.099,h:.063,p:.068,
  col:[0x5a4c44,0x7d685e,0xa08070],naris:0x3b342c,pale:[0x7f6d59,0xb9a68c]},
 ear:{at:[.155,.075,-.116],form:[.132,.082,-1.235,.87,.49,.59,.021],
  tint:[0x786252,0x9f796b,0xad8b80,0xa39482,0x807460],back:grey},
 legs:{front:[.132,.425,.294,.214,.251,1,.098,.049],back:[.153,.454,-.484,.229,.264,-1,.118,.052],
  frontZ:.347,backZ:-.526,shin:[0x9c8d75,0xa49a84,0x7c7464,0x534c41],
  paw:{type:'hoof',cloven:true,w:.071,len:.094,h:.082,col:[0x3e3831,0x675d52,0x756856]}},
 tail:{path:[[0,.597,-.626,.09],[.026,.571,-.718,.083],[.064,.524,-.805,.055],[.064,.455,-.852,.042],[.045,.413,-.869,0]],amp:.068,kick:.07,coat:cream},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xa19789),.43*(1-rise(y,.379,.685)));
  c.lerp(f.setHex(0xaaa090),.218*rise(cos(27*u+sin(41*q)*.8)*cos(83*q),.43,.97));
 },
 headDetail(c,o){
  for(const s of sideList){
   const H=[];
   for(let j=0;j<=16;j++){
    const u=j/16,a=PI*(1.43*u-.37),r=.085+.086*sin(PI*(.11+.78*u));
    H.push([s*(.154+.103*u+.067*cos(a)),.154+r*sin(a),-.104-r*.673*cos(a),.059*(1-u*.948)]);
   }
   c.tube(o,[0x5f5645,0x857663,0xaa997b,0xbfb18f],H,.91,0,12,25);
   for(let i=0;i<8;i++){
    const a=PI*i/7;
    c.tube(o,[0xa29b8c,0xc9bfb0,0xdcd1be],[[s*.069,.142,.018+.08*sin(a),.029],
     [s*.108,.161,.023+.086*sin(a),.037],[s*.146,.183,.017+.078*sin(a),.02],
     [s*.189,.171,.021+.092*sin(a),0]],.62,1,8,11);
   }
  }
 },
 bodyDetail(c,o){curlyFleece(c,o);return {}},
 pose(t,p,w,a){const k=p*sin(t*12);return {head:.083*p,pitch:.016*k,roll:.16*k,yaw:.382*p,ear:.23*k}}
},quad);

register({
 id:'thunderMonkey',sign:'猴',label:'掣雷猴',batch:2,view:-.73,signature:'抬手挠耳',
 note:'宽手掌、灰金面毛、细卷长尾。挠耳时三肢支撑，手腕单独翻转。',scale:1.04,pivot:[.451,-.328],speed:.401,stride:.235,stepHeight:.115,
 coat:monkey,faceCoat:[0x65574a,0x8f7b64,0xa0886c,0xb1997b,0x957b63],
 trunk:[[-.548,.418,.001,.001],[-.434,.445,.151,.159],[-.319,.462,.228,.226],
  [-.159,.477,.224,.239],[.001,.477,.198,.211],[.191,.493,.215,.23],[.351,.536,.219,.225],
  [.452,.602,.177,.196],[.537,.689,.124,.153],[.583,.751,.001,.001]],
 headAt:[0,.762,.456],topY:.392,face:[[-.227,.017,.001,.001],[-.178,.054,.127,.141],
  [-.106,.054,.214,.197],[-.034,.046,.241,.205],[.056,.026,.228,.192],[.129,-.011,.2,.153],
  [.19,-.038,.169,.116],[.241,-.056,.129,.089],[.282,-.065,.104,.073],[.313,-.06,.001,.001]],
 eye:{y:.051,z:.144,ry:.048,rz:.045,col:0x936738,slant:.061,pupil:[.786,.813]},
 nose:{kind:'muzzle',z:.278,y:-.031,w:.073,h:.038,p:.06,col:[0x5c4c41,0x8b7369,0xa58876],
  pale:[0x847064,0xb29583],naris:0x46382f,tilt:.2},
 ear:{at:[.193,.032,-.097],form:[.084,.111,-.421,.806,.275,.25,.025],
  tint:[0x6e594e,0xa27870,0xb68b7c,0xaa8e7c,0x7e6a56],back:monkey},
 legs:{front:[.172,.457,.255,.223,.274,1,.084,.044],back:[.139,.417,-.33,.207,.257,-1,.114,.055],
  frontZ:.337,backZ:-.365,shin:[0x746656,0x9a806a,0x7a684f,0x695648],
  paw:{type:'paw',w:.068,len:.149,h:.06,col:pawDark},rearpaw:{type:'paw',w:.076,len:.118,h:.066,col:pawDark}},
 tail:{path:[[0,.506,-.434,.084],[.104,.394,-.628,.076],[.272,.335,-.772,.065],
  [.447,.37,-.896,.054],[.603,.469,-.916,.04],[.696,.635,-.787,.034],[.668,.777,-.631,.025],
  [.549,.826,-.539,.018],[.462,.78,-.526,.012],[.429,.693,-.551,.004]],coat:monkey,amp:.119,kick:.113},
 bodyPaint(c,f,x,y,z){c.lerp(f.setHex(0xb9a287),.74*(1-rise(y,.344,.493)));},
 facePaint(c,f,x,y,z){
  const heart=exp(-pow((abs(x)-.096)/.130,2)-pow((y-.053)/.201,2));
  c.lerp(f.setHex(0xd0a995),.92*heart*rise(z,.052,.175));
  c.lerp(f.setHex(0x74574a),.32*(1-rise(y,-.053,.019))*rise(z,.11,.229));
 },
 faceDetail(c,p,s){
  for(let j=0;j<12;j++){
   const h=j/11;
   c.bristle(p,c.V(.183+.027*sin(h*PI),.099-.188*h,.076-.114*h),c.V(.345,-.655,-.623).normalize(),
    c.V(.75,.02,.66).normalize(),.071+.058*sin(PI*h),.014,[0x897253,0xbb9d73],h);
  }
 },
 bodyDetail(c,b,h,t,legs){
  for(const l of legs){
   const o=l.paw,s=l.s;
   c.tube(o,pawDark,[[s*.046,.038,.023,.02],[s*.07,.038,.062,.025],
    [s*.075,.023,.087,.015],[s*.067,.011,.112,0]],.64,1,8,10);
  }
 },
 pose(t,p,w,a){return {head:.11*p*-sin(7*t),pitch:-.205*p,bodyZ:-.049*p,roll:.233*p,yaw:.379*p,ear:.14*p}},
 customFeet(l,s,t){return l.fore&&l.s===1?[0,s.q*(.285+.05*sin(11*t)),-.142*s.q]:[0,0,0]}
},quad);
})(window);
