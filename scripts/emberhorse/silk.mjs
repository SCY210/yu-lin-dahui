import {PI,abs,sin,cos,ease,min,max,pow,grad,scale,curve,local,segments,neckWeights} from './form.mjs';

const cocoa=[0x2a1322,0x431725,0x70262d,0x963831,0xc65832];
const wine=[0x1b1020,0x321427,0x57182a,0x821b28,0xb32923,0xe85229];
const red=[0x361121,0x651427,0x9f1f29,0xcf3522,0xf6752c,0xffc15c];
const amber=[0x5c1527,0xb11e1d,0xee4821,0xfb912f,0xffd66c,0xfff0a3];
const umber=[0x361526,0x69232a,0x9f3729,0xc95b34,0xf1a64a];

// 沿每缕鬃发平行移动椭圆截面，形成饱满的发根、浅发沟和逐渐变细的发梢。
export function lock(g,bone,points,w,pal,opt={}){
 const {thick=.59,twist=.26,n=28,m=14,guide=[1,0,0],material='Silk',tip=.978,sharp=.804}=opt;
 const fn=typeof points==='function'?points:t=>curve(points,t);
 const shade=g.rand()*.122-.061;
 g.tube(material,bone,t=>fn(t),n,m,(t,u,v)=>{
  const width=typeof w==='function'?w(t):w*max(.00008,sin(.057+t*(PI-.057)))**sharp*(1.34-.787*t);
  const a=pow(u,.886),b=pow(v,1.176),theta=twist*(t-.325);
  const z=b*(thick+.064*cos(a*8-t*5))-.179*a*a;
  const h=.068+.921*t*tip+.089*abs(a)+.045*sin(t*4.29+u*4);
  let color=typeof pal==='function'?pal(t,a,b):grad(pal,h);
  color=scale(color,.884+.113*v+.093*cos(a*5+t*4)+shade);
  return [width*(a*cos(theta)-z*sin(theta)),width*(z*cos(theta)+a*sin(theta)),color,[a,t],-abs(a)*.194*width];
 },guide);
}
function fringe(g){
 const {skull:p,H:k,kid,high}=g;
 const o=local(p,0,kid?.111:0,.009,k);
 const wave=[
  [[-.075,.216,-.165],[-.012,.284,-.055],[.077,.271,.05],[.096,.195,.184],[.076,.125,.23],[.045,.079,.236]],
  [[-.096,.197,-.117],[-.088,.255,-.035],[-.047,.232,.082],[-.062,.147,.194],[-.102,.089,.211],[-.157,.068,.186]],
  [[-.038,.165,-.161],[-.108,.238,-.107],[-.136,.247,-.033],[-.166,.177,.088],[-.203,.107,.099]],
  [[.059,.197,-.171],[.107,.249,-.106],[.162,.217,-.037],[.19,.148,.048],[.213,.094,.031],[.198,.055,-.044]]
 ];
 for(const [j,l] of wave.entries()){
  const line=l.map(([x,y,z],i)=>o(x*(high?.936:1),y+(kid?.026:.011),z+(i>2&&kid?.019:0)));
  const w=(j<2?.062:.047)*k*(kid?1.18:1);
  lock(g,'crest',line,w,high?(j===0?red:wine):(kid?cocoa:wine),
   {guide:[0,.59,.78],thick:.727,n:26,m:16,twist:j%2?.467:-.423});
  for(let i=0;i<2;i++){
   const off=i?.419:-.364;
   const ctrl=line.map(([x,y,z],m)=>[x+w*off+.007*sin(m*1.377),y+w*.31,z+.029*sin(m*.76)]);
   lock(g,'crest',ctrl,w*(i?.287:.364),high&&j===0?amber:high||j%2?red:umber,
    {thick:.57,n:20,m:10,guide:[0,.413,1],twist:.336,tip:.924});
  }
 }
 // 耳根处朝后翻的鬃尖与额前的卷发同动。
 for(let i=0;i<(kid?4:6);i++){
  const a=i/5,rx=(a-.5)*.24;
  const rise=kid?.104:high?.32:.163;
  const l=high?.376:kid?.216:.29;
  const line=[[rx*.23,.176,-.116],[rx*.732,.227,-.174],[rx,.224+rise*.44,-l*.669],[rx*.93,.24+rise*(.448+.29*sin(i*2.7)),-l],[rx*.62,.226+rise*(.56+.433*cos(i*3.03)),-l*1.12]];
  lock(g,'crest',line.map(a=>o(...a)),k*.051,high?(i%2?red:amber):kid?umber:wine,{twist:.25*sin(i),n:23,m:12});
 }
}
function mane(g){
 const {high,kid,W:k}=g;
 const root=[
  [2.148,.785],[2.102,.69],[2.047,.62],[1.967,.56],[1.901,.487],
  [1.813,.396],[1.761,.31],[1.716,.217],[1.646,.14],[1.611,.057],[1.574,-.055]
 ];
 const pt=(x,y,z)=>[x*k,g.N(y),g.Z(z,y)];
 const centers=root.map(([y,z])=>pt(0,y,z));
 for(let i=0;i<root.length;i++)g.bone('mane'+i,i<2?'skull':i<7?'neck':'withers',centers[i]);
 // 紧贴颈背的底绒用连续权重连接，外面的披鬃可以分束翻动。
 const bind=u=>neckWeights(g,curve(centers,u)[1]);
 lock(g,bind,centers,t=>k*(.123+.037*sin(PI*t))*max(.002,sin(PI*(.052+.948*t)))**.42,
  high?wine:cocoa,{guide:[1,0,0],n:43,m:22,thick:1.101,twist:0,tip:.581});
 const runs=[
  [[2.105,.789],[2.337,.647],[2.412,.466],[2.393,.224],[2.493,.114],[2.586,.131]],
  [[2.116,.766],[2.266,.58],[2.309,.323],[2.201,.087],[2.257,-.116],[2.318,-.187]],
  [[2.054,.651],[2.194,.47],[2.176,.22],[2.034,.025],[2.059,-.219],[2.166,-.324]],
  [[1.94,.527],[2.085,.301],[1.961,.133],[1.887,-.114],[1.944,-.371],[2.083,-.416]],
  [[1.819,.409],[1.931,.138],[1.866,-.071],[1.778,-.221],[1.781,-.4],[1.872,-.532]],
  [[1.772,.267],[1.809,.033],[1.694,-.181],[1.617,-.371],[1.661,-.579]]
 ];
 const transform=(j,t,y,z)=>{
  const h=high?1:kid?.429:.677;
  const [v,u]=runs[j][0];
  const base=(v-.628*(u-z));
  return [high?y:base+(y-base)*h+.07*t*(kid?1:.32),u+(z-u)*(high?1:kid?.645:.862)];
 };
 for(let i=runs.length-1;i>=0;i--){
  const row=runs[i],id='mane'+min(10,i*2);
  const blade=(v,yOff,zOff)=>row.map(([y,z],j)=>{
   const f=j/(row.length-1);
   const [Y,Z]=transform(i,f,y,z);
   return pt(v*(.079*sin(f*PI)+.121*f),Y+yOff*sin(PI*f)+.025*v*f,Z+zOff*f);
  });
  const a=blade(0,0,0),pal=high?(i%2?red:amber):i<3?red:umber;
  lock(g,id,a,(high?.137:.132)*k,pal,{n:31,m:18,thick:.727,twist:.137,guide:[1,0,0],tip:high?.991:.864});
  for(const s of [-1,1]){
   const p=blade(s,-.026,s*.067).map(([x,y,z],j)=>[x,y+(s===1?-.056:.026)*j/6,z]);
   lock(g,id,p,.083*k,high?(i%2?amber:red):kid?umber:wine,{n:27,m:12,thick:.591,twist:.16*s,guide:[s,0,0],tip:high?1:.894});
   if(!g.compact)lock(g,id,blade(s*.61,.054,.03*s),.033*k,pal,{n:23,m:8,thick:.491,twist:.168*s,guide:[s,0,0]});
  }
 }
 // 贴着颈侧下垂的主发束，内层顺着肩线弯曲，外层带一点回锋。
 const sides=[
  [[.047,2.117,.842],[.167,2.205,.692],[.209,2.168,.538],[.221,2.064,.377],[.267,2.031,.221],[.248,2.122,.095]],
  [[.068,2.092,.796],[.172,2.118,.644],[.241,2.012,.539],[.272,1.96,.331],[.264,1.997,.191]],
  [[.073,2.014,.791],[.211,2.058,.649],[.243,1.937,.528],[.237,1.799,.404],[.297,1.766,.245],[.305,1.822,.151]],
  [[.108,2.044,.611],[.174,2.013,.46],[.233,1.917,.326],[.241,1.869,.16],[.235,1.937,-.018]],
  [[.087,1.966,.674],[.227,1.889,.523],[.234,1.765,.391],[.275,1.701,.157],[.257,1.771,.014]],
  [[.087,1.872,.611],[.223,1.819,.432],[.263,1.68,.267],[.303,1.594,.106],[.319,1.58,-.067],[.317,1.663,-.161]],
  [[.119,1.834,.407],[.219,1.726,.263],[.241,1.616,.094],[.279,1.622,-.111],[.271,1.726,-.289]],
  [[.04,1.726,.258],[.177,1.649,.153],[.236,1.558,-.033],[.286,1.514,-.263],[.289,1.593,-.37]],
  [[.07,1.642,.244],[.167,1.531,.084],[.282,1.427,-.041],[.329,1.432,-.244],[.326,1.539,-.379]]
 ];
 for(const s of [-1,1])for(let i=sides.length-1;i>=0;i--){
  const id='mane'+min(10,Math.round(i*1.216));
  const path=sides[i].map(([x,y,z],j)=>{
   const u=j/(sides[i].length-1);
   return pt(x*s,y+(high?.092:kid?-.036:-.071)*u+.049*sin(4.683*i)*u,z+(kid?.106:high?-.169:-.009)*u*u);
  });
  const w=(i%2?.082:.102)*k;
  const pal=high?(i%3===0?red:wine):(kid?cocoa:wine);
  const opt={twist:s*(.204+.157*sin(i*3.79)),n:27,m:12,thick:.621,guide:[s,.087,.07]};
  lock(g,id,path,w,pal,opt);
  for(const offset of [-1,1]){
   const fine=path.map(([x,y,z],j)=>{
    const u=j/(path.length-1);
    return [x+s*w*.446*sin(PI*u),y+w*.411*offset+.016*sin(i+u*5.122),z+.027*offset*u-.036*cos(i*4.338)*u];
   });
   lock(g,id,fine,w*(offset>0?.459:.351),high&&i%2===0&&offset>0?amber:high?red:umber,
    {...opt,n:23,m:8,twist:-.11*s,thick:.68,tip:high?.984:.848});
  }
 }
}
function tail(g){
 const {kid,high}=g;
 const pts=kid?[
  [0,1.474,-.942],[.012,1.428,-1.207],[.075,1.223,-1.35],[.132,1.037,-1.429],
  [.219,.867,-1.516],[.26,.811,-1.681],[.221,.869,-1.824],[.188,1.023,-1.847]
 ]:high?[
  [0,1.463,-.962],[.081,1.59,-1.237],[.13,1.562,-1.491],[.206,1.329,-1.704],
  [.333,1.173,-1.958],[.366,1.319,-2.203],[.291,1.576,-2.372],[.174,1.779,-2.315]
 ]:[
  [0,1.446,-.956],[.026,1.358,-1.208],[.074,1.122,-1.32],[.158,.851,-1.45],
  [.209,.598,-1.534],[.246,.438,-1.72],[.281,.357,-1.896],[.295,.419,-2.091]
 ];
 const path=pts.map(([x,y,z])=>[x*g.W,g.Y(y),z*g.L]);
 for(const [i,p] of path.entries())g.bone('tail'+i,i?'tail'+(i-1):'barrel',p);
 const bind=t=>segments('tail',7,t);
 const W=kid?.125:high?.198:.168;
 lock(g,bind,t=>curve(path,t),W,kid?cocoa:high?red:wine,{guide:[1,0,0],n:52,m:22,thick:.921,twist:.602});
 const count=high?14:kid?10:12;
 for(let j=0;j<count;j++){
  const alpha=j/count*PI*2,t=cos(alpha),v=sin(alpha),ju=1.773*j;
  const r=W*(.694+.225*g.rand()),h=high?.256:kid?.049:.087;
  const route=path.map(([x,y,z],i)=>{
   const u=i/7,ratio=ease(0,.274,u);
   const a=alpha+sin(i*.76+.346)*.428+u*.284;
   const taper=1-ease(.53,1,u)*(high?.309:.592);
   const dx=r*cos(a)*ratio*taper,dy=r*sin(a)*ratio*taper;
   const f=ease(.592,1,u)*g.L;
   return [x+dx+f*v*.096,y+dy+.042*sin(ju+u*7)*ratio+f*(.793*t*h+.066*sin(ju)),
    z+.048*cos(1.43*i+ju)*ratio+f*(.097*sin(ju)+.078*t)];
  });
  const col=kid?(j%2?cocoa:umber):high?(j%3===0?amber:j%3===1?red:wine):(j%4?wine:red);
  const w=W*(.574+.168*g.rand());
  const tip=(high?.709:.56)+.227*g.rand();
  lock(g,bind,route,w,col,{n:45,m:12,thick:.686,twist:.838*v,tip,guide:[cos(alpha),sin(alpha),0]});
  if(!g.compact||j%2===0){
   const fine=route.map(([x,y,z],i)=>[x+t*w*.468,y+v*w*.628+.01*cos(j*3.1+i)*i*.186,z-.041*sin(i*.77)]);
   lock(g,bind,fine,w*.428,high&&j%2===0?amber:col,{n:34,m:9,thick:.586,twist:.326*v,tip:tip+.092,guide:[t,v,0]});
  }
 }
}
export function hair(g){
 fringe(g);mane(g);tail(g);
}
