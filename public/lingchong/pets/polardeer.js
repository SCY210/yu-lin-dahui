/* 极夜驯鹿 · 圣诞首领战的最终首领（2026-12-19 宗主定）。属火：夜空色的毛、奶白颈毛、会发光的红鼻子，大角上挂着星星、铃铛和彩球。
   幼崽角还是两根小杈，身上有白点；成年大角分叉、胸前一圈铃铛；化形角更大，两角之间牵着灯串，颈后和尾上拖着极光。
   模型由 scripts/blender/xmas_pets.py 在 Blender 里建，放在 models/polardeer-<形态>.glb，由 window.LingPetGLB 读取；骨骼动作都在本文件里现算。 */
(function () {
  'use strict';
  const LP = window.LingPets = window.LingPets || {};
  const ID = 'polardeer', LABEL = '极夜驯鹿';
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
    const I = instance(K, stage, {yaw, tint: {rim: 0xcfe0ff, shade: 0x7c78b8, fuzz: .16}}), rig = I.rig, u = I.info.height / 1.9, mood = moods(I, 17);
    const ma = spring(34, 4.4), mb = spring(24, 3.6), tailA = spring(60, 6), nod = spring(80, 9), horn = {L: 1, R: 1}, hornTo = {L: 1, R: 1};
    // 昂头、刨蹄、甩角；颈后的极光比身体慢一拍
    function update(t, dt, state) {
      const m = mood(t, dt, state), {charge, power, jolt, nap, air, gait, cycle, awake} = m;
      legs(I, m, u);
      const idle = awake * (1 - gait) * (1 - charge) * (1 - power), paw = (t % 6.3) < 1.3 ? idle * Math.sin((t % 6.3) / 1.3 * Math.PI) : 0;
      rig.rot('LegFR', -.55 * paw - .5 * power, 0, 0); rig.rot('ShinFR', paw * (.9 + .5 * Math.sin(t * 13)) + .9 * power, 0, 0);
      const n0 = nod(.5 * charge - .22 * power - .2 * jolt + .3 * nap + .06 * Math.sin(cycle * 2) * gait, m.dt);
      rig.rot('Neck', n0 + .03 * m.br, .05 * Math.sin(t * .8) * awake, .04 * Math.sin(t * .55) * awake);
      rig.rot('Head', n0 * .55 + .2 * nap - .08 * paw, 0, .16 * jolt * Math.sin(t * 22));
      rig.rot('Jaw', I.jaw.rotation.x * .7 + power * .2, 0, 0);
      for (const [n, s] of [['L', -1], ['R', 1]]) {
        const beat = (t + (s > 0 ? 1.7 : 0)) % 3.7, flick = beat < .34 ? Math.sin(beat * 18.5) * Math.sin(beat * 9.2) : 0, flap = Math.abs(I.wings[1].rotation.z) - .06;
        rig.rot('Ear' + n, -.3 * charge, s * .4 * charge, s * (-.45 * flick * awake - .25 * nap + .3 * jolt - .25 * charge + flap * .3));
        horn[n] = ease(horn[n], hornTo[n], m.dt, hornTo[n] < horn[n] ? 14 : 2.5);
        rig.size('Horn' + n, horn[n]);
      }
      const w = .22 * Math.sin(t * 1.4) + .5 * gait * Math.sin(cycle * .5), a = ma(w + .6 * power * Math.sin(t * 4) + .3 * jolt, m.dt), b = mb(a * 1.5 + .25 * Math.sin(t * 2.1 - 1), m.dt), lift = .18 * gait + .35 * charge + .25 * power + .3 * air;
      rig.rot('Mane', .3 * lift + .05 * Math.sin(t * 1.9), .5 * a, .25 * a); rig.rot('ManeTip', .2 * Math.sin(t * 2.2 - .7) + lift * .4, .6 * b, .2 * b);
      const q = tailA(I.tail.rotation.y + (spirit ? .3 * Math.sin(t * 1.6) : .35 * Math.sin(t * 9) * ((t % 4.1) < .6 ? 1 : 0)) * awake, m.dt);
      rig.rot('Tail', -.3 * power, q, 0); rig.rot('TailMid', .12 * Math.sin(t * 1.8), .5 * b, 0); rig.rot('TailTip', .18 * Math.sin(t * 2.3 - .9), .6 * b, 0);
    }
    update(0, 0, {});
    // setHorns：首领战里角被打断时，那一边只剩角根
    return result(I, update, {forwardYaw: yaw, walkYaw: yaw, footprint: baby ? .75 : 1.05, bouncy: baby ? 1.2 : .95, headDown: .14, setHorns: (l, r) => { hornTo.L = l ? 1 : .16; hornTo.R = r ? 1 : .16; }});
  }

  LP.polardeer = {
    label: '极夜驯鹿', name: '红豆', element: '火',
    voice: { pitch: 420, type: 'sine' },
    egg: { shell: 0x3d3b66, spot: 0xff4a50, glow: 0xff9a8a },
    hatchLine: '叮铃——蛋壳里先亮起一点红光，然后伸出两根小角。',
    lines: {
      head: ['鼻子别按，会更亮', '角上的星星是我自己挂的', '天黑跟着我走'],
      belly: ['毛厚着呢，不冷', '痒…铃铛要响了', '跑了一夜，歇会儿'],
      wing: ['角很沉的，扶一下', '那颗星星掉了要捡回来', '轻点，刚长好'],
      tail: ['尾巴短，别找了', '那是极光，抓不住的', '别闹，驾车呢'],
      pet: ['鼻子亮说明我高兴', '颈毛随便埋', '再摸摸额头'],
      eat: ['有胡萝卜吗？', '苔藓也行', '留一点给糯糯'],
      catch: ['顶到了！', '挂角上了', '再高一点也接得到'],
      win: ['一路红灯，全场通行', '今晚的路我来照', '铃铛响一响！'],
      night: ['Zzz…（卧在雪里，鼻子一明一暗）']
    },
    stageNotes: {
      baby: '夜色小鹿，身上散着白点，鼻子已经会发光，头上两根小短杈。',
      adult: '大角分叉，挂满星星、铃铛和彩球，奶白颈毛垂到胸前，肩上系一圈铃铛。',
      ascend: '角又大了一圈，中间牵着一串彩灯，颈后和尾上拖着极光，四蹄套着光环。'
    },
    prepare, build
  };
})();
