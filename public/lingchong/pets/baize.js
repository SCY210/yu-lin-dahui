/* 昆仑白泽 — 昆仑四灵·首领战第一名 (fire): the sage beast of Kunlun who knows all things, built on the qilin's frame (pets/qilin.js) in the
   house chibi style — a snow-white coat, big branching sky-blue antlers, a gold 天眼 mark on the brow, sapphire eyes, a white
   goat beard, a full mane of white cloud curls tipped blue, slim legs with white feathering and blue hooves, a plumed cloud tail;
   ascended it strides on a cloud wreathed in blue spirit fire, a ring of light behind it and the 白泽图 scroll unrolled at its side. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* main jade (with a pale mint face tint), cream, gold accent; the spirit glow is a pale gold so it reads against the jade */
  const C = {
    /* names kept from the qilin frame: jade = the white coat, jadeD = silver-blue stockings, gold* = the sky-blue accent */
    jade: 0xedf2fa, jadeD: 0xaebfdc, mint: 0xffffff, cream: 0xffffff, gold: 0x76a3f0, goldD: 0x4568c4, goldL: 0xcfe0ff,
    nose: 0x34405e, mouth: 0x9a3b4b, earIn: 0xffd6e0, iris: 0x2f5fc4, glow: 0xcfe3ff, f0: 0xffffff, f1: 0xcfe3ff, f2: 0x6f9cf5, flameE: 0x8fb6ff, gem: 0xffd76a, cloud2: 0xdbe6f6,
    sun: 0xf5c84c, sunL: 0xfff0b8, scroll: 0xf6eccf, ink: 0x4a5a80, wood: 0x7a5232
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
  /* a leaf / tuft / scale: unit sphere pinched to a soft point at +y */
  function leafGeo(K, ws, hs) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.75 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  /* flat eye decal: a disc whose rim is pushed back to z=-1 so, once scale.z is set to the skull's sag, it hugs the curved head */
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  function makeFx(K) {
    const { THREE, vgrad } = K;
    const fx = {
      flames: [], mats: [], motes: [], bob: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 14, 10), bead: new THREE.SphereGeometry(1, 10, 6),
      leaf: leafGeo(K, 10, 8), scale: leafGeo(K, 8, 5), tip: new THREE.SphereGeometry(1, 6, 4), disc: capGeo(K, 22), dot: capGeo(K, 10),
      hoof: vgrad(new THREE.CylinderGeometry(1, 1.12, 1, 12), C.goldD, C.gold, -0.5, 0.5)
    };
    /* skull: jade, fading to pale mint on the lower face */
    fx.skull = paint(K, new THREE.SphereGeometry(1, 44, 34), [C.jade, C.mint], (i, p) => (-p.getY(i) * 1.1 + p.getZ(i) * 0.4 - 0.25) / 0.35);
    /* torso / neck: jade with a broad cream underside and chest */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 40, 30), [C.jade, C.cream], (i, p) => (-p.getY(i) * 0.95 + p.getZ(i) * 0.3 - 0.22) / 0.08);
    fx.limb = new THREE.SphereGeometry(1, 14, 10);
    /* shin: its local +y points at the hoof, so the darker jade stocking covers the lowest part of the leg */
    fx.shin = vgrad(new THREE.SphereGeometry(1, 12, 10), C.jade, C.jadeD, -0.34, -0.22);
    fx.iris = vgrad(capGeo(K, 22), C.iris, 0x8cc4ff, 0.1, -0.9);
    return fx;
  }
  /* a flame tongue (teardrop lathe, base at the origin, tip at +y): white core at the base -> gold -> orange at the tip */
  function flameGeo(K) {
    const { THREE } = K, pts = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t)); }
    const geo = new THREE.LatheGeometry(pts, 12), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.14 * Math.pow(p.getY(i), 2.2));
    geo.computeVertexNormals();
    return paint(K, geo, [C.f0, C.f1, C.gold, C.f2], (i, pos) => Math.pow(pos.getY(i), 0.85));
  }
  /* one flame tongue aimed along dir; the list keeps it for the flicker */
  function flameOn(K, fx, parent, at, dir, R, H, o) {
    const { THREE, V } = K;
    if (!fx.flameG) fx.flameG = flameGeo(K);
    const holder = new THREE.Group(); holder.position.copy(at); holder.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); if (o.roll) holder.rotateY(o.roll); parent.add(holder);
    const m = K.part(fx.flameG, 0xffffff, { part: o.part, ow: 1.1, mat: { vertexColors: true, emissive: new THREE.Color(C.flameE), emissiveIntensity: 0.3 } });
    m.scale.set(R, H, R * 0.8); holder.add(m); fx.mats.push({ mat: m.material, base: 0.3 });
    (fx.tongues = fx.tongues || []).push({ m, R, H, ph: fx.tongues.length * 1.37 });
    return holder;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
  /* tube along a curve whose radius follows prof(t), coloured along its length, with a slightly fatter back-face tube as its ink outline */
  function tube(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 8;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = prof(t) + add; curve.getPointAt(t, c);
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
  /* a 祥云 cloud curl: a tapering lock that runs out along dir and rolls up into a spiral on the `roll` side */
  function curlOn(K, fx, parent, at, dir, roll, o) {
    const { V } = K, U = dir.clone().normalize(), W = roll.clone().addScaledVector(U, -roll.dot(U)).normalize();
    const L = o.len, rc = o.rc, pts = [], P = (u, v) => at.clone().addScaledVector(U, u).addScaledVector(W, v);
    pts.push(P(-L * 0.15, 0), P(L * 0.4, 0));
    const turns = o.turns || 1.6;
    for (let i = 0; i <= 7; i++) { const f = i / 7 * turns * Math.PI, k = 1 - 0.5 * f / (2 * Math.PI); pts.push(P(L + rc * k * Math.sin(f), rc - rc * k * Math.cos(f))); }
    const r0 = o.r, prof = o.prof || (t => r0 * (t < 0.3 ? 1 : 1 - 0.65 * (t - 0.3) / 0.7));
    const tb = tube(K, fx, pts, prof, o.stops || [C.cream, C.cream, C.goldL], { part: o.part || 'wing', segs: o.segs || 16, rad: 6, mat: o.mat, ow: 0.012 });
    parent.add(tb.m); return tb.m;
  }

  /* ---------- ellipsoid helpers: features sit on a skull / torso surface ---------- */
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  function ellFace(o, E, yaw, pitch) {
    const nx = Math.cos(pitch) * Math.sin(yaw) / E.a, ny = Math.sin(pitch) / E.b, nz = Math.cos(pitch) * Math.cos(yaw) / E.c;
    faceOut(o, Math.atan2(nx, nz), Math.atan2(ny, Math.hypot(nx, nz)));
  }
  /* a jade scale plate edged in gold, lying on a body surface, its point downward */
  function scaleOn(K, fx, parent, E, yaw, pitch, k, o) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(ellAt(K, E, yaw, pitch, o.d || 0.99)); ellFace(grp, E, yaw, pitch); grp.rotateZ(Math.PI + (o.tilt || 0)); parent.add(grp);
    /* gold outline only: the plate inside is the body's own jade */
    const rim = part(fx.scale, C.gold, { part: 'belly', ow: 1.1, mat: o.rimMat }); rim.scale.set(0.085 * k, 0.11 * k, 0.025 * k); grp.add(rim);
    const plate = part(fx.scale, C.jade, { part: 'belly', outline: false, mat: o.mat }); plate.scale.set(0.066 * k, 0.088 * k, 0.026 * k); plate.position.set(0, 0.008 * k, 0.008 * k); grp.add(plate);
  }

  /* a row of small gold-edged plates along the spine */
  function ridgeOn(K, fx, frame, E, o) {
    [0.95, 0.65, 0.35].forEach((p, i) => {
      const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(ellAt(K, E, Math.PI, p, 0.97)); ellFace(grp, E, Math.PI, p); grp.rotateX(-1.25); frame.add(grp);
      const k = 1 - i * 0.12, rim = part(fx.scale, C.gold, { part: 'belly', ow: 1.1, mat: o.rimMat }); rim.scale.set(0.07 * k, 0.1 * k, 0.03 * k); rim.position.y = 0.05 * k; grp.add(rim);
      const pl = part(fx.scale, C.jadeD, { part: 'belly', outline: false, mat: o.mat }); pl.scale.set(0.05 * k, 0.075 * k, 0.032 * k); pl.position.set(0, 0.04 * k, 0.006); grp.add(pl);
    });
  }
  /* ---------- head: round jade skull, big low eyes, a deer-like mint muzzle with nostrils, leaf ears ---------- */
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK, mix } = K, mat = o.mat || {};
    const head = new THREE.Group(); head.position.copy(o.pos); body.add(head);
    const E = { a: o.r * 1.04, b: o.r * 0.95, c: o.r * 0.97, x: 0, y: o.cy, z: 0 };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    /* eyes: decals hugging the skull — ink rim, deep jade iris, big pupil, gold and white glints */
    const eyes = [], blush = [], z = o.eye, R = o.r;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(ellAt(K, E, 0.4 * s, -0.04, 1.004)); faceOut(e, 0.4 * s * 0.85, -0.04); head.add(e); eyes.push(e);
      const dec = (geo, c, a, b, zz, x, y) => { const m = new THREE.Mesh(geo, basic(c)); m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m); };
      dec(fx.disc, INK, 0.08 * z, 0.094 * z, 0);
      { const m = new THREE.Mesh(fx.iris, basic(0xffffff, { vertexColors: true })); m.scale.set(0.066 * z, 0.08 * z, 0.08 * z * 0.08 * z / (2 * R)); m.position.z = 0.003; e.add(m); }
      dec(fx.disc, INK, 0.05 * z, 0.062 * z, 0.006, 0, 0.006 * z);
      dec(fx.dot, 0xffffff, 0.026 * z, 0.028 * z, 0.009, 0.022 * z, 0.03 * z);
      dec(fx.dot, o.glint || C.goldL, 0.014 * z, 0.014 * z, 0.009, -0.022 * z, -0.034 * z);
      const b = new THREE.Mesh(fx.bead, basic(0xff8a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(ellAt(K, E, 0.7 * s, -0.3, 0.995)); b.rotation.y = 0.65 * s; head.add(b); blush.push(b);
    }
    /* muzzle: a soft mint deer muzzle growing out of the lower face, a dark jade nose pad on its tip, a small smile */
    const mr = o.muz, M = ellAt(K, E, 0, -0.34, 0.74);
    const SE = { a: mr * 1.0, b: mr * 0.72, c: mr * o.muzL, x: 0, y: M.y, z: M.z + mr * 0.2 };
    const snout = part(fx.ball, mix(C.mint, C.cream, 0.6), { part: 'head', ow: 1.07, mat }); snout.scale.set(SE.a, SE.b, SE.c); snout.position.set(0, SE.y, SE.z); snout.rotation.x = 0.12; head.add(snout);
    const pad = new THREE.Mesh(fx.bead, basic(C.nose)); pad.scale.set(mr * 0.42, mr * 0.22, mr * 0.2); pad.position.copy(ellAt(K, SE, 0, 0.32, 0.97)); ellFace(pad, SE, 0, 0.32); head.add(pad);
    const phl = new THREE.Mesh(fx.tip, basic(0xffffff)); phl.scale.set(mr * 0.1, mr * 0.05, mr * 0.04); phl.position.copy(pad.position).add(K.V(mr * 0.12, mr * 0.1, mr * 0.12)); head.add(phl);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(mr * 0.26, mr * 0.04, 3, 10, Math.PI), basic(INK));
    smile.position.copy(ellAt(K, SE, 0, -0.28, 1.0)); smile.rotation.set(0.5, 0, Math.PI); head.add(smile);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(mr * 0.5, mr * 0.26, mr * 0.5); inside.position.set(0, SE.y - SE.b * 0.6, SE.z + SE.c * 0.25); head.add(inside);
    /* jaw: a chin tucked under the muzzle that drops open */
    const jaw = new THREE.Group(); jaw.position.set(0, SE.y - SE.b * 0.55, SE.z - SE.c * 0.3); head.add(jaw);
    const chin = part(fx.ball, mix(C.mint, C.cream, 0.6), { part: 'head', ow: 1.08, mat }); chin.scale.set(mr * 0.62, mr * 0.28, mr * 0.6); chin.position.set(0, mr * 0.02, SE.c * 0.42); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, SE.y - SE.b * 0.4, SE.z + SE.c + 0.06); head.add(mouth);
    /* ears = "wings": leaf ears sticking out sideways, inner ear cream-pink, flick upward when flapped */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.copy(ellAt(K, E, 1.18 * s, o.earPitch, 0.86)); w.userData.s = s; head.add(w);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(0, s * 0.4, -s * (Math.PI / 2 - o.earUp)); w.add(eb);
      const ear = part(fx.leaf, C.jade, { part: 'wing', ow: 1.1, mat }); ear.scale.set(o.earW, o.earL * 0.5, o.earW * 0.42); ear.position.y = o.earL * 0.5; eb.add(ear);
      const inner = part(fx.bead, C.earIn, { part: 'wing', outline: false }); inner.scale.set(o.earW * 0.55, o.earL * 0.3, o.earW * 0.15); inner.position.set(0, o.earL * 0.46, o.earW * 0.3); eb.add(inner);
      wings.push(w);
    }
    const crest = new THREE.Group(); crest.position.copy(ellAt(K, E, 0, 1.0, 0.92)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head, E, SE, mr, eyes, blush, jaw, mouth, wings, crest, top };
  }
  /* the 天眼 on the brow: a gold vertical almond with a sky-blue pupil-gem, the mark of the beast that sees all things */
  function eyeMark(K, fx, H, k, glow) {
    const { THREE, basic } = K, grp = new THREE.Group(); grp.position.copy(ellAt(K, H.E, 0, 0.46, 1.0)); faceOut(grp, 0, 0.46); H.head.add(grp);
    const R = Math.min(H.E.a, H.E.b), sag = a => a * a / (2 * R);
    const lay = (c, a, b, z, mat) => { const m = new THREE.Mesh(fx.disc, mat || basic(c)); m.scale.set(a, b, sag(Math.max(a, b))); m.position.z = z; grp.add(m); return m; };
    lay(K.INK, 0.034 * k, 0.07 * k, 0);
    const gm = glow ? K.toon(C.sun, { emissive: new THREE.Color(C.sun), emissiveIntensity: glow }) : basic(C.sun);
    if (glow) fx.mats.push({ mat: gm, base: glow });
    lay(C.sun, 0.026 * k, 0.06 * k, 0.002, gm);
    lay(C.gold, 0.014 * k, 0.026 * k, 0.004);
    lay(0xffffff, 0.006 * k, 0.008 * k, 0.006).position.set(0.004 * k, 0.008 * k, 0.006);
    return grp;
  }
  /* goat beard under the chin: a white lock tipped blue that curls forward at the end; it rides the jaw */
  function beardOn(K, fx, H, k, mat) {
    const { V } = K;
    curlOn(K, fx, H.jaw, V(0, -H.mr * 0.12, H.SE.c * 0.38), V(0, -1, 0.2), V(0, 0, 1), { len: 0.15 * k, rc: 0.05 * k, r: 0.05 * k, part: 'head', segs: 14, turns: 1.3, stops: [C.cream, C.goldL, C.gold], mat });
  }
  /* sky-blue antler, branching: a tapering beam swept up and back with forks, each tip a pale bead */
  function bigAntlers(K, fx, H, k, o) {
    for (const s of [-1, 1]) antler(K, fx, H.crest, s, k, o);
  }
  /* cloud mane: a narrow scalloped crest running from the crown down the back of the neck, rolling into a curl at its end */
  function maneOn(K, fx, H, pts, o) {
    const m = ribbon(K, fx, pts, o.prof, { part: 'wing', wx: o.wx || 0.85, lobes: o.lobes || 5, amp: 0.4, stops: [C.cream, C.cream, C.goldL, C.gold], segs: o.segs || 18, rad: 8, mat: o.mat });
    H.head.add(m);
    return m;
  }
  /* gold antler swept back like a dragon's: a curved beam with tines and rounded tips */
  function antler(K, fx, parent, s, k, o) {
    const { V, part } = K, P = (x, y, z) => V(s * x * k, y * k, z * k), mat = o.mat;
    const end = P(0.32, 0.52, -0.3);
    const tk = o.tk || 1;
    const beam = tube(K, fx, [P(0.1, -0.06, 0.04), P(0.13, 0.1, 0), P(0.2, 0.26, -0.08), P(0.27, 0.4, -0.18), end], t => (0.046 - 0.02 * t) * k * tk, [0xeaf1ff, C.goldL, C.gold], { part: 'head', segs: 12, rad: 7, mat, ow: 0.016 });
    parent.add(beam.m);
    const tips = [end];
    for (const [t, d] of o.tines) {
      const a = beam.curve.getPointAt(t), b = a.clone().add(P(d[0], d[1], d[2])), mid = a.clone().lerp(b, 0.5).add(P(d[0] * 0.15, 0.02, 0));
      parent.add(tube(K, fx, [a, mid, b], u => (0.032 - 0.01 * u) * k * (o.fk || 1), [C.goldL, C.gold], { part: 'head', segs: 5, rad: 6, mat, ow: 0.015 }).m);
      tips.push(b);
    }
    for (const t of tips) { const r = part(fx.tip, C.gold, { part: "head", ow: 1.18, mat }); r.scale.setScalar(0.026 * k * (o.fk || 1)); r.position.copy(t); parent.add(r); }
  }
  /* deer leg from shoulder S through knee Kn to hoof Hf: thigh, slim shin, cream fetlock tuft, gold hoof. Returns the hoof group. */
  function legOn(K, fx, body, S, Kn, Hf, o) {
    o = o || {};
    const { THREE, part, V, basic, INK } = K, up = V(0, 1, 0), mat = o.mat;
    [[S, Kn, o.tr || 0.12, fx.limb], [Kn, Hf, o.sr || 0.07, fx.shin]].forEach(([a, b, r, geo]) => {
      const shin = geo === fx.shin, d = b.clone().sub(a), L = d.length(), m = part(geo, shin ? 0xffffff : o.color || C.jade, { part: 'belly', mat: shin ? Object.assign({ vertexColors: true }, mat || {}) : mat, ow: 1.1 });
      m.scale.set(r, L * 0.5 + r * 0.6, r * 1.05); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); body.add(m);
    });
    const foot = new THREE.Group(); foot.position.copy(Hf); foot.quaternion.setFromUnitVectors(V(0, -1, 0), Hf.clone().sub(Kn).normalize()); body.add(foot);
    const hs = o.hoof || 0.085;
    const hoof = part(fx.hoof, 0xffffff, { part: 'belly', ow: 1.1, mat: Object.assign({ vertexColors: true }, mat || {}) }); hoof.scale.set(hs, hs * 1.05, hs); hoof.position.y = -hs * 0.2; foot.add(hoof);
    const cleft = new THREE.Mesh(fx.tip, basic(INK)); cleft.scale.set(hs * 0.08, hs * 0.42, hs * 0.08); cleft.position.set(0, -hs * 0.2, hs * 1.06); foot.add(cleft);
    if (o.tuft) { const t = part(fx.leaf, C.cream, { part: 'belly', ow: 1.1, mat }); t.scale.set(hs * 0.7, hs * 1.3, hs * 0.5); t.position.set(0, hs * 0.75, -hs * 0.75); t.rotation.x = -2.2; foot.add(t); }
    return foot;
  }
  /* cloud-tuft tail: a jade tube from the rump ending in a plume of cream cloud curls */
  function tailOn(K, fx, body, at, pts, o) {
    const { THREE, V, part } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    const tt = tube(K, fx, pts, t => o.r0 + (o.r1 - o.r0) * t, [C.jade, C.jade], { part: 'tail', segs: 12, rad: 8, mat: o.mat });
    tail.add(tt.m);
    const end = tt.curve.getPointAt(1), tan = tt.curve.getTangentAt(1);
    if (!fx.tuft) fx.tuft = K.vgrad(leafGeo(K, 10, 8), C.cream, C.gold, 0.2, 1);
    const base = part(fx.tuft, 0xffffff, { part: 'tail', ow: 1.08, mat: Object.assign({ vertexColors: true }, o.mat || {}) }); base.scale.set(o.k * 0.55, o.k * 0.9, o.k * 0.5);
    base.quaternion.setFromUnitVectors(V(0, 1, 0), tan); base.position.copy(end).addScaledVector(tan, o.k * 0.5); tail.add(base);
    const side = V(1, 0, 0);
    o.curls.forEach(([dx, dy, dz, k, rollSide]) => {
      const dir = tan.clone().add(V(dx, dy, dz)).normalize(), roll = rollSide === 0 ? V(0, 0, 1) : side.clone().multiplyScalar(rollSide);
      curlOn(K, fx, tail, end.clone().addScaledVector(tan, o.k * 0.55), dir, roll, { len: 0.2 * k, rc: 0.075 * k, r: 0.065 * k, part: 'tail', mat: o.mat, stops: [C.cream, C.cream, C.gold] });
    });
    return tail;
  }
  /* per-frame: glow pulses, clouds bob, motes rise; brightness follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.55 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat, pulse = 0.85 + 0.15 * Math.sin(now * 4);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) { c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp; c.o.rotation.y = Math.sin(now * c.sp * 0.5 + c.ph) * c.spin; }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.8) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a round fawn-like calf — big head, little deer muzzle, two gold antler buds, a cream forelock curl, stubby gold-hoofed legs, a curly cloud tail ---------- */
  function buildBaby(K) {
    const { THREE, part, V, mix } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.85);
    const body = new THREE.Group(); g.add(body);
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(0.38, 0.34, 0.44); torso.position.set(0, 0.44, -0.08); body.add(torso);
    let handFoot = null;
    [[0.17, 0.16], [-0.17, 0.16], [0.19, -0.3], [-0.19, -0.3]].forEach(([x, z], i) => {
      const f = legOn(K, fx, body, V(x, 0.36, z), V(x, 0.2, z), V(x, 0.07, z + 0.01), { tr: 0.11, sr: 0.075, hoof: 0.075 });
      if (i === 0) handFoot = f;
    });
    const H = headOn(K, fx, body, { pos: V(0, 0.74, 0.14), r: 0.46, cy: 0.22, eye: 1.45, blushR: 0.085, muz: 0.13, muzL: 1.35, earPitch: 0.18, earUp: -0.15, earL: 0.26, earW: 0.11, topY: 0.95 });
    /* two soft antler buds and a cream forelock curl between them */
    bigAntlers(K, fx, H, 0.55, { tk: 1.35, fk: 1.35, tines: [[0.55, [-0.05, 0.12, 0.06]]] });
    eyeMark(K, fx, H, 1.4);
    beardOn(K, fx, H, 0.65);
    curlOn(K, fx, H.crest, V(0, -0.02, 0.02), V(0, 1, 0.25), V(0, 0, 1), { len: 0.1, rc: 0.06, r: 0.055, part: 'head', segs: 14 });
    /* two little mane curls behind the head */
    maneOn(K, fx, H, [V(0, 0.56, -0.1), V(0, 0.5, -0.3), V(0, 0.32, -0.44), V(0, 0.14, -0.5), V(0, 0.12, -0.6), V(0, 0.22, -0.62)],
      { prof: t => 0.03 + 0.1 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.3)), 0.7), lobes: 3, segs: 14 });
    /* curly tail with a small cloud tuft */
    const tail = tailOn(K, fx, body, V(0, 0.5, -0.48), [V(0, 0, 0.04), V(0, 0.06, -0.08), V(0, 0.18, -0.12), V(0, 0.26, -0.08)],
      { r0: 0.05, r1: 0.04, k: 0.08, curls: [[0, 0.3, 0.6, 0.75, 0]] });
    mote(K, fx, H.crest, { x: 0.12, y: 0.1, z: 0, rise: 0.25, size: 0.018, sp: 0.5, color: C.goldL });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.1); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); handFoot.add(hand);
    return { g, body, centerY: 0.46, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.85, bouncy: 1.45, update: animate(fx) };
  }

  /* ---------- 成年: a proud standing qilin — swept-back gold antlers, cloud-curl mane and goatee, gold-rimmed scale plates, slim deer legs with gold hooves, cloud-tuft tail ---------- */
  function buildAdult(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const E = { a: 0.36, b: 0.34, c: 0.52, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.7, -0.08); body.add(frame);
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    /* a short neck rising from the chest */
    const neck = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); neck.scale.set(0.2, 0.3, 0.21); neck.position.set(0, 0.95, 0.27); neck.rotation.x = 0.55; body.add(neck);
    let handFoot = null;
    [[0.19, 0.24], [-0.19, 0.24], [0.2, -0.36], [-0.2, -0.36]].forEach(([x, z], i) => {
      const hind = i >= 2, f = legOn(K, fx, body, V(x, 0.62, z), V(x, 0.34, z + (hind ? -0.04 : 0.02)), V(x, 0.09, z), { tr: hind ? 0.13 : 0.11, sr: 0.065, hoof: 0.08, tuft: true });
      if (i === 0) handFoot = f;
    });
    const H = headOn(K, fx, body, { pos: V(0, 1.12, 0.38), r: 0.44, cy: 0.18, eye: 1.2, blushR: 0.07, muz: 0.14, muzL: 1.25, earPitch: 0.22, earUp: 0.05, earL: 0.28, earW: 0.11, topY: 1.15 });
    /* antlers 15% shorter, with short thick forks */
    bigAntlers(K, fx, H, 1.05, { tk: 1.1, fk: 1.15, tines: [[0.3, [-0.05, 0.13, 0.07]], [0.55, [0.1, 0.08, 0.02]], [0.8, [-0.03, 0.1, 0.03]]] });
    eyeMark(K, fx, H, 1.3);
    beardOn(K, fx, H, 1);
    /* mane: a row of small cream cloud curls running down the back of the head and along the spine */
    const curlO = { len: 0.1, rc: 0.06, r: 0.055, part: 'wing', segs: 14, stops: [C.cream, C.goldL, C.gold] };
    [0.75, 0.42, 0.1].forEach(p => curlOn(K, fx, H.head, ellAt(K, H.E, Math.PI, p, 0.96), V(0, 0.35, -1), V(0, 1, 0), curlO));
    /* a fuller, lion-like mane: two more curls on each side behind the cheeks */
    for (const s of [-1, 1]) [0.45, 0.05].forEach(p => curlOn(K, fx, H.head, ellAt(K, H.E, Math.PI - s * 0.8, p, 0.95), V(s * 0.7, 0.2, -1), V(0, 1, 0), curlO));
    [1.2, 1.5].forEach(p => curlOn(K, fx, frame, ellAt(K, E, 0, p, 0.96), V(0, 0.45, -1), V(0, 1, 0), curlO));
    /* tail: a jade tube lifting from the rump into a cream cloud plume */
    const tail = tailOn(K, fx, body, V(0, 0.8, -0.56), [V(0, 0, 0.05), V(0, 0.06, -0.12), V(0.04, 0.24, -0.22), V(0.08, 0.42, -0.2)],
      { r0: 0.07, r1: 0.05, k: 0.12, curls: [[0, 0.2, -0.4, 1.1, 0], [0.7, -0.1, -0.3, 0.9, 1], [-0.7, -0.1, -0.3, 0.9, -1]] });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); handFoot.add(hand);
    return { g, body, centerY: 0.68, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1, footprint: 1.05, bouncy: 1, update: animate(fx) };
  }

  /* one cohesive flowing flame (or, with o.lobes, a scalloped cloud crest): a tube whose radius follows prof(t), stretched sideways by wx, with flame ridges that grow toward the tip */
  function ribbon(K, fx, pts, prof, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 22, rad = o.rad || 12;
    /* three flame tongues that twist along the length and sharpen toward the tip */
    const ridge = o.lobes ? (t, j) => Math.abs(Math.sin(t * Math.PI * o.lobes)) * 1.6 - 0.8 : (t, j) => Math.pow(Math.min(1, t * 1.6), 0.7) * Math.sin(3 * (j / rad) * Math.PI * 2 + t * 13);
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) {
          const v = i * (rad + 1) + j, r = prof(t) * (1 + (o.amp || 0.3) * ridge(t, j % rad)) + add;
          p.setXYZ(v, c.x + (p.getX(v) - c.x) * r * (o.wx || 1), c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };
    const geo = paint(K, make(0), o.stops, i => { const t = Math.floor(i / (rad + 1)) / segs; return t * 0.8 + 0.2 * Math.max(0, ridge(t, i % (rad + 1) % rad)); });
    const mat = o.glow ? { vertexColors: true, emissive: new THREE.Color(C.flameE), emissiveIntensity: o.glow } : Object.assign({ vertexColors: true }, o.mat || {});
    const m = new THREE.Mesh(geo, K.toon(0xffffff, mat));
    m.userData.part = o.part;
    const ol = new THREE.Mesh(make(0.016), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (mat.emissive) fx.mats.push({ mat: m.material, base: mat.emissiveIntensity });
    return m;
  }
  /* a 祥云 cloud: a row of soft puffs with a curl rolling up at each end; bobs gently */
  function cloudOn(K, fx, parent, pos, k, puffs) {
    const { THREE, part, V } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    const mat = { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 };
    if (!fx.cloud) fx.cloud = K.vgrad(new THREE.SphereGeometry(1, 12, 8), C.cloud2, 0xffffff, -0.6, 0.4);
    puffs.forEach(([x, y, z, r]) => { const b = part(fx.cloud, 0xffffff, { mat }); b.scale.set(r * k, r * k * 0.62, r * k * 0.85); b.position.set(x * k, y * k, z * k); grp.add(b); });
    fx.bob.push({ o: grp, y: pos.y, amp: 0.025, sp: 2.2, ph: fx.bob.length * 1.3, spin: 0.08 });
    return grp;
  }

  /* the 白泽图: an unrolled scroll, two wooden rods and pale paper ruled with blue ink */
  function scrollOn(K, parent, at, k) {
    const { THREE, part, basic } = K, grp = new THREE.Group(); grp.position.copy(at); parent.add(grp); K.fx(grp);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.5 * k, 0.3 * k), K.toon(C.scroll, { side: THREE.DoubleSide })); grp.add(paper);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.012 * k, 0.22 * k), basic(C.ink)); l.position.set((i - 2.5) * 0.065 * k, 0, 0.002); grp.add(l); }
    for (const s of [-1, 1]) { const rod = part(new THREE.CylinderGeometry(0.018 * k, 0.018 * k, 0.36 * k, 10), C.wood, { ow: 1.15 }); rod.position.x = s * 0.26 * k; grp.add(rod); }
    return grp;
  }

  /* ---------- 化形: striding through the sky on a 祥云 — head high, one fore-hoof raised, a flowing golden flame mane and flame tail, grand glowing antlers, a jade gem and a turning ring ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 };
    const g = new THREE.Group(); g.scale.setScalar(1.06);
    const body = new THREE.Group(); g.add(body);
    const E = { a: 0.36, b: 0.34, c: 0.52, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.82, -0.08); frame.rotation.x = -0.18; body.add(frame);
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, glowMat) }); torso.scale.set(E.a, E.b, E.c); frame.add(torso); fx.mats.push({ mat: torso.material, base: 0.1 });
    const neck = part(fx.torso, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, glowMat) }); neck.scale.set(0.2, 0.32, 0.21); neck.position.set(0, 1.12, 0.26); neck.rotation.x = 0.4; body.add(neck);
    /* legs mid-stride, all four hooves treading the cloud */
    const legs = [
      [V(0.19, 0.8, 0.22), V(0.2, 0.52, 0.34), V(0.2, 0.28, 0.3)],
      [V(-0.19, 0.76, 0.22), V(-0.2, 0.48, 0.28), V(-0.2, 0.26, 0.24)],
      [V(0.2, 0.78, -0.4), V(0.21, 0.5, -0.46), V(0.21, 0.27, -0.4)],
      [V(-0.2, 0.78, -0.4), V(-0.21, 0.52, -0.36), V(-0.21, 0.29, -0.48)]
    ];
    let handFoot = null;
    legs.forEach(([S, Kn, Hf], i) => { const f = legOn(K, fx, body, S, Kn, Hf, { tr: i >= 2 ? 0.13 : 0.11, sr: 0.065, hoof: 0.08, tuft: true, mat: glowMat }); if (i === 0) handFoot = f; });
    /* the cloud it rides on */
    cloudOn(K, fx, body, V(0, 0.14, -0.08), 0.2, [[0, 0, 0, 1.25], [-1.1, -0.15, 0.6, 0.95], [1.1, -0.12, 0.5, 0.95], [-0.9, -0.1, -1.4, 0.9], [0.95, -0.12, -1.3, 0.9]]);
    for (const s of [-1, 1]) curlOn(K, fx, body, V(0.38 * s, 0.1, -0.02), V(s, 0.1, 0), V(0, 1, 0), { len: 0.12, rc: 0.07, r: 0.06, part: 'belly', stops: [0xffffff, C.cloud2, C.goldL], mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } });
    /* head held high */
    const H = headOn(K, fx, body, { pos: V(0, 1.32, 0.38), r: 0.44, cy: 0.18, eye: 1.2, blushR: 0.07, muz: 0.14, muzL: 1.25, earPitch: 0.22, earUp: 0.25, earL: 0.28, earW: 0.11, topY: 1.3, mat: glowMat, glint: C.goldL });
    /* grand glowing antlers: bigger, three tines each */
    const amat = { emissive: new THREE.Color(C.gold), emissiveIntensity: 0.32 };
    for (const s of [-1, 1]) antler(K, fx, H.crest, s, 1.15, { mat: amat, tk: 1.1, fk: 1.2, tines: [[0.3, [-0.05, 0.13, 0.07]], [0.55, [0.1, 0.08, 0.02]], [0.8, [-0.03, 0.1, 0.03]]] });
    eyeMark(K, fx, H, 1.3, 0.6);
    beardOn(K, fx, H, 1, glowMat);
    /* mane: six separate flame tongues down the back of the head and neck, each leaning back */
    [[0.9, 0.17, 0.56], [0.55, 0.16, 0.54], [0.2, 0.14, 0.46]].forEach(([p, R, Hh], i) => {
      for (const s of i ? [-1, 1] : [0]) flameOn(K, fx, H.head, ellAt(K, H.E, Math.PI + s * 0.5, p, 0.92), V(s * 0.6, 0.75 - i * 0.12, -1), R * 0.8, Hh, { part: 'wing', roll: s * 0.3 });
    });
    flameOn(K, fx, frame, ellAt(K, E, 0, 1.25, 0.95), V(0, 0.8, -1), 0.1, 0.3, { part: 'wing' });
    /* tail: five flame tongues fanning up from the rump */
    const tail = new THREE.Group(); tail.position.set(0, 0.86, -0.58); body.add(tail);
    tail.add(tube(K, fx, [V(0, 0, 0.06), V(0, 0.03, -0.1), V(0, 0.1, -0.18)], () => 0.06, [C.jade, C.jade], { part: 'tail', segs: 6, rad: 8, mat: glowMat }).m);
    [[-0.5, 0.3, 0.09, 0.36], [-0.22, 0.75, 0.11, 0.5], [0, 1, 0.13, 0.62], [0.22, 0.75, 0.11, 0.5], [0.5, 0.3, 0.09, 0.36]].forEach(([x, y, R, Hh]) =>
      flameOn(K, fx, tail, V(x * 0.08, 0.1, -0.18), V(x, y, -0.9 + y * 0.3), R, Hh, { part: 'tail' }));
    /* floating gem between the antlers */
    const gem = part(new THREE.OctahedronGeometry(0.09), C.gem, { part: 'head', ow: 1.14, mat: { emissive: new THREE.Color(C.sun), emissiveIntensity: 0.45 } }); gem.scale.y = 1.5; H.crest.add(gem);
    fx.mats.push({ mat: gem.material, base: 0.45 });
    /* ring behind: a gold hoop, a thin inner hoop and eight small gold studs, slowly turning */
    const halo = new THREE.Group(); halo.position.set(0, 1.2, -0.85); g.add(halo);
    const ringMat = basic(C.gold, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.04, 6, 56), ringMat));
    const inner = new THREE.Group(); halo.add(inner);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, d = new THREE.Mesh(fx.mote, basic(C.goldL)); d.scale.set(0.04, 0.06, 0.025); d.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0); d.rotation.z = a; inner.add(d); }
    K.fx(halo);
    /* the 白泽图 floating unrolled at its side */
    const scroll = scrollOn(K, g, V(0.78, 0.98, 0.12), 1); scroll.rotation.y = -0.55;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.8 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.4 + (i % 3) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.3, size: 0.03, sp: 0.22 + (i % 3) * 0.05, drift: 0.06, color: i % 2 ? C.glow : C.goldL }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      halo.rotation.z = now * 0.25; inner.rotation.z = -now * 0.5;
      ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh);
      gem.position.set(0, 0.46 + Math.sin(now * 2.2) * 0.03, -0.1); gem.rotation.y = now * 1.6; scroll.position.y = 0.98 + Math.sin(now * 1.6 + 1) * 0.03;
      fx.tongues.forEach(f => { const k = 0.08 * Math.sin(now * 8 + f.ph) + 0.04 * Math.sin(now * 19 + f.ph * 2); f.m.scale.set(f.R * (1 - k * 0.5), f.H * (1 + k), f.R * 0.8 * (1 - k * 0.5)); });
    });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); handFoot.add(hand);
    return { g, body, centerY: 0.82, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.85, bouncy: 1, update };
  }

  LP.baize = {
    label: '昆仑白泽', name: '白泽', element: '火', tier: 'gift',
    voice: { pitch: 880, type: 'sine' },
    egg: { shell: 0xf3f5fa, spot: 0x6c83ad, glow: 0x8fb6ff },   /* white fur, the blue antlers, the blue spirit fire */
    hatchLine: '……你好呀。昆仑山上的事，我都知道哦。',
    lines: {
      head: ['嗯？', '小心别碰到角', '今晚打几局？我算算…', '额头的云纹会发光哦'],
      belly: ['嘿嘿，好痒', '胸毛最软了', '别挠啦！'],
      wing: ['耳朵听得见很远的声音', '别捏耳朵嘛', '我听见羽毛球的风声了'],
      tail: ['尾巴尖是灰色的', '别拽我尾巴', '尾巴扫扫～'],
      pet: ['好舒服…', '主人的手好暖', '再摸摸下巴'],
      eat: ['好吃！', '这颗灵果我认识，很甜', '嗝～'],
      catch: ['接住啦！', '我早就算到它会落在这儿', '再来一个！'],
      win: ['我就知道会赢', '主人好厉害！', '天下万物，今晚属你最强'],
      night: ['Zzz…（角尖亮着一点蓝光）']
    },
    stageNotes: {
      baby: '圆滚滚的小白泽：雪白的毛，一双蓝宝石似的大眼睛，额头正中一只金色的小天眼，头顶冒出两只分了一个小叉的天蓝色鹿角，下巴上一撮小小的白胡子，脑后两缕白色云卷鬃，四条小短腿踩着蓝色小蹄，尾巴尖一朵小云卷。',
      adult: '四脚站立的成年白泽：头顶一对高高的天蓝色分叉大鹿角，额头正中一只金色天眼，蓝宝石大眼睛，下巴垂着一缕白色山羊胡，脑后和两颊一圈蓝尖白云卷鬃，细长的腿配蓝蹄和白色蹄毛，尾巴末端一簇云卷。',
      ascend: '踏着一朵祥云昂首迈步，鬃毛和尾巴燃成蓝白色的灵火，更大的鹿角通体发光，额上天眼亮起金光，两角之间浮着一颗金珠，身后光环缓缓旋转，身旁浮着一卷展开的白泽图。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
