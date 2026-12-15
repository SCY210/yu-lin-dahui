import {PI, sin,cos,tau,abs,pow,curve,sqrt,max,ease,tint,scale,rotate,add} from './geometry.mjs';

const gold=0xffcb71;
const pearl=(g,bone,p,r)=>g.oval('Bell',bone,p,[r,r,r],
 (x,y,z)=>tint(tint(0xa47451,0xf7e5d3,ease(-.78,.74,y)),0xfff9f4,.45*ease(.17,.95,z)),[0,0,0],9,14);

function star(g,bone,center,r,orientation,embroidered=false){
 const at=(x,y,z)=>add(center,rotate(scale([x,y,z],r),orientation));
 g.patch('Bell',bone,12,50,(u,v)=>{
  const a=v*tau,b=(u-.5)*PI;
  const lobes=.5+.5*cos(a*5),d=.455+.546*lobes**1.82;
  const w=d*max(.0001,cos(b));
  const high=.28*sin(b)+w*.125*lobes;
  const raised=.29*abs(sin(a*5))+.56*(.5+.5*cos(a*5+.69));
  return [at(w*sin(a),w*cos(a),high),tint(0xe98e35,0xffda80,.23+raised)];
 },true);
 for(let i=0;i<5;i++){
  const a=tau*i/5;
  if(embroidered){
   g.line('Bell',bone,t=>{
    const d=.086+.80*t;
    return at(d*sin(a),d*cos(a),sqrt(1-d*d)*.301+d*.118);
   },0xffefb5,.035*r,9,5);
  }else{
   for(let j=0;j<3;j++){
    const d=.31+j*.21;
    pearl(g,bone,at(d*sin(a),d*cos(a),sqrt(1-d*d)*.29+d*.13),r*.059);
   }
  }
 }
 pearl(g,bone,at(0,0,.305),r*.113);
}

export function clip(g,form,place,factor){
 // 贝壳朝外，扇骨由下端向外放射。发饰和铃舌使用不同的关节。
 const center=place(0,0,.103);
 const at=(x,y,z)=>add(center,rotate(scale([x,y,z],factor),[-.21,-.343,.082]));
 const fan=(t,x,z)=>{
  const a=x*1.15,groove=.5+.5*cos(24.4*a);
  const r=.011+t*(.171+.0087*groove);
  return at(sin(a)*r*(.901-.27*t**8),-.076+r*(cos(a)*.727+.273),z+.025*sin(PI*t*.84)+.0151*groove*t);
 };
 g.patch('Bell','bow',16,48,(u,v)=>{
  const angle=tau*v,x=sin(angle),h=cos(angle);
  const p=fan(u,x,.027*h*(.01+.99*sin(u*PI)**.6));
  const c=tint(0xf3899a,0xffe6d9,.12+.61*(.5+.5*cos(x*28))+.23*u);
  return [p,c];
 });
 g.line('Bell','bow',t=>fan(1,2*t-1,.006),gold,.0044*factor,43,7);
 for(const d of [-1,1])g.line('Bell','bow',t=>fan(t,d,.003),gold,.0046*factor,15,7);
 pearl(g,'bow',at(0,-.023,.067),factor*.036);
 if(!form.baby)star(g,'bow',place(.17,-.036,.10),factor*.089,[-.29,-.41,.295]);
}

export function pendant(g,form,toy,edge,factor){
 const q=factor;
 const at=(x,y,z)=>add(toy,scale([x,y,z],q));
 const face=t=>{
  const [x,y]=curve(edge,t<.5?t*2:2-2*t);
  const a=(x/.085)**2+((y-.304)/.173)**2;
  const z=.216*(1-.261*Math.exp(-a))*sqrt(1-.872**(2/.847))**.857;
  return at((t<.5?x:-x)*.872,y*.872,z+.006);
 };
 const count=form.baby?26:37;
 for(let i=0;i<count;i++){
  g.line('Velvet','heart',u=>face((i+.128+.732*u)/count),
   0xffe6b5,t=>q*.0084*(.52+.53*max(0,sin(t*PI))**.45),7,6);
 }
 star(g,'heart',at(0,.044,.213),.116*q,[0,0,.036],true);
 if(!form.baby){
  pearl(g,'heart',at(.139,.134,.184),.034*q);
  pearl(g,'heart',at(.13,.05,.22),.013*q);
  pearl(g,'heart',at(-.126,-.048,.207),.026*q);
 }
}

export function collar(g,form){
 const q=form.bodySize;
 g.bone('cape','base',[0,1.421*q,0]);
 const count=form.baby?12:15;
 // 领口有厚度，下摆逐瓣抬起，用法线外侧的细金线锁边。
 const edge=(u,a,offset=0)=>{
  const d=cos(count*a), wave=.5+.5*d;
  const front=ease(.73,1,cos(a)), back=ease(.08,-1,cos(a));
  const atHem=(.091+.016*back)*(1-wave)**1.21*u*u;
  const x=(.745+.216*u-atHem*.35+.058*sin(2.4*u)+offset)*sin(a);
  const z=(.757+.144*u+.072*sin(PI*u)-atHem*.196+.071*front*u+offset)*cos(a)-.028;
  const y=1.439-(form.baby?.203:.279)*u+atHem+.07*front*u-.139*back*u+.054*sin(PI*u)-.122*cos(a)**2*max(0,cos(a))*(1-u)**1.39+.024*(1-u);
  return scale([x,y,z],q);
 };
 const N=count*9;
 g.patch('Velvet','cape',14,N,(t,v)=>{
  const a=v*tau,b=PI-t*tau,u=.5+.5*cos(b);
  const outside=t>=.5;
  const bump=.015*pow(sin(-b),.458);
  const p=edge(u,a,bump);
  p[1]+=bump*.47*q;
  const c=tint(0x86d9c9,0xc8f9e1,.49+.198*cos(a*count)+.279*u);
  return [p,tint(c,0x469e96,outside?0:.24),.63];
 });
 const loop=(u,r,c,extra=0)=>g.line('Velvet','cape',t=>edge(u,t*tau,extra),c,r*q,count*11,8);
 loop(.103,.045,0xc5f7df,.037);
 loop(.986,.020,0xffdf98,.011);
 loop(.92,.0063,0xffefc6,.014);
 for(let j=0;j<count;j++){
  const a=j*tau/count;
  if(cos(a)>.960)continue;
  const p=edge(.71,a,.021);p[1]+=.021*q;
  pearl(g,'cape',p,q*(form.baby?.034:.044));
 }
}
