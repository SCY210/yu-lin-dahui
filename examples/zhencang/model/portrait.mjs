import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot} from './core.mjs';
// 颧、眼窝、鼻梁、口鼻垫在一张连续曲面上雕刻，避免附着式的鼻梁和球形口鼻。
import {marks} from './painting.mjs';
import {whiskers} from './whiskers.mjs';
function skull(g){
 const {head:p,kid}=g;
 const profile=[[-.408,.002,.003,kid?.218:.337],[-.385,.106,kid?.145:.11,kid?.218:.271],[-.344,.173,.238,.174],[-.303,.215,.282,.146],[-.251,.26,.324,.113],[-.193,.29,.34,.086],[-.131,.341,.349,.048],[-.071,.379,.339,.022],[-.012,.392,.338,.009],[.06,.384,.34,.003],[.135,.371,.333,-.002],[.215,.33,.298,-.021],[.289,.269,.234,-.025],[.347,.151,.146,-.046],[.369,.001,.001,-.059]];
 const ymap=y=>y<0&&kid?y*.822:y;
 const profileAt=y=>{
  for(let i=1;i<profile.length;i++)if(profile[i][0]>=y)return curve(profile,(i-1+sat((y-profile[i-1][0])/(profile[i][0]-profile[i-1][0])))/(profile.length-1));
  return profile.at(-1)
 };
 function surface(y,a){
  const [,w,h,z]=profileAt(y),dx=sin(a),f=cos(a),x=w*dx*(kid?1.086:1),q=abs(x),front=sat(f*3.2);
  const nose=bell(x,y+.164,.118,.145),cheek=bell(q-.262,y+.107,.111,.094);
  const orbital=bell(q-.18,y-.021-(q-.183)*.29,kid?.13:.098,kid?.088:.056);
  const brow=bell(q-.156,y-(kid?.143:.085)-(q-.146)*(kid?.11:.43),.153,.047);
  const peak=bell(q-.062,y-.112,.054,.096);
  const fold=bell(q-.117+.28*y,y+.074,.013,.081);
  const m=bell(q-.094,y+.233,.102,.069),chin=bell(x,y+.35,.15,.043);
  const smile=-.277-.039*sat(q/.149)+.011*cos(22*q);
  const cleft=bell(y-smile,0,.009)*ease(.196,.13,q);
  let b=z+f*h;
  if(f>0)b+=front*((kid?.074:.118)*nose+.042*cheek-.038*orbital+.064*brow+.032*peak-.015*fold
      +m*(kid?.074:.094)+chin*.036-.025*cleft-.022*bell(x,y+.254,.012,.054)
      +.019*bell(q-.196,y+.056-(q-.2)*.34,.073,.023)-.012*bell(q-.123,y-.122-(q-.15)*.52,.149,.015)-.013*bell(q-.027-y*.238,y-.113,.014,.134)+.032*bell(q-.147,y+.217,.066,.094)+.022*bell(q-.107,y+.156,.028,.05));
  let c=at(coal,.32+.099*dx*dx+.081*sin(q*37-y*6)+.28*peak+.202*brow-.43*orbital+.18*nose+.14*cheek-.29*fold);
  c=tint(c,0xcacdd1,(.94*bell(q-.094,y+.248,.128,.088)+.49*chin)*front);
  c=tint(c,0x0d1020,(.58*bell(q-.122+.23*y,y+.063,.022,.092)+cleft+.94*bell(x,y+.231,.013,.051))*front);
  c=tint(c,0xc2c5cc,.88*bell(q-.199,y+(kid?.075:.033)-(q-.2)*.34,.071,.016)*front);
  c=tint(c,0xafa9a7,.73*bell(q-.156,y-(kid?.15:.122)-(q-.139)*.45,.05,.024)*front);
  const ext=kid?0:(g.high?.079:.046)*ease(-.339,-.408,y)*bell(x,0,.081);
  const v=p(x,ymap(y)-ext,b-(kid?.066*ease(.026,-.175,y):0));
  return [v,tint(0x10111a,tint(0xbbbcc6,0xf6f1ec,.562*m+.62*chin),ease(-.17,.799,f)),[x/.441,.5-y/.882]];
 }
 g.patch('Visage',t=>blend('Head','Chin',ease(-.293,-.342,lerp(-.408,.369,t))),128,216,(t,v)=>surface(lerp(-.408,.369,t),v*tau));
 g.snout=(x,y,d=0)=>{
  const w=profileAt(y)[1]*(kid?1.086:1);
  return add(surface(y,Math.asin(max(-1,min(1,x/w))))[0],[0,0,d*p.k]);
 };
 for(const s of sides){
  for(let i=0;i<6;i++){
   const h=i*.046,r=g.rand()*.066;
   plait(g,'Head',p.seq([[s*.191,.044-h,.165],[s*.315,.038-h,.123],[s*(.406-.011*i),.038-h*1.14,.073],[s*(.452-.013*i+r),.072-1.42*h,-.036]]),[s*.52,0,.85],.051*p.k,.037*p.k,coal,{lit:-.168+i*.019,n:13,m:9,kind:'Mane',root:.01});
  }
 }
}
function eyes(g,s){
 const {kid,high,head:p}=g;
 const X=kid?.185:.17,Y=kid?.006:.008,Z=kid?.321:.301;
 const w=kid?.096:.071,h=kid?.064:.043,r=kid?.059:.033,tilt=kid?.076:.357;
 const e=frame(p(s*X,Y,Z),p.k,[0,s*.479,s*tilt]);
 const bone='Eye'+s;
 g.bone(bone,'Head',e());
 const arch=x=>sqrt(max(0,1-x*x))*(kid?1:.961-.21*abs(x));
 const cap=(u,v)=>.003+.029*(1-u*u-v*v*.81);
 const q=(u,v,z=0)=>e(s*w*u,h*v,cap(u,v)+z);
 for(const outer of [true,false]){
  const scale=outer?1.134:1;
  g.patch(outer?'Ink':'Glass',bone,19,60,(t,v)=>{
   const a=tau*v,u=sin(a)*t,b=cos(a)*t*(kid?1:.974-.2*abs(u)),f=kid?1:1-.23*sat(b);
   const c=tint(0x261a21,kid?0x9b7b62:0x9c6a37,.115+.372*(1-u*u)-.452*b);
   return [q(u*scale,b*f*scale,outer?-.004:0),outer?0x08070b:c];
  },s===-1);
 }
 const iris=(u,v,d=0)=>q((u*r-(kid?.009-.007*s:.006))/w,(v*r+(kid?-.002:.002))/h,.003+d);
 const aim='Gaze'+s,pupil='Pupil'+s,reflex='Reflex'+s;
 g.bone(aim,bone,iris(0,0));g.bone(pupil,aim,iris(0,kid?.113:.156,.003));g.bone(reflex,aim,iris(0,.27,.005));
 g.patch('Iris',aim,21,56,(t,v)=>{
  const a=tau*v,u=t*sin(a),b=t*cos(a);
  const n=.06*sin(31*a+t*3)+.043*cos(51*a-4*t);
  let c=at([0x321620,0xc87717,0xffcb43,0xffffbf],.47-.526*b+n+.17*sin(t*7));
  c=tint(c,0x27150e,ease(.79,1,t)*.923);
  return [iris(u,b),0xffffff,[u,.5-.5*b]];
 },s===-1);
 g.patch('Ink',pupil,11,36,(t,v)=>{
  const a=tau*v,x=t*sin(a),y=t*cos(a);
  return [iris(x*(kid?.525:.464),y*(kid?.544:.532)+(kid?.113:.156),.0031),tint(0x060610,0x4a2d24,.23*sat(-y))];
 },s===-1);
 for(const [x,y,a] of [[-.317,.427,.147],[.061,.54,.055],[.546,-.464,.048]]){
  g.oval('Glow',reflex,iris(x*s,y,.005),scale([r*a,r*a,.004],p.k),a>.1?0xfffee9:0xffe6af,[],8,12);
 }
 for(const sign of [-1,1]){
  g.wire('Ink',bone,t=>{const x=sin(PI*(t-.5));return q(x,sign*arch(x)*(sign>0&&!kid?.74:1),.003)},t=>p.k*(.001+.0057*sin(PI*t)**.54)*(sign>0?1.36:.77),0x0d0a11,25,7);
 }
 // 让内眼睑贴住眼球，外侧逐渐过渡到颧骨上，在眨眼时由两组骨骼共同牵动。
 const lid=(t,v)=>{
  const a=v*tau,x=sin(a),z=cos(a),y=z*(kid?1:.974-.2*abs(x))*(z>0&&!kid?1-.23*z:1);
  const u=x*(1+.238*t),b=y*(1+(kid?.43:.52)*t);
  const origin=q(x,y,.002),ref=e(s*w*u,h*b,0),P=scale(sub(ref,p()),1/p.k);
  const edge=g.snout(P[0],P[1]*(kid&&P[1]<0?1/.822:1),-.037);
  const lift=sin(PI*t)*p.k*(z>0?.008:-.009);
  return add(origin,add(scale(sub(edge,origin),t),scale(e.vec([0,0,1]),lift)))
 };
 g.patch('Lid',t=>blend(bone,'Head',ease(0,1,t)),16,88,(t,v)=>{
  const x=sin(tau*v),y=cos(tau*v);
  const col=y<0?at([0x170e16,0x44333b,0x222536,0xc0c1c6,0x515663],t):at([0x0c0910,0x221b26,0x362e36,0x161522,0x363441],t);
  return [lid(t,v),tint(col,0x282636,ease(.21,.83,abs(x))),[x,t]];
 },s===1);
 // 眼角的水线、上眼睑下的反光
 g.wire('Rim',bone,t=>lid(.012,.328+.349*t),t=>p.k*(.00036+.0017*sin(PI*t)),(t,x,z)=>tint(0x513e3e,0xe6bf92,.461+.415*z),29,6);
 g.wire('Rim',reflex,t=>iris(s*(-.726+.793*t),.259+.155*sin(t*PI),.0035),t=>p.k*r*.026*sin(PI*t),0x89736e,18,5);
 for(let i=0;i<7;i++){
  const t=i/7,base=lid(.068,.084+t*.146);
  const dir=e.vec([s*(.009+.017*t),.008+.003*sin(4*t),.008]);
  g.wire('Ink',bone,[base,add(base,scale(dir,.484)),add(base,dir)],u=>.00155*p.k*(1-u),0x100d17,7,4);
 }
 // 外眼角向太阳穴的细毛和眉心分叉，避免成排的硬质眉片
 const random=i=>.5+.5*sin(i*83.17+i*i*4.912+s*.369);
 if(!kid)for(let i=0;i<(g.lite?8:29);i++){
  const t=i/(g.lite?8:29),r0=random(i),u=.081+t*.175+.009*sin(22*i);
  const b=kid?.109-.783*(u-.165)**2:.063+.448*(u-.151);
  const path=[[u,b-.013,-.017],[u+.016,b+.018*r0,-.004],[u+.037,b+.026+.018*r0,kid?-.001:.002],[u+.062+.019*r0,b+.032+.042*r0,-.003]];
  const P=path.map(([x,y,d])=>g.snout(x*s,y,d));
  plait(g,'Head',P,[s*.3,.17,1],p.k*(.0028+r0*.003),p.k*.002,coal,{kind:'Mane',lit:-.192+.243*r0,n:9,m:6,root:.046});
 }
 if(!kid)for(let i=0;i<10;i++){
  const u=.098+.0041*i,d=random(i+2),b=(kid?.132:.052)+.013*i/13+.012*d;
  const P=[g.snout(s*u,b,-.003),g.snout(s*(u+.006*d),b+.016,.001),g.snout(s*(u-.004+.017*d),b+.027+.015*d,.002),g.snout(s*(u-.031+d*.038),b+.048+.052*d,-.001)];
  plait(g,'Head',P,[s*.3,.17,1],p.k*(.0014+d*.0014),p.k*.002,[0x141521,0x423e49,0x9b989b,0xeee2cf],{kind:'Mane',lit:-.125+d*.24,n:10,m:6,root:.16});
 }
}
function muzzle(g){
 const {head:p,kid,snout:S}=g,K=p.k,M=kid?.856:1;
 const f=(x,y,z)=>S(x*M,y,z);
 g.wire('Ink','Head',t=>f(0,-.196-.072*t,.003),t=>K*(.001+.003*sin(t*PI)),0x160e16,12,6);
 for(const s of sides){
  g.wire('Ink','Head',t=>{
   const x=.158*t;return S(x*s,-.277-.039*sat(x/.149)+.011*cos(22*x),.009)
  },t=>K*(.001+.005*sin(t*PI)),0x18111b,26,6);
  for(const [x,y,r] of marks(kid)){
   const a=S(s*x,y,.0007);
   g.oval('Pore','Head',a,scale([r,r*.638,r*.347],K),0x241d28,[0,s*.412,s*.311],6,9);
  }
  whiskers(g,s);
 }
 const ctr=S(0,-.165,.019);
 const q=frame(ctr,K*M,[-.17,0,0]);
 // 鼻镜表面随鼻翼卷入鼻孔，鼻中沟一直延伸至上唇。
 const surface=(u,v)=>{
  const a=tau*v,b=(u-.5)*PI,y=sin(b),x=sin(a)*cos(b),z=cos(a)*cos(b);
  const W=abs(x),f=sat(z*4),d=y-.13-(W-.647)*.802;
  const hole=bell(W-.651,d,.179,.235);
  const rim=bell(W-.692,d-.209,.246,.218);
  const bridge=bell(x,y-.162,.302,.67);
  const depth=.046*z+.004*W+f*(.013*rim-.026*hole+.004*bridge-.004*bell(x,y+.371,.061,.477));
  const color=tint(at([0x100a13,0x281a25,0x49323b,0x695256],.18+.318*sat(y)+.165*z+.15*rim+.061*sin(103*x)*sin(67*y)),0x07040a,hole);
  return [q(.097*x*(.923+.504*y),.056*y+.023*x*x-.019*bell(x,y-.756,.44,.321),depth),color,[x,u]];
 };
 g.patch('Nose','Head',56,96,surface);
 for(const s of sides){
  const A=(x,y,z)=>q(x*s,y,z);
  const lip=[A(.025,-.022,.039),A(.036,-.001,.046),A(.059,.017,.043),A(.078,.025,.036),A(.095,.021,.014)];
  g.wire('Nose','Head',lip,t=>.0062*K*M*sin(t*PI)**.52,(t,x,d)=>tint(0x291e28,0x8b7170,.371+.298*d),22,8);
  const hole=[A(.029,-.021,.038),A(.038,-.012,.042),A(.056,.004,.041),A(.069,.008,.035),A(.084,.012,.021)];
  g.sweep('Pore','Head',hole,[s*.596,.155,1],t=>K*M*.0082*sin(t*PI)**.543,t=>K*M*.004*sin(t*PI),0x0b070b,19,8);
  g.wire('Nose','Head',[A(.002,.038,.027),A(.039,.042,.032),A(.07,.046,.026),A(.097,.024,.009)],t=>.003*sin(t*PI)**.411,0x725759,16,6);
 }
 g.wire('Pore','Head',[q(0,-.052,.014),q(0,-.031,.036),q(0,-.012,.043)],t=>K*M*.0029*(1-t),0x1b1019,11,5);

}
function ear(g,s){
 const {head:p,kid}=g,k=kid?1.295:.95,bone='Ear'+s;
 const q=frame(p((kid?.383:.362)*s,.181,-.017),p.k*k,[-.11,.79*s,-s*.754]);
 const width=y=>kid?.127:.121*(1-.86*y);
 const rim=a=>q(width(cos(a))*sin(a),.154*cos(a),.023+.026*cos(a)**2);
 g.patch('Coat',bone,21,36,(t,v)=>{
  const a=tau*v,b=PI*(t-.5),f=sin(b);
  const x=sin(a)*cos(b),y=cos(a)*cos(b);
  return [q(width(y)*x,.154*y,f*.067-.065*sat(f)**4),tint(0x191724,0x98686f,ease(.26,.88,f)*.587)];
 },true);
 g.wire('Coat',bone,t=>rim(t*tau),.021*k*p.k,(t,x,y)=>tint(0x242536,0x817978,.19+.29*y+.221*cos(t*tau)),35,11,q.vec([0,0,1]));
 for(let i=-3;i<4;i++)plait(g,bone,[q(.016*i,-.126,.018),q(.015*i,-.073,.045),q(.024*i,.061-.03*abs(i),.064)],q.vec([0,0,1]),.014*k,.012*k,[0x262636,0x685f6a,0xbcb3ac],{kind:'Mane',n:10,m:8,root:.12});
}
export function face(g){skull(g);for(const s of sides){eyes(g,s);ear(g,s)}muzzle(g)}
