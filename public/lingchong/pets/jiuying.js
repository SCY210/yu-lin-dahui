/* 九婴 · 凶水首领战最终首领（2026-12-15）。幼崽三首、成年六首、化形九首，水首蓝、火首红交替。
   造型与山海三灵同一套雕塑曲面（shanhai.js）：盘身、躯干和九条颈根在同一距离场里连成一体。每个头连同脖子单独成组：B.setHeads(alive) 按序号断首，
   被斩的头缩回颈根，只留一截发光的断颈（水首蓝、火首橙）；设回 true 再长出来。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const COUNT = { baby: 3, adult: 6, ascend: 9 };
  // 序号按 x 从小到大排：灵宠面向镜头时就是画面上从左到右。0 号为水首，水火交替。
  const elements = stage => Array.from({ length: COUNT[stage] || 0 }, (_, i) => i % 2 ? '火' : '水');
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
  LP.jiuying = {
    label: '九婴', name: '九婴', element: '水火',
    voice: { pitch: 980, type: 'triangle' },
    egg: { shell: 0x3b2a5e, spot: 0x4fb4ff, glow: 0xff7a4a },
    hatchLine: '哇——哇——蛋里先传出三声啼哭，三个小脑袋一齐探了出来。',
    lines: {
      head: ['左边那个是我，右边那个也是我', '摸哪个头？都要摸！', '水头凉凉，火头暖暖'],
      belly: ['肚子只有一个，大家抢着吃', '咯咯咯好痒', '盘起来最舒服'],
      wing: ['小鳍一扇一扇', '左鳍是水，右鳍是火'],
      tail: ['尾巴卷卷，别拽', '尾鳍一半冰一半火'],
      pet: ['呜……好舒服', '每个头都要轮到哦'],
      eat: ['啊呜！我先吃！', '让火头先尝尝烫不烫', '嗝～嗝～嗝～'],
      catch: ['三个头一起接，稳！', '接住啦！'],
      win: ['九首齐鸣！', '主人好厉害！'],
      night: ['Zzz…（几个头靠在一起睡着了）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的盘身上探出三个小脑袋，两蓝一红，哭声像婴儿。',
      adult: '成年 · 盘身生出六颈，水首张着鳍耳，火首扬着焰鬃，交替排开。',
      ascend: '化形 · 九首如扇展开，身后一轮金环，嵌着水火九珠。'
    },
    headCount: stage => COUNT[stage] || 0,
    headElements: elements,
    build(K, stage) { return rig(K, stage, 'jiuying', sculpt, { height: [1.5, 2.0, 2.4], span: [2.2, 2.75, 3.3], far: .6, lookK: .4, center: .34 }); }
  };

  // 各形态的头位：[扇面角, 半径, 前后, 是否主头]，按 x 从左到右。主头居中靠前。
  const FAN = {
    baby: [[-.95, .56, .05], [0, .5, .3, 1], [.95, .56, .05]],
    adult: [[-1.22, .8, .04], [-.62, .9, .1], [0, 1.08, -.06], [0, .56, .36, 1], [.62, .9, .1], [1.22, .8, .04]],
    ascend: [[-1.34, .86, .04], [-1.0, 1.1, -.08], [-.64, .84, .14], [-.3, 1.1, -.06], [0, .56, .38, 1], [.3, 1.1, -.06], [.64, .84, .14], [1.0, 1.1, -.08], [1.34, .86, .04]]
  };
  const HUE = {
    水: { deep: 0x15457f, main: 0x2f86d6, lite: 0xbfe9ff, horn: [0x6fa8c8, 0xe9fbff, 0xffffff, 0x9fe8ff], iris: [0xd9fff6, 0x43d6d0, 0x146a8a, 0x06203a], glow: 0x9fe8ff, stump: [0x2f9fe8, 0xbff2ff, 0xffffff] },
    火: { deep: 0x7f1826, main: 0xd9402e, lite: 0xffdcae, horn: [0x9b491d, 0xffc04a, 0xfff1a8, 0xffb436], iris: [0xfff3a8, 0xffb52e, 0xb5461a, 0x3a0c10], glow: 0xffb347, stump: [0xff7a2a, 0xffd27a, 0xfff6d0] }
  };

  function sculpt(A, T) {
    const { baby, high, group, body, anim, tube, loft, oval, wire, loop, gem, dot, thread, hair, ink, gold, white, rand, light } = A;
    const stage = baby ? 'baby' : high ? 'ascend' : 'adult', fan = FAN[stage], kinds = elements(stage);
    const C = x => new T.Color(x), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const cy = .6, hub = [0, .6, 0], hs = baby ? [.5, .42] : high ? [.5, .37] : [.52, .4];
    // 距离场只在前后方向留了一臂宽，所以盘身在局部坐标里侧着雕，再整体转回正面。w() 把正面坐标换成雕刻坐标。
    const trunk = group(body, 0, .12, 0, '盘身'); trunk.rotation.y = -Math.PI / 2;
    const w = (x, y, z, r) => [z, y - .12, -x, r];
    const coil = [[.98, .06, .12, .03], [.78, .07, .3, .06], [.45, .09, .35, .095], [0, .12, .33, .12], [-.45, .13, .2, .135], [-.55, .14, -.05, .14], [-.38, .15, -.26, .15], [0, .16, -.3, .16], [.36, .18, -.2, .17], [.42, .22, 0, .18], [.2, .32, .07, .2], [0, .46, .05, .23], [0, .62, .01, .22]];
    const strokes = [[coil.map(p => w(...p)), .07]];
    const heads = [], lids = [];
    let mainHead = null, jaw = null;
    fan.forEach(([a, R, z, main], i) => {
      const el = kinds[i], hue = HUE[el], P = [Math.sin(a) * R, cy + Math.cos(a) * R, z], d = P.map((v, j) => v - hub[j]);
      const B = [Math.sin(a) * .07, .6, .02, .15], Q = [hub[0] + d[0] * .34 + Math.sin(a) * .05, hub[1] + d[1] * .34, hub[2] + d[2] * .34 - .08, main ? .13 : .115];
      const M2 = [hub[0] + d[0] * .72, hub[1] + d[1] * .72 + .02, hub[2] + d[2] * .72 - .13, main ? .11 : .095], E = [P[0], P[1] - .1, P[2] - .13, main ? .1 : .085];
      strokes.push([[w(...B), w((B[0] + Q[0]) / 2, (B[1] + Q[1]) / 2, (B[2] + Q[2]) / 2 - .02, (B[3] + Q[3]) / 2), w(...Q)], .06]);
      const root = group(body, Q[0], Q[1], Q[2], '颈'), neck = group(root), rel = p => [p[0] - Q[0], p[1] - Q[1], p[2] - Q[2], p[3]];
      const base = C(0x45368a).lerp(C(hue.deep), .75).getHex();
      const m0 = A.mark(neck), nn = Math.max(5, Math.round(18 * A.q));
      tube(neck, [base, hue.deep, hue.main, hue.main], [[0, 0, 0, Q[3] * .98], rel(M2), rel(E), rel([P[0], P[1] - .02, P[2] - .05, E[3] * .8])], 1, 0, 18, 26);
      // 颈上一圈一圈的鳞甲，背侧一列棘
      A.paint(neck, m0, (x, y, z, c, i2) => { c.multiplyScalar(Math.floor(i2 / nn) % 2 ? .78 : 1.08); });
      for (let j = 1; j <= 3; j++) { const t = j / 4, sx = rel(Q)[0] * (1 - t) + rel(E)[0] * t, sy = rel(M2)[1] * 2 * t * (1 - t) + rel(E)[1] * t * t + .0, sz = rel(M2)[2] * 2 * t * (1 - t) + rel(E)[2] * t * t;
        tube(neck, hue.horn, [[sx, sy, sz - .07, .03], [sx, sy + .02, sz - .15, .018], [sx, sy + .05, sz - .22, 0]], .6, 4, 6, 6); }
      // 断颈：一枚发亮的封印，头还在时藏起来
      const stump = group(root, d[0] * .04, d[1] * .04, d[2] * .04, '断颈'); stump.visible = false;
      oval(stump, hue.stump, 0, 0, 0, Q[3] * .86, Q[3] * .86, Q[3] * .86, 5, 0, 0, 16, 10);
      const halo = light(stump, hue.glow, .7, 2); halo.scale.setScalar(Q[3] * 3.2);
      const size = main ? hs[0] : hs[1] * (1 - .05 * Math.abs(a));
      const h = group(neck, P[0] - Q[0], P[1] - Q[1], P[2] - Q[2], el + '首');
      h.scale.setScalar(size);
      h.rotation.order = 'YXZ'; h.rotation.set(.08, a * .3, -a * .22);
      // 头：吻部连到颧骨一体成形，下颌浅、头顶深
      // 蛇龙首：扁阔的颅向前拉成长吻，下颌微张
      tube(h, [hue.deep, hue.main, hue.main, hue.main, hue.main, hue.lite], [[0, .02, -.22, .02, .02], [0, .04, -.12, .17, .14], [0, .05, 0, .2, .15], [0, .03, .13, .17, .12], [0, 0, .26, .12, .085], [0, -.01, .42, .1, .07], [0, -.01, .54, .085, .06], [0, -.015, .6, .02, .02]], 1, 0, 30, 44, [0, 1, 0]);
      const jw = group(h, 0, -.075, .1, '颌'); jw.rotation.x = baby ? .06 : .16;
      tube(jw, [hue.lite, hue.lite, hue.lite], [[0, 0, 0, .14, .035], [0, -.01, .2, .1, .03], [0, 0, .4, .075, .025], [0, 0, .46, .01, .01]], 1, 0, 16, 18, [0, 1, 0]);
      tube(jw, [0x5a1420, 0x9a2a3a], [[0, .022, .08, .07, .008], [0, .02, .26, .06, .008], [0, .02, .4, .01, .004]], 1, 6, 8, 8, [0, 1, 0]);
      if (main) { jaw = jw; mainHead = h; }
      for (const s of [-1, 1]) {
        const face = group(h); face.scale.x = s;
        dot(face, 0x1a1026, .035, .03, .575, .008);
        const eye = group(face, .13, .075, .17, '眼'); eye.rotation.y = .75; eye.rotation.z = baby ? .2 : .5; eye.scale.set(baby ? .6 : .46, baby ? .5 : .3, baby ? .6 : .46);
        const lid = group(eye, 0, 0, 0, '眼睑'); lids.push(lid);
        oval(lid, 0x1a1026, .008, 0, -.006, .095, .064, .03, 6, .05, 0, 26, 16);
        oval(lid, 0xfff6ea, 0, -.004, .003, .088, .054, .029, 5, 0, 0, 26, 14);
        oval(lid, hue.iris, -.012, -.003, .022, .053, .054, .02, 4, 0, 0, 24, 16);
        oval(lid, [0x140c1c, 0x07060f], -.016, .006, .036, baby ? .024 : .013, .048, .013, 6, 0, 0, 14, 10);
        dot(lid, white, -.034, .026, .046, .013);
        tube(lid, ink, [[-.093, -.012, .013, 0], [-.041, .035, .038, .009], [.025, .049, .034, .014], [.087, .038, .009, .014], [.14, .07, -.03, 0]], .78, 6, 8, 16);
        thread(eye, el === '水' ? 0x7fe0ff : 0xffc04a, [[-.06, .072, .006], [0, .094, .017], [.075, .102, -.013], [.105, .12, -.03]], .011);
        // 角：向后上方收尖
        const k = baby ? .6 : main ? 1.8 : 1.45;
        if (!baby) tube(face, [0xf0e4cc, 0xfffdf4, 0xffffff], [[.07, -.05, .47, .02], [.074, -.13, .485, .015], [.074, -.2, .478, 0]], 1, 4, 6, 8);
        tube(face, hue.horn, [[.09, .15, -.04, .044], [.09 + .06 * k, .15 + .1 * k, -.04 - .14 * k, .03], [.09 + .1 * k, .15 + .17 * k, -.04 - .32 * k, .016], [.09 + .11 * k, .15 + .2 * k, -.04 - .48 * k, 0]], 1, 4, 10, 18);
        if (el === '水') {
          // 鳍耳：两片，薄而后掠
          tube(face, [hue.deep, hue.main, 0x8fd8ff, 0xeaffff], [[.2, .1, -.06, 0], [.33, .17, -.15, .1], [.44, .22, -.3, .08], [.53, .26, -.47, 0]], .2, 1, 14, 24);
          tube(face, [hue.deep, hue.main, 0x8fd8ff, 0xeaffff], [[.21, .02, -.07, 0], [.32, .03, -.15, .075], [.41, .03, -.28, .06], [.47, .02, -.4, 0]], .2, 1, 12, 20);
        } else {
          for (let j = 0; j < 3; j++) hair(face, [hue.deep, 0xf2662a, 0xffb436, 0xffe9a0], [[.2, .1 - j * .07, -.07, .012], [.3, .13 - j * .08, -.16, .05], [.38, .19 - j * .09, -.3, .04], [.42, .27 - j * .1, -.44 + j * .03, 0]], .5, s, 1);
        }
        if (main && !baby) tube(face, [hue.lite, hue.lite, 0xffffff], [[.07, -.03, .52, .01], [.17, -.1, .6, .008], [.26, -.06, .5, .005], [.32, .04, .4, 0]], 1, 4, 5, 18);
      }
      // 头顶：水首一道背鳍，火首一束焰鬃
      if (el === '水') for (let j = 0; j < 4; j++) tube(h, [0x2f86d6, 0x9fdcff, 0xeaffff, 0xffffff], [[0, .17, .1 - j * .1, .035], [0, .3 + .03 * j, .03 - j * .12, .022], [0, .42 + .05 * j, -.06 - j * .14, 0]], .55, 4, 6, 8);
      else for (let j = 0; j < 6; j++) hair(h, [hue.deep, 0xf2662a, 0xffb436, 0xffe9a0], [[0, .16, .1 - j * .08, .025], [0, .3, .02 - j * .09, .065], [0, .42, -.12 - j * .09, .05], [0, .48 + .04 * j, -.34 - j * .08, 0]], .5, j % 2 ? 1 : -1, 2);
      if (main && !baby) gem(h, 0, .15, .1, .026, el === '水' ? [0x0a3a6a, 0x3fc0ff, 0xdff6ff] : [0x6a1010, 0xff5a2a, 0xffe0a0]);
      heads.push({ index: i, element: el, main: !!main, root, neck, head: h, stump, halo, alive: true, k: 1, phase: i * 1.37, a, Q, hue });
    });
    S.coat(A, trunk, strokes, 1);
    // 体色：盘身深靛，向上转紫；腹面一道浅色；每条颈根渐渐染上自己的水色或火色
    const cLow = C(0x241b4e), cUp = C(0x4a3a92), cBelly = C(0xe6dcf6), tmp = C(0);
    A.paint(trunk, 0, (xc, yc, zc, c) => {
      const x = -zc, y = yc + .12, z = xc;
      c.copy(cLow).lerp(cUp, sm(.1, .6, y));
      // 菱形的鳞甲
      c.multiplyScalar(1 + .16 * Math.tanh(3 * Math.sin((x + y * .6) * 34) * Math.sin((z - y * .6) * 34)));
      c.lerp(cBelly, .62 * sm(.04, .26, z) * (1 - sm(.04, .27, Math.abs(x))) * sm(.16, .4, y) * (1 - sm(.46, .74, y)));
      if (y > .5) {
        let best = null, bd = 1e9;
        for (const hd of heads) { const dd = (x - hd.Q[0]) ** 2 + (y - hd.Q[1]) ** 2 + (z - hd.Q[2]) ** 2; if (dd < bd) { bd = dd; best = hd; } }
        const len = Math.hypot(best.Q[0], best.Q[1] - .6, best.Q[2]);
        c.lerp(tmp.set(0x45368a).lerp(C(best.hue.deep), .75), 1 - sm(len * .25, len * .95, Math.sqrt(bd)));
      }
    });
    // 盘身背上嵌一列水火珠，幽幽发亮
    coil.slice(2, 10).forEach(([x, y, z, r], j) => { oval(body, j % 2 ? [0xff7a2a, 0xffd27a] : [0x2f9fe8, 0xbff2ff], x * 1.02, y + r * .96 + .12 * 0, z * 1.02, .034, .02, .034, 5, 0, 0, 12, 8); });
    // 尾梢：一缕水、一缕火
    const tip = group(body, .98, .06, .12, '尾梢');
    hair(tip, [0x15457f, 0x2f86d6, 0x8fd8ff, 0xeaffff], [[0, 0, 0, .03], [.1, .06, .05, .06], [.2, .16, .06, .05], [.26, .3, .02, 0]], .4, 1, 2);
    hair(tip, [0x7f1826, 0xf2662a, 0xffb436, 0xffe9a0], [[0, 0, 0, .03], [.1, .0, .1, .06], [.22, .04, .18, .05], [.32, .14, .22, 0]], .4, 1, 2);
    let ring = null;
    if (high) {
      // 化形：身后一轮细金环，嵌九珠，水火相间
      ring = group(body, 0, cy + .34, -.24, '金环'); ring.userData.fx = true;
      loop(ring, 0, 0, 0, 1.16, 1.16, .012); loop(ring, 0, 0, 0, 1.09, 1.09, .005);
      for (let j = 0; j < 9; j++) { const a = j / 9 * Math.PI * 2, o = group(ring, Math.sin(a) * 1.125, Math.cos(a) * 1.125, 0); o.rotation.z = -a; gem(o, 0, 0, 0, .04, j % 2 ? [0x6a1010, 0xff5a2a, 0xffe0a0] : [0x0a3a6a, 0x3fc0ff, 0xdff6ff]); }
      for (const [sx, col] of [[-1, 0x4fb4ff], [1, 0xff7a3a]]) { const glow = light(ring, col, .3, 1.5); glow.scale.setScalar(1.05); glow.position.set(sx * .5, 0, -.05); }
    }
    function apply(h) {
      const k = Math.max(.001, h.k);
      h.neck.scale.setScalar(k); h.neck.visible = h.k > .002;
      h.stump.visible = !h.alive || h.k < .999;
      h.stump.scale.setScalar(h.alive ? Math.max(.001, 1 - h.k) : Math.min(1, .4 + .6 * (1 - h.k)));
    }
    // 断首接口：alive 为布尔数组（true 为头还在），或剩余头数（从 0 号起保留）。约 0.3 秒缩回颈根；opts.instant 立即生效。
    function setHeads(alive, opts = {}) {
      const list = typeof alive === 'number' ? heads.map((_, i) => i < alive) : alive || [];
      heads.forEach((h, i) => { h.alive = list[i] !== false; if (opts.instant) { h.k = h.alive ? 1 : 0; apply(h); } });
      return heads.map(h => h.alive);
    }
    anim.push((t, dt, st) => {
      const calm = 1 - .75 * (st.rest || 0);
      for (const h of heads) {
        const target = h.alive ? 1 : 0;
        if (h.k !== target) { h.k += Math.sign(target - h.k) * Math.min(Math.abs(target - h.k), (dt || 0) * 3.2); apply(h); }
        h.neck.rotation.z = calm * .05 * Math.sin(t * 1.6 + h.phase) - h.a * .07 * (st.cast || 0) - h.a * .05 * (st.flap || 0);
        h.neck.rotation.x = calm * .04 * Math.sin(t * 1.3 + h.phase * .7) + (h.main ? .34 : .24) * (st.strike || 0) - .16 * (st.cast || 0) - .22 * (st.hurt || 0) + .3 * (st.rest || 0);
        h.halo.material.opacity = .55 + .2 * Math.sin(t * 3 + h.phase);
        if (!h.main) h.head.rotation.x = .08 + .05 * Math.sin(t * 1.1 + h.phase);
      }
      tip.rotation.y = .25 * Math.sin(t * 2.2);
      if (ring) ring.rotation.z = t * .15;
      body.scale.y = 1 + .008 * Math.sin(t * 2.3);
    });
    const P = fan.find(f => f[3]);
    return { head: mainHead, lids, jaw, wings: [], tail: null, mouth: [0, -.03, .3], top: [0, .16, 0], hand: [0, .45, .62], handOn: body,
      extend(out) {
        // group 是整根颈（含断颈），head 是头部节点，可用来取世界坐标放斩首特效。
        out.heads = heads.map(h => ({ index: h.index, element: h.element, main: h.main, get alive() { return h.alive; }, group: h.root, head: h.head }));
        out.headElements = kinds.slice();
        out.setHeads = setHeads;
      } };
  }
})();
