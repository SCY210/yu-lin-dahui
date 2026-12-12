/* Shared building kit for 灵宠 models. Everything is plain geometry + toon shading + ink outline; no images. */
(function () {
  function makeKit(THREE) {
    const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
    const INK = 0x1c2422;
    const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const noRay = () => {};
    const toon = (c, extra) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, extra || {}));
    function part(geo, color, o) {
      o = o || {};
      const m = new THREE.Mesh(geo, toon(color, o.mat));
      if (o.outline !== false) {
        /* ink shell: scaled about the geometry's own centre (so off-centre parts stay ringed evenly); without an explicit ow the
           shell is ~0.026 units thick whatever the part's size, so big bodies don't get a fat line and small bits still get one */
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const bs = geo.boundingSphere, ow = o.ow || Math.min(1.25, Math.max(1.03, 1 + 0.026 / Math.max(1e-3, bs.radius)));
        const ol = new THREE.Mesh(geo, outlineMat); ol.scale.setScalar(ow); ol.position.copy(bs.center).multiplyScalar(1 - ow); ol.raycast = noRay; m.add(ol);
      }
      if (o.part) m.userData.part = o.part;
      return m;
    }
    const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    /* vertex-colour gradient: colour without any texture */
    function vgrad(geo, c1, c2, lo, hi) {
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), a = new THREE.Color(c1), b = new THREE.Color(c2), t = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { const k = Math.min(1, Math.max(0, (pos.getY(i) - lo) / (hi - lo))); t.copy(a).lerp(b, k); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
    }
    const mix = (c1, c2, k) => new THREE.Color(c1).lerp(new THREE.Color(c2), k).getHex();
    /* long curved plume: a thin shaft plus overlapping feather vanes that widen toward a glowing eye-spot */
    function plume(points, r, color, partName, tipColor, glowMat, vane) {
      const curve = new THREE.CatmullRomCurve3(points), g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, r * 0.45, 6), toon(color, glowMat)); shaft.userData.part = partName; g.add(shaft);
      const n = 7, up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const t = 0.22 + i / (n - 1) * 0.66, pnt = curve.getPointAt(t), tan = curve.getTangentAt(t);
        const w = vane * (0.55 + t * 0.6);
        const leaf = part(new THREE.SphereGeometry(1, 12, 8), i % 2 ? tipColor : color, { part: partName, ow: 1.08, mat: glowMat });
        leaf.scale.set(w, w * 1.9, w * 0.3); leaf.position.copy(pnt); leaf.quaternion.setFromUnitVectors(up, tan); g.add(leaf);
      }
      const end = curve.getPointAt(1);
      const eye = part(new THREE.SphereGeometry(1, 18, 12), tipColor, { part: partName, ow: 1.06 }); eye.scale.set(vane * 1.5, vane * 1.9, vane * 0.35); eye.position.copy(end); eye.rotation.x = -0.35; g.add(eye);
      const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), toon(color)); ring.scale.set(vane * 0.95, vane * 1.2, vane * 0.4); ring.position.copy(end).z += vane * 0.12; ring.rotation.x = -0.35; g.add(ring);
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), basic(0xffffff)); core.scale.set(vane * 0.45, vane * 0.55, vane * 0.45); core.position.copy(end).z += vane * 0.26; g.add(core);
      return g;
    }
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    /* halo / aura / motes / clouds: flag a group as effect so cameras frame the pet's body, not its glow */
    const fx = o => { o.userData.fx = true; o.traverse(n => { n.raycast = noRay; }); return o; };
    /* world bounding box of everything except effect groups (userData.fx) — used by the pages to frame a pet */
    function bounds(root) {
      const box = new THREE.Box3(), b = new THREE.Box3();
      root.updateMatrixWorld(true);
      (function walk(o) {
        if (o.userData && o.userData.fx) return;
        if (o.isMesh && o.visible !== false) { const gm = o.geometry; if (!gm.boundingBox) gm.computeBoundingBox(); b.copy(o.userData.poseBounds || gm.boundingBox).applyMatrix4(o.matrixWorld); box.union(b); }
        o.children.forEach(walk);
      })(root);
      return box.isEmpty() ? box.setFromObject(root) : box;
    }
    /* 山海经造型工具。按曲线扫出可变截面，宽轴尽量朝向镜头平面，适合羽片、飘带和鹿角。 */
    function sculpt(stage) {
      const baby = stage === 'baby', spirit = stage === 'ascend';
      function put(parent, object, x = 0, y = 0, z = 0) {
        object.position.set(x, y, z);
        if (parent) parent.add(object);
        return object;
      }
      const group = (parent, ...pos) => put(parent, new THREE.Group(), ...pos);
      const g = group(), body = group(g), head = group(body), jaw = group(head), tail = group(body);
      const R = { g, body, head, jaw, tail, mouth: group(head), top: group(head), hand: group(body),
        eyes: [], blush: [], wings: [], crest: group(head), centerY: 0.8, lift: spirit ? 0.15 : 0,
        hover: spirit, pitchK: baby ? 1.2 : 1, footprint: baby ? 0.75 : 1, bouncy: baby ? 1.3 : 1 };
      function wing(parent, s, ...pos) {
        const w = group(parent, ...pos);
        w.userData.s = s;
        R.wings.push(w);
        return w;
      }
      function orb(parent, tag, color, x, y, z, a, b = a, c = a, mode = 'ink') {
        const n = Math.max(a, b, c) > 0.28 ? 24 : a > 0.06 ? 18 : 10;
        const geo = new THREE.SphereGeometry(1, n, n * 2 / 3 | 0);
        const gradient = Array.isArray(color);
        if (gradient) vgrad(geo, color[0], color[1], -0.85, 0.85);
        const m = mode === 'light' ? new THREE.Mesh(geo, basic(color)) :
          part(geo, gradient ? 0xffffff : color, { outline: mode === 'ink', ow: 1.035, mat: { vertexColors: gradient } });
        m.userData.part = tag;
        m.scale.set(a, b, c);
        return put(parent, m, x, y, z);
      }
      // 每个控制点为 [x,y,z,半宽]，深度与宽度成比例。用平行投影传递截面法向，避免飘带拧转。
      function sweep(parent, tag, colors, points, depth = 1, ink = true) {
        const path = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => V(x,y,z)), false, 'catmullrom');
        const steps = (points.length - 1) * 4, sides = depth < 0.6 ? 6 : 8;
        const xyz = [], rgb = [], index = [], palette = colors.map(c => new THREE.Color(c));
        let axis = V(0,0,1);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps, p = path.getPoint(t), d = path.getTangent(t);
          if (Math.abs(axis.dot(d)) > 0.999) axis = V(0,1,0);
          const u = V().crossVectors(d, axis).normalize();
          axis = V().crossVectors(u, d).normalize();
          const j = Math.min(points.length - 2, Math.floor(i / 4));
          const r = THREE.MathUtils.lerp(points[j][3], points[j+1][3], i/4-j);
          const h = t * (palette.length-1), k = Math.floor(h);
          const col = palette[k].clone().lerp(palette[k+1] || palette[k], h-k);
          for (let a = 0; a < sides; a++) {
            const angle = 2 * Math.PI * a / sides;
            const v = p.clone().addScaledVector(u, r * Math.cos(angle)).addScaledVector(axis, depth * r * Math.sin(angle));
            xyz.push(v.x,v.y,v.z);
            rgb.push(col.r,col.g,col.b);
            const l = i*sides+a, m = i*sides+(a+1)%sides;
            if (i) index.push(l-sides,l,m,m,m-sides,l-sides);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3));
        geo.setIndex(index);
        geo.computeVertexNormals();
        const mesh = part(geo, 0xffffff, {part:tag, outline:false, mat:{vertexColors:true}});
        if (ink) {
          const shell = geo.clone(), v = shell.attributes.position, n = geo.attributes.normal;
          for (let i=0; i<v.count; i++) {
            const w = Math.min(0.012, points[Math.round(Math.floor(i/sides)/4)][3]*0.26);
            v.setXYZ(i,v.getX(i)+w*n.getX(i),v.getY(i)+w*n.getY(i),v.getZ(i)+w*n.getZ(i));
          }
          const line = new THREE.Mesh(shell,outlineMat);
          line.raycast = noRay;
          mesh.add(line);
        }
        return put(parent,mesh);
      }
      function eye(s, x, y, z, size, iris, angle) {
        const pivot = group(head, s*x,y,z);
        pivot.rotation.y = s*angle;
        pivot.rotation.z = s*0.1;
        pivot.scale.setScalar(size);
        const e = group(pivot);
        R.eyes.push(e);
        const dot = (c,...p) => orb(e,'head',c,...p,'light');
        dot(0x211831,0,0,0,0.109,0.139,0.048);
        dot(iris,0,-0.014,0.014,0.094,0.113,0.046);
        dot(0x17142c,-s*0.006,0.022,0.038,0.079,0.094,0.038);
        dot(0xffffff,-0.034,0.066,0.073,0.033,0.035,0.012);
        dot(0xfffada,0.039,-0.05,0.068,0.015,0.015,0.007);
        dot(0xfffada,-0.023,-0.087,0.055,0.021,0.009,0.004);
        const cheek = orb(pivot,'head',0xff897f,s*0.046,-0.151,-0.014,0.071,0.028,0.018,'light');
        cheek.material.transparent = true;
        cheek.material.opacity = 0.5;
        R.blush.push(cheek);
      }
      function ring(parent, color, radius, width, ...pos) {
        return put(parent,new THREE.Mesh(new THREE.TorusGeometry(radius,width,6,56),basic(color)),...pos);
      }
      return { R, baby, spirit, group, wing, orb, sweep, eye, ring };
    }
    return { sculpt, THREE, fx, bounds, INK, grad, outlineMat, noRay, toon, part, basic, shade, vgrad, mix, plume, V };
  }
  if (typeof window !== 'undefined') window.LingPetKit = makeKit;
  if (typeof module !== 'undefined') module.exports = makeKit;
})();
