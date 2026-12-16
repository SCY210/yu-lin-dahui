/* 十二辰造型器：共用取景、皮毛合批与着地求解，各生肖单独绘制轮廓、关节、标记和动作。 */
(function(w){
'use strict';
const M=Math,PI=M.PI,TAU=PI*2,{sin,cos,min,max,abs,pow,sqrt,hypot,atan2,acos,floor,exp}=M;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const rise=(x,a,b)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const frac=x=>x-floor(x),smooth=x=>x*x*(3-2*x);
const sideList=[-1,1];
const c0=0x2b221f,c1=0x85694d,c2=0xb99d73;
const LP=w.LingPets=w.LingPets||{};
const registry=w.ZodiacModels=w.ZodiacModels||Object.create(null);
function requireStage(stage){if(stage!=='baby'&&stage!=='ascend')throw new Error('可预览幼崽或化形；不虚构成年阶段。')}
function tools(K,stage,options={}){
 requireStage(stage);
 const {THREE:T}=K,touch=!!(options.touch??w.LingMotion?.mobile),compact=!!options.compact;
 const A=w.LingShanhai.atelier(T,stage,compact);
 const q=(n,lo)=>touch&&!compact?max(lo,M.round(n*.68)):n;
 const {group,V,patch,profile,raw,C}=A;
 const tint0=C(0),pal0=C(0);
 function paint(o,fn,at=0){const {p,c,g}=raw(o);for(let i=at;i<p.length/3;i++){
  const k=3*i;tint0.fromArray(c,k);fn(tint0,pal0,p[k],p[k+1],p[k+2],g[i*4],g[i*4+1]);tint0.toArray(c,k)
 }}
 function orb(p,col,x,y,z,b,d,e,mode=0,tilt=0,turn=0,n=16,m=13){
  A.oval(p,col,x,y,z,b,d,e,mode,tilt,turn,q(n,7),q(m,5))
 }
 function tube(p,col,path,depth=.84,mode=1,n=10,m=max(9,path.length*3),up){
  A.tube(p,col,path,depth,mode,q(n,5),q(m,6),up)
 }
 function skin(p,col,path,mode=0,n=34,m=38,warp){
  patch(p,col,q(n,18),q(m,21),mode,(u,a,b)=>{
   const [z,y,xr,yr,x=0]=profile(path,u);
   const v=V(x+xr*a,y+yr*b,z);
   return warp?warp(v,u,a,b):v;
  });
 }
 function find(path,z){
  let a=0,b=1;for(let i=0;i<16;i++){const m=(a+b)*.5;if(profile(path,m)[0]<z)a=m;else b=m}
  return profile(path,(a+b)*.5);
 }
 const on=(path,y,z,offset=0)=>{
  const [,cy,rx,ry,cx=0]=find(path,z);
  return cx+rx*sqrt(max(.001,1-pow((y-cy)/ry,2)))+offset;
 };
 const mirror=(p,s)=>{const a=group(p);a.scale.x=s;return a};
 const fixed=(p,x=0,y=0,z=0)=>{const a=group(p,x,y,z);a.userData.staticFeather=true;return a};
 function bristle(p,at,direction,norm,len,width,colors,seed=0){
  const r=raw(p),S=V().crossVectors(direction,norm).normalize(),tmp=V(),
   a=C(colors[0]),b=C(colors[1]),f=C(0),base=r.p.length/3;
  for(let j=0;j<=4;j++)for(let k=0;k<3;k++){
   const h=j/4,x=k-1;
   tmp.copy(at).addScaledVector(direction,len*h)
    .addScaledVector(S,(1-h**1.4)*x*width+sin(h*2.7+seed)*width*h*.23)
    .addScaledVector(norm,len*.36*h*h-.009+.005*(1-abs(x))*sin(h*PI));
   r.p.push(tmp.x,tmp.y,tmp.z);f.copy(a).lerp(b,.2+.6*h);f.toArray(r.c,r.c.length);
   r.g.push(x*.7,h,1,.77+.18*h);
   if(j&&k){const f=base+j*3+k;r.i.push(f-4,f-1,f,f-4,f,f-3);}
  }
 }
 function facial(path,o,f,ey,eyes,lookOpts={}){
  const {z,ry=.052,rz=.064,col=0x715242,slant=.03,vertical=false}=ey,band=find(path,z);
  const y=clamp(ey.y,band[1]-band[3]*.71,band[1]+band[3]*.57),ox=on(path,y,z);
  const lens=group(f,ox,y,z,'眼睑');eyes.push(lens);
  const dim=ey.pupil||[vertical?.54:.79,vertical?.91:.79];
  const eye=(u,a,b,d=0)=>{
   const zz=rz*a*u, a0=find(path,z+zz);
   const yy=clamp(y+ry*b*u- slant*zz,a0[1]-a0[3]*.9,a0[1]+a0[3]*.845)-y;
   // 眼球只一张曲面。虹膜、瞳孔与眼线都在同一个曲面着色，避免重叠深度导致的眼缘撕裂。
   return V(on(path,y+yy,z+zz,.004+.021*(1-u*u)+d)-ox,yy,zz);
  };
  patch(lens,[0x281f1b,col,0x211b19],q(14,9),q(41,26),6,(u,a,b)=>eye(u,a,b));
  paint(lens,(c,f,x,y,z,u,q)=>{
   const h=z/rz, v=(y+slant*z)/ry;
   const pr=hypot((h-(ey.focus?.[0]??.043))/dim[0],(v-(ey.focus?.[1]??.029))/dim[1]);
   c.copy(f.setHex(col)).lerp(C(0x302721),(ey.luster??.61)+.185*v);
   c.lerp(f.setHex(0x211c1d),1-rise(pr,.936,1.083));
   c.lerp(f.setHex(0x29211e),.993*rise(q,.861,.971));
   c.lerp(f.setHex(0xba9a72),.22*rise(q,.64,.823)*(1-rise(q,.82,.955))*rise(-v,-.49,.62));
  });
  const p=eye(.483,ey.focus?.[0]?1:.53,ey.focus?.[0]?.32:.848,.004);
  orb(lens,0xf6e9d8,p.x,p.y,p.z,.004,.0084,.008,5,0,0,8,7);
  const p2=eye(.394,-.81,-.58,.0048);
  orb(lens,0xac9f87,p2.x,p2.y,p2.z,.0025,.0039,.004,5,0,0,7,5);
  return lens;
 }
 // 轻薄的闭合耳壳。后壁与内壁在同一条轮廓线焊合。
 function ear(p,at,s,shape,front,back,wings){
  const e=group(p,s*at[0],at[1],at[2],'活动耳根');
  e.userData.part='wing';e.userData.s=s;wings.push(e);
  const mesh=group(e),[rx,ry,tilt=-.25,yaw=.65,base=.6,point=.15,depth=.027]=shape;
  mesh.rotation.set(shape[7]??-.15,s*yaw,s*tilt,'YXZ');
  function P(t,u,v,seen){
   const x=rx*t*u*(1+point*.36*v)*(1-point*max(0,v)**2)+s*.055*v*point;
   const y=ry*(base+v*t);
   const z=.015*t*v+(seen?.014*sqrt(max(0,1-t*t))+depth*sin(PI*t)*sqrt(t):-.029*sqrt(max(0,1-t*t)));
   return V(x,y,z);
  }
  patch(mesh,back,q(12,7),q(29,17),0,(t,u,v)=>P(t,u,v,false));
  patch(mesh,front,q(13,8),q(31,18),0,(t,u,v)=>P(t,u,v,true),(_,u,v)=>.827+.17*rise(v,-.55,.65));
  return e;
 }
 function hideEmpty(o){/* 未提交到游戏注册加载器。 */return o;}
 return {T,K,A,V,C,group,q,orb,tube,skin,paint,find,on,mirror,fixed,bristle,facial,ear,compact,touch,hideEmpty};
}
function register(spec,factory){
 const {id,label}=spec;
 if(registry[id])throw new Error('重复生肖 '+id);
 registry[id]=Object.freeze(spec);
 LP[id]={
  label,name:label,stageNotes:{baby:spec.note},
  build(K,stage,options){return factory(K,stage,options,spec)}
 };
}
function tail(c,p,path,col,fx){
 const {A,V,group,paint,tube,T}=c;
 const root=group(p,0,0,0,'尾根');root.userData.part='tail';
 tube(root,col,path,fx?.depth||.94,1,fx?.n||12,fx?.m||36,[0,1,0]);
 const d=A.raw(root);d.gait=[];
 if(fx?.paint)paint(root,fx.paint);
 for(let i=0;i<d.p.length/3;i++){
   const u=d.g[i*4+1];d.gait.push(3*u*(1-u)**2,3*u*u*(1-u),u*u*u,0)
 }
 const last=path[path.length-1],tip=group(root,last[0],last[1],last[2],'尾尖');
 if(fx?.adorn)fx.adorn(c,tip);
 return {root,tip,move(t,p,q,m){
  const amp=fx?.amp??.065,beat=sin(t*1.89+p*2),kick=fx?.kick??.062;
  A.steps[0].set(.38*amp*sin(t*2.31),.015*sin(t*1.73),0);
  A.steps[1].set(.64*amp*sin(t*2.09-.13),amp*.55*kick*q+.033*sin(t*2.49-.55),m*.029);
  A.steps[2].set(amp*beat,.028*sin(t*2.31-1)+kick*q,.032*cos(t*1.71)+m*.035);
  tip.position.set(last[0]+A.steps[2].x,last[1]+A.steps[2].y,last[2]+A.steps[2].z);
  tip.rotation.z=.137*beat+.156*q;
 }};
}
function mouthShell(c,g,head,nose){
 const {orb,group,tube}=c,kind=nose.kind||'cat',z=nose.z,y=nose.y,w=nose.w,h=nose.h;
 const jaw=group(g,0,y-h*.635,z-nose.p*.38,'下颌'),mouth=group(g,0,y-h*.53,z+nose.p*.73,'嘴');
 const pale=nose.pale||[0x816347,0xc1a080,0xc9ae8e],p=nose.p;
 const col=nose.col||[0x382928,0x5c423c,0x9e6d5f];
 if(kind==='cat'||kind==='rabbit'||kind==='dog'){
  for(const s of sideList){
   orb(g,pale,s*w*.68,y-h*.69,z-p*.55,w*.89,h*.76,p*.84,0,s*.14,s*.14,19,13);
   if(nose.whisker)for(let i=0;i<5;i++){
    const f=i/4,X=s*w*(.64+.06*i),y0=y-h*(.79+.15*f),z0=z-p*.07;
    tube(g,[0xaf977d,0xcdb89b,0xeee0c7],[[X,y0,z0,.0017],[X+s*.101,y0+.017-.04*f,z0+.033,.0021],
      [X+s*.197,y0+.052-.103*f,z0-.006,.0014],[X+s*.239,y0+.087-.133*f,z0-.051,0]],.9,1,5,12);
   }
  }
  orb(g,col,0,y,z,w,h,p,0,.03,0,19,14);
  orb(jaw,pale,0,-h*.35,-p*.23,w*1.177,h*.36,p*.84,0,-.071,0,17,11);
  orb(jaw,[0x514138,0xa4846d],0,.001,p*.19,w*.462,h*.093,p*.57,6,0,0,13,9);
 }else{
  orb(g,col,0,y,z,w,h,p,0,nose.tilt||0,0,24,16);
  orb(jaw,pale,0,-h*.14,-p*.37,w*.82,h*.39,p*.89,0,-.095,0,19,12);
  for(const s of sideList){
   orb(g,nose.naris||0x302520,s*w*.455,y+h*.192,z+p*.866,w*.194,h*.266,p*.093,6,s*.184,s*.245,12,8);
   orb(g,nose.sheen||0xc29d88,s*w*.33,y+h*.525,z+p*.668,w*.108,h*.076,p*.045,5,0,0,9,6);
  }
 }
 return {jaw,mouth};
}
function hoof(c,foot,paw){
 const {A,V,orb,q,tube}=c;
 const w=paw.w,len=paw.len,claw=paw.claw||0x98735e,main=paw.col;
 if(paw.type==='hoof'){
  // 封底的圆趾轮廓，分蹄之间只有细沟，不使用平顶方块。
  const halves=paw.cloven?[-1,1]:[0],h0=paw.h||.114;
  const path=[[.003,.022,.021],[.005,.64,.65],[.014,.914,.915],[.032,1,1],[.058,.946,.928],
   [.086,.845,.82],[.108,.692,.73],[.124,.427,.54],[.134,.003,.001]];
  for(const h of halves){
   const width=w*(paw.cloven?.468:1),center=h*w*.477;
   A.patch(foot,main,q(23,15),q(32,22),0,(t,u,v)=>{
    const [y,rx,rz]=A.profile(path,t),x=center+width*u*rx;
    const a=pow(abs(v),.673)*(v<0?-1:1);
    const z=(v>.02?len*.83:len*.57)*a*rz+len*.09+.022*t;
    return V(x,y*h0/.114,z);
   });
  }

 }else{
  const path=[[.003,.001,-.07,-.069],[.007,.67,-.39,.42],[.024,.969,-.54,.8],
   [.049,1,-.513,1],[.076,.91,-.463,.721],[.103,.703,-.367,.45],[.132,.456,-.24,.553],[.158,.02,.012,.014]];
  const h=(paw.h??.096)/.111,groove=x=>max(exp(-pow((x+.48)/.115,2)),exp(-pow(x/.092,2)),exp(-pow((x-.48)/.115,2)));
  A.patch(foot,main,q(24,16),q(33,22),0,(t,a,b)=>{
   const [y,wd,heel,toe]=A.profile(path,t),x=a*wd,blend=rise(b,.21,.76)*rise(y,.005,.038)*(1-rise(y,.078,.115));
   const notch=groove(x)*blend;
   return V(w*x,(y-.011*notch)*h,len*((heel+toe)*.5+(toe-heel)*.5*(b>0?pow(b,.68):b)-.14*notch));
  },(t,a,b)=>.97-.24*groove(a)*rise(b,.29,.76)*(1-rise(t,.51,.73)));
  if(paw.claws&&!c.compact)for(let i=0;i<4;i++){
   const x=(i-1.5)*w*.42,z=len*(.71+.1*sin(i*PI/3));
   orb(foot,[0x574136,claw],x,.034*h,z,w*.09,.012*h,len*.123,4,.19,0,9,6);
  }
 }
}
function quad(K,stage,options,spec){
 const c=tools(K,stage,options),{A}=c,{g}=A,{V,T,group,skin,paint,orb,tube,mirror,bristle,facial,ear,on}=c;
 const body=A.body,flip=group(body,0,spec.pivot[0],spec.pivot[1],'躯干俯仰与肩带'),
  torso=group(flip,0,-spec.pivot[0],-spec.pivot[1],'躯干');
 torso.userData.part='belly';
 const trx=group(torso,0,0,0,'连续体表');
 skin(trx,spec.coat,spec.trunk,0,spec.surface?.[0]||37,spec.surface?.[1]||41,spec.warpBody);
 if(spec.bodyPaint)paint(trx,spec.bodyPaint);
 const head=group(torso,...spec.headAt,'头'),look=group(head,0,0,0,'脸');
 head.userData.part='head';
 skin(look,spec.faceCoat||spec.coat,spec.face,0,spec.surface?.[2]||32,spec.surface?.[3]||39);
 if(spec.facePaint)paint(look,spec.facePaint);
 const top=group(look,0,spec.topY||.42,.01,'头顶'),crest=group(look,0,0,0,'额顶'),
  wings=[],eyes=[],earRest=[],legs=[];
 for(const s of sideList){
  const f=mirror(look,s);
  if(spec.makeEye)spec.makeEye(c,f,eyes,spec);else facial(spec.face,look,f,spec.eye,eyes);
  const E=spec.ear;const e=ear(look,E.at,s,E.form,E.tint,E.back||spec.coat,wings);
  earRest.push({e,s});
  spec.faceDetail?.(c,f,s,look,crest);
 }
 const facialFx=spec.headDetail?.(c,look,crest);
 const {jaw,mouth}=(spec.drawMouth||mouthShell)(c,look,spec.face,spec.nose);
 const TAIL=tail(c,torso,spec.tail.path,spec.tail.coat||spec.coat,spec.tail);
 const inv=new T.Matrix4(),mat=new T.Matrix4(),v=V(),legFormat=spec.legs;
 for(const s of sideList)for(const fore of [true,false]){
  const D=fore?legFormat.front:legFormat.back,[x,y,z,upper,lower,knee,W,Sh]=D;
  const par=group(torso,s*x,y,z,fore?'前肩':'后髋'),
   shin=group(par,0,-upper,0,fore?'前肘':'后膝'),paw=group(shin,0,-lower,0,'落脚点');
  par.userData.part=shin.userData.part=paw.userData.part='belly';
  tube(par,spec.coat,[[s*-.026,.145,0,.019],[s*-.022,.092,0,W*.63],[s*-.009,.048,-.006,W*.865],[0,.013,0,W*.933],
   [s*.004,-upper*.381,.004,W*.783],[s*.006,-upper*.78,.008,Sh*1.093],[0,-upper-.032,.007,Sh*.66]],1.058,0,15,19);
  tube(shin,legFormat.shin||spec.coat,[[0,.054,-.004,Sh*.47],[0,.027,-.001,Sh*.86],[0,.014,0,Sh*.98],[0,-lower*.31,.005,Sh*.778],
   [s*.004,-lower*.629,.006,Sh*.687],[0,-lower+.041,.011,Sh*.588],[0,-lower+.009,.014,.017]],1.069,0,14,17);
  if(spec.legPaint){paint(par,spec.legPaint);paint(shin,spec.legPaint);}
  if(stage==='ascend'&&!c.compact){
   // The elbow cap is rigid to the shin; no opening is exposed while bent.
   orb(shin,legFormat.joint||legFormat.shin||spec.coat,0,.011,0,Sh*.969,Sh*.941,Sh,0,0,0,12,10);
  }
  hoof(c,paw,fore?legFormat.paw:(legFormat.rearpaw||legFormat.paw));
  legs.push({par,shin,paw,fore,s,upper,lower,knee,x,z,rest:(fore?legFormat.frontZ:legFormat.backZ)??z,phase:(fore===(s===1)?0:.5)});
 }
 const more=spec.bodyDetail?.(c,torso,head,TAIL,legs)||{};
 const atlas=A.finish();
 g.traverse(o=>{if(o.isMesh&&!o.userData.part){let p=o.parent;while(p&&!p.userData.part)p=p.parent;o.userData.part=p?.userData.part||'belly'}});
 g.userData.zodiac=spec.id;
 const hand=group(legs[2].paw,0,.053,.054,'持物点');
 let t=0,move=0,step=.125,walk=0,shine=0,lookAim=0,command=null,freed=false;
 const scl=spec.scale||1;g.scale.setScalar(scl);
 const STEP=spec.stride||.23,STANCE=spec.stance||.638,wake=(u,v,k,d)=>u+(v-u)*(1-exp(-k*d));
 function feet(pose){
  flip.updateMatrix();torso.updateMatrix();mat.multiplyMatrices(flip.matrix,torso.matrix);inv.copy(mat).invert();
  for(const l of legs){
   const {fore,s,upper,lower,knee,x,rest,par,shin,paw}=l;
   const f=frac(step+l.phase+(spec.singlePhase?fore?.1:0:0)),a=f<=STANCE?0:(f-STANCE)/(1-STANCE);
   const delta=(.37-f+(a===0?0:smooth(a)))*STEP;
   const lY=pow(max(0,sin(PI*a)),1.74)*(spec.stepHeight||.102)*walk,change=spec.customFeet?.(l,pose,t)??[0,0,0];
   const height=.007+lY+change[1];
   v.set(s*x+change[0],height,rest+delta+change[2]).applyMatrix4(inv).sub(par.position);
   const d=clamp(hypot(v.y,v.z),.023,upper+lower-.002);
   const axis=atan2(-v.z,-v.y),sign=knee||1;
   par.rotation.x=axis+sign*acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
   shin.rotation.x=-sign*acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
   // 纤细腕踝与肩独立。足尖不会随着躯干俯仰一起穿地。
   paw.rotation.x=-par.rotation.x-shin.rotation.x-flip.rotation.x-.325*lY;
   l.contact=f<=STANCE&&abs(change[1])<.009;
  }
 }
 function act(k){
  if(k==='idle'){command=null;return true}
  if(!['walk','signature','look'].includes(k))return false;
  command={k,t:0,len:k==='walk'?3:k==='signature'?2.63:2.33};return true;
 }
 function update(now,dt=.016,s={}){
  dt=clamp(dt,0,.079);t+=dt*(s.sleep?.33:1);let k='',a=0;
  if(command){
   command.t+=dt;
   const {t,len}=command;a=rise(t,0,.45)*(1-rise(t,len-.48,len));k=command.k;
   if(t>=len)command=null;
  }
  walk=wake(walk,s.sleep?0:k==='walk'?a:clamp((s.walkSpeed||0)*1.24),11,dt);
  shine=wake(shine,k==='signature'?a:s.act==='cast'?.73:0,9,dt);
  lookAim=wake(lookAim,k==='look'?a:s.looking?.41:0,8,dt);
  const dz=walk*(spec.speed||.39)*dt;step+=dz/STEP;move+=dz*scl;
  const breath=sin(t*(spec.breath||2.19)),phase=step*TAU;
  const pose=spec.pose?.(t,shine,walk,phase,lookAim)||{};
  flip.rotation.x= (pose.pitch||0)+.017*walk*sin(phase*2);
  flip.position.set(0,spec.pivot[0]+breath*.004+(pose.bodyY||0),spec.pivot[1]+(pose.bodyZ||0));
  look.rotation.set((pose.head||0)-.048*lookAim+.019*breath,
   (pose.yaw||0)+.038*sin(t*1.73)+.16*lookAim*sin(t*2.71),
   (pose.roll||0)+.02*sin(t*1.93));
  const blink=(t+.581)%3.46;
  if(s.prototype){
   for(const e of eyes)e.scale.y=s.sleep?.067:blink<.13?max(.08,abs(blink-.061)/.066):1;
   jaw.rotation.x=(pose.jaw||0) + .014*max(0,breath);
  }
  for(const {e,s:flank} of earRest)e.rotation.set(.041*sin(t*2.94+flank)+flank*.053*lookAim+(pose.ear||0),
   flank*.045*sin(t*2.11+flank),flank*(.039*sin(t*2.44+flank)+.11*lookAim));
  feet({q:shine,walk,phase,...pose});
  TAIL.move(t,phase,shine,walk);
  more.update?.(t,shine,walk,phase,lookAim);
  facialFx?.update?.(t,shine,walk,phase,lookAim);
 }
 update(0,.016,{prototype:true});
 g.userData.dispose=()=>{
  if(freed)return;freed=true;atlas.dispose();
  for(const geo of atlas.geometries.values())geo.dispose();
  more.dispose?.();
 };
 const bounds=K.bounds(g);
 return {g,body,head,tail:TAIL.root,eyes,blush:[],wings,jaw,crest,top,mouth,hand,
  lift:0,hover:false,centerY:spec.pivot[0],frameY:spec.frameY||.64,modelHeight:bounds.max.y-bounds.min.y,
  forwardYaw:0,walkYaw:0,headDown:.16,lookK:.71,bouncy:.54,footprint:1,
  update,bookMotion:act,get bookBusy(){return !!command},
  prototypeFx:{legs,get distance(){return move},get walk(){return walk},get phase(){return step},signature:spec.signature}
 };
}
function setupSpecial(c,spec,{g,body,head,tail,eyes=[],blush=[],wings=[],jaw,crest,top,mouth,hand,update,bookMotion,fx,dispose}){
 const atlas=c.A.finish();let released=false;g.userData.zodiac=spec.id;
 g.traverse(o=>{if(o.isMesh&&!o.userData.part){let p=o.parent;while(p&&!p.userData.part)p=p.parent;o.userData.part=p?.userData.part||'belly'}});
 g.userData.dispose=()=>{if(released)return;released=true;atlas.dispose();for(const x of atlas.geometries.values())x.dispose();dispose?.()};
 const bounds=c.K.bounds(g);
 return {g,body,head,tail,eyes,blush,wings,jaw,crest,top,mouth,hand,
  lift:0,hover:false,centerY:.57,frameY:spec.frameY||.57,modelHeight:bounds.max.y-bounds.min.y,forwardYaw:0,walkYaw:0,
  headDown:.16,lookK:.71,bouncy:.5,footprint:1,update,bookMotion,...fx};
}
w.ZodiacModelKit={register,quad,tools,setupSpecial,tail,mouthShell,hoof,
 t:{PI,TAU,sideList,frac,clamp,smooth,rise,c0,c1,c2}};
})(window);
