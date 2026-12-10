/* 镇岳玄武 — rare earth-element pet: a sea-green turtle under a deep indigo shell of gold-rimmed hexagonal plates, with a
   little violet snake coiled on its back. Grown, the snake wraps the shell and rears up over it; ascended the shell carries
   three jade peaks, its plates glow with runes, and it floats over spreading ripples before a turning ring of the eight
   trigrams. See pets/CONTRACT.md for what build() must return and pets/ART.md for the look. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    skin: 0x82d1b0, skinD: 0x4fa883, cream: 0xf6ead0, shell: 0x2a3552, plate: 0x34506a, plateL: 0x3f6078, seam: 0x1a2238, gold: 0xe6bd5c, goldD: 0xb7873a,
    snake: 0x6a58c4, snakeD: 0x40338a, snakeB: 0xf3d27a, tongue: 0xe0405a, iris: 0x1d5446, mouth: 0x9a3b3b,
    glow: 0x7ff0d8, rune: 0x9ffff0, jade: 0x58c79a, jadeD: 0x2f8d6a, snow: 0xffffff, pine: 0x2f6b4a
  };

  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  function makeFx(K) {
    const { THREE } = K;
    const fx = {
      mats: [], motes: [], bob: [], ripples: [], paws: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), bead: new THREE.SphereGeometry(1, 10, 6),
      disc: capGeo(K, 22), dot: capGeo(K, 10), hexDot: capGeo(K, 6), limb: new THREE.SphereGeometry(1, 12, 9),
      dome: new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      hex: new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2), hexTop: new THREE.SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2)
    };
    /* skin: sea-green with a cream throat and lower face */
    const sg = new THREE.SphereGeometry(1, 28, 20), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const v = headWarp(sp.getX(i), sp.getY(i), sp.getZ(i)); sp.setXYZ(i, v[0], v[1], v[2]); }
    sg.computeVertexNormals();
    fx.skull = paint(K, sg, [C.skin, C.skin, C.cream], (i, p) => (-p.getY(i) * 1.3 + p.getZ(i) * 0.15 - 0.3) / 0.35);
    /* the snake's head: broad at the back, a rounded snout in front, flat on top */
    const nh = new THREE.SphereGeometry(1, 20, 14), np = nh.attributes.position;
    for (let i = 0; i < np.count; i++) { const x = np.getX(i), y = np.getY(i), z = np.getZ(i), f = Math.max(0, z); np.setXYZ(i, x * (1 - 0.28 * f + 0.1 * Math.max(0, -z)), (y > 0 ? y * 0.8 : y) * (1 - 0.22 * f), z); }
    nh.computeVertexNormals(); fx.snakeHead = nh;
    return fx;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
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
    const geo = paint(K, make(0), stops, o.tOf || (i => Math.floor(i / (rad + 1)) / segs));
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.014), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }
  /* the turtle head on a unit sphere: a rounded snout pushed forward, the brow sloping down to it, full cheeks, a flat crown */
  function headWarp(x, y, z) {
    const f = Math.max(0, z), c = Math.exp(-Math.pow((y + 0.2) / 0.4, 2));
    let X = x * (1 + 0.1 * c), Y = y > 0.4 ? 0.4 + (y - 0.4) * 0.7 : y, Z = z * (z > 0 ? 1.14 : 0.92);
    Y -= 0.12 * f * f * Math.max(0, Y);
    return [X, Y, Z];
  }
  const hdAt = (K, E, yaw, pitch, d) => { const v = headWarp(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)); return K.V(E.x + E.a * v[0] * d, E.y + E.b * v[1] * d, E.z + E.c * v[2] * d); };
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  function ellFace(o, E, yaw, pitch) {
    const nx = Math.cos(pitch) * Math.sin(yaw) / E.a, ny = Math.sin(pitch) / E.b, nz = Math.cos(pitch) * Math.cos(yaw) / E.c;
    faceOut(o, Math.atan2(nx, nz), Math.atan2(ny, Math.hypot(nx, nz)));
  }

  /* ---------- shell: a dark dome of gold-rimmed hexagonal plates over a cream plastron, with a gold rim ---------- */
  function shellOn(K, fx, body, E, o) {
    const { THREE, part } = K, grp = new THREE.Group(); body.add(grp);
    const dm = Object.assign({}, o.mat || {});
    const dome = part(fx.dome, C.shell, { part: 'belly', ow: 1.05, mat: dm }); dome.scale.set(E.a, E.b, E.c); dome.position.set(E.x, E.y, E.z); grp.add(dome);
    const under = part(fx.ball, C.cream, { part: 'belly', ow: 1.05 }); under.scale.set(E.a * 0.94, E.b * 0.32, E.c * 0.94); under.position.set(E.x, E.y - 0.01, E.z); grp.add(under);
    const rim = part(new THREE.TorusGeometry(1, 0.045, 8, 48), C.gold, { part: 'belly', ow: 1.04 }); rim.rotation.x = Math.PI / 2; rim.scale.set(E.a * 1.0, E.c * 1.0, 0.9 * (o.k || 1)); rim.position.set(E.x, E.y + 0.005, E.z); grp.add(rim);
    const pm = o.runes ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.35 } : {};
    /* fewer, bigger plates in a shade close to the shell, parted by dark seams (gold only round the rim) */
    const plates = [[0, 1.57, 1.0]];
    for (let i = 0; i < 6; i++) plates.push([(i + 0.5) / 6 * Math.PI * 2, 0.62, 0.95]);
    plates.forEach(([yaw, pitch, sz]) => {
      const h = new THREE.Group(); h.position.copy(ellAt(K, E, yaw, pitch, 0.985)); ellFace(h, E, yaw, pitch); grp.add(h);
      const r = 0.14 * sz * (o.k || 1);
      const ring = part(fx.hex, C.seam, { part: 'belly', outline: false }); ring.scale.set(r, r, 0.03); h.add(ring);
      const pl = new THREE.Mesh(fx.hexTop, K.toon(pitch > 1 ? C.plateL : C.plate, pm)); pl.scale.set(r * 0.86, r * 0.86, 0.02 + r * 0.08); pl.position.z = 0.012; pl.userData.part = 'belly'; h.add(pl);
      if (o.runes) { fx.mats.push({ mat: pl.material, base: 0.35 }); const dot = new THREE.Mesh(fx.mote, K.basic(C.rune)); dot.scale.set(r * 0.22, r * 0.22, 0.01); dot.position.z = 0.03 + r * 0.08; h.add(dot); }
    });
    return grp;
  }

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
  /* ---------- head: round sea-green head with big eyes, a little beak smile, blush ---------- */
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const outer = new THREE.Group(); outer.position.copy(o.pos); body.add(outer);
    const head = new THREE.Group(); head.rotation.set(o.tiltX || 0, o.tiltY || 0, o.tiltZ || 0); outer.add(head);
    const R = o.r, E = { a: R * 1.02, b: R * 0.92, c: R * 1.0, x: 0, y: o.cy, z: 0 };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(hdAt(K, E, 0.4 * s, 0.12, 1.012)); faceOut(e, 0.4 * s * 0.95, 0.1); head.add(e); eyes.push(e);
      const hw = 0.085 * z, hh = 0.095 * z, L = lidLine(hw, hh, s, { lidIn: 0.62, lidOut: 1.0 });
      const dec = (geo, c, a, b, zz, x, y, mg) => {
        const m = new THREE.Mesh(clipDisc(K, geo === fx.dot ? 10 : 22, a, b, x || 0, y || 0, xx => L(xx) - (mg == null ? hh * 0.15 : mg)), basic(c));
        m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m);
      };
      dec(fx.disc, INK, 0.085 * z, 0.095 * z, 0, 0, 0, 0);
      dec(fx.disc, C.iris, 0.068 * z, 0.078 * z, 0.003);
      dec(fx.disc, INK, 0.054 * z, 0.064 * z, 0.006, 0, 0.006 * z);
      dec(fx.dot, 0xffffff, 0.024 * z, 0.026 * z, 0.009, 0.022 * z, 0.014 * z, -hh);
      dec(fx.dot, o.glint || 0xbfffee, 0.013 * z, 0.013 * z, 0.009, -0.022 * z, -0.032 * z);
      browOn(K, e, hw, hh, s, R, L, { brow: C.skinD, browIn: 1.32, browOut: 1.5 });
      const b = new THREE.Mesh(fx.bead, basic(0xff8a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(hdAt(K, E, 0.78 * s, -0.22, 0.99)); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    /* a soft rounded beak and a smile */
    /* no muzzle: two nostril dots and a wide smile on the round face */
    const fz = hdAt(K, E, 0, -0.12, 1.0);
    for (const s of [-1, 1]) { const n = new THREE.Mesh(fx.bead, basic(C.skinD)); n.scale.set(R * 0.026, R * 0.018, R * 0.015); n.position.set(s * R * 0.07, fz.y, fz.z - R * 0.002); head.add(n); }
    const sm = hdAt(K, E, 0, -0.32, 1.0), smile = new THREE.Mesh(new THREE.TorusGeometry(R * 0.2, R * 0.017, 3, 14, Math.PI), basic(INK)); smile.position.set(0, sm.y + R * 0.1, sm.z + R * 0.005); smile.rotation.set(0.3, 0, Math.PI + 0.12); head.add(smile);
    const fg = part(new THREE.ConeGeometry(1, 1, 8), 0xffffff, { part: 'head', ow: 1.2 }); fg.scale.set(R * 0.035, R * 0.08, R * 0.03); fg.rotation.x = Math.PI - 0.3; fg.position.set(R * 0.1, sm.y + R * 0.07, sm.z + R * 0.02); head.add(fg);
    /* mouth: hidden inside the face until the jaw drops */
    const mi = hdAt(K, E, 0, -0.34, 0.9), inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(R * 0.14, R * 0.07, R * 0.1); inside.position.copy(mi); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.copy(hdAt(K, E, 0, -0.3, 0.7)); head.add(jaw);
    const chin = part(fx.ball, C.cream, { part: 'head', outline: false, mat }); chin.scale.set(R * 0.2, R * 0.08, R * 0.16); chin.position.copy(hdAt(K, E, 0, -0.42, 0.78)).sub(jaw.position); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.copy(hdAt(K, E, 0, -0.3, 1.1)); head.add(mouth);
    /* a few darker freckle-scales on the crown */
    /* hexagonal scales on the crown and down the back of the head, echoing the shell */
    [[0, 1.3, 1], [-0.7, 1.15, 0.8], [0.7, 1.15, 0.8], [Math.PI, 0.7, 0.9], [Math.PI - 0.6, 0.45, 0.75], [Math.PI + 0.6, 0.45, 0.75], [1.35, 0.42, 0.65], [-1.35, 0.42, 0.65]].forEach(([y, p, k]) => {
      const d = new THREE.Mesh(fx.hexDot, basic(C.skinD)); d.scale.set(R * 0.14 * k, R * 0.14 * k, R * 0.02); d.position.copy(hdAt(K, E, y, p, 1.004)); faceOut(d, y, p); head.add(d);
    });
    const crest = new THREE.Group(); crest.position.copy(hdAt(K, E, 0, 1.0, 0.98)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head: outer, inner: head, E, eyes, blush, jaw, mouth, crest, top };
  }
  /* a neck from the shell to the head */
  function neckOn(K, fx, body, a, b, r, mat) {
    const { part, V } = K, d = b.clone().sub(a), m = part(fx.limb, C.skin, { part: 'belly', ow: 1.08, mat });
    m.scale.set(r, d.length() * 0.5 + r * 0.5, r * 0.95); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); body.add(m);
  }
  /* a stubby leg: the front pair are the "wings" (they paddle when it flaps); three cream claws on each foot */
  function legOn(K, fx, body, at, s, front, o) {
    const { THREE, part, V } = K, w = new THREE.Group(); w.position.copy(at); w.userData.s = s; body.add(w);
    const L = o.len, dir = (o.dir || V(s * 0.55, -1, front ? 0.35 : -0.3)).clone().normalize();
    const leg = part(fx.limb, C.skin, { part: front ? 'wing' : 'belly', ow: 1.09, mat: o.mat }); leg.scale.set(o.r, L * 0.55, o.r * 1.05); leg.position.copy(dir.clone().multiplyScalar(L * 0.45)); leg.quaternion.setFromUnitVectors(V(0, 1, 0), dir); w.add(leg);
    const foot = new THREE.Group(); foot.position.copy(dir.clone().multiplyScalar(L)); w.add(foot);
    const pad = part(fx.ball, C.skin, { part: front ? 'wing' : 'belly', ow: 1.1, mat: o.mat }); pad.scale.set(o.r * 1.15, o.r * 0.6, o.r * 1.3); pad.position.set(0, 0, front ? o.r * 0.25 : -o.r * 0.1); foot.add(pad);
    for (let i = -1; i <= 1; i++) { const c = part(fx.bead, C.cream, { ow: 1.15 }); c.scale.setScalar(o.r * 0.22); c.position.set(i * o.r * 0.55, -o.r * 0.05, (front ? 1 : -1) * o.r * 1.2 + (front ? 0.02 : 0)); foot.add(c); }
    /* a few darker scales on the upper leg */
    const sc = new THREE.Mesh(fx.dot, K.basic(C.skinD)); sc.scale.set(o.r * 0.35, o.r * 0.25, 0.01); sc.position.copy(dir.clone().multiplyScalar(L * 0.4)).add(V(s * o.r * 0.95, 0, 0)); sc.rotation.y = s * Math.PI / 2; w.add(sc);
    return { w, foot };
  }
  /* the snake: a violet banded body along pts, a gold underbelly stripe, and a little head at the end looking forward */
  function snakeOn(K, fx, parent, pts, o) {
    const { THREE, part, basic, V, INK } = K;
    const stops = [o.c1 || C.snake, C.snakeD, C.snake, C.snake, C.snakeD, C.snake, C.snake, C.snakeD, C.snake, C.snake, C.snakeD, C.snake];
    const st = tube(K, fx, pts, t => o.r * (t < 0.1 ? 0.35 + t * 6.5 : 1 - 0.1 * t), stops, { part: 'tail', segs: o.segs || 40, rad: 9, mat: o.mat });
    parent.add(st.m);
    if (o.belly) {
      /* pale belly band along the underside / inner face of the coil */
      const gm = st.m.geometry, col = gm.attributes.color, nor = gm.attributes.normal, cb = new THREE.Color(C.snakeB), tc = new THREE.Color();
      for (let i = 0; i < col.count; i++) { const k = Math.min(1, Math.max(0, (-nor.getY(i) * 0.7 + nor.getZ(i) * 0.7 - 0.25) / 0.25)); if (k > 0) { tc.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(cb, k); col.setXYZ(i, tc.r, tc.g, tc.b); } }
      col.needsUpdate = true;
    }
    const end = st.curve.getPointAt(1), tan = st.curve.getTangentAt(1);
    const hd = new THREE.Group(); hd.position.copy(end); parent.add(hd);
    const look = o.look ? o.look.clone().normalize() : tan;
    hd.quaternion.setFromUnitVectors(V(0, 0, 1), look);
    const h = o.r * 2.3, mat = o.mat || {};
    const skull = part(fx.snakeHead, C.snake, { part: 'tail', ow: 1.1, mat }); skull.scale.set(h * 0.78, h * 0.62, h * 0.95); skull.position.set(0, h * 0.05, h * 0.5); hd.add(skull);
    const jawp = part(fx.snakeHead, C.snakeB, { part: 'tail', ow: 1.08, mat }); jawp.scale.set(h * 0.6, h * 0.3, h * 0.82); jawp.position.set(0, -h * 0.22, h * 0.52); hd.add(jawp);
    /* a darker diamond on the crown */
    const dm = new THREE.Mesh(fx.hexDot, basic(C.snakeD)); dm.scale.set(h * 0.2, h * 0.28, h * 0.02); dm.position.set(0, h * 0.44, h * 0.38); dm.rotation.set(-Math.PI / 2 + 0.25, 0, 0); hd.add(dm);
    for (const s of [-1, 1]) {
      /* big round eyes set high on the sides, looking forward: ink ball, coloured iris, pupil, glints */
      const eg = new THREE.Group(); eg.position.set(s * h * 0.54, h * 0.26, h * 0.78); eg.lookAt(eg.position.clone().add(V(s * 0.6, 0.2, 0.78))); hd.add(eg);
      const ball = new THREE.Mesh(fx.ball, basic(INK)); ball.scale.set(h * 0.27, h * 0.29, h * 0.17); eg.add(ball);
      const iris = new THREE.Mesh(fx.ball, basic(o.eyeC || 0xffd25a)); iris.scale.set(h * 0.2, h * 0.22, h * 0.1); iris.position.z = h * 0.08; eg.add(iris);
      const pup = new THREE.Mesh(fx.ball, basic(INK)); pup.scale.set(h * 0.1, h * 0.15, h * 0.06); pup.position.z = h * 0.13; eg.add(pup);
      const gl = new THREE.Mesh(fx.bead, basic(0xffffff)); gl.scale.set(h * 0.07, h * 0.075, h * 0.04); gl.position.set(h * 0.06, h * 0.08, h * 0.17); eg.add(gl);
      const gl2 = new THREE.Mesh(fx.bead, basic(0xffffff)); gl2.scale.setScalar(h * 0.03); gl2.position.set(-h * 0.05, -h * 0.08, h * 0.16); eg.add(gl2);
      const bl = new THREE.Mesh(fx.bead, basic(0xff8ab0, { transparent: true, opacity: 0.55 })); bl.scale.set(h * 0.12, h * 0.06, h * 0.05); bl.position.set(s * h * 0.46, -h * 0.06, h * 0.98); bl.rotation.y = s * 0.6; hd.add(bl);
      const ns = new THREE.Mesh(fx.bead, basic(C.snakeD)); ns.scale.set(h * 0.035, h * 0.025, h * 0.02); ns.position.set(s * h * 0.1, h * 0.12, h * 1.36); hd.add(ns);
      if (o.horns) { const hn = part(new THREE.ConeGeometry(1, 1, 6), C.gold, { part: 'tail', ow: 1.15, mat: o.hornMat }); hn.scale.set(h * 0.1, h * 0.42, h * 0.1); hn.position.set(s * h * 0.3, h * 0.5, h * 0.2); hn.rotation.set(-0.8, 0, -s * 0.4); hd.add(hn); }
    }
    /* low fierce brows over the eyes and two small fangs */
    for (const s of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * h * 0.28, h * 0.44, h * 0.84), V(s * h * 0.46, h * 0.5, h * 0.74), V(s * h * 0.64, h * 0.58, h * 0.56)]), 10, h * 0.05, 5, false), basic(C.snakeD)); hd.add(br);
      const fg = part(new THREE.ConeGeometry(1, 1, 6), 0xffffff, { part: 'tail', ow: 1.2 }); fg.scale.set(h * 0.05, h * 0.16, h * 0.05); fg.rotation.x = Math.PI - 0.2; fg.position.set(s * h * 0.16, -h * 0.12, h * 1.22); hd.add(fg);
    }
    /* a little smile along the snout */
    const sm = new THREE.Mesh(new THREE.TorusGeometry(h * 0.2, h * 0.025, 3, 12, Math.PI), basic(INK)); sm.position.set(0, -h * 0.03, h * 1.3); sm.rotation.set(-0.6, 0, Math.PI); hd.add(sm);
    /* forked tongue that flicks */
    const tg = new THREE.Group(); tg.position.set(0, -h * 0.12, h * 1.38); hd.add(tg);
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.03, h * 0.035, h * 0.45, 4), basic(C.tongue)); f.rotation.set(Math.PI / 2, 0, s * 0.4); f.position.set(s * h * 0.06, 0, h * 0.2); tg.add(f); }
    fx.tongue = tg;
    return { m: st.m, head: hd };
  }
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat, pulse = 0.82 + 0.18 * Math.sin(now * 3);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const c of fx.bob) c.o.position.y = c.y + Math.sin(now * c.sp + c.ph) * c.amp;
      /* now and then a front foot lifts and stamps down */
      for (const p of fx.paws) {
        const t = (now + p.ph) % p.every, k = s.sleep || t > 0.9 ? 0 : Math.sin(Math.PI * Math.min(1, t / 0.7)) * (t < 0.7 ? 1 : 0);
        p.o.rotation.x = -k * p.lift;
      }
      if (fx.tongue) { const k = (now * 0.7) % 1; fx.tongue.scale.z = s.sleep ? 0.01 : k < 0.12 ? Math.sin(k / 0.12 * Math.PI) : 0.01; fx.tongue.visible = fx.tongue.scale.z > 0.05; }
      for (const r of fx.ripples) { const t = (now * 0.35 + r.ph) % 1; r.m.scale.setScalar(r.r0 + t * r.r1); r.m.material.opacity = (1 - t) * 0.55 * Math.min(1, H); }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a round little turtle — a big head peeking out under a domed shell of gold-rimmed plates, four stubby
     legs, and a tiny violet snake curled on top of the shell, peering forward over its friend's head ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(1.05);
    const body = new THREE.Group(); g.add(body);
    const E = { a: 0.44, b: 0.34, c: 0.46, x: 0, y: 0.24, z: -0.08 };
    shellOn(K, fx, body, E, { k: 0.95 });
    const legs = [];
    [[0.27, 0.16, true], [-0.27, 0.16, true], [0.28, -0.3, false], [-0.28, -0.3, false]].forEach(([x, z, front], i) => legs.push(legOn(K, fx, body, V(x, 0.24, z), Math.sign(x), front, { len: 0.2, r: 0.085 })));
    fx.paws.push({ o: legs[0].w, ph: 2.1, every: 6, lift: 0.9 });
    neckOn(K, fx, body, V(0, 0.3, 0.26), V(0, 0.6, 0.46), 0.1);
    const H = headOn(K, fx, body, { pos: V(0, 0.64, 0.5), r: 0.24, cy: 0.06, tiltX: -0.05, tiltZ: 0.12, eye: 0.98, blushR: 0.065, topY: 0.46 });
    /* the little snake: rises from behind the shell, curls once round the top and lifts its head */
    const tail = new THREE.Group(); tail.position.set(0, 0.36, -0.5); body.add(tail);
    const P = (x, y, z) => V(x, y - 0.36, z + 0.5);
    snakeOn(K, fx, tail, [P(0, 0.3, -0.56), P(0.1, 0.42, -0.48), P(0.2, 0.55, -0.3), P(0.16, 0.6, -0.06), P(-0.04, 0.62, 0.02), P(-0.18, 0.6, -0.14), P(-0.12, 0.62, -0.3), P(0.04, 0.66, -0.3), P(0.2, 0.78, -0.2), P(0.3, 0.92, -0.08), P(0.3, 1.0, 0.04)],
      { r: 0.042, segs: 48, look: V(-0.25, -0.1, 1) });
    mote(K, fx, body, { x: 0.25, y: 0.75, z: -0.1, rise: 0.3, size: 0.02, sp: 0.4 });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.02, 0.08); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); legs[0].foot.add(hand);
    return { g, body, centerY: 0.36, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: [legs[1].w, legs[0].w], tail, hand,
      lift: 0, hover: false, pitchK: 1.2, footprint: 1, bouncy: 1.1, update: animate(fx) };
  }

  /* the grown turtle: shell, legs, neck and head, shared by 成年 and 化形 */
  function turtleBody(K, fx, body, o) {
    const { THREE, part, V } = K;
    const E = { a: 0.56, b: 0.42, c: 0.62, x: 0, y: o.y, z: -0.1 };
    shellOn(K, fx, body, E, { k: 1.25, runes: o.runes, mat: o.mat });
    const legs = [];
    [[0.36, 0.22, true], [-0.36, 0.22, true], [0.37, -0.38, false], [-0.37, -0.38, false]].forEach(([x, z, front], i) => legs.push(legOn(K, fx, body, V(x, o.y, z), Math.sign(x), front, { len: o.legLen, r: 0.11, mat: o.mat })));
    fx.paws.push({ o: legs[0].w, ph: 3.3, every: 7, lift: 0.8 });
    neckOn(K, fx, body, V(0, o.y + 0.04, 0.36), V(0, o.y + 0.44, 0.68), 0.12, o.mat);
    const H = headOn(K, fx, body, { pos: V(0, o.y + 0.5, 0.74), r: 0.22, cy: 0.04, tiltX: -0.05, tiltZ: -0.1, tiltY: 0.12, eye: 0.88, blushR: 0.055, topY: 0.45, mat: o.mat, glint: o.glint });
    /* a gold diamond on the brow */
    const gem = part(new THREE.OctahedronGeometry(1, 0), C.gold, { part: 'head', ow: 1.15, mat: o.gemMat }); gem.scale.set(0.052, 0.072, 0.022); gem.position.copy(hdAt(K, H.E, 0, 0.5, 1.01)); faceOut(gem, 0, 0.45); H.inner.add(gem);
    if (o.gemMat) fx.mats.push({ mat: gem.material, base: o.gemMat.emissiveIntensity });
    return { E, legs, H };
  }

  /* ---------- 成年: a broad-shelled turtle on sturdy legs; the snake wraps once round the shell rim and rears up behind,
     arching its horned head forward over the shell ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.scale.setScalar(1.12);
    const T = turtleBody(K, fx, body, { y: 0.32, legLen: 0.27 });
    const tail = new THREE.Group(); tail.position.set(0, 0.36, -0.7); body.add(tail);
    const P = (x, y, z) => V(x, y - 0.36, z + 0.7);
    /* the snake hugs the shell for only part of a turn: from the back rim it climbs diagonally over the crown and rears up
       beside the turtle's head, on its right */
    const pts = snakePath(K, T.E, 1.18, [[-0.25, -0.05, -1], [-0.55, 0.42, -0.72], [-0.42, 0.86, -0.3], [0.1, 1, 0.05], [0.55, 0.74, 0.38]]).map(p => P(p.x, p.y, p.z));
    pts.push(P(0.44, 0.9, 0.22), P(0.36, 1.1, 0.26));
    snakeOn(K, fx, tail, pts, { r: 0.05, segs: 64, horns: true, belly: true, look: V(-0.1, -0.25, 1) });
    for (let i = 0; i < 3; i++) mote(K, fx, g, { x: (i - 1) * 0.45, y: 0.3 + i * 0.1, z: 0.1 - (i % 2) * 0.4, rise: 0.5, size: 0.022, sp: 0.3 + i * 0.07 });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.02, 0.1); hand.rotation.set(0.2, 0, -0.55); T.legs[0].foot.add(hand);
    return { g, body, centerY: 0.45, head: T.H.head, mouth: T.H.mouth, top: T.H.top, eyes: T.H.eyes, blush: T.H.blush, jaw: T.H.jaw, crest: T.H.crest, wings: [T.legs[1].w, T.legs[0].w], tail, hand,
      lift: 0, hover: false, pitchK: 1, footprint: 1.15, bouncy: 0.8, update: animate(fx) };
  }

  /* points hugging the shell ellipsoid E: unit directions pushed out to distance d */
  function snakePath(K, E, d, dirs) {
    return dirs.map(([x, y, z]) => { const v = K.V(x, y, z).normalize(); return K.V(E.x + E.a * v.x * d, E.y + E.b * v.y * d, E.z + E.c * v.z * d); });
  }
  /* three jade peaks with snowy caps and a tiny pine, standing on the shell */
  function peaksOn(K, fx, parent, at, k) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(at); parent.add(grp);
    const cone = new THREE.ConeGeometry(1, 1, 7);
    if (!fx.peak) fx.peak = K.vgrad(new THREE.ConeGeometry(1, 1, 7), C.jadeD, C.jade, -0.5, 0.5);
    /* low glowing jade peaks (translucent, like carved jade), lightly capped */
    const jm = { vertexColors: true, emissive: new THREE.Color(C.jade), emissiveIntensity: 0.3, transparent: true, opacity: 0.88 };
    [[0, 0, 0, 1], [-0.17, 0, 0.04, 0.72], [0.18, 0, -0.03, 0.78]].forEach(([x, y, z, s]) => {
      const h = 0.36 * 0.7;
      const pk = part(fx.peak, 0xffffff, { part: 'belly', ow: 1.06, mat: jm }); pk.scale.set(0.14 * s * k, h * s * k, 0.14 * s * k); pk.position.set(x * k, (y + h / 2 * s) * k, z * k); grp.add(pk);
      fx.mats.push({ mat: pk.material, base: 0.3 });
      const cap = part(cone, C.snow, { part: 'belly', ow: 1.08, mat: { emissive: new THREE.Color(C.rune), emissiveIntensity: 0.2 } }); cap.scale.set(0.045 * s * k, 0.08 * s * k, 0.045 * s * k); cap.position.set(x * k, (y + (h - 0.04) * s) * k, z * k); grp.add(cap);
    });
    fx.bob.push({ o: grp, y: at.y, amp: 0.008, sp: 1.6, ph: 0 });
    return grp;
  }

  /* ---------- 化形: 镇岳 — three jade peaks rise from the shell, every plate glows with a rune, the great snake coils up
     with glowing eyes; it floats over spreading ripples before a turning ring of the eight trigrams ---------- */
  function buildAscend(K) {
    const { THREE, basic, V } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.08 };
    const g = new THREE.Group(); g.scale.setScalar(1.2);
    const body = new THREE.Group(); g.add(body);
    const T = turtleBody(K, fx, body, { y: 0.4, legLen: 0.25, runes: true, mat: glowMat, glint: C.rune, gemMat: { emissive: new THREE.Color(C.gold), emissiveIntensity: 0.5 } });
    peaksOn(K, fx, body, V(0, T.E.y + T.E.b - 0.04, T.E.z - 0.12), 1.5);
    const tail = new THREE.Group(); tail.position.set(0, 0.44, -0.72); body.add(tail);
    const P = (x, y, z) => V(x, y - 0.44, z + 0.72);
    /* the great snake: up the back rim, round the left of the peaks and rearing high on the right of the turtle's head */
    const pts = snakePath(K, T.E, 1.2, [[-0.25, -0.05, -1], [-0.6, 0.4, -0.7], [-0.75, 0.6, -0.05], [-0.2, 0.8, 0.5], [0.45, 0.68, 0.5]]).map(p => P(p.x, p.y, p.z));
    pts.push(P(0.46, 0.92, 0.3), P(0.36, 1.12, 0.26), P(0.28, 1.2, 0.34));
    snakeOn(K, fx, tail, pts, { r: 0.06, segs: 72, horns: true, belly: true, look: V(-0.1, -0.3, 1), eyeC: C.rune, mat: glowMat, hornMat: { emissive: new THREE.Color(C.gold), emissiveIntensity: 0.4 } });
    /* ripples spreading on the water below */
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 3, 48), basic(C.glow, { transparent: true, opacity: 0.5, depthWrite: false })); m.rotation.x = Math.PI / 2; m.position.y = 0.02; m.userData.fx = true; body.add(m);
      fx.ripples.push({ m, ph: i / 3, r0: 0.35, r1: 0.75 });
    }
    /* the eight trigrams on a turning ring */
    const halo = new THREE.Group(); halo.position.set(0, 0.95, -0.9); g.add(halo); K.fx(halo);
    const ringMat = basic(C.gold, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.04, 6, 56), ringMat));
    const inner = new THREE.Group(); halo.add(inner);
    const bar = new THREE.BoxGeometry(1, 1, 1), barMat = basic(C.gold);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, tg = new THREE.Group(); tg.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0); tg.rotation.z = a - Math.PI / 2; halo.add(tg);
      for (let j = 0; j < 3; j++) {
        const y = (j - 1) * 0.045, broken = (i >> j) & 1;
        if (broken) for (const s of [-1, 1]) { const b = new THREE.Mesh(bar, barMat); b.scale.set(0.06, 0.026, 0.02); b.position.set(s * 0.045, y, 0); tg.add(b); }
        else { const b = new THREE.Mesh(bar, barMat); b.scale.set(0.15, 0.026, 0.02); b.position.set(0, y, 0); tg.add(b); }
      }
    }
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.8 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 3) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.2, size: 0.03, sp: 0.22 + (i % 3) * 0.05, drift: 0.06, color: i % 2 ? C.glow : C.gold }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      halo.rotation.z = -now * 0.18; inner.rotation.z = now * 0.4;
      ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh);
    });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.02, 0.1); hand.rotation.set(0.2, 0, -0.55); T.legs[0].foot.add(hand);
    return { g, body, centerY: 0.5, head: T.H.head, mouth: T.H.mouth, top: T.H.top, eyes: T.H.eyes, blush: T.H.blush, jaw: T.H.jaw, crest: T.H.crest, wings: [T.legs[1].w, T.legs[0].w], tail, hand,
      lift: 0.28, hover: true, pitchK: 0.9, footprint: 1.1, bouncy: 0.8, update };
  }

  LP.turtle = {
    label: '镇岳玄武', name: '小玄', element: '土', tier: 'rare',
    voice: { pitch: 520, type: 'triangle' },
    egg: { shell: 0x3d6b78, spot: 0xe6bd5c, glow: 0x7ff0d8 },   /* the teal shell plate, the gold plate rim, the aqua rune glow */
    hatchLine: '咕～小玄驮着小蛇慢慢爬出来了，主人安好！',
    lines: {
      head: ['咕～', '慢慢来，比较快', '今晚打几局？', '本龟可是镇山神兽'],
      belly: ['龟壳硬硬的，敲不坏', '哈哈，别挠肚皮', '一块块都是金边的哦'],
      wing: ['划水～划水～', '小短腿也很有力', '别拽我的脚！'],
      tail: ['嘶——小蛇说别碰它', '小蛇在打盹呢', '嘶嘶，它跟你打招呼'],
      pet: ['咕…好舒服', '主人的手好暖', '再摸摸龟壳嘛'],
      eat: ['慢慢嚼，真香', '小蛇也要吃一口', '灵果最好吃了'],
      catch: ['接住啦！稳如泰山！', '慢是慢，一个都不漏', '再来一个！'],
      win: ['稳扎稳打，又赢了！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（缩进壳里）']
    },
    stageNotes: {
      baby: '圆圆的小乌龟：大脑袋从龟壳下探出来，深蓝的龟壳由一块块金边六角甲片拼成，四条小短腿，背上盘着一条紫色小蛇，正越过它的头往前张望。',
      adult: '宽背的成年玄武：金边六角龟甲更大更厚，粗壮的四条腿，额头一枚金色菱纹；紫色长蛇绕着龟壳盘了一圈，从背后昂起头来，头上长出一对小金角。',
      ascend: '浮在泛起涟漪的水面上，龟背化出三座带雪顶的翠玉仙山和一棵小松，每块甲片都亮起青色符文；巨蛇盘身而起，金角发光、双眼泛青，身后八卦金环缓缓旋转。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
