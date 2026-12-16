import {
 sin,cos,tau,abs,max,sat,scale,add,mix,tint,curve,space,eye,wire,band,plume,jewel,
 along,ease,bell,sqrt,grad,ice,ruby,G,PI
} from './loom.mjs';
import {fire,glacier} from './scales.mjs';

const silver=[0x29234a,0x535e8b,0x8c94ca,0xd0d5f2,0xffffff];
const red=[0x351523,0x76132b,0xb1292b,0xda4837,0xf68740];
const bone=[0x60455a,0xaa7782,0xe1b5b1,0xf7ece1];
const shell=[0x473b69,0x8e88ba,0xbfc6e5,0xf2eeff];
const blueIris=[0x091534,0x104e99,0x19bbff,0xd5ffff],amber=[0x45091f,0xce2016,0xff8317,0xffff5f];
function skull(g,id,p,el,kid,main){
 const k=p.k,fireHead=el===1;
 const color=fireHead?fire:glacier,light=fireHead?bone:shell;
 const depth=kid?.69:.96;
 // 眉骨、口鼻和下巴沿同一纵剖面成形；鼻梁在额部向前探出，不再是圆球接平板。
 const profile=[
  [-84,.1,9,10],[-78,37,42,-30],[-60,63,64,-53],[-36,78,78,-68],
  [-5,82,84,-73],[18,75,92,-67],[34,61,113,-57],[47,49,139,-33],
  [58,37,145,1],[70,29,143,36],[78,23,126,65],[84,.2,104,103]
 ];
 const row=y=>{
  let i=0;
  while(i<profile.length-2&&y>profile[i+1][0])i++;
  const u=(y-profile[i][0])/(profile[i+1][0]-profile[i][0]);
  return curve(profile,(i+sat(u))/(profile.length-1));
 };
 function contour(x,y,f,d){
  const u=abs(x);
  const brow=(kid?3:7)*bell(u-42,y+9+.62*(u-42),29,12)-7*bell(u-40,y-9+.62*(u-42),23,14);
  const cheek=8*bell(u-54,y-27,19,17);
  const nose=bell(x,y-48,25,29);
  return (.5*(f+d)+.5*(f-d)*sqrt(max(.0002,1-(x/row(y)[1])**2))+(brow+cheek+6*nose))*depth;
 }
 const at=(x,y,z=0)=>{
  const [,r,f,d]=row(y);
  return p(x,y,contour(x,y,f,d)+z+.003*r);
 };
 const rows=kid||main?42:25,cols=kid||main?60:34;
 g.patch('Down',id,rows,cols,(u,v)=>{
  const [y,r,f,d]=curve(profile,u);
  const a=v*tau,x=sin(a)*r,b=cos(a);
  const z=b>0?contour(x,y,f,d):depth*(.5*(f+d)+b*.5*(f-d));
  const chin=ease(27,63,y+.12*abs(x))*ease(-.42,.51,b);
  let c=grad(color,.54+.168*b-.104*sin(y/31)+.071*ease(-.22,.706,b));
  c=tint(c,grad(light,.25+.67*ease(25,75,y)),chin);
  c=tint(c,fireHead?0x561228:0x151532,bell(abs(x)-42,y-8+.64*(abs(x)-42),29,19)*ease(-.1,.55,b));
  return [p(x,y,z),c,[sin(a),u]];
 });
 const index=id.slice(4);
 g.bone('lid'+index,id,at(0,kid?6:11));
 for(const s of [-1,1]){
  const mask=kid?{x:37,y:3,w:22.4,h:23.1,slope:-2.1}:{x:40,y:8,w:22.05,h:11.87,slope:-11.1};
  eye(g,'lid'+index,at,{side:s,...mask,palette:fireHead?amber:blueIris,
   round:kid?.536:.842,iris:kid?.929:.96,look:-.006,pupil:kid?.614:.481,unit:k,baby:kid});
  const brow=(x,y,z)=>at(s*x,y,z);
  for(let j=0;j<(kid||g.detail<1?1:3);j++){
   const h=j*8;
   const path=kid?[[25,-20,1],[44,-23,5],[62,-19,3]]:
    [[16,13-h,2],[36,-11-h,4],[55,-23-h,7],[73,-46-h,11],[81,-58-h,7]];
   const pal=fireHead?[0xb72b30,0xed4938,0xffac69]:[0x384581,0x5c82cc,0xc3eeff];
   plume(g,id,along(brow,path),(kid?4.6:8-j*.76)*k,pal,
    {guide:p.dir([s*.47,-.17,1]),n:12,m:7,bend:-.1,depth:.445});
  }
  const slit=at(15*s,54,1);
  g.oval('Ink',id,slit,scale([4.99,2.38,4],k),0x24152a,[.26,.24*s,-.43*s],6,9);
  wire(g,'Ink',id,t=>at(s*35*t,68-13*t*t+(kid?1:-1)*1.69*sin(t*PI),.77),
   t=>(kid?1.22:1.01)*k*(1-.51*t),0x45172d,15,5);
  // 侧面沿吻部向后延伸的唇线。
  wire(g,'Ink',id,t=>p(s*(35+15*t),55-8.6*t,(126-58*t)*depth),
   t=>k*1.04*(1-t*t),0x52253c,12,5);
 }
 const tip=at(0,68,0);
 g.bone('jaw'+index,id,tip);
 g.bone('maw'+index,id,at(0,67,5));
 g.oval('Ink','jaw'+index,at(0,69,1),[10*k,.55*k,1.1*k],0x361225,[.14,0,0],6,13);
 for(let i=0;i<(kid?1:3);i++){
  const y=-8-i*13.4,r=(kid?8.3:9.6)+i*2.25;
  const c=[at(0,y,.27),at(0,y-r*.81,1.9),at(0,y-r*1.93,2.1),at(0,y-r*3,-.17)];
  plume(g,id,c,r*k,gradients(el,i),{guide:p.dir([0,0,1]),depth:.238,n:8,m:8});
 }
 return at;
}
const gradients=(el,i)=>el?[0x912132,0xc63230,i%2?0xf3955b:0xfe623f]:[0x202c6a,0x3c5aab,i%2?0x8fc2eb:0x607fc8];

function horns(g,id,p,el,kid,main){
 const k=p.k;
 for(const s of [-1,1]){
  const local=(x,y,z)=>p(x*s,y,z);
  const path=kid?[[45,-41,18],[66,-71,13],[71,-100,-22],[54,-129,-35]]:
   [[38,-38,29],[52,-79,19],[69,-106,4],[54,-139,-13],[57,-175,-60]];
  const pal=el?[0x662334,0xc1622a,0xf1a540,0xffe6a3]:[0x203372,0x437ac1,0x88dafe,0xf6ffff];
  const horn=(pts,w)=>{
   const a=along(local,pts);
   g.tube('Gem',id,t=>curve(a,t),kid?13:19,10,(t,x,z)=>{
    const r=k*w*(1-t**1.374)*(.905+.064*sin(t*35))+.03;
    const c=grad(pal,.096+.851*t+.126*x+.134*z+.046*sin(t*25));
    return [r*x,r*z,c];
   },p.dir([0,0,1]));
   if(!kid&&w>14&&g.detail===1){
    const L=along(local,pts.map(([x,y,z],i)=>[x-w*.25*(1-i/pts.length),y,z+w*.85*(1-i/pts.length)]));
    wire(g,el?'Gold':'Gem',id,t=>curve(L,t),t=>k*(1-t)*1.49,pal[3],16,5);
   }
  };
  horn(path,kid?12:main?17:15);
  if(!kid)horn([[51,-71,12],[82,-84,-5],[91,-109,-27],[88,-133,-53]],10.4);
  if(kid){
   const swept=along(local,[[19,-36,62],[38,-62,56],[57,-73,36],[78,-79,15]]);
   plume(g,id,swept,10.6*k,el?red:silver,{guide:p.dir([s*.62,-.52,.62]),twist:.31*s,n:11,m:8});
  }
  if(!el&&kid){
   // 水系幼崽的小鳍耳。
   const edge=[[65,-8,0],[106,-31,-32],[142,-18,-41],[130,-4,-34],[144,26,-32],[116,19,-21],[96,35,-14],[76,21,-4]];
   const start=local(62,8,-3);
   g.patch('Scale',id,8,32,(t,v)=>{
    const Q=curve([...edge,edge[0]],v);
    const pt=mix(start,local(...Q),t);
    return [add(pt,scale(p.dir([0,0,1]),sin(t*PI)*k*10)),tint(0x224184,0x71b8ed,t),[2*v-1,t]];
   },s<0);
   wire(g,'Silk',id,t=>local(...curve(edge,t)),k*1.69,0xb5eaff,22,6);
  }
  if(main&&!kid&&g.stage==='ascend'){
   const line=along(local,[[32,62,132],[94,97,145],[152,107,117],[176,83,99],[158,71,97],[146,84,108]]);
   wire(g,'Gold',id,line,t=>k*(1.71-1.42*t),el?0xffbe88:0xe9d2c8,39,6);
  }
 }
}

function mane(g,id,p,el,kid,main){
 const k=p.k,high=g.stage==='ascend'&&main;
 const pal=el?red:silver;
 const dark=el?[0x2d0e25,0x65132d,0x8c1c2a,0xe74136]:[0x191733,0x312c5d,0x52579c,0x918fc6];
 const wind=el?[0x4a1025,0x8e1c2a,0xd53529,0xff8840]:[0x212144,0x464d8c,0x7183bf,0xe2ecff];
 const strand=(path,r,hue,dir,twist,detail=13)=>{
  const w=t=>k*r*max(.0001,sin(PI*t))**.807*(1.412-1.026*t);
  plume(g,id,along(p,path),w,hue,{guide:p.dir(dir),depth:.459,bend:-.135,twist,n:detail,m:high?10:8});
 };
 // 由额头分缝向两侧和脑后翻卷。外层大束承担轮廓，内层反向细束破除齐边。
 for(const s of [-1,1]){
  const fan=kid?.685:high?.912:.743;
  const local=(path)=>path.map(([x,y,z])=>[s*x,y,z]);
  const whorls=[
   [[31,-31,22],[55,-75,-7],[77,-104,-58],[84,-125,-113],[79,-151,-179]],
   [[37,-16,28],[78,-56,-19],[114,-66,-63],[133,-99,-109],[129,-116,-142]],
   [[42,-8,24],[90,-29,-14],[128,-31,-50],[166,-55,-86],[178,-85,-115]],
   [[34,10,37],[98,1,1],[142,1,-39],[163,-16,-79],[183,-20,-104]],
   [[42,16,30],[88,28,5],[122,22,-40],[161,38,-80],[179,72,-123]],
   [[44,21,24],[91,35,-8],[122,58,-32],[142,96,-74],[168,108,-134]],
   [[43,29,25],[81,49,-6],[98,81,-56],[99,135,-77],[119,169,-126]],
   [[31,34,26],[69,69,6],[66,108,-25],[83,138,-39],[79,191,-102]]
  ];
  for(const [i,pts] of whorls.entries()){
   if(kid&&i%2&&i!==1)continue;
   const shift=3.88*sin(i*1.78+s*2);
   const hair=pts.map(([x,y,z],j)=>[x*(fan+.17*(1-j/4)),y*(kid?.641:high?.974:.796)+j*shift,z*(fan+(kid?.051:.169))]);
   const dir=[s*.52,.06*(i-3),1];
   strand(local(hair),kid?17:high?35:28,i%2?dark:wind,dir,.32*s*(i%3-1),high?18:13);
   if(!kid&&(g.detail===1||i%2)){
    const small=hair.map(([x,y,z],j)=>[x-2.6*j,y+sin(i+4)*11-4*j,z+24+sin(i*4.92)*16]);
    strand(local(small),high?17:15,i%3?pal:dark,dir,s*.27);
    if(g.detail===1&&(high||i%2===0))strand(local(hair.map(([x,y,z],j)=>[x+8,y+12+j*1.4,z+14])),8,pal,dir,-s*.19,12);
   }
  }
  for(const [i,pts] of [
   [[38,23,61],[62,29,54],[98,16,46],[115,-12,9],[149,-25,-14]],
   [[33,39,62],[67,42,58],[112,33,25],[151,60,-4]],
   [[24,44,82],[57,53,56],[84,71,24],[120,106,12]],
   [[25,53,62],[56,73,58],[63,116,29],[90,146,-4]]
  ].entries()){
   if(kid&&i===3)continue;
   if(!kid&&!high&&i===3)continue;
   const c=pts.map(([x,y,z])=>[x*(kid?.813:fan),y*(kid?.526:high?.932:.808),z*(kid?.592:.826)]);
   strand(local(c),kid?14:high?17:15,i===0?wind:i===1?pal:el?bone:shell,[s*.493,.29,1],.13*s);
  }
  // 侧额轻挑的眉鳞。
  if(!kid)strand(local([[14,-5,75],[41,-24,67],[73,-57,35],[96,-74,-19],[101,-97,-43]]),13,wind,[s*.52,-.217,1],.176*s);
 }
 if(kid&&el){
  strand([[0,-45,42],[8,-87,27],[0,-118,20],[-11,-141,8],[9,-162,4]],16,red,[0,-.074,.96],.304,17);
  strand([[-19,-48,32],[-31,-93,17],[-17,-122,5],[14,-137,-10]],10,wind,[0,-.17,.82],.296,12);
 }
 for(let i=-2;i<=2;i++){
  const a=i/2,h=kid?101:130;
  strand([[a*27,-34,49],[a*41,-69,36],[a*61,-h*.68,-31],[a*72+22*sin(i*3),-h*(1.02-.27*abs(a)),-73],
   [a*71+17*cos(i*2.9),-h*(1.14-.35*abs(a)),kid?-57:-122]],kid?12:19,i%2?dark:pal,[0,-.55,.61],.24);
 }
 // 后脑的鬃毛顺颈后垂落，旋转时仍有分层。
 for(let i=-2;i<=2;i++){
  const x=i*(kid?22:34);
  strand([[x*.52,-36,-29],[x,1,-77],[x*1.28,57,-109],[x*1.49,(kid?104:157)-abs(i)*16,-86]],kid?22:30,dark,[0,0,-1],.17*i,11);
 }
}


function crown(g,id,p,at) {
 const k=p.k;
 const origin=at(0,-30,20),pin=space(origin,0,-.201,0,k);
 const loop=(pts,r)=>band(g,id,pts,k*r,G,p.dir([0,0,1]),22,7);
 for(const side of [-1,1]){
  const o=(x,y,z)=>pin(side*x,y,z);
  loop(along(o,[[4,17,1],[17,-4,0],[34,-16,-2],[45,-11,-5],[36,6,-3],[17,9,0]]),2.1);
  loop(along(o,[[12,3,2],[15,-14,0],[9,-32,-4],[0,-43,-9]]),1.79);
  loop(along(o,[[15,12,0],[26,9,-2],[36,15,-3],[30,22,-3]]),1.77);
  loop(along(o,[[6,24,1],[19,18,-2],[31,8,-3],[55,4,-17]]),1.47);
  plume(g,id,along(o,[[28,7,-4],[48,-1,-11],[59,-25,-22],[68,-32,-27]]),6.2*k,G,{material:'Gold',depth:.455,guide:[0,0,1]});
  jewel(g,id,space(o(29,-3,1),side*.17,0,.56*side,k),5.7,8.2,ice,true,.4,12);
 }
 jewel(g,id,pin,12.7,20.2,ice,true,.23,23);
 for(const y of [26,-30,34,-43])jewel(g,id,space(pin(0,y,1),0,0,0,k),2.48,4.63,G,true,.36,9);
}

export function sculptHead(g,i,position,yaw,tilt,roll,size,parent,main=false){
 const id='head'+i,el=i%2,kid=g.stage==='baby',p=space(position,yaw,tilt,roll,size);
 g.bone(id,parent,position);
 const at=skull(g,id,p,el,kid,main);
 horns(g,id,p,el,kid,main);
 mane(g,id,p,el,kid,main);
 if(g.stage==='ascend'&&main)crown(g,id,p,at);
 if(!kid&&el===0&&!main)jewel(g,id,space(at(0,-28,3),yaw,tilt,roll,size),5,8,ice,false,.12,12);
 if(!kid&&el===1)jewel(g,id,space(at(0,-24,3),yaw,tilt,roll,size),4.8,6,ruby,false,.18,12);
}
