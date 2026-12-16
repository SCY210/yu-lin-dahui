import {PI,tau,sin,cos,max,scale,blend,curve,local,grad,wire,gem,band,jade,gold,carnelian} from './form.mjs';
import {hideAt,bibAt,rowAt} from './body.mjs';
import {lock} from './silk.mjs';

const silk=[0x4c0f26,0x961520,0xdc2931,0xf34925];
const flame=[0x541027,0xbb2027,0xf95219,0xff9832,0xffec83];
const metal=(u,x,y)=>grad(gold,.527+.242*y-.221*x+.095*sin(u*39.82));
const swell=(t,w)=>w*max(.0001,sin(PI*t))**.589;
function braid(g){
 const {kid,high}=g,k=kid?.751:high?1.06:.967;
 // 项圈以颈根为中心逐点求皮毛上的交点，珠链在鬃毛下方合拢。
 const at=(a,shift=0,depth=.009)=>{
  const y=g.N(1.165+.259*(1-cos(a)))+shift*k,dx=.304*g.W*sin(a),dz=.422*g.L*cos(a);
  const mid=(.533+.032*(1-cos(a)))*g.L;
  const plane=g.shape.atY(y);
  let lo=0,hi=2.04;
  for(let i=0;i<14;i++){
   const h=(lo+hi)*.5;
   if(plane(mid+h*dz)(h*dx)>0)hi=h;else lo=h;
  }
  return [dx*hi+sin(a)*depth,y,mid+dz*hi+cos(a)*depth];
 };
 const attach=t=>blend('barrel','withers',.8+.19*cos(t*tau));
 wire(g,'Cord',attach,t=>at(t*tau),k*(kid?.019:high?.041:.029),kid?0xb32624:high?0x351427:0x5c1529,104,14,[0,1,0]);
 if(kid)wire(g,'Cord',attach,t=>at(t*tau,.018,.019),k*.0067,0xec5c28,99,7);
 if(!kid){
  for(const s of [-1,1]){
   const w=s*(high?.038:.026);
   wire(g,'Gilt',attach,t=>at(t*tau,w,.026),k*.0062,metal,111,8,[0,1,0]);
  }
  wire(g,'Cord',attach,t=>at(t*tau,.0,high?.048:.038),k*.0094,0x941623,111,8,[0,1,0]);
  for(const s of [-1,1])for(let i=0;i<12;i++){
   const a=s*(.312+i*.127);
   const p=at(a,0,high?.061:.051);
   const r=(i%3===0?.0134:.0068)*k;
   g.oval('Gilt',()=>attach(((a/tau)+1)%1),p,[r,r,r],0xf3b754,[],7,10);
  }
  if(high)for(const s of [-1,1])for(let i=0;i<2;i++){
   const path=t=>at(s*(.161+t*1.372),-(.091+.05*i)*sin(t*PI)-.044,.034);
   const bind=t=>attach(s*(.161+t*1.372)/tau);
   wire(g,'Gilt',bind,path,.0035,0xf2bc59,47,7);
   for(let j=1;j<15;j++){
    const r=j%3===0?.0087:.005;
    g.oval('Gilt',()=>bind(j/15),path(j/15),[r,r,r],0xfcb85b,[],5,7);
   }
  }
 }
 const y=g.N(1.165);
 const center=bibAt(g,0,y,.048*k),p=local(center,-.081,0,0,k);
 g.bone('seal','withers',center);
 if(kid){
  // 幼驹只留红绳和一枚能晃动的金铃。
  const ring=local(p(0,-.038,.017),0,0,0,k);
  gem(g,'seal',p,.024,.027,carnelian);
  band(g,'seal',ring,.018,.029,.0051,0xefaf4e,20);
  g.bone('tassel','seal',p(0,-.062,.018));
  const bell=local(p(0,-.126,.023),0,0,0,k);
  g.oval('Gilt','tassel',bell(),scale([.077,.074,.073],k),0xe59a33,[],22,31);
  const rim=local(bell(0,.001,0),-PI/2,0,0,k);
  band(g,'tassel',rim,.077,.077,.0063,0xffdb79,33);
  wire(g,'Ink','tassel',t=>bell(.043*sin(t*PI-PI/2),-.031,.043+.018*sin(PI*t)),.0043,0x61262a,18,6);
  for(const s of [-1,1])g.oval('Ink','tassel',bell(.036*s,-.031,.055),[.008,.009,.007],0x54202a,[],7,10);
  return;
 }
 const r=high?.091:.071;
 g.oval('Gilt','seal',p(0,0,.005),scale([r,r,.025],k),0xb86326,[],17,32);
 band(g,'seal',p,r,r,.0075,0xffcf6e);
 for(const side of [-1,1]){
  const o=(x,y,z)=>p(side*x,y,z);
  for(let i=0;i<(high?4:2);i++){
   const t=i/3;
   const path=[[.021,.038-.053*t,.015],[.074,.039-.086*t,.029],[.127+.012*t,.042-.103*t,.021],[.157-.033*t,.092-.114*t,-.004],[.177-.036*t,.159-.151*t,-.032]];
   lock(g,'seal',path.map(q=>o(...q)),.023,gold,{material:'Gilt',guide:[side*.51,.01,1],twist:.21*side,n:18,m:11});
  }
 }
 for(let i=0;i<(high?12:8);i++){
  const a=i*tau/(high?12:8);
  const rot=local(p(0,0,.029),0,0,a,k);
  lock(g,'seal',t=>rot(.011*sin(PI*t),r*(.46+.643*t),.013*sin(t*PI)),r*.147,gold,{n:14,m:9,material:'Gilt',guide:[0,0,1]});
 }
 gem(g,'seal',local(p(0,0,.042),0,0,0,k),r*.631,r*.64,high?jade:carnelian,0);
 g.bone('tassel','seal',p(0,-r,.023));
 for(const q of [0,1])band(g,'tassel',local(p(0,-r-.013-q*.021,.022),0,0,0,k),.013,.018,.0038,0xffcc66,18);
 gem(g,'tassel',local(p(0,-r-.072,.023),0,0,0,k),.019,.032,high?carnelian:jade,.426,16);
 for(let i=0;i<9;i++){
  const a=i*tau/9;
  const l=.121+.056*(.5+.5*cos(i*4.663));
  const path=t=>p(sin(a)*(.009+.016*t),-r-.093-l*t,.027+.011*cos(a)-.024*t*t);
  lock(g,'tassel',path,.0124,i%3?silk:gold,{n:15,m:8,twist:.071});
 }
}
function cuffs(g){
 if(g.kid)return;
 for(const {rows,front,side,prefix:b} of g.legs){
  const k=g.hoof,y=g.Y(.273),id=b+2;
  const trace=(t,h=0,r=.005)=>{
   const p=rowAt(rows,y+h*k);
   return [p[2]+(p[3]+r)*sin(t*tau),p[0],p[1]+(p[4]+r)*cos(t*tau)];
  };
  if(g.high||front){
   wire(g,'Cord',id,t=>trace(t),k*(g.high?.022:.014),0x571327,28,10,[0,1,0]);
   for(const s of [-1,1])wire(g,'Gilt',id,t=>trace(t,s*(g.high?.018:.01),.014),k*.0058,metal,32,8,[0,1,0]);
   gem(g,id,local(trace(0,0,.029),0,0,0,k),.0154,.02,g.high?carnelian:jade,.287,14);
  }
  if(g.high){
   const o=local(trace(.5,0,.004),0,0,0,k);
   for(let j=0;j<6;j++){
    const a=j/5,x=side*(.06-a*.118),l=.151+.106*sin(a*PI)+(front?.019:-.023);
    const pts=[[x,-.01,-.006],[x*1.136,.032,-.062],[x*1.711,.017+.027*sin(a*9),-l*.527],[x*1.37,.088+.023*cos(a*7),-l*.79],[x*1.639,.136+.077*sin(PI*a),-l*.934],[x*1.342,.17+.061*cos(a*11),-l]];
    lock(g,id,pts.map(q=>o(...q)),.024+.018*sin(PI*a),j%2?flame:silk,{guide:[side,.031,.011],material:'Blaze',n:22,m:10,thick:.625,twist:side*.39});
   }
  }
 }
}
function gild(g){
 if(g.kid)return;
 const lead=g.high;
 for(const s of [-1,1]){
  // 顺着腰腹勾出一笔卷云纹，固定于体表，不用透明平面或贴花。
  const plane=(z,y,d=.004)=>hideAt(g,z*g.L,g.Y(y),s,d);
  const sigil=[
   [[-.294,1.257],[-.424,1.213],[-.601,1.238],[-.668,1.338],[-.756,1.374],[-.837,1.316],[-.818,1.24],[-.752,1.247],[-.752,1.289]],
   [[-.372,1.301],[-.486,1.277],[-.624,1.34],[-.656,1.401],[-.726,1.421]],
   [[-.504,1.163],[-.622,1.208],[-.699,1.187],[-.776,1.129],[-.886,1.17],[-.938,1.266]]
  ];
  for(const [j,l] of sigil.entries()){
   if(j&&!lead)continue;
   const path=t=>plane(...curve(l,t));
   wire(g,'Gilt','barrel',path,t=>swell(t,(j?.0063:.0112)*(lead?1:.716)),j?0xe18b35:0xffbc53,58,8,[s,0,0]);
  }
  if(!lead)continue;
  for(let i=0;i<3;i++){
   const a=i*.056;
   const pts=[[-.831,1.392-a],[-.899,1.41-a*.923],[-.947,1.389-a*.671],[-.989,1.343-a*.746]];
   wire(g,'Gilt','barrel',t=>plane(...curve(pts,t)),t=>swell(t,.01),0xf0a444,23,7,[s,0,0]);
  }
  const pos=plane(-.748,1.289,.007);
  gem(g,'barrel',local(pos,0,s*PI*.5,0),.018,.021,carnelian,.12,14);
  // 肩后的小焰纹接在金扣下。
  for(let i=0;i<3;i++){
   const a=i*.077;
   const path=t=>plane(.491-.399*t-.038*i,1.256+a-.167*t-.056*sin(t*PI)+.028*sin(PI*2*t+i));
   wire(g,'Gilt','barrel',path,t=>swell(t,.0078),i===0?0xdb6631:0xefad46,39,7,[s,0,0]);
  }
 }
}
export function regalia(g){braid(g);gild(g);cuffs(g)}
