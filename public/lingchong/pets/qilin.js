/* 碧玉麒麟 — rare earth-element pet: a chubby jade qilin with gold antlers and hooves, a cream mane and jade spirit-flame wisps.
   See pets/CONTRACT.md for what build() must return and pets/ART.md for the look. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* main jade, light cream, gold accent; the spirit glow is a pale gold so it reads against the jade */
  const C = {
    jade: 0x4cb88a, jadeD: 0x2f8d66, cream: 0xfff3dc, gold: 0xf0c04e, goldD: 0xc8922e, goldL: 0xffe7a3,
    nose: 0x2a5e49, mouth: 0x9a3b3b, earIn: 0xffd9c6, glow: 0xffeaa6, f0: 0xffffff, f1: 0xffe38a, f2: 0xeea42a, flameE: 0xffb43a, gem: 0x5ff0b0, cloud2: 0xf3ead2
  };

  /* colour a geometry through several stops by a 0..1 parameter per vertex */
  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* unit spirit-flame wisp: teardrop lathe, base at origin, tip at y=1 hooking toward +x; white core -> mint -> jade tip */
  function wispGeo(K, radial, rows) {
    const { THREE } = K, pts = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.5)), 1.2) * (1 - 0.3 * t)), t)); }
    const geo = new THREE.LatheGeometry(pts, radial), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + 0.9 * Math.pow(y, 2.2) - 0.25 * Math.sin(Math.PI * y)); }
    return paint(K, geo, [C.f0, C.f1, C.f2], (i, pos) => Math.pow(pos.getY(i), 0.9));
  }
  /* a leaf/teardrop: unit sphere pinched to a soft point at +y */
  function leafGeo(K, down, ws, hs) {
    const geo = new K.THREE.SphereGeometry(1, ws || 14, hs || 10), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.75 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    if (down) geo.rotateZ(Math.PI);
    return geo;
  }
  function makeFx(K) {
    const { THREE, vgrad } = K;
    return {
      flames: [], mats: [], motes: [], bob: [], heat: 1,
      wisp: wispGeo(K, 10, 10), mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), ballS: new THREE.SphereGeometry(1, 10, 8), scale: leafGeo(K, true, 10, 8),
      hoof: vgrad(new THREE.CylinderGeometry(1, 1.12, 1, 16), C.goldD, C.gold, -0.5, 0.5),
      tuft: vgrad(leafGeo(K), C.cream, C.gold, 0.35, 1), ear: vgrad(leafGeo(K), C.jade, C.jade, 0, 1)
    };
  }
  function flame(K, fx, R, H, o) {
    o = o || {};
    const { THREE } = K, holder = new THREE.Group(), gi = o.glow || 0.35;
    const m = K.part(fx.wisp, 0xffffff, { part: o.part, ow: 1.1, mat: { vertexColors: true, emissive: new THREE.Color(C.flameE), emissiveIntensity: gi } });
    fx.mats.push({ mat: m.material, base: gi });
    m.scale.set(R, H, R * (o.flat || 1)); m.rotation.y = o.twist || 0; holder.add(m);
    const n = fx.flames.length;
    fx.flames.push({ m, R, H, F: o.flat || 1, ph: n * 1.71, sp: 6 + ((n * 0.37) % 1) * 3, sway: o.sway == null ? 0.08 : o.sway });
    return holder;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
  /* tapered tube with a slightly fatter back-face tube as its ink outline */
  function tube(K, fx, pts, r0, r1, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 20, rad = o.rad || 10;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = r0 + (r1 - r0) * t + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.014), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }

  /* ---------- ellipsoid helpers: features sit on a skull / torso surface ---------- */
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  function ellFace(o, E, yaw, pitch) {
    const nx = Math.cos(pitch) * Math.sin(yaw) / E.a, ny = Math.sin(pitch) / E.b, nz = Math.cos(pitch) * Math.cos(yaw) / E.c;
    faceOut(o, Math.atan2(nx, nz), Math.atan2(ny, Math.hypot(nx, nz)));
  }
  /* a fish-scale: deep-jade plate pointing down, edged in gold */
  function scaleOn(K, fx, parent, E, yaw, pitch, k, o) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(ellAt(K, E, yaw, pitch, o.d || 0.99)); ellFace(grp, E, yaw, pitch); parent.add(grp);
    const rim = part(fx.scale, C.gold, { part: 'belly', ow: 1.08, mat: o.rimMat }); rim.scale.set(0.1 * k, 0.12 * k, 0.03 * k); grp.add(rim);
    const plate = part(fx.scale, C.jadeD, { part: 'belly', outline: false, mat: o.mat }); plate.scale.set(0.078 * k, 0.094 * k, 0.034 * k); plate.position.set(0, 0.016 * k, 0.008 * k); grp.add(plate);
  }

  /* ---------- head: big round jade skull, low big eyes, a small cream muzzle with a little smile ---------- */
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK, mix } = K;
    const head = new THREE.Group(); head.position.copy(o.pos); body.add(head);
    const E = { a: o.r * 1.08, b: o.r * 0.96, c: o.r * 0.98, x: 0, y: o.cy, z: 0 };
    const skull = part(new THREE.SphereGeometry(1, 26, 18), o.color || C.jade, { part: 'head', mat: o.mat }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    /* eyes */
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(ellAt(K, E, 0.4 * s, -0.06, 0.965)); faceOut(e, 0.4 * s * 0.85, -0.04);
      const ball = new THREE.Mesh(fx.ball, basic(INK)); ball.scale.set(0.075 * z, 0.088 * z, 0.04 * z); e.add(ball);
      const hl = new THREE.Mesh(fx.ballS, basic(0xffffff)); hl.scale.setScalar(0.026 * z); hl.position.set(0.022 * z, 0.035 * z, 0.032 * z); e.add(hl);
      const hl2 = new THREE.Mesh(fx.ballS, basic(o.glint || C.glow)); hl2.scale.setScalar(0.014 * z); hl2.position.set(-0.022 * z, -0.034 * z, 0.032 * z); e.add(hl2);
      head.add(e); eyes.push(e);
      const b = new THREE.Mesh(fx.ballS, basic(0xff8a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(ellAt(K, E, 0.72 * s, -0.26, 0.99)); b.rotation.y = 0.65 * s; head.add(b); blush.push(b);
    }
    /* muzzle: one soft cream bump, two nostril dots, a small smile */
    const mr = o.muz, M = ellAt(K, E, 0, -0.36, 0.9);
    const SE = { a: mr * 1.4, b: mr * 0.7, c: mr * 0.75, x: 0, y: M.y, z: M.z + mr * 0.15 };
    const snout = part(fx.ball, C.cream, { part: 'head', ow: 1.08, mat: o.mat }); snout.scale.set(SE.a, SE.b, SE.c); snout.position.set(0, SE.y, SE.z); head.add(snout);
    const nose = new THREE.Mesh(fx.ballS, basic(C.nose)); nose.scale.set(mr * 0.26, mr * 0.15, mr * 0.12); nose.position.copy(ellAt(K, SE, 0, 0.42, 0.98)); faceOut(nose, 0, 0.42); head.add(nose);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(mr * 0.26, 0.009, 4, 12, Math.PI), basic(INK));
    smile.position.copy(ellAt(K, SE, 0, -0.18, 1.0)); smile.rotation.set(0.2, 0, Math.PI); head.add(smile);
    const inside = new THREE.Mesh(fx.ballS, basic(C.mouth)); inside.scale.set(mr * 0.55, mr * 0.32, mr * 0.4); inside.position.set(0, SE.y - SE.b * 0.6, SE.z + SE.c * 0.35); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.set(0, SE.y - SE.b * 0.55, SE.z - SE.c * 0.3); head.add(jaw);
    const chin = part(fx.ball, mix(C.cream, C.earIn, 0.25), { part: 'head', ow: 1.1, mat: o.mat }); chin.scale.set(mr * 0.62, mr * 0.34, mr * 0.6); chin.position.set(0, -mr * 0.08, SE.c * 0.95); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, SE.y - SE.b * 0.4, SE.z + SE.c + 0.06); head.add(mouth);
    /* ears = "wings": leaf ears sticking out sideways, inner ear cream-pink, flick upward when flapped */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.copy(ellAt(K, E, 1.18 * s, o.earPitch, 0.86)); w.userData.s = s; head.add(w);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(0, s * 0.4, -s * (Math.PI / 2 - o.earUp)); w.add(eb);
      const ear = part(fx.ear, 0xffffff, { part: 'wing', ow: 1.1, mat: Object.assign({ vertexColors: true }, o.mat || {}) }); ear.scale.set(o.earW, o.earL * 0.5, o.earW * 0.42); ear.position.y = o.earL * 0.5; eb.add(ear);
      const inner = part(fx.ballS, C.earIn, { part: 'wing', outline: false }); inner.scale.set(o.earW * 0.55, o.earL * 0.3, o.earW * 0.15); inner.position.set(0, o.earL * 0.46, o.earW * 0.3); eb.add(inner);
      wings.push(w);
    }
    const crest = new THREE.Group(); crest.position.copy(ellAt(K, E, 0, 1.02, 0.94)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head, E, eyes, blush, jaw, mouth, wings, crest, top };
  }
  /* gold antler: a curved beam with two tines, rounded tips */
  function antler(K, fx, parent, s, k, o) {
    const { V, part } = K, P = (x, y, z) => V(s * x * k, y * k, z * k), mat = o.mat;
    const beam = tube(K, fx, [P(0.1, -0.06, 0.02), P(0.13, 0.1, 0), P(0.22, 0.26, -0.05), P(0.32, 0.4, -0.1), P(0.36, 0.54, -0.14)], 0.055 * k, 0.034 * k, [C.goldD, C.gold, C.goldL], { part: 'head', segs: 18, rad: 10, mat, ow: 0.016 });
    parent.add(beam.m);
    const tips = [P(0.36, 0.54, -0.14)];
    for (const [t, d] of o.tines) {
      const a = beam.curve.getPointAt(t), b = a.clone().add(P(d[0], d[1], d[2])), mid = a.clone().lerp(b, 0.5).add(P(d[0] * 0.15, 0.02, 0));
      parent.add(tube(K, fx, [a, mid, b], 0.04 * k, 0.03 * k, [C.gold, C.goldL], { part: 'head', segs: 8, rad: 8, mat, ow: 0.015 }).m);
      tips.push(b);
    }
    for (const t of tips) { const r = part(fx.ballS, C.goldL, { part: 'head', ow: 1.18, mat }); r.scale.setScalar(0.034 * k); r.position.copy(t); parent.add(r); }
  }
  /* short, chubby leg: a squashed ball with a gold hoof under it; returns the hoof's group (for clouds / wisps) */
  function legOn(K, fx, body, x, y, z, k, o) {
    const { THREE, part, INK, basic } = K, leg = new THREE.Group(); leg.position.set(x, y, z); leg.rotation.x = o.rx || 0; body.add(leg);
    const L = part(fx.ball, o.color || C.jade, { part: 'belly', mat: o.mat }); L.scale.set(0.13 * k, 0.2 * k, 0.13 * k); L.position.y = -0.12 * k; leg.add(L);
    const foot = new THREE.Group(); foot.position.y = -0.27 * k; leg.add(foot);
    const hoof = part(fx.hoof, 0xffffff, { part: 'belly', ow: 1.1, mat: Object.assign({ vertexColors: true }, o.mat || {}) }); hoof.scale.set(0.105 * k, 0.1 * k, 0.105 * k); foot.add(hoof);
    const cleft = new THREE.Mesh(fx.ballS, basic(INK)); cleft.scale.set(0.008 * k, 0.04 * k, 0.01 * k); cleft.position.set(0, -0.005 * k, 0.112 * k); foot.add(cleft);
    return foot;
  }
  /* a little 祥云 cloud puff: three white balls with a mint underside */
  function cloudOn(K, fx, parent, pos, k) {
    const { THREE, part, vgrad } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    const geo = vgrad(new THREE.SphereGeometry(1, 12, 8), C.cloud2, 0xffffff, -0.6, 0.4);
    [[0, 0, 0, 1], [-0.85, -0.12, 0.05, 0.7], [0.85, -0.1, -0.05, 0.75]].forEach(([x, y, z, r]) => {
      const b = part(geo, 0xffffff, { ow: 1.07, mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } }); b.scale.set(r * k, r * k * 0.62, r * k * 0.8); b.position.set(x * k, y * k, z * k); grp.add(b);
    });
    fx.bob.push({ o: grp, y: pos.y, ry: 0, amp: 0.025, sp: 2.2, ph: fx.bob.length * 1.3, spin: 0.25 });
    return grp;
  }
  /* per-frame: wisps flicker, glow pulses, clouds bob, motes rise; brightness follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
      const want = s.sleep ? 0.55 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat;
      for (const f of fx.flames) {
        const w = 0.6 * Math.sin(now * f.sp + f.ph) + 0.4 * Math.sin(now * f.sp * 2.3 + f.ph * 1.7), side = (1 - 0.05 * w) * (0.75 + 0.25 * H);
        f.m.scale.set(f.R * side, f.H * H * (1 + 0.12 * w), f.R * f.F * side);
        f.m.rotation.z = Math.sin(now * f.sp * 0.45 + f.ph) * f.sway;
        f.m.rotation.x = Math.cos(now * f.sp * 0.38 + f.ph * 1.3) * f.sway * 0.7;
      }
      const pulse = 0.85 + 0.15 * Math.sin(now * 4);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) { c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp; c.o.rotation.y = c.ry + Math.sin(now * c.sp * 0.5 + c.ph) * c.spin; }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.8) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a round fawn-like calf — big head, two soft antler nubs, a cream curl, stubby gold-hoofed legs, a curly tail ---------- */
  function buildBaby(K) {
    const { THREE, part, V, mix, vgrad } = K, fx = makeFx(K);
    const soft = mix(C.jade, 0xffffff, 0.16);
    const g = new THREE.Group(); g.scale.setScalar(0.85);
    const body = new THREE.Group(); g.add(body);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 26, 18), C.cream, soft, -0.75, -0.3), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    torso.scale.set(0.42, 0.38, 0.44); torso.position.set(0, 0.46, -0.06); body.add(torso);
    const bib = part(fx.ball, C.cream, { part: 'belly', outline: false }); bib.scale.set(0.25, 0.22, 0.13); bib.position.set(0, 0.42, 0.3); body.add(bib);
    for (const s of [-1, 1]) { legOn(K, fx, body, 0.19 * s, 0.31, 0.15, 0.85, { color: soft }); legOn(K, fx, body, 0.21 * s, 0.31, -0.25, 0.85, { color: soft }); }
    const H = headOn(K, fx, body, { pos: V(0, 0.72, 0.16), r: 0.46, cy: 0.24, color: soft, eye: 1.5, blushR: 0.09, muz: 0.11, earPitch: 0.2, earUp: -0.2, earL: 0.26, earW: 0.11, topY: 0.92 });
    /* two soft antler nubs and a cream curl between them */
    for (const s of [-1, 1]) {
      const nub = part(fx.ball, C.gold, { part: 'head', ow: 1.1 }); nub.scale.set(0.065, 0.1, 0.065); nub.position.set(0.17 * s, 0.04, -0.04); nub.rotation.z = -0.35 * s; H.crest.add(nub);
    }
    /* a cream forelock curl: a little tube rolling forward */
    const curl = tube(K, fx, [V(0, -0.02, -0.06), V(0, 0.1, -0.04), V(0, 0.16, 0.04), V(0, 0.12, 0.11), V(0, 0.06, 0.09), V(0, 0.07, 0.05)], 0.06, 0.03, [C.cream, C.cream], { part: 'head', segs: 16, rad: 10 });
    H.crest.add(curl.m);
    /* curly tail */
    const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.46); body.add(tail);
    const tt = tube(K, fx, [V(0, 0, 0.04), V(0, 0.08, -0.08), V(0, 0.2, -0.12), V(0, 0.28, -0.05), V(0, 0.24, 0.02)], 0.05, 0.035, [soft, soft], { part: 'tail', segs: 14, rad: 8 });
    tail.add(tt.m);
    const tb = part(fx.tuft, 0xffffff, { part: 'tail', ow: 1.1, mat: { vertexColors: true } }); tb.scale.set(0.065, 0.09, 0.065); tb.position.set(0, 0.25, 0.03); tb.rotation.x = 0.9; tail.add(tb);
    mote(K, fx, H.crest, { x: 0.12, y: 0.1, z: 0, rise: 0.25, size: 0.018, sp: 0.5, color: C.goldL });
    mote(K, fx, H.crest, { x: -0.12, y: 0.1, z: 0, rise: 0.25, size: 0.016, sp: 0.6, color: C.glow });
    const hand = new THREE.Object3D(); hand.position.set(0.17, 0.22, 0.32); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    return { g, body, centerY: 0.46, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.85, bouncy: 1.45, update: animate(fx) };
  }

  /* ---------- 成年: a proud standing qilin — branching gold antlers, cream mane, gold-edged scales, hoof wisps, lion tail ---------- */
  function buildAdult(K) {
    const { THREE, part, basic, V, vgrad } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const E = { a: 0.47, b: 0.42, c: 0.56, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.62, -0.08); body.add(frame);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 26, 18), C.cream, C.jade, -0.75, -0.25), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    /* a neat row of gold-rimmed scales along each upper flank */
    for (const s of [-1, 1]) [1.2, 1.52, 1.84, 2.16].forEach((yaw, i) => scaleOn(K, fx, frame, E, yaw * s, 0.5 - i * 0.03, 1.2, { d: 0.99 + i * 0.012 }));
    const bib = part(fx.ball, C.cream, { part: 'belly', outline: false }); bib.scale.set(0.3, 0.3, 0.16); bib.position.set(0, 0.68, 0.42); body.add(bib);
    let handFoot = null;
    [[0.25, 0.27], [-0.25, 0.27], [0.27, -0.32], [-0.27, -0.32]].forEach(([x, z], i) => {
      const foot = legOn(K, fx, body, x, 0.37, z, 1, {});
      if (i === 0) handFoot = foot;
      if (i >= 2) { const f = flame(K, fx, 0.07, 0.28, { glow: 0.35, twist: x > 0 ? 0 : Math.PI }); f.position.set(0, 0.1, -0.1); f.quaternion.setFromUnitVectors(V(0, 1, 0), V(0, 0.55, -0.85).normalize()); foot.add(f); }
    });
    const H = headOn(K, fx, body, { pos: V(0, 0.98, 0.34), r: 0.48, cy: 0.24, eye: 1.28, blushR: 0.075, muz: 0.12, earPitch: 0.22, earUp: 0.05, earL: 0.3, earW: 0.12, topY: 1.15 });
    for (const s of [-1, 1]) antler(K, fx, H.crest, s, 1, { tines: [[0.38, [-0.06, 0.15, 0.06]]] });
    const mark = new THREE.Mesh(fx.mote, basic(C.gold)); mark.scale.set(0.035, 0.06, 0.015); mark.position.copy(ellAt(K, H.E, 0, 0.5, 1.0)); faceOut(mark, 0, 0.5); H.head.add(mark);
    /* back-of-head mane: five cream tufts flowing back and down, framing the face */
    [[Math.PI, 0.62, 0.17], [Math.PI - 0.85, 0.32, 0.16], [Math.PI + 0.85, 0.32, 0.16], [1.95, -0.12, 0.15], [-1.95, -0.12, 0.15]].forEach(([yaw, pitch, r]) => {
      const at = ellAt(K, H.E, yaw, pitch, 0.88), n = at.clone().sub(V(0, H.E.y, 0)).normalize();
      const t = part(fx.tuft, 0xffffff, { part: 'wing', ow: 1.08, mat: { vertexColors: true } }); t.scale.set(r, r * 1.6, r * 0.75);
      const dir = n.clone().add(V(0, -0.5, -0.6)).normalize(); t.quaternion.setFromUnitVectors(V(0, 1, 0), dir); t.position.copy(at).addScaledVector(dir, r * 0.9); H.head.add(t);
    });
    /* lion tail: a short jade tube ending in a cream tuft with a gold tip */
    const tail = new THREE.Group(); tail.position.set(0, 0.74, -0.58); body.add(tail);
    const tt = tube(K, fx, [V(0, 0, 0.05), V(0, 0.08, -0.12), V(0.06, 0.26, -0.2), V(0.14, 0.42, -0.16)], 0.08, 0.06, [C.jade, C.jade], { part: 'tail', segs: 14, rad: 10 });
    tail.add(tt.m);
    const tb = part(fx.tuft, 0xffffff, { part: 'tail', ow: 1.08, mat: { vertexColors: true } }); tb.scale.set(0.14, 0.22, 0.12); tb.position.set(0.18, 0.55, -0.12); tb.rotation.set(0.3, 0, -0.4); tail.add(tb);
    const hand = new THREE.Object3D(); hand.position.set(0, 0.05, 0.12); hand.rotation.set(0.2, 0, -0.55); handFoot.add(hand);
    return { g, body, centerY: 0.62, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1, footprint: 1.05, bouncy: 1, update: animate(fx) };
  }

  /* one cohesive flowing flame: a tube whose radius follows prof(t), stretched sideways by wx, with flame ridges that grow toward the tip */
  function flameRibbon(K, fx, pts, prof, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 28, rad = o.rad || 16;
    /* four flame tongues that twist along the length and sharpen toward the tip */
    const ridge = (t, j) => Math.pow(Math.min(1, t * 1.6), 0.7) * Math.sin(4 * (j / rad) * Math.PI * 2 + t * 13);
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) {
          const v = i * (rad + 1) + j, r = prof(t) * (1 + (o.amp || 0.3) * ridge(t, j)) + add;
          p.setXYZ(v, c.x + (p.getX(v) - c.x) * r * (o.wx || 1), c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r);
        }
      }
      return geo;
    };
    const geo = paint(K, make(0), o.stops, i => { const t = Math.floor(i / (rad + 1)) / segs; return t * 0.8 + 0.2 * Math.max(0, ridge(t, i % (rad + 1))); });
    const m = new THREE.Mesh(geo, K.toon(0xffffff, { vertexColors: true, emissive: new THREE.Color(C.flameE), emissiveIntensity: o.glow || 0.35 }));
    m.userData.part = o.part;
    const ol = new THREE.Mesh(make(0.016), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    fx.mats.push({ mat: m.material, base: o.glow || 0.35 });
    return m;
  }
  /* a bent chubby leg: thigh ball, shin ball, gold hoof at the end */
  function bentLeg(K, fx, body, S, Kn, Hf, mat) {
    const { THREE, part, V, basic, INK } = K, up = V(0, 1, 0);
    [[S, Kn, 0.125], [Kn, Hf, 0.11]].forEach(([a, b, r]) => {
      const d = b.clone().sub(a), L = d.length(), m = part(fx.ball, C.jade, { part: 'belly', mat });
      m.scale.set(r, L * 0.5 + r * 0.55, r); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); body.add(m);
    });
    const foot = new THREE.Group(); foot.position.copy(Hf); foot.quaternion.setFromUnitVectors(V(0, -1, 0), Hf.clone().sub(Kn).normalize()); body.add(foot);
    const hoof = part(fx.hoof, 0xffffff, { part: 'belly', ow: 1.1, mat: Object.assign({ vertexColors: true }, mat) }); hoof.scale.set(0.1, 0.1, 0.1); foot.add(hoof);
    const cleft = new THREE.Mesh(fx.ballS, basic(INK)); cleft.scale.set(0.008, 0.04, 0.01); cleft.position.set(0, -0.005, 0.107); foot.add(cleft);
    return foot;
  }

  /* ---------- 化形: rearing up into the sky on 祥云 — chest up, front hooves raised, one flowing flame mane, a big flame tail, grand glowing antlers, a jade gem and a turning ring ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V, vgrad } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 };
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    const E = { a: 0.46, b: 0.42, c: 0.55, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.72, -0.1); frame.rotation.x = -0.45; body.add(frame);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 26, 18), C.cream, C.jade, -0.75, -0.25), 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, glowMat) });
    torso.scale.set(E.a, E.b, E.c); frame.add(torso); fx.mats.push({ mat: torso.material, base: 0.1 });
    const rimMat = { emissive: new THREE.Color(C.goldL), emissiveIntensity: 0.4 };
    for (const s of [-1, 1]) [1.2, 1.52, 1.84, 2.16].forEach((yaw, i) => scaleOn(K, fx, frame, E, yaw * s, 0.5 - i * 0.03, 1.2, { rimMat, d: 0.99 + i * 0.012 }));
    const bib = part(fx.ball, C.cream, { part: 'belly', outline: false, mat: glowMat }); bib.scale.set(0.3, 0.3, 0.16); bib.position.set(0, 0.02, 0.47); frame.add(bib);
    /* legs: front pair raised and bent, hind pair pushing back; each hoof treads a cloud */
    const legs = [
      [V(0.23, 0.86, 0.26), V(0.25, 0.98, 0.52), V(0.26, 0.76, 0.64)],
      [V(-0.23, 0.8, 0.26), V(-0.25, 0.84, 0.54), V(-0.26, 0.6, 0.6)],
      [V(0.26, 0.5, -0.38), V(0.27, 0.3, -0.42), V(0.27, 0.2, -0.72)],
      [V(-0.26, 0.5, -0.36), V(-0.27, 0.34, -0.36), V(-0.27, 0.2, -0.64)]
    ];
    let handFoot = null;
    legs.forEach(([S, Kn, Hf], i) => {
      const foot = bentLeg(K, fx, body, S, Kn, Hf, glowMat);
      if (i === 0) handFoot = foot;
      body.updateMatrixWorld(true); const p = body.worldToLocal(foot.localToWorld(V(0, -0.1, 0)));
      cloudOn(K, fx, body, p.add(V(0, -0.07, 0)), 0.15);
    });
    /* head held high */
    const H = headOn(K, fx, body, { pos: V(0, 1.14, 0.38), r: 0.48, cy: 0.24, eye: 1.25, blushR: 0.075, muz: 0.12, earPitch: 0.22, earUp: 0.25, earL: 0.3, earW: 0.12, topY: 1.3, mat: glowMat, glint: C.goldL });
    fx.mats.push({ mat: H.head.children[0].material, base: 0.1 });
    /* grand glowing antlers: bigger, three tines each, bright tips */
    const amat = { emissive: new THREE.Color(C.gold), emissiveIntensity: 0.32 };
    for (const s of [-1, 1]) antler(K, fx, H.crest, s, 1.3, { mat: amat, tines: [[0.3, [-0.07, 0.16, 0.07]], [0.55, [0.14, 0.09, 0.02]], [0.78, [-0.05, 0.12, 0.03]]] });
    const mark = new THREE.Mesh(fx.mote, basic(C.goldL)); mark.scale.set(0.035, 0.06, 0.015); mark.position.copy(ellAt(K, H.E, 0, 0.5, 1.0)); faceOut(mark, 0, 0.5); H.head.add(mark);
    /* one flowing flame mane sweeping back from the crown and down the neck, curling up at its tip */
    const mane = flameRibbon(K, fx, [V(0, 0.5, 0.02), V(0, 0.74, -0.14), V(0, 0.72, -0.42), V(0, 0.46, -0.66), V(0, 0.14, -0.8), V(0, -0.02, -1.0), V(0, 0.12, -1.2), V(0, 0.32, -1.24)],
      t => 0.03 + 0.24 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.35)), 0.7) * (1 - 0.35 * t), { part: 'wing', wx: 1.75, amp: 0.45, stops: [C.goldD, C.gold, C.f1, C.goldL], glow: 0.3 });
    H.head.add(mane);
    /* a big flame tail flowing up from the rump */
    const tail = new THREE.Group(); tail.position.set(0, 0.56, -0.56); body.add(tail);
    tail.add(flameRibbon(K, fx, [V(0, 0, 0.06), V(0, 0.04, -0.18), V(0.05, 0.25, -0.38), V(0.12, 0.55, -0.44), V(0.16, 0.8, -0.34), V(0.12, 0.95, -0.18)],
      t => 0.06 + 0.14 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.8), { part: 'tail', wx: 1.15, amp: 0.45, stops: [C.jade, C.gold, C.f1, C.goldL], glow: 0.3 }));
    /* floating gem between the antlers */
    const gem = part(new THREE.OctahedronGeometry(0.09), C.gem, { part: 'head', ow: 1.14, mat: { emissive: new THREE.Color(0x2fd090), emissiveIntensity: 0.45 } }); gem.scale.y = 1.5; H.crest.add(gem);
    fx.mats.push({ mat: gem.material, base: 0.45 });
    /* ring behind: a gold hoop, a thin jade hoop and eight small gold studs, slowly turning */
    const halo = new THREE.Group(); halo.position.set(0, 1.25, -0.8); g.add(halo);
    const ringMat = basic(C.gold, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.026, 6, 64), ringMat));
    const inner = new THREE.Group(); halo.add(inner);
    inner.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.01, 4, 64), basic(C.f2, { transparent: true, opacity: 0.6 })));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, d = new THREE.Mesh(fx.mote, basic(C.goldL)); d.scale.set(0.035, 0.05, 0.02); d.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0); d.rotation.z = a; inner.add(d); }
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, r = 0.75 + (i % 3) * 0.12; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 4) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.4, size: 0.03, sp: 0.22 + (i % 4) * 0.05, drift: 0.06, color: i % 2 ? C.glow : C.goldL }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      halo.rotation.z = now * 0.25; inner.rotation.z = -now * 0.5;
      ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh);
      gem.position.set(0, 0.46 + Math.sin(now * 2.2) * 0.03, -0.08); gem.rotation.y = now * 1.6;
      mane.scale.set(1 + Math.sin(now * 3.1) * 0.04, 1 + Math.sin(now * 2.3 + 1) * 0.03, 1 + Math.sin(now * 2.7) * 0.05);
      tail.children[0].scale.set(1 + Math.sin(now * 2.9 + 2) * 0.05, 1 + Math.sin(now * 2.1) * 0.04, 1);
    });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.05, 0.12); hand.rotation.set(0.2, 0, -0.55); handFoot.add(hand);
    return { g, body, centerY: 0.72, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.85, bouncy: 1, update };
  }

  LP.qilin = {
    label: '碧玉麒麟', name: '麟宝', element: '土', tier: 'rare',
    voice: { pitch: 1250, type: 'sine' },
    egg: { shell: 0x5cc497, spot: 0xf0c04e, glow: 0xffe38a },   /* jade body lightened a touch, the gold scale-rim / hoof colour, the pale-gold spirit-flame glow */
    hatchLine: '呦呦！小麟踏云而来，主人吉祥！',
    lines: {
      head: ['呦～', '摸摸麟角，好运加倍！', '今晚打几局？', '本麟可是瑞兽哦'],
      belly: ['鳞片会痒的啦！', '哈哈，别数我的鳞片', '肚子软软的，不是玉做的'],
      wing: ['耳朵一扇，祥云就来', '呼～抖抖鬃毛', '别揉乱我的鬃毛！'],
      tail: ['尾巴卷卷，福气圈圈！', '别拽，这是祥瑞尾巴', '哼，转一圈给你看'],
      pet: ['呦呦…好舒服', '主人的手好暖', '再摸摸鬃毛嘛'],
      eat: ['好甜！灵气满满', '嗝～吐出一朵小云', '灵果最好吃了'],
      catch: ['接住啦！踏云一跃！', '瑞兽接杀，稳！', '再来一个！'],
      win: ['麒麟送福，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（祥云飘飘）']
    },
    stageNotes: {
      baby: '圆滚滚的小麒麟崽：大脑袋、两颗软软的金色鹿角芽、头顶一撮卷毛，四条小短腿踩着金色小蹄，尾巴卷成一个圈。',
      adult: '四脚站立的碧玉麒麟：一对金色分叉大鹿角，脑后一圈奶白卷鬃，两肋一排金边鱼鳞，后蹄燃着小小金焰，狮子般翘起的金尖尾簇。',
      ascend: '踏着祥云昂首腾跃，前蹄高抬、胸口挺起，整片鬃毛化作一道金色灵焰向后飞扬，尾巴也燃成大火焰，更大的鹿角通体发光、角间浮着翠玉，身后金环缓缓旋转。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
