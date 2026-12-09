/* 赤霞灵凰 — rare fire-element phoenix (凤凰). Crimson body, cream belly, gold accents, eye-spotted tail plumes.
   See pets/CONTRACT.md for what build() must return and pets/ART.md for the art rules. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    body: 0xe0414f, deep: 0xb32a3f, belly: 0xfff0d6, gold: 0xf6c143, gold2: 0xe39a22, pale: 0xfff3c8,
    beak: 0xf6c143, feet: 0xf0a83a, iris: 0xffad2e, violet: 0x8d58d6, glow: 0xffcf4a, blush: 0xff7a8a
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
  function makeFx(K) {
    const { THREE } = K;
    return { heat: 1, flames: [], flick: [], mats: [], motes: [], sway: [], pulse: [], cache: {},
      ball: new THREE.SphereGeometry(1, 14, 10), bead: new THREE.SphereGeometry(1, 10, 8), gem: new THREE.OctahedronGeometry(1, 0) };
  }
  /* unit feather: a flattened teardrop lathe centred on its origin, base at y=-0.5, pointed tip at y=+0.5, widest (1) a third of the way up.
     lean bends the tip toward +x like a tongue of flame. Coloured base -> tip through the stops. Cached per build. */
  function featherGeo(K, fx, stops, lean) {
    const key = stops.join(',') + '|' + (lean || 0);
    if (fx.cache[key]) return fx.cache[key];
    const { THREE } = K, pts = [], rows = 9;
    for (let i = 0; i <= rows; i++) { const t = i / rows; pts.push(new THREE.Vector2(Math.max(1e-3, 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t - 0.5)); }
    const geo = new THREE.LatheGeometry(pts, 10), p = geo.attributes.position;
    if (lean) { for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5; p.setX(i, p.getX(i) + lean * t * t); } geo.computeVertexNormals(); }
    return (fx.cache[key] = paint(K, geo, stops, (i, pos) => pos.getY(i) + 0.5));
  }
  /* flame tongue with its base at the origin (for unlit glowing flames that flicker from the base) */
  function flameGeo(K, fx) {
    if (fx.cache.flame) return fx.cache.flame;
    const { THREE } = K, pts = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t)); }
    const geo = new THREE.LatheGeometry(pts, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.16 * Math.pow(p.getY(i), 2.2));
    return (fx.cache.flame = paint(K, geo, [0xfff6d6, C.glow, 0xff8a4c, C.body], (i, pos) => Math.pow(pos.getY(i), 0.8)));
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
  /* tapered tube along a curve; its ink outline is a slightly fatter back-face copy (the tube is off-origin) */
  function tube(K, fx, pts, rf, stops, o) {
    o = o || {};
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 20, rad = o.rad || 8;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = rf(t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const mat = { vertexColors: true };
    if (o.glow) { mat.emissive = new THREE.Color(0xff6a3a); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(geo, K.toon(0xffffff, mat));
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.013), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    return { m, curve };
  }
  /* a wide flat tail ribbon along a curve: elliptical cross-section (width wf(t), thickness th) facing `face`, with a slight twist;
     crimson at the root fading to gold, a gold eye-spot (violet eye, glowing core) on both faces near the end */
  function ribbonOn(K, fx, parent, pts, o) {
    const { THREE, part, basic } = K, grp = new THREE.Group(); parent.add(grp);
    const curve = new THREE.CatmullRomCurve3(pts), segs = 30, rad = 8, hint = o.face.clone().normalize();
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
          const a = j / rad * Math.PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * th, v = i * (rad + 1) + j;
          p.setXYZ(v, f.c.x + f.W.x * x + f.N.x * y, f.c.y + f.W.y * x + f.N.y * y, f.c.z + f.W.z * x + f.N.z * y);
        }
      });
      geo.computeVertexNormals(); return geo;
    };
    const mat = { vertexColors: true };
    if (o.glow) { mat.emissive = new THREE.Color(0xff6a3a); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(paint(K, make(0), [C.deep, C.body, C.body, C.gold, C.pale], i => Math.floor(i / (rad + 1)) / segs), K.toon(0xffffff, mat));
    m.userData.part = 'tail'; grp.add(m);
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    const ol = new THREE.Mesh(make(0.012), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    const f = frame(o.eyeU), w = o.wf(o.eyeU);
    for (const side of [1, -1]) {
      const eh = new THREE.Group(); eh.position.copy(f.c).addScaledVector(f.N, side * (o.th + 0.004)); orient(K, eh, f.T, f.N.clone().multiplyScalar(side)); grp.add(eh);
      const eye = part(fx.ball, C.gold, { part: 'tail', ow: 1.1 }); eye.scale.set(w * 0.8, w * 1.15, 0.012); eh.add(eye);
      const ring = new THREE.Mesh(fx.ball, basic(C.violet)); ring.scale.set(w * 0.48, w * 0.7, 0.014); ring.position.z = 0.004; ring.userData.part = 'tail'; eh.add(ring);
      const core = new THREE.Mesh(fx.bead, basic(C.pale)); core.scale.set(w * 0.2, w * 0.28, 0.012); core.position.z = 0.009; eh.add(core);
      fx.pulse.push({ o: core, base: core.scale.clone(), amp: 0.2, sp: 3, ph: fx.pulse.length * 0.9 });
    }
    return { grp, tip: curve.getPointAt(1) };
  }
  /* ---------- the phoenix silhouette, unlike the round 灵雀: a slim body leaning forward, a long S-neck, a small head held
     high with almond eyes and gold liner, a hooked beak, thin gold legs, and a long train sweeping back along the ground ---------- */

  /* slim forward-leaning body: crimson back, a gold breast blended in (no cream belly patch) */
  function torsoOn(K, fx, body, glow) {
    const { THREE, part } = K;
    const geo = paint(K, new THREE.SphereGeometry(0.42, 30, 22), [C.deep, C.body, C.body, C.gold2, C.gold], (i, p) => 0.5 + p.getZ(i) / 0.84 * 0.75 + p.getY(i) / 0.84 * 0.25);
    const mat = { vertexColors: true };
    if (glow) { mat.emissive = new THREE.Color(0xff5a4a); mat.emissiveIntensity = glow; }
    const torso = part(geo, 0xffffff, { part: 'belly', ow: 1.05, mat }); torso.scale.set(0.78, 0.86, 1.22); torso.position.set(0, 0.8, -0.08); torso.rotation.x = -0.5; body.add(torso);
    if (glow) fx.mats.push({ mat: torso.material, base: glow });
    return torso;
  }
  /* long S-curved neck from the breast up to the head, crimson behind, gold at the throat, with a gold collar */
  function neckOn(K, fx, body, glow) {
    const { THREE, V, basic } = K;
    const n = tube(K, fx, [V(0, 0.9, 0.16), V(0, 1.1, 0.3), V(0, 1.28, 0.26), V(0, 1.42, 0.16), V(0, 1.52, 0.14)], t => 0.15 - 0.05 * t, [C.gold2, C.body, C.body, C.body], { part: 'belly', segs: 22, rad: 12, glow });
    body.add(n.m);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 28), basic(C.gold)); collar.position.set(0, 1.0, 0.25); collar.rotation.x = Math.PI / 2 - 0.55; body.add(collar);
    return n;
  }
  /* almond eyes with a gold liner flicking back, a small blush, a hooked gold beak whose lower half is the jaw */
  function phoenixFace(K, fx, head, o) {
    const { THREE, basic, part, INK, shade, V } = K, eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      /* round: the baby's big round eyes; otherwise almond eyes with a gold liner */
      const e = new THREE.Group(); e.position.set(o.ep[0] * s, o.ep[1], o.ep[2]); e.rotation.y = (o.round ? 0.32 : 0.5) * s; e.rotation.z = o.round ? 0 : -0.18 * s;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07 * z, 16, 12), basic(INK)); ball.scale.set(o.round ? 1.05 : 1.3, o.round ? 1.2 : 0.82, 0.5); e.add(ball);
      const iris = new THREE.Mesh(new THREE.TorusGeometry(0.046 * z, 0.01 * z, 6, 20), basic(o.iris)); iris.scale.set(o.round ? 1.05 : 1.25, o.round ? 1.2 : 0.8, 1); iris.position.set(0, -0.004 * z, 0.032 * z); e.add(iris);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.02 * z, 10, 8), basic(0xffffff)); hl.position.set(0.024 * z, 0.022 * z, 0.038 * z); e.add(hl);
      if (!o.round) { const liner = tube(K, fx, [V(0.07 * z, 0.01 * z, 0.02 * z), V(0.12 * z, 0.035 * z, 0), V(0.16 * z, 0.07 * z, -0.03 * z)], t => (0.014 - 0.01 * t) * z, [INK, C.gold2, C.gold], { segs: 8, rad: 6, ow: 0.004 });
      e.add(liner.m); }
      head.add(e); eyes.push(e);
      const b = new THREE.Mesh(new THREE.SphereGeometry(o.br, 12, 8), basic(C.blush, { transparent: true, opacity: 0.45 }));
      b.scale.set(1, 0.5, 0.3); b.position.set(o.blush[0] * s, o.blush[1], o.blush[2]); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    const k = o.bk, beak = new THREE.Group(); beak.position.set(0, o.bp[1], o.bp[2]); head.add(beak);
    /* upper beak: a long cone bent down at the tip into a hook */
    const up = part(new THREE.ConeGeometry(0.06 * k, 0.24 * k, 14), C.beak, { part: 'head', ow: 1.12 });
    { const p = up.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) / (0.24 * k)) + 0.5; p.setZ(i, p.getZ(i) - 0.07 * k * t * t); } up.geometry.computeVertexNormals(); }
    up.rotation.x = Math.PI / 2 + 0.25; up.scale.set(1, 1, 0.8); up.position.set(0, 0.012 * k, 0.1 * k); beak.add(up);
    const jaw = new THREE.Group(); beak.add(jaw);
    const lo = part(new THREE.ConeGeometry(0.045 * k, 0.13 * k, 12), shade(C.beak, 0.82), { part: 'head', ow: 1.12 }); lo.rotation.x = Math.PI / 2 + 0.1; lo.scale.set(1, 1, 0.6); lo.position.set(0, -0.025 * k, 0.065 * k); jaw.add(lo);
    const mouth = new THREE.Object3D(); mouth.position.set(0, o.bp[1] - 0.04 * k, o.bp[2] + 0.17 * k); head.add(mouth);
    return { eyes, blush, jaw, mouth };
  }
  /* small head on top of the neck: slightly long skull, gold cheek plumes sweeping back, a tall gold crown */
  function headOn(K, fx, body, o) {
    const { THREE, part, V } = K;
    const head = new THREE.Group(); head.position.set(0, 1.56, 0.14); head.scale.setScalar(o.scale || 1); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.25, 28, 20), C.body, { part: 'head', mat: o.glow ? { emissive: new THREE.Color(0xff5a4a), emissiveIntensity: o.glow } : undefined });
    skull.scale.set(0.92, 0.94, 1.1); skull.position.set(0, 0.06, 0.02); head.add(skull);
    const mask = part(new THREE.SphereGeometry(0.2, 20, 14), C.gold, { part: 'head', outline: false }); mask.scale.set(0.8, 0.45, 0.55); mask.position.set(0, -0.01, 0.16); head.add(mask);
    const face = phoenixFace(K, fx, head, { eye: o.eye || 1, ep: [0.115, 0.1, 0.2], iris: o.iris, blush: [0.17, 0.0, 0.17], br: 0.05, bp: [0, 0.02, 0.24], bk: 1 });
    for (const s of [-1, 1]) {
      const c = feather(K, fx, head, { at: V(0.19 * s, 0.0, -0.02), dir: V(0.55 * s, 0.05, -0.85), face: V(s, 0.3, 0), L: 0.26, W: 0.09, flat: 0.3, lean: 0.06, stops: [C.gold, C.gold2, C.body], part: 'head', ow: 1.12, glow: o.glow });
      fx.sway.push({ o: c.h, ax: 0.05, ay: 0.04, az: 0, sp: 2.6, ph: s });
    }
    const crest = new THREE.Group(); crest.position.set(0, 0.27, -0.05); head.add(crest);
    crownOn(K, fx, crest, o.crown);
    const top = new THREE.Object3D(); top.position.set(0, 0.78, 0); head.add(top);
    return Object.assign({ head, crest, top }, face);
  }
  /* thin gold legs with three forward toes and one back */
  function legsOn(K, body, o) {
    const { THREE, part } = K;
    for (const s of [-1, 1]) {
      const leg = part(new THREE.CylinderGeometry(0.03, 0.026, o.h, 10), C.feet, { ow: 1.25 }); leg.position.set(o.x * s, o.h / 2 + 0.02, o.z); leg.rotation.x = o.tilt || 0; body.add(leg);
      for (const a of [-0.45, 0, 0.45, Math.PI]) {
        const toe = part(new THREE.CylinderGeometry(0.022, 0.014, a === Math.PI ? 0.08 : 0.14, 8), C.feet, { ow: 1.2 });
        const L = a === Math.PI ? 0.08 : 0.14; toe.rotation.set(Math.PI / 2, 0, 0); toe.position.set(o.x * s + Math.sin(a) * L / 2, 0.02, o.z + Math.cos(a) * L / 2);
        toe.rotation.y = a; body.add(toe);
      }
    }
  }
  /* folded wing: a crimson shoulder cap and long layered flight feathers lying back along the body, tipped gold */
  function foldedWings(K, fx, body, o) {
    const { THREE, part, V } = K, wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.27 * s, 0.98, 0.05); w.userData.s = s; body.add(w);
      const cap = part(fx.ball, C.body, { part: 'wing' }); cap.scale.set(0.1, 0.15, 0.22); cap.position.set(0.03 * s, -0.03, -0.02); w.add(cap);
      for (let j = 0; j < 5; j++) {
        feather(K, fx, w, { at: V((0.06 - j * 0.008) * s, -0.04 - j * 0.03, 0.02 - j * 0.05), dir: V(0.12 * s, -0.42 - j * 0.07, -1), face: V(s, 0.2, 0), L: 0.72 - j * 0.06, W: 0.19, flat: 0.22, lean: -0.05 * s, stops: [C.body, C.deep, C.gold], part: 'wing', glow: o.glow });
      }
      wings.push(w);
    }
    return wings;
  }
  /* two thin flame streamers rising from the tail base and curling over at the top */
  function streamers(K, fx, tail, o) {
    const { V } = K;
    for (const s of [-1, 1]) {
      const st = tube(K, fx, [V(0, 0, 0), V(0.16 * s, 0.12, -0.32), V(0.34 * s, 0.42, -0.5), V(0.42 * s, 0.76, -0.44), V(0.34 * s, 0.92, -0.3), V(0.24 * s, 0.86, -0.24)],
        t => 0.035 * (1 - 0.7 * t), [C.body, C.gold2, C.gold, C.pale], { part: 'tail', segs: 26, rad: 7, glow: o.glow });
      tail.add(st.m); fx.sway.push({ o: st.m, ax: 0.04, ay: 0.06, az: 0.05, sp: 1.6, ph: s * 1.3 });
      const tip = new K.THREE.Mesh(fx.bead, K.basic(C.glow)); tip.scale.setScalar(0.035); tip.position.copy(st.curve.getPointAt(1)); st.m.add(tip);
      fx.pulse.push({ o: tip, base: tip.scale.clone(), amp: 0.3, sp: 3.5, ph: s });
    }
  }

  /* ---------- 幼崽: a little flame-shaped chick — its head rises into a curled, flickering flame tip; a gold flame mark on
     the chest instead of a round belly, flame-tongue wings, short gold legs and two ember tail curls ---------- */
  function buildBaby(K) {
    const { THREE, part, basic, mix, V } = K, fx = makeFx(K);
    const soft = mix(C.body, 0xffffff, 0.12);
    const g = new THREE.Group(); g.scale.setScalar(0.82);
    const body = new THREE.Group(); g.add(body);
    const lower = part(paint(K, new THREE.SphereGeometry(0.5, 28, 20), [C.deep, C.body, soft], (i, p) => p.getY(i) / 1 + 0.5), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    lower.scale.set(1, 0.84, 0.94); lower.position.y = 0.5; body.add(lower);
    feather(K, fx, body, { at: V(0, 0.26, 0.4), dir: V(0, 1, 0.35), face: V(0, -0.35, 1), L: 0.46, W: 0.32, flat: 0.12, stops: [C.gold2, C.gold, C.pale], part: 'belly', ow: 1.06 });
    legsOn(K, body, { h: 0.1, x: 0.17, z: 0.1 });
    /* head: round below, rising into a pointed flame that curls back; its tip is a real flickering flame */
    const head = new THREE.Group(); head.position.set(0, 0.84, 0.04); body.add(head);
    const prof = [[0.001, -0.36], [0.24, -0.33], [0.37, -0.2], [0.41, -0.02], [0.37, 0.15], [0.28, 0.3], [0.17, 0.44], [0.08, 0.56], [0.001, 0.66]].map(q => new THREE.Vector2(q[0], q[1]));
    const hg = new THREE.LatheGeometry(prof, 30), hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) { const y = hp.getY(i), k = Math.max(0, y - 0.05); hp.setZ(i, hp.getZ(i) - 0.55 * k * k); }
    hg.computeVertexNormals();
    const skull = part(paint(K, hg, [soft, soft, C.body, 0xff8a4c, C.gold], (i, p) => (p.getY(i) + 0.36) / 1.02), 0xffffff, { part: 'head', mat: { vertexColors: true } }); head.add(skull);
    const tipAt = V(0, 0.66, -0.55 * 0.61 * 0.61);
    const fl = flame(K, fx, 0.07, 0.2, { sway: 0.14 }); fl.position.copy(tipAt); fl.rotation.x = -0.7; head.add(fl);
    mote(K, fx, head, { x: tipAt.x, y: tipAt.y + 0.1, z: tipAt.z, rise: 0.35, size: 0.022, sp: 0.6 });
    const { eyes, blush, jaw, mouth } = phoenixFace(K, fx, head, { round: true, eye: 1.5, ep: [0.16, 0.0, 0.33], iris: C.iris, blush: [0.25, -0.12, 0.28], br: 0.08, bp: [0, -0.1, 0.36], bk: 0.8 });
    const crest = new THREE.Group(); crest.position.copy(tipAt); head.add(crest);
    /* flame-tongue wings, pointing up and out */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.44 * s, 0.56, 0.0); w.userData.s = s; body.add(w);
      feather(K, fx, w, { dir: V(0.75 * s, 0.6, -0.2), face: V(0, 0, 1), L: 0.36, W: 0.22, flat: 0.32, lean: 0.1 * s, stops: [C.body, 0xff8a4c, C.gold], part: 'wing', ow: 1.12, flick: 0.05 });
      wings.push(w);
    }
    /* two ember curls for a tail */
    const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.42); body.add(tail);
    for (const s of [-1, 1]) {
      const c = tube(K, fx, [V(0, 0, 0), V(0.08 * s, 0.06, -0.18), V(0.16 * s, 0.22, -0.26), V(0.16 * s, 0.34, -0.18), V(0.1 * s, 0.32, -0.1)], t => 0.05 * (1 - 0.6 * t), [C.body, C.gold, C.pale], { part: 'tail', segs: 18, rad: 7 });
      tail.add(c.m);
      const tip = new THREE.Mesh(fx.bead, basic(C.glow)); tip.scale.setScalar(0.03); tip.position.copy(c.curve.getPointAt(1)); tail.add(tip);
      fx.pulse.push({ o: tip, base: tip.scale.clone(), amp: 0.3, sp: 4, ph: s });
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.95, -0.2); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.05, 0.1, 0.05); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.3, update: animate(fx) };
  }

  /* ---------- 成年: standing tall on thin gold legs — slim leaning body, S-neck, small crowned head, wings folded back,
     two flame streamers rising and three long eye-spotted train feathers sweeping back along the ground ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, 0); neckOn(K, fx, body, 0);
    legsOn(K, body, { h: 0.5, x: 0.12, z: 0.0 });
    const { head, crest, top, eyes, blush, jaw, mouth } = headOn(K, fx, body, { iris: C.iris, crown: { n: 3, h: 0.32, spread: 0.12, r: 0.02, L: 0.2, W: 0.12 } });
    const wings = foldedWings(K, fx, body, { glow: 0 });
    const tail = new THREE.Group(); tail.position.set(0, 0.66, -0.5); body.add(tail);
    for (let i = 0; i < 3; i++) {
      const k = i - 1;
      const rb = ribbonOn(K, fx, tail, [V(0, 0, 0), V(k * 0.08, -0.12, -0.32), V(k * 0.18, -0.36, -0.68), V(k * 0.26, -0.54, -0.98), V(k * 0.32, -0.56, -1.16), V(k * 0.36, -0.46, -1.26)],
        { face: V(0, 1, 0.15), wf: t => 0.03 + 0.12 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.4)), 0.8), th: 0.014, twist: k * 0.2, eyeU: 0.82 });
      fx.sway.push({ o: rb.grp, ax: 0.02, ay: 0.05, az: 0.02, sp: 1.2, ph: i * 1.7 });
    }
    streamers(K, fx, tail, { glow: 0 });
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.25, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);
    return { g, body, centerY: 0.9, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1, bouncy: 0.8, update: animate(fx) };
  }

  /* ---------- 化形: rising from the platform in a sun-wheel; the slim body and S-neck glow, wings spread into a fan of
     flame-feathers, legs tucked, and five long train feathers stream down and back ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.84);
    const body = new THREE.Group(); g.add(body);
    torsoOn(K, fx, body, 0.12); neckOn(K, fx, body, 0.1);
    for (const s of [-1, 1]) { const ft = part(new THREE.CylinderGeometry(0.028, 0.02, 0.26, 8), C.feet, { ow: 1.2 }); ft.position.set(0.1 * s, 0.48, -0.2); ft.rotation.x = 1.1; body.add(ft); }
    const { head, crest, top, eyes, blush, jaw, mouth } = headOn(K, fx, body, { glow: 0.06, iris: 0xffd84a, crown: { n: 5, h: 0.42, spread: 0.11, r: 0.022, L: 0.24, W: 0.13, glow: 0.2 } });
    feather(K, fx, head, { at: V(0, 0.2, 0.2), dir: V(0, 0.75, -0.66), face: V(0, 0.66, 0.75), L: 0.1, W: 0.05, flat: 0.25, stops: [C.gold, C.glow], basic: true });
    const wings = [];
    const fan = [[1.05, 0.95], [0.7, 1.05], [0.35, 1.0], [0.0, 0.88], [-0.35, 0.72]];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.28 * s, 1.0, -0.02); w.userData.s = s; body.add(w);
      const arm = part(fx.ball, C.body, { part: 'wing' }); arm.scale.set(0.24, 0.12, 0.1); arm.position.set(0.15 * s, 0.02, 0); arm.rotation.z = 0.3 * s; w.add(arm);
      fan.forEach(([a, L], j) => feather(K, fx, w, {
        at: V(0.28 * s, 0.04, -0.02 - j * 0.02), dir: V(Math.cos(a) * s, Math.sin(a), -0.15), face: V(0, 0, 1), L, W: 0.28, flat: 0.26, lean: 0.14, twist: s < 0 ? Math.PI : 0,
        stops: [C.deep, C.body, C.gold, C.pale], part: 'wing', glow: 0.18, flick: 0.04 }));
      wings.push(w);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.5); body.add(tail);
    for (let i = 0; i < 5; i++) {
      const k = i - 2;
      const rb = ribbonOn(K, fx, tail, [V(0, 0, 0), V(k * 0.07, -0.16, -0.26), V(k * 0.17, -0.34, -0.56), V(k * 0.28, -0.4, -0.88), V(k * 0.36, -0.28, -1.1), V(k * 0.4, -0.08, -1.18)],
        { face: V(0, 1, 0.25), wf: t => 0.025 + 0.12 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5)), 0.8), th: 0.014, twist: k * 0.2, eyeU: 0.8, glow: 0.12 });
      fx.sway.push({ o: rb.grp, ax: 0.04, ay: 0.06, az: 0.04, sp: 1.3, ph: i * 1.1 });
    }
    streamers(K, fx, tail, { glow: 0.15 });
    const halo = new THREE.Group(); halo.position.set(0, 1.25, -0.65); g.add(halo);
    const discMat = basic(0xffffff, { vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    halo.add(new THREE.Mesh(paint(K, new THREE.CircleGeometry(1.05, 48), [0xfff6d6, C.glow, 0xff8a4c], (i, p) => Math.hypot(p.getX(i), p.getY(i))), discMat));
    const wheel = new THREE.Group(); halo.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.03, 8, 72), basic(C.gold)));
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.012, 6, 64), basic(C.glow, { transparent: true, opacity: 0.7 })));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, f = flame(K, fx, 0.09, 0.3, { flat: 0.5, sway: 0.1 });
      f.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0); f.rotation.z = a - Math.PI / 2; wheel.add(f);
    }
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.3;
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
    m.scale.setScalar(o.size); m.position.set(o.x || 0, o.y || 0, o.z || 0); parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.5, rise: 0.4, x: 0, y: 0, z: 0 }, o));
  }
  /* per-frame effects; heat follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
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
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* gold crown: n stalks fanning up and back, each ending in a gold teardrop feather */
  function crownOn(K, fx, crest, o) {
    const { THREE, V } = K;
    for (let i = 0; i < o.n; i++) {
      const k = i - (o.n - 1) / 2, a = Math.abs(k), w = new THREE.Group(); crest.add(w);
      const h = o.h * (1 - a * 0.22), sx = k * o.spread;
      const st = tube(K, fx, [V(0, 0, 0), V(sx * 0.3, h * 0.45, -0.03), V(sx * 0.75, h * 0.85, -0.08), V(sx, h, -0.14)], u => o.r * (1 - 0.4 * u), [C.gold2, C.gold], { part: 'head', segs: 12, rad: 6, glow: o.glow });
      w.add(st.m);
      feather(K, fx, w, { at: st.curve.getPointAt(1), dir: st.curve.getTangentAt(1), face: V(0, 0, 1), L: o.L * (1 - a * 0.15), W: o.W, flat: 0.35, stops: [C.gold, C.gold, C.body], part: 'head', ow: 1.12, glow: o.glow });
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
      baby: '火苗形的小雏凰：脑袋往上收成一簇卷向后的火苗，尖上真的在跳动；胸口一枚金色火纹，火舌小翅，短短的金腿，尾巴是两卷小火星。',
      adult: '细长金腿站得高高的凤凰：身子前倾、金色胸羽，长长的 S 形脖子顶着小脑袋，杏仁眼描金眼线、弯钩喙、金冠羽；翅膀向后收拢，两缕火焰飘带向上卷起，三条带眼斑的长尾羽沿地面向后拖开。',
      ascend: '离地浴火：身子和长脖子透出火光，五根金冠羽，翅膀张成燃烧的火焰羽扇，五条带眼斑的长尾羽向后流泻，火焰飘带卷在身后，背后一轮缓缓旋转的烈日火轮。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
