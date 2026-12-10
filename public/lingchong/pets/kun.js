/* 北冥鲲鹏 — rare wind-element pet: a sky whale. A round deep-blue whale calf with a white belly and little feathered fins
   that floats in the air and blows a spout; grown it spreads great blue-and-white feathered wings; ascended it becomes the
   鹏, with a vast glowing wingspan, a gold fin crown, long tail streamers and whirlwinds turning round it.
   See pets/CONTRACT.md for what build() must return and pets/ART.md for the look. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    deep: 0x2c56b8, mid: 0x4b86e0, sky: 0x8cc4f4, belly: 0xf2f8ff, groove: 0xc9def5, fin: 0xb8dcfa, tip: 0xffffff,
    iris: 0x163a82, mouth: 0x9a3b5b, gold: 0xf2c94c, goldL: 0xffe7a3, glow: 0xbfe8ff, water: 0x9fdcff, wind: 0xe6f6ff, cloud2: 0xe4eef8
  };

  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  function leafGeo(K, ws, hs) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.75 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  /* whale colouring by height: a white belly with pale grooves, sky-blue flanks, a deep blue back */
  const hideStops = [C.belly, C.belly, C.sky, C.mid, C.deep, C.deep];
  function makeFx(K) {
    const { THREE } = K;
    const fx = {
      mats: [], motes: [], bob: [], spin: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), bead: new THREE.SphereGeometry(1, 10, 6),
      disc: capGeo(K, 22), dot: capGeo(K, 10), leaf: leafGeo(K, 10, 8)
    };
    const sg = new THREE.SphereGeometry(1, 30, 22), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const v = headWarp(sp.getX(i), sp.getY(i), sp.getZ(i)); sp.setXYZ(i, v[0], v[1], v[2]); }
    sg.computeVertexNormals();
    fx.skull = paint(K, sg, hideStops, (i, p) => (p.getY(i) + 0.55) / 1.25);
    fx.feather = paint(K, leafGeo(K, 12, 8), [C.deep, C.mid, C.sky, C.fin, C.tip], (i, p) => (p.getY(i) + 0.9) / 1.8);
    fx.featherC = paint(K, leafGeo(K, 12, 8), [C.deep, C.deep, C.mid], (i, p) => (p.getY(i) + 0.9) / 1.8);
    fx.featherG = paint(K, leafGeo(K, 12, 8), [C.mid, C.mid, C.sky, C.tip, C.gold, C.gold], (i, p) => (p.getY(i) + 0.9) / 1.8);
    return fx;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
  /* a tapered tube; coloured along its length by `stops`, or by height round each ring when o.hide is set */
  function tube(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 8, centres = [];
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = prof(t) + add, c = curve.getPointAt(t); centres[i] = { c, r: Math.max(1e-4, r) };
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals(); return geo;
    };
    const geo = make(0);
    if (o.hide) paint(K, geo, stops, (i, p) => { const q = centres[Math.floor(i / (rad + 1))]; return ((p.getY(i) - q.c.y) / q.r + 0.55) / 1.25; });
    else paint(K, geo, stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    if (o.outline !== false) { const ol = new THREE.Mesh(make(o.ow || 0.014), K.outlineMat); ol.raycast = K.noRay; m.add(ol); }
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }
  function orient(K, obj, dir, face) {
    const { THREE } = K, y = dir.clone().normalize();
    const z = face ? face.clone().addScaledVector(y, -face.dot(y)) : null;
    if (!z || z.lengthSq() < 1e-6) { obj.quaternion.setFromUnitVectors(K.V(0, 1, 0), y); return obj; }
    z.normalize();
    obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    return obj;
  }
  /* one feather lying flat, its root at `at`, pointing along dir */
  function feather(K, fx, parent, at, dir, L, W, o) {
    const { THREE } = K, h = new THREE.Group(); h.position.copy(at); orient(K, h, dir, o.face || K.V(0, 1, 0)); parent.add(h);
    const mat = { vertexColors: true }; if (o.glow) { mat.emissive = new THREE.Color(C.glow); mat.emissiveIntensity = o.glow; }
    const m = K.part(o.geo || fx.feather, 0xffffff, { part: o.part || 'wing', ow: 1.08, mat }); m.scale.set(W, L / 2, Math.max(0.018, W * 0.22)); m.position.y = L / 2; h.add(m);
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    return h;
  }
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  /* the whale head on a unit sphere: a big rounded brow (the melon) bulging forward over a broad, flatter lower jaw */
  function headWarp(x, y, z) {
    const f = Math.max(0, z), up = Math.exp(-Math.pow((y - 0.25) / 0.45, 2)), lo = Math.exp(-Math.pow((y + 0.35) / 0.3, 2));
    const X = x * (1 + 0.12 * lo), Y = y < -0.45 ? -0.45 + (y + 0.45) * 0.6 : y, Z = z + 0.16 * up * f * f - 0.04 * lo * f;
    return [X, Y, Z];
  }
  const hdAt = (K, E, yaw, pitch, d) => { const v = headWarp(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)); return K.V(E.x + E.a * v[0] * d, E.y + E.b * v[1] * d, E.z + E.c * v[2] * d); };
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }

  /* fierce eyes: the top of each eye is cut off by a straight lid line that slopes down towards the nose. lidLine gives
     that line's height at x on the eye's own frame (s: +1 for the eye on the +x side, whose outer corner is at +x) */
  function lidLine(hw, hh, s, o) {
    const yi = hh * (o.lidIn == null ? 0.3 : o.lidIn), yo = hh * (o.lidOut == null ? 0.72 : o.lidOut);
    return x => (yi + yo) / 2 + (yo - yi) / (2 * hw) * s * x;
  }
  /* an eye decal disc (like capGeo) laid at ox,oy with radii a,b whose rim is pushed down below the line Lf */
  function clipDisc(K, n, a, b, ox, oy, Lf) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), lim = (Lf(ox + a * u) - oy) / b, v = Math.min(p.getY(i), lim);
      p.setY(i, v); p.setZ(i, -(u * u + v * v));
    }
    return geo;
  }
  /* the outer-corner flick of the lid line and a short thick brow, low at the inner end */
  function browOn(K, e, hw, hh, s, R, L, o) {
    const { THREE, basic, INK } = K, P = (x, y) => K.V(x, y, 0.012 - (x * x + y * y) / (2 * R));
    const tube = (pts, r, c) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 5, false), basic(c)); e.add(m); return m; };
    tube([P(s * hw * 0.55, L(s * hw * 0.55) - hh * 0.06), P(s * hw * 0.98, L(s * hw * 0.98) - hh * 0.04), P(s * hw * 1.28, L(s * hw) + hh * 0.12)], hw * 0.09, INK);
    if (o.brow) tube([P(-s * hw * 0.8, hh * (o.browIn || 1.0)), P(0, hh * ((o.browIn || 1.0) * 0.55 + (o.browOut || 1.42) * 0.45)), P(s * hw * 0.85, hh * (o.browOut || 1.42))], hw * 0.13, o.brow);
  }
  /* ---------- head: the whale's big round front — big friendly eyes, a long whale smile, pale throat grooves ---------- */
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const head = new THREE.Group(); head.position.copy(o.pos); body.add(head);
    const R = o.r, E = { a: R * 1.0, b: R * 0.92, c: R * 1.02, x: 0, y: 0, z: 0 };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(hdAt(K, E, 0.46 * s, 0.2, 1.01)); faceOut(e, 0.46 * s * 0.95, 0.2); head.add(e); eyes.push(e);
      const hw = 0.08 * z, hh = 0.09 * z, L = lidLine(hw, hh, s, { lidIn: 0.62, lidOut: 1.0 });
      const dec = (geo, c, a, b, zz, x, y, mg) => {
        const m = new THREE.Mesh(clipDisc(K, geo === fx.dot ? 10 : 22, a, b, x || 0, y || 0, xx => L(xx) - (mg == null ? hh * 0.15 : mg)), basic(c));
        m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m);
      };
      dec(fx.disc, INK, 0.08 * z, 0.09 * z, 0, 0, 0, 0);
      dec(fx.disc, C.iris, 0.066 * z, 0.076 * z, 0.003);
      dec(fx.disc, INK, 0.05 * z, 0.06 * z, 0.007, 0, 0.008 * z);
      dec(fx.dot, 0xffffff, 0.024 * z, 0.026 * z, 0.01, 0.02 * z, 0.014 * z, -hh);
      dec(fx.dot, 0xffffff, 0.012 * z, 0.012 * z, 0.01, -0.024 * z, -0.026 * z);
      browOn(K, e, hw, hh, s, R, L, { brow: 0x1a2f6e, browIn: 1.3, browOut: 1.52 });
      const b = new THREE.Mesh(fx.bead, basic(0xff9ab0, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(hdAt(K, E, 0.82 * s, -0.12, 0.99)); b.rotation.y = 0.75 * s; head.add(b); blush.push(b);
    }
    /* a long whale smile that curls up at both ends, and pale throat grooves on the white underside, drawn on the surface */
    const line = (pts, r, c) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 4, false), basic(c)); head.add(m); return m; };
    const smile = []; for (let i = 0; i <= 16; i++) { const u = i / 16 * 2 - 1; smile.push(hdAt(K, E, u * 1.05, -0.33 + 0.35 * Math.pow(Math.abs(u), 2.4), 1.005)); }
    line(smile, R * 0.016, INK);
    for (let i = -2; i <= 2; i++) { const g = []; for (let k = 0; k <= 8; k++) g.push(hdAt(K, E, i * 0.16, -0.5 - k / 8 * 0.75, 1.004)); line(g, R * 0.01, C.groove); }
    const mi = hdAt(K, E, 0, -0.32, 0.9), inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(R * 0.2, R * 0.07, R * 0.12); inside.position.copy(mi); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.copy(hdAt(K, E, 0, -0.3, 0.6)); head.add(jaw);
    const chin = part(fx.ball, C.belly, { part: 'head', outline: false, mat }); chin.scale.set(R * 0.3, R * 0.08, R * 0.2); chin.position.copy(hdAt(K, E, 0, -0.45, 0.8)).sub(jaw.position); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.copy(hdAt(K, E, 0, -0.25, 1.1)); head.add(mouth);
    /* white freckles over the deep-blue brow and crown, like the spots of a whale shark */
    [[0, 0.84, 1.5], [-0.38, 0.8, 1.2], [0.38, 0.8, 1.2], [-0.8, 0.84, 1.05], [0.8, 0.84, 1.05], [-0.22, 1.08, 1.0], [0.22, 1.08, 1.0]].forEach(([y, p, k]) => {
      const d = new THREE.Mesh(fx.dot, basic(0xffffff, { transparent: true, opacity: 0.85 })); d.scale.set(R * 0.05 * k, R * 0.05 * k, R * 0.01); d.position.copy(hdAt(K, E, y, p, 1.006)); faceOut(d, y, p); head.add(d);
    });
    const crest = new THREE.Group(); crest.position.copy(hdAt(K, E, 0, 1.15, 0.97)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head, E, eyes, blush, jaw, mouth, crest, top };
  }
  /* the body: a whale trunk running back from the head and sweeping up to the tail */
  function trunkOn(K, fx, body, pts, prof, o) {
    const t = tube(K, fx, pts, prof, hideStops, { part: 'belly', segs: 24, rad: 16, hide: true, mat: o.mat });
    body.add(t.m);
    /* a short row of small fins along the spine */
    if (o.ridge) o.ridge.forEach((u, i) => {
      const p = t.curve.getPointAt(u), r = prof(u), tan = t.curve.getTangentAt(u);
      feather(K, fx, body, p.clone().add(K.V(0, r * 0.88, 0)), K.V(0, 1, 0).addScaledVector(tan, -1.1), 0.16 - i * 0.025, 0.05, { part: 'belly', face: K.V(1, 0, 0), geo: o.ridgeGeo, glow: o.glow });
    });
    return t;
  }
  /* feathered wings: n feathers fanning from each shoulder, long in front and shorter toward the back */
  function wingsOn(K, fx, body, o) {
    const { THREE, V } = K, wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(o.x * s, o.y, o.z); w.userData.s = s; body.add(w);
      for (let j = 0; j < o.n; j++) {
        const k = j / (o.n - 1), dir = V(s, o.rise - k * o.drop, -(o.sweep0 + k * o.sweep)), L = o.L * (1 - 0.45 * k), W = o.W * (1 - 0.3 * k);
        feather(K, fx, w, V(0, k * 0.02, -k * o.root), dir, L, W, { geo: o.geo, glow: o.glow, face: V(-s * 0.35, 1, 0.55) });
        /* deep-blue covert feathers over the root of the fan */
        if (o.cov && j < o.n - 1) feather(K, fx, w, V(0, 0.035 + k * 0.02, -k * o.root), dir.clone().add(V(0, 0.08, 0)), L * 0.42, W * 1.05, { geo: fx.featherC, glow: o.glow, face: V(-s * 0.35, 1, 0.55) });
      }
      /* a rounded shoulder covert so the fan grows out of the body */
      const cov = K.part(fx.ball, C.mid, { part: 'wing', ow: 1.08, mat: o.glow ? { emissive: new THREE.Color(C.glow), emissiveIntensity: o.glow * 0.5 } : {} });
      cov.scale.set(o.W * 1.6, o.W * 0.7, o.root * 0.9 + o.W); cov.position.set(s * o.W * 0.6, 0, -o.root * 0.4); w.add(cov);
      wings.push(w);
    }
    return wings;
  }
  /* tail flukes: two broad feather-lobes spreading sideways at the end of the trunk */
  function flukesOn(K, fx, body, at, tan, k, o) {
    const { THREE, V } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    for (const s of [-1, 1]) feather(K, fx, tail, V(0, 0, 0), V(s, 0.1, 0).addScaledVector(tan, 0.75), 0.34 * k, 0.15 * k, { part: 'tail', geo: o.geo, glow: o.glow, face: V(0, 1, 0) });
    const nub = K.part(fx.ball, C.deep, { part: 'tail', ow: 1.1, mat: o.mat }); nub.scale.set(0.06 * k, 0.05 * k, 0.07 * k); tail.add(nub);
    return tail;
  }
  /* a little spout: a jet of water ending in a spray of droplets */
  function spoutOn(K, fx, crest, k) {
    const { THREE, V, part } = K, sp = new THREE.Group(); crest.add(sp);
    const mat = K.basic(C.water, { transparent: true, opacity: 0.85 });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * k, 0.024 * k, 0.14 * k, 8), mat); jet.position.y = 0.07 * k; sp.add(jet);
    /* a rounded water plume on top of the jet, three droplets spraying off it */
    const plume = part(fx.leaf, C.water, { ow: 1.1, mat: { emissive: new THREE.Color(C.water), emissiveIntensity: 0.25 } }); plume.scale.set(0.05 * k, 0.085 * k, 0.05 * k); plume.position.y = 0.17 * k; sp.add(plume);
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + 0.5, d = V(Math.cos(a), 0, Math.sin(a));
      const drop = part(fx.bead, C.water, { ow: 1.15, mat: { emissive: new THREE.Color(C.water), emissiveIntensity: 0.25 } }); drop.scale.set(0.026 * k, 0.034 * k, 0.026 * k); drop.position.copy(d.multiplyScalar(0.1 * k)).add(V(0, (0.2 - i * 0.035) * k, 0)); sp.add(drop);
    }
    fx.bob.push({ o: sp, y: 0, amp: 0.012 * k, sp: 5, ph: 0, spin: 0.8 });
    return sp;
  }
  /* a 祥云 cloud of soft white puffs */
  function cloudOn(K, fx, parent, pos, k, puffs) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    if (!fx.cloud) fx.cloud = K.vgrad(new THREE.SphereGeometry(1, 12, 8), C.cloud2, 0xffffff, -0.6, 0.4);
    const mat = { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 };
    puffs.forEach(([x, y, z, r]) => { const b = part(fx.cloud, 0xffffff, { mat }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); grp.add(b); });
    fx.bob.push({ o: grp, y: pos.y, amp: 0.025, sp: 2.2, ph: 1.1, spin: 0.06 });
    return grp;
  }
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat, pulse = 0.85 + 0.15 * Math.sin(now * 3.5);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) { c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp; c.o.rotation.y = now * (c.spin || 0); }
      for (const r of fx.spin) r.o.rotation[r.axis] = now * r.sp + r.ph;
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a round sky-whale calf floating in the air — big head, white belly with throat grooves, little
     feathered fins, a stubby tail with two flukes, and a tiny water spout ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(1.08);
    const body = new THREE.Group(); g.add(body);
    /* swooping: nose down, banking into a turn */
    const pose = new THREE.Group(); pose.rotation.set(0.02, 0.1, -0.1); body.add(pose);
    const H = headOn(K, fx, pose, { pos: V(0, 0.5, 0.14), r: 0.37, eye: 1.2, blushR: 0.08, topY: 0.5 });
    const pts = [V(0, 0.48, 0.0), V(0, 0.45, -0.28), V(0, 0.5, -0.52), V(0, 0.62, -0.72), V(0, 0.74, -0.82)];
    const T = trunkOn(K, fx, pose, pts, t => 0.32 * (1 - 0.82 * Math.pow(t, 1.15)), {});
    const wings = wingsOn(K, fx, pose, { x: 0.3, y: 0.44, z: 0.0, n: 3, L: 0.32, W: 0.11, rise: -0.05, drop: 0.45, sweep0: 0.3, sweep: 0.55, root: 0.08 });
    const tail = flukesOn(K, fx, pose, T.curve.getPointAt(1), T.curve.getTangentAt(1), 0.9, {});
    spoutOn(K, fx, H.crest, 0.9);
    mote(K, fx, H.crest, { x: 0.04, y: 0.2, z: 0, rise: 0.2, size: 0.02, sp: 0.6, color: C.water });
    const hand = new THREE.Object3D(); hand.position.set(0.12, -0.03, 0.06); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    return { g, body, centerY: 0.5, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings, tail, hand,
      lift: 0.14, hover: true, pitchK: 1.2, footprint: 0.9, bouncy: 1.2, update: animate(fx) };
  }

  /* ---------- 成年: a sleek sky whale on great feathered wings, deep blue fading to white, a row of small fins along
     its back, a tail that sweeps up into broad flukes, and a curl of wind over its head ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    /* swooping: nose down, banking into a turn */
    const pose = new THREE.Group(); pose.rotation.set(0.02, 0.1, -0.1); body.add(pose);
    const H = headOn(K, fx, pose, { pos: V(0, 0.78, 0.38), r: 0.33, eye: 0.98, blushR: 0.06, topY: 0.5 });
    const pts = [V(0, 0.76, 0.26), V(0, 0.78, -0.12), V(0, 0.86, -0.5), V(0, 0.9, -0.86), V(0, 1.06, -1.1)];
    const T = trunkOn(K, fx, pose, pts, t => (0.12 + 0.24 * (1 - Math.pow(t, 1.25))) * (0.8 + 0.2 * Math.min(1, t / 0.2)), { ridge: [0.3, 0.45, 0.6] });
    const wings = wingsOn(K, fx, pose, { x: 0.3, y: 0.82, z: 0.02, n: 6, L: 1.0, W: 0.2, rise: 0.15, drop: 0.6, sweep0: 0.12, sweep: 0.95, root: 0.26, cov: true });
    const tail = flukesOn(K, fx, pose, T.curve.getPointAt(1), T.curve.getTangentAt(1), 1.25, {});
    /* a curl of wind rising over the head */
    const curl = [];
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 1.7, r = 0.08 * (1 - i / 16); curl.push(V(Math.sin(a) * r, 0.04 + i * 0.022, -Math.cos(a) * r + 0.02)); }
    const wc = tube(K, fx, curl, t => 0.022 * (1 - 0.7 * t), [C.tip, C.wind, C.sky], { part: 'head', segs: 20, rad: 6 }); H.crest.add(wc.m);
    fx.bob.push({ o: wc.m, y: 0, amp: 0.01, sp: 3, ph: 0, spin: 1.5 });
    for (let i = 0; i < 3; i++) mote(K, fx, g, { x: (i - 1) * 0.5, y: 0.5 + i * 0.12, z: -0.3 + (i % 2) * 0.4, rise: 0.6, size: 0.022, sp: 0.35 + i * 0.07, color: i % 2 ? C.glow : C.tip });
    const hand = new THREE.Object3D(); hand.position.set(0.18, -0.03, 0.06); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    return { g, body, centerY: 0.76, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings, tail, hand,
      lift: 0.26, hover: true, pitchK: 1, footprint: 1.0, bouncy: 1, update: animate(fx) };
  }

  /* ---------- 化形: the 鹏 — a vast glowing wingspan with gold-tipped feathers, a gold fin crown, two long streamers from
     its flukes, whirlwinds turning round it and clouds beneath: 扶摇直上九万里 ---------- */
  function buildAscend(K) {
    const { THREE, basic, V } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 };
    const g = new THREE.Group(); g.scale.setScalar(0.92);
    const body = new THREE.Group(); g.add(body);
    /* swooping: nose down, banking into a turn */
    const pose = new THREE.Group(); pose.rotation.set(0.02, 0.1, -0.1); body.add(pose);
    const H = headOn(K, fx, pose, { pos: V(0, 0.92, 0.4), r: 0.33, eye: 0.98, blushR: 0.06, topY: 0.5, mat: glowMat });
    const pts = [V(0, 0.9, 0.28), V(0, 0.86, -0.1), V(0, 0.9, -0.5), V(0, 1.04, -0.86), V(0, 1.26, -1.08)];
    const T = trunkOn(K, fx, pose, pts, t => (0.11 + 0.23 * (1 - Math.pow(t, 1.25))) * (0.8 + 0.2 * Math.min(1, t / 0.2)), { ridge: [0.25, 0.4, 0.55, 0.7], ridgeGeo: fx.featherG, glow: 0.25, mat: glowMat });
    const wings = wingsOn(K, fx, pose, { x: 0.28, y: 0.96, z: 0.02, n: 8, L: 1.45, W: 0.22, rise: 0.3, drop: 0.8, sweep0: 0.08, sweep: 1.05, root: 0.34, geo: fx.featherG, glow: 0.22 });
    const end = T.curve.getPointAt(1), tan = T.curve.getTangentAt(1);
    const tail = flukesOn(K, fx, pose, end, tan, 1.4, { geo: fx.featherG, glow: 0.2 });
    /* two long streamers flowing from the flukes */
    for (const s of [-1, 1]) {
      const st = tube(K, fx, [V(0, 0, 0), V(s * 0.12, 0.1, -0.18), V(s * 0.24, 0.02, -0.42), V(s * 0.2, -0.16, -0.62), V(s * 0.3, -0.26, -0.82)], t => 0.028 * (1 - 0.75 * t), [C.sky, C.tip, C.goldL, C.gold], { part: 'tail', segs: 18, rad: 6, mat: { emissive: new THREE.Color(C.goldL), emissiveIntensity: 0.3 } });
      tail.add(st.m);
    }
    /* gold fin crown and spout */
    [[-0.5, 0.14], [0, 0.2], [0.5, 0.14]].forEach(([a, L]) => feather(K, fx, H.crest, V(a * 0.06, 0, -0.02), V(a * 0.6, 1, -0.25), L, 0.045, { part: 'head', geo: fx.featherG, glow: 0.35, face: V(0, 0, 1) }));
    spoutOn(K, fx, H.crest, 0.7).position.y += 0.06;
    /* whirlwinds: three open rings of wind tilted round the body, turning */
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Group(); ring.position.set(0, 0.85 + i * 0.12, -0.3); ring.rotation.set(Math.PI / 2 + (i - 1) * 0.35, 0, (i - 1) * 0.3); body.add(ring);
      const spinner = new THREE.Group(); ring.add(spinner);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.72 + i * 0.1, 0.028, 4, 40, Math.PI * 1.1), basic(C.wind, { transparent: true, opacity: 0.75 })); spinner.add(arc); K.fx(ring);
      fx.spin.push({ o: spinner, axis: 'z', sp: 1.2 + i * 0.4, ph: i * 2 });
    }
    K.fx(cloudOn(K, fx, pose, V(0, 0.58, -0.2), 0.24, [[0, 0, 0, 1.3], [-1.2, -0.08, 0.4, 1], [1.2, -0.06, 0.3, 1], [-0.7, -0.06, -1.3, 0.9], [0.7, -0.08, -1.2, 0.9]]));
    /* vortex halo: a gold ring with a turning inner spiral of wind */
    const halo = new THREE.Group(); halo.position.set(0, 1.1, -1.2); g.add(halo); K.fx(halo);
    const ringMat = basic(C.gold, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.045, 6, 56), ringMat));
    const inner = new THREE.Group(); halo.add(inner);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.9 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.4 + (i % 3) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.3, size: 0.03, sp: 0.22 + (i % 3) * 0.05, drift: 0.06, color: i % 2 ? C.glow : C.goldL }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      halo.rotation.z = now * 0.2; inner.rotation.z = now * 0.6;
      ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh);
    });
    const hand = new THREE.Object3D(); hand.position.set(0.2, -0.03, 0.06); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    return { g, body, centerY: 0.9, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings, tail, hand,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 1.0, bouncy: 1, update };
  }

  LP.kun = {
    label: '北冥鲲鹏', name: '小鲲', element: '风', tier: 'rare',
    voice: { pitch: 880, type: 'sine' },
    egg: { shell: 0x8cc4f4, spot: 0x2c56b8, glow: 0xbfe8ff },   /* the sky-blue flank, the deep blue back, the pale wind glow */
    hatchLine: '噗～小鲲从北冥游上天了，主人好！',
    lines: {
      head: ['噗～', '摸摸头，喷个水花给你看', '今晚打几局？', '本鲲可是要化鹏的'],
      belly: ['肚子白白软软的', '哈哈，别挠肚皮', '这是鲸鱼的褶褶'],
      wing: ['扇一扇，起风啦', '羽毛别揉乱了', '呼～扶摇直上！'],
      tail: ['尾巴一摆，游出三千里', '别拽我的尾鳍', '哼，甩你一身水'],
      pet: ['噗噜噜…好舒服', '主人的手好暖', '再摸摸嘛'],
      eat: ['啊呜一大口！', '嗝～喷出一朵水花', '灵果最好吃了'],
      catch: ['接住啦！一口吞！', '鲸吞，稳！', '再来一个！'],
      win: ['乘风破浪，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（噗——吐个泡泡）']
    },
    stageNotes: {
      baby: '圆滚滚的小天鲸：深蓝的背、雪白的肚子和下巴上浅浅的褶纹，大眼睛和长长的笑嘴，身侧两片小羽鳍，短尾巴上一对尾鳍，头顶冒着一小股水柱，飘在半空。',
      adult: '修长的天鲸展开一对蓝白大羽翼，背上一排小背鳍，尾巴向上扬起一对宽尾鳍，头顶盘着一缕风旋，在空中悠然飘浮。',
      ascend: '化身为鹏：一对极宽的羽翼通体发光、羽尖镶金，头顶金色鳍冠，尾鳍拖出两条长长的金色飘带，三道旋风绕身而转，脚下祥云，身后金环里风涡旋转——扶摇直上九万里。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
