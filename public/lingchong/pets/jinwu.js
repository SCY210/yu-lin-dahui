/* 金乌 · 凶水首领战隐藏关「射日」（2026-12-15）。三足乌，玄羽金边，背负日轮。
   造型与山海三灵同一套雕塑曲面（shanhai.js）：逐片的覆羽和飞羽、三只金足、身后一轮带金芒的日。 */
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
  LP.jinwu = {
    label: '金乌', name: '金乌', element: '火',
    voice: { pitch: 1180, type: 'triangle' },
    egg: { shell: 0x231c2c, spot: 0xffc23d, glow: 0xffd56a },
    hatchLine: '呀——！一颗小太阳从蛋里滚出来，原来是驮着日轮的小乌鸦。',
    lines: {
      head: ['呀！', '别把我当乌鸦，我是金乌', '头顶的金羽要摸顺'],
      belly: ['肚子暖得像晒过太阳', '咯咯，别戳', '三只脚站得最稳'],
      wing: ['翅膀一扇，满场金光', '扑扑！热身完毕'],
      tail: ['尾羽尖尖是金的', '别拽，会烫手'],
      pet: ['呀……好舒服', '主人比日头还暖'],
      eat: ['啄！好甜', '嗝～冒了一点金光'],
      catch: ['接住啦！三脚稳稳的', '这球亮得像太阳'],
      win: ['金乌当空！', '主人好厉害！'],
      night: ['Zzz…（日轮暗成一枚小月亮）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的小黑乌，三只小金脚，脑后跟着一颗小日头。',
      adult: '成年 · 玄羽镶金，三足立定，背后日轮放出十二道金芒。',
      ascend: '化形 · 双翼高举，日轮外燃起一圈火羽，金冠羽迎风扬起。'
    },
    build(K, stage) { return rig(K, stage, 'jinwu', sculpt, { height: [1.5, 1.95, 2.35], span: [2.1, 2.6, 3.3], far: .6, lift: [0, 0, .12] }); }
  };

  function sculpt(A, T) {
    const { baby, high, group, body, anim, tube, loft, oval, wire, loop, gem, dot, hair, gold, rand, mark, paint, eye, profile, plume, disc, C } = A;
    const P = (b, a, s) => baby ? b : high ? s : a;
    const jet = [0x08070f, 0x15122a, 0x272042, 0x3c315c], dusk = [0x0a0914, 0x1c1736, 0x33284e, 0x5a3f58],
      sheen = [0x0b0a14, 0x1d1836, 0x30264a, 0x5a3c3a, 0xb8782c], aur = [0x8a3a10, 0xe88a1c, 0xffd25a, 0xfff3b0],
      ember = [0x7a1408, 0xe2401a, 0xff9426, 0xffe27a], bill = [0x9a4a12, 0xf2a22a, 0xffd86a, 0xfff1b8], claw = [0x2a1418, 0x12090f],
      sunIris = [0xffe680, 0xffa028, 0xd63a12, 0x561024], ruby = [0x5a0a14, 0xe2401a, 0xffc86a];
    const cGold = C(0xe9a030), cWarm = C(0x4a3040);
    const h = P(.47, .6, .86), bs = P(.86, 1, 1.02);
    const torso = group(body, 0, h, 0, '乌身'); torso.userData.part = 'belly';
    const chest = group(torso); chest.rotation.x = P(.42, .6, .5); chest.scale.setScalar(bs);
    let from = mark(chest);
    loft(chest, [0x0c0a16, 0x15122a, 0x211b3a, 0x2a2244, 0x1c1732], [[-.6, 0, 0, -.02], [-.5, .19, .15, -.04], [-.3, .31, .27, -.01], [-.04, .365, .35, 0], [.2, .34, .33, 0], [.38, .24, .24, .01], [.48, 0, 0, .02]], 0, 46, 50);
    paint(chest, from, (x, y, z, c) => { c.lerp(cGold, Math.max(0, Math.min(1, (z - .2) * 6)) * Math.max(0, 1 - Math.abs(x) * 4.6) * Math.max(0, Math.min(1, (.22 - Math.abs(y + .02)) * 7)) * .9); });
    // 覆羽一圈圈贴着胸腹，前胸几片是金的。
    const rowsR = [.3, .352, .368, .35, .3, .22];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const y = .3 - i * .125, r = rowsR[i];
      for (let j = 0; j < 8; j++) {
        const a = j * .4 + (i % 2 ? .2 : 0) + rand() * .06, x = Math.sin(a), z = Math.cos(a);
        const goldy = j === 0 && i > 1 && i < 4;
        plume(chest, goldy ? aur : j < 2 && i > 0 ? sheen : i % 2 ? jet : dusk, [[s * x * r * .74, y + .14, z * r * .78], [s * x * r, y, z * r], [s * x * r * 1.06, y - .09, z * r * 1.1],
          [s * x * (r + .04), y - .22 + .05 * rand(), z * (r + .05)]], .1, 0, [s * x, 0, z]);
      }
    }
    // ---- 头 ----
    const hs = P(1.02, .8, .78);
    const head = group(torso, 0, P(.4, .5, .5) * bs, P(.17, .25, .27) * bs, '乌首'); head.userData.part = 'head'; head.scale.setScalar(hs);
    // 鹰隼般的扁颅，眉骨压着眼
    tube(head, [0x0d0b18, 0x17132c, 0x241d3e, 0x2c2448, 0x1b1630], [[0, .02, -.22, .02, .02], [0, .04, -.12, .19, .18], [0, .05, .02, .23, .2], [0, .03, .14, .19, .15], [0, 0, .22, .12, .1], [0, -.01, .27, .02, .02]], 1, 0, 40, 44, [0, 1, 0]);
    tube(head, bill, [[0, -.005, .2, .1, .09], [0, -.01, .34, .088, .075], [0, -.035, .5, .055, .05], [0, -.1, .61, .024, .024], [0, -.17, .6, .0005, .0005]], 1, 4, 26, 40, [0, 1, 0]);
    tube(head, [0x8a4010, 0xc8761c], [[0, .05, .25, .012], [0, .04, .38, .01], [0, .0, .52, .0005]], .6, 4, 6, 20);
    const jaw = group(head, 0, -.075, .2, '下喙');
    tube(jaw, bill.slice(0, 3), [[0, -.01, .0, .08, .04], [0, -.018, .16, .065, .034], [0, -.022, .32, .035, .02], [0, -.02, .4, .0005, .0005]], 1, 4, 20, 26, [0, 1, 0]);
    oval(jaw, [0x8a1a24, 0xe25a4a], 0, .012, .1, .04, .008, .08, 5, 0, 0, 12, 8);
    const lids = [];
    for (const s of [-1, 1]) {
      const face = group(head); face.scale.x = s;
      lids.push(eye(face, P(.15, .14, .14), .07, P(.15, .16, .16), P(.07, .056, .054), sunIris, { yaw: .7, slant: P(.12, .4, .5), tall: P(.95, .78, .74), white: 0xfff0d2, ink: 0x05040a, glint: 0xfff0b0, lash: false, wingtip: P(.9, 1.1, 1.25) }));
      // 眼后的金纹和鼻孔
      tube(face, aur.slice(1), [[.17, .06, .13, .0005], [.21, .08, .05, .014], [.22, .11, -.04, .011], [.2, .14, -.12, .0005]], .4, 3, 7, 18);
      oval(face, claw, .045, .03, .32, .012, .008, .022, 6, 0, -.3, 10, 6);
      tube(face, [0x07060f, 0x17132c], [[.03, .125, .24, 0], [.1, .16, .2, .022], [.17, .16, .12, .02], [.21, .14, .02, 0]], .5, 0, 10, 16);
      // 颊羽
      for (let j = 0; j < 6; j++) { const u = j / 5; hair(face, j % 2 ? jet : dusk, [[.2, -.02 - u * .16, .1, .014], [.27, -.05 - u * .16, .04, .052], [.3, -.1 - u * .17, -.06, .04], [.31 + .03 * rand(), -.15 - u * .2, -.14 - .04 * rand(), .0005]], .7, s, 2); }
    }
    gem(head, 0, .17, .13, P(.024, .028, .032), ruby);
    wire(head, gold, [[-.07, .13, .255], [0, .165, .262], [.07, .13, .255]], .005);
    // 金冠羽
    const crest = group(head, 0, .23, .0, '金冠'); crest.userData.part = 'head';
    const nc = P(1, 3, 5);
    for (let j = 0; j < nc; j++) {
      const i = j - (nc - 1) / 2, L = P(.26, .42, .6) * (1 - .16 * Math.abs(i));
      plume(crest, j % 2 && nc > 1 ? ember : aur, [[i * .03, 0, .06], [i * .06, L * .45, .02], [i * .1, L * .8, -.12], [i * .14, L * (1 - .1 * Math.abs(i)), -.3 - .04 * Math.abs(i)]], P(.05, .055, .06), 2, [0, 0, 1]);
    }
    for (let j = 0; j < 7; j++) hair(head, jet, [[(j - 3) * .04, .25, -.06, .02], [(j - 3) * .06, .3, -.14, .045], [(j - 3) * .075, .27, -.26 - .04 * rand(), .0005]], .7, 1, 2);
    // ---- 双翼：翼臂、两排覆羽、十枚飞羽 ----
    const wings = [], rigs = [];
    for (const s of [-1, 1]) {
      const wing = group(torso, s * .27 * bs, .16 * bs, -.02, '翼'); wing.scale.set(s, 1, 1); wing.userData.s = s; wing.userData.part = 'wing'; wings.push(wing);
      const arm = group(wing, 0, 0, 0, '翼臂'), outer = group(arm, .44, .1, -.1, '腕翼');
      arm.scale.setScalar(P(.42, .78, 1.08));
      const fans = [];
      for (let j = 0; j < 10; j++) {
        const u = j / 9, fan = group(outer, -u * .22, -.11 * u, -.2 * u), l = 1.4 - .68 * u, y = .3 + .07 * Math.sin(j * .94);
        plume(fan, j < 4 ? [0x0b0a14, 0x1d1836, 0x3a2a44, 0xb8742a, 0xffd25a] : j % 2 ? jet : dusk, [[0, 0, 0], [l * .26, -.04, -.016], [l * .58, -.024, -.09], [l * .83, y * .36, -.15], [l, y, -.3]], .145 - .03 * u, 2);
        if (high && j < 4) plume(group(fan, l * .82, y * .38, -.15), ember, [[0, 0, 0], [.14, .09, -.07], [.27, .22, -.14], [.39, .44, -.25]], .045, 1);
        const angle = .8 - 1.72 * u; fan.rotation.z = angle; fans.push({ fan, angle, j });
      }
      tube(arm, [0x0c0b16, 0x241d3e, 0x15122a], [[0, -.07, 0, .16], [.23, .085, -.07, .2], [.54, .12, -.13, .135], [.76, .22, -.16, .0005]], .8, 1, 18, 30);
      for (const side of [-1, 1]) for (let row = 0; row < 2; row++) {
        const n = [9, 7][row];
        for (let j = 0; j < n; j++) {
          const u = j / (n - 1), v = group(arm, .3 - row * .09 - u * .11, .15 - .155 * u, -.11 + side * (.13 + row * .05) - .03 * u), l = .86 - row * .17 - .24 * u;
          v.rotation.z = .72 - u * 1.7 - row * .1; v.userData.staticFeather = true;
          plume(v, row === 0 ? (j % 3 === 0 ? sheen : jet) : sheen, [[0, 0, 0], [l * .32, -.04, side * .045], [l * .67, -.05, side * .013], [l, .02, -side * .05]], .12 - row * .007, 1);
        }
      }
      for (let j = 0; j < 3; j++) plume(arm, aur, [[.01, .08, .16], [.14, .12 - j * .035, .22], [.42, .18 - j * .06, .16], [.72, .36 - j * .12, .03]], .04, 1);
      rigs.push({ arm, outer, fans, s });
    }
    // ---- 尾羽 ----
    const tail = group(torso, 0, P(-.16, -.2, -.2) * bs, P(-.22, -.3, -.3) * bs, '尾羽'); tail.userData.part = 'tail';
    const tails = [];
    for (let i = -3; i <= 3; i++) {
      const k = i / 3, v = group(tail), l = P(.42, 1.15, 1.7) * (1 - .32 * Math.abs(k)), lift = P(.12, .02, .3);
      plume(v, i % 2 ? sheen : [0x0b0a14, 0x1d1836, 0x35284a, 0xc8842c, 0xffdc6a], [[0, 0, .1], [0, -.04, -l * .32], [.02, lift * .3 - .08, -l * .62], [0, lift * .7 - .05, -l * .86], [.02, lift + .1 * Math.abs(k), -l]], .1, 2, [0, 1, 0]);
      if (!baby) plume(v, ember, [[0, lift * .6 - .04, -l * .8], [.02, lift + .1, -l * 1.02], [.0, lift + .34, -l * 1.16], [.03, lift + .6, -l * 1.14]], .04, 1, [0, 1, 0]);
      v.rotation.y = k * .7; tails.push({ v, i });
    }
    // ---- 三足：金色的胫、三趾一距、暗色的爪 ----
    const legs = [], Lg = h - .02, top = P(-.24, -.3, -.3);
    [[-.14, -.02], [.14, -.02], [0, .13]].forEach(([x, z], n) => {
      const leg = group(torso, x * bs, top * bs, z * bs, '金足'); leg.userData.part = 'belly';
      const len = Lg + top * bs;
      for (let j = 0; j < 6; j++) { const a = j / 6 * 6.28; hair(leg, jet, [[Math.cos(a) * .04, .08, Math.sin(a) * .04, .02], [Math.cos(a) * .085, -.02, Math.sin(a) * .085, .05], [Math.cos(a) * .07, -.12 - .03 * rand(), Math.sin(a) * .07, .0005]], .7, 1, 1); }
      tube(leg, [0xc8641a, 0xf2a22a, 0xffc84a, 0xe8901e], [[0, .02, 0, .05], [0, -len * .4, .01, .036], [0, -len * .8, -.01, .03], [0, -len + .03, .01, .04]], 1, 4, 14, 24);
      for (let k = 0; k < 2; k++) loop(leg, 0, -len * (.5 + k * .09), .005, .037, .04, .007, Math.PI / 2);
      for (const d of [-1, 0, 1]) {
        tube(leg, [0xf2a22a, 0xffc84a, 0xd87a1a], [[0, -len + .035, .01, .036], [d * .06, -len + .03, .09, .026], [d * .1, -len + .022, .17, .02], [d * .115, -len + .012, d ? .2 : .235, .0005]], .9, 4, 10, 16);
        tube(leg, claw, [[d * .105, -len + .022, d ? .185 : .215, .014], [d * .12, -len + .016, d ? .22 : .255, .011], [d * .13, -len - .012, d ? .235 : .275, .0005]], .8, 6, 8, 10);
      }
      tube(leg, [0xf2a22a, 0xd87a1a, 0x2a1418], [[0, -len + .035, 0, .03], [0, -len + .025, -.07, .02], [0, -len + .0, -.12, .0005]], .9, 4, 8, 12);
      legs.push({ leg, n });
    });
    // ---- 日轮 ----
    const R = P(.27, .58, .86);
    const sun = group(torso, 0, P(.62, .56, .6) * bs, P(-.36, -.5, -.6) * bs, '日轮'); sun.userData.part = 'tail';
    const face = group(sun); face.scale.setScalar(R / .365);
    disc(face, 0xffffff, [[.0005, .04], [.2, .04], [.33, .028], [.365, 0], [.33, -.028], [.2, -.04], [.0005, -.04]], 8, 48);
    loop(sun, 0, 0, 0, R * 1.04, R * 1.04, R * .045, 0, gold, 48);
    if (!baby) loop(sun, 0, 0, 0, R * 1.17, R * 1.17, R * .014, 0, gold, 48);
    const rays = group(sun, 0, 0, 0, '金芒'), nr = P(8, 12, 12);
    for (let k = 0; k < nr; k++) {
      const a = k / nr * 6.283, long = k % 2 === 0, r0 = R * 1.1, r1 = R * (long ? P(1.5, 1.62, 1.6) : P(1.3, 1.36, 1.34)), cx = Math.cos(a), sy = Math.sin(a);
      tube(rays, gold, [[cx * r0, sy * r0, 0, R * (long ? .085 : .06)], [cx * (r0 + r1) / 2, sy * (r0 + r1) / 2, 0, R * (long ? .06 : .04)], [cx * r1, sy * r1, 0, .0005]], .45, 3, 10, 14, [0, 0, 1]);
      if (!baby && long) gem(rays, cx * R * 1.17, sy * R * 1.17, R * .03, R * .035, ruby);
    }
    const flames = group(sun, 0, 0, -.01, '火羽');
    if (!baby) for (let k = 0; k < 12; k++) {
      const a = (k + .5) / 12 * 6.283, f = group(flames); f.rotation.z = a;
      plume(f, k % 2 ? ember : [0xa82a0c, 0xff7a1e, 0xffc84a, 0xfff0b0], [[R * 1.12, 0, 0], [R * 1.4, R * .1, -.02], [R * 1.66, R * .28, -.04], [R * 1.8, R * .56, -.03]], R * .12, 1, [0, 0, 1]);
    }
    const glow = A.light(sun, 0xffb648, P(.4, .5, .6), 1.5); glow.scale.setScalar(R * P(2.2, 2.3, 2.6)); glow.position.z = -.06;
    body.rotation.y = -.5;
    anim.push((t, dt, s) => {
      const w = s.walk, st = s.step, k = 1 - s.rest;
      const bob = Math.sin(t * 2.1);
      torso.position.y = h + (high ? .08 * Math.sin(t * 1.9) + .12 * s.flap : .012 * bob) + w * .05 * Math.abs(Math.sin(st * 1.5)) - .06 * s.rest * h;
      torso.rotation.x = (high ? -.08 : 0) + .02 * Math.sin(t * 1.4) + .26 * s.strike - .14 * s.cast + .05 * s.hurt;
      chest.scale.setScalar(bs * (1 + .012 * bob));
      head.rotation.order = 'YXZ';
      head.rotation.y = (.36 + .12 * Math.sin(t * .9) + .1 * Math.pow(Math.max(0, Math.sin(t * .6)), 12)) * k * (1 - s.strike) * (1 - .6 * w);
      head.rotation.z = (.07 * Math.sin(t * 1.4) + .12 * Math.pow(Math.max(0, Math.sin(t * .47 + 1)), 20)) * k;
      head.rotation.x = .1 * s.strike - .34 * s.cast + .14 * s.hurt + .22 * s.rest + w * .06 * Math.sin(st * 3);
      head.position.z = .12 * s.strike + w * .02 * Math.sin(st * 3);
      for (const { arm, outer, fans, s: side } of rigs) {
        const open = Math.min(1.3, s.flap * 1.1 + .7 * s.cast + .5 * s.strike + .25 * w), beat = Math.sin(t * (high ? 2.2 : 1.9) + side * .2);
        arm.rotation.order = 'YXZ';
        arm.rotation.y = P(1.2, .95, .22) - open * P(.75, .62, .1) + .05 * s.hurt;
        arm.rotation.z = P(-.74, -.62, .3) + beat * (high ? .13 : .035) + open * P(.75, .62, .34) * (.55 + .45 * Math.sin(t * 13)) - .2 * s.rest * (high ? 1 : 0);
        arm.rotation.x = high ? .1 * beat : 0;
        outer.rotation.z = .08 * Math.sin(t * 1.9 - .5) + open * .12;
        for (const { fan, j, angle } of fans) fan.rotation.z = angle + .03 * Math.sin(t * 2.1 - .13 * j) + open * (.1 - j * .018);
      }
      for (const { v, i } of tails) { v.rotation.x = .09 * Math.sin(t * 1.9 + i * .37) + .2 * s.cast; v.rotation.y = i / 3 * (.7 + .25 * s.flare); }
      for (const { leg, n } of legs) {
        const a = st * 1.5 + n * 2.09;
        leg.rotation.x = (high ? .5 + .06 * Math.sin(t * 1.9 + n) : 0) + w * .5 * Math.sin(a) - .3 * s.strike;
        leg.rotation.z = high ? (n === 0 ? -.12 : n === 1 ? .12 : 0) : 0;
      }
      crest.rotation.x = .08 * Math.sin(t * 2.3) - .2 * s.strike + .16 * s.cast - .25 * s.hurt;
      rays.rotation.z = t * (.22 + .9 * s.cast);
      flames.rotation.z = -t * .16;
      sun.scale.setScalar(1 + .03 * Math.sin(t * 2.4) + .1 * s.cast);
      glow.material.opacity = P(.4, .5, .6) * (.85 + .15 * Math.sin(t * 2.4)) * (1 - .6 * s.rest) + .4 * s.cast + .2 * s.strike;
    });
    return { head, lids, jaw, wings, tail, crest: null, mouth: [0, -.07 * hs, .5 * hs], top: [0, .5 * hs, 0], hand: [.3, .1, .22], handOn: torso, yaw: body.rotation.y };
  }
})();
