/* 凶水双灵 · 离线烘焙的顶点色、可动骨架及共用的金玉和羽流着色。 */
(function () {
  'use strict';
  const {sin,cos,min,max,PI,exp}=Math, tau=2*PI;
  const unit=t=>max(0,min(1,t));
  const ease=(a,b,t)=>{const u=unit((t-a)/(b-a));return u*u*(3-2*u);};
  const pulse=(t,a,b)=>t>a&&t<b?sin(PI*(t-a)/(b-a))**2:0;
  const vertexShader=`
    #include <common>
    #include <skinning_pars_vertex>
    #ifdef ARMOR
      attribute vec2 uv2;
    #endif
    varying vec3 N, E, C;
    varying vec2 U;
    varying vec2 throat;
    void main(){
      C=mix(color.rgb*12.92,1.055*pow(max(color.rgb,vec3(0.)),vec3(.4166667))-.055,step(vec3(.0031308),color.rgb));
      U=vec2(uv.x*2.-1.,uv.y);
      throat=vec2(0.);
      #ifdef ARMOR
        throat=uv2;
      #endif
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      N=normalMatrix*objectNormal;
      #include <begin_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      E=-mvPosition.xyz;
    }`;
  const fragmentShader=`
    varying vec3 N, E, C;
    varying vec2 U;
    varying vec2 throat;
    uniform float finishId;
    uniform float shine;
    float sat(float x){return clamp(x,0.,1.);}
    void main(){
      vec3 n=N*inversesqrt(max(.0000001,dot(N,N)));
      if(!gl_FrontFacing)n=-n;
      vec3 eye=normalize(E);
      float rim=1.-sat(dot(n,eye));
      float key=.5+.5*dot(n,normalize(vec3(-.69,.794,.49)));
      float fill=sat(dot(n,normalize(vec3(.86,.61,.09))));
      float edge=sat(dot(n,normalize(vec3(-.69,.78,-.26))));
      float spec=sat(dot(n,normalize(vec3(-.5,.71,.64)+eye)));
      float sil=pow(rim,2.36);
      float bounce=max(0.,-.55*n.y+.32*n.x);
      vec3 warm=vec3(1.,.594,.342),sky=vec3(.66,.734,1.);
      vec3 rgb=C;
      if(finishId<2.5){
        float x=abs(U.x),s=U.y;
        float trace=s+.184*x+.021*sin(x*5.+s*11.)+.011*cos(19.*s);
        float rate=267.*trace;
        float vis=1.-smoothstep(1.0,4.14,fwidth(rate));
        float strands=.51*sin(rate)+.29*cos(1.89*rate+.35*sin(x*7.))+.2*sin(rate*.632);
        float rachis=(1.-smoothstep(.005,.061,x))*smoothstep(.12,.34,s)*(1.-smoothstep(.84,1.,s));
        float tip=smoothstep(.86,1.,s);
        float velvet=finishId<.5?1.:.0;
        float cut=pow(sat(abs(x)),5.)*.41;
        float barb=smoothstep(.821,.999,x);
        float darkLine=(1.-smoothstep(.01,.056,abs(x-.112)))*.114;
        float thread=sat(tip+.873*barb);
        float pale=pow(key,4.);
        rgb*=vec3(.615,.572,.634)+vec3(.574,.551,.611)*key+.133*fill;
        rgb+=C*(strands*.235*vis+rachis*.141-darkLine+cut)*velvet;
        float quill=(1.-smoothstep(.01,.036,x))*smoothstep(.12,.83,s);
        rgb+=quill*velvet*.069*vec3(1.,.817,.662);
        rgb+=vec3(.055,.027,.039)*thread*velvet;
        rgb+=warm*pow(edge,4.)*tip*.18*velvet;
        rgb+=sky*(.049*fill+.024*bounce);
        rgb+=vec3(1.,.885,.794)*(.079*pale+.054*pow(spec,16.));
        float tiplight=smoothstep(.61,.964,s)*velvet;
        rgb+=(warm*.11+vec3(.04,.023,.047))*tiplight*pow(edge,2.1);
        rgb+=velvet*pow(sat(x),6.)*pow(edge,2.)*warm*.135;
        rgb+=mix(warm,sky,.18+.282*fill)*(.21*sil+.137*edge*edge)*(.613+.88*tip*velvet);
        if(finishId>1.5){
          rgb*=.912;
          rgb+=sky*.122*pow(spec,22.);
        }
      }else if(finishId<3.5){
        rgb=C*(.371+.616*key+.197*bounce)+vec3(.054,.028,.004);
        rgb*=.918+.142*cos(6.6*n.y+.6*n.x);
        rgb+=warm*(.262*pow(rim,1.7)+.16*pow(fill,5.));
        rgb+=vec3(1.,.946,.794)*(.72*pow(spec,37.)+.241*pow(edge,13.));
      }else if(finishId<4.5){
        rgb=C*(.345+.537*key+.33*max(0.,-n.y))+.277*pow(rim,2.7)*sky+.813*pow(spec,58.);
        float sparkle=sat(dot(n,normalize(vec3(.33,.628,.69))));
        rgb+=sky*.35*pow(sparkle,18.);
        rgb+=vec3(.75,.959,1.)*.414*pow(sat(dot(n,normalize(vec3(.48,-.77,.36)))),17.);
      }else if(finishId<5.5){
        rgb=C*(.953+.11*key)+vec3(1.,.857,.811)*.154*pow(spec,51.);
      }else if(finishId<6.5){
        rgb=C*(.785+.225*key)+.215*pow(spec,26.)+.085*sil;
      }else if(finishId<7.5){
        float fire=.068*pow(sil,1.18)+.049*(1.-n.y);
        rgb=rgb*(1.+.093*shine)+warm*fire;
      }
      if(finishId>10.5){
        float sx=(U.x+1.)*12.,sy=U.y*96.;
        float row=floor(sy),v=fract(sy),u=fract(sx-.5*row)*2.-1.;
        if(v<.41*pow(abs(u),1.49)){u+=u<0.?1.:-1.;v++;row--;}
        float x=abs(u),base=.41*pow(x,1.49);
        float end=1.+.41*pow(1.-x,1.49);
        float y=sat((v-base)/(end-base));
        float a=sat(fwidth(sy)*.73);
        float w=sin(3.14159265*y);
        float lobes=(1.-u*u)*(1.-y*.671);
        float edgeLight=1.-smoothstep(.0,.064+a,abs(y-.067));
        float sideLight=1.-smoothstep(.0,.075+a,abs(x-.85));
        float sideDark=1.-smoothstep(.0,.098+a,min(1.-y,1.-x));
        float pattern=.134*lobes+.122*edgeLight+.044*sideLight-.263*sideDark+.027*w;
        float z=fract(throat.y*96.);
        float lip=1.-smoothstep(.0,.071+a,abs(z-.021));
        float throatLight=.027+.161*cos(z*2.7)+.157*lip;
        float factor=mix(pattern,throatLight,throat.x);
        vec3 baseTint=C*(.506+.682*key+.129*fill+factor*(1.-a));
        vec3 sheen=mix(sky,warm,sat(C.r-C.b+.31));
        rgb=baseTint+sheen*(.072*fill+.066*pow(spec,12.)+.078*pow(spec,43.));
        rgb+=warm*(.127*sil+.159*edge*edge+.038*edgeLight*(1.-a));
        rgb+=pow(edge,4.)*warm*.142+sky*.11*pow(fill,7.);
      }else if(finishId>9.5){
        float x=U.x,y=U.y*2.-1.,d=sign(y)*sqrt(max(.0,.25-(abs(y)-.5)*(abs(y)-.5)));
        float q=abs(x-d);
        float h=length(vec2(x,y));
        float w=sat(.64-.51*h+.18*y);
        vec3 fire=mix(vec3(.396,.044,.086),vec3(1.,.546,.076),sat(.42+.61*y-.19*x));
        vec3 water=mix(vec3(.061,.098,.275),vec3(.14,.684,.971),sat(.32-.74*y-.12*x));
        rgb=mix(water,fire,smoothstep(-.028,.028,x-d));
        rgb+=vec3(.865,.607,.377)*(.69*(1.-smoothstep(.0,.057,q))+.51*pow(h,8.));
        rgb+=.931*pow(spec,55.)+.208*w+w*sky*.139;
      }
      rgb+=shine*vec3(.062,.029,.012);
      gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
    }`;
  const paint={Silk:0,Down:1,Scale:2,Gold:3,Gem:4,Glass:5,Seal:10,Armor:11,Beak:6,Bill:6,Ember:7,Ink:8,Shine:9};
  function colorize(T,m,strength){
    const name=m.material.name;
    const shader=new T.ShaderMaterial({name,vertexColors:true,skinning:true,side:T.DoubleSide,defines:name==='Armor'?{ARMOR:1}:{},
      extensions:{derivatives:true},vertexShader,fragmentShader,uniforms:{finishId:{value:paint[name]??8},shine:strength}});
    m.material=shader;
    m.frustumCulled=false;
  }
  const heights={jinwu:[1.46,1.93,2.34],jiuying:[1.49,1.968,2.412]};
  const assets=new Map(),pending=new Map(),users=new Map(),stages=['baby','adult','ascend'];
  async function prepare(K,kind,stage,compact=false){
    const key=kind+'-'+stage+(compact?'-lite':'');
    if(!Object.hasOwn(heights,kind)||!stages.includes(stage))throw Error('灵宠形态未知');
    if(assets.has(key))return;
    if(!pending.has(key))pending.set(key,(async()=>{
      await window.LingPetGLB.loaders(K);
      const asset=await window.LingPetGLB.load(K,'models/'+kind+'-'+stage+'-regalia1'+(compact?'-lite':'')+'.glb');
      assets.set(key,asset.scene);
    })().finally(()=>pending.delete(key)));
    return pending.get(key);
  }
  function build(K,kind,stage,options={}){
    const key=kind+'-'+stage+(options.compact?'-lite':'');
    if(!assets.has(key))throw Error('灵宠尚未加载');
    const T=K.THREE,model=T.SkeletonUtils.clone(assets.get(key));
    const height=heights[kind][stages.indexOf(stage)];
    const group=(parent,x=0,y=0,z=0)=>{
      const p=new T.Group();p.position.set(x,y,z);
      if(parent)parent.add(p);
      return p;
    };
    const g=group(),body=group(g);
    const rest={},bones={},geos=new Set(),skeletons=new Set(),mats=new Set();
    const shine={value:0};
    model.traverse(o=>{
      if(o.isBone){bones[o.name]=o;rest[o.name]=o.position.clone();}
      if(!o.isMesh)return;
      if(!o.isSkinnedMesh)throw Error('未绑定的网格');
      geos.add(o.geometry);skeletons.add(o.skeleton);
      o.raycast=K.noRay;
      colorize(T,o,shine);
      mats.add(o.material);
    });
    const box=K.bounds(model),scale=height/(box.max.y-box.min.y);
    body.add(model);model.scale.setScalar(scale);model.position.y=-box.min.y*scale;
    const pose={T,K,bones,rest,kind,stage,model,height,scale,g,body,group,shine,book:!!options.book};
    const part=kind==='jinwu'?bird(pose):hydra(pose);
    part.update(0,0,{});
    users.set(key,(users.get(key)||0)+1);
    let disposed=false;
    g.userData.dispose=()=>{
      if(disposed)return;
      disposed=true;part.release?.();
      skeletons.forEach(s=>s.dispose());
      mats.forEach(s=>s.dispose());
      users.set(key,users.get(key)-1);
      if(!users.get(key))geos.forEach(s=>s.dispose());
    };
    return {g,body,blush:[],wings:[],eyes:[],centerY:height*(kind==='jinwu'?.47:.36),
      modelHeight:height,localBreathing:true,forwardYaw:0,walkYaw:0,footprint:height*.57,
      headDown:.19,lookK:.44,frameY:height*.49,bouncy:.714,carryAnchor:part.mouth,...part,get bookBusy(){return part.bookBusy;}};
  }
  // 游戏场景只写入视线、眼睑、张嘴等目标值。骨骼在宿主的时钟里求解，无独立动画循环。
  function rig(p,skull,mouth,hand,hits,clips) {
    const {T,model,group,book,height,scale}=p;
    const head=group(skull),jaw=group(skull),eyes=[new T.Group(),new T.Group()];
    const top=group(skull);
    const restTop=Ktop(p,skull);
    top.position.y=restTop+.12/scale;
    let active='',clock=0,walk=0,step=0,tired=0,petted=0,attack=0,magic=0,hurt=0;
    const close=(from,to,dt,k)=>from+(to-from)*(dt>0?1-exp(-dt*k):1);
    const bookMotion=book?name=>{
      if(!Object.hasOwn(clips,name)||name===active)return false;
      active=name;clock=0;return true;
    }:undefined;
    function evaluate(t,dt,state){
      const seconds=max(0,min(.1,dt||0));
      clock+=seconds;
      const progress=active?unit(clock/clips[active]):0;
      const phase=name=>active===name?progress:0;
      if(progress>=1)active='';
      const act=state.act,hit=act==='lunge'||act==='whiff';
      const spell=['cast','buff','heal','cheer'].includes(act);
      const envelope=state.phase===undefined?1:sin(PI*unit(state.phase));
      const idle=state.sleep?1:0;
      tired=close(tired,idle,seconds,6);
      petted=close(petted,state.pet?1:0,seconds,8);
      hurt=close(hurt,act==='hurt'||act==='dizzy'?1:0,seconds,14);
      attack=close(attack,hit?envelope:0,seconds,13);
      magic=close(magic,spell?envelope:0,seconds,10);
      walk=close(walk,idle?0:unit((state.walkSpeed||0)*2.12),seconds,10);
      step+=seconds*(4.813+4.41*walk);
      return {t,seconds,walk,step,tired,petted,hurt,attack,magic,phase,
        flap:act==='flap'||act==='hop'||state.held?1:0,
        pitch:max(-.31,min(.24,head.rotation.x)),
        yaw:max(-.48,min(.48,head.rotation.y)),
        roll:max(-.22,min(.22,head.rotation.z)),
        blink:unit(1-eyes[0].scale.y),jaw:unit(jaw.rotation.x*1.72)};
    }
    // 在关节局部空间求交。手指可以精确点到不同的头，也不会碰到背景光圈。
    if(!book){
      const inv=new T.Matrix4(),ray=new T.Ray(),sphere=new T.Sphere(new T.Vector3(),1);
      const zones=hits.map(([bone,part,x,y,z,w,h,d])=>({
        bone,part,shape:new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)
      }));
      model.raycast=(caster,results)=>{
        for(const z of zones){
          inv.multiplyMatrices(z.bone.matrixWorld,z.shape).invert();
          ray.copy(caster.ray).applyMatrix4(inv);
          const point=ray.intersectSphere(sphere,new T.Vector3());
          if(!point)continue;
          point.applyMatrix4(z.shape).applyMatrix4(z.bone.matrixWorld);
          const distance=point.distanceTo(caster.ray.origin);
          if(distance>=caster.near&&distance<=caster.far)results.push({object:model,part:z.part,point,distance});
        }
      };
    }
    const out={head,eyes,mouth,jaw,hand,top,bookMotion,get bookBusy(){return !!active;}};
    if(book){
      // 近景按轮廓留出飞羽或角尖的空间；横竖屏均以整只为中心。
      const size=p.K.bounds(model).getSize(new T.Vector3());
      out.bookView=aspect=>{
        const half=max(size.x/aspect,size.y)*.627;
        return {x:0,y:height*.57,z:half/.3153+max(.18,size.z*.26),targetY:height*.506};
      };
    }
    return {out,evaluate};
  }
  function Ktop(p,skull){
    p.body.updateMatrixWorld(true);
    return (p.height-skull.getWorldPosition(new p.T.Vector3()).y)/p.scale;
  }
  const blinkAt=(time,offset=0)=>{
    const x=(time+offset)%5.43;
    return max(pulse(x,1.94,2.184),pulse(x,4.52,4.76));
  };

  function bird(p){
    const {bones:b,rest,stage,shine,group}=p;
    const {breast,skull,crest,eyeL,eyeR,sun,rays,mouth,hand,jaw}=b;
    const kid=stage==='baby',high=stage==='ascend';
    const k=kid?1.69:high?1:1.07;
    const limb=[-1,1].map(s=>({s,arm:s<0?b.shoulderL:b.shoulderR,outer:s<0?b.flightL:b.flightR}));
    const tails=Object.values(b).filter(o=>o.name.startsWith('tail'));
    const wings=limb.map(({s})=>{const joint=group();joint.userData.s=s;return joint;});
    const {out,evaluate}=rig(p,skull,mouth,hand,[
      [skull,'head',.037*k,.017*k,.029*k,.34*k,.306*k,.39*k],
      [breast,'belly',0,0,0,kid?.68:.5,kid?.704:.506,kid?.637:.497],
      [b.tail0,'tail',kid?-.19:-.59,-.426,-.23,.56,.27,.39],
      ...limb.map(({outer})=>[outer,'wing',0,0,0,kid?.183:.52,kid?.341:.683,.272])
    ],{soar:2.41,preen:2.89,corona:2.74});
    function update(now,dt,state={}){
      const a=evaluate(now,dt,state),resting=a.tired;
      const flight=a.phase('soar'),preen=a.phase('preen'),circle=a.phase('corona');
      const call=pulse(circle,.183,.852),gather=pulse(circle,.014,.32);
      const roll=pulse(preen,.074,.904);
      const dip=roll*(.64+.35*sin(tau*preen*3));
      const calm=1-.81*resting;
      const breath=sin(now*2.43);
      let raise=0;
      for(const wing of wings){
        raise=max(raise,absWing(wing.rotation.z));
        wing.rotation.z=0;
      }
      const flap=max(a.flap,raise)*.45;
      const wind=ease(.01,.22,flight)*ease(.997,.753,flight);
      const beat=sin(flight*tau*2.76-.416);
      const cast=max(call,a.magic),step=a.walk;
      const lift=max(0,beat)*wind;
      shine.value=.047*(1+sin(now*2.18))+cast*1.18;
      breast.position.y=rest.breast.y+(high?.042:.004)*breath*calm+
        .091*lift+.037*cast-.032*gather-.09*resting+.035*step*Math.abs(sin(a.step*1.5));
      breast.rotation.set(.16*a.attack-.118*cast+.096*a.hurt+.093*gather,.025*sin(now*1.69)+.055*roll,.054*a.hurt-.045*wind*beat,'YXZ');
      breast.scale.set(1+.004*breath,1+.0081*breath,1+.0082*breath);
      skull.rotation.set(.023*sin(now*1.84)+.182*a.attack+.383*dip-.183*cast+.223*resting+a.pitch,
        calm*(.074*sin(now*1.09)-.234*a.attack-.105*wind+.498*roll+a.yaw),
        calm*(.036*sin(now*1.42)+.074*roll+.09*a.petted-.117*a.hurt+a.roll),'YXZ');
      skull.position.z=rest.skull.z+.133*a.attack+.023*dip;
      crest.rotation.x=-.22*a.attack+.067*calm*sin(now*2.28)+.117*cast-.092*wind*beat-.129*resting;
      crest.rotation.z=.057*sin(now*2.86)+.069*roll;
      const blink=max(a.blink,blinkAt(now),resting,a.petted*.96,.91*dip);
      for(const lid of [eyeL,eyeR])lid.scale.y=max(.041,1-.951*blink);
      jaw.rotation.x=.24*max(a.jaw,.44*a.attack,.74*cast,.289*dip);
      mouth.position.y=rest.mouth.y-.106*jaw.rotation.x;
      for(const {s,arm,outer} of limb){
        const steady=calm*(high?.061:.029)*sin(now*2.05+s*.13);
        const flap1=(.383*wind+.097*flap)*beat+.143*step*sin(a.step);
        const pose=(high?-.125:.29)*cast;
        const open=(high?-.311:.243)*wind+pose+steady+flap1+.096*flap*sin(now*8);
        const tuck=(high?.491:.26)*resting+.136*gather;
        arm.rotation.set((high?.061:.041)*cos(now*1.79)+.116*wind*beat,
          -s*(.113*calm*sin(now*1.837+s*.074)+.4*wind*cos(flight*PI*5.52)-.38*tuck),
          s*min(high?.079:.681,open+.065*a.attack-.144*a.hurt-tuck+(s===1?.221:0)*roll),'YXZ');
        outer.rotation.z=s*min(high?.046:.313,.031*calm*sin(now*2.05-.626)+.166*wind*sin(flight*tau*2.76-1.11)+.047*cast);
        outer.rotation.y=-s*(.055*sin(now*1.99)+.12*wind*beat);
      }
      for(let i=0;i<3;i++){
        const key='leg'+i,joint=b[key],paw=b['paw'+i],v=a.step+i*tau/3;
        const q=max(0,sin(v));
        joint.position.y=rest[key].y+.101*step*q*q;
        joint.rotation.x=-.43*step*cos(v)+.27*wind+.14*a.attack+(high?.043*calm*sin(now*2.1+i):0);
        joint.rotation.z=(i-1)*(.085*cast+.098*wind);
        paw.rotation.x=.28*step*cos(v)+.212*wind+(high?.093*sin(now*1.55+i):0);
      }
      for(const [i,n] of tails.entries()){
        n.rotation.set(.048*sin(now*2+i*.33)+.22*cast+.105*wind*beat,
          .045*cos(now*1.38+i*.273)+.066*cast*(i-2),.026*sin(now*2.41+i*.637),'YXZ');
      }
      if(b.pendant)b.pendant.rotation.z=.048*sin(now*2.25)+.12*wind*beat+.093*cast;
      rays.rotation.z=.083*sin(.699*now)+circle*tau;
      sun.position.y=rest.sun.y+.015*breath;
      sun.scale.setScalar(1+.014*breath+.153*cast-.086*gather);
    }
    return Object.assign(out,{wings,update,lift:high?.12:0});
  }
  function absWing(z){return unit(Math.abs(z)-.067);}

﻿
  function hydra(p){
    const {bones:b,rest,stage,shine}=p;
    const kid=stage==='baby',high=stage==='ascend';
    const count=kid?3:high?9:6,center=high?4:kid?1:3;
    const all=Array.from({length:count},(_,i)=>{
      const prefix='n'+i+'_',neck=Array.from({length:5},(_,j)=>b[prefix+j]);
      return {i,neck,root:neck[0],head:b['head'+i],lid:b['lid'+i],maw:b['maw'+i],jaw:b['jaw'+i],
        side:(i-(count-1)*.5)*2/(count-1),phase:i*2.381,water:i%2===0,main:i===center,alive:true,k:1};
    });
    const main=all[center],rk=kid?.254:high?.189:.201;
    const {out,evaluate}=rig(p,main.head,main.maw,b.hand,[
      ...all.map(h=>[h.head,'head',0,.016,.03,rk*1.35,rk*1.38,rk*1.62]),
      [b.chest,'belly',0,0,0,.435,.521,.431],
      [b.coil2,'tail',0,0,0,.61,.285,.374],
      [b.coil3,'tail',0,0,0,.55,.262,.315],
      [b.tip,'tail',0,.108,0,.321,.28,.291]
    ],{patrol:2.86,duet:3.26,coil:2.89});
    const states=all.map(h=>h.water?'水':'火');
    // 关节链末端同时带动额饰、眼睑、龙须和鬃毛。缩回时只缩放这一根颈的根关节。
    function setHeads(alive,opts={}){
      const picks=typeof alive==='number'?all.map(h=>h.i<alive):alive||[];
      for(const h of all){
        h.alive=picks[h.i]!==false;
        if(opts.instant){h.k=+h.alive;h.root.scale.setScalar(h.alive?1:.0001);}
      }
      return all.map(h=>h.alive);
    }
    const coils=Array.from({length:6},(_,i)=>b['coil'+i]);
    function update(now,dt,state={}){
      const a=evaluate(now,dt,state),calm=1-a.tired*.833;
      const inspect=a.phase('patrol'),duet=a.phase('duet'),spin=a.phase('coil');
      const watch=pulse(inspect,.0,.98),sweep=sin(inspect*tau*1.23)*watch;
      const water=pulse(duet,.033,.575),fire=pulse(duet,.403,.944);
      const tail=pulse(spin,.013,.996),twist=sin(spin*tau*1.36)*tail;
      const cast=max(a.magic,water,fire),slip=a.walk,breath=sin(now*1.977);
      shine.value=.08+.054*breath+.96*cast;
      b.chest.position.y=rest.chest.y+.017*calm*breath-.092*a.tired+.061*cast;
      b.chest.rotation.set(.105*a.attack-.046*cast+.055*a.hurt,.047*sweep+.065*twist+.028*sin(a.step)*slip,
        .023*twist+.017*slip*cos(a.step)+.018*a.petted,'YXZ');
      for(const h of all){
        const {i,neck,head,side,phase,main,root}=h;
        const goal=+h.alive;
        if(h.k!==goal){
          h.k+=Math.sign(goal-h.k)*min(Math.abs(goal-h.k),a.seconds*3.23);
          root.scale.setScalar(max(.0001,ease(0,1,h.k)));
        }
        const sign=h.water?1:-1,element=h.water?water:fire;
        const test=pulse(inspect,.07+i*.47/count,.37+i*.47/count);
        const focus=main?1:.332,move=main?.038:.021;
        const shift=calm*sin(1.462*now+phase);
        for(let j=0;j<neck.length;j++){
          const joint=neck[j],k=j/4;
          const up=cos(now*1.19+phase-.562*j)*calm;
          const level=main?.81:1;
          const outstretch=element*sin(2.48*k+duet*PI);
          joint.rotation.set(.013*up+(.053+.042*k)*a.attack*focus-.052*element+.029*test+
            .12*a.tired*k-.023*cast-.021*a.hurt+.017*slip*cos(a.step-j*.65),
            .014*shift+.046*sweep*focus-.021*test*side+.027*element*sign,
            level*(.009*shift+.019*side*a.attack-.026*side*cast+.041*side*outstretch-.019*test*side+
              .018*sweep*focus+.013*slip*sin(a.step+phase-j*.31)),'YXZ');
        }
        const look=focus*(1-watch*.475);
        head.rotation.set(.039*shift+.103*test+.15*a.attack-.149*element+.122*a.tired+a.pitch*look,
          .056*shift-.114*side*test+.225*sweep*focus+look*a.yaw+.119*twist*side,
          move*sin(now*1.593+phase)+.087*test*sign-.061*element*side+.108*a.petted*sign+look*a.roll,'YXZ');
        const blink=max(a.tired,a.petted*.93,a.blink*(main?1:.29),blinkAt(now,phase*.258));
        h.lid.scale.y=max(.064,1-.94*blink);
        const gape=max(a.jaw*focus,.76*element,.94*a.attack*focus,.426*a.magic,.59*test);
        h.jaw.scale.y=.11+10*gape;
        h.jaw.scale.x=.57+.76*gape;
      }
      for(const [j,c] of coils.entries()){
        const end=(j/5)**2;
        c.rotation.x=end*(.036*calm*sin(2.17*now-j*.47)+.208*tail*sin(tau*spin-j*.34));
        c.rotation.z=end*(.053*sin(now*1.92+j)+.194*twist-.067*cast);
        c.rotation.y=.059*slip*sin(a.step-j*.9)+end*(.074*cos(now*1.46-j*.7)+.359*twist);
      }
      b.tip.rotation.y=.15*sin(now*2.07)+.32*tail+.129*cast;
      b.tip.rotation.z=.082*sin(now*2.42)+.182*twist;
      if(b.halo)b.halo.rotation.z=.036*sin(now*.836)+.095*(water-fire);
      if(b.drop)b.drop.rotation.z=.115*sin(now*1.83)-.176*sweep;
      if(b.seal)b.seal.rotation.y=.045*sin(now*1.33)+.146*twist;
    }
    return Object.assign(out,{update,setHeads,headElements:states,
      heads:all.map(h=>({index:h.i,element:states[h.i],main:h.main,group:h.root,head:h.head,get alive(){return h.alive;}}))});
  }
  window.LingRegalia={prepare,build};
})();
