/* 焰尾灵狸 — fire-element pet. A little fox spirit: pointed muzzle, big flame-tipped ears, dark socks and a big fluffy tail that burns at the tip
   (three tails when grown, five fanned behind it when ascended — a hint of 九尾狐). See pets/CONTRACT.md and pets/ART.md. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* palette: orange fur (main), cream (light: face mask, chest, tail band), flame gold->red (accent), deep rust socks, plus ink */
  const C = {
    fur: 0xf2843c, fur2: 0xdc5a2c, sock: 0xc4532c, cream: 0xfff1dc, earIn: 0xffd2bc, nose: 0x2e1a16, mouth: 0x9a3426,
    f0: 0xfff4b0, f1: 0xffa733, f2: 0xf0461e, glow: 0xffd46a, iris: 0xffa23a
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
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), line = -0.24 + 0.32 * x * x;
      return Math.min((line - y) / 0.035, (z - 0.25) / 0.05);
    });
    /* torso: fur with a cream chest and underside, a crisp edge between them */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 40, 30), [C.fur, C.cream], (i, p) => (p.getZ(i) * 0.9 - p.getY(i) * 0.75 - 0.35) / 0.08);
    /* sturdy leg: a rust sock on the lowest 30% only, fur above */
    fx.leg = vgrad(new THREE.SphereGeometry(1, 16, 14), C.sock, C.fur, -0.42, -0.36);
    /* ear: fur fading to a dark tip */
    const eg = new THREE.ConeGeometry(1, 1, 10, 1); eg.translate(0, 0.5, 0); fx.ear = vgrad(eg, C.fur, C.sock, 0.45, 0.95);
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
    const tt = foxTail(K, fx, pts, o.prof, o.stops || [C.fur, C.fur, C.fur, C.fur, C.f1, C.f0], o);
    piv.add(tt.m);
    const end = tt.curve.getPointAt(1), tan = tt.curve.getTangentAt(1);
    const f = flame(K, fx, o.fR, o.fH, { part: 'tail', glow: o.glow || 0.45, sway: 0.1 });
    f.position.copy(end).addScaledVector(tan, -o.fH * 0.18); f.quaternion.setFromUnitVectors(K.V(0, 1, 0), tan); piv.add(f);
    fx.sway.push({ o: piv, ph: fx.sway.length * 1.9, amp: o.swing == null ? 0.05 : o.swing });
    return { piv, tip: end.clone().addScaledVector(tan, o.fH * 0.8) };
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
      const b = new THREE.Mesh(fx.bead, basic(0xff7a5c, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(onSkull(K, sk, 0.66 * s, o.eyePitch - 0.3, 0.995)); faceOut(b, 0.66 * s, o.eyePitch - 0.3); head.add(b); blush.push(b);
    }
    /* pointed muzzle: a pinched cream tuft pointing forward and a little down */
    const L = o.muzL, W = o.muzW, dip = 0.12;
    const M = onSkull(K, sk, 0, o.muzPitch, 0.86);
    const snout = part(fx.leaf, C.cream, { part: 'head', ow: 1.1, mat }); snout.rotation.x = Math.PI / 2 + dip; snout.scale.set(W, L, W * 0.78); snout.position.copy(M); head.add(snout);
    const fwd = K.V(0, -Math.sin(dip), Math.cos(dip)), tip = M.clone().addScaledVector(fwd, L * 0.9);
    const nose = new THREE.Mesh(fx.bead, basic(C.nose)); nose.scale.set(W * 0.36, W * 0.24, W * 0.24); nose.position.copy(tip).add(K.V(0, W * 0.2, -W * 0.05)); head.add(nose);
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
  /* forehead mark on the crest: one flat flame or a three-tongued 火 mark */
  function markOn(K, fx, crest, color, k, n) {
    const { THREE, basic } = K, mat = basic(color), list = n === 1 ? [[0, 0.04, 0.11, 0]] : [[0, 0.042, 0.13, 0], [-1, 0.026, 0.08, 0.5], [1, 0.026, 0.08, -0.5]];
    list.forEach(([x, r, h, rz]) => { const m = new THREE.Mesh(fx.geo, mat); m.scale.set(r * k, h * k, 0.014 * k); m.position.set(x * 0.048 * k, -0.06 * k + Math.abs(x) * 0.012 * k, 0); m.rotation.z = rz; crest.add(m); });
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

  /* ---------- 幼崽: a sitting fox kit — oversized head and ears, short pointed muzzle, rust socks, one huge fluffy tail with a flame tip ---------- */
  function buildBaby(K) {
    const { THREE, part, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    /* sitting pear-shaped body: haunches low, chest up */
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(0.4, 0.43, 0.38); torso.position.set(0, 0.42, -0.04); body.add(torso);
    for (const s of [-1, 1]) {
      const haunch = part(fx.ball, C.fur, { part: 'belly' }); haunch.scale.set(0.15, 0.17, 0.21); haunch.position.set(0.27 * s, 0.19, -0.06); body.add(haunch);
      const hf = part(fx.ball, C.sock, { part: 'belly', ow: 1.12 }); hf.scale.set(0.085, 0.055, 0.15); hf.position.set(0.29 * s, 0.055, 0.12); body.add(hf);
      legOn(K, fx, body, 0.12 * s, 0.4, 0.24, 0.36, 0.075);
    }
    const H = foxHead(K, fx, body, { pos: V(0, 0.72, 0.06), r: 0.46, cy: 0.2, eye: 1.45, eyeYaw: 0.37, eyePitch: -0.02, iris: C.iris, blushR: 0.08,
      muzPitch: -0.32, muzL: 0.15, muzW: 0.16, ruff: 0.15, earYaw: 0.62, earPitch: 0.72, earTilt: 0.32, earR: 0.17, earH: 0.4, earF: [0.06, 0.17, 0.45] });
    /* crest: a little flame mark on the forehead */
    markOn(K, fx, H.crest, C.f1, 0.75, 1);
    /* one huge fluffy tail curling up behind, as big as the body, its tip burning */
    const tail = new THREE.Group(); tail.position.set(0, 0.24, -0.34); body.add(tail);
    const T = tailOn(K, fx, tail, [V(0, 0, 0), V(0.06, 0.04, -0.2), V(0.24, 0.26, -0.32), V(0.36, 0.56, -0.26), V(0.34, 0.82, -0.12)],
      { prof: t => 0.06 + 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75) + 0.02 * t, fR: 0.12, fH: 0.3, segs: 14, rad: 10, swing: 0.06 });
    mote(K, fx, tail, { x: T.tip.x, y: T.tip.y - 0.06, z: T.tip.z, rise: 0.3, size: 0.02, sp: 0.7, drift: 0.04 });
    const hand = new THREE.Object3D(); hand.position.set(0.12, 0.1, 0.36); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    return { g, body, centerY: 0.48, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.85, bouncy: 1.45, update: animate(fx) };
  }

  /* ---------- 成年: a proud standing fox — longer muzzle, tall flame-tipped ears, 火 mark, cream chest ruff, slim legs in rust socks, three flame tails ---------- */
  function buildAdult(K) {
    const { THREE, part, V } = K, fx = makeFx(K);
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    /* shorter, sturdier legs: the body sits lower */
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(0.34, 0.33, 0.52); torso.position.set(0, 0.46, -0.08); torso.rotation.x = -0.12; body.add(torso);
    /* chest ruff: three cream fur points hanging under the chin */
    [[0, 0.17, 0], [-0.1, 0.12, 0.45], [0.1, 0.12, -0.45]].forEach(([x, r, rz]) => {
      const t = part(fx.leaf, C.cream, { part: 'belly', ow: 1.1 }); t.scale.set(r * 0.62, r, r * 0.45); t.position.set(x, 0.46, 0.36); t.rotation.set(Math.PI - 0.5, 0, rz); body.add(t);
    });
    let hand = null;
    for (const s of [-1, 1]) {
      const fl = legOn(K, fx, body, 0.15 * s, 0.42, 0.24, 0.42, 0.09);
      if (s > 0) hand = fl;
      const haunch = part(fx.ball, C.fur, { part: 'belly' }); haunch.scale.set(0.14, 0.19, 0.2); haunch.position.set(0.19 * s, 0.36, -0.36); body.add(haunch);
      legOn(K, fx, body, 0.19 * s, 0.32, -0.4, 0.32, 0.088);
    }
    const H = foxHead(K, fx, body, { pos: V(0, 0.88, 0.32), r: 0.42, cy: 0.14, eye: 1.2, eyeYaw: 0.37, eyePitch: -0.02, iris: C.iris, blushR: 0.07,
      muzPitch: -0.32, muzL: 0.21, muzW: 0.15, ruff: 0.15, earYaw: 0.6, earPitch: 0.7, earTilt: 0.24, earR: 0.17, earH: 0.46, earF: [0.075, 0.22, 0.4] });
    markOn(K, fx, H.crest, C.f1, 1, 3);
    /* three bushy tails from the rump, each burning at the tip: a big one sweeping back and up behind, two smaller ones fanning out low to the
       sides. The tips stay below the ears and out beside the shoulders, so from the front no tail seems to grow out of the head. */
    const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.52); body.add(tail);
    const prof = (a, b) => t => a + b * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.06)), 0.75) + 0.015 * t;
    const tips = [];
    /* the two side tails sweep back and up, not out sideways like arms */
    for (const k of [-1, 1]) tips.push(tailOn(K, fx, tail, [V(0, 0, 0), V(k * 0.1, -0.01, -0.2), V(k * 0.3, 0.08, -0.4), V(k * 0.44, 0.26, -0.52), V(k * 0.5, 0.45, -0.55)],
      { prof: prof(0.05, 0.13), fR: 0.11, fH: 0.28, segs: 14, rad: 10, swing: 0.06 }).tip);
    tips.push(tailOn(K, fx, tail, [V(0, 0, 0), V(0, 0.02, -0.24), V(0.02, 0.16, -0.5), V(0.04, 0.4, -0.7), V(0.06, 0.66, -0.76)],
      { prof: prof(0.06, 0.17), fR: 0.14, fH: 0.38, segs: 16, rad: 10, swing: 0.05 }).tip);
    for (let i = 0; i < 2; i++) mote(K, fx, tail, { x: tips[2].x, y: tips[2].y - 0.1, z: tips[2].z, rise: 0.4, size: 0.024, sp: 0.55 + i * 0.2, drift: 0.05, color: i ? C.f1 : C.f0 });
    const hp = new THREE.Object3D(); hp.position.copy(hand.paw.position).add(V(0, 0.04, 0.04)); hp.rotation.set(0.2, 0, -0.55); hand.leg.add(hp);
    return { g, body, centerY: 0.62, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand: hp,
      lift: 0, hover: false, pitchK: 1, footprint: 1.1, bouncy: 1, update: animate(fx) };
  }

  /* ---------- 化形: a fox spirit sitting upright in mid-air, glowing — golden flame ears, five flame tails fanned behind it like a halo, two foxfire wisps ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(1.08);
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(0xff6a2a), emissiveIntensity: 0.1 };
    /* upright seated body, chest out */
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, glowMat) });
    fx.mats.push({ mat: torso.material, base: 0.1 });
    torso.scale.set(0.34, 0.46, 0.34); torso.position.set(0, 0.5, -0.04); body.add(torso);
    [[0, 0.17, 0], [-0.1, 0.12, 0.45], [0.1, 0.12, -0.45]].forEach(([x, r, rz]) => {
      const t = part(fx.leaf, C.cream, { part: 'belly', ow: 1.1, mat: glowMat }); t.scale.set(r * 0.62, r, r * 0.45); t.position.set(x, 0.72, 0.27); t.rotation.set(Math.PI - 0.35, 0, rz); body.add(t);
    });
    /* hind legs folded at the sides, front paws hanging together in front */
    let hand = null;
    for (const s of [-1, 1]) {
      const haunch = part(fx.ball, C.fur, { part: 'belly', mat: glowMat }); haunch.scale.set(0.14, 0.16, 0.22); haunch.position.set(0.25 * s, 0.2, -0.02); body.add(haunch);
      const hf = part(fx.ball, C.sock, { part: 'belly', ow: 1.12, mat: glowMat }); hf.scale.set(0.075, 0.05, 0.14); hf.position.set(0.27 * s, 0.07, 0.15); hf.rotation.x = 0.35; body.add(hf);
      const fl = legOn(K, fx, body, 0.11 * s, 0.56, 0.2, 0.46, 0.068, { rx: 0.12, mat: glowMat, pawRx: 0.4 });
      if (s > 0) hand = fl;
    }
    const H = foxHead(K, fx, body, { pos: V(0, 1.04, 0.08), r: 0.42, cy: 0.14, eye: 1.2, eyeYaw: 0.37, eyePitch: -0.02, iris: 0xffcc33, blushR: 0.07, mat: glowMat,
      muzPitch: -0.32, muzL: 0.21, muzW: 0.15, ruff: 0.15, earYaw: 0.6, earPitch: 0.7, earTilt: 0.2, earR: 0.17, earH: 0.5, earGlow: 0.55 });
    markOn(K, fx, H.crest, C.glow, 1.1, 3);
    /* five flame tails rising from the rump and fanning out to both sides behind it like a half wheel of fire; the tips stay out beside the
       head and below the ears, so none of them reads as growing out of the forehead */
    const tail = new THREE.Group(); tail.position.set(0, 0.22, -0.34); body.add(tail);
    /* tips sit on an arc around the head: each tail climbs behind the back, then sweeps out to its tip */
    const fan = [[-100, 0.95, 0.12, 0.32], [-55, 0.95, 0.13, 0.36], [0, 0.4, 0.14, 0.38], [55, 0.95, 0.13, 0.36], [100, 0.95, 0.12, 0.32]];
    const tailMat = { emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 0.16 };
    fan.forEach(([deg, R, b, fH], i) => {
      const th = deg * Math.PI / 180, tx = Math.sin(th) * R, ty = 0.75 + Math.cos(th) * R * 0.6;
      tailOn(K, fx, tail, [V(0, 0, 0), V(tx * 0.04, 0.2, -0.16), V(tx * 0.22, 0.52, -0.3), V(tx * 0.62, 0.52 + (ty - 0.52) * 0.78, -0.32), V(tx, ty, -0.22)],
        { prof: t => 0.05 + b * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.06)), 0.75), stops: [C.fur, C.fur, C.fur, C.f1, C.f0], fR: b * 0.85, fH, glow: 0.5, segs: 14, rad: 10, mat: tailMat, swing: 0.04 + (i % 2) * 0.02 });
    });
    /* one clean fire ring behind the fan */
    const wheel = new THREE.Group(); wheel.position.set(0, 0.9, -0.75); g.add(wheel); K.fx(wheel);
    const ringMat = basic(C.f1, { transparent: true, opacity: 0.7 });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.045, 6, 56), ringMat));
    /* two foxfire wisps circling it */
    const wisps = [-1, 1].map(s => { const f = flame(K, fx, 0.08, 0.22, { glow: 0.6, sway: 0.15 }); f.position.set(0.72 * s, 0.9, 0.3); g.add(f); K.fx(f); return f; });
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4, r = 0.75;
      mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 2) * 0.2, z: Math.sin(a) * r * 0.7, rise: 1.3, size: 0.035, sp: 0.25 + (i % 3) * 0.07, drift: 0.07, alpha: 0.7, color: i % 2 ? C.glow : C.f0 });
    }
    const hp = new THREE.Object3D(); hp.position.copy(hand.paw.position).add(V(0, 0.04, 0.04)); hp.rotation.set(0.2, 0, -0.55); hand.leg.add(hp);
    const update = animate(fx, (now, dt, s, Hh) => {
      wheel.rotation.z = now * 0.6;
      ringMat.opacity = Math.min(0.85, (0.55 + 0.15 * Math.sin(now * 3)) * Hh);
      wisps.forEach((w, i) => { const a = now * 0.9 + i * Math.PI; w.position.set(Math.cos(a) * 0.72, 0.62 + Math.sin(now * 2 + i) * 0.08, 0.12 + Math.sin(a) * 0.45); });
    });
    return { g, body, centerY: 0.55, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand: hp,
      lift: 0.34, hover: true, pitchK: 0.88, footprint: 0.85, bouncy: 1, update };
  }

  LP.fire = {
    label: '焰尾灵狸', name: '焰团', element: '火',
    voice: { pitch: 1500, type: 'triangle' },
    egg: { shell: 0xf4995d, spot: 0xb3391f, glow: 0xffa733 },   /* fur lightened ~17%, a deep ember red, the flame orange */
    lines: {
      head: ['呼噜～', '小心头顶的火苗，别吹灭啦', '今晚打几局？', '喵呜～暖不暖？'],
      belly: ['肚子暖烘烘的！', '哈哈好痒，要冒火星了', '别戳啦，会打出火嗝的'],
      wing: ['耳朵尖烫，别乱捏！', '呼呼，扇扇小火苗', '耳朵一扇，火星乱飞'],
      tail: ['尾巴着火了？本来就着着呢！', '别拽，会烫手的！', '哼，转一圈烤烤你'],
      pet: ['呼噜呼噜…', '好暖和…', '主人的手也暖暖的'],
      eat: ['好甜！烤一下更香', '嗝～冒了个小火星', '灵果最好吃了'],
      catch: ['接住啦！羽毛没烧着！', '我也会接杀球！', '再来一个！'],
      night: ['Zzz…（火苗小小的）']
    },
    stageNotes: {
      baby: '坐着的小狐崽：大脑袋配一对大尖耳朵，尖尖的奶白小嘴筒，脸颊两撮白绒毛，穿着深色小袜子，身后一条和身子一样大的蓬松尾巴，尾尖燃着火苗。',
      adult: '四腿站立的灵狐：嘴筒更长，高高的尖耳朵尖燃着火，额头一个火字印，胸口一圈白绒毛，细腿深色袜子，身后三条大火尾：一条往后扬起，两条往两边摆开。',
      ascend: '端坐着浮在半空、浑身微微发光：耳尖燃起金焰，五条火尾在身后往两侧展开成扇形的火焰光轮，额心火印发亮，两团狐火绕身飘动，身后一圈旋转的火环。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
