/* 雷纹白虎 — rare thunder-element pet: a snow-white tiger with deep indigo stripes, a 王 mark on the brow, ice-blue eyes,
   ringed tail and stripes that glow with lightning as it grows; ascended it rides a storm cloud on wings of lightning with a
   ring of thunder drums behind it. See pets/CONTRACT.md for what build() must return and pets/ART.md for the look. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    fur: 0xf6f8fd, shade: 0xb8c4e6, belly: 0xffffff, stripe: 0x2b2e5e, muz: 0xfffcf4, nose: 0xf28aa6, earIn: 0xffc6d3, mouth: 0x9a3b4b,
    iris: 0x1b63c8, irisL: 0x9be8ff, glow: 0x8fd8ff, bolt: 0xfff27a, boltE: 0xffd84a, volt: 0xb9a6ff, gold: 0xf2c94c, goldD: 0xc8922e,
    cloud: 0x474c7d, cloudL: 0x8f96c4
  };
  /* a ⚡ outline, about one unit tall, centred */
  const BOLT = [[-0.06, 0.5], [-0.26, -0.03], [-0.03, -0.03], [-0.16, -0.5], [0.26, 0.1], [0.03, 0.1], [0.16, 0.5]];

  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* unit sphere pinched to a soft point at +y: ear tufts, cheek ruff, feathers */
  function leafGeo(K, ws, hs) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.75 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  /* flat decal disc whose rim is pushed back so it hugs a curved head once scale.z is set */
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  function makeFx(K) {
    const { THREE } = K;
    const fx = {
      mats: [], motes: [], flick: [], bob: [], paws: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), bead: new THREE.SphereGeometry(1, 10, 6),
      leaf: leafGeo(K, 10, 8), fang: new THREE.ConeGeometry(1, 1, 8), disc: capGeo(K, 22), dot: capGeo(K, 10), limb: new THREE.SphereGeometry(1, 12, 9)
    };
    /* skull: white with a cool blue-white crown */
    const sg = new THREE.SphereGeometry(1, 36, 26), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const v = skullWarp(sp.getX(i), sp.getY(i), sp.getZ(i)); sp.setXYZ(i, v[0], v[1], v[2]); }
    sg.computeVertexNormals();
    fx.skull = paint(K, sg, [C.shade, C.fur, C.muz], (i, p) => (0.75 - p.getY(i)) / 1.0 + p.getZ(i) * 0.15);
    /* torso: cool blue-white back fading to a white belly */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 36, 26), [C.shade, C.fur, C.belly, C.belly], (i, p) => (0.8 - p.getY(i)) / 1.6);
    fx.boltGeo = boltGeo(K);
    return fx;
  }
  function boltGeo(K) {
    const { THREE } = K, s = new THREE.Shape();
    BOLT.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1, curveSegments: 1 });
    geo.center(); return geo;
  }
  function bolt(K, fx, parent, h, o) {
    const m = K.part(fx.boltGeo, o.color || C.bolt, { part: o.part || 'head', ow: 1.12, mat: { emissive: new K.THREE.Color(o.em || C.boltE), emissiveIntensity: o.glow || 0.35 } });
    m.scale.setScalar(h); if (o.at) m.position.copy(o.at); if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]); parent.add(m);
    fx.mats.push({ mat: m.material, base: o.glow || 0.35 });
    return m;
  }
  /* jagged lightning: a thin glowing tube along straight segments; flickers on and off */
  function zigOn(K, fx, parent, pts, r, o) {
    const { THREE } = K, path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const m = new THREE.Mesh(new THREE.TubeGeometry(path, (pts.length - 1) * 3, r, 5, false), K.basic(o.color || C.irisL, { transparent: true, opacity: 0.95 }));
    parent.add(m); fx.flick.push({ m, ph: fx.flick.length * 0.77 + (o.ph || 0), rate: o.rate || 6, duty: o.duty || 0.35 });
    return m;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
  /* tapered tube along a curve, coloured along its length, with a fatter back-face copy as its ink outline */
  function tube(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 8;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = prof(t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals(); return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.014), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }

  /* ---------- painted marks: a strip lying on a surface P(u, v), from f(t) = [u, v, half-width in u, half-width in v] ---------- */
  function band(K, fx, parent, P, n, f, o) {
    const { THREE } = K, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const [u, v, hu, hv] = f(i / n), a = P(u - hu, v - hv), b = P(u + hu, v + hv);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 };
    if (o.glow) { mat.emissive = new THREE.Color(o.em || C.glow); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(geo, K.toon(o.color || C.stripe, mat)); m.userData.part = o.part || 'belly'; parent.add(m);
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    return m;
  }
  /* the tiger skull on a unit sphere: full puffy cheeks below the eyes, a broad flat brow, the lower face pushed forward */
  function skullWarp(x, y, z) {
    const c = Math.exp(-Math.pow((y + 0.28) / 0.34, 2)), f = Math.max(0, z);
    let X = x * (1 + 0.2 * c), Y = y > 0.35 ? 0.35 + (y - 0.35) * 0.82 : y, Z = z + 0.1 * c * f * f;
    if (y < -0.55) Y = -0.55 + (y + 0.55) * 0.75;
    return [X, Y, Z];
  }
  /* a point on the warped skull, for features that must sit on it */
  const skAt = (K, E, yaw, pitch, d) => { const v = skullWarp(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)); return K.V(E.x + E.a * v[0] * d, E.y + E.b * v[1] * d, E.z + E.c * v[2] * d); };
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  /* a point on a torso ellipsoid: phi goes round its cross-section at z from the right flank (0) over the spine (pi/2) */
  const torsoAt = (K, E, d) => (phi, z) => { const r = Math.sqrt(Math.max(0, 1 - (z / E.c) * (z / E.c))) * d; return K.V(E.x + E.a * r * Math.cos(phi), E.y + E.b * r * Math.sin(phi), E.z + z); };
  /* tiger stripes down both flanks: each pair meets near the spine and tapers to a point low on the side, slanting back */
  function bodyStripes(K, fx, frame, E, zs, o) {
    const P = torsoAt(K, E, 1.012);
    zs.forEach(([z, w, len]) => {
      for (const s of [-1, 1]) {
        band(K, fx, frame, P, 10, t => {
          const phi = Math.PI / 2 - s * (0.12 + t * len), zz = z - t * 0.08 + Math.sin(t * 5) * 0.012;
          return [phi, zz, 0, w * Math.pow(1 - t, 0.75) + 0.002];
        }, o);
      }
    });
  }

  /* ---------- head: wide white skull, 王 on the brow, big ice-blue eyes, whisker pads, pink nose, round ears with the
     white spot on their dark backs, a white cheek ruff ---------- */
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
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const outer = new THREE.Group(); outer.position.copy(o.pos); body.add(outer);
    /* a fixed tilt inside the group the page turns: chin a little down and the head cocked, for attitude */
    const head = new THREE.Group(); head.rotation.set(o.tiltX || 0, o.tiltY || 0, o.tiltZ || 0); outer.add(head);
    const R = o.r, E = { a: R * 1.06, b: R * 0.94, c: R * 0.94, x: 0, y: o.cy, z: 0 };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const HP = (yaw, pitch) => skAt(K, E, yaw, pitch, 1.01);
    /* 王: three bars and a stroke down the middle */
    const sm = { part: 'head', glow: o.stripeGlow, em: C.glow };
    [[0.78, 0.2], [0.64, 0.15], [0.5, 0.22]].forEach(([p, L]) => band(K, fx, head, HP, 8, t => [-L + 2 * L * t, p, 0, 0.032 * (1 - 0.5 * Math.pow(Math.abs(t * 2 - 1), 3))], sm));
    band(K, fx, head, HP, 8, t => [0, 0.48 + 0.32 * t, 0.035, 0], sm);
    /* temple stripes running in toward the eyes */
    for (const s of [-1, 1]) {
      [[0.36, 0.42], [0.16, 0.36]].forEach(([p, L]) => band(K, fx, head, HP, 8, t => [s * (1.42 - L * t), p + 0.06 * t, 0, 0.05 * Math.pow(1 - t, 0.8) + 0.002], sm));
    }
    /* three stripes running from the crown down the back of the head */
    [[-0.32, 0.8], [0, 0.9], [0.32, 0.8]].forEach(([d, L]) => band(K, fx, head, HP, 8, t => [Math.PI + d + d * 0.3 * t, 1.05 - L * t, 0.09 * Math.pow(1 - t, 0.8) + 0.004, 0], sm));
    /* eyes */
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(skAt(K, E, 0.37 * s, -0.04, 1.004)); faceOut(e, 0.37 * s * 0.85, -0.04); e.rotation.z = -0.12 * s * (o.slant || 1); head.add(e); eyes.push(e);
      const hw = 0.085 * z, hh = 0.092 * z * o.eyeH, L = lidLine(hw, hh, s, { lidIn: 0.62, lidOut: 1.02 });
      const dec = (geo, c, a, b, zz, x, y, mg) => {
        const m = new THREE.Mesh(clipDisc(K, geo === fx.dot ? 10 : 22, a, b, x || 0, y || 0, xx => L(xx) - (mg == null ? hh * 0.15 : mg)), basic(c));
        m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m); return m;
      };
      dec(fx.disc, INK, 0.085 * z, 0.092 * z * o.eyeH, 0, 0, 0, 0);
      dec(fx.disc, C.iris, 0.07 * z, 0.078 * z * o.eyeH, 0.003);
      dec(fx.disc, INK, 0.046 * z, 0.062 * z * o.eyeH, 0.007, 0, 0.004 * z);
      dec(fx.dot, 0xffffff, 0.022 * z, 0.024 * z, 0.01, 0.024 * z, 0.014 * z * o.eyeH, -hh);
      dec(fx.dot, 0xffffff, 0.012 * z, 0.012 * z, 0.01, -0.024 * z, -0.03 * z * o.eyeH);
      browOn(K, e, hw, hh, s, R, L, { brow: C.stripe, browIn: 1.3, browOut: 1.52 });
      const b = new THREE.Mesh(fx.bead, basic(0xff8aa0, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(skAt(K, E, 0.78 * s, -0.3, 0.99)); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    /* whisker pads, nose and chin */
    const m = o.muz, M = skAt(K, E, 0, -0.36, 0.9);
    for (const s of [-1, 1]) {
      const pad = part(fx.ball, C.muz, { part: 'head', ow: 1.07, mat }); pad.scale.set(m * 0.62, m * 0.5, m * 0.55); pad.position.set(s * m * 0.5, M.y, M.z + m * 0.3); head.add(pad);
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(fx.bead, basic(C.stripe)); d.scale.setScalar(m * 0.05); d.position.set(s * m * (0.42 + 0.16 * (i % 2)), M.y + m * (0.12 - i * 0.12), M.z + m * 0.3 + m * 0.53 - Math.abs(i - 1) * m * 0.02); head.add(d); }
      /* whiskers: three fine pale lines fanning out of each pad */
      for (let i = 0; i < 3; i++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, m * 2.2, 4), basic(0xffffff)); w.rotation.z = s * (Math.PI / 2 + (i - 1) * 0.22); w.rotation.y = -s * 0.35;
        w.position.set(s * m * 1.5, M.y + m * (0.06 - i * 0.12), M.z + m * 0.27); head.add(w);
      }
    }
    const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.12 }); nose.scale.set(m * 0.36, m * 0.22, m * 0.2); nose.position.set(0, M.y + m * 0.38, M.z + m * 0.72); nose.rotation.x = 0.3; head.add(nose);
    const glint = new THREE.Mesh(fx.bead, basic(0xffffff)); glint.scale.set(m * 0.09, m * 0.05, m * 0.05); glint.position.set(m * 0.1, M.y + m * 0.45, M.z + m * 0.87); head.add(glint);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(m * 0.4, m * 0.25, m * 0.4); inside.position.set(0, M.y - m * 0.36, M.z + m * 0.1); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.set(0, M.y - m * 0.3, M.z - m * 0.1); head.add(jaw);
    const chin = part(fx.ball, C.muz, { part: 'head', ow: 1.08, mat }); chin.scale.set(m * 0.5, m * 0.26, m * 0.48); chin.position.set(0, -m * 0.12, m * 0.42); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, M.y - m * 0.3, M.z + m * 0.8); head.add(mouth);
    /* two little fangs peeking out under the whisker pads */
    for (const s of [-1, 1]) { const f = part(fx.fang, 0xffffff, { part: 'head', ow: 1.18 }); f.scale.set(m * 0.08, m * 0.24, m * 0.07); f.rotation.x = Math.PI - 0.15; f.position.set(s * m * 0.3, M.y - m * 0.46, M.z + m * 0.74); head.add(f); }
    /* cheek ruff: white tufts sweeping out and down below the ears */
    for (const s of [-1, 1]) {
      [[1.3, -0.05, 1], [1.18, -0.32, 0.9], [0.98, -0.52, 0.72]].forEach(([yaw, p, k]) => {
        const t = part(fx.leaf, C.fur, { part: 'head', ow: 1.1, mat }); const q = k * R / 0.45; t.scale.set(0.085 * q, 0.17 * q, 0.06 * q);
        t.position.copy(skAt(K, E, yaw * s, p, 0.92)); t.rotation.order = 'YXZ'; t.rotation.set(0, s * 0.5, -s * (2.15 - p * 0.5)); head.add(t);
      });
    }
    /* ears = "wings": round, dark on the back with a white spot, pink inside */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.copy(skAt(K, E, 0.78 * s, 0.66, 0.9)); w.userData.s = s; head.add(w);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(-0.1, s * 0.45, -s * 0.38); w.add(eb);
      const k = o.ear;
      const back = part(fx.ball, C.stripe, { part: 'wing', ow: 1.1, mat }); back.scale.set(k, k * 0.9, k * 0.42); back.position.y = k * 0.55; eb.add(back);
      const front = part(fx.ball, C.fur, { part: 'wing', outline: false, mat }); front.scale.set(k * 0.92, k * 0.82, k * 0.3); front.position.set(0, k * 0.55, k * 0.15); eb.add(front);
      const inner = new THREE.Mesh(fx.ball, K.toon(C.earIn)); inner.scale.set(k * 0.55, k * 0.5, k * 0.2); inner.position.set(0, k * 0.5, k * 0.28); eb.add(inner);
      const spot = new THREE.Mesh(fx.ball, K.toon(0xffffff)); spot.scale.set(k * 0.3, k * 0.26, k * 0.1); spot.position.set(0, k * 0.62, -k * 0.38); eb.add(spot);
      wings.push(w);
    }
    const crest = new THREE.Group(); crest.position.copy(skAt(K, E, 0, 1.0, 0.96)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head: outer, inner: head, E, eyes, blush, jaw, mouth, wings, crest, top };
  }

  /* a leg from shoulder S through knee Kn to the paw at Pw: thick thigh, shin, big round paw with three toe beans */
  function legOn(K, fx, body, S, Kn, Pw, o) {
    const { THREE, part, V } = K, up = V(0, 1, 0), mat = o.mat;
    [[S, Kn, o.tr], [Kn, Pw, o.sr]].forEach(([a, b, r]) => {
      const d = b.clone().sub(a), L = d.length(), m = part(fx.limb, C.fur, { part: 'belly', mat, ow: 1.09 });
      m.scale.set(r, L * 0.5 + r * 0.6, r * 1.05); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); body.add(m);
    });
    const foot = new THREE.Group(); foot.position.copy(Pw); body.add(foot);
    const p = o.paw, paw = part(fx.ball, C.belly, { part: 'belly', ow: 1.1, mat }); paw.scale.set(p, p * 0.72, p * 1.15); paw.position.set(0, 0, p * 0.25); foot.add(paw);
    for (let i = -1; i <= 1; i++) { const toe = new THREE.Mesh(fx.bead, K.basic(C.stripe)); toe.scale.set(p * 0.05, p * 0.3, p * 0.05); toe.position.set(i * p * 0.36, p * 0.05, p * 1.33); toe.rotation.x = 0.2; foot.add(toe); }
    /* two stripes wrapping the outer side of each leg */
    if (o.band) [[S, Kn, o.tr, o.band], [Kn, Pw, o.sr, 0.38]].forEach(([a, b, r, v0]) => band(K, fx, body, (u, v) => a.clone().lerp(b, v).add(V(Math.sin(u) * r * 1.04 * (o.side || 1), 0, Math.cos(u) * r * 1.08)), 6, t => [-1.0 + 2.0 * t, v0, 0, 0.055 * (1 - Math.abs(t * 2 - 1) * 0.6)], { part: 'belly', glow: o.stripeGlow }));
    return foot;
  }
  /* ringed tail: white with indigo bands, rising from the rump */
  function tailOn(K, fx, body, at, pts, o) {
    const { THREE } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    const W = C.fur, S = o.glowStripe ? 0x3b3f86 : C.stripe, stops = [W, W, W, S, W, W, S, W, W, S, W, S, S];
    const tt = tube(K, fx, pts, t => o.r0 + (o.r1 - o.r0) * t + (t > 0.93 ? -(t - 0.93) * o.r1 * 8 : 0), stops, { part: 'tail', segs: 26, rad: 9, mat: o.mat });
    tail.add(tt.m);
    return { tail, end: tt.curve.getPointAt(1), tan: tt.curve.getTangentAt(1) };
  }
  /* a storm cloud: dark puffs with pale tops; bobs gently */
  function stormOn(K, fx, parent, pos, k, puffs) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    if (!fx.cloudGeo) fx.cloudGeo = K.vgrad(new THREE.SphereGeometry(1, 16, 12), C.cloudL, 0xe8eafb, -0.7, 0.6);
    const mat = { vertexColors: true, emissive: new THREE.Color(C.volt), emissiveIntensity: 0.12 };
    puffs.forEach(([x, y, z, r]) => { const b = part(fx.cloudGeo, 0xffffff, { mat }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); grp.add(b); fx.mats.push({ mat: b.material, base: 0.12 }); });
    fx.bob.push({ o: grp, y: pos.y, amp: 0.02, sp: 2, ph: 0.4 });
    return grp;
  }
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.3 : s.mood === 'lose' ? 0.75 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat, pulse = 0.82 + 0.18 * Math.sin(now * 5);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp;
      for (const f of fx.flick) {
        const k = Math.floor(now * f.rate + f.ph * 13), r = Math.abs(Math.sin(k * 12.9898 + f.ph * 78.233) * 43758.5453) % 1;
        f.m.visible = !s.sleep && r < f.duty * H;
      }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      /* now and then a front paw lifts and swipes, then goes back down */
      for (const p of fx.paws) {
        const t = (now + p.ph) % p.every, k = s.sleep || t > 1.1 ? 0 : Math.sin(Math.PI * t / 1.1);
        p.o.rotation.x = -k * (p.lift + 0.22 * Math.sin(t * 13)); p.o.rotation.z = p.s * k * 0.12;
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a chubby white cub — huge head with a 王 on the brow and a ⚡ cowlick, round dark-backed ears,
     stubby legs on big paws, a few back stripes and a thick ringed tail with a spark at its tip ---------- */
  function buildBaby(K) {
    const { THREE, part, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    const E = { a: 0.37, b: 0.33, c: 0.42, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.42, -0.08); body.add(frame);
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    bodyStripes(K, fx, frame, E, [[0.02, 0.05, 0.75], [-0.16, 0.045, 0.65], [-0.31, 0.035, 0.5]], {});
    let handFoot = null;
    [[0.18, 0.16], [-0.18, 0.16], [0.2, -0.3], [-0.2, -0.3]].forEach(([x, z], i) => {
      let par = body, at = V(x, 0.34, z);
      if (i === 0) { par = new THREE.Group(); par.position.copy(at); body.add(par); fx.paws.push({ o: par, s: 1, ph: 0.4, every: 5.5, lift: 1.1 }); at = V(0, 0, 0); }
      const f = legOn(K, fx, par, at, at.clone().add(V(x * 0.1, -0.16, 0.01)), at.clone().add(V(x * 0.15, -0.27, 0.02)), { tr: 0.12, sr: 0.09, paw: 0.1 });
      if (i === 0) handFoot = f;
    });
    const H = headOn(K, fx, body, { pos: V(0, 0.7, 0.16), r: 0.42, cy: 0.2, eye: 1.4, eyeH: 1.0, slant: 0.6, blushR: 0.072, muz: 0.13, ear: 0.14, topY: 0.88, tiltX: 0.04, tiltZ: 0.14 });
    /* a little ⚡ cowlick of fur on the crown */
    bolt(K, fx, H.crest, 0.2, { at: V(0.02, 0.06, -0.02), rot: [-0.2, 0.3, -0.25], glow: 0.25 });
    const T = tailOn(K, fx, body, V(0, 0.46, -0.46), [V(0, 0, 0.04), V(0, 0.02, -0.12), V(0.04, 0.14, -0.22), V(0.08, 0.3, -0.22), V(0.1, 0.4, -0.16)], { r0: 0.065, r1: 0.06 });
    mote(K, fx, T.tail, { x: T.end.x, y: T.end.y + 0.02, z: T.end.z, rise: 0.22, size: 0.03, sp: 0.6, color: C.bolt });
    mote(K, fx, H.crest, { x: 0.1, y: 0.1, z: 0, rise: 0.22, size: 0.02, sp: 0.5, color: C.glow });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.1); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); handFoot.add(hand);
    return { g, body, centerY: 0.44, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.4, update: animate(fx) };
  }

  /* the grown tiger's body, legs and head, shared by 成年 and 化形 */
  function tigerBody(K, fx, body, o) {
    const { THREE, part, V } = K;
    const E = { a: 0.35, b: 0.32, c: 0.58, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, o.y, -0.1); frame.rotation.x = o.tilt || 0; body.add(frame);
    const tm = Object.assign({ vertexColors: true }, o.mat || {});
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    if (o.mat) fx.mats.push({ mat: torso.material, base: o.mat.emissiveIntensity });
    /* deep chest and shoulders rising to the neck */
    const chest = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); chest.scale.set(0.31, 0.36, 0.3); chest.position.set(0, o.y + 0.12, 0.28); chest.rotation.x = 0.5; body.add(chest);
    bodyStripes(K, fx, frame, E, [[0.36, 0.06, 0.6], [0.22, 0.072, 0.82], [0.07, 0.075, 0.9], [-0.08, 0.075, 0.92], [-0.23, 0.07, 0.86], [-0.38, 0.062, 0.74], [-0.5, 0.05, 0.55]], { glow: o.stripeGlow, em: C.glow });
    let handFoot = null;
    o.legs.forEach(([S, Kn, Pw], i) => {
      let par = body, s0 = S;
      if (i === 0) { par = new THREE.Group(); par.position.copy(S); body.add(par); fx.paws.push({ o: par, s: 1, ph: 1.7, every: 6.5, lift: 1.0 }); s0 = V(0, 0, 0); Kn = Kn.clone().sub(S); Pw = Pw.clone().sub(S); }
      const f = legOn(K, fx, par, s0, Kn, Pw, { tr: i >= 2 ? 0.18 : 0.15, sr: 0.105, paw: 0.125, mat: o.mat, band: 0.4, side: S.x > 0 ? 1 : -1, stripeGlow: o.stripeGlow });
      if (i === 0) handFoot = f;
    });
    return { frame, handFoot };
  }

  /* ---------- 成年: a powerful striding tiger — stripes edged with a faint blue glow, a big 王, cheek ruff, thick legs,
     and a ringed tail that ends in a crackling ⚡ ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    /* shorter, sturdier legs (three-quarter length), the body carried lower */
    const legs = [
      [V(0.19, 0.47, 0.28), V(0.21, 0.26, 0.34), V(0.21, 0.08, 0.38)],
      [V(-0.19, 0.47, 0.28), V(-0.22, 0.26, 0.36), V(-0.23, 0.08, 0.4)],
      [V(0.21, 0.53, -0.44), V(0.24, 0.29, -0.36), V(0.24, 0.08, -0.48)],
      [V(-0.21, 0.53, -0.44), V(-0.24, 0.29, -0.42), V(-0.24, 0.08, -0.38)]
    ];
    const B = tigerBody(K, fx, body, { y: 0.57, tilt: 0.07, legs, stripeGlow: 0.12 });
    const H = headOn(K, fx, body, { pos: V(0, 0.86, 0.58), r: 0.355, cy: 0.14, eye: 1.04, eyeH: 0.9, slant: 1.2, blushR: 0.045, muz: 0.13, ear: 0.12, topY: 0.98, stripeGlow: 0.12, tiltX: 0.0, tiltY: 0.12, tiltZ: -0.1 });
    ruffOn(K, fx, body, V(0, 0.81, 0.42), 0.95, {});
    const T = tailOn(K, fx, body, V(0, 0.71, -0.66), [V(0, 0, 0.04), V(0, 0.06, -0.18), V(0.1, 0.3, -0.32), V(0.2, 0.58, -0.28), V(0.12, 0.76, -0.08)], { r0: 0.065, r1: 0.05 });
    /* a crackling ⚡ at the tail tip */
    bolt(K, fx, T.tail, 0.2, { at: T.end.clone().addScaledVector(T.tan, 0.09), rot: [0, 0.4, -0.3], glow: 0.45, part: 'tail' });
    zigOn(K, fx, T.tail, [T.end.clone().add(V(0.02, 0.02, 0)), T.end.clone().add(V(0.1, 0.08, 0.04)), T.end.clone().add(V(0.06, 0.14, 0.02)), T.end.clone().add(V(0.15, 0.22, 0.05))], 0.008, { rate: 7, duty: 0.3 });
    for (let i = 0; i < 3; i++) mote(K, fx, g, { x: (i - 1) * 0.35, y: 0.5 + i * 0.15, z: -0.2 + (i % 2) * 0.3, rise: 0.6, size: 0.022, sp: 0.35 + i * 0.07, color: i % 2 ? C.glow : C.bolt });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); B.handFoot.add(hand);
    return { g, body, centerY: 0.7, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand,
      lift: 0, hover: false, pitchK: 1, footprint: 1.1, bouncy: 1, update: animate(fx) };
  }

  /* a white fur collar round the neck: tufts sweeping back and down */
  function ruffOn(K, fx, body, at, k, o) {
    const { part } = K;
    /* three big tufts: one under the chin, one on each cheek side, each a fat point flanked by two smaller ones */
    [-1.3, 0, 1.3].forEach(a0 => [[-0.3, 0.75], [0, 1], [0.3, 0.75]].forEach(([da, sz]) => {
      const a = a0 + da, t = part(fx.leaf, da ? C.fur : C.belly, { part: 'belly', ow: 1.1, mat: o.mat });
      t.scale.set(0.12 * k * sz, 0.26 * k * sz, 0.07 * k); t.position.set(at.x + Math.sin(a) * 0.27 * k, at.y - Math.abs(Math.sin(a)) * 0.06 - (1 - Math.cos(a)) * 0.04, at.z + Math.cos(a) * 0.14 * k - 0.05);
      t.rotation.order = 'YXZ'; t.rotation.set(Math.PI - 0.9 + Math.abs(a) * 0.1, a * 0.9, 0); body.add(t);
    }));
  }
  /* lightning wings: each wing is three bolt-outline blades (BOLT extruded) fanning up and out from the shoulder, white at the
     root turning thunder-yellow at the tip */
  function wingsOn(K, fx, body, o) {
    const { THREE, part, V } = K, wings = [];
    if (!fx.wingBolt) {
      const sh = new THREE.Shape(), pts = BOLT.map(([x, y]) => [x * 0.95, 0.5 - y]);
      pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
      geo.translate(0, 0, -0.025); fx.wingBolt = paint(K, geo, [C.fur, C.fur, C.bolt, C.boltE], (i, p) => p.getY(i));
    }
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.18 * s, o.y, o.z); w.userData.s = s; body.add(w);
      [[1.0, 0.95, 0], [0.78, 1.35, 1], [0.58, 1.72, 2]].forEach(([L, ang, j]) => {
        const h = new THREE.Group(); h.rotation.order = 'YZX'; h.rotation.set(-0.45 - j * 0.12, s * 0.1, -s * ang);   /* the stage lifts hovering wings by 0.42 */ w.add(h);
        const m = part(fx.wingBolt, 0xffffff, { part: 'wing', ow: 1.06, mat: { vertexColors: true, emissive: new THREE.Color(C.boltE), emissiveIntensity: 0.22 } });
        m.scale.set(s * L * 0.62, L, 1); h.add(m); fx.mats.push({ mat: m.material, base: 0.22 });
        if (j === 0) zigOn(K, fx, h, [V(0, L * 0.2, 0.05), V(s * 0.04, L * 0.45, 0.05), V(-s * 0.03, L * 0.62, 0.05), V(s * 0.03, L * 0.9, 0.05)], 0.012, { rate: 8, duty: 0.4 });
      });
      wings.push(w);
    }
    return wings;
  }

  /* ---------- 化形: the thunder tiger rides a storm cloud — glowing stripes, wings of lightning, a forepaw raised,
     a thunder pearl over its brow and a ring of eight thunder drums turning behind it ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.08 };
    const g = new THREE.Group(); g.scale.setScalar(1.06);
    const body = new THREE.Group(); g.add(body);
    const legs = [
      [V(0.19, 0.68, 0.26), V(0.2, 0.44, 0.3), V(0.2, 0.26, 0.28)],
      [V(-0.19, 0.67, 0.26), V(-0.2, 0.44, 0.3), V(-0.2, 0.26, 0.26)],
      [V(0.21, 0.68, -0.44), V(0.22, 0.45, -0.38), V(0.21, 0.27, -0.46)],
      [V(-0.21, 0.68, -0.44), V(-0.22, 0.45, -0.4), V(-0.21, 0.28, -0.5)]
    ];
    const B = tigerBody(K, fx, body, { y: 0.74, tilt: -0.12, legs, stripeGlow: 0.55, mat: glowMat });
    const cloud = stormOn(K, fx, body, V(0, 0.14, -0.1), 0.26, [[0, 0, 0, 1.3], [-1.2, -0.12, 0.7, 1], [1.2, -0.1, 0.6, 1], [-1, -0.08, -1.5, 0.95], [1, -0.1, -1.4, 0.95], [0, 0.05, -2.2, 0.8]]);
    /* electric veins crackling over the cloud */
    [[-0.32, 0.12, 1], [0.3, 0.1, -1], [0.0, 0.2, 1]].forEach(([x, z, s], i) => zigOn(K, fx, cloud, [V(x, 0.08, z + 0.06), V(x + 0.07 * s, 0.03, z + 0.1), V(x + 0.03 * s, -0.03, z + 0.14), V(x + 0.11 * s, -0.08, z + 0.12)], 0.014, { color: C.bolt, rate: 3, duty: 0.7, ph: i * 1.7 }));
    [[-0.24, 0.1], [0.06, 0.32], [0.26, -0.3]].forEach(([x, z], i) => zigOn(K, fx, body, [V(x, 0.06, z), V(x + 0.05, -0.04, z), V(x - 0.03, -0.12, z + 0.02), V(x + 0.04, -0.24, z)], 0.014, { rate: 5, duty: 0.4, ph: i }));
    const wings = wingsOn(K, fx, body, { y: 0.96, z: -0.04 });
    const H = headOn(K, fx, body, { pos: V(0, 1.06, 0.54), r: 0.355, cy: 0.14, eye: 1.04, eyeH: 0.9, slant: 1.2, blushR: 0.045, muz: 0.13, ear: 0.12, topY: 1.12, stripeGlow: 0.6, mat: glowMat, tiltX: 0.0, tiltZ: 0.1 });
    ruffOn(K, fx, body, V(0, 1.02, 0.36), 1.1, { mat: glowMat });
    H.wings.forEach(w => { w.userData.s = 0; });
    /* thunder pearl floating over the 王 */
    const pearl = part(fx.ball, C.irisL, { part: 'head', ow: 1.12, mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.6 } }); pearl.scale.setScalar(0.065); H.crest.add(pearl); fx.mats.push({ mat: pearl.material, base: 0.6 });
    const pz = [];
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; pz.push(zigOn(K, fx, H.crest, [V(0, 0, 0), V(Math.cos(a) * 0.06, 0.03, Math.sin(a) * 0.06), V(Math.cos(a) * 0.1, -0.01, Math.sin(a) * 0.1), V(Math.cos(a) * 0.15, 0.02, Math.sin(a) * 0.15)], 0.006, { rate: 9, duty: 0.5, ph: i * 2 })); }
    const T = tailOn(K, fx, body, V(0, 0.84, -0.66), [V(0, 0, 0.04), V(0, 0.06, -0.18), V(0.06, 0.3, -0.3), V(0.12, 0.6, -0.28), V(0.06, 0.82, -0.12)], { r0: 0.065, r1: 0.05, glowStripe: true, mat: glowMat });
    bolt(K, fx, T.tail, 0.26, { at: T.end.clone().addScaledVector(T.tan, 0.12), rot: [0, 0.4, -0.2], glow: 0.6, part: 'tail' });
    /* ring of thunder drums */
    const halo = new THREE.Group(); halo.position.set(0, 1.15, -0.95); g.add(halo); K.fx(halo);
    const ringMat = basic(C.gold, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 6, 56), ringMat));
    const inner = new THREE.Group(); halo.add(inner);
    const drumGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 2, d = new THREE.Group(); d.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0); d.rotation.x = Math.PI / 2; halo.add(d);
      const drum = part(drumGeo, 0xd9534f, { ow: 1.1 }); drum.scale.set(0.12, 0.09, 0.12); d.add(drum);
      for (const y of [-1, 1]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 4, 18), basic(C.gold)); rim.rotation.x = Math.PI / 2; rim.position.y = y * 0.046; d.add(rim); }
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.105, 18), basic(0xfff1c9)); face.rotation.x = -Math.PI / 2; face.position.y = 0.047; d.add(face);
    }
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.8 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.4 + (i % 3) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.3, size: 0.03, sp: 0.22 + (i % 3) * 0.05, drift: 0.06, color: i % 2 ? C.glow : C.bolt }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      halo.rotation.z = now * 0.22; inner.rotation.z = -now * 0.5;
      ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh);
      pearl.position.set(0, 0.2 + Math.sin(now * 2.2) * 0.03, 0.02);
      pz.forEach(z => z.position.copy(pearl.position));
    });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); B.handFoot.add(hand);
    return { g, body, centerY: 0.86, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings, tail: T.tail, hand,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.9, bouncy: 1, update };
  }

  LP.tiger = {
    label: '雷纹白虎', name: '小啸', element: '雷', tier: 'rare',
    voice: { pitch: 720, type: 'sawtooth' },
    egg: { shell: 0xeef2fb, spot: 0x2b2e5e, glow: 0x8fd8ff },   /* snow-white fur, the indigo stripe, the ice-blue lightning glow */
    hatchLine: '嗷呜！小虎踏雷而出，谁敢惹主人？',
    lines: {
      head: ['嗷～', '摸摸额头的王字，威风吧？', '今晚打几局？', '本虎可是雷霆之主'],
      belly: ['肚子白白的，不许笑！', '嘿嘿，好痒', '别数我的条纹'],
      wing: ['耳朵一动，雷声就到', '耳朵背后有白点哦', '别捏耳朵啦！'],
      tail: ['尾巴会放电，小心！', '滋啦～', '别拽，雷尾不好惹'],
      pet: ['呼噜呼噜…', '主人的手好暖', '再挠挠下巴嘛'],
      eat: ['好吃！电力满格', '嗷呜一口！', '灵果最好吃了'],
      catch: ['接住啦！虎扑！', '雷霆一扑，稳！', '再来一个！'],
      win: ['虎啸山林，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（呼噜，噼啪）']
    },
    stageNotes: {
      baby: '圆滚滚的小白虎崽：大脑袋上一个靛蓝的王字，头顶一撮闪电形的呆毛，圆耳朵背面黑底白点，冰蓝大眼睛，四只肉乎乎的大爪子，背上几道虎纹，粗粗的环纹尾巴尖冒着小电花。',
      adult: '威风的成年白虎：雪白的身子披着一道道靛蓝虎纹，纹路透出淡淡的蓝光，额头大大的王字，两腮白色鬃毛，粗壮的四肢和大爪子，环纹长尾末端是一道噼啪作响的闪电。',
      ascend: '踏着一团雷云腾空，一只前爪高抬，虎纹通体发出电光，肩上展开两扇闪电羽翼，额前悬着一颗雷珠，身后八面雷鼓连成金环缓缓转动，雷云下电光乱窜。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
