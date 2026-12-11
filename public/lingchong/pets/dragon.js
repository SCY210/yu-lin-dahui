/* 金霆灵龙 — rare thunder-and-gold Chinese dragon, serpentine. 幼崽: a chubby dragonling curled into a crescent, head up,
   little round-tipped antlers, a jagged red crest and sparking whisker curls; 成年 (redesigned 2026-12-11 to look fierce, not
   like a worm): scowling brow ridges, a muzzle grown out of the skull with nostril slits, a closed mouth line curling up at the cheek, two fangs over the lip and a flame beard, big swept-back antlers, flame mane, long streaming whiskers,
   a smaller head (0.8x) on a body with overlapping fish scales over the back, that rises and dives through 祥云 in humps, a tall jagged crest, hooked talons and elbow flames;
   化形: higher humps and the tail raised, violet-lit antlers and brows, fire mane/crest/tail tip, a pearl in its claws, lightning arcs.
   See pets/CONTRACT.md. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    gold: 0xf2b134, goldLt: 0xffd873, goldDk: 0xc8851c, plate: 0xffe7ad, cream: 0xfff4d6,
    crimson: 0xd22f3a, ember: 0xff7b2c, flame: 0xffd447, softRed: 0xf0786a,
    ivory: 0xfff3da, claw: 0xfffaf0,
    bolt: 0x8a5cff, glow: 0xd9c9ff, spark: 0xf6f0ff, cloud: 0xfffaf0, cloudLo: 0xffd98c, pearl: 0xfffbea
  };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const hash = k => { const h = Math.sin(k * 127.1 + 311.7) * 43758.5453; return h - Math.floor(h); };
  /* stepwise random on/off: true roughly `duty` of the time, re-rolled `rate` times a second */
  const flick = (t, i, rate, duty) => hash(Math.floor(t * rate) + i * 31.7) < duty;
  /* ⚡ outline, unit height, centred */
  const BOLT = [[0.05, 0.5], [0.32, 0.5], [0.08, 0.06], [0.26, 0.06], [-0.22, -0.5], [-0.02, -0.04], [-0.2, -0.04]];

  /* ---------- small builders ---------- */
  function eyesOn(K, head, pos, size, o) {
    o = o || {};
    const { THREE, basic, part, INK } = K, eyes = [];
    /* a lid in the head's colour slanting down toward the snout gives the dragon a fierce, narrowed stare */
    const lidG = o.lid ? new THREE.SphereGeometry(0.075 * size * 1.12, 16, 5, 0, Math.PI * 2, 0, o.lid) : null;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.32 * s;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075 * size, 14, 10), basic(INK)); ball.scale.set(1, 1.18, 0.55); e.add(ball);
      const iris = new THREE.Mesh(K.vgrad(new THREE.CircleGeometry(0.05 * size, 20), 0xffd35a, 0xe08a10, -0.05 * size, 0.03 * size), basic(0xffffff, { vertexColors: true })); iris.scale.set(1, 1.18, 1); iris.position.set(0, -0.022 * size, 0.0405 * size); e.add(iris);
      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.036 * size, 12), basic(INK)); pupil.scale.set(1, 1.18, 1); pupil.position.set(0, -0.012 * size, 0.0415 * size); e.add(pupil);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.025 * size, 8, 6), basic(0xffffff)); hl.position.set(0.022 * size, 0.035 * size, 0.04 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.014 * size, 6, 4), basic(C.glow)); hl2.position.set(-0.02 * size, -0.032 * size, 0.04 * size); e.add(hl2);
      if (lidG) { const lid = part(lidG, o.col, { part: 'head', ow: 1.08 }); lid.scale.set(1.04, 1.2, 0.62); lid.rotation.z = o.lift * s; e.add(lid); }
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6), basic(0xff8a7a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.6 * s; head.add(b); out.push(b);
    }
    return out;
  }
  /* three-stop vertical colour ramp */
  function grad3(K, geo, cs, lo, hi) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const a = new THREE.Color(cs[0]), b = new THREE.Color(cs[1]), c = new THREE.Color(cs[2]), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, (pos.getY(i) - lo) / (hi - lo)));
      if (k < 0.5) t.copy(a).lerp(b, k * 2); else t.copy(b).lerp(c, k * 2 - 1);
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }

  /* tapered tube with its own ink outline tube (tubes are off-origin, so part()'s scaled outline would not fit) */
  function tube(K, pts, r, rFn, color, partName, o) {
    o = o || {};
    const { THREE, toon, outlineMat, noRay } = K;
    const curve = new THREE.CatmullRomCurve3(pts), seg = o.seg || 24, rad = o.rad || 8;
    const make = (extra, colorFn) => {
      const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false), pos = geo.attributes.position, nor = geo.attributes.normal;
      const col = colorFn ? new Float32Array(pos.count * 3) : null, c = new THREE.Vector3(), n = new THREE.Vector3(), tc = new THREE.Color();
      for (let i = 0; i <= seg; i++) {
        const t = i / seg; curve.getPointAt(t, c); const k = r * rFn(t) + extra;
        for (let j = 0; j <= rad; j++) {
          const id = i * (rad + 1) + j; n.fromBufferAttribute(nor, id);
          pos.setXYZ(id, c.x + n.x * k, c.y + n.y * k, c.z + n.z * k);
          if (col) { colorFn(t, n, c, i, tc, j); col[id * 3] = tc.r; col[id * 3 + 1] = tc.g; col[id * 3 + 2] = tc.b; }
        }
      }
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const m = new THREE.Mesh(make(0, o.colorFn), toon(o.colorFn ? 0xffffff : color, Object.assign({ vertexColors: !!o.colorFn }, o.mat || {})));
    if (partName) m.userData.part = partName;
    const ol = new THREE.Mesh(make(o.ow || 0.014), outlineMat); ol.raycast = noRay; m.add(ol);
    m.userData.curve = curve;
    return m;
  }
  /* point a centred mesh along d with its base at p, sunk by `sink` of its length */
  function aim(K, m, p, d, L, sink) {
    const n = d.clone().normalize(); m.quaternion.setFromUnitVectors(K.V(0, 1, 0), n);
    m.position.copy(p).addScaledVector(n, L * (0.5 - sink)); return m;
  }
  /* a flame tongue on a pivot at its base (scale the pivot to flicker) */
  /* `curl` (radians) rolls the tongue back along its length, tighter toward the tip, into a 祥云-style curl */
  function flame(K, h, r, partName, o) {
    o = o || {};
    const { THREE, part } = K;
    const prof = [[0, 0], [0.6, 0.05], [0.95, 0.18], [1, 0.32], [0.82, 0.5], [0.52, 0.68], [0.22, 0.86], [0, 1]].map(([x, y]) => new THREE.Vector2(x * r, y * h));
    const geo = new THREE.LatheGeometry(prof, o.segs || 7), p = geo.attributes.position, bend = o.bend == null ? 0.16 : o.bend;
    grad3(K, geo, o.cols || [C.crimson, C.ember, C.flame], 0, h);
    if (o.curl) {
      /* integrate a spine whose angle grows with (y/h)^2, then carry each ring's cross-section along it */
      const N = 32, sp = [[0, 0, 0]];
      for (let j = 1; j <= N; j++) { const u = (j - 0.5) / N, a = o.curl * u * u, d = h / N, q = sp[j - 1]; sp.push([q[0] + Math.cos(a) * d, q[1] - Math.sin(a) * d, o.curl * (j / N) * (j / N)]); }
      for (let i = 0; i < p.count; i++) {
        const f = Math.min(N - 1e-6, Math.max(0, p.getY(i) / h * N)), j = Math.floor(f), w = f - j, A = sp[j], B = sp[j + 1];
        const sy = A[0] + (B[0] - A[0]) * w, sz = A[1] + (B[1] - A[1]) * w, a = A[2] + (B[2] - A[2]) * w, z = p.getZ(i);
        p.setY(i, sy + z * Math.sin(a)); p.setZ(i, sz + z * Math.cos(a));
      }
    } else for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setZ(i, p.getZ(i) - bend * h * y * y); }
    geo.computeBoundingBox(); const ctr = geo.boundingBox.getCenter(new THREE.Vector3());
    geo.translate(-ctr.x, -ctr.y, -ctr.z); geo.computeVertexNormals();
    const m = part(geo, 0xffffff, { part: partName, ow: o.ow || 1.1, mat: { vertexColors: true, emissive: new THREE.Color(o.em || C.ember), emissiveIntensity: o.gi || 0.32 } });
    m.position.copy(ctr);
    const piv = new THREE.Group(); piv.add(m); return piv;
  }
  function aimPivot(K, piv, p, d, L, sink) {
    const n = d.clone().normalize(); piv.quaternion.setFromUnitVectors(K.V(0, 1, 0), n);
    piv.position.copy(p).addScaledVector(n, -L * sink); return piv;
  }
  /* flat ⚡ marking, extruded and centred so the ink outline fits */
  function boltM(K, h, color, em, gi, partName) {
    const { THREE, part } = K, s = new THREE.Shape();
    BOLT.forEach(([x, y], i) => (i ? s.lineTo(x * h, y * h) : s.moveTo(x * h, y * h)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: h * 0.06, bevelEnabled: true, bevelThickness: h * 0.03, bevelSize: h * 0.02, bevelSegments: 1, curveSegments: 1 });
    geo.center();
    return part(geo, color, { part: partName, ow: 1.1, mat: { emissive: new THREE.Color(em), emissiveIntensity: gi } });
  }
  /* jagged lightning: a thin tube along straight segments */
  function zigGeo(K, pts, r) {
    const { THREE } = K, path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    return new THREE.TubeGeometry(path, (pts.length - 1) * 4, r, 5, false);
  }

  /* fin-spikes along a curve; dirFn(tangent, point) gives the outward "back" direction */
  function spinesOn(K, parent, curve, ts, rFn, dirFn, sizeFn, cols, partName, mat) {
    const { THREE, part, vgrad } = K, tan = new THREE.Vector3(), p = new THREE.Vector3(), m4 = new THREE.Matrix4();
    ts.forEach((t, i) => {
      curve.getPointAt(t, p); curve.getTangentAt(t, tan);
      const y = dirFn(tan, p).clone(); y.addScaledVector(tan, -y.dot(tan)).normalize();
      const z = tan.clone().addScaledVector(y, -tan.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
      const L = sizeFn(i, t), geo = vgrad(new THREE.ConeGeometry(L * 0.42, L, 4, 1, true), cols[0], cols[1], -L / 2, L / 2);
      geo.translate(0, L / 2, 0); geo.rotateX(0.55);
      const m = part(geo, 0xffffff, { part: partName, ow: 1.14, mat: Object.assign({ vertexColors: true }, mat || {}) });
      m.scale.x = 0.45; m.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z)); m.position.copy(p).addScaledVector(y, rFn(t) * 0.8); parent.add(m);
    });
  }
  /* a short, chubby clawed foreleg on a pivot group (these are the "wings": the page swings them out by rotation.z) */

  /* point on an axis-aligned ellipsoid (centre c, radii r) in direction (x, y, z) */
  const onEll = (K, c, r, x, y, z) => { const n = K.V(x, y, z).normalize(), d = 1 / Math.hypot(n.x / r.x, n.y / r.y, n.z / r.z); return n.multiplyScalar(d).add(c); };

  /* ---------- the dragon head, shared by all stages: round gold head, small cream muzzle, big eyes, antlers, mane ---------- */
  function headOn(K, body, stage, pos, k) {
    const { THREE, part, basic, vgrad, mix, shade, V, noRay, INK } = K;
    const baby = stage === 'baby', asc = stage === 'ascend';
    const bc = baby ? mix(C.gold, 0xffffff, 0.2) : C.gold;
    const head = new THREE.Group(); head.position.set(pos[0], pos[1], pos[2]); head.scale.setScalar(k); body.add(head);
    const fx = { whisk: [], sparks: [], arcs: [], flames: [], bolts: [] };
    const SC = V(0, 0.14, 0), SR = V(0.432, 0.376, 0.384);
    const onSkull = (x, y, z) => onEll(K, SC, SR, x, y, z);
    /* grown dragons: the muzzle grows out of the skull itself (one seamless surface), gold on top and cream underneath */
    const deform = v => {
      const n = v.clone().normalize(), w = smooth(0.15, 0.8, n.z) * Math.exp(-Math.pow((n.y + 0.38) / 0.34, 2)) * Math.exp(-Math.pow(n.x / 0.5, 2));
      return V(v.x * (1 - 0.25 * w), v.y * (1 - 0.12 * w), v.z + 0.3 * w);
    };
    let skullGeo;
    if (baby) skullGeo = vgrad(new THREE.SphereGeometry(0.4, 36, 26), shade(bc, 0.93), mix(bc, 0xffffff, 0.3), -0.35, 0.4);
    else {
      skullGeo = new THREE.SphereGeometry(0.4, 48, 34);
      const p = skullGeo.attributes.position, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), lo = new THREE.Color(shade(bc, 0.93)), hi = new THREE.Color(mix(bc, 0xffffff, 0.3)), cr = new THREE.Color(C.cream), tc = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); const n = v.clone().normalize(), d = deform(v); p.setXYZ(i, d.x, d.y, d.z);
        tc.copy(lo).lerp(hi, smooth(-0.35, 0.4, d.y)).lerp(cr, 0.85 * smooth(-0.35, -0.65, n.y) * smooth(0.2, 0.7, n.z) * Math.exp(-Math.pow(n.x / 0.4, 2)));
        col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b;
      }
      skullGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); skullGeo.computeVertexNormals();
    }
    const skull = part(skullGeo, 0xffffff, { part: 'head', mat: { vertexColors: true } });
    skull.scale.set(1.08, 0.94, 0.96); skull.position.copy(SC); head.add(skull);
    /* a point on that surface, in head space, from a direction (azimuth phi from the front, elevation th) */
    const onFace = (phi, th, out) => deform(V(Math.sin(phi) * Math.cos(th), Math.sin(th), Math.cos(phi) * Math.cos(th)).multiplyScalar(0.4 + (out || 0))).multiply(skull.scale).add(SC);
    const sd = baby ? 0.2 : 0.36;
    let jaw;
    if (baby) {   /* small rounded muzzle with two nostril dots and a tiny smile */
      const snout = part(vgrad(new THREE.SphereGeometry(0.2, 18, 12), C.cream, mix(bc, C.cream, 0.45), -0.14, 0.12), 0xffffff, { part: 'head', mat: { vertexColors: true } });
      snout.scale.set(1.15, 0.72, sd / 0.2); snout.position.set(0, -0.02, 0.3); head.add(snout);
      for (const s of [-1, 1]) {
        const nd = new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 4), basic(0x7a4a1c)); nd.scale.set(1.3, 0.8, 0.5); nd.position.set(0.065 * s, 0.05, 0.3 + sd * 0.82); nd.rotation.y = 0.3 * s; head.add(nd);
      }
      const smile = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 4, 10, Math.PI), basic(INK)); smile.rotation.z = Math.PI; smile.position.set(0, -0.06, 0.3 + sd * 0.93); head.add(smile);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), basic(0x6e2232)); inner.scale.set(1.3, 0.45, 1.1); inner.position.set(0, -0.12, 0.3 + sd * 0.3); head.add(inner);
      jaw = new THREE.Group(); jaw.position.set(0, -0.1, 0.14); head.add(jaw);
      const chin = part(new THREE.SphereGeometry(0.15, 14, 10), C.cream, { part: 'head' }); chin.scale.set(1.1, 0.45, 0.6 + sd * 3); chin.position.set(0, -0.06, 0.18 + (sd - 0.2) * 0.5); jaw.add(chin);
    } else {
      /* closed mouth: one ink line along each side of the muzzle that curls up at the cheek, two ivory fangs over the lip,
         slanted nostrils near the tip; the chin under the line is the jaw the pages drop when it eats or roars */
      const ink = basic(INK);
      for (const s of [-1, 1]) {
        const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12; pts.push(onFace(s * 1.05 * a, -0.52 + 0.3 * smooth(0.6, 1, a), 0.004)); }
        head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.01, 5), ink));
        const fp = onFace(s * 0.3, -0.5, -0.01), fg = part(new THREE.ConeGeometry(0.018, 0.065, 6), C.claw, { part: 'head', ow: 1.2 });
        fg.rotation.x = Math.PI + 0.25; fg.position.copy(fp).add(V(0, -0.025, 0.008)); head.add(fg);
        const np = onFace(s * 0.2, -0.12, 0.002), hole = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), basic(0x5a2a14));
        hole.scale.set(1.5, 0.5, 0.5); hole.position.copy(np); hole.lookAt(np.clone().sub(SC).multiplyScalar(2).add(SC)); hole.rotateZ(-0.5 * s); head.add(hole);
      }
      jaw = new THREE.Group(); jaw.position.set(0, -0.1, 0.14); head.add(jaw);
      const chin = part(vgrad(new THREE.SphereGeometry(1, 16, 10), C.cream, mix(C.cream, bc, 0.35), -1, 1), 0xffffff, { part: 'head', mat: { vertexColors: true } }); chin.scale.set(0.1, 0.04, 0.17); chin.position.set(0, 0.012, 0.24); jaw.add(chin);
      const beard = flame(K, 0.2, 0.06, 'head', { cols: [C.crimson, C.crimson, C.ember], gi: asc ? 0.3 : 0.05, bend: 0.35 });
      aimPivot(K, beard, V(0, -0.04, 0.22), V(0, -1, -0.55), 0.2, 0.15); jaw.add(beard); if (asc) fx.flames.push(beard);
    }
    const eyes = eyesOn(K, head, [0.2, baby ? 0.19 : 0.18, 0.335], baby ? 1.6 : 1.3, baby ? { lid: 1.05, lift: 0.18, col: shade(bc, 0.97) } : { lid: 1.12, lift: 0, col: shade(bc, 0.95) });
    const blush = baby ? blushOn(K, head, [0.3, 0.0, 0.27], 0.075) : [];
    if (!baby) {   /* heavy brow ridges, low over the snout and sweeping up and back: a scowl */
      const bFn = (t, n, c, i, out) => out.copy(new THREE.Color(C.goldDk)).lerp(new THREE.Color(asc ? C.bolt : C.crimson), smooth(0.4, 1, t));
      for (const s of [-1, 1]) head.add(tube(K, [V(0.07 * s, 0.25, 0.39), V(0.17 * s, 0.3, 0.37), V(0.27 * s, 0.35, 0.29), V(0.34 * s, 0.42, 0.16)], 0.036, t => 1 - 0.75 * t, 0xffffff, 'head', { seg: 10, rad: 6, colorFn: bFn, ow: 0.012 }));
    }
    /* forehead lightning mark */
    const fb = boltM(K, baby ? 0.09 : asc ? 0.12 : 0.1, asc ? C.glow : C.bolt, C.bolt, asc ? 0.9 : 0.3, 'head'); fb.position.set(0, 0.36, 0.322); fb.rotation.x = -0.62; head.add(fb); fx.bolts.push(fb);

    const sparkAt = (parent, p, n, size) => {
      for (let j = 0; j < n; j++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(size * (j ? 0.7 : 1)), basic(j % 2 ? C.glow : C.spark));
        m.position.copy(p); m.userData.base = p.clone(); m.raycast = noRay; m.visible = false; parent.add(m); fx.sparks.push(m);
      }
    };
    const arcAt = (parent, ptsList, r) => {
      const vs = ptsList.map(pp => { const m = new THREE.Mesh(zigGeo(K, pp, r), basic(C.spark, { transparent: true, opacity: 0.95 })); m.raycast = noRay; m.visible = false; parent.add(m); return m; });
      fx.arcs.push(vs);
    };

    /* horns: two soft nubs → swept-back ivory antlers → glowing antlers */
    for (const s of [-1, 1]) {
      if (baby) {   /* a chubby little two-tined antler: unmistakably 龙角, not cat ears */
        const a = new THREE.Group(); a.position.copy(onSkull(0.3 * s, 1, -0.2)); a.position.y -= 0.03; head.add(a);
        const bFn = (t, n, c, i, out) => out.copy(new THREE.Color(C.ivory)).lerp(new THREE.Color(C.goldLt), smooth(0.3, 1, t));
        [
          [[V(0, 0, 0), V(0.03 * s, 0.1, -0.03), V(0.07 * s, 0.19, -0.1), V(0.1 * s, 0.24, -0.19)], 0.052],
          [[V(0.035 * s, 0.11, -0.04), V(0.075 * s, 0.15, 0.0), V(0.1 * s, 0.17, 0.02)], 0.032]
        ].forEach(([pts, r]) => a.add(tube(K, pts, r, t => 1 - 0.6 * t * t, 0xffffff, 'head', { seg: 8, rad: 7, colorFn: bFn, ow: 0.013 })));
        const tipG = new THREE.SphereGeometry(1, 8, 6);
        [[V(0.1 * s, 0.24, -0.19), 0.031], [V(0.1 * s, 0.17, 0.02), 0.02]].forEach(([p, r]) => { const b = part(tipG, C.goldLt, { part: 'head', ow: 1.25 }); b.scale.setScalar(r); b.position.copy(p); a.add(b); });
        continue;
      }
      const hk = asc ? 1.4 : 1.42;
      const a = new THREE.Group(); a.position.copy(onSkull(0.36 * s, 1, -0.2)); a.position.y -= 0.02; a.scale.setScalar(hk); head.add(a);
      const h0 = new THREE.Color(asc ? C.goldLt : C.ivory), h1 = new THREE.Color(asc ? C.bolt : C.gold);
      const hFn = (t, n, c, i, out) => out.copy(h0).lerp(h1, smooth(0.1, 1, t));
      const hm = asc ? { emissive: new THREE.Color(C.bolt), emissiveIntensity: 0.35 } : null;
      [
        [[V(0, 0, 0), V(0.05 * s, 0.13, -0.03), V(0.12 * s, 0.25, -0.12), V(0.2 * s, 0.33, -0.26), V(0.26 * s, 0.36, -0.42), V(0.3 * s, 0.36, -0.56)], 0.058],
        [[V(0.08 * s, 0.18, -0.06), V(0.12 * s, 0.29, -0.04), V(0.13 * s, 0.39, -0.07)], 0.036],
        [[V(0.2 * s, 0.32, -0.25), V(0.25 * s, 0.42, -0.3), V(0.27 * s, 0.48, -0.38)], 0.034]
      ].forEach(([pts, r]) => a.add(tube(K, pts, r, t => 1 - 0.88 * t, 0xffffff, 'head', { seg: 10, rad: 6, colorFn: hFn, mat: hm, ow: 0.013 })));
      const burr = part(new THREE.SphereGeometry(0.06, 10, 6), C.goldDk, { part: 'head', ow: 1.12 }); burr.scale.set(1, 0.6, 1); a.add(burr);
    }

    /* two whiskers (they are the "wings": a pivot the page swings, with an inner group the update sways):
       short sparking curls on the hatchling, long flowing ones later */
    const wPts = baby ? [[0, 0, 0], [0.09, -0.01, 0.02], [0.17, -0.02, -0.01], [0.21, 0.03, -0.05], [0.18, 0.07, -0.05], [0.15, 0.05, -0.02]]
      /* shorter whiskers (0.6x) that roll into a curl at the end instead of trailing off the picture */
      /* long whiskers streaming back past the cheeks in a lazy S */
      : [[0, 0, 0], [0.1, -0.03, 0.02], [0.22, -0.07, -0.03], [0.34, -0.08, -0.15], [0.43, -0.03, -0.3], [0.5, 0.04, -0.45], [0.56, 0.03, -0.6]].map(([x, y, z]) => asc ? [x * 1.1, y, z * 1.1] : [x, y, z]);
    const wings = [];
    const w0 = new THREE.Color(baby ? C.goldLt : C.gold), w1 = new THREE.Color(baby ? C.cream : asc ? C.bolt : C.crimson);
    const wFn = (t, n, c, i, out) => out.copy(w0).lerp(w1, smooth(0.2, 1, t));
    const wm = asc ? { emissive: new THREE.Color(C.bolt), emissiveIntensity: 0.3 } : null;
    for (const s of [-1, 1]) {
      const wp = new THREE.Group(); wp.position.set(0.19 * s, -0.03, 0.3 + sd * 0.45); wp.userData.s = s; head.add(wp); wings.push(wp);
      const wg = new THREE.Group(); wp.add(wg);
      const pts = wPts.map(([x, y, z]) => V(x * s, y, z));
      wg.add(tube(K, pts, baby ? 0.02 : 0.028, baby ? t => 1 - 0.3 * t : t => 1 - 0.8 * t, 0xffffff, 'wing', { seg: baby ? 12 : 24, rad: 6, colorFn: wFn, mat: wm, ow: 0.012 }));
      fx.whisk.push(wg);
      if (baby) {   /* the hatchling's whisker curls crackle */
        const tip = pts[pts.length - 1];
        sparkAt(wg, tip, 2, 0.026);
        let seed = s > 0 ? 3 : 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        arcAt(wg, [0, 1].map(() => { const pp = [tip.clone()]; for (let j = 1; j <= 4; j++) pp.push(tip.clone().add(V((0.025 * j + (rnd() - 0.5) * 0.03) * s, 0.03 * j + (rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.04))); return pp; }), 0.006);
      }
    }

    /* mane = crest: a few swept-back tufts whose tips roll into 祥云 curls (fire once it ascends) */
    const crest = new THREE.Group(); crest.position.set(0, 0.3, -0.24); head.add(crest);
    /* hatchling: two golden fin-ears sweeping out behind the cheeks; later: a fire mane (kept short so it frames the face) */
    const maneCols = baby ? [C.goldDk, C.gold, C.goldLt] : asc ? [C.crimson, C.ember, C.flame] : [C.crimson, C.crimson, C.ember];
    const angs = baby ? [-1.1, 1.1] : [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
    angs.forEach(a => {
      const p = baby ? onSkull(Math.sin(a) * 1.0, 0.25, -0.5) : onSkull(Math.sin(a), Math.cos(a) * 0.9 + 0.05, -0.45);
      const d = baby ? V(Math.sin(a) * 1.0, 0.45, -0.7) : V(Math.sin(a) * 1.2, Math.cos(a) * 0.95 + 0.1, -0.75);
      const L = baby ? 0.24 : (asc ? 0.5 : 0.44) * 1.05 * (1 - Math.abs(a) * 0.12), r = L * (baby ? 0.34 : 0.3);
      const f = flame(K, L, r, 'head', { cols: maneCols, gi: asc ? 0.35 : 0.05, curl: baby ? 2.6 : 1.7, segs: 8 });
      /* roll every tip backward and outward, away from the face */
      aimPivot(K, f, p.sub(crest.position), d, L, 0.22); if (!baby) f.rotateY(Math.PI - a * 0.6); crest.add(f); if (asc) fx.flames.push(f);
    });

    const top = new THREE.Object3D(); top.position.set(0, baby ? 0.75 : asc ? 1.0 : 0.95, 0); head.add(top);
    const mouth = new THREE.Object3D(); mouth.position.set(0, -0.1, 0.36 + sd); head.add(mouth);
    return { head, eyes, blush, jaw, mouth, top, crest, fx, wings };
  }

  /* shared per-frame effects */
  function sparkle(fx, t, awake, duty) {
    fx.sparks.forEach((m, i) => {
      const on = awake && flick(t, i, 12, duty); m.visible = on;
      if (!on) return;
      const b = m.userData.base;
      m.position.set(b.x + Math.sin(t * 37 + i * 3) * 0.025, b.y + Math.sin(t * 29 + i) * 0.025, b.z + Math.sin(t * 41 + i * 2) * 0.02);
      m.rotation.set(t * 7 + i, t * 5, 0); m.scale.setScalar(0.7 + hash(Math.floor(t * 12) + i * 3.3) * 0.6);
    });
    fx.arcs.forEach((vs, i) => { const on = awake && flick(t, i + 40, 10, duty * 0.8), v = Math.floor(t * 18 + i) % vs.length; vs.forEach((m, j) => { m.visible = on && j === v; }); });
  }
  function flicker(list, t) {
    list.forEach((f, i) => { const k = 0.1 * Math.sin(t * 9 + i * 1.7) + 0.05 * Math.sin(t * 23 + i * 0.9); f.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6); });
  }
  const swayWhiskers = (list, t, amp) => list.forEach((w, i) => { w.rotation.y = Math.sin(t * 1.9 + i * 2) * 0.1 * amp; w.rotation.z = Math.sin(t * 2.6 + i * 1.3) * 0.08 * amp; });
  /* round trunk: gold back, cream front */

  /* overlapping belly plates down the front of that trunk */

  /* a fire tuft (a few flame tongues fanned along `dir`) */
  function tuftOn(K, parent, at, dir, sizes, cols, partName, gi, list) {
    const { THREE, V } = K, g = new THREE.Group(); g.position.copy(at); g.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); parent.add(g);
    const n = sizes.length;
    sizes.forEach((L, j) => {
      const a = (j - (n - 1) / 2) * 0.55, f = flame(K, L, L * 0.32, partName, { cols, gi, bend: 0.25 });
      aimPivot(K, f, V(0, 0, 0), V(Math.sin(a), Math.cos(a), 0), L, 0.15); g.add(f); if (list) list.push(f);
    });
    return g;
  }

  /* one tile of overlapping fish scales, two rows tall, drawn tail-side first so each row tucks under the one nearer the
     head; grey on white, so the material colour tints it. Shared by every dragon on the page. */
  let scaleTex = null;
  function scaleTexture(THREE) {
    if (scaleTex) return scaleTex;
    const S = 128, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
    const r = S * 0.56;
    for (let k = 4; k >= -2; k--) for (let m = -1; m <= 2; m++) {
      const cx = m * S + (k % 2 ? S / 2 : 0), cy = k * S / 2 - S * 0.2;
      const gr = g.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.62, '#f4f1ea'); gr.addColorStop(1, '#b9ab90');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#7a5a2a'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r - 2, 0.12, Math.PI - 0.12); g.stroke();
    }
    scaleTex = new THREE.CanvasTexture(cv); scaleTex.wrapS = scaleTex.wrapT = THREE.RepeatWrapping;
    return scaleTex;
  }
  /* a thin shell over the back sector of a tube: scales `cell` wide, laid along the body with their round edges toward the tail */
  function scaleSkin(K, curve, Rfn, backFn, color, cell, seg, partName, mat) {
    const { THREE } = K, rad = 18, A = 1.95, L = curve.getLength(), pos = [], uv = [], idx = [];
    const c = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const t = i / seg; curve.getPointAt(t, c); curve.getTangentAt(t, tan);
      const back = backFn(t); back.addScaledVector(tan, -back.dot(tan)).normalize(); side.crossVectors(tan, back).normalize();
      const r = Rfn(t);
      for (let j = 0; j <= rad; j++) {
        const a = -A + 2 * A * j / rad, ca = Math.cos(a) * (r + 0.004), sa = Math.sin(a) * (r + 0.004);
        pos.push(c.x + back.x * ca + side.x * sa, c.y + back.y * ca + side.y * sa, c.z + back.z * ca + side.z * sa);
        uv.push(a * r / cell, -t * L / (cell * 0.5));
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b2 = a + 1, c2 = a + rad + 1, d = c2 + 1; idx.push(a, b2, c2, b2, d, c2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, K.toon(color, Object.assign({ map: scaleTexture(THREE) }, mat || {})));
    m.userData.part = partName; return m;
  }

  /* the serpent body: one strongly tapering line (thick behind the head, thin at the tail) split into body + tail,
     a thin cream belly stripe underneath, a continuous crimson fin crest along the spine and a flame tuft on the tail tip */
  function serpentOn(K, body, o) {
    const { THREE, part, V } = K;
    const bodyPts = o.pts.slice(0, o.split + 1), tailPts = o.pts.slice(o.split);
    const Lb = new THREE.CatmullRomCurve3(bodyPts).getLength(), Lt = new THREE.CatmullRomCurve3(tailPts).getLength(), f = Lb / (Lb + Lt);
    const gC = new THREE.Color(o.bc), pC = new THREE.Color(C.plate), pD = new THREE.Color(C.plate).lerp(new THREE.Color(C.goldLt), 0.6), dC = new THREE.Color(o.bc).lerp(new THREE.Color(C.goldDk), 0.45), bd = new THREE.Vector3();
    /* gold scales with a darker spine line, and a cream belly made of alternating plates (one ring each) */
    const colorFor = map => (t, n, c, i, out, j) => {
      const w = smooth(0.05, 0.2, map(t)); bd.set(0, -0.25 - 0.75 * w, 1 - w).normalize(); const k = n.dot(bd);
      out.copy(gC).lerp(dC, smooth(-0.55, -0.95, k)).lerp(i % 2 ? pD : pC, smooth(0.5, 0.8, k));
    };
    const bm = tube(K, bodyPts, 1, t => o.R(t * f), 0xffffff, 'belly', { seg: o.seg || 36, rad: o.rad || 12, ow: 0.02, colorFn: colorFor(t => t * f), mat: o.mat });
    body.add(bm);
    const root = tailPts[0];
    const tail = new THREE.Group(); tail.position.copy(root); body.add(tail);
    const tm = tube(K, tailPts.map(p => p.clone().sub(root)), 1, t => o.R(f + t * (1 - f)), 0xffffff, 'tail', { seg: o.seg || 36, rad: 10, ow: 0.018, colorFn: colorFor(t => f + t * (1 - f)), mat: o.mat });
    tail.add(tm);
    const joint = part(new THREE.SphereGeometry(o.R(f), 10, 8), o.bc, { part: 'tail', outline: false }); tail.add(joint);
    if (o.scales) {   /* overlapping scales over the back half; the cream belly plates stay as painted */
      const backAt = map => t => { const w = smooth(0.05, 0.2, map(t)); return V(0, 0.25 + 0.75 * w, w - 1).normalize(); };
      bm.add(scaleSkin(K, bm.userData.curve, t => o.R(t * f), backAt(t => t * f), o.bc, o.scales, o.seg || 36, 'belly', o.mat));
      tm.add(scaleSkin(K, tm.userData.curve, t => o.R(f + t * (1 - f)), backAt(t => f + t * (1 - f)), o.bc, o.scales, o.seg || 36, 'tail', o.mat));
    }
    /* crest: closely spaced fins that lean toward the tail, sized with the body */
    const dorsal = tan => V(0, 1, -1.3 * Math.abs(tan.y));
    const fins = (curve, len, map, partName, parent) => {
      const n = Math.max(3, Math.round(len / o.finGap)), ts = [];
      for (let i = 0; i < n; i++) ts.push((i + 0.5) / n);
      spinesOn(K, parent, curve, ts, t => o.R(map(t)), dorsal, (i, t) => o.fin * (0.35 + 0.65 * o.R(map(t)) / o.R(0.1)) * (o.finAlt && i % 2 ? o.finAlt : 1), o.finCols, partName, o.finMat);
    };
    fins(bm.userData.curve, Lb, t => t * f, 'belly', body);
    fins(tm.userData.curve, Lt, t => f + t * (1 - f), 'tail', tail);
    const tc = tm.userData.curve;
    const tuft = tuftOn(K, tail, tc.getPointAt(0.985), tc.getTangentAt(1).add(V(0, 0.35, 0)), o.tuft, o.tuftCols, 'tail', o.gi || 0.05, o.flames);
    return { tail, tuft, curve: bm.userData.curve, R: u => o.R(u * f) };
  }
  /* a short dragon leg off the body curve at t: a chubby limb, a round paw and three ivory claw balls */
  function legOn(K, body, curve, R, t, s, o) {
    const { THREE, part, V } = K, p = curve.getPointAt(t), tan = curve.getTangentAt(t), up = V(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(tan, up); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize().multiplyScalar(s);
    /* the curve runs head to tail, so the way the dragon faces is against its tangent; turn that toward the viewer a little
       so the paws and talons read from the front */
    const fwd = V(-tan.x, 0, -tan.z); if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); fwd.normalize().lerp(V(0, 0, 1), o.face == null ? 0.5 : o.face).normalize();
    const r = R(t), at = p.clone().addScaledVector(side, r * 0.7).add(V(0, -r * 0.35, 0));
    const dir = side.clone().multiplyScalar(0.55).add(V(0, -1, 0)).addScaledVector(fwd, o.reach || 0.35).normalize(), L = o.L, lr = o.r;
    const g = new THREE.Group(); g.position.copy(at); body.add(g);
    if (o.elbow) {   /* a little flame licking back off each elbow */
      const f = flame(K, lr * 2.6, lr * 0.8, 'belly', { cols: [C.crimson, C.ember, C.flame], gi: o.elbowGi || 0.1, bend: 0.3 });
      aimPivot(K, f, dir.clone().multiplyScalar(L * 0.35), fwd.clone().negate().add(V(0, 0.6, 0)).addScaledVector(side, 0.4), lr * 2.6, 0.1); g.add(f); if (o.flames) o.flames.push(f);
    }
    const limb = part(new THREE.SphereGeometry(1, 16, 12), C.gold, { part: 'belly', ow: 1.1, mat: o.mat }); limb.scale.set(lr, L * 0.55, lr); limb.position.copy(dir).multiplyScalar(L * 0.4); limb.quaternion.setFromUnitVectors(up, dir); g.add(limb);
    const pawAt = dir.clone().multiplyScalar(L * 0.9), paw = part(new THREE.SphereGeometry(1, 14, 10), C.goldLt, { part: 'belly', ow: 1.12, mat: o.mat }); paw.scale.set(lr * 1.05, lr * 0.78, lr * 1.0); paw.position.copy(pawAt); g.add(paw);
    /* three toes splayed forward, each ending in an ivory talon that hooks down to grip */
    const sideN = side.clone().normalize(), toeG = new THREE.SphereGeometry(1, 10, 8), talG = new THREE.ConeGeometry(lr * 0.22, lr * 0.75, 6);
    for (let i = -1; i <= 1; i++) {
      const td = fwd.clone().addScaledVector(sideN, i * 0.45).add(V(0, -0.15, 0)).normalize(), tl = lr * (i ? 0.75 : 0.9);
      const base = pawAt.clone().addScaledVector(td, lr * 0.7);
      const toe = part(toeG, C.goldLt, { part: 'belly', ow: 1.14, mat: o.mat }); toe.scale.set(lr * 0.34, tl * 0.6, lr * 0.34); g.add(aim(K, toe, base, td, tl * 1.2, 0.5));
      const tip = base.clone().addScaledVector(td, tl * 0.55);
      g.add(aim(K, part(talG, C.claw, { part: 'belly', ow: 1.18 }), tip, td.clone().add(V(0, -1.1, 0)), lr * 0.75, 0.3));
    }
    return { g, paw: g.position.clone().add(pawAt), fwd };
  }
  const fatMid = R => u => R(u) * (1 + 0.2 * Math.exp(-Math.pow((u - 0.38) / 0.2, 2)));
  /* 祥云 puff cluster (decoration only, never tapped) */
  function cloudOn(K, parent, at, k, flip) {
    const { THREE, part, vgrad } = K, c = new THREE.Group(); c.position.copy(at); c.scale.setScalar(k); parent.add(c);
    [[0, 0, 0, 0.17], [-0.2, -0.03, 0.02, 0.12], [0.2, -0.02, 0, 0.13], [0.36, -0.05, 0.03, 0.08]].forEach(([x, y, z, r]) => {
      const m = part(vgrad(new THREE.SphereGeometry(r, 12, 7), C.cloudLo, C.cloud, -r, r * 0.4), 0xffffff, { ow: 1.08, mat: { vertexColors: true } });
      m.scale.set(1, 0.6, 0.85); m.position.set(flip ? -x : x, y, z); c.add(m);
    });
    c.traverse(m => { m.raycast = K.noRay; });
    return c;
  }
  const radius = (a, b, p) => u => 0.045 + a * Math.pow(1 - u, p) * (0.88 + 0.12 * smooth(0, 0.12, u)) + b;

  /* ---------- 幼崽: a short chubby dragonling curled into a crescent, head up, nub horns, sparking whisker curls ---------- */
  function buildBaby(K) {
    const { THREE, mix, V } = K;
    const soft = c => mix(c, 0xffffff, 0.2);
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const H = headOn(K, body, 'baby', [0, 0.66, 0.12], 0.98);
    const S = serpentOn(K, body, {
      pts: [V(0, 0.62, 0.08), V(0.06, 0.36, 0.12), V(0.36, 0.24, 0.08), V(0.58, 0.23, -0.2), V(0.42, 0.21, -0.5), V(0, 0.2, -0.6), V(-0.42, 0.2, -0.46), V(-0.6, 0.2, -0.14), V(-0.5, 0.26, 0.14)],
      split: 4, R: u => 0.055 + 0.2 * (1 - u), bc: soft(C.gold), seg: 40, rad: 14, scales: 0.1, finGap: 0.12, fin: 0.21, finAlt: 0.6, finCols: [C.crimson, C.goldLt],
      tuft: [0.13, 0.16], tuftCols: [C.softRed, C.softRed, C.goldLt]
    });
    const hand = new THREE.Object3D(); hand.position.set(0.26, 0.4, 0.3); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); body.add(hand);
    const update = (now, dt, st) => {
      const awake = !(st && st.sleep), t = now * (awake ? 1 : 0.4);
      swayWhiskers(H.fx.whisk, t, 1.2);
      sparkle(H.fx, t, awake, st && (st.pet || st.act) ? 0.7 : 0.38);
      H.fx.bolts.forEach(b => { b.material.emissiveIntensity = 0.3 + 0.25 * Math.max(0, Math.sin(t * 2.5)); });
      S.tuft.children.forEach((f, i) => { f.rotation.z = Math.sin(t * 3.2 + i) * 0.12; });
    };
    return { g, body, centerY: 0.35, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: S.tail, hand, lift: 0, hover: false, pitchK: 1.35, footprint: 0.85, bouncy: 1.4, update };
  }

  /* ---------- 成年: head raised, body swimming in a low horizontal S just above the stone, fin crest from head to tail ---------- */
  function buildAdult(K) {
    const { THREE, V } = K;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const H = headOn(K, body, 'adult', [0, 1.2, 0.2], 0.8);
    /* the body rises and dives through the clouds in humps instead of lying on the stone */
    const S = serpentOn(K, body, {
      pts: [V(0, 1.2, 0.1), V(0.03, 0.9, 0.15), V(0.3, 0.6, 0.12), V(0.74, 0.86, -0.12), V(0.66, 0.42, -0.5), V(0.1, 0.28, -0.52), V(-0.42, 0.8, -0.42), V(-0.86, 0.3, -0.14), V(-1.1, 0.7, 0.12)],
      split: 5, R: radius(0.19, 0, 0.9), bc: C.gold, seg: 56, rad: 14, scales: 0.14, finGap: 0.18, fin: 0.42, finAlt: 0.62, finCols: [C.crimson, C.flame],
      tuft: [0.28, 0.4, 0.28], tuftCols: [C.crimson, C.crimson, C.ember]
    });
    /* four short legs, three claws each */
    [[0.2, 1], [0.2, -1], [0.62, 1], [0.62, -1]].forEach(([t, s]) => legOn(K, body, S.curve, S.R, t, s, { L: 0.26, r: 0.07, elbow: true }));
    /* the two low coils rest on 祥云 */
    K.fx(cloudOn(K, g, V(0.24, 0.13, -0.52), 0.9, false));
    K.fx(cloudOn(K, g, V(-0.82, 0.15, -0.12), 0.85, true));
    const hand = new THREE.Object3D(); hand.position.set(0.28, 0.7, 0.3); hand.rotation.set(0.2, 0, -0.55); body.add(hand);
    const update = (now, dt, st) => {
      const awake = !(st && st.sleep), t = now * (awake ? 1 : 0.4);
      swayWhiskers(H.fx.whisk, t, 1);
      const pulse = 0.22 + 0.2 * Math.max(0, Math.sin(t * 2.3)) + (awake && flick(t, 7, 8, 0.1) ? 0.7 : 0);
      H.fx.bolts.forEach(b => { b.material.emissiveIntensity = pulse; });
      S.tuft.children.forEach((f, i) => { f.rotation.z = Math.sin(t * 2.6 + i) * 0.1; });
    };
    return { g, body, centerY: 0.7, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: S.tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.15, bouncy: 0.9, update };
  }

  /* ---------- 化形: flying higher through 祥云 in a long wave, glowing antlers, fire mane and crest, pearl before its mouth ---------- */
  function buildAscend(K) {
    const { THREE, basic, V, noRay } = K;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.scale.setScalar(1.07);
    const flames = [];
    const H = headOn(K, body, 'ascend', [0, 1.24, 0.19], 0.8);
    H.fx.flames.forEach(f => flames.push(f));
    const S = serpentOn(K, body, {
      pts: [V(0, 1.24, 0.1), V(0.04, 0.94, 0.15), V(0.3, 0.64, 0.12), V(0.8, 0.98, -0.16), V(0.64, 0.46, -0.5), V(0.1, 0.34, -0.5), V(-0.44, 0.92, -0.42), V(-0.9, 0.44, -0.16), V(-1.14, 0.7, 0.08), V(-1.12, 1.02, 0.2), V(-0.92, 1.22, 0.18)],
      split: 5, R: radius(0.2, 0, 0.9), bc: C.gold, seg: 64, rad: 14, scales: 0.14, finGap: 0.18, fin: 0.44, finAlt: 0.62, finCols: [C.crimson, C.flame],
      finMat: { emissive: new THREE.Color(C.ember), emissiveIntensity: 0.3 }, mat: { emissive: new THREE.Color(C.flame), emissiveIntensity: 0.08 },
      tuft: [0.32, 0.46, 0.32], tuftCols: null, gi: 0.35, flames
    });
    const legMat = { emissive: new THREE.Color(C.flame), emissiveIntensity: 0.08 };
    const legs = [[0.2, 1], [0.2, -1], [0.62, 1], [0.62, -1]].map(([t, s]) => legOn(K, body, S.curve, S.R, t, s, { L: 0.27, r: 0.072, mat: legMat, reach: t < 0.4 ? 0.9 : 0.35, elbow: true, elbowGi: 0.35, flames }));

    /* ---- aura: a subtle rune wheel, two lightning arcs, four motes, the pearl, and three 祥云 it swims through ---- */
    const aura = new THREE.Group(); g.add(aura);
    const fxMat = (c, op) => basic(c, { transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
    const quadsGeo = quads => {
      const pos = [];
      for (const [cx, cy, w, h, a] of quads) {
        const ca = Math.cos(a), sa = Math.sin(a), q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * ca - y * sa, cy + x * sa + y * ca, 0]);
        pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return geo;
    };
    /* (the bagua wheel is gone: it crowded the body) */
    const wheel = new THREE.Group(); aura.add(wheel);
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const orbit = new THREE.Group(); aura.add(orbit);
    const arcs = [];
    for (let i = 0; i < 2; i++) {
      const vs = [];
      for (let v = 0; v < 2; v++) {
        const pp = [], a0 = i * Math.PI + 0.8, yc = 0.5 + i * 0.35;
        for (let j = 0; j < 7; j++) { const f = j / 6, e = j % 6 ? 1 : 0, a = a0 + (f - 0.5) * 0.7, R = 1.22 + (rnd() - 0.5) * 0.12 * e; pp.push(V(Math.sin(a) * R, yc + (f - 0.5) * 0.2 + (rnd() - 0.5) * 0.16 * e, Math.cos(a) * R)); }
        const vg = new THREE.Group(); orbit.add(vg);
        vg.add(new THREE.Mesh(zigGeo(K, pp, 0.026), fxMat(C.bolt, 0.35)));
        vg.add(new THREE.Mesh(zigGeo(K, pp, 0.01), basic(C.spark)));
        vs.push(vg);
      }
      arcs.push(vs);
    }
    const motes = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), basic(i % 2 ? C.spark : C.glow)); orbit.add(m); motes.push(m); }
    /* the pearl is held between the front claws */
    const fp = legs[0].paw.z > legs[1].paw.z ? legs[0].paw : legs[1].paw, pAt = fp.clone().add(V(0, 0.1, 0.1));
    const pearl = new THREE.Group(); pearl.position.copy(pAt); aura.add(pearl);
    pearl.add(K.part(new THREE.SphereGeometry(0.105, 14, 10), C.pearl, { ow: 1.1, mat: { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.45 } }));
    const pGlow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), fxMat(C.glow, 0.35)); pearl.add(pGlow);
    const pSpin = new THREE.Group(); pearl.add(pSpin);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, f = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), fxMat(i % 2 ? C.ember : C.flame, 0.85)); f.scale.set(0.5, 1.7, 0.5); f.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0); f.rotation.z = a - Math.PI / 2; pSpin.add(f); }
    K.fx(aura);
    const clouds = [cloudOn(K, g, V(0.7, 0.42, 0.12), 0.9, false), cloudOn(K, g, V(-0.66, 0.3, -0.02), 1, true), cloudOn(K, g, V(0.05, 0.12, -0.62), 0.85, false)];
    clouds.forEach(K.fx);
    clouds.forEach(c => { c.userData.y = c.position.y; });
    const hand = new THREE.Object3D(); hand.position.set(0.28, 0.76, 0.3); hand.rotation.set(0.2, 0, -0.55); body.add(hand);

    const update = (now, dt, st) => {
      const awake = !(st && st.sleep), t = now * (awake ? 1 : 0.35);
      wheel.rotation.z = t * 0.2;
      orbit.rotation.y = t * 0.8;
      arcs.forEach((vs, i) => { const on = awake && flick(t, i, 6, 0.55), v = Math.floor(t * 16 + i * 5) % 2; vs.forEach((vg, j) => { vg.visible = on && j === v; }); });
      motes.forEach((m, i) => { const a = i / motes.length * Math.PI * 2 + Math.PI / 4; m.position.set(Math.sin(a) * 1.05, 0.7 + (i % 2) * 0.5 + Math.sin(t * 2 + i) * 0.08, Math.cos(a) * 1.05); m.rotation.y = t * 3 + i; });
      pearl.position.y = pAt.y + Math.sin(t * 1.8) * 0.02;
      pSpin.rotation.z = t * 3; pGlow.scale.setScalar(1 + 0.15 * Math.sin(t * 5));
      clouds.forEach((c, i) => { c.position.y = c.userData.y + Math.sin(t * 0.9 + i * 2.1) * 0.03; });
      flicker(flames, t);
      swayWhiskers(H.fx.whisk, t, 1.2);
      const pulse = 0.45 + 0.3 * Math.max(0, Math.sin(t * 2.8)) + (awake && flick(t, 9, 9, 0.15) ? 0.6 : 0);
      H.fx.bolts.forEach(b => { b.material.emissiveIntensity = pulse; });
    };
    return { g, body, centerY: 0.9, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: S.tail, hand, lift: 0.35, hover: true, pitchK: 0.85, footprint: 0.9, bouncy: 0.8, update };
  }

  LP.dragon = {
    label: '金霆灵龙', name: '小霆', element: '雷', tier: 'rare',
    voice: { pitch: 780, type: 'triangle' },
    egg: { shell: 0xf5be45, spot: 0x8a5cff, glow: 0xd9c9ff },
    hatchLine: '嗷呜～咔嚓！小龙破壳，自带雷声！',
    lines: {
      head: ['嗷呜～', '摸龙角会被电一下哦', '今晚打几局？本龙罩你', '别揉乱我的龙须'],
      belly: ['哈哈鳞片好痒', '龙肚皮可是金的！', '咕噜…别戳，会打雷'],
      wing: ['龙爪出击！', '看我的雷霆爪！', '握拍姿势标准吧'],
      tail: ['龙尾一甩，雷声隆隆！', '别拽尾巴，会冒火花', '转一圈给你看～'],
      pet: ['呼噜…好舒服', '摸得鳞片都亮了', '再摸摸，给你放个小闪电'],
      eat: ['好吃！嗷呜～', '嗝～冒了个火星', '灵果配雷电，绝了'],
      catch: ['接住啦！雷霆接杀！', '龙爪稳稳的！', '这球带电的吧！'],
      miss: ['够不着…龙也会失手', '球太快，被闪了一下', '飞太远啦'],
      win: ['龙颜大悦！', '连胜继续，雷霆万钧！', '今天谁都打不过你'],
      night: ['呼…Zzz…（噼啪）']
    },
    stageNotes: {
      baby: '胖乎乎的小金龙弯成月牙趴着，昂着大脑袋和琥珀色大眼睛，头顶一对圆头小鹿角，背上一片片小金鳞，背上一排高低错落的小红鳍，卷卷的龙须尖上噼啪冒电火花。',
      adult: '昂首怒目的金龙：压低的红眉骨，龙吻从脸上自然长出，配斜挑的鼻孔，紧闭的嘴角往上一挑，两颗獠牙压在嘴唇上，下巴一撮火焰龙须；一对后掠的大鹿角，火焰鬃毛和两根飘到身后的长龙须；背上一片片层层叠叠的金鳞，身子在祥云间一起一伏，从头到尾一排高低交错的赤红背鳍，四只爪子带着弯钩利爪，肘后冒火，尾尖一大簇火。',
      ascend: '腾空穿云的雷龙：身子拉成更高的波浪在祥云间穿行，尾巴高高扬起，龙角和眉骨泛紫光，鬃毛、背鳍、肘火和尾尖都燃起火焰，爪间戏着一颗发光的龙珠，周身电弧闪动。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
