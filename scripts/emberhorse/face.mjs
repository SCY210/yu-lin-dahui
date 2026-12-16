import {PI,tau,abs,max,min,cos,sin,sqrt,ease,bell,tint,grad,scale,blend,wire,gem,carnelian,basis,unit,sub,cross,add} from './form.mjs';
import {rowAt} from './body.mjs';

const brow=[0x4a1924,0xa54a2d,0xf29945,0xffdb82];
function sculpt(g){
 const {kid,high,fore:p}=g;
 // 头顶至下唇的横截面。幼驹的脑颅和面颊更饱满，鼻梁短，成年后下颌逐渐拉长。
 const rows=kid?[
  [-.282,.007,.002,.003],[-.263,.002,.102,.107],[-.212,-.003,.181,.181],
  [-.132,.0,.222,.226],[-.045,.007,.239,.238],[.059,.008,.221,.226],[.144,.012,.2,.202],
  [.211,.008,.173,.172],[.268,-.004,.145,.145],[.315,-.014,.14,.133],
  [.365,-.017,.143,.132],[.412,-.023,.124,.116],[.454,-.014,.088,.087],[.478,-.011,.036,.036],[.482,-.009,.003,.003]
 ]:[
  [-.274,.003,.004,.004],[-.253,-.033,.088,.099],[-.191,-.035,.152,.175],
  [-.105,-.027,.192,.225],[-.023,-.019,.202,.235],[.074,-.021,.197,.222],
  [.143,-.019,.178,.192],[.224,.002,.155,.16],[.317,.022,.126,.132],
  [.395,.024,.114,.117],[.454,.022,.121,.121],[.512,.021,.135,.13],
  [.572,.021,.127,.123],[.608,.026,.107,.099],[.634,.032,.069,.069],[.649,.036,.002,.003]
 ];
 const nose=kid?.392:.563,cy=kid?.013:.064;
 const profile=z=>rowAt(rows,min(rows.at(-1)[0],max(rows[0][0],z)));
 const shape=(y,z)=>{
  const [,v,w,h]=profile(z);
  const x=w*sqrt(max(.0002,1-((y-v)/h)**2));
  const brow=.016*bell(z-.075,y-.122,.102,.053)-.015*bell(z-.091,y-.059,.104,.061);
  const cheek=(kid?.016:.024)*bell(z-.061,y+.116,.103,.08);
  const flare=.015*bell(z-nose,y-cy,.071,.061);
  const bevel=.005*bell(z-.266,y-.104,.176,.05);
  return x+min(1,x*15)*(brow+cheek+flare+bevel);
 };
 const on=(s,z,y,d=0)=>p(s*(shape(y,z)+d),y,z);
 const forehead=(x,z,d=0)=>{
  const [,v,w,h]=profile(z);
  return p(x,v+h*sqrt(max(.001,1-(x/w)**2))+d,z);
 };
 g.bone('jaw','skull',p(0,-.077,kid?.166:.254));
 g.bone('mouth','skull',p(0,kid?-.043:-.02,rows.at(-1)[0]));
 const palette=kid?[0x693139,0x983f32,0xc96a40,0xf5a65f]:high?[0x3f1224,0x6a172b,0xa5202b,0xe14228]:[0x491826,0x78282a,0xab4430,0xd9753f];
 const mask=kid?[0x91453c,0xcc7552,0xf9bd86,0xffdfae]:high?[0x160e1c,0x221020,0x39202d,0x6b3032]:[0x201321,0x361d28,0x592c31,0x864533];
 const bind=(u,v)=>{
  const z=lerpZ(u),[,y,,r]=profile(z);
  const q=ease(kid?.194:.312,kid?.323:.499,z)*ease(kid?-.047:-.024,kid?-.119:-.094,y+cos(v*tau)*r);
  return blend('skull','jaw',q);
 };
 const lerpZ=t=>rows[0][0]+t*(rows.at(-1)[0]-rows[0][0]);
 g.patch('Coat',bind,107,94,(u,v)=>{
  const a=v*tau,b=cos(a),z=lerpZ(u),[,h,,r]=profile(z);
  const y=h+r*b;
  const x=shape(y,z)*Math.sign(sin(a)||1);
  let c=grad(palette,.548+.216*b+.052*sin(31*y+10*z));
  const lid=bell(z-.088,y-.071,kid?.099:.086,kid?.094:.061);
  c=tint(c,high?0x3c1020:0x5b2030,.825*lid);
  c=tint(c,kid?0xfcab70:0xf27236,.429*bell(z-.153,y+.041,.132,.064));
  c=tint(c,grad(mask,.585+.24*b-.113*sin(z*31)),ease(nose-.148,nose-.009,z));
  // 白流星沿鼻梁收窄，在鼻端渐隐。
  const star=bell(z-.116,0,.043,1);
  const w=(kid?.038:high?.009:.019)+(kid?.034:.024)*star+.009*sin(18*z+1.57)+.007*cos(z*29);
  const line=ease(w+.014,w-.003,abs(x+.006*sin(34*z)))*ease(.11,.81,b)*ease(-.135,.059,z)*ease(nose+.01,nose-.089,z);
  c=tint(c,high?0xffb042:0xffe6bc,line*(high?.796:.941));
  c=tint(c,0x59212b,.3*ease(-.13,-.82,b));
  return [p(x,y,z),c,[x*2.7,z+.265]];
 },true);
 for(const side of [-1,1]){
  const skin=(z,y,d)=>on(side,z,y,d);
  drawEye(g,skin,side);
  // 鼻孔包在鼓起的鼻翼中，边缘沿口鼻弧面走。
  const naris=(u,v,d)=>{
   const w=kid?.031:.039,h=kid?.019:.027;
   const z=nose+w*(.66*u+.566*v)-.006*u*u;
   const y=cy+h*(-.656*u+.937*v)-.008*u*u;
   return skin(z,y,d);
  };
  g.patch('Ink','skull',13,26,(t,v)=>{
   const a=tau*v,u=t*cos(a),z=t*sin(a);
   return [naris(u,z,.002+.005*t*t),tint(0x190f1b,0x6c3031,.53*t*t)];
  },side<0);
  wire(g,'Coat','skull',t=>naris(cos(t*tau),sin(t*tau),.006),t=>.0034+.0042*max(0,sin(t*tau)),kid?0xe4986c:high?0x542738:0x68353b,33,8);
  const mouth=t=>{
   const z=nose-(kid?.094:.101)+t*(kid?.174:.181);
   const v=(kid?-.054:-.019)-.021*sin(PI*t)+.002*t;
   return [z,v];
  };
  wire(g,'Ink','skull',t=>{const [z,y]=mouth(t);return skin(z,y,.0021)},t=>.0034*max(.001,sin(t*PI))**.45,0x3c1922,36,8);
  wire(g,'Coat','jaw',t=>{const [z,y]=mouth(.13+.82*t);return skin(z,y-.009,.003)},t=>.005*sin(PI*t),kid?0xf9a975:0x8e4a47,24,7);
  for(let i=0;i<3;i++){
   const h=i*.017;
   const z0=.066-.019*i;
   if(high){
    wire(g,'Gilt','skull',t=>skin(z0+.116*t,-.044-h+.014*sin(t*PI)-t*.013,.0026),t=>.0037*max(.001,sin(PI*t))**.619,i===1?0xffdb83:0xef8631,24,7);
   }
  }
  ear(g,side);
 }
 if(!kid){
  // 火形额钿，高光随弧面变化。主石嵌入额带的月牙之间。
  const center=forehead(0,.122,.009);
  const X=unit(sub(forehead(.005,.122),forehead(-.005,.122)));
  const Y=unit(sub(forehead(0,.109),forehead(0,.135)));
  const Z=unit(cross(X,Y));
  const pin=basis(center,X,Y,Z,p.k);
  const f=high?.039:.024;
  gem(g,'skull',pin,f,1.332*f,carnelian,.216);
  for(const s of [-1,1]){
   const line=(t,off)=>forehead(s*(.012+t*.127),.119+off-.073*t-.013*sin(PI*t),.005);
   wire(g,'Gilt','skull',t=>line(t,0),t=>.004+.0047*sin(t*PI),0xffbd53,32,8);
   if(high){
    wire(g,'Gilt','skull',t=>line(.992*t,.02*sin(PI*t)),.0033,0xffda73,23,7);
    wire(g,'Gilt','skull',t=>pin(s*(.024+.02*sin(PI*t)-.022*t),-.007-.079*t,.011-.013*t),
     t=>.005*max(.001,sin(t*PI))**.67,0xffca64,23,7);
    for(const i of [1,2,3])g.oval('Gilt','skull',line(i*.243,.0),[.009,.008,.009],0xffda78,[],9,12);
    wire(g,'Gilt','skull',t=>pin(s*.054*sin(t*PI)**.912,.073-.12*t,.016-.007*sin(t*PI)),
     t=>.0047*max(.0001,sin(PI*t))**.35,0xffbc53,26,8);
    wire(g,'Gilt','skull',t=>forehead(s*(.012+t*.082),.157-.025*sin(t*PI)-t*.014,.0038),
     t=>.0039*max(.001,sin(PI*t))**.49,0xf5a041,19,7);
   }
  }
 }
}
function drawEye(g,skin,s){
 const {kid,high,H:k}=g;
 const key=s>0?'eyeR':'eyeL';
 const w=kid?.096:high?.083:.081,h=kid?.084:high?.045:.054;
 const z0=kid?.092:.074,y0=kid?.06:.061;
 const tilt=g.tilt-(kid?.097:high?.362:.294);
 const at=(u,v,d)=>{
  const l=u*w,b=v*h;
  return skin(z0+l*cos(tilt)-b*sin(tilt),y0+l*sin(tilt)+b*cos(tilt),d);
 };
 const arch=u=>max(.00001,1-u*u)**(kid?.55:.784);
 const shape=(u,v)=>v*arch(u)*(v>0?1:.838);
 const lens=(u,v,a=.374)=>at(u,shape(u,v),h*(.081+a*arch(u)));
 g.bone(key,'skull',at(0,0,.006));
 const look=kid?.113:.145,radius=kid?.897:high?1.119:1.027;
 const color=high?[0x5c1420,0xc43719,0xff8e19,0xffde69]:[0x3b101f,0x812d1d,0xd66f26,0xffc149];
 g.patch('Eye',key,51,44,(t,q)=>{
  const a=q*tau,u=2*t-1,v=sin(a),z=cos(a);
  const x=(u-look)*w/(radius*h),y=(shape(u,v)-.025)/radius;
  const r=hypot2(x,y),phi=Math.atan2(y,x);
  let c=tint(0x713a3c,0xffe6ca,.64-.38*v);
  c=tint(c,0x231125,ease(1.088,.96,r));
  c=tint(c,grad(color,.54-.582*y+.046*sin(37*phi)+.039*sin(21*phi-4*r)),ease(.943,.834,r));
  c=tint(c,0x140d1b,ease(kid?.688:.569,kid?.571:.496,hypot2(x*(kid?.981:.876),y*1.059)));
  c=tint(c,0x20101e,ease(.561,1,v)*.826);
  c=tint(c,0x230f18,ease(.861,.997,abs(v)));
  return [lens(u,v,.372*max(0,z)),c,[u,.5+.5*v]];
 },s<0);
 wire(g,'Ink',key,t=>{
  const u=-1.173+t*2.179;
  return u<-.84?at(u,.744-1.318*(u+1.173),.0035):lens(u,1,.031);
 },t=>k*h*(kid?.136:.172)*max(.0001,sin(PI*t))**.451,0x230e19,39,9);
 wire(g,'Ink',key,t=>lens(-1+2*t,-1,.012),t=>k*h*.082*max(.001,sin(PI*t))**.46,0x4b2126,37,8);
 for(const [u,v,r] of [[look-.269*h/w,.361,.173],[look+.263*h/w,-.342,.067],[look+.346*h/w,.304,.058]]){
  const q=at(u,shape(u,v),h*(.088+.38*sqrt(1-v*v)*arch(u)));
  g.oval('Glint',key,q,scale([r*.64,r*.826,r],h*k),0xfffaeb,[],8,12);
 }
 for(let i=0;i<(kid?1:2);i++){
  const path=t=>{const u=-1.248+2.068*t;return at(u,.929+.311*cos(PI*(t-.536))+.154*i+u*u*-.094,.0057)};
  wire(g,high?'Gilt':'Coat','skull',path,t=>k*(i?.0038:.008)*max(.0001,sin(PI*t))**.57,(t,x)=>grad(brow,.536+.307*x+.142*cos(t*4.266)),31,8);
 }
}
const hypot2=(u,v)=>sqrt(u*u+v*v);
function ear(g,s){
 const {skull:p,H:k,kid,high}=g;
 const base=add(p,scale([s*.117,.16,-.036],k));
 const id=s>0?'earR':'earL';
 g.bone(id,'skull',base);
 const h=kid?.256:high?.321:.296;
 g.patch('Coat',id,31,34,(u,v)=>{
  const a=v*tau,d=sin(a),b=cos(a),r=max(.001,sin(PI*u))**.741*(1.498-.856*u);
  const x=.073*d*r;
  const inner=ease(.03,.61,b)*ease(.111,.32,u)*ease(.998,.943,u);
  const f=high?.073:.093;
  const q=add(base,scale([s*u*f+x,h*u-.064*(1-u),.045*b*r-.041*inner+.038*u+.029*u*u-s*.44*x],k));
  let c=grad(high?[0x491528,0x9b192a,0x4e1225,0x21121c]:[0x6a2929,0xa5452c,0x74312b,0x261320],u);
  c=tint(c,kid?0xffaf7b:0xec734a,inner*(.668-.21*sin(u*7)));
  c=tint(c,0xe69553,.586*ease(.949,.999,abs(d))*sin(PI*u));
  return [q,c,[d,u]];
 });
}
export {sculpt as face};
