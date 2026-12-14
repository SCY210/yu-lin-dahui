/* 忘忧朏朏 · 仅在需要时加载。三阶共享静态网格与动画片段，每只单独复制骨架和表情。 */
(function () {
  'use strict';
  const pets = window.LingPets = window.LingPets || {};
  const heightByStage = {baby: 1.36, adult: 1.74, ascend: 1.98};
  let source, pending, users = 0;
  async function prepare(K, stage) {
    if (!Object.hasOwn(heightByStage, stage)) throw new Error('朏朏形态未知');
    if (source) return;
    if (!pending) {
      const loader = window.LingPetGLB;
      pending = loader.loaders(K).then(() => loader.load(K, 'models/feifei.glb'))
        .then(asset => { source = asset; }).finally(() => { pending = null; });
    }
    await pending;
  }

  // 毛流纹理由固定种子生成。照明只作用于朏朏，场景的亮度和其它灵宠保持原样。


  let hairs;
  function grainTexture(T){
   if(hairs)return hairs;
   const N=256,data=new Uint8Array(N*128*4);
   let seed=127;
   for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
   const texture=new T.DataTexture(data,N,128,T.RGBAFormat);
   texture.generateMipmaps=true;texture.minFilter=T.LinearMipMapLinearFilter;texture.magFilter=T.LinearFilter;
   texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.needsUpdate=true;
   hairs=texture;return texture
  }
  function artMaterial(T,id,b){
   const mat=new T.ShaderMaterial({
    transparent:id===12,depthWrite:id!==12,
    uniforms:{strands:{value:id===12?brushTexture(T):null},furNoise:{value:grainTexture(T)},kind:{value:id},},
    vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      #include <skinning_pars_vertex>
      varying vec3 vN;varying vec3 vEye;varying vec3 dc;varying vec2 tex;
      void main(){
        vec3 p=position;
        #ifdef USE_MORPHTARGETS
          p+=morphTarget0.xyz*morphTargetInfluences[0];
        #endif
        vec3 transformed=p;
        #include <skinbase_vertex>
        #include <skinning_vertex>
        p=transformed;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        vec3 nn=normal;
        #ifdef USE_MORPHNORMALS
         nn+=morphNormal0*morphTargetInfluences[0];
        #endif
        vec3 objectNormal=nn;
        #include <skinnormal_vertex>
        vN=normalize(normalMatrix*objectNormal);

        vEye=-mv.xyz;dc=mix(color.rgb*12.92,1.055*pow(max(color.rgb,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),color.rgb));tex=uv;
      }`,
    fragmentShader:`
      varying vec3 vN;varying vec3 vEye;varying vec3 dc;varying vec2 tex;
      uniform float kind;uniform sampler2D furNoise;uniform sampler2D strands;

      void main(){
        vec3 n=normalize(vN),e=normalize(vEye);
        if(!gl_FrontFacing&&abs(kind-9.)>.1&&kind<11.5)n=-n;
        float f=max(0.,dot(n,e)),rim=pow(1.-f,2.);
        vec3 key=normalize(vec3(-.57,.79,.51));
        vec3 bounce=normalize(vec3(.78,.28,.56));
        vec3 behind=normalize(vec3(-.4,.74,-.62));
        float a=clamp(dot(n,key)*.62+.49,0.,1.);
        float fill=max(0.,dot(n,bounce)),r=pow(max(0.,dot(n,behind)),2.);
        float spec=pow(max(0.,dot(n,normalize(key+e))),36.);
        vec3 warm=vec3(1.,.968,.927),sky=vec3(.895,.956,1.);
        vec3 shadow=vec3(.612,.607,.641)+.032*n.y;
        vec3 lighting=mix(shadow,vec3(1.014,1.006,1.),a)+sky*.072*fill;
        vec3 col=dc*lighting;float opacity=1.;
        if(kind>11.5){
         vec4 fleck=texture2D(strands,tex);
         if(fleck.a<.028)discard;opacity=(.17+.564*fleck.a)*fleck.a;
         col=dc*(lighting*.957+vec3(.056))*(.768+.277*fleck.r);
         col+=warm*rim*.068+sky*r*.082;
        }else if(kind<1.5||abs(kind-9.)<.1){
         float furScale=(kind<.5?1.12:.45);
         float u=tex.x,t=tex.y;
         float v=u+.033*sin(t*4.15+u*2.7)+.0074*sin(t*5.25+u*13.6);
         vec2 flow=vec2(v*furScale,t*.026);
         vec3 strand=vec3(texture2D(furNoise,flow).x,texture2D(furNoise,flow*vec2(.31,1.8)).y,texture2D(furNoise,flow*vec2(.113,2.1)).z)-.5;
         float fiber=dot(strand,vec3(.195,.126,.055));
         col*=1.+fiber*(kind<.5?.437:kind>8.?0.:1.0);
         if(kind>8.){col+=vec3(.044,.045,.048)*(.66+abs(u));}
         else col+=vec3(.032,.026,.018)*rim;
         col+=warm*rim*(.053+.131*r)+sky*.035*spec+warm*r*.113;
        }else if(kind<2.5){
         col+=warm*rim*.055;
        }else if(kind<4.5){
         col+=sky*rim*.108+vec3(1.,.921,.674)*spec*.318;
         if(kind>3.5)col+=vec3(.07,.091,.092)*fill;
        }else if(kind<5.5)col=dc;
        else if(kind<6.5)col=dc*(.775+.237*a);
        else if(kind<7.5)col=dc*lighting+warm*.095*spec;
        else if(kind>10.5)col=dc+sky*.034*rim;
        vec3 shoulder=max(col-vec3(.895),vec3(0.));col=min(col,vec3(.895))+.105*(1.-exp(-shoulder/.131));gl_FragColor=vec4(clamp(col,0.,1.),opacity);
      }`
   });
   if(b){mat.morphTargets=true;mat.vertexShader='uniform float morphTargetInfluences[8];\n'+mat.vertexShader}
   return mat;
  }
  function makeBrush(){
   const w=1024,h=512,bytes=new Uint8Array(w*h*4);
   let r=0x5bc03012;
   const rand=()=>{r=(Math.imul(r,1664525)+1013904223)|0;return(r>>>0)/4294967296};
   for(let i=0;i<bytes.length;i+=4){bytes[i]=bytes[i+1]=bytes[i+2]=255}
   function dab(x,y,r,ink,light){
    for(let i=Math.max(0,Math.floor(x-r-1));i<=Math.min(w-1,Math.ceil(x+r+1));i++){
     const k=(i+y*w)*4,f=Math.min(1,Math.max(0,r+.621-Math.abs(x-i)));
     const a=ink*f,old=bytes[k+3]/255;
     bytes[k]=bytes[k+1]=bytes[k+2]=Math.min(255,Math.round((a*light+(1-a)*old*bytes[k])/Math.max(.0001,a+(1-a)*old)));
     bytes[k+3]=Math.min(255,Math.round((a+(1-a)*old)*255));
    }
   }
   for(let j=0;j<4;j++)for(let i=0;i<96;i++){
    const center=rand()*2-1;
    const len=Math.min(.991,.48+.515*rand()-.123*center*center);
    const a=rand()-.5,b=rand()-.5,off=rand(),curl=.066+.137*rand(),width=(1.34*rand()+.832)*(j===3?.77:1),l=201+rand()*53;
    for(let y=0;y<h*len;y++){
     const t=y/h,k=t/len;
     const d=(.79-.19*t+.175*Math.sin(3*t))*center+curl*a*Math.sin(t*5+off)+b*.51*t*t+.029*Math.cos(8*k+off*5);
     const x=(j+.5+Math.max(-.495,Math.min(.495,d*.458)))*256;
     const thick=.03+width*Math.pow(1-k,.492);
     dab(x,y,thick,Math.min(1,t*18)*Math.min(1,(1-k)*16),l);
    }
   }
   return {w,h,bytes}
  }
  let strip;
  function brushTexture(T){
   if(strip)return strip;
   const {w,h,bytes}=makeBrush();
   const a=new T.DataTexture(bytes,w,h,T.RGBAFormat);
   a.generateMipmaps=true;a.magFilter=T.LinearFilter;a.minFilter=T.LinearMipMapLinearFilter;a.needsUpdate=true;
   strip=a;return strip;
  }

  function build(K, stage) {
    if (!source || !Object.hasOwn(heightByStage, stage)) throw new Error('朏朏尚未就绪');
    const T = K.THREE, baby = stage === 'baby', spirit = stage === 'ascend';
    const height = heightByStage[stage], size = height / (baby ? 4.65 : 4.34);
    const group = (parent, x = 0, y = 0, z = 0) => {
      const p = new T.Group();
      p.position.set(x, y, z);
      if (parent) parent.add(p);
      return p;
    };
    const g = group(), body = group(g), pivot = group(body);
    const cat = T.SkeletonUtils.clone(source.scene);
    const yaw = .84;
    pivot.add(cat);
    pivot.rotation.y = yaw;
    pivot.scale.setScalar(size);
    const neck = cat.getObjectByName('颈肩');
    neck.scale.setScalar(baby ? 1.23 : 1);
    // 外层接住场景的抬头、低头和视线，内层让眨眼与耳尖保持自己的节奏。
    const gaze = group(neck);
    const head = group(gaze);
    head.add(cat.getObjectByName('头部'));
    const mouth = group(head, 0, -.145, .644);
    const top = group(head, 0, 1.51, 0);
    const hand = group(cat.getObjectByName('FR-Paw'), 0, 0, .04);
    const jaw = group(head), eye = group();
    const materials = new Map(), geometry = new Set(), skeletons = new Set(), eyelids = [];
    cat.traverse(o => {
      if (!o.isMesh) return;
      const {coat, region, idleBox} = o.userData;
      geometry.add(o.geometry);
      if (o.skeleton) skeletons.add(o.skeleton);
      const morph = !!o.morphTargetInfluences?.length;
      const key = [coat,morph,!!o.isSkinnedMesh].join('-');
      if (!materials.has(key)) {
        const mat = artMaterial(T, coat, morph);
        mat.skinning = !!o.isSkinnedMesh;
        mat.morphNormals = !!o.geometry.morphAttributes.normal;
        materials.set(key, mat);
      }
      o.material = materials.get(key);
      if (morph) eyelids.push({mesh:o,pose:0});
      // 尾巴绑定时伸直，取景使用站姿卷尾的实际包围盒。
      if (idleBox) o.userData.poseBounds = new T.Box3(
        new T.Vector3().fromArray(idleBox), new T.Vector3().fromArray(idleBox, 3));
      o.userData.part = region;
      o.frustumCulled = false;
    });
    const aura = group(pivot, 0, 2.95, -.22);
    const leaves = [], skull = cat.getObjectByName('Skull'), skullPos = new T.Vector3();
    if (spirit) {
      const jade = new T.MeshBasicMaterial({color:0x9beada,transparent:true,opacity:.73,depthWrite:false});
      const gold = new T.MeshBasicMaterial({color:0xffe6ac,transparent:true,opacity:.8,depthWrite:false});
      const halo = new T.Mesh(new T.TorusGeometry(1.355, .012, 6, 80), jade);
      const arc = new T.Mesh(new T.TorusGeometry(1.43, .013, 6, 42, 2.2), gold);
      arc.rotation.z = .55;
      aura.add(halo, arc);
      const bud = new T.OctahedronGeometry(1, 0);
      for (let i=0; i<7; i++) {
        const leaf = new T.Mesh(bud, i%3 ? jade : gold);
        leaf.scale.set(.047, i%3 ? .124 : .072, .029);
        leaves.push(leaf);
        aura.add(leaf);
      }
      K.fx(aura);
    }

    const mixer = new T.AnimationMixer(cat);
    const clips = new Map(source.animations.map(c => [c.name, mixer.clipAction(c)]));
    for (const id of ['rise','down','jump']) {
      const a = clips.get(id);
      a.setLoop(T.LoopOnce,1);
      a.clampWhenFinished = true;
    }
    let playing = clips.get('stand').play(), action = '', elapsed = 0, seated = false;
    let moving = 0, crouch = 0, watch = 1;
    const crawl = {enabled:false, amount:0, distance:0, snow:true};
    const duration = name => clips.get(name).getClip().duration;
    const end = {walk:duration('walk')*2,run:duration('run')*3,crawl:duration('crawl')*2,
      jump:duration('jump'),rise:duration('rise'),down:duration('down')};
    let queued = '';
    function bookMotion(name) {
      if (!['walk','run','jump','crawl','sit','stand'].includes(name)) return false;
      if (name==='stand' && !seated && action!=='down') {
        action = queued = '';
      } else if (name==='sit') {
        if (seated && !action) return true;
        action = 'down';
        queued = '';
      } else if (seated || action==='down') {
        action = 'rise';
        queued = name==='stand' ? '' : name;
      } else {
        action = name;
        queued = '';
      }
      seated = false;
      elapsed = 0;
      return true;
    }

    function update(now, dt, state = {}) {
      dt = Math.min(.12, Math.max(0,dt));
      elapsed += dt;
      if (action && elapsed >= end[action]) {
        seated = action === 'down';
        action = queued;
        elapsed = 0;
        queued = '';
      }
      const speed = state.walkSpeed || 0;
      let name = action || (seated ? 'sit' : 'stand'), rate = 1;
      if (state.sleep) name = 'sit';
      else if (state.act==='crawl') name = 'crawl';
      else if (!action && (speed>.02 || state.act==='lunge')) {
        name = speed>.61 || state.act==='lunge' ? 'run' : 'walk';
        if (speed>.02) rate = T.MathUtils.clamp(speed*(name==='run'?.78:2.66),.68,1.58);
      }
      const next = clips.get(name);
      if (next !== playing) {
        const fade = name==='rise' || name==='down' ? .12 : .18;
        next.reset().setEffectiveWeight(1).play().crossFadeFrom(playing, fade, false);
        playing = next;
      }
      playing.timeScale = state.sleep ? .45 : rate;
      // 还原上一帧的原始眼睑。动作里连续相同的帧会被混合器跳过，防止一次抚摸让它一直闭眼。
      for (const l of eyelids) l.mesh.morphTargetInfluences[0] = l.pose;
      mixer.update(dt);
      const closed = state.sleep ? 1 : Math.max(state.pet ? .72 : 0, 1-eye.scale.y);
      for (const l of eyelids) {
        const lids = l.mesh.morphTargetInfluences;
        l.pose = lids[0];
        lids[0] = Math.max(closed, l.pose);
      }
      const follow = Math.min(1,dt*6.4);
      moving += (Number(['walk','run','jump','crawl'].includes(name))-moving)*follow;
      crouch += (Number(name==='crawl')-crouch)*follow;
      watch += (Number(name==='stand' && !state.act)-watch)*follow;
      gaze.rotation.y = -watch * (.343+.031*Math.sin(now*1.14));
      gaze.rotation.x = -watch * .075;
      crawl.amount = crouch;
      if (name==='crawl') crawl.distance += dt * size * .668;
      // 原地跑与匍匐会向后伸尾，轻微收镜，并把重心移回台面。
      const scale = size * (1 - moving * .112);
      pivot.scale.setScalar(scale);
      const forward = moving * scale * .948;
      pivot.position.set(Math.sin(yaw)*forward,0,Math.cos(yaw)*forward);
      if (spirit) {
        skullPos.set(0,0,0);
        for (let bone=skull; bone && bone!==cat; bone=bone.parent) {
          bone.updateMatrix();
          skullPos.applyMatrix4(bone.matrix);
        }
        aura.rotation.y = -.25;
        aura.rotation.z = .16 * Math.sin(now*.55);
        aura.position.y = skullPos.y - .066 + .062*Math.sin(now*1.35);
        aura.position.z = skullPos.z - 1.32;
        for (const [i,leaf] of leaves.entries()) {
          const a = now*.24+i*Math.PI*2/leaves.length, d = 1.42+.063*Math.sin(now*1.8+i);
          leaf.position.set(d*Math.cos(a),d*Math.sin(a),.12*Math.sin(a*2));
          leaf.rotation.z = a-.37;
        }
      }
    }

    users++;
    let disposed = false;
    g.userData.dispose = () => {
      if (disposed) return;
      disposed = true;
      mixer.stopAllAction();
      mixer.uncacheRoot(cat);
      skeletons.forEach(s => s.dispose());
      materials.forEach(m => m.dispose());
      const effects = new Set();
      aura.traverse(n => { if (n.isMesh) { effects.add(n.geometry); effects.add(n.material); } });
      effects.forEach(x => x.dispose());
      if (--users===0) {
        geometry.forEach(x => x.dispose());
        hairs?.dispose();
        strip?.dispose();
        hairs = strip = null;
      }
    };
    update(0,0);
    return {g,body,head,jaw,mouth,hand,top,eyes:[eye],wings:[],blush:[],update,crawl,bookMotion,
      get bookBusy(){return !!action;}, walkYaw:yaw,forwardYaw:yaw,lookK:.54,
      modelHeight:height,frameY:height*.50,centerY:height*.47,footprint:height*.62,headDown:.16,bouncy:.54};
  }
  pets.feifei = {
    label:'忘忧朏朏',name:'朏朏',element:'水风',voice:{pitch:1620,type:'sine'},
    egg:{shell:0xedf2ed,spot:0x749da5,glow:0xaceaef},
    hatchLine:'一团雪从袖口钻出来，拿尾尖碰了碰你。',
    stageNotes:{baby:'幼崽 · 初雪覆耳，小爪轻轻试探。',adult:'成年 · 玉叶垂耳，长尾卷起一缕霜。',ascend:'化形 · 月轮映雪，尾尖可寄人间忧。'},
    prepare,build
  };
})();
