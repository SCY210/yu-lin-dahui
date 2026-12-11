/* 昆仑白泽 — 昆仑四灵·首领战第一名 (fire): the sage beast of Kunlun who knows all things. A small snow-white beast sitting up, with great
   branching antlers that darken from pale blue to deep navy at the tips, three blue cloud-swirls on its brow, big glossy eyes,
   a flame-shaped crest of white fur, wide pointed ears, a fluffy chest ruff, legs that shade to charcoal at the clawed paws and
   a plumed tail laid on the ground; ascended, blue spirit fire burns round it on a cloud, with the 白泽图 scroll unrolled beside
   it. Plain geometry + toon shading + ink outline. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    fur: 0xf5f6f9, shade: 0xdde2ea, back: 0xe8ebf1, belly: 0xffffff, muz: 0xffffff, nose: 0x23262d, mouth: 0x9a4a58, toe: 0x1e2128,
    mid: 0x9aa3b4, dark: 0x4a5263, iris: 0x6a7590, irisL: 0xd6dcea, earIn: 0xe6e9f1,
    antlerL: 0xd3ddee, antler: 0x8a9cc2, antlerD: 0x3a4766, swirl: 0x6f8fe0, fire: 0x8fb6ff, fireL: 0xe0ebff,
    scroll: 0xf6eccf, ink: 0x4a5a80, wood: 0x6b4a2a, cloud: 0xc9d6ee
  };

  /* ---------- shared 昆仑 beast kit: the same helpers sit at the top of wolf.js, panda.js, leopard.js and baize.js so each
     file loads on its own (desk.html and arena.html fetch one pets/<kind>.js at a time) ---------- */
  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* unit sphere pinched to a soft point at +y: ear tips, ruff tufts, flames, leaves */
  function leafGeo(K, ws, hs, pinch) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position, k0 = pinch == null ? 0.75 : pinch;
    for (let i = 0; i < p.count; i++) { const k = 1 - k0 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  /* flat decal disc whose rim is pushed back so it hugs a curved surface once scale.z is set */
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  function makeFx(K) {
    const { THREE } = K;
    return {
      mats: [], motes: [], bob: [], spin: [], paws: [], sway: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 18, 13), bead: new THREE.SphereGeometry(1, 10, 7),
      leaf: leafGeo(K, 12, 9), flame: leafGeo(K, 12, 10, 0.92), cone: new THREE.ConeGeometry(1, 1, 10), disc: capGeo(K, 24), dot: capGeo(K, 10),
      limb: new THREE.SphereGeometry(1, 14, 10), ring: new THREE.TorusGeometry(1, 0.32, 6, 18)
    };
  }
  const glowing = (K, fx, color, k) => { const m = { emissive: new K.THREE.Color(color), emissiveIntensity: k }; return m; };
  function track(fx, mesh, base) { fx.mats.push({ mat: mesh.material, base }); return mesh; }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(o.geo || fx.mote, K.basic(o.color, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4, rise: 0.4 }, o));
  }
  /* tapered tube along a curve, coloured along its length, with a fatter back-face copy as its ink outline */
  function tube(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 18, rad = o.rad || 9;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = Math.max(0.002, prof(t)) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals(); return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    if (o.outline !== false) { const ol = new THREE.Mesh(make(o.ow || 0.013), K.outlineMat); ol.raycast = K.noRay; m.add(ol); }
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  /* a decal laid flat on an ellipsoid at (yaw, pitch), facing out */
  function decal(K, fx, parent, E, yaw, pitch, a, b, color, o) {
    o = o || {};
    const m = new K.THREE.Mesh(o.geo || fx.disc, o.toon ? K.toon(color, o.mat) : K.basic(color, o.mat));
    const R = Math.min(E.a, E.b, E.c);
    m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R) * (o.sag == null ? 1 : o.sag)); m.position.copy(ellAt(K, E, yaw, pitch, o.d || 1.006)); faceOut(m, yaw * (o.k == null ? 0.9 : o.k), pitch);
    if (o.rz) m.rotateZ(o.rz);
    if (o.part) m.userData.part = o.part;
    parent.add(m); if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return m;
  }

  /* ---------- head: round skull, a muzzle (short pads or a long snout), big shining eyes, ears, blush and a jaw.
     o: pos, r, cy, eye (size), eyeH, eyeYaw, eyePitch, snout (0 = cat pads, 1 = wolf snout), ear {kind, k, back, front, inner, yaw, pitch, tilt},
     patch (panda eye patches), iris, slant, muz, blushR, tilt, mat ---------- */
  function headOn(K, fx, body, C, o) {
    const { THREE, part, basic, INK, V } = K, mat = o.mat || {};
    const outer = new THREE.Group(); outer.position.copy(o.pos); body.add(outer);
    const head = new THREE.Group(); head.rotation.set(o.tiltX || 0, o.tiltY || 0, o.tiltZ || 0); outer.add(head);
    const R = o.r, E = { a: R * (o.wide || 1.04), b: R * (o.tall || 0.95), c: R * 0.95, x: 0, y: o.cy, z: 0 };
    if (!fx.skull || fx.skullKey !== C.fur) {
      fx.skullKey = C.fur;
      fx.skull = paint(K, new THREE.SphereGeometry(1, 36, 26), [C.shade, C.fur, C.fur, C.muz], (i, p) => (0.9 - p.getY(i)) / 1.8 + p.getZ(i) * 0.12);
    }
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    if (mat.emissive) track(fx, skull, mat.emissiveIntensity);
    /* eye patches (熊猫): dark teardrops tilted down and out, under the eyes */
    const eyeYaw = o.eyeYaw || 0.36, eyePitch = o.eyePitch == null ? 0.0 : o.eyePitch, z = o.eye;
    if (o.patch) for (const s of [-1, 1]) decal(K, fx, head, E, eyeYaw * s * 1.02, eyePitch - 0.06, 0.13 * z, 0.165 * z, o.patch, { toon: true, rz: s * 0.55, d: 1.02, sag: 0.25, part: 'head' });
    const eyes = [], blush = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(ellAt(K, E, eyeYaw * s, eyePitch, o.patch ? 1.045 : 1.012)); faceOut(e, eyeYaw * s * 0.85, eyePitch); e.rotation.z = -0.1 * s * (o.slant || 1); head.add(e); eyes.push(e);
      const dec = (geo, c, a, b, zz, x, y) => { const m = new THREE.Mesh(geo, basic(c)); m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m); return m; };
      const h = o.eyeH || 1;
      if (o.eyeRim) dec(fx.disc, o.eyeRim, 0.1 * z, 0.11 * z * h, -0.003);
      dec(fx.disc, INK, 0.08 * z, 0.09 * z * h, 0);
      dec(fx.disc, o.iris || C.iris, 0.066 * z, 0.076 * z * h, 0.003, 0, -0.004 * z);
      dec(fx.disc, o.irisL || C.irisL, 0.05 * z, 0.04 * z * h, 0.005, 0, -0.026 * z * h);
      dec(fx.disc, INK, o.slit ? 0.018 * z : 0.036 * z, 0.05 * z * h, 0.007, 0, 0.002 * z);
      dec(fx.dot, 0xffffff, 0.024 * z, 0.026 * z, 0.01, 0.022 * z * s, 0.03 * z * h);
      dec(fx.dot, 0xffffff, 0.011 * z, 0.011 * z, 0.01, -0.022 * z * s, -0.03 * z * h);
      if (o.lash) { const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.07 * z, 0.06 * z * h, 0.004), V(0, 0.094 * z * h, 0.004), V(0.075 * z * s, 0.075 * z * h, 0.004), V(0.105 * z * s, 0.1 * z * h, 0.004)].map(v => { v.x *= s === 1 ? 1 : 1; return v; })), 10, 0.009 * z, 4), basic(INK)); e.add(l); }
      const b = new THREE.Mesh(fx.bead, basic(0xff8aa0, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(ellAt(K, E, (eyeYaw + 0.36) * s, eyePitch - 0.3, 0.99)); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    /* muzzle */
    const m = o.muz, M = ellAt(K, E, 0, -0.34, 0.86), sn = o.snout || 0;
    let noseAt, mouthAt;
    if (sn > 0) {
      /* a tapering snout: white below, fur above, a black nose at its tip */
      const L = m * (1.1 + sn * 0.75);
      const top = part(fx.ball, C.muzTop || C.fur, { part: 'head', ow: 1.06, mat }); top.scale.set(m * 1.0, m * 0.74, L * 0.66); top.position.set(0, M.y + m * 0.2, M.z + L * 0.3); top.rotation.x = 0.16; head.add(top);
      const low = part(fx.ball, C.muz, { part: 'head', ow: 1.06, mat }); low.scale.set(m * 0.9, m * 0.58, L * 0.6); low.position.set(0, M.y - m * 0.12, M.z + L * 0.3); low.rotation.x = 0.1; head.add(low);
      noseAt = V(0, M.y + m * 0.42, M.z + L * 0.9); mouthAt = V(0, M.y - m * 0.3, M.z + L * 0.78);
      const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.1 }); nose.scale.set(m * 0.42, m * 0.28, m * 0.28); nose.position.copy(noseAt); head.add(nose);
      const gl = new THREE.Mesh(fx.bead, basic(0xffffff)); gl.scale.set(m * 0.09, m * 0.05, m * 0.05); gl.position.copy(noseAt).add(V(m * 0.1, m * 0.1, m * 0.16)); head.add(gl);
    } else {
      for (const s of [-1, 1]) {
        const pad = part(fx.ball, C.muz, { part: 'head', ow: 1.07, mat }); pad.scale.set(m * 0.62, m * 0.5, m * 0.55); pad.position.set(s * m * 0.5, M.y, M.z + m * 0.3); head.add(pad);
        if (o.whiskers) for (let i = 0; i < 3; i++) {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, m * 2.1, 4), basic(o.whiskers)); w.rotation.z = s * (Math.PI / 2 + (i - 1) * 0.22); w.rotation.y = -s * 0.35;
          w.position.set(s * m * 1.45, M.y + m * (0.06 - i * 0.12), M.z + m * 0.27); head.add(w);
        }
      }
      noseAt = V(0, M.y + m * 0.38, M.z + m * 0.72); mouthAt = V(0, M.y - m * 0.3, M.z + m * 0.8);
      const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.12 }); nose.scale.set(m * 0.36, m * 0.24, m * 0.22); nose.position.copy(noseAt); nose.rotation.x = 0.3; head.add(nose);
      const gl = new THREE.Mesh(fx.bead, basic(0xffffff)); gl.scale.set(m * 0.09, m * 0.05, m * 0.05); gl.position.set(m * 0.1, noseAt.y + m * 0.07, noseAt.z + m * 0.15); head.add(gl);
    }
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(m * 0.4, m * 0.25, m * 0.4); inside.position.set(0, mouthAt.y - m * 0.05, mouthAt.z - m * 0.55); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.set(0, mouthAt.y + m * 0.05, mouthAt.z - m * 0.75); head.add(jaw);
    const chin = part(fx.ball, C.muz, { part: 'head', ow: 1.08, mat }); chin.scale.set(m * 0.48, m * 0.24, m * (0.45 + sn * 0.35)); chin.position.set(0, -m * 0.12, m * (0.42 + sn * 0.3)); jaw.add(chin);
    if (o.gape) {
      /* the mouth held open: the chin dropped and tipped down, a dark mouth and a pink tongue between */
      chin.position.y -= m * 0.3 * o.gape; chin.rotation.x = 0.35 * o.gape;
      const hole = new THREE.Mesh(fx.ball, basic(C.mouthIn || 0x3a1a20)); hole.scale.set(m * 0.42, m * 0.22 * o.gape + m * 0.08, m * 0.3); hole.position.set(0, mouthAt.y - m * 0.18 * o.gape, mouthAt.z - m * 0.2); head.add(hole);
      const tongue = new THREE.Mesh(fx.ball, K.toon(C.tongue || 0xf07a8a)); tongue.scale.set(m * 0.3, m * 0.09, m * 0.3); tongue.position.set(0, -m * 0.12 - m * 0.2 * o.gape, m * 0.4); jaw.add(tongue);
    }
    const mouth = new THREE.Object3D(); mouth.position.copy(mouthAt); head.add(mouth);
    if (o.fangs) for (const s of [-1, 1]) { const f = part(fx.cone, 0xffffff, { part: 'head', ow: 1.18 }); f.scale.set(m * 0.08, m * (o.gape ? 0.3 : 0.2), m * 0.07); f.rotation.x = Math.PI - 0.15; f.position.set(s * m * 0.26, mouthAt.y - m * 0.08, mouthAt.z - m * 0.06); head.add(f); }
    /* ears: o.ear.kind 'point' (wolf, a tall leaf), 'round' (panda, leopard) */
    const wings = [], ear = o.ear;
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.copy(ellAt(K, E, (ear.yaw || 0.62) * s, ear.pitch || 0.72, 0.9)); w.userData.s = s; head.add(w);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(ear.lean || -0.1, s * (ear.turn == null ? 0.35 : ear.turn), -s * (ear.tilt == null ? 0.3 : ear.tilt)); w.add(eb);
      const k = ear.k;
      if (ear.kind === 'point') {
        const back = part(fx.leaf, ear.back, { part: 'wing', ow: 1.08, mat }); back.scale.set(k * 0.62, k * 1.25, k * 0.34); back.position.y = k * 0.85; eb.add(back);
        const inner = new THREE.Mesh(fx.leaf, K.toon(ear.inner)); inner.scale.set(k * 0.4, k * 0.92, k * 0.2); inner.position.set(0, k * 0.72, k * 0.17); eb.add(inner);
        if (ear.tuft) { const t = part(fx.leaf, ear.tuft, { part: 'wing', ow: 1.1, mat }); t.scale.set(k * 0.28, k * 0.5, k * 0.18); t.position.set(0, k * 0.4, k * 0.26); eb.add(t); }
      } else {
        const back = part(fx.ball, ear.back, { part: 'wing', ow: 1.1, mat }); back.scale.set(k, k * 0.9, k * 0.44); back.position.y = k * 0.55; eb.add(back);
        if (ear.inner) { const inner = new THREE.Mesh(fx.ball, K.toon(ear.inner)); inner.scale.set(k * 0.56, k * 0.5, k * 0.2); inner.position.set(0, k * 0.5, k * 0.3); eb.add(inner); }
        if (ear.spot) { const spot = new THREE.Mesh(fx.ball, K.toon(ear.spot)); spot.scale.set(k * 0.3, k * 0.26, k * 0.1); spot.position.set(0, k * 0.62, -k * 0.4); eb.add(spot); }
      }
      wings.push(w);
    }
    const crest = new THREE.Group(); crest.position.copy(ellAt(K, E, 0, 1.0, 0.98)); head.add(crest);
    const brow = new THREE.Group(); brow.position.copy(ellAt(K, E, 0, 0.42, 1.0)); faceOut(brow, 0, 0.42); head.add(brow);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head: outer, inner: head, E, eyes, blush, jaw, mouth, wings, crest, brow, top, noseAt };
  }

  /* torso ellipsoid painted from back colour to belly colour, plus a chest rising to the neck */
  function torsoOn(K, fx, body, C, o) {
    const { THREE, part } = K;
    if (!fx.torso || fx.torsoKey !== C.back + ':' + C.belly) {
      fx.torsoKey = C.back + ':' + C.belly;
      fx.torso = paint(K, new THREE.SphereGeometry(1, 36, 26), [C.back, C.fur, C.belly, C.belly], (i, p) => (0.85 - p.getY(i)) / 1.6);
    }
    const E = o.E, frame = new THREE.Group(); frame.position.set(0, o.y, o.z || 0); frame.rotation.x = o.tilt || 0; body.add(frame);
    const tm = Object.assign({ vertexColors: true }, o.mat || {});
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    if (o.mat && o.mat.emissive) track(fx, torso, o.mat.emissiveIntensity);
    if (o.chest) { const ch = o.chestColor != null ? part(fx.ball, o.chestColor, { part: 'belly', mat: o.mat }) : part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); ch.scale.set(o.chest[0], o.chest[1], o.chest[2]); ch.position.set(0, o.y + o.chest[3], o.chest[4]); ch.rotation.x = 0.5; body.add(ch); if (o.mat && o.mat.emissive) track(fx, ch, o.mat.emissiveIntensity); }
    return { frame, E: Object.assign({ x: 0, y: 0, z: 0 }, E) };
  }
  /* a leg from shoulder S through knee Kn to the paw at Pw */
  function legOn(K, fx, body, S, Kn, Pw, o) {
    const { THREE, part, V } = K, up = V(0, 1, 0), mat = o.mat;
    [[S, Kn, o.tr, o.upper], [Kn, Pw, o.sr, o.lower]].forEach(([a, b, r, c]) => {
      const d = b.clone().sub(a), L = d.length(), m = part(fx.limb, c, { part: 'belly', mat, ow: 1.09 });
      m.scale.set(r, L * 0.5 + r * 0.6, r * 1.05); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); body.add(m);
      if (mat && mat.emissive) track(fx, m, mat.emissiveIntensity);
    });
    const foot = new THREE.Group(); foot.position.copy(Pw); body.add(foot);
    const p = o.paw;
    if (o.hoof) {
      const h = part(new THREE.CylinderGeometry(p * 0.7, p * 0.9, p * 0.9, 14), o.hoof, { part: 'belly', ow: 1.1 }); h.position.set(0, -p * 0.1, p * 0.1); foot.add(h);
    } else {
      const paw = part(fx.ball, o.pawColor, { part: 'belly', ow: 1.1, mat }); paw.scale.set(p, p * 0.72, p * 1.15); paw.position.set(0, 0, p * 0.25); foot.add(paw);
      for (let i = -1; i <= 1; i++) { const toe = new THREE.Mesh(fx.bead, K.basic(o.toe || K.INK)); toe.scale.set(p * 0.05, p * 0.3, p * 0.05); toe.position.set(i * p * 0.36, p * 0.05, p * 1.33); toe.rotation.x = 0.2; foot.add(toe); }
    }
    return foot;
  }
  /* four legs; the front-right one sits in its own group so it can lift now and then */
  function legsOn(K, fx, body, list, o) {
    const { THREE, V } = K; let handFoot = null;
    list.forEach(([S, Kn, Pw], i) => {
      let par = body, s0 = S;
      if (i === 0) { par = new THREE.Group(); par.position.copy(S); body.add(par); fx.paws.push({ o: par, s: 1, ph: 1.7, every: o.every || 6.5, lift: 1.0 }); s0 = V(0, 0, 0); Kn = Kn.clone().sub(S); Pw = Pw.clone().sub(S); }
      const f = legOn(K, fx, par, s0, Kn, Pw, Object.assign({}, o, { tr: i >= 2 ? o.hr || o.tr : o.tr }));
      if (i === 0) handFoot = f;
    });
    return handFoot;
  }
  function tailOn(K, fx, body, at, pts, prof, stops, o) {
    const { THREE } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    const tt = tube(K, fx, pts, prof, stops, Object.assign({ part: 'tail', segs: 24, rad: 10 }, o || {}));
    tail.add(tt.m);
    return { tail, end: tt.curve.getPointAt(1), tan: tt.curve.getTangentAt(1), curve: tt.curve };
  }
  /* a soft cloud of puffs; bobs gently */
  function cloudOn(K, fx, parent, pos, k, puffs, c1, c2, glow) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    const geo = K.vgrad(new THREE.SphereGeometry(1, 16, 12), c1, c2, -0.7, 0.6);
    const mat = { vertexColors: true, emissive: new THREE.Color(glow || c2), emissiveIntensity: 0.12 };
    puffs.forEach(([x, y, z, r]) => { const b = part(geo, 0xffffff, { mat }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); grp.add(b); track(fx, b, 0.12); });
    fx.bob.push({ o: grp, y: pos.y, amp: 0.02, sp: 2, ph: 0.4 });
    K.fx(grp);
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
      for (const c of fx.spin) c.o.rotation[c.axis || 'z'] = now * c.sp + (c.ph || 0);
      for (const c of fx.sway) c.o.rotation[c.axis || 'z'] = c.base + Math.sin(now * c.sp + c.ph) * c.amp;
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      /* now and then a front paw lifts, then goes back down */
      for (const p of fx.paws) {
        const t = (now + p.ph) % p.every, k = s.sleep || t > 1.1 ? 0 : Math.sin(Math.PI * t / 1.1);
        p.o.rotation.x = -k * (p.lift + 0.22 * Math.sin(t * 13)); p.o.rotation.z = p.s * k * 0.12;
      }
      if (extra) extra(now, dt, s, H);
    };
  }
  /* the hand (fruit and racket hold point) on the lifted front paw */
  function handOn(K, foot, k) { const h = new K.THREE.Object3D(); h.position.set(0, 0.04, 0.1); h.rotation.set(0.2, 0, -0.55); h.scale.setScalar(k || 1); foot.add(h); return h; }
  /* standard baby / adult leg layouts, scaled from the tiger's */
  const babyLegs = (V, y, w, d) => [[d, 0.16], [-d, 0.16], [d * 1.1, -0.3], [-d * 1.1, -0.3]].map(([x, z]) => { const at = V(x, y, z); return [at, at.clone().add(V(x * 0.1, -0.16, 0.01)), at.clone().add(V(x * 0.15, -0.27 * w, 0.02))]; });
  const adultLegs = (V, lift) => [
    [V(0.19, 0.47 + lift, 0.28), V(0.21, 0.26 + lift * 0.6, 0.34), V(0.21, 0.08 + lift * 0.2, 0.38)],
    [V(-0.19, 0.47 + lift, 0.28), V(-0.22, 0.26 + lift * 0.6, 0.36), V(-0.23, 0.08 + lift * 0.2, 0.4)],
    [V(0.21, 0.53 + lift, -0.44), V(0.24, 0.29 + lift * 0.6, -0.36), V(0.24, 0.08 + lift * 0.2, -0.48)],
    [V(-0.21, 0.53 + lift, -0.44), V(-0.24, 0.29 + lift * 0.6, -0.42), V(-0.24, 0.08 + lift * 0.2, -0.38)]
  ];
  /* a ring halo behind the pet, flagged as effect so cameras frame the body */
  function haloOn(K, fx, g, pos, r, color) {
    const { THREE } = K, halo = new THREE.Group(); halo.position.copy(pos); g.add(halo); K.fx(halo);
    const mat = K.basic(color, { transparent: true, opacity: 0.85 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 60), mat));
    return { halo, mat };
  }

  /* a limb segment shading from white at the top to charcoal at the bottom (the legs darken towards the paws) */
  function shadedLimb(K, fx, body, a, b, r, from, to, mat) {
    const { THREE, part, V } = K, key = from + ':' + to;
    fx.limbs = fx.limbs || {};
    if (!fx.limbs[key]) fx.limbs[key] = paint(K, new THREE.SphereGeometry(1, 14, 10), [to, from, from], (i, p) => (p.getY(i) + 1) / 2);
    const d = b.clone().sub(a), L = d.length(), m = part(fx.limbs[key], 0xffffff, { part: 'belly', ow: 1.08, mat: Object.assign({ vertexColors: true }, mat || {}) });
    m.scale.set(r, L * 0.5 + r * 0.6, r * 1.05); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); body.add(m);
    if (mat && mat.emissive) track(fx, m, mat.emissiveIntensity);
    return m;
  }
  /* a dark paw with four little claws */
  function clawPaw(K, fx, parent, at, p, mat) {
    const { THREE, part } = K, foot = new THREE.Group(); foot.position.copy(at); parent.add(foot);
    const paw = part(fx.ball, C.dark, { part: 'belly', ow: 1.1, mat }); paw.scale.set(p, p * 0.7, p * 1.1); paw.position.set(0, 0, p * 0.25); foot.add(paw);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(fx.cone, K.toon(C.toe)); c.scale.set(p * 0.09, p * 0.3, p * 0.09); c.rotation.x = Math.PI / 2 + 0.5; c.position.set((i - 1.5) * p * 0.36, -p * 0.32, p * 1.25); foot.add(c); }
    return foot;
  }
  /* the white beast sitting up: body tilted up on its haunches, straight front legs, haunches shading grey, hind paws to the
     front at the sides. k scales it; y lifts it (on a cloud). */
  function sitBody(K, fx, body, o) {
    const { THREE, part, V } = K, k = o.k, y = o.y || 0, mat = o.mat;
    const B = torsoOn(K, fx, body, C, { E: { a: 0.29 * k, b: 0.27 * k, c: 0.36 * k }, y: y + 0.38 * k, z: -0.06 * k, tilt: -0.9, mat });
    let hand = null;
    [1, -1].forEach(s => {
      const S = V(s * 0.13 * k, y + 0.52 * k, 0.12 * k), Kn = V(s * 0.14 * k, y + 0.28 * k, 0.18 * k), P = V(s * 0.14 * k, y + 0.06 * k, 0.22 * k);
      const grp = new THREE.Group(); grp.position.copy(S); body.add(grp);
      shadedLimb(K, fx, grp, V(0, 0, 0), Kn.clone().sub(S), 0.085 * k, C.fur, C.shade, mat);
      shadedLimb(K, fx, grp, Kn.clone().sub(S), P.clone().sub(S), 0.07 * k, C.shade, C.dark, mat);
      const f = clawPaw(K, fx, grp, P.clone().sub(S), 0.085 * k, mat);
      if (s === 1) { hand = f; fx.paws.push({ o: grp, s: 1, ph: 1.2, every: 7, lift: 0.9 }); }
    });
    for (const s of [-1, 1]) {
      const th = shadedLimb(K, fx, body, V(s * 0.24 * k, y + 0.32 * k, -0.2 * k), V(s * 0.26 * k, y + 0.1 * k, -0.02 * k), 0.15 * k, C.fur, C.mid, mat);
      th.scale.z *= 1.4;
      clawPaw(K, fx, body, V(s * 0.27 * k, y + 0.05 * k, 0.1 * k), 0.09 * k, mat);
    }
    return { B, hand };
  }
  /* the chest ruff: soft flame-shaped tufts hanging from the throat over the chest */
  function ruffOn(K, fx, body, at, k, mat) {
    const { part } = K;
    if (!fx.tuft) fx.tuft = leafGeo(K, 14, 10, 0.62);
    [[0, 1, 7, 0.17, true], [-0.13, 0.9, 5, 0.12, true], [-0.24, 0.75, 3, 0.07, true]].forEach(([dy, sz0, n, w, ol]) => {
      for (let i = 0; i < n; i++) {
        const a = -1.5 + i * 3 / (n - 1), sz = sz0 * (0.8 + 0.25 * Math.cos(a)), t = part(fx.tuft, i % 2 ? C.fur : C.belly, { part: 'belly', outline: ol, ow: 1.05, mat });
        t.scale.set(0.08 * k * sz, 0.17 * k * sz, 0.06 * k);
        t.position.set(at.x + Math.sin(a) * w * k, at.y + dy * k - (1 - Math.cos(a)) * 0.03 * k, at.z + 0.04 * k + Math.cos(a) * w * 0.5 * k);
        t.rotation.order = 'YXZ'; t.rotation.set(Math.PI - 0.25, a * 0.8, Math.sin(a) * 0.3); body.add(t);
        if (mat && mat.emissive) track(fx, t, mat.emissiveIntensity);
      }
    });
  }
  /* a branching antler: a main beam curving up, back and out, with tines; pale at the root, navy at the tips */
  function antlerOn(K, fx, parent, s, k, mat, tines) {
    const { V } = K, stops = [C.antlerL, C.antler, C.antler, C.antlerD, C.antlerD];
    const beam = [V(0, 0, 0), V(s * 0.08, 0.16, -0.02), V(s * 0.24, 0.34, -0.08), V(s * 0.36, 0.55, -0.06), V(s * 0.42, 0.74, 0.02)].map(v => v.multiplyScalar(k));
    const T = tube(K, fx, beam, t => (0.042 - 0.026 * t) * k, stops, { part: 'head', segs: 20, rad: 8, mat });
    parent.add(T.m);
    (tines || []).forEach(([t, dir, len]) => {
      const p0 = T.curve.getPointAt(t), tip = p0.clone().add(V(s * dir[0], dir[1], dir[2]).multiplyScalar(len * k)), mid = p0.clone().lerp(tip, 0.5).add(V(0, 0.03 * k, 0));
      const r0 = (0.042 - 0.026 * t) * k * 0.8;
      parent.add(tube(K, fx, [p0, mid, tip], u => r0 * (1 - u * 0.75), [C.antler, C.antlerD, C.antlerD], { part: 'head', segs: 10, rad: 6, mat }).m);
    });
  }
  /* three cloud-swirls on the brow: a big one in the middle, two smaller ones either side */
  function swirlsOn(K, fx, H, k, glow) {
    const { THREE, V } = K, mat = K.basic(C.swirl);
    if (glow) { mat.color.set(0x5a86ff); }
    [[0, 0.03, 1, 1], [-0.1, -0.02, 0.7, -1], [0.1, -0.02, 0.7, 1]].forEach(([x, yy, sz, dir]) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const t = i / 24, a = dir * (t * Math.PI * 2.6), r = (0.01 + 0.04 * t) * sz * k; pts.push(V(x * k + Math.cos(a) * r, yy * k + Math.sin(a) * r, 0.004 - (x * x) * 1.2)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.009 * k, 5, false), mat); H.brow.add(m);
    });
    return mat;
  }
  /* the flame-shaped crest of white fur on top of the head */
  function crestOn(K, fx, H, k, mat) {
    const { part } = K;
    if (!fx.tuft) fx.tuft = leafGeo(K, 14, 10, 0.62);
    [[0, 0.02, 0, 1.15, 0], [-0.06, 0, 0.03, 0.85, 0.45], [0.06, 0, 0.03, 0.85, -0.45], [0, -0.01, -0.07, 0.8, 0]].forEach(([x, yy, z, sz, rz]) => {
      const t = part(fx.tuft, C.fur, { part: 'head', ow: 1.06, mat }); t.scale.set(0.06 * k * sz, 0.16 * k * sz, 0.05 * k * sz); t.position.set(x * k, yy * k + 0.08 * k * sz, z * k); t.rotation.set(-0.3, 0, rz); H.crest.add(t);
    });
  }
  function baizeHead(K, fx, body, o) {
    const H = headOn(K, fx, body, C, Object.assign({ eyeH: 1.08, slant: 0.2, eyeYaw: 0.36, eyePitch: 0.0, wide: 1.08, tall: 0.95, blushR: 0.06,
      ear: { kind: 'point', k: o.earK, back: C.fur, inner: C.earIn, tuft: C.belly, yaw: 0.9, pitch: 0.38, tilt: 1.05, turn: 0.35 } }, o));
    crestOn(K, fx, H, o.r / 0.4, o.mat);
    const sw = swirlsOn(K, fx, H, o.r / 0.4, o.glow);
    /* antlers rise from just behind the crest */
    for (const s of [-1, 1]) {
      const root = new K.THREE.Group(); root.position.copy(ellAt(K, H.E, 0.36 * s, 0.82, 0.92)); root.rotation.z = -s * 0.1; H.inner.add(root);
      antlerOn(K, fx, root, s, o.antler, o.antlerMat, o.tines);
    }
    return { H, sw };
  }
  const FULL_TINES = [[0.22, [0.6, 0.5, 0.5], 0.2], [0.45, [-0.3, 0.9, 0.3], 0.22], [0.62, [0.7, 0.6, -0.2], 0.2], [0.82, [-0.2, 0.9, 0.4], 0.14]];
  /* the plumed tail laid on the ground beside it, darkening to charcoal at the tip */
  function tailDown(K, fx, body, k, y, mat, tip) {
    const { V } = K;
    return tailOn(K, fx, body, V(0, y + 0.1 * k, -0.4 * k), [V(0, 0, 0), V(-0.1, -0.06, -0.14), V(-0.3, -0.07, -0.1), V(-0.42, -0.06, 0.1), V(-0.44, -0.05, 0.32)].map(v => v.multiplyScalar(k / 0.95)),
      t => (0.06 + 0.06 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) - (t > 0.82 ? (t - 0.82) * 0.4 : 0)) * k, [C.fur, C.fur, C.shade, C.mid, tip || C.dark], { mat });
  }

  /* ---------- 幼崽: a little white sage beast sitting up — huge glossy eyes, a blue cloud-swirl on its brow, short antler
     buds with one fork, a flame-shaped crest, wide pointed ears, a fluffy bib and dark clawed paws ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.92);
    const body = new THREE.Group(); g.add(body);
    const W = sitBody(K, fx, body, { k: 0.85 });
    const { H } = baizeHead(K, fx, body, { pos: V(0, 0.72, 0.1), r: 0.42, cy: 0.2, eye: 1.6, muz: 0.1, earK: 0.2, topY: 0.95, tiltX: 0.04, tiltZ: -0.08, antler: 0.42, tines: [[0.5, [0.7, 0.5, 0.2], 0.32], [0.3, [-0.4, 0.8, 0.3], 0.22]] });
    ruffOn(K, fx, body, V(0, 0.6, 0.18), 0.75);
    const T = tailDown(K, fx, body, 0.85, 0);
    mote(K, fx, H.crest, { x: 0.08, y: 0.2, z: 0, rise: 0.22, size: 0.02, sp: 0.5, color: C.fire });
    return { g, body, centerY: 0.42, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand: handOn(K, W.hand, 0.7),
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.3, update: animate(fx) };
  }

  /* ---------- 成年: the sage beast grown — great branching antlers darkening to navy at the tips, three cloud-swirls on the
     brow, big glossy eyes, a tall flame crest, a full fluffy ruff, legs shading to charcoal at the clawed paws ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const W = sitBody(K, fx, body, { k: 1.15 });
    const { H } = baizeHead(K, fx, body, { pos: V(0, 0.98, 0.12), r: 0.42, cy: 0.18, eye: 1.45, muz: 0.1, earK: 0.22, topY: 1.3, tiltY: 0.06, tiltZ: -0.05, antler: 1.05, tines: FULL_TINES });
    ruffOn(K, fx, body, V(0, 0.84, 0.22), 1.05);
    const T = tailDown(K, fx, body, 1.15, 0);
    for (let i = 0; i < 3; i++) mote(K, fx, g, { x: (i - 1) * 0.45, y: 0.6 + i * 0.2, z: -0.2 + (i % 2) * 0.3, rise: 0.6, size: 0.022, sp: 0.35 + i * 0.07, color: i % 2 ? C.fire : C.fireL });
    return { g, body, centerY: 0.6, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand: handOn(K, W.hand),
      lift: 0, hover: false, pitchK: 1, footprint: 1, bouncy: 1, update: animate(fx) };
  }

  /* blue spirit fire: a cluster of flame tongues, flickering */
  function fireOn(K, fx, parent, at, k) {
    const { THREE } = K, grp = new THREE.Group(); grp.position.copy(at); parent.add(grp); K.fx(grp);
    [[0, 1, 0], [-0.5, 0.7, 0.4], [0.5, 0.75, -0.4], [0.1, 0.6, 0.9]].forEach(([x, h, ph]) => {
      const f = new THREE.Mesh(fx.flame, K.basic(h > 0.9 ? C.fireL : C.fire, { transparent: true, opacity: 0.85, depthWrite: false })); f.scale.set(0.05 * k, 0.12 * k * h, 0.05 * k); f.position.set(x * 0.05 * k, 0.1 * k * h, 0); grp.add(f);
      fx.sway.push({ o: f, axis: 'z', base: x * 0.3, amp: 0.15, sp: 6 + ph, ph });
    });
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

  /* ---------- 化形: the sage beast sits on a cloud wreathed in blue spirit fire — antlers and swirls shining, a ring of light
     behind it, the 白泽图 scroll floating unrolled at its side ---------- */
  function buildAscend(K) {
    const { THREE, V, basic } = K, fx = makeFx(K);
    const glowMat = glowing(K, fx, C.fire, 0.08);
    const g = new THREE.Group(); g.scale.setScalar(1.0);
    const body = new THREE.Group(); g.add(body);
    const up = 0.22;
    const W = sitBody(K, fx, body, { k: 1.15, y: up, mat: glowMat });
    cloudOn(K, fx, body, V(0, 0.15, 0), 0.26, [[0, 0, 0, 1.3], [-1.2, -0.12, 0.7, 1], [1.2, -0.1, 0.6, 1], [-1, -0.08, -1.2, 0.95], [1, -0.1, -1.1, 0.95], [0, 0.05, 1.3, 0.8]], C.cloud, 0xf6f9ff, C.fire);
    const { H, sw } = baizeHead(K, fx, body, { pos: V(0, 0.98 + up, 0.12), r: 0.42, cy: 0.18, eye: 1.45, muz: 0.1, earK: 0.22, topY: 1.35, tiltX: -0.04, tiltZ: 0.05, antler: 1.1, tines: FULL_TINES, mat: glowMat, antlerMat: glowing(K, fx, C.fire, 0.35), glow: true });
    H.wings.forEach(w => { w.userData.s *= 0.4; });
    ruffOn(K, fx, body, V(0, 0.84 + up, 0.22), 1.1, glowMat);
    const T = tailDown(K, fx, body, 1.15, up, glowMat, C.fire);
    fireOn(K, fx, T.tail, T.end, 1.1);
    [[0.16, 0.1], [-0.16, 0.1], [0.32, -0.1], [-0.32, -0.1]].forEach(([x, z]) => fireOn(K, fx, body, V(x * 1.15, up + 0.02, (z + 0.24) * 1.15), 0.9));
    const halo = new THREE.Group(); halo.position.set(0, 1.45, -0.85); g.add(halo); K.fx(halo);
    const ringMat = basic(C.fire, { transparent: true, opacity: 0.8 });
    halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.03, 6, 64), ringMat));
    const inner = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.012, 6, 64), basic(C.fireL, { transparent: true, opacity: 0.7 })); halo.add(inner);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; fireOn(K, fx, halo, V(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0), 0.8); }
    const scroll = scrollOn(K, g, V(0.72, 0.95, 0.25), 1.1); scroll.rotation.y = -0.6;
    fx.bob.push({ o: scroll, y: 0.95, amp: 0.04, sp: 1.6, ph: 0.3 });
    fx.spin.push({ o: halo, sp: 0.12 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 0.8 + (i % 3) * 0.1; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.5 + (i % 3) * 0.2, z: Math.sin(a) * r * 0.7, rise: 1.3, size: 0.03, sp: 0.22 + (i % 3) * 0.05, drift: 0.06, color: i % 2 ? C.fire : C.fireL }); }
    const update = animate(fx, (now, dt, s, Hh) => { ringMat.opacity = Math.min(1, (0.7 + 0.15 * Math.sin(now * 2.5)) * Hh); });
    return { g, body, centerY: 0.82, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand: handOn(K, W.hand),
      lift: 0.2, hover: true, pitchK: 0.9, footprint: 1, bouncy: 1, update };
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
      baby: '乖乖坐着的小白泽：雪白的毛，一双水汪汪的大眼睛，额前一个蓝色的云纹，头顶冒出两只分了一个小叉的鹿角芽和一撮火苗似的白毛，两只尖耳朵向两边张开，胸前一圈软毛，爪子是深灰色的。',
      adult: '端坐的成年白泽：头顶一对高高的分叉大鹿角，从浅蓝渐渐变成深蓝，额前三个蓝色云纹，大眼睛，火苗似的白色冠毛，胸前一大圈蓬松的毛，四条腿越往下越灰，深灰的爪子带着小尖爪，蓬松的尾巴搭在地上，尾尖是深灰色的。',
      ascend: '坐在一团云上，周身燃着蓝色的灵火，鹿角和云纹发出蓝光，身后一圈光环上跳着八簇蓝焰，身旁浮着一卷展开的白泽图。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
