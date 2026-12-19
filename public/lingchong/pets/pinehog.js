/* 缀灯松猬 · 圣诞首领战第二夜（2026-12-19 宗主定）。属雷：背刺长成一棵圣诞树的小刺猬，灯串自己会亮会灭。
   幼崽背上是一丛小松苗；成年挂满彩灯彩球，树顶一颗星；化形树更高、积雪、金带和星芒，屁股后面堆着礼盒。
   模型由 scripts/blender/xmas_pets.py 在 Blender 里建，放在 models/pinehog-<形态>.glb，由 window.LingPetGLB 读取；骨骼动作都在本文件里现算。 */
(function () {
  'use strict';
  const LP = window.LingPets = window.LingPets || {};
  const ID = 'pinehog', LABEL = '缀灯松猬';
  /* —— 雕塑模型通用部分：读取 GLB、着色、骨骼代理。四只圣诞灵宠各自带一份，互不依赖 —— */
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
    'attribute float aux;',
    'varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vA; varying vec3 vP;',
    'void main(){',
    'vC=color; vA=aux; vP=position;',
    '#include <beginnormal_vertex>', '#include <skinbase_vertex>', '#include <skinnormal_vertex>',
    'vN=normalize(normalMatrix*objectNormal);',
    '#include <begin_vertex>',
    '#include <skinning_vertex>', '#include <project_vertex>',
    'vV=-mvPosition.xyz;}'
  ].join('\n');
  const FS = [
    'uniform float flash; uniform float time; uniform float lamp; uniform vec3 rimTint; uniform vec3 shadeTint; uniform float fuzz;',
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
    // 彩灯和雪点：同一颗灯颜色相同，按颜色和位置错开明灭；lamp 为 0 时整串熄掉，只剩灯泡的底色
    'float bulb=smoothstep(.68,.74,glow);',
    'float beat=.5+.5*sin(time*2.6+dot(vC,vec3(37.,71.,113.)));',
    'lum=mix(lum,base*(.55+.85*smoothstep(.15,.8,beat)),bulb);',
    // 更亮的一档是雪光和星点，只会变亮，不会熄
    'float spark=smoothstep(.77,.79,glow);',
    'lum=mix(lum,base*(1.+.35*beat),spark);',
    'float on=mix(1.,lamp,bulb*(1.-spark));',
    'c=mix(c,lum,min(1.,glow*2.2)*on);c*=mix(.55,1.,on);',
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
    const bones = {}, rest = {}, uniforms = {time: {value: 0}, lamp: {value: 1}, flash: {value: 0},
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
  /* 弹簧：帽尖、围巾、耳朵、铃铛这些软的部件，身体停下来以后它们晚半拍、再晃两下 */
  const spring = (k, c) => { let x = 0, v = 0; return (to, dt) => { for (let i = 0; i < 2; i++) { v += ((to - x) * k - v * c) * dt / 2; x += v * dt / 2; } return x = Math.max(-1.6, Math.min(1.6, x)); }; };
  /* 眼神：盯一会儿，忽然看向别处，再看回来 */
  function gaze(seed) {
    let x = 0, y = 0, tx = 0, ty = 0, next = 0;
    return (t, dt, on) => {
      if (t > next || next > t + 6) { const r = Math.abs(Math.sin(t * 91.7 + seed) * 43758.5) % 1, q = Math.abs(Math.sin(t * 47.3 + seed * 3) * 24634.6) % 1; tx = r < .45 ? 0 : (r - .72) * 3.4; ty = r < .45 ? 0 : (q - .5) * 1.2; next = t + .7 + q * 2.4; }
      x = ease(x, on ? tx : 0, dt, 16); y = ease(y, on ? ty : 0, dt, 16);
      return [x, y];
    };
  }
  /* 各只通用的状态：冲撞、施法、受击、睡觉、跳、走，以及身体的快慢（给弹簧用） */
  function moods(I, seed) {
    const m = {charge: 0, power: 0, jolt: 0, nap: 0, air: 0, gait: 0, cycle: 0, dt: 0, t: 0}, look = gaze(seed);
    let py = 0, pvy = 0;
    return (t, dt, state) => {
      m.dt = dt = Math.min(.08, Math.max(0, dt || 0)); m.t = t; state = state || {};
      const sleep = !!state.sleep, act = state.act;
      m.act = act; m.sleep = sleep;
      m.charge = ease(m.charge, isAny(act, STRIKE) ? 1 : 0, dt, 11);
      m.power = ease(m.power, isAny(act, POWER) ? 1 : 0, dt, 7);
      m.jolt = ease(m.jolt, isAny(act, PAIN) ? 1 : 0, dt, 15);
      m.nap = ease(m.nap, sleep ? 1 : 0, dt, 4);
      m.air = ease(m.air, Math.min(1, (state.hop || 0) * 3), dt, 13);
      m.gait = ease(m.gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6 + m.charge * .8), dt, 9);
      m.cycle += dt * (5.2 + m.gait * 6.2);
      m.awake = 1 - m.nap; m.br = Math.sin(t * (sleep ? 1.3 : 2.3));
      const y = state.hop || 0, vy = dt ? (y - py) / dt : 0; m.ay = dt ? Math.max(-1, Math.min(1, (vy - pvy) * .12)) : 0; py = y; pvy = vy;
      m.look = look(t, dt, m.awake > .6 && m.jolt < .4);
      I.rig.reset();
      const rig = I.rig, e = I.info.height * .0055, blink = sleep ? .08 : I.eyes[0].scale.y, wide = 1 + .1 * m.jolt + .05 * m.power;
      for (const n of ['EyeL', 'EyeR']) { rig.size(n, wide, Math.max(.06, blink * wide * (1 - .35 * m.charge)), 1); rig.move(n, m.look[0] * e, m.look[1] * e, 0); }
      rig.rot('Head', I.head.rotation.x - m.look[1] * .1, I.head.rotation.y + m.look[0] * .2, I.head.rotation.z + m.look[0] * .05);
      I.uniforms.time.value = t;
      return m;
    };
  }
  const result = (I, update, o) => Object.assign({g: I.g, body: I.body, head: I.head, tail: I.tail, jaw: I.jaw, eyes: I.eyes, wings: I.wings, blush: [],
    mouth: I.mouth, top: I.top, hand: I.hand, crest: null, update, localBreathing: true, centerY: I.info.centerY, lift: 0, hover: false,
    modelHeight: I.info.height, frameY: I.info.height * .5, headDown: .18, lookK: .6}, o);
  /* 四足：对角步，落脚时身体微沉；冲撞低头蹬地，施法昂首，受击后仰，趴下打盹 */
  function legs(I, m, u) {
    const rig = I.rig, {charge, power, jolt, gait, cycle, nap, air} = m;
    rig.size('Chest', 1 + .012 * m.br, 1 + .02 * m.br, 1);
    rig.move('Hips', 0, -(I.info.drop || .1 * u) * nap + (-.02 * gait * Math.abs(Math.sin(cycle)) + .02 * power) * u, 0);
    rig.rot('Hips', -.1 * power + .1 * charge - .06 * jolt, .03 * gait * Math.cos(cycle), .035 * gait * Math.sin(cycle));
    for (const [n, s] of [['L', -1], ['R', 1]]) for (const f of ['F', 'B']) {
      const ph = cycle + ((s > 0) !== (f === 'F') ? Math.PI : 0), sw = Math.sin(ph), fr = f === 'F';
      rig.rot('Leg' + f + n, gait * .45 * sw + charge * (fr ? -.45 : .4) + air * (fr ? -.5 : .5) + power * (fr ? -.22 : .08) + nap * (fr ? -1.35 : -1.15), 0, s * nap * .2);
      rig.rot('Shin' + f + n, gait * .6 * Math.max(0, -Math.cos(ph)) + nap * (fr ? 2.35 : 2.25) + air * (fr ? .8 : -.3), 0, 0);
    }
  }
  function build(K, stage) {
    const yaw = -.5, baby = stage === 'baby', spirit = stage === 'ascend';
    const I = instance(K, stage, {yaw, tint: {rim: 0xfff0cc, shade: 0x857aa6, fuzz: .16}}), rig = I.rig, u = I.info.height / 1.4, mood = moods(I, 11);
    const ta = spring(95, 6.5), tb = spring(60, 4.6), tx = spring(95, 6.5), sniff = spring(200, 12);
    let lamp = 1, lampTo = 1;
    // 走起来树会摇，树尖摇得更晚更大；施法时灯狂闪、浑身一抖；受击缩成一团
    function update(t, dt, state) {
      const m = mood(t, dt, state), {charge, power, jolt, nap, air, gait, cycle, awake} = m;
      legs(I, m, u);
      rig.rot('Neck', charge * .25 - jolt * .1 + nap * .25 - power * .15, 0, 0);
      const near = (t % 5.2) < 1.1 ? 1 : 0, s0 = sniff(near * awake * (1 - gait) * .12 * Math.sin(t * 24) + .25 * jolt, m.dt);
      rig.rot('Head', s0 * .5 + .25 * nap, 0, .06 * Math.sin(t * .8) * awake); rig.move('Head', 0, -.02 * jolt * u, (-.07 * jolt + .05 * charge) * u);
      rig.rot('Jaw', I.jaw.rotation.x * .6 + power * .15, 0, 0);
      const shake = (power * .16 + jolt * .22) * Math.sin(t * 27);
      const a = ta(.3 * gait * Math.sin(cycle) + .05 * Math.sin(t * 1.3) + shake, m.dt), b = tb(a * 1.8, m.dt), f = tx(-.35 * charge + .25 * jolt - m.ay * .5 + .1 * nap, m.dt);
      const puff = 1 + .07 * power + .05 * jolt + .012 * m.br;
      rig.size('TreeA', puff, 1 + .05 * power - .08 * nap, puff); rig.rot('TreeA', f, 0, a); rig.rot('TreeB', f * .8, 0, b);
      for (const [n, s] of [['L', -1], ['R', 1]]) {
        const beat = (t + (s > 0 ? 1.1 : 0)) % 3.3, flick = beat < .3 ? Math.sin(beat * 21) : 0;
        rig.rot('Ear' + n, -charge * .4 + nap * .3, 0, s * (-.3 * flick * awake + .25 * jolt));
      }
      rig.rot('Tail', 0, I.tail.rotation.y, 0);
      lamp = ease(lamp, lampTo * (1 - nap * .7), m.dt, 9);
      I.uniforms.lamp.value = Math.max(0, lamp + power * .5 * Math.sin(t * 30) - jolt * (Math.sin(t * 47) > 0 ? .8 : 0));
    }
    update(0, 0, {});
    // setLamp：首领战“彩灯明灭”时把整棵树的灯关掉或点亮
    return result(I, update, {forwardYaw: yaw, walkYaw: yaw, footprint: baby ? .7 : .9, bouncy: baby ? 1.25 : 1, headDown: .12, setLamp: v => { lampTo = v; }});
  }

  LP.pinehog = {
    label: '缀灯松猬', name: '闪闪', element: '雷',
    voice: { pitch: 760, type: 'triangle' },
    egg: { shell: 0x2f7a4a, spot: 0xffd84a, glow: 0xfff0a0 },
    hatchLine: '啪——蛋壳上的小灯一盏盏亮了，里面打了个喷嚏。',
    lines: {
      head: ['小心松针！头上是软的', '闻到饼干味了', '嗅嗅…是你呀'],
      belly: ['肚子没有刺，放心', '哈哈哈灯要被笑灭了', '暖暖的吧'],
      wing: ['这颗彩球是今年新挂的', '别拔松针，会秃', '灯泡有点烫'],
      tail: ['后面堆着礼物呢', '别偷看标签', '坐到刺了吧'],
      pet: ['顺着摸就不扎', '灯都亮给你看', '再摸摸，我多亮一会儿'],
      eat: ['要姜饼味的！', '咔嚓咔嚓', '吃饱了灯更亮'],
      catch: ['扎住了！拔不下来…', '挂树上了', '又多一颗彩球'],
      win: ['全体亮灯！', '树顶那颗星归你', '闪一晚上都行'],
      night: ['Zzz…（缩成一团，彩灯只剩一两盏慢慢地闪）']
    },
    stageNotes: {
      baby: '背上刚冒出一丛小松苗的刺猬，挂着几颗小灯，顶一颗小星。',
      adult: '背刺长成整棵圣诞树，绕满彩灯，挂着彩球，树顶一颗金星，胸前系铃铛。',
      ascend: '树又高了一截，枝头积雪，缠着金带，星顶放出星芒，身边堆着礼盒。'
    },
    prepare, build
  };
})();
