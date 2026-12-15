/* 大风 · 凶水五害第二关（2026-12-15 宗主定）。风属风暴巨鸷：钩喙猛禽，羽翼带青色旋风纹，尾羽卷成旋涡。
   幼崽是一团绒毛的雏鸷；成年半张双翼、冠羽后掠；化形御风悬空，脚下一圈风暴云，周身绕着两道旋风。
   与北冥鲲鹏（鱼身鸟翼）区分：两足钩爪、白脸灰冠、风车状尾羽。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    back: [0x2c3149, 0x434b6b, 0x5d688e], chest: [0xc9cfdc, 0xeef1f6, 0xffffff], face: [0xd6dbe6, 0xf4f6fa, 0xffffff],
    cap: [0x3a4160, 0x59648a, 0x7c88ad], wing: [0x262b42, 0x3f4867, 0x6b789f, 0xb9c4dc], cover: [0x2f3654, 0x4f5a80, 0x8592b6],
    tip: [0xdfe8f3, 0xffffff], beak: [0xb7781e, 0xf2b331, 0xffd873], talon: [0x1f1d26, 0x3a3644], leg: [0xc98f2a, 0xf0bd4c],
    iris: 0x4fe6c0, wind: [0x2fbf9a, 0x7ff5d4, 0xeafff8], bar: [0x9aa3bb, 0xb9c0d2], cloud: [0x4b5472, 0x8d97b5, 0xd9dfec]
  };

  function build(K, stage) {
    const art = K.sculpt(stage, true), { R, baby, spirit, group, orb, blade, tuft, gaze, wing, flight, jewel, wisp, glow, finish } = art;
    R.g.userData.modelId = 'dafeng';
    const yaw = -.5;
    const frame = group(R.body); frame.rotation.y = yaw;
    for (const o of [R.tail, R.hand]) frame.add(o);

    /* 躯干：直立的蛋形，背灰胸白 */
    const by = baby ? .42 : .62, bh = baby ? .3 : .4, bw = baby ? .32 : .36;
    orb(frame, 'belly', C.back, 0, by + .02, -.06, bw, bh, bw * .95, 1, 28);
    orb(frame, 'belly', C.chest, 0, by - .03, .07, bw * .86, bh * .88, bw * .78, 0, 24);
    // 胸前横斑
    if (!baby) for (let i = 0; i < 3; i++) {
      const y = by - .14 + i * .1, rr = bw * .78 * Math.sqrt(1 - ((y - by + .03) / (bh * .88)) ** 2);
      for (const s of [-1, 1]) blade(frame, 'belly', C.bar, [[s * rr * .15, y + .01, .07 + bw * .76, 0], [s * rr * .45, y - .015, .07 + bw * .7, .014], [s * rr * .75, y - .005, .07 + bw * .5, 0]], .4, false, 1);
    }
    // 绒毛腿与黄脚、钩爪
    const legs = [];
    for (const s of [-1, 1]) {
      const leg = group(frame, s * bw * .45, by - bh * .55, .02);
      orb(leg, 'belly', C.chest, 0, 0, 0, bw * .38, bh * .34, bw * .4, 0, 16);
      const foot = baby ? .2 : .26;
      blade(leg, 'belly', C.leg, [[0, -.02, .02, .055], [0, -foot * .6, .04, .045], [0, -foot + .03, .06, .04]], 1, false, 6);
      for (const [dx, dz, back] of [[-.05, .1, 0], [0, .12, 0], [.05, .1, 0], [0, -.07, 1]]) {
        const tip = [dx * 1.3, -foot + .005, .06 + dz * 1.25, 0];
        blade(leg, 'belly', [C.leg[1], C.leg[0], C.talon[0]], [[0, -foot + .04, .06, .032], [dx, -foot + .02, .06 + dz * .8, .022], tip], 1, false, back ? 2 : 6);
      }
      legs.push(leg);
    }
    R.hand.position.set(.2, by - .1, .25);

    /* 头：圆脸白羽，灰冠，凶凶的眉骨配大眼，金色钩喙 */
    const hy = baby ? .7 : 1.08, hs = baby ? 1.08 : 1;
    const neck = group(frame, 0, hy, .06); neck.add(R.head);
    const head = R.head; head.scale.setScalar(hs);
    orb(head, 'head', C.face, 0, .02, 0, .34, .32, .32, 0, 30);
    orb(head, 'head', C.cap, 0, .13, -.06, .335, .24, .31, 1, 24);
    for (const s of [-1, 1]) {
      gaze(s, .155, .06, .27, baby ? .105 : .09, C.iris, .48, .22, baby ? 1.08 : .96);
      // 眉骨：灰色压眉，向外上挑
      blade(head, 'head', C.cap, [[s * .05, .15, .3, 0], [s * .14, .175, .29, .035], [s * .25, .2, .22, .028], [s * .32, .24, .12, 0]], .7, false, 1);
      // 脸颊的风纹
      blade(head, 'head', C.wind, [[s * .24, -.06, .2, 0], [s * .29, -.02, .15, .014], [s * .3, .04, .08, .012], [s * .26, .05, .05, 0]], .4, true);
    }
    // 钩喙：上喙弯下来盖住下喙
    blade(head, 'head', C.beak, [[0, .06, .24, .085], [0, .055, .36, .075], [0, .01, .45, .052], [0, -.06, .48, .025], [0, -.1, .44, 0]], .95, false, 2);
    for (const s of [-1, 1]) orb(head, 'head', [0x5a3a10], s * .035, .04, .38, .012, .01, .02, 2, 8);
    R.jaw.position.set(0, -.04, .26);
    blade(R.jaw, 'head', [C.beak[0], C.beak[1]], [[0, 0, 0, .06], [0, -.015, .1, .04], [0, -.02, .16, 0]], .8, false, 2);
    R.mouth.position.set(0, -.06, .45);
    // 冠羽：三根后掠长羽，中间最长
    const crestLen = baby ? .55 : spirit ? 1.3 : 1;
    for (const i of [-1, 0, 1]) {
      const L = crestLen * (i ? .78 : 1);
      blade(head, 'head', [C.cap[1], C.cap[2], C.tip[0]], [[i * .06, .26, .0, .05], [i * .09, .36, -.12 * L, .05], [i * .12, .42, -.27 * L, .035], [i * .13, .44 - .02 * L, -.4 * L, 0]], .45, false, 1);
    }
    R.top.position.set(0, .48, 0);
    R.crest.position.set(0, .3, 0);

    /* 双翼：三排飞羽，翼面一枚青色旋风纹 */
    const span = baby ? .5 : spirit ? 1.08 : .84, bends = [];
    for (const s of [-1, 1]) {
      const root = wing(frame, s, s * bw * .82, by + bh * .38, -.04);
      root.rotation.y = -s * .35;
      const bend = group(root);
      bend.rotation.z = s * (baby ? -.15 : -.08);
      flight(bend, s, span, spirit ? [0x262b42, 0x56608a, 0xc8d3ea, 0xffffff, 0x7ff5d4] : C.wing, C.cover, C.tip, baby ? 5 : spirit ? 11 : 9);
      // 旋风纹：从翼根向外卷两圈
      const swirl = [], cx = s * .42 * span, cy = .02 * span;
      for (let j = 0; j <= 12; j++) {
        const a = j / 12 * Math.PI * 3.2, rr = .2 * span * (1 - j / 14);
        swirl.push([cx + s * rr * Math.cos(a), cy + rr * Math.sin(a) * .8, .07 + .01 * j / 12, j === 0 || j === 12 ? 0 : .016 * Math.max(.6, span)]);
      }
      if (!baby) blade(bend, 'wing', C.wind, swirl, .3, true);
      bends.push({ bend, s });
    }

    /* 尾羽：一圈羽片绕尾根拧成旋涡（风车状） */
    R.tail.position.set(0, by + bh * .1, -bw * .9);
    const vortex = group(R.tail);
    vortex.rotation.x = -.18;
    const n = baby ? 6 : spirit ? 9 : 8, tl = baby ? 1.1 : spirit ? 2 : 1.85;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const P = (r, da, z, w) => [Math.cos(a + da) * r * tl, Math.sin(a + da) * r * tl, z * tl, w * tl];
      blade(vortex, 'tail', i % 2 ? C.wing : [C.wing[0], C.wing[1], C.wing[2], C.tip[0]], [P(.03, 0, 0, .045), P(.14, .35, -.05, .06), P(.25, .95, -.08, .055), P(.31, 1.55, -.07, 0)], .3, false, 1);
    }
    if (!baby) blade(vortex, 'tail', C.wind, Array.from({ length: 11 }, (_, j) => {
      const a = j / 10 * Math.PI * 2.4, rr = .26 * tl * (1 - j / 13);
      return [rr * Math.cos(a), rr * Math.sin(a), -.075 * tl + .012, j === 0 || j === 10 ? 0 : .013];
    }), .3, true);

    /* 化形：风暴云托身，两道旋风绕身，胸前一枚风玉 */
    let gusts = null, cloud = null;
    if (spirit) {
      jewel(frame, 'belly', 0, by + .12, .07 + bw * .78, .05, 0x5ff0c8);
      cloud = group(frame, 0, by - bh - .28, 0);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2, r = .42 + .05 * (i % 2);
        orb(cloud, 'belly', C.cloud, Math.cos(a) * r, .02 * (i % 3), Math.sin(a) * r, .17, .11, .15, 0, 14);
      }
      orb(cloud, 'belly', C.cloud, 0, .03, 0, .36, .1, .36, 0, 18);
      gusts = group(frame, 0, by, 0);
      for (let k = 0; k < 2; k++) {
        const strand = group(gusts); strand.rotation.y = k * Math.PI;
        const path = [];
        for (let j = 0; j <= 18; j++) { const a = j * .3, r = .62 + j * .012; path.push([r * Math.cos(a), -.45 + j * .05, r * Math.sin(a), .013 * Math.sin(j * Math.PI / 18)]); }
        blade(strand, 'tail', C.wind, path, .6, true);
      }
      glow(cloud, 0x9fffe3, .5, 0, .1, 0);
      K.fx(gusts);
    }

    finish();

    const box = K.bounds(R.g), size = box.getSize(K.V());
    const target = baby ? 1.25 : spirit ? 2.05 : 1.72;
    const k = Math.min(target / size.y, (baby ? 1.9 : spirit ? 3.7 : 2.8) / Math.max(size.x, size.z));
    R.g.scale.setScalar(k);
    frame.position.y = -box.min.y;
    const height = size.y * k;
    Object.assign(R, {
      centerY: by - box.min.y, lift: spirit ? .18 : 0, hover: spirit, forwardYaw: yaw, walkYaw: yaw,
      footprint: baby ? .75 : 1, bouncy: baby ? 1.35 : 1, pitchK: baby ? 1.2 : 1, headDown: .2,
      modelHeight: height, frameY: height * .52, lookK: .8
    });

    /* 动作：扑击时探颈、亮爪、翼羽张开；施法时旋风加速；受击时冠羽乱抖；睡着时缩颈 */
    let strike = 0, power = 0, jolt = 0, gait = 0, cycle = 0;
    const ease = (v, to, dt, r) => v + (to - v) * (1 - Math.exp(-dt * r));
    R.update = (t, dt = .016, state = {}) => {
      dt = Math.min(.08, Math.max(0, dt));
      const sleep = !!state.sleep, act = state.act;
      strike = ease(strike, act === 'lunge' || act === 'whiff' ? 1 : 0, dt, 10);
      power = ease(power, act === 'cast' || act === 'buff' || act === 'heal' || act === 'cheer' || act === 'flap' ? 1 : 0, dt, 7);
      jolt = ease(jolt, act === 'hurt' || act === 'dizzy' ? 1 : 0, dt, 14);
      gait = ease(gait, sleep ? 0 : Math.min(1, (state.walkSpeed || 0) * 1.6), dt, 9);
      cycle += dt * (4 + gait * 7);
      legs.forEach((leg, i) => { leg.rotation.x = gait * .45 * Math.sin(cycle + i * Math.PI) - strike * .6; });
      neck.rotation.x = strike * .28 - jolt * .2 + (sleep ? .25 : 0);
      neck.position.z = .06 + strike * .06 - (sleep ? .04 : 0);
      bends.forEach(({ bend, s }) => { bend.rotation.y = s * (strike * .35 + power * .2) + s * .03 * Math.sin(t * 2.2); });
      vortex.rotation.z = t * (sleep ? .2 : 1.1 + power * 3);
      if (gusts) { gusts.rotation.y = t * (sleep ? .2 : .8 + power * 2.5); gusts.scale.setScalar(1 + .08 * power); }
      if (cloud) cloud.rotation.y = -t * .25;
    };
    return R;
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
      night: ['Zzz…（把头埋进翅膀里，尾巴小风车慢慢停下）']
    },
    stageNotes: {
      baby: '一团灰白绒毛的雏鸷，小小钩喙，翅膀还短，尾巴卷成小小的风车。',
      adult: '白脸灰冠的猛禽，冠羽后掠，半张的双翼各有一枚青色旋风纹，尾羽拧成旋涡。',
      ascend: '御风悬空，脚下一圈风暴云，周身绕着两道旋风，胸前嵌风玉，翼尖羽白如雪。'
    },
    build
  };
})();
