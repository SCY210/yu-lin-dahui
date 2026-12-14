/* 潮铃水豚 · 三阶段各自按需装载，动作共用宿主的时钟、暂停和绘制循环。 */
(function () {
  'use strict';
  function nap(T) {
    const n=128,src=new Float32Array(n*n),dst=new Uint8Array(4*n*n);let seed=479;
    for(let i=0;i<src.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;src[i]=seed/4294967296-.5}
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=n*y+x;let thread=0;for(let j=-4;j<=4;j++)thread+=src[((y+j)&127)*n+x]*(5-Math.abs(j));
      dst[4*i]=Math.max(0,Math.min(255,Math.round(128+thread*29)));
      dst[4*i+1]=Math.round(127+225*src[i]);dst[4*i+2]=0;dst[4*i+3]=255;
    }
    const tex=new T.DataTexture(dst,n,n,T.RGBAFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
  }
  const vs=[
    '#include <common>','#include <skinning_pars_vertex>','#include <morphtarget_pars_vertex>',
    'varying vec3 vClip; varying vec3 vN; varying vec3 vP; varying vec3 vTint; varying vec3 vSurf;',
    'void main(){',
    'vP=position;vSurf=normal;vTint=color.rgb;',
    '#include <beginnormal_vertex>','#include <skinbase_vertex>','#include <skinnormal_vertex>',
    'vN=normalize(normalMatrix*objectNormal);',
    '#include <begin_vertex>','#include <morphtarget_vertex>','#include <skinning_vertex>','#include <project_vertex>',
    'vClip=-mvPosition.xyz;}'
  ].join('\n');
  const fs=[
    'varying vec3 vClip; varying vec3 vN; varying vec3 vP; varying vec3 vTint; varying vec3 vSurf;',
    '#ifdef COAT','uniform sampler2D brush;','#endif',
    'void main(){',
    'vec3 n=normalize(vN),eye=normalize(vClip);',
    'vec3 c=max(vec3(.0),1.055*pow(max(vTint,vec3(.00001)),vec3(.4166667))-.055);',
    'float rim=1.-clamp(dot(n,eye),0.,1.);',
    'float sun=dot(n,vec3(-.69,.67,.26));',
    '#ifdef COAT',
    'vec3 p=vP*2.54;',
    'float turn=abs(vSurf.x);',
    'p.y+=.009*sin(p.x*13.)+.013*sin(p.z*12.);',
    'float sway=sign(p.x)*(.013*sin(p.y*7.7)+.009*sin(p.z*8.3));',
    'vec2 u=vec2(p.x+sway-.033*p.z,p.y+.13*p.z);',
    'vec2 v=vec2(p.z+sway-.043*p.x,p.y-.15*p.x);',
    'vec2 fuzz=mix(texture2D(brush,u).rg,texture2D(brush,v).rg,smoothstep(.22,.91,turn))-.5;',
    'vec3 face=vP;', '#ifdef KID', 'face=(vP-vec3(.0,.065,-.065))/.65;', '#endif', '#ifdef TIDE', 'face=(vP-vec3(.0,.805,-.06))/1.07;', '#endif', 'float cheek=smoothstep(.16,.32,abs(face.x))*smoothstep(-.18,.08,face.z)*(1.-smoothstep(.25,.42,abs(face.y-1.0)));',
    'float outer=smoothstep(-.26,.51,sign(vP.x)*vSurf.x);',
    'float tooth=(.11*fuzz.r+.098*fuzz.g)*(1.-.25*cheek);',
    'float dark=1.-smoothstep(.405,.585,c.g);',
    'float light=.937+(.090-.047*cheek*(1.-outer*.80))*sun+.006*n.y+.025*smoothstep(-.45,.95,n.z)+dark*(.072*sun-.014);',
    'c=c*(light+tooth)+vec3(1.,.89,.71)*(.005+.29*rim*rim*(1.-cheek*(.99-.55*outer*outer))+.008*max(0.,sun))*smoothstep(.20,.93,c.r);',
    'c+=vec3(.023,.002,-.004)*(1.-max(0.,sun));',
    'c+=cheek*smoothstep(.48,.83,sign(vP.x)*vSurf.x)*vec3(.063,.078,.072)*(1.-smoothstep(-.86,-.24,n.x));',
    '#endif',
    '#ifdef EYE',
    'c=c*(1.0+.12*sun)+vec3(.12,.10,.08)*pow(max(0.,dot(n,normalize(vec3(-.27,.3,.9)))),36.);',
    '#endif',
    '#ifdef BELL',
    'c*=.944+.20*sun;c+=vec3(1.,.95,.68)*(.13*rim*rim+.89*pow(max(0.,dot(n,vec3(-.50,.52,.69))),68.));',
    '#endif',
    'float alpha=1.;',
    '#ifdef WATER',
    'float spec=pow(max(0.,dot(n,normalize(vec3(-.44,.52,.76)))),52.);',
    'float bead=pow(max(0.,dot(n,normalize(vec3(-.28,.71,.65)))),144.);',
    'float sky=smoothstep(-.14,.37,n.y);',
    'vec3 water=mix(vec3(.71,.92,.75),vec3(.39,.75,.65),sky);',
    'water=mix(water,vec3(.31,.60,.49),smoothstep(.15,.83,rim));',
    'water+=vec3(.23,.18,.1)*pow(max(0.,dot(n,normalize(vec3(.47,-.58,.73)))),8.);',
    'float gleam=smoothstep(.15,.8,spec)+.74*smoothstep(.18,.65,bead);',
    'c=mix(water,vec3(1.,.996,.98),clamp(gleam+.92*smoothstep(.65,.97,rim),0.,1.));',
    'alpha=clamp(.17+.37*sky+.53*rim+.82*gleam,.16,.99);',
    '#ifdef TIDE',
    'vec3 foam=1.055*pow(max(vTint,vec3(.00001)),vec3(.4166667))-.055;',
    'float line=smoothstep(.51,.91,rim)+.42*pow(abs(n.y),7.);',
    'c=mix(foam,vec3(1.,.997,.989),clamp(.89*gleam+.92*line+.33*spec,0.,1.));',
    'alpha=clamp(.46+.44*foam.r+.31*line+.49*gleam,.41,.99);',
    '#endif',
    '#endif',
    'gl_FragColor=vec4(clamp(c,0.,1.),alpha);}'
  ].join('\n');
  let cloth=null, coats=0;
  function apply(T,scene) {
    const kid=scene.getObjectByName('chao_ling_baby'),ascended=scene.getObjectByName('chao_ling_ascend');
    scene.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      const name=o.material.name;
      const tag={Velvet:'COAT',Eye:'EYE',Water:'WATER',Bell:'BELL'}[name];if(!tag)return;
      const water=tag==='WATER',coat=tag==='COAT';
      const uniforms=coat?{brush:{value:cloth||(cloth=nap(T))}}:{};
      const mat=new T.ShaderMaterial({name,vertexColors:true,skinning:true,morphTargets:true,transparent:water,
        side:T.FrontSide,opacity:water?.48:1,depthWrite:!water,
        defines:kid?{[tag]:1,KID:1}:ascended?{[tag]:1,TIDE:1}:{[tag]:1},vertexShader:vs,fragmentShader:fs,uniforms});
      if(coat){
        // 全家福里同屏的多只共用一张微纹理，最后一只离开才释放。
        coats++;
        const release=()=>{mat.removeEventListener('dispose',release);if(!--coats){cloth.dispose();cloth=null}};
        mat.addEventListener('dispose',release);
      }
      o.material=mat;o.frustumCulled=false;
    });
  }

  const pi=Math.PI,tau=2*pi;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const fract=x=>x-Math.floor(x);
  const smooth=x=>x*x*x*(10+x*(6*x-15));
  const swell=(x,at,len)=>x<=at||x>=at+len?0:Math.sin(pi*(x-at)/len)**2;
  const support=.684;
  // 相邻后足稍早摆动，同侧前后脚不一起悬空；每个循环四次落地。
  const phases={forepaw_L:0,forepaw_R:.5,hindpaw_L:.742,hindpaw_R:.242};
  function bind(scene,stage) {
    const bones=Object.create(null), rest=new Map(), transforms=new Map(), blinkMeshes=[];
    const kid=stage==='baby',tall=stage==='ascend';
    const size=kid?.66:1, stride=kid?.193:tall?.326:.318, rate=kid?.962:.807;
    scene.traverse(n=>{
      if(n.isBone){
        bones[n.name]=n;rest.set(n,n.position.clone());
        transforms.set(n,{x:0,y:0,z:0,pitch:0});
      }
      if(n.isSkinnedMesh && n.morphTargetDictionary?.Blink!==undefined)blinkMeshes.push(n);
    });
    if(Object.keys(bones).length!==27||!blinkMeshes.length)throw Error('潮铃水豚缺少骨骼或眼睑形态');
    const legs=['L','R'].map((side,i)=>({
      sign:i===0?-1:1, shoulder:bones['shoulder_'+side],elbow:bones['elbow_'+side],wrist:bones['wrist_'+side],
      front:bones['forepaw_'+side],hip:bones['hip_'+side],heel:bones['heel_'+side],hind:bones['hindpaw_'+side],
      ear:bones['ear_'+side],eye:bones['eye_'+side]
    }));
    // 每个关节在身体坐标系中有自己的目标；将目标反算回父骨骼，肩带起伏不牵动着地的掌心。
    function put(b,x,y,z,pitch=0){
      const o=rest.get(b),p=transforms.get(b.parent),q=transforms.get(b);
      const c=Math.cos(p.pitch),s=Math.sin(p.pitch);
      const ry=o.y+y-p.y,rz=o.z+z-p.z;
      b.position.set(o.x+x-p.x,c*ry+s*rz,-s*ry+c*rz);
      b.rotation.set(pitch-p.pitch,0,0);
      q.x=x;q.y=y;q.z=z;q.pitch=pitch;
    }
    // 单次鉴赏从静止、行走再回到静止。先积分出实际移动距离，再求每只脚下一落点；
    // 连续支撑期的地面坐标不变，起步、停步都不会拉着脚在台面上打滑。
    const length=3.12,ramp=.686;
    function travel(c){
      if(c<=0)return 0;
      if(c>=length)return length-ramp;
      if(c>length-ramp)return length-ramp-travel(length-c);
      if(c>ramp)return c-ramp*.5;
      const t=c/ramp;return ramp*t*t*t*(1-.5*t);
    }
    function limb(leg,fore,cycle,w,sway,dy,reach,yielding,finite) {
      const foot=fore?leg.front:leg.hind;
      const p=fract(cycle+phases[foot.name]);
      let liftTime=clamp((p-support)/(1-support));
      // 支撑期 dz/dcycle=-stride，与地面运动完全相抵；离地/落地速度和加速度连续。
      let dz=stride*w*(support*.5-p+smooth(liftTime));
      let height=w;
      if(finite){
        const off=phases[foot.name],index=Math.floor(cycle+off);
        const at=i=>i<=0?0:i>=3?length-ramp:travel(i-off+support*.5);
        const start=Math.max(0,index-off+support),end=Math.min(length,index-off+1);
        liftTime=end>start?clamp((cycle-start)/(end-start)):0;
        const before=at(index),after=at(index+1);
        dz=stride*(before+(after-before)*smooth(liftTime)-travel(cycle));
        height=Math.min(1,Math.sqrt(Math.max(0,after-before)));
      }
      const arc=height*Math.sin(liftTime*pi)**2;
      dz+=reach*.047*size;
      const y=size*((fore?.053:.045)*arc+.101*reach);
      const x=leg.sign*size*(.010*arc+.018*reach);
      const bend=arc*Math.cos(pi*liftTime);
      if(fore){
        // 肩带在承重中放稳，屈肘、松腕，再由脚掌贴近地面向前接力。
        put(leg.shoulder,.82*sway,.86*dy+.055*y,.237*dz+.01*yielding*size,-.038*arc-.065*reach);
        put(leg.elbow,.42*sway+.82*x,.445*dy+.41*y,.672*dz-.015*size*arc,-.092*arc-.163*reach);
        put(leg.wrist,x,y,dz,.106*bend+.047*arc);
      }else{
        put(leg.hip,.9*sway,.94*dy+.124*y,.26*dz,-.046*arc);
        put(leg.heel,x,y,dz,.077*bend+.030*arc);
      }
      put(foot,x,y,dz,.092*bend+.018*arc-.109*reach);
    }
    // shake/probe 是 0..1 的单次动作进度；0、1 都精确回到原姿势。
    function pose({finite=false,cycle=0,walk=0,shake=0,probe=0,blink=0,resting=0,breath=0,turn=0,chin=0,ear=0,drop=0}={}) {
      const w=clamp(walk),step=tau*fract(cycle);
      const stretch=swell(probe,.08,.82);
      const sniff=swell(probe,.29,.185)+.78*swell(probe,.493,.16);
      const lower=swell(shake,.018,.261),burst=swell(shake,.132,.737);
      const bounce=swell(shake,.19,.3)+.49*swell(shake,.598,.30);
      const swing=Math.sin((shake-.161)*tau*4.74)*burst;
      const follow=Math.sin((shake-.225)*tau*4.74)*burst;
      const sway=size*(.011*w*Math.sin(step-.5)-.030*stretch+.027*swing);
      const body=size*((.033+.0038*Math.cos(2*step-.4))*w+.004*breath+.022*stretch+.04*bounce);
      const chestY=body+size*((.010-.008*w)*breath+.0028*w*Math.sin(2*step-.7)+.043*stretch-.012*lower);
      const rear=body+.057*size*w;
      put(bones.spine,sway,rear,0);
      const chestX=.81*sway-.013*size*w*Math.sin(step-.94);
      put(bones.chest,chestX,chestY,size*(.064*stretch+.012*sniff));
      for(const leg of legs){
        limb(leg,true,cycle,w,chestX,chestY,leg.sign>0?stretch:0,stretch,finite);
        limb(leg,false,cycle,w,sway,rear,0,0,finite);
        const flap=ear+.048*w*Math.cos(2*step-.3)+.67*follow*leg.sign;
        leg.ear.rotation.set(-.204*flap-.141*burst,0,-leg.sign*(.32*flap-.041*turn+.22*burst));
        leg.eye.scale.y=1;
      }
      bones.head.rotation.set(
        -(.054-.045*w)*chin-(.008-.006*w)*breath+.0034*w*Math.sin(2*step-.5)-.112*stretch+.041*sniff+.076*lower-.043*bounce+.02*follow+.083*resting,
        .192*turn+.010*w*Math.sin(step-.93)+.103*stretch+.293*swing,
        -.048*turn+.005*w*Math.sin(step-.44)+.072*stretch-.124*follow
      );
      bones.bead.position.y=rest.get(bones.bead).y+size*((.018-.014*w)*drop+.057*bounce+.005*w*Math.sin(2*step-.1));
      bones.bead.position.x=rest.get(bones.bead).x-size*.026*follow;
      if(tall){
        // 浪尖轻微起伏，不移动脚下绕铃的涟漪。
        bones.tide.scale.y=1+.016*drop+.057*bounce-.021*w;
        bones.tide.rotation.z=.011*drop+.037*follow;
      }
      const closed=clamp(Math.max(blink,resting,1.63*burst));
      for(const m of blinkMeshes)m.morphTargetInfluences[m.morphTargetDictionary.Blink]=closed;
    }
    function animate(t,{finite=false,walk=0,cycle=t*rate,shake=0,probe=0,blink,resting=0,look=1}={}){
      const eye=t%4.68;
      pose({finite,walk,cycle,shake,probe,resting,blink:blink??Math.max(swell(eye,.635,.252),swell(eye,3.54,.21)),
        breath:Math.sin(t*2.83),ear:(1-.69*walk)*(swell(t%3.1,.26,.4)+.74*swell(t%3.1,.62,.34))*(1-resting),
        drop:Math.sin(t*3.1),turn:.39*look*Math.sin(t*1.83)*(1-walk)*(1-resting),chin:.31*Math.sin(t*2.27)});
    }
    // 水珠只在甩水的 0.9 秒内绘制，共用同一批实例；直接附在头部骨架外，避免甩出后跟头转。
    function spray(T){
      const count=9;
      const mesh=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.MeshPhongMaterial({
        color:0x91e5d6,specular:0xffffff,shininess:62,transparent:true,opacity:.81,depthWrite:false}),count);
      mesh.frustumCulled=false;mesh.visible=false;
      const dummy=new T.Object3D();
      scene.add(mesh);
      function update(p){
        mesh.visible=p>.22&&p<.95;
        if(!mesh.visible)return;
        for(let i=0;i<count;i++){
          const side=i%2?1:-1,k=(i*17)%7/6;
          const q=clamp((p-.22-(i%3)*.079)/(.466+.096*k));
          const r=size*(.018+.016*k)*Math.sin(pi*q)**.61;
          dummy.position.set(size*side*(.35+q*(.41+.62*k)),(kid?1.169:tall?2.54:1.689)+size*((.16+.2*k)*4*q*(1-q)-q*q*.47),size*(-.52+(.18-.62*k)*q));
          dummy.scale.set(r,r*1.36,r);dummy.rotation.z=side*1.23*(q-.5);
          dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate=true;
      }
      return {update,dispose(){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh.dispose?.()}};
    }
    return {bones,legs,pose,animate,spray,stride,rate,phases,support,travel,length};
  }
  const assets = new Map(), pending = new Map(), glb = window.LingPetGLB;
  const users = new Map(),forms = { baby:[1.39,.38], adult:[1.65,.71], ascend:[2.03,.54] };
  async function prepare(K,stage) {
    if (!Object.hasOwn(forms,stage)) throw new Error('暂不支持该形态');
    if (assets.has(stage)) return;
    if (!pending.has(stage)) pending.set(stage, (async()=>{
      await glb.loaders(K);
      const data=await glb.load(K,'models/chaoling-'+stage+'-w2.glb');
      assets.set(stage,data.scene);
    })().finally(()=>pending.delete(stage)));
    return pending.get(stage);
  }
  // 给两个触摸部位各一个随骨骼移动的椭球。一次点击不必逐三角形重算蒙皮，
  // 水浪、铃铛不截走长按空地打开工具的手势。
  function touchZones(T,model,head,stage){
    const inverse=new T.Matrix4(),local=new T.Ray(),sphere=new T.Sphere(new T.Vector3(),1);
    const scale=stage==='baby'?.65:stage==='ascend'?1.07:1;
    const zones=[
      [head,'head',new T.Matrix4().makeScale(.93*scale,.63*scale,1.08*scale).setPosition(0,.22*scale,.13*scale)],
      [model,'belly',stage==='baby'?new T.Matrix4().makeScale(.56,.44,.67).setPosition(0,.40,-.44)
        :stage==='adult'?new T.Matrix4().makeScale(.90,.73,1.3).setPosition(0,.7,-.99)
        :new T.Matrix4().makeScale(1.09,.98,1.22).setPosition(0,.94,-.84)]
    ];
    model.raycast=(caster,hits)=>{
      for(const [bone,part,shape] of zones){
        inverse.multiplyMatrices(bone.matrixWorld,shape).invert();
        local.copy(caster.ray).applyMatrix4(inverse);
        const point=local.intersectSphere(sphere,new T.Vector3());
        if(!point)continue;
        point.applyMatrix4(shape).applyMatrix4(bone.matrixWorld);
        const distance=point.distanceTo(caster.ray.origin);
        if(distance>=caster.near&&distance<=caster.far)hits.push({object:model,part,distance,point});
      }
    };
  }
  function build(K,stage,{book=false}={}) {
    if(!assets.has(stage))throw new Error('潮铃水豚造型未就绪');
    const T=K.THREE,[height,shift]=forms[stage],tall=stage==='ascend';
    const g=new T.Group(),body=new T.Group(),model=T.SkeletonUtils.clone(assets.get(stage));
    const rig=bind(model,stage);
    const {head,mouth,jaw,eye_L,eye_R,forepaw_R,bell,tide}=rig.bones;
    const top=new T.Object3D(),box=K.bounds(model),s=height/(box.max.y-box.min.y);
    g.add(body);body.add(model);
    model.position.set(0,-box.min.y*s,shift);
    model.scale.setScalar(s);
    const skeletons=new Set(),geometries=new Set();
    model.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      if(o.material.name==='Bell'||(tall&&o.material.name==='Water'))o.userData.fx=true;
      o.raycast=K.noRay;
      skeletons.add(o.skeleton);geometries.add(o.geometry);
    });
    apply(T,model);
    if(!book)touchZones(T,model,head,stage);
    top.position.y=box.max.y-head.getWorldPosition(new T.Vector3()).y/s+.16+model.position.y/s; head.add(top);
    const hand=new T.Object3D();hand.position.set(.03,.24,.14);forepaw_R.add(hand);
    // 把宿主的视线输入和真实头骨分开，首领战不会把上一帧的转头叠到下一帧上。
    const look=new T.Group();head.add(look);
    const eyes=[eye_L,eye_R],distance=rig.travel(rig.length)*rig.stride;
    const angle=book&&!tall?-.68:-.47,dir=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
    let offset=book?-.5*distance:0,motion='',t=0,mist=null,steps=0,pace=0;
    function bookMotion(action){
      if(action===motion||!['walk','probe','shake'].includes(action))return false;
      motion=action;t=0;return true;
    }
    function update(now,dt,ctx={}) {
      const {x,y,z}=look.rotation;
      const mouthMove=jaw.rotation.x,blink=1-(eye_L.scale.y-.08)/.92;
      const elapsed=Math.max(0,dt||0);
      t+=elapsed;
      const finite=motion==='walk';
      const stroll=!book&&!ctx.sleep&&!ctx.held&&ctx.walkSpeed>0;
      // 全家福的位移由宿主做；此处只驱动四足，不重复给根节点加位移。
      pace+=((stroll?1:0)-pace)*Math.min(1,elapsed*12);
      if(stroll)steps=(steps+elapsed*rig.rate*Math.min(1.8,Math.max(1,ctx.walkSpeed/.45)))%1;
      const cycle=finite?Math.min(rig.length,t*rig.rate):steps;
      const walk=finite?smooth(clamp(Math.min(cycle,rig.length-cycle)/.28)):smooth(pace);
      if(finite)offset=rig.travel(cycle)*rig.stride-distance*.5;
      body.rotation.y=angle;
      if(book)g.position.copy(dir).multiplyScalar(offset*s);
      if(stage==='adult')bell.position.set(1.33,.003,-.73-offset);
      if(tall)bell.position.z=-offset;
      // 只复用本次出招的动作进度，不设额外时钟或伤害/治疗事件。
      const cast=ctx.act==='cast'||ctx.act==='lunge'?clamp(ctx.phase||0):0;
      const probe=motion==='probe'?Math.min(1,t/2.05):ctx.skill==='ambush'?cast:0;
      const shake=motion==='shake'?Math.min(1,t/1.55):ctx.skill==='tideShake'?cast:0;
      rig.animate(now,{finite,walk,cycle,probe,shake,blink,resting:+!!ctx.sleep,look:motion?0:.65});
      if(!motion){
        head.rotation.x+=Math.max(-.155,Math.min(x,.14));
        head.rotation.y+=Math.max(-.22,Math.min(y,.22));
        head.rotation.z+=Math.max(-.12,Math.min(z,.12));
      }
      if(tall&&ctx.skill==='tide')tide.scale.y+=.17*Math.sin(pi*cast);
      jaw.rotation.x=Math.min(.09,mouthMove*.18);
      if(shake>.22&&shake<.95&&!mist)mist=rig.spray(T);
      mist?.update(shake);
      if(probe===1||shake===1||cycle===rig.length)motion='';
    }
    users.set(stage,(users.get(stage)||0)+1);
    let disposed=false;
    g.userData.dispose=()=>{
      if(disposed)return;
      disposed=true;mist?.dispose();
      skeletons.forEach(x=>x.dispose());
      model.traverse(o=>{if(o.isSkinnedMesh)o.material.dispose()});
      users.set(stage,users.get(stage)-1);
      if(!users.get(stage))geometries.forEach(x=>x.dispose());
    };
    return {g,body,head:look,mouth,jaw,eyes,top,hand,update,bookMotion:book?bookMotion:undefined,get bookBusy(){return !!motion},
      wings:[],blush:[],tail:null,crest:null,centerY:height*.46,headDown:.14,lookK:.40,
      footprint:height*.78,localBreathing:true,walkYaw:angle,forwardYaw:angle,modelHeight:height,
      walkPace:rig.stride*rig.rate*s,bouncy:.54,arenaBounce:.68};
  }
  const pets=window.LingPets=window.LingPets||{};
  pets.chaoling={
    label:'潮铃水豚',name:'潮铃',element:'水',voice:{pitch:1160,type:'sine'},
    egg:{shell:0xc0e8d3,spot:0x58ab99,glow:0xffe6a3},
    hatchLine:'叮咚，潮铃水豚来蹭蹭你的手心。',
    prepare,build
  };
})();