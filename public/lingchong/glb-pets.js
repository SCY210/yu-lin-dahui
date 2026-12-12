/* Local glTF assets use Three r128. Only gift pets request the loader. */
(function () {
  'use strict';
  const stages = { fairy: { baby: 173, adult: 35, ascend: 36 }, psyduck: { baby: 54, adult: 54, ascend: 55 },
    arceus: { baby: 493, adult: 493, ascend: 493 }, pikachu: { baby: 172, adult: 25, ascend: 26 } };
  const assets = new Map(), pending = new Map(), scripts = new Map();
  const base = typeof document !== 'undefined' && document.currentScript
    ? new URL('.', document.currentScript.src).href : '/lingchong/';
  const version = '?v=20261212shanhai2';
  const poseBounds = new WeakMap();
  function modelId(kind, stage) {
    const id = stages[kind] && stages[kind][stage];
    if (!id) throw new Error('灵宠形态未知');
    return id;
  }
  function vendor(name) {
    if (scripts.has(name)) return scripts.get(name);
    const task = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = base + 'vendor/' + name + '.js' + version;
      script.onload = resolve;
      script.onerror = () => { script.remove(); reject(new Error('模型加载组件读取失败')); };
      document.head.appendChild(script);
    }).catch(error => { scripts.delete(name); throw error; });
    scripts.set(name, task);
    return task;
  }
  function loaders(K) { return Promise.all(['GLTFLoader','SkeletonUtils'].map(name=>K.THREE[name]?undefined:vendor(name))); }
  /* Cloudflare 不压缩 .glb（model/gltf-binary），模型原样传输。旁边放一份逐字节相同内容的 .glb.gz
   * （scripts/gzip-pet-models.mjs），浏览器能解 gzip 就取它，约省一半流量；解不了、取不到或解出来不对，再取原 .glb。 */
  async function load(K, file) {
    const loader = new K.THREE.GLTFLoader(), path = base + file.replace(/[^/]*$/, '');
    if (typeof DecompressionStream === 'function' && typeof fetch === 'function' && typeof Response === 'function') {
      try {
        const res = await fetch(base + file + '.gz' + version);
        if (!res.ok) throw new Error('取不到压缩模型');
        let data = await res.arrayBuffer();
        // 有的中间层会自己按 Content-Encoding 解开，拿到的已经是 glTF
        if (new TextDecoder().decode(new Uint8Array(data, 0, 4)) !== 'glTF')
          data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        return await new Promise((resolve, reject) => loader.parse(data, path, resolve, reject));
      } catch (error) { /* 退回原文件 */ }
    }
    return new Promise((resolve, reject) => loader.load(base + file + version, resolve, undefined, reject));
  }
  async function prepare(K, kind, stage) {
    const id = modelId(kind, stage);
    if (assets.has(id)) return;
    if (!pending.has(id)) {
      const task = (async () => {
        await loaders(K);
        const gltf = await load(K, 'models/' + id + '.glb');
        assets.set(id, gltf.scene);
      })().finally(() => pending.delete(id));
      pending.set(id, task);
    }
    await pending.get(id);
  }

  function build(K, kind, stage) {
    const T = K.THREE, id = modelId(kind, stage), baby = stage === 'baby';
    if (!assets.has(id)) throw new Error('请先加载灵宠模型');
    const g = new T.Group(), body = new T.Group(), scene = T.SkeletonUtils.clone(assets.get(id));
    g.add(body); body.add(scene); g.userData.modelId = id;
    const h = baby ? 1.22 : stage === 'ascend' ? 2.12 : 1.68;
    function setPosedBounds(mesh) {
      if (!mesh.isSkinnedMesh) return;
      const source = mesh.geometry;
      let byStage = poseBounds.get(source);
      if (!byStage) { byStage = new Map(); poseBounds.set(source, byStage); }
      if (byStage.has(stage)) { mesh.geometry = byStage.get(stage); return; }
      const geo = source.clone(), local = new T.Vector3(), bounds = new T.Box3();
      for (let i=0; i<geo.attributes.position.count; i++) bounds.expandByPoint(mesh.boneTransform(i,local));
      geo.boundingBox = bounds;
      geo.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      mesh.geometry = geo; byStage.set(stage,geo);
    }
    if (id === 25) {
      // 该导出的蒙皮顶点和场景根分别使用不同的单位与坐标轴，须按实际绑定姿态计算相机和点按边界。
      scene.rotation.x = -Math.PI / 2;
      g.updateMatrixWorld(true);
      scene.traverse(setPosedBounds);
    }
    const box = K.bounds(scene);
    scene.scale.multiplyScalar(h / (box.max.y - box.min.y));
    scene.position.y -= box.min.y * scene.scale.y;
    g.updateMatrixWorld(true);

    const sharedGeometry = new Set();
    const bones = new Map(), eyeMaps = [], mouthMaps = [], irises = [];
    const key = name => name.replace(/^\d+[ _]*/, '').replace(/_\d+$/, '');
    const partOf = name => /Tail/.test(name) ? 'tail' : /Arm|Shoulder|Hand|Finger|Feeler[12]/.test(name) ? 'wing'
      : /Head|Curl|Ear|Jaw|Feeler/.test(name) ? 'head' : 'belly';
    scene.traverse(node => {
      if (node.isBone) bones.set(key(node.name), node);
      if (!node.isMesh) return;
      sharedGeometry.add(node.geometry);
      const src = node.material;
      const map = src.map && src.map.clone();
      if (map) { map.encoding = T.LinearEncoding; map.needsUpdate = true; }
      // The game's painted textures contain their own highlights. Keep their colour in
      // the stage's linear-output renderer while allowing the scene's lights to shade the form.
      const material = new T.MeshLambertMaterial({
        name: src.name, map, color: src.color, skinning: !!node.isSkinnedMesh,
        side: src.side, transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest,
        emissive: map ? 0x262626 : 0, emissiveMap: map, depthWrite: src.depthWrite
      });
      material.color.multiplyScalar(.88);
      node.material = material;
      node.frustumCulled = false;
      const mappedEye = (id===493 && /#23$/.test(src.name)) || (id===172 && /#148$/.test(src.name))
        || (id===26 && /#147$/.test(src.name)) || (id===25 && src.name==='material');
      const mappedMouth = (id===172 && /#149$/.test(src.name)) || (id===26 && /#148$/.test(src.name));
      const facial = mappedEye || mappedMouth || /eye|mouth|iris/i.test(src.name);
      node.userData.part = facial ? 'head' : 'belly';
      if (/iris/i.test(src.name)) irises.push(node);
      else if ((mappedEye || /eye/i.test(src.name)) && map) eyeMaps.push(map);
      if ((mappedMouth || /mouth/i.test(src.name)) && map) mouthMaps.push(map);
      if (facial || !node.isSkinnedMesh) return;
      const raycast = node.raycast;
      const joints = node.geometry.getAttribute('skinIndex'), weights = node.geometry.getAttribute('skinWeight');
      const names = node.skeleton.bones.map(b => partOf(key(b.name)));
      node.raycast = function (ray, hits) {
        const first = hits.length;
        raycast.call(this, ray, hits);
        for (let i = first; i < hits.length; i++) {
          const face = hits[i].face;
          if (!face) continue;
          const votes = { head: 0, belly: 0, wing: 0, tail: 0 };
          for (const v of [face.a, face.b, face.c]) {
            for (const read of ['getX','getY','getZ','getW']) votes[names[joints[read](v)]] += weights[read](v);
          }
          hits[i].part = Object.keys(votes).reduce((a,b) => votes[a] >= votes[b] ? a : b);
        }
      };
    });

    const v = () => new T.Vector3(), q = () => new T.Quaternion(), tempEuler = new T.Euler();
    function point(parent, x = 0, y = 0, z = 0) {
      const node = new T.Group(); node.position.set(x,y,z); parent.add(node); return node;
    }
    function aim(name, child, direction) {
      const a = bones.get(name), b = bones.get(child);
      if (!a || !b) return;
      const from = b.getWorldPosition(v()).sub(a.getWorldPosition(v())).normalize();
      const turn = q().setFromUnitVectors(from, direction.normalize());
      const parentWorld = a.parent.getWorldQuaternion(q());
      a.quaternion.premultiply(parentWorld.clone().invert().multiply(turn).multiply(parentWorld));
      a.updateWorldMatrix(false, true);
    }
    if (id===25) {
      const hips = bones.get('Hips').getWorldPosition(v());
      scene.position.x -= hips.x; scene.position.z -= hips.z;
      g.updateMatrixWorld(true);
    }
    for (const side of ['L','R']) {
      const arm = bones.get(side+'Arm');
      if (!arm) continue;
      const s = Math.sign(arm.getWorldPosition(v()).x) || 1;
      if (kind === 'pikachu') {
        const elbow=side+'ForeArm';
        aim(side+'Arm', bones.has(elbow)?elbow:side+'Hand', v().set(s*.48,-.64,.35));
        aim(elbow,side+'Hand',v().set(-s*.25,-.28,.65));
      }
      if (id === 54) {
        aim(side+'Arm', side+'ForeArm', baby ? v().set(s*.48,-.77,.27) : v().set(s*.51,.42,.20));
        aim(side+'ForeArm', side+'Hand', baby ? v().set(-s*.36,-.65,.43) : v().set(-s*.27,.79,.24));
        aim(side+'Hand', side+'FingerB', baby ? v().set(-s*.26,-.59,.48) : v().set(-s*.48,.62,-.09));
      }
      if (id === 55) {
        aim(side+'Arm', side+'ForeArm', v().set(s*.63,-.23,-.19));
        aim(side+'ForeArm', side+'Hand', v().set(s*.16,-.53,.81));
        aim(side+'Hand', side+'FingerA1', v().set(s*.10,-.44,.75));
      }
      if (id === 36) {
        aim(side+'Arm', side+'ForeArm', v().set(s*.78,.41,.13));
        aim(side+'ForeArm', side+'Hand', v().set(s*.69,.51,.22));
      }
    }
    if (id===26) {
      // 雷丘的原始尾骨沿负 Z 轴伸直，把后半段扬起，保留闪电尾尖的原网格。
      aim('Tail1','Tail2',v().set(.35,.18,-.78));
      aim('Tail7','Tail8',v().set(.17,.65,-.25));
      aim('Tail8','Tail9',v().set(-.19,.25,.78));
    }
    if (id===493) {
      if (baby) {
        bones.get('Head').scale.multiplyScalar(1.46);
        bones.get('Neck1').scale.multiplyScalar(.76);
        for (const side of ['L','R']) for (const limb of ['Arm','Thigh']) bones.get(side+limb).scale.multiplyScalar(.72);
      }
      if (stage==='ascend') {
        aim('LArm','LForeArm',v().set(.10,.12,.87));
        aim('LForeArm','LHand',v().set(.05,-.76,-.38));
        bones.get('Neck3').scale.multiplyScalar(1.09);
      }
    }
    if (id === 54 && baby) {
      const dome = bones.get('Head');
      dome.scale.multiplyScalar(1.32);
      dome.position.x -= .054;
      for (const side of ['L','R']) bones.get(side+'Thigh').scale.multiplyScalar(.83);
    }
    g.updateMatrixWorld(true);
    if (id===26 || id===493) {
      scene.traverse(mesh=>{setPosedBounds(mesh);if(mesh.isMesh)sharedGeometry.add(mesh.geometry);});
      scene.position.y -= K.bounds(scene).min.y;
      g.updateMatrixWorld(true);
    }
    const frames = new Map();
    for (const [name, bone] of bones) {
      const world = bone.getWorldQuaternion(q());
      frames.set(name, {bone, rest:bone.quaternion.clone(), world, inverse:world.clone().invert()});
    }
    const turn = q();
    function drive(name, x, y, z) {
      const f = frames.get(name);
      if (!f) return;
      turn.setFromEuler(tempEuler.set(x,y,z));
      f.bone.quaternion.copy(f.rest).multiply(f.inverse).multiply(turn).multiply(f.world);
    }
    function anchor(name, xyz) {
      const socket = point(body, ...xyz);
      const bone = bones.get(name);
      if (bone) bone.attach(socket);
      return point(socket);
    }
    const headBone = bones.get('Head'), hp = headBone.getWorldPosition(v());
    const head = point(body,hp.x,hp.y,hp.z), tail = point(body), crest = point(head), jaw = point(head);
    const eyes = [point(head),point(head)], wings = [-1,1].map(s => {
      const wing = point(body); wing.userData.s = s; return wing;
    });
    const face = id===173 ? [.47,.38] : id===35 ? [.51,.35] : id===36 ? [.59,.26] : id===54 ? (baby ? [.57,.62] : [.55,.48]) : [.74,.38];
    let mouthPos = [0,h*face[0],h*face[1]];
    if (kind==='pikachu' || id===493) {
      let mouthMesh;
      scene.traverse(node=>{if(node.isMesh && mouthMaps.includes(node.material.map)) mouthMesh=node;});
      if (mouthMesh) {
        const a=mouthMesh.geometry.attributes.position, center=v(), vertex=v();
        for(let i=0;i<a.count;i++){mouthMesh.boneTransform(i,vertex);center.add(mouthMesh.localToWorld(vertex));}
        mouthPos=center.divideScalar(a.count).toArray();mouthPos[2]+=h*.025;
      } else mouthPos=[hp.x,hp.y-h*.035,hp.z+h*.12];
    }
    const mouth = anchor(bones.has('LowerJaw')?'LowerJaw':bones.has('Jaw')?'Jaw':'Head', mouthPos);
    const top = anchor('Head',[0,h*1.03,0]);
    const palm = bones.get('LHand') || bones.get('LArm');
    const handPos = palm.getWorldPosition(v());
    if (!bones.has('LHand')) handPos.add(v().set(h*.12,0,h*.10));
    const hand = anchor(bones.has('LHand')?'LHand':'LArm',handPos.toArray());
    const shoulders = ['L','R'].map(side=>({side, sign:Math.sign(bones.get(side+'Arm').getWorldPosition(v()).x)}));

    function update(now, dt, state = {}) {
      drive('Head',head.rotation.x+(id===493?jaw.rotation.x*.29:0),head.rotation.y,head.rotation.z);
      if (id===493) {
        const bow = baby?.30:stage==='ascend'?-.22:0;
        drive('Neck1',bow+head.rotation.x*.34+jaw.rotation.x*.16,head.rotation.y*.18,0);
        drive('Neck3',head.rotation.x*.28,head.rotation.y*.21,head.rotation.z*.18);
        drive('Feeler1',crest.rotation.x,tail.rotation.y*.24,0);
      }
      drive('UpperJaw',-jaw.rotation.x*.53,0,0); drive('LowerJaw',jaw.rotation.x*1.24,0,0); drive('Jaw',jaw.rotation.x,0,0);
      drive('Curl',crest.rotation.x,0,0); drive('FeelerA',crest.rotation.x,0,0);
      drive('Tail1',tail.rotation.x,tail.rotation.y,0); drive('Tail2',0,tail.rotation.y*.44,0);
      for (const {side,sign} of shoulders) {
        const flap = wings[sign < 0 ? 0 : 1].rotation.z;
        const stride=Math.sin(now*6.8+sign*1.57)*Math.min(.32,Math.abs(state.hop||0)*1.25);
        if (kind==='pikachu') drive(side+'Ear1',crest.rotation.x+Math.sin(now*2.7+sign)*.035,0,sign*jaw.rotation.x*.10);
        drive(side+'Arm',(state.act==='lunge'?-.29:0)+(id===493?-stride-Math.abs(flap)*.44:0),0,id===493?flap*.25:flap);
        drive(side+'ForeArm',state.act==='cheer'?-.22:0,0,flap*.24);
        drive(side+'Thigh',state.sleep?.12:Math.sin(now*6.8+sign*1.57)*Math.min(.26,Math.abs(state.hop||0)*1.25),0,0);
      }
      const blink = Math.min(eyes[0].scale.y,eyes[1].scale.y);
      for (const map of eyeMaps) {
        if (id===173 || id===35) map.offset.set(blink<.4?.25:0,0);
        else map.offset.set(0,blink<.41?.50:blink<.72?.25:0);
      }
      for (const iris of irises) iris.visible = blink >= .72;
      for (const map of mouthMaps) {
        if (kind==='pikachu') map.offset.set(0,jaw.rotation.x>.32?.5:jaw.rotation.x>.10?.25:0);
        else if (id===36) map.offset.set(0,jaw.rotation.x>.19?.50:.25);
        else if (id===35) map.offset.set(jaw.rotation.x>.15?.25:.75,jaw.rotation.x>.15?-.5:0);
        else map.offset.set(jaw.rotation.x>.15?.5:0,0);
      }
    }
    g.userData.dispose = () => {
      const geometries = new Set(), materials = new Set(), textures = new Set(), skeletons = new Set();
      g.traverse(node => {
        if (!node.isMesh) return;
        if (!sharedGeometry.has(node.geometry)) geometries.add(node.geometry);
        if (node.skeleton) skeletons.add(node.skeleton);
        for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
          if (mat === K.outlineMat) continue;
          materials.add(mat);
          for (const property of Object.values(mat)) if (property && property.isTexture) textures.add(property);
        }
      });
      skeletons.forEach(skeleton => skeleton.dispose());
      textures.forEach(texture => texture.dispose());
      materials.forEach(material => material.dispose());
      geometries.forEach(geometry => geometry.dispose());
    };
    update(0,0,{});
    return {g,body,head,tail,crest,jaw,eyes,wings,blush:[],mouth,top,hand,update,
      centerY:h*.48,headDown:.16,footprint:h*.63,bouncy:baby?1.12:.94};
  }
  window.LingPetGLB = {prepare,build,loaders,load};
})();
