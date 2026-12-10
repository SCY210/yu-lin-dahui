/* 密探灵鸭 — a chubby spirit duck on a secret mission, gifted to 碟中谍: sly half-lidded eyes, a pair of navy shades and,
   once grown, a little spy fedora. See pets/CONTRACT.md for what build() must return. */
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
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6), basic(0xff9a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.7 * s; head.add(b); out.push(b);
    }
    return out;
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
    /* the duckling's lids only skim the top of the eye, lid line level: curious rather than sleepy */
    const eyes = eyesOn(K, head, [0.17, 0.32, 0.45], 1.4, C.fluff, { lid: 0.9, lift: -0.05 });
    const blush = blushOn(K, head, [0.3, 0.16, 0.37], 0.085);
    const { jaw, mouth } = billOn(K, head, [0, 0.13, 0.42], { w: 0.17, h: 0.048, l: 0.11, flare: 0.42 });
    const crest = new THREE.Group(); crest.position.set(0, 0.66, -0.04); head.add(crest);
    const fG = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < 3; i++) {
      const k = i - 1, f = part(fG, C.fluff, { part: 'head', ow: 1.16 });
      const L = 0.11 - Math.abs(k) * 0.025; f.scale.set(0.045, L, 0.04);
      f.rotation.z = -k * 0.6; f.position.set(Math.sin(k * 0.6) * L * 0.8, Math.cos(k * 0.6) * L * 0.8, 0); crest.add(f);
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
    return { g, body, centerY: 0.55, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.95, bouncy: 1.4, update };
  }

  /* ---------- 成年 / 化形: long boat-shaped duck, head at the front, big spoon bill, spy fedora ---------- */
  function buildGrown(K, stage) {
    const { THREE, part, basic, vgrad, mix } = K;
    const spirit = stage === 'ascend';
    const glowMat = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.2 } : null;
    const softGlow = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.06 } : null;
    const g = new THREE.Group(); g.scale.setScalar(spirit ? 1.07 : 1);
    const body = new THREE.Group(); g.add(body);
    const cy = 0.58;
    const bgeo = duckBodyGeo(K, 0.55, 0.42, 0.72, 0.5, 0.38, spirit ? mix(C.body, C.glow, 0.3) : C.body, spirit ? mix(C.belly, 0xffffff, 0.5) : C.belly);
    const torso = part(bgeo, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 } : {}) });
    torso.position.set(0, cy, -0.12); body.add(torso);
    /* short thick neck joining head and body */
    const neck = part(new THREE.SphereGeometry(0.27, 24, 16), C.body, { part: 'belly', mat: softGlow }); neck.scale.set(1, 1.1, 1); neck.position.set(0, cy + 0.26, 0.3); body.add(neck);
    feetOn(K, body, spirit ? { x: 0.22, z: -0.12, k: 1.42, leg: 0.15 } : { x: 0.21, z: -0.12, k: 1.3, leg: 0.15 });
    const head = new THREE.Group(); head.position.set(0, cy + 0.36, 0.36); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.4, 36, 26), C.body, { part: 'head', mat: softGlow }); skull.position.set(0, 0.2, 0.04); head.add(skull);
    const eyes = eyesOn(K, head, [0.155, spirit ? 0.31 : 0.33, spirit ? 0.39 : 0.385], 1.08, C.body);
    const blush = blushOn(K, head, [0.27, 0.16, 0.33], 0.072);
    const { jaw, mouth } = billOn(K, head, [0, 0.12, 0.38], { w: 0.19, h: 0.055, l: 0.17, flare: 0.45 });
    /* the fedora is the crest (the page rocks it gently); adult wears the shades slid down onto the bill to peek over them */
    const crest = hatOn(K, head, spirit
      ? { y: 0.565, z: -0.02, rx: -0.12, rz: -0.14, k: 0.98, mat: softGlow, band: C.band, bandMat: { emissive: new THREE.Color(C.band), emissiveIntensity: 0.25 } }
      : { y: 0.56, z: 0.0, rx: 0.1, rz: -0.16, k: 1 });
    const shades = spirit
      ? shadesOn(K, head, { y: 0.31, z: 0.43, tilt: 0, r: 0.092, gap: 0.15, R: 0.4, worn: true, rim: C.glow, arms: 0.2 })
      /* adult: shades pushed down the face, covering only the lower half of the eyes so it peeks over them */
      : shadesOn(K, head, { y: 0.275, z: 0.445, tilt: 0.12, roll: -0.05, r: 0.074, gap: 0.15, R: 0.4, arms: 0.2 });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.userData.s = s; body.add(w);
      if (spirit) {
        /* spread spirit wing facing forward: one clean cartoon wing with a scalloped trailing edge */
        w.position.set(0.42 * s, cy + 0.12, 0.02);
        const fan = new THREE.Group(); fan.rotation.set(0, 0.35 * s, -0.3 * s); w.add(fan);   /* tips swept back so the wing never shows edge-on as a sliver from the side */
        const sh = new THREE.Shape(), P = (x, y) => [x * s, y];
        sh.moveTo(...P(0, 0.12));
        sh.quadraticCurveTo(...P(0.36, 0.34), ...P(0.8, 0.36));
        sh.quadraticCurveTo(...P(0.76, 0.22), ...P(0.64, 0.2));
        sh.quadraticCurveTo(...P(0.64, 0.06), ...P(0.5, 0.06));
        sh.quadraticCurveTo(...P(0.48, -0.08), ...P(0.34, -0.07));
        sh.quadraticCurveTo(...P(0.28, -0.2), ...P(0.14, -0.15));
        sh.quadraticCurveTo(...P(-0.02, -0.1), ...P(0, 0.12));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, curveSegments: 5 });
        geo.computeBoundingBox(); const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2, cyw = (geo.boundingBox.min.y + geo.boundingBox.max.y) / 2;
        geo.center(); vgrad(geo, C.glow, C.body, -0.16, 0.12);
        { /* the outer wing tips take the hat-band lavender */
          const p = geo.attributes.position, cl = geo.attributes.color, tc = new THREE.Color(C.band), t = new THREE.Color(), hx = (geo.boundingBox.max.x - geo.boundingBox.min.x) / 2;
          for (let i = 0; i < p.count; i++) { const k = smooth(0.35, 0.85, p.getX(i) * s / hx); t.setRGB(cl.getX(i), cl.getY(i), cl.getZ(i)).lerp(tc, k); cl.setXYZ(i, t.r, t.g, t.b); }
        }
        const wing = part(geo, 0xffffff, { part: 'wing', ow: 1.05, mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } });
        wing.position.set(cx, cyw - 0.02, -0.12); fan.add(wing);
      } else {
        /* folded wing lying flat along the side, tip lifted toward the tail */
        w.position.set(0.47 * s, cy + 0.12, 0.08);
        const m = part(new THREE.SphereGeometry(1, 14, 10), mix(C.body, C.belly, 0.4), { part: 'wing' }); m.scale.set(0.07, 0.19, 0.38); m.position.set(-0.02 * s, -0.06, -0.26); m.rotation.x = 0.26; m.rotation.y = 0.2 * s; w.add(m);
      }
      wings.push(w);
    }
    /* pointed upturned duck tail with one curled feather on top */
    const tail = new THREE.Group(); tail.position.set(0, cy + 0.16, -0.78); body.add(tail);
    const tp = part(tailTuftGeo(THREE), spirit ? mix(C.body, C.glow, 0.25) : C.body, { part: 'tail', ow: 1.1, mat: glowMat });
    tp.scale.set(0.19, 0.25, 0.1); tp.position.set(0, 0.1, 0); tp.rotation.x = -0.55; tail.add(tp);
    const curlR = spirit ? 0.13 : 0.09;
    const curl = part(new THREE.TorusGeometry(curlR, spirit ? 0.032 : 0.028, 6, 16, Math.PI * 1.55), spirit ? C.glow : C.body, { part: 'tail', ow: 1.15, mat: glowMat });
    curl.rotation.set(0, Math.PI / 2, 0.3); curl.position.set(0, 0.26 + curlR * 0.7, -0.17); tail.add(curl);
    /* round off the curl's open ends so its ink shell never shows through */
    const capG = new THREE.SphereGeometry(spirit ? 0.032 : 0.028, 6, 4);
    for (const a of [0, Math.PI * 1.55]) { const cap = part(capG, spirit ? C.glow : C.body, { part: 'tail', ow: 1.15, mat: glowMat }); cap.position.set(Math.cos(a) * curlR, Math.sin(a) * curlR, 0); curl.add(cap); }
    if (!spirit) {
      /* a navy agent's bow tie under the bill, with a lavender knot */
      const tie = new THREE.Group(); tie.position.set(0, cy + 0.13, 0.545); tie.rotation.x = -0.45; body.add(tie);
      const wingG = new THREE.ConeGeometry(0.07, 0.13, 12); wingG.translate(0, -0.065, 0);
      for (const s of [-1, 1]) { const w = part(wingG, C.spy, { part: 'belly', ow: 1.1 }); w.scale.set(1, 1, 0.45); w.rotation.z = s * Math.PI / 2; w.position.x = 0.012 * s; tie.add(w); }
      const knot = part(new THREE.SphereGeometry(0.036, 12, 8), C.band, { part: 'belly', ow: 1.15 }); knot.scale.set(1, 1.1, 0.7); knot.position.z = 0.01; tie.add(knot);
    }
    if (spirit) {
      /* a lavender agent's scarf knotted at the neck, two tails streaming back in the spirit wind */
      const scarf = new THREE.Group(); scarf.position.set(0, cy + 0.2, 0.28); body.add(scarf);
      const ringG = new THREE.TorusGeometry(0.29, 0.05, 6, 16); ringG.scale(1, 1, 0.92);
      const ring = part(ringG, C.band, { part: 'belly', ow: 1.06, mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.15 } }); ring.rotation.x = Math.PI / 2 - 0.35; scarf.add(ring);
      const knot = part(new THREE.SphereGeometry(0.06, 8, 6), C.band, { part: 'belly', ow: 1.12 }); knot.position.set(0.16, -0.06, 0.22); scarf.add(knot);
      const ribG = new THREE.SphereGeometry(1, 8, 6); ribG.translate(0, -1, 0);
      const ribs = [];
      for (const [rz, rx, L] of [[0.5, 0.9, 0.3], [0.95, 0.6, 0.24]]) {
        const piv = new THREE.Group(); piv.position.copy(knot.position); scarf.add(piv);
        const rb = part(ribG, C.band, { part: 'belly', ow: 1.1, mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.15 } }); rb.scale.set(0.05, L / 2, 0.015); piv.rotation.set(-rx, 0, rz); piv.add(rb); ribs.push(piv);
      }
      curl.userData.ribs = ribs;
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.88, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.12, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);

    let update;
    if (spirit) {
      const halo = new THREE.Group(); halo.position.set(0, 1.06, -0.62); g.add(halo);
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.78, 0.84, 48), basic(C.glow, { transparent: true, opacity: 0.75, side: THREE.DoubleSide })));
      const dG = new THREE.OctahedronGeometry(0.045);
      for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(dG, basic(C.glow)); const a = i / 4 * Math.PI * 2 + Math.PI / 4; d.position.set(Math.cos(a) * 0.81, Math.sin(a) * 0.81, 0); d.scale.set(1, 1.6, 0.5); d.rotation.z = a; halo.add(d); }
      K.fx(halo);
      const motes = [], mG = new THREE.OctahedronGeometry(0.04);
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(mG, basic(i % 2 ? 0xffffff : C.glow, { transparent: true, opacity: 0.9 })); g.add(f); K.fx(f); motes.push(f); }
      update = now => {
        halo.rotation.z = now * 0.3;
        motes.forEach((f, i) => { const a = now * 0.7 + i * 1.047; f.position.set(Math.cos(a) * 1.15, 0.75 + Math.sin(now * 1.6 + i * 2) * 0.28, Math.sin(a) * 1.15); f.rotation.y = now * 2; f.material.opacity = 0.55 + 0.4 * Math.sin(now * 2 + i); });
        glintPulse(shades.glints, now, 3.6, 0.45);
        curl.userData.ribs.forEach((r, i) => { r.rotation.y = Math.sin(now * 3 + i * 1.3) * 0.18; });
      };
    } else {
      update = now => { glintPulse(shades.glints, now, 4.5, 0.55); curl.rotation.x = Math.sin(now * 2.2) * 0.08; };
    }
    return { g, body, centerY: cy, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: spirit, pitchK: spirit ? 0.9 : 1, footprint: spirit ? 1.15 : 1.1, bouncy: 1, update };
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
      baby: '毛茸茸的鹅黄小鸭，像只小黄鸭玩具：圆脑袋顶在身子前头，一双半眯的机灵眼，短宽扁嘴，屁股上翘一撮尾巴毛，迷你墨镜推在额头上。',
      adult: '白胖的大鸭子，身子像条小船前圆后翘：头戴一顶藏青小礼帽，圆墨镜滑到宽宽的橙色扁嘴上，半眯着眼从镜框上方偷瞄；翅膀贴在两侧，蹼掌稳稳踩地，尾巴上翘一根小卷羽。',
      ascend: '化形后稳稳站在石台上，还是那副前圆后翘的鸭子身形，一双更大的橙色蹼掌踩地：双翅向后展开、羽尖泛着淡紫灵光，礼帽换上发光帽带，墨镜正式戴好，颈间一条随风飘动的淡紫围巾，卷羽变大发光，身后一圈光环，几点光尘环绕。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : buildGrown(K, stage); }
  };
})();
