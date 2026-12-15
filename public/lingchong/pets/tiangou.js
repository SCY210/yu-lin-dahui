/* 天狗 · 凶水首领战功勋里程碑奖励（2026-12-15）。《西山经》「其状如狸而白首」：狸色身、白首、额上一弯新月。
   与山海三灵同一套雕塑曲面（shanhai.js）：躯干和四肢在同一距离场里连成一体，毛缕顺着身体走向。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* ---- 雕塑造型的共用底座（与山海三灵同一套曲面和着色，见 shanhai.js 的 atelier）。
     每只凶水灵宠的文件各带一份，互不依赖；远景页面（首领战、灵宠园、桌宠）按 q 减少采样。 ---- */
  const S = window.LingShanhai;
  const farPage = (() => { try { return document.querySelector('script[src*="shanhai.js"]')?.dataset?.compact === 'true'; } catch (e) { return false; } })();
  const shared = new Map();
  function tools(A, q) {
    const N = (n, least) => Math.max(least, Math.round(n * q));
    const B = Object.assign({}, A);
    B.q = q;
    B.tube = (o, pal, path, dep = 1, mode = 0, n = 14, m = (path.length - 1) * 6, up) => {
      // 行内只给半径时补上厚度，免得样条在缺项处算出空值。
      if (path.some(a => a.length > 4)) path = path.map(a => a.length > 4 ? a : [...a, a[3] * dep]);
      A.tube(o, pal, path, dep, mode, N(n, 5), N(m, 3), up);
    };
    B.oval = (o, pal, x, y, z, a, b, c, mode = 0, tilt = 0, turn = 0, n = 24, m = 16) => A.oval(o, pal, x, y, z, a, b, c, mode, tilt, turn, N(n, 8), N(m, 5));
    B.loft = (o, pal, path, mode = 0, n = 38, m = 42) => A.loft(o, pal, path, mode, N(n, 10), N(m, 8));
    B.hair = (o, pal, path, depth = .68, side = 1, count = 5) => A.hair(o, pal, path, depth, side, q < 1 ? Math.ceil(count * q) : count);
    // 任意回转面：rows 为 [半径, 高度] 的折线，绕局部 Y 轴一周。盾、鼓、日轮都用它。
    B.lathe = (o, pal, rows, mode = 0, n = 32, sx = 1, sz = 1) => {
      const m = (rows.length - 1) * 4;
      A.patch(o, pal, N(m, rows.length - 1), N(n, 8), mode, (t, u, w) => { const [r, y] = A.profile(rows, t); return A.V(u * Math.max(.0001, r) * sx, y, w * Math.max(.0001, r) * sz); });
    };
    // 绕局部 Z 轴的圆盘：rows 为 [半径, 前后位置]。
    B.disc = (o, pal, rows, mode = 0, n = 40) => {
      A.patch(o, pal, N((rows.length - 1) * 4, rows.length - 1), N(n, 10), mode, (t, u, w) => { const [r, z] = A.profile(rows, t); return A.V(u * Math.max(.0001, r), w * Math.max(.0001, r), z); });
    };
    // 羽片（羽轴、羽缘缺口），远景同样减采样。
    B.plume = S.wingBrush(Object.assign({}, A, { tube: B.tube,
      patch: (o, pal, m, n, mode, sample, shade) => q < 1 ? A.patch(o, pal, N(m, 4), N(n, 5), mode, (t, u, w) => sample(t, u, w, Math.round(t * m)), shade) : A.patch(o, pal, m, n, mode, sample, shade) }));
    // 在刚生成的顶点上补色或压暗（腹部浅色、面纹、环纹）。fn(x,y,z,颜色,序号) 直接改颜色；返回数字时写入明暗。
    B.mark = (o) => A.prepared ? 0 : A.raw(o).p.length / 3;
    B.paint = (o, from, fn) => {
      if (A.prepared) return;
      const d = A.raw(o), c = A.C(0);
      for (let i = from; i < d.p.length / 3; i++) {
        c.setRGB(d.c[3 * i], d.c[3 * i + 1], d.c[3 * i + 2]);
        const ao = fn(d.p[3 * i], d.p[3 * i + 1], d.p[3 * i + 2], c, i - from);
        d.c[3 * i] = c.r; d.c[3 * i + 1] = c.g; d.c[3 * i + 2] = c.b;
        if (typeof ao === 'number') d.g[4 * i + 3] = ao;
      }
    };
    // 大眼睛：眼眶、眼白、渐变虹膜、瞳孔、两点高光和上眼线。返回可眨眼的眼睑组。
    B.eye = (face, x, y, z, r, iris, o = {}) => {
      const orbit = A.group(face, x, y, z, '眼'); orbit.rotation.y = o.yaw ?? .5; orbit.rotation.z = o.slant ?? .1; orbit.rotation.x = o.pitch ?? 0;
      const lid = A.group(orbit, 0, 0, 0, '眼睑'), h = r * (o.tall ?? 1.08), ink = o.ink ?? 0x1a1226;
      B.oval(lid, ink, 0, 0, -r * .08, r * 1.08, h * 1.08, r * .2, 6, 0, 0, 30, 18);
      B.oval(lid, o.white ?? 0xfff6ea, 0, -r * .03, -r * .02, r * .97, h * .96, r * .2, 5, 0, 0, 30, 18);
      B.oval(lid, iris, -r * .1, -r * .06, r * .07, r * .74, h * .86, r * .16, 4, 0, 0, 30, 22);
      B.oval(lid, o.pupil ?? [0x140c22, 0x07060f], -r * .13, -r * .02, r * .15, r * .4, h * .56, r * .11, 6, 0, 0, 22, 14);
      B.oval(lid, 0xffffff, -r * .42, h * .4, r * .2, r * .2, r * .22, r * .07, 5, 0, 0, 12, 8);
      B.oval(lid, o.glint ?? 0xfff3d0, r * .2, -h * .42, r * .19, r * .11, r * .11, r * .05, 5, 0, 0, 10, 6);
      if (o.star) B.oval(lid, o.glint ?? 0xfff3d0, r * .34, h * .16, r * .2, r * .07, r * .07, r * .04, 5, 0, 0, 10, 6);
      B.tube(lid, [ink, ink], [[-r * 1.12, -h * .12, r * .02, 0], [-r * .62, h * .78, r * .14, r * .15], [r * .2, h * 1.02, r * .15, r * .19], [r * .95, h * .7, r * .02, r * .17], [r * 1.5, h * (o.wingtip ?? 1.05), -r * .3, 0]], .7, 6, 8, 22);
      if (o.lash) for (let j = 0; j < 2; j++) B.tube(lid, [ink, ink], [[r * .8, h * .72, r * .12, r * .08], [r * 1.22, h * (.62 - j * .3), -r * .05, r * .06], [r * (1.5 - j * .12), h * (.5 - j * .42), -r * .2, 0]], .6, 6, 6, 10);
      return lid;
    };
    // 额外的柔光（月晕、日冕、雷光）：加色混合，由中心向外渐隐；不参与取景、点按和受击泛白。
    B.light = (parent, color, opacity = .6, power = 2) => {
      const T = B.T, uniforms = { tint: { value: new T.Color(color) }, alpha: { value: opacity }, power: { value: power } };
      const mat = new T.ShaderMaterial({ uniforms, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 vUv;uniform vec3 tint;uniform float alpha,power;void main(){float k=pow(max(0.,1.-length(vUv)),power);gl_FragColor=vec4(tint,k*alpha);}' });
      Object.defineProperty(mat, 'opacity', { get: () => uniforms.alpha.value, set: v => { uniforms.alpha.value = v; } });
      const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
      m.userData.fx = true; m.raycast = () => {}; m.renderOrder = 3; parent.add(m); return m;
    };
    return B;
  }
  const anchor = (parent, x = 0, y = 0, z = 0) => { const o = new parent.constructor(); o.position.set(x, y, z); parent.add(o); return o; };
  function pivot(node) { const o = anchor(node.parent, ...node.position.toArray()); node.position.set(0, 0, 0); o.add(node); return o; }
  function partOf(o) { for (let n = o; n; n = n.parent) if (n.userData.part) return n.userData.part; return 'belly'; }
  /* sculpt(A,T) 只管捏形并返回关节：{head,lids,jaw,wings,tail,mouth,top,hand,...}。这里统一挂页面要用的关节、缩放、取景和动作包络。 */
  function rig(K, stage, kind, sculpt, opt) {
    const T = K.THREE, q = farPage ? opt.far || .6 : 1, key = stage + q;
    let entry = shared.get(key);
    const A = tools(S.atelier(T, stage, false, entry && entry.geo), q); A.T = T;
    const J = sculpt(A, T), model = A.finish();
    if (!entry) { entry = { geo: model.geometries, users: 0 }; shared.set(key, entry); }
    entry.users++;
    const baby = stage === 'baby', high = stage === 'ascend';
    const g = new T.Group(), body = anchor(g), pose = model.g;
    body.add(pose);
    pose.traverse(o => { if (o.isMesh && !o.userData.fx) o.userData.part = partOf(o); });
    const head = pivot(J.head), eyes = J.lids.map(pivot);
    const wings = (J.wings || []).map(w => { const c = pivot(w); c.userData.s = w.userData.s || 1; c.rotation.z = c.userData.s * .06; return c; });
    const tail = J.tail ? pivot(J.tail) : null, crest = J.crest ? pivot(J.crest) : null;
    const jaw = J.jaw ? pivot(J.jaw) : anchor(head);
    const mouth = anchor(head, ...J.mouth), top = anchor(head, ...J.top), hand = anchor(J.handOn || pose, ...J.hand);
    model.update(.62, 0, { flare: 0, walk: 0, step: 0, strike: 0, cast: 0, hurt: 0, flap: 0, rest: 0 });
    const size = K.bounds(pose).getSize(new T.Vector3()), box = K.bounds(pose);
    const target = opt.height[baby ? 0 : high ? 2 : 1], span = opt.span[baby ? 0 : high ? 2 : 1];
    const scale = Math.min(target / size.y, span / Math.max(size.x, size.z));
    pose.scale.setScalar(scale);
    pose.position.y = -box.min.y * scale + .012;
    const modelHeight = size.y * scale, lift = opt.lift ? opt.lift[baby ? 0 : high ? 2 : 1] : 0;
    g.userData.modelId = kind;
    let freed = false;
    g.userData.dispose = () => {
      if (freed) return; freed = true;
      g.traverse(n => { if (n.isMesh && !n.geometry.attributes.grain) { n.geometry.dispose(); n.material.dispose(); } });
      model.dispose();
      if (--entry.users) return;
      for (const geo of entry.geo.values()) geo.dispose();
      if (shared.get(key) === entry) shared.delete(key);
    };
    let phase = .62, flare = 0, walk = 0, step = 0, strike = 0, cast = 0, hurt = 0, rest = 0, flap = 0;
    const ease = (a, b, dt, k) => a + (b - a) * (dt ? 1 - Math.exp(-dt * k) : 1);
    function update(t, dt = .016, state = {}) {
      dt = Math.min(.09, Math.max(0, dt));
      const act = state.act, p = Math.min(1, Math.max(0, state.phase || 0)), timed = state.phase != null && !!act;
      const speed = state.sleep ? 0 : Math.min(1, state.walkSpeed || 0);
      walk = ease(walk, speed, dt, 10); step += dt * (4.6 + 5 * walk);
      phase += dt * (state.sleep ? .3 : 1);
      // 出招：有进度时按进度走完整的蓄力、出手、收回；没有进度的页面用平滑包络。
      const hit = act === 'lunge' || act === 'whiff', spell = act === 'cast' || act === 'buff' || act === 'heal' || act === 'cheer';
      strike = hit ? (timed ? Math.sin(Math.min(1, p * 1.45) * Math.PI) : ease(strike, 1, dt, 9)) : ease(strike, 0, dt, 9);
      cast = spell ? (timed ? Math.sin(Math.min(1, p * 1.2) * Math.PI) : ease(cast, 1, dt, 8)) : ease(cast, 0, dt, 7);
      hurt = ease(hurt, act === 'hurt' || act === 'dizzy' ? 1 : 0, dt, 12);
      rest = ease(rest, state.sleep ? 1 : 0, dt, 4);
      const beating = act === 'flap' || act === 'hop' || spell || hit || state.held || state.pet;
      flare = ease(flare, beating ? 1 : 0, dt, 6);
      // 页面每帧把 wings 的 z 转角写成 s*(基准+扇动)。读出扇动量交给造型自己的翼、耳、臂，再把关节放回原位。
      let beat = 0;
      for (const w of wings) { beat = Math.max(beat, Math.abs(w.rotation.z) - .06); w.rotation.z = 0; }
      flap = ease(flap, Math.min(1.4, Math.max(0, beat)), dt, 18);
      if (tail) { tail.rotation.y *= opt.tailK ?? .6; tail.rotation.x *= .5; }
      model.update(phase, dt, { ...state, t, flare, walk, step, strike, cast, hurt, rest, flap, p });
      if (J.mouthFollow) J.mouthFollow(mouth);
    }
    const out = {
      g, body, head, eyes, blush: [], jaw, wings, tail, crest, mouth, top, hand, update, carryAnchor: mouth,
      centerY: modelHeight * (opt.center || .46), localBreathing: true, forwardYaw: J.yaw || 0, walkYaw: J.yaw || 0, lookK: opt.lookK ?? .55,
      modelHeight, frameY: modelHeight * .49 + lift, headDown: opt.headDown ?? .2, pitchK: baby ? 1.15 : 1, lift, hover: false,
      footprint: opt.foot ? opt.foot[baby ? 0 : high ? 2 : 1] : baby ? .8 : 1, bouncy: baby ? 1.15 : .95
    };
    if (J.extend) J.extend(out, { pose, scale });
    return out;
  }
  LP.tiangou = {
    label: '天狗', name: '天狗', element: '风',
    voice: { pitch: 1320, type: 'sine' },
    egg: { shell: 0xe9d2ad, spot: 0x34406e, glow: 0xfff1b0 },
    hatchLine: '汪呜？白脑袋的小狸犬钻出蛋壳，先抬头看了看月亮。',
    lines: {
      head: ['汪！', '额头的月牙要轻轻摸', '白脑袋最好摸了'],
      belly: ['肚子软乎乎', '咯咯别挠', '肚皮上有小星星'],
      wing: ['耳朵听得见风声', '大耳朵扇扇～'],
      tail: ['尾巴一圈一圈的，别数啦', '尾巴卷起来像一阵风'],
      pet: ['呜……好舒服', '再挠挠下巴嘛'],
      eat: ['啊呜！这颗像月亮', '嗝～'],
      catch: ['接住啦！汪！', '追到天边也接得住'],
      win: ['天狗啸月！', '主人好厉害！'],
      night: ['Zzz…（梦里啃了一口月亮）']
    },
    stageNotes: {
      baby: '幼崽 · 坐着的狸色小狗崽，白白的大脑袋，额上一点星光，尾巴一圈一圈。',
      adult: '成年 · 白首狸身，额上一弯新月，颈上系着挂铃的青色风巾。',
      ascend: '化形 · 踏一朵风云腾起，风巾化作两道长绫，身后浮着一弯金月。'
    },
    build(K, stage) { return rig(K, stage, 'tiangou', sculpt, { height: [1.3, 1.95, 2.4], span: [2.4, 3.3, 4.0], far: .6, lookK: .5, center: .5 }); }
  };

  function sculpt(A, T) {
    const { baby, high, group, body, anim, profile, tube, loft, oval, wire, loop, gem, dot, thread, hair, ink, gold, white, rand, light } = A;
    const snow = [0xb9a9a6, 0xf1e6d8, 0xfffcf4, 0xfffaf2], cream = [0xc9a888, 0xf6e3c6, 0xfff6e6, 0xfffaf0], tan = [0xa9743f, 0xdcaa6a, 0xf0cc93, 0xe6b877],
      cocoa = [0x2e1b18, 0x4d2f22, 0x7a4c2c], teal = [0x0f4a5c, 0x1f8fa0, 0x6fd8cf, 0xdcfff6], jade = [0x0a3a4a, 0x1aa0a8, 0xc8fff0];
    const h = baby ? .5 : high ? .86 : .82, len = baby ? .74 : 1, rise = baby ? .5 : .66;
    const trunk = group(body, 0, h, 0, '狸身'), head = group(body, 0, h + rise, (baby ? .7 : .8) * len, '白首');
    head.scale.setScalar(baby ? 1.02 : .9);
    const neck = group(trunk, 0, 0, .427 * len, '颈');
    const k = baby ? .86 : .9;
    const strokes = [
      [[[0, .014, -.6 * len, .3 * k], [0, .011, -.384 * len, .272 * k], [0, -.021, -.068 * len, .25 * k],
        [0, -.036, .153 * len, .3 * k], [0, -.041, .414 * len, .315 * k], [0, .034, .51 * len, .28 * k]], .081],
      [[[0, .103, .444 * len, .25 * k], [0, rise * .397, .51 * len, .225], [0, rise * .705, .6 * len, .2],
        [0, rise * .928, .7 * len, .17], [0, rise, (baby ? .7 : .8) * len, .15]], .147]
    ];
    // 头：短吻连到颧骨，一体成形
    // 犬首：颅骨向前收成狭长的吻，沿鼻梁一体成形
    tube(head, [0xd9c9bf, 0xfff3e4, 0xfffaf1, 0xfffdf8, 0xfffdf8], [[0, .02, -.24, .02, .02], [0, .04, -.16, .15, .15], [0, .05, -.02, .2, .19], [0, .03, .12, .175, .16], [0, -.02, .22, .11, .105], [0, -.045, .36, .082, .075], [0, -.05, .5, .06, .055], [0, -.05, .545, .012, .012]], 1, 0, 36, 56, [0, 1, 0]);
    oval(head, [0x38222b, 0x171323, 0x404550], 0, -.03, .54, .04, .032, .03, 6);
    dot(head, 0xede8ec, -.012, -.016, .566, .006);
    const jaw = group(head, 0, -.085, .17, '颌'); jaw.rotation.x = baby ? .04 : .1;
    tube(jaw, [0xe9d8cc, 0xfff6ea, 0xfff6ea], [[0, 0, 0, .075, .03], [0, -.01, .16, .06, .026], [0, -.005, .3, .045, .022], [0, 0, .345, .01, .01]], 1, 0, 16, 20, [0, 1, 0]);
    if (!baby) tube(jaw, [0x5a2430, 0x8a3a48], [[0, .02, .06, .04, .008], [0, .018, .2, .035, .008], [0, .02, .3, .01, .004]], 1, 6, 8, 10, [0, 1, 0]);
    const lids = [], ears = [];
    for (const s of [-1, 1]) {
      const face = group(head); face.scale.x = s;
      const eye = group(face, .15, .078, .15, '眼'); eye.rotation.y = .95; eye.rotation.z = baby ? .2 : .45; eye.scale.set(baby ? .7 : .6, baby ? .62 : .46, baby ? .7 : .6);
      const lid = group(eye, 0, 0, 0, '眼睑'); lids.push(lid);
      
      oval(lid, 0x21172c, .008, 0, -.006, .095, .064, .03, 6, .05, 0, 32, 20);
      oval(lid, 0xfff1dc, 0, -.004, .003, .088, .054, .029, 5, 0, 0, 32, 18);
      oval(lid, [0xffe9a0, 0xf4a92e, 0x9a4f16, 0x2a1408], -.012, -.003, .022, .053, .054, .02, 4, 0, 0, 30, 22);
      oval(lid, [0x1a0f14, 0x0b0810], -.016, .008, .036, baby ? .029 : .017, .046, .013, 6);
      dot(lid, white, -.034, .026, .046, .013);
      dot(lid, 0xfff0c0, .004, -.027, .042, .006);
      tube(lid, ink, [[-.093, -.012, .013, 0], [-.041, .035, .038, .009], [.025, .049, .034, .014], [.087, .038, .009, .014], [.14, .07, -.03, 0]], .78, 6);
      // 眼尾一抹赭红，眼上豆眉
      thread(eye, 0xb5562c, [[-.06, .07, .006], [-.0, .092, .017], [.075, .1, -.013], [.105, .118, -.03]], .011);
      tube(face, [0x8a4a22, 0xb5733a], [[.03, .12, .2, 0], [.08, .155, .175, .016], [.14, .165, .1, .014], [.17, .17, .03, 0]], .5, 0, 8, 14);
      if (!baby) tube(face, [0xf0e4cc, 0xfffdf4, 0xffffff], [[.05, -.1, .43, .016], [.054, -.17, .44, .012], [.054, -.23, .432, 0]], 1, 4, 6, 8);
      // 立耳：比鹿耳短而宽，耳背狸色、耳尖深栗
      const ear = group(face, .1, .16, -.09, '犬耳'); ear.userData.s = s;
      ear.rotation.z = baby ? .95 : 1.12; ear.rotation.y = -.25; ear.scale.set(1.15, .8, 1);
      tube(ear, [0xfff6ea, 0xf0cc93, 0xdcaa6a, 0x7a4c2c, 0x3a2219], [[0, 0, 0, .05], [.09, .0, -.03, .125], [.2, .01, -.05, .135], [.3, .02, -.06, .08], [.37, .03, -.06, 0]], .5, 1, 24, 34);
      tube(ear, [0x7a4650, 0xd89a90, 0xf6c3ae, 0xc99a8c], [[.05, -.005, .03, 0], [.14, .0, .03, .085], [.22, .01, .015, .08], [.31, .02, -.02, 0]], .26, 1, 18, 30);
      for (let j = 0; j < 5; j++) { const u = j / 4; hair(ear, snow, [[.03, .04 - u * .08, .03, .01], [.09, .05 - u * .1, .05, .024], [.15, .05 - u * .1, .045, .022], [.2 + .03 * rand(), .05 - u * .1, .03, 0]], .6, s, 1); }
      ears.push(ear);
      anim.push((t, dt, st) => { ear.rotation.x = .05 * Math.sin(t * 2.7 + .3 * s) + .16 * Math.pow(Math.max(0, Math.sin(t * 1.14 + s)), 24) - .5 * (st.hurt || 0) - .35 * (st.rest || 0); ear.rotation.z = (baby ? .95 : 1.12) - .25 * (st.flap || 0) - .3 * (st.hurt || 0); });
      // 腮毛：九缕，由颧骨向后下收拢
      for (let j = 0; j < 9; j++) {
        const u = j / 8;
        hair(face, snow, [[.166, -.049 - u * .066, .097, .012], [.238, -.078 - u * .065, .075, .039], [.293, -.064 - u * .094, -.033, .036], [.325 + .046 * rand(), .034 - u * .189, -.155 - .06 * rand(), 0]], .637, s, 3);
      }
      // 颈侧的披毛：两层，白到浅狸色，只在末端分开
      for (let row = 0; row < 2; row++) {
        const mantle = group(neck, 0, rise - .065, .134, '披毛'); mantle.scale.x = s;
        const cols = baby ? 5 : 8;
        for (let j = 0; j < cols; j++) {
          const u = j / (cols - 1), y = -u * rise * .7 + .05 * rand(), x = .15 + .07 * u;
          const spread = x + .07 + .05 * rand() + .035 * row, z = .1 - row * .1 - u * .13;
          const d = (high ? .5 : .34) * (.75 + .3 * rand()) + .1 * u, curl = .06 * Math.sin(j * 1.487 + row);
          hair(mantle, row ? [0xd9b98f, 0xf6e3c6, 0xf0cc93, 0xe2b071] : j % 3 ? snow : cream, [[x * .64, y + .124, z, .012], [x * .98, y - .01, z - .029, .08], [spread * .84, y - .12, z - d * .32, .088], [spread - .026, y - .2, z - d * .68, .05], [spread + .02, y - .19 + curl, z - d, 0]], .78, s, 3);
        }
        anim.push(t => { mantle.rotation.x = .04 * Math.sin(1.78 * t - row * .65); });
      }
      // 胸前的白毛：三层自上而下叠
      for (let row = 0; row < 3; row++) for (let j = 0; j < 7; j++) {
        const u = (j + .21 * rand()) / 7, x = .012 + .19 * u, y = .66 * rise - row * .13 + .014 * u + .05 * rand(), z = .28 - .2 * u * u - .028 * row;
        const l = (.4 + .08 * rand()) * (baby ? .75 : 1);
        hair(neck, row === 2 ? cream : snow, [[s * x, y + .132, z - .077, .011], [s * x * 1.061, y - .041, z + .07, .06],
          [s * x * 1.29, y - l * .413, z + .135, .06], [s * x * 1.5, y - l * .726 + .08 * u, z + .17, .044],
          [s * x * (1.66 + rand() * .2), y - l + .17 * u + .04 * rand(), z + .19 + .03 * rand(), 0]], .686, s, 3);
      }
      if (!baby) tube(neck, [0x0f4a5c, 0x1f8fa0, 0x2fb7b4], [[s * .205, rise * .64, .15, .017], [s * .23, rise * .53, .35, .017], [s * .125, rise * .43, .49, .017], [0, rise * .37, .535, .017]], 1, 4, 8, 24);
      // 四肢：肩、肘、腕和后肢的膝、跗都在曲线里，末端是爪
      for (const front of [true, false]) {
        const x = s * (front ? .15 : .145), z = (front ? .43 : -.52) * len;
        const leg = group(trunk, x, 0, z, front ? '前肢' : '后肢');
        const lifted = front && s === 1 && !baby;
        leg.scale.y = h;
        const p = front ? lifted ? [[0, .221, 0, 0], [0, .055, 0, .123], [0, -.168, .041, .104], [0, -.303, .254, .086], [0, -.347, .42, .061], [0, -.417, .548, .069], [0, -.573, .434, .05], [0, -.76, .39, .06]]
          : [[0, .228, 0, 0], [0, .059, 0, .134], [0, -.174, .023, .114], [0, -.317, .059, .084], [0, -.508, .046, .056], [0, -.608, .033, .046], [0, -.803, .016, .042], [0, -.9, .05, .056]]
          : [[0, .282, 0, 0], [0, .05, 0, .164], [0, -.117, .012, .139], [0, -.291, .099, .128], [0, -.397, .054, .078], [0, -.581, -.12, .06], [0, -.728, -.116, .042], [0, -.9, -.03, .054]];
        if (s < 0) for (const n of p) n[2] += n[1] * (front ? .16 : .2);
        if (!front) { p[0][1] = .215; p[1][3] = .146; p[2][3] = .175; p[3][3] = .115; }
        if (lifted) leg.rotation.x = -.29;
        leg.updateMatrix();
        const coords = p.map(([x, y, z, r]) => { const v = A.V(x, y, z).applyMatrix4(leg.matrix); return [v.x, v.y, v.z, Math.max(.026, r)]; });
        for (let i = 1; i < coords.length; i++) coords[i][3] *= i >= 5 ? 1.2 : 1.08;
        strokes.push([coords, baby ? .082 : front ? .091 : .109]);
        const end = p.at(-1), paw = group(leg, 0, end[1], end[2], '爪');
        paw.scale.y = 1 / h;
        oval(paw, [0x2e1b18, 0x4d2f22, 0x5c3826], 0, -.012, .03, .066, .045, .09, 0, 0, 0, 20, 12);
        for (const d of [-1, 0, 1]) oval(paw, [0x2e1b18, 0x54342a, 0x6a4230], d * .04, -.02, .1 - Math.abs(d) * .018, .027, .03, .04, 0, 0, 0, 12, 8);
        if (lifted) paw.rotation.x = .5;
        const offset = A.steps[(s > 0 ? 2 : 0) + (front ? 0 : 1)];
        const rest = paw.position.clone(), inverse = leg.quaternion.clone().invert(), last = coords.at(-1);
        anim.push((t, dt, state) => {
          const walk = state.walk || 0, angle = (state.step || 0) + (s * (front ? 1 : -1) < 0 ? Math.PI : 0);
          const up = Math.max(0, Math.sin(angle)) * .15;
          offset.set(0, walk * (up - h * .9 - last[1]), walk * ((front ? .45 : -.53) * len - last[2] + (baby ? .16 : .26) * Math.cos(angle)));
          paw.position.copy(offset).applyQuaternion(inverse).divide(leg.scale).add(rest);
        });
      }
      // 化形：两道风绫自肩后绕身飘起
      if (high) {
        const sash = group(neck, 0, rise * .55, .0, '风绫'); sash.scale.x = s;
        const pts = [[.109, .109, -.055, 0], [.36, .03, -.156, .08], [.56, .1, -.5, .125], [.62, .4, -.9, .15], [.6, .58, -1.3, .13], [.55, .58, -1.7, .07], [.53, .7, -1.92, .03], [.53, .95, -1.98, 0]];
        tube(sash, [0xeafff8, 0x7fdccf, 0x1f8fa0, 0x6fd8cf, 0xf2fffa], pts, .26, 1, 26, 70, [1, 0, 0]);
        wire(sash, gold, pts.map(([x, y, z, r]) => [x + .02, y + .44 * r, z + .007]), .005, 3, 7, 64);
        anim.push(t => { sash.rotation.x = .09 * Math.sin(1.7 * t + s); sash.rotation.y = .06 * Math.cos(t * 2.11 + s * .37); });
      }
    }
    const from = A.mark(trunk);
    // 首领战、灵宠园、桌宠里个头小，距离场按远景的粗格雕
    S.coat(farPage ? Object.assign({}, A, { compact: true }) : A, trunk, strokes, h);
    // 体色：爪到小腿深栗，向上过渡到狸色；腹下奶白；前胸到颈全白
    const C = x => new T.Color(x), cTan = C(0xe2b071), cDeep = C(0xc98b4c), cCream = C(0xfff1dc), cWhite = C(0xfffaf2), cCocoa = C(0x3a231b), cRust = C(0x8f5a30), cGlow = C(0xaafff2);
    const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    A.paint(trunk, from, (x, y, z, c) => {
      c.copy(cTan).lerp(cDeep, sm(.0, .3, y) * (1 - sm(.2, .5, z / len)));
      c.lerp(cCream, sm(-.12, -.3, y) * (1 - sm(.14, .3, Math.abs(x))) * sm(-.38 * h - .1, -.3, y) );
      const legT = sm(-.34 * h - .05, -.92 * h, y);
      c.lerp(cRust, sm(.15, .55, legT)); c.lerp(cCocoa, sm(.5, .95, legT));
      const chest = Math.max(sm(.3, .5, z / len) * sm(-.2, -.02, y) * (1 - sm(.1, .26, Math.abs(x)) * sm(.0, -.15, y)), sm(.1, .28, y) * sm(.34, .5, z / len));
      c.lerp(cWhite, chest * (1 - sm(.45, .8, legT)));
      // 肩和胯上的月纹：一弯青白的旋纹
      if (!baby) for (const [cz, cy2] of [[.36 * len, .04], [-.46 * len, .03]]) { const dz = z - cz, dy = y - cy2, rr = Math.hypot(dz, dy), an = (Math.atan2(dy, dz) + Math.PI) / (2 * Math.PI); if (rr < .21) c.lerp(cGlow, (high ? 1 : .85) * sm(.026, .006, Math.abs(rr - .06 - .1 * an)) * sm(.14, .2, Math.abs(x)) * sm(.02, .2, an)); }
    });
    if (!A.prepared) { const d = A.raw(trunk); for (let i = from; i < d.p.length / 3; i++) d.g[4 * i] *= 2.6; }
    // 额心金月（幼崽是一点星）、颈下的金月坠
    if (baby) gem(head, 0, .14, .19, .02, [0x9b491d, 0xffc04a, 0xfff1a8]);
    else tube(head, gold, Array.from({ length: 9 }, (_, i) => { const a = -2.6 + i / 8 * 3.7, w = Math.sin(i / 8 * Math.PI); return [Math.cos(a) * .05 + .006, .15 + Math.sin(a) * .05, .19 - .07 * Math.max(0, Math.sin(a)), .017 * w]; }), .45, 3, 8, 24);
    if (!baby) { const ml = light(head, 0xfff0b0, .45, 2); ml.scale.setScalar(.17); ml.position.set(0, .16, .24); }
    // 化形：口衔一团月光
    if (high) { oval(head, 0xfff6c8, 0, -.1, .5, .05, .05, .05, 5, 0, 0, 14, 10); const mo = light(head, 0xfff0b0, .7, 1.6); mo.scale.setScalar(.34); mo.position.set(0, -.1, .56); }
    let pendant = null;
    if (!baby) {
      pendant = group(neck, 0, .36 * rise, .55, '月坠');
      loop(pendant, 0, -.03, 0, .012, .02, .004);
      tube(pendant, gold, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (.15 + i / 8 * 1.7) + Math.PI / 2, w = Math.sin(i / 8 * Math.PI); return [Math.cos(a) * .05, -.1 + Math.sin(a) * .05, 0, .02 * w]; }), .5, 3, 8, 24);
      gem(pendant, 0, -.1, 0, .016, jade);
    }
    for (let j = 0; j < 7; j++) hair(head, snow, [[0, .199, -.072, .026], [(rand() - .5) * .12, .27, -.116, .06], [(rand() - .5) * .15, .3, -.2, .035], [(rand() - .5) * .18, .31, -.3, 0]], .64, 1, 2);
    // 星辉鬃：自脑后沿颈背到腰一列长毛，白到青，成缕向后
    const starMane = [0xfffaf2, 0xeafff8, 0x8fe6dc, 0x2fb7b4, 0xdffff8];
    if (!baby) for (let j = 0; j < (high ? 12 : 9); j++) {
      const u = j / (high ? 11 : 8), v = Math.min(1, u / .35), w2 = Math.max(0, (u - .35) / .65);
      const y0 = u < .35 ? rise * .9 + .1 + (.3 - rise * .9 - .1) * v : .3 - .04 * w2, z0 = (u < .35 ? .6 - .22 * v : .38 - .86 * w2) * len, L2 = (high ? .85 : .62) * (1 - .4 * u);
      for (const s of [-1, 1]) hair(trunk, starMane, [[s * .03, y0 - .05, z0, .02], [s * .07, y0 + .1, z0 - L2 * .3, .075], [s * .1, y0 + .13, z0 - L2 * .7, .06], [s * .12, y0 + .04 + .06 * rand(), z0 - L2, 0]], .6, s, 2);
    }
    // 环纹大尾：十二缕毛由尾根顺势翻卷，每缕同样的狸、栗相间，尾尖雪白
    const tail = group(trunk, 0, .1, -.7 * len, '环尾');
    const L = baby ? .62 : high ? 1.55 : 1.3, ringed = [0xb98450, 0xe2b071, 0xe2b071, 0x4a2a1e, 0x4a2a1e, 0xe2b071, 0xe6b877, 0x4a2a1e, 0x4a2a1e, 0xe6b877, 0xe9c690, 0x4a2a1e, 0x5a3524, 0xfff1dc, 0xfffaf2, 0xffffff, 0xffffff];
    const tufts = [];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, tuft = group(tail, 0, 0, 0, '尾缕'), ox = Math.cos(a), oy = Math.sin(a), l = L * (.94 + .1 * rand());
      const R = [.07, .15, .2, .185, .115];
      hair(tuft, ringed, [[ox * .03, oy * .03, 0, R[0]], [ox * .09, .1 + oy * .09, -l * .24, R[1]], [ox * .13, .34 + oy * .13, -l * .46, R[2]], [ox * .12, .64 + oy * .12, -l * .5, R[3]], [ox * .07, .9 + oy * .07, -l * .4, R[4]], [0, 1.08 + .04 * oy, -l * .24, 0]].map(([x, y, z, r]) => [x, y * L, z, r * (baby ? .8 : 1)]), .9, 1, 3);
      tufts.push(tuft);
    }
    anim.push((t, dt, st) => { tufts.forEach((f, i) => { f.rotation.x = .03 * Math.sin(2.3 * t - i * .5); }); tail.rotation.y = .16 * Math.sin(t * 2) * (1 + 1.5 * (st.flare || 0)); tail.rotation.x = -.25 * (st.walk || 0) + .2 * (st.cast || 0) - .5 * (st.hurt || 0) - .7 * (st.rest || 0); });
    // 化形：身后一弯金月
    if (high) {
      const moon = group(trunk, 0, .84, -.3, '金月'); moon.userData.fx = true;
      tube(moon, [0xc9781e, 0xffc246, 0xfff1b0, 0xffc246, 0xc9781e], Array.from({ length: 13 }, (_, i) => { const a = -2.05 + i / 12 * 4.1, w = Math.sin(i / 12 * Math.PI); return [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0, .12 * Math.pow(w, .7)]; }), .28, 3, 14, 60);
      const halo = light(moon, 0xffd27a, .35, 2.2); halo.scale.setScalar(2.1); halo.position.z = -.05;
      anim.push((t, dt, st) => { moon.rotation.z = .1 * Math.sin(t * .7); halo.material.opacity = .3 + .08 * Math.sin(t * 2) + .3 * (st.cast || 0); });
    }
    anim.push((t, dt, st) => {
      head.rotation.order = 'YXZ';
      head.rotation.y = .1 * Math.sin(t * .947); head.rotation.z = .03 * Math.sin(1.83 * t);
      head.rotation.x = .03 * Math.sin(1.3 * t) - .3 * (st.cast || 0) + .28 * (st.strike || 0) + .3 * (st.rest || 0) + .2 * (st.hurt || 0);
      if (pendant) pendant.rotation.z = .09 * Math.sin(2.9 * t);
      body.scale.y = 1 + .009 * Math.sin(t * 2.5);
      body.rotation.x = .1 * (st.strike || 0) - .06 * (st.cast || 0);
    });
    body.rotation.order = 'YXZ'; body.rotation.y = -.62;
    return { yaw: body.rotation.y, head, lids, jaw, wings: ears, tail, mouth: [0, -.07, .5], top: [0, .27, 0], hand: [.1, h * .4, .75 * len], handOn: body };
  }
})();
