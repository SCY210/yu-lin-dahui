/* 广寒灵兔 — a gift-only moon-palace (广寒宫) spirit: a round, soft-pink mochi of a bunny with long drooping lop ears, big
   violet starlit eyes, tiny gold star freckles, a cream muzzle, a gold crescent ornament and a fluffy cloud-puff tail.
   Grown it wears a periwinkle 披帛 (celestial sash); ascended it floats on a little cloud, the sash streaming, a crescent
   halo and twinkling stars behind it. See pets/CONTRACT.md for what build() must return and pets/ART.md for the look. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* 60% soft pink, 30% cream/white (belly, muzzle, ear lining, cloud tail), 10% moon gold, with a periwinkle night-sky accent
     (sash, eyes) to set the pink off */
  const C = {
    fur: 0xffc3d6, furT: 0xf7a8c4, belly: 0xfff2f5, muz: 0xfffaf8, earIn: 0xffe3ec, nose: 0xff7fa3, mouth: 0x8e2f4f, tongue: 0xff9ab6,
    cheek: 0xff7fa6, gold: 0xf7cd5c, goldE: 0xffc93a, star: 0xffd86b, gem: 0x8e9bff, sash: 0xaeb8ff, sashD: 0x7884e6, sashL: 0xd9deff,
    iris: 0x5a4fd8, irisL: 0xb9c6ff, glow: 0xfff0c2, cloud: 0xffffff, cloudS: 0xe3e6ff, flower: 0xffb43a
  };
  const PI = Math.PI;

  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(pos.getX(i), pos.getY(i), pos.getZ(i)))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* a five-point star outline, unit outer radius, slightly rounded by a soft inner radius */
  function starShape(K, inner) {
    const s = new K.THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? inner : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    return s;
  }
  /* a crescent: a unit disc with an offset disc bitten out, horns pointing up (+y) */
  function crescentShape(K, d, r) {
    const { THREE } = K, s = new THREE.Shape(), xi = (1 - r * r + d * d) / (2 * d), yi = Math.sqrt(Math.max(0, 1 - xi * xi));
    const fo = Math.atan2(yi, xi), fi = Math.atan2(yi, xi - d), n = 22, pts = [];
    for (let i = 0; i <= n; i++) { const a = fo + (2 * PI - 2 * fo) * i / n; pts.push([Math.cos(a), Math.sin(a)]); }
    for (let i = 1; i < n; i++) { const a = 2 * PI - fi - (2 * PI - 2 * fi) * i / n; pts.push([d + r * Math.cos(a), r * Math.sin(a)]); }
    /* turn it so the opening faces up */
    pts.forEach(([x, y], i) => { const X = -y, Y = x; i ? s.lineTo(X, Y) : s.moveTo(X, Y); });
    return s;
  }
  function makeFx(K) {
    const { THREE } = K;
    const fx = {
      mats: [], bob: [], sway: [], paws: [], twinkle: [], motes: [], heat: 1,
      ball: new THREE.SphereGeometry(1, 32, 24), lo: new THREE.SphereGeometry(1, 16, 12), bead: new THREE.SphereGeometry(1, 10, 8)
    };
    /* skull: a deeper pink crown fading to a pale chin */
    fx.skull = paint(K, new THREE.SphereGeometry(1, 40, 30), [C.furT, C.fur, C.fur, K.mix(C.fur, C.belly, 0.55)], (x, y) => (0.95 - y) / 1.9);
    /* torso: pink back, a cream belly patch painted on the front */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 36, 28), [C.fur, C.fur, K.mix(C.fur, C.belly, 0.5), C.belly], (x, y, z) => (z - 0.3) / 0.55 - Math.max(0, y - 0.15) * 1.5 - Math.abs(x) * 0.5);
    fx.limb = paint(K, new THREE.SphereGeometry(1, 20, 14), [C.fur, C.fur, K.mix(C.fur, C.belly, 0.6)], (x, y) => (0.2 - y) / 1.2);
    fx.star = new THREE.ShapeGeometry(starShape(K, 0.48));
    fx.crescent = new THREE.ExtrudeGeometry(crescentShape(K, 0.42, 0.84), { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 4 });
    fx.crescent.center();
    fx.starGem = new THREE.ExtrudeGeometry(starShape(K, 0.5), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 });
    fx.starGem.center();
    return fx;
  }

  /* ---------- the head: a near-round mochi skull; everything that sits on it is placed by yaw/pitch on the ellipsoid ---------- */
  function surf(K, E, yaw, pitch, d) {
    const x = E.a * Math.cos(pitch) * Math.sin(yaw), y = E.b * Math.sin(pitch), z = E.c * Math.cos(pitch) * Math.cos(yaw);
    const nx = x / (E.a * E.a), ny = y / (E.b * E.b), nz = z / (E.c * E.c);
    return { p: K.V(x * d, E.y + y * d, z * d), yaw: Math.atan2(nx, nz), pitch: Math.atan2(ny, Math.hypot(nx, nz)) };
  }
  function faceOut(o, s) { o.rotation.order = 'YXZ'; o.rotation.set(-s.pitch, s.yaw, 0); }

  /* big round starlit eyes: an ink disc, a violet iris (deep at the top, light below), a pupil, two highlights and two little
     lashes at the outer corner. Each eye is centred on its own origin so the blink (scale.y) closes it about its middle. */
  function eyeOn(K, fx, head, E, s, o) {
    const { THREE, basic, INK } = K, z = o.eye, R = (E.a + E.c) / 2;
    const at = surf(K, E, o.eyeYaw * s, o.eyePitch, 1), e = new THREE.Group(); e.position.copy(at.p); faceOut(e, at); head.add(e);
    e.updateMatrix(); const M = e.matrix.clone(), Mi = M.clone().invert(), v = new THREE.Vector3();
    /* each layer is a disc laid exactly on the ellipsoid (projected from its centre), lifted a hair above the one below */
    const dec = (geo, mat, a, b, lift, x, y) => {
      const gg = geo.clone(), p = gg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.set((x || 0) + a * p.getX(i), (y || 0) + b * p.getY(i), 0).applyMatrix4(M); v.y -= E.y;
        const q = Math.sqrt((v.x / E.a) ** 2 + (v.y / E.b) ** 2 + (v.z / E.c) ** 2); v.multiplyScalar((1 + lift) / q); v.y += E.y; v.applyMatrix4(Mi); p.setXYZ(i, v.x, v.y, v.z);
      }
      gg.computeVertexNormals(); const m = new THREE.Mesh(gg, typeof mat === 'number' ? basic(mat) : mat); e.add(m); return m;
    };
    if (!fx.irisGeo) {
      fx.irisGeo = paint(K, new THREE.CircleGeometry(1, 28), [C.iris, C.iris, K.mix(C.iris, C.irisL, 0.55), C.irisL], (x, y) => (0.55 - y) / 1.4);
      fx.irisMat = basic(0xffffff, { vertexColors: true }); fx.circle = new THREE.CircleGeometry(1, 28); fx.small = new THREE.CircleGeometry(1, 12);
    }
    dec(fx.circle, INK, 0.082 * z, 0.096 * z, 0.004);
    dec(fx.irisGeo, fx.irisMat, 0.068 * z, 0.08 * z, 0.008, 0, -0.004 * z);
    dec(fx.circle, INK, 0.038 * z, 0.046 * z, 0.012, 0, 0.004 * z);
    dec(fx.small, 0xffffff, 0.026 * z, 0.028 * z, 0.016, 0.026 * z * s, 0.03 * z);
    dec(fx.small, 0xffffff, 0.013 * z, 0.013 * z, 0.016, -0.022 * z * s, -0.036 * z);
    /* a tiny star glint in the iris, low on the inner side */
    const tw = dec(fx.star, 0xffffff, 0.012 * z, 0.012 * z, 0.016, 0.014 * z * s, -0.05 * z); tw.rotation.z = 0.2;
    /* two short lashes sweeping up and out from the outer top corner */
    const P = (x, y) => K.V(x, y, 0.006 - (x * x + y * y) / (2 * R));
    [[0.62, 0.82, 0.95, 1.02], [0.8, 0.58, 1.17, 0.7]].forEach(([x0, y0, x1, y1]) => {
      const pts = [P(s * 0.082 * z * x0, 0.096 * z * y0), P(s * 0.082 * z * (x0 + x1) / 2 + s * 0.004 * z, 0.096 * z * (y0 + y1) / 2 + 0.004 * z), P(s * 0.082 * z * x1, 0.096 * z * y1)];
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.0055 * z, 4, false), basic(INK)); e.add(m);
    });
    return e;
  }
  function headOn(K, fx, parent, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const outer = new THREE.Group(); outer.position.copy(o.pos); parent.add(outer);
    /* a fixed tilt inside the group the page turns: a gentle head cock */
    const head = new THREE.Group(); head.rotation.set(o.tiltX || 0, o.tiltY || 0, o.tiltZ || 0); outer.add(head);
    const E = { a: o.r * 1.06, b: o.r * 0.96, c: o.r, y: o.cy };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = E.y; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const eyes = [eyeOn(K, fx, head, E, -1, o), eyeOn(K, fx, head, E, 1, o)];
    /* blush, and gold star freckles scattered over it */
    const blush = [];
    for (const s of [-1, 1]) {
      const at = surf(K, E, 0.62 * s, -0.27, 0.99), b = new THREE.Mesh(fx.lo, basic(C.cheek, { transparent: true, opacity: 0.5, depthWrite: false }));
      b.scale.set(o.blushR, o.blushR * 0.58, o.blushR * 0.3); b.position.copy(at.p); faceOut(b, at); head.add(b); blush.push(b);
      [[0.5, -0.17, 1], [0.66, -0.13, 0.75], [0.57, -0.34, 0.6]].slice(0, o.freckles || 3).forEach(([yy, pp, k]) => {
        const sp = surf(K, E, yy * s, pp, 1.006), st = new THREE.Mesh(fx.star, basic(C.star)); st.scale.setScalar(0.022 * k * o.r / 0.42); st.position.copy(sp.p); faceOut(st, sp); st.rotation.z = 0.3 * s * k; head.add(st);
      });
    }
    /* rabbit muzzle: two cream pads, a little pink nose above them, the mouth line between; the chin under the pads is the jaw */
    const m = o.muz, M = surf(K, E, 0, o.muzPitch, 0.93);
    for (const s of [-1, 1]) {
      const pad = part(fx.lo, C.muz, { part: 'head', ow: 1.12, mat }); pad.scale.set(m * 0.62, m * 0.46, m * 0.5); pad.position.set(s * m * 0.48, M.p.y, M.p.z + m * 0.3); head.add(pad);
    }
    const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.16 }); nose.scale.set(m * 0.34, m * 0.2, m * 0.2); nose.position.set(0, M.p.y + m * 0.42, M.p.z + m * 0.66); nose.rotation.x = 0.25; head.add(nose);
    const glint = new THREE.Mesh(fx.bead, basic(0xffffff)); glint.scale.set(m * 0.08, m * 0.045, m * 0.04); glint.position.set(m * 0.08, M.p.y + m * 0.5, M.p.z + m * 0.82); head.add(glint);
    const philtrum = new THREE.Mesh(new THREE.CylinderGeometry(m * 0.035, m * 0.035, m * 0.24, 5), basic(INK)); philtrum.position.set(0, M.p.y + m * 0.17, M.p.z + m * 0.8); philtrum.rotation.x = 0.35; head.add(philtrum);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(m * 0.38, m * 0.3, m * 0.36); inside.position.set(0, M.p.y - m * 0.3, M.p.z + m * 0.22); head.add(inside);
    const tongue = new THREE.Mesh(fx.bead, basic(C.tongue)); tongue.scale.set(m * 0.24, m * 0.12, m * 0.2); tongue.position.set(0, M.p.y - m * 0.44, M.p.z + m * 0.36); head.add(tongue);
    const jaw = new THREE.Group(); jaw.position.set(0, M.p.y - m * 0.22, M.p.z + m * 0.05); head.add(jaw);
    const chin = part(fx.lo, C.muz, { part: 'head', ow: 1.1, mat }); chin.scale.set(m * 0.44, m * 0.27, m * 0.42); chin.position.set(0, -m * 0.12, m * 0.36); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, M.p.y - m * 0.3, M.p.z + m * 0.75); head.add(mouth);
    /* lop ears = "wings": long soft ears drooping down beside the head; the page swings them outward when it is happy */
    const wings = [];
    for (const s of [-1, 1]) {
      const at = surf(K, E, o.earYaw * s, o.earPitch, 0.86), w = new THREE.Group(); w.position.copy(at.p); w.userData.s = s; head.add(w);
      w.add(earOn(K, fx, s, o.ear, mat));
      wings.push(w);
    }
    const crest = new THREE.Group(), cp = surf(K, E, o.crestYaw || 0, o.crestPitch || 0.72, 0.97); crest.position.copy(cp.p); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head: outer, inner: head, E, eyes, blush, jaw, mouth, wings, crest, top };
  }
  /* one lop ear: a spoon-shaped soft leaf, narrow at the root and widest two thirds down, bulging out from the head and
     curling its tip a little forward; pink outside, pale pink lining inside */
  function earGeo(K, o) {
    const { THREE } = K, geo = new THREE.SphereGeometry(1, 28, 22), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const out = new THREE.Color(C.fur), inn = new THREE.Color(C.earIn), tip = new THREE.Color(C.furT), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (1 - y) / 2, wid = 0.62 + 0.75 * u - 0.25 * u * u;
      const X = x * o.w * wid, Y = -u * o.L, Z = z * o.t * (1 - 0.25 * u) + o.bulge * Math.sin(PI * Math.min(1, u * 1.1)) + o.curl * u * u * u;
      p.setXYZ(i, X + o.fwd * u * u * o.L, Y, Z);
      t.copy(out).lerp(inn, Math.min(1, Math.max(0, (-z + 0.25) / 0.6))).lerp(tip, Math.max(0, u - 0.82) * 2.4 * (z > -0.2 ? 1 : 0));
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals(); return geo;
  }
  function earOn(K, fx, s, o, mat) {
    const { THREE, part } = K;
    const g = new THREE.Group();
    /* local +y runs from the tip up to the root, local +z faces away from the head */
    const Y = K.V(-s * o.out, 1, -o.back).normalize(), Z = K.V(s, o.lift || 0.1, 0); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    if (!fx['ear' + o.L]) fx['ear' + o.L] = earGeo(K, Object.assign({ fwd: -0.1 }, o));
    const ear = part(fx['ear' + o.L], 0xffffff, { part: 'wing', mat: Object.assign({ vertexColors: true }, mat || {}) }); ear.scale.x = s; g.add(ear);
    if (mat && mat.emissive) fx.mats.push({ mat: ear.material, base: mat.emissiveIntensity });
    if (o.cuff) {
      /* a gold ear cuff near the root, with a little 桂花 (osmanthus) blossom on it */
      const cuff = part(new THREE.TorusGeometry(1, 0.22, 8, 20), C.gold, { part: 'wing', ow: 1.1, mat: { emissive: new THREE.Color(C.goldE), emissiveIntensity: o.cuffGlow || 0.08 } });
      cuff.scale.set(o.w * 0.78, o.w * 0.78, o.t * 1.6); cuff.rotation.x = PI / 2; cuff.position.set(0, -o.L * 0.2, o.bulge * 0.55); g.add(cuff);
      if (o.flower) flowerOn(K, fx, g, K.V(0, -o.L * 0.2, o.bulge * 0.55 + o.t * 1.3), o.flower);
    }
    return g;
  }
  /* osmanthus: four tiny round petals and a darker heart */
  function flowerOn(K, fx, parent, at, r) {
    const { THREE, part, basic } = K, f = new THREE.Group(); f.position.copy(at); parent.add(f);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, p = part(fx.bead, C.flower, { ow: 1.18, part: 'wing' }); p.scale.set(r * 0.55, r * 0.55, r * 0.3); p.position.set(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0); f.add(p); }
    const c = new THREE.Mesh(fx.bead, basic(0xe0761c)); c.scale.set(r * 0.3, r * 0.3, r * 0.2); c.position.z = r * 0.15; f.add(c);
    return f;
  }

  /* ---------- the gold crescent ornament (with a periwinkle star gem in its hollow when grown) ---------- */
  function crescentOn(K, fx, parent, o) {
    const { THREE, part } = K, grp = new THREE.Group(); if (o.at) grp.position.copy(o.at); if (o.rot) grp.rotation.set(o.rot[0], o.rot[1], o.rot[2]); parent.add(grp);
    const glow = o.glow || 0.12;
    const cr = part(fx.crescent, C.gold, { part: 'head', ow: 1.06, mat: { emissive: new THREE.Color(C.goldE), emissiveIntensity: glow } });
    cr.scale.set(o.r, o.r, o.r * (o.depth || 1)); cr.position.y = o.r * 0.9; grp.add(cr); fx.mats.push({ mat: cr.material, base: glow });
    if (o.gem) {
      const gm = part(fx.starGem, C.gem, { part: 'head', ow: 1.12, mat: { emissive: new THREE.Color(C.irisL), emissiveIntensity: o.gemGlow || 0.25 } });
      gm.scale.setScalar(o.r * o.gem); gm.position.set(0, o.r * 1.15, o.r * 0.05); grp.add(gm); fx.mats.push({ mat: gm.material, base: o.gemGlow || 0.25 });
      fx.twinkle.push({ o: gm, base: o.r * o.gem, ph: 0.3 });
    }
    return grp;
  }

  /* ---------- body parts ---------- */
  function torsoOn(K, fx, body, o) {
    const { part } = K, mat = Object.assign({ vertexColors: true }, o.mat || {});
    const t = part(fx.torso, 0xffffff, { part: 'belly', mat }); t.scale.set(o.a, o.b, o.c); t.position.set(0, o.y, o.z || 0); body.add(t);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: t.material, base: o.mat.emissiveIntensity });
    return t;
  }
  /* a stubby foot: a round pink bun with a cream pad and three toe beans showing at the front */
  function footOn(K, fx, body, at, r, mat, rotX) {
    const { THREE, part, basic } = K, f = new THREE.Group(); f.position.copy(at); if (rotX) f.rotation.x = rotX; body.add(f);
    const bun = part(fx.limb, 0xffffff, { part: 'belly', ow: 1.08, mat: Object.assign({ vertexColors: true }, mat || {}) }); bun.scale.set(r, r * 0.66, r * 1.3); f.add(bun);
    const pad = new THREE.Mesh(fx.lo, K.toon(C.belly)); pad.scale.set(r * 0.62, r * 0.42, r * 0.3); pad.position.set(0, -r * 0.08, r * 1.12); f.add(pad);
    for (let i = -1; i <= 1; i++) { const b = new THREE.Mesh(fx.bead, basic(C.nose)); b.scale.set(r * 0.13, r * 0.11, r * 0.06); b.position.set(i * r * 0.3, r * 0.28 - Math.abs(i) * r * 0.04, r * 1.16 - Math.abs(i) * r * 0.05); f.add(b); }
    return f;
  }
  /* a short round arm from the shoulder S to the paw P (a pivot group at S, so a paw can lift now and then) */
  function armOn(K, fx, body, S, P, r, mat, wave) {
    const { THREE, part, V } = K, g = new THREE.Group(); g.position.copy(S); body.add(g);
    const d = P.clone().sub(S), L = d.length();
    const arm = part(fx.limb, 0xffffff, { part: 'belly', ow: 1.08, mat: Object.assign({ vertexColors: true }, mat || {}) });
    arm.scale.set(r, L * 0.5 + r * 0.55, r); arm.position.copy(d).multiplyScalar(0.5); arm.quaternion.setFromUnitVectors(V(0, -1, 0), d.clone().normalize()); g.add(arm);
    const paw = part(fx.lo, C.belly, { part: 'belly', ow: 1.1, mat }); paw.scale.set(r * 1.05, r * 0.95, r * 1.05); paw.position.copy(d); g.add(paw);
    if (wave) fx.paws.push(Object.assign({ o: g }, wave));
    const hand = new THREE.Object3D(); hand.position.copy(d); g.add(hand);
    return { g, hand };
  }
  /* cloud-puff tail: a cluster of white puffs with a lavender shade underneath; it breathes softly */
  function cloudTail(K, fx, body, at, k, mat) {
    const { THREE, part } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    if (!fx.puff) fx.puff = paint(K, new THREE.SphereGeometry(1, 24, 18), [C.cloudS, C.cloud, C.cloud], (x, y) => (y + 0.8) / 1.3);
    const inner = new THREE.Group(); tail.add(inner);
    [[0, 0, -0.02, 1], [-0.62, -0.18, -0.2, 0.7], [0.62, -0.16, -0.22, 0.72], [0.05, 0.5, -0.28, 0.62], [0, -0.42, -0.3, 0.55]].forEach(([x, y, z, r]) => {
      const p = part(fx.puff, 0xffffff, { part: 'tail', ow: 1.06, mat: Object.assign({ vertexColors: true }, mat || {}) }); p.scale.setScalar(r * k); p.position.set(x * k, y * k, z * k); inner.add(p);
    });
    fx.bob.push({ o: inner, breathe: true, sp: 2.2, ph: 0.7, amp: 0.04 });
    return tail;
  }
  /* a flat double-sided ribbon through a list of samples {p, sd (unit width direction), w, c (colour)}, with fine ink edges */
  function ribbon(K, fx, sm, o) {
    const { THREE, basic, INK } = K, pos = [], col = [], idx = [], ea = [], eb = [], n = sm.length - 1;
    sm.forEach((q, i) => {
      const a = q.p.clone().addScaledVector(q.sd, -q.w / 2), b = q.p.clone().addScaledVector(q.sd, q.w / 2); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); ea.push(a); eb.push(b);
      col.push(q.c.r, q.c.g, q.c.b, q.c.r, q.c.g, q.c.b);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = K.toon(0xffffff, Object.assign({ vertexColors: true, side: THREE.DoubleSide }, o.mat || {}));
    const m = new THREE.Mesh(geo, mat); m.userData.part = o.part || 'belly';
    if (o.mat && o.mat.emissive) fx.mats.push({ mat, base: o.mat.emissiveIntensity });
    const inkM = basic(INK);
    for (const e of [ea, eb]) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e), n, o.ink || 0.0065, 4, false), inkM); l.raycast = K.noRay; m.add(l); }
    /* close the free ends with an ink line too */
    for (const i of o.caps || [0, n]) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(ea[i], eb[i]), 1, o.ink || 0.0065, 4, false), inkM); l.raycast = K.noRay; m.add(l); }
    return m;
  }
  /* piecewise-linear lookup in a table indexed by a fractional control-point number */
  const lerpTab = (tab, k) => { const j = Math.max(0, Math.min(tab.length - 2, Math.floor(k))), f = Math.max(0, Math.min(1, k - j)); return [tab[j], tab[j + 1], f]; };

  /* the 披帛: one long soft shawl. It swags low across the back (never a straight band), rises over the shoulders, makes a
     soft arc down outside each arm, and its two ends flutter out and back. o.path(s) lists the control points from the
     middle of the back out to the tip on side s; o.width and o.face are tables over those points (the face is the
     direction the ribbon's face looks, which makes it twist). Each end hangs in a pivot group (from o.pivot) so it sways. */
  function sashOn(K, fx, body, o) {
    const { THREE, V } = K, grp = new THREE.Group(); body.add(grp);
    const L = o.path(-1), R = o.path(1), M = R.length, pts = L.slice(1).reverse().concat(R), N = pts.length, mid = M - 1;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const cs = o.stops.map(x => new THREE.Color(x)), tmp = new THREE.Vector3();
    /* control-point number i (0..N-1) along the whole shawl -> a ribbon sample */
    const sample = (i, dir) => {
      const t = i / (N - 1), p = curve.getPoint(t), tan = curve.getTangent(t).multiplyScalar(dir), k = Math.abs(i - mid), s = i < mid ? -1 : 1;
      const [fa, fb, f] = lerpTab(o.face, k), nf = V(s * (fa[0] + (fb[0] - fa[0]) * f), fa[1] + (fb[1] - fa[1]) * f, fa[2] + (fb[2] - fa[2]) * f).normalize();
      const sd = tmp.crossVectors(tan, nf).clone(); if (sd.lengthSq() < 1e-6) sd.set(0, 1, 0); sd.normalize();
      const [wa, wb, g] = lerpTab(o.width, k), u = k / (M - 1) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(u));
      return { p, sd, w: wa + (wb - wa) * g, c: cs[j].clone().lerp(cs[j + 1], u - j) };
    };
    const run = (i0, i1, n, dir) => { const a = []; for (let j = 0; j <= n; j++) a.push(sample(i0 + (i1 - i0) * j / n, dir)); return a; };
    const pv = o.pivot, mat = o.mat;
    grp.add(ribbon(K, fx, run(mid - pv, mid + pv, 64, 1), { mat, part: 'belly', caps: [] }));
    const ends = [];
    for (const s of [-1, 1]) {
      const i0 = mid + s * pv, i1 = s > 0 ? N - 1 : 0, piv = new THREE.Group(), at = curve.getPoint(i0 / (N - 1)); piv.position.copy(at); grp.add(piv);
      const sm = run(i0, i1, 44, s); sm.forEach(q => q.p.sub(at));
      piv.add(ribbon(K, fx, sm, { mat, part: 'belly', caps: [44] }));
      fx.sway.push({ o: piv, s, amp: o.swayAmp || 0.06, sp: o.swaySp || 1.6, ph: s > 0 ? 0 : 1.3 });
      ends.push(piv);
    }
    return { grp, ends };
  }

  /* a soft cloud to ride on (an effect: framing ignores it) */
  function cloudOn(K, fx, parent, at, k) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(at); parent.add(grp);
    if (!fx.cloudGeo) fx.cloudGeo = paint(K, new THREE.SphereGeometry(1, 24, 16), [C.cloudS, C.cloud, C.cloud], (x, y) => (y + 0.7) / 1.2);
    [[0, 0, 0, 1.25], [-1.15, -0.12, 0.35, 0.95], [1.15, -0.1, 0.3, 0.95], [-0.7, 0.05, -1.0, 0.9], [0.75, 0.02, -1.0, 0.9], [0, -0.05, 0.95, 0.85], [-1.7, -0.22, -0.4, 0.62], [1.7, -0.24, -0.45, 0.62]].forEach(([x, y, z, r]) => {
      const b = part(fx.cloudGeo, 0xffffff, { mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } }); b.scale.set(r * k, r * k * 0.62, r * k * 0.9); b.position.set(x * k, y * k, z * k); grp.add(b);
    });
    fx.bob.push({ o: grp, y: at.y, amp: 0.02, sp: 1.8, ph: 0.4 });
    return K.fx(grp);
  }
  /* a small crescent halo, a head ornament floating behind the top of the head: a solid gold crescent turned by `turn`
     and bent round the head (its horns curve forward on a cylinder of radius bend), so it reads as a curved band from the
     side too, with three little stars on it */
  function haloOn(K, fx, parent, at, r, o) {
    const { THREE, part, basic } = K, halo = new THREE.Group(); halo.position.copy(at); halo.rotation.x = o.tilt || 0; parent.add(halo);
    const geo = new THREE.ExtrudeGeometry(crescentShape(K, 0.22, 0.9), { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 2, curveSegments: 10, steps: 1 });
    geo.computeBoundingBox(); const bc = geo.boundingBox.getCenter(new THREE.Vector3()); geo.translate(-bc.x, -bc.y, -bc.z);
    const p = geo.attributes.position, c = Math.cos(o.turn), sn = Math.sin(o.turn), Rb = o.bend / r;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * c - p.getY(i) * sn, y = p.getX(i) * sn + p.getY(i) * c, z = p.getZ(i), th = x / Rb, rr = Rb - z;
      p.setXYZ(i, rr * Math.sin(th), y, Rb - rr * Math.cos(th));
    }
    geo.computeVertexNormals();
    const m = part(geo, C.gold, { part: 'head', ow: 1.05, mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.4 } }); m.scale.setScalar(r); halo.add(m);
    fx.mats.push({ mat: m.material, base: 0.4 });
    o.stars.forEach(([a, k], i) => {
      const x0 = Math.cos(a) * 1.08 - bc.x, y0 = Math.sin(a) * 1.08 - bc.y, x = x0 * c - y0 * sn, y = x0 * sn + y0 * c, th = x / Rb;
      const st = new THREE.Mesh(fx.star, basic(i % 2 ? 0xffffff : C.star, { side: THREE.DoubleSide })); st.scale.setScalar(r * k);
      st.position.set(Rb * Math.sin(th) * r, y * r, (Rb - Rb * Math.cos(th)) * r - 0.02); st.rotation.y = th; halo.add(st);
      fx.twinkle.push({ o: st, base: st.scale.x, ph: i * 1.3 });
    });
    return K.fx(halo);
  }
  function starMote(K, fx, parent, o) {
    const { THREE, basic } = K, m = new THREE.Mesh(fx.star, basic(o.color || C.star, { transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); parent.add(m); K.fx(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.37 + 0.1, drift: 0.05, sp: 0.3, rise: 0.6 }, o));
  }

  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.3 : s.mood === 'lose' ? 0.75 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat, pulse = 0.85 + 0.15 * Math.sin(now * 2.6), slow = s.sleep ? 0.4 : 1;
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) {
        if (c.breathe) c.o.scale.setScalar(1 + Math.sin(now * c.sp * slow + c.ph) * c.amp);
        else c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp;
      }
      for (const w of fx.sway) { w.o.rotation.z = w.s * Math.sin(now * w.sp * slow + w.ph) * w.amp; w.o.rotation.x = Math.sin(now * w.sp * 0.8 * slow + w.ph + 0.6) * w.amp * 0.8; }
      for (const t of fx.twinkle) t.o.scale.setScalar(t.base * (0.85 + 0.2 * Math.sin(now * 3.1 + t.ph)));
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 1.7 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.4 + p.ph * 7) * p.drift * 0.6);
        p.m.rotation.z = now * 1.5 + p.ph; p.m.material.opacity = Math.sin(t * PI) * (s.sleep ? 0.25 : 0.9) * Math.min(1, H);
      }
      /* now and then a front paw comes up in a little wave, then goes back down */
      for (const p of fx.paws) {
        const t = (now + p.ph) % p.every, k = s.sleep || t > 1.2 ? 0 : Math.sin(PI * t / 1.2);
        p.o.rotation.x = -k * p.lift; p.o.rotation.z = p.s * k * (0.75 + 0.2 * Math.sin(t * 14));
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a pink mochi that is nearly all head — short lop ears, a gold crescent clip, star freckles, tiny paws
     and feet and a puff of cloud for a tail ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.92);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, { a: 0.3, b: 0.25, c: 0.28, y: 0.25, z: -0.02 });
    for (const s of [-1, 1]) footOn(K, fx, body, V(0.13 * s, 0.05, 0.13), 0.085, null, 0);
    const arms = [-1, 1].map(s => armOn(K, fx, body, V(0.24 * s, 0.32, 0.08), V(0.25 * s, 0.2, 0.2), 0.06, null, null));
    const H = headOn(K, fx, body, { pos: V(0, 0.36, 0.03), r: 0.43, cy: 0.2, eye: 1.36, eyeYaw: 0.37, eyePitch: -0.02, blushR: 0.08, muz: 0.085, muzPitch: -0.33,
      ear: { L: 0.34, w: 0.085, t: 0.05, bulge: 0.03, curl: 0.02, out: 0.42, back: 0.18 }, earYaw: 1.12, earPitch: 0.52, crestYaw: 0.42, crestPitch: 0.72, topY: 0.92, tiltZ: 0.06, freckles: 2 });
    /* a little gold crescent hair clip, pinned at a tilt on the right of the crown */
    crescentOn(K, fx, H.crest, { r: 0.075, rot: [-0.3, 0.35, -0.45], depth: 0.8 });
    const tail = cloudTail(K, fx, body, V(0, 0.18, -0.3), 0.075);
    const hand = new THREE.Object3D(); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); arms[1].hand.add(hand);
    return { g, body, centerY: 0.3, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.85, bouncy: 1.5, update: animate(fx) };
  }

  /* ---------- 成年: a round moon bunny sitting up — long lop ears with gold cuffs, a crescent tiara with a star gem, the
     periwinkle 披帛 over its shoulders, paws at its tummy, a big cloud tail ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, { a: 0.4, b: 0.31, c: 0.37, y: 0.31, z: -0.02 });
    for (const s of [-1, 1]) footOn(K, fx, body, V(0.18 * s, 0.055, 0.21), 0.1, null, 0);
    const arms = [-1, 1].map(s => armOn(K, fx, body, V(0.31 * s, 0.43, 0.1), V(0.21 * s, 0.3, 0.33), 0.075, null, s > 0 ? { s: 1, ph: 1.7, every: 7, lift: 0.75 } : null));
    const H = headOn(K, fx, body, { pos: V(0, 0.57, 0.05), r: 0.42, cy: 0.27, eye: 1.3, eyeYaw: 0.37, eyePitch: -0.02, blushR: 0.075, muz: 0.085, muzPitch: -0.33,
      ear: { L: 0.56, w: 0.11, t: 0.055, bulge: 0.04, curl: 0.04, out: 0.36, back: 0.2, cuff: true }, earYaw: 1.1, earPitch: 0.52, crestPitch: 0.62, topY: 0.98, tiltZ: -0.05 });
    crescentOn(K, fx, H.crest, { r: 0.1, rot: [-0.35, 0, 0], depth: 0.8, gem: 0.42 });
    sashOn(K, fx, body, { pivot: 6, stops: [C.sashL, C.sash, C.sash, C.sashD, C.sash],
      path: s => [V(0, 0.17, -0.44), V(s * 0.2, 0.22, -0.41), V(s * 0.35, 0.34, -0.27), V(s * 0.42, 0.45, -0.06), V(s * 0.48, 0.38, 0.08), V(s * 0.5, 0.27, 0.13), V(s * 0.46, 0.18, 0.15),
        V(s * 0.54, 0.1, 0.07), V(s * 0.61, 0.11, -0.04), V(s * 0.66, 0.17, -0.16), V(s * 0.68, 0.25, -0.27), V(s * 0.68, 0.32, -0.36)],
      width: [0.085, 0.085, 0.07, 0.055, 0.06, 0.075, 0.08, 0.09, 0.1, 0.105, 0.1, 0.08],
      face: [[0, 0.6, -1], [0.4, 0.5, -1], [0.85, 0.3, -0.6], [0.6, 0.9, -0.1], [0.85, 0.2, 0.5], [0.75, 0.05, 0.65], [0.75, 0.05, 0.65], [0.4, 0.6, 0.6], [0.3, 0.8, 0.5], [0.45, 0.4, 0.8], [0.6, 0.1, 0.8], [0.55, 0.1, 0.85]] });
    const tail = cloudTail(K, fx, body, V(0, 0.2, -0.38), 0.115);
    const hand = new THREE.Object3D(); hand.rotation.set(0.2, 0, -0.55); arms[1].hand.add(hand);
    return { g, body, centerY: 0.34, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0, hover: false, pitchK: 1.05, footprint: 1, bouncy: 1.2, update: animate(fx) };
  }

  /* ---------- 化形: the moon-palace spirit floats on a little cloud — softly glowing, ears in gold cuffs with osmanthus, a
     crescent crown with a shining star, the 披帛 streaming out behind, a crescent halo and stars twinkling around it ---------- */
  function buildAscend(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const glow = { emissive: new THREE.Color(0xff9fbf), emissiveIntensity: 0.06 };
    const g = new THREE.Group(); g.scale.setScalar(1.07);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, { a: 0.39, b: 0.31, c: 0.36, y: 0.36, z: -0.02, mat: glow });
    /* feet tucked forward, as if sitting on the cloud */
    for (const s of [-1, 1]) footOn(K, fx, body, V(0.17 * s, 0.11, 0.24), 0.095, glow, -0.45);
    const arms = [-1, 1].map(s => armOn(K, fx, body, V(0.3 * s, 0.48, 0.1), V(0.2 * s, 0.35, 0.33), 0.073, glow, s > 0 ? { s: 1, ph: 2.4, every: 8, lift: 0.75 } : null));
    const H = headOn(K, fx, body, { pos: V(0, 0.62, 0.05), r: 0.42, cy: 0.27, eye: 1.3, eyeYaw: 0.37, eyePitch: -0.02, blushR: 0.075, muz: 0.085, muzPitch: -0.33, mat: glow,
      ear: { L: 0.6, w: 0.115, t: 0.055, bulge: 0.05, curl: 0.05, out: 0.2, back: 0.24, cuff: true, cuffGlow: 0.2, flower: 0.045 }, earYaw: 1.1, earPitch: 0.52, crestPitch: 0.62, topY: 1.02, tiltZ: 0.05 });
    /* a taller crescent crown with a bright star gem */
    crescentOn(K, fx, H.crest, { r: 0.13, rot: [-0.3, 0, 0], depth: 0.8, gem: 0.48, glow: 0.3, gemGlow: 0.5 });
    sashOn(K, fx, body, { pivot: 6, stops: [C.sashL, C.sash, C.sashD, C.sash, C.sashL], mat: { emissive: new THREE.Color(C.sashL), emissiveIntensity: 0.12 }, swayAmp: 0.1, swaySp: 1.3,
      path: s => [V(0, 0.22, -0.52), V(s * 0.22, 0.27, -0.48), V(s * 0.38, 0.39, -0.3), V(s * 0.44, 0.5, -0.08), V(s * 0.5, 0.43, 0.08), V(s * 0.53, 0.33, 0.13), V(s * 0.5, 0.25, 0.12),
        V(s * 0.64, 0.2, 0.04), V(s * 0.74, 0.23, -0.12), V(s * 0.78, 0.29, -0.32), V(s * 0.78, 0.26, -0.52), V(s * 0.76, 0.31, -0.72), V(s * 0.74, 0.38, -0.9)],
      width: [0.09, 0.09, 0.08, 0.06, 0.065, 0.08, 0.085, 0.095, 0.11, 0.12, 0.12, 0.115, 0.095],
      face: [[0, 0.6, -1], [0.4, 0.5, -1], [0.85, 0.3, -0.6], [0.6, 0.9, -0.1], [0.85, 0.2, 0.5], [0.75, 0.05, 0.65], [0.75, 0.05, 0.65], [0.4, 0.7, 0.4], [0.4, 0.8, 0.2], [0.5, 0.7, 0.1], [0.45, 0.8, 0.05], [0.55, 0.7, 0.0], [0.5, 0.8, 0.0]] });
    const tail = cloudTail(K, fx, body, V(0, 0.24, -0.37), 0.1, glow);
    cloudOn(K, fx, body, V(0, 0.0, -0.02), 0.28);
    haloOn(K, fx, H.inner, V(0, H.E.y + 0.47, -0.4), 0.31, { turn: 3.49, tilt: -0.85, bend: 0.9, stars: [[-PI * 0.5, 0.17], [-PI * 0.15, 0.11], [-PI * 0.85, 0.11]] });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 0.72 + (i % 3) * 0.08; starMote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 3) * 0.2, z: Math.sin(a) * r * 0.7, rise: 0.9, size: 0.035 + (i % 2) * 0.012, sp: 0.18 + (i % 3) * 0.05, color: i % 2 ? 0xffffff : C.star }); }
    const hand = new THREE.Object3D(); hand.rotation.set(0.2, 0, -0.55); arms[1].hand.add(hand);
    return { g, body, centerY: 0.38, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail, hand,
      lift: 0.32, hover: true, pitchK: 0.95, footprint: 0.9, bouncy: 1, update: animate(fx) };
  }

  LP.moon = {
    label: '广寒灵兔', name: '小婵', element: '风',
    voice: { pitch: 1700, type: 'sine' },
    egg: { shell: 0xfde3ee, spot: 0xf7cd5c, glow: 0xc9d0ff },   /* the pink fur, the moon gold, the periwinkle 披帛 */
    hatchLine: '呼～从月亮上跳下来啦！主人好～',
    lines: {
      head: ['嘿嘿，月牙别碰歪了', '再摸摸头嘛', '今晚打几局？', '月亮出来啦～'],
      belly: ['肚子软软的像糯米团', '咯咯咯好痒', '别戳，要变成汤圆了'],
      wing: ['耳朵垂下来才可爱', '耳朵扇一扇，风就来了', '轻点揪耳朵嘛'],
      tail: ['尾巴是一朵云哦', '别抓，云要散啦'],
      pet: ['好舒服…想睡觉了', '主人的手好暖', '再揉揉耳朵根'],
      eat: ['好甜！比月饼还甜', '啊呜～', '灵果最好吃了'],
      catch: ['接住啦！清风送球～', '月下接杀，稳！', '再来一个！'],
      night: ['Zzz…（梦见广寒宫）']
    },
    stageNotes: {
      baby: '刚破壳的粉色小糯米团，几乎全是圆脑袋：一对短短的垂耳贴在脸旁，紫罗兰色的大眼睛闪着星光，脸颊上几颗金色小星星雀斑，奶白的兔子嘴，头顶歪别着一枚金月牙发夹，身后一小朵云做尾巴。',
      adult: '圆滚滚坐着的月宫灵兔：长长的垂耳戴着金耳环，额前一弯金月牙，月牙怀里嵌着一颗淡紫星石；肩上搭着一条淡紫披帛，两端垂在身侧轻轻飘动，小爪子捧在肚皮前，屁股上一大朵云尾巴。',
      ascend: '化形后坐着一朵小云飘在空中，全身泛着柔和的月光：耳环上开着小桂花，额前的月牙冠托着一颗发光的星石，披帛长长地向身后飘扬，脑后一弯月牙光环，身边几颗星星一闪一闪。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
