/* 竹灵熊猫 — 昆仑四灵（首领战奖励） earth pet: a chibi panda standing on two stubby legs, in the house style of the tiger and fox
   (pets/tiger.js, pets/fire.js): a big round white head, black ears, slanted teardrop eye patches with bright brown eyes,
   a white snout with a black button nose, a black shoulder band running into black arms, black legs, a bamboo stalk in its paw;
   ascended it floats on a jade cloud with a jade pearl between its ears, a turning taiji and a ring of bamboo behind it. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    white: 0xfbfbf8, shade: 0xdedfe6, black: 0x2a2c33, black2: 0x3a3d47, nose: 0x22232a, mouth: 0x9a3b4b, earIn: 0x3a3d47,
    iris: 0x8a5a36, irisL: 0xd9a46a, pad: 0xf3b9a4, bam: 0x7cc46b, bamD: 0x4f9447, bamL: 0xb6e39a, leaf: 0x67c25e, leafD: 0x3f8f3c,
    jade: 0x8fe0b0, jadeD: 0x3fae7a, gold: 0xf2c94c, glow: 0xa6e3b9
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
  /* teardrop decal: round at the top, narrowing to a soft point at -y; rim pushed back like capGeo */
  function dropGeo(K, n) {
    /* a disc (centre + rim, like capGeo) squeezed into a teardrop: the lower half narrows and stretches to a soft point */
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), d = Math.max(0, -y);
      const X = x * (1 - 0.55 * d * d), Y = y < 0 ? y * 1.35 : y;
      p.setXYZ(i, X, Y, -(X * X + Y * Y) * 0.55);
    }
    return geo;
  }
  function leafGeo(K) {
    const geo = new K.THREE.SphereGeometry(1, 10, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.85 * Math.pow(Math.max(0, p.getY(i)), 1.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  function makeFx(K) {
    const { THREE } = K;
    const fx = { mats: [], motes: [], spin: [], heat: 1, ball: new THREE.SphereGeometry(1, 20, 14), bead: new THREE.SphereGeometry(1, 10, 6), mote: new THREE.OctahedronGeometry(1, 0),
      disc: capGeo(K, 24), dot: capGeo(K, 10), patch: dropGeo(K, 20), leaf: leafGeo(K) };
    /* skull: white, a touch of cool shade under the chin */
    fx.skull = paint(K, new THREE.SphereGeometry(1, 40, 30), [C.shade, C.white, C.white], (i, p) => (p.getY(i) + 0.95) / 0.7);
    /* torso: the panda's black shoulder band over the top, white belly below; a crisp edge between */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 36, 28), [C.white, C.black], (i, p) => (p.getY(i) - 0.42 + p.getZ(i) * 0.1) / 0.06);
    fx.limb = K.vgrad(new THREE.SphereGeometry(1, 16, 12), C.black, C.black2, -1, 1);
    return fx;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(o.geo || fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.set(o.size, o.size * (o.stretch || 1), o.size * (o.flat || 1)); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4, rise: 0.4, alpha: 0.85 }, o));
  }
  const faceOut = (o, yaw, pitch) => { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); };

  /* ---------- head ---------- */
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const head = new THREE.Group(); head.position.copy(o.pos); body.add(head);
    const R = o.r, S = { x: 1.08, y: 0.96, z: 0.96 }, cy = o.cy;
    const at = (yaw, pitch, d) => K.V(R * S.x * Math.cos(pitch) * Math.sin(yaw) * d, cy + R * S.y * Math.sin(pitch) * d, R * S.z * Math.cos(pitch) * Math.cos(yaw) * d);
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(R * S.x, R * S.y, R * S.z); skull.position.y = cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const sag = (a, b) => Math.max(a, b) * Math.max(a, b) / (2 * R);
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      /* the black patch: a teardrop leaning out and down toward the cheek */
      const pg = new THREE.Group(); pg.position.copy(at(0.36 * s, -0.06, 1.0)); faceOut(pg, 0.36 * s * 0.9, -0.06); head.add(pg);
      const patch = new THREE.Mesh(fx.patch, basic(C.black)); patch.scale.set(0.085 * z, 0.092 * z, sag(0.1 * z, 0.11 * z)); patch.rotation.z = s * 0.55; patch.position.set(s * 0.012 * z, -0.012 * z, 0.004); pg.add(patch);
      /* the eye sits high and inward in the patch: a warm brown ring so it reads on black, dark pupil, two big glints */
      const e = new THREE.Group(); e.position.set(-s * 0.004 * z, 0.012 * z, 0.008); pg.add(e); eyes.push(e);
      const dec = (geo, c, a, b, zz, x, y) => { const m = new THREE.Mesh(geo, basic(c)); m.scale.set(a, b, sag(a, b)); m.position.set(x || 0, y || 0, zz); e.add(m); return m; };
      dec(fx.disc, C.irisL, 0.058 * z, 0.064 * z, 0.002);
      dec(fx.disc, C.iris, 0.05 * z, 0.056 * z, 0.003, 0, -0.003 * z);
      dec(fx.disc, INK, 0.036 * z, 0.042 * z, 0.005, 0, -0.006 * z);
      dec(fx.dot, 0xffffff, 0.02 * z, 0.022 * z, 0.008, -s * 0.016 * z, 0.022 * z);
      dec(fx.dot, 0xffffff, 0.009 * z, 0.009 * z, 0.008, s * 0.018 * z, -0.024 * z);
      const b = new THREE.Mesh(fx.bead, basic(0xff8aa0, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(at(0.74 * s, -0.36, 0.99)); faceOut(b, 0.74 * s, -0.36); head.add(b); blush.push(b);
    }
    /* snout: a white bump with a black button nose and a little ω mouth */
    const m = o.muz, M = at(0, -0.36, 0.88);
    const snout = part(fx.ball, C.white, { part: 'head', ow: 1.08, mat }); snout.scale.set(m * 1.05, m * 0.72, m * 0.7); snout.position.copy(M); head.add(snout);
    const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.12 }); nose.scale.set(m * 0.36, m * 0.22, m * 0.2); nose.position.set(0, M.y + m * 0.3, M.z + m * 0.6); nose.rotation.x = 0.35; head.add(nose);
    const nhl = new THREE.Mesh(fx.bead, basic(0xffffff)); nhl.scale.set(m * 0.09, m * 0.05, m * 0.05); nhl.position.set(m * 0.1, M.y + m * 0.4, M.z + m * 0.74); head.add(nhl);
    const w = new THREE.Group(); w.position.set(0, M.y - m * 0.12, M.z + m * 0.66); w.rotation.x = 0.4; head.add(w);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(m * 0.16, m * 0.04, 3, 8, Math.PI), basic(INK)); a.rotation.z = Math.PI; a.position.x = s * m * 0.16; w.add(a); }
    const jaw = new THREE.Group(); jaw.position.set(0, M.y - m * 0.36, M.z + m * 0.1); head.add(jaw);
    const chin = part(fx.ball, C.white, { part: 'head', ow: 1.1, mat }); chin.scale.set(m * 0.5, m * 0.24, m * 0.42); chin.position.set(0, -m * 0.06, m * 0.3); jaw.add(chin);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(m * 0.34, m * 0.2, m * 0.34); inside.position.set(0, M.y - m * 0.32, M.z + m * 0.2); head.add(inside);
    const mouth = new THREE.Object3D(); mouth.position.set(0, M.y - m * 0.3, M.z + m * 0.72); head.add(mouth);
    /* round black ears with a soft grey inside: the "wings" */
    const wings = [-1, 1].map(s => {
      const wg = new THREE.Group(); wg.position.copy(at(0.72 * s, 0.68, 0.86)); wg.userData.s = s; head.add(wg);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(-0.15, s * 0.35, -s * 0.45); wg.add(eb);
      const k = o.ear, ear = part(fx.ball, C.black, { part: 'wing', ow: 1.1, mat }); ear.scale.set(k, k * 0.92, k * 0.5); ear.position.y = k * 0.5; eb.add(ear);
      const inner = new THREE.Mesh(fx.ball, K.toon(C.black2)); inner.scale.set(k * 0.58, k * 0.52, k * 0.2); inner.position.set(0, k * 0.48, k * 0.34); eb.add(inner);
      return wg;
    });
    const crest = new THREE.Group(); crest.position.copy(at(0, 0.95, 0.98)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, cy + R * S.y + o.ear * 0.9, 0); head.add(top);
    return { head, eyes, blush, jaw, mouth, wings, crest, top, at };
  }

  /* ---------- body: round white belly under a black shoulder band, black stub legs, black arms; the right paw grips `prop` ---------- */
  function bodyOn(K, fx, body, o) {
    const { THREE, part, V } = K, mat = o.mat;
    const tm = Object.assign({ vertexColors: true }, mat || {});
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); torso.scale.set(o.w, o.h, o.d); torso.position.set(0, o.y, 0); body.add(torso);
    if (mat) fx.mats.push({ mat: torso.material, base: mat.emissiveIntensity });
    /* legs and feet: black, soles with a pink pad showing a little at the front */
    for (const s of [-1, 1]) {
      const leg = part(fx.limb, 0xffffff, { part: 'belly', ow: 1.08, mat: Object.assign({ vertexColors: true }, mat || {}) }); leg.scale.set(o.leg * 0.95, o.legH, o.leg); leg.position.set(s * o.w * 0.48, o.legH * 0.9, 0.0); body.add(leg);
      const foot = part(fx.ball, C.black, { part: 'belly', ow: 1.1, mat }); foot.scale.set(o.leg * 1.05, o.leg * 0.62, o.leg * 1.35); foot.position.set(s * o.w * 0.5, o.leg * 0.5, o.leg * 0.3); body.add(foot);
      const pad = new THREE.Mesh(fx.bead, K.toon(C.pad)); pad.scale.set(o.leg * 0.55, o.leg * 0.3, o.leg * 0.2); pad.position.set(s * o.w * 0.5, o.leg * 0.42, o.leg * 1.6); pad.rotation.x = -0.4; body.add(pad);
    }
    /* arms: the left one hangs relaxed, the right one is bent up in front of the chest holding the prop */
    const arms = [];
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(s * o.w * 0.86, o.y + o.h * 0.42, o.d * 0.1); body.add(sh);
      const pose = s > 0 ? o.hold : o.rest;
      sh.rotation.set(pose[0], 0, s * pose[1]);
      const arm = part(fx.limb, 0xffffff, { part: 'wing', ow: 1.08, mat: Object.assign({ vertexColors: true }, mat || {}) }); arm.scale.set(o.arm, o.armL * 0.5, o.arm * 1.05); arm.position.y = -o.armL * 0.45; sh.add(arm);
      const pb = part(fx.ball, C.black, { part: 'wing', ow: 1.1, mat }); pb.scale.setScalar(o.arm * 1.12); pb.position.y = -o.armL * 0.88; sh.add(pb);
      /* an unscaled socket at the paw for props and the page's hand anchor */
      const paw = new THREE.Group(); paw.position.y = -o.armL * 0.88; sh.add(paw);
      arms.push({ sh, paw });
    }
    /* stubby white tail */
    const tail = new THREE.Group(); tail.position.set(0, o.y - o.h * 0.45, -o.d * 0.92); body.add(tail);
    const tb = part(fx.ball, C.white, { part: 'tail', ow: 1.1, mat }); tb.scale.setScalar(o.w * 0.22); tail.add(tb);
    return { arms, tail };
  }

  /* a bamboo stalk along +y: green segments with darker nodes, a couple of leaves near the top */
  function bambooOn(K, fx, parent, len, r, o) {
    const { THREE, part } = K, g = new THREE.Group(); parent.add(g);
    const n = o.seg || 4, cyl = new THREE.CylinderGeometry(r, r * 1.05, 1, 12);
    if (!fx.bamGeo) fx.bamGeo = K.vgrad(cyl, C.bam, C.bamL, -0.5, 0.5);
    for (let i = 0; i < n; i++) {
      const c = part(fx.bamGeo, 0xffffff, { part: 'wing', ow: 1.12, mat: Object.assign({ vertexColors: true }, o.mat || {}) }); c.scale.set(1, len / n * 0.96, 1); c.position.y = (i + 0.5) * len / n; g.add(c);
      const node = part(new THREE.TorusGeometry(r * 1.02, r * 0.22, 6, 14), C.bamD, { outline: false }); node.rotation.x = Math.PI / 2; node.position.y = (i + 1) * len / n - len / n * 0.02; g.add(node);
      if (o.mat && o.mat.emissive) fx.mats.push({ mat: c.material, base: o.mat.emissiveIntensity });
    }
    (o.leaves || []).forEach(([y, a, k]) => {
      const lf = part(fx.leaf, C.leaf, { part: 'wing', ow: 1.12 }); lf.scale.set(r * 1.4 * k, r * 5 * k, r * 0.35 * k);
      lf.position.set(Math.sin(a) * r * 3.5 * k, len * y + Math.cos(a) * r * 3.2 * k, 0); lf.rotation.z = -a; g.add(lf);
    });
    return g;
  }
  /* bamboo-leaf sprig on the head: two or three leaves fanning from a little stem */
  function sprigOn(K, fx, crest, k, leaves) {
    const { THREE, part } = K;
    const stem = part(new THREE.CylinderGeometry(0.012 * k, 0.016 * k, 0.1 * k, 6), C.bamD, { ow: 1.2 }); stem.position.y = 0.04 * k; crest.add(stem);
    leaves.forEach(([a, s]) => { const lf = part(fx.leaf, C.leaf, { part: 'head', ow: 1.12 }); lf.scale.set(0.035 * k * s, 0.12 * k * s, 0.012 * k); lf.position.set(Math.sin(a) * 0.1 * k * s, 0.08 * k + Math.cos(a) * 0.09 * k * s, 0); lf.rotation.z = -a; crest.add(lf); });
  }
  function animate(fx, extra) {
    return (now, dt, s) => {
      s = s || {};
      const want = s.sleep ? 0.5 : (s.pet || s.mood === 'win') ? 1.3 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const pulse = 0.85 + 0.15 * Math.sin(now * 3);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * fx.heat;
      for (const [o, sp] of fx.spin) o.rotation.z = now * sp;
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.rotation.set(now * 1.3 + p.ph, now * 2 + p.ph, 0);
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : p.alpha);
      }
      if (extra) extra(now, dt, s);
    };
  }
  const handAt = (K, paw) => { const h = new K.THREE.Object3D(); h.position.set(0, 0, 0.04); h.rotation.set(0.2, 0, -0.55); paw.add(h); return h; };

  /* ---------- 幼崽: a round cub standing on two stubby legs — huge head, a bamboo shoot sprouting on top, hugging a short stalk of bamboo ---------- */
  function buildBaby(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    const B = bodyOn(K, fx, body, { w: 0.3, h: 0.28, d: 0.27, y: 0.36, leg: 0.1, legH: 0.1, arm: 0.085, armL: 0.24, hold: [-1.2, 0.35], rest: [0.15, 0.35] });
    const H = headOn(K, fx, body, { pos: V(0, 0.72, 0.04), r: 0.44, cy: 0.18, eye: 1.45, blushR: 0.07, muz: 0.14, ear: 0.13 });
    /* a little bamboo shoot on the crown */
    const shoot = K.part(new THREE.ConeGeometry(0.04, 0.12, 8), C.bam, { ow: 1.15 }); shoot.position.y = 0.05; H.crest.add(shoot);
    sprigOn(K, fx, H.crest, 0.7, [[-0.7, 0.9], [0.6, 1]]);
    const st = new THREE.Group(); st.position.set(0, 0, 0.02); st.rotation.set(0.2, 0, -1.05); B.arms[1].paw.add(st);
    bambooOn(K, fx, st, 0.46, 0.032, { seg: 3, leaves: [[0.92, 0.7, 0.9], [0.98, -0.5, 0.8]] }).position.y = -0.2;
    return { g, body, centerY: 0.5, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: B.tail, hand: handAt(K, B.arms[1].paw),
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.8, bouncy: 1.4, update: animate(fx) };
  }

  /* ---------- 成年: standing tall with a long bamboo staff planted beside it, a bamboo-leaf sprig on its head ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const B = bodyOn(K, fx, body, { w: 0.34, h: 0.36, d: 0.3, y: 0.47, leg: 0.12, legH: 0.15, arm: 0.1, armL: 0.32, hold: [-0.55, 0.42], rest: [0.12, 0.3] });
    const H = headOn(K, fx, body, { pos: V(0, 0.98, 0.04), r: 0.42, cy: 0.14, eye: 1.3, blushR: 0.06, muz: 0.14, ear: 0.12 });
    sprigOn(K, fx, H.crest, 1, [[-0.75, 0.9], [0, 1.05], [0.75, 0.9]]);
    /* the staff: held upright in the right paw, its foot on the ground */
    const st = new THREE.Group(); B.arms[1].paw.add(st); st.rotation.set(0.55, 0, -0.42);
    bambooOn(K, fx, st, 1.2, 0.036, { seg: 5, leaves: [[0.96, 0.8, 1], [0.9, -0.7, 0.9], [1.0, 0.1, 1.1]] }).position.y = -0.55;
    return { g, body, centerY: 0.7, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: B.tail, hand: handAt(K, B.arms[1].paw),
      lift: 0, hover: false, pitchK: 1, footprint: 0.9, bouncy: 1, update: animate(fx) };
  }

  /* ---------- 化形: floats on a jade cloud, the staff glowing jade, a jade pearl between its ears, a taiji turning behind
     inside a ring of eight bamboo joints, bamboo leaves drifting down ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(1.04);
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.08 };
    const B = bodyOn(K, fx, body, { w: 0.34, h: 0.36, d: 0.3, y: 0.47, leg: 0.12, legH: 0.15, arm: 0.1, armL: 0.32, hold: [-0.55, 0.42], rest: [-0.2, 0.75], mat: glowMat });
    const H = headOn(K, fx, body, { pos: V(0, 0.98, 0.04), r: 0.42, cy: 0.14, eye: 1.3, blushR: 0.06, muz: 0.14, ear: 0.12, mat: glowMat });
    sprigOn(K, fx, H.crest, 1, [[-0.75, 0.9], [0.75, 0.9]]);
    const pearl = part(fx.ball, C.jade, { part: 'head', ow: 1.12, mat: { emissive: new THREE.Color(C.jadeD), emissiveIntensity: 0.5 } }); pearl.scale.setScalar(0.06); H.crest.add(pearl); fx.mats.push({ mat: pearl.material, base: 0.5 });
    const st = new THREE.Group(); B.arms[1].paw.add(st); st.rotation.set(0.55, 0, -0.42);
    bambooOn(K, fx, st, 1.2, 0.036, { seg: 5, mat: { emissive: new THREE.Color(C.jadeD), emissiveIntensity: 0.3 }, leaves: [[0.96, 0.8, 1], [0.9, -0.7, 0.9], [1.0, 0.1, 1.1]] }).position.y = -0.55;
    /* jade cloud */
    const cloud = new THREE.Group(); cloud.position.set(0, 0.02, 0); body.add(cloud);
    const cg = K.vgrad(new THREE.SphereGeometry(1, 16, 12), 0xbfe6cf, 0xf2fbf5, -0.7, 0.6), k = 0.22;
    [[0, 0, 0, 1.3], [-1.2, -0.12, 0.4, 1], [1.2, -0.1, 0.3, 1], [-0.8, -0.08, -1.0, 0.9], [0.8, -0.1, -1.0, 0.9], [0, -0.04, 1.1, 0.8]].forEach(([x, y, z, r]) => {
      const b = part(cg, 0xffffff, { mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); cloud.add(b);
    });
    /* taiji in a ring of bamboo joints */
    const halo = new THREE.Group(); halo.position.set(0, 1.08, -0.6); g.add(halo); K.fx(halo);
    const tj = new THREE.Group(); halo.add(tj); fx.spin.push([tj, 0.35]);
    const R = 0.34, half = (c, rot) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 40, 0, Math.PI), basic(c, { transparent: true, opacity: 0.88 })); m.rotation.z = rot; tj.add(m); };
    half(0xf6fbf7, Math.PI / 2); half(0x2f6b4f, -Math.PI / 2);
    [[1, 0x2f6b4f, 0xf6fbf7], [-1, 0xf6fbf7, 0x2f6b4f]].forEach(([s, c, d]) => {
      const big = new THREE.Mesh(new THREE.CircleGeometry(R / 2, 30), basic(c, { transparent: true, opacity: 0.95 })); big.position.set(0, s * R / 2, 0.002); tj.add(big);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(R / 8, 16), basic(d)); dot.position.set(0, s * R / 2, 0.004); tj.add(dot);
    });
    const ringG = new THREE.Group(); halo.add(ringG); fx.spin.push([ringG, -0.2]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, j = new THREE.Group(); j.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0); j.rotation.z = a; ringG.add(j);
      const seg = bambooOn(K, fx, j, 0.2, 0.04, { seg: 1, mat: { emissive: new THREE.Color(C.jadeD), emissiveIntensity: 0.25 } }); seg.position.y = -0.1;
    }
    /* drifting bamboo leaves */
    for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.2, r = 0.6 + (i % 3) * 0.12; mote(K, fx, g, { geo: fx.leaf, x: Math.cos(a) * r, y: 0.25 + (i % 4) * 0.2, z: Math.sin(a) * r * 0.7, rise: 0.9, size: 0.03, stretch: 2.6, flat: 0.4, sp: 0.16 + (i % 3) * 0.05, drift: 0.08, alpha: 0.9, color: i % 2 ? C.leaf : C.jade }); }
    const update = animate(fx, now => { pearl.position.set(0, 0.16 + Math.sin(now * 2.2) * 0.03, 0); });
    return { g, body, centerY: 0.72, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: B.tail, hand: handAt(K, B.arms[1].paw),
      lift: 0.32, hover: true, pitchK: 0.9, footprint: 0.85, bouncy: 1, update };
  }

  LP.panda = {
    label: '竹灵熊猫', name: '团团', element: '土', tier: 'gift',
    voice: { pitch: 520, type: 'triangle' },
    egg: { shell: 0xf6f6f0, spot: 0x2a2c31, glow: 0xa6e3b9 },   /* white fur, black patches, the bamboo-jade glow */
    hatchLine: '嘤嘤～团团滚出来啦，有竹子吃吗？',
    lines: {
      head: ['嘤～', '摸摸头，好舒服', '今晚打几局？', '我只是看起来胖'],
      belly: ['肚子圆滚滚！', '嘿嘿，好痒', '别戳，里面都是竹子'],
      wing: ['黑耳朵是限定款', '耳朵软软的吧', '别捏耳朵啦'],
      tail: ['我的小尾巴是白的哦', '找到我的尾巴了！', '别拽啦'],
      pet: ['呼噜…困了', '主人的手好暖', '再揉揉肚子'],
      eat: ['好吃！比竹子还甜', '嗷呜一口！', '再来一个嘛'],
      catch: ['接住啦！', '熊掌接杀，稳！', '再扔一个！'],
      win: ['滚滚向前，连胜继续！', '主人好厉害！', '今天的竹子我包了'],
      night: ['Zzz…（抱着竹子打呼）']
    },
    stageNotes: {
      baby: '两条小短腿站着的熊猫崽：圆滚滚的大脑袋，斜斜的水滴形黑眼圈里一双亮晶晶的棕色大眼睛，圆圆的黑耳朵，黑肩带连着两条黑胳膊，一只爪子抱着一节竹子，头顶冒出一根小竹笋。',
      adult: '站得直直的成年熊猫：黑肩带连着两条黑胳膊，白白的圆肚子，黑腿黑脚，一只爪子握着一根比自己还高的带叶竹杖，头顶插着一小枝竹叶。',
      ascend: '坐在一团翠玉云上，怀里的竹子透出翠光，两耳之间浮着一颗玉珠，身后一面太极缓缓转动，外圈八节翠竹连成竹环，竹叶在四周飘落。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
