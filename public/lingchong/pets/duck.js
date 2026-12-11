/* 密探灵鸭 — a spirit duck on a secret mission, gifted to 碟中谍. 2026-12-11 (宗主要求「炫酷一点、不要那么呆」): chin up,
   a sharp-eyed duckling with spiky crest; grown, a sleek upright agent in a wraparound visor, rakish fedora, popped
   trench-coat collar and an earpiece; ascended, the visor glows and the wings turn navy to violet. See pets/CONTRACT.md
   for what build() must return. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* four main colours: white plumage, butter yellow (duckling fluff / cream belly), orange bill and feet, navy spy gear (+ lavender glow) */
  const C = { body: 0xfffaf0, belly: 0xfff1d2, fluff: 0xffe08a, fluffLt: 0xfff3c4, bill: 0xf59a35, spy: 0x2a3148, band: 0xb9a8ff, glow: 0xc7beff };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  /* big glossy eyes with a sly half-lid: the lid is a cap of head-coloured skin whose ink rim reads as the eyelid line,
     tilted so the outer corners droop a little (smug and sneaky, never angry). Each eye is centred on its own origin. */
  function eyesOn(K, head, pos, size, lidCol, o) {
    o = o || {};
    const { THREE, basic, part, INK } = K, eyes = [], r = 0.075 * size;
    const ballG = new THREE.SphereGeometry(r, 16, 12), lidG = new THREE.SphereGeometry(r * 1.1, 16, 5, 0, Math.PI * 2, 0, o.lid || 1.2);
    const irisG = K.vgrad(new THREE.SphereGeometry(r * 0.78, 16, 10), 0x6f7fb8, 0x2a3360, -r * 0.7, r * 0.4);
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.36 * s;
      const ball = new THREE.Mesh(ballG, basic(INK)); ball.scale.set(1, 1.18, 0.55); e.add(ball);
      /* a navy iris ring (lighter underneath) around an ink pupil */
      const iris = new THREE.Mesh(irisG, basic(0xffffff, { vertexColors: true })); iris.scale.set(1, 1.18, 0.3); iris.position.set(0, -0.06 * r, 0.38 * r); e.add(iris);
      const pupil = new THREE.Mesh(ballG, basic(INK)); pupil.scale.set(0.5, 0.6, 0.15); pupil.position.set(0, -0.04 * r, 0.5 * r); e.add(pupil);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.024 * size, 8, 6), basic(0xffffff)); hl.position.set(0.026 * size * s, 0.008 * size, 0.04 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.011 * size, 6, 4), basic(0xffffff)); hl2.position.set(-0.02 * size * s, -0.04 * size, 0.04 * size); e.add(hl2);
      const lid = part(lidG, lidCol, { part: 'head', ow: 1.08 }); lid.scale.set(1.02, 1.18, 0.62); lid.rotation.z = (o.lift == null ? -0.1 : o.lift) * s; e.add(lid);
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  /* boat-shaped duck body: an egg lying along z, chest round at the front, rear tapering and rising toward the tail.
     The cream breast is painted on with vertex colours (no separate chest blob poking through). */
  function duckBodyGeo(K, rx, ry, rz, rise, taper, top, breast) {
    const { THREE } = K, geo = new THREE.SphereGeometry(1, 40, 28), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const a = new THREE.Color(top), b = new THREE.Color(breast), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), tt = Math.max(0, -z);
      t.copy(a).lerp(b, smooth(-0.15, 0.45, 0.55 * z - 0.75 * y)); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
      p.setXYZ(i, x * (1 - taper * tt) * rx, (y * (1 - taper * 0.7 * tt) + rise * tt * tt) * ry, z * rz);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals(); return geo;
  }
  /* spoon-shaped bill: flat, wider at the tip, tip curving slightly up; centred on its own origin */
  function billGeo(THREE, w, h, l, flare, up) {
    const geo = new THREE.SphereGeometry(1, 16, 10), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), f = Math.max(0, z);
      p.setXYZ(i, p.getX(i) * w * (1 + flare * z), p.getY(i) * h * (1 - 0.2 * f) + up * f * f, z * l);
    }
    geo.computeVertexNormals(); return geo;
  }
  function billOn(K, head, pos, k) {
    const { THREE, part, shade } = K;
    const bill = new THREE.Group(); bill.position.set(pos[0], pos[1], pos[2]); head.add(bill);
    const upper = part(billGeo(THREE, k.w, k.h, k.l, k.flare, k.h * 0.7), C.bill, { part: 'head', ow: 1.08 }); upper.position.set(0, 0, k.l * 0.8); bill.add(upper);
    const jaw = new THREE.Group(); jaw.position.set(0, -k.h * 0.4, 0); bill.add(jaw);
    const lower = part(billGeo(THREE, k.w * 0.86, k.h * 0.6, k.l * 0.88, k.flare * 0.8, k.h * 0.25), shade(C.bill, 0.84), { part: 'head', ow: 1.1 }); lower.position.set(0, -k.h * 0.55, k.l * 0.7); jaw.add(lower);
    const mouth = new THREE.Object3D(); mouth.position.set(pos[0], pos[1] - k.h * 0.4, pos[2] + k.l * 1.9); head.add(mouth);
    return { jaw, mouth };
  }
  /* wide flat webbed paddle: three toes joined by triangular webbing, lying flat, toes toward +z */
  function footGeo(THREE) {
    const s = new THREE.Shape();
    s.moveTo(-0.04, 0); s.lineTo(-0.15, 0.22);
    s.quadraticCurveTo(-0.13, 0.27, -0.09, 0.235);
    s.quadraticCurveTo(-0.05, 0.215, 0, 0.27);
    s.quadraticCurveTo(0.05, 0.215, 0.09, 0.235);
    s.quadraticCurveTo(0.13, 0.27, 0.15, 0.22);
    s.lineTo(0.04, 0); s.quadraticCurveTo(0, -0.035, -0.04, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 1, curveSegments: 4 });
    geo.rotateX(Math.PI / 2); geo.center(); return geo;
  }
  function feetOn(K, body, o) {
    const { THREE, part } = K, geo = footGeo(THREE), legG = o.leg ? new THREE.CylinderGeometry(0.05 * o.k, 0.055 * o.k, o.leg, 8, 1, true) : null;
    for (const s of [-1, 1]) {
      const ft = part(geo, C.bill, { ow: 1.08, part: 'belly' }); ft.scale.setScalar(o.k);
      ft.position.set(o.x * s, 0.03 * o.k, o.z); ft.rotation.y = 0.22 * s; body.add(ft);
      if (legG) { const lg = part(legG, C.bill, { ow: 1.15, part: 'belly' }); lg.position.set(o.x * s, o.leg / 2 + 0.03, o.z - 0.07 * o.k); body.add(lg); }
    }
  }
  /* sunglasses: two rounded navy lenses and a bridge; `worn` ones are see-through so the eyes still show */
  function shadesOn(K, parent, o) {
    const { THREE, part, basic } = K;
    const g = new THREE.Group(); g.position.set(0, o.y, o.z); g.rotation.x = o.tilt || 0; g.rotation.z = o.roll || 0; parent.add(g);
    const lensGeo = new THREE.CylinderGeometry(o.r, o.r, 0.03, 16); lensGeo.rotateX(Math.PI / 2);
    const lensMat = o.worn ? { transparent: true, opacity: 0.72 } : null;
    const glints = [], dz = -o.gap * o.gap / (2 * o.R), glG = new THREE.PlaneGeometry(o.r * 0.28, o.r * 0.95);
    for (const s of [-1, 1]) {
      const lens = part(lensGeo, C.spy, { part: 'head', ow: 1.12, mat: lensMat }); lens.scale.set(o.worn ? 1.3 : 1.2, o.worn ? 0.82 : 0.85, 1);
      lens.position.set(o.gap * s, 0, dz); lens.rotation.y = 0.36 * s; g.add(lens);
      if (o.rim) { const rim = new THREE.Mesh(new THREE.TorusGeometry(o.r, 0.012, 4, 20), basic(o.rim)); rim.scale.copy(lens.scale); rim.position.copy(lens.position); rim.rotation.y = lens.rotation.y; g.add(rim); }
      const gl = new THREE.Mesh(glG, basic(0xffffff, { transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      gl.position.set(o.gap * s - 0.3 * o.r, 0.12 * o.r, dz + 0.022); gl.rotation.set(0, 0.36 * s, -0.6); g.add(gl); glints.push(gl);
    }
    const br = part(new THREE.CylinderGeometry(0.012, 0.012, o.gap * 0.9, 6, 1, true), C.spy, { part: 'head', ow: 1.3 }); br.rotation.z = Math.PI / 2; br.position.set(0, 0.25 * o.r, 0.005); g.add(br);
    if (o.arms) for (const s of [-1, 1]) {
      const arm = part(new THREE.BoxGeometry(0.018, 0.022, o.arms), C.spy, { part: 'head', ow: 1.2 });
      arm.position.set((o.gap + o.r * 1.1) * s, 0.1 * o.r, 2 * dz - o.arms / 2); arm.rotation.y = -0.12 * s; g.add(arm);
    }
    return { g, glints };
  }
  /* a little spy fedora: flat round brim, pinched crown with a dent on top, lavender band. Built around its own origin
     (the brim centre) so it can be tilted to a rakish angle. */
  function hatOn(K, parent, o) {
    const { THREE, part } = K;
    const g = new THREE.Group(); g.position.set(0, o.y, o.z); g.rotation.set(o.rx || 0, 0, o.rz || 0); g.scale.setScalar(o.k || 1); parent.add(g);
    const brimG = new THREE.CylinderGeometry(0.36, 0.37, 0.03, 18); brimG.scale(1, 1, 0.9);
    const brim = part(brimG, C.spy, { part: 'head', ow: 1.05, mat: o.mat }); g.add(brim);
    const prof = [[0.225, 0], [0.225, 0.07], [0.21, 0.15], [0.17, 0.205], [0.08, 0.2], [0, 0.17]].map(([x, y]) => new THREE.Vector2(x, y - 0.1));
    const crownG = new THREE.LatheGeometry(prof, 14); crownG.scale(1, 1, 0.86);
    const crown = part(crownG, C.spy, { part: 'head', ow: 1.07, mat: o.mat }); crown.position.y = 0.11; g.add(crown);
    const bandG = new THREE.CylinderGeometry(0.232, 0.234, 0.095, 18, 1, true); bandG.scale(1, 1, 0.86);
    const band = new THREE.Mesh(bandG, K.toon(o.band || C.band, o.bandMat)); band.position.y = 0.06; g.add(band);
    return g;
  }
  /* wraparound spy visor: a slice of a sphere round the skull centre `c`, hugging the face at eye level. It is an open
     surface, so instead of an ink shell its edges are traced with thin ink tubes. The eyes stay behind it. */
  function visorOn(K, head, o) {
    const { THREE, basic, INK } = K;
    const g = new THREE.Group(); g.position.set(o.c[0], o.c[1], o.c[2]); g.rotation.x = o.tilt || 0; head.add(g);
    const R = o.R, w = o.w, phi0 = Math.PI / 2 - w / 2;
    /* sport-shade outline: the top edge dips into a V over the bill (a sharp, determined brow), the bottom edge rises a
       little at the middle; theta is measured down from the top of the skull */
    const edgeK = ph => 1 - Math.abs(ph - Math.PI / 2) / (w / 2);
    const top = ph => o.t1 + o.v * edgeK(ph) * edgeK(ph), bot = ph => o.t2 - o.notch * Math.pow(edgeK(ph), 6);
    const at = (th, ph, r) => new THREE.Vector3(-r * Math.cos(ph) * Math.sin(th), r * Math.cos(th), r * Math.sin(ph) * Math.sin(th));
    const N = 40, M = 6, pos = [], idx = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const ph = phi0 + w * i / N, th = top(ph) + (bot(ph) - top(ph)) * j / M; pos.push(...at(th, ph, R).toArray()); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b2 = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b2, b2, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    K.vgrad(geo, o.low, o.high, R * Math.cos(o.t2), R * Math.cos(o.t1));
    const lens = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    lens.userData.part = 'head'; g.add(lens);
    const ink = basic(INK), tube = (pts, n) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, o.ink || 0.013, 5), ink);
    for (const f of [top, bot]) { const pts = []; for (let i = 0; i <= 32; i++) { const ph = phi0 + w * i / 32; pts.push(at(f(ph), ph, R + 0.003)); } g.add(tube(pts, 64)); }
    for (const ph of [phi0, phi0 + w]) g.add(tube([at(top(ph), ph, R + 0.003), at(bot(ph), ph, R + 0.003)], 4));
    /* cartoon shine: a wide and a thin slanted streak on each lens */
    const glints = [];
    for (const [ph, wid, len] of [[0.5, 0.05, 0.85], [0.36, 0.018, 0.7], [-0.42, 0.04, 0.6], [-0.54, 0.014, 0.45]]) {
      const p0 = Math.PI / 2 + ph, mid = (top(p0) + bot(p0)) / 2, pnt = at(mid, p0, R + 0.008);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(wid, (bot(p0) - top(p0)) * R * len), basic(0xffffff, { transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
      gl.position.copy(pnt); gl.lookAt(pnt.clone().multiplyScalar(2)); gl.rotateZ(-0.55); g.add(gl); glints.push(gl);
    }
    return { g, glints, at, top, bot, lens };
  }
  /* popped trench-coat collar: stiff pointed navy flaps standing up round the back and sides of the neck, flared out */
  function collarOn(K, body, o) {
    const { THREE, part } = K;
    const sh = new THREE.Shape();
    sh.moveTo(-0.085, 0); sh.lineTo(0.085, 0); sh.quadraticCurveTo(0.11, 0.15, 0, 0.27); sh.quadraticCurveTo(-0.11, 0.15, -0.085, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1, curveSegments: 6 });
    geo.translate(0, 0, -0.011);
    for (const [x, z, yaw, wide] of o.flaps) {
      const piv = new THREE.Group(); piv.position.set(x, o.y, z); piv.rotation.y = yaw; body.add(piv);
      const f = part(geo, o.color, { part: 'belly', ow: 1.07, mat: o.mat }); f.rotation.x = o.flare; f.scale.x = wide; piv.add(f);
    }
  }
  /* agent's earpiece: a lavender bud by the cheek with a coiled ink cord running down into the collar */
  function earpieceOn(K, head, o) {
    const { THREE, part, basic } = K;
    const bud = part(new THREE.SphereGeometry(0.042, 12, 8), o.color, { part: 'head', ow: 1.15, mat: o.mat }); bud.position.set(o.at[0], o.at[1], o.at[2]); head.add(bud);
    const pts = [];
    for (let i = 0; i <= 64; i++) { const t = i / 64, a = t * Math.PI * 2 * 6; pts.push(new THREE.Vector3(o.at[0] + Math.cos(a) * 0.016 - t * 0.04, o.at[1] - 0.03 - t * o.len, o.at[2] + Math.sin(a) * 0.016 - t * 0.09)); }
    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0065, 4), basic(K.INK)));
  }
  const glintPulse = (glints, now, period, base) => {
    const c = now % period, k = c < 0.5 ? Math.sin(c / 0.5 * Math.PI) : 0;
    glints.forEach(gl => { gl.material.opacity = base + k * (1 - base); gl.scale.y = 1 + k * 0.4; });
  };
  /* short pointed duck tail tuft: a teardrop flicked up and back */
  function tailTuftGeo(THREE) {
    const geo = new THREE.SphereGeometry(1, 10, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0 ? 1 - 0.85 * y : 1; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }

  /* ---------- 幼崽: a fluffy rubber-duckling shape, big round head at the front, tail tuft flicked up, mini shades on the forehead ---------- */
  function buildBaby(K) {
    const { THREE, part, mix } = K;
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const torso = part(duckBodyGeo(K, 0.5, 0.44, 0.72, 0.48, 0.32, C.fluff, C.fluffLt), 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.position.set(0, 0.52, -0.16); body.add(torso);
    feetOn(K, body, { x: 0.18, z: -0.12, k: 0.95, leg: 0.1 });
    const head = new THREE.Group(); head.position.set(0, 0.76, 0.18); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.46, 36, 26), C.fluff, { part: 'head' }); skull.position.set(0, 0.22, 0.04); head.add(skull);
    /* sharp little lids slanting down toward the bill: bright, keen and up to something, not sleepy */
    const eyes = eyesOn(K, head, [0.17, 0.32, 0.45], 1.4, C.fluff, { lid: 0.62, lift: 0.3 });
    const blush = [];
    const { jaw, mouth } = billOn(K, head, [0, 0.13, 0.42], { w: 0.17, h: 0.048, l: 0.11, flare: 0.42 });
    const crest = new THREE.Group(); crest.position.set(0, 0.66, -0.04); head.add(crest);
    /* three spiky feathers swept back like a quiff */
    const fG = tailTuftGeo(THREE);
    for (let i = 0; i < 3; i++) {
      const k = i - 1, f = part(fG, k ? C.fluff : mix(C.fluff, C.bill, 0.35), { part: 'head', ow: 1.16 });
      const L = 0.13 - Math.abs(k) * 0.03; f.scale.set(0.045, L, 0.04);
      f.rotation.set(-0.55, 0, -k * 0.5); f.position.set(Math.sin(k * 0.5) * L * 0.7, Math.cos(k * 0.5) * L * 0.7, -0.02); crest.add(f);
    }
    const shades = shadesOn(K, head, { y: 0.6, z: 0.36, tilt: -0.85, roll: 0.12, r: 0.068, gap: 0.095, R: 0.46, arms: 0.12 });
    const wings = [], wG = new THREE.SphereGeometry(1, 10, 8);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.44 * s, 0.58, 0.02); w.userData.s = s; body.add(w);
      const m = part(wG, C.fluff, { part: 'wing' }); m.scale.set(0.07, 0.15, 0.28); m.position.set(0.0, -0.04, -0.2); m.rotation.y = 0.15 * s; m.rotation.x = 0.35; w.add(m);
      wings.push(w);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.8); body.add(tail);
    const tf = part(tailTuftGeo(THREE), C.fluff, { part: 'tail', ow: 1.12 }); tf.scale.set(0.12, 0.16, 0.07); tf.position.set(0, 0.1, -0.03); tf.rotation.x = -0.5; tail.add(tf);
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.08, -0.06, 0.18); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    const update = now => glintPulse(shades.glints, now, 4.2, 0.55);
    return { g, body, centerY: 0.55, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.95, bouncy: 1.4, headDown: 0.1, update };
  }

  /* ---------- 成年 / 化形: a sleek upright agent — chest out, head high, visor on, fedora tipped low ---------- */
  function buildGrown(K, stage) {
    const { THREE, part, basic, mix } = K;
    const spirit = stage === 'ascend';
    const glowMat = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.2 } : null;
    const softGlow = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.06 } : null;
    const g = new THREE.Group(); g.scale.setScalar(spirit ? 1.07 : 1);
    const body = new THREE.Group(); g.add(body);
    const cy = 0.6;
    /* slimmer than before and tipped chest-up, so it stands proud instead of squatting */
    const bgeo = duckBodyGeo(K, 0.49, 0.43, 0.72, 0.55, 0.42, spirit ? mix(C.body, C.glow, 0.3) : C.body, spirit ? mix(C.belly, 0xffffff, 0.5) : C.belly);
    const torso = part(bgeo, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 } : {}) });
    torso.position.set(0, cy, -0.12); torso.rotation.x = -0.14; body.add(torso);
    /* a longer neck carries the head high */
    const neck = part(new THREE.SphereGeometry(0.25, 24, 16), C.body, { part: 'belly', mat: softGlow }); neck.scale.set(1, 1.45, 1); neck.position.set(0, cy + 0.33, 0.3); body.add(neck);
    feetOn(K, body, spirit ? { x: 0.21, z: -0.1, k: 1.36, leg: 0.17 } : { x: 0.2, z: -0.1, k: 1.26, leg: 0.17 });
    const head = new THREE.Group(); head.position.set(0, cy + 0.47, 0.36); body.add(head);
    /* everything on the head is carried chin-up */
    const face = new THREE.Group(); face.rotation.x = -0.08; head.add(face);
    const skull = part(new THREE.SphereGeometry(0.38, 36, 26), C.body, { part: 'head', mat: softGlow }); skull.position.set(0, 0.2, 0.04); face.add(skull);
    /* the eyes sit behind the visor (the pages still blink them) */
    const eyes = eyesOn(K, face, [0.15, 0.32, 0.33], 0.9, C.body);
    const blush = [];
    /* a slimmer, longer bill with only a little flare */
    const { jaw, mouth } = billOn(K, face, [0, 0.15, 0.34], { w: 0.14, h: 0.05, l: 0.22, flare: 0.18 });
    const visor = visorOn(K, face, {
      c: [0, 0.2, 0.04], R: 0.4, w: 2.3, t1: 1.02, t2: 1.5, v: 0.2, notch: 0.06, tilt: 0,
      high: spirit ? 0x221a52 : 0x161b33, low: spirit ? 0x8f7dff : 0x5b4fb0,
      mat: spirit ? { emissive: new THREE.Color(0x6b5cff), emissiveIntensity: 0.22 } : { emissive: new THREE.Color(0x3a3470), emissiveIntensity: 0.15 }
    });
    let scan = null;
    if (spirit) {
      /* a glowing scan line runs across the ascended visor */
      const pts = []; for (let i = 0; i <= 24; i++) { const ph = Math.PI / 2 - 1.1 + 2.2 * i / 24; pts.push(visor.at((visor.top(ph) + visor.bot(ph)) / 2, ph, 0.404)); }
      scan = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.009, 4), basic(0xffffff, { transparent: true, opacity: 0.9 }));
      visor.g.add(scan);
    }
    /* the fedora is the crest (the page rocks it gently), tipped low over the visor at a rakish angle */
    const crest = hatOn(K, face, spirit
      ? { y: 0.55, z: 0.0, rx: 0.2, rz: -0.2, k: 0.98, mat: softGlow, band: C.band, bandMat: { emissive: new THREE.Color(C.band), emissiveIntensity: 0.3 } }
      : { y: 0.54, z: 0.01, rx: 0.22, rz: -0.22, k: 0.98 });
    collarOn(K, body, {
      y: cy + 0.24, flare: 0.5, color: spirit ? 0x3b2f78 : C.spy, mat: spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } : null,
      flaps: [[-0.2, 0.42, -1.05, 1.25], [0.2, 0.42, 1.05, 1.25], [-0.22, 0.24, -1.9, 1.3], [0.22, 0.24, 1.9, 1.3]]
    });
    earpieceOn(K, face, { at: [-0.35, 0.2, 0.08], len: 0.22, color: C.band, mat: spirit ? { emissive: new THREE.Color(C.band), emissiveIntensity: 0.4 } : null });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.userData.s = s; body.add(w);
      if (spirit) {
        /* spread spirit wing: navy at the root through violet to glowing white tips, scalloped trailing edge */
        w.position.set(0.4 * s, cy + 0.14, 0.0);
        const fan = new THREE.Group(); fan.rotation.set(0, 0.35 * s, -0.32 * s); fan.scale.setScalar(1.12); w.add(fan);
        const sh = new THREE.Shape(), P = (x, y) => [x * s, y];
        sh.moveTo(...P(0, 0.12));
        sh.quadraticCurveTo(...P(0.38, 0.38), ...P(0.86, 0.42));
        sh.quadraticCurveTo(...P(0.8, 0.26), ...P(0.68, 0.22));
        sh.quadraticCurveTo(...P(0.7, 0.07), ...P(0.54, 0.06));
        sh.quadraticCurveTo(...P(0.52, -0.09), ...P(0.36, -0.08));
        sh.quadraticCurveTo(...P(0.3, -0.22), ...P(0.15, -0.16));
        sh.quadraticCurveTo(...P(-0.02, -0.1), ...P(0, 0.12));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, curveSegments: 5 });
        geo.computeBoundingBox(); const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2, cyw = (geo.boundingBox.min.y + geo.boundingBox.max.y) / 2;
        geo.center();
        {
          const p = geo.attributes.position, col = new Float32Array(p.count * 3), hx = (geo.boundingBox.max.x - geo.boundingBox.min.x) / 2;
          const root = new THREE.Color(0x3b2f78), midC = new THREE.Color(C.band), tip = new THREE.Color(0xf4f0ff), t = new THREE.Color();
          for (let i = 0; i < p.count; i++) { const k = (p.getX(i) * s / hx + 1) / 2; if (k < 0.55) t.copy(root).lerp(midC, smooth(0.05, 0.55, k)); else t.copy(midC).lerp(tip, smooth(0.6, 0.95, k)); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
          geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        }
        const wing = part(geo, 0xffffff, { part: 'wing', ow: 1.05, mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.16 } });
        wing.position.set(cx, cyw - 0.02, -0.12); fan.add(wing);
      } else {
        /* folded wing along the side, its primaries dipped in agent navy */
        w.position.set(0.43 * s, cy + 0.12, 0.08);
        const geo = new THREE.SphereGeometry(1, 16, 12);
        {
          const p = geo.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(mix(C.body, C.belly, 0.4)), bb = new THREE.Color(C.spy), t = new THREE.Color();
          for (let i = 0; i < p.count; i++) { t.copy(a).lerp(bb, smooth(-0.25, -0.85, p.getZ(i))); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
          geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        }
        const m = part(geo, 0xffffff, { part: 'wing', mat: { vertexColors: true } }); m.scale.set(0.07, 0.18, 0.42); m.position.set(-0.02 * s, -0.04, -0.27); m.rotation.x = 0.34; m.rotation.y = 0.2 * s; w.add(m);
      }
      wings.push(w);
    }
    /* pointed upturned duck tail with one curled feather on top */
    const tail = new THREE.Group(); tail.position.set(0, cy + 0.2, -0.76); body.add(tail);
    const tp = part(tailTuftGeo(THREE), spirit ? mix(C.body, C.glow, 0.25) : C.body, { part: 'tail', ow: 1.1, mat: glowMat });
    tp.scale.set(0.17, 0.27, 0.1); tp.position.set(0, 0.1, 0); tp.rotation.x = -0.65; tail.add(tp);
    const curlR = spirit ? 0.13 : 0.09;
    const curl = part(new THREE.TorusGeometry(curlR, spirit ? 0.032 : 0.028, 6, 16, Math.PI * 1.55), spirit ? C.glow : C.spy, { part: 'tail', ow: 1.15, mat: glowMat });
    curl.rotation.set(0, Math.PI / 2, 0.3); curl.position.set(0, 0.28 + curlR * 0.7, -0.17); tail.add(curl);
    /* round off the curl's open ends so its ink shell never shows through */
    const capG = new THREE.SphereGeometry(spirit ? 0.032 : 0.028, 6, 4);
    for (const a of [0, Math.PI * 1.55]) { const cap = part(capG, spirit ? C.glow : C.spy, { part: 'tail', ow: 1.15, mat: glowMat }); cap.position.set(Math.cos(a) * curlR, Math.sin(a) * curlR, 0); curl.add(cap); }
    /* a skinny agent's tie down the white shirt-front of the chest: navy, glowing violet once ascended */
    {
      const tie = new THREE.Group(); tie.position.set(0, cy + 0.27, 0.56); tie.rotation.x = 0.1; body.add(tie);
      const tieMat = spirit ? { emissive: new THREE.Color(0x6b5cff), emissiveIntensity: 0.25 } : null, tieCol = spirit ? 0x5a4bc8 : C.spy;
      const knot = part(new THREE.CylinderGeometry(0.045, 0.03, 0.06, 4), tieCol, { part: 'belly', ow: 1.15, mat: tieMat }); knot.rotation.y = Math.PI / 4; knot.scale.z = 0.5; tie.add(knot);
      const sh = new THREE.Shape(); sh.moveTo(-0.028, 0); sh.lineTo(0.028, 0); sh.lineTo(0.055, -0.26); sh.lineTo(0, -0.32); sh.lineTo(-0.055, -0.26); sh.lineTo(-0.028, 0);
      const bladeG = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
      const blade = part(bladeG, tieCol, { part: 'belly', ow: 1.08, mat: tieMat }); blade.position.set(0, -0.03, 0.0); blade.rotation.x = -0.12; tie.add(blade);
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.018), basic(spirit ? 0xffffff : C.band)); stripe.position.set(0, -0.16, 0.022); stripe.rotation.set(-0.12, 0, 0.5); tie.add(stripe);
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.88, 0); face.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.12, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);

    let update;
    if (spirit) {
      const halo = new THREE.Group(); halo.position.set(0, 1.12, -0.62); g.add(halo);
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.78, 0.84, 48), basic(C.glow, { transparent: true, opacity: 0.75, side: THREE.DoubleSide })));
      const dG = new THREE.OctahedronGeometry(0.045);
      for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(dG, basic(C.glow)); const a = i / 4 * Math.PI * 2 + Math.PI / 4; d.position.set(Math.cos(a) * 0.81, Math.sin(a) * 0.81, 0); d.scale.set(1, 1.6, 0.5); d.rotation.z = a; halo.add(d); }
      K.fx(halo);
      const motes = [], mG = new THREE.OctahedronGeometry(0.04);
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(mG, basic(i % 2 ? 0xffffff : C.glow, { transparent: true, opacity: 0.9 })); g.add(f); K.fx(f); motes.push(f); }
      update = now => {
        halo.rotation.z = now * 0.3;
        motes.forEach((f, i) => { const a = now * 0.7 + i * 1.047; f.position.set(Math.cos(a) * 1.15, 0.75 + Math.sin(now * 1.6 + i * 2) * 0.28, Math.sin(a) * 1.15); f.rotation.y = now * 2; f.material.opacity = 0.55 + 0.4 * Math.sin(now * 2 + i); });
        glintPulse(visor.glints, now, 3.6, 0.45);
        const k = (now * 0.8) % 1; scan.rotation.x = (k - 0.5) * 0.26; scan.material.opacity = 0.35 + 0.6 * Math.sin(k * Math.PI);
      };
    } else {
      update = now => { glintPulse(visor.glints, now, 4.5, 0.55); curl.rotation.x = Math.sin(now * 2.2) * 0.08; };
    }
    return { g, body, centerY: cy, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: spirit, pitchK: spirit ? 0.9 : 1, footprint: spirit ? 1.15 : 1.1, bouncy: 1, headDown: 0.06, update };
  }

  LP.duck = {
    label: '密探灵鸭', name: '小谍', element: '水',
    exclusive: { owner: '碟中谍' },
    voice: { pitch: 520, type: 'square' },
    egg: { shell: 0xfff6e4, spot: 0xf59a35, glow: 0xc7beff },
    hatchLine: '嘎！代号小谍，前来报到！',
    lines: {
      head: ['嘎！', '墨镜别碰歪了', '今晚打几局？嘎～', '嘘…我在执行秘密任务'],
      belly: ['嘎嘎嘎好痒', '肚子圆是伪装！', '别戳，要暴露位置了'],
      wing: ['扑棱棱！', '翅膀热身中', '这是机密翅膀，轻点摸'],
      tail: ['别揪我的小卷毛！', '哼，原地转身甩掉跟踪'],
      pet: ['嘎…好舒服', '主人最好了', '情报：我很喜欢你'],
      eat: ['嘎呜～好甜', '灵果已安全接收', '嗝～'],
      catch: ['目标已拦截！', '这球逃不过我的眼睛', '再来一个！'],
      miss: ['目标溜走了…', '墨镜挡视线啦', '飞太远啦']
    },
    stageNotes: {
      baby: '毛茸茸的鹅黄小鸭：圆脑袋高高抬着，一双眼角压低的锐利小眼睛，头顶三根往后梳的尖翘呆毛，短扁嘴，迷你墨镜推在额头上，一副随时出任务的机灵样。',
      adult: '挺胸抬头的白色特工鸭，身子修长前高后翘：一圈藏青包脸护目墨镜泛着紫光，藏青礼帽压低斜戴，竖起的风衣立领，胸前一条藏青细领带，脸侧一只淡紫耳麦拖着卷线；翅尖染成藏青，尾巴上翘一根藏青卷羽。',
      ascend: '化形后的特工鸭：护目镜亮起淡紫灵光，一道扫描光来回扫过；双翅展开，从藏青渐变到淡紫、羽尖发白；礼帽换上发光帽带，领带亮起淡紫灵光，身后一圈光环，几点光尘环绕。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : buildGrown(K, stage); }
  };
})();
