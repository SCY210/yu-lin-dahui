/* 焰尾灵狸 — fire-element pet. A small spirit cat whose ears and tail burn. See pets/CONTRACT.md and pets/ART.md. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* palette: orange fur (main), cream (light), flame gold->red (accent), plus ink */
  const C = {
    fur: 0xf2843c, fur2: 0xdc5a2c, cream: 0xfff1dc, earIn: 0xffc6ae, nose: 0x7a2c1e, mouth: 0x9a3426,
    f0: 0xfff4b0, f1: 0xffa733, f2: 0xf0461e, glow: 0xffd46a, iris: 0xffa23a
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
  /* unit flame tongue: teardrop lathe, base at the origin, widest (radius 1) a third of the way up, tip at y=1 leaning a little to +x.
     Colour runs pale gold at the base -> orange -> red at the tip. */
  function flameGeo(K, radial, rows) {
    const { THREE } = K, pts = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows; pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.85)), t)); }
    const geo = new THREE.LatheGeometry(pts, radial), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.12 * Math.pow(p.getY(i), 2.2));
    return paint(K, geo, [C.f0, C.f1, C.f2], (i, pos) => Math.pow(pos.getY(i), 0.8));
  }
  function makeFx(K) {
    return { flames: [], mats: [], motes: [], heat: 1, geo: flameGeo(K, 14, 12), moteGeo: new K.THREE.OctahedronGeometry(1, 0) };
  }
  /* a flame: the returned holder carries position/orientation (base at its origin, pointing +y); the mesh inside flickers in update() */
  function flame(K, fx, R, H, o) {
    o = o || {};
    const { THREE } = K, holder = new THREE.Group(), gi = o.glow || 0.35;
    const m = K.part(fx.geo, 0xffffff, { part: o.part, ow: o.ow || 1.1, mat: { vertexColors: true, emissive: new THREE.Color(0xff6a1a), emissiveIntensity: gi } });
    fx.mats.push({ mat: m.material, base: gi });
    m.scale.set(R, H, R * (o.flat || 1)); holder.add(m);
    const n = fx.flames.length;
    fx.flames.push({ m, R, H, F: o.flat || 1, ph: n * 1.71, sp: 7 + ((n * 0.37) % 1) * 4, sway: o.sway == null ? 0.08 : o.sway });
    return holder;
  }
  /* a rising ember mote (update() only moves and fades it) */
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.moteGeo, K.basic(o.color || C.f0, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.6, alpha: 0.85 }, o));
  }
  /* tapered tail: a tube whose rings are rescaled along the curve (linear r0->r1, or a custom radius profile o.prof(t)), plus a slightly fatter back-face tube as its ink outline */
  function tailTube(K, fx, pts, r0, r1, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 24, rad = o.rad || 12;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = (o.prof ? o.prof(t) : r0 + (r1 - r0) * t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.016), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }
  function attachFlameAtEnd(K, fx, parent, curve, R, H, o) {
    const end = curve.getPointAt(1), tan = curve.getTangentAt(1);
    const f = flame(K, fx, R, H, o); f.position.copy(end).addScaledVector(tan, -0.04); f.quaternion.setFromUnitVectors(K.V(0, 1, 0), tan); parent.add(f);
    return end.clone().addScaledVector(tan, H * 0.85);
  }

  /* ---------- head: skull is an ellipsoid {r, sx, sy, sz, cy}; features sit on its surface ---------- */
  const onSkull = (K, sk, yaw, pitch, d) => K.V(sk.r * sk.sx * Math.cos(pitch) * Math.sin(yaw) * d, sk.cy + sk.r * sk.sy * Math.sin(pitch) * d, sk.r * sk.sz * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  function skullOn(K, head, sk, color, mat) {
    const s = K.part(new K.THREE.SphereGeometry(sk.r, 32, 24), color, { part: 'head', mat });
    s.scale.set(sk.sx, sk.sy, sk.sz); s.position.y = sk.cy; head.add(s); return s;
  }
  /* big low-set eyes (ink rim, amber iris, black pupil, one highlight), a tiny nose and a little "w" mouth */
  function faceOn(K, head, sk, o) {
    const { THREE, basic, INK } = K, eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(onSkull(K, sk, o.eyeYaw * s, o.eyePitch, 0.985)); faceOut(e, o.eyeYaw * s * 0.9, o.eyePitch);
      const rim = new THREE.Mesh(new THREE.SphereGeometry(0.09 * z, 18, 14), basic(INK)); rim.scale.set(1, 1.16, 0.3); rim.position.z = -0.012 * z; e.add(rim);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.078 * z, 18, 14), basic(o.iris)); iris.scale.set(1, 1.16, 0.32); e.add(iris);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056 * z, 16, 12), basic(INK)); pupil.scale.set(1, 1.2, 0.4); pupil.position.set(0, -0.004 * z, 0.014 * z); e.add(pupil);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.027 * z, 10, 8), basic(0xffffff)); hl.position.set(0.024 * z, 0.036 * z, 0.034 * z); hl.scale.z = 0.5; e.add(hl);
      head.add(e); eyes.push(e);
      const b = new THREE.Mesh(new THREE.SphereGeometry(o.blushR, 12, 8), basic(0xff7a5c, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.copy(onSkull(K, sk, o.blushYaw * s, o.eyePitch - 0.3, 0.99)); faceOut(b, o.blushYaw * s, o.eyePitch - 0.3); head.add(b); blush.push(b);
    }
    const k = o.k || 1, np = o.nosePitch;
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028 * k, 12, 8), basic(C.nose)); nose.scale.set(1.35, 0.85, 0.6);
    nose.position.copy(onSkull(K, sk, 0, np, 1.0)); faceOut(nose, 0, np); head.add(nose);
    const w = new THREE.Group(); w.position.copy(onSkull(K, sk, 0, np - 0.06 * k, 1.003)); faceOut(w, 0, np - 0.06 * k); head.add(w);
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.02 * k, 0.0055 * k, 5, 12, Math.PI), basic(INK)); a.rotation.z = Math.PI; a.position.x = s * 0.02 * k; w.add(a); }
    /* jaw: a thin dark mouth disc lying flat; when the page tips it open its front edge drops below the "w" */
    const jaw = new THREE.Group(); jaw.position.copy(onSkull(K, sk, 0, np - 0.1 * k, 0.975)); head.add(jaw);
    const inside = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), basic(C.mouth)); inside.scale.set(0.034 * k, 0.003, 0.03 * k); jaw.add(inside);
    const mouth = new THREE.Object3D(); mouth.position.copy(onSkull(K, sk, 0, np - 0.1 * k, 1.0)); mouth.position.z += 0.06; head.add(mouth);
    return { eyes, blush, jaw, mouth };
  }
  /* forehead mark: one flat flame or a three-tongued 火 mark */
  function markOn(K, fx, head, sk, pitch, color, k, n) {
    const { THREE, basic } = K, grp = new THREE.Group(); grp.position.copy(onSkull(K, sk, 0, pitch, 0.99)); faceOut(grp, 0, pitch); head.add(grp);
    const mat = basic(color), list = n === 1 ? [[0, 0.045, 0.13, 0]] : [[0, 0.045, 0.14, 0], [-1, 0.028, 0.085, 0.5], [1, 0.028, 0.085, -0.5]];
    list.forEach(([x, r, h, rz]) => { const m = new THREE.Mesh(fx.geo, mat); m.scale.set(r * k, h * k, 0.016 * k); m.position.set(x * 0.05 * k, -0.05 * k + Math.abs(x) * 0.01, 0); m.rotation.z = rz; grp.add(m); });
    return grp;
  }
  /* ears are the "wings": they fan outward when the page flaps them */
  function earOn(K, fx, head, sk, side, o) {
    const { THREE, part, vgrad } = K;
    const w = new THREE.Group(); w.position.copy(onSkull(K, sk, o.yaw * side, o.pitch, 0.84));
    w.userData.s = -side; /* page sets rotation.z = s * angle; for an upright ear this sign makes a positive angle tip it outward */
    head.add(w);
    const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(-0.1, side * o.turn, -side * o.tilt); w.add(eb);
    if (o.kind === 'round') {
      const ear = part(new THREE.SphereGeometry(1, 18, 14), o.color, { part: 'wing', ow: 1.1 });
      ear.scale.set(o.r, o.h * 0.5, o.r * 0.45); ear.position.y = o.h * 0.45; eb.add(ear);
      const inner = part(new THREE.SphereGeometry(1, 14, 10), C.earIn, { part: 'wing', outline: false }); inner.scale.set(o.r * 0.6, o.h * 0.32, o.r * 0.2); inner.position.set(0, o.h * 0.42, o.r * 0.32); eb.add(inner);
    } else {
      const geo = new THREE.ConeGeometry(o.r, o.h, 18); geo.translate(0, o.h / 2, 0); if (o.tip) vgrad(geo, o.color, o.tip, o.h * 0.45, o.h);
      const ear = part(geo, o.tip ? 0xffffff : o.color, { part: 'wing', ow: 1.1, mat: Object.assign(o.tip ? { vertexColors: true } : {}, o.mat || {}) }); ear.scale.z = 0.5; eb.add(ear);
      const hi = o.h * 0.68, ig = new THREE.ConeGeometry(o.r * 0.58, hi, 14); ig.translate(0, hi / 2, 0);
      const inner = part(ig, C.earIn, { part: 'wing', outline: false }); inner.scale.z = 0.35; inner.position.set(0, o.h * 0.06, o.r * 0.3); inner.rotation.x = -Math.atan(0.25 * o.r / o.h); eb.add(inner);
    }
    if (o.fH) { const f = flame(K, fx, o.fR, o.fH, { part: 'wing', glow: o.glow, flat: 0.75, sway: 0.1 }); f.position.y = o.h * 0.8; eb.add(f); }
    return w;
  }
  /* per-frame: flames flicker and sway, glow pulses, ember motes rise and fade; heat follows sleep / petting / mood */
  function animate(fx, extra) {
    return (now, dt, s) => {
      const want = s.sleep ? 0.55 : (s.pet || s.mood === 'win') ? 1.25 : s.mood === 'lose' ? 0.8 : 1;
      fx.heat += (want - fx.heat) * Math.min(1, (dt || 0.016) * 3);
      const H = fx.heat;
      for (const f of fx.flames) {
        const w = 0.6 * Math.sin(now * f.sp + f.ph) + 0.4 * Math.sin(now * f.sp * 2.3 + f.ph * 1.7), side = (1 - 0.05 * w) * (0.7 + 0.3 * H);
        f.m.scale.set(f.R * side, f.H * H * (1 + 0.12 * w), f.R * f.F * side);
        f.m.rotation.z = Math.sin(now * f.sp * 0.45 + f.ph) * f.sway;
        f.m.rotation.x = Math.cos(now * f.sp * 0.38 + f.ph * 1.3) * f.sway * 0.7;
      }
      const pulse = 0.85 + 0.15 * Math.sin(now * 6);
      for (const g of fx.mats) g.mat.emissiveIntensity = g.base * pulse * H;
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.7)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : p.alpha) * Math.min(1, H);
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a sitting ember-ball cub with a candle flame on its crown ---------- */
  function buildBaby(K) {
    const { THREE, part, mix, vgrad, V } = K, fx = makeFx(K);
    const soft = c => mix(c, 0xffffff, 0.16);
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const ball = part(vgrad(new THREE.SphereGeometry(0.56, 32, 24), C.cream, soft(C.fur), -0.56, -0.25), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    ball.scale.set(1.08, 0.96, 1); ball.position.y = 0.54; body.add(ball);
    const bib = part(new THREE.SphereGeometry(0.32, 22, 16), C.cream, { part: 'belly', outline: false }); bib.scale.set(0.95, 0.8, 0.45); bib.position.set(0, 0.42, 0.44); body.add(bib);
    /* chubby paws: two round front mittens and two big hind feet, flat on the ground */
    for (const s of [-1, 1]) {
      const hf = part(new THREE.SphereGeometry(0.13, 18, 14), C.cream, { ow: 1.1 }); hf.scale.set(1, 0.62, 1.3); hf.position.set(0.33 * s, 0.08, 0.16); hf.rotation.y = 0.35 * s; body.add(hf);
      const fp = part(new THREE.SphereGeometry(0.12, 18, 14), C.cream, { ow: 1.1 }); fp.scale.set(1, 0.8, 1.1); fp.position.set(0.15 * s, 0.09, 0.42); body.add(fp);
    }
    const head = new THREE.Group(); head.position.set(0, 0.66, 0.05); body.add(head);
    const sk = { r: 0.48, sx: 1.08, sy: 0.94, sz: 0.97, cy: 0.2 };
    skullOn(K, head, sk, soft(C.fur));
    const { eyes, blush, jaw, mouth } = faceOn(K, head, sk, { eye: 1.5, eyeYaw: 0.45, eyePitch: -0.06, iris: C.iris, blushR: 0.085, blushYaw: 0.72, nosePitch: -0.26, k: 1 });
    const wings = [-1, 1].map(s => earOn(K, fx, head, sk, s, { kind: 'point', yaw: 0.9, pitch: 0.78, r: 0.16, h: 0.26, tilt: 0.3, turn: 0.25, color: soft(C.fur), tip: C.fur2 }));
    /* candle-flame tuft on the crown */
    const crest = new THREE.Group(); crest.position.copy(onSkull(K, sk, 0, 1.3, 0.97)); head.add(crest);
    const tg = new THREE.ConeGeometry(0.06, 0.12, 12); tg.translate(0, 0.06, 0);
    crest.add(part(tg, soft(C.fur), { part: 'head', ow: 1.15 }));
    const cf = flame(K, fx, 0.09, 0.32, { part: 'head', glow: 0.45, sway: 0.12 }); cf.position.y = 0.08; crest.add(cf);
    mote(K, fx, crest, { x: 0, y: 0.32, z: 0, rise: 0.35, size: 0.022, sp: 0.7, drift: 0.04 });
    /* a little curled tail rising beside the body, its tip burning like a matchstick */
    const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.38); body.add(tail);
    const tt = tailTube(K, fx, [V(0, 0, 0), V(0.1, 0.1, -0.18), V(0.3, 0.34, -0.2), V(0.42, 0.6, -0.1), V(0.45, 0.74, -0.02)], 0.1, 0.06, [soft(C.fur), soft(C.fur), C.fur2], { part: 'tail', segs: 18, rad: 10 });
    tail.add(tt.m);
    attachFlameAtEnd(K, fx, tail, tt.curve, 0.07, 0.2, { part: 'tail', glow: 0.45, sway: 0.12 });
    const top = new THREE.Object3D(); top.position.set(0, 1.05, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.15, 0.14, 0.5); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    return { g, body, centerY: 0.54, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.85, bouncy: 1.45, update: animate(fx) };
  }

  /* ---------- 成年: a chubby four-legged cat standing proud: big flame-tipped ears, 火 mark, a tail sweeping up from the rump into a flame ---------- */
  function buildAdult(K) {
    const { THREE, part, vgrad, V } = K, fx = makeFx(K);
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const torso = part(vgrad(new THREE.SphereGeometry(0.52, 32, 24), C.cream, C.fur, -0.46, -0.18), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    torso.scale.set(1, 0.9, 1.12); torso.position.set(0, 0.6, -0.1); body.add(torso);
    const chest = part(new THREE.SphereGeometry(0.32, 22, 16), C.cream, { part: 'belly', outline: false }); chest.scale.set(1, 1.05, 0.5); chest.position.set(0, 0.6, 0.38); body.add(chest);
    /* short, thick, rounded legs: fur on top fading to cream paws, sitting flat on the ground */
    for (const s of [-1, 1]) for (const [x, z] of [[0.27, 0.2], [0.3, -0.38]]) {
      const leg = part(vgrad(new THREE.SphereGeometry(0.16, 18, 14), C.cream, C.fur, -0.08, 0.02), 0xffffff, { ow: 1.08, mat: { vertexColors: true } });
      leg.scale.set(1, 1.05, 1.15); leg.position.set(x * s, 0.165, z); body.add(leg);
    }
    const head = new THREE.Group(); head.position.set(0, 1.0, 0.22); body.add(head);
    const sk = { r: 0.48, sx: 1.1, sy: 0.95, sz: 0.97, cy: 0.16 };
    skullOn(K, head, sk, C.fur);
    const { eyes, blush, jaw, mouth } = faceOn(K, head, sk, { eye: 1.2, eyeYaw: 0.42, eyePitch: -0.06, iris: C.iris, blushR: 0.075, blushYaw: 0.72, nosePitch: -0.26, k: 1 });
    markOn(K, fx, head, sk, 0.42, C.f1, 1, 3);
    const wings = [-1, 1].map(s => earOn(K, fx, head, sk, s, { kind: 'point', yaw: 0.92, pitch: 0.74, r: 0.18, h: 0.4, tilt: 0.2, turn: 0.25, color: C.fur, tip: C.fur2, fR: 0.075, fH: 0.22 }));
    /* one bushy tail: starts inside the rump, swells in the middle, sweeps back and up and burns at the end */
    const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.42); body.add(tail);
    const tt = tailTube(K, fx, [V(0, 0, 0), V(0, 0.1, -0.34), V(0.08, 0.38, -0.6), V(0.18, 0.7, -0.6), V(0.24, 0.94, -0.48)], 0, 0, [C.fur, C.fur, C.fur2],
      { part: 'tail', segs: 28, prof: t => 0.12 + 0.09 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.02 * t });
    tail.add(tt.m);
    const tip = attachFlameAtEnd(K, fx, tail, tt.curve, 0.17, 0.44, { part: 'tail', glow: 0.4, sway: 0.1 });
    for (let i = 0; i < 2; i++) mote(K, fx, tail, { x: tip.x, y: tip.y - 0.08, z: tip.z, rise: 0.4, size: 0.024, sp: 0.55 + i * 0.2, drift: 0.05, color: i ? C.f1 : C.f0 });
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.27, 0.25, 0.36); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.1, bouncy: 1, update: animate(fx) };
  }

  /* ---------- 化形: floating, glowing spirit cat — two bushy flame tails spread like wings, one fire wheel behind ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, vgrad, V } = K, fx = makeFx(K);
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(0xff6a2a), emissiveIntensity: 0.1 };
    const tgeo = paint(K, new THREE.SphereGeometry(0.5, 32, 24), [C.cream, C.fur, C.fur], (i, p) => (p.getY(i) + 0.48) / 0.5);
    const torso = part(tgeo, 0xffffff, { part: 'belly', mat: Object.assign({ vertexColors: true }, glowMat) });
    fx.mats.push({ mat: torso.material, base: 0.1 });
    torso.scale.set(0.95, 0.95, 1); torso.position.set(0, 0.58, -0.05); body.add(torso);
    const chest = part(new THREE.SphereGeometry(0.3, 22, 16), C.cream, { part: 'belly', outline: false }); chest.scale.set(1, 1.05, 0.5); chest.position.set(0, 0.58, 0.33); body.add(chest);
    /* paws tucked up as it floats */
    for (const s of [-1, 1]) {
      const fp = part(vgrad(new THREE.SphereGeometry(0.13, 18, 14), C.cream, C.fur, -0.07, 0.02), 0xffffff, { ow: 1.08, mat: { vertexColors: true } }); fp.scale.set(1, 1.1, 1.05); fp.position.set(0.2 * s, 0.2, 0.3); body.add(fp);
      const hf = part(vgrad(new THREE.SphereGeometry(0.14, 18, 14), C.cream, C.fur, -0.06, 0.03), 0xffffff, { ow: 1.08, mat: { vertexColors: true } }); hf.scale.set(1, 1, 1.15); hf.position.set(0.33 * s, 0.22, -0.12); body.add(hf);
    }
    const head = new THREE.Group(); head.position.set(0, 0.98, 0.1); body.add(head);
    const sk = { r: 0.48, sx: 1.1, sy: 0.95, sz: 0.97, cy: 0.16 };
    skullOn(K, head, sk, C.fur, glowMat);
    const { eyes, blush, jaw, mouth } = faceOn(K, head, sk, { eye: 1.2, eyeYaw: 0.42, eyePitch: -0.06, iris: 0xffcc33, blushR: 0.075, blushYaw: 0.72, nosePitch: -0.26, k: 1 });
    markOn(K, fx, head, sk, 0.42, C.glow, 1.1, 3);
    const wings = [-1, 1].map(s => earOn(K, fx, head, sk, s, { kind: 'point', yaw: 0.92, pitch: 0.74, r: 0.18, h: 0.44, tilt: -0.14, turn: 0.25, color: C.fur, tip: C.f1, mat: glowMat }));
    /* two bushy fox-like flame tails: thick at the rump, swelling, then curving out to either side at shoulder height like wings of fire */
    const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.3); body.add(tail);
    for (const k of [-1, 1]) {
      const tt = tailTube(K, fx, [V(0, 0, 0), V(k * 0.14, 0.06, -0.28), V(k * 0.5, 0.24, -0.42), V(k * 0.82, 0.5, -0.36), V(k * 0.96, 0.86, -0.24)], 0, 0, [C.fur, C.f1, C.f0],
        { part: 'tail', segs: 30, rad: 14, prof: t => 0.15 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.08)) - 0.03 * t, mat: { emissive: new THREE.Color(0xff6a1a), emissiveIntensity: 0.18 } });
      tail.add(tt.m);
      attachFlameAtEnd(K, fx, tail, tt.curve, 0.25, 0.62, { part: 'tail', glow: 0.5, sway: 0.08 });
    }
    /* one clean fire wheel behind, with a few flame tongues trailing round its rim */
    const wheel = new THREE.Group(); wheel.position.set(0, 1.22, -1.15); g.add(wheel);
    const ringMat = basic(C.f1, { transparent: true, opacity: 0.75 });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.045, 10, 96), ringMat));
    const ring2 = basic(C.glow, { transparent: true, opacity: 0.4 });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.014, 6, 80), ring2));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.4, r = 0.7 + (i % 2) * 0.2;
      mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 3) * 0.15, z: Math.sin(a) * r * 0.7, rise: 1.4, size: 0.035, sp: 0.25 + (i % 3) * 0.07, drift: 0.07, alpha: 0.7, color: i % 2 ? C.glow : C.f0 });
    }
    const top = new THREE.Object3D(); top.position.set(0, 1.08, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.18, 0.28, 0.42); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const update = animate(fx, (now, dt, s, H) => {
      wheel.rotation.z = now * 0.6;
      ringMat.opacity = Math.min(0.9, (0.6 + 0.15 * Math.sin(now * 3)) * H);
    });
    return { g, body, centerY: 0.58, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0.34, hover: true, pitchK: 0.88, footprint: 0.85, bouncy: 1, update };
  }

  LP.fire = {
    label: '焰尾灵狸', name: '焰团', element: '火',
    voice: { pitch: 1500, type: 'triangle' },
    egg: { shell: 0xf4995d, spot: 0xb3391f, glow: 0xffa733 },   /* fur lightened ~17%, a deep ember red, the flame orange */
    lines: {
      head: ['呼噜～', '小心头顶的火苗，别吹灭啦', '今晚打几局？', '喵呜～暖不暖？'],
      belly: ['肚子暖烘烘的！', '哈哈好痒，要冒火星了', '别戳啦，会打出火嗝的'],
      wing: ['耳朵尖烫，别乱捏！', '呼呼，扇扇小火苗', '耳朵一扇，火星乱飞'],
      tail: ['尾巴着火了？本来就着着呢！', '别拽，会烫手的！', '哼，转一圈烤烤你'],
      pet: ['呼噜呼噜…', '好暖和…', '主人的手也暖暖的'],
      eat: ['好甜！烤一下更香', '嗝～冒了个小火星', '灵果最好吃了'],
      catch: ['接住啦！羽毛没烧着！', '我也会接杀球！', '再来一个！'],
      night: ['Zzz…（火苗小小的）']
    },
    stageNotes: {
      baby: '坐着的圆滚滚小火团，小尖耳朵、肉乎乎的小爪子，头顶一簇蜡烛似的小火苗，卷起的短尾巴尖冒着火星。',
      adult: '四条短粗腿神气地站着：尖耳朵尖燃着火，额头一个火字印，尾巴从屁股后一路扬起，末端烧成一大团火焰。',
      ascend: '离地悬浮、浑身微微发光，耳尖泛金，两条蓬松的大火尾从身后向两侧展开、像一对火翼，额心火印发亮，身后一圈旋转的火轮。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
