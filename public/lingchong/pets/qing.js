/* 青羽灵雀 — reference pet. See pets/CONTRACT.md for what build() must return. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = { body: 0x58b0a1, belly: 0xeef6f0, wing: 0x2f7f74, crest: 0x2f7f74, tail: 0x2e6b8c, tail2: 0x58a6c9, beak: 0xf2c14e, feet: 0xe08a3a, glow: 0x9fe8d6, shell: 0xfbf6ea, speck: 0xc9a77a };

  function eyesOn(K, head, pos, size) {
    const { THREE, basic, INK } = K, eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.32 * s;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075 * size, 16, 12), basic(INK)); ball.scale.set(1, 1.18, 0.55); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.024 * size, 10, 8), basic(0xffffff)); hl.position.set(0.022 * size, 0.035 * size, 0.04 * size); e.add(hl);
      if (size > 1.2) { const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012 * size, 8, 6), basic(0xffffff)); hl2.position.set(-0.02 * size, -0.03 * size, 0.04 * size); e.add(hl2); }
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), basic(0xff8a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.6 * s; head.add(b); out.push(b);
    }
    return out;
  }
  function beakOn(K, head, pos, k) {
    const { THREE, part, shade } = K;
    const beak = new THREE.Group(); beak.position.set(pos[0], pos[1], pos[2]); head.add(beak);
    const bt = part(new THREE.ConeGeometry(0.085 * k, 0.2 * k, 14), C.beak, { part: 'head', ow: 1.12 }); bt.rotation.x = Math.PI / 2; bt.scale.set(1, 1, 0.75); bt.position.set(0, 0.015 * k, 0.09 * k); beak.add(bt);
    const jaw = new THREE.Group(); beak.add(jaw);
    const bb = part(new THREE.ConeGeometry(0.065 * k, 0.15 * k, 12), shade(C.beak, 0.85), { part: 'head', ow: 1.12 }); bb.rotation.x = Math.PI / 2; bb.scale.set(1, 1, 0.6); bb.position.set(0, -0.025 * k, 0.07 * k); jaw.add(bb);
    const mouth = new THREE.Object3D(); mouth.position.set(pos[0], pos[1], pos[2] + 0.14 * k); head.add(mouth);
    return { jaw, mouth };
  }
  function feetOn(K, body, x, z, k) {
    const { THREE, part } = K;
    for (const s of [-1, 1]) { const ft = part(new THREE.SphereGeometry(0.1 * k, 12, 8), C.feet, { ow: 1.14 }); ft.scale.set(1, 0.45, 1.5); ft.position.set(x * s, 0.04, z); body.add(ft); }
  }

  /* ---------- 幼崽: a round, pale chick still wearing half its eggshell ---------- */
  function buildBaby(K) {
    const { THREE, part, mix } = K;
    const soft = c => mix(c, 0xffffff, 0.3);
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const ball = part(new THREE.SphereGeometry(0.6, 28, 20), soft(C.body), { part: 'belly' }); ball.scale.set(1.06, 0.98, 1.02); ball.position.y = 0.6; body.add(ball);
    const belly = part(new THREE.SphereGeometry(0.42, 20, 14), C.belly, { part: 'belly', outline: false }); belly.scale.set(0.92, 0.75, 0.5); belly.position.set(0, 0.42, 0.42); body.add(belly);
    feetOn(K, body, 0.24, 0.26, 1.25);
    const head = new THREE.Group(); head.position.set(0, 0.7, 0.03); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.46, 28, 20), soft(C.body), { part: 'head' }); skull.position.y = 0.2; head.add(skull);
    const eyes = eyesOn(K, head, [0.17, 0.24, 0.43], 1.45);
    const blush = blushOn(K, head, [0.3, 0.1, 0.33], 0.095);
    const { jaw, mouth } = beakOn(K, head, [0, 0.13, 0.43], 0.85);
    /* eggshell cap with a zig-zag rim and a few speckles */
    const crest = new THREE.Group(); crest.position.set(0.04, 0.5, -0.02); crest.rotation.z = -0.28; head.add(crest);
    const cap = part(new THREE.SphereGeometry(0.3, 22, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), C.shell, { part: 'head', ow: 1.06, mat: { side: THREE.DoubleSide } }); crest.add(cap);
    const rimR = 0.3 * Math.sin(Math.PI * 0.45), rimY = 0.3 * Math.cos(Math.PI * 0.45);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, geo = new THREE.ConeGeometry(0.05, 0.09, 4); geo.rotateX(Math.PI); geo.translate(0, -0.045, 0);
      const t = part(geo, C.shell, { part: 'head', ow: 1.12 }); t.position.set(Math.cos(a) * rimR, rimY + 0.005, Math.sin(a) * rimR); t.rotation.y = -a; crest.add(t);
    }
    [[0.5, 0.6], [1.9, 0.35], [3.4, 0.55], [4.8, 0.3]].forEach(([a, th]) => {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), K.basic(C.speck));
      sp.position.set(Math.cos(a) * Math.sin(th) * 0.3, Math.cos(th) * 0.3, Math.sin(a) * Math.sin(th) * 0.3); sp.scale.set(1, 1, 0.4); sp.lookAt(0, 0, 0); crest.add(sp);
    });
    const tuft = new THREE.Group(); tuft.position.set(-0.1, 0.62, 0.1); head.add(tuft);
    for (let i = 0; i < 2; i++) { const geo = new THREE.ConeGeometry(0.03, 0.14, 6); geo.translate(0, 0.07, 0); const f = part(geo, soft(C.crest), { part: 'head', ow: 1.2 }); f.rotation.z = 0.5 - i * 0.6; tuft.add(f); }
    /* wing nubs */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.6 * s, 0.66, 0.02); w.userData.s = s; body.add(w);
      const m = part(new THREE.SphereGeometry(0.3, 16, 12), soft(C.wing), { part: 'wing' }); m.scale.set(0.28, 0.48, 0.55); m.position.set(0.03 * s, -0.1, 0); m.rotation.z = 0.35 * s; w.add(m);
      wings.push(w);
    }
    /* one stubby tail tuft */
    const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.6); body.add(tail);
    for (let i = 0; i < 2; i++) { const geo = new THREE.ConeGeometry(0.07, 0.2, 8); geo.translate(0, 0.1, 0); const f = part(geo, soft(C.tail), { part: 'tail', ow: 1.14 }); f.scale.set(1, 1, 0.5); f.rotation.order = 'YXZ'; f.rotation.x = -0.9; f.rotation.y = (i - 0.5) * 0.5; tail.add(f); }
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.1, 0.2); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest: tuft, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.4 };
  }

  /* ---------- 成年 / 化形 ---------- */
  function buildGrown(K, stage) {
    const { THREE, part, basic, vgrad, mix, plume, V } = K;
    const spirit = stage === 'ascend';
    const P = spirit ? { scale: 1.02, head: 0.9, wing: 1.3, tailN: 5, crestN: 3, lift: 0.34 } : { scale: 1, head: 1, wing: 1, tailN: 5, tailL: 0.58, crestN: 3, lift: 0 };
    const glowMat = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.22 } : null;
    const g = new THREE.Group(); g.scale.setScalar(P.scale);
    const body = new THREE.Group(); g.add(body);
    const torso = spirit
      ? part(vgrad(new THREE.SphereGeometry(0.62, 28, 20), mix(C.body, C.glow, 0.55), C.body, -0.6, 0.5), 0xffffff, { part: 'belly', mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } })
      : part(new THREE.SphereGeometry(0.62, 28, 20), C.body, { part: 'belly' });
    if (spirit) torso.scale.set(0.86, 1.04, 0.92); else torso.scale.set(1, 0.92, 1.04);
    torso.position.y = 0.62; body.add(torso);
    const belly = part(new THREE.SphereGeometry(0.5, 24, 16), C.belly, { part: 'belly', outline: false }); belly.scale.set(0.84, 0.78, 0.6); belly.position.set(0, 0.55, 0.38); body.add(belly);
    for (const s of [-1, 1]) {
      const ft = part(new THREE.SphereGeometry(0.1, 12, 8), C.feet, { ow: 1.14 }); ft.scale.set(1, 0.45, 1.5); ft.position.set(0.22 * s, 0.04, 0.22);
      if (spirit) { ft.position.set(0.14 * s, 0.1, -0.05); ft.rotation.x = 0.9; }
      body.add(ft);
    }
    const head = new THREE.Group(); head.position.set(0, 1.08, 0.06); head.scale.setScalar(P.head); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.44, 28, 20), C.body, { part: 'head' }); skull.position.y = 0.16; head.add(skull);
    const eyes = eyesOn(K, head, [0.17, 0.22, 0.41], 1);
    const blush = blushOn(K, head, [0.28, 0.1, 0.34], 0.07);
    const { jaw, mouth } = beakOn(K, head, [0, 0.11, 0.42], 1);
    const crest = new THREE.Group(); crest.position.set(0, 0.56, -0.02); head.add(crest);
    for (let i = 0; i < P.crestN; i++) {
      const k = i - (P.crestN - 1) / 2;
      if (spirit) { crest.add(plume([V(0, -0.05, 0.04), V(k * 0.05, 0.16, -0.08), V(k * 0.11, 0.3, -0.3), V(k * 0.18, 0.32, -0.56)], 0.024, k ? C.crest : C.tail2, 'head', C.glow, glowMat, 0.045)); continue; }
      const L = 0.32 - Math.abs(k) * 0.05, geo = new THREE.ConeGeometry(0.045, L, 10); geo.translate(0, L / 2, 0);
      const f = part(geo, C.crest, { part: 'head', ow: 1.15 }); f.rotation.order = 'YXZ'; f.rotation.x = -0.4; f.rotation.z = k * 0.35; f.position.z = -Math.abs(k) * 0.03; crest.add(f);
    }
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.56 * s, 0.84, -0.02); w.userData.s = s; body.add(w);
      const m = spirit
        ? part(vgrad(new THREE.SphereGeometry(0.3, 20, 14), C.glow, C.wing, -0.3, 0.15), 0xffffff, { part: 'wing', mat: { vertexColors: true } })
        : part(new THREE.SphereGeometry(0.3, 20, 14), C.wing, { part: 'wing' });
      m.scale.set(0.32, 0.95 * P.wing, 0.85 * P.wing); m.position.set(0.04 * s, -0.2 * P.wing, -0.04); m.rotation.z = 0.18 * s; w.add(m);
      if (spirit) for (let j = 0; j < 4; j++) {
        const L = 0.62 - j * 0.1, geo = new THREE.ConeGeometry(0.06, L, 8); geo.rotateX(Math.PI); geo.translate(0, -L / 2, 0);
        const f = part(geo, j % 2 ? C.glow : C.tail2, { part: 'wing', ow: 1.12, mat: glowMat });
        f.scale.set(0.4, 1, 1); f.position.set(0.05 * s, -0.4, 0.04 - j * 0.1); f.rotation.x = 0.25 + j * 0.28; f.rotation.z = 0.3 * s; w.add(f);
      }
      wings.push(w);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.55); body.add(tail);
    for (let i = 0; i < P.tailN; i++) {
      const k = i - (P.tailN - 1) / 2, a = Math.abs(k);
      if (spirit) { const h = 1 - a * 0.14; tail.add(plume([V(0, 0, 0), V(k * 0.08, 0.3 * h, -0.42), V(k * 0.3, 0.9 * h, -0.8), V(k * 0.52, 1.3 * h, -1.0), V(k * 0.7, 1.4 * h, -1.12)], 0.04, i % 2 ? C.tail2 : C.tail, 'tail', C.glow, glowMat, 0.09)); continue; }
      const L = P.tailL * (1 - a * 0.1), geo = new THREE.ConeGeometry(0.08, L, 10); geo.translate(0, L / 2, 0);
      const f = part(geo, i % 2 ? C.tail2 : C.tail, { part: 'tail', ow: 1.12 });
      f.scale.set(1, 1, 0.45); f.rotation.order = 'YXZ'; f.rotation.x = -1.05; f.rotation.y = k * 0.28; tail.add(f);
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.78, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.14, -0.2, 0.22); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    let update = null;
    if (spirit) {
      const aura = new THREE.Group(); aura.position.y = 0.7; g.add(aura);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.02, 8, 72), basic(C.glow, { transparent: true, opacity: 0.85 })); ring.rotation.x = Math.PI / 2; aura.add(ring);
      const motes = [];
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), basic(C.glow)); aura.add(f); motes.push(f); }
      const halo = new THREE.Group(); halo.position.set(0, 0.22, -0.34); head.add(halo);
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.56, 0.62, 56), basic(C.glow, { transparent: true, opacity: 0.8, side: THREE.DoubleSide })));
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.72, 0.735, 56), basic(C.glow, { transparent: true, opacity: 0.6, side: THREE.DoubleSide })));
      for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), basic(C.glow)); const a = i / 8 * Math.PI * 2; d.position.set(Math.cos(a) * 0.73, Math.sin(a) * 0.73, 0); halo.add(d); }
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), basic(0xd2412f)); mark.scale.set(0.8, 1.5, 0.4); mark.position.set(0, 0.4, 0.39); mark.rotation.x = -0.4; head.add(mark);
      update = now => {
        ring.rotation.z = now * 0.6; halo.rotation.z = now * 0.35;
        motes.forEach((f, i) => { const a = now * 0.9 + i * 1.047; f.position.set(Math.cos(a) * 1.05, Math.sin(now * 2 + i) * 0.25 + 0.2, Math.sin(a) * 1.05); f.rotation.y = now * 2; });
      };
    }
    return { g, body, centerY: 0.62, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: P.lift, hover: spirit, pitchK: spirit ? 0.92 : 1, footprint: P.scale * (spirit ? 0.8 : 1), bouncy: 1, update };
  }

  LP.qing = {
    label: '青羽灵雀', name: '小青', element: '风',
    voice: { pitch: 1900, type: 'sine' },
    egg: { shell: 0x6fbcae, spot: 0x2f7f74, glow: 0x9fe8d6 },
    hatchLine: '啾！你好呀，主人！',
    lines: {},
    stageNotes: { baby: '圆滚滚的雏鸟，头顶还扣着半个蛋壳，翅膀只是两个小肉团。', adult: '标准的小鸟：冠羽、扇形尾羽，站在石台上。', ascend: '离地悬浮，凤尾长羽带眼斑，翅膀展开、羽色渐变发光，额上朱砂印，身后光轮。' },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : buildGrown(K, stage); }
  };
})();
