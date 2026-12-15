/* 凿齿 · 凶水首领战第五关（2026-12-15）。凿形长牙，一手雷盾一手长矛；举盾与挺矛各有姿势。
   造型与山海三灵同一套雕塑曲面（shanhai.js）：躯干、双腿和尾在同一距离场里连成一体，鬃毛成缕顺向脑后，铜边雷盾；化形背负六面雷鼓。 */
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
  LP.zaochi = {
    label: '凿齿', name: '凿齿', element: '雷',
    voice: { pitch: 540, type: 'square' },
    egg: { shell: 0x4b5478, spot: 0xffcf45, glow: 0xb8a4ff },
    hatchLine: '铛！小雷盾先顶开蛋壳，两颗长牙跟着冒了头。',
    lines: {
      head: ['别碰牙，凿得动石头的！', '嗯？要比力气吗', '头盔歪了没有？'],
      belly: ['肚子是软的，盾是硬的', '哈哈别挠', '吃饱了才举得动盾'],
      wing: ['盾在左，矛在右！', '看我挺矛！', '举盾——稳住！'],
      tail: ['短尾巴也会放电哦', '别揪，会噼啪'],
      pet: ['呼……好舒服', '主人的手比盾还暖'],
      eat: ['咔嚓！长牙咬得最快', '嗝～'],
      catch: ['盾一挡，接住啦！', '矛尖挑球，稳！'],
      win: ['雷盾不破！', '主人好厉害！'],
      night: ['Zzz…（盾上还亮着一点雷纹）']
    },
    stageNotes: {
      baby: '幼崽 · 两颗小凿牙刚冒头，抱着锅盖大的小雷盾和一根短矛。',
      adult: '成年 · 凿形长牙垂过下巴，铜盾上盘着雷纹，长矛挂着紫缨。',
      ascend: '化形 · 额戴雷角金冠，矛尖化作闪电，身后六面雷鼓绕成一弧。'
    },
    build(K, stage) { return rig(K, stage, 'zaochi', sculpt, { height: [1.5, 2.0, 2.4], span: [2.0, 2.3, 2.7], far: .6 }); }
  };

  function sculpt(A, T) {
    const { baby, high, group, body, anim, tube, loft, oval, wire, loop, gem, dot, thread, hair, ink, gold, white, rand, lathe, disc, light } = A;
    const P = (b, a, s) => baby ? b : high ? s : a;
    const C = x => new T.Color(x), sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const fur = [0x1d2548, 0x33407a, 0x4f63a8, 0x7d95d6], pale = [0xc4ad94, 0xf1dfc6, 0xfff5e4], mane = [0x0d1030, 0x1a2358, 0x2f469c, 0x8fc0ff],
      bronze = [0x4d2414, 0xa1602b, 0xf0b866, 0x8c4a22], ivory = [0xb09c7c, 0xf0e4cc, 0xfffdf4, 0xffffff], violet = [0x2c1458, 0x6d3fd8, 0xc6a8ff],
      bolt = [0xffd24a, 0xfff3b0, 0xffffff], wood = [0x3a2014, 0x6a3c22, 0x8a5430], plum = [0x3a1a6a, 0x7a4ad8, 0xc6a8ff];
    // 折线闪电：每一段一根两头收尖的细梭
    const zig = (o, pts, w, pal = bolt) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], m = a.map((v, j) => (v + b[j]) / 2); tube(o, pal, [[...a, w * .35], [...m, w], [...b, i === pts.length - 1 ? .0005 : w * .35]], .45, 4, 6, 6); } };
    const h = P(.4, .56, .6), kb = baby ? .82 : 1, hs = P(1.08, .95, .98);
    const trunk = group(body, 0, h, 0, '躯干'), top = .54 * kb, head = group(body, 0, h + top + .2 * hs, .05, '兽首');
    head.scale.setScalar(hs);
    const legPath = s => { const x = s * (baby ? .14 : .175) * kb, lw = baby ? 1 : 1.3; return [[x * .8, 0, 0, .12 * kb * lw], [x * 1.1, -.2 * h, .04, .112 * kb * lw], [x * 1.15, -.5 * h, -.01, .08 * kb * lw], [x * 1.15, -.84 * h, 0, .068 * kb * lw], [x * 1.15, -h + .075, .05, .085 * kb * lw], [x * 1.15, -h + .065, .17, .07 * kb * lw]]; };
    const L = legPath(-1), R = legPath(1);
    const strokes = [
      [[[0, -.02, 0, (baby ? .17 : .21) * kb], [0, .12 * kb, 0, (baby ? .165 : .2) * kb], [0, .3 * kb, .03, (baby ? .255 : .37) * kb], [0, .43 * kb, .02, (baby ? .22 : .34) * kb], [0, top, .03, (baby ? .13 : .17) * kb]], .06],
      [[[0, .02, -.14 * kb, .06], [0, -.04, -.32 * kb, .046], [0, .02, -.48 * kb, .036], [0, .16, -.58 * kb, .03]], .05],
      [L, .035], [L, .035], [R, .035], [R, .035]];
    // 首领战、灵宠园、桌宠里个头小，距离场按远景的粗格雕
    S.coat(farPage ? Object.assign({}, A, { compact: true }) : A, trunk, strokes, h);
    // 体色：手脚深靛，向上是雷云蓝；胸腹一片米白
    const cFur = C(0x4f63a8), cDeep = C(0x1d2548), cPale = C(0xf4e4cc), cUp = C(0x6079bd), cBolt = C(0xd6ccff);
    A.paint(trunk, 0, (x, y, z, c) => {
      c.copy(cFur).lerp(cUp, sm(.1, .5, y)).lerp(cDeep, sm(-.45 * h, -.95 * h, y));
      c.lerp(cPale, .9 * sm(.02, .16, z) * (1 - sm(.06, .2, Math.abs(x))) * sm(-.06, .08, y) * (1 - sm(.36 * kb, .5 * kb, y)));
      c.lerp(cDeep, sm(-.36, -.56, z / kb));
      // 腿上的雷纹：一道青白的折线
      if (!baby) { const zz = Math.abs((((y / h) * 4.5) % 1 + 1) % 1 - .5) * .1; c.lerp(cBolt, (high ? 1 : .8) * sm(.022, .004, Math.abs(z - zz + .02)) * sm(.1, .15, Math.abs(x)) * sm(-.08, -.2, y / h) * (1 - sm(-.72, -.82, y / h))); }
    });
    if (!A.prepared) { const d = A.raw(trunk); for (let i = 0; i < d.p.length / 3; i++) d.g[4 * i] *= 2.6; }
    // 头：短吻连到颧骨，吻部米白
    // 兽面：宽颅、厚眉弓、短而阔的吻
    tube(head, [0x33407a, 0x4f63a8, 0x4f63a8, 0x6079bd, 0x8f9ccf, 0xd9c8b4], [[0, .02, -.24, .02, .02], [0, .05, -.14, .2, .19], [0, .06, 0, .25, .22], [0, .04, .12, .235, .19], [0, -.03, .22, .175, .14], [0, -.06, .32, .15, .115], [0, -.07, .4, .12, .095], [0, -.07, .44, .02, .02]], 1, 0, 40, 56, [0, 1, 0]);
    oval(head, [0x241424, 0x120c18, 0x3a3040], 0, -.025, .425, .042, .026, .022, 6);
    const jaw = group(head, 0, -.13, .15, '颌'); jaw.rotation.x = baby ? .03 : .1;
    tube(jaw, [0xc4ad94, 0xf1dfc6, 0xfff5e4], [[0, 0, 0, .14, .04], [0, -.01, .12, .125, .04], [0, 0, .22, .095, .035], [0, 0, .265, .01, .01]], 1, 0, 18, 20, [0, 1, 0]);
    if (!baby) zig(head, [[-.012, .26, .1], [.02, .23, .15], [-.012, .2, .19], [.014, .15, .225]], .015, [0xd6ccff, 0xffffff]);
    else dot(head, 0xffd24a, 0, .17, .215, .014);
    const lids = [], ears = [], tl = P(.17, .56, .68), tw = baby ? 1.1 : 2;
    for (const s of [-1, 1]) {
      const face = group(head); face.scale.x = s;
      const eye = group(face, .19, .08, .2, '眼'); eye.rotation.y = .62; eye.rotation.z = baby ? .25 : .5; eye.scale.set(baby ? .7 : .62, baby ? .6 : .46, baby ? .7 : .62);
      const lid = group(eye, 0, 0, 0, '眼睑'); lids.push(lid);
      oval(lid, 0x140f22, .008, 0, -.006, .095, .064, .03, 6, .05, 0, 32, 20);
      oval(lid, 0xfff1dc, 0, -.004, .003, .088, .054, .029, 5, 0, 0, 32, 18);
      oval(lid, [0xfff6b0, 0xffc22e, 0xc0621a, 0x3a1608], -.012, -.003, .022, .053, .054, .02, 4, 0, 0, 30, 22);
      oval(lid, [0x140c1c, 0x07060f], -.016, .008, .036, baby ? .026 : .015, .046, .013, 6);
      dot(lid, white, -.034, .026, .046, .013);
      tube(lid, ink, [[-.093, -.012, .013, 0], [-.041, .035, .038, .009], [.025, .049, .034, .014], [.087, .038, .009, .014], [.14, .07, -.03, 0]], .78, 6);
      // 压低的浓眉
      tube(face, [0x0d1030, 0x1a2358], [[.03, .125, .235, 0], [.11, .185, .2, .024], [.2, .205, .12, .022], [.25, .2, .02, 0]], .55, 0, 10, 18);
      // 凿牙：自上颌垂下，扁而长，牙尖平切
      tube(face, ivory, [[.085, -.12, .32, .02 * tw], [.1, -.12 - tl * .35, .37, .03 * tw], [.11, -.12 - tl * .8, .385, .028 * tw], [.11, -.12 - tl, .38, .022 * tw], [.11, -.12 - tl - .014, .38, .0005]], .62, 4, 12, 24);
      if (!baby) loop(face, .092, -.2, .345, .045, .034, .008, Math.PI / 2);
      // 耳：尖而后掠
      const ear = group(face, .17, .15, -.1, '兽耳'); ear.userData.s = s; ear.rotation.z = .7; ear.rotation.y = -.35;
      tube(ear, [0x4f63a8, 0x33407a, 0x1d2548, 0x0d1030], [[0, 0, 0, .05], [.09, 0, -.03, .1], [.18, .01, -.05, .085], [.26, .02, -.07, .045], [.33, .03, -.08, 0]], .5, 1, 22, 30);
      tube(ear, [0x5a3a5a, 0xb88aa0, 0xe2b8c0], [[.05, -.005, .03, 0], [.12, 0, .03, .062], [.19, .01, .012, .05], [.26, .02, -.03, 0]], .26, 1, 16, 24);
      ears.push(ear);
      // 腮毛：六缕，米白收向耳后
      for (let j = 0; j < 6; j++) { const u = j / 5; hair(face, [0x8f9cc8, 0xdfe6f6, 0xfff5e4, 0xffffff], [[.166, -.05 - u * .07, .097, .012], [.24, -.08 - u * .07, .075, .04], [.3, -.07 - u * .1, -.03, .036], [.34 + .04 * rand(), .02 - u * .2, -.16 - .05 * rand(), 0]], .64, s, 3); }
    }
    // 鬃毛：三层，自头顶顺向颈后、披到肩上，毛梢带一点雷光蓝
    for (let r = 0; r < 3; r++) for (let j = 0; j < 7; j++) {
      const x = (j - 3) / 3 * .19, d = P(.35, .55, .7), w = rand();
      hair(head, mane, [[x * .8, .24 - r * .06, -.1 - r * .05, .02], [x * 1.2, .22 - r * .1, -.28 - r * .04, .07], [x * 1.3, .04 - r * .1, -.38, .07], [x * 1.3, -.22 * d - r * .06, -.4 + .03 * w, .045], [x * 1.25, -.4 * d - r * .07, -.35 + .04 * w, 0]], .7, x < 0 ? -1 : 1, 3);
    }
    // 头顶一道竖起的雷鬃
    for (let j = 0; j < (baby ? 3 : 6); j++) hair(head, mane, [[0, .26, .12 - j * .08, .03], [0, .4 + (baby ? 0 : .02), .06 - j * .09, .075], [0, .48 + (baby ? 0 : .04), -.1 - j * .1, .06], [0, .5 + (baby ? 0 : .06) + .02 * j, -.3 - j * .09, 0]], .45, j % 2 ? 1 : -1, 2);
    // 雷纹胸甲和腰甲
    if (!baby) {
      oval(trunk, bronze, 0, .33, .24, .27, .16, .2, 3, 0, 0, 26, 14);
      gem(trunk, 0, .33, .44, .04, violet);
      zig(trunk, [[-.17, .4, .37], [-.08, .35, .43], [-.13, .32, .415], [-.04, .26, .43]], .014, [0xd6ccff, 0xffffff]);
      zig(trunk, [[.17, .4, .37], [.08, .35, .43], [.13, .32, .415], [.04, .26, .43]], .014, [0xd6ccff, 0xffffff]);
      for (const s of [-1, 1]) oval(trunk, bronze, s * .2, -.02, .02, .1, .13, .14, 3, 0, 0, 16, 10);
    }
    // 腰带和前襟
    if (!baby) {
      const belt = group(trunk, 0, .03, 0);
      loop(belt, 0, .04, .005, .225, .21, .03, Math.PI / 2, bronze, 40);
      gem(belt, 0, .04, .225, .034, violet);
      tube(belt, [0x6d3fd8, 0x4a2a9a, 0x2c1458], [[0, .02, .21, .07, .012], [0, -.1, .2, .08, .012], [0, -.22, .17, .06, .01], [0, -.3, .15, .0005, .0005]], 1, 1, 12, 20, [0, 0, 1]);
    }
    // 脚爪跟着步子走
    const feet = [];
    for (const s of [-1, 1]) {
      const foot = group(trunk, s * (baby ? .161 : .2) * kb, -h + .05, baby ? .2 : .23, '爪'); if (!baby) foot.scale.setScalar(1.5);
      for (const d of [-1, 0, 1]) tube(foot, ivory, [[d * .035, .0, -.02, .017], [d * .042, -.005, .03, .013], [d * .046, -.03, .06, 0]], 1, 4, 6, 8);
      feet.push({ foot, s, rest: foot.position.clone() });
    }
    // 尾梢一束毛
    const wag = group(trunk, 0, .16, -.58 * kb, '尾梢');
    for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283; hair(wag, mane, [[0, 0, 0, .03], [Math.cos(a) * .05, .08, -.02 + Math.sin(a) * .05, .05], [Math.cos(a) * .06, .2 + .04 * rand(), -.02 + Math.sin(a) * .06, 0]], .7, 1, 2); }
    // ---- 双臂：左臂（+x）挎雷盾，右臂（-x）拄长矛 ----
    const shY = .43 * kb, arms = {};
    for (const s of [-1, 1]) {
      const shield = s > 0, arm = group(trunk, s * (baby ? .22 : .4) * kb, shY, 0, shield ? '盾臂' : '矛臂'); arm.scale.x = s; arm.userData.s = s;
      const swing = group(arm);
      const aw = baby ? 1 : 1.7, path = (shield ? [[-.04, 0, 0, .085], [.07, -.08, .05, .088], [.14, -.18, .15, .07], [.12, -.19, .27, .066]] : [[-.04, 0, 0, .085], [.08, -.09, .03, .088], [.15, -.22, .1, .07], [.17, -.3, .2, .066]]).map(([x, y, z, r]) => [x, y, z, r * aw]);
      tube(swing, [fur[3], fur[2], fur[1], fur[0]], path, 1, 0, 18, 24);
      const hp = path.at(-1), hand = group(swing, hp[0], hp[1] - .01, hp[2] + .03);
      oval(hand, [fur[0], fur[1]], 0, 0, 0, .074 * aw, .066 * aw, .08 * aw, 0, 0, 0, 18, 12);
      // 臂上的雷纹
      if (!baby) zig(swing, [[path[1][0] + .1, path[1][1] + .02, path[1][2] + .03], [path[1][0] + .12, path[1][1] - .05, path[1][2] + .0], [path[1][0] + .09, path[1][1] - .08, path[1][2] + .06], [path[2][0] + .085, path[2][1] + .03, path[2][2] + .02]], .014, [0xb9a8ff, 0xe6f2ff, 0xffffff]);
      if (!baby) loop(swing, path[2][0], path[2][1], path[2][2], .095, .095, .016, shield ? 1.0 : .5, bronze);
      if (!baby) { oval(swing, bronze, .01, .06, 0, .17, .1, .17, 3, 0, 0, 22, 12); loop(swing, .01, .03, 0, .168, .168, .012, Math.PI / 2); gem(swing, .07, .13, .08, .026, violet); tube(swing, bronze, [[.06, .12, 0, .04], [.13, .2, -.01, .026], [.2, .31, -.03, 0]], 1, 3, 8, 10); }
      if (shield) {
        const SR = P(.24, .42, .5), sh = group(hand, .05, .02, .09, '雷盾'); sh.rotation.y = .42; sh.rotation.x = -.06;
        disc(sh, [0x1a1242, 0x2c1e6a, 0x4a36a4, 0x3a2a86, 0x241858], [[.0005, .075], [SR * .3, .07], [SR * .7, .045], [SR * .93, .012], [SR, -.01], [SR * .9, -.03], [.0005, -.035]], 4, 48);
        loop(sh, 0, 0, 0, SR, SR, SR * .085, 0, bronze, 48);
        loop(sh, 0, 0, .03, SR * .62, SR * .62, .008, 0, gold, 40);
        oval(sh, bronze, 0, 0, .075, SR * .2, SR * .2, .035, 3, 0, 0, 20, 12);
        gem(sh, 0, 0, .1, SR * .09, bolt);
        for (let i = 0; i < 3; i++) { const g3 = group(sh, 0, 0, .052); g3.rotation.z = i * 2.094 + .3; zig(g3, [[SR * .27, 0, .01], [SR * .45, SR * .1, 0], [SR * .4, -SR * .06, -.004], [SR * .66, SR * .06, -.012], [SR * .6, -SR * .12, -.018], [SR * .84, -SR * .02, -.03]], SR * .04, baby ? gold : bolt); }
        const studs = P(6, 9, 12);
        for (let i = 0; i < studs; i++) { const a = i / studs * 6.283; oval(sh, gold, Math.cos(a) * SR * .8, Math.sin(a) * SR * .8, .034, SR * .045, SR * .045, .014, 3, 0, 0, 10, 6); }
        arms.shield = { arm: swing, sh, glow: baby ? null : light(sh, 0xa98cff, .32, 1.6) };
        if (arms.shield.glow) { arms.shield.glow.scale.setScalar(SR * 1.9); arms.shield.glow.position.z = .09; }
      } else {
        const handY = h + shY + hp[1], SL = P(1.0, 1.75, 2.0), sp = group(hand, 0, 0, .01, '长矛'); sp.rotation.z = -.07; sp.rotation.x = .05;
        const y0 = -handY + .03, y1 = y0 + SL, by = y1 - SL * .2, bl = SL * .2;
        tube(sp, wood, [[0, y0, 0, .0005], [0, y0 + .02, 0, .022], [0, (y0 + y1) / 2, 0, .02], [0, by, 0, .02]], 1, 4, 10, 18);
        for (const y of [y0 + .05, -.06, .08]) loop(sp, 0, y, 0, .024, .024, .008, Math.PI / 2, bronze);
        oval(sp, bronze, 0, by, 0, .04, .035, .04, 3, 0, 0, 14, 10);
        if (high) { zig(sp, [[0, by, 0], [.05, by + bl * .3, 0], [-.035, by + bl * .5, 0], [.045, by + bl * .85, 0], [0, by + bl * 1.45, 0]], .04); arms.spearGlow = light(sp, 0xffe27a, .5, 1.5); arms.spearGlow.scale.set(.3, bl * 1.1, 1); arms.spearGlow.position.y = by + bl * .7; }
        else tube(sp, [0x6a7088, 0xd8e0f0, 0xffffff, 0xf0d890], [[0, by, 0, .02, .014], [0, by + bl * .25, 0, .075, .016], [0, by + bl * .6, 0, .05, .01], [0, by + bl, 0, .0006, .0006]], 1, 4, 14, 22, [0, 0, 1]);
        for (let j = 0; j < 8; j++) { const a = j / 8 * 6.283; hair(sp, j % 3 ? plum : [0x8a1a3a, 0xe2405a, 0xffa0a0], [[0, by - .02, 0, .018], [Math.cos(a) * .045, by - .09, Math.sin(a) * .045, .032], [Math.cos(a) * .05, by - .2 - .04 * rand(), Math.sin(a) * .05, .0005]], .7, 1, 1); }
        arms.spear = { arm: swing, sp };
      }
    }
    // ---- 化形：雷角金冠、六面雷鼓 ----
    let drums = null, drumGlow = null;
    if (high) {
      wire(head, gold, [[-.225, .17, .08], [-.13, .21, .17], [0, .225, .2], [.13, .21, .17], [.225, .17, .08]], .016);
      gem(head, 0, .27, .2, .032, violet);
      for (const s of [-1, 1]) { const horn = group(head, s * .13, .25, .04); horn.scale.set(s * 1.5, 1.5, 1.5); zig(horn, [[0, 0, 0], [.08, .09, 0], [.04, .13, 0], [.14, .25, -.02], [.09, .28, -.02], [.17, .43, -.04]], .028, gold); }
      drums = group(body, 0, h + top - .06, -.27, '雷鼓');
      const DR = .86, arc = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (.06 + .88 * i / 5), x = Math.cos(a) * DR, y = Math.sin(a) * DR * 1.02, d = group(drums, x, y, 0), barrel = group(d); barrel.rotation.x = Math.PI / 2;
        lathe(barrel, [0x3a1a5a, 0x5a2f94, 0x3a1a5a], [[.0005, -.055], [.105, -.055], [.125, 0], [.105, .055], [.0005, .055]], 4, 28);
        for (const zf of [-.05, .05]) loop(d, 0, 0, zf, .112, .112, .013, 0, bronze, 28);
        oval(d, pale, 0, 0, .05, .095, .095, .012, 4, 0, 0, 20, 8);
        zig(d, [[-.03, .05, .064], [.02, .012, .066], [-.02, -.008, .066], [.03, -.05, .064]], .013);
        arc.push([x * .86, y * .86, -.02]);
      }
      wire(drums, gold, arc, .012, 3, 7, 50);
      drumGlow = light(drums, 0x9a7cff, .25, 1.4); drumGlow.scale.setScalar(DR * 1.5); drumGlow.position.set(0, DR * .45, -.06);
    }
    anim.push((t, dt, s) => {
      const w = s.walk || 0, st = s.step || 0, kk = 1 - (s.rest || 0), strike = s.strike || 0, cast = s.cast || 0, hurt = s.hurt || 0, rest = s.rest || 0, flap = s.flap || 0;
      body.scale.y = 1 + .01 * Math.sin(t * 2.4);
      body.rotation.x = .14 * strike - .05 * cast + .08 * hurt + .08 * rest;
      head.rotation.order = 'YXZ';
      head.rotation.y = .1 * Math.sin(t * .85) * kk; head.rotation.z = .04 * Math.sin(t * 1.4) * kk;
      head.rotation.x = .04 * Math.sin(t * 1.2) + .12 * strike - .2 * cast + .12 * hurt + .2 * rest;
      for (const { foot, s: side, rest: r0 } of feet) {
        const ang = st + (side > 0 ? 0 : Math.PI), off = A.steps[side > 0 ? 2 : 0];
        off.set(0, w * .09 * Math.max(0, Math.sin(ang)), w * .15 * Math.cos(ang) + (side < 0 ? .1 : -.06) * strike);
        A.steps[side > 0 ? 3 : 1].copy(off); foot.position.copy(r0).add(off);
      }
      const sp = arms.spear, sh = arms.shield;
      // 挺矛：整条臂往前送，矛尖由朝天压到朝前
      sp.arm.rotation.x = .05 * Math.sin(t * 1.6) + 1.05 * strike - .25 * cast + w * .25 * Math.sin(st) + .2 * flap;
      sp.arm.position.set(0, .06 * strike, .12 * strike);
      sp.sp.rotation.x = .05 + .3 * strike;
      // 举盾：盾提到胸前，盾面转正
      sh.arm.rotation.x = .04 * Math.sin(t * 1.6 + 1) - .5 * cast - .25 * hurt - w * .2 * Math.sin(st) - .3 * flap;
      sh.arm.rotation.y = -.5 * cast - .35 * hurt + .3 * strike;
      sh.sh.rotation.y = .42 - .3 * cast;
      if (sh.glow) sh.glow.material.opacity = .26 + .08 * Math.sin(t * 3.1) + .5 * cast;
      if (arms.spearGlow) arms.spearGlow.material.opacity = .42 + .14 * Math.sin(t * 7) + .4 * strike;
      ears.forEach((ear, i) => { ear.rotation.x = .06 * Math.sin(t * 2.3 + i * 2) + .2 * Math.pow(Math.max(0, Math.sin(t * .9 + i)), 20) - .4 * hurt; });
      wag.rotation.y = .3 * Math.sin(t * 3) * kk;
      if (drums) { drums.rotation.z = .06 * Math.sin(t * .9) + .1 * cast * Math.sin(t * 6); drums.position.y = h + top - .06 + .015 * Math.sin(t * 1.3); drumGlow.material.opacity = .2 + .06 * Math.sin(t * 2.6) + .45 * cast + .2 * strike; }
    });
    body.rotation.order = 'YXZ'; body.rotation.y = -.42;
    return { yaw: body.rotation.y, head, lids, jaw, wings: ears, tail: null, mouth: [0, -.1 * hs, .42 * hs], top: [0, .3 * hs, 0], hand: [0, 0, 0], handOn: arms.spear.arm };
  }
})();
