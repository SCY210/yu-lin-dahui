/* 大风 · 凶水五害第二关（2026-12-15 宗主定；同日按绯月九尾的建模水准重做）。风属风暴巨鸷：写实比例的猛禽，
   白脸、深青冠帽和过眼纹、带蜡膜的钩喙，层叠的覆羽和飞羽收在身侧，翼上一道青色旋风纹，扇形尾羽中间几枚卷成旋涡。
   幼崽是灰白绒羽的雏鸟，翅短、只有一枚小卷尾；成年羽翼丰满；化形翼更长，旋风纹、冠羽尖、翼尖和尾涡发出青光。
   与北冥鲲鹏（鱼身鸟翼）区分：两足四趾利爪、白脸钩喙、卷成旋涡的尾羽。
   模型在 models/dafeng-<形态>.glb，由 window.LingPetGLB 读取；骨骼动作都在本文件里现算。 */
(function () {
  'use strict';
  const LP = window.LingPets = window.LingPets || {};
  const ID = 'dafeng', LABEL = '大风';
  /* —— 雕塑模型通用部分：读取 GLB、着色、骨骼代理。四只凶水灵宠各自带一份，互不依赖 —— */
  const assets = new Map(), pending = new Map();
  const STAGES = ['baby', 'adult', 'ascend'];
  function prepare(K, stage) {
    if (!STAGES.includes(stage)) return Promise.reject(new Error(LABEL + '形态未知'));
    if (assets.has(stage)) return Promise.resolve();
    if (!pending.has(stage)) {
      const loader = window.LingPetGLB;
      pending.set(stage, loader.loaders(K)
        .then(() => loader.load(K, 'models/' + ID + '-' + stage + '.glb'))
        .then(gltf => { assets.set(stage, ready(K.THREE, gltf.scene)); })
        .finally(() => pending.delete(stage)));
    }
    return pending.get(stage);
  }
  // 顶点色第四通道存材质参数：0–127 为光泽，128–255 为自发光。拆成独立属性后现算法线，文件里不存。
  function ready(T, scene) {
    scene.traverse(o => {
      if (!o.isMesh) return;
      const geo = o.geometry, src = geo.attributes.color, n = src.count;
      const rgb = new Uint8Array(n * 3), aux = new Uint8Array(n), a = src.array;
      for (let i = 0; i < n; i++) { rgb[3 * i] = a[4 * i]; rgb[3 * i + 1] = a[4 * i + 1]; rgb[3 * i + 2] = a[4 * i + 2]; aux[i] = a[4 * i + 3]; }
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3, true));
      geo.setAttribute('aux', new T.BufferAttribute(aux, 1, true));
      geo.computeVertexNormals();
      geo.computeBoundingBox(); geo.computeBoundingSphere();
    });
    return {scene, users: 0, info: scene.userData};
  }
  const VS = [
    '#include <common>', '#include <skinning_pars_vertex>',
    'attribute float aux; uniform float time;',
    'varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA; varying vec3 vP;',
    'void main(){',
    'vC=color; vA=aux; vP=position;',
    '#include <beginnormal_vertex>', '#include <skinbase_vertex>', '#include <skinnormal_vertex>',
    'vN=normalize(normalMatrix*objectNormal);',
    '#include <begin_vertex>',
    'float wob=smoothstep(.55,1.,(aux*255.-128.)/127.);',
    'if(wob>0.){float ph=time*7.+position.y*9.+position.x*5.;transformed.x+=wob*.045*sin(ph);transformed.z+=wob*.035*cos(ph*.83+1.7);transformed.y+=wob*.03*sin(ph*1.31);}',
    '#include <skinning_vertex>', '#include <project_vertex>',
    'vV=-mvPosition.xyz;}'
  ].join('\n');
  const FS = [
    'uniform float flash; uniform vec3 rimTint; uniform vec3 shadeTint; uniform float fuzz;',
    'varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA; varying vec3 vP;',
    'float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}',
    'float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    'return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),',
    'mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}',
    'void main(){',
    'vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n;',
    'vec3 v=normalize(vV);',
    'float a=vA*255.;',
    'float gloss=a<127.5?clamp(a/127.,0.,1.):0.;',
    'float glow=a<127.5?0.:clamp((a-128.)/127.,0.,1.);',
    'vec3 base=vC;',
    'float soft=(1.-gloss)*(1.-glow);',
    // 绒面的细纹：沿竖向拉长的两层噪声
    'float fz=vn(vec3(vP.x*130.,vP.y*60.,vP.z*22.))*.6+vn(vec3(vP.x*55.,vP.y*26.,vP.z*9.)+7.)*.4-.5;',
    'base*=1.+fuzz*fz*soft;',
    'vec3 L=normalize(vec3(-.42,.74,.52));',
    'float d=dot(n,L);',
    'float lit=smoothstep(-.5,.78,d);',
    'float sky=n.y*.5+.5;',
    'vec3 c=base*mix(shadeTint,vec3(1.05,1.03,1.0),lit);',
    'c*=mix(.88,1.06,sky);',
    // 背光一侧的暖色补光
    'c+=base*vec3(.16,.10,.07)*smoothstep(.1,.9,dot(n,normalize(vec3(.75,.1,-.4))));',
    'float ndv=clamp(dot(n,v),0.,1.);',
    'float rim=pow(1.-ndv,2.7);',
    'float rimKey=smoothstep(-.6,.6,n.y+.45*n.x);',
    'c+=rimTint*rim*(.18+.82*rimKey)*(.35+.65*soft);',
    'c+=base*pow(1.-ndv,1.4)*.10*soft;',
    'vec3 hv=normalize(L+v);',
    'float sp=pow(max(dot(n,hv),0.),mix(10.,150.,gloss))*gloss;',
    'float sp2=pow(max(dot(n,normalize(vec3(.5,.55,.67))),0.),mix(14.,90.,gloss))*gloss*.35;',
    'c+=vec3(1.,.97,.92)*(sp*1.05+sp2);',
    'vec3 lum=base*(1.18+.25*rim)+vec3(.10,.07,.03);',
    'c=mix(c,lum,min(1.,glow*2.2));',
    'c+=flash*vec3(.22,.20,.16);',
    'gl_FragColor=vec4(clamp(c,0.,1.),1.);}'
  ].join('\n');
  const FS_VEIL = [
    'uniform float flash; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA;',
    'void main(){vec3 n=normalize(vN);float ndv=abs(dot(n,normalize(vV)));',
    'float al=clamp(vA*2.,0.,1.)*(.35+.65*pow(1.-ndv,1.5));',
    'gl_FragColor=vec4(vC*(1.+.3*(1.-ndv))+flash*.15,al);}'
  ].join('\n');

  /* cfg：{yaw, tint:{rim,shade,fuzz}}；触摸部位、嘴和握拍点的位置随模型存在 GLB 的 extras 里 */
  function instance(K, stage, cfg) {
    const T = K.THREE, asset = assets.get(stage), info = asset && asset.info;
    if (!asset) throw new Error('请先加载' + LABEL + '模型');
    const g = new T.Group(), body = new T.Group(), scene = T.SkeletonUtils.clone(asset.scene);
    g.add(body); body.add(scene); g.userData.modelId = ID + '-' + stage;
    scene.rotation.y = cfg.yaw || 0;
    const bones = {}, rest = {}, uniforms = {time: {value: 0}, flash: {value: 0},
      rimTint: {value: new T.Color(cfg.tint.rim)}, shadeTint: {value: new T.Color(cfg.tint.shade)}, fuzz: {value: cfg.tint.fuzz == null ? .16 : cfg.tint.fuzz}};
    const mats = [], skeletons = new Set(), geos = new Set();
    scene.traverse(o => {
      if (o.isBone) { bones[o.name] = o; rest[o.name] = o.position.clone(); }
      if (!o.isSkinnedMesh) return;
      const veil = o.material.name === 'Veil';
      const m = new T.ShaderMaterial({name: o.material.name, vertexColors: true, skinning: true, side: T.DoubleSide,
        transparent: veil, depthWrite: !veil, blending: veil ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: VS, fragmentShader: veil ? FS_VEIL : FS, uniforms});
      // 斗法页受击、回血时会调高 emissiveIntensity，这里转成一点泛白
      m.emissive = new T.Color(0xffffff); m.emissiveIntensity = 0;
      o.onBeforeRender = () => { uniforms.flash.value = m.emissiveIntensity; };
      o.material = m; o.frustumCulled = false; o.raycast = K.noRay;
      if (veil) { o.renderOrder = 2; o.userData.fx = true; }
      mats.push(m); skeletons.add(o.skeleton); geos.add(o.geometry);
    });
    // 触摸部位：跟着骨骼走的椭球，不逐三角形求交
    const inv = new T.Matrix4(), local = new T.Ray(), unit = new T.Sphere(new T.Vector3(), 1);
    const zones = info.zones.map(([bone, part, s, o]) => [bones[bone], part, new T.Matrix4().makeScale(s[0], s[1], s[2]).setPosition(o[0], o[1], o[2])]);
    const touch = new T.Object3D(); scene.add(touch);
    touch.raycast = (caster, hits) => {
      for (const [bone, part, shape] of zones) {
        inv.multiplyMatrices(bone.matrixWorld, shape).invert();
        local.copy(caster.ray).applyMatrix4(inv);
        const point = local.intersectSphere(unit, new T.Vector3());
        if (!point) continue;
        point.applyMatrix4(shape).applyMatrix4(bone.matrixWorld);
        const distance = point.distanceTo(caster.ray.origin);
        if (distance >= caster.near && distance <= caster.far) hits.push({object: touch, part, distance, point});
      }
    };
    const grp = (parent, x = 0, y = 0, z = 0) => { const o = new T.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    // 页面每帧改写这些代理节点，update 里再转到骨骼上
    const head = grp(body), jaw = grp(head), tail = grp(body), eyes = [grp(head), grp(head)];
    const wings = [-1, 1].map(s => { const w = grp(body); w.userData.s = s; return w; });
    const at = ([bone, x, y, z]) => grp(bones[bone], x, y, z);
    const mouth = at(info.mouth), hand = at(info.hand);
    scene.updateMatrixWorld(true);
    const hp = bones[info.mouth[0]].getWorldPosition(new T.Vector3());
    const top = grp(body, hp.x, info.height + .14, hp.z);
    head.position.copy(hp);
    const euler = new T.Euler(), quat = new T.Quaternion();
    const rig = {
      bones, rest, stage, baby: stage === 'baby', spirit: stage === 'ascend',
      reset() { for (const k in bones) { const b = bones[k]; b.position.copy(rest[k]); b.quaternion.identity(); b.scale.set(1, 1, 1); } },
      rot(name, x, y, z) { const b = bones[name]; if (!b) return; quat.setFromEuler(euler.set(x || 0, y || 0, z || 0)); b.quaternion.multiply(quat); },
      move(name, x, y, z) { const b = bones[name]; if (b) { b.position.x += x || 0; b.position.y += y || 0; b.position.z += z || 0; } },
      size(name, x, y, z) { const b = bones[name]; if (b) b.scale.set(x, y == null ? x : y, z == null ? x : z); }
    };
    asset.users++;
    let gone = false;
    g.userData.dispose = () => {
      if (gone) return; gone = true;
      skeletons.forEach(s => s.dispose()); mats.forEach(m => m.dispose());
      if (--asset.users === 0) geos.forEach(geo => geo.dispose());
    };
    return {T, g, body, scene, rig, info, uniforms, head, jaw, tail, eyes, wings, mouth, top, hand};
  }
  const ease = (v, to, dt, r) => v + (to - v) * (1 - Math.exp(-dt * r));
  const isAny = (act, list) => list.indexOf(act) >= 0;
  const STRIKE = ['lunge', 'whiff'], POWER = ['cast', 'buff', 'heal', 'cheer', 'flap', 'spin'], PAIN = ['hurt', 'dizzy', 'shake'];

  /* 四足短腿的通用动作：对角步、冲撞低头、施法昂首、受击后仰、趴下打盹。extra(m) 里加各自的部件 */
  function quadUpdate(I, extra) {
    const rig = I.rig, u = I.info.height / 1.5, m = {charge: 0, power: 0, jolt: 0, gait: 0, cycle: 0, nap: 0, air: 0, u};
    return function update(t, dt, state) {
      dt = Math.min(.08, Math.max(0, dt || 0)); state = state || {};
      const sleep = !!state.sleep, act = state.act;
      m.charge = ease(m.charge, isAny(act, STRIKE) ? 1 : 0, dt, 10);
      m.power = ease(m.power, isAny(act, POWER) ? 1 : 0, dt, 7);
      m.jolt = ease(m.jolt, isAny(act, PAIN) ? 1 : 0, dt, 14);
      m.nap = ease(m.nap, sleep ? 1 : 0, dt, 5);
      m.air = ease(m.air, Math.min(1, (state.hop || 0) * 3), dt, 12);
      m.gait = ease(m.gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6 + m.charge * .9), dt, 9);
      m.cycle += dt * (5.5 + m.gait * 6.5);
      const {charge, power, jolt, gait, cycle, nap, air} = m, awake = 1 - nap, br = Math.sin(t * (sleep ? 1.3 : 2.3));
      m.t = t; m.dt = dt; m.sleep = sleep; m.awake = awake; m.br = br; m.act = act;
      rig.reset();
      rig.size('Chest', 1 + .014 * br, 1 + .022 * br, 1);
      rig.move('Hips', 0, -(I.info.drop || .1 * u) * nap + (-.012 * gait * Math.abs(Math.sin(cycle)) + .02 * power) * u, 0);
      rig.rot('Hips', -.1 * power + .08 * charge - .05 * jolt, 0, .03 * gait * Math.sin(cycle));
      for (const [n, s] of [['L', -1], ['R', 1]]) for (const f of ['F', 'B']) {
        const ph = cycle + ((s > 0) !== (f === 'F') ? Math.PI : 0), sw = Math.sin(ph), fr = f === 'F';
        rig.rot('Leg' + f + n, gait * .42 * sw + charge * (fr ? -.4 : .35) + air * (fr ? -.4 : .4) + power * (fr ? -.3 : .08) + nap * (fr ? -1.3 : -1.1), 0, s * nap * .2);
        rig.rot('Shin' + f + n, gait * .5 * Math.max(0, -Math.cos(ph)) + nap * (fr ? 2.3 : 2.2) + air * (fr ? .6 : -.3), 0, 0);
      }
      rig.rot('Neck', charge * .3 - jolt * .2 + nap * .22 - power * .16 + .02 * br * awake, .04 * Math.sin(t * .9) * awake, 0);
      rig.rot('Head', I.head.rotation.x, I.head.rotation.y, I.head.rotation.z);
      rig.rot('Jaw', I.jaw.rotation.x * .9 + power * .2, 0, 0);
      const flap = Math.abs(I.wings[1].rotation.z) - .06;
      for (const [n, s] of [['L', -1], ['R', 1]]) {
        const beat = (t + (s > 0 ? 1.7 : 0)) % 4.3, flick = beat < .36 ? Math.sin(beat * 17.4) * Math.sin(beat * 8.7) : 0;
        rig.rot('Ear' + n, -charge * .4 + nap * .3 + jolt * .3, 0, s * (-.25 * flick * awake - flap * .35 - .2 * nap + .3 * jolt));
      }
      const blink = sleep ? .08 : I.eyes[0].scale.y;
      rig.size('EyeL', 1, blink, 1); rig.size('EyeR', 1, blink, 1);
      rig.rot('Tail', I.tail.rotation.x * .5, I.tail.rotation.y, (.3 * Math.sin(t * 4.4) + .25 * Math.sin(t * 13) * power) * awake);
      rig.rot('TailTip', 0, 0, .35 * Math.sin(t * 4.4 - .9) * awake);
      if (extra) extra(m);
      I.uniforms.time.value = t;
    };
  }
  const result = (I, update, o) => Object.assign({g: I.g, body: I.body, head: I.head, tail: I.tail, jaw: I.jaw, eyes: I.eyes, wings: I.wings, blush: [],
    mouth: I.mouth, top: I.top, hand: I.hand, crest: null, update, localBreathing: true, centerY: I.info.centerY, lift: 0, hover: false,
    modelHeight: I.info.height, frameY: I.info.height * .5, headDown: .18, lookK: .6}, o);
  function build(K, stage) {
    const yaw = -.4, baby = stage === 'baby', spirit = stage === 'ascend';
    const I = instance(K, stage, {yaw, tint: {rim: 0xe8fbff, shade: 0x8088b4, fuzz: .1}});
    const rig = I.rig, u = I.info.height / 1.56;
    let strike = 0, power = 0, jolt = 0, gait = 0, cycle = 0, nap = 0, air = 0, spin = 0;
    // 扑击时前倾、双翼后掠；施法时张翼、尾羽旋涡转起来；受击缩颈垂翼；睡着蹲下埋头
    function update(t, dt, state) {
      dt = Math.min(.08, Math.max(0, dt || 0)); state = state || {};
      const sleep = !!state.sleep, act = state.act;
      strike = ease(strike, isAny(act, STRIKE) ? 1 : 0, dt, 10);
      power = ease(power, isAny(act, POWER) ? 1 : 0, dt, 7);
      jolt = ease(jolt, isAny(act, PAIN) ? 1 : 0, dt, 14);
      nap = ease(nap, sleep ? 1 : 0, dt, 5);
      air = ease(air, Math.min(1, (state.hop || 0) * 3), dt, 12);
      gait = ease(gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6), dt, 9);
      cycle += dt * (7 + gait * 5); spin += dt * (power * 9 + .0);
      const awake = 1 - nap, br = Math.sin(t * (sleep ? 1.3 : 2.4));
      rig.reset();
      rig.size('Hips', 1 + .012 * br, 1 + .02 * br, 1 + .012 * br);
      rig.move('Hips', 0, -(I.info.drop || 0) * nap + .012 * gait * Math.abs(Math.sin(cycle)) * u, 0);
      rig.rot('Hips', .4 * strike - .1 * jolt - .08 * power, 0, .05 * gait * Math.sin(cycle));
      rig.rot('Chest', .1 * strike - .06 * jolt + .03 * br, 0, 0);
      for (const [n, s] of [['L', -1], ['R', 1]]) {
        const sw = Math.sin(cycle + (s > 0 ? Math.PI : 0));
        rig.rot('Leg' + n, gait * .55 * sw - .4 * strike + .1 * jolt - air * .5 - nap * .9, 0, 0);
        rig.rot('Shin' + n, gait * .4 * Math.max(0, -sw) + nap * 1.5 + air * .5, 0, 0);
        // 页面给的拍翅量叠在各自的姿势上
        const flap = Math.abs(I.wings[1].rotation.z) - .06;
        const open = baby ? Math.min(1.5, flap * 1.1 + power * 1.05 + air * .6 + strike * .5 + .015 * br) : flap * .6 + power * (.5 + .14 * Math.sin(t * 9)) + air * .4 + strike * .3 - jolt * .35 - nap * .7 + .03 * br;
        rig.rot('Wing' + n, baby ? -open * .25 - strike * .3 : 0, baby ? s * open * .25 : -s * strike * .5, s * open);
        rig.rot('WingTip' + n, 0, 0, s * (open * .5 + .08 * Math.sin(t * 9 + 1) * power));
      }
      rig.rot('Head', I.head.rotation.x + nap * .3 - jolt * .22 - strike * .2 + .02 * br, I.head.rotation.y + .05 * Math.sin(t * .9) * awake, I.head.rotation.z);
      rig.move('Head', 0, (-.03 * jolt - .04 * nap) * u, 0);
      rig.rot('Jaw', I.jaw.rotation.x * 1.2, 0, 0);
      rig.rot('Crest', -.25 * strike + .3 * jolt + .1 * Math.sin(t * 2.7) * awake + .25 * power, 0, .12 * jolt * Math.sin(t * 30));
      const blink = sleep ? .08 : I.eyes[0].scale.y;
      rig.size('EyeL', 1, blink, 1); rig.size('EyeR', 1, blink, 1);
      rig.rot('Tail', I.tail.rotation.x * .5 + .15 * strike, I.tail.rotation.y * .8, .1 * Math.sin(t * 2.2) * awake);
      rig.rot('TailTip', .5 * Math.sin(spin) * power + .1 * Math.sin(t * 3.3) * awake, 0, .3 * Math.sin(spin * 1.3) * power);
      I.uniforms.time.value = t;
    }
    update(0, 0, {});
    return result(I, update, {forwardYaw: yaw, walkYaw: yaw, footprint: baby ? .75 : .95, bouncy: baby ? 1.35 : 1, pitchK: baby ? 1.2 : 1, headDown: .2, lookK: .8});
  }

  LP.dafeng = {
    label: '大风', name: '旋鸷', element: '风',
    voice: { pitch: 980, type: 'sawtooth' },
    egg: { shell: 0x434b6b, spot: 0xeef1f6, glow: 0x7ff5d4 },
    hatchLine: '呼——蛋壳被一阵小旋风吹开了。',
    lines: {
      head: ['啾——！', '冠羽别压，压塌了不好看', '我盯着球呢'],
      belly: ['胸口的白羽软吧？', '咕…别挠', '吃饱了才飞得高'],
      wing: ['翅膀一扇就起风', '旋风纹会转的哦', '小心被吹跑'],
      tail: ['尾巴是个小风车', '别抓尾羽，会散'],
      pet: ['咕咕…舒服', '顺着羽毛摸', '再摸摸冠羽'],
      eat: ['一口叼走！', '咕噜——好吃', '灵果也能当猎物'],
      catch: ['俯冲——叼住了！', '风比你快一步', '再来！'],
      win: ['扶摇直上！', '风起了！', '谁也追不上我'],
      night: ['Zzz…（缩着脖子蹲下，尾巴小风车慢慢停下）']
    },
    stageNotes: {
      baby: '灰白绒羽的雏鸷，白脸、小钩喙，翅膀还短，尾羽里卷着一个小小的旋涡。',
      adult: '半展巨翼的风暴神鸷，长冠羽后掠，飞羽又长又尖、羽尖拖着青色风带，胸口一道风纹，利爪粗壮。',
      ascend: '冠羽成扇、多出一对副翼，羽尖风带更长更亮，双腿缠着旋风，尾羽旋涡放光。'
    },
    prepare, build
  };
})();
