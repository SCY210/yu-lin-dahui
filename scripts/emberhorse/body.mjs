import {tau,sin,cos,ease,abs,min,max,sqrt,bell,curve,lerp,tint,grad,neckWeights,blend,combine,wire} from './form.mjs';

// 胸廓沿背脊定截面，颈部和四肢沿高度定截面。各处使用带圆角的并集，肩、髋和膝没有穿插接缝。
const torso=[
 [-1.125,1.26,.004,.006],[-1.111,1.259,.088,.112],[-1.069,1.255,.165,.196],[-.988,1.248,.251,.294],
 [-.833,1.235,.322,.357],[-.667,1.246,.331,.358],[-.483,1.234,.306,.312],
 [-.334,1.211,.286,.311],[-.148,1.175,.32,.351],[.044,1.169,.347,.382],
 [.207,1.192,.339,.391],[.367,1.207,.322,.414],[.508,1.232,.316,.399],
 [.674,1.217,.308,.355],[.777,1.225,.238,.272],[.859,1.239,.146,.204],[.892,1.24,.006,.008]
];
const crest=[
 [.906,.491,.005,.006],[1.028,.511,.24,.231],[1.183,.506,.29,.327],[1.323,.509,.306,.378],
 [1.476,.511,.271,.364],[1.58,.531,.247,.321],[1.681,.579,.223,.275],
 [1.771,.634,.197,.247],[1.864,.716,.19,.235],[1.969,.819,.184,.226],
 [2.043,.879,.166,.201],[2.116,.926,.127,.148],[2.182,.949,.021,.022],[2.187,.95,.003,.003]
];
// 高度、前后、内外、横半径、纵半径。上臂与大腿和躯干一起蒙皮，腕与飞节向相反方向屈伸。
const fore=[
 [.071,.585,.201,.015,.022],[.112,.582,.201,.059,.067],[.146,.552,.201,.052,.06],
 [.196,.53,.2,.062,.07],[.244,.534,.2,.046,.048],[.348,.54,.196,.044,.049],
 [.459,.551,.196,.048,.062],[.525,.552,.195,.061,.071],[.58,.539,.19,.061,.079],
 [.696,.496,.191,.078,.099],[.795,.449,.189,.096,.117],[.862,.433,.192,.109,.133],
 [.931,.464,.206,.118,.165],[1.041,.522,.217,.138,.195],[1.192,.567,.212,.147,.206],
 [1.318,.54,.196,.139,.191],[1.438,.48,.164,.119,.147],[1.56,.392,.136,.083,.101],[1.603,.373,.11,.008,.01]
];
const hind=[
 [.071,-.883,.204,.016,.018],[.109,-.889,.204,.059,.066],[.143,-.925,.203,.057,.065],
 [.192,-.958,.2,.062,.073],[.245,-.952,.201,.048,.059],[.375,-.927,.198,.043,.053],
 [.455,-.92,.201,.052,.064],[.527,-.904,.206,.069,.096],[.568,-.864,.205,.078,.106],
 [.674,-.793,.206,.089,.129],[.769,-.706,.206,.102,.164],[.86,-.648,.201,.129,.235],
 [.939,-.643,.209,.144,.271],[1.039,-.711,.213,.157,.304],[1.174,-.779,.201,.171,.301],
 [1.302,-.779,.183,.165,.286],[1.418,-.762,.158,.157,.232],[1.526,-.739,.132,.107,.166],[1.569,-.742,.098,.01,.017]
];
export function rowAt(rows,h){
 if(h<rows[0][0]||h>rows.at(-1)[0])return null;
 let lo=0,hi=rows.length-1;
 while(hi-lo>1){const i=(lo+hi)>>1;if(rows[i][0]>h)hi=i;else lo=i}
 const a=(h-rows[lo][0])/(rows[hi][0]-rows[lo][0]);
 return curve(rows,(lo+a)/(rows.length-1));
}
function makeLeg(g,front,side){
 const prefix=(front?'fore':'hind')+(side>0?'R':'L');
 const k=g.kid?.037:g.high?.081:.064;
 const stagger=-(front?1.32:1.04)*side*k;
 const rows=(front?fore:hind).map(([v,z,x,a,b])=>{
  const low=ease(.804,.16,v);
  const height=g.Y(v);
  const width=lerp(g.W,g.hoof,low)*lerp(g.kid?1.171:1.088,1,ease(.513,1.12,v));
  const len=lerp(g.L,g.hoof,low*.853);
  return [height,z*g.L+stagger*ease(.949,.156,v),x*g.W*side,a*width,b*len];
 });
 const P=(v,z=null)=>{
  const y=g.Y(v),row=rowAt(rows,y);
  return [row[2],y,z===null?row[1]:z*g.L+stagger*ease(.947,.161,v)];
 };
 const anchors=[P(front?1.297:1.291,front?.563:-.779),P(front?.857:.917,front?.427:-.51),
  P(front?.524:.535),P(front?.198:.193),P(.109)];
 for(const [i,p] of anchors.entries())g.bone(prefix+i,i?prefix+(i-1):'barrel',p);
 const leg={prefix,rows,anchors,front,side};
 g.legs.push(leg);
 return leg;
}
function legWeights(g,leg,y){
 const {anchors:a,prefix:b}=leg;
 const w=[0,.188*g.leg,.091*g.leg,.057*g.leg,.034*g.leg];
 for(let i=1;i<5;i++){
  const h=a[i][1];
  if(y>h+w[i])return [[b+(i-1),1]];
  if(y>=h-w[i])return blend(b+(i-1),b+i,ease(h+w[i],h-w[i],y));
 }
 return [[b+4,1]];
}
const inf=4;
const union=(a,b,k)=>min(a,b)-.25*k*max(0,1-abs(a-b)/k)**2;
function slice(row,h,leg=false){
 if(!row)return null;
 const x=leg?row[2]:0,w=row[leg?3:2],d=row[leg?4:3];
 if(w<.001||d<.001)return null;
 return [x,1/(w*w),((h-row[1])/d)**2,min(w,d)];
}
function gap(info,x){
 if(!info)return inf;
 const d=x-info[0];
 return (sqrt(d*d*info[1]+info[2])-1)*info[3];
}
function anatomy(g){
 const trunk=torso.map(([z,y,w,v])=>[z*g.L,g.Y(y),w*g.W*(g.kid?1.105:1),v*g.body*(g.kid?1.054:1)]);
 const neck=crest.map(([y,z,w,v])=>[g.N(y),g.Z(z,y),w*g.W*(g.kid?1.09:1),v*(g.kid?.764:g.W)]);
 const legs=[makeLeg(g,true,1),makeLeg(g,false,1),makeLeg(g,true,-1),makeLeg(g,false,-1)];
 const atY=y=>{
  const n=rowAt(neck,y),ls=legs.map(l=>rowAt(l.rows,y));
  return z=>{
   const t=slice(rowAt(trunk,z),y),c=slice(n,z),v=ls.map(a=>slice(a,z,true));
   const softness=lerp(.013,.113*g.W,ease(g.Y(.652),g.Y(1.425),y));
   return x=>{
    const f=x>=0?0:2;
    const central=union(gap(t,x),gap(c,x),.163*g.W);
    const dist=min(gap(v[f],x),gap(v[f+1],x));
    return union(central,dist,softness);
   };
  };
 };
 const weights=(x,y,z)=>{
  const b=x>=0?0:2;
  const a=gap(slice(rowAt(legs[b].rows,y),z,true),x),d=gap(slice(rowAt(legs[b+1].rows,y),z,true),x);
  const leg=legs[b+(a<d?0:1)];
  const legMix=ease(.092*g.W,-.018*g.W,min(a,d))*ease(g.Y(1.366),g.Y(.772),y);
  const active=y<=g.Y(.735)?1:legMix;
  const neckMix=ease(.107*g.L,.827*g.L,z)*ease(g.Y(.89),g.Y(1.364),y);
  const blendToNeck=max(neckMix,ease(g.N(1.533),g.N(1.713),y));
  const mixA=neckWeights(g,y).map(([k,t])=>[k,t*blendToNeck*(1-active)]);
  const mixB=legWeights(g,leg,y).map(([k,t])=>[k,t*active]);
  return combine(['barrel',(1-active)*(1-blendToNeck)],...mixA,...mixB);
 };
 return {atY,weights,trunk,neck};
}
function coat(g,x,y,z){
 const a=abs(x)/g.W,u=z/g.L,h=y/g.Y(1.0),foal=g.kid,high=g.high;
 const pal=foal?[0x552534,0x904039,0xbb613c,0xec9754,0xffcf81]:
  high?[0x220e22,0x460f24,0x74132a,0xb52729,0xf86431]:[0x301222,0x5b202c,0x8c342d,0xbc5130,0xf09243];
 const top=ease(1.01,1.62,h);
 const v=.515+.131*top+.067*bell(u+.703,h-1.22,.31,.327)+.08*bell(u-.424,h-1.113,.2,.189);
 let col=grad(pal,v+.042*sin(u*7-4*h)+.019*cos(u*18+h*7));
 // 肩胛后缘和髋骨下方压暗一线，沿着肋弓和大腿的走向过渡。
 const lateral=ease(.132,.31,a);
 const shoulder=bell(u-.325-.373*(h-1.034),h-1.086,.072,.191);
 const haunch=bell(u+.463+.61*(h-.97),h-1.11,.07,.224);
 const muscle=bell(u-.477,h-1.216,.169,.252)+.682*bell(u+.819,h-1.183,.192,.191);
 col=tint(col,0x310f26,lateral*(shoulder*.229+haunch*.261));
 col=tint(col,high?0xf05728:foal?0xffb16d:0xef7849,lateral*muscle*.109);
 const underside=ease(.154,.041,a)*ease(1.216,.753,h);
 col=tint(col,foal?0xffdda1:high?0xff8440:0xfaaf6c,.64*underside);
 const smoke=1-ease(.381,.856,h);
 col=tint(col,foal?0x703036:high?0x2a1024:0x321321,smoke*.928);
 const sock=foal?.372:high?.154:(x>0)===(u>0)?.249:.168;
 const border=sock+.0165*cos(a*46+.5)+.013*sin(23*u);
 col=tint(col,high?0xc43924:foal?0xffe6bc:0xf5c797,ease(border+.023,border-.017,h));
 const throat=ease(.718,.904,u)*ease(.886,1.577,h);
 col=tint(col,foal?0xffc580:high?0xff763e:0xd86034,.238*throat);
 col=tint(col,high?0x490d28:0x511629,ease(1.402,1.913,h)*ease(.75,.213,u)*.414);
 const ed=bell(u+.731,h-1.176,.287,.266);
 if(ed>.02){
  const fleck=(sin(55*a+20*h+19*u)+cos(32*h-41*u))*.5;
  col=tint(col,high?0xff7329:0xe7a164,.304*ed*ease(.181,.964,fleck));
 }
 return col;
}

﻿
// 每个跨越表面的格子仅写一个顶点，三个主方向的边分别连接相邻面。
// 蹄腕处用与躯干相同的采样间距，避免远景网格在关节附近断开。
function contour(g,field){
 const s=(g.compact?.026:.0149)*(g.kid?.782:1);
 const x0=-Math.ceil(.526*g.W/s)*s,y0=-.013,z0=-1.239*g.L;
 const nx=Math.ceil(-x0*2/s)+1,ny=Math.ceil(g.N(2.273)/s)+2,nz=Math.ceil((1.253*g.L-z0)/s)+2;
 const jump=[1,nx,nx*ny],N=nx*ny*nz;
 const d=new Float32Array(N),verts=new Int32Array(N).fill(-1);
 const grid=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1];
 const ix=[],pos=[];
 for(let j=0;j<ny;j++){
  const y=field.atY(y0+s*j);
  for(let k=0;k<nz;k++){
   const line=y(z0+s*k);let a=j*nx+k*nx*ny;
   for(let i=0;i<nx;i++)d[a++]=line(x0+s*i);
  }
 }
 const edges=[];
 for(let i=0;i<8;i++)for(let ax=0;ax<3;ax++)if(!(i&(1<<ax)))edges.push([i,i+(1<<ax),ax]);
 function quad(a,b,c,e){
  if(min(a,b,c,e)<0)throw Error('采样区域不足');
  ix.push(a,b,c,a,c,e);
 }
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  const cell=i+j*nx+k*nx*ny;
  const neg=d[cell]<0;let hit=false;
  for(let l=1;l<8;l++)if((d[cell+grid[l]]<0)!==neg){hit=true;break;}
  if(!hit)continue;
  let x=0,y=0,z=0,m=0;
  for(const [a,b,ax] of edges){
   const f=d[cell+grid[a]],u=d[cell+grid[b]];
   if((f<0)===(u<0))continue;
   const t=f/(f-u);m++;
   x+=(a&1)+(ax===0?t:0);y+=((a>>1)&1)+(ax===1?t:0);z+=((a>>2)&1)+(ax===2?t:0);
  }
  const p=verts[cell]=pos.length/3;
  pos.push(x0+(i+x/m)*s,y0+(j+y/m)*s,z0+(k+z/m)*s);
  for(let ax=0;ax<3;ax++){
   if((d[cell+jump[ax]]<0)===neg)continue;
   const u=jump[(ax+1)%3],v=jump[(ax+2)%3];
   const r=verts[cell-u],t=verts[cell-u-v],h=verts[cell-v];
   if(neg)quad(p,r,t,h);else quad(p,h,t,r);
  }
 }
 const count=pos.length/3;
 const neighbors=Array.from({length:count},()=>new Set());
 for(let j=0;j<ix.length;j+=6){
  const ring=[ix[j],ix[j+1],ix[j+2],ix[j+5]];
  for(let h=0;h<4;h++){
   const a=ring[h],b=ring[(h+1)%4];neighbors[a].add(b);neighbors[b].add(a);
  }
 }
 const next=new Float64Array(pos.length);
 for(const f of [.57,.435,.359,-.315,.334]){
  for(let j=0;j<count;j++){
   const nb=neighbors[j];
   let x=0,y=0,z=0;
   for(const k of nb){x+=pos[k*3];y+=pos[k*3+1];z+=pos[k*3+2]}
   const i=j*3;next[i]=lerp(pos[i],x/nb.size,f);next[i+1]=lerp(pos[i+1],y/nb.size,f);next[i+2]=lerp(pos[i+2],z/nb.size,f);
  }
  for(let i=0;i<pos.length;i++)pos[i]=next[i];
 }
 const geo={kind:'Coat',pos,index:ix,normal:new Array(pos.length).fill(0),colors:[],fiber:[],links:[]};
 for(let j=0;j<count;j++){
  const i=j*3,x=pos[i],y=pos[i+1],z=pos[i+2];
  geo.colors.push(...coat(g,x,y,z));geo.links.push(field.weights(x,y,z));geo.fiber.push([z*.69,y*.375]);
 }
 g.parts.set('Coat',geo);
}
function shoes(g,leg){
 const {anchors:a,prefix:b}=leg;
 const [x,y,z]=a[4],w=g.hoof*(g.kid?1.103:1),h=y*(g.kid?1.52:1.123);
 const hoof=[
  [-.004,.003,.004,.018],[0,.077,.089,.029],[.067,.084,.093,.027],[.218,.085,.095,.024],
  [.641,.078,.084,.013],[.896,.071,.074,.004],[1.046,.064,.067,-.001],[1.151,.029,.045,-.002],[1.163,.001,.003,-.002]
 ];
 const pt=(t,q)=>{
  const [v,u,l,d]=curve(hoof,t);
  const a=q*tau,s=cos(a);
  const tip=.013*s*ease(.24,.969,v);
  return [x+sin(a)*w*u*(1-.067*s),max(0,h*(v+tip)),z+w*(l*s+d)];
 };
 g.patch('Horn',b+4,23,32,(t,q)=>{
  const c=grad(g.kid?[0x211522,0x542a29,0x784138]:[0x1c1221,0x321f2a,0x553139],.17+.811*t);
  return [pt(t,q),c,[sin(q*tau),t]];
 });
 if(g.high||!g.kid&&leg.front){
  for(const [t,r] of [[.28,.0063],[.568,.0032]]){
   wire(g,'Gilt',b+4,u=>pt(t,u),r*w,0xe19a41,32,8,[0,1,0]);
  }
 }
}
export function physique(g){
 const field=anatomy(g);contour(g,field);g.shape=field;
 for(const leg of g.legs)shoes(g,leg);
}
// 查找和腿关节一致的皮毛表面，供描边和佩饰贴合。
export function hideAt(g,z,y,side=1,lift=0){
 const dist=g.shape.atY(y)(z);
 let lo=0,hi=.523*g.W;
 for(let i=0;i<13;i++){
  const mid=(lo+hi)/2;if(dist(mid*side)>0)hi=mid;else lo=mid;
 }
 return [(hi+lift)*side,y,z];
}
export function bibAt(g,x,y,lift=0){
 const at=g.shape.atY(y);
 let lo=.486*g.L,hi=1.162*g.L;
 for(let i=0;i<13;i++){const m=(lo+hi)*.5;if(at(m)(x)>0)hi=m;else lo=m;}
 return [x,y,hi+lift];
}
