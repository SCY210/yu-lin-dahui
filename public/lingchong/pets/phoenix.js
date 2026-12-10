/* 赤霞灵凰 — rare fire-element phoenix (凤凰). Crimson body, gold breast and accents, eye-spotted train feathers.
   Deliberately NOT a round bird like 灵雀: the chick is a candle-flame drop, the adult is slim and tall on thin gold legs with
   a long S-neck and a ground-sweeping train, the spirit form floats with flame-feather fan wings before a sun-wheel.
   See pets/CONTRACT.md for what build() must return and pets/ART.md for the art rules. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    body: 0xe0414f, deep: 0xb32a3f, belly: 0xfff0d6, gold: 0xf6c143, gold2: 0xe39a22, pale: 0xfff3c8, ember: 0xff8a4c,
    beak: 0xf6c143, feet: 0xf0a83a, iris: 0xffad2e, violet: 0x8d58d6, glow: 0xffcf4a, blush: 0xff7a8a
  };
  const PI = Math.PI;

  /* colour a geometry through several stops by a 0..1 parameter per vertex */
  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* colour from a function of the vertex position (returns a THREE.Color) */
  function colorBy(K, geo, fn) {
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const c = fn(pos.getX(i), pos.getY(i), pos.getZ(i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new K.THREE.BufferAttribute(col, 3)); return geo;
  }
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function makeFx(K) {
    const { THREE } = K;
    return { heat: 1, flames: [], flick: [], mats: [], motes: [], sway: [], pulse: [], cache: {},
      ball: new THREE.SphereGeometry(1, 10, 8), eye: new THREE.SphereGeometry(1, 16, 10), bead: new THREE.SphereGeometry(1, 8, 6), disc: new THREE.CircleGeometry(1, 12), gem: new THREE.OctahedronGeometry(1, 0) };
  }
  /* unit feather: a flattened teardrop lathe centred on its origin, base at y=-0.5, pointed tip at y=+0.5, widest (1) a third of the way up.
     lean bends the tip toward +x like a tongue of flame. Coloured base -> tip through the stops. Cached per build. */
  function featherGeo(K, fx, stops, lean) {
    const key = stops.join(',') + '|' + (lean || 0);
    if (fx.cache[key]) return fx.cache[key];
    const { THREE } = K, pts = [], rows = 7;
    for (let i = 0; i <= rows; i++) { const t = i / rows; pts.push(new THREE.Vector2(Math.max(1e-3, 0.5 * Math.pow(Math.sin(PI * Math.pow(t, 0.62)), 0.85)), t - 0.5)); }
    const geo = new THREE.LatheGeometry(pts, 8), p = geo.attributes.position;
    if (lean) { for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5; p.setX(i, p.getX(i) + lean * t * t); } geo.computeVertexNormals(); }
    return (fx.cache[key] = paint(K, geo, stops, (i, pos) => pos.getY(i) + 0.5));
  }
  /* flame tongue with its base at the origin (for unlit glowing flames that flicker from the base) */
  function flameGeo(K, fx) {
    if (fx.cache.flame) return fx.cache.flame;
    const { THREE } = K, pts = [];
    for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(PI * Math.pow(t, 0.62)), 0.85)), t)); }
    const geo = new THREE.LatheGeometry(pts, 7), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.16 * Math.pow(p.getY(i), 2.2));
    return (fx.cache.flame = paint(K, geo, [0xfff6d6, C.glow, C.ember, C.body], (i, pos) => Math.pow(pos.getY(i), 0.8)));
  }
  /* point an object's +y along dir, turning its +z (flat face) toward `face` when given */
  function orient(K, obj, dir, face) {
    const { THREE } = K, y = dir.clone().normalize();
    const z = face ? face.clone().addScaledVector(y, -face.dot(y)) : null;
    if (!z || z.lengthSq() < 1e-6) { obj.quaternion.setFromUnitVectors(K.V(0, 1, 0), y); return obj; }
    z.normalize();
    obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
    return obj;
  }
  /* one feather: a holder at the root pointing along dir, the leaf mesh inside it from 0 to L */
  function feather(K, fx, parent, o) {
    const { THREE } = K, h = new THREE.Group(), geo = featherGeo(K, fx, o.stops, o.lean);
    h.position.copy(o.at || K.V(0, 0, 0)); orient(K, h, o.dir, o.face); parent.add(h);
    let m;
    if (o.basic) m = new THREE.Mesh(geo, K.basic(0xffffff, { vertexColors: true }));
    else {
      const mat = { vertexColors: true };
      if (o.glow) { mat.emissive = new THREE.Color(0xff6a3a); mat.emissiveIntensity = o.glow; }
      m = K.part(geo, 0xffffff, { part: o.part, ow: o.ow || 1.1, mat });
      if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    }
    const F = o.flat || 0.3;
    m.scale.set(o.W, o.L, o.W * F); m.position.y = o.L / 2; m.rotation.y = o.twist || 0; h.add(m);
    if (o.flick) fx.flick.push({ m, W: o.W, L: o.L, F, ph: fx.flick.length * 1.37, amp: o.flick });
    return { h, m };
  }
  /* tapered tube along a curve; its ink outline is a slightly fatter back-face copy (the tube is off-origin).
     stops run along the tube; `front` (optional) blends a second colour onto the +z side of the tube (a gold throat). */
  function tube(K, fx, pts, rf, stops, o) {
    o = o || {};
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 6;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = rf(t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals(); return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    if (o.front) {
      const col = geo.attributes.color, p = geo.attributes.position, c = new THREE.Vector3(), f = new THREE.Color(o.front.color), t = new THREE.Color();
      for (let i = 0; i <= segs; i++) {
        curve.getPointAt(i / segs, c);
        for (let j = 0; j <= rad; j++) {
          const v = i * (rad + 1) + j, dz = (p.getZ(v) - c.z) / Math.max(1e-4, rf(i / segs)), k = smooth(0.1, 0.8, dz) * o.front.k(i / segs);
          t.setRGB(col.getX(v), col.getY(v), col.getZ(v)).lerp(f, k); col.setXYZ(v, t.r, t.g, t.b);
        }
      }
    }
    const mat = { vertexColors: true };
    if (o.glow) { mat.emissive = new THREE.Color(0xff6a3a); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(geo, K.toon(0xffffff, mat));
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.013), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    return { m, curve };
  }
  /* a wide flat train feather along a curve: elliptical cross-section (width wf(t), thickness th) facing `face`, with a slight twist;
     crimson at the root fading to gold, a flat gold eye-spot (violet eye, glowing core) on both faces near the end */
  function ribbonOn(K, fx, parent, pts, o) {
    const { THREE, basic } = K, grp = new THREE.Group(); parent.add(grp);
    const curve = new THREE.CatmullRomCurve3(pts), segs = 18, rad = 6, hint = o.face.clone().normalize();
    const frame = t => {
      const c = curve.getPointAt(t), T = curve.getTangentAt(t), N = hint.clone().addScaledVector(T, -hint.dot(T));
      if (N.lengthSq() < 1e-6) N.set(0, 1, 0);
      N.normalize();
      const tw = (o.twist || 0) * t, W0 = new THREE.Vector3().crossVectors(T, N);
      const W = W0.clone().multiplyScalar(Math.cos(tw)).addScaledVector(N, Math.sin(tw)), N2 = N.clone().multiplyScalar(Math.cos(tw)).addScaledVector(W0, -Math.sin(tw));
      return { c, T, W, N: N2 };
    };
    const frames = []; for (let i = 0; i <= segs; i++) frames.push(frame(i / segs));
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position;
      frames.forEach((f, i) => {
        const w = o.wf(i / segs) + add, th = o.th + add;
        for (let j = 0; j <= rad; j++) {
          const a = j / rad * PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * th, v = i * (rad + 1) + j;
          p.setXYZ(v, f.c.x + f.W.x * x + f.N.x * y, f.c.y + f.W.y * x + f.N.y * y, f.c.z + f.W.z * x + f.N.z * y);
        }
      });
      geo.computeVertexNormals(); return geo;
    };
    const mat = { vertexColors: true };
    if (o.glow) { mat.emissive = new THREE.Color(0xff6a3a); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(paint(K, make(0), o.stops || [C.deep, C.body, C.body, C.gold, C.pale], i => Math.floor(i / (rad + 1)) / segs), K.toon(0xffffff, mat));
    m.userData.part = 'tail'; grp.add(m);
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    const ol = new THREE.Mesh(make(0.012), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.eyeU) {
      const f = frame(o.eyeU), w = o.wf(o.eyeU);
      for (const side of [1, -1]) {
        const eh = new THREE.Group(); eh.position.copy(f.c).addScaledVector(f.N, side * (o.th + 0.002)); orient(K, eh, f.T, f.N.clone().multiplyScalar(side)); grp.add(eh);
        const disc = (c, sx, sy, z) => { const d = new THREE.Mesh(fx.disc, basic(c)); d.scale.set(sx, sy, 1); d.position.z = z; d.userData.part = 'tail'; eh.add(d); return d; };
        disc(K.INK, w * 0.86, w * 1.22, 0.001); disc(C.gold, w * 0.78, w * 1.13, 0.003); disc(C.violet, w * 0.46, w * 0.66, 0.005);
        const core = disc(C.pale, w * 0.2, w * 0.28, 0.007);
        fx.pulse.push({ o: core, base: core.scale.clone(), amp: 0.2, sp: 3, ph: fx.pulse.length * 0.9 });
      }
    }
    return { grp, tip: curve.getPointAt(1) };
  }

  /* ---------- the adult / spirit silhouette: a slim egg body leaning forward, a long S-neck with a gold throat,
     a small head held high with almond eyes and gold liner, a hooked beak, thin gold legs, a long train ---------- */

  /* slim egg body, long axis tilted chest-up; crimson back, a gold breast blended in front and below */
  function torsoOn(K, fx, body, glow) {
    const { THREE, part } = K;
    const geo = new THREE.SphereGeometry(1, 36, 26), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), f = 1 - 0.42 * (1 - z) / 2;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, z);
    }
    geo.rotateX(-PI / 2); /* long axis along +y for colouring; re-tilted below */
    const deep = new THREE.Color(C.deep), bodyC = new THREE.Color(C.body), g2 = new THREE.Color(C.gold), g1 = new THREE.Color(C.pale), cream = new THREE.Color(C.belly), t = new THREE.Color();
    colorBy(K, geo, (x, y, z) => {
      /* y: tail (-1) .. chest (+1); z: back (-) .. belly (+) after the tilt below */
      const breast = smooth(-0.15, 0.6, z) * smooth(-0.75, 0.1, y);
      t.copy(deep).lerp(bodyC, smooth(-1, -0.2, y) * 0.7 + 0.3 * smooth(-0.5, 0.5, -z));
      t.lerp(bodyC, smooth(-0.8, 0.3, y));
      /* a cream belly patch low on the underside, hard-edged so it reads as its own zone */
      const bel = smooth(0.42, 0.5, z) * smooth(0.2, 0.1, y) * smooth(-0.75, -0.6, y);
      return t.clone().lerp(g2, breast * 0.9).lerp(g1, breast * smooth(0.35, 0.9, z) * 0.6).lerp(cream, bel);
    });
    geo.computeVertexNormals();
    const mat = { vertexColors: true };
    if (glow) { mat.emissive = new THREE.Color(0xff5a4a); mat.emissiveIntensity = glow; }
    const torso = part(geo, 0xffffff, { part: 'belly', ow: 1.05, mat });
    /* geo +y = chest, +z = belly; turn so the chest points forward-up and the belly faces down-forward */
    torso.scale.set(0.41, 0.67, 0.44); torso.position.set(0, 0.62, -0.12); torso.rotation.x = PI / 2 - 0.45; body.add(torso);
    if (glow) fx.mats.push({ mat: torso.material, base: glow });
    return torso;
  }
  /* long S-curved neck from inside the chest up to the head, crimson with a gold throat that runs into the gold breast */
  function neckOn(K, fx, body, glow) {
    const { THREE, V } = K;
    const n = tube(K, fx, [V(0, 0.66, 0.12), V(0, 0.86, 0.3), V(0, 1.04, 0.28), V(0, 1.18, 0.2), V(0, 1.25, 0.16)], t => 0.2 - 0.08 * t,
      [C.body, C.body, C.body, C.body], { part: 'belly', segs: 14, rad: 8, glow, front: { color: C.gold, k: t => 0.9 * (1 - smooth(0.3, 0.8, t)) } });
    body.add(n.m);
    return n;
  }
  /* face: round (chick) or almond eyes with a gold liner flicking back, a small blush, a hooked gold beak whose lower half is the jaw */
  function phoenixFace(K, fx, head, o) {
    const { THREE, basic, part, INK, shade, V } = K, eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(o.ep[0] * s, o.ep[1], o.ep[2]); e.rotation.y = (o.round ? 0.36 : 0.55) * s; e.rotation.z = o.round ? 0 : -0.1 * s;
      const ball = new THREE.Mesh(fx.eye, basic(INK)); ball.scale.set(0.07 * z * (o.round ? 1.05 : 1.25), 0.07 * z * (o.round ? 1.2 : 0.86), 0.035 * z); e.add(ball);
      if (o.round) { const iris = new THREE.Mesh(new THREE.TorusGeometry(0.046 * z, 0.01 * z, 4, 20), basic(o.iris)); iris.scale.set(1.05, 1.2, 1); iris.position.set(0, -0.004 * z, 0.026 * z); e.add(iris); }
      else {
        const iris = new THREE.Mesh(fx.disc, basic(o.iris)); iris.scale.set(0.05 * z, 0.05 * z, 1); iris.position.set(-0.004 * z, -0.006 * z, 0.031 * z); e.add(iris);
        const pupil = new THREE.Mesh(fx.disc, basic(INK)); pupil.scale.set(0.028 * z, 0.032 * z, 1); pupil.position.set(-0.004 * z, -0.004 * z, 0.033 * z); e.add(pupil);
      }
      const hl = new THREE.Mesh(fx.bead, basic(0xffffff)); hl.scale.setScalar(0.021 * z); hl.position.set(0.024 * z, 0.024 * z, 0.032 * z); e.add(hl);
      if (o.round) { const h2 = new THREE.Mesh(fx.bead, basic(0xffffff)); h2.scale.setScalar(0.01 * z); h2.position.set(-0.024 * z, -0.03 * z, 0.032 * z); e.add(h2); }
      else {
        const liner = tube(K, fx, [V(0.075 * z, 0.0, 0.016 * z), V(0.1 * z, 0.018 * z, 0.0), V(0.122 * z, 0.036 * z, -0.034 * z)], t => (0.014 - 0.01 * t) * z, [INK, C.gold2, C.gold], { segs: 6, rad: 4, ow: 0.004 });
        e.add(liner.m);
      }
      head.add(e); eyes.push(e);
      const b = new THREE.Mesh(fx.ball, basic(C.blush, { transparent: true, opacity: 0.45, depthWrite: false }));
      b.scale.set(o.br, o.br * 0.5, o.br * 0.3); b.position.set(o.blush[0] * s, o.blush[1], o.blush[2]); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    const k = o.bk, beak = new THREE.Group(); beak.position.set(0, o.bp[1], o.bp[2]); head.add(beak);
    /* upper beak: a short cone bent down at the tip into a hook */
    const ug = new THREE.ConeGeometry(0.062 * k, 0.2 * k, 10);
    { const p = ug.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) / (0.2 * k)) + 0.5; p.setZ(i, p.getZ(i) - 0.075 * k * t * t * t); } ug.computeVertexNormals(); }
    const up = part(ug, C.beak, { part: 'head', ow: 1.12 });
    up.rotation.x = PI / 2 + 0.2; up.scale.set(1, 1, 0.85); up.position.set(0, 0.012 * k, 0.085 * k); beak.add(up);
    const jaw = new THREE.Group(); beak.add(jaw);
    const lo = part(new THREE.ConeGeometry(0.045 * k, 0.12 * k, 8), shade(C.beak, 0.82), { part: 'head', ow: 1.12 }); lo.rotation.x = PI / 2 + 0.12; lo.scale.set(1, 1, 0.6); lo.position.set(0, -0.026 * k, 0.06 * k); jaw.add(lo);
    const mouth = new THREE.Object3D(); mouth.position.set(0, o.bp[1] - 0.04 * k, o.bp[2] + 0.16 * k); head.add(mouth);
    return { eyes, blush, jaw, mouth };
  }
  /* small head on top of the neck: a slightly long crimson skull warming to ember at the face, a tall gold crown */
  function headOn(K, fx, body, o) {
    const { THREE, part, V } = K;
    /* a big round head (was 0.25: a heron's) on a short thick neck */
    const hk = 1.48, head = new THREE.Group(); head.position.set(0, 1.33, 0.16); body.add(head);
    const sg = colorBy(K, new THREE.SphereGeometry(0.25, 36, 26), (() => { const a = new THREE.Color(C.body), b = new THREE.Color(C.ember), t = new THREE.Color(); return (x, y, z) => t.copy(a).lerp(b, smooth(0.05, 0.24, z) * smooth(0.05, -0.2, y) * 0.55); })());
    const skull = part(sg, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, o.glow ? { emissive: new THREE.Color(0xff5a4a), emissiveIntensity: o.glow } : {}) });
    skull.scale.set(0.94 * hk, 0.94 * hk, 1.08 * hk); skull.position.set(0, 0.06 * hk, 0.0); head.add(skull);
    if (o.glow) fx.mats.push({ mat: skull.material, base: o.glow });
    const face = phoenixFace(K, fx, head, { eye: (o.eye || 1.12) * hk * 0.95, ep: [0.118 * hk, 0.075 * hk, 0.19 * hk], iris: o.iris, blush: [0.17 * hk, -0.02 * hk, 0.16 * hk], br: 0.05 * hk, bp: [0, 0.02 * hk, 0.235 * hk], bk: hk * 0.9 });
    const crest = new THREE.Group(); crest.position.set(0, 0.27 * hk, -0.06 * hk); head.add(crest);
    crownOn(K, fx, crest, o.crown);
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    return Object.assign({ head, crest, top }, face);
  }
  /* thin gold legs rising into the body, three forward toes and one back toe resting on the ground */
  function legsOn(K, fx, body, o) {
    const { THREE, part } = K, toeG = new THREE.CylinderGeometry(0.028, 0.018, 1, 6), legG = new THREE.CylinderGeometry(o.r || 0.028, (o.r || 0.028) * 0.85, o.h, 10);
    for (const s of [-1, 1]) {
      const x = o.x * s;
      const leg = part(legG, C.feet, { ow: 1.25, part: 'belly' }); leg.position.set(x, o.h / 2 + 0.02, o.z); body.add(leg);
      for (const a of [-0.5, 0, 0.5, PI]) {
        const L = a === PI ? 0.08 : 0.13;
        const toe = part(toeG, C.feet, { ow: 1.2, part: 'belly' }); toe.scale.y = L; toe.rotation.set(PI / 2, 0, 0); toe.rotation.y = a;
        toe.position.set(x + Math.sin(a) * L / 2, 0.018, o.z + Math.cos(a) * L / 2); body.add(toe);
      }
    }
  }
  /* folded wing: a crimson shoulder lying on the body and long layered flight feathers reaching back past the tail, tipped gold */
  function foldedWings(K, fx, body, o) {
    const { THREE, part, V } = K, wings = [];
    for (const s of [-1, 1]) {
      /* the wing's leading edge stands proud of the body's outline */
      const w = new THREE.Group(); w.position.set(0.36 * s, 0.8, 0.08); w.userData.s = s; body.add(w);
      const cap = part(fx.ball, C.body, { part: 'wing' }); cap.scale.set(0.09, 0.17, 0.24); cap.position.set(0.0, -0.04, -0.04); cap.rotation.x = 0.5; w.add(cap);
      for (let j = 0; j < 4; j++) {
        feather(K, fx, w, { at: V((0.03 - j * 0.012) * s, -0.06 - j * 0.035, -0.04 - j * 0.04), dir: V(0.12 * s, -0.4 - j * 0.08, -1), face: V(s, 0.25, 0), L: 0.72 - j * 0.08, W: 0.2, flat: 0.22, lean: -0.04 * s,
          stops: [C.body, C.deep, C.gold2, C.violet], part: 'wing', glow: o.glow });
      }
      wings.push(w);
    }
    return wings;
  }
  /* two thin flame streamers arching up from the tail base and back over the train, curling down at the end */
  function streamers(K, fx, tail, o) {
    const { V } = K;
    for (const s of [-1, 1]) {
      const st = tube(K, fx, [V(0, 0, 0), V(0.08 * s, 0.2, -0.28), V(0.17 * s, 0.38, -0.6), V(0.22 * s, 0.46, -0.96), V(0.2 * s, 0.36, -1.16), V(0.14 * s, 0.26, -1.08)],
        t => 0.034 * (1 - 0.7 * t), [C.body, C.gold2, C.gold, C.pale], { part: 'tail', segs: 18, rad: 5, glow: o.glow });
      tail.add(st.m); fx.sway.push({ o: st.m, ax: 0.04, ay: 0.06, az: 0.05, sp: 1.6, ph: s * 1.3 });
      const tip = new K.THREE.Mesh(fx.bead, K.basic(C.glow)); tip.scale.setScalar(0.035); tip.position.copy(st.curve.getPointAt(1)); st.m.add(tip);
      fx.pulse.push({ o: tip, base: tip.scale.clone(), amp: 0.3, sp: 3.5, ph: s });
    }
  }

  /* ---------- 幼崽: a candle-flame chick — one smooth drop from a round bottom up to a curled, flickering flame tip; big round
     eyes, a cream belly, two little flame-tongue wings, a fan of three ember tail feathers, short gold feet ---------- */
  function buildBaby(K) {
    const { THREE, part, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    /* one colour ramp by height shared by body and head so the drop reads as a single shape */
    const ramp = [[0, C.deep], [0.42, C.body], [0.86, C.body], [1.08, C.ember], [1.3, C.gold]].map(([y, c]) => [y, new THREE.Color(c)]);
    const tc = new THREE.Color(), pale = new THREE.Color(C.belly);
    const at = y => { for (let i = 1; i < ramp.length; i++) if (y <= ramp[i][0] || i === ramp.length - 1) { const k = Math.min(1, Math.max(0, (y - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0]))); return tc.copy(ramp[i - 1][1]).lerp(ramp[i][1], k); } };
    const R = 0.45, BY = 0.45, HY = 0.62;
    const tint = (x, wy, z) => at(wy).clone().lerp(pale, smooth(0.2, 0.4, z) * smooth(0.52, 0.34, wy) * smooth(0.04, 0.16, wy) * 0.85);
    const bg = colorBy(K, new THREE.SphereGeometry(R, 20, 14), (x, y, z) => tint(x, BY + y, z));
    const lower = part(bg, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); lower.position.y = BY; body.add(lower);
    legsOn(K, fx, body, { h: 0.1, x: 0.15, z: 0.12 });
    /* head: wide at the bottom where it slips over the body (same 20 facets, lined up, so the join stays clean), rising into a
       pointed flame that curls back */
    const head = new THREE.Group(); head.position.set(0, HY, 0.0); body.add(head);
    const prof = [[0.001, -0.36], [0.3, -0.32], [0.44, -0.22], [0.456, -0.12], [0.45, -0.03], [0.428, 0.07], [0.37, 0.2], [0.29, 0.34], [0.19, 0.48], [0.095, 0.61], [0.001, 0.72]].map(q => new THREE.Vector2(q[0], q[1]));
    const hg = new THREE.LatheGeometry(prof, 20), hp = hg.attributes.position, curl = y => 0.5 * Math.pow(Math.max(0, y - 0.1), 2);
    for (let i = 0; i < hp.count; i++) hp.setZ(i, hp.getZ(i) - curl(hp.getY(i)));
    hg.computeVertexNormals();
    colorBy(K, hg, (x, y, z) => tint(x, HY + y, z));
    const skull = part(hg, 0xffffff, { part: 'head', mat: { vertexColors: true } }); head.add(skull);
    const crest = new THREE.Group(); crest.position.set(0, 0.71, -curl(0.72)); crest.rotation.x = -0.6; head.add(crest);
    const fl = flame(K, fx, 0.07, 0.22, { sway: 0.14 }); crest.add(fl);
    mote(K, fx, crest, { y: 0.12, rise: 0.35, size: 0.022, sp: 0.6 });
    const { eyes, blush, jaw, mouth } = phoenixFace(K, fx, head, { round: true, eye: 1.45, ep: [0.165, 0.0, 0.405], iris: C.iris, blush: [0.28, -0.1, 0.33], br: 0.075, bp: [0, -0.09, 0.42], bk: 0.9 });
    /* little flame-tongue wings at the sides, pointing out and a little back */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.42 * s, 0.44, -0.02); w.userData.s = s; body.add(w);
      /* two overlapping rounded feathers per wing, angled down and back so they read as wings, not ears */
      feather(K, fx, w, { dir: V(0.75 * s, 0.05, -0.45), face: V(0.25 * s, 0.2, 1), L: 0.3, W: 0.17, flat: 0.3, lean: 0.06 * s, stops: [C.body, C.ember, C.gold], part: 'wing', ow: 1.12, flick: 0.05 });
      feather(K, fx, w, { at: V(-0.02 * s, -0.05, -0.04), dir: V(0.6 * s, -0.35, -0.55), face: V(0.25 * s, 0.2, 1), L: 0.26, W: 0.15, flat: 0.3, lean: 0.06 * s, stops: [C.deep, C.body, C.ember], part: 'wing', ow: 1.12, flick: 0.05 });
      wings.push(w);
    }
    /* a fan of three ember feathers for a tail */
    const tail = new THREE.Group(); tail.position.set(0, 0.26, -0.38); body.add(tail);
    [-1, 0, 1].forEach(k => feather(K, fx, tail, { dir: V(k * 0.55, 0.8, -0.6), face: V(0, -0.3, -1), L: k ? 0.36 : 0.44, W: 0.17, flat: 0.3, lean: k * 0.05, stops: [C.body, C.ember, C.gold], part: 'tail', ow: 1.12, flick: 0.06 }));
    const top = new THREE.Object3D(); top.position.set(0, 1.0, -0.2); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.05, 0.1, 0.05); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    return { g, body, centerY: 0.45, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.3, update: animate(fx) };
  }

  /* ---------- 成年: standing tall on thin gold legs — slim leaning body, S-neck with a gold throat, small crowned head, wings folded
     back, two flame streamers rising behind and three long eye-spotted train feathers sweeping back along the ground ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.92);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, 0); neckOn(K, fx, body, 0);
    legsOn(K, fx, body, { h: 0.3, r: 0.05, x: 0.12, z: -0.02 });
    const { head, crest, top, eyes, blush, jaw, mouth } = headOn(K, fx, body, { iris: C.iris, crown: { n: 5, h: 0.34, spread: 0.1, r: 0.024, L: 0.24, W: 0.13 } });
    const wings = foldedWings(K, fx, body, { glow: 0 });
    const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.56); body.add(tail);
    for (let i = 0; i < 3; i++) {
      const k = i - 1;
      const rb = ribbonOn(K, fx, tail, [V(0, 0, 0.04), V(k * 0.08, -0.12, -0.3), V(k * 0.18, -0.36, -0.66), V(k * 0.27, -0.55, -0.98), V(k * 0.33, -0.57, -1.18), V(k * 0.37, -0.47, -1.3)],
        { face: V(0, 1, 0.15), wf: t => 0.035 + 0.12 * Math.pow(Math.sin(PI * Math.pow(t, 1.4)), 0.8), th: 0.016, twist: k * 0.2, eyeU: 0.82 });
      fx.sway.push({ o: rb.grp, ax: 0.02, ay: 0.05, az: 0.02, sp: 1.2, ph: i * 1.7 });
    }
    streamers(K, fx, tail, { glow: 0 });
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.25, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    return { g, body, centerY: 0.9, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1, bouncy: 0.8, update: animate(fx) };
  }

  /* ---------- 化形: rising from the platform before a sun-wheel; the slim body and S-neck glow, wings spread into fans of
     flame-feathers under a row of short coverts, legs tucked, five long train feathers stream down and back ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.98);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, 0.12); neckOn(K, fx, body, 0.1);
    for (const s of [-1, 1]) {
      const ft = part(new THREE.CylinderGeometry(0.045, 0.036, 0.22, 8), C.feet, { ow: 1.15, part: 'belly' }); ft.position.set(0.12 * s, 0.32, -0.2); ft.rotation.x = 1.1; body.add(ft);
    }
    const { head, crest, top, eyes, blush, jaw, mouth } = headOn(K, fx, body, { glow: 0.06, iris: 0xffd84a, crown: { n: 5, h: 0.42, spread: 0.11, r: 0.026, L: 0.26, W: 0.13, glow: 0.2 } });
    feather(K, fx, head, { at: V(0, 0.33, 0.3), dir: V(0, 0.75, -0.66), face: V(0, 0.66, 0.75), L: 0.12, W: 0.06, flat: 0.25, stops: [C.gold, C.glow], basic: true });
    const wings = [];
    const fan = [[1.1, 0.9], [0.75, 1.02], [0.4, 1.0], [0.05, 0.88], [-0.3, 0.72]];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.26 * s, 0.68, 0.0); w.userData.s = s; body.add(w);
      /* the wing's root: a crimson shoulder slipping out of the body, then short coverts lying over the fan's base */
      const arm = part(fx.ball, C.body, { part: 'wing' }); arm.scale.set(0.14, 0.11, 0.1); arm.position.set(0.07 * s, 0.03, -0.02); arm.rotation.z = 0.35 * s; w.add(arm);
      [[0.95, 0.3], [0.5, 0.32], [0.05, 0.28]].forEach(([a, L]) => feather(K, fx, w, {
        at: V(0.12 * s, 0.05, 0.03), dir: V(Math.cos(a) * s, Math.sin(a), -0.05), face: V(0, 0, 1), L: L + 0.04, W: 0.18, flat: 0.28, lean: 0.06 * s,
        stops: [C.body, C.body, C.gold2], part: 'wing', ow: 1.1, glow: 0.14 }));
      fan.forEach(([a, L], j) => feather(K, fx, w, {
        at: V(0.22 * s, 0.05, -0.03 - j * 0.015), dir: V(Math.cos(a) * s, Math.sin(a), -0.15), face: V(0, 0, 1), L, W: 0.26, flat: 0.24, lean: 0.12, twist: s < 0 ? PI : 0,
        stops: [C.deep, C.body, C.gold, C.pale, C.violet], part: 'wing', glow: 0.18, flick: 0.04 }));
      wings.push(w);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.44, -0.56); body.add(tail);
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      const rb = ribbonOn(K, fx, tail, [V(0, 0, 0.04), V(k * 0.07, -0.16, -0.26), V(k * 0.17, -0.34, -0.56), V(k * 0.28, -0.4, -0.88), V(k * 0.36, -0.28, -1.1), V(k * 0.4, -0.08, -1.18)],
        { face: V(0, 1, 0.25), wf: t => 0.03 + 0.12 * Math.pow(Math.sin(PI * Math.pow(t, 1.5)), 0.8), th: 0.014, twist: k * 0.2, eyeU: 0.8, glow: 0.12 });
      fx.sway.push({ o: rb.grp, ax: 0.04, ay: 0.06, az: 0.04, sp: 1.3, ph: i * 1.1 });
    }
    streamers(K, fx, tail, { glow: 0.15 });
    const halo = new THREE.Group(); halo.position.set(0, 1.12, -0.65); g.add(halo); K.fx(halo);
    const discMat = basic(0xffffff, { vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    halo.add(new THREE.Mesh(paint(K, new THREE.RingGeometry(0.02, 0.95, 32, 3), [0xfff6d6, C.glow, C.ember], (i, p) => Math.hypot(p.getX(i), p.getY(i)) / 0.95), discMat));
    const wheel = new THREE.Group(); halo.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 56), basic(C.gold)));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * PI * 2 + 0.3;
      mote(K, fx, g, { x: Math.cos(a) * 0.95, y: 0.3 + (i % 3) * 0.15, z: Math.sin(a) * 0.6, rise: 1.6, size: 0.035, sp: 0.25 + (i % 3) * 0.06, drift: 0.08, color: i % 2 ? C.glow : C.pale });
    }
    const hand = new THREE.Object3D(); hand.position.set(0.4, 0.06, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    const update = animate(fx, (now, dt, s, H) => {
      wheel.rotation.z = now * 0.3;
      discMat.opacity = (0.18 + 0.06 * Math.sin(now * 2)) * Math.min(1, H);
    });
    return { g, body, centerY: 0.85, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.85, bouncy: 0.9, update };
  }

  /* glowing flame tongue; the holder carries placement, the mesh inside flickers in update() */
  function flame(K, fx, R, H, o) {
    o = o || {};
    const { THREE } = K, holder = new THREE.Group();
    const m = new THREE.Mesh(flameGeo(K, fx), K.basic(0xffffff, { vertexColors: true }));
    m.scale.set(R, H, R * (o.flat || 1)); holder.add(m);
    const n = fx.flames.length;
    fx.flames.push({ m, R, H, F: o.flat || 1, ph: n * 1.71, sp: 6 + ((n * 0.37) % 1) * 3, sway: o.sway == null ? 0.08 : o.sway });
    return holder;
  }
  /* a rising spark (update() only moves / fades it) */
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.gem, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x || 0, o.y || 0, o.z || 0); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.5, rise: 0.4, x: 0, y: 0, z: 0 }, o));
  }
  /* per-frame effects; heat follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.3 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat;
      for (const f of fx.flames) {
        const w = 0.6 * Math.sin(now * f.sp + f.ph) + 0.4 * Math.sin(now * f.sp * 2.3 + f.ph * 1.7), side = (1 - 0.05 * w) * (0.7 + 0.3 * H);
        f.m.scale.set(f.R * side, f.H * H * (1 + 0.13 * w), f.R * f.F * side);
        f.m.rotation.z = Math.sin(now * f.sp * 0.45 + f.ph) * f.sway;
      }
      for (const f of fx.flick) {
        const w = 0.6 * Math.sin(now * 4 + f.ph) + 0.4 * Math.sin(now * 9.3 + f.ph * 1.7), L = f.L * (1 + f.amp * w * H);
        f.m.scale.set(f.W * (1 - f.amp * 0.4 * w), L, f.W * f.F); f.m.position.y = L / 2;
      }
      const glow = 0.85 + 0.15 * Math.sin(now * 4);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * glow * H;
      for (const p of fx.sway) p.o.rotation.set(p.ax * Math.sin(now * p.sp + p.ph), p.ay * Math.sin(now * p.sp * 0.83 + p.ph * 1.3), p.az * Math.sin(now * p.sp * 1.17 + p.ph * 0.6));
      for (const p of fx.pulse) p.o.scale.copy(p.base).multiplyScalar((1 + p.amp * Math.sin(now * p.sp + p.ph)) * (0.8 + 0.2 * H));
      for (const p of fx.motes) {
        const t = ((now * p.sp + p.ph) % 1 + 1) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* gold crown: n slender stalks fanning up and curving back, each ending in a pointed gold flame-feather */
  function crownOn(K, fx, crest, o) {
    const { THREE, V } = K;
    for (let i = 0; i < o.n; i++) {
      const k = i - (o.n - 1) / 2, a = Math.abs(k), w = new THREE.Group(); crest.add(w);
      const h = o.h * (1 - a * 0.2), sx = k * o.spread;
      const st = tube(K, fx, [V(0, -0.02, 0.02), V(sx * 0.3, h * 0.45, -0.02), V(sx * 0.75, h * 0.85, -0.08), V(sx, h, -0.15)], u => o.r * (1 - 0.45 * u), [C.gold2, C.gold], { part: 'head', segs: 10, rad: 5, glow: o.glow });
      w.add(st.m);
      feather(K, fx, w, { at: st.curve.getPointAt(1), dir: st.curve.getTangentAt(1), face: V(0, 0, 1), L: o.L * (1 - a * 0.15), W: o.W, flat: 0.35, lean: k * 0.04, stops: [C.gold, C.gold, C.ember, C.body], part: 'head', ow: 1.12, glow: o.glow });
      fx.sway.push({ o: w, ax: 0.04, ay: 0, az: 0.06, sp: 2.2, ph: i * 1.3 });
    }
  }

  LP.phoenix = {
    label: '赤霞灵凰', name: '小凰', element: '火', tier: 'rare',
    voice: { pitch: 1450, type: 'sine' },
    egg: { shell: 0xe45a66, spot: 0xf6c143, glow: 0xffcf4a },   /* crimson lightened ~10%, its gold markings, its sun-gold glow */
    hatchLine: '啾哩——！浴火出壳，第一眼就看见主人啦！',
    lines: {
      head: ['啾哩～', '凤冠别摸歪了哦', '今晚打几局？本凰陪你', '凤鸣一声，球场开张！'],
      belly: ['咯咯，肚子暖乎乎的', '别戳啦，要冒小火星了', '肚子软软的，像小太阳'],
      wing: ['扑——看我的金边翅膀！', '展翅，热身完毕！', '翅膀一扇，满场生风'],
      tail: ['尾羽是凤凰的宝贝，不许拔！', '哼，转一圈晃晕你', '尾巴上的眼睛在看你哦'],
      pet: ['啾…好舒服', '羽毛被顺得亮亮的', '主人的手暖暖的'],
      eat: ['好甜！凤凰也爱吃灵果', '嗝～冒了朵小火花', '吃饱了才能浴火嘛'],
      catch: ['接住啦！凤凰点头！', '这球，本凰拿下了', '再来一个！'],
      win: ['凤舞九天，主人最强！', '连胜继续，火力全开！'],
      night: ['Zzz…（尾羽一闪一闪）']
    },
    stageNotes: {
      baby: '火苗形的小雏凰：圆圆的底座一路收成一簇卷向后的火苗，尖上真的在跳动；圆眼睛、奶黄小肚皮，火舌小翅，短短的金脚，尾巴是三片小火羽。',
      adult: '细长金腿站得高高的凤凰：身子修长前倾、金色胸羽，长长的 S 形脖子带着金色喉羽一路连到胸前，顶着小脑袋，杏仁眼描金眼线、弯钩喙、金冠羽；翅膀向后收拢，两缕火焰飘带在身后卷起，三条带眼斑的长尾羽沿地面向后拖开。',
      ascend: '离地浴火：身子和长脖子透出火光，五根金冠羽，翅膀张成燃烧的火焰羽扇，五条带眼斑的长尾羽向后流泻，火焰飘带卷在身后，背后一轮缓缓旋转的烈日火轮。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
