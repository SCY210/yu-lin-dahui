/* 霜月白狼 — 昆仑四灵（首领战奖励） wind pet: a chibi white wolf built on the fox spirit's frame (pets/fire.js) — snow-white coat with a
   silver-blue saddle, a longer wolf muzzle, upright pointed ears, amber eyes under a firm lid line, a crescent-moon mark,
   a thick frost mane and one big bushy tail with a grey tip; ascended it stands on a frost cloud before a full moon. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* palette: silver-blue saddle (fur), snow white (cream: face, chest, belly), pale socks, frost accents, plus ink */
  const C = {
    fur: 0xbac6d7, fur2: 0x9eadc3, sock: 0xf2f5fa, cream: 0xffffff, earIn: 0xffffff, nose: 0x2f3542, mouth: 0x9a3b4b,
    f0: 0xffffff, f1: 0xcfeaff, f2: 0x8fc4f0, glow: 0xbfe8ff, iris: 0xf2a93b, tip: 0x76849b, moon: 0xf5d36a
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
  const clamp01 = v => Math.min(1, Math.max(0, v));
  /* unit flame tongue: teardrop lathe, base at the origin, widest (radius 1) a third of the way up, tip at y=1 leaning a little to +x.
     Colour runs pale gold at the base -> orange -> red at the tip. */
  function flameGeo(K, radial, rows) {
    const { THREE } = K, pts = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t)); }
    const geo = new THREE.LatheGeometry(pts, radial), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.12 * Math.pow(p.getY(i), 2.2));
    geo.computeVertexNormals();
    return paint(K, geo, [C.f0, C.f1, C.f2], (i, pos) => Math.pow(pos.getY(i), 0.8));
  }
  /* a soft leaf / fur tuft: unit sphere pinched to a point at +y */
  function leafGeo(K, ws, hs, pinch) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - (pinch || 0.8) * Math.pow(Math.max(0, p.getY(i)), 1.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  /* flat eye decal: a disc whose rim is pushed back to z=-1 so, once scale.z is set to the skull's sag, it hugs the curved head */
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  /* shared geometry for one build: low segment counts, painted once */
  function makeFx(K) {
    const { THREE, vgrad } = K;
    const fx = { flames: [], mats: [], motes: [], sway: [], heat: 1,
      geo: flameGeo(K, 10, 8), moteGeo: new THREE.OctahedronGeometry(1, 0),
      ball: new THREE.SphereGeometry(1, 14, 10), bead: new THREE.SphereGeometry(1, 10, 6), leaf: leafGeo(K, 10, 8), disc: capGeo(K, 22), dot: capGeo(K, 10) };
    /* skull with a fox mask: orange crown, cream cheeks and lower face sweeping up behind the eyes */
    fx.skull = paint(K, new THREE.SphereGeometry(1, 44, 34), [C.fur, C.cream], (i, p) => {
      /* wolf mask: a silver cap over the crown and back of the head with a widow's peak down between the eyes; white face, cheeks and throat */
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), front = clamp01((z - 0.05) / 0.45);
      const line = -0.3 + front * (0.52 - 0.3 * clamp01(1 - Math.abs(x) / 0.12));
      return (line - y) / 0.04;
    });
    /* torso: fur with a cream chest and underside, a crisp edge between them */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 40, 30), [C.fur, C.cream], (i, p) => (p.getZ(i) * 0.9 - p.getY(i) * 0.75 - 0.35) / 0.08);
    /* sturdy leg: a rust sock on the lowest 30% only, fur above */
    fx.leg = vgrad(new THREE.SphereGeometry(1, 16, 14), C.sock, C.fur, 0.2, 0.7);
    /* ear: fur fading to a dark tip */
    const eg = new THREE.ConeGeometry(1, 1, 10, 1); eg.translate(0, 0.5, 0); fx.ear = vgrad(eg, C.fur, C.tip, 0.5, 1.0);
    const ig = new THREE.ConeGeometry(1, 1, 8, 1); ig.translate(0, 0.5, 0); fx.earIn = ig;
    return fx;
  }
  /* a flame: the returned holder carries position/orientation (base at its origin, pointing +y); the mesh inside flickers in update() */
  function flame(K, fx, R, H, o) {
    o = o || {};
    const { THREE } = K, holder = new THREE.Group(), gi = o.glow || 0.35;
    const m = K.part(fx.geo, 0xffffff, { part: o.part, ow: o.ow || 1.1, mat: { vertexColors: true, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: gi } });
    fx.mats.push({ mat: m.material, base: gi });
    m.scale.set(R, H, R * (o.flat || 1)); holder.add(m);
    const n = fx.flames.length;
    fx.flames.push({ m, R, H, F: o.flat || 1, ph: n * 1.71, sp: 7 + ((n * 0.37) % 1) * 4, sway: o.sway == null ? 0.08 : o.sway });
    return holder;
  }
  /* a rising ember mote (update() only moves and fades it) */
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.moteGeo, K.basic(o.color || C.f0, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.6, alpha: 0.85 }, o));
  }
  /* fluffy fox tail: a tube whose radius follows prof(t), with soft twisting fur ridges, coloured along its length; a fatter back-face tube is its ink outline */
  function foxTail(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 10;
    const ridge = (t, j) => 1 + 0.1 * Math.sin(Math.PI * t) * Math.sin((j / rad) * Math.PI * 2 * 3 + t * 9);
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j, r = prof(t) * ridge(t, j % rad) + add; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals();
      return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    m.userData.part = 'tail';
    const ol = new THREE.Mesh(make(o.ow || 0.016), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }
  /* one whole tail inside its own pivot group: fur tube + a flame tongue growing out of the burning tip; the pivot sways gently in update() */
  function tailOn(K, fx, parent, pts, o) {
    const piv = new K.THREE.Group(); parent.add(piv);
    const tt = foxTail(K, fx, pts, o.prof, o.stops || [C.cream, C.fur, C.fur, C.fur, C.fur2, C.tip], o);
    piv.add(tt.m);
    const end = tt.curve.getPointAt(1), tan = tt.curve.getTangentAt(1);
    fx.sway.push({ o: piv, ph: fx.sway.length * 1.9, amp: o.swing == null ? 0.05 : o.swing });
    return { piv, tip: end.clone().addScaledVector(tan, 0.04) };
  }

  /* ---------- head: skull is an ellipsoid {r, sx, sy, sz, cy}; features sit on its surface ---------- */
  const onSkull = (K, sk, yaw, pitch, d) => K.V(sk.r * sk.sx * Math.cos(pitch) * Math.sin(yaw) * d, sk.cy + sk.r * sk.sy * Math.sin(pitch) * d, sk.r * sk.sz * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  /* a fox head: masked skull, big low eyes, a pointed cream muzzle with a dark button nose, cheek ruffs, tall ears (the "wings") */
  function foxHead(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const head = new THREE.Group(); head.position.copy(o.pos); body.add(head);
    const sk = { r: o.r, sx: 1.12, sy: 0.93, sz: 0.95, cy: o.cy };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) });
    skull.scale.set(sk.r * sk.sx, sk.r * sk.sy, sk.r * sk.sz); skull.position.y = sk.cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    /* eyes: ink rim, amber iris, pupil, two glints — each eye centred on its own origin for blinking */
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(onSkull(K, sk, o.eyeYaw * s, o.eyePitch, 1.004)); faceOut(e, o.eyeYaw * s * 0.85, o.eyePitch); head.add(e); eyes.push(e);
      const R = sk.r * 0.95, sag = (a, b) => Math.max(a, b) * Math.max(a, b) / (2 * R), dec = (geo, c, a, b, zz, x, y) => {
        const m = new THREE.Mesh(geo, basic(c)); m.scale.set(a, b, sag(a, b)); m.position.set(x || 0, y || 0, zz); e.add(m); return m;
      };
      dec(fx.disc, INK, 0.088 * z, 0.102 * z, 0);
      dec(fx.disc, o.iris, 0.072 * z, 0.086 * z, 0.003);
      dec(fx.disc, INK, 0.056 * z, 0.068 * z, 0.006, 0, -0.01 * z);
      dec(fx.dot, 0xffffff, 0.026 * z, 0.029 * z, 0.009, 0.022 * z, 0.03 * z);
      dec(fx.dot, 0xffffff, 0.012 * z, 0.012 * z, 0.009, -0.024 * z, -0.036 * z);
      if (o.lid) {
        /* a firm upper lid: a thick ink arc over the top of the eye, heavier at the outer corner, and the eye tipped up at the outside */
        e.rotation.z = s * o.lid * 0.22;
        const arc = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 4, 18, Math.PI * 0.78), basic(INK));
        arc.scale.set(0.086 * z, 0.1 * z, 0.4 * z); arc.rotation.z = Math.PI * 0.11; arc.position.z = 0.004; e.add(arc);
        const flick = new THREE.Mesh(fx.bead, basic(INK)); flick.scale.set(0.026 * z, 0.01 * z, 0.006); flick.position.set(s * 0.088 * z, 0.03 * z, 0.004); flick.rotation.z = s * 0.5; e.add(flick);
      }
      const b = new THREE.Mesh(fx.bead, basic(0xff7a5c, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(onSkull(K, sk, 0.66 * s, o.eyePitch - 0.3, 0.995)); faceOut(b, 0.66 * s, o.eyePitch - 0.3); head.add(b); blush.push(b);
    }
    /* pointed muzzle: a pinched cream tuft pointing forward and a little down */
    const L = o.muzL, W = o.muzW, dip = 0.12;
    const M = onSkull(K, sk, 0, o.muzPitch, 0.86);
    /* a wolf's muzzle: a long blunt white snout (not the fox's pinched point) with a big black nose on the front */
    const fwd = K.V(0, -Math.sin(dip), Math.cos(dip)), tip = M.clone().addScaledVector(fwd, L * 0.9);
    const snout = part(fx.ball, C.cream, { part: 'head', ow: 1.1, mat }); snout.rotation.x = dip; snout.scale.set(W * 0.9, W * 0.68, L * 0.6); snout.position.copy(M).addScaledVector(fwd, L * 0.3); head.add(snout);
    const bridge = part(fx.ball, C.fur, { part: 'head', outline: false, mat }); bridge.rotation.x = dip - 0.12; bridge.scale.set(W * 0.34, W * 0.2, L * 0.55); bridge.position.copy(M).addScaledVector(fwd, L * 0.16).add(K.V(0, W * 0.52, 0)); head.add(bridge);
    const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.1 }); nose.scale.set(W * 0.34, W * 0.23, W * 0.22); nose.position.copy(tip).add(K.V(0, W * 0.3, -W * 0.08)); head.add(nose);
    const nhl = new THREE.Mesh(fx.bead, basic(0xffffff)); nhl.scale.set(W * 0.1, W * 0.06, W * 0.05); nhl.position.copy(nose.position).add(K.V(W * 0.08, W * 0.12, W * 0.16)); head.add(nhl);
    /* tiny "w" mouth under the nose */
    const w = new THREE.Group(); w.position.copy(M).addScaledVector(fwd, L * 0.62).add(K.V(0, -W * 0.5, 0)); w.rotation.x = 0.5; head.add(w);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(W * 0.17, W * 0.045, 3, 8, Math.PI), basic(INK)); a.rotation.z = Math.PI; a.position.x = s * W * 0.17; w.add(a); }
    /* jaw: a small cream chin under the muzzle; a dark mouth behind it shows when the page tips it open */
    const jaw = new THREE.Group(); jaw.position.copy(M).add(K.V(0, -W * 0.55, -L * 0.05)); head.add(jaw);
    const chin = part(fx.ball, C.cream, { part: 'head', ow: 1.12, mat }); chin.scale.set(W * 0.55, W * 0.3, L * 0.5); chin.position.z = L * 0.32; jaw.add(chin);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(W * 0.42, W * 0.22, L * 0.4); inside.position.copy(jaw.position).add(K.V(0, W * 0.12, L * 0.28)); head.add(inside);
    const mouth = new THREE.Object3D(); mouth.position.copy(tip).add(K.V(0, -W * 0.45, 0.05)); head.add(mouth);
    /* cheek ruffs: a cream fur point on each side, giving the face its fox diamond */
    for (const s of [-1, 1]) {
      const at = onSkull(K, sk, 1.08 * s, -0.5, 0.86), r = o.ruff;
      const t = part(fx.leaf, C.cream, { part: 'head', ow: 1.1, mat }); t.scale.set(r * 0.6, r, r * 0.42);
      const dir = K.V(s, -0.8, -0.1).normalize(); t.quaternion.setFromUnitVectors(K.V(0, 1, 0), dir); t.position.copy(at).addScaledVector(dir, r * 0.45); head.add(t);
    }
    /* tall fox ears: they fan outward when the page flaps them; flame tongues burn on their tips */
    const wings = [-1, 1].map(side => {
      const wg = new THREE.Group(); wg.position.copy(onSkull(K, sk, o.earYaw * side, o.earPitch, 0.8));
      wg.userData.s = -side; /* page sets rotation.z = s * angle; for an upright ear this sign makes a positive angle tip it outward */
      head.add(wg);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(-0.12, side * 0.32, -side * o.earTilt); wg.add(eb);
      const ear = part(fx.ear, 0xffffff, { part: 'wing', ow: 1.1, mat: Object.assign({ vertexColors: true }, mat) }); ear.scale.set(o.earR, o.earH, o.earR * 0.5); eb.add(ear);
      const inner = part(fx.earIn, C.earIn, { part: 'wing', outline: false }); inner.scale.set(o.earR * 0.6, o.earH * 0.7, o.earR * 0.22); inner.position.set(0, o.earH * 0.05, o.earR * 0.36); inner.rotation.x = -0.12; eb.add(inner);
      if (o.earGlow) { inner.material.emissive = new THREE.Color(C.f1); inner.material.emissiveIntensity = o.earGlow; fx.mats.push({ mat: inner.material, base: o.earGlow }); }
      /* the ear-tip flame sits down on the tip (its narrow base buried in the ear) so it never floats */
      if (o.earF) { const f = flame(K, fx, o.earF[0], o.earF[1], { part: 'wing', glow: o.earF[2] || 0.4, flat: 0.75, sway: 0.06 }); f.position.y = o.earH * 0.7; eb.add(f); }
      return wg;
    });
    const crest = new THREE.Group(); crest.position.copy(onSkull(K, sk, 0, 0.5, 0.99)); faceOut(crest, 0, 0.5); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, sk.cy + sk.r * sk.sy + o.earH * 0.7, 0); head.add(top);
    return { head, sk, eyes, blush, jaw, mouth, wings, crest, top };
  }
  /* crescent-moon mark on the brow */
  function markOn(K, fx, crest, color, k, glow) {
    const { THREE } = K, s = new THREE.Shape();
    s.absarc(0, 0, 1, Math.PI * 0.2, Math.PI * 1.8, false); s.absarc(0.45, 0.12, 0.82, Math.PI * 1.72, Math.PI * 0.32, true);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 18 }); geo.center();
    const mat = glow ? K.toon(color, { emissive: new THREE.Color(color), emissiveIntensity: glow }) : K.basic(color);
    if (glow) fx.mats.push({ mat, base: glow });
    const m = new THREE.Mesh(geo, mat); m.scale.set(0.045 * k, 0.045 * k, 0.1); m.rotation.z = Math.PI / 2 + 0.3; m.position.set(0, -0.085 * k, 0.005); crest.add(m);
    return m;
  }
  /* thick mane round the neck: rows of pointed white tufts sweeping down and back, frost-tinted at the tips */
  function maneOn(K, fx, body, at, k, o) {
    const { THREE, part } = K;
    if (!fx.maneGeo) fx.maneGeo = K.vgrad(leafGeo(K, 10, 8, 0.85), C.cream, o.tipColor || 0xe2ecf7, 0.2, 1);
    const rows = [[0, 1.0, 0.3, 5, 0.17], [0.07, 0.78, 0.55, 4, 0.13]];
    rows.forEach(([dy, rx, rz, n, L]) => {
      for (let i = 0; i < n; i++) {
        const a = (-1 + 2 * i / (n - 1)) * 1.45, t = part(fx.maneGeo, 0xffffff, { part: 'belly', ow: 1.1, mat: Object.assign({ vertexColors: true }, o.mat || {}) });
        const l = L * k * (1.1 - Math.abs(a) * 0.18); t.scale.set(l * 0.62, l, l * 0.55);
        t.position.set(at.x + Math.sin(a) * 0.2 * k * rx, at.y - dy * k - (1 - Math.cos(a)) * 0.03 * k, at.z + Math.cos(a) * 0.12 * k * rx - Math.abs(Math.sin(a)) * 0.04 * k);
        t.rotation.order = 'YXZ'; t.rotation.set(Math.PI - 0.75 + Math.abs(a) * 0.12 + rz * 0.3, a * 0.85, 0); body.add(t);
      }
    });
  }
  /* slim fox leg: a long ellipsoid in a rust sock, a small dark paw at the bottom; the group's origin is the shoulder */
  function legOn(K, fx, body, x, y, z, len, r, o) {
    o = o || {};
    const { THREE, part } = K, leg = new THREE.Group(); leg.position.set(x, y, z); leg.rotation.set(o.rx || 0, 0, o.rz || 0); body.add(leg);
    const m = part(fx.leg, 0xffffff, { part: 'belly', ow: 1.12, mat: Object.assign({ vertexColors: true }, o.mat || {}) }); m.scale.set(r, len * 0.5, r * 1.05); m.position.y = -len * 0.5; leg.add(m);
    const paw = part(fx.ball, C.sock, { part: 'belly', ow: 1.12, mat: o.mat }); paw.scale.set(r * 1.25, r * 0.72, r * 1.55); paw.position.set(0, -len + r * 0.45, r * 0.35); paw.rotation.x = o.pawRx || 0; leg.add(paw);
    return { leg, paw };
  }
  /* per-frame: flames flicker and sway, glow pulses, tails swish, ember motes rise and fade; heat follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.55 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat;
      for (const f of fx.flames) {
        const w = 0.6 * Math.sin(now * f.sp + f.ph) + 0.4 * Math.sin(now * f.sp * 2.3 + f.ph * 1.7), side = (1 - 0.05 * w) * (0.7 + 0.3 * H);
        f.m.scale.set(f.R * side, f.H * H * (1 + 0.12 * w), f.R * f.F * side);
        f.m.rotation.z = Math.sin(now * f.sp * 0.45 + f.ph) * f.sway;
        f.m.rotation.x = Math.cos(now * f.sp * 0.38 + f.ph * 1.3) * f.sway * 0.7;
      }
      const pulse = 0.85 + 0.15 * Math.sin(now * 6);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      const lazy = s.sleep ? 0.3 : 1;
      for (const t of fx.sway) { t.o.rotation.z = Math.sin(now * 1.7 + t.ph) * t.amp * lazy; t.o.rotation.x = Math.sin(now * 1.3 + t.ph * 1.4) * t.amp * 0.5 * lazy; }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.7)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : p.alpha) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* the wolf's standing body: deep chest, silver saddle (painted by fx.torso), four legs with pale socks, one bushy tail */
  function wolfBody(K, fx, body, o) {
    const { THREE, part, V } = K;
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, o.mat || {}) }); torso.scale.set(o.w, o.h, o.len); torso.position.set(0, o.y, o.z); torso.rotation.x = -0.1; body.add(torso);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: torso.material, base: o.mat.emissiveIntensity });
    const chest = part(fx.torso, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, o.mat || {}) }); chest.scale.set(o.w * 0.92, o.h * 1.05, o.w * 0.95); chest.position.set(0, o.y + o.h * 0.25, o.z + o.len * 0.55); chest.rotation.x = 0.6; body.add(chest);
    let hand = null;
    for (const s of [-1, 1]) {
      const fl = legOn(K, fx, body, o.w * 0.45 * s, o.y - o.h * 0.25, o.z + o.len * 0.55, o.legF, o.legR, { mat: o.mat });
      if (s > 0) hand = fl;
      const haunch = part(fx.ball, C.fur, { part: 'belly', mat: o.mat }); haunch.scale.set(o.legR * 1.6, o.legR * 2.1, o.legR * 2.3); haunch.position.set(o.w * 0.55 * s, o.y - o.h * 0.1, o.z - o.len * 0.62); body.add(haunch);
      legOn(K, fx, body, o.w * 0.55 * s, o.y - o.h * 0.3, o.z - o.len * 0.62, o.legB, o.legR * 1.02, { mat: o.mat });
    }
    return hand;
  }
  const wolfTail = (len, r) => ({ prof: t => r * (0.45 + 0.75 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.06)), 0.7)) * (t > 0.88 ? Math.sqrt(Math.max(0.04, 1 - Math.pow((t - 0.88) / 0.12, 2))) : 1), segs: 16, rad: 12 });

  /* ---------- 幼崽: a wolf pup standing four-square — huge head, ears a size too big, short muzzle, round amber eyes, a little fluff collar, a fat tail ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    const handLeg = wolfBody(K, fx, body, { w: 0.3, h: 0.25, len: 0.36, y: 0.42, z: -0.06, legF: 0.27, legB: 0.24, legR: 0.085 });
    maneOn(K, fx, body, V(0, 0.48, 0.2), 0.75, {});
    const H = foxHead(K, fx, body, { pos: V(0, 0.74, 0.16), r: 0.46, cy: 0.18, eye: 1.42, eyeYaw: 0.37, eyePitch: -0.02, iris: C.iris, blushR: 0.08,
      muzPitch: -0.32, muzL: 0.23, muzW: 0.19, ruff: 0.17, earYaw: 0.62, earPitch: 0.68, earTilt: 0.28, earR: 0.2, earH: 0.32 });
    const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.38); body.add(tail);
    tailOn(K, fx, tail, [V(0, 0, 0), V(-0.03, -0.01, -0.12), V(-0.08, -0.08, -0.23), V(-0.12, -0.18, -0.3), V(-0.14, -0.29, -0.32)], Object.assign(wolfTail(0.4, 0.15), { swing: 0.07 }));
    const hand = new THREE.Object3D(); hand.position.copy(handLeg.paw.position).add(V(0, 0.04, 0.04)); hand.rotation.set(0.2, 0, -0.55); handLeg.leg.add(hand);
    return { g, body, centerY: 0.5, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.4, update: animate(fx) };
  }

  /* the grown wolf: shared by 成年 and 化形 */
  function grownWolf(K, fx, body, o) {
    const { THREE, V } = K, mat = o.mat;
    const handLeg = wolfBody(K, fx, body, { w: 0.33, h: 0.3, len: 0.5, y: o.y, z: -0.08, legF: o.legF, legB: o.legB, legR: 0.095, mat });
    maneOn(K, fx, body, V(0, o.y + 0.2, 0.36), 1.05, { mat, tipColor: o.maneTip });
    const H = foxHead(K, fx, body, { pos: V(0, o.y + 0.42, 0.4), r: 0.41, cy: 0.12, eye: 1.16, eyeYaw: 0.36, eyePitch: -0.02, iris: o.iris || C.iris, blushR: 0.06, mat,
      muzPitch: -0.3, muzL: 0.32, muzW: 0.2, ruff: 0.2, earYaw: 0.6, earPitch: 0.66, earTilt: 0.22, earR: 0.2, earH: 0.34, earGlow: o.earGlow });
    markOn(K, fx, H.crest, o.markColor || C.moon, 1.1, o.markGlow);
    const tail = new THREE.Group(); tail.position.set(0, o.y + 0.02, -0.56); body.add(tail);
    tailOn(K, fx, tail, [V(0, 0, 0), V(-0.04, -0.02, -0.17), V(-0.1, -0.12, -0.33), V(-0.15, -0.27, -0.43), V(-0.18, -0.42, -0.46)], Object.assign(wolfTail(0.6, 0.17), { swing: 0.05, mat: mat }));
    return { H, handLeg, tail };
  }

  /* ---------- 成年: a proud standing wolf — silver saddle, thick frost-tipped mane, longer muzzle, firm amber eyes, crescent moon on the brow ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const W = grownWolf(K, fx, body, { y: 0.52, legF: 0.4, legB: 0.36 });
    const hp = new THREE.Object3D(); hp.position.copy(W.handLeg.paw.position).add(V(0, 0.04, 0.04)); hp.rotation.set(0.2, 0, -0.55); W.handLeg.leg.add(hp);
    return { g, body, centerY: 0.66, head: W.H.head, mouth: W.H.mouth, top: W.H.top, eyes: W.H.eyes, blush: W.H.blush, jaw: W.H.jaw, crest: W.H.crest, wings: W.H.wings, tail: W.tail, hand: hp,
      lift: 0, hover: false, pitchK: 1, footprint: 1.1, bouncy: 1, update: animate(fx) };
  }

  /* ---------- 化形: stands on a frost cloud, coat glowing faintly, ice-blue eyes, a silver crescent shining on the brow,
     two wind ribbons trailing round it and a full moon with a ring of frost spikes turning behind ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(1.06);
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(0x9fd4ff), emissiveIntensity: 0.1 };
    const W = grownWolf(K, fx, body, { y: 0.7, legF: 0.4, legB: 0.36, mat: glowMat, iris: 0x6cc8f5, maneTip: 0xbfe2ff, markColor: 0xf4f7ff, markGlow: 0.6, earGlow: 0.35 });
    /* frost cloud under its paws */
    const cloud = new THREE.Group(); cloud.position.set(0, 0.17, -0.08); body.add(cloud);
    const cg = K.vgrad(new THREE.SphereGeometry(1, 16, 12), 0xc7dcf0, 0xf4f9ff, -0.7, 0.6), k = 0.26;
    [[0, 0, 0, 1.3], [-1.2, -0.12, 0.7, 1], [1.2, -0.1, 0.6, 1], [-1, -0.08, -1.5, 0.95], [1, -0.1, -1.4, 0.95], [0, 0.05, -2.2, 0.8], [0, -0.04, 1.4, 0.8]].forEach(([x, y, z, r]) => {
      const b = part(cg, 0xffffff, { mat: { vertexColors: true, emissive: new THREE.Color(0x9fd4ff), emissiveIntensity: 0.12 } }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); cloud.add(b);
    });
    /* full moon with a crescent and a turning ring of frost spikes */
    const halo = new THREE.Group(); halo.position.set(0, 1.2, -0.95); g.add(halo); K.fx(halo);
    /* a big silver crescent inside the frost ring */
    const moonMat = basic(0xf4f8ff, { transparent: true, opacity: 0.92 }), ms = new THREE.Shape();
    ms.absarc(0, 0, 1, Math.PI * 0.2, Math.PI * 1.8, false); ms.absarc(0.45, 0.12, 0.82, Math.PI * 1.72, Math.PI * 0.32, true);
    const moon = new THREE.Mesh(new THREE.ShapeGeometry(ms, 32), moonMat); moon.scale.setScalar(0.5); moon.rotation.z = 0.5; halo.add(moon);
    const ring = new THREE.Group(); halo.add(ring);
    const spikeMat = basic(0xcfeaff, { transparent: true, opacity: 0.9 }), spike = new THREE.ConeGeometry(0.045, 0.2, 4);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, m = new THREE.Mesh(spike, spikeMat); m.position.set(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0); m.rotation.z = a - Math.PI / 2; ring.add(m); }
    ring.add(new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.018, 4, 64), spikeMat));
    /* two wind ribbons circling it */
    const ribMat = basic(0xe4f4ff, { transparent: true, opacity: 0.75, side: THREE.DoubleSide }), ribs = [];
    for (let i = 0; i < 2; i++) {
      const piv = new THREE.Group(); piv.position.set(0, 0.62 + i * 0.22, -0.05); piv.rotation.x = Math.PI / 2 + (i ? 0.3 : -0.25); g.add(piv); K.fx(piv);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.014, 4, 48, Math.PI * 1.1), ribMat); piv.add(rib); ribs.push(rib);
    }
    for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.3, r = 0.7 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 4) * 0.18, z: Math.sin(a) * r * 0.7, rise: 1.2, size: 0.028, sp: 0.2 + (i % 3) * 0.06, drift: 0.07, alpha: 0.75, color: i % 2 ? 0xffffff : C.glow }); }
    const hp = new THREE.Object3D(); hp.position.copy(W.handLeg.paw.position).add(V(0, 0.04, 0.04)); hp.rotation.set(0.2, 0, -0.55); W.handLeg.leg.add(hp);
    const update = animate(fx, (now) => {
      ring.rotation.z = now * 0.25;
      ribs.forEach((r, i) => { r.rotation.z = now * (i ? -0.9 : 0.75); });
    });
    return { g, body, centerY: 0.82, head: W.H.head, mouth: W.H.mouth, top: W.H.top, eyes: W.H.eyes, blush: W.H.blush, jaw: W.H.jaw, crest: W.H.crest, wings: W.H.wings, tail: W.tail, hand: hp,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.95, bouncy: 1, update };
  }

  LP.wolf = {
    label: '霜月白狼', name: '小霜', element: '风', tier: 'gift',
    voice: { pitch: 520, type: 'triangle' },
    egg: { shell: 0xeef3fa, spot: 0x9fb2cf, glow: 0xbfe6ff },   /* snow-white fur, the frost-grey saddle, the moonlit frost */
    hatchLine: '嗷呜——小白狼破壳了。以后我替主人守着。',
    lines: {
      head: ['嗷呜。', '摸头可以，别弄乱我的毛', '今晚打几局？我陪你', '月亮出来，我就更精神了'],
      belly: ['……咳，别挠那里', '颈毛最厚，冬天也不冷', '好吧，就让你摸一下'],
      wing: ['耳朵竖着呢，什么都听得见', '我听见羽毛球的风声了', '别捏耳朵'],
      tail: ['尾巴尖是灰的，记住了', '别拽我尾巴', '尾巴一扫，风就起来了'],
      pet: ['……嗯，舒服', '主人的手很暖', '再顺顺毛'],
      eat: ['好吃。', '嗷呜一口！', '灵果还不错'],
      catch: ['接住了。', '追风一扑，稳！', '扔远一点，我追得上'],
      win: ['狼群出击，连胜继续！', '主人打得漂亮', '嗷呜——赢了！'],
      night: ['Zzz…（对着月亮低低嗷呜）']
    },
    stageNotes: {
      baby: '四腿站着的小白狼崽：圆圆的大脑袋上竖着两只显得太大的尖耳朵，短短的口鼻，圆圆的琥珀色大眼睛，胸前一小圈蓬松的颈毛，胖胖的大尾巴翘在身后，尾尖带灰。',
      adult: '昂首站立的成年白狼：雪白的身子，背上一道银蓝色的鞍纹，脖子一圈厚厚的霜尖颈毛；口鼻更长，黑鼻头，一双上挑的琥珀色眼睛眼神坚定，额头一弯金色月牙，高高竖起的尖耳朵，蓬松大尾巴尾尖深灰。',
      ascend: '昂着头站在一团霜云上，皮毛透出淡淡的霜光，眼睛变成冰蓝色，额前亮起一弯银色月牙，肩后拖着两道风带，身后一轮满月挂着月牙，外圈霜刺缓缓转动。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
