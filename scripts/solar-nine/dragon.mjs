import {
 sin,cos,tau,PI,min,max,abs,sqrt,curve,scale,add,space,ease,wire,ring,jewel,band,chainLine,plume,ice,ruby,G,grad,
 spine,Creature,along
} from './loom.mjs';
import {surface,scaledTube} from './scales.mjs';
import {sculptHead} from './faces.mjs';

// 每项是头骨的空间位置、朝向、尺寸和颈椎依次经过的截面。序号固定从屏幕左向右。
const asc=[
 [[179,642,40],-1.224,-.061,.05,.569,[[504,764,24,90],[411,711,15,67],[323,665,18,53],[228,650,23,44]]],
 [[180,425,-45],-.884,-.166,-.139,.683,[[508,693,-11,94],[411,625,-36,70],[312,562,-33,55],[220,517,-59,53]]],
 [[395,433,77],-.751,-.186,-.042,.658,[[576,710,79,85],[482,650,86,67],[404,584,98,57],[374,489,76,53]]],
 [[464,224,-154],-.71,-.184,-.098,.721,[[594,716,-79,104],[546,593,-120,73],[489,474,-167,61],[511,328,-174,57]]],
 [[638,475,241],-.018,-.153,.008,.982,[[632,787,65,136],[634,726,123,128],[634,655,147,111],[639,564,206,93]]],
 [[787,223,-143],.729,-.18,.098,.724,[[680,716,-88,99],[738,597,-132,78],[761,462,-174,59],[741,336,-177,55]]],
 [[873,431,65],.777,-.195,.044,.652,[[689,703,73,91],[782,654,86,72],[854,584,102,57],[890,502,78,53]]],
 [[1071,432,-63],.897,-.156,.128,.679,[[721,719,-20,94],[834,637,-67,74],[922,553,-78,58],[1028,514,-88,54]]],
 [[1071,642,52],1.224,-.055,-.031,.561,[[765,767,31,86],[850,695,67,65],[931,667,83,56],[1021,647,59,46]]]
];
const adult=[
 [[661,493,33],-1.204,-.015,.044,.593,[[952,653,4,72],[895,548,11,55],[812,499,13,44],[726,494,28,37]]],
 [[751,314,-43],-.872,-.254,-.168,.589,[[966,625,-16,75],[929,512,-31,56],[870,450,-47,43],[808,415,-54,41],[784,358,-54,41]]],
 [[913,189,12],.955,-.151,-.069,.681,[[994,610,86,86],[1002,506,105,72],[978,394,96,59],[906,310,48,49],[893,244,2,47]]],
 [[1130,182,32],-.94,-.157,.068,.705,[[1054,612,87,87],[1049,504,101,73],[1070,393,100,60],[1142,301,67,51],[1154,246,24,48]]],
 [[1285,286,-38],.826,-.216,.066,.562,[[1082,605,-29,72],[1124,484,-39,53],[1217,409,-69,43],[1261,353,-58,42]]],
 [[1391,481,47],1.182,-.049,.011,.605,[[1091,644,43,74],[1174,536,72,53],[1256,489,62,43],[1329,484,59,39]]]
];
const baby=[
 [[177,581,12],.719,.239,-.159,.543,[[292,756,5,72],[222,678,12,40],[191,622,14,35]]],
 [[301,501,43],.499,.247,-.073,.608,[[302,746,37,83],[305,674,46,74],[300,608,34,50],[306,552,32,43]]],
 [[441,575,18],-.351,.192,.135,.548,[[330,738,-6,66],[382,657,9,45],[417,608,17,37]]]
];
const forms={
 ascend:{cx:630,floor:1173,size:1254,heads:asc,main:4,x:624,y:1027,k:1},
 adult:{cx:1023,floor:906,size:985,heads:adult,main:3,x:1016,y:779,k:.857},
 baby:{cx:315,floor:889,size:614,heads:baby,main:1,x:294,y:800,k:.493}
};

function trunk(g,f){
 const {x,y,k}=f,small=g.stage==='baby',high=g.stage==='ascend';
 const o=(a,b,c)=>[x+a*k,y+b*k,c*k];
 g.bone('chest','base',o(0,-191,0));
 g.bone('hand','chest',o(92,-177,144));
 const path=(small?[[0,0,0,121],[0,-142,0,171],[0,-215,-3,132],[0,-311,1,92],[0,-385,-11,11]]:
  high?[[0,-19,-25,111],[0,-103,10,169],[6,-228,17,190],[8,-352,11,173],[9,-432,-27,107],[7,-462,-42,12]]:
   [[0,-24,-27,118],[0,-121,11,166],[0,-225,39,144],[3,-315,35,111],[6,-394,34,41],[6,-397,11,2]]);
 const points=path.map(([a,b,c,r])=>[...o(a,b,c),r*k]);
 scaledTube(g,'chest',surface(points,[0,0,1],.896),{mode:'torso',rows:small?9:13,cols:18,k,main:true});
 if(high)for(const s of [-1,1])for(let i=0;i<5;i++){
  const h=-301+i*49;
  const tufts=along((a,b,c)=>o(s*a,b,c),[[142,h,72],[162,h+34,114],[176,h+89,82],[201,h+114,93],[188,h+152,107]]);
  plume(g,'chest',tufts,31*k,[0x221529,0x4a2d60,0x806189],{n:12,m:9,depth:.427});
 }
 // 蛇身在前后深度上连续绕行，前段平伏贴地，尾梢有自己的四节关节。
 const coil=[
  [7,-137,-10,127],[127,-112,-56,121],[248,-100,-149,108],[172,-88,-257,112],[-103,-81,-277,113],
  [-281,-64,-157,111],[-328,-52,-12,105],[-291,-13,151,110],[-202,23,260,109],[-56,47,326,106],
  [140,56,328,98],[263,42,312,79],[355,18,224,53],[428,-24,87,31],[451,-56,55,17]
 ];
 if(!high){
  for(const a of coil){a[0]*=small?.977:.977;a[1]+=small?14:2;if(!small)a[1]-=42*Math.max(0,1-Math.abs(a[0])/270)*(a[2]<0?1:0);}
 }
 // 保留后圈高出前圈的上缘，同时让受力的下缘沿地面铺开，侧看不会压在一处。
 const shaft=surface(coil.map(([a,b,c,r])=>[...o(a,b,c),r*k]),[0,-1,0]);
 const body={section:t=>{
  const s=shaft.section(t);
  const height=s.r*sqrt(s.x[1]**2+s.z[1]**2);
  const drop=max(0,y+137*k-s.p[1]-height)*ease(261*k,-46*k,s.p[2])*ease(.991,.793,t)*ease(.061,.244,t);
  const weight=p=>ease(s.p[1]-height*1.41,s.p[1]+height*.97,p[1])*.94;
  const deform=p=>[p[0],p[1]+drop*weight(p),p[2]];
  return {...s,p:deform(s.p),at:(angle,extra)=>deform(s.at(angle,extra))};
 }};
 const end=body.section(1).p;
 const verts=Array.from({length:6},(_,i)=>body.section(.43+i*.114).p);
 const bind=spine(g,'coil','base',verts,5);
 const tailWeights=t=>bind((t-.43)/.57);
 scaledTube(g,tailWeights,body,{mode:'coil',rows:small?43:67,cols:small?12:16,k,belly:false});
 g.bone('tip','coil5',end);
 const tip=(a,b,c)=>add(end,scale([a,b,c],k));
 for(let j=0;j<4;j++){
  const a=j*10;
  const z=j*8;
  const water=along(tip,[[0,6,z],[18,-48,z+2],[53+a*.258,-81,z+19],[83+a,-118,z+23],[88+a*.857,-178-a*.879,z+9],[68+a*.857,-207-a*.61,z+2],[38+a*.817,-208-a*.619,z-2]]);
  const fire=along(tip,[[-8,4,z],[44,-4-a*.55,z+7],[104,-19-a*.991,z+12],[147-a,-45-a,z+17],[173-a,-81-a*.5,z+15],[166-a,-141+a*.929,z+6]]);
  plume(g,'tip',water,(j===1?32:11)*k,[0x171b51,0x4255ae,0x72b9ff,0xd7faff],{twist:.296,n:17,m:10});
  plume(g,'tip',fire,(j===1?30:14)*k,[0x7d1731,0xdb4231,0xfe8232,0xffdb7d],{twist:-.361,n:17,m:10});
 }
 if(high){
  // 金丝沿尾部真正的上弧行走，三颗宝石都取同一段表面的坐标与蒙皮。
  const edging=t=>{
   const sec=body.section(t),roll=Math.atan2(sec.x[1],sec.z[1])+PI;
   const shift=roll+.287*(sec.x[2]*cos(roll)-sec.z[2]*sin(roll));
   return sec.at(shift,5.1);
  };
  const path=u=>edging(.551+u*.36);
  wire(g,'Gold',u=>tailWeights(.551+.36*u),path,u=>.36+1.93*sin(PI*u)**.52,0xe29d4f,97,7);
  for(const [j,t] of [.678,.742,.822].entries()){
   const c=edging(t),w=tailWeights(t);
   jewel(g,()=>w,space(c),9.2,12.7,j%2?ruby:ice,true,.24,16);
  }
 }
}
function amulet(g){
 const high=g.stage==='ascend';
 if(g.stage==='baby')return;
 const [x,y,z,k]=high?[638,793,235,1.055]:[1025,627,174,.899];
 g.bone('seal','chest',[x,y,z]);const p=space([x,y,z],0,0,0,k);
 // 水火双珠使用同一球面上的两道弧形颜色分界，避免转动时悬在球体外。
 const r=high?35:31;
 g.patch('Seal','seal',31,47,(t,a)=>{
  const v=sin((t-.5)*PI),u=sin(a*tau)*sqrt(max(.00001,1-v*v)),b=cos(a*tau)*sqrt(max(.00001,1-v*v));
  const d=Math.sign(v||1)*sqrt(max(0,.25-(abs(v)-.5)**2));
  const l=u-d;
  const color=l>0?grad(ruby,.49+.36*v-.133*u+.064*b):grad(ice,.59-.28*v-.188*u+.056*b);
  return [p(r*u,r*v,r*.84*b),color,[u,.5+.5*v]];
 });
 for(const side of [-1,1]){
  const center=p(0,side*r*.527,r*.735);
  jewel(g,'seal',space(center,0,0,0,k),5.28,5.28,side===1?ruby:ice,false);
 }
 for(const a of [1.046,1.173])ring(g,'Gold','seal',p,r*a,r*a,k*(a<1.1?3.53:1.55),0xf0af5c,48);
 for(const s of [-1,1]){
  for(let j=0;j<2;j++){
   const path=along((a,b,c)=>p(s*a,b,c),high?[[29,2,1],[87,10+j*19,-27],[134,-4+j*16,-71],[164,-53,-115]]:[[29,2,2],[84,10+j*19,-7],[131,-4+j*16,-32],[164,-53,-71]]);
   chainLine(g,'seal',t=>curve(path,t),k*1.53,27,1);
  }
  if(high){
   const o=(a,b,c)=>p(s*a,b,c);
   plume(g,'seal',along(o,[[14,-23,0],[54,-36,-6],[92,-51,-18],[106,-77,-25],[131,-91,-51]]),13,G,{material:'Gold',depth:.581,n:22,m:9});
   band(g,'seal',along(o,[[31,-22,1],[63,-48,-11],[109,-38,-36],[168,-67,-96]]),t=>5.3*sin(PI*t)**.66,G,[0,0,1],24,8);
   band(g,'seal',along(o,[[48,-29,1],[67,-43,-6],[53,-72,-11],[36,-53,-6],[46,-42,-7]]),2.52);
  }
 }
 if(high){
  g.bone('drop','seal',p(0,39,0));
  for(let i=0;i<3;i++)ring(g,'Gold','drop',(a,b,c)=>p(a,46+i*9+b,c),3,5,1.74,0xffc97a,13,6);
  jewel(g,'drop',space(p(0,83,0)),11,19,ice,true,.25);
 }
}
function aureole(g){
 const center=[626,582,-396],o=space(center);
 g.bone('halo','base',center);
 for(const [r,w] of [[535,4.1],[499,1.91]])ring(g,'Gold','halo',o,r,r,w,0xe3aa64,147,9);
 for(let j=0;j<9;j++){
  const a=j*tau/9;
  const q=space(o(sin(a)*525,-cos(a)*525,0),0,0,a);
  jewel(g,'halo',q,j?10:13,j?16:21,j%2?ruby:ice,true,.34);
  for(const s of [-1,1])band(g,'halo',along(q,[[0,-21,0],[s*18,1,1],[0,23,1]]),1.49);
 }
}
export function dragon(stage,detail=1){
 const f=forms[stage],g=new Creature('jiuying',stage,f,detail);
 trunk(g,f);
 for(const [i,[position,yaw,tilt,roll,size,arc]] of f.heads.entries()){
  const main=i===f.main,water=i%2===0;
  const roots=stage==='baby'?[f.x,792,i===1?32:1,16]:stage==='adult'?[f.x,689,14,32]:[f.x,832,20,45];
  const points=[roots,...arc,[...position,56*size]];
  const twin=stage==='adult'&&(i===2||i===3);
  const skin=surface(points,[0,0,1],.921);
  const anchor=Array.from({length:5},(_,i)=>skin.section(i/4).p);
  const bind=spine(g,'n'+i+'_','chest',anchor,4);
  scaledTube(g,bind,skin,{mode:'neck',el:water?0:1,rows:max(6,min(18,Math.round(skin.length/((stage==='baby'?43:39)*size)))),cols:main||twin?14:10,k:size,main:main&&!twin,twin,turn:twin?(i===2?-.424:.424):main?0:stage==='baby'?-yaw*.21:-yaw*.739});
  sculptHead(g,i,position,yaw,tilt,roll,size,'n'+i+'_4',main);
 }
 amulet(g);
 if(stage==='ascend')aureole(g);
 g.finish();
 return g;
}
