/* 午 · 流焰马。骨骼、顶点色和绒毛方向随形态加载。只接收游戏时钟，不另开绘制循环。 */
(function(w){
 'use strict';
 const {sin,cos,min,max,exp,abs,sqrt,hypot,atan2,PI}=Math,tau=2*PI;
 const sat=x=>max(0,min(1,x)),lerp=(x,y,t)=>x+(y-x)*t;
 const ease=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)};
 const pulse=(t,a,b)=>t>a&&t<b?sin(PI*(t-a)/(b-a))**2:0;
 const surface={
  vertexShader:`
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vInk, nView, toEye;
    varying vec2 tex;
    void main(){
      vInk=mix(color.rgb*12.92,1.055*pow(max(color.rgb,vec3(0.)),vec3(.4166667))-.055,step(vec3(.0031308),color.rgb));
      tex=vec2(uv.x*2.-1.,uv.y);
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      nView=normalMatrix*objectNormal;
      #include <begin_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      toEye=-mvPosition.xyz;
    }`,
  fragmentShader:`
    uniform float finishId, blaze;
    varying vec3 vInk, nView, toEye;
    varying vec2 tex;
    float sat(float a){return clamp(a,0.,1.);}
    void main(){
      vec3 n=nView*inversesqrt(max(.0000001,dot(nView,nView)));
      if(!gl_FrontFacing)n=-n;
      vec3 eye=normalize(toEye);
      vec3 sun=normalize(vec3(-.69,.874,.472));
      vec3 edge=vec3(1.,.559,.215),cool=vec3(.63,.675,1.);
      float key=.5+.5*dot(n,sun);
      float rim=1.-sat(dot(n,eye));
      float side=sat(dot(n,normalize(vec3(.913,.41,-.32))));
      float light=sat(dot(n,normalize(vec3(-.608,.682,-.448))));
      float halfL=sat(dot(n,normalize(sun+eye)));
      float back=pow(rim,2.4);
      float lit=pow(light,3.)+.451*pow(side,3.);
      float bounce=max(0.,-.357*n.y+.134*n.x);
      float glint=pow(halfL,18.);
      vec3 c=vInk;
      #if defined(COAT)
       float u=tex.x+.08*cos(4.6*tex.y);
       float fiber=1204.*tex.y+64.*sin(28.*u+4.46*tex.y)+7.7*sin(u*77.1)+12.*n.x;
       float fine=(.018*sin(fiber)+.011*cos(1.47*fiber))*(1.-smoothstep(.41,2.,fwidth(fiber)));
       c*=vec3(.594,.553,.618)+vec3(.53,.583,.624)*key+fine+.165*side;
       c+=cool*(.117*side*side+.066*bounce);
       c+=vec3(.119,.088,.087)*glint+vec3(.056,.035,.032)*pow(halfL,3.);
       c+=edge*(.263*lit+.133*back)+cool*(.071*back+.034*side);
      #elif defined(HAIR)
       float u=tex.x,t=tex.y,d=abs(u),tip=smoothstep(.35,1.,t);
       float f=85.6*u+7.*sin(7.*t+9.*u)+sin(40.*u-6.2*t);
       float hair=.454*sin(f)+.364*sin(f*1.97+1.49*cos(5.67*t+u))+.182*cos(f*3.93);
       float band=.5+.5*cos(u*21.+3.6*sin(5.*t+7.*u));
       float contour=pow(sat(d),4.);
       float strand=(1.-smoothstep(1.,4.7,fwidth(f)))*hair;
       float flare=smoothstep(.651,.986,t+.279*d);
       float satin=.337*glint+.213*pow(halfL,5.)+.365*lit;
       float groove=.085*band-.032;
       c*=.659+.441*key+.076*side+.253*strand+groove;
       c+=edge*(.142*back+.173*satin+.119*lit)*(1.+tip);
       c+=vec3(.119,.076,.067)*glint+cool*.035*side;
       c+=vec3(.123,.067,.039)*contour*(.51+flare);
       c+=(.034+.253*blaze)*tip*edge*(1.+.569*flare);
       if(finishId>1.5)c+=vec3(.139,.063,.029)*tip;
      #elif defined(GOLD)
       c=vInk*(.557+.45*key+.109*cos(7.7*n.y+1.021*n.x)+.153*bounce);
       c+=edge*(.311*back+.189*lit)+vec3(.946,.926,.819)*(.669*pow(halfL,36.)+.232*glint);
       c+=vec3(1.,.758,.486)*.24*pow(sat(dot(n,normalize(vec3(.52,-.72,.773)))),27.);
      #elif defined(JEWEL)
       c=vInk*(.359+.645*key+.27*max(0.,-n.y))+.16*cool*back;
       c+=vec3(.871,.972,1.)*(.698*pow(halfL,58.)+.281*pow(side,9.)+.213*glint);
       c+=.327*pow(sat(dot(n,normalize(vec3(.331,-.816,.654)))),28.)*cool;
      #elif defined(GLASS)
       c=vInk*(.921+.117*key)+.14*pow(halfL,45.)*cool;
       c+=.048*pow(rim,3.)*cool;
      #elif defined(LEATHER)
       c=vInk*(.619+.417*key)+cool*(.114*glint+.049*side+.061*back)+edge*.083*lit;
      #endif
      c+=blaze*.031*edge;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`
 };
 const finishes={Coat:'COAT',Silk:'HAIR',Blaze:'HAIR',Gilt:'GOLD',Stone:'JEWEL',Eye:'GLASS',Horn:'LEATHER',Cord:'LEATHER'};
 function colorize(T,o,blaze){
  const name=o.material.name,flag=finishes[name];
  o.material=new T.ShaderMaterial({...surface,name,vertexColors:true,skinning:true,side:T.DoubleSide,
   extensions:{derivatives:true},defines:flag?{[flag]:1}:{},uniforms:{blaze,finishId:{value:name==='Blaze'?2:1}}});
  o.frustumCulled=false;
 }
 // 肘、腕与后膝、飞节分开求解。支撑相的蹄在地面反向平移，摆动相先提腕再落蹄。
 const angle=(a,b)=>atan2(sin(a-b),cos(a-b));
 function legChain(bones,rest,front,s){
  const prefix=(front?'fore':'hind')+(s>0?'R':'L');
  const links=Array.from({length:5},(_,i)=>bones[prefix+i]);
  const [hip,upper,lower,heel,foot]=links;
  const [a,b,c,d]=links.map(o=>rest[o.name]);
  const p=rest.barrel.clone().add(a);
  const toe=p.clone().add(b).add(c).add(d);
  const phase=(front?.25:0)+(s<0?.5:0);
  const h0=hypot(b.y,b.z),h1=hypot(c.y,c.z),h2=hypot(d.y,d.z);
  const theta=atan2(b.z,b.y),theta1=atan2(c.z,c.y),theta2=atan2(d.z,d.y);
  const sign=front?1:-1;
  const solve=state=>{
   const {barrel}=bones;
   const {step,pace,span,stride,leap,landing,resting,travel,raise,beat,wave,peep}=state;
   const duty=.652-.131*pace;
   const u=(step+phase)%1;
   const f=sat((u-duty)/(1-duty)),arc=sin(PI*f);
   const swing=stride*(.5*duty-u+f*f*(3-2*f))*travel;
   const lift=arc**1.62*span*(front?.166:.149)*travel*(1+.536*pace);
   const idle=front&&s>0?peep:0;
   const rise=front?raise:0;
   const fold=front?(s>0?.5+.5*beat:.5-.5*beat):0;
   const rx=barrel.rotation.x;
   const Ay=barrel.position.y+cos(rx)*a.y-sin(rx)*a.z,Az=barrel.position.z+sin(rx)*a.y+cos(rx)*a.z;
   const dy=toe.y+lift+span*(rise*(.681+.201*fold)+.133*idle+.118*leap);
   const dz=toe.z+swing+span*((front?.086:-.016)*leap+.028*idle+.095*wave*sign+
    rise*(.21+.231*fold-.217*landing));
   const aim=-.686*(dz-toe.z)/span+.073*travel*arc-(front?.392*rise:.046*raise);
   const pivot=theta+aim+rx*(front?.57:.83)+.066*resting*sign;
   let by=Ay+cos(pivot)*h0,bz=Az+sin(pivot)*h0;
   let vy=dy-by,vz=dz-bz;
   const dist=max(.00001,hypot(vy,vz)),reach=h1+h2-.0006;
   // 由肩胛骨的小幅滑移补足接近伸直时的距离，避免腕和蹄脱节。
   const len=min(reach,max(abs(h1-h2)+.001,dist));
   vy/=dist;vz/=dist;by=dy-len*vy;bz=dz-len*vz;
   const line=(h1*h1-h2*h2+len*len)/(2*len),bend=sign*sqrt(max(0,h1*h1-line*line));
   const cy=by+line*vy+bend*vz,cz=bz+line*vz-bend*vy;
   const alpha=angle(atan2(bz-Az,by-Ay),theta);
   const beta=angle(atan2(cz-bz,cy-by),theta1);
   const gamma=angle(atan2(dz-cz,dy-cy),theta2);
   hip.rotation.x=angle(alpha,rx);
   upper.position.y=cos(alpha)*(by-Ay)+sin(alpha)*(bz-Az);
   upper.position.z=-sin(alpha)*(by-Ay)+cos(alpha)*(bz-Az);
   upper.rotation.x=angle(beta,alpha);
   lower.rotation.x=angle(gamma,beta);
   const hook=travel*arc*(.537-.659*f)+rise*(.593+.303*(1-fold))+.157*idle+.113*leap;
   heel.rotation.x=angle(hook,gamma);
   foot.rotation.x=.066*travel*arc+.143*rise;
  };
  return {front,side:s,links,foot,solve};
 }
 function choreography(bones,rest,stage,signals,blaze){
  const {barrel,withers,neck,skull,earL,earR,crest,eyeL,eyeR,tassel,seal}=bones;
  const {head,eyes,tail,jaw}=signals;
  const rear=stage==='ascend',kid=stage==='baby';
  const span=rest.barrel.y/1.187;
  const legs=[legChain(bones,rest,true,1),legChain(bones,rest,true,-1),legChain(bones,rest,false,1),legChain(bones,rest,false,-1)];
  const hair=Array.from({length:11},(_,i)=>bones['mane'+i]);
  const fringe=Array.from({length:8},(_,i)=>bones['tail'+i]);
  const clips={walk:3.52,look:2.87,signature:kid?2.54:3.12,idle:0};
  let active='',clock=0,step=.107,breathe=0,move=0,nap=0,rub=0,run=0,hit=0,spell=0,hurt=0,shine=0,raise=0,look=0,pitch=0;
  let travel=0,distance=0;
  const bookMotion=name=>{
   if(!Object.hasOwn(clips,name))return false;
   active=name==='idle'?'':name;clock=0;return true;
  };
  const out={
   legs,bookMotion,get bookBusy(){return !!active},
   get active(){return active},
   get strike(){return step},
   get energy(){return shine},
   get lift(){return raise},
   get distance(){return distance},
   get move(){return travel}
  };
  const gaze=x=>max(-.31,min(.32,x));
  const stance={};
  out.update=(time,dt=.016,state={})=>{
   const d=max(0,min(.098,dt||0));
   const chase=(a,b,k)=>lerp(a,b,d>0?1-exp(-d*k):1);
   const one=state.act==='lunge'||state.act==='whiff';
   const cast=state.act==='cast'||state.act==='heal'||state.act==='buff'||state.act==='cheer';
   const envelope=state.phase===undefined?1:sin(PI*sat(state.phase));
   clock+=d;
   const at=active?sat(clock/clips[active]):0;
   const phase=name=>active===name?at:0;
   const sig=phase('signature'),turn=phase('look'),walk=phase('walk');
   if(at>=1)active='';
   nap=chase(nap,state.sleep?1:0,5.69);
   rub=chase(rub,state.pet?1:0,7.44);
   hit=chase(hit,one?envelope:0,16.9);
   spell=chase(spell,cast?envelope:0,13);
   hurt=chase(hurt,state.act==='hurt'||state.act==='dizzy'?1:0,13);
   const intent=ease(0,.141,walk)*ease(1,.839,walk);
   const rate=max(0,state.walkSpeed||0);
   const pace=sat((rate-.391)*1.571);
   const target=nap>.5?0:max(intent,sat(rate*3.1));
   run=chase(run,pace,9.81);
   move=chase(move,target,12.3);
   travel=move*(1-nap);
   const stride=span*(.774+.344*run);
   const speed=travel*max(rate*(kid?2.47:2.28),kid?1.19:1.074);
   distance+=d*speed*span;
   step=(step+d*speed*span/stride)%1;
   const swing=step*tau;
   breathe+=d*(1-.634*nap);
   const t=breathe,calm=1-.81*nap;
   const breath=sin(t*2.186);
   const crouch=pulse(sig,.012,.279),peak=ease(.189,.416,sig)*ease(.714,.545,sig);
   const stamp=pulse(sig,.626,.831);
   const beat=sin((sig-.377)*tau*4.29);
   const hoof=peak*(kid?.46:rear?1:.812);
   const castUp=spell*(kid?.149:rear?.42:.316);
   raise=chase(raise,max(hoof,castUp),23);
   shine=chase(shine,max(stamp,pulse(sig,.391,.723)*.66,spell*.841),16);
   blaze.value=shine+.035*(.41+.36*breath);
   const face=pulse(turn,.026,.964);
   look=chase(look,face,12);
   const peep=look*pulse(turn,.137,.556);
   const lean=raise*(kid?.41:rear?.535:.452);
   pitch=chase(pitch,-lean+.083*crouch+.064*stamp+.066*hit+.033*hurt,24);
   // 抬身围绕后髋，后蹄始终由着地解钉住。胸前、头颅和铃铛分别受惯性影响。
   barrel.rotation.x=pitch;
   const back=rest.hindR0;
   const bounce=(.016-.026*cos(swing*2-.6))*travel;
   const drop=.051*nap+.063*crouch+.077*stamp+.031*hurt;
   barrel.position.y=rest.barrel.y+back.y*(1-cos(pitch))+back.z*sin(pitch)+
    span*(bounce-drop+.008*breath*calm-.064*raise);
   barrel.position.z=rest.barrel.z+back.z*(1-cos(pitch))-back.y*sin(pitch)+
    span*(.131*hit-.056*raise+.024*travel*sin(swing*2-.8));
   withers.rotation.x=.014*breath+.036*travel*sin(2*swing)-.067*raise+.135*nap+.077*stamp+.038*hit+.023*rub;
   withers.rotation.y=.048*travel*sin(swing)+.077*look*sin(turn*tau*1.17);
   neck.rotation.set(.022*sin(t*2.186+.61)+.206*nap+.056*rub-.08*spell+.089*hit-.035*look+.033*travel*cos(2*swing),
    .047*look+.061*calm*sin(t*.959)-.036*travel*sin(swing-.31),.039*rub+.056*look,'YXZ');
   const swivel=.497*look*sin(turn*tau*1.26-.379);
   skull.rotation.set(.033*calm*sin(t*1.91)+.162*nap+.057*rub+.035*travel*cos(2*swing-.938)
    +.121*hit+.149*stamp+.048*peep+.105*raise-.053*hurt+gaze(head.rotation.x),
    gaze(head.rotation.y)+swivel+.071*calm*sin(t*1.324)+.028*travel*sin(swing+.61)-.088*hit,
    gaze(head.rotation.z)+.043*calm*sin(t*1.104)+.13*rub+.134*look-.093*hurt,'YXZ');
   const flick=(t+2.031)%4.631;
   earL.rotation.set(.043*sin(t*2.56)+.213*pulse(flick,.0,.261)+.114*nap,.191*swivel,-.18*look+.209*rub+.114*raise);
   earR.rotation.set(.038*cos(t*2.11)+.242*pulse(flick,2.573,2.867)+.091*nap,-.156*swivel,.063*look-.173*rub-.122*raise);
   const p=t%5.83,lids=max(1-eyes[0].scale.y,pulse(p,1.87,2.099),pulse(p,4.718,4.943),nap,.916*rub,.734*hurt);
   eyeL.scale.y=eyeR.scale.y=max(.034,1-.966*lids);
   bones.jaw.rotation.x=.217*sat(jaw.rotation.x*1.51+.91*raise+.68*hit+.473*spell+.167*rub);
   crest.rotation.set(-.043*sin(2.217*t)+.104*travel*cos(swing*2)+.174*raise-.114*stamp,.024*breath,.041*swivel);
   for(let j=0;j<hair.length;j++){
    const a=hair[j],u=j/10;
    const wind=travel*sin(swing*2-j*.491)+.576*run*sin(swing*3-j*.273);
    a.rotation.set(.034*sin(t*2.846-j*.518)*calm+.106*wind+.083*raise-.167*stamp+.042*peep,
     .044*calm*cos(t*1.71-j*.46)-.147*swivel*(1-u)+.049*hit,
     .042*calm*sin(2.407*t-j*.62)+.046*wind+.031*shine,'YXZ');
   }
   for(let j=0;j<fringe.length;j++){
    const a=fringe[j],u=j/7;
    const wag=sin(t*1.73-j*.473),billow=sin(t*2.117-j*.677),delay=sin(swing*2-j*.466);
    a.rotation.set(calm*(.047*billow+.045*travel*delay)+.115*raise*(1-u)+.045*run-.079*nap*(1-u)+.083*hit*(1-u),
     calm*(.081*wag+.063*look+.059*travel*sin(swing-j*.678))+tail.rotation.y*.176,
     calm*(.037*cos(t*1.707-j*.423)+.026*run*delay),'YXZ');
   }
   seal.rotation.z=.036*travel*sin(swing)+.019*breath;
   tassel.rotation.set(-pitch-.113*travel*sin(swing*2-1.11)-.167*hit+.267*stamp,.093*swivel,
    calm*(.061*sin(t*2.213)+.217*travel*sin(swing-.978))+.071*raise);
   Object.assign(stance,{step,pace:run,span,stride,leap:hit,landing:stamp,resting:nap,travel,raise,beat,wave:sin(swing*2)*travel,peep});
   for(const leg of legs)leg.solve(stance);
  };
  return out;
 }
 // 蹄下余烬只在招牌动作和施法时出现。一张动态网格合并蹄痕与火星，平时不绘制。
 function trails(T,root,bones,unit,stage,materials){
  const kid=stage==='baby',high=stage==='ascend';
  const n=high?28:kid?7:16,ring=high?3:2,steps=42;
  const count=n*4+ring*(steps+1)*2,points=new Float32Array(count*3),tints=new Float32Array(count*3);
  const links=[];
  const point=(i,x,y,z)=>{points[i*3]=x;points[i*3+1]=y;points[i*3+2]=z};
  const ink=(i,r,g,b)=>{tints[i*3]=r;tints[i*3+1]=g;tints[i*3+2]=b};
  for(let i=0;i<n;i++){
   const h=i*4;
   links.push(h,h+1,h+2,h,h+2,h+3);
   for(let j=0;j<4;j++)ink(h+j,1,.29+.581*(j===0||j===2?1:.41),.117);
  }
  for(let j=0;j<ring;j++)for(let i=0;i<=steps;i++){
   const h=n*4+2*(j*(steps+1)+i),u=i/steps;
   ink(h,.891,.192,.028);ink(h+1,1,.475+.451*u,.084+.251*u);
   if(i<steps)links.push(h,h+1,h+3,h,h+3,h+2);
  }
  const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(points,3);
  pos.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);geo.setAttribute('color',new T.BufferAttribute(tints,3));geo.setIndex(links);
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,vertexColors:true,side:T.DoubleSide,blending:T.AdditiveBlending});
  materials.add(mat);
  const fire=new T.Mesh(geo,mat);fire.userData.fx=true;fire.frustumCulled=false;fire.raycast=()=>{};root.add(fire);fire.scale.setScalar(unit);
  const z0=(bones.foreR0.position.z+bones.barrel.position.z)*.937,k=kid?.66:high?1.13:1;
  const draw=(now,energy,up)=>{
   fire.visible=energy>.029;
   if(!fire.visible)return;
   mat.opacity=(kid?.628:.82)*energy;
   for(let i=0;i<n;i++){
    const u=(now*(1.12+.254*sin(i*7))+i*.6181)%1;
    const a=2.402*i+u*.318;
    const r=k*(.08+.246*abs(cos(i*6.452))+.212*u);
    const x=r*cos(a),z=z0+r*sin(a),y=.041+k*(u*(.29+.179*up+.139*cos(i*7))-.166*u*u);
    const h=k*(.024+.013*cos(a))*sin(PI*u);
    const dx=h*.454*sin(a),dz=h*.454*cos(a);
    point(i*4,x,y-h,z);point(i*4+1,x+dx,y,z+dz);point(i*4+2,x+cos(a)*h*.237,y+1.55*h,z+sin(a)*h*.237);point(i*4+3,x-dx,y,z-dz);
   }
   for(let j=0;j<ring;j++)for(let i=0;i<=steps;i++){
    const h=n*4+2*(j*(steps+1)+i),u=i/steps;
    const a=j*tau/ring+2.7*now+2.618*u,r=k*(.306+.23*energy-.084*j+.067*u);
    const x=r*cos(a),z=z0+r*sin(a),y=.024+.046*j+.068*u;
    const w=k*sin(u*PI)*(.014+.013*energy);
    point(h,x-w*cos(a),y,z-w*sin(a));point(h+1,x+w*cos(a),y+1.37*w,z+w*sin(a));
   }
   pos.needsUpdate=true;
  };
  draw.release=()=>geo.dispose();
  return draw;
 }
 const heightOf={baby:1.482,adult:1.857,ascend:2.136};
 const loaded=new Map(),pending=new Map(),users=new Map();
 const page=w.document||(typeof document==='object'?document:null);
 const light=page?.querySelector?.('script[src*="shanhai.js"]')?.dataset?.compact==='true'||!!page?.querySelector?.('script[src*="tarn-stage.js"]');
 const keyOf=(s,compact)=>s+(compact?'-lite':'');
 async function prepare(K,stage,compact=light){
  if(!Object.hasOwn(heightOf,stage))throw Error('未知流焰马形态');
  const id=keyOf(stage,compact);
  if(loaded.has(id))return;
  if(!pending.has(id))pending.set(id,(async()=>{
   await w.LingPetGLB.loaders(K);
   const asset=await w.LingPetGLB.load(K,'models/emberhorse-'+stage+'-fire1'+(compact?'-lite':'')+'.glb');
   loaded.set(id,asset.scene);
  })().finally(()=>pending.delete(id)));
  return pending.get(id);
 }
 // 触摸跟随骨架上的椭球体。尾尖和四蹄活动时仍然能命中正确部位。
 function picker(T,model,b,s,k){
  const zones=[
   [b.skull,'head',0,-.071,.102,.274,.261,.306],
   [b.mouth,'head',0,.091,-.051,.15,.166,.183],
   [b.neck,'head',0,.0,0,.209*k,.356*k,.227*k],
   [b.barrel,'belly',0,0,0,.381*k,.435*k,.974*k],
   [b.tail2,'tail',0,0,0,.223*k,.226*k,.323*k],
   [b.tail4,'tail',0,0,0,.263*k,.331*k,.314*k],
   [b.tail6,'tail',0,0,0,.278*k,.315*k,.227*k],
   ...s.legs.map(l=>[l.foot,'hand',0,.046,0,.091,.171,.112])
  ].map(([bone,part,x,y,z,a,h,d])=>({bone,part,shape:new T.Matrix4().makeScale(a,h,d).setPosition(x,y,z)}));
  const transform=new T.Matrix4(),ray=new T.Ray(),sphere=new T.Sphere(new T.Vector3(),1);
  model.raycast=(caster,hits)=>{
   for(const zone of zones){
    transform.multiplyMatrices(zone.bone.matrixWorld,zone.shape).invert();
    ray.copy(caster.ray).applyMatrix4(transform);
    const point=ray.intersectSphere(sphere,new T.Vector3());
    if(!point)continue;
    point.applyMatrix4(zone.shape).applyMatrix4(zone.bone.matrixWorld);
    const distance=point.distanceTo(caster.ray.origin);
    if(distance>=caster.near&&distance<=caster.far)hits.push({object:model,part:zone.part,distance,point});
   }
  };
 }
 function build(K,stage,options={}){
  const id=keyOf(stage,options.compact??light);
  if(!loaded.has(id))throw Error('流焰马尚未准备好');
  const T=K.THREE,g=new T.Group(),body=new T.Group(),pivot=new T.Group(),model=T.SkeletonUtils.clone(loaded.get(id));
  const bones={},rest={},geometries=new Set(),materials=new Set(),skins=new Set(),blaze={value:0};
  model.traverse(o=>{
   if(o.isBone){bones[o.name]=o;rest[o.name]=o.position.clone();}
   if(!o.isMesh)return;
   geometries.add(o.geometry);skins.add(o.skeleton);o.raycast=K.noRay;
   colorize(T,o,blaze);materials.add(o.material);
  });
  const raw=K.bounds(model),dims=raw.getSize(new T.Vector3()),height=heightOf[stage];
  const kid=stage==='baby',high=stage==='ascend';
  const unit=height/dims.y,face=kid?-.787:high?-.982:-.972;
  pivot.rotation.y=face;model.scale.setScalar(unit);model.position.y=-raw.min.y*unit;
  pivot.add(model);body.add(pivot);g.add(body);
  const signals={head:new T.Group(),eyes:[new T.Group(),new T.Group()],jaw:new T.Group(),tail:new T.Group()};
  bones.skull.add(signals.head);bones.jaw.add(signals.jaw);
  const motion=choreography(bones,rest,stage,signals,blaze);
  const fx={legs:motion.legs,signature:kid?'试蹄':high?'焰踏':'扬鬃扬蹄',model:pivot,
   get walk(){return motion.move},get phase(){return motion.strike},get distance(){return motion.distance*unit}};
  picker(T,model,bones,motion,kid?.736:high?1.061:1);
  g.userData.zodiacForm=stage;g.userData.zodiacKind='emberhorse';
  const B={g,body,...signals,hand:bones.hand,top:bones.top,mouth:bones.mouth,crest:null,wings:[],blush:[],lift:0,hover:false,
   modelHeight:height,centerY:height*.474,frameY:height*.486,localBreathing:true,forwardYaw:face,walkYaw:face,headDown:.176,
   lookK:.687,bouncy:.474,footprint:height*.421,prototypeFx:fx,bookMotion:motion.bookMotion,get bookBusy(){return motion.bookBusy}};
  const center=raw.getCenter(new T.Vector3()).multiplyScalar(unit);
  B.bookView=(aspect,yaw=0)=>{
   const a=face+yaw,depth=dims.z*unit;
   const width=max(height*.72,abs(sin(a))*depth+.284*height*abs(cos(a)));
   const half=max(width/max(.28,aspect),height)*.604;
   const x=(center.x*cos(a)+center.z*sin(a))*.834;
   return {x,y:height*(.682+.046*motion.lift),z:half/.315299+.242*height+.242*height*motion.lift,
    targetY:height*(.484+.078*motion.lift),targetZ:.652*(center.z*cos(a)-center.x*sin(a))};
  };
  const wreath=trails(T,pivot,bones,unit,stage,materials);
  B.update=(now,dt,state={})=>{
   motion.update(now,dt,state);
   wreath(now,motion.energy,motion.lift);
  };
  B.update(0,0,{});
  users.set(id,1+(users.get(id)||0));
  let released=false;
  g.userData.dispose=()=>{
   if(released)return;released=true;
   const extra=new Set();
   for(const node of [B.racket,B.stars])node?.traverse(o=>{
    if(!o.isMesh)return;
    extra.add(o.geometry);for(const mat of [].concat(o.material))if(mat!==K.outlineMat)materials.add(mat);
   });
   users.set(id,users.get(id)-1);
   wreath.release();extra.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());skins.forEach(o=>o.dispose());
   if(!users.get(id))geometries.forEach(o=>o.dispose());
  };
  return B;
 }
 w.LingPets=w.LingPets||{};
 w.LingPets.emberhorse={
  label:'流焰马',name:'流焰马',egg:{shell:0xc18a6b,spot:0x823e3f,glow:0xee985a},
  stageNotes:{
   baby:'栗色幼驹，额前一抹白，迈步时红绳上的小金铃跟着轻摇。',
   adult:'长颈高肩，鬃尾迎风，扬蹄间胸前赤玉轻晃。',
   ascend:'午 · 燎原。赤金长鬃层层翻卷，四蹄踏焰，腰侧金纹流动。'
  },
  prepare,build
 };
})(window);
