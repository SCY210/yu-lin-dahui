/* 封豨 · 凶水五害第一关（2026-12-15 宗主定）。土属巨野猪：背上一排岩石鬃甲，獠牙上翘。
   幼崽是带浅色条纹的小石猪，獠牙刚冒头；成年背负岩脊、肩披石甲；化形踏着浮空岩台，岩缝透出金光，碎石绕身。
   与梼杌（赤鬃火猪）区分：灰褐土色、岩片代替鬃毛、短卷尾。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    back: 0x5e4630, fur: 0x8f6c47, side: 0xbb9467, belly: 0xead6b0, snout: 0xf0cfae, nose: 0xb87a6e, nostril: 0x3a2320,
    hoof: 0x2e2622, tusk: [0xc9b48c, 0xf3e6c8, 0xfffaf0], earIn: 0xe8a99a, iris: 0xf0a43a,
    rock: [0x4b5258, 0x7d868c, 0xaab2b5, 0xdfe3e0], rock2: [0x5a4a3c, 0x8e7a60, 0xbba585, 0xe6d8bb], moss: [0x37502a, 0x5f8a3c, 0x9cc46a],
    gold: 0xffc54a, ember: [0xb56a12, 0xffc54a, 0xfff1b8], stripe: [0xf3e3c0, 0xfff6e2]
  };
  /* 椭球面上的点：用于把条纹、岩片贴在躯干表面 */
  const onBody = (E, x, z, lift = 1.01) => {
    const k = 1 - (x / E.rx) ** 2 - ((z - E.z) / E.rz) ** 2;
    return E.y + E.ry * Math.sqrt(Math.max(0, k)) * lift;
  };

  function build(K, stage) {
    const art = K.sculpt(stage, true), { R, baby, spirit, group, orb, blade, tuft, gaze, wing, jewel, filigree, glow, finish } = art;
    const adult = !baby && !spirit;
    R.g.userData.modelId = 'fengxi';
    const yaw = -.5;
    const frame = group(R.body); frame.rotation.y = yaw;
    for (const o of [R.head, R.tail, R.hand]) frame.add(o);

    /* 躯干：圆滚滚的桶身，背深腹浅 */
    const E = baby ? { y: .42, rx: .33, ry: .29, rz: .4, z: -.04 } : { y: .6, rx: .46, ry: .4, rz: .6, z: -.06 };
    orb(frame, 'belly', [C.belly, C.side, C.fur, C.back], 0, E.y, E.z, E.rx, E.ry, E.rz, 0, 28);
    // 前胸更厚，肩部隆起
    orb(frame, 'belly', [C.belly, C.side, C.fur, C.back], 0, E.y + E.ry * .12, E.z + E.rz * .5, E.rx * .9, E.ry * .92, E.rz * .55, 0, 22);

    /* 四条短腿各自成关节，走路时前后交替 */
    const legs = [], legLen = baby ? .17 : .22, legR = baby ? .09 : .135;
    for (const [s, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
      const x = s * E.rx * .55, z = E.z + (front ? E.rz * .55 : -E.rz * .58), top = legLen + legR * .6;
      const leg = group(frame, x, top, z);
      blade(leg, 'belly', [C.back, C.fur, C.fur], [[0, .06, 0, legR * 1.15], [0, -top * .45, .01, legR], [0, -top + legR * .55, .015, legR * .9]], 1, false, 7);
      orb(leg, 'belly', [C.hoof, 0x4a3f38], 0, -top + legR * .45, .02, legR * .95, legR * .55, legR * 1.05, 2, 14);
      // 蹄缝
      blade(leg, 'belly', [0x15110f], [[0, -top + legR * .2, legR * 1.03, 0], [0, -top + legR * .55, legR * 1.06, legR * .09], [0, -top + legR * .9, legR * .7, 0]], .6, false, 2);
      legs.push({ leg, s, front });
      if (front && s > 0) { R.hand.position.set(x, legR * .9, z + legR); }
    }

    /* 头：大圆脑袋，扁鼻盘，眼睛又圆又大 */
    const hs = baby ? 1.12 : 1, hy = baby ? .66 : .9, hz = E.z + E.rz * .82;
    // 头挂在颈节上：页面每帧改写头的转角，冲撞低头只改颈节
    const neck = group(frame, 0, hy, hz); neck.add(R.head);
    R.head.scale.setScalar(hs);
    const head = R.head;
    orb(head, 'head', [C.side, C.fur, C.fur, C.back], 0, .02, .0, .38, .36, .37, 0, 30);
    // 腮帮浅色
    // 长鼻和鼻盘
    blade(head, 'head', [C.fur, C.side, C.snout], [[0, -.02, .2, .19], [0, -.07, .36, .17], [0, -.09, .47, .155]], .78, false, 7);
    orb(head, 'head', [0x9a5e56, C.nose, 0xd29a8c], 0, -.09, .5, .16, .12, .05, 2, 22);
    for (const s of [-1, 1]) orb(head, 'head', [C.nostril], s * .055, -.095, .545, .028, .04, .012, 2, 10);
    // 额前一块岩片（成年后加金线）
    blade(head, 'head', C.rock, [[0, .22, .22, .0], [0, .27, .26, .09], [0, .33, .22, .06], [0, .36, .14, 0]], 2.2, false, 2);
    if (spirit) jewel(head, 'head', 0, .29, .3, .045, 0xffa928);
    // 头顶岩冠：两耳之间竖起几片岩，往后接上背脊
    const crown = baby ? [[0, .3, .02, .12, .06]] : [[0, .33, .06, .26, .07], [0, .34, -.12, .3, .075], [0, .3, -.28, .24, .065]];
    crown.forEach(([x, y, z, h, w], i) => blade(head, 'head', i % 2 ? C.rock2 : C.rock,
      [[x, y - .06, z, w], [x, y + h * .5, z - .05, w * .9], [x, y + h, z - .1, w * .35], [x, y + h * 1.08, z - .12, 0]], 2.1, false, 2));
    // 眼睛：大、圆、略往两侧
    for (const s of [-1, 1]) {
      gaze(s, .18, .07, .305, baby ? .102 : .092, C.iris, .55, .12, baby ? 1.12 : 1.04);
      // 粗眉骨（成年以上更凶一点）
      if (!baby) blade(head, 'head', [C.back, C.fur], [[s * .08, .17, .33, 0], [s * .17, .175, .315, .03], [s * .27, .15, .25, 0]], .8, false, 7);
    }
    // 下颌：张嘴时整体下翻
    R.jaw.position.set(0, -.16, .2);
    orb(R.jaw, 'head', [C.side, C.belly], 0, -.02, .16, .15, .07, .17, 0, 16);
    blade(R.jaw, 'head', [0x7d2f30, 0xb5525a], [[-.07, .03, .25, 0], [0, .035, .3, .04], [.07, .03, .25, 0]], .4, false, 2);
    R.mouth.position.set(0, -.16, .48);

    /* 獠牙：从下颌两侧向上外翻，化形加金箍 */
    const tuskLen = baby ? .35 : spirit ? 1.18 : 1;
    for (const s of [-1, 1]) {
      const t = (x, y, z, r) => [s * x, y, z, r];
      if (baby) blade(R.jaw, 'head', C.tusk, [t(.12, .02, .3, .03), t(.15, .07, .35, .022), t(.16, .12, .36, 0)], 1, false, 2);
      else {
        const k = tuskLen;
        blade(R.jaw, 'head', C.tusk, [t(.12, .02, .28, .045), t(.2, .04, .38, .042 * k), t(.27, .14 * k, .44, .034 * k), t(.28, .28 * k, .4, .02), t(.24, .37 * k, .32, 0)], 1, false, 2);
        if (spirit) for (const f of [.3, .42]) filigree(R.jaw, 'head', [t(.17 + f * .2, .03 + f * .1, .36 + f * .1, 0), t(.2 + f * .2, .06 + f * .12, .4 + f * .05, .02), t(.24 + f * .14, .07 + f * .14, .36 + f * .1, 0)]);
      }
    }

    /* 耳朵（舞台把它当翅膀拍动）：尖耳向外翻 */
    const ears = [];
    for (const s of [-1, 1]) {
      const ear = wing(head, s, s * .26, .27, -.04);
      ear.rotation.y = -s * .25;
      const sz = baby ? 1.15 : 1;
      blade(ear, 'wing', [C.back, C.fur, C.fur], [[0, 0, 0, .11 * sz], [s * .09 * sz, .12 * sz, .02, .1 * sz], [s * .2 * sz, .2 * sz, .05, .05 * sz], [s * .27 * sz, .23 * sz, .07, 0]], .42, false, 7);
      blade(ear, 'wing', [C.earIn, 0xf3c4b8], [[s * .02, .02, .045, .06 * sz], [s * .1 * sz, .11 * sz, .055, .06 * sz], [s * .19 * sz, .18 * sz, .07, 0]], .25, false, 2);
      ears.push(ear);
    }
    R.top.position.set(0, .48, 0);
    R.crest.position.set(0, .36, .1);

    /* 背上的岩石鬃甲：沿脊线一排扁岩片，岩根长苔 */
    const slabs = [];
    const ridge = group(frame);
    if (baby) {
      // 小石猪：三颗卵石 + 三道浅色幼猪纹
      for (let i = 0; i < 3; i++) {
        const z = E.z + E.rz * (.3 - i * .32), y = onBody(E, 0, z, .97);
        orb(ridge, 'belly', C.rock2, 0, y + .035, z, .075 - i * .008, .06, .085, 2, 10);
      }
      for (const x of [-.13, 0, .13]) {
        const path = [];
        for (let j = 0; j <= 6; j++) { const z = E.z + E.rz * (.6 - j * .2); path.push([x * (1 - Math.abs(j - 3) * .06), onBody(E, x, z, 1.012), z, j === 0 || j === 6 ? 0 : .022]); }
        if (x) blade(frame, 'belly', C.stripe, path.map(p => [p[0], p[1] + .006, p[2], p[3] * 1.5]), .25, false, 7);
      }
    } else {
      const n = spirit ? 7 : 6;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), z = E.z + E.rz * (.78 - u * 1.3), y = onBody(E, 0, z, .9);
        const h = (spirit ? .58 : .48) * (1 - Math.abs(u - .2) * .75), w = .075 + .04 * Math.sin(u * Math.PI);
        const lean = -.07 - .05 * u, col = i % 2 ? C.rock : C.rock2;
        // 岩片隔一片分两组合批，施法时两组交替起伏
        if (i < 2) slabs.push({ slab: group(ridge), ph: i * 2.1 });
        const slab = slabs[i % 2].slab, at = ([x, yy, zz, r]) => [x, yy + y, zz + z, r];
        blade(slab, 'belly', col, [[0, 0, 0, w], [0, h * .55, lean * .5, w * .95], [0, h, lean, w * .45], [0, h * 1.12, lean * 1.1, 0]].map(at), 2.3, false, 2);
        if (spirit) for (const s of [-1, 1]) blade(slab, 'belly', C.ember, [[s * w * .9, h * .08, w * .6, 0], [s * w * .88, h * .4, lean * .4 - w * .3, .018], [s * w * .6, h * .78, lean * .8 + w * .2, 0]].map(at), .35, true);
      }
      // 两侧肩甲：成年一块，化形两块叠放
      for (const s of [-1, 1]) {
        const z = E.z + E.rz * .45, x = s * E.rx * .7, y = onBody(E, x * .9, z, .98);
        orb(frame, 'belly', C.rock, x, y, z, .16, .075, .19, 2, 10);
        if (spirit) orb(frame, 'belly', C.rock2, x * 1.04, y + .06, z - .12, .13, .08, .15, 2, 10);
        for (let j = 0; j < 3; j++) tuft(frame, 'belly', C.moss, [x * .9, y - .05, z - .1 + j * .09], [x * 1.18, y - .1, z - .08 + j * .1], [x * 1.25, y - .2, z - .05 + j * .1], .035, 0);
      }
      // 岩脊根部的苔
      for (let i = 0; i < 5; i++) {
        const z = E.z + E.rz * (.5 - i * .25), y = onBody(E, 0, z, .99);
        for (const s of [-1, 1]) tuft(frame, 'belly', C.moss, [0, y, z], [s * .1, y + .02, z - .03], [s * .16, y - .02, z - .06], .03, 0);
      }
    }

    /* 卷尾：短短一圈，尾尖一粒小石 */
    R.tail.position.set(0, E.y + E.ry * .35, E.z - E.rz * .95);
    const tk = baby ? .8 : 1;
    blade(R.tail, 'tail', [C.fur, C.back], [[0, 0, 0, .045 * tk], [0, .08 * tk, -.09 * tk, .04 * tk], [.06 * tk, .15 * tk, -.05 * tk, .035 * tk], [.05 * tk, .11 * tk, .03 * tk, .03 * tk], [0, .07 * tk, -.01 * tk, .022 * tk]], 1, false, 7);
    orb(R.tail, 'tail', C.rock2, -.01 * tk, .065 * tk, -.02 * tk, .05 * tk, .045 * tk, .05 * tk, 2, 10);

    /* 化形：脚下浮空岩台，金光岩缝，碎石环绕 */
    let orbit = null, dais = null;
    if (spirit) {
      dais = group(frame, 0, 0, E.z);
      orb(dais, 'belly', [0x3d3630, 0x6f6252, 0x8c7c64, 0x6e8a45], 0, -.06, 0, E.rx * 1.35, .1, E.rz * 1.25, 2, 24);
      blade(dais, 'belly', [0x3d3630, 0x564a3e, 0x6f6252], [[0, -.32, .05, 0], [0, -.2, 0, E.rx * .7], [0, -.08, 0, E.rx * 1.1]], 1, false, 2);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + .3;
        blade(dais, 'belly', C.ember, [[Math.cos(a) * .12, .045, Math.sin(a) * .15, 0], [Math.cos(a) * .35, .046, Math.sin(a) * .42, .012], [Math.cos(a) * .55, .045, Math.sin(a) * .62, 0]], .3, true);
      }
      for (let i = 0; i < 7; i++) tuft(dais, 'belly', C.moss, [Math.cos(i) * E.rx * 1.2, -.02, Math.sin(i) * E.rz * 1.1], [Math.cos(i) * E.rx * 1.3, .05, Math.sin(i) * E.rz * 1.2], [Math.cos(i) * E.rx * 1.38, .1, Math.sin(i) * E.rz * 1.28], .04, 0);
      orbit = group(frame, 0, E.y + .1, E.z);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2, r = .82 + .06 * (i % 2);
        orb(orbit, 'tail', i % 2 ? C.rock : C.rock2, Math.cos(a) * r, .12 * Math.sin(a * 2), Math.sin(a) * r, .1, .08, .09, 2, 9);
        if (i % 2 === 0) glow(orbit, C.gold, .09, Math.cos(a) * r, .12 * Math.sin(a * 2), Math.sin(a) * r);
      }
      K.fx(orbit);
    }

    finish();

    /* 缩放到统一身高，脚底落在原点 */
    const box = K.bounds(R.g), span = box.getSize(K.V());
    const target = baby ? 1.28 : spirit ? 1.95 : 1.68;
    const k = Math.min(target / span.y, (baby ? 1.9 : 2.6) / Math.max(span.x, span.z));
    R.g.scale.setScalar(k);
    if (spirit) frame.position.y = .3;
    const height = span.y * k;
    Object.assign(R, {
      centerY: E.y + (spirit ? .3 : 0), lift: spirit ? .08 : 0, hover: false, forwardYaw: yaw, walkYaw: yaw,
      footprint: baby ? .85 : spirit ? 1.25 : 1.15, bouncy: baby ? 1.2 : .6, pitchK: baby ? 1.2 : 1, headDown: .18,
      modelHeight: height, frameY: height * .5, lookK: .6
    });

    /* 动作：走路交替迈腿；冲撞时低头顶獠牙；施法时岩片升起发光；受击时岩片一抖；倒下后静止 */
    let charge = 0, lift = 0, jolt = 0, gait = 0, cycle = 0;
    const ease = (v, to, dt, r) => v + (to - v) * (1 - Math.exp(-dt * r));
    R.update = (t, dt = .016, state = {}) => {
      dt = Math.min(.08, Math.max(0, dt));
      const sleep = !!state.sleep, act = state.act;
      charge = ease(charge, act === 'lunge' || act === 'whiff' ? 1 : 0, dt, 10);
      lift = ease(lift, act === 'cast' || act === 'buff' || act === 'heal' || act === 'cheer' ? 1 : 0, dt, 7);
      jolt = ease(jolt, act === 'hurt' || act === 'dizzy' ? 1 : 0, dt, 14);
      gait = ease(gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6 + (act === 'lunge' ? .8 : 0)), dt, 9);
      cycle += dt * (5 + gait * 6);
      for (const { leg, s, front } of legs) {
        // 对角步：左前与右后同拍
        const f = cycle + ((s > 0) !== !front ? Math.PI : 0);
        leg.rotation.x = gait * .5 * Math.sin(f) - charge * (front ? .25 : -.2);
      }
      neck.rotation.x = charge * .32 - jolt * .18;
      ears.forEach((e, i) => { e.rotation.x = -charge * .35 + (sleep ? .3 : 0) + .05 * Math.sin(t * 3.1 + i * 2) * (sleep ? 0 : 1); });
      R.tail.rotation.z = (sleep ? .05 : .25) * Math.sin(t * (sleep ? 1 : 4.2));
      slabs.forEach(({ slab, ph }) => {
        slab.position.y = lift * .06 * (1 + Math.sin(t * 6 + ph) * .3) + jolt * .02 * Math.sin(t * 40 + ph);
        slab.position.x = jolt * .015 * Math.sin(t * 33 + ph);
      });
      if (orbit) { orbit.rotation.y = t * (sleep ? .1 : .45 + lift * 1.6); orbit.position.y = E.y + .1 + .04 * Math.sin(t * 1.3) + lift * .12; }
      if (dais) dais.rotation.y = Math.sin(t * .4) * .04;
    };
    return R;
  }

  LP.fengxi = {
    label: '封豨', name: '石豨', element: '土',
    voice: { pitch: 300, type: 'triangle' },
    egg: { shell: 0x7a5638, spot: 0x9a9385, glow: 0xffc54a },
    hatchLine: '哼哧——拱开蛋壳的是一头小石猪。',
    lines: {
      head: ['哼哧！', '额头上的石头是我的盔', '别摸太久，我会想拱你'],
      belly: ['肚子是软的，背上可不是', '哼哼…痒', '吃饱了才有力气撞'],
      wing: ['耳朵一扇，尘土就起来', '耳朵别拧'],
      tail: ['卷尾巴不是弹簧！', '尾巴上那颗石子是宝贝'],
      pet: ['哼哼…舒服', '顺着鬃甲摸，别逆着', '再挠挠下巴'],
      eat: ['吧唧吧唧', '嗝——好吃', '灵果比石头好啃'],
      catch: ['拱回来了！', '看我一头顶回去', '再来！'],
      win: ['冲啊——！', '岩脊不倒！', '谁也挡不住我'],
      night: ['Zzz…（打着小呼噜，背上的石片一起一伏）']
    },
    stageNotes: {
      baby: '圆滚滚的小石猪，背上三颗卵石和两道浅色幼猪纹，獠牙刚冒出两个小尖。',
      adult: '桶身野猪，背上一排岩片鬃甲，肩披石甲长着青苔，两根獠牙向上翻起。',
      ascend: '踏着浮空岩台，岩缝透出金光，额前嵌一颗黄晶，獠牙箍金，碎石绕身缓缓转动。'
    },
    build
  };
})();
