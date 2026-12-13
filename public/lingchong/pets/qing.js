/* 青羽灵雀 — reference pet: a round, fluffy wind-sparrow. See pets/CONTRACT.md for what build() must return.
   Wind motifs: curling 风纹 crest feathers, leaf-shaped feathers, tail streamers that end in wind curls. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* main teal, pale belly, deep teal accent, wind cyan for curls/tips (+ beak/feet, glow for the spirit form) */
  const C = { body: 0x5cbfae, belly: 0xf0f9f3, deep: 0x2f8478, wind: 0x7fd8dc, beak: 0xf2c14e, feet: 0xe8964a, glow: 0xa6f0e2, shell: 0xfff1c8, speck: 0xb8925e, iris: 0x2f9a8a };

  /* ---------- small shared pieces ---------- */
  function eyesOn(K, head, pos, size) {
    const { THREE, basic, INK, vgrad, mix } = K, eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.32 * s;
      /* teal iris (lighter towards the bottom) ringing a big ink pupil */
      const r = 0.075 * size, iris = new THREE.Mesh(vgrad(new THREE.SphereGeometry(r, 20, 14), mix(C.iris, 0xd8fff4, 0.55), C.iris, -r, r * 0.2), basic(0xffffff, { vertexColors: true }));
      iris.scale.set(1, 1.18, 0.55); e.add(iris);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 0.76, 16, 12), basic(INK)); ball.scale.set(1, 1.18, 0.55); ball.position.set(0, 0.012 * size, 0.012 * size); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.026 * size, 8, 6), basic(0xffffff)); hl.position.set(0.022 * size, 0.036 * size, 0.04 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012 * size, 6, 4), basic(0xffffff)); hl2.position.set(-0.022 * size, -0.032 * size, 0.04 * size); e.add(hl2);
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), basic(0xff8a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.6 * s; head.add(b); out.push(b);
    }
    return out;
  }
  function beakOn(K, head, pos, k) {
    const { THREE, part, shade } = K;
    const beak = new THREE.Group(); beak.position.set(pos[0], pos[1], pos[2]); head.add(beak);
    const bt = part(new THREE.ConeGeometry(0.08 * k, 0.17 * k, 10), C.beak, { part: 'head', ow: 1.12 }); bt.rotation.x = Math.PI / 2 + 0.28; bt.scale.set(1, 1, 0.75); bt.position.set(0, 0.008 * k, 0.075 * k); beak.add(bt);
    const jaw = new THREE.Group(); beak.add(jaw);
    const bb = part(new THREE.ConeGeometry(0.06 * k, 0.13 * k, 8), shade(C.beak, 0.85), { part: 'head', ow: 1.12 }); bb.rotation.x = Math.PI / 2; bb.scale.set(1, 1, 0.6); bb.position.set(0, -0.025 * k, 0.06 * k); jaw.add(bb);
    const mouth = new THREE.Object3D(); mouth.position.set(pos[0], pos[1], pos[2] + 0.14 * k); head.add(mouth);
    return { jaw, mouth };
  }
  function foot(K, k) {
    const ft = K.part(new K.THREE.SphereGeometry(0.1 * k, 8, 6), C.feet, { ow: 1.14 }); ft.scale.set(1, 0.45, 1.5); return ft;
  }
  /* leaf-shaped feather: round base, pointed tip, gently bent backwards. Centred geometry (so the ink outline fits) on a pivot
     group whose origin is the feather's base; it grows along the pivot's +y. hw = half width, hl = half length, ht = half thickness. */
  function leaf(K, hw, hl, ht, bend, color, partName, o) {
    o = o || {};
    const { THREE, part } = K, geo = new THREE.SphereGeometry(1, o.ws || 10, o.hs || 7), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), f = y > 0 ? Math.sqrt(1 - y) : 1;
      p.setXYZ(i, p.getX(i) * f * hw, y * hl, p.getZ(i) * f * ht + bend * hl * (y + 1) * (y + 1) / 4);
    }
    geo.computeVertexNormals();
    const piv = new THREE.Group(), m = part(geo, color, { part: partName, ow: o.ow || 1.08, mat: o.mat, outline: o.outline });
    m.position.y = hl; piv.add(m); return piv;
  }
  /* tapered tube along a curve with its own slightly thicker ink tube; optional colour gradient base→tip */
  function taper(K, curve, r, rFn, color, partName, o) {
    o = o || {};
    const { THREE, toon, outlineMat, noRay } = K, seg = o.seg || 16, rad = o.rad || 4;
    const make = (extra, c2) => {
      const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false), pos = geo.attributes.position, nor = geo.attributes.normal, c = new THREE.Vector3();
      const col = c2 !== undefined ? new Float32Array(pos.count * 3) : null, ca = new THREE.Color(color), cb = new THREE.Color(c2), tc = new THREE.Color();
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, k = r * rFn(t) + extra; curve.getPointAt(t, c); tc.copy(ca).lerp(cb, t * t);
        for (let j = 0; j <= rad; j++) {
          const id = i * (rad + 1) + j; pos.setXYZ(id, c.x + nor.getX(id) * k, c.y + nor.getY(id) * k, c.z + nor.getZ(id) * k);
          if (col) { col[id * 3] = tc.r; col[id * 3 + 1] = tc.g; col[id * 3 + 2] = tc.b; }
        }
      }
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const grad = o.c2 !== undefined;
    const mat = o.basic ? K.basic(grad ? 0xffffff : color, Object.assign({ vertexColors: grad }, o.mat || {})) : toon(grad ? 0xffffff : color, Object.assign({ vertexColors: grad }, o.mat || {}));
    const m = new THREE.Mesh(make(0, o.c2), mat);
    if (partName) m.userData.part = partName;
    if (o.outline !== false) { const ol = new THREE.Mesh(make(o.ow || 0.012), outlineMat); ol.raycast = noRay; m.add(ol); }
    return m;
  }
  /* a wind curl (风纹): a stem that bends ever tighter into a spiral. Drawn in the plane spanned by W (start direction) and U (the
     side it curls towards), starting at `at`. turn = total turning angle, p > 1 keeps the stem straight and the curl at the end. */
  function curlCurve(K, at, W, U, L, turn, p) {
    const pts = [], n = 40; let x = 0, y = 0;
    pts.push(at.clone());
    for (let i = 1; i <= n; i++) {
      const s = i / n, th = turn * Math.pow(s, p); x += Math.sin(th) * L / n; y += Math.cos(th) * L / n;
      if (i % 4 === 0) pts.push(at.clone().addScaledVector(U, x).addScaledVector(W, y));
    }
    return new K.THREE.CatmullRomCurve3(pts);
  }
  const tipTaper = t => 1 - 0.75 * Math.pow(t, 1.3);
  /* smooth belly oval: a thin cap cut from the host sphere itself (so it hugs the body exactly and sits just proud of it, no jagged
     intersection line), stretched into an oval, with a slightly larger half-tone rim underneath for a soft edge. */
  function bellyCap(K, host, r, dir, ang, sx, sz, color, rim, mat) {
    const { THREE, toon, V } = K, q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), v = new THREE.Vector3();
    [[ang * 1.12, 1.008, rim], [ang, 1.016, color]].forEach(([a, k, c]) => {
      const geo = new THREE.SphereGeometry(1, 48, 6, 0, Math.PI * 2, 0, a), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * sx, p.getY(i), p.getZ(i) * sz).normalize().multiplyScalar(r * k).applyQuaternion(q); p.setXYZ(i, v.x, v.y, v.z); }
      geo.computeVertexNormals(); host.add(new THREE.Mesh(geo, toon(c, mat)));
    });
  }

  /* ---------- 幼崽: a round, pale chick still wearing half its eggshell, one wind-curl 呆毛 springing out under it ---------- */
  function buildBaby(K) {
    const { THREE, part, mix, basic, V } = K;
    const soft = c => mix(c, 0xffffff, 0.3);
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const ball = part(new THREE.SphereGeometry(0.6, 36, 26), soft(C.body), { part: 'belly' }); ball.scale.set(1.06, 0.92, 1.02); ball.position.y = 0.57; body.add(ball);
    bellyCap(K, ball, 0.6, V(0, -0.42, 0.9), 0.62, 1.25, 0.95, C.belly, mix(C.belly, soft(C.body), 0.5));
    const fill = part(new THREE.SphereGeometry(0.5, 24, 16), soft(C.body), { part: 'belly' }); fill.scale.set(0.84, 0.62, 0.85); fill.position.y = 0.88; body.add(fill);
    for (const s of [-1, 1]) { const ft = foot(K, 1.25); ft.position.set(0.24 * s, 0.04, 0.26); body.add(ft); }
    const head = new THREE.Group(); head.position.set(0, 0.74, 0.03); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.46, 36, 26), soft(C.body), { part: 'head' }); skull.position.y = 0.2; head.add(skull);
    /* pale cheeks and throat that run into the belly: a colour break between head and body */
    bellyCap(K, skull, 0.46, V(0, -0.4, 0.92), 0.72, 1.5, 1.0, C.belly, mix(C.belly, soft(C.body), 0.5));
    const eyes = eyesOn(K, head, [0.17, 0.233, 0.43], 1.55);
    const blush = blushOn(K, head, [0.3, 0.09, 0.34], 0.095);
    const { jaw, mouth } = beakOn(K, head, [0, 0.131, 0.455], 1.35);
    /* eggshell cap: one half-sphere whose rim is pushed into zig-zag teeth, plus three speckles */
    const shell = new THREE.Group(); shell.position.set(0.05, 0.47, -0.04); shell.rotation.set(-0.12, 0, -0.3); head.add(shell);
    const capGeo = new THREE.SphereGeometry(0.31, 16, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), cp = capGeo.attributes.position;
    for (let ix = 0; ix <= 16; ix++) { const id = 5 * 17 + ix; if (ix % 2 === 0) cp.setY(id, cp.getY(id) - 0.08); }
    capGeo.computeVertexNormals();
    shell.add(part(capGeo, C.shell, { part: 'head', ow: 1.06, mat: { side: THREE.DoubleSide } }));
    [[0.5, 0.6], [2.2, 0.4], [4.4, 0.55]].forEach(([a, th]) => {
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), basic(C.speck));
      sp.position.set(Math.cos(a) * Math.sin(th) * 0.305, Math.cos(th) * 0.305, Math.sin(a) * Math.sin(th) * 0.305); sp.scale.set(1, 1, 0.4); sp.lookAt(0, 0, 0); shell.add(sp);
    });
    /* the crest: a single springy wind curl poking out from under the shell's front rim */
    const crest = new THREE.Group(); crest.position.set(-0.04, 0.74, 0.0); head.add(crest);
    crest.add(taper(K, curlCurve(K, V(0, -0.08, 0), V(-0.2, 1, 0.1).normalize(), V(-1, 0, 0.2).normalize(), 0.52, Math.PI * 1.75, 2.4), 0.055, tipTaper, soft(C.deep), 'head', { c2: C.wind, seg: 18, rad: 5 }));
    /* wing nubs: little leaf feathers */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.6 * s, 0.72, 0.02); w.userData.s = s; body.add(w);
      const sp = new THREE.Group(); sp.rotation.z = 0.42 * s; w.add(sp);
      const f = leaf(K, 0.17, 0.27, 0.06, -0.2, soft(C.deep), 'wing', { ws: 14, hs: 10 }); f.rotation.set(Math.PI + 0.3, s * Math.PI / 2, 0); f.position.set(0.0 * s, 0.06, 0.02); sp.add(f);
      const f2 = leaf(K, 0.1, 0.24, 0.03, -0.15, soft(C.wind), 'wing', { ws: 10, hs: 7, ow: 1.1 }); f2.rotation.set(Math.PI + 0.7, s * Math.PI / 2, 0); f2.position.set(-0.01 * s, 0.02, -0.06); sp.add(f2);
      wings.push(w);
    }
    /* stubby tail: two tiny leaves */
    const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.56); body.add(tail);
    [-1, 1].forEach((k, i) => {
      const f = leaf(K, 0.07, 0.13, 0.03, 0.2, i ? soft(C.wind) : soft(C.deep), 'tail', { ws: 8, hs: 6, ow: 1.12 });
      f.rotation.order = 'YXZ'; f.rotation.x = -1.0; f.rotation.y = k * 0.3; f.rotation.z = -k * 0.25; tail.add(f);
    });
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.1, 0.2); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.4 };
  }

  /* ---------- 成年 / 化形 ---------- */
  function buildGrown(K, stage) {
    const { THREE, part, basic, vgrad, mix, V } = K;
    const spirit = stage === 'ascend';
    const P = spirit ? { scale: 1.08, head: 0.95, wing: 1.25, lift: 0.34 } : { scale: 1, head: 1, wing: 1, lift: 0 };
    const glowMat = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.22 } : undefined;
    const g = new THREE.Group(); g.scale.setScalar(P.scale);
    const body = new THREE.Group(); g.add(body);
    const torso = spirit
      ? part(vgrad(new THREE.SphereGeometry(0.62, 36, 26), mix(C.body, C.glow, 0.55), C.body, -0.6, 0.5), 0xffffff, { part: 'belly', mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } })
      : part(new THREE.SphereGeometry(0.62, 36, 26), C.body, { part: 'belly' });
    if (spirit) torso.scale.set(0.88, 1.02, 0.92); else torso.scale.set(1, 0.94, 1.04);
    torso.position.y = 0.62; body.add(torso);
    bellyCap(K, torso, 0.62, V(0, -0.25, 0.97), 0.62, 1.2, 1.0, C.belly, mix(C.belly, C.body, 0.5), glowMat);
    const fill = spirit
      ? part(new THREE.SphereGeometry(0.5, 24, 16), C.body, { part: 'belly', mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } })
      : part(new THREE.SphereGeometry(0.5, 24, 16), C.body, { part: 'belly' });
    fill.scale.set((spirit ? 0.86 : 0.98) * 0.85, 0.62, 0.8); fill.position.set(0, 1.04, 0.03); body.add(fill);
    for (const s of [-1, 1]) {
      const ft = foot(K, 1); ft.position.set(0.22 * s, 0.04, 0.22);
      if (spirit) { ft.position.set(0.14 * s, 0.1, -0.05); ft.rotation.x = 0.9; }
      body.add(ft);
    }
    const head = new THREE.Group(); head.position.set(0, 1.0, 0.06); head.scale.setScalar(P.head); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.46, 36, 26), C.body, { part: 'head' }); skull.position.y = 0.17; head.add(skull);
    /* sparrow colouring: a deep-teal cap from the crown down to just above the eyes, pale cheeks and throat flowing into the belly */
    bellyCap(K, skull, 0.46, V(0, 1, -0.55), 0.92, 1.1, 1.0, C.deep, mix(C.deep, C.body, 0.5), glowMat);
    bellyCap(K, skull, 0.46, V(0, -0.42, 0.9), 0.74, 1.55, 1.0, C.belly, mix(C.belly, C.body, 0.5), glowMat);
    const eyes = eyesOn(K, head, [0.17, 0.18, 0.41], spirit ? 1.42 : 1.4);
    const blush = blushOn(K, head, [0.28, 0.05, 0.34], 0.07);
    const { jaw, mouth } = beakOn(K, head, [0, 0.07, 0.43], 1.55);
    /* crest: three 风纹 curls — the centre one tall and curling back, the side ones curling outward */
    const crest = new THREE.Group(); crest.position.set(0, 0.58, 0.04); head.add(crest);
    const cs = spirit ? 1.35 : 1;
    crest.add(taper(K, curlCurve(K, V(0, -0.06, 0), V(0.08, 1, -0.12).normalize(), V(1, 0.1, -0.2).normalize(), 0.66 * cs, Math.PI * 1.75, 2.6), 0.065, tipTaper, C.deep, 'head', { c2: spirit ? C.glow : C.wind, seg: 18, rad: 5, mat: glowMat }));
    for (const s of [-1, 1]) {
      crest.add(taper(K, curlCurve(K, V(0.06 * s, -0.06, -0.03), V(0.7 * s, 1, -0.15).normalize(), V(s, -0.5, 0).normalize(), 0.42 * cs, Math.PI * 1.65, 2.4), 0.05, tipTaper, C.deep, 'head', { c2: spirit ? C.glow : C.wind, seg: 14, mat: glowMat }));
    }
    /* wings: a leaf-shaped deep-teal wing with a wind-cyan flight feather peeking out under it (ascend: a fan of four glowing primaries) */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.6 * s, 0.9, -0.02); w.userData.s = s; body.add(w);
      /* spread 0.5 rad out from the body (hover pets already get +0.42 from the page) */
      const sp = new THREE.Group(); sp.rotation.z = s * (spirit ? 0.08 : 0.36); w.add(sp);
      const cov = spirit
        ? leaf(K, 0.26, 0.4, 0.08, -0.15, C.deep, 'wing', { ws: 14, hs: 10, mat: glowMat })
        : leaf(K, 0.3, 0.5, 0.08, -0.2, C.deep, 'wing', { ws: 14, hs: 10 });
      cov.rotation.set(Math.PI + 0.62, s * Math.PI / 2, 0); cov.position.set(0.0, 0.04, 0.02); sp.add(cov);
      /* inner layer: wind-cyan flight feathers fanning out from under the covert */
      if (!spirit) for (let j = 0; j < 2; j++) {
        const f = leaf(K, 0.13, 0.42 - j * 0.06, 0.03, -0.15, j ? mix(C.wind, C.deep, 0.35) : C.wind, 'wing', { ws: 10, hs: 7, ow: 1.1 });
        f.rotation.set(Math.PI + 0.82 + j * 0.3, s * Math.PI / 2, 0); f.position.set(-0.012 * s, -0.04, -0.06 - j * 0.04); sp.add(f);
      }
      if (spirit) {
        /* a fan of glowing rounded flight feathers spreading up and out behind the shoulder (cancels the page's +0.42 hover tilt) */
        const up = new THREE.Group(); up.position.set(-0.04 * s, 0.0, -0.12); up.rotation.z = -s * (0.42 + 0.5); w.add(up);
        for (let j = 0; j < 4; j++) {
          const f = leaf(K, 0.17, 0.44 - j * 0.05, 0.035, 0.1, j % 2 ? C.deep : C.wind, 'wing', { ws: 12, hs: 8, ow: 1.09, mat: glowMat });
          f.rotation.set(0.1 - j * 0.38, s * Math.PI / 2, 0); f.position.z = -0.02 * j; up.add(f);
        }
      }
      wings.push(w);
    }
    /* tail: three leaf feathers fanning up behind, flanked by two wind-curl streamers (ascend: long glowing streamers ending in big curls) */
    const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.52); body.add(tail);
    [-1, 0, 1].forEach(k => {
      const L = (spirit ? 0.38 : 0.34) * (1 - Math.abs(k) * 0.15);
      const f = leaf(K, 0.13, L, 0.035, 0, k ? C.deep : C.wind, 'tail', { ws: 10, hs: 7, ow: 1.1, mat: glowMat });
      f.rotation.set(-0.95 + k * 0.42, Math.PI / 2, 0); f.position.x = k * 0.03; tail.add(f);
    });
    const streamL = spirit ? 1.3 : 1.0;
    [-1, 1].forEach(k => {
      const at = V(0.04 * k, 0.02, 0), Wd = spirit ? V(0.36 * k, 1.0, -0.6).normalize() : V(0.35 * k, 0.8, -1).normalize();
      const Ud = spirit ? V(k, -0.3, -0.2).normalize() : V(0.3 * k, 0.6, 0.7).normalize();
      tail.add(taper(K, curlCurve(K, at, Wd, Ud, streamL * (k ? 1 : (spirit ? 0.62 : 1.12)), Math.PI * (spirit ? 1.9 : 1.6), spirit ? 3.4 : 2.3), spirit ? 0.05 : 0.04, t => 1 - 0.7 * Math.pow(t, 1.5), C.deep, 'tail',
        { c2: spirit ? C.glow : C.wind, seg: spirit ? 26 : 16, mat: glowMat }));
    });
    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.14, -0.2, 0.22); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    let update = null;
    if (spirit) {
      /* a 风轮 behind the head: one thin ring and three comma-shaped gusts that turn slowly */
      const halo = new THREE.Group(); halo.position.set(0, 0.12, -0.45); head.add(halo);
      const hc = mix(C.glow, C.wind, 0.5), hm = basic(hc, { transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.8, 0.935, 64), hm));
      const wheel = new THREE.Group(); halo.add(wheel);
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2 + 0.5, at = V(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0), Wd = V(-Math.sin(a), Math.cos(a), 0), Ud = V(-Math.cos(a), -Math.sin(a), 0);
        wheel.add(taper(K, curlCurve(K, at, Wd, Ud, 0.7, Math.PI * 1.6, 2.2), 0.05, t => 1 - 0.8 * t, hc, null, { basic: true, outline: false, seg: 16, rad: 4, mat: { transparent: true, opacity: 0.85, depthWrite: false } }));
      }
      /* six leaves riding the wind round the body */
      const aura = new THREE.Group(); aura.position.y = 0.32; g.add(aura);
      const leafGeo = new THREE.SphereGeometry(1, 6, 4), lp = leafGeo.attributes.position;
      for (let i = 0; i < lp.count; i++) { const y = lp.getY(i), f = y > 0 ? Math.sqrt(1 - y) : 1; lp.setXYZ(i, lp.getX(i) * f * 0.05, y * 0.095, lp.getZ(i) * f * 0.014); }
      const motes = [];
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(leafGeo, basic(i % 2 ? C.wind : C.glow)); aura.add(f); motes.push(f); }
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), basic(C.glow)); mark.scale.set(0.8, 1.5, 0.4); mark.position.set(0, 0.4, 0.39); mark.rotation.x = -0.4; head.add(mark);
      [halo, aura].forEach(K.fx);
      update = now => {
        wheel.rotation.z = now * 0.5;
        motes.forEach((f, i) => { const a = -now * 0.9 + i * 1.047; f.position.set(Math.cos(a) * 0.98, Math.sin(now * 2 + i) * 0.2 + 0.45 + (i % 3) * 0.25, Math.sin(a) * 0.98); f.rotation.set(now * 2 + i, now * 1.3, a); });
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
    stageNotes: {
      baby: '圆滚滚的雏鸟，头顶还扣着半个蛋壳，壳下翘出一根卷卷的风纹呆毛，翅膀和尾巴只是几片小叶羽。',
      adult: '圆胖的小风雀：头顶三根卷成风纹的冠羽，叶片形的翅膀，扇形叶羽尾巴两侧各甩出一缕卷曲的风带。',
      ascend: '离地悬浮，冠羽和尾羽化作发光的长风带、末端卷成大漩涡，三片发光飞羽展开，身后风轮转动，叶片随风环绕。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : buildGrown(K, stage); }
  };
})();
