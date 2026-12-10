/* 樱冠六角 — a pink axolotl (墨西哥钝口螈 / ajolote), exclusive to 平抽女王. Its six external gills are styled as little
   sakura branches: a deep-pink stalk, petal-shaped filaments and a five-petal blossom at the tip.
   See pets/CONTRACT.md for what build() must return and pets/ART.md for the art rules. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    body: 0xf58fb4, belly: 0xffe4ec, gill: 0xe2488a, gill2: 0xff93bd, petal: 0xffc4dc, fin: 0xffc4da, rim: 0xe8779f, toe: 0xec8db0,
    cheek: 0xff6d95, mouth: 0x7c2445, tongue: 0xff8fb0, gold: 0xf3c24f, gem: 0xff4d8d, pearl: 0xfff4f8, glow: 0xffb4da
  };
  const PI = Math.PI;

  /* unit-sphere helper: shrink the cross-section toward -z (tails taper backwards) */
  function taperZ(geo, k) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const f = 1 - k * (1 - p.getZ(i)) / 2; p.setX(i, p.getX(i) * f); p.setY(i, p.getY(i) * f); }
    geo.computeVertexNormals(); return geo;
  }
  /* colour a geometry by a 0..1 parameter per vertex, through several stops */
  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(pos.getX(i), pos.getY(i), pos.getZ(i)))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* highest point of a (rotation.x-tilted) ellipsoid torso at depth z, so the dorsal fin can sit on the back */
  const topline = T => z => { const r = z - T.cz; return T.cy + T.sy * Math.sqrt(Math.max(0, 1 - (r / T.sz) ** 2)) - r * Math.sin(T.a); };

  /* ---------- shared, low-poly geometry for one build ---------- */
  function kitOf(K, glow) {
    const { THREE, INK } = K;
    /* a five-petal sakura outline (notched petal tips), unit radius, in the x-y plane */
    const bl = new THREE.Shape(), N = 5, per = 8;
    for (let i = 0; i < N * per; i++) {
      const u = (i % per) / per - 0.5 + 0.5 / per, a = PI / 2 + (Math.floor(i / per) + u + 0.5) * 2 * PI / N;
      let r = 0.34 + 0.66 * Math.sqrt(Math.max(0, 1 - (2 * u) ** 2));
      r -= 0.2 * Math.max(0, 1 - Math.abs(u) / 0.09);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i ? bl.lineTo(x, y) : bl.moveTo(x, y);
    }
    const blossom = paint(K, new THREE.ShapeGeometry(bl), [C.gill, C.gill2, C.petal, C.petal], (x, y) => (Math.hypot(x, y) - 0.32) / 0.6);
    /* one notched petal, base at y=-0.5, tip at y=+0.5 (centred so the ink copy can scale about the origin) */
    const pt = new THREE.Shape(), side = [];
    for (let i = 1; i <= 6; i++) { const s = i / 6; side.push([0.36 * Math.pow(Math.sin(PI * s * 0.82), 0.6), s]); }
    pt.moveTo(0, -0.5); side.forEach(([x, y]) => pt.lineTo(x, y - 0.5)); pt.lineTo(0, 0.36); side.slice().reverse().forEach(([x, y]) => pt.lineTo(-x, y - 0.5));
    const petal = paint(K, new THREE.ShapeGeometry(pt), [C.gill, C.gill2, C.petal], (x, y) => y + 0.5);
    const fil = paint(K, new THREE.ShapeGeometry(pt), [C.gill, C.gill, C.gill2], (x, y) => y + 0.5);
    const mat = K.toon(0xffffff, Object.assign({ vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.14 }, glow || {}));
    const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide });
    return {
      sph: new THREE.SphereGeometry(1, 16, 12), lo: new THREE.SphereGeometry(1, 14, 10), tiny: new THREE.SphereGeometry(1, 8, 6),
      eye: new THREE.SphereGeometry(1, 16, 10), hl: new THREE.SphereGeometry(1, 8, 6),
      iris: K.vgrad(new THREE.SphereGeometry(1, 16, 10), 0xc0507e, 0x5a1d3c, -0.8, 0.5),
      blossom, petal, fil, mat, ink
    };
  }
  /* a flat two-sided cut-out (front face, back face, ink rim between them); `part` for clicks, outline width ow */
  function flat(K, X, geo, part, ow) {
    const { THREE, noRay } = K, g = new THREE.Group();
    const f = new THREE.Mesh(geo, X.mat); f.position.z = 0.0035; g.add(f);
    const b = new THREE.Mesh(geo, X.mat); b.rotation.y = PI; b.position.z = -0.0035; g.add(b);
    const o = new THREE.Mesh(geo, X.ink); o.scale.set(ow || 1.16, ow || 1.16, 1); o.raycast = noRay; g.add(o);
    if (part) f.userData.part = b.userData.part = part; else f.raycast = b.raycast = noRay;
    f.userData.bake = b.userData.bake = 'pink'; o.userData.bake = 'ink';
    return g;
  }
  /* merge every flat piece under root into two meshes (pink faces + ink rims) so a whole gill frond costs two draw calls */
  function bake(K, X, root, part) {
    const { THREE } = K;
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), sets = { pink: [], ink: [] }, dead = [];
    root.traverse(o => { if (o.isMesh && o.userData.bake) { sets[o.userData.bake].push({ geo: o.geometry, m: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), fill: o.userData.fill }); dead.push(o); } });
    dead.forEach(o => o.parent.remove(o));
    const merge = items => {
      let nv = 0; items.forEach(it => { nv += it.geo.attributes.position.count; });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
      let off = 0;
      for (const it of items) {
        const g = it.geo, P = g.attributes.position, N = g.attributes.normal, CC = g.attributes.color; nm.getNormalMatrix(it.m);
        if (!CC) c.set(it.fill || 0xffffff);
        for (let i = 0; i < P.count; i++) {
          const j = (off + i) * 3;
          v.fromBufferAttribute(P, i).applyMatrix4(it.m); pos[j] = v.x; pos[j + 1] = v.y; pos[j + 2] = v.z;
          v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[j] = v.x; nor[j + 1] = v.y; nor[j + 2] = v.z;
          if (CC) { col[j] = CC.getX(i); col[j + 1] = CC.getY(i); col[j + 2] = CC.getZ(i); } else { col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b; }
        }
        if (g.index) for (let k = 0; k < g.index.count; k++) idx.push(g.index.array[k] + off); else for (let i = 0; i < P.count; i++) idx.push(i + off);
        off += P.count;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
      return geo;
    };
    if (sets.pink.length) { const m = new THREE.Mesh(merge(sets.pink), X.mat); if (part) m.userData.part = part; else m.raycast = K.noRay; root.add(m); }
    if (sets.ink.length) { const m = new THREE.Mesh(merge(sets.ink), X.ink); m.raycast = K.noRay; root.add(m); }
  }
  /* a sakura blossom of radius R with a gold-rose centre */
  function blossomOn(K, X, parent, R, o) {
    o = o || {};
    const g = flat(K, X, X.blossom, o.part, 1.13); g.scale.setScalar(R); parent.add(g);
    const c = new K.THREE.Mesh(X.tiny, K.basic(o.center || C.gold)); c.scale.set(0.22, 0.22, 0.12); c.raycast = K.noRay; c.userData.bake = 'pink'; c.userData.fill = o.center || C.gold; g.add(c);
    return g;
  }

  /* ---------- face: skull, dark beady eyes, cheeks, a wide smile; the skin under the smile is the jaw and drops open ---------- */
  function faceOn(K, X, head, o) {
    const { THREE, part, basic, vgrad, INK } = K;
    const { a, b, c, cy } = o;
    const zAt = (x, y) => c * Math.sqrt(Math.max(0, 1 - (x / a) ** 2 - ((y - cy) / b) ** 2));
    const yawAt = (x, y) => Math.atan2(x / (a * a), Math.max(0.05, zAt(x, y)) / (c * c));
    const skin = (g) => vgrad(g, o.belly || C.belly, C.body, -0.8, 0.1);
    /* the skull's mouth cells (under the smile) are cut out into a separate lip patch that rides on the jaw: closed, it fills
       the hole exactly; opened, the dark mouth shows through */
    const sy = o.smileY, w = o.smileW;
    const yu1 = (sy - 0.01 - cy) / b, yu0 = (sy - 0.15 - cy) / b, wu = w * 1.1 / a;
    const sg = skin(new THREE.SphereGeometry(1, 40, 28)), P = sg.attributes.position, I = sg.index.array, keep = [], cut = [];
    for (let i = 0; i < I.length; i += 3) {
      let x = 0, y = 0, z = 0;
      for (let k = 0; k < 3; k++) { x += P.getX(I[i + k]); y += P.getY(I[i + k]); z += P.getZ(I[i + k]); }
      x /= 3; y /= 3; z /= 3;
      (z > 0.3 && y < yu1 && y > yu0 && Math.abs(x) < wu ? cut : keep).push(I[i], I[i + 1], I[i + 2]);
    }
    const lg = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'uv', 'color']) lg.setAttribute(n, sg.attributes[n]);
    lg.setIndex(cut); sg.setIndex(keep);
    const skull = part(sg, 0xffffff, { part: 'head', ow: 1.05, mat: Object.assign({ vertexColors: true }, o.glow || {}) });
    skull.scale.set(a, b, c); skull.position.y = cy; head.add(skull);
    const eyes = [], k = o.eye;
    for (const s of [-1, 1]) {
      const x = o.eyeX * s, y = o.eyeY, e = new THREE.Group();
      e.position.set(x, y, zAt(x, y) - 0.004); e.rotation.y = yawAt(x, y);
      const ball = new THREE.Mesh(X.eye, basic(INK)); ball.scale.set(0.07 * k, 0.078 * k, 0.035 * k); e.add(ball);
      /* a plum iris ring around the pupil, lighter at the bottom */
      const iris = new THREE.Mesh(X.iris, basic(0xffffff, { vertexColors: true })); iris.scale.set(0.052 * k, 0.058 * k, 0.01 * k); iris.position.set(0, -0.008 * k, 0.03 * k); e.add(iris);
      const pupil = new THREE.Mesh(X.eye, basic(INK)); pupil.scale.set(0.036 * k, 0.04 * k, 0.01 * k); pupil.position.set(0, -0.004 * k, 0.034 * k); e.add(pupil);
      const hl = new THREE.Mesh(X.hl, basic(0xffffff)); hl.scale.setScalar(0.024 * k); hl.position.set(0.02 * k, 0.03 * k, 0.04 * k); e.add(hl);
      if (o.hl2) { const h2 = new THREE.Mesh(X.hl, basic(0xffffff)); h2.scale.setScalar(0.012 * k); h2.position.set(-0.02 * k, -0.03 * k, 0.04 * k); e.add(h2); }
      head.add(e); eyes.push(e);
    }
    const blush = [];
    for (const s of [-1, 1]) {
      const x = o.blushX * s, y = o.blushY;
      const m = new THREE.Mesh(X.lo, basic(C.cheek, { transparent: true, opacity: 0.5, depthWrite: false }));
      m.scale.set(o.blushR, o.blushR * 0.6, o.blushR * 0.3); m.position.set(x, y, zAt(x, y)); m.rotation.y = yawAt(x, y); head.add(m); blush.push(m);
    }
    /* the axolotl's wide, gentle smile: an ink line laid on the skull, its corners turned up into little dimples */
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = -1 + 2 * i / 8, x = u * w, y = sy + o.smileK * x * x + 0.022 * Math.pow(Math.abs(u), 6);
      pts.push(new THREE.Vector3(x * (1 + 0.06 * Math.pow(Math.abs(u), 6)), y, zAt(x, y) + 0.007));
    }
    head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.012, 5), basic(INK)));
    /* dark mouth and a pink tongue just under the skin; the jaw is the patch of skin that covers them */
    const inside = new THREE.Mesh(X.lo, basic(C.mouth)); inside.scale.set(w * 0.8, 0.055, 0.03); inside.position.set(0, sy - 0.065, zAt(0, sy - 0.065) - 0.055); head.add(inside);
    const tongue = new THREE.Mesh(X.lo, basic(C.tongue)); tongue.scale.set(w * 0.42, 0.026, 0.03); tongue.position.set(0, sy - 0.095, zAt(0, sy - 0.095) - 0.05); head.add(tongue);
    const zc = zAt(0, sy);
    const jaw = new THREE.Group(); jaw.position.set(0, sy - 0.01, zc - 0.22); head.add(jaw);
    const lip = part(lg, 0xffffff, { part: 'head', outline: false, mat: Object.assign({ vertexColors: true }, o.glow || {}) });
    lip.scale.set(a, b, c); lip.position.set(0, cy, 0).sub(jaw.position); jaw.add(lip);
    const mouth = new THREE.Object3D(); mouth.position.set(0, sy - 0.03, zc + 0.12); head.add(mouth);
    return { eyes, blush, jaw, mouth, zAt };
  }

  /* ---------- external gills: three sakura branches per side — stalk, petal filaments, blossom at the tip ---------- */
  function branchGeo(K, L, r, bend) {
    const { THREE } = K, segs = 7, rad = 5;
    const curve = new THREE.CatmullRomCurve3([K.V(0, 0, 0), K.V(bend * 0.3, L * 0.5, 0.01), K.V(bend, L, 0)]);
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, rr = r * (1 - 0.55 * t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * rr, c.y + (p.getY(v) - c.y) * rr, c.z + (p.getZ(v) - c.z) * rr); }
      }
      geo.computeVertexNormals(); return geo;
    };
    return { curve, geo: make(0), ol: make(0.011) };
  }
  function frond(K, X, o, s, base, dir, L) {
    const { THREE } = K;
    const outer = new THREE.Group(); outer.position.copy(base);
    /* local +y runs along the frond, local +z faces the camera so the petals open toward the viewer */
    const Y = dir.clone().normalize(), Z = new THREE.Vector3(0.28 * s, 0.1, 1);
    Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    const Xv = new THREE.Vector3().crossVectors(Y, Z);
    outer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, Y, Z));
    const sway = new THREE.Group(); outer.add(sway);
    const bend = -s * L * 0.12, br = branchGeo(K, L, o.r, bend);
    const st = new THREE.Mesh(br.geo, K.toon(C.gill, o.stalkMat)); st.userData.part = 'wing'; sway.add(st);
    const so = new THREE.Mesh(br.ol, K.outlineMat); so.raycast = K.noRay; st.add(so);
    /* petal filaments in pairs along the stalk, fanned forward and tilted so they read from every side */
    for (let i = 0; i < o.pairs; i++) {
      const t = 0.22 + i * (0.56 / Math.max(1, o.pairs)), p = br.curve.getPointAt(t), fl = o.fil * (1 - 0.3 * t);
      for (const sd of [-1, 1]) {
        const h = new THREE.Group(); h.position.copy(p); h.rotation.set(0.15, sd * 0.35, -sd * 0.95); sway.add(h);
        const f = flat(K, X, X.fil, 'wing', 1.18); f.scale.set(fl * 0.75, fl, 1); f.position.y = fl * 0.42; h.add(f);
      }
    }
    const tipAt = br.curve.getPointAt(1);
    const bh = new THREE.Group(); bh.position.copy(tipAt); bh.rotation.set(-0.25, s * 0.45, s * 0.3); sway.add(bh);
    const tip = blossomOn(K, X, bh, o.tipR, { part: 'wing' });
    let mid = null;
    if (o.mid) {
      const mp = br.curve.getPointAt(0.62), mh = new THREE.Group(); mh.position.copy(mp); mh.position.x += s * 0.02; mh.rotation.set(0.3, -s * 0.5, 0); sway.add(mh);
      mid = blossomOn(K, X, mh, o.tipR * 0.62, { part: 'wing' });
    }
    bake(K, X, sway, 'wing');
    return { outer, sway };
  }
  function gillsOn(K, X, head, o) {
    const { THREE, V } = K;
    const wings = [], fronds = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(o.base[0] * s, o.base[1], o.base[2]); w.userData.s = s; head.add(w);
      o.fronds.forEach((f, i) => {
        const fr = frond(K, X, Object.assign({}, o, { mid: o.mid && i !== 2 }), s, V(f.off[0] * s, f.off[1], f.off[2]), V(f.dir[0] * s, f.dir[1], f.dir[2]), f.L);
        w.add(fr.outer); fronds.push(fr);
      });
      wings.push(w);
    }
    return { wings, fronds };
  }
  const GILL3 = [
    { off: [0, 0.1, 0.02], dir: [0.35, 0.9, -0.25] },
    { off: [0.02, 0, 0], dir: [0.9, 0.3, -0.3] },
    { off: [0, -0.1, -0.02], dir: [0.85, -0.35, -0.35] }
  ];

  /* ---------- stubby leg: hip at (x, y, z), splayed outward, a round paw with three little toes ---------- */
  function legOn(K, X, body, o, s) {
    const { THREE, part } = K, L = o.L, r = o.r;
    const leg = new THREE.Group(); leg.position.set(o.x * s, o.y, o.z); leg.rotation.z = s * o.spread; if (o.tuck) leg.rotation.x = o.tuck; body.add(leg);
    const up = part(X.lo, C.body, { part: 'belly', ow: 1.1, mat: o.mat }); up.scale.set(r, (L + 0.06) / 2, r * 1.05); up.position.y = -(L - 0.06) / 2; leg.add(up);
    const foot = new THREE.Group(); foot.position.y = -L; if (!o.tuck) foot.rotation.z = -s * o.spread; leg.add(foot);
    const pad = part(X.lo, C.body, { part: 'belly', ow: 1.12, mat: o.mat }); pad.scale.set(r * 1.2, r * 0.5, r * 1.3); pad.position.set(0, r * 0.45, r * 0.3); foot.add(pad);
    for (let i = 0; i < 3; i++) {
      const t = part(X.tiny, C.toe, { part: 'belly', ow: 1.22 }); t.scale.set(r * 0.3, r * 0.25, r * 0.34);
      t.position.set((i - 1) * r * 0.62, r * 0.3, r * 1.5 - Math.abs(i - 1) * r * 0.12); foot.add(t);
    }
    return leg;
  }

  /* ---------- flat translucent fin in the y-z plane, running backwards (-z) from z0, with a deeper-pink rim ---------- */
  function finOn(K, parent, o) {
    const { THREE, part, basic } = K, n = 14, L = o.L, sh = new THREE.Shape();
    sh.moveTo(0, o.bot(0)); if (o.top(0) - o.bot(0) > 1e-4) sh.lineTo(0, o.top(0));
    for (let i = 1; i <= n; i++) sh.lineTo(i / n * L, o.top(i / n));
    if (o.top(1) - o.bot(1) > 1e-4) sh.lineTo(L, o.bot(1));
    for (let i = n - 1; i >= 1; i--) sh.lineTo(i / n * L, o.bot(i / n));
    const fin = part(new THREE.ShapeGeometry(sh), C.fin, { part: o.part, outline: false, mat: Object.assign({ side: THREE.DoubleSide }, o.glow || {}) });
    fin.rotation.y = PI / 2; fin.position.z = o.z0; parent.add(fin);
    const pts = [];
    for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(0, o.top(i / n), o.z0 - i / n * L));
    if (o.both) for (let i = n - 1; i >= 2; i--) pts.push(new THREE.Vector3(0, o.bot(i / n), o.z0 - i / n * L));
    const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.014, 5), basic(o.rimColor || C.rim)); rim.userData.part = o.part; parent.add(rim);
    return fin;
  }
  /* a rounded paddle: rising from the root, tall in the middle, closing in a soft round tip */
  const paddle = t => t < 0.5 ? Math.pow(Math.sin(PI * t), 0.75) : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2));
  const tailFin = (up, dn) => ({
    top: t => 0.02 + up * paddle(t),
    bot: t => 0.02 - dn * paddle(t)
  });
  /* tapered tail core with a translucent paddle fin above and below */
  function tailOn(K, X, parent, o) {
    const { THREE, part } = K;
    const tc = part(taperZ(new THREE.SphereGeometry(1, 20, 14), o.taper), C.body, { part: 'tail', ow: 1.08, mat: o.mat }); tc.scale.set(o.w, o.h, o.l); tc.position.set(0, 0.02, -o.l * 0.45); parent.add(tc);
    finOn(K, parent, Object.assign({ z0: -0.04, L: o.fin, part: 'tail', both: true, glow: o.finGlow, rimColor: o.rim || C.gill }, tailFin(o.up, o.dn)));
  }

  /* ---------- crown: gold band, spikes tipped with pearls, pink gems ---------- */
  function crownOn(K, X, o) {
    const { THREE, part, shade } = K;
    const cr = new THREE.Group();
    cr.add(part(new THREE.CylinderGeometry(o.r, o.r * 0.86, o.h, 16, 1, true), C.gold, { part: 'head', ow: 1.08, mat: { side: THREE.DoubleSide } }));
    if (o.rim) { const rim = part(new THREE.TorusGeometry(o.r * 0.87, o.h * 0.14, 4, 18), shade(C.gold, 0.85), { part: 'head', outline: false }); rim.rotation.x = PI / 2; rim.position.y = -o.h / 2; cr.add(rim); }
    const sg = new THREE.ConeGeometry(o.r * 0.34, 1, 5);
    for (let i = 0; i < o.n; i++) {
      const a = PI / 2 + i / o.n * PI * 2, d = Math.min(i, o.n - i), L = o.spike * (o.alt && d % 2 ? 0.6 : 1), R = o.r * 0.93;
      const sp = new THREE.Group(); sp.position.set(Math.cos(a) * R, o.h / 2 - 0.004, Math.sin(a) * R);
      sp.quaternion.setFromAxisAngle(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), -0.2); cr.add(sp);
      const cone = part(sg, C.gold, { part: 'head', ow: 1.12 }); cone.scale.set(1, L, 1); cone.position.y = L / 2; sp.add(cone);
      const big = o.topGem && i === 0;
      const pr = part(X.tiny, big ? C.gem : C.pearl, { part: 'head', ow: 1.18 }); pr.scale.setScalar(o.r * (big ? 0.2 : 0.13)); pr.position.y = L + o.r * 0.06; sp.add(pr);
    }
    for (let k = -(o.gems - 1) / 2; k <= (o.gems - 1) / 2; k++) {
      const ga = PI / 2 + k * 2 * (2 * PI / o.n);
      const gm = part(X.tiny, C.gem, { part: 'head', ow: 1.15 }); gm.scale.set(o.r * 0.2, o.r * 0.24, o.r * 0.1);
      gm.position.set(Math.cos(ga) * o.r * 0.95, 0, Math.sin(ga) * o.r * 0.95); gm.rotation.y = PI / 2 - ga; cr.add(gm);
    }
    return cr;
  }

  /* ---------- rising bubbles and drifting petals (pre-built; update only moves and fades them) ---------- */
  function bubblesOn(K, X, parent, list) {
    const { basic, noRay, THREE } = K;
    return list.map(b => {
      const m = new THREE.Mesh(X.lo, basic(0xfff0f6, { transparent: true, opacity: 0.4, depthWrite: false })); m.raycast = noRay;
      const hl = new THREE.Mesh(X.tiny, basic(0xffffff, { transparent: true, opacity: 0.85, depthWrite: false })); hl.scale.setScalar(0.28); hl.position.set(0.35, 0.4, 0.6); hl.raycast = noRay; m.add(hl);
      parent.add(m); return Object.assign({ m, hl }, b);
    });
  }
  function petalsOn(K, X, parent, list) {
    const { THREE, noRay } = K;
    const mat = K.basic(0xffffff, { vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    return list.map(p => { const m = new THREE.Mesh(X.petal, mat.clone()); m.raycast = noRay; m.scale.setScalar(p.r); parent.add(m); return Object.assign({ m }, p); });
  }

  function animate(o) {
    const fronds = o.fronds || [], bubbles = o.bubbles || [], petals = o.petals || [], spin = o.spin || [], legs = o.legs || [], glows = o.glows || [];
    return function (now, dt, s) {
      s = s || {};
      const slow = s.sleep ? 0.35 : 1, flare = s.pet ? 1.7 : 1;
      fronds.forEach((f, i) => {
        f.sway.rotation.z = Math.sin(now * 2.4 * slow + i * 1.7) * o.wave * flare;
        f.sway.rotation.x = Math.sin(now * 1.9 * slow + i * 1.1) * o.wave * 0.5;
      });
      bubbles.forEach(b => {
        const p = ((now * b.sp + b.ph) % 1 + 1) % 1, op = Math.sin(PI * p);
        b.m.position.set(b.x + Math.sin(now * 2.3 + b.ph * 9) * 0.05, b.y0 + p * b.h, b.z + Math.cos(now * 1.9 + b.ph * 7) * 0.03);
        b.m.scale.setScalar(b.r * (0.55 + 0.45 * p)); b.m.material.opacity = 0.45 * op; b.hl.material.opacity = 0.85 * op;
      });
      petals.forEach(p => {
        const t = ((now * p.sp + p.ph) % 1 + 1) % 1;
        p.m.position.set(p.x + Math.sin(now * 1.3 + p.ph * 9) * 0.12, p.y0 - t * p.h, p.z + Math.cos(now * 1.1 + p.ph * 5) * 0.06);
        p.m.rotation.set(now * 1.7 + p.ph * 4, now * 1.1, now * 0.9 + p.ph);
        p.m.material.opacity = Math.sin(PI * t) * 0.9;
      });
      spin.forEach(([obj, axis, sp]) => { obj.rotation[axis] = now * sp; });
      legs.forEach(l => { l.g.rotation.x = l.base + Math.sin(now * 2.4 * slow + l.ph) * 0.25; });
      glows.forEach(([m, base]) => { m.emissiveIntensity = base * (0.8 + 0.2 * Math.sin(now * 2.6)); });
      if (o.tailInner) o.tailInner.rotation.y = Math.sin(now * 1.6) * 0.15;
    };
  }

  /* ---------- 幼崽: a round larva — almost all head, three sakura buds per side, two front nubs, a tail stub, a pearl hairpin ---------- */
  function buildBaby(K) {
    const { THREE, part, basic, vgrad } = K, X = kitOf(K);
    const g = new THREE.Group(); g.scale.setScalar(1.05);
    const body = new THREE.Group(); g.add(body);
    /* the body stands this high on its legs, so the legs show under the big round head */
    const up = 0.09;
    const back = part(vgrad(new THREE.SphereGeometry(1, 36, 26), C.belly, C.body, -0.6, 0.4), 0xffffff, { part: 'belly', ow: 1.07, mat: { vertexColors: true } });
    back.scale.set(0.38, 0.27, 0.42); back.position.set(0, 0.27 + up * 0.4, -0.2); body.add(back);
    /* the little chest sits tucked under the head (no separate chin showing below the face), same skin as the back */
    const tummy = part(vgrad(new THREE.SphereGeometry(1, 32, 24), K.mix(C.belly, C.body, 0.6), C.body, -0.6, 0.6), 0xffffff, { part: 'belly', ow: 1.06, mat: { vertexColors: true } }); tummy.scale.set(0.24, 0.15, 0.2); tummy.position.set(0, 0.15 + up, 0.06); body.add(tummy);
    /* two stubby front legs, the same build as the grown-up's: a round upper leg, a padded paw on the ground, three toes */
    for (const s of [-1, 1]) legOn(K, X, body, { x: 0.27, y: 0.14 + up, z: 0.22, spread: 0.42, L: (0.11 + up) / Math.cos(0.42), r: 0.078 }, s);

    const head = new THREE.Group(); head.position.set(0, 0.48 + up, 0.04); body.add(head);
    const F = faceOn(K, X, head, { a: 0.56, b: 0.46, c: 0.5, cy: 0.07, eye: 1.6, eyeX: 0.25, eyeY: 0.09, hl2: true, blushX: 0.37, blushY: -0.05, blushR: 0.085, smileY: -0.1, smileW: 0.12, smileK: 2.2 });
    const GL = gillsOn(K, X, head, {
      base: [0.47, 0.15, -0.1], r: 0.042, pairs: 1, fil: 0.09, tipR: 0.13,
      fronds: GILL3.map((f, i) => Object.assign({ L: [0.2, 0.22, 0.17][i] }, f, { off: f.off.map(v => v * 0.9) }))
    });
    /* queen touch, size S: a pink pearl in a little gold cup, pinned at a tilt */
    const crest = new THREE.Group(); crest.position.set(0.1, 0.5, 0.05); crest.rotation.z = -0.3; head.add(crest);
    const cup = part(new THREE.SphereGeometry(0.055, 10, 4, 0, PI * 2, PI / 2, PI / 2), C.gold, { part: 'head', ow: 1.12, mat: { side: THREE.DoubleSide } }); cup.position.y = 0.04; crest.add(cup);
    const pearl = part(X.lo, 0xffd3e4, { part: 'head', ow: 1.1 }); pearl.scale.setScalar(0.05); pearl.position.y = 0.065; crest.add(pearl);
    const shine = new THREE.Mesh(X.tiny, basic(0xffffff)); shine.scale.setScalar(0.014); shine.position.set(0.018, 0.085, 0.04); crest.add(shine);
    for (const s of [-1, 1]) { const lf = flat(K, X, X.petal, 'head', 1.2); lf.scale.set(0.05, 0.065, 1); lf.position.set(0.055 * s, 0.035, 0.01); lf.rotation.z = -s * 1.2; crest.add(lf); }
    bake(K, X, crest, 'head');

    const tail = new THREE.Group(); tail.position.set(0, 0.26 + up, -0.55); body.add(tail);
    tailOn(K, X, tail, { w: 0.08, h: 0.1, l: 0.14, taper: 0.6, fin: 0.3, up: 0.11, dn: 0.07 });

    const top = new THREE.Object3D(); top.position.set(0, 0.82, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.32, 0.22 + up, 0.32); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    const update = animate({ fronds: GL.fronds, wave: 0.2 });
    update(0, 0, {});
    return { g, body, centerY: 0.25 + up, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0, hover: false, pitchK: 1.35, footprint: 1, bouncy: 1.5, update };
  }

  /* ---------- 成年: the classic chibi axolotl on four stubby legs, sakura-branch gills, paddle tail, tilted mini crown ---------- */
  function buildAdult(K) {
    const { THREE, part, vgrad } = K, X = kitOf(K);
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const T = { cy: 0.47, cz: -0.2, sy: 0.33, sz: 0.58, a: -0.12 }, tl = topline(T);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 36, 26), C.belly, C.body, -0.65, 0.2), 0xffffff, { part: 'belly', ow: 1.06, mat: { vertexColors: true } });
    torso.scale.set(0.42, T.sy, T.sz); torso.rotation.x = T.a; torso.position.set(0, T.cy, T.cz); body.add(torso);
    finOn(K, body, { z0: -0.12, L: 0.66, top: t => tl(-0.12 - t * 0.66) + 0.18 * Math.pow(Math.sin(PI * t), 0.8), bot: t => tl(-0.12 - t * 0.66) - 0.08, part: 'belly', rimColor: C.rim });
    for (const s of [-1, 1]) {
      legOn(K, X, body, { x: 0.24, y: 0.3, z: 0.1, spread: 0.4, L: 0.27 / Math.cos(0.4), r: 0.105 }, s);
      legOn(K, X, body, { x: 0.25, y: 0.25, z: -0.46, spread: 0.4, L: 0.22 / Math.cos(0.4), r: 0.1 }, s);
    }

    const head = new THREE.Group(); head.position.set(0, 0.8, 0.26); body.add(head);
    const F = faceOn(K, X, head, { a: 0.6, b: 0.43, c: 0.47, cy: 0.1, eye: 1.42, hl2: true, eyeX: 0.33, eyeY: 0.15, blushX: 0.44, blushY: 0.0, blushR: 0.072, smileY: -0.07, smileW: 0.24, smileK: 0.9 });
    const GL = gillsOn(K, X, head, {
      base: [0.5, 0.16, -0.12], r: 0.048, pairs: 3, fil: 0.13, tipR: 0.18,
      fronds: GILL3.map((f, i) => Object.assign({ L: [0.34, 0.38, 0.3][i] }, f))
    });
    /* queen touch, size M: a mini crown worn at a jaunty tilt */
    const crest = new THREE.Group(); crest.position.set(0.1, 0.51, 0.03); crest.rotation.z = -0.2; head.add(crest);
    const cr = crownOn(K, X, { r: 0.16, h: 0.09, n: 5, spike: 0.11, gems: 1 }); cr.position.y = 0.025; crest.add(cr);

    const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.68); body.add(tail);
    tailOn(K, X, tail, { w: 0.1, h: 0.15, l: 0.23, taper: 0.7, fin: 0.6, up: 0.3, dn: 0.21 });

    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.44, 0.3, 0.32); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const bubbles = bubblesOn(K, X, g, [
      { x: 0.62, z: 0.5, y0: 0.9, h: 0.8, r: 0.05, sp: 0.25, ph: 0 },
      { x: -0.66, z: 0.4, y0: 1.0, h: 0.7, r: 0.04, sp: 0.3, ph: 0.45 }
    ]);
    bubbles.forEach(b => K.fx(b.m));
    const update = animate({ fronds: GL.fronds, wave: 0.13, bubbles });
    update(0, 0, {});
    return { g, body, centerY: 0.47, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.05, bouncy: 1, update };
  }

  /* ---------- 化形: floating spirit queen — long glowing sakura branches in bloom, curled glowing tail fin, full crown,
     a sakura halo wheel behind, a few petals drifting down and bubbles rising ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, vgrad, mix, noRay } = K;
    const glowMat = { emissive: new THREE.Color(C.gill2), emissiveIntensity: 0.16 };
    const X = kitOf(K, glowMat);
    const glow = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.16 };
    const finGlow = { emissive: new THREE.Color(C.gill2), emissiveIntensity: 0.12 };
    const g = new THREE.Group(); g.scale.setScalar(1.07);
    const body = new THREE.Group(); g.add(body);
    const T = { cy: 0.56, cz: -0.16, sy: 0.33, sz: 0.58, a: -0.3 }, tl = topline(T);
    const torso = part(vgrad(new THREE.SphereGeometry(1, 36, 26), C.belly, C.body, -0.65, 0.2), 0xffffff, { part: 'belly', ow: 1.06, mat: Object.assign({ vertexColors: true }, glow) });
    torso.scale.set(0.4, T.sy, T.sz); torso.rotation.x = T.a; torso.position.set(0, T.cy, T.cz); body.add(torso);
    finOn(K, body, { z0: -0.06, L: 0.7, top: t => tl(-0.06 - t * 0.7) + 0.26 * Math.pow(Math.sin(PI * t), 0.8), bot: t => tl(-0.06 - t * 0.7) - 0.08, part: 'belly', glow: finGlow, rimColor: C.gill });
    const legs = [];
    for (const s of [-1, 1]) {
      legs.push({ g: legOn(K, X, body, { x: 0.26, y: 0.45, z: 0.1, spread: 0.55, L: 0.2, r: 0.075, tuck: 0.9, mat: glow }, s), base: 0.9, ph: s > 0 ? 0 : PI });
      legs.push({ g: legOn(K, X, body, { x: 0.24, y: 0.3, z: -0.45, spread: 0.55, L: 0.19, r: 0.07, tuck: 1.1, mat: glow }, s), base: 1.1, ph: s > 0 ? PI : 0 });
    }

    const head = new THREE.Group(); head.position.set(0, 0.96, 0.22); body.add(head);
    const F = faceOn(K, X, head, { a: 0.57, b: 0.42, c: 0.46, cy: 0.1, eye: 1.42, hl2: true, eyeX: 0.33, eyeY: 0.15, blushX: 0.42, blushY: 0.0, blushR: 0.07, smileY: -0.07, smileW: 0.24, smileK: 0.9, belly: C.belly, glow: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } });
    const stalkMat = { emissive: new THREE.Color(C.gill), emissiveIntensity: 0.2 };
    const GL = gillsOn(K, X, head, {
      base: [0.48, 0.16, -0.12], r: 0.05, pairs: 3, fil: 0.14, tipR: 0.2, stalkMat,
      fronds: [
        { off: [0, 0.1, 0.02], dir: [0.3, 0.92, -0.35], L: 0.6 },
        { off: [0.02, 0, 0], dir: [0.9, 0.32, -0.4], L: 0.66 },
        { off: [0, -0.1, -0.02], dir: [0.85, -0.3, -0.45], L: 0.5 }
      ]
    });
    /* queen touch, size L: an upright crown with a rose gem on the front spike */
    const crest = new THREE.Group(); crest.position.set(0, 0.5, 0); head.add(crest);
    const cr = crownOn(K, X, { r: 0.16, h: 0.1, n: 7, spike: 0.13, alt: true, gems: 3, rim: true, topGem: true }); cr.position.y = 0.04; crest.add(cr);

    const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.62); body.add(tail);
    const tailInner = new THREE.Group(); tailInner.rotation.x = 0.32; tail.add(tailInner);
    tailOn(K, X, tailInner, { w: 0.1, h: 0.15, l: 0.26, taper: 0.75, fin: 0.66, up: 0.36, dn: 0.25, mat: glow, finGlow, rim: C.gill });

    /* one sakura wheel behind the head: a thin ring with five blossoms on it, slowly turning */
    const halo = new THREE.Group(); halo.position.set(0, 0.2, -0.5); head.add(halo);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.77, 0.83, 48), basic(C.gill2, { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); ring.raycast = noRay; halo.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = PI / 2 + i / 5 * PI * 2, h = new THREE.Group(); h.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.01); h.rotation.z = a; halo.add(h);
      blossomOn(K, X, h, 0.12, { center: C.gem });
    }
    bake(K, X, halo, null); K.fx(halo);
    const bubbles = bubblesOn(K, X, g, [
      { x: 0.75, z: 0.35, y0: 0.2, h: 1.5, r: 0.06, sp: 0.16, ph: 0 },
      { x: -0.8, z: 0.25, y0: 0.3, h: 1.4, r: 0.05, sp: 0.19, ph: 0.5 }
    ]);
    const petals = petalsOn(K, X, g, [
      { x: 0.7, z: 0.2, y0: 1.9, h: 1.7, r: 0.07, sp: 0.12, ph: 0.1 },
      { x: -0.65, z: -0.1, y0: 1.85, h: 1.6, r: 0.06, sp: 0.15, ph: 0.45 },
      { x: 0.45, z: -0.45, y0: 1.8, h: 1.5, r: 0.06, sp: 0.1, ph: 0.7 },
      { x: -0.4, z: 0.45, y0: 1.7, h: 1.4, r: 0.055, sp: 0.13, ph: 0.9 }
    ]);

    bubbles.forEach(b => K.fx(b.m)); petals.forEach(p => K.fx(p.m));
    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.42, 0.42, 0.3); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const update = animate({ fronds: GL.fronds, wave: 0.11, bubbles, petals, legs, tailInner, spin: [[halo, 'z', 0.3]], glows: [[X.mat, 0.16]] });
    update(0, 0, {});
    return { g, body, centerY: 0.56, head, mouth: F.mouth, top, eyes: F.eyes, blush: F.blush, jaw: F.jaw, crest, wings: GL.wings, tail, hand, lift: 0.4, hover: true, pitchK: 0.95, footprint: 0.85, bouncy: 1, update };
  }

  LP.axolotl = {
    label: '樱冠六角', name: '小樱', element: '水',
    exclusive: { owner: '平抽女王' },
    voice: { pitch: 2100, type: 'sine' },
    egg: { shell: 0xf9b4cc, spot: 0xe2488a, glow: 0xffb4da },
    hatchLine: '啵～破壳啦！女王大人万福～',
    lines: {
      head: ['嘤～再摸一下', '皇冠别碰歪了！', '本宫今天美吗？', '今晚平抽谁？'],
      belly: ['咕噜噜…好痒', '肚皮软乎乎的吧', '别戳啦，要冒泡泡了'],
      wing: ['别揪我的腮花！', '腮花炸开啦～', '这是本宫的羽冠，轻点摸'],
      tail: ['尾巴是划水用的！', '哼，本宫转个圈给你看'],
      pet: ['咕噜噜…好舒服', '主人最好了', '再摸摸腮花这里'],
      eat: ['啊呜～好甜', '吐个泡泡谢谢你', '灵果最好吃了'],
      catch: ['平抽接住！', '这球我抽回去了！', '女王面前没有漏球']
    },
    stageNotes: {
      baby: '刚破壳的小肉团，几乎全是圆脑袋，咧着嘴笑，腮边三对短短的樱枝各顶一朵小樱花，两条短短的前腿（圆爪子三个脚趾，胸口收在大脑袋下面）和一截带鳍的短尾巴，头顶别着一颗粉珍珠。',
      adult: '经典的粉色六角恐龙：宽脸大大的微笑，三对外腮长成樱花枝——枝上缀着花瓣、枝头各开一朵樱花；四只短腿站稳，粉色背鳍连到桨形尾鳍，头上歪戴一顶小金冠。',
      ascend: '化形离地悬浮：外腮化作开满樱花的长花枝，微微发光，尾鳍上卷透光，头戴镶粉宝石的正冠，身后一圈缀着五朵樱花的光轮缓缓转动，花瓣飘落、气泡上浮。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
