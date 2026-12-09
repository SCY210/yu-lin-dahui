/* 樱冠六角 — a pink axolotl (墨西哥钝口螈 / ajolote), given by the club owner. See pets/CONTRACT.md for what build() must return. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    body: 0xf7a6c2, belly: 0xffe4ec, gill: 0xe2488a, gill2: 0xff93bd, fin: 0xffc4da, rim: 0xe8779f, toe: 0xec8db0,
    cheek: 0xff6d95, mouth: 0x7c2445, gold: 0xf3c24f, gem: 0xff4d8d, pearl: 0xfff4f8, glow: 0xffb4da
  };
  const PI = Math.PI;

  /* unit-sphere helpers: shrink the cross-section toward one end (stalks taper to +y, tails taper to -z) */
  function taperY(geo, k) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 1 - k * (p.getY(i) + 1) / 2; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); }
    geo.computeVertexNormals(); return geo;
  }
  function taperZ(geo, k) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 1 - k * (1 - p.getZ(i)) / 2; p.setX(i, p.getX(i) * f); p.setY(i, p.getY(i) * f); }
    geo.computeVertexNormals(); return geo;
  }
  /* highest point of a (rotation.x-tilted) ellipsoid torso at depth z, so fins can sit on the back */
  const topline = T => z => { const r = z - T.cz; return T.cy + T.sy * Math.sqrt(Math.max(0, 1 - (r / T.sz) ** 2)) - r * Math.sin(T.a); };

  /* ---------- face: skull, small dark eyes, cheeks, a wide smile with a pouty lower lip that drops open ---------- */
  function faceOn(K, head, o) {
    const { THREE, part, basic, vgrad, mix, INK } = K;
    const { a, b, c, cy } = o;
    const zAt = (x, y) => c * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - ((y - cy) / b) ** 2));
    const yawAt = (x, y) => Math.atan2(x / (a * a), Math.max(0.05, zAt(x, y)) / (c * c));
    const skull = part(vgrad(new THREE.SphereGeometry(1, 28, 18), C.belly, C.body, -0.8, 0.1), 0xffffff, { part: 'head', ow: 1.055, mat: Object.assign({ vertexColors: true }, o.glow || {}) });
    skull.scale.set(a, b, c); skull.position.y = cy; head.add(skull);
    const eyes = [], k = o.eye;
    for (const s of [-1, 1]) {
      const x = o.eyeX * s, y = o.eyeY, e = new THREE.Group();
      e.position.set(x, y, zAt(x, y)); e.rotation.y = yawAt(x, y);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07 * k, 16, 12), basic(INK)); ball.scale.set(1, 1.12, 0.55); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.024 * k, 10, 8), basic(0xffffff)); hl.position.set(0.02 * k, 0.03 * k, 0.034 * k); e.add(hl);
      if (o.hl2) { const h2 = new THREE.Mesh(new THREE.SphereGeometry(0.012 * k, 8, 6), basic(0xffffff)); h2.position.set(-0.019 * k, -0.028 * k, 0.034 * k); e.add(h2); }
      head.add(e); eyes.push(e);
    }
    const blush = [];
    for (const s of [-1, 1]) {
      const x = o.blushX * s, y = o.blushY;
      const m = new THREE.Mesh(new THREE.SphereGeometry(o.blushR, 12, 8), basic(C.cheek, { transparent: true, opacity: 0.5 }));
      m.scale.set(1, 0.6, 0.3); m.position.set(x, y, zAt(x, y)); m.rotation.y = yawAt(x, y); head.add(m); blush.push(m);
    }
    /* the smile is an ink tube laid on the skull surface, corners curling up */
    const sy = o.smileY, w = o.smileW, pts = [];
    for (let i = 0; i <= 10; i++) { const x = -w + 2 * w * i / 10, y = sy + o.smileK * x * x; pts.push(new THREE.Vector3(x, y, zAt(x, y) + 0.008)); }
    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.013, 6), basic(INK)));
    /* dark mouth hidden behind the lower lip; the jaw swings the lip down to show it */
    const inside = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), basic(C.mouth));
    inside.scale.set(w * 0.78, 0.055, 0.04); inside.position.set(0, sy - 0.055, zAt(0, sy - 0.055) - 0.012); head.add(inside);
    const zc = zAt(0, sy);
    const jaw = new THREE.Group(); jaw.position.set(0, sy - 0.01, zc - 0.22); head.add(jaw);
    const chinY = sy - 0.065;
    const chin = part(new THREE.SphereGeometry(1, 20, 12), mix(C.belly, C.body, 0.35), { part: 'head', outline: false, mat: o.glow });
    chin.scale.set(w * 0.92, 0.068, 0.05); chin.position.set(0, chinY, zAt(0, chinY) + 0.004).sub(jaw.position); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, sy - 0.03, zc + 0.12); head.add(mouth);
    return { eyes, blush, jaw, mouth, zAt };
  }

  /* ---------- external gills: three feathery fronds per side, each a jointed stalk with paired filaments ---------- */
  function frond(K, geos, o, base, dir, L) {
    const { THREE, part, basic, noRay } = K;
    const outer = new THREE.Group(); outer.position.copy(base);
    /* local +y runs along the frond, local +z faces the camera so the filaments fan out in view */
    const Y = dir.clone().normalize(), Z = new THREE.Vector3(0, 0, 1);
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    outer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const joints = [], segL = L / o.segs; let parent = outer, r = o.r;
    for (let j = 0; j < o.segs; j++) {
      const jt = new THREE.Group(); if (j) { jt.position.y = segL; jt.rotation.x = -o.bend; } parent.add(jt); joints.push(jt);
      const st = part(geos.stalk, C.gill, { part: 'wing', ow: 1.16, mat: o.glowMat });
      st.scale.set(r, segL * 0.58, r * 0.8); st.position.y = segL * 0.5; jt.add(st);
      for (let i = 0; i < o.pairs; i++) {
        const t = (i + 0.55) / o.pairs, fl = o.fil * (1 - 0.3 * (j + t) / o.segs);
        for (const sd of [-1, 1]) {
          /* plump, rounded lobes so the frond reads as a soft fluffy plume */
          const f = part(geos.fil, C.gill, { part: 'wing', ow: 1.12, mat: o.glowMat });
          f.scale.set(fl * 0.62, fl, fl * 0.38); f.rotation.z = -sd * 0.8;
          f.position.set(sd * (r * 0.2 + fl * 0.8 * Math.sin(0.8)), t * segL + fl * 0.8 * Math.cos(0.8), 0); jt.add(f);
        }
      }
      parent = jt; r *= 0.78;
    }
    let tipHalo = null;
    if (o.tip === 'orb') {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(o.tipR, 10, 8), basic(0xffeaf4)); orb.userData.part = 'wing'; orb.position.y = segL * 1.02; parent.add(orb);
      tipHalo = new THREE.Mesh(new THREE.SphereGeometry(o.tipR * 2.1, 10, 8), basic(C.glow, { transparent: true, opacity: 0.45, depthWrite: false })); tipHalo.raycast = noRay; orb.add(tipHalo);
    } else if (o.tip) {
      const bud = part(geos.fil, C.gill2, { part: 'wing', ow: 1.15 }); bud.scale.setScalar(o.tipR); bud.position.y = segL * 1.02; parent.add(bud);
    }
    return { outer, joints, tipHalo };
  }
  function gillsOn(K, head, o) {
    const { THREE, V } = K;
    const geos = { stalk: taperY(new THREE.SphereGeometry(1, 8, 6), 0.35), fil: new THREE.SphereGeometry(1, 6, 4) };
    const wings = [], fronds = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(o.base[0] * s, o.base[1], o.base[2]); w.userData.s = s; head.add(w);
      for (const f of o.fronds) { const fr = frond(K, geos, o, V(f.off[0] * s, f.off[1], f.off[2]), V(f.dir[0] * s, f.dir[1], f.dir[2]), f.L); w.add(fr.outer); fronds.push(fr); }
      wings.push(w);
    }
    return { wings, fronds };
  }

  /* ---------- stubby leg: hip at (x, y, z), splayed outward, foot pad with little round toes ---------- */
  function legOn(K, body, G, o, s) {
    const { THREE, part } = K, L = o.L, r = o.r;
    const leg = new THREE.Group(); leg.position.set(o.x * s, o.y, o.z); leg.rotation.z = s * o.spread; if (o.tuck) leg.rotation.x = o.tuck; body.add(leg);
    const up = part(G.sph, C.body, { part: 'belly', ow: 1.1, mat: o.mat }); up.scale.set(r, (L + 0.06) / 2, r * 1.05); up.position.y = -(L - 0.06) / 2; leg.add(up);
    const foot = new THREE.Group(); foot.position.y = -L; if (!o.tuck) foot.rotation.z = -s * o.spread; leg.add(foot);
    const pad = part(G.sph, C.body, { part: 'belly', ow: 1.12, mat: o.mat }); pad.scale.set(r * 1.2, r * 0.5, r * 1.35); pad.position.set(0, r * 0.45, r * 0.3); foot.add(pad);
    for (let i = 0; i < o.toes; i++) {
      const t = part(G.lo, C.toe, { part: 'belly', ow: 1.2 }); t.scale.set(r * 0.3, r * 0.26, r * 0.36);
      t.position.set((i - (o.toes - 1) / 2) * r * 0.62, r * 0.32, r * 1.55); foot.add(t);
    }
    return leg;
  }

  /* ---------- flat translucent fin in the y-z plane, running backwards (-z) from z0, with a deeper-pink rim ---------- */
  function finOn(K, parent, o) {
    const { THREE, part, basic } = K, n = 24, L = o.L, sh = new THREE.Shape();
    sh.moveTo(0, o.bot(0)); if (o.top(0) - o.bot(0) > 1e-4) sh.lineTo(0, o.top(0));
    for (let i = 1; i <= n; i++) sh.lineTo(i / n * L, o.top(i / n));
    if (o.top(1) - o.bot(1) > 1e-4) sh.lineTo(L, o.bot(1));
    for (let i = n - 1; i >= 1; i--) sh.lineTo(i / n * L, o.bot(i / n));
    const fin = part(new THREE.ShapeGeometry(sh), C.fin, { part: o.part, outline: false, mat: Object.assign({ transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }, o.glow || {}) });
    fin.rotation.y = PI / 2; fin.position.z = o.z0; parent.add(fin);
    const pts = [];
    for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(0, o.top(i / n), o.z0 - i / n * L));
    if (o.both) for (let i = n - 1; i >= 2; i--) pts.push(new THREE.Vector3(0, o.bot(i / n), o.z0 - i / n * L));
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.009, 5), basic(o.rimColor || C.rim)); rim.userData.part = o.part; parent.add(rim);
    return fin;
  }
  const tailFin = (up, dn) => ({
    top: t => 0.02 + up * Math.pow(Math.sin(PI * Math.pow(t, 0.85)), 0.8),
    bot: t => 0.02 - dn * Math.pow(Math.sin(PI * Math.pow(t, 0.85)), 0.8)
  });

  /* ---------- crown: gold band, spikes tipped with pearls, pink gems ---------- */
  function crownOn(K, o) {
    const { THREE, part, shade } = K;
    const cr = new THREE.Group();
    cr.add(part(new THREE.CylinderGeometry(o.r, o.r * 0.86, o.h, 28), C.gold, { part: 'head', ow: 1.08 }));
    if (o.rim) { const rim = part(new THREE.TorusGeometry(o.r * 0.87, o.h * 0.14, 6, 32), shade(C.gold, 0.85), { part: 'head', outline: false }); rim.rotation.x = PI / 2; rim.position.y = -o.h / 2; cr.add(rim); }
    const sg = new THREE.ConeGeometry(o.r * 0.34, 1, 6), pg = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < o.n; i++) {
      const a = PI / 2 + i / o.n * PI * 2, d = Math.min(i, o.n - i), L = o.spike * (o.alt && d % 2 ? 0.6 : 1), R = o.r * 0.93;
      const sp = new THREE.Group(); sp.position.set(Math.cos(a) * R, o.h / 2 - 0.004, Math.sin(a) * R);
      sp.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), -0.2); cr.add(sp);
      const cone = part(sg, C.gold, { part: 'head', ow: 1.12 }); cone.scale.set(1, L, 1); cone.position.y = L / 2; sp.add(cone);
      const big = o.topGem && i === 0;
      const pr = part(pg, big ? C.gem : C.pearl, { part: 'head', ow: 1.18 }); pr.scale.setScalar(o.r * (big ? 0.2 : 0.13)); pr.position.y = L + o.r * 0.06; sp.add(pr);
    }
    const gg = new THREE.SphereGeometry(1, 12, 8);
    for (let k = -(o.gems - 1) / 2; k <= (o.gems - 1) / 2; k++) {
      const ga = PI / 2 + k * 2 * (2 * PI / o.n);
      const gm = part(gg, C.gem, { part: 'head', ow: 1.15 }); gm.scale.set(o.r * 0.2, o.r * 0.24, o.r * 0.1);
      gm.position.set(Math.cos(ga) * o.r * 0.95, 0, Math.sin(ga) * o.r * 0.95); gm.rotation.y = PI / 2 - ga; cr.add(gm);
    }
    return cr;
  }

  /* ---------- rising bubbles (pre-built; update only moves and fades them) ---------- */
  function bubblesOn(K, parent, list) {
    const { THREE, basic, noRay } = K;
    const geo = new THREE.SphereGeometry(1, 10, 8), hg = new THREE.SphereGeometry(1, 6, 4);
    return list.map(b => {
      const m = new THREE.Mesh(geo, basic(0xfff0f6, { transparent: true, opacity: 0.4, depthWrite: false })); m.raycast = noRay;
      const hl = new THREE.Mesh(hg, basic(0xffffff, { transparent: true, opacity: 0.85 })); hl.scale.setScalar(0.28); hl.position.set(0.35, 0.4, 0.6); hl.raycast = noRay; m.add(hl);
      parent.add(m); return Object.assign({ m, hl }, b);
    });
  }

  function animate(o) {
    const fronds = o.fronds || [], bubbles = o.bubbles || [], spin = o.spin || [], legs = o.legs || [];
    return function (now, dt, s) {
      s = s || {};
      const slow = s.sleep ? 0.35 : 1, flare = s.pet ? 1.7 : 1;
      fronds.forEach((f, i) => {
        f.joints.forEach((j, k) => { j.rotation.z = Math.sin(now * 2.4 * slow + i * 1.7 + k * 1.1) * o.wave * (1 + k * 0.6) * flare; });
        if (f.tipHalo) f.tipHalo.scale.setScalar(1 + Math.sin(now * 3 + i) * 0.22);
      });
      bubbles.forEach(b => {
        const p = ((now * b.sp + b.ph) % 1 + 1) % 1, op = Math.sin(PI * p);
        b.m.position.set(b.x + Math.sin(now * 2.3 + b.ph * 9) * 0.05, b.y0 + p * b.h, b.z + Math.cos(now * 1.9 + b.ph * 7) * 0.03);
        b.m.scale.setScalar(b.r * (0.55 + 0.45 * p)); b.m.material.opacity = 0.45 * op; b.hl.material.opacity = 0.85 * op;
      });
      spin.forEach(([obj, axis, sp]) => { obj.rotation[axis] = now * sp; });
      legs.forEach(l => { l.g.rotation.x = l.base + Math.sin(now * 2.4 * slow + l.ph) * 0.25; });
      if (o.tailInner) o.tailInner.rotation.y = Math.sin(now * 1.6) * 0.15;
    };
  }

  const geos = THREE => ({ sph: new THREE.SphereGeometry(1, 14, 10), lo: new THREE.SphereGeometry(1, 8, 6) });
  const GILL3 = [
    { off: [0, 0.1, 0.02], dir: [0.35, 0.9, -0.25] },
    { off: [0.02, 0, 0], dir: [0.9, 0.3, -0.3] },
    { off: [0, -0.1, -0.02], dir: [0.85, -0.35, -0.35] }
  ];

  /* ---------- 幼崽: a round larva — almost all head, gill buds, two front nubs, a tail stub, a pearl hairpin ---------- */
  function buildBaby(K) {
    const { THREE, part, basic, vgrad } = K, G = geos(THREE);
    const g = new THREE.Group(); g.scale.setScalar(1.05);
    const body = new THREE.Group(); g.add(body);
    const back = part(vgrad(new THREE.SphereGeometry(1, 24, 16), C.belly, C.body, -0.7, 0.3), 0xffffff, { part: 'belly', ow: 1.07, mat: { vertexColors: true } });
    back.scale.set(0.4, 0.3, 0.44); back.position.set(0, 0.28, -0.2); body.add(back);
    const tummy = part(G.sph, K.mix(C.belly, C.body, 0.25), { part: 'belly', ow: 1.06 }); tummy.scale.set(0.32, 0.2, 0.24); tummy.position.set(0, 0.19, 0.32); body.add(tummy);
    for (const s of [-1, 1]) {
      const p = part(G.sph, C.body, { part: 'belly', ow: 1.12 }); p.scale.set(0.085, 0.055, 0.1); p.position.set(0.25 * s, 0.045, 0.3); body.add(p);
    }

    const head = new THREE.Group(); head.position.set(0, 0.48, 0.04); body.add(head);
    const F = faceOn(K, head, { a: 0.56, b: 0.46, c: 0.5, cy: 0.07, eye: 1.6, eyeX: 0.25, eyeY: 0.11, hl2: true, blushX: 0.37, blushY: -0.03, blushR: 0.085, smileY: -0.09, smileW: 0.08, smileK: 4 });
    const GL = gillsOn(K, head, {
      base: [0.49, 0.15, -0.1], segs: 1, bend: 0, r: 0.042, pairs: 2, fil: 0.06, tip: 'bud', tipR: 0.05,
      fronds: GILL3.map((f, i) => Object.assign({ L: [0.21, 0.23, 0.19][i] }, f, { off: f.off.map(v => v * 0.9) }))
    });
    /* queen touch, size S: a pink pearl in a little gold cup, pinned at a tilt */
    const crest = new THREE.Group(); crest.position.set(0.1, 0.5, 0.05); crest.rotation.z = -0.3; head.add(crest);
    const cup = part(new THREE.SphereGeometry(0.055, 14, 8, 0, PI * 2, PI / 2, PI / 2), C.gold, { part: 'head', ow: 1.12, mat: { side: THREE.DoubleSide } }); cup.position.y = 0.04; crest.add(cup);
    const pearl = part(new THREE.SphereGeometry(0.05, 16, 12), 0xffd3e4, { part: 'head', ow: 1.1 }); pearl.position.y = 0.065; crest.add(pearl);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), basic(0xffffff)); shine.position.set(0.018, 0.085, 0.04); crest.add(shine);
    for (const s of [-1, 1]) { const lf = part(new THREE.ConeGeometry(0.022, 0.07, 6), C.gold, { part: 'head', ow: 1.18 }); lf.position.set(0.05 * s, 0.035, 0); lf.rotation.z = -s * 1.0; crest.add(lf); }

    const tail = new THREE.Group(); tail.position.set(0, 0.26, -0.55); body.add(tail);
    const tc = part(taperZ(new THREE.SphereGeometry(1, 16, 12), 0.6), C.body, { part: 'tail', ow: 1.1 }); tc.scale.set(0.09, 0.11, 0.2); tc.position.set(0, 0.02, -0.08); tail.add(tc);
    finOn(K, tail, Object.assign({ z0: -0.02, L: 0.32, part: 'tail', both: true }, tailFin(0.11, 0.06)));

    const top = new THREE.Object3D(); top.position.set(0, 0.82, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.32, 0.22, 0.32); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    const update = animate({ fronds: GL.fronds, wave: 0.22 });
    update(0, 0, {});
    return { g, body, centerY: 0.25, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0, hover: false, pitchK: 1.35, footprint: 1, bouncy: 1.5, update };
  }

  /* ---------- 成年: the classic chibi axolotl on four stubby legs, fluffy gills, paddle tail, tilted mini crown ---------- */
  function buildAdult(K) {
    const { THREE, part, vgrad } = K, G = geos(THREE);
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const T = { cy: 0.48, cz: -0.2, sy: 0.35, sz: 0.62, a: -0.12 }, tl = topline(T);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 28, 20), C.belly, C.body, -0.65, 0.2), 0xffffff, { part: 'belly', ow: 1.06, mat: { vertexColors: true } });
    torso.scale.set(0.43, T.sy, T.sz); torso.rotation.x = T.a; torso.position.set(0, T.cy, T.cz); body.add(torso);
    finOn(K, body, { z0: -0.06, L: 0.74, top: t => tl(-0.06 - t * 0.74) + 0.13 * Math.pow(Math.sin(PI * t), 0.8) * (0.85 + 0.15 * Math.cos(t * PI * 8)), bot: t => tl(-0.06 - t * 0.74) - 0.08, part: 'belly' });
    for (const s of [-1, 1]) {
      legOn(K, body, G, { x: 0.24, y: 0.3, z: 0.12, spread: 0.4, L: 0.27 / Math.cos(0.4), r: 0.105, toes: 3 }, s);
      legOn(K, body, G, { x: 0.25, y: 0.25, z: -0.5, spread: 0.4, L: 0.22 / Math.cos(0.4), r: 0.1, toes: 3 }, s);
    }

    const head = new THREE.Group(); head.position.set(0, 0.8, 0.26); body.add(head);
    const F = faceOn(K, head, { a: 0.58, b: 0.43, c: 0.47, cy: 0.1, eye: 1.0, eyeX: 0.28, eyeY: 0.19, blushX: 0.4, blushY: 0.03, blushR: 0.075, smileY: -0.04, smileW: 0.1, smileK: 3.2 });
    const GL = gillsOn(K, head, {
      base: [0.5, 0.16, -0.12], segs: 1, bend: 0, r: 0.05, pairs: 2, fil: 0.095, tip: 'bud', tipR: 0.058,
      fronds: GILL3.map((f, i) => Object.assign({ L: [0.36, 0.4, 0.32][i] }, f))
    });
    /* queen touch, size M: a mini crown worn at a jaunty tilt */
    const crest = new THREE.Group(); crest.position.set(0.13, 0.52, 0.03); crest.rotation.z = -0.32; head.add(crest);
    const cr = crownOn(K, { r: 0.12, h: 0.08, n: 5, spike: 0.09, gems: 1 }); cr.position.y = 0.025; crest.add(cr);

    const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.68); body.add(tail);
    const tc = part(taperZ(new THREE.SphereGeometry(1, 20, 14), 0.7), C.body, { part: 'tail', ow: 1.08 }); tc.scale.set(0.12, 0.17, 0.34); tc.position.set(0, 0.02, -0.24); tail.add(tc);
    finOn(K, tail, Object.assign({ z0: -0.04, L: 0.56, part: 'tail', both: true }, tailFin(0.21, 0.15)));

    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.44, 0.3, 0.32); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const bubbles = bubblesOn(K, g, [
      { x: 0.6, z: 0.55, y0: 0.9, h: 0.8, r: 0.05, sp: 0.25, ph: 0 },
      { x: -0.65, z: 0.45, y0: 1.0, h: 0.7, r: 0.04, sp: 0.3, ph: 0.4 },
      { x: 0.75, z: 0.2, y0: 1.1, h: 0.6, r: 0.03, sp: 0.35, ph: 0.75 }
    ]);
    const update = animate({ fronds: GL.fronds, wave: 0.14, bubbles });
    update(0, 0, {});
    return { g, body, centerY: 0.48, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.05, bouncy: 1, update };
  }

  /* ---------- 化形: floating spirit queen — long glowing gill plumes, curled glowing tail fin, full crown, one halo ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, vgrad, mix, noRay } = K, G = geos(THREE);
    const glow = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.16 };
    const finGlow = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.4 };
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const T = { cy: 0.56, cz: -0.16, sy: 0.34, sz: 0.6, a: -0.3 }, tl = topline(T);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 28, 20), mix(C.belly, C.glow, 0.3), C.body, -0.65, 0.2), 0xffffff, { part: 'belly', ow: 1.06, mat: Object.assign({ vertexColors: true }, glow) });
    torso.scale.set(0.4, T.sy, T.sz); torso.rotation.x = T.a; torso.position.set(0, T.cy, T.cz); body.add(torso);
    finOn(K, body, { z0: -0.02, L: 0.74, top: t => tl(-0.02 - t * 0.74) + 0.2 * Math.pow(Math.sin(PI * t), 0.8) * (0.82 + 0.18 * Math.cos(t * PI * 8)), bot: t => tl(-0.02 - t * 0.74) - 0.08, part: 'belly', glow: finGlow, rimColor: C.gill2 });
    const legs = [];
    for (const s of [-1, 1]) {
      legs.push({ g: legOn(K, body, G, { x: 0.26, y: 0.45, z: 0.1, spread: 0.55, L: 0.2, r: 0.075, toes: 3, tuck: 0.9, mat: glow }, s), base: 0.9, ph: s > 0 ? 0 : PI });
      legs.push({ g: legOn(K, body, G, { x: 0.24, y: 0.3, z: -0.45, spread: 0.55, L: 0.19, r: 0.07, toes: 3, tuck: 1.1, mat: glow }, s), base: 1.1, ph: s > 0 ? PI : 0 });
    }

    const head = new THREE.Group(); head.position.set(0, 0.96, 0.22); body.add(head);
    const F = faceOn(K, head, { a: 0.56, b: 0.42, c: 0.46, cy: 0.1, eye: 1.12, hl2: true, eyeX: 0.27, eyeY: 0.19, blushX: 0.38, blushY: 0.03, blushR: 0.072, smileY: -0.03, smileW: 0.15, smileK: 1.8, glow: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } });
    const GL = gillsOn(K, head, {
      base: [0.48, 0.16, -0.12], segs: 2, bend: 0.3, r: 0.05, pairs: 2, fil: 0.09, tip: 'orb', tipR: 0.06, glowMat: { emissive: new THREE.Color(C.gill), emissiveIntensity: 0.18 },
      fronds: [
        { off: [0, 0.1, 0.02], dir: [0.3, 0.92, -0.35], L: 0.66 },
        { off: [0.02, 0, 0], dir: [0.9, 0.32, -0.4], L: 0.74 },
        { off: [0, -0.1, -0.02], dir: [0.85, -0.3, -0.45], L: 0.6 }
      ]
    });
    /* queen touch, size L: an upright crown with a rose gem on the front spike, plus a forehead mark */
    const crest = new THREE.Group(); crest.position.set(0, 0.5, 0); head.add(crest);
    const cr = crownOn(K, { r: 0.16, h: 0.1, n: 7, spike: 0.13, alt: true, gems: 3, rim: true, topGem: true }); cr.position.y = 0.04; crest.add(cr);

    const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.62); body.add(tail);
    const tailInner = new THREE.Group(); tailInner.rotation.x = 0.32; tail.add(tailInner);
    const tc = part(taperZ(new THREE.SphereGeometry(1, 20, 14), 0.78), C.body, { part: 'tail', ow: 1.08, mat: glow }); tc.scale.set(0.11, 0.16, 0.36); tc.position.set(0, 0.02, -0.26); tailInner.add(tc);
    finOn(K, tailInner, Object.assign({ z0: -0.04, L: 0.62, part: 'tail', both: true, glow: finGlow, rimColor: C.gill2 }, tailFin(0.27, 0.19)));

    /* one soft halo behind the head, and a few bubbles drifting up */
    const halo = new THREE.Group(); halo.position.set(0, 0.2, -0.5); head.add(halo);
    const ringA = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.94, 72), basic(C.gill2, { transparent: true, opacity: 0.85, side: THREE.DoubleSide })); ringA.raycast = noRay; halo.add(ringA);
    const bubbles = bubblesOn(K, g, [
      { x: 0.75, z: 0.35, y0: 0.2, h: 1.5, r: 0.06, sp: 0.16, ph: 0 },
      { x: -0.8, z: 0.25, y0: 0.3, h: 1.4, r: 0.05, sp: 0.19, ph: 0.35 },
      { x: 0.6, z: -0.5, y0: 0.2, h: 1.5, r: 0.045, sp: 0.14, ph: 0.6 },
      { x: -0.55, z: -0.55, y0: 0.4, h: 1.3, r: 0.04, sp: 0.21, ph: 0.85 }
    ]);

    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.42, 0.42, 0.3); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const update = animate({ fronds: GL.fronds, wave: 0.12, bubbles, legs, tailInner, spin: [[halo, 'z', 0.35]] });
    update(0, 0, {});
    return { g, body, centerY: 0.56, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0.4, hover: true, pitchK: 0.95, footprint: 0.85, bouncy: 1, update };
  }

  LP.axolotl = {
    label: '樱冠六角', name: '小樱', element: '水',
    gift: true,
    voice: { pitch: 2100, type: 'sine' },
    egg: { shell: 0xf9b4cc, spot: 0xe2488a, glow: 0xffb4da },
    hatchLine: '啵～破壳啦！主人万福～',
    lines: {
      head: ['嘤～再摸一下', '皇冠别碰歪了！', '本宫今天美吗？', '今晚打几局？'],
      belly: ['咕噜噜…好痒', '肚皮软乎乎的吧', '别戳啦，要冒泡泡了'],
      wing: ['别揪我的腮花！', '腮花炸开啦～', '这是本宫的羽冠，轻点摸'],
      tail: ['尾巴是划水用的！', '哼，本宫转个圈给你看'],
      pet: ['咕噜噜…好舒服', '主人最好了', '再摸摸腮花这里'],
      eat: ['啊呜～好甜', '吐个泡泡谢谢你', '灵果最好吃了'],
      catch: ['抽球接住！', '这球我抽回去了！', '本宫面前没有漏球']
    },
    stageNotes: {
      baby: '刚破壳的小肉团，几乎全是圆脑袋，腮边冒出三对粉色小腮簇，只有两只前爪肉垫和一截短尾巴，头顶别着一颗粉珍珠。',
      adult: '经典的粉色六角恐龙：宽脸笑眯眯，三对蓬松羽状外腮，四只短腿站稳，半透明背鳍连到扁桨尾巴，头上歪戴一顶小金冠。',
      ascend: '化形离地悬浮：外腮化作末梢发光的长流苏，尾鳍上卷透光，头戴镶粉宝石的正冠，身后一圈樱色光轮，几颗气泡缓缓上浮。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
