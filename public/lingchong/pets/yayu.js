/* 猰貐 · 凶水五害第四关（2026-12-15 宗主定）。火属：赤牛身、人面、马蹄。人面做成一张白色傩面，眉描金、腮点红、嘴角带笑。
   幼崽是戴小面具的赤牛犊，额前一朵小火苗；成年颈背燃起火鬃，尾梢一团火；化形面具镶金，身后一圈火轮，蹄下踏火。
   与饕餮（青铜兽面）区分：赤红身、白瓷笑面、火鬃，蹄子是马蹄。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    back: 0x7c1a1e, fur: 0xb3302a, side: 0xd2553a, belly: 0xf0a77a, hoof: [0x151112, 0x2e2526, 0x4a3b3a],
    mask: [0xf1e4d0, 0xfff8ec, 0xffffff], gold: [0x9b491d, 0xffd36b, 0xfff0b0], cheek: [0xe8505a, 0xff7f86],
    smile: [0x9a1a2c], iris: 0xe0662a, horn: [0xf3e3c3, 0xd8c09a, 0x3a2a22], earIn: 0xf7b49a,
    flame: [0xc8321a, 0xff7a24, 0xffc84a, 0xfff3c0], flame2: [0xe0461c, 0xffa030, 0xffe27a, 0xffffff], tuft: [0x5a1216, 0x8c1e22]
  };
  const onBody = (E, x, z, lift = 1) => E.y + E.ry * Math.sqrt(Math.max(0, 1 - (x / E.rx) ** 2 - ((z - E.z) / E.rz) ** 2)) * lift;
  /* 一簇火苗：根宽尖细，略向后弯 */
  function flame(blade, parent, x, y, z, h, w, back = .3, side = 0, cols = C.flame) {
    blade(parent, 'belly', cols, [[x, y - h * .05, z, w * .6], [x + side * .3, y + h * .25, z - back * h * .1, w], [x + side * .7, y + h * .6, z - back * h * .45, w * .6], [x + side, y + h, z - back * h, 0]], .8, true);
  }

  function build(K, stage) {
    const art = K.sculpt(stage, true), { R, baby, spirit, group, orb, blade, tuft, gaze, wing, jewel, filigree, glow, finish } = art;
    R.g.userData.modelId = 'yayu';
    const yaw = -.45;
    const frame = group(R.body); frame.rotation.y = yaw;
    for (const o of [R.tail, R.hand]) frame.add(o);

    /* 躯干：牛身，肩高臀低一点 */
    const E = baby ? { y: .44, rx: .3, ry: .27, rz: .4, z: -.04 } : { y: .62, rx: .39, ry: .36, rz: .58, z: -.06 };
    orb(frame, 'belly', [C.belly, C.side, C.fur, C.back], 0, E.y, E.z, E.rx, E.ry, E.rz, 0, 28);
    orb(frame, 'belly', [C.belly, C.side, C.fur, C.back], 0, E.y + E.ry * .15, E.z + E.rz * .45, E.rx * .95, E.ry * .95, E.rz * .55, 0, 22);

    /* 四腿：比牛腿修长，下面是乌黑的马蹄，蹄上一圈毛 */
    const legs = [], legR = baby ? .085 : .105;
    for (const [s, front] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
      const x = s * E.rx * .55, z = E.z + (front ? E.rz * .55 : -E.rz * .6), top = E.y - E.ry * .3;
      const leg = group(frame, x, top, z);
      blade(leg, 'belly', [C.back, C.fur, C.side], [[0, .08, 0, legR * 1.35], [0, -top * .45, .01, legR], [0, -top + legR * 1.5, .02, legR * .85]], 1, false, 7);
      // 蹄上的毛圈
      orb(leg, 'belly', C.tuft, 0, -top + legR * 1.45, .02, legR * 1.15, legR * .55, legR * 1.15, 0, 14);
      // 马蹄：圆台形，前面略高
      blade(leg, 'belly', C.hoof, [[0, -top + legR * 1.15, .02, legR * 1.05], [0, -top + legR * .5, .03, legR * 1.15], [0, -top + .01, .035, legR * 1.2], [0, -top, .035, 0]], 1, false, 2);
      if (spirit) blade(leg, 'belly', C.flame2, [[legR * 1.2, -top + legR * .9, .03, 0], [0, -top + legR * .9, .03 + legR * 1.25, .012], [-legR * 1.2, -top + legR * .9, .03, 0]], .5, true);
      legs.push({ leg, s, front });
      if (front && s > 0) R.hand.position.set(x, legR * 2, z + legR);
    }

    /* 头：赤红牛头，脸上一张白色笑面 */
    const hs = baby ? 1.2 : 1.12, hy = baby ? .74 : 1.0, hz = E.z + E.rz * .86;
    const neck = group(frame, 0, hy, hz); neck.add(R.head);
    const head = R.head; head.scale.setScalar(hs);
    orb(head, 'head', [C.side, C.fur, C.back], 0, .03, -.02, .33, .32, .32, 0, 30);
    // 面具：略鼓的椭圆瓷面，盖住整张脸
    orb(head, 'head', C.mask, 0, .0, .2, .27, .29, .14, 4, 30);
    for (const s of [-1, 1]) {
      gaze(s, .105, .035, .325, baby ? .092 : .085, C.iris, .3, .08, baby ? 1.12 : 1.06);
      // 金色弯眉
      filigree(head, 'head', [[s * .04, .15, .335, 0], [s * .1, .175, .33, .012], [s * .17, .165, .31, .01], [s * .22, .13, .28, 0]]);
      // 腮红
      orb(head, 'head', C.cheek, s * .16, -.07, .3, .05, .035, .012, 4, 14);
    }
    // 笑嘴、小鼻
    blade(head, 'head', C.smile, [[-.09, -.115, .318, 0], [-.05, -.15, .33, .013], [0, -.162, .334, .015], [.05, -.15, .33, .013], [.09, -.115, .318, 0]], .5, false, 2);
    orb(head, 'head', [0xe9d9c4, 0xf6eadb], 0, -.05, .345, .03, .025, .02, 2, 10);
    // 额前火纹
    blade(head, 'head', C.flame, [[0, .17, .315, .028], [.01, .21, .31, .022], [-.005, .25, .295, 0]], .4, true);
    // 下颌：面具下沿的一小片，张嘴时往下翻
    R.jaw.position.set(0, -.18, .12);
    orb(R.jaw, 'head', C.mask, 0, -.02, .12, .14, .05, .1, 2, 16);
    orb(R.jaw, 'head', [0x5a1424, 0x9a2a3a], 0, .02, .14, .09, .02, .07, 2, 12);
    R.mouth.position.set(0, -.18, .36);
    // 牛角：短而上弯，角尖发黑
    const hornK = baby ? .45 : spirit ? 1.2 : 1;
    for (const s of [-1, 1]) {
      const t = (x, y, z, r) => [s * x, y, z, r];
      blade(head, 'head', C.horn, [t(.18, .2, -.04, .055), t(.18 + .13 * hornK, .25 + .04 * hornK, -.04, .045), t(.2 + .2 * hornK, .32 + .12 * hornK, .0, .03), t(.17 + .2 * hornK, .36 + .2 * hornK, .05, 0)], 1, false, 2);
    }
    if (spirit) {
      // 化形：面具镶金边，额嵌火玉
      const rim = [];
      for (let j = 0; j <= 20; j++) { const a = j / 20 * Math.PI * 2; rim.push([.27 * Math.sin(a), .29 * Math.cos(a), .285, j === 0 || j === 20 ? .008 : .012]); }
      filigree(head, 'head', rim);
      jewel(head, 'head', 0, .23, .33, .03, 0xff6a2a);
    }
    // 耳朵（舞台拍动的“翅膀”）
    const ears = [];
    for (const s of [-1, 1]) {
      const ear = wing(head, s, s * .29, .1, -.06);
      blade(ear, 'wing', [C.back, C.fur], [[0, 0, 0, .06], [s * .1, .02, .01, .07], [s * .2, .0, .03, 0]], .45, false, 7);
      blade(ear, 'wing', [C.earIn], [[s * .02, .0, .03, .03], [s * .1, .01, .045, .04], [s * .17, .0, .05, 0]], .3, false, 2);
      ears.push(ear);
    }
    R.top.position.set(0, .45, 0);
    R.crest.position.set(0, .3, .1);

    /* 火鬃：从后脑一路烧到背中，分三组各自跳动 */
    const manes = [];
    if (baby) {
      const g0 = group(head, 0, .28, .02); manes.push(g0);
      flame(blade, g0, 0, 0, 0, .2, .07, .3);
      flame(blade, g0, .05, -.02, -.04, .13, .05, .4, .03);
      flame(blade, g0, -.05, -.02, -.04, .13, .05, .4, -.03);
    } else {
      const k = spirit ? 1.3 : 1;
      // 头顶两角之间也窜着一簇火
      const crown = group(head, 0, .27, -.02); manes.push(crown);
      flame(blade, crown, 0, 0, 0, .3 * k, .085 * k, .35);
      for (const s of [-1, 1]) flame(blade, crown, s * .06, -.02, -.05, .2 * k, .06 * k, .45, s * .04, C.flame2);
      for (let gi = 0; gi < 3; gi++) {
        const g0 = group(frame); manes.push(g0);
        for (let i = gi; i < 9; i += 3) {
          const u = i / 8, z = hz - .12 - u * (hz - E.z + E.rz * .2), base = u < .2 ? hy + .25 - u * 1.2 : onBody(E, 0, z, .96);
          const h = (.46 - .16 * u) * k, w = (.1 - .03 * u) * k;
          flame(blade, g0, 0, base, z, h, w, .55);
          if (i % 2 === 0) for (const s of [-1, 1]) flame(blade, g0, s * w * .9, base - .03, z + .02, h * .65, w * .65, .5, s * .05);
        }
      }
    }

    /* 尾：细尾巴，尾梢一团火 */
    R.tail.position.set(0, E.y + E.ry * .45, E.z - E.rz * .95);
    const tl = baby ? .7 : 1;
    blade(R.tail, 'tail', [C.back, C.fur], [[0, 0, 0, .035], [0, -.08 * tl, -.12 * tl, .03], [0, -.22 * tl, -.18 * tl, .025], [0, -.34 * tl, -.16 * tl, .02]], 1, false, 7);
    const tailFire = group(R.tail, 0, -.34 * tl, -.16 * tl);
    flame(blade, tailFire, 0, -.05, 0, .26 * tl * (spirit ? 1.3 : 1), .07 * tl, -.2);
    flame(blade, tailFire, .03, -.04, -.03, .17 * tl, .05 * tl, .2, .04, C.flame2);

    /* 化形：身后一圈火轮，蹄下踏火 */
    let wheel = null, ground = null;
    if (spirit) {
      wheel = group(frame, 0, E.y + .55, E.z - .35);
      const rr = .62;
      const ringPath = [];
      for (let j = 0; j <= 32; j++) { const a = j / 32 * Math.PI * 2; ringPath.push([rr * Math.cos(a), rr * Math.sin(a), 0, .022]); }
      blade(wheel, 'tail', C.gold, ringPath, .8, false, 3);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, x = Math.cos(a) * rr, y = Math.sin(a) * rr, h = .2 + .06 * (i % 2);
        blade(wheel, 'tail', i % 2 ? C.flame : C.flame2, [[x, y, 0, .05], [x + Math.cos(a) * h * .5 - Math.sin(a) * .04, y + Math.sin(a) * h * .5 + Math.cos(a) * .04, 0, .05], [x + Math.cos(a) * h - Math.sin(a) * .1, y + Math.sin(a) * h + Math.cos(a) * .1, 0, 0]], .6, true);
      }
      glow(wheel, 0xffa040, .7, 0, 0, -.02);
      K.fx(wheel);
      ground = group(frame, 0, .02, E.z);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2, x = Math.cos(a) * E.rx * 1.5, z = Math.sin(a) * E.rz * 1.25;
        flame(blade, ground, x, 0, z, .16 + .06 * (i % 2), .07, .2, 0, i % 2 ? C.flame : C.flame2);
      }
    }

    finish();

    const box = K.bounds(R.g), size = box.getSize(K.V());
    const target = baby ? 1.3 : spirit ? 1.98 : 1.72;
    const kk = Math.min(target / size.y, (baby ? 1.9 : 2.6) / Math.max(size.x, size.z));
    R.g.scale.setScalar(kk);
    frame.position.y = -box.min.y;
    const height = size.y * kk;
    Object.assign(R, {
      centerY: E.y - box.min.y, lift: spirit ? .1 : 0, hover: false, forwardYaw: yaw, walkYaw: yaw,
      footprint: baby ? .85 : 1.1, bouncy: baby ? 1.2 : .7, pitchK: baby ? 1.2 : 1, headDown: .18,
      modelHeight: height, frameY: height * .5, lookK: .6
    });

    /* 动作：火苗一直跳；冲撞时低头顶角、火鬃猛涨；施法时火轮加速、火苗变高；受击时火苗一缩；倒下后火小下去 */
    let charge = 0, power = 0, jolt = 0, gait = 0, cycle = 0, heat = 1;
    const ease = (v, to, dt, r) => v + (to - v) * (1 - Math.exp(-dt * r));
    R.update = (t, dt = .016, state = {}) => {
      dt = Math.min(.08, Math.max(0, dt));
      const sleep = !!state.sleep, act = state.act;
      charge = ease(charge, act === 'lunge' || act === 'whiff' ? 1 : 0, dt, 10);
      power = ease(power, act === 'cast' || act === 'buff' || act === 'heal' || act === 'cheer' ? 1 : 0, dt, 7);
      jolt = ease(jolt, act === 'hurt' || act === 'dizzy' ? 1 : 0, dt, 14);
      gait = ease(gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6 + (act === 'lunge' ? .7 : 0)), dt, 9);
      heat = ease(heat, sleep ? .45 : 1 + .45 * (charge + power) - .35 * jolt, dt, 6);
      cycle += dt * (5 + gait * 7);
      for (const { leg, s, front } of legs) leg.rotation.x = gait * .55 * Math.sin(cycle + ((s > 0) !== !front ? Math.PI : 0)) - charge * (front ? .3 : -.2);
      neck.rotation.x = charge * .3 - jolt * .2 + (sleep ? .2 : 0);
      ears.forEach((e, i) => { e.rotation.x = (sleep ? .35 : 0) - charge * .3 + .06 * Math.sin(t * 2.7 + i * 2); });
      manes.forEach((m, i) => {
        const f = 1 + .12 * Math.sin(t * (9 + i * 2.3) + i * 1.7);
        m.scale.set(1, heat * f, 1);
        m.rotation.x = -.06 * Math.sin(t * 5 + i) - charge * .15;
      });
      tailFire.scale.setScalar(heat * (1 + .15 * Math.sin(t * 11)));
      R.tail.rotation.x = .12 * Math.sin(t * 2.1) * (sleep ? .2 : 1);
      if (wheel) { wheel.rotation.z = -t * (sleep ? .15 : .6 + power * 2.2); wheel.scale.setScalar(.95 + .05 * heat); }
      if (ground) ground.scale.set(1, heat * (1 + .1 * Math.sin(t * 8)), 1);
    };
    return R;
  }

  LP.yayu = {
    label: '猰貐', name: '赤面', element: '火',
    voice: { pitch: 420, type: 'square' },
    egg: { shell: 0xb3302a, spot: 0xfaf1e2, glow: 0xffa040 },
    hatchLine: '哞——戴着小白面具的赤牛犊，额头还冒着一朵小火苗。',
    lines: {
      head: ['哞～', '面具不能摘哦', '额头的火苗烫不烫？'],
      belly: ['肚子暖烘烘的', '哞哈哈，痒', '吃饱了火才旺'],
      wing: ['耳朵一扇，火星就飞', '别捏耳朵'],
      tail: ['尾巴尖着着火呢，小心', '甩一甩就是一串火星'],
      pet: ['哞…好舒服', '面具后面在笑哦', '再摸摸'],
      eat: ['吧唧！', '烤一烤更香', '嗝——一口火气'],
      catch: ['顶回去！', '看我的角！', '再来！'],
      win: ['火势正旺！', '哞——赢啦！', '谁也灭不了我'],
      night: ['Zzz…（火鬃缩成小小一圈，面具还在笑）']
    },
    stageNotes: {
      baby: '戴着小白瓷面具的赤牛犊，眉描金、腮点红，额前一朵小火苗，角刚冒头。',
      adult: '赤红牛身配乌黑马蹄，白色笑面一张，颈背燃起火鬃，尾梢一团火。',
      ascend: '面具镶上金边、额嵌火玉，身后一圈火轮缓缓转动，蹄下踏着火焰。'
    },
    build
  };
})();
