/* 修蛇 · 凶水五害第三关（2026-12-15 宗主定）。水属巨蟒（巴蛇）：青黑鳞、浅色斑块，盘成几圈，大圆脑袋能吞象。
   幼崽是盘成一小团的小蛇；成年盘得更高、昂首吐信；化形从一圈水涡里升起，额生三枚水晶棘，周身绕着水带。
   与青龙、烛龙区分：无角无须无爪，扁圆的蟒头配大眼，身上是蟒纹不是龙鳞。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    dark: 0x14262a, deep: 0x1d3a3c, teal: 0x2f6a63, jade: 0x58a88f, pale: 0xa8dcc4, cream: [0xc9c08a, 0xf0e7b6, 0xfff8dc],
    iris: 0xffc93a, tongue: [0x8a1c34, 0xe0476a], mouth: [0x5a1a2a, 0xb04a5c], spot: [0x3a8a74, 0x86d6b8, 0xdcf7ea],
    water: [0x1d6fa0, 0x56c3e6, 0xd8f6ff], crystal: [0x2a7fa6, 0x8fe3f5, 0xf2fdff], glowLine: [0x2fbfa0, 0x9ff7dd, 0xf0fffa]
  };

  function build(K, stage) {
    const art = K.sculpt(stage, true), { R, baby, spirit, group, orb, blade, gaze, wing, jewel, glow, finish } = art;
    R.g.userData.modelId = 'xiushe';
    const yaw = -.38;
    const frame = group(R.body); frame.rotation.y = yaw;
    for (const o of [R.tail, R.hand]) frame.add(o);

    /* 盘身：从外圈底部的尾尖往里往上绕，最后一段竖起来成颈 */
    const P = baby ? { turns: 1.65, r0: .4, r1: .14, y0: .11, y1: .33, w: .125, neck: .3 }
      : spirit ? { turns: 2.35, r0: .6, r1: .2, y0: .16, y1: .62, w: .175, neck: .5 }
      : { turns: 2.15, r0: .56, r1: .2, y0: .15, y1: .55, w: .165, neck: .44 };
    const coil = group(frame), pts = [], n = Math.round(P.turns * 12);
    const a0 = Math.PI * .1;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = a0 + u * P.turns * Math.PI * 2;
      const r = P.r0 + (P.r1 - P.r0) * Math.pow(u, .9), y = P.y0 + (P.y1 - P.y0) * u;
      const w = P.w * (u < .25 ? .28 + .72 * Math.sin(u / .25 * Math.PI / 2) : 1 - .12 * (u - .25));
      pts.push([r * Math.cos(a), y, r * Math.sin(a), w]);
    }
    // 颈：从盘顶往中心、往上抬，再朝前
    const top = pts[n], tw = top[3];
    const neckPts = [[top[0] * .55, top[1] + P.neck * .3, top[2] * .55 + .04, tw * .96], [top[0] * .15, top[1] + P.neck * .7, .1, tw * .9], [0, top[1] + P.neck, .16, tw * .86]];
    const headAt = neckPts[2];
    // 尾尖单独成节，舞台摆尾时只摆这一小段
    const cut = Math.round(n * .12), tailBase = pts[cut];
    R.tail.position.set(tailBase[0], tailBase[1], tailBase[2]);
    const tailPts = pts.slice(0, cut + 1).reverse().map(([x, y, z, w], i, a) => [x - tailBase[0], y - tailBase[1] + (i === a.length - 1 ? .05 : 0), z - tailBase[2], i === a.length - 1 ? 0 : w]);
    blade(R.tail, 'tail', [C.dark, C.teal, C.dark, C.jade], tailPts, 1, false, 8);
    // 蟒纹：青黑底上交替一段浅色
    const body = pts.slice(cut).concat(neckPts), band = [];
    for (let i = 0; i < 26; i++) band.push(i % 3 === 1 ? C.teal : i % 3 === 2 ? C.deep : C.dark);
    band.push(C.teal, C.teal);
    blade(coil, 'belly', band, body, 1, false, 8);
    // 背上的浅色斑块（菱形蟒斑）
    for (let i = cut + 1; i < n; i += 2) {
      const [x, y, z, w] = pts[i];
      orb(coil, 'belly', C.spot, x, y + w * .74, z, w * .58, w * .3, w * .58, 2, 12);
    }
    // 颈下浅色腹鳞
    for (let j = 0; j < 4; j++) {
      const k = j / 3, p = [0, 1, 2].map(m => neckPts[0][m] + (headAt[m] - neckPts[0][m]) * k);
      orb(coil, 'belly', C.cream, p[0], p[1] - .02, p[2] + tw * .72, tw * .5, tw * .42, tw * .22, 2, 12);
    }

    /* 头：扁圆蟒头，眼睛又大又圆长在两侧偏上，嘴角微翘 */
    const hs = baby ? 1.25 : spirit ? 1.22 : 1.16;
    const neck = group(frame, headAt[0], headAt[1], headAt[2]); neck.add(R.head);
    const head = R.head; head.scale.setScalar(hs);
    orb(head, 'head', [C.teal, C.deep, C.dark], 0, .04, .1, .27, .17, .32, 8, 30);
    orb(head, 'head', [C.deep, C.teal], 0, .02, .3, .2, .12, .16, 8, 20);
    // 下颌：浅色，张嘴时下翻，嘴里有分叉的信子
    R.jaw.position.set(0, -.04, -.08);
    orb(R.jaw, 'head', C.cream, 0, -.05, .24, .22, .08, .27, 2, 22);
    orb(R.jaw, 'head', C.mouth, 0, -.005, .26, .17, .025, .2, 2, 14);
    const tongue = group(R.jaw, 0, -.01, .38);
    blade(tongue, 'head', C.tongue, [[0, 0, -.05, .022], [0, 0, .08, .02], [0, 0, .15, .016]], .4, false, 2);
    for (const s of [-1, 1]) blade(tongue, 'head', C.tongue, [[0, 0, .14, .014], [s * .03, .005, .2, .01], [s * .05, .01, .24, 0]], .4, false, 2);
    tongue.scale.setScalar(.001);
    R.mouth.position.set(0, -.05, .46);
    for (const s of [-1, 1]) {
      gaze(s, .17, .1, .26, baby ? .1 : .094, C.iris, .62, .05, baby ? 1.12 : 1.04);
      // 眼上方一片眉鳞
      blade(head, 'head', [C.dark, C.teal], [[s * .07, .17, .3, 0], [s * .16, .2, .26, .035], [s * .25, .17, .16, 0]], .6, false, 8);
      // 鼻孔
      orb(head, 'head', [0x06100f], s * .06, .07, .45, .016, .012, .012, 2, 8);
      // 微笑的嘴线
      blade(head, 'head', [0x0a1414], [[s * .03, -.03, .44, 0], [s * .12, -.035, .4, .008], [s * .2, -.02, .3, .007], [s * .24, .0, .22, 0]], .6, false, 2);
    }
    // 头顶斑纹：一个浅色箭头形
    blade(head, 'head', C.spot, [[0, .2, -.12, 0], [0, .215, .02, .05], [0, .19, .2, 0]], .35, false, 2);
    R.top.position.set(0, .3, .05);
    R.crest.position.set(0, .22, .05);

    /* 化形：额生三枚水晶棘，周身两道水带，脚下一圈水涡；颈侧一对水鳍随拍动开合 */
    let rings = null, swirl = null;
    if (spirit) {
      for (const [x, h, z] of [[0, .3, .02], [-.09, .22, -.06], [.09, .22, -.06]]) blade(head, 'head', C.crystal, [[x, .18, z, .045], [x * 1.3, .18 + h * .6, z - .06, .035], [x * 1.5, .18 + h, z - .12, 0]], .9, false, 8);
      jewel(head, 'head', 0, .2, .25, .035, 0x5fd8f0);
      for (const s of [-1, 1]) {
        const fin = wing(head, s, s * .22, .02, -.12);
        blade(fin, 'wing', C.water, [[0, 0, 0, .05], [s * .12, .08, -.08, .06], [s * .22, .1, -.2, .04], [s * .26, .06, -.3, 0]], .25, false, 8);
        blade(fin, 'wing', C.water, [[0, -.02, -.02, .04], [s * .1, -.06, -.12, .045], [s * .16, -.08, -.24, 0]], .25, false, 8);
      }
      // 盘身上亮起的水纹
      blade(coil, 'belly', C.glowLine, pts.slice(cut + 2, n - 1).map(([x, y, z, w], i) => [x * 1.005, y + w * .98, z * 1.005, i === 0 || i === n - cut - 4 ? 0 : .012]), .5, true);
      swirl = group(frame, 0, .02, 0);
      orb(swirl, 'belly', C.water, 0, 0, 0, P.r0 * 1.45, .04, P.r0 * 1.45, 8, 28);
      for (let k = 0; k < 3; k++) {
        const arm = [];
        for (let j = 0; j <= 10; j++) { const a = k * 2.09 + j * .32, r = P.r0 * (1.4 - j * .07); arm.push([r * Math.cos(a), .045, r * Math.sin(a), j === 0 || j === 10 ? 0 : .02]); }
        blade(swirl, 'belly', C.glowLine, arm, .4, true);
      }
      rings = group(frame, 0, P.y1 * .6, 0);
      for (let k = 0; k < 2; k++) {
        const strand = group(rings); strand.rotation.set(k ? .35 : -.3, k * Math.PI, 0);
        const path = [];
        for (let j = 0; j <= 16; j++) { const a = j * .36, r = P.r0 + .22; path.push([r * Math.cos(a), .25 * Math.sin(j * .4), r * Math.sin(a), .016 * Math.sin(j * Math.PI / 16)]); }
        blade(strand, 'tail', C.water, path, .7, true);
      }
      glow(swirl, 0x8fe8ff, .45, 0, .08, 0);
      K.fx(rings);
    }

    finish();

    const box = K.bounds(R.g), size = box.getSize(K.V());
    const target = baby ? 1.2 : spirit ? 1.9 : 1.62;
    const k = Math.min(target / size.y, (baby ? 1.9 : 2.6) / Math.max(size.x, size.z));
    R.g.scale.setScalar(k);
    frame.position.y = -box.min.y;
    const height = size.y * k;
    Object.assign(R, {
      centerY: P.y1 * .6 - box.min.y, lift: 0, hover: false, forwardYaw: yaw, walkYaw: yaw,
      footprint: baby ? .85 : 1.15, bouncy: baby ? .9 : .5, pitchK: baby ? 1.2 : 1, headDown: .16,
      modelHeight: height, frameY: height * .5, lookK: .7
    });

    /* 动作：待机时头颈画“S”轻摆、隔一会儿吐信；扑咬时颈向前探、张口吐信；施法时盘身起伏、水带加速；受击时缩颈；倒下后不动 */
    let strike = 0, power = 0, jolt = 0, slither = 0;
    const ease = (v, to, dt, r) => v + (to - v) * (1 - Math.exp(-dt * r));
    R.update = (t, dt = .016, state = {}) => {
      dt = Math.min(.08, Math.max(0, dt));
      const sleep = !!state.sleep, act = state.act;
      strike = ease(strike, act === 'lunge' || act === 'whiff' ? 1 : 0, dt, 11);
      power = ease(power, act === 'cast' || act === 'buff' || act === 'heal' || act === 'cheer' ? 1 : 0, dt, 7);
      jolt = ease(jolt, act === 'hurt' || act === 'dizzy' ? 1 : 0, dt, 14);
      slither = ease(slither, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6), dt, 8);
      const calm = sleep ? .15 : 1;
      neck.position.set(headAt[0] + .04 * Math.sin(t * 1.3) * calm, headAt[1] - jolt * .06 - (sleep ? P.neck * .35 : 0), headAt[2] + strike * .22 - jolt * .06);
      neck.rotation.set(strike * .25 - jolt * .2 + (sleep ? .35 : 0), .12 * Math.sin(t * 1.3 + .6) * calm, .06 * Math.sin(t * 1.7) * calm);
      // 每四秒吐一次信，扑咬和施法时一直吐着
      const flick = sleep ? 0 : Math.max(strike, power * .7, Math.max(0, Math.sin(t * 1.57)) ** 12);
      tongue.scale.setScalar(Math.max(.001, flick));
      tongue.rotation.x = .15 * Math.sin(t * 30) * flick;
      coil.rotation.y = .05 * Math.sin(t * 3) * slither;
      coil.scale.set(1 + .03 * power * Math.sin(t * 6), 1 - .05 * strike + .04 * power * Math.sin(t * 6), 1 + .03 * power * Math.sin(t * 6));
      R.tail.rotation.z = .15 * Math.sin(t * 2.6) * calm;
      if (rings) rings.rotation.y = t * (sleep ? .15 : .7 + power * 2);
      if (swirl) swirl.rotation.y = -t * (sleep ? .1 : .5 + power * 1.5);
    };
    return R;
  }

  LP.xiushe = {
    label: '修蛇', name: '巴巴', element: '水',
    voice: { pitch: 260, type: 'sine' },
    egg: { shell: 0x1d3a3c, spot: 0x6fb79c, glow: 0x8fe8ff },
    hatchLine: '嘶——小蛇从蛋里探出脑袋，先吐了吐信子。',
    lines: {
      head: ['嘶～', '脑袋是圆的，不扎手', '我盯着你呢'],
      belly: ['肚子能装下一头象', '嘶嘶…别戳', '盘着最舒服'],
      wing: ['那是水鳍，别揪'],
      tail: ['尾巴尖要轻轻摸', '别拽，我会松开一圈'],
      pet: ['嘶…好凉快', '顺着鳞片摸', '再缠你一圈'],
      eat: ['一口吞！', '嗝——整颗的', '不用嚼，直接咽'],
      catch: ['卷住了！', '缠住就不放', '再来！'],
      win: ['缠住了，跑不掉！', '水往低处流，我往高处爬', '吞天吞地！'],
      night: ['Zzz…（盘成一圈，把头搁在最上面）']
    },
    stageNotes: {
      baby: '盘成一小团的小蛇，青黑鳞上一圈圈浅色斑块，圆脑袋上一双大眼睛。',
      adult: '盘了两圈多的巨蟒，昂首吐信，背上一串菱形蟒斑，颈下是浅黄的腹鳞。',
      ascend: '从一圈水涡里盘升而起，额生三枚水晶棘，颈侧张开水鳍，周身绕着两道水带。'
    },
    build
  };
})();
