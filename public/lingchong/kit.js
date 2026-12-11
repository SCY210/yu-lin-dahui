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
    return { THREE, fx, bounds, INK, grad, outlineMat, noRay, toon, part, basic, shade, vgrad, mix, plume, V };
  }
  if (typeof window !== 'undefined') window.LingPetKit = makeKit;
  if (typeof module !== 'undefined') module.exports = makeKit;
})();
