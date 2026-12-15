import {PI,tau,sin,cos,sqrt,exp,abs,max,min,bell,ease,pow,lerp,tint,add,scale,rotate} from './geometry.mjs';

import {clip} from './jewelry.mjs';

export function face(g,form){
 const {head:origin,headSize:k,stage}=form;
 const baby=stage==='baby';
 const pos=(x,y,z)=>add(origin,[x*k,y*k,z*k]);
 const height=.752;
 g.bone('head','base',origin);
 function profile(y) {
  const b=min(1,max(-1,y/height));
  const w=max(.00001,1-abs(b)**2.044)**.407;
  const cheek=bell(b+.275,0,.44);
  return [w*(.924-.123*b+.091*cheek-.031*bell(b-.19,0,.39)), w*(.817-.035*b),.014-.041*b];
 }
 // 把鼻梁、双颊、鼻孔凹槽和微笑直接雕在同一个连续的头面曲面上。
 const dist=(x,y)=>(abs(x/.43)**2.26+abs((y+.067)/.383)**2.26)**(1/2.26);
 function smile(t){return -.211-.068*sin(t*PI)**.81-.013*t+.017*t**4;}
 function pit(x,y){
  const u=abs(x)-.182,v=y-.047-.34*u;
  return bell(u,v,.047,.024);
 }
 function relief(x,y){
  const h=abs(x),d=dist(x,y);
  const nose=.105*exp(-1.07*d*d)+.185*exp(-.826*d**4)-.021*bell(d-1.12,0,.124,1);
  const cheeks=.105*bell(h-.607,y+.162,.242,.234);
  const socket=.022*bell(h-.514,y-.174,.134,.069);
  const lip=.026*bell(h-.112,y+.183,.117,.127);
  const dimple=.012*bell(x,y+.119,.017,.089)+.011*bell(0,y-smile(min(1,h/.19)),1,.018)*(1-ease(.175,.217,h));
  return nose+cheeks+lip-socket-.042*pit(x,y)-dimple;
 }
 function front(x,y){
  const [w,d,z]=profile(y);
  return z+d*sqrt(max(0,1-x*x/(w*w)))+relief(x,y);
 }
 const onFace=(x,y,h=0)=>pos(x,y,front(x,y)+h);
 const n=106,m=172;
 g.patch('Velvet','head',n,m,(u,v)=>{
  const y=height*sin(PI*(u-.5)),[w,d,z]=profile(y);
  const a=v*tau-.555*sin(v*tau),f=cos(a),x=w*sin(a),h=abs(x),fade=ease(0,.27,f);
  const p=pos(x,y,z+d*f+fade*relief(x,y));
  let c=tint(0xce8756,0xe8a97e,ease(-.78,.08,y));
  c=tint(c,0xffca99,.80*bell(h-.506,y+.188,.458,.297)*fade);
  c=tint(c,0xe9a173,.44*bell(x,y-.446,.667,.368));
  const glow=bell(h-.655,y+.103,.176,.117);
  c=tint(c,0xff8784,.93*glow*fade);
  c=tint(c,0xff796f,.26*bell(h-.622,y+.108,.243,.15)*fade);
  const q=dist(x,y);
  const muzzle=tint(0x965c42,0xb47c65,ease(-.34,.192,y));
  c=tint(c,muzzle,(1-ease(.792,1.153,q))*fade);
  c=tint(c,0xe9ba95,.095*bell(q-.937,0,.103,1)*ease(.025,.324,y)*fade);
  c=tint(c,0xffcfac,.12*bell(h-.609,y+.224,.275,.228)*fade);
  c=tint(c,0x522414,fade*(.85*pit(x,y)+.52*bell(h-.529,y-.16,.134,.042)));
  c=tint(c,0x9d5a40,fade*.33*bell(x,y+.115,.019,.106));
  return [p,c,1-.56*fade*ease(1.05,.64,q)];
 });
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  const ear='ear_'+side,eye='eye_'+side;
  const at=pos(s*.657,.498,.04),tilt=[-.159,s*.33,-s*.375];
  g.bone(ear,'head',pos(.572*s,.397,-.038));
  g.oval('Velvet',ear,at,scale([.232,.241,.179],k),
   (x,y,z)=>tint(tint(0xd59265,0xac704e,.65*ease(-.23,.56,y)),0x6d3925,ease(.42,.93,z)),
   tilt,29,44,(x,y,z)=>[x,y,z-.642*ease(.439,1,z)**1.28]);
  g.bone(eye,'head',onFace(s*.53,.182));
  // 朝上弯的亮黑笑眼。两端收细，眼角和高光跟随眼睑。
  const width=baby?.274:.249;
  const brow=t=>{
   const x=s*(.523+(t-.5)*width),y=.132+.054*sin(PI*t)+.002*t;
   return onFace(x,y,.017);
  };
  g.tube('Glaze',eye,brow,36,18,(t,x,z)=>{
   const a=max(.0001,sin(PI*t))**.46;
   return [x*a*k*.041,z*a*k*.042,tint(0x25110f,0x481d17,.66*ease(-.5,.9,x*s)),0];
  });
  const point=brow(s<0?.563:.427);
  g.oval('Glaze',eye,add(point,scale([-.004,.017,.041],k)),scale([.026,.011,.006],k),0xfffdf8,[0,.46*s,.09],9,16,null,0);
  // 口鼻宽而短，鼻孔嵌入面部，并让吻部的绒毛在鼻翼边缘逐渐变短。
  const mid=onFace(s*.182,.047,.016);
  g.oval('Velvet','head',mid,scale([.052,.029,.017],k),
   (x,y,z)=>tint(0x351611,0x783c28,.36*(1-z)),[-.214,.437*s,.24*s],17,29,null,.04);
  g.line('Velvet','head',t=>{
   const x=s*.199*t,y=smile(t);
   return onFace(x,y,.007);
  },0x552617,t=>k*(.0047+.0026*sin(PI*t))*(1-ease(.873,1,t)),28,9);
 }
 g.line('Velvet','head',t=>onFace(0,lerp(-.215,.0,t),.008),
  0x572915,t=>k*(.0068-.0026*t)*(1-ease(.584,1,t)),28,9);
 g.bone('mouth','head',onFace(0,-.212,.036));
 g.bone('jaw','head',onFace(0,-.211,.009));
 g.oval('Velvet','jaw',onFace(0,-.227,.007),scale([.060,.027,.014],k),0x6a2c23,[.35,0,0],14,22,null,.02);
 return {pos,front,onFace};
}

export function bow(g,form,head){
 const {stage,headSize:k}=form;
 const b=stage==='baby'?.783:stage==='ascend'?.965:1;
 const factor=b*k;
 const root=head.pos(-.673,.517,.395);
 const angle=[-.288,-.454,.436];
 const place=(x,y,z)=>add(root,rotate(scale([x,y,z],factor),angle));
 g.bone('bow','head',root);
 for(const s of [-1,1]){
  g.patch('Velvet','bow',27,31,(t,v)=>{
   const width=.063+.117*ease(.015,.768,t);
   const p=t<.70?1:sqrt(max(.00001,1-((t-.70)/.30)**2));
   const a=tau*v,c=cos(a),y=pow(sin(a),.88);
   const x=s*(.018+.342*t);
   const h=p*width*y*(.928+.066*sin(t*PI));
   const ridge=bell(y,.03,.20,1)*ease(.8,.19,t)*ease(.0,.30,c);
   const z=p*(.078+.006*cos(t*PI))*pow(c,.74)-.053*ridge-.072*t+.008*sin(3*y+t*4);
   const col=tint(tint(0xed6680,0xff9ca9,ease(.12,.81,t)),0xc95066,.58*ridge+.28*(1-ease(0,.44,t)));
   return [place(x,h,z),col,.91];
  },s===1);
 }
 g.oval('Velvet','bow',place(0,0,.034),scale([.08,.099,.085],factor),0xf98598,angle,24,32,
  (x,y,z)=>[pow(x,.748),pow(y,.829),pow(z,.80)]);
 clip(g,form,place,factor);
 const lock=place(-.005,-.059,.028);
 g.bone('bell','bow',lock);
 const chime=(x,y,z)=>add(lock,scale([x,y,z],factor));
 const metal=stage==='ascend'?0xe9a14d:0xfbc274,sea=stage==='baby'?0x71d2ce:0x84ded9;
 const loop=(t,x,y,r)=>chime(x+.72*r*cos(tau*t),y+r*sin(tau*t),.038+.14*r*cos(tau*t));
 g.line('Bell','bell',t=>loop(t,0,-.046,.043),metal,.008*factor,28,8);
 g.oval('Bell','bell',chime(0,-.14,.043),scale([.081,.078,.081],factor),
  (x,y)=>tint(0x428f94,sea,ease(-.80,.6,y)),[0,0,0],18,31);
 g.line('Bell','bell',t=>chime(.081*sin(tau*t),-.14,.043+.081*cos(tau*t)),0xb0ece6,.0051*factor,36,8);
 g.oval('Glaze','bell',chime(0,-.16,.122),scale([.014,.014,.006],factor),0x432725,[0,0,0],10,16);
 g.line('Glaze','bell',t=>chime(0,-.14-.075*sin(lerp(.24,1.52,t)),.043+.080*cos(lerp(.24,1.52,t))),0x39211d,.0036*factor,16,6);
}
