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
      // 两种截面共用同一张三角网。棱脊两侧明度不同，远看也能分辨羽轴与刃面。
      function facets(parent, tag, sections, palette, lit, polished) {
        const xyz = [], rgb = [], ix = [], n = sections[0].length;
        const colors = palette.map(c => new THREE.Color(c));
        sections.forEach((section,i) => {
          const t = i/(sections.length-1)*(colors.length-1), k = Math.floor(t);
          const color = colors[k].clone().lerp(colors[k+1] || colors[k],t-k);
          section.forEach((p,j) => {
            const gain = polished ? [0.64,1.12,0.42,0.8,0.94,0.56][j%6] : 1;
            xyz.push(p.x,p.y,p.z);
            rgb.push(color.r*gain,color.g*gain,color.b*gain);
            const a = i*n+j, b = i*n+(j+1)%n;
            if (i) ix.push(a-n,a,b,b,b-n,a-n);
          });
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
        geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
        geo.setIndex(ix);
        geo.computeVertexNormals();
        const props = {vertexColors:true,side:THREE.DoubleSide};
        const mat = lit ? basic(0xffffff,props) : new THREE.MeshPhongMaterial({
          ...props,flatShading:true,shininess:polished ? 18 : 8,specular:polished ? 0x8798aa : 0x394252
        });
        const m = put(parent,new THREE.Mesh(geo,mat));
        m.userData.part = tag;
        return m;
      }
      // 按高度刻出颅骨、胸腹与关节，每层为高度、半宽、前后半径、前移量。
      function hull(parent, tag, colors, levels, sides = 12) {
        return facets(parent,tag,levels.map(([y,w,d,z=0]) =>
          Array.from({length:sides},(_,i) => {
            const a = -i*Math.PI*2/sides;
            return V(Math.sin(a)*w,y,z+Math.cos(a)*d);
          })),colors,false,false);
      }
      // 沿脊线平行传递局部截面，避免羽片转折时翻面。
      function blade(parent, tag, colors, points, depth = 0.48, lit = false) {
        let normal = V(0,0,1);
        const line = points.map(([x,y,z]) => V(x,y,z));
        const sections = line.map((p,i) => {
          const d = line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize();
          if (Math.abs(d.dot(normal))>0.985) normal = Math.abs(d.y)<0.9 ? V(0,1,0) : V(1,0,0);
          const u = V().crossVectors(d,normal).normalize();
          normal = V().crossVectors(u,d).normalize();
          const r = points[i][3];
          return [[1,0],[0.65,0.68],[0,1],[-1,0],[-0.38,-0.87],[0.38,-0.87]].map(([x,y]) =>
            p.clone().addScaledVector(u,x*r).addScaledVector(normal,y*depth*r));
        });
        return facets(parent,tag,sections,colors,lit,!lit);
      }
      // 不用贴图的柔光。顶点透明度从内向外衰减，始终朝向相机。
      function glow(parent,color,r,x,y,z) {
        const geo = new THREE.CircleGeometry(r,20), pos = geo.attributes.position;
        const c = new Float32Array(pos.count*4).fill(1);
        for (let i=1;i<pos.count;i++) c[i*4+3]=0;
        geo.setAttribute('color',new THREE.BufferAttribute(c,4));
        const m = put(parent,new THREE.Mesh(geo,basic(color,{vertexColors:true,blending:THREE.NormalBlending,
          transparent:true,depthWrite:false,opacity:0.38})),x,y,z);
        const q = new THREE.Quaternion();
        m.onBeforeRender = (renderer,scene,camera) => {
          m.quaternion.copy(parent.getWorldQuaternion(q)).invert().multiply(camera.quaternion);
          m.updateMatrixWorld(true);
        };
        return fx(m);
      }
      function eye(s,x,y,z,scale,color,angle) {
        const socket = group(head,s*x,y,z);
        socket.rotation.y = s*angle;
        socket.rotation.z = s*0.36;
        socket.scale.setScalar(scale);
        const lid = group(socket);
        R.eyes.push(lid);
        blade(lid,'head',[0x030615], [[-s*0.134,0,0,0],[-s*0.052,-0.01,0.01,0.064],[s*0.064,0.002,0,0.058],[s*0.209,0.051,-0.016,0]],0.55,true);
        blade(lid,'head',[0xffffff,color,color], [[-s*0.108,0,0.032,0],[-s*0.028,-0.013,0.05,0.036],[s*0.065,-0.01,0.043,0.028],[s*0.144,0.025,0.014,0]],0.4,true);
        blade(lid,'head',[0x060b1e],[[0,-0.048,0.059,0],[0,0,0.07,0.009],[0,0.044,0.06,0]],0.6,true);
        glow(lid,color,0.125,0,0,0.077);
      }
      function ring(parent, color, radius, width, ...pos) {
        return put(parent,new THREE.Mesh(new THREE.TorusGeometry(radius,width,6,56),basic(color)),...pos);
      }
      return { R, baby, spirit, group, wing, hull, blade, glow, eye, ring };
    }
    return { sculpt, THREE, fx, bounds, INK, grad, outlineMat, noRay, toon, part, basic, shade, vgrad, mix, plume, V };
  }
  if (typeof window !== 'undefined') window.LingPetKit = makeKit;
  if (typeof module !== 'undefined') module.exports = makeKit;
})();
