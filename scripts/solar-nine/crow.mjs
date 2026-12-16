import {
 PI,tau,abs,max,min,sin,cos,sqrt,ease,bell,lerp,scale,add,mix,tint,pow,curve,space,grad,wire,ring,jewel,
 along,plume,band,fwd,chainLine,eye,Creature,G
} from './loom.mjs';

const violet=[0x170e20,0x21162f,0x352747,0x594265];
const mantle=[0x1b1127,0x241733,0x392946,0x665370];
const gold=[0x69312a,0xb85d2e,0xe49d48,0xffdf8d];
const CROWN=[0x230f26,0x4d162d,0x7d1928,0xdb4424,0xff9941,0xffe599];
const forms={
 ascend:{cx:627,floor:1150,size:1254,head:[677,465,170],hs:1.044,yaw:.699,roll:.029,
  body:[661,702,35],r:[170,207,173],sun:[657,419,-193,264],feet:[[489,884,19,454,961,43],[628,919,93,642,1043,119],[754,881,17,801,957,61]]},
 adult:{cx:1012,floor:930,size:995,head:[1023,333,116],hs:.862,yaw:.658,roll:.013,
  body:[1027,568,21],r:[147,185,158],sun:[1017,289,-169,174],feet:[[924,710,2,874,843,39],[1005,739,78,1005,886,122],[1105,713,3,1152,844,37]]},
 baby:{cx:304,floor:922,size:688,head:[293,539,76],hs:1.087,yaw:.382,roll:-.211,
  body:[301,690,9],r:[139,143,125],sun:[306,443,-133,95],feet:[[244,806,-12,217,871,32],[308,821,48,310,891,86],[370,805,-7,398,872,28]]}
};

function face(g,f) {
 const {head,hs:k,yaw,roll}=f,kid=g.stage==='baby',high=g.stage==='ascend';
 const o=space(head,yaw,g.stage==='baby'?.128:.026,roll,k);
 const radius=kid?[138,118,136]:[133,111,150];
 const [rx,ry,rz]=radius;
 g.bone('skull','breast',head);
 function bulge(x,y){
  const h=abs(x);
  return 7*bell(h-82,y-31,35,32)+8*bell(x,y+5,28,40)-8*bell(h-67,y-13,33,19);
 }
 function skin(x,y,z=0){
  const d=rz*sqrt(max(.001,1-(x/rx)**2-(y/ry)**2));
  return o(x,y,d+bulge(x,y)+z);
 }
 g.patch('Down','skull',49,80,(t,v)=>{
  const a=v*tau,b=(t-.5)*PI,r=max(.0003,cos(b));
  const x=rx*sin(a)*r,y=ry*sin(b),s=cos(a);
  const p=o(x,y,rz*r*s+bulge(x,y)*ease(0,.35,s));
  let c=tint(0x191128,0x382841,.59-.37*sin(b));
  c=tint(c,0x120f21,bell(abs(x)-68,y-19,50,23)*ease(.05,.55,s));
  c=tint(c,0x856184,.27*bell(abs(x)-88,y-48,46,22)*ease(.1,.55,s));
  if(kid)c=tint(c,0xe38763,.88*bell(abs(x)-98,y-41,15,7)*ease(.12,.45,s));
  return [p,c,[sin(a),t]];
 });
 for(const s of [-1,1]){
  const id=s<0?'eyeL':'eyeR';
  const x=kid?61:67,y=kid?16:16;
  g.bone(id,'skull',skin(s*x,y,6));
  eye(g,id,skin,{side:s,x,y,w:kid?35:34.8,h:kid?38:20.9,slope:kid?-1.5:-7.9,
   round:kid?.511:.69,palette:kid?[0x4c1021,0x83231a,0xed6917,0xffba39]:[0x58132c,0xb41921,0xf4501a,0xffcd41],iris:kid?.846:.952,
   pupil:kid?.617:.601,look:kid?-.069:-.047,unit:k,baby:kid});
  const brow=(x,y,d)=>skin(s*x,y,d);
  plume(g,'skull',along(brow,[[29,kid?-23:-8,2],[57,kid?-31:-16,6],[84,kid?-27:-20,10],[112,kid?-21:-23,12],[131,kid?-36:-46,17]]),
   kid?6.24:7.34*k,G,{guide:o.dir([s*.57,-.2,.82]),depth:.445,n:20,m:9,twist:.122,material:'Gold'});
  if(kid){
   const blush=skin(s*87,55,2.7);
   g.oval('Down','skull',blush,[13*k,6.2*k,3.8*k],0xff916d,[-.27,yaw+s*.67,roll],10,18);
  }
  if(!kid){
   plume(g,'skull',along(brow,[[53,-10,1],[83,-16,3],[105,-17,10],[120,-24,11]]),
    3.78*k,gold,{guide:o.dir([s*.66,-.2,.82]),depth:.46,n:15,m:8,material:'Gold'});
   for(let j=0;j<2;j++)plume(g,'skull',along(brow,[[84,-1+j*2,3],[103,-3+j*2,7],[120,-18+j*6,7]]),3.7*k,
    [0x170d1b,0x110d1d],{guide:o.dir([s*.65,0,.7]),depth:.56,n:10,m:6});
  }
  for(let j=0;j<7;j++){
   const h=-3+j*13,dx=kid?13+13*sin(3.84*j):22+13*sin(j*2.7);
   plume(g,'skull',along(o,[[s*86,h,83],[s*120,h+5,59],[s*(121+dx),h+14+9*sin(j*6.96),13],[s*(121+dx+j*2.6),h-9+8*sin(j*8.2),-28-j*4]]),
    (kid?14:18)*k,[0x20172d,0x392946,0x574467],{guide:o.dir([s*.87,0,.44]),bend:-.09,depth:.39});
  }
 }
 // 弯喙由上下两片组成，沿喙缘的金线跟着张嘴，避免画成贴在脸上的三角形。
 const d=kid?120:127,len=kid?75:112,width=kid?32:42;
 const top=kid?33:38;
 g.bone('jaw','skull',o(0,43,d));
 const beak=(u,lateral,up,lower=false)=>{
  const w=width*max(.0001,1-u**(kid?2.16:1.48))**(kid?.69:.87);
  const h=top*(.67+.55*sin(PI*(u+.045)))*(1-u**2.5);
  const lip=(kid?52:46)+(kid?7:35)*u**2.53+6*pow(u,.66);
  return o(lateral*w,lip-h*up*(lower?-.327:1),d+len*u);
 };
 for(const lower of [false,true]){
  const bone=lower?'jaw':'skull';
  g.patch(lower?'Bill':'Beak',bone,30,27,(t,v)=>{
   const a=tau*v,x=sin(a),b=cos(a);
   const p=beak(t*(lower?.888:1),x,b>0?b:.055*b,lower);
   const c=kid?tint(0x77331c,0xffce4c,.264+.16*t+.571*b-(lower?.252:0)):tint(0x0d0915,0x4a3543,.482*b+.22*t-(lower?.383:0));
   return [p,c];
  },lower);
 }
 for(const s of [-1,1]){
  wire(g,'Gold','skull',t=>beak(t*.99,s,.035),t=>k*(.43+.99*sin(PI*t)),kid?0xffbe40:0xdc8435,30,6);
  wire(g,'Gold','skull',t=>beak(.282+.713*t,.0,.996),t=>k*.82*ease(.24,.93,t),0xe49543,23,5);
  const hole=beak(.264,s*.696,.747);
  g.oval('Ink','skull',hole,[3.57*k,2.77*k,9*k],0x140b1c,[.22,.31*s+yaw,.22],7,13);
 }
 g.bone('mouth','skull',beak(.989,0,.0));
 g.bone('browPin','skull',skin(0,-39,5));
 const fcenter=skin(0,kid?-37:-40,10);
 const pin=space(fcenter,yaw,-.219,roll,k);
 jewel(g,'browPin',pin,kid?8.5:17,kid?8.75:17.2,[0x631533,0x940d17,0xd4272e,0xffb76a],true,.028,20);
 for(let i=0;i<12;i++){
  const a=tau*i/12;
  if(kid&&i%3)continue;
  const r=kid?10:20;
  plume(g,'browPin',t=>pin(sin(a)*(r+t*(i%3?6:11)),-cos(a)*(r+t*(i%3?6:11)),0),
   k*(kid?1.47:2.85),G,{guide:pin.dir([0,0,1]),depth:.64,n:8,m:6,material:'Gold'});
 }
 // 冠羽与脸颊相接处的绒锋。不同长度的小束朝后梳，避免额头变成整块球面。
 for(let i=0;i<22;i++){
  const a=(i+.28)*tau/22,r=sin(a),z=cos(a);
  const c=[o(r*54,-81,z*61),o(r*92,-83,z*88-3),
   o(r*111,-60,z*119-17),o(r*109,-49+8*sin(i*7.1),z*114-46)];
  const dir=o.dir([r*.68,-.68,z*.68]);
  plume(g,'skull',c,(kid?14:13)*k,[0x211329,0x382746,0x4b3550],{guide:dir,n:11,m:8,depth:.361,twist:.18});
 }
 for(const s of [-1,1])for(let i=0;i<8;i++){
  const h=-23+i*14;
  const c=along(o,[[s*72,h,89],[s*101,h+7,80],[s*123,h+10,47],[s*(143+8*sin(i*2.35)),h+i*.4-8*sin(i*7.54),-2]]);
  plume(g,'skull',c,(kid?9:11.327)*k,[0x1e1528,0x31203a,0x463859],{guide:o.dir([s*.64,.21,.76]),depth:.366,n:11,m:8,twist:-.14});
 }

 // 冠羽的中心线按三阶分别描出，风摆绕羽根旋转。
 const z=head[2];
 const crests=kid?[
  [[270,468,68],[251,431,48],[210,426,32],[162,446,1],[145,485,-11]],
  [[293,467,66],[287,408,46],[253,374,21],[220,365,-6],[194,386,-23]],
  [[302,468,51],[311,433,24],[304,399,7]],
  [[277,447,52],[261,413,37],[218,400,-8],[190,415,-31]]]:high?[
  [[714,392,45],[656,326,23],[588,299,2],[517,310,-18],[495,341,-32]],
  [[718,393,56],[702,312,51],[645,243,24],[567,218,-7],[535,237,-37],[534,264,-58]],
  [[712,396,22],[739,345,30],[742,306,4],[720,268,-20]],
  [[674,390,13],[629,354,-12],[564,357,-25],[539,387,-44]]]:[
  [[1057,271,48],[999,218,37],[952,207,23],[897,226,5],[874,272,-29]],
  [[1063,269,48],[1039,204,36],[987,157,24],[927,148,4],[901,159,-9],[896,181,-32]],
  [[1046,269,41],[1007,244,26],[955,260,-10],[916,316,-39]],
  [[1065,269,30],[1084,226,27],[1065,178,4]]];
 g.bone('crest','skull',add(crests[0][0],[0,0,z]));
 for(let i=0;i<crests.length;i++){
  const path=crests[i].map(([x,y,d],j)=>[x,y+(j?0:8),d+z-j*j*3.1]);
  const w=(kid?[14,17,8,12]:[22,29,18,15])[i]*k;
  plume(g,'crest',path,w,CROWN,{depth:.53,twist:i%2?.422:-.37,n:24,m:16,bend:-.106});
  for(const s of [-1,1]){
   const edge=path.map(([x,y,z],j)=>[x+w*s*.34*(1-j/path.length)+s*6*sin(3.21*j),y+6*s,z+w*.127]);
   plume(g,'crest',edge,w*.44,CROWN,{depth:.44,n:21,m:10});
  }
 }
}

function torso(g,f){
 const [x,y,z]=f.body,[rx,ry,rz]=f.r,kid=g.stage==='baby';
 g.bone('breast','base',f.body);
 g.bone('hand','breast',[x+rx*.817,y,z+rz*.42]);
 g.oval('Down','breast',f.body,[rx*.977,ry*1.044,rz],(u,v)=>tint(0x36253d,0x181123,.5+v*.49),[],32,52,
  (a,b,c)=>[a*(1-.18*b),b,c*(1-.13*b)]);
 const rows=kid?5:7;
 for(let j=rows-1;j>=0;j--){
  const t=(j+.21)/rows,v=-.901+1.79*t,n=Math.ceil((kid?12:19)*(.847+.295*sin(t*PI)));
  const tilt=j%2?.45:0;
  for(let i=0;i<n;i++){
   const a=tau*(i+tilt)/n+(kid?.061:.136);
   const radial=[sin(a),0,cos(a)];
   const length=(.396+.228*g.rand())*(kid?.94:1.046);
   const amber=((abs(sin(a-.13))<.437+(g.rand()-.5)*.086&&cos(a)>.8&&j>=rows-3)||
    (j===rows-1&&cos(a)>.911));
   const pal=amber?[0x2d1b2c,0x73402d,0xb86e37,0xf5c079]:j<3?mantle:violet;
   const path=u=>{
    const d=v+u*length,r=sqrt(max(.113,1-(min(.987,d*.86))**2))*(1-.122*d);
    const reach=.978*r+.081*sin(PI*u)+.085*u+.035*u**3;
    const theta=a+.081*u+.058*sin(2.38*i+1.872*j)*u;
    return [x+rx*sin(theta)*reach,y+ry*min(1.1,d-.104*ease(.844,1.235,d)),z+rz*cos(theta)*reach];
   };
   plume(g,'breast',path,rx*(kid?.398:.253)*(1-.17*t),pal,
    {guide:radial,depth:.423,bend:-.095,n:14,m:10,twist:.187,taper:1.184});
  }
 }
 const [hx,hy,hz]=f.head,k=f.hs;
 // 颊边的羽领向前包住头部下缘，后枕到背脊也有同样的羽流。
 for(let j=1;j>=0;j--)for(let i=0;i<18;i++){
  const a=(i+j*.49)*tau/18,r=[sin(a),0,cos(a)],sz=kid?.66:1;
  const length=(j===0?94:126)*sz*(.792+g.rand()*.29);
  const yy=hy+(49+j*36)*k;
  const pts=Array.from({length:5},(_,m)=>{
   const u=m/4,d=(99+22*sin(u*PI)+u*65*sz)*k;
   const depth=(92+23*sin(u*PI)+25*u*sz)*k;
   const sweep=a+.193*u+.083*cos(i*8)*u;
   return [hx+d*sin(sweep),yy+k*length*u*(.858+.15*cos(a)),hz+depth*cos(sweep)-u*length*.601];
  });
  plume(g,'skull',pts,(kid?23:33)*k,mantle,{guide:r,depth:.351,n:15,m:10,bend:-.14,taper:.987});
 }
}


const flight=[
 [515,52,381,74,296,204,296,363,39],[366,29,260,134,212,344,239,449,45],
 [283,82,202,171,147,345,216,481,54],[202,98,149,206,117,356,204,506,55],
 [128,151,98,273,95,419,209,552,57],[68,241,61,375,109,490,229,596,57],
 [36,337,69,469,154,575,271,638,51],[51,465,99,567,185,656,302,664,52],
 [84,579,175,657,244,727,349,698,47],[150,680,246,714,332,771,411,716,42],
 [274,745,329,787,393,794,472,725,38],[343,791,421,827,482,781,512,708,34]
];
const nibs=[
 [313,201],[253,224],[213,274],[170,306],[147,363],[136,432],[158,494],[179,552],[219,610],[268,646],[313,700],[364,743],[421,761]
];
function wings(g,f){
 const kid=g.stage==='baby',high=g.stage==='ascend';
 for(const side of [-1,1]){
  const key=side<0?'L':'R',root='shoulder'+key;
  const outer='flight'+key;
  const [cx,cy]=f.body;
  const ox=kid?94:high?130:122;
  g.bone(root,'breast',[cx+side*ox,cy-(kid?59:high?92:71),-15]);
  g.bone(outer,root,[cx+side*(kid?144:high?308:237),cy-(kid?21:high?163:138),-49]);
  if(kid){
   const local=space([cx+side*113,642,26],side*.19,.01,0,1);
   g.oval('Down',root,local(0,39,0),[54,71,71],0x28182e,[.21,0,-side*.27],20,28);
   for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    const x=(i-2)*17,b=34-j*26+6*sin(8.27*i+2*j),t=(i-2)*.5;
    const c=along(local,[[side*x*.5,b-21,10],[side*x,b+14,63],[side*(x+9),b+52,75],[side*(x+21+8*t),b+69-19*t,53]]);
    plume(g,j?root:outer,c,j===2?18:22,j?mantle:[0x1e132a,0x31233f,0x61283b,0xbb5935],{n:13,m:10});
   }
   continue;
  }
  if(high){
   const flip=(X,Y,Z)=>[side>0?1259-X+25*ease(289,561,X):X,Y+(side>0?19-32*ease(376,760,Y):0),Z];
   const start=flip(511,640,-13);
   // 翼臂从肩胛弯向腕，最外层的飞羽沿受力方向扇开。
   const arm=along(flip,[[509,613,-33],[377,585,-56],[287,479,-102],[250,363,-104]]);
   g.tube('Down',root,u=>curve(arm,u),22,14,(u,x,z)=>[x*(49+23*sin(PI*u)),z*51,0x261731]);
   for(let i=flight.length-1;i>=0;i--){
    const [ex,ey,kx,ky,mx,my,bx,by,r]=flight[i],d=-151+5*i;
    const bone=i<7?outer:root;
    const curl=side===1?cos(i*.47)*11:0;
    const c=[mix(start,flip(bx,by,d),.7),flip(bx,by,d),flip(mx,my,d+26),flip(kx,ky+curl,d+72+31*sin(i*.735)),flip(ex,ey,d+111+48*sin(i*.68))];
    const colors=(u,x)=>{
     const l=ease(.384+.026*(i%3)+.036*i,.967,u+.062*x*side);
     const ink=tint(0x291937,0x392239,u);
     const col=tint(ink,i<6?0xa82b25:0x692132,l);
     return tint(col,0xffba57,ease(.803,.993,u+.083*abs(x))*(i<6?1:i<8?.543:.191));
    };
    plume(g,bone,c,r,colors,{depth:.375,bend:-.135,twist:.28*side,n:30,m:16,accent:i<6?0xf57b30:0x6b2b42,taper:1.04});
    for(let j=0;j<2;j++){
     const off=side*(j?1:-1)*r*.419;
     const path=c.map(([x,y,z],i)=>[x+off*(1-i*.185)+i*1.17,y+(12-i*2.48)*(j?1:-1)+i*1.19,z+10]);
     plume(g,bone,path,r*.264,colors,{n:17,m:8,depth:.288,twist:side*.39});
    }
   }
   for(let j=0;j<3;j++)for(let i=nibs.length-1;i>=0;i--){
    const [x,y]=nibs[i],h=i/nibs.length,t=-.057+j*.163;
    const end=flip(lerp(x,485,t)+sin(i*4.44+j)*13,lerp(y,595,t)+cos(7.87*i+j)*22,-4+j*31);
    const begin=flip(478-h*13+j*23,604+h*74,-21+j*19);
    const ctrl=mix(begin,end,.537);
    ctrl[0]+=side*(19+51*sin(h*PI));ctrl[1]+=44-44*h;ctrl[2]+=24;
    const pal=j===0?[0x211430,0x271934,0x342241,0x64323b]:[0x1e1126,0x251833,0x342346,0x4a3651];
    plume(g,i<5&&j===0?outer:root,[begin,mix(begin,ctrl,.44),ctrl,end],(63-j*6)*(1-h*.25),
     pal,{n:20-j*2,m:12,depth:.412,bend:-.19,twist:side*.211,taper:1.04});
   }
   for(let j=0;j<6;j++){
    const v=j/5;
    const c=along(flip,[[555,657+v*54,97],[471,610+v*79,110],[419-51*v,573+v*102,126],[334-35*v,452+v*276+cos(21*v)*9,94]]);
    plume(g,root,c,24+sin(v*PI)*10,v<.785?[0x301427,0x512321,0x9e5429,0xecac5b]:violet,
     {depth:.536,n:19,m:11,twist:.213*side});
   }
  }else{
   // 成年金乌的肩、腕、长飞羽三段分开。每根主羽都沿独立轨迹扫出，不做等长锯齿。
   const local=(u,y,z)=>[cx+side*u,y+(side>0?24:-14)+((side>0)?8:-12)*ease(290,472,u),z];
   const base=along(local,[[77,509,-10],[178,456,-46],[227,388,-74],[262,393,-81]]);
   g.tube('Down',root,u=>curve(base,u),24,14,(u,x,z)=>[x*(58+9*sin(PI*u)),z*63,0x23172f]);
   // 长翎由外向内成弧展开，外侧向下回钩，靠近肩膀逐渐缩短。
   const spread=[
    [257,379,344,403,424,493,458,538,483,588,47],
    [264,386,356,425,441,523,484,602,508,674,49],
    [262,399,352,442,435,559,477,674,465,758,49],
    [249,411,327,464,405,573,429,647,434,732,53],
    [243,424,303,479,374,598,383,659,401,706,56],
    [218,445,272,498,326,588,339,639,358,683,54],
    [206,463,251,519,290,592,301,626,320,658,47],
    [186,474,217,517,250,577,263,622,274,654,44],
    [165,482,190,527,214,566,229,598,239,639,43],
    [149,482,167,532,195,580,196,621,211,658,36],
    [119,484,147,545,159,587,161,620,188,657,37]
   ];
   for(let i=spread.length-1;i>=0;i--){
    const [a,b,u,v,h,l,d,e,q,r,w]=spread[i],z=-91+6*i;
    const c=along(local,[[119,512,-27],[a,b,z],[u,v,z+7],[h,l,z+43],[d,e,z+55],[q,r,z+72-13*sin(i*3)]]);
    const ink=i<4?[0x211326,0x28152e,0x371632,0x741629,0xcd2c20,0xffba39]:[0x1e132c,0x25142f,0x2a1427,0x50162b,0xb32c29];
    plume(g,i<5?outer:root,c,w,(t,x)=>grad(ink,.031+(.813-.011*i)*t+.161*abs(x)**2),{
     twist:.154*side,n:31,m:14,depth:.398,bend:-.115,taper:.917,accent:i<5?0xdf6326:0x6d2636});
   }
   for(let j=0;j<3;j++)for(let i=0;i<10;i++){
    const a=i/9,d=11*sin(15.6*i+side+j),r=43-j*5,z=4+31*j-19*a;
    const edge=446-237*a-j*(18+22*cos(a*PI)),end=515+138*a+23*sin(PI*a)-j*41+12*sin(i*2.355);
    const c=along(local,[[97,501+a*25,22+j*18],[171-a*22,459+a*55,22+j*17],[239-105*a,389+118*a+d,23+j*19],
      [298-134*a-j*11,393+162*a+d,z+19],[edge-38, lerp(398+162*a,end,.47),z+31],[edge,end,z+13]]);
    const pal=j===2&&i<3?[0x241427,0x331933,0x523043,0xba5a31]:i<3&&j===1?[0x281631,0x521c39,0xae3837]:violet;
    plume(g,i<3&&j===0?outer:root,c,r,pal,{n:22,m:12,depth:.428,twist:.135*side,bend:-.16,taper:.947});
   }
   // 腕部的金边和金色小覆羽沿不同方向生长。
   for(let i=0;i<6;i++){
    const t=i/5;
    const path=along(local,[[182,438,75],[209+t*13,380+t*17,91],[264+t*8,355+27*t,109],[317+t*19,373+64*t,118],[349+t*54,392+t*154,104]]);
    plume(g,root,path,14.7+i*.89,[0x25162c,0x2f1e35,0x573039,0xb76a34,0xffd079],{n:25,m:12,depth:.426,twist:.113*side});
   }
   for(let i=0;i<6;i++){
    const h=i/5,w=26+4*sin(PI*h);
    const c=along(local,[[108,524+39*h,119],[149,508+47*h,131],[205+5*h,469+85*h,139],[226+43*h,409+164*h,115]]);
    plume(g,root,c,w,i<5?[0x301924,0x5c2522,0xa05e2a,0xe8a34c]:violet,
     {depth:.387,n:22,m:12,bend:-.074,twist:.166*side});
   }
  }
 }
}
function tails(g,f){
 const high=g.stage==='ascend',kid=g.stage==='baby';
 const [x,y]=f.body;
 const ends=high?[[90,912],[184,1093],[313,989],[389,1046],[454,975],[226,885],[531,982]]:
  kid?[[186,799],[240,829],[340,828],[379,808]]:[[586,797],[654,881],[714,836],[792,820],[671,749]];
 for(let j=0;j<ends.length;j++){
  const id='tail'+j,[u,v]=ends[j],b=[x-(kid?14:98),y+39,-106];
  g.bone(id,'breast',b);
  const c=[b,[x*.79+u*.21,y+98,-193],[lerp(x,u,.546),lerp(y,v,.35)+(kid?37:39),-246-j*12],
   [lerp(x,u,.849),v-(kid?6:105),-237+j*22],[u,v,-184+j*16]];
  const r=(kid?27:high?107:85)*(j<2?1:.715);
  if(kid)for(const p of c)p[2]*=.48;
  const p=(t,a)=>{
   const u=grad([0x21172c,0x241733,0x2c1a32,0x421933,0x992038,0xff8939],.933*t+.061*abs(a));
   const strip=t-.072*a+.041*sin(a*4.8);
   const vein=ease(.688,.749,strip)*ease(.863,.801,strip)*ease(.999,.361,abs(a));
   const plumeEdge=ease(.691,.769,t-.159*a)*ease(.935,.88,t-.083*a)*ease(.794,.394,abs(a+.392));
   return tint(u,0xffb452,max(vein,plumeEdge)*(j<2?1:.063));
  };
  plume(g,id,c,r,p,{n:32,m:18,depth:.47,bend:-.125,twist:.051,taper:.926});
 }
}


function down(g,f){
 const {head,hs:k,yaw,roll}=f,small=g.stage==='baby',large=g.stage==='ascend';
 const o=space(head,yaw,g.stage==='baby'?.128:.026,roll,k);
 const [x,y,z]=f.body,[rx,ry,rz]=f.r;
 // 眼后至耳侧分出数束较细的绒羽，外层先往后梳，再向上翻出毛尖。
 for(const s of [-1,1]){
  const local=(u,h,d)=>o(u*s,h,d);
  for(let i=0;i<14;i++){
   const h=-71+11.39*i+11*cos(16.43*i),bend=11+19*sin(i*.874+s*1.03),reach=109+(small?21:18)+sin(i*17.24)*13;
   const path=along(local,[[76,h,34],[107,h-1,39],[128,h+9+7*cos(i*4.12),26],[reach,h+8,-10],[reach+16,h-bend+9,-25]]);
   const pal=[0x1c1229,0x2d1f39,0x443253,0x744759];
   plume(g,'skull',path,(small?12:9.6)*k,pal,{n:11,m:8,depth:.511,twist:.49*s,guide:o.dir([.7*s,0,.81])});
   if(g.detail===1){
    const l=path.map(([px,py,pz],n)=>[px+1.55*n*s,py-5+2*cos(i*7.9),pz+4]);
    plume(g,'skull',l,2.4*k,pal,{n:11,m:6,depth:.54});
   }
  }
  for(let i=0;i<12;i++){
   const j=i/11,yy=13+53*j,r=86+19*(1-j),lift=17*max(0,sin(i*3.804));
   const path=along(local,[[74,yy,77],[r+20,yy+14,59],[125+8*cos(i*3),yy+17,28],[140+lift,yy+6-lift*.561,-11]]);
   plume(g,'skull',path,(8+7*j)*k,[0x23152c,0x30213c,0x493151,0x6a425c],
    {n:12,m:7,depth:.64,twist:s*.07,guide:o.dir([.54*s,.07,.83])});
  }
 }
 for(let i=0;i<(small?33:26);i++){
  const t=(i+1)/(small?34:27),theta=PI*(.02+.951*t);
  const a=sin(theta),b=cos(theta),l=small?29:19;
  const r=sin(i*17.84);
  const line=along(o,[[b*90,-64*a,44],[b*111,-93*a,57],
   [b*123-4,-105*a,38],[b*(137+l*.43)-11,-116*a-l*.331-9*r,-1],
   [b*141-l,-106*a-l*.36-r*10,-46]]);
  plume(g,'skull',line,(small?9:7)*k,[0x24172f,0x332139,0x493352,0x8c596b],
   {depth:.572,guide:o.dir([.251*b,-.45*a,1]),twist:.272,n:13,m:7});
 }
 // 胸前两层小绒羽在深色覆羽之上。用纵向错落的轮廓打破整齐的行列。
 const n=small?11:15;
 for(let j=0;j<3;j++)for(let i=0;i<n;i++){
  const a=(i/(n-1)-.5)*2.784+.094*(j%2),v=.083+j*.393+.11*sin(i*7.78);
  const h=ry*(v-.495);
  const t=cos(a),u=sin(a);
  const shoulder=small?.921:.932;
  const root=[x+u*rx*.84,y+h,z+t*rz*.941];
  const endY=y+h+ry*(.528+.123*sin(i*28.44));
  const b=.949+.132*cos(v*PI*.58)-.19*ease(.41,1,v);
  const tip=[x+u*rx*b*shoulder,endY,z+rz*b*t];
  const middle=[x+u*rx*(b-.042),lerp(root[1],endY,.57),z+rz*t*(b+.069)];
  const fire=abs(a-.112)<(j===1?.249:.384)&&j>=1;
  const pal=fire?[0x321427,0x804729,0xc57830,0xf6bd6d]:[0x1d152b,0x261834,0x372642,0x5c4261];
  plume(g,'breast',[root,middle,tip],(small?22:large?25:22),pal,
   {depth:.407,n:13,m:8,guide:[u,0,t],twist:.18,soft:true});
 }
}


// 颈侧、翅根、前胸各自有短绒，在光照变化时仍能从交叠的边缘读出体积。
function softness(g,f){
 const kid=g.stage==='baby',high=g.stage==='ascend';
 const {head,hs:k,yaw,roll}=f;
 const o=space(head,yaw,kid?.128:.026,roll,k);
 const [x,y,z]=f.body,[rx,ry,rz]=f.r;
 const small=g.detail<1;
 // 贴着面颊向后生长，眼下几层短羽逐渐过渡到较长的羽领。
 for(const s of [-1,1]){
  const local=(u,h,d)=>o(u*s,h,d);
  for(let i=0;i<7;i++){
   const t=i/6,h=-18+70*t+8*sin(11.7*i),q=11*sin(i*3.449+s);
   const p=along(local,[[59,h+21,69],[82,h+31,87-t*26],[109,h+42,66-t*25],[126+q,h+37+12*cos(i*2.7),31],[134+q+19*t,h+21-q,2]]);
   plume(g,'skull',p,(14+9*t)*k,[0x201329,0x23162e,0x372540,0x65415b],{depth:.395,guide:o.dir([s*.62,.1,.76]),twist:.351*s,n:13,m:8});
   if(!small)plume(g,'skull',p.map(([u,v,d],j)=>[u+j*s*1.6,v+7,d+3]),(3.21+4*t)*k,
    [0x261834,0x443146,0x705065],{depth:.52,n:10,m:6,guide:o.dir([s*.71,.1,.7])});
  }
  for(let i=0;i<(small?6:11);i++){
   const t=i/(small?5:10),a=.12+.83*t;
   const point=(b,h,v)=>[x+rx*s*b,y+h*ry,z+v*rz];
   const offset=.143*cos(8.323*i);
   const c=along(point,[[.42+.37*t,-.541+offset,.458],[.54+.34*t,-.415+offset,.662],[.656+.319*t,-.126+offset,.73-.267*t],[.857+.36*t,.055+offset+.093*sin(i*4.4),.524-.34*t]]);
   const pal=[0x160d22,0x2a1a39,0x3e2d4d,0x59415f];
   plume(g,'breast',c,rx*(.173-.031*a),pal,{depth:.47,n:14,m:9,twist:.442*s,guide:[s*t*.616,.287,.837]});
  }
 }
 // 琥珀色的胸口呈尖心，羽尖从暗紫底羽里卷起。每束带两到三片错位的小羽。
 for(let j=2;j>=0;j--){
  const count=[5,4,3][j];
  for(let i=0;i<count;i++){
   const a=(i-(count-1)*.5)*.212,inner=abs(a)<.135;
   const h=(kid?-.106:-.032)+j*.236+abs(a)*.038+.037*sin(i*9.1);
   const d=(kid?.444:.462)-abs(a)*.239+.071*sin(i*9.45+j*2.1);
   const path=t=>{
    const v=h+t*d;
    const r=1.089-.312*v*v+.137*sin(t*PI)+.061*t;
    const ang=a+.124*sin(i*2+j)*t*t-.057*j+.186;
    return [x+rx*r*sin(ang),y+ry*v,z+rz*r*cos(ang)];
   };
   const palette=j===0?[0x21142b,0x3c2b43,0x543656,0x85626e]:
    j===2?[0x372139,0x744330,0xb06833,0xe39c4f]:[0x291734,0x7d442f,0xcb7839,0xffcb76];
   const r=(kid?24:29)+4*Number(inner);
   plume(g,'breast',path,r,palette,{depth:.432,n:16,m:10,bend:-.104,guide:[a,0,1],twist:.176});
   if(!small)for(const side of [-1,1]){
    const tpath=t=>{const [u,v,w]=path(t*.867);return [u+side*r*(.23+.46*t),v+4,w-2];};
    plume(g,'breast',tpath,r*.41,palette,{depth:.58,n:12,m:7,bend:-.104,guide:[a,0,1]});
   }
  }
 }
 // 覆盖羽冠底部与颈前的接缝。喙下保持短绒，侧边更长。
 const n=kid?13:15;
 for(let j=1;j>=0;j--)for(let i=0;i<n;i++){
  const a=(i/(n-1)-.5)*2.617+j*.08,b=abs(a),fluff=sin(i*7.82)*9;
  const h=65+47*j+fluff,depth=kid?79:92;
  const d=(kid?62:87)+22*j+18*sin(i*3.46);
  const pts=Array.from({length:5},(_,m)=>{
   const u=m/4;
   const r=(92+u*(kid?25:47)+25*sin(PI*u))*k;
   const sweep=a+.151*u+.112*sin(i*8)*u;
   return [head[0]+sin(sweep)*r,head[1]+(h+d*u-11*b)*k,head[2]+(depth+17*sin(u*PI)+8*u)*k*cos(sweep)-d*u*(kid?.52:.497)];
  });
  const col=[0x170e22,0x25172e,0x392745,0x674e71];
  plume(g,'skull',pts,(kid?17:20)*k,col,{n:14,m:9,depth:.447,bend:-.087,twist:.381,guide:[.584*sin(a),.02,cos(a)]});
 }
 if(!kid)for(const s of [-1,1]){
  const p=space([x+s*rx*.849,y+ry*.352,-19],0,-.013,.09*s);
  for(let i=0;i<7;i++){
   const t=i/6,r=high?28:23;
   const c=along(p,[[s*6,1,16],[s*22,39-14*t,67],[s*(39+26*t),67+12*t,67],[s*(39+65*t),102-53*t,26]]);
   plume(g,'breast',c,r,violet,{depth:.488,twist:s*.241,n:16,m:10});
  }
 }
}

function legs(g,f){
 const high=g.stage==='ascend',kid=g.stage==='baby',k=kid?.62:high?1:.836;
 for(let i=0;i<3;i++){
  const [x,y,z,px,py,pz]=f.feet[i],ankle='leg'+i,toes='paw'+i,heel=[px,py,pz];
  const base=[x,y-(kid?23:44),z];
  g.bone(ankle,'breast',base);g.bone(toes,ankle,heel);
  const a=[base,[x,y+3,z],[lerp(x,px,.47),lerp(y,py,.487),lerp(z,pz,.27)],heel];
  // 胫羽紧贴腿根，行进时与脚踝一起摆动。
  for(let j=0;j<10;j++){
   const h=tau*j/10,r=[sin(h),.0,cos(h)];
   const length=(kid?81:95)+17*sin(j*4.86);
   const c=[add(base,scale(r,9*k)),add(base,scale([26*r[0],26,25*r[2]],k)),
    add(base,scale([39*r[0],55,39*r[2]],k)),add(base,scale([46*r[0]+(i-1)*18,length,46*r[2]],k))];
   plume(g,ankle,c,(kid?17:23)*k,[0x151020,0x21172c,0x3c2946,0x6a4259],{depth:.468,guide:r,n:12,m:8,twist:.179});
  }
  for(let j=0;j<(kid?6:9);j++){
   const q=(kid?.281:.371)+j*(kid?.096:.064);
   const b=curve(a,q),r=k*(14.3+10*ease(.69,.139,q));
   const dy=high&&i>0?3.9:2.99;
   const band=(u)=>[b[0]+r*.91*sin(2.28*(u-.5)),b[1]+dy*k*sin(PI*u),b[2]+r*cos(2.28*(u-.5))];
   wire(g,'Gold',ankle,band,t=>.84*k*sin(PI*t),0xf3b24d,12,5);
  }
  g.tube('Gold',ankle,t=>curve(a,t),36,16,(t,u,v)=>{
   const h=(.961+.064*cos(tau*t*(kid?9:14))),d=(13.21+12*ease(.69,.149,t)+2.23*ease(.847,1,t))*k*h;
   return [u*d,v*d,tint(0x5d291d,0xe29b43,.21+.22*v+2.35*(h-.838)-.25*ease(.599,0,t))];
  });
  g.oval('Gold',toes,heel,[21*k,16*k,22*k],0xc87e39,[],10,17);
  for(const s of [-1,0,1,2]){
   const back=s===2,h=back?0:s,reach=(back?-.94:1);
   const d=(i-1)*.198;
   const o=space(heel,d,0,.033*(i-1),k);
   const foot=along(o,[[0,0,0],[h*21,16,16*reach],[h*37,high?30:32,(back?29:39)*reach],
    [h*51,high?43:39,(back?41:64)*reach]]);
   if(!high)for(const [j,p] of foot.entries()){
    const last=f.floor-(back?32:22)*k-(i===1?0:kid?2:3);
    p[1]=lerp(heel[1],last,[0,.21,.56,1][j]);
    p[0]+=h*j*k*3.23;
   }
   g.tube('Gold',toes,t=>curve(foot,t),22,12,(t,u,v)=>{
    const l=cos(t*6*PI),r=k*(13.4-3.505*t+1.18*l)*(back?.804:1);
    return [r*u,r*v,tint(0x733520,0xe19a41,.473+.149*l+.24*v)];
   },[0,-.7,.7]);
   const p=foot.at(-1),claw=high?[
    p,add(p,scale([h*7,16,6*reach],k)),add(p,scale([h*5,29,-2*reach],k)),
    add(p,scale([-h*6,41,-19*reach],k))]:[
    p,add(p,scale([h*5,3,11*reach],k)),add(p,scale([h*8,11,18*reach],k)),
    add(p,scale([h*9,22,18*reach],k))];
   wire(g,'Beak',toes,claw,t=>k*9.61*(1-t**1.462),t=>grad([0x824227,0x4c2016,0x25121b],t),14,9);
  }
 }
}
function solar(g,f){
 const [x,y,z,r]=f.sun,kid=g.stage==='baby',high=g.stage==='ascend';
 const o=space([x,y,z]);
 g.bone('sun','base',[x,y,z]);g.bone('rays','sun',[x,y,z]);
 g.oval('Ember','sun',[x,y,z],[r,r,22],(u,v,w)=>{
  const d=sqrt(max(0,1-w*w));
  const c=grad([0x500d22,0x861020,0xc0251c,0xff721d],.5*v+.47);
  return tint(c,0xffc15c,.56*ease(.865,1,d));
 },[],42,64);
 ring(g,'Gold','sun',o,r,r,high?5:3.74,0xffb255);
 ring(g,'Gold','sun',o,r*1.031,r*1.031,high?1.8:1.55,0xd58433);
 const points=kid?7:12;
 for(let j=0;j<points;j++){
  const a=j*tau/points,p=space(o(sin(a)*r,-cos(a)*r,0),0,0,a);
  const h=kid?22:high?75:59;
  plume(g,'rays',t=>p(0,-t*h,0),high?10.3:9,G,{depth:.657,n:15,m:9,material:'Gold'});
 }
 if(!high)return;
 const curl=[[0,0],[15,1],[28,-11],[51,-10],[72,4],[101,7],[92,-8],[74,-7],[69,4],[82,12],[105,9],[110,-3],[130,1]];
 for(const [a,s] of [[-.16,1],[1.31,-1],[-1.793,1]]){
  const px=x+r*sin(a),py=y-r*cos(a);
  const line=curl.map(([u,v])=>[px+u*s*.75,py+v+.137*u,22+z]);
  if(a<0&&a>-1)for(const p of line){p[0]+=92;p[1]+=52;}
  band(g,'sun',line,t=>2.79*max(.015,sin(PI*t))**.35,G,fwd,58,8);
 }
}
function pendant(g){
 const high=g.stage==='ascend';
 if(g.stage==='baby')return;
 const [x,y,z]=high?[746,681,242]:[1094,535,202],k=high?1.078:.819;
 const o=space([x,y,z],.314,0,.056,k);
 g.bone('pin','breast',[x,y,z]);
 for(const s of [-1,1])for(let j=0;j<2;j++){
  const paths=high?
   (s<0?[[545,565,218],[571,601+24*j,255],[608,628+27*j,269],[655,652+25*j,273],[699,667+17*j,256],[741,675+12*j,241]]:
   [[829,579,191],[836,610+18*j,207],[823,650+13*j,212],[777,672+13*j,234],[743,672+11*j,241]])
   :(s<0?[[911,451,158],[956,493+11*j,199],[1004,515+14*j,219],[1041,528+14*j,219],[1087,531+12*j,202]]:
    [[1145,463,144],[1147,491+18*j,162],[1121,523+13*j,186],[1097,531+12*j,202]]);
  chainLine(g,'breast',t=>curve(paths,t),1.21*k,s<0?39:19,1);
 }
 ring(g,'Gold','pin',o,22,22,3*k,0xf9b353,40,8);
 jewel(g,'pin',o,18,18,[0x482017,0x762f1c,0x963c1e,0xffac55],false);
 for(let i=0;i<12;i++){
  const a=tau*i/12;
  wire(g,'Gold','pin',t=>{
   const d=23+20*t,b=a+.07*sin(2*PI*t);
   return o(d*sin(b),d*cos(b),2);
  },t=>k*(2.61-1.189*t),0xfaba5d,10,6);
 }
 g.bone('pendant','pin',o(0,37,0));
 for(const y of [42,51])ring(g,'Gold','pendant',(x,v,z)=>o(x,y+v,z),3.7,5.3,1.4*k,0xe4a04a,15,6);
 const drop=space(o(0,71,0),.17,0,.028,k);
 jewel(g,'pendant',drop,10,19,[0x6f2012,0xd34408,0xff9a0d,0xffee8e],true,.44,16);
}
// 旋转模型或隐去日轮后可以看到枕羽。先铺贴合头骨的深色底层，再翻出长短不一的羽尖。
function nape(g,f){
 const kid=g.stage==='baby',high=g.stage==='ascend';
 const {head,hs:k,yaw,roll}=f;
 const o=space(head,yaw,kid?.128:.026,roll,k);
 const [rx,ry,rz]=kid?[138,118,136]:[133,111,150];
 const count=kid?17:16;
 for(let j=3;j>=0;j--)for(let i=0;i<count;i++){
  const a=PI+(i/(count-1)-.5)*3.496+(j%2?.054:0);
  const x=sin(a),z=cos(a),phi=-1.372+j*.425+.052*sin(11.45*i+j);
  const span=.684+.132*sin(i*2.174+j*4.937);
  const w=(kid?22.5:23.1)*(.78+.216*cos(phi));
  const path=t=>{
   const d=phi+t*span;
   const theta=a+(.081+.056*cos(i*7.6))*t;
   const r=.951+t*.157+.082*sin(PI*t);
   const length=t*t*t*(7+11*sin(i*3.89+j*2.173)**2);
   return o((rx*r*cos(d)+length)*sin(theta),ry*sin(d)*r-11*t*t*t,(rz*r*cos(d)+length)*cos(theta));
  };
  const pal=j<2?[0x21172c,0x2a1e35,0x3c2b49,0x57415f]:[0x1d152b,0x261834,0x332242,0x59415d];
  plume(g,'skull',path,w*k,pal,{n:12,m:9,depth:.418,bend:-.068,twist:.226,guide:o.dir([x,-.313,z])});
 }
 if(kid)return;
 // 由肩胛向外展开的小覆羽一直延伸至翼背，跟随原有的肩腕关节。
 const {body:[x,y]}=f;
 for(const s of [-1,1]){
  const shoulder=s<0?'shoulderL':'shoulderR';
  const outer=s<0?'flightL':'flightR';
  const project=(u,v,d)=>[x+s*u,y+v,d];
  for(let j=0;j<2;j++)for(let i=0;i<11;i++){
   const t=i/10,h=j*31;
   const path=high?
    [[81,-92,-56],[127+221*t,-114-109*t,-109-h],[178+226*t,-89-184*t,-147-h*.59],[232+232*t,-79-258*t,-164-h*.54],[248+228*t,-98-352*t,-143-h*.49]]:
    [[88,-82,-36],[131+101*t,-103-72*t,-107-h*.5],[166+117*t,-84-79*t,-133-h*.67],[202+139*t,-71-64*t,-106-h*1.35],[215+168*t,-19-51*t+sin(i*4.382)*21,-82-h*1.42]];
   if(j===1)for(const [m,p] of path.entries()){p[0]-=m*11;p[1]+=m*(high?21:-10);}
   const pal=j&&i>8?[0x21132b,0x2e1833,0x653030,0xb95a30]:[0x1a1229,0x251630,0x362348,0x68476c];
   plume(g,i>8&&!j?outer:shoulder,along(project,path),high?36:31,pal,{n:16,m:10,depth:.417,guide:[s*.17,-.12,-1],twist:s*.225,taper:.898});
  }
 }
}

export function crow(stage,detail=1){
 const f=forms[stage],g=new Creature('jinwu',stage,f,detail);
 torso(g,f);face(g,f);down(g,f);softness(g,f);legs(g,f);wings(g,f);tails(g,f);solar(g,f);pendant(g);nape(g,f);
 g.finish();
 return g;
}
