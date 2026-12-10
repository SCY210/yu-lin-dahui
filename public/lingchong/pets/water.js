/* 沧澜灵鲤 — water pet, after 鲤鱼跃龙门: a koi fry in a bubble → a plump koi spirit → a glowing koi leaping through the water gate.
   Koi reads: pouty lips, a coral 丹顶 and coral patches, scale arcs, translucent ribbed fins, a forked tail. See pets/CONTRACT.md and pets/ART.md. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* palette: main aqua/azure, light pearl-cream, accent coral (+ soft glow for water fx) */
  const C = {
    pearl: 0xf3fbff, aqua: 0x7fcdf0, azure: 0x4aa6de, deep: 0x2f78ad, cream: 0xfff4e0, coral: 0xff7550,
    lip: 0xff8f7a, finTip: 0xf2fcff, glow: 0xa6ecff, peach: 0xffd8c6, sky: 0xbfe6f8
  };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  function eyesOn(K, head, pos, size) {
    const { THREE, basic, INK } = K, eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.32 * s;
      /* azure iris, lighter at the bottom, around a big ink pupil */
      const r = 0.075 * size, iris = new THREE.Mesh(K.vgrad(new THREE.SphereGeometry(r, 20, 14), 0x9fe6ff, C.azure, -r, r * 0.2), basic(0xffffff, { vertexColors: true }));
      iris.scale.set(1, 1.18, 0.5); e.add(iris);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 0.76, 16, 12), basic(INK)); ball.scale.set(1, 1.18, 0.5); ball.position.set(0, 0.012 * size, 0.012 * size); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.026 * size, 8, 6), basic(0xffffff)); hl.position.set(0.022 * size, 0.035 * size, 0.035 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012 * size, 6, 4), basic(0xffffff)); hl2.position.set(-0.02 * size, -0.03 * size, 0.035 * size); e.add(hl2);
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 5), basic(0xff8f9a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.6 * s; head.add(b); out.push(b);
    }
    return out;
  }
  /* small pouty koi lips: upper lip on the head, lower lip on the jaw, a dark mouth behind */
  function lipsOn(K, head, pos, k) {
    const { THREE, part, basic } = K, y = pos[1] - 0.03, z = pos[2] - 0.01; k *= 0.72;
    const up = part(new THREE.SphereGeometry(0.05 * k, 10, 7), C.lip, { part: 'head', ow: 1.12 }); up.scale.set(1.3, 0.6, 0.8); up.position.set(0, y + 0.012 * k, z); head.add(up);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.035 * k, 8, 6), basic(0x5a2430)); hole.scale.set(1.2, 0.8, 0.6); hole.position.set(0, y - 0.02 * k, z - 0.005 * k); head.add(hole);
    const jaw = new THREE.Group(); jaw.position.set(0, y - 0.01 * k, z - 0.05 * k); head.add(jaw);
    const lo = part(new THREE.SphereGeometry(0.045 * k, 10, 7), C.lip, { part: 'head', ow: 1.12 }); lo.scale.set(1.2, 0.56, 0.78); lo.position.set(0, -0.032 * k, 0.045 * k); jaw.add(lo);
    const mouth = new THREE.Object3D(); mouth.position.set(0, y - 0.02 * k, z + 0.09 * k); head.add(mouth);
    return { jaw, mouth };
  }
  /* flat colour blotch lying on a sphere host of radius r; child of the host so it follows the host's scale */
  function patch(K, host, r, dir, w, h, color, mat) {
    const { THREE, toon } = K, n = dir.clone().normalize();
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), toon(color, mat));
    m.scale.set(w, r * 0.16, h); m.position.copy(n).multiplyScalar(r * 0.94); m.quaternion.setFromUnitVectors(K.V(0, 1, 0), n); host.add(m); return m;
  }
  /* koi scale arcs: thin half-rings lying on a sphere host, each bulging towards the tail (-z) */
  function scalesOn(K, host, r, dirs, size, color) {
    const { THREE, toon, V } = K, geo = new THREE.TorusGeometry(size, size * 0.14, 3, 7, Math.PI), mat = toon(color);
    for (const d of dirs) {
      const n = d.clone().normalize(), y = V(0, 0, -1).addScaledVector(n, n.z).normalize(), x = new THREE.Vector3().crossVectors(y, n);
      const m = new THREE.Mesh(geo, mat); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); m.position.copy(n).multiplyScalar(r * 1.0); host.add(m);
    }
  }
  /* point an object's +y along dir, with its +z as close as possible to normalHint */
  function orient(K, obj, dir, hint) {
    const { THREE } = K, y = dir.clone().normalize(), z = hint.clone().addScaledVector(y, -hint.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); return obj;
  }
  /* pillow-shaped fan fin: root at the origin, fanning along +y to a scalloped edge, thin in z, with darker fin rays baked into vertex colours.
     The geometry is centred on its middle so part()'s scaled outline works. */
  function fanGeo(K, o) {
    const { THREE } = K, NU = o.nu || 14, NV = o.nv || 4, len = o.len, sp = o.spread, pos = [], col = [], idx = [];
    const ca = new THREE.Color(o.c1), cb = new THREE.Color(o.c2), cr = new THREE.Color(o.rib || o.c1), t = new THREE.Color();
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= NV; j++) {
        const v = Math.sqrt(j / NV);
        for (let i = 0; i <= NU; i++) {
          const u = i / NU * 2 - 1, a = u * sp, f = ((u + 1) / 2 * o.lobes) % 1;
          const R = len * (0.82 + 0.18 * Math.sin(Math.PI * f)), r = R * v, w0 = len * 0.09 * (1 - v);
          const z = side * o.thick * Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v * v));
          pos.push(Math.sin(a) * r + u * w0, Math.cos(a) * r - len / 2, z);
          const ray = o.ribs ? Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ((u + 1) / 2 * o.ribs - 0.5)), 4) * smooth(0.1, 0.35, v) * (1 - 0.6 * v) : 0;
          t.copy(ca).lerp(cb, smooth(0.15, 1, v)).lerp(cr, ray * 0.7); col.push(t.r, t.g, t.b);
        }
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        if (side > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals(); return geo;
  }
  /* a fin on a pivot group: it grows along the pivot's +y; edge:true turns the sheet edge-on (thin in x) */
  function fin(K, o) {
    const { THREE, part } = K, piv = new THREE.Group();
    const mat = Object.assign({ vertexColors: true }, o.glow ? { emissive: new THREE.Color(o.glow), emissiveIntensity: o.gi || 0.14 } : {});
    const m = part(fanGeo(K, Object.assign({ lobes: 3, thick: 0.025, spread: 0.5 }, o)), 0xffffff, { part: o.part, ow: o.ow || 1.06, mat });
    m.position.y = o.len / 2; if (o.edge) m.rotation.y = Math.PI / 2; piv.add(m);
    return piv;
  }
  /* tapered tube (optionally a t-range of a longer curve) with its own ink outline tube */
  function tube(K, curve, r, rFn, color, partName, o) {
    o = o || {};
    const { THREE, toon, outlineMat, noRay } = K, t0 = o.t0 || 0, t1 = o.t1 === undefined ? 1 : o.t1;
    const path = new THREE.Curve(); path.getPoint = (s, out) => curve.getPointAt(t0 + s * (t1 - t0), out || new THREE.Vector3());
    const seg = o.seg || 24, rad = o.rad || 8;
    const make = (extra, colorFn) => {
      const geo = new THREE.TubeGeometry(path, seg, 1, rad, false), pos = geo.attributes.position, nor = geo.attributes.normal;
      const col = colorFn ? new Float32Array(pos.count * 3) : null, c = new THREE.Vector3(), n = new THREE.Vector3(), tc = new THREE.Color();
      for (let i = 0; i <= seg; i++) {
        const s = i / seg, t = t0 + s * (t1 - t0); path.getPointAt(s, c); const k = r * rFn(t) + extra;
        for (let j = 0; j <= rad; j++) {
          const id = i * (rad + 1) + j; n.set(nor.getX(id), nor.getY(id), nor.getZ(id));
          pos.setXYZ(id, c.x + n.x * k, c.y + n.y * k, c.z + n.z * k);
          if (col) { colorFn(t, n, tc); col[id * 3] = tc.r; col[id * 3 + 1] = tc.g; col[id * 3 + 2] = tc.b; }
        }
      }
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const m = new THREE.Mesh(make(0, o.colorFn), toon(o.colorFn ? 0xffffff : color, Object.assign({ vertexColors: !!o.colorFn }, o.mat || {})));
    if (partName) m.userData.part = partName;
    const ol = new THREE.Mesh(make(o.ow || 0.014), outlineMat); ol.raycast = noRay; m.add(ol);
    return m;
  }
  /* smooth belly oval: a thin cap cut from the host sphere itself (so it hugs the body exactly and sits just proud of it, no jagged
     intersection line), stretched into an oval, with a slightly larger half-tone rim underneath for a soft edge. */
  function bellyCap(K, host, r, dir, ang, sx, sz, color, rim, mat) {
    const { THREE, toon, V } = K, q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), v = new THREE.Vector3();
    [[ang * 1.12, 1.008, rim], [ang, 1.016, color]].forEach(([a, k, c]) => {
      const geo = new THREE.SphereGeometry(1, 20, 4, 0, Math.PI * 2, 0, a), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * sx, p.getY(i), p.getZ(i) * sz).normalize().multiplyScalar(r * k).applyQuaternion(q); p.setXYZ(i, v.x, v.y, v.z); }
      geo.computeVertexNormals(); host.add(new THREE.Mesh(geo, toon(c, mat)));
    });
  }
  const skinGrad = (K, geo, yLo, yHi, c1, c2) => K.vgrad(geo, c1 || C.pearl, c2 || C.aqua, yLo, yHi);
  /* irregular koi blotch hugging a sphere host of radius r (child of the host, so it follows its scale): a cap whose edge wobbles */
  function blot(K, host, r, dir, ang, color, o) {
    o = o || {};
    const { THREE, toon, V } = K, q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
    const NA = 48, NR = 7, sd = o.seed || 0, sx = o.sx || 1, kk = o.k || 1.012, pos = [], idx = [], v = new THREE.Vector3();
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) {
      const ph = j / NA * Math.PI * 2, a = ang * (1 + 0.2 * Math.sin(3 * ph + sd) + 0.1 * Math.sin(5 * ph + sd * 2.3)), th = a * i / NR;
      v.set(-Math.cos(ph) * Math.sin(th) * sx, Math.cos(th), Math.sin(ph) * Math.sin(th)).normalize().multiplyScalar(r * kk).applyQuaternion(q); pos.push(v.x, v.y, v.z);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1, c = b + 1, d = a + 1; idx.push(a, b, d, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, toon(color, o.mat)); host.add(m); return m;
  }
  /* koi barbels: a short whisker from each mouth corner curling down and out */
  function barbelsOn(K, head, y, z, k, mat) {
    const { THREE, V } = K;
    for (const s of [-1, 1]) {
      const c = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.08 * s, -0.025, 0.0), V(0.15 * s, -0.06, -0.04), V(0.18 * s, -0.08, -0.11), V(0.15 * s, -0.07, -0.17)].map(p => p.multiplyScalar(k).add(V(0.07 * s, y, z))));
      head.add(tube(K, c, 0.02, t => 1 - 0.4 * t, K.mix(C.lip, C.pearl, 0.35), 'head', { seg: 14, rad: 6, ow: 0.011, mat }));
    }
  }
  /* koi skin for a tube body: pearl, an azure ridge along the back, irregular coral patches at given (t, angle) spots */
  function koiSkin(K, spots, extra) {
    const pC = new K.THREE.Color(C.pearl), azC = new K.THREE.Color(C.azure), coC = new K.THREE.Color(C.coral), crC = new K.THREE.Color(C.cream), skC = new K.THREE.Color(C.sky);
    return (t, n, out) => {
      const a = Math.atan2(n.x, n.y);
      out.copy(pC).lerp(skC, smooth(0.0, 0.7, n.y)).lerp(crC, smooth(-0.3, -0.8, n.y) * 0.6);
      let sp = 0;
      spots.forEach(([t0, a0, wt, wa]) => { const da = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)), w = 1 + 0.25 * Math.sin(a * 3 + t0 * 20) + 0.15 * Math.sin(t * 31 + a0); sp = Math.max(sp, smooth(1, 0.82, Math.hypot((t - t0) / wt, da / wa) / w)); });
      out.lerp(coC, sp).lerp(azC, smooth(0.93, 0.985, n.y) * 0.9);
      if (extra) extra(t, n, out);
    };
  }

  /* ---------- 幼崽: a round koi fry with a cream tummy and a big forked tail at the back, floating inside a water bubble ---------- */
  function buildBaby(K) {
    const { THREE, part, basic, V, mix } = K;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    /* a koi fry: a big round pearl head and a little fish body tapering away behind it into a forked butterfly tail */
    const spine = new THREE.CatmullRomCurve3([V(0, 0.66, 0.0), V(0, 0.46, -0.16), V(0, 0.36, -0.38), V(0, 0.42, -0.6), V(0, 0.56, -0.74)]);
    const R = t => 0.32 * (1 - 0.74 * Math.pow(t, 1.0));
    const skin = koiSkin(K, [[0.55, 0.3, 0.16, 1.1]]);
    body.add(tube(K, spine, 1, R, 0xffffff, 'belly', { seg: 24, rad: 16, ow: 0.018, colorFn: skin }));
    const head = new THREE.Group(); head.position.set(0, 0.78, 0.1); body.add(head);
    const skull = part(skinGrad(K, new THREE.SphereGeometry(0.4, 36, 26), -0.1, 0.4, C.pearl, C.sky), 0xffffff, { part: 'head', mat: { vertexColors: true } }); skull.scale.set(1.06, 0.97, 1); skull.position.set(0, 0.04, 0.0); head.add(skull);
    blot(K, skull, 0.4, V(0.1, 0.92, -0.25), 0.55, C.coral, { seed: 2.1, sx: 1.1 });   /* 丹顶 */
    const eyes = eyesOn(K, head, [0.17, 0.02, 0.35], 1.7);
    const blush = blushOn(K, head, [0.28, -0.1, 0.29], 0.075);
    const { jaw, mouth } = lipsOn(K, head, [0, -0.15, 0.37], 0.95);
    /* small side fins */
    const wings = [], pfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.3 * s, 0.5, 0.02); w.userData.s = s; body.add(w);
      const f = fin(K, { len: 0.22, spread: 0.6, lobes: 2, ribs: 3, thick: 0.022, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'wing', glow: C.glow, gi: 0.08, nu: 10, nv: 3 });
      f.rotation.set(0, 0.4 * s, -s * (Math.PI / 2 + 0.45 - 0.42)); w.add(f); wings.push(w); pfins.push(f);
    }
    /* little azure dorsal fin */
    const dorsal = fin(K, { len: 0.2, spread: 0.55, lobes: 2, ribs: 3, thick: 0.02, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'belly', edge: true, glow: C.glow, gi: 0.08, nu: 10, nv: 3 });
    const p = spine.getPointAt(0.42); dorsal.position.set(0, p.y + R(0.42) * 0.8, p.z); dorsal.rotation.x = -1.0; body.add(dorsal);
    /* butterfly tail: one forked lobe each side, splayed up and out */
    const tail = new THREE.Group(); tail.position.copy(spine.getPointAt(0.97)); body.add(tail);
    const lobes = [];
    for (const s of [-1, 1]) {
      const f = fin(K, { len: 0.36, spread: 0.6, lobes: 2, ribs: 5, thick: 0.026, c1: mix(C.coral, C.pearl, 0.2), c2: mix(C.azure, C.finTip, 0.25), rib: C.deep, part: 'tail', glow: C.glow, gi: 0.08, nu: 14 });
      orient(K, f, V(0.6 * s, 0.55, -0.6).normalize(), V(s * 0.55, -0.45, 0.7)); tail.add(f); lobes.push(f);
    }
    /* a few bubbles rising round it (no bubble shell any more) */
    const bub = new THREE.Group(); bub.position.set(0, 0.7, 0); body.add(bub);
    const fxMat = (c, op) => basic(c, { transparent: true, opacity: op, depthWrite: false });
    const mini = [], miniGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(miniGeo, fxMat(0xe8fbff, 0.7)); m.scale.setScalar(0.001); bub.add(m); mini.push(m); }
    K.fx(bub);
    const top = new THREE.Object3D(); top.position.set(0, 0.6, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.12, -0.05, 0.08); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.4 : 1);
      lobes.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 5 + i * 1.2) * 0.22; });
      pfins.forEach((f, i) => { f.rotation.x = Math.sin(t * 5 + i * Math.PI) * 0.2; });
      dorsal.rotation.z = Math.sin(t * 2.6) * 0.06;
      mini.forEach((m, i) => {
        const p = (t * 0.22 + i / mini.length) % 1, a = i * 2.4 + 0.9;
        m.position.set(Math.cos(a) * 0.5, -0.3 + p * 0.8, Math.sin(a) * 0.4);
        m.scale.setScalar(0.022 + 0.022 * Math.sin(p * Math.PI)); m.material.opacity = 0.7 * Math.sin(p * Math.PI);
      });
    };
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0.15, hover: true, pitchK: 1.35, footprint: 0.95, bouncy: 1.35, update };
  }

  /* ---------- 成年: a koi leaning forward on its pelvic fins ---------- */
  function buildAdult(K) {
    const { THREE, part, basic, V, mix, noRay } = K;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    /* a teardrop koi leaning forward: big round head up front, the body tapering down and back to a thin tail root that lifts into a
       forked butterfly tail. No feet: it rests on its belly and a pair of pelvic fins. */
    const spine = new THREE.CatmullRomCurve3([V(0, 0.9, 0.16), V(0, 0.6, 0.0), V(0, 0.34, -0.2), V(0, 0.24, -0.46), V(0, 0.32, -0.72), V(0, 0.52, -0.9)]);
    const R = t => 0.47 * (1 - 0.78 * Math.pow(t, 1.05));
    const skin = koiSkin(K, [[0.44, 0.75, 0.15, 0.95], [0.52, -0.95, 0.12, 0.8], [0.8, 0.1, 0.09, 1.3]]);
    body.add(tube(K, spine, 1, R, 0xffffff, 'belly', { seg: 30, rad: 18, ow: 0.018, colorFn: skin }));
    /* scale arcs on the upper flanks */
    const sgeo = new THREE.TorusGeometry(0.055, 0.009, 3, 7, Math.PI), smat = K.toon(mix(C.azure, C.pearl, 0.25)), p = new THREE.Vector3(), tan = new THREE.Vector3();
    [[0.24, 1], [0.3, -1], [0.38, 1], [0.44, -1]].forEach(([t, s]) => {
      spine.getPointAt(t, p); spine.getTangentAt(t, tan);
      const side = V(s, 0, 0), n = side.addScaledVector(tan, -side.dot(tan)).normalize().lerp(V(0, 1, 0), 0.4).normalize();
      const y = tan.clone().negate().addScaledVector(n, tan.dot(n)).normalize(), x = new THREE.Vector3().crossVectors(y, n);
      const m = new THREE.Mesh(sgeo, smat); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); m.position.copy(p).addScaledVector(n, R(t) * 1.0); body.add(m);
    });
    /* tail: the fan pivots at the thin end of the body, so the page can wag it */
    const tail = new THREE.Group(); tail.position.copy(spine.getPointAt(0.97)); body.add(tail);
    const lobes = [];
    const fanG = new THREE.Group(); tail.add(fanG);
    for (const s of [-1, 1]) {
      const d = V(0.62 * s, 0.5, -0.6).normalize();
      const f = fin(K, { len: 0.78, spread: 0.62, lobes: 2, ribs: 6, thick: 0.03, c1: mix(C.coral, C.pearl, 0.15), c2: mix(C.azure, C.finTip, 0.25), rib: C.deep, part: 'tail', glow: C.glow, gi: 0.08, nu: 16 });
      orient(K, f, d, V(s * 0.55, -0.45, 0.7)); fanG.add(f); lobes.push(f);
    }
    /* tall azure dorsal fin on the back, edge-on */
    const dorsal = fin(K, { len: 0.44, spread: 0.6, lobes: 3, ribs: 5, thick: 0.024, c1: C.azure, c2: mix(C.azure, C.finTip, 0.45), rib: C.deep, part: 'belly', edge: true, glow: C.glow, gi: 0.08 });
    spine.getPointAt(0.34, p); dorsal.position.set(0, p.y + R(0.34) * 0.8, p.z); dorsal.rotation.x = -0.85; body.add(dorsal);
    /* pelvic fins propping it up on the ground, under the front of the belly */
    const pelv = [];
    for (const s of [-1, 1]) {
      const f = fin(K, { len: 0.26, spread: 0.7, lobes: 2, ribs: 4, thick: 0.02, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'belly', glow: C.glow, gi: 0.08, nu: 12, nv: 3 });
      f.position.set(0.3 * s, 0.26, -0.02); orient(K, f, V(0.7 * s, -0.6, 0.35), V(0.3 * s, 0.7, 0.4)); body.add(f); pelv.push(f);
    }
    /* big head */
    const head = new THREE.Group(); head.position.set(0, 0.98, 0.2); body.add(head);
    const skull = part(skinGrad(K, new THREE.SphereGeometry(0.44, 36, 26), -0.1, 0.44, C.pearl, C.sky), 0xffffff, { part: 'head', mat: { vertexColors: true } }); skull.scale.set(1.04, 0.98, 1); skull.position.set(0, 0.02, 0); head.add(skull);
    blot(K, skull, 0.44, V(0.08, 0.86, -0.5), 0.78, C.coral, { seed: 1.3, sx: 1.15 });   /* 丹顶 running back behind the eyes */
    blot(K, skull, 0.44, V(0, 0.15, -1), 0.42, C.azure, { seed: 0.4, sx: 0.5, k: 1.008 });   /* blue nape where the back ridge starts */
    const eyes = eyesOn(K, head, [0.17, 0.0, 0.4], 1.38);
    const blush = blushOn(K, head, [0.29, -0.11, 0.33], 0.07);
    const { jaw, mouth } = lipsOn(K, head, [0, -0.15, 0.43], 1.3);
    barbelsOn(K, head, -0.17, 0.39, 0.8);
    /* fan-shaped pectoral fins */
    const wings = [], pfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.4 * s, 0.62, 0.08); w.userData.s = s; body.add(w);
      const f = fin(K, { len: 0.34, spread: 0.6, lobes: 3, ribs: 5, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'wing', glow: C.glow, gi: 0.08 });
      f.rotation.set(0, 0.45 * s, -s * (Math.PI / 2 + 0.5)); w.add(f); wings.push(w); pfins.push(f);
    }
    /* water fx: faint ripples on the stone, a few bubbles from the mouth */
    const fx = new THREE.Group(); g.add(fx);
    const ripples = [], bubbles = [], bubGeo = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 36), basic(C.glow, { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012 + i * 0.002; m.scale.setScalar(0.5); fx.add(m); ripples.push(m); }
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(bubGeo, basic(0xe4f8ff, { transparent: true, opacity: 0.6, depthWrite: false })); m.position.set(0.05, 0.9, 0.62); m.scale.setScalar(0.001); fx.add(m); bubbles.push(m); }
    K.fx(fx);
    const top = new THREE.Object3D(); top.position.set(0, 0.62, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.12, 0.2, 0.1); hand.rotation.set(0.2, 0, -0.35); wings[1].add(hand);
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.4 : 1);
      ripples.forEach((m, i) => { const p = (t * 0.25 + i / 2) % 1; m.scale.setScalar(0.5 + p * 0.85); m.material.opacity = 0.32 * (1 - p) * Math.min(1, p * 6); });
      bubbles.forEach((m, i) => {
        const p = (t * 0.35 + i / bubbles.length) % 1;
        m.position.set(0.05 + Math.sin(p * 7 + i) * 0.06, 0.95 + p * 1.0, 0.68 + p * 0.1); m.scale.setScalar(0.025 + p * 0.035); m.material.opacity = 0.6 * (1 - p) * Math.min(1, p * 8);
      });
      pfins.forEach((f, i) => { f.rotation.x = Math.sin(t * 3.2 + i * Math.PI) * 0.15; });
      pelv.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 2.6 + i * Math.PI) * 0.12; });
      lobes.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 3 + i * 1.2) * 0.2; });
      dorsal.rotation.z = Math.sin(t * 2.4) * 0.06;
    };
    return { g, body, centerY: 0.6, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.0, bouncy: 1, update };
  }

  /* ---------- 化形: 鲤跃龙门 — a glowing koi spirit arching up through a ring of water: big head, a body that dips and flicks its forked
     tail up behind, long veil fins, a glowing 丹顶 with a crown fin, one orbiting pearl ---------- */
function buildAscend(K) {
    const { THREE, part, basic, V, mix, noRay } = K;
    const g = new THREE.Group(); g.scale.setScalar(1.08);
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 };
    /* the arching body: starts inside the head, dips, then the tail end flicks up and out to the right behind (kept low and to the side,
       so from the front the tail fan shows beside the body instead of sprouting from the head) */
    const spine = new THREE.CatmullRomCurve3([V(0, 1.04, 0.04), V(0, 0.8, -0.2), V(0.05, 0.6, -0.42), V(0.16, 0.5, -0.66), V(0.34, 0.56, -0.86), V(0.54, 0.7, -0.94)]);
    const R = t => 0.38 * (1 - 0.72 * Math.pow(t, 0.95)) * (0.82 + 0.18 * smooth(0, 0.16, t));
    const azC = new THREE.Color(C.azure), aqC = new THREE.Color(C.aqua), pC = new THREE.Color(C.pearl), coC = new THREE.Color(C.coral), glC = new THREE.Color(C.glow);
    const skin = (t, n, out) => {
      /* pearl belly, aqua→azure back, two coral koi patches on the back, glowing towards the tail */
      out.copy(aqC).lerp(azC, smooth(0.2, 0.9, n.y) * 0.8).lerp(pC, smooth(-0.15, -0.6, n.y));
      const spot = Math.max(smooth(0.36, 0.5, n.y + n.x * 0.4) * (smooth(0.17, 0.22, t) - smooth(0.42, 0.47, t)), smooth(0.32, 0.46, n.y - n.x * 0.5) * (smooth(0.57, 0.61, t) - smooth(0.75, 0.79, t)));
      out.lerp(coC, spot * 0.95).lerp(glC, smooth(0.78, 1, t) * 0.55);
    };
    const trunk = tube(K, spine, 1, R, 0xffffff, 'belly', { seg: 30, rad: 14, ow: 0.02, colorFn: skin, mat: glowMat }); body.add(trunk);
    /* scale arcs along the upper flanks */
    const sgeo = new THREE.TorusGeometry(0.06, 0.009, 3, 7, Math.PI), smat = K.toon(C.deep), p = new THREE.Vector3(), tan = new THREE.Vector3();
    [[0.22, 1], [0.3, -1], [0.36, 1], [0.44, -1], [0.5, 1], [0.58, -1]].forEach(([t, s]) => {
      spine.getPointAt(t, p); spine.getTangentAt(t, tan);
      const side = V(s, 0, 0), n = side.addScaledVector(tan, -side.dot(tan)).normalize().lerp(V(0, 1, 0), 0.45).normalize();
      const y = tan.clone().negate().addScaledVector(n, tan.dot(n)).normalize(), x = new THREE.Vector3().crossVectors(y, n);
      const m = new THREE.Mesh(sgeo, smat); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)); m.position.copy(p).addScaledVector(n, R(t) * 1.02); m.scale.setScalar(0.8 + R(t) * 0.8); body.add(m);
    });
    /* long flowing dorsal fin along the back */
    const dorsal = fin(K, { len: 0.5, spread: 0.55, lobes: 3, ribs: 5, c1: C.azure, c2: C.glow, rib: C.deep, part: 'belly', edge: true, glow: C.glow, gi: 0.2 });
    spine.getPointAt(0.3, p); dorsal.position.copy(p).y += R(0.3) * 0.7; dorsal.rotation.x = -1.0; body.add(dorsal);
    /* a pair of pelvic fins under the dip */
    const pelv = [];
    for (const s of [-1, 1]) {
      spine.getPointAt(0.5, p);
      const f = fin(K, { len: 0.26, spread: 0.45, lobes: 2, ribs: 3, c1: C.azure, c2: C.glow, rib: C.deep, part: 'belly', glow: C.glow, gi: 0.2, nu: 10, nv: 3 });
      f.position.set(p.x + 0.14 * s, p.y - 0.12, p.z); orient(K, f, V(0.5 * s, -0.7, -0.5), V(s, 0.3, 0)); body.add(f); pelv.push(f);
    }
    /* forked veil tail at the raised end; the page wags it */
    const tipP = spine.getPointAt(1), tipT = spine.getTangentAt(1);
    const tail = new THREE.Group(); tail.position.copy(tipP); body.add(tail);
    const tfins = [], fanN = V(1, 0, 0.55).addScaledVector(tipT, -tipT.dot(V(1, 0, 0.55))).normalize();
    [-0.55, 0.55].forEach(a => {
      const f = fin(K, { len: 0.62, spread: 0.42, lobes: 3, ribs: 6, thick: 0.03, c1: C.azure, c2: mix(C.peach, C.glow, 0.4), rib: C.deep, part: 'tail', glow: C.glow, gi: 0.22, nu: 16 });
      const d = tipT.clone().applyAxisAngle(fanN, a); orient(K, f, d, fanN); tail.add(f); tfins.push(f);
    });

    /* head: same koi face as the adult, a little rounder */
    const head = new THREE.Group(); head.position.set(0, 1.06, 0.18); head.scale.setScalar(0.88); body.add(head);
    const skull = part(skinGrad(K, new THREE.SphereGeometry(0.42, 36, 26), -0.4, 0.3), 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, glowMat) });
    skull.scale.set(1.04, 0.96, 1); skull.position.set(0, 0.06, 0); head.add(skull);
    patch(K, skull, 0.42, V(0, 0.92, 0.3), 0.18, 0.15, C.coral, { emissive: new THREE.Color(C.coral), emissiveIntensity: 0.35 });   /* glowing 丹顶 */
    const eyes = eyesOn(K, head, [0.16, 0.04, 0.38], 1.2);
    const blush = blushOn(K, head, [0.27, -0.08, 0.31], 0.065);
    const { jaw, mouth } = lipsOn(K, head, [0, -0.15, 0.38], 1.15);
    barbelsOn(K, head, -0.19, 0.34, 0.75, glowMat);
    /* crest: a flowing crown fin rising from behind the 丹顶 */
    const crest = new THREE.Group(); crest.position.set(0, 0.4, -0.12); head.add(crest);
    const cf = fin(K, { len: 0.36, spread: 0.5, lobes: 2, ribs: 4, thick: 0.025, c1: C.coral, c2: mix(C.peach, C.glow, 0.5), rib: mix(C.coral, C.deep, 0.3), part: 'head', edge: true, glow: C.glow, gi: 0.2, nu: 12 });
    cf.rotation.x = -0.6; crest.add(cf);
    /* long veil pectoral fins = the "wings" */
    const wings = [], pfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.3 * s, 0.86, 0.12); w.userData.s = s; body.add(w);
      const f = fin(K, { len: 0.33, spread: 0.5, lobes: 3, ribs: 5, thick: 0.025, c1: C.azure, c2: C.glow, rib: C.deep, part: 'wing', glow: C.glow, gi: 0.2 });
      f.rotation.set(-0.35, 0.35 * s, -s * (Math.PI / 2 + 0.55)); w.add(f); wings.push(w); pfins.push(f);
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.85, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.12, 0.1, 0.1); hand.rotation.set(0.2, 0, -0.45); wings[1].add(hand);

    /* the water gate: one ring the koi leaps through, six droplets running round it, and the pearl */
    const aura = new THREE.Group(); aura.position.set(0, 0.95, -0.42); g.add(aura);
    const fxMat = (c, op) => basic(c, { transparent: true, opacity: op, depthWrite: false });
    aura.add(new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.04, 8, 64), fxMat(C.glow, 0.6)));
    const drops = [], dropGeo = new THREE.SphereGeometry(0.045, 8, 6);
    for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(dropGeo, fxMat(0xe8fbff, 0.9)); d.scale.set(1.7, 1, 1); aura.add(d); drops.push(d); }
    const pearl = new THREE.Group(); g.add(pearl);
    pearl.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 9), basic(0xf4fdff)));
    pearl.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 9), fxMat(C.glow, 0.3)));
    pearl.position.set(0.8, 1.2, 0);
    K.fx(aura); K.fx(pearl);
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.35 : 1);
      drops.forEach((d, i) => { const a = t * 0.6 + i / 6 * Math.PI * 2; d.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0); d.rotation.z = a + Math.PI / 2; });
      pearl.position.set(Math.cos(t * 0.7) * 0.85, 1.25 + Math.sin(t * 1.4) * 0.1, Math.sin(t * 0.7) * 0.6);
      tfins.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 3.2 + i * 1.1) * 0.25; });
      pfins.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 2.6 + i * Math.PI) * 0.18; });
      pelv.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 3 + i * Math.PI) * 0.2; });
      dorsal.rotation.z = Math.sin(t * 2.2) * 0.08; cf.children[0].rotation.y = Math.sin(t * 2.4) * 0.12;
    };
    return { g, body, centerY: 0.8, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0.3, hover: true, pitchK: 0.85, footprint: 0.85, bouncy: 0.9, update };
  }

  LP.water = {
    label: '沧澜灵鲤', name: '小澜', element: '水',
    voice: { pitch: 1350, type: 'sine' },
    egg: { shell: 0x7cc6ec, spot: 0xff7550, glow: 0xa6ecff },
    lines: {
      head: ['咕嘟！', '摸头会冒泡泡哦', '今晚打几局？', '咕噜咕噜～'],
      belly: ['哈哈鳞片好痒', '肚皮是软软的水球！', '别戳啦，要漏水啦'],
      wing: ['划水划水！', '鳍借你扇扇凉风', '我在热身摆鳍呢'],
      tail: ['尾巴一甩，水花四溅！', '别拽尾巴，会打滑的', '转一圈给你看～'],
      pet: ['好舒服…像泡温泉', '主人的手暖暖的', '再摸摸，鳞片会发光'],
      eat: ['好甜！咕嘟～', '嗝～吐个泡泡', '灵果泡水更好吃'],
      catch: ['接住啦！水花接杀！', '一跃就够到啦！', '再来一个！'],
      miss: ['游不过去…', '球太快，溅我一脸水', '飞太远啦'],
      night: ['咕噜…Zzz…']
    },
    stageNotes: {
      baby: '还没长大的鲤鱼苗，圆鼓鼓地缩在一颗水泡里漂着：奶白小肚皮，额头一点朱红，小鱼身缩在肚子后面，一条叉形小鱼尾从身子后下方往外摆着。',
      adult: '站起来的胖锦鲤：圆脑袋连着胖鱼身，身子往后收细、尾巴往身后右侧甩出，额顶丹红、身上朱红斑和鱼鳞纹，嘟嘟的鲤鱼嘴，背鳍、扇形胸鳍，站在两只圆鳍脚上，身后右侧甩着双叶大鲤鱼尾。',
      ascend: '鲤跃龙门：浮在半空，身子弓起穿过一圈水环，叉形纱尾往身后右侧甩起，长长的纱鳍和发光的丹顶冠鳍，身边绕着一颗龙珠。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
