import {PI, sin,cos,tau,abs,pow,curve,sqrt,max,ease,bell,scale,tint,chain} from './geometry.mjs';

import {pendant,collar} from './jewelry.mjs';

export function shapeOf(stage){
 const baby=stage==='baby',tall=stage==='ascend';
 const headSize=baby?1.093:tall?.986:1,bodySize=baby?.875:tall?1.042:1;
 return {stage,baby,tall,bodySize,headSize,head:[0,1.319*bodySize+.72*headSize,.042]};
}

export function body(g,form) {
 const {bodySize:q,baby}=form;
 const at=(x,y,z)=>scale([x,y,z],q);
 g.bone('spine','base',at(0,.907,-.045));
 g.patch('Velvet','spine',43,67,(t,v)=>{
  const a=v*tau,b=(t-.5)*PI;
  const h=pow(sin(b),.935);
  const r=max(.0001,cos(b))**.748*(1-.184*h);
  const x=1.026*r*sin(a),z=.824*r*cos(a)-.054;
  const y=.899+.89*h;
  let c=tint(0xc5855e,0xe3a477,ease(.016,.768,y));
  c=tint(c,0xf5c999,.68*bell(x,y-.747,.63,.735)*ease(.31,.77,z));
  c=tint(c,0xcb8358,.57*bell(x,y-1.531,1.009,.143)*ease(-.25,.4,z));
  return [at(x,y,z),c];
 });
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  const foot='hindpaw_'+side, thigh='haunch_'+side;
  const hip=at(.43*s,.597,-.106);
  g.bone(thigh,'base',hip);
  g.oval('Velvet',thigh,hip,at(.277,.389,.297),(x,y)=>tint(0xc87b48,0xe6a16d,ease(-.8,.43,y)),[0,0,0],16,24);
  const sole=at(.496*s,.303,.636);
  g.bone(foot,'base',sole);
  // 软底脚掌，直接在表面压出两条趾缝。
  g.oval('Velvet',foot,sole,at(.300,.302,.232),(x,y,z)=>{
   const fade=ease(-.21,.65,z);
   const slit=bell(abs(x+.146*s*y)-.246,y-.643,.049,.299)*fade;
   return tint(tint(0xdb965e,0x9f624b,fade),0x57261a,slit*.92);
  },[.16,s*.135,-s*.208],34,54,(x,y,z)=>{
   const gap=bell(abs(x+.146*s*y)-.246,y-.682,.054,.327)*ease(.0,.30,z);
   return [pow(x,.944),pow(y,.956)*(1-.153*gap),pow(z,.936)*(1-.177*gap)];
  });
  const root='arm_'+side+'_';
  const links=[
   [.451,1.28,.177,.09],[.529,1.152,.346,.204],[.617,1.073,.571,.241],[.620,1.027,.766,.215],
   [.513,.974,.931,.195],[.363,.972,1.055,.173],[.251,.981,1.071,.003]
  ];
  const path=links.map(([x,y,z,w])=>[x*s*q,y*q,z*q,w*q]);
  for(let i=0;i<links.length;i++){
   const name=i===6?'forepaw_'+side:root+i;
   g.bone(name,'base',path[i].slice(0,3));
  }
  g.tube('Velvet',u=>chain(root,6,u).map(([id,w])=>[id===root+6?'forepaw_'+side:id,w]),
   u=>curve(path,u).slice(0,3),52,40,(t,x,z,frame)=>{
    const end=max(.00001,1-((t-.815)/.185)**2);
    const r=t<=.815?curve(path,t)[3]:q*.173*sqrt(end);
    const deltaY=(frame.p[1]+r*(x*1.03*frame.x[1]+z*frame.z[1]))/q;
    const seamFromTip=deltaY-1.026+(t-.84)*.224;
    const crease=bell(seamFromTip,0,.020,1)*ease(.708,.921,t);
    const color=tint(0xe6a675,0x9c5e46,ease(.53,.856,t));
    const finger=1-.141*crease;
    return [r*x*1.03*finger,r*z*finger,tint(color,0x4e2118,.91*crease),1,-q*.043*crease];
   },[-s*.344,.58,.65]);
 }
 const toy=at(0,1.025,.908);
 g.bone('heart','base',toy);
 const edge=[[0,.243],[.125,.342],[.237,.364],[.348,.327],[.424,.247],[.456,.129],
  [.438,.004],[.355,-.120],[.224,-.238],[.092,-.341],[0,-.389]];
 const factor=q*(baby?.91:1.023);
 // 爱心沿内外两层曲率鼓起，顶部留软凹口，侧面有完整厚度。
 g.patch('Velvet','heart',31,72,(u,v)=>{
  const [x,y]=curve(edge,v<.5?v*2:2-2*v);
  const a=(u-.5)*PI,r=max(.00008,cos(a))**.847;
  const crease=bell(x,y-.304,.085,.173);
  const h=.216*pow(sin(a),.857)*(1-.308*crease*r);
  const color=tint(baby?0xe26582:0xe96578,baby?0xffb1c6:0xff9cae,ease(-.38,.378,y*r));
  return [[(v<.5?x:-x)*r*factor,toy[1]+factor*y*r,toy[2]+factor*h],tint(color,0xcb4d6c,.268*crease*r),1.18];
 },true);
 pendant(g,form,toy,edge,factor);
 collar(g,form);
}

export function water(g,form) {
 if(!form.tall)return;
 g.bone('tide','base',[0,.057,-.09]);
 for(const s of [-1,1]){
  const path=[[s*.34,.087,.58,.035],[s*1.04,.131,.17,.119],[s*1.228,.34,-.16,.124],
   [s*1.30,.64,-.35,.107],[s*1.266,.88,-.36,.083],[s*1.133,1.074,-.39,.052],[s*1.22,1.165,-.4,.001]];
  g.tube('Water','tide',t=>curve(path,t).slice(0,3),36,17,(t,x,z)=>{
   const w=curve(path,t)[3];
   return [x*w,z*w*1.43,tint(0x43b9b8,0xbdffed,.5+.36*x+.09*sin(12*t))];
  });
  g.line('Bell','tide',t=>{
   const [x,y,z,r]=curve(path,t);return [x+s*r*.69,y,z+r];
  },0xbbfff9,t=>.014*sin(t*PI)**.65,46,6);
  for(const [x,y,z,r] of [[1.12,1.33,-.267,.067],[1.27,1.486,-.38,.038],[1.418,.914,-.25,.045]]){
   g.oval('Bell','tide',[x*s,y,z],[r,r*1.30,r],0x7eeee1,[.1,0,s*.419],13,20);
  }
 }
 for(const r of [1.207,1.348]){
  const path=t=>[r*cos(t*tau),.052+.032*sin(3*t*tau),.834*r*sin(t*tau)-.099];
  g.line('Water','tide',path,0x8beada,t=>(.019+.012*sin(t*tau*4))*(r<1.3?1.4:.75),75,9);
 }
}
