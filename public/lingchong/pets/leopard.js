/* 踏雪灵豹 — 昆仑四灵（首领战奖励） water/frost pet: a chibi snow leopard built on the white tiger's frame (pets/tiger.js) —
   smoky-white fur with open grey rosettes, pale jade eyes, small round dark-backed ears, a very thick spotted tail curling up,
   a water-drop mark on the brow; ascended it stands on a snow cloud with frost crystals and a turning snowflake behind it. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const C = {
    fur: 0xe8ebf0, shade: 0xa9b2c1, belly: 0xffffff, stripe: 0x4b5160, muz: 0xfffdf8, nose: 0xe99aaa, earIn: 0xf9d4dc, mouth: 0x9a3b4b,
    iris: 0x3aa596, irisL: 0xc4f2ea, glow: 0x8fdcff, bolt: 0xbfeaff, boltE: 0x5cc0f2, volt: 0x9fd8ff, gold: 0xf2c94c, goldD: 0xc8922e,
    cloud: 0xc4dcef, cloudL: 0xe6f1fa, rose: 0x3f4452
  };
  /* a ⚡ outline, about one unit tall, centred */
  const BOLT = [[-0.06, 0.5], [-0.26, -0.03], [-0.03, -0.03], [-0.16, -0.5], [0.26, 0.1], [0.03, 0.1], [0.16, 0.5]];

  function paint(K, geo, stops, tOf) {
    const { THREE } = K, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cs = stops.map(c => new THREE.Color(c)), t = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const k = Math.min(1, Math.max(0, tOf(i, pos))) * (cs.length - 1), j = Math.min(cs.length - 2, Math.floor(k));
      t.copy(cs[j]).lerp(cs[j + 1], k - j); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
  }
  /* unit sphere pinched to a soft point at +y: ear tufts, cheek ruff, feathers */
  function leafGeo(K, ws, hs) {
    const geo = new K.THREE.SphereGeometry(1, ws, hs), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.75 * Math.pow(Math.max(0, p.getY(i)), 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals(); return geo;
  }
  /* flat decal disc whose rim is pushed back so it hugs a curved head once scale.z is set */
  function capGeo(K, n) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) * p.getX(i) + p.getY(i) * p.getY(i)));
    return geo;
  }
  function makeFx(K) {
    const { THREE } = K;
    const fx = {
      mats: [], motes: [], flick: [], bob: [], paws: [], heat: 1,
      mote: new THREE.OctahedronGeometry(1, 0), ball: new THREE.SphereGeometry(1, 16, 12), bead: new THREE.SphereGeometry(1, 10, 6),
      leaf: leafGeo(K, 10, 8), fang: new THREE.ConeGeometry(1, 1, 8), disc: capGeo(K, 22), dot: capGeo(K, 10), limb: new THREE.SphereGeometry(1, 12, 9)
    };
    /* skull: white with a cool blue-white crown */
    const sg = new THREE.SphereGeometry(1, 36, 26), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const v = skullWarp(sp.getX(i), sp.getY(i), sp.getZ(i)); sp.setXYZ(i, v[0], v[1], v[2]); }
    sg.computeVertexNormals();
    fx.skull = paint(K, sg, [C.shade, C.fur, C.muz], (i, p) => (0.75 - p.getY(i)) / 1.0 + p.getZ(i) * 0.15);
    /* torso: cool blue-white back fading to a white belly */
    fx.torso = paint(K, new THREE.SphereGeometry(1, 36, 26), [C.shade, C.fur, C.belly, C.belly], (i, p) => (0.8 - p.getY(i)) / 1.6);
    fx.boltGeo = boltGeo(K);
    return fx;
  }
  function boltGeo(K) {
    /* a water drop, about one unit tall */
    const { THREE } = K, s = new THREE.Shape();
    s.moveTo(0, 0.55); s.bezierCurveTo(0.12, 0.3, 0.32, 0.12, 0.32, -0.12); s.absarc(0, -0.12, 0.32, 0, Math.PI, true); s.bezierCurveTo(-0.32, 0.12, -0.12, 0.3, 0, 0.55);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 1, curveSegments: 1 });
    geo.center(); return geo;
  }
  function bolt(K, fx, parent, h, o) {
    const m = K.part(fx.boltGeo, o.color || C.bolt, { part: o.part || 'head', ow: 1.12, mat: { emissive: new K.THREE.Color(o.em || C.boltE), emissiveIntensity: o.glow || 0.35 } });
    m.scale.setScalar(h); if (o.at) m.position.copy(o.at); if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]); parent.add(m);
    fx.mats.push({ mat: m.material, base: o.glow || 0.35 });
    return m;
  }
  /* jagged lightning: a thin glowing tube along straight segments; flickers on and off */
  function zigOn(K, fx, parent, pts, r, o) {
    const { THREE } = K, path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const m = new THREE.Mesh(new THREE.TubeGeometry(path, (pts.length - 1) * 3, r, 5, false), K.basic(o.color || C.irisL, { transparent: true, opacity: 0.95 }));
    parent.add(m); fx.flick.push({ m, ph: fx.flick.length * 0.77 + (o.ph || 0), rate: o.rate || 6, duty: o.duty || 0.35 });
    return m;
  }
  function mote(K, fx, parent, o) {
    const m = new K.THREE.Mesh(fx.mote, K.basic(o.color || C.glow, { transparent: true, opacity: 0, depthWrite: false }));
    m.scale.setScalar(o.size); m.position.set(o.x, o.y, o.z); m.userData.fx = true; parent.add(m);
    fx.motes.push(Object.assign({ m, ph: fx.motes.length * 0.379 + 0.1, drift: 0.04, sp: 0.4 }, o));
  }
  /* tapered tube along a curve, coloured along its length, with a fatter back-face copy as its ink outline */
  function tube(K, fx, pts, prof, stops, o) {
    const { THREE } = K, curve = new THREE.CatmullRomCurve3(pts), segs = o.segs || 16, rad = o.rad || 8;
    const make = add => {
      const geo = new THREE.TubeGeometry(curve, segs, 1, rad, false), p = geo.attributes.position, c = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const t = i / segs, r = prof(t) + add; curve.getPointAt(t, c);
        for (let j = 0; j <= rad; j++) { const v = i * (rad + 1) + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * r, c.y + (p.getY(v) - c.y) * r, c.z + (p.getZ(v) - c.z) * r); }
      }
      geo.computeVertexNormals(); return geo;
    };
    const geo = paint(K, make(0), stops, i => Math.floor(i / (rad + 1)) / segs);
    const m = new THREE.Mesh(geo, K.toon(0xffffff, Object.assign({ vertexColors: true }, o.mat || {})));
    if (o.part) m.userData.part = o.part;
    const ol = new THREE.Mesh(make(o.ow || 0.014), K.outlineMat); ol.raycast = K.noRay; m.add(ol);
    if (o.mat && o.mat.emissive) fx.mats.push({ mat: m.material, base: o.mat.emissiveIntensity });
    return { m, curve };
  }

  /* ---------- painted marks: a strip lying on a surface P(u, v), from f(t) = [u, v, half-width in u, half-width in v] ---------- */
  function band(K, fx, parent, P, n, f, o) {
    const { THREE } = K, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const [u, v, hu, hv] = f(i / n), a = P(u - hu, v - hv), b = P(u + hu, v + hv);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 };
    if (o.glow) { mat.emissive = new THREE.Color(o.em || C.glow); mat.emissiveIntensity = o.glow; }
    const m = new THREE.Mesh(geo, K.toon(o.color || C.stripe, mat)); m.userData.part = o.part || 'belly'; parent.add(m);
    if (o.glow) fx.mats.push({ mat: m.material, base: o.glow });
    return m;
  }
  /* the tiger skull on a unit sphere: full puffy cheeks below the eyes, a broad flat brow, the lower face pushed forward */
  function skullWarp(x, y, z) {
    const c = Math.exp(-Math.pow((y + 0.28) / 0.34, 2)), f = Math.max(0, z);
    let X = x * (1 + 0.2 * c), Y = y > 0.35 ? 0.35 + (y - 0.35) * 0.82 : y, Z = z + 0.1 * c * f * f;
    if (y < -0.55) Y = -0.55 + (y + 0.55) * 0.75;
    return [X, Y, Z];
  }
  /* a point on the warped skull, for features that must sit on it */
  const skAt = (K, E, yaw, pitch, d) => { const v = skullWarp(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)); return K.V(E.x + E.a * v[0] * d, E.y + E.b * v[1] * d, E.z + E.c * v[2] * d); };
  const ellAt = (K, E, yaw, pitch, d) => K.V(E.x + E.a * Math.cos(pitch) * Math.sin(yaw) * d, E.y + E.b * Math.sin(pitch) * d, E.z + E.c * Math.cos(pitch) * Math.cos(yaw) * d);
  function faceOut(o, yaw, pitch) { o.rotation.order = 'YXZ'; o.rotation.set(-pitch, yaw, 0); }
  /* a point on a torso ellipsoid: phi goes round its cross-section at z from the right flank (0) over the spine (pi/2) */
  const torsoAt = (K, E, d) => (phi, z) => { const r = Math.sqrt(Math.max(0, 1 - (z / E.c) * (z / E.c))) * d; return K.V(E.x + E.a * r * Math.cos(phi), E.y + E.b * r * Math.sin(phi), E.z + z); };
  /* a flat ink dot lying on a surface at p, facing out toward `out` */
  function dotOn(K, fx, parent, p, out, r, glow, color) {
    const { THREE } = K, n = out.clone().sub(p).normalize();
    const mat = glow ? K.toon(color || C.rose, { emissive: new THREE.Color(C.glow), emissiveIntensity: glow }) : K.basic(color || C.rose);
    if (glow) fx.mats.push({ mat, base: glow });
    const m = new THREE.Mesh(fx.bead, mat); m.scale.set(r, r * 0.85, r * 0.18); m.position.copy(p); m.quaternion.setFromUnitVectors(K.V(0, 0, 1), n); parent.add(m); return m;
  }
  /* open rosettes: a broken ring of blobs, one side left open */
  function bodyRosettes(K, fx, frame, E, spots, o) {
    const P = torsoAt(K, E, 1.0), Q = torsoAt(K, E, 1.3), r = o.r || 0.024;
    // 躯干上的所有环斑跟同一块骨架运动，合成一个网格，保留独立的发光强度。
    const { THREE } = K, xyz = [], indices = [], face = K.V(0,0,1);
    const rotation = new THREE.Quaternion(), v = K.V(), disc = new THREE.SphereGeometry(1,8,4);
    const src = disc.attributes.position;
    spots.forEach(([phi, z, k], j) => {
      const rr = r * 2.0 * k;
      for (let i = 0; i < 5; i++) {
        if (i === j % 5) continue;
        const a = i / 5 * Math.PI * 2 + j, dphi = Math.cos(a) * rr / E.a, dz = Math.sin(a) * rr;
        const p = P(phi+dphi,z+dz), n = Q(phi+dphi,z+dz).sub(p).normalize();
        const size = r*k*(.75+.3*((i*7+j)%3)/2), offset = xyz.length/3;
        rotation.setFromUnitVectors(face,n);
        for (let t=0;t<src.count;t++) {
          v.set(src.getX(t),src.getY(t)*.85,src.getZ(t)*.18).multiplyScalar(size).applyQuaternion(rotation).add(p);
          xyz.push(v.x,v.y,v.z);
        }
        for(const index of disc.index.array) indices.push(index+offset);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mat = o.glow ? K.toon(C.rose,{emissive:new THREE.Color(C.glow),emissiveIntensity:o.glow}) : K.basic(C.rose);
    if(o.glow)fx.mats.push({mat,base:o.glow});
    const marks = new THREE.Mesh(geo,mat);
    marks.userData.part='belly';
    frame.add(marks);
  }
  /* rosettes scattered over back and flanks, mirrored */
  function leopardSpots(len) {
    const out = [];
    for (let i = 0; i < 5; i++) {
      const z = len * (0.75 - i * 0.37);
      [[0.22, 0.85], [0.66, 1], [1.12, 0.95]].forEach(([phi, k], j) => {
        const zz = z + (j % 2) * len * 0.18, ph = phi + ((i + j) % 2) * 0.08;
        if (Math.abs(zz) > len * 0.88) return;
        out.push([ph, zz, k], [Math.PI - ph, zz + len * 0.06, k]);
      });
    }
    return out;
  }
  /* tiger stripes down both flanks: each pair meets near the spine and tapers to a point low on the side, slanting back */
  function bodyStripes(K, fx, frame, E, zs, o) {
    const P = torsoAt(K, E, 1.012);
    zs.forEach(([z, w, len]) => {
      for (const s of [-1, 1]) {
        band(K, fx, frame, P, 10, t => {
          const phi = Math.PI / 2 - s * (0.12 + t * len), zz = z - t * 0.08 + Math.sin(t * 5) * 0.012;
          return [phi, zz, 0, w * Math.pow(1 - t, 0.75) + 0.002];
        }, o);
      }
    });
  }

  /* ---------- head: wide white skull, 王 on the brow, big ice-blue eyes, whisker pads, pink nose, round ears with the
     white spot on their dark backs, a white cheek ruff ---------- */
  /* fierce eyes: the top of each eye is cut off by a straight lid line that slopes down towards the nose. lidLine gives
     that line's height at x on the eye's own frame (s: +1 for the eye on the +x side, whose outer corner is at +x) */
  function lidLine(hw, hh, s, o) {
    const yi = hh * (o.lidIn == null ? 0.3 : o.lidIn), yo = hh * (o.lidOut == null ? 0.72 : o.lidOut);
    return x => (yi + yo) / 2 + (yo - yi) / (2 * hw) * s * x;
  }
  /* an eye decal disc (like capGeo) laid at ox,oy with radii a,b whose rim is pushed down below the line Lf */
  function clipDisc(K, n, a, b, ox, oy, Lf) {
    const geo = new K.THREE.CircleGeometry(1, n), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), lim = (Lf(ox + a * u) - oy) / b, v = Math.min(p.getY(i), lim);
      p.setY(i, v); p.setZ(i, -(u * u + v * v));
    }
    return geo;
  }
  /* the outer-corner flick of the lid line and a short thick brow, low at the inner end */
  function browOn(K, e, hw, hh, s, R, L, o) {
    const { THREE, basic, INK } = K, P = (x, y) => K.V(x, y, 0.012 - (x * x + y * y) / (2 * R));
    const tube = (pts, r, c) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r, 5, false), basic(c)); e.add(m); return m; };
    tube([P(s * hw * 0.55, L(s * hw * 0.55) - hh * 0.06), P(s * hw * 0.98, L(s * hw * 0.98) - hh * 0.04), P(s * hw * 1.28, L(s * hw) + hh * 0.12)], hw * 0.09, INK);
    if (o.brow) tube([P(-s * hw * 0.8, hh * (o.browIn || 1.0)), P(0, hh * ((o.browIn || 1.0) * 0.55 + (o.browOut || 1.42) * 0.45)), P(s * hw * 0.85, hh * (o.browOut || 1.42))], hw * 0.13, o.brow);
  }
  function headOn(K, fx, body, o) {
    const { THREE, part, basic, INK } = K, mat = o.mat || {};
    const outer = new THREE.Group(); outer.position.copy(o.pos); body.add(outer);
    /* a fixed tilt inside the group the page turns: chin a little down and the head cocked, for attitude */
    const head = new THREE.Group(); head.rotation.set(o.tiltX || 0, o.tiltY || 0, o.tiltZ || 0); outer.add(head);
    const R = o.r, E = { a: R * 1.06, b: R * 0.94, c: R * 0.94, x: 0, y: o.cy, z: 0 };
    const skull = part(fx.skull, 0xffffff, { part: 'head', mat: Object.assign({ vertexColors: true }, mat) }); skull.scale.set(E.a, E.b, E.c); skull.position.y = o.cy; head.add(skull);
    if (mat.emissive) fx.mats.push({ mat: skull.material, base: mat.emissiveIntensity });
    const HP = (yaw, pitch) => skAt(K, E, yaw, pitch, 1.01);
    /* little round spots scattered over the crown and temples (snow leopards have solid dots on the head, rosettes on the body) */
    [[-0.3, 0.86, 0.8], [0.3, 0.86, 0.8], [-0.58, 0.72, 0.9], [0.58, 0.72, 0.9], [0, 1.0, 1], [-0.95, 0.42, 0.8], [0.95, 0.42, 0.8],
      [-1.2, 0.15, 0.7], [1.2, 0.15, 0.7], [Math.PI - 0.4, 0.7, 1], [Math.PI + 0.4, 0.7, 1], [Math.PI, 0.4, 1.1]].forEach(([yaw, p, k]) => dotOn(K, fx, head, skAt(K, E, yaw, p, 1.0), skAt(K, E, yaw, p, 1.2), 0.046 * k * R / 0.4, o.stripeGlow));
    /* a water-drop mark on the brow */
    bolt(K, fx, head, R * 0.26, { at: skAt(K, E, 0, 0.5, 1.0), rot: [-0.48, 0, 0], glow: o.markGlow || 0.25, color: C.bolt, em: C.boltE });
    /* eyes */
    const eyes = [], blush = [], z = o.eye;
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.copy(skAt(K, E, 0.37 * s, -0.04, 1.004)); faceOut(e, 0.37 * s * 0.85, -0.04); e.rotation.z = -0.12 * s * (o.slant || 1); head.add(e); eyes.push(e);
      const hw = 0.085 * z, hh = 0.092 * z * o.eyeH, L = lidLine(hw, hh, s, { lidIn: 0.62, lidOut: 1.02 });
      const dec = (geo, c, a, b, zz, x, y, mg) => {
        const m = new THREE.Mesh(clipDisc(K, geo === fx.dot ? 10 : 22, a, b, x || 0, y || 0, xx => L(xx) - (mg == null ? hh * 0.15 : mg)), basic(c));
        m.scale.set(a, b, Math.max(a, b) * Math.max(a, b) / (2 * R)); m.position.set(x || 0, y || 0, zz); e.add(m); return m;
      };
      dec(fx.disc, INK, 0.085 * z, 0.092 * z * o.eyeH, 0, 0, 0, 0);
      dec(fx.disc, C.iris, 0.07 * z, 0.078 * z * o.eyeH, 0.003);
      dec(fx.disc, INK, 0.046 * z, 0.062 * z * o.eyeH, 0.007, 0, 0.004 * z);
      dec(fx.dot, 0xffffff, 0.022 * z, 0.024 * z, 0.01, 0.024 * z, 0.014 * z * o.eyeH, -hh);
      dec(fx.dot, 0xffffff, 0.012 * z, 0.012 * z, 0.01, -0.024 * z, -0.03 * z * o.eyeH);
      browOn(K, e, hw, hh, s, R, L, {});
      const b = new THREE.Mesh(fx.bead, basic(0xff8aa0, { transparent: true, opacity: 0.5 }));
      b.scale.set(o.blushR, o.blushR * 0.55, o.blushR * 0.3); b.position.copy(skAt(K, E, 0.78 * s, -0.3, 0.99)); b.rotation.y = 0.7 * s; head.add(b); blush.push(b);
    }
    /* whisker pads, nose and chin */
    const m = o.muz, M = skAt(K, E, 0, -0.36, 0.9);
    for (const s of [-1, 1]) {
      const pad = part(fx.ball, C.muz, { part: 'head', ow: 1.07, mat }); pad.scale.set(m * 0.62, m * 0.5, m * 0.55); pad.position.set(s * m * 0.5, M.y, M.z + m * 0.3); head.add(pad);
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(fx.bead, basic(C.stripe)); d.scale.setScalar(m * 0.05); d.position.set(s * m * (0.42 + 0.16 * (i % 2)), M.y + m * (0.12 - i * 0.12), M.z + m * 0.3 + m * 0.53 - Math.abs(i - 1) * m * 0.02); head.add(d); }
      /* whiskers: three fine pale lines fanning out of each pad */
      for (let i = 0; i < 3; i++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.002, m * 2.2, 4), basic(0xffffff)); w.rotation.z = s * (Math.PI / 2 + (i - 1) * 0.22); w.rotation.y = -s * 0.35;
        w.position.set(s * m * 1.5, M.y + m * (0.06 - i * 0.12), M.z + m * 0.27); head.add(w);
      }
    }
    const nose = part(fx.bead, C.nose, { part: 'head', ow: 1.12 }); nose.scale.set(m * 0.36, m * 0.22, m * 0.2); nose.position.set(0, M.y + m * 0.38, M.z + m * 0.72); nose.rotation.x = 0.3; head.add(nose);
    const glint = new THREE.Mesh(fx.bead, basic(0xffffff)); glint.scale.set(m * 0.09, m * 0.05, m * 0.05); glint.position.set(m * 0.1, M.y + m * 0.45, M.z + m * 0.87); head.add(glint);
    const inside = new THREE.Mesh(fx.bead, basic(C.mouth)); inside.scale.set(m * 0.4, m * 0.25, m * 0.4); inside.position.set(0, M.y - m * 0.36, M.z + m * 0.1); head.add(inside);
    const jaw = new THREE.Group(); jaw.position.set(0, M.y - m * 0.3, M.z - m * 0.1); head.add(jaw);
    const chin = part(fx.ball, C.muz, { part: 'head', ow: 1.08, mat }); chin.scale.set(m * 0.5, m * 0.26, m * 0.48); chin.position.set(0, -m * 0.12, m * 0.42); jaw.add(chin);
    const mouth = new THREE.Object3D(); mouth.position.set(0, M.y - m * 0.3, M.z + m * 0.8); head.add(mouth);
    /* two little fangs peeking out under the whisker pads */
    for (const s of [-1, 1]) { const f = part(fx.fang, 0xffffff, { part: 'head', ow: 1.18 }); f.scale.set(m * 0.08, m * 0.24, m * 0.07); f.rotation.x = Math.PI - 0.15; f.position.set(s * m * 0.3, M.y - m * 0.46, M.z + m * 0.74); head.add(f); }
    /* cheek ruff: white tufts sweeping out and down below the ears */
    for (const s of [-1, 1]) {
      [[1.3, -0.05, 1], [1.18, -0.32, 0.9], [0.98, -0.52, 0.72]].forEach(([yaw, p, k]) => {
        const t = part(fx.leaf, C.fur, { part: 'head', ow: 1.1, mat }); const q = k * R / 0.45; t.scale.set(0.085 * q, 0.17 * q, 0.06 * q);
        t.position.copy(skAt(K, E, yaw * s, p, 0.92)); t.rotation.order = 'YXZ'; t.rotation.set(0, s * 0.5, -s * (2.15 - p * 0.5)); head.add(t);
      });
    }
    /* ears = "wings": round, dark on the back with a white spot, pink inside */
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.copy(skAt(K, E, 0.78 * s, 0.66, 0.9)); w.userData.s = s; head.add(w);
      const eb = new THREE.Group(); eb.rotation.order = 'YXZ'; eb.rotation.set(-0.1, s * 0.45, -s * 0.38); w.add(eb);
      const k = o.ear;
      const back = part(fx.ball, C.stripe, { part: 'wing', ow: 1.1, mat }); back.scale.set(k, k * 0.9, k * 0.42); back.position.y = k * 0.55; eb.add(back);
      const front = part(fx.ball, C.fur, { part: 'wing', outline: false, mat }); front.scale.set(k * 0.92, k * 0.82, k * 0.3); front.position.set(0, k * 0.55, k * 0.15); eb.add(front);
      const inner = new THREE.Mesh(fx.ball, K.toon(C.earIn)); inner.scale.set(k * 0.55, k * 0.5, k * 0.2); inner.position.set(0, k * 0.5, k * 0.28); eb.add(inner);
      const spot = new THREE.Mesh(fx.ball, K.toon(0xffffff)); spot.scale.set(k * 0.3, k * 0.26, k * 0.1); spot.position.set(0, k * 0.62, -k * 0.38); eb.add(spot);
      wings.push(w);
    }
    const crest = new THREE.Group(); crest.position.copy(skAt(K, E, 0, 1.0, 0.96)); head.add(crest);
    const top = new THREE.Object3D(); top.position.set(0, o.topY, 0); head.add(top);
    return { head: outer, inner: head, E, eyes, blush, jaw, mouth, wings, crest, top };
  }

  /* a leg from shoulder S through knee Kn to the paw at Pw: thick thigh, shin, big round paw with three toe beans */
  function legOn(K, fx, body, S, Kn, Pw, o) {
    const { THREE, part, V } = K, up = V(0, 1, 0), mat = o.mat;
    [[S, Kn, o.tr], [Kn, Pw, o.sr]].forEach(([a, b, r]) => {
      const d = b.clone().sub(a), L = d.length(), m = part(fx.limb, C.fur, { part: 'belly', mat, ow: 1.09 });
      m.scale.set(r, L * 0.5 + r * 0.6, r * 1.05); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); body.add(m);
    });
    const foot = new THREE.Group(); foot.position.copy(Pw); body.add(foot);
    const p = o.paw, paw = part(fx.ball, C.belly, { part: 'belly', ow: 1.1, mat }); paw.scale.set(p, p * 0.72, p * 1.15); paw.position.set(0, 0, p * 0.25); foot.add(paw);
    for (let i = -1; i <= 1; i++) { const toe = new THREE.Mesh(fx.bead, K.basic(C.stripe)); toe.scale.set(p * 0.05, p * 0.3, p * 0.05); toe.position.set(i * p * 0.36, p * 0.05, p * 1.33); toe.rotation.x = 0.2; foot.add(toe); }
    /* two stripes wrapping the outer side of each leg */
    if (o.band) [[S, Kn, o.tr, o.band], [Kn, Pw, o.sr, 0.38]].forEach(([a, b, r, v0]) => band(K, fx, body, (u, v) => a.clone().lerp(b, v).add(V(Math.sin(u) * r * 1.04 * (o.side || 1), 0, Math.cos(u) * r * 1.08)), 6, t => [-1.0 + 2.0 * t, v0, 0, 0.055 * (1 - Math.abs(t * 2 - 1) * 0.6)], { part: 'belly', glow: o.stripeGlow }));
    return foot;
  }
  /* ringed tail: white with indigo bands, rising from the rump */
  function tailOn(K, fx, body, at, pts, o) {
    const { THREE } = K, tail = new THREE.Group(); tail.position.copy(at); body.add(tail);
    const W = C.fur, S = C.rose, stops = [W, W, W, W, W, S, W, W, W, S, W, W, S, S];
    /* a snow leopard's tail is as thick as its leg all the way and blunt at the tip */
    const tt = tube(K, fx, pts, t => (o.r0 + (o.r1 - o.r0) * t) * (t > 0.9 ? Math.sqrt(Math.max(0.05, 1 - Math.pow((t - 0.9) / 0.1, 2))) : 1), stops, { part: 'tail', segs: 30, rad: 12, mat: o.mat });
    tail.add(tt.m);
    return { tail, end: tt.curve.getPointAt(1), tan: tt.curve.getTangentAt(1) };
  }
  /* a storm cloud: dark puffs with pale tops; bobs gently */
  function stormOn(K, fx, parent, pos, k, puffs) {
    const { THREE, part } = K, grp = new THREE.Group(); grp.position.copy(pos); parent.add(grp);
    if (!fx.cloudGeo) fx.cloudGeo = K.vgrad(new THREE.SphereGeometry(1, 16, 12), C.cloudL, 0xe8eafb, -0.7, 0.6);
    const mat = { vertexColors: true, emissive: new THREE.Color(C.volt), emissiveIntensity: 0.12 };
    puffs.forEach(([x, y, z, r]) => { const b = part(fx.cloudGeo, 0xffffff, { mat }); b.scale.set(r * k, r * k * 0.6, r * k * 0.85); b.position.set(x * k, y * k, z * k); grp.add(b); fx.mats.push({ mat: b.material, base: 0.12 }); });
    fx.bob.push({ o: grp, y: pos.y, amp: 0.02, sp: 2, ph: 0.4 });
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
      for (const f of fx.flick) {
        const k = Math.floor(now * f.rate + f.ph * 13), r = Math.abs(Math.sin(k * 12.9898 + f.ph * 78.233) * 43758.5453) % 1;
        f.m.visible = !s.sleep && r < f.duty * H;
      }
      for (const p of fx.motes) {
        const t = (now * p.sp + p.ph) % 1;
        p.m.position.set(p.x + Math.sin(now * 2 + p.ph * 9) * p.drift, p.y + t * p.rise, p.z + Math.cos(now * 1.7 + p.ph * 7) * p.drift * 0.6);
        p.m.scale.setScalar(p.size * (1 - t * 0.6)); p.m.rotation.y = now * 3 + p.ph;
        p.m.material.opacity = Math.sin(t * Math.PI) * (s.sleep ? 0.25 : 0.85) * Math.min(1, H);
      }
      /* now and then a front paw lifts and swipes, then goes back down */
      for (const p of fx.paws) {
        const t = (now + p.ph) % p.every, k = s.sleep || t > 1.1 ? 0 : Math.sin(Math.PI * t / 1.1);
        p.o.rotation.x = -k * (p.lift + 0.22 * Math.sin(t * 13)); p.o.rotation.z = p.s * k * 0.12;
      }
      if (extra) extra(now, dt, s, H);
    };
  }

  /* ---------- 幼崽: a chubby white cub — huge head with a 王 on the brow and a ⚡ cowlick, round dark-backed ears,
     stubby legs on big paws, a few back stripes and a thick ringed tail with a spark at its tip ---------- */
  function buildBaby(K) {
    const { THREE, part, V } = K, fx = makeFx(K);
    const g = new THREE.Group(); g.scale.setScalar(0.86);
    const body = new THREE.Group(); g.add(body);
    const E = { a: 0.37, b: 0.33, c: 0.42, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, 0.42, -0.08); body.add(frame);
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: { vertexColors: true } }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    bodyRosettes(K, fx, frame, E, leopardSpots(E.c * 0.85).filter(s => s[0] > 0.3 && s[0] < Math.PI - 0.3), { r: 0.034 });
    let handFoot = null;
    [[0.18, 0.16], [-0.18, 0.16], [0.2, -0.3], [-0.2, -0.3]].forEach(([x, z], i) => {
      let par = body, at = V(x, 0.34, z);
      if (i === 0) { par = new THREE.Group(); par.position.copy(at); body.add(par); fx.paws.push({ o: par, s: 1, ph: 0.4, every: 5.5, lift: 1.1 }); at = V(0, 0, 0); }
      const f = legOn(K, fx, par, at, at.clone().add(V(x * 0.1, -0.16, 0.01)), at.clone().add(V(x * 0.15, -0.27, 0.02)), { tr: 0.12, sr: 0.09, paw: 0.1 });
      if (i === 0) handFoot = f;
    });
    const H = headOn(K, fx, body, { pos: V(0, 0.7, 0.16), r: 0.42, cy: 0.2, eye: 1.45, eyeH: 1.08, slant: 0.35, blushR: 0.072, muz: 0.12, ear: 0.115, topY: 0.84, tiltX: 0.04, tiltZ: 0.12 });
    /* the famous fat tail: nearly as thick as the cub's leg, sweeping back and curling up into a hook */
    const T = tailOn(K, fx, body, V(0, 0.44, -0.44), [V(0, 0, 0.04), V(0.02, -0.02, -0.16), V(0.1, 0.06, -0.32), V(0.2, 0.24, -0.36), V(0.24, 0.42, -0.26), V(0.18, 0.5, -0.14)], { r0: 0.11, r1: 0.12 });
    mote(K, fx, T.tail, { x: T.end.x, y: T.end.y + 0.02, z: T.end.z, rise: 0.22, size: 0.026, sp: 0.6, color: C.glow });
    mote(K, fx, H.crest, { x: 0.1, y: 0.1, z: 0, rise: 0.22, size: 0.02, sp: 0.5, color: C.glow });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.1); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); handFoot.add(hand);
    return { g, body, centerY: 0.44, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand,
      lift: 0, hover: false, pitchK: 1.3, footprint: 0.9, bouncy: 1.4, update: animate(fx) };
  }

  /* the grown tiger's body, legs and head, shared by 成年 and 化形 */
  function tigerBody(K, fx, body, o) {
    const { THREE, part, V } = K;
    const E = { a: 0.35, b: 0.32, c: 0.58, x: 0, y: 0, z: 0 };
    const frame = new THREE.Group(); frame.position.set(0, o.y, -0.1); frame.rotation.x = o.tilt || 0; body.add(frame);
    const tm = Object.assign({ vertexColors: true }, o.mat || {});
    const torso = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); torso.scale.set(E.a, E.b, E.c); frame.add(torso);
    if (o.mat) fx.mats.push({ mat: torso.material, base: o.mat.emissiveIntensity });
    /* deep chest and shoulders rising to the neck */
    const chest = part(fx.torso, 0xffffff, { part: 'belly', mat: tm }); chest.scale.set(0.31, 0.36, 0.3); chest.position.set(0, o.y + 0.12, 0.28); chest.rotation.x = 0.5; body.add(chest);
    bodyRosettes(K, fx, frame, E, leopardSpots(E.c * 0.85), { r: 0.044, glow: o.stripeGlow });
    let handFoot = null;
    o.legs.forEach(([S, Kn, Pw], i) => {
      let par = body, s0 = S;
      if (i === 0) { par = new THREE.Group(); par.position.copy(S); body.add(par); fx.paws.push({ o: par, s: 1, ph: 1.7, every: 6.5, lift: 1.0 }); s0 = V(0, 0, 0); Kn = Kn.clone().sub(S); Pw = Pw.clone().sub(S); }
      const f = legOn(K, fx, par, s0, Kn, Pw, { tr: i >= 2 ? 0.17 : 0.14, sr: 0.1, paw: 0.13, mat: o.mat });
      if (i === 0) handFoot = f;
    });
    return { frame, handFoot };
  }

  /* ---------- 成年: a powerful striding tiger — stripes edged with a faint blue glow, a big 王, cheek ruff, thick legs,
     and a ringed tail that ends in a crackling ⚡ ---------- */
  function buildAdult(K) {
    const { THREE, V } = K, fx = makeFx(K);
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    /* shorter, sturdier legs (three-quarter length), the body carried lower */
    const legs = [
      [V(0.19, 0.47, 0.28), V(0.21, 0.26, 0.34), V(0.21, 0.08, 0.38)],
      [V(-0.19, 0.47, 0.28), V(-0.22, 0.26, 0.36), V(-0.23, 0.08, 0.4)],
      [V(0.21, 0.53, -0.44), V(0.24, 0.29, -0.36), V(0.24, 0.08, -0.48)],
      [V(-0.21, 0.53, -0.44), V(-0.24, 0.29, -0.42), V(-0.24, 0.08, -0.38)]
    ];
    const B = tigerBody(K, fx, body, { y: 0.57, tilt: 0.07, legs, stripeGlow: 0.12 });
    const H = headOn(K, fx, body, { pos: V(0, 0.84, 0.6), r: 0.37, cy: 0.14, eye: 1.12, eyeH: 0.95, slant: 0.9, blushR: 0.045, muz: 0.12, ear: 0.1, topY: 0.94, stripeGlow: 0, tiltX: 0.04, tiltY: 0.12, tiltZ: -0.08 });
    ruffOn(K, fx, body, V(0, 0.8, 0.44), 0.7, {});
    /* long, fat tail with dark rings toward the tip, swept back and curled up into a hook */
    const T = tailOn(K, fx, body, V(0, 0.68, -0.66), [V(0, 0, 0.04), V(0.02, -0.04, -0.2), V(0.1, 0.0, -0.44), V(0.22, 0.2, -0.58), V(0.3, 0.46, -0.52), V(0.26, 0.64, -0.34), V(0.16, 0.66, -0.2)], { r0: 0.12, r1: 0.135 });
    for (let i = 0; i < 3; i++) mote(K, fx, g, { x: (i - 1) * 0.35, y: 0.5 + i * 0.15, z: -0.2 + (i % 2) * 0.3, rise: 0.6, size: 0.02, sp: 0.35 + i * 0.07, color: i % 2 ? C.glow : 0xffffff });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); B.handFoot.add(hand);
    return { g, body, centerY: 0.7, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand,
      lift: 0, hover: false, pitchK: 1, footprint: 1.1, bouncy: 1, update: animate(fx) };
  }

  /* a white fur collar round the neck: tufts sweeping back and down */
  function ruffOn(K, fx, body, at, k, o) {
    const { part } = K;
    /* three big tufts: one under the chin, one on each cheek side, each a fat point flanked by two smaller ones */
    [-1.3, 0, 1.3].forEach(a0 => [[-0.3, 0.75], [0, 1], [0.3, 0.75]].forEach(([da, sz]) => {
      const a = a0 + da, t = part(fx.leaf, da ? C.fur : C.belly, { part: 'belly', ow: 1.1, mat: o.mat });
      t.scale.set(0.12 * k * sz, 0.26 * k * sz, 0.07 * k); t.position.set(at.x + Math.sin(a) * 0.27 * k, at.y - Math.abs(Math.sin(a)) * 0.06 - (1 - Math.cos(a)) * 0.04, at.z + Math.cos(a) * 0.14 * k - 0.05);
      t.rotation.order = 'YXZ'; t.rotation.set(Math.PI - 0.9 + Math.abs(a) * 0.1, a * 0.9, 0); body.add(t);
    }));
  }
  /* lightning wings: each wing is three bolt-outline blades (BOLT extruded) fanning up and out from the shoulder, white at the
     root turning thunder-yellow at the tip */
  function wingsOn(K, fx, body, o) {
    const { THREE, part, V } = K, wings = [];
    if (!fx.wingBolt) {
      const sh = new THREE.Shape(), pts = BOLT.map(([x, y]) => [x * 0.95, 0.5 - y]);
      pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
      geo.translate(0, 0, -0.025); fx.wingBolt = paint(K, geo, [C.fur, C.fur, C.bolt, C.boltE], (i, p) => p.getY(i));
    }
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.18 * s, o.y, o.z); w.userData.s = s; body.add(w);
      [[1.0, 0.95, 0], [0.78, 1.35, 1], [0.58, 1.72, 2]].forEach(([L, ang, j]) => {
        const h = new THREE.Group(); h.rotation.order = 'YZX'; h.rotation.set(-0.45 - j * 0.12, s * 0.1, -s * ang);   /* the stage lifts hovering wings by 0.42 */ w.add(h);
        const m = part(fx.wingBolt, 0xffffff, { part: 'wing', ow: 1.06, mat: { vertexColors: true, emissive: new THREE.Color(C.boltE), emissiveIntensity: 0.22 } });
        m.scale.set(s * L * 0.62, L, 1); h.add(m); fx.mats.push({ mat: m.material, base: 0.22 });
        if (j === 0) zigOn(K, fx, h, [V(0, L * 0.2, 0.05), V(s * 0.04, L * 0.45, 0.05), V(-s * 0.03, L * 0.62, 0.05), V(s * 0.03, L * 0.9, 0.05)], 0.012, { rate: 8, duty: 0.4 });
      });
      wings.push(w);
    }
    return wings;
  }

  /* ---------- 化形: stands on a snow cloud — rosettes glowing ice-blue, three frost crystals rising over the brow,
     the fat hooked tail frosted at its tip, a big snowflake turning slowly behind it and snow drifting all around ---------- */
  function buildAscend(K) {
    const { THREE, part, basic, V } = K, fx = makeFx(K);
    const glowMat = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.08 };
    const g = new THREE.Group(); g.scale.setScalar(1.04);
    const body = new THREE.Group(); g.add(body);
    const legs = [
      [V(0.19, 0.68, 0.26), V(0.2, 0.46, 0.3), V(0.2, 0.28, 0.3)],
      [V(-0.19, 0.67, 0.26), V(-0.2, 0.46, 0.3), V(-0.2, 0.28, 0.28)],
      [V(0.21, 0.7, -0.44), V(0.22, 0.47, -0.38), V(0.21, 0.28, -0.46)],
      [V(-0.21, 0.7, -0.44), V(-0.22, 0.47, -0.4), V(-0.21, 0.28, -0.48)]
    ];
    const B = tigerBody(K, fx, body, { y: 0.76, tilt: -0.06, legs, stripeGlow: 0.5, mat: glowMat });
    stormOn(K, fx, body, V(0, 0.15, -0.1), 0.26, [[0, 0, 0, 1.3], [-1.2, -0.12, 0.7, 1], [1.2, -0.1, 0.6, 1], [-1, -0.08, -1.5, 0.95], [1, -0.1, -1.4, 0.95], [0, 0.05, -2.2, 0.8], [0, -0.02, 1.4, 0.8]]);
    const H = headOn(K, fx, body, { pos: V(0, 1.04, 0.58), r: 0.37, cy: 0.14, eye: 1.12, eyeH: 0.95, slant: 0.9, blushR: 0.045, muz: 0.12, ear: 0.1, topY: 1.1, stripeGlow: 0.5, markGlow: 0.6, mat: glowMat, tiltX: -0.06, tiltZ: 0.06 });
    ruffOn(K, fx, body, V(0, 1.0, 0.42), 0.75, { mat: glowMat });
    /* three frost crystals fanned over the brow */
    const crystal = new THREE.OctahedronGeometry(1, 0), cm = { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.5 };
    [[0, 0.11, 0.05, 0], [-0.07, 0.075, 0.035, 0.4], [0.07, 0.075, 0.035, -0.4]].forEach(([x, h, w, rz]) => {
      const c = part(crystal, 0xdff6ff, { part: 'head', ow: 1.1, mat: cm }); c.scale.set(w, h, w * 0.6); c.position.set(x, h * 0.9, 0); c.rotation.z = rz; H.crest.add(c); fx.mats.push({ mat: c.material, base: 0.5 });
    });
    const T = tailOn(K, fx, body, V(0, 0.86, -0.66), [V(0, 0, 0.04), V(0.02, -0.04, -0.2), V(0.1, 0.0, -0.44), V(0.22, 0.2, -0.58), V(0.3, 0.46, -0.52), V(0.26, 0.64, -0.34), V(0.16, 0.66, -0.2)], { r0: 0.12, r1: 0.135, mat: glowMat });
    const frost = part(crystal, 0xdff6ff, { part: 'tail', ow: 1.1, mat: cm }); frost.scale.set(0.05, 0.09, 0.05); frost.position.copy(T.end).addScaledVector(T.tan, 0.06); T.tail.add(frost); fx.mats.push({ mat: frost.material, base: 0.5 });
    /* a big six-armed snowflake turning behind */
    const halo = new THREE.Group(); halo.position.set(0, 1.12, -0.95); g.add(halo); K.fx(halo);
    const ringMat = basic(0xbfeaff, { transparent: true, opacity: 0.85 }), flake = new THREE.Group(); halo.add(flake);
    const arm = (len, r) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), ringMat);
    for (let i = 0; i < 6; i++) {
      const a = new THREE.Group(); a.rotation.z = i / 6 * Math.PI * 2; flake.add(a);
      const m = arm(0.82, 0.026); m.position.y = 0.41; a.add(m);
      [[0.42, 0.2], [0.62, 0.14]].forEach(([y, L]) => [-1, 1].forEach(sd => { const b = arm(L, 0.02); b.position.set(sd * Math.sin(0.8) * L / 2, y + Math.cos(0.8) * L / 2, 0); b.rotation.z = -sd * 0.8; a.add(b); }));
      const tip = new THREE.Mesh(crystal, basic(0xffffff)); tip.scale.set(0.05, 0.08, 0.03); tip.position.y = 0.86; a.add(tip);
    }
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.12, 6), ringMat); flake.add(hub);
    for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3, r = 0.75 + (i % 3) * 0.12; mote(K, fx, g, { x: Math.cos(a) * r, y: 0.3 + (i % 4) * 0.18, z: Math.sin(a) * r * 0.7, rise: 1.2, size: 0.026, sp: 0.18 + (i % 3) * 0.05, drift: 0.08, color: i % 3 ? 0xffffff : C.glow }); }
    const update = animate(fx, (now, dt, s, Hh) => {
      flake.rotation.z = now * 0.18;
      ringMat.opacity = Math.min(0.95, (0.7 + 0.12 * Math.sin(now * 2.2)) * Hh);
    });
    const hand = new THREE.Object3D(); hand.position.set(0, 0.04, 0.12); hand.rotation.set(0.2, 0, -0.55); B.handFoot.add(hand);
    return { g, body, centerY: 0.86, head: H.head, mouth: H.mouth, top: H.top, eyes: H.eyes, blush: H.blush, jaw: H.jaw, crest: H.crest, wings: H.wings, tail: T.tail, hand,
      lift: 0.3, hover: true, pitchK: 0.9, footprint: 0.9, bouncy: 1, update };
  }

  LP.leopard = {
    label: '踏雪灵豹', name: '小雪', element: '水', tier: 'gift',
    voice: { pitch: 760, type: 'sine' },
    egg: { shell: 0xeef3f6, spot: 0x4a525c, glow: 0x8fe3ff },   /* smoky white fur, grey rosettes, the ice-blue frost */
    hatchLine: '喵嗷～小雪豹踏雪而来，尾巴给你当围巾！',
    lines: {
      head: ['喵嗷～', '头上的小斑点数清了吗', '今晚打几局？', '雪山上可冷啦'],
      belly: ['肚子白白的！', '嘿嘿，好痒', '别挠，我要翻身了'],
      wing: ['小圆耳朵听得清清楚楚', '耳朵背后有白点哦', '别捏耳朵啦'],
      tail: ['尾巴比我还长！', '这是我的围巾', '别拽啦'],
      pet: ['呼噜呼噜…', '主人的手好暖', '再挠挠下巴'],
      eat: ['好吃！', '嗷呜一口！', '灵果凉凉甜甜的'],
      catch: ['接住啦！', '雪地一扑，稳！', '再来一个！'],
      win: ['踏雪无声，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（用尾巴裹着鼻子）']
    },
    stageNotes: {
      baby: '圆滚滚的雪豹崽：大脑袋上几粒小黑点，额头一滴水印，浅浅的冰绿色大眼睛，两只小圆耳朵，雪地靴似的大爪子，背上开口的灰色梅花斑，又粗又胖的尾巴在身后卷成钩。',
      adult: '成年雪豹：四条腿稳稳站着，身上布满开口的深灰梅花斑，额头水滴印，冰绿色的眼睛，两颗小獠牙，一条又粗又长、带环斑的尾巴向上弯成一个钩。',
      ascend: '站在一团雪云上，梅花斑透出冰蓝的光，额前升起三枚霜晶，钩形长尾的尾尖凝着冰霜，身后一朵巨大的雪花缓缓转动，雪粒在四周飞舞。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : stage === 'adult' ? buildAdult(K) : buildAscend(K); }
  };
})();
