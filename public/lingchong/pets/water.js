/* 沧澜灵鲤 — water pet, after 鲤鱼跃龙门: a koi fry in a bubble → a plump koi spirit → a little water dragon. See pets/CONTRACT.md and pets/ART.md. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* palette: main aqua/azure, light pearl-cream, accent coral (+ soft glow for water fx) */
  const C = {
    pearl: 0xf3fbff, aqua: 0x7fcdf0, azure: 0x4aa6de, deep: 0x2f78ad, cream: 0xfff4e0, coral: 0xff7550,
    lip: 0xff8f7a, finTip: 0xf2fcff, rib: 0x5fb3e0, glow: 0xa6ecff, peach: 0xffd8c6
  };
  const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

  function eyesOn(K, head, pos, size) {
    const { THREE, basic, INK } = K, eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.32 * s;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075 * size, 16, 12), basic(INK)); ball.scale.set(1, 1.18, 0.5); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.026 * size, 10, 8), basic(0xffffff)); hl.position.set(0.022 * size, 0.035 * size, 0.035 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012 * size, 8, 6), basic(0xffffff)); hl2.position.set(-0.02 * size, -0.03 * size, 0.035 * size); e.add(hl2);
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), basic(0xff8f9a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.6 * s; head.add(b); out.push(b);
    }
    return out;
  }
  /* small pouty koi lips: upper lip on the head, lower lip on the jaw, a dark mouth that shows when the jaw drops */
  function lipsOn(K, head, pos, k) {
    const { THREE, part, basic } = K, [, y, z] = pos;
    const up = part(new THREE.SphereGeometry(0.05 * k, 14, 10), C.lip, { part: 'head', ow: 1.12 }); up.scale.set(1.3, 0.6, 0.8); up.position.set(0, y + 0.012 * k, z); head.add(up);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.035 * k, 10, 8), basic(0x5a2430)); hole.scale.set(1.2, 0.8, 0.6); hole.position.set(0, y - 0.02 * k, z - 0.005 * k); head.add(hole);
    const jaw = new THREE.Group(); jaw.position.set(0, y - 0.01 * k, z - 0.05 * k); head.add(jaw);
    const lo = part(new THREE.SphereGeometry(0.045 * k, 14, 10), C.lip, { part: 'head', ow: 1.12 }); lo.scale.set(1.2, 0.56, 0.78); lo.position.set(0, -0.032 * k, 0.045 * k); jaw.add(lo);
    const mouth = new THREE.Object3D(); mouth.position.set(0, y - 0.02 * k, z + 0.09 * k); head.add(mouth);
    return { jaw, mouth };
  }
  /* flat colour blotch lying on a sphere host of radius r; child of the host so it follows the host's scale */
  function patch(K, host, r, dir, w, h, color) {
    const { THREE, toon } = K, n = dir.clone().normalize();
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), toon(color));
    m.scale.set(w, r * 0.16, h); m.position.copy(n).multiplyScalar(r * 0.94); m.quaternion.setFromUnitVectors(K.V(0, 1, 0), n); host.add(m); return m;
  }
  /* point an object's +y along dir, with its +z as close as possible to normalHint */
  function orient(K, obj, dir, hint) {
    const { THREE } = K, y = dir.clone().normalize(), z = hint.clone().addScaledVector(y, -hint.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); return obj;
  }
  /* pillow-shaped fan fin: root at the origin, fanning along +y to a scalloped edge, thin in z, with darker fin rays baked into vertex colours.
     The geometry is centred on its middle so part()'s scaled outline works. */
  function fanGeo(K, o) {
    const { THREE } = K, NU = 28, NV = 8, len = o.len, sp = o.spread, pos = [], col = [], idx = [];
    const ca = new THREE.Color(o.c1), cb = new THREE.Color(o.c2), cr = new THREE.Color(o.rib || o.c1), t = new THREE.Color();
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        for (let i = 0; i <= NU; i++) {
          const u = i / NU * 2 - 1, a = u * sp, f = ((u + 1) / 2 * o.lobes) % 1;
          const R = len * (0.82 + 0.18 * Math.sin(Math.PI * f)), r = R * v, w0 = len * 0.09 * (1 - v);
          const z = side * o.thick * Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v * v));
          pos.push(Math.sin(a) * r + u * w0, Math.cos(a) * r - len / 2, z);
          const ray = o.ribs ? Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ((u + 1) / 2 * o.ribs - 0.5)), 6) * smooth(0.1, 0.35, v) * (1 - 0.6 * v) : 0;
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
  const skinGrad = (K, geo, yLo, yHi, c1, c2) => K.vgrad(geo, c1 || C.pearl, c2 || C.aqua, yLo, yHi);

  /* ---------- 幼崽: a round koi fry with a cream tummy, tail flicked to one side, floating inside a water bubble ---------- */
  function buildBaby(K) {
    const { THREE, part, basic, V, noRay } = K;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    /* colour depends on height in body space so head and body blend: pearl at y 0.35 → aqua at y 1.3 */
    const trunk = part(skinGrad(K, new THREE.SphereGeometry(0.28, 22, 16), (0.35 - 0.72) / 0.85, (1.3 - 0.72) / 0.85), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    trunk.scale.set(0.85, 0.85, 1.2); trunk.position.set(0.08, 0.72, -0.16); trunk.rotation.y = -0.6; body.add(trunk);
    const tummy = part(new THREE.SphereGeometry(0.27, 22, 16), C.cream, { part: 'belly' }); tummy.scale.set(1, 0.8, 0.95); tummy.position.set(0, 0.5, 0.16); body.add(tummy);
    const head = new THREE.Group(); head.position.set(0, 0.78, 0.08); body.add(head);
    const skull = part(skinGrad(K, new THREE.SphereGeometry(0.4, 28, 20), (0.35 - 0.86) / 0.97, (1.3 - 0.86) / 0.97), 0xffffff, { part: 'head', mat: { vertexColors: true } });
    skull.scale.set(1.05, 0.97, 1); skull.position.set(0, 0.08, 0.02); head.add(skull);
    patch(K, skull, 0.4, V(0, 0.92, 0.3), 0.14, 0.12, C.coral);   /* 丹顶 */
    const eyes = eyesOn(K, head, [0.19, 0.05, 0.365], 1.65);
    const blush = blushOn(K, head, [0.28, -0.08, 0.29], 0.075);
    const { jaw, mouth } = lipsOn(K, head, [0, -0.15, 0.35], 0.8);
    /* small side fins */
    const wings = [], pfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.24 * s, 0.52, 0.18); w.userData.s = s; body.add(w);
      const f = fin(K, { len: 0.2, spread: 0.55, lobes: 2, ribs: 3, thick: 0.022, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'wing', glow: C.glow });
      f.rotation.set(0, 0.4 * s, -s * (Math.PI / 2 + 0.45)); w.add(f); wings.push(w); pfins.push(f);
    }
    /* tail fin flicked out to the right so it shows beside the head */
    const tail = new THREE.Group(); tail.position.set(0.22, 0.74, -0.37); body.add(tail);
    const tf = fin(K, { len: 0.34, spread: 0.62, lobes: 2, ribs: 5, c1: C.azure, c2: K.mix(C.peach, C.coral, 0.35), rib: C.deep, part: 'tail', glow: C.glow });
    orient(K, tf, V(0.75, 0.65, -0.1), V(-0.2, 0.1, 1)); tail.add(tf);
    /* the water bubble: faint shell, one curved shine, a few rising bubbles */
    const bub = new THREE.Group(); bub.position.set(0, 0.78, -0.04); body.add(bub);
    const fxMat = (c, op, extra) => basic(c, Object.assign({ transparent: true, opacity: op, depthWrite: false }, extra || {}));
    bub.add(new THREE.Mesh(new THREE.SphereGeometry(0.66, 32, 22), fxMat(0xc6f0ff, 0.13)));
    bub.add(new THREE.Mesh(new THREE.SphereGeometry(0.65, 28, 18), fxMat(0x8fdcff, 0.1, { side: THREE.BackSide })));
    const shine = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.016, 6, 28, 0.9), fxMat(0xffffff, 0.8)); shine.position.z = 0.375; shine.rotation.z = 1.95; bub.add(shine);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), fxMat(0xffffff, 0.85)); dot.position.set(Math.cos(1.7) * 0.56, Math.sin(1.7) * 0.56, 0.375); bub.add(dot);
    const mini = [];
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), fxMat(0xe8fbff, 0.7)); m.scale.setScalar(0.001); bub.add(m); mini.push(m); }
    bub.traverse(o => { o.raycast = noRay; });
    const top = new THREE.Object3D(); top.position.set(0, 0.78, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.12, -0.05, 0.08); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.4 : 1), w = Math.sin(t * 2.1) * 0.02;
      bub.scale.set(1 + w, 1 - w, 1 + w);
      tf.children[0].rotation.y = Math.sin(t * 6) * 0.25;
      pfins.forEach((f, i) => { f.rotation.x = Math.sin(t * 5 + i * Math.PI) * 0.2; });
      mini.forEach((m, i) => {
        const p = (t * 0.22 + i / mini.length) % 1, a = i * 2.4 + 0.9;
        m.position.set(Math.cos(a) * 0.46, -0.36 + p * 0.72, Math.sin(a) * 0.36);
        m.scale.setScalar(0.02 + 0.02 * Math.sin(p * Math.PI)); m.material.opacity = 0.7 * Math.sin(p * Math.PI);
      });
    };
    return { g, body, centerY: 0.64, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0.15, hover: true, pitchK: 1.35, footprint: 0.95, bouncy: 1.35, update };
  }

  /* ---------- 成年: one plump bean-shaped koi standing on two round fin-feet, fan side fins, big koi tail curling out to the side ---------- */
  function buildAdult(K) {
    const { THREE, part, basic, V, mix, noRay } = K;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    /* body + head share one height gradient: pearl at y 0.3 → aqua at y 1.55 */
    const torso = part(skinGrad(K, new THREE.SphereGeometry(0.6, 28, 20), (0.3 - 0.64), (1.55 - 0.64)), 0xffffff, { part: 'belly', mat: { vertexColors: true } });
    torso.scale.set(1.05, 1, 0.88); torso.position.y = 0.64; body.add(torso);
    patch(K, torso, 0.6, V(-0.8, 0.35, -0.35), 0.22, 0.18, C.coral);
    const belly = part(new THREE.SphereGeometry(0.45, 24, 16), C.cream, { part: 'belly', outline: false }); belly.scale.set(0.86, 0.8, 0.45); belly.position.set(0, 0.5, 0.36); body.add(belly);
    for (const s of [-1, 1]) { const ft = part(new THREE.SphereGeometry(0.13, 14, 10), C.aqua, { ow: 1.12 }); ft.scale.set(1.1, 0.45, 1.35); ft.position.set(0.22 * s, 0.055, 0.22); body.add(ft); }
    const head = new THREE.Group(); head.position.set(0, 0.95, 0.1); body.add(head);
    const skull = part(skinGrad(K, new THREE.SphereGeometry(0.5, 28, 20), 0.3 - 1.05, 1.55 - 1.05), 0xffffff, { part: 'head', mat: { vertexColors: true } }); skull.position.set(0, 0.1, 0); head.add(skull);
    patch(K, skull, 0.5, V(0, 0.92, 0.32), 0.19, 0.15, C.coral);   /* 丹顶 */
    const eyes = eyesOn(K, head, [0.19, 0.06, 0.45], 1.3);
    const blush = blushOn(K, head, [0.32, -0.06, 0.36], 0.075);
    const { jaw, mouth } = lipsOn(K, head, [0, -0.13, 0.45], 1.35);
    /* dorsal fin on the back (shows in side views) */
    const dorsal = fin(K, { len: 0.42, spread: 0.5, lobes: 3, ribs: 5, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'belly', edge: true, glow: C.glow });
    dorsal.position.set(0, 0.92, -0.42); dorsal.rotation.x = -0.75; body.add(dorsal);
    /* fan-shaped side fins */
    const wings = [], pfins = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.56 * s, 0.52, 0.14); w.userData.s = s; body.add(w);
      const f = fin(K, { len: 0.36, spread: 0.6, lobes: 3, ribs: 5, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'wing', glow: C.glow });
      f.rotation.set(0, 0.45 * s, -s * (Math.PI / 2 + 0.4)); w.add(f); wings.push(w); pfins.push(f);
    }
    /* koi tail: a short tapering stalk from the lower back curling round to the right, ending in a big two-lobed fan */
    const tail = new THREE.Group(); tail.position.set(0, 0.28, -0.36); body.add(tail);
    const stalk = new THREE.CatmullRomCurve3([V(0, 0, 0.05), V(0.2, -0.06, -0.18), V(0.48, -0.06, -0.2), V(0.66, 0.02, -0.05)]);
    tail.add(tube(K, stalk, 0.15, t => 1 - 0.5 * t, 0xffffff, 'tail', { seg: 20, rad: 10, colorFn: (t, n, out) => out.set(C.pearl).lerp(new THREE.Color(C.aqua), 0.35 + 0.4 * smooth(-0.2, 0.8, n.y)) }));
    const fanG = new THREE.Group(); fanG.position.set(0.66, 0.02, -0.05); tail.add(fanG);
    const lobes = [];
    [1.05, 0.2].forEach((a, i) => {
      const f = fin(K, { len: 0.72, spread: 0.5, lobes: 3, ribs: 6, thick: 0.03, c1: C.azure, c2: mix(C.peach, C.coral, 0.35), rib: C.deep, part: 'tail', glow: C.glow });
      orient(K, f, V(Math.cos(a), Math.sin(a), 0.05), V(-0.25, 0.1, 1)); fanG.add(f); lobes.push(f);
    });
    /* water fx: faint ripples on the stone, a few bubbles from the mouth */
    const fx = new THREE.Group(); g.add(fx);
    const ripples = [], bubbles = [];
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 48), basic(C.glow, { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.012 + i * 0.002; m.scale.setScalar(0.5); fx.add(m); ripples.push(m); }
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), basic(0xe4f8ff, { transparent: true, opacity: 0.6, depthWrite: false })); m.position.set(0.05, 0.9, 0.62); m.scale.setScalar(0.001); fx.add(m); bubbles.push(m); }
    fx.traverse(o => { o.raycast = noRay; });
    const top = new THREE.Object3D(); top.position.set(0, 0.8, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.12, 0.2, 0.1); hand.rotation.set(0.2, 0, -0.35); wings[1].add(hand);
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.4 : 1);
      ripples.forEach((m, i) => { const p = (t * 0.25 + i / 2) % 1; m.scale.setScalar(0.5 + p * 0.85); m.material.opacity = 0.32 * (1 - p) * Math.min(1, p * 6); });
      bubbles.forEach((m, i) => {
        const p = (t * 0.35 + i / bubbles.length) % 1;
        m.position.set(0.05 + Math.sin(p * 7 + i) * 0.06, 0.92 + p * 1.0, 0.6 + p * 0.1); m.scale.setScalar(0.025 + p * 0.035); m.material.opacity = 0.6 * (1 - p) * Math.min(1, p * 8);
      });
      pfins.forEach((f, i) => { f.rotation.x = Math.sin(t * 3.2 + i * Math.PI) * 0.15; });
      lobes.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 3 + i * 1.2) * 0.2; });
      dorsal.rotation.z = Math.sin(t * 2.4) * 0.06;
    };
    return { g, body, centerY: 0.66, head, mouth, top, eyes, blush, jaw, crest: null, wings, tail, hand, lift: 0, hover: false, pitchK: 1, footprint: 1.05, bouncy: 1, update };
  }

  /* ---------- 化形: leapt the dragon gate — a floating chibi water dragon whose S-shaped body curls from head to tail fin; coral antlers; water halo ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, vgrad, V, noRay } = K;
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 };
    const azC = new THREE.Color(C.azure), crC = new THREE.Color(C.cream), glC = new THREE.Color(C.glow);
    /* a chubby coil: neck drops to the chest, the body wraps once round behind and back to the front, then the tail rises at the left */
    const spine = new THREE.CatmullRomCurve3([V(0, 1.4, 0), V(0.02, 1.16, 0.12), V(-0.24, 0.94, 0.2), V(-0.42, 0.72, -0.04), V(-0.22, 0.56, -0.34), V(0.2, 0.48, -0.36),
      V(0.44, 0.42, -0.04), V(0.22, 0.34, 0.27), V(-0.16, 0.3, 0.3), V(-0.46, 0.38, 0.06), V(-0.62, 0.6, -0.14), V(-0.66, 0.86, -0.2)]);
    const R = t => t < 0.12 ? 0.25 + 0.04 * Math.sin(t / 0.12 * Math.PI / 2) : 0.29 - 0.22 * Math.pow((t - 0.12) / 0.88, 1.05);
    const SPLIT = 0.7;
    const crD = crC.clone().lerp(azC, 0.22), bel = new THREE.Vector3(), pp = new THREE.Vector3();
    const skin = (t, n, out) => {
      spine.getPointAt(t, pp); const rl = Math.hypot(pp.x, pp.z) || 1;
      bel.set(0, -0.1, 1).lerp(V(0.35, -0.2, 0.9), smooth(0.05, 0.3, t)).normalize();
      const band = crC.clone().lerp(crD, 0.5 * Math.pow(0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 22), 4));
      out.copy(azC).lerp(glC, smooth(0.75, 1, t) * 0.6).lerp(band, smooth(0.62, 0.82, n.dot(bel)) * (1 - smooth(0.3, 0.45, t)));
    };
    body.add(tube(K, spine, 1, R, 0xffffff, 'belly', { t0: 0, t1: SPLIT, seg: 60, rad: 16, ow: 0.02, colorFn: skin }));
    body.add(tube(K, spine, 1, R, 0xffffff, 'tail', { t0: SPLIT, t1: 1, seg: 24, rad: 14, ow: 0.02, colorFn: skin }));
    const knot = part(new THREE.SphereGeometry(R(SPLIT), 16, 12), C.azure, { part: 'tail' }); knot.position.copy(spine.getPointAt(SPLIT)); body.add(knot);
    const tipP = spine.getPointAt(1), tipT = spine.getTangentAt(1);
    const cap = part(new THREE.SphereGeometry(R(1), 12, 10), C.glow, { part: 'tail' }); cap.position.copy(tipP); body.add(cap);
    /* soft back fins along the outside of the coil */
    const tan = new THREE.Vector3(), p = new THREE.Vector3();
    [0.26, 0.36, 0.46, 0.56, 0.66, 0.78].forEach(t => {
      spine.getPointAt(t, p); spine.getTangentAt(t, tan);
      const rl = Math.hypot(p.x, p.z) || 1, out = V(p.x / rl, 0.8, p.z / rl).normalize();
      const L = 0.12, geo = new THREE.ConeGeometry(L * 0.42, L, 8); geo.translate(0, L / 2, 0); geo.rotateX(0.5);
      const m = part(geo, C.deep, { part: t < SPLIT ? 'belly' : 'tail', ow: 1.14, mat: glowMat }); m.scale.x = 0.4;
      orient(K, m, out, tan); m.position.copy(p).addScaledVector(out, R(t) * 0.8); body.add(m);
    });
    /* tail fin grows from the tail tip; the page wags it */
    const tail = new THREE.Group(); tail.position.copy(tipP); body.add(tail);
    const tfins = [], fanN = V(0.3, 0, 1).addScaledVector(tipT, -tipT.dot(V(0.3, 0, 1))).normalize();
    [-0.5, 0.5].forEach(a => {
      const f = fin(K, { len: 0.42, spread: 0.45, lobes: 3, ribs: 5, thick: 0.028, c1: C.azure, c2: C.finTip, rib: C.deep, part: 'tail', glow: C.glow, gi: 0.2 });
      const d = tipT.clone().applyAxisAngle(fanN, a); orient(K, f, d, fanN); tail.add(f); tfins.push(f);
    });

    /* head: round, a small snout, big eyes */
    const head = new THREE.Group(); head.position.set(0, 1.56, 0.08); body.add(head);
    const skull = part(vgrad(new THREE.SphereGeometry(0.34, 28, 20), C.cream, C.azure, -0.3, 0.08), 0xffffff, { part: 'head', mat: { vertexColors: true } }); skull.scale.set(1.08, 0.96, 1); skull.position.set(0, 0.06, 0); head.add(skull);
    const snout = part(new THREE.SphereGeometry(0.14, 20, 14), C.cream, { part: 'head' }); snout.scale.set(1.25, 0.82, 0.95); snout.position.set(0, -0.07, 0.29); head.add(snout);
    for (const s of [-1, 1]) { const nos = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), basic(C.deep)); nos.scale.set(1.3, 0.7, 0.6); nos.position.set(0.05 * s, -0.01, 0.405); head.add(nos); }
    const eyes = eyesOn(K, head, [0.15, 0.09, 0.3], 1.2);
    const blush = blushOn(K, head, [0.24, -0.05, 0.24], 0.06);
    const jaw = new THREE.Group(); jaw.position.set(0, -0.13, 0.22); head.add(jaw);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), basic(0x7a2c3c)); inner.scale.set(1.3, 0.45, 0.9); inner.position.set(0, -0.13, 0.33); head.add(inner);
    const chin = part(new THREE.SphereGeometry(0.1, 18, 12), C.cream, { part: 'head' }); chin.scale.set(1.2, 0.5, 1); chin.position.set(0, -0.01, 0.1); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, -0.12, 0.5); head.add(mouth);
    /* soft flowing mane: three lobes behind the head */
    const mane = [];
    [[V(0, 0.2, -0.24), V(0, -0.15, -1), V(1, 0, 0)], [V(0.2, 0.12, -0.18), V(0.65, -0.3, -0.7), V(0.8, 0, 0.4)], [V(-0.2, 0.12, -0.18), V(-0.65, -0.3, -0.7), V(-0.8, 0, 0.4)]].forEach(([pos, dir, nrm], i) => {
      const f = fin(K, { len: i ? 0.34 : 0.4, spread: 0.55, lobes: 2, thick: 0.03, c1: C.azure, c2: C.glow, part: 'head', glow: C.glow, gi: 0.2 });
      f.position.copy(pos); orient(K, f, dir, nrm); head.add(f); mane.push(f);
    });
    /* big coral antlers — the dragon's signature */
    const crest = new THREE.Group(); crest.position.set(0, 0.3, -0.04); head.add(crest);
    const coralFn = (t, n, out) => out.set(C.coral).lerp(new THREE.Color(C.peach), t * 0.8);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(0.13 * s, -0.02, 0); a.scale.x = s; crest.add(a);
      [[[V(0, 0, 0), V(0.05, 0.16, -0.02), V(0.15, 0.32, -0.08), V(0.22, 0.46, -0.14)], 0.04],
       [[V(0.08, 0.22, -0.04), V(0.04, 0.32, 0.0), V(0.03, 0.4, 0.03)], 0.026],
       [[V(0.16, 0.34, -0.09), V(0.26, 0.38, -0.1), V(0.33, 0.44, -0.12)], 0.024]].forEach(([pts, r]) => {
        a.add(tube(K, new THREE.CatmullRomCurve3(pts), r, t => 1 - 0.4 * t, 0xffffff, 'head', { seg: 12, rad: 8, colorFn: coralFn }));
        const end = part(new THREE.SphereGeometry(r * 0.62, 10, 8), C.peach, { part: 'head', ow: 1.2 }); end.position.copy(pts[pts.length - 1]); a.add(end);
      });
    }
    /* little front arms = the "wings" */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(-0.02 + 0.2 * s, 1.08, 0.33); w.userData.s = s; body.add(w);
      const arm = part(new THREE.SphereGeometry(0.075, 14, 10), C.azure, { part: 'wing' }); arm.scale.set(1, 1.6, 1); arm.position.set(0.04 * s, -0.09, 0.03); arm.rotation.z = 0.4 * s; w.add(arm);
      const paw = part(new THREE.SphereGeometry(0.068, 14, 10), C.cream, { part: 'wing' }); paw.scale.set(1.1, 0.85, 1.1); paw.position.set(0.09 * s, -0.2, 0.06); w.add(paw);
      wings.push(w);
    }
    const top = new THREE.Object3D(); top.position.set(0, 0.85, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.09, -0.22, 0.08); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);

    /* one water halo behind the body, six droplets running round it, and the dragon pearl */
    const aura = new THREE.Group(); aura.position.set(0, 1.05, -0.62); g.add(aura);
    const fxMat = (c, op) => basic(c, { transparent: true, opacity: op, depthWrite: false });
    aura.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.028, 8, 80), fxMat(C.glow, 0.55)));
    aura.add(new THREE.Mesh(new THREE.TorusGeometry(0.87, 0.01, 6, 80), fxMat(0xffffff, 0.45)));
    const drops = [];
    for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), fxMat(0xe8fbff, 0.9)); d.scale.set(1.7, 1, 1); aura.add(d); drops.push(d); }
    const pearl = new THREE.Group(); g.add(pearl);
    pearl.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), basic(0xf4fdff)));
    pearl.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), fxMat(C.glow, 0.3)));
    pearl.position.set(0.8, 1.2, 0);
    aura.traverse(o => { o.raycast = noRay; }); pearl.traverse(o => { o.raycast = noRay; });
    const update = (now, dt, st) => {
      const t = now * (st && st.sleep ? 0.35 : 1);
      drops.forEach((d, i) => { const a = t * 0.6 + i / 6 * Math.PI * 2; d.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0); d.rotation.z = a + Math.PI / 2; });
      pearl.position.set(Math.cos(t * 0.7) * 0.8, 1.2 + Math.sin(t * 1.4) * 0.1, Math.sin(t * 0.7) * 0.6);
      tfins.forEach((f, i) => { f.children[0].rotation.y = Math.sin(t * 3.2 + i * 1.1) * 0.25; });
      mane.forEach((f, i) => { f.children[0].rotation.x = Math.sin(t * 2.2 + i * 1.3) * 0.12; });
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
      baby: '还没长大的鲤鱼苗，圆鼓鼓地缩在一颗水泡里漂着，奶白小肚皮，额头一点朱红，小尾巴甩在身侧。',
      adult: '胖嘟嘟的锦鲤精：头和身子连成一颗圆豆，站在两只圆鳍脚上，扇形胸鳍，大鲤鱼尾从身后卷到一侧。',
      ascend: '跃过龙门化成小水龙：浮在半空，胖乎乎的身子盘成一圈，脑后飘着柔软鬃鳍，头顶一对珊瑚龙角，尾鳍发光，身后一圈水环和龙珠。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
