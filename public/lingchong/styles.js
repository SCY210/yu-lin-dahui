/* 同一只灵宠的两套骨架只共用互动协议，不共享关节和材质。 */
(function () {
  'use strict';
  const key = 'lingchong.model-style';
  const version = '?v=' + new URL(document.currentScript.src).searchParams.get('v');
  const compact = document.currentScript.dataset?.compact === 'true';
  const guardians = new Set(['wolf','leopard','panda']);
  const dual = new Set(['axolotl','tiger','dragon','duck','turtle','phoenix','baize','kun','qilin','fuzhu','bifang','dijiang','feiyue']);
  const classic = new Set(['qing','fire','water','wolf','panda','leopard']);
  const models = Object.create(null), pending = new Map();
  // 月兔默认沿用粉团；明确选过写实或 Q 版时服从同一份浏览器偏好。
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  function chibiFor(kind) { return choice === 'chibi' || (kind === 'moon' && choice !== 'real'); }
  function select(value) {
    choice = value ? 'chibi' : 'real';
    try { localStorage.setItem(key,choice); } catch {}
  }
  function load(kind) {
    // 老护法的原文件就是 Q 版。写实模型按需加载一次，三只共用同一个请求。
    const guard = kind === 'kunlun';
    const loaded = () => guard ? window.LingKunlun : models[kind];
    if (loaded()) return Promise.resolve();
    if (!pending.has(kind)) {
      const job = new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.src = guard ? 'kunlun.js?v=20261213guard1' : 'chibi/' + kind + '.js' + version;
        script.onload = () => loaded() ? resolve() : reject(new Error(kind));
        script.onerror = () => reject(new Error(kind));
        document.head.appendChild(script);
      });
      pending.set(kind,job.finally(() => pending.delete(kind)));
    }
    return pending.get(kind);
  }
  // 取一次快照，避免异步加载时换皮导致 prepare 和 build 拿到不同版本。
  function resolve(kind, original) {
    if (!original) return original;
    const chibi = chibiFor(kind);
    if (kind === 'moon') {
      const options = {compact,chibi};
      return {...original,build:(K,stage)=>original.build(K,stage,options)};
    }
    if (guardians.has(kind) && !chibi) return {...original,
      prepare: () => load('kunlun'),
      build: (K,stage) => window.LingKunlun.build(K,kind,stage,compact)
    };
    if (classic.has(kind)) return {...original, build(K,stage) {
      return polish(K,kind,stage,original.build(K,stage));
    }};
    if (!dual.has(kind) || !chibi) return original;
    return {...original, prepare: () => load(kind), build(K,stage) {
      const pet = models[kind](K,stage);
      return pet.g.userData.chibi ? pet : polish(K,kind,stage,pet);
    }};
  }

  // 山海旧造型保留每层羽片、飘带和角的独立转轴，曲面按触摸部位合并。
  function round(K,stage) {
    const kit = K.sculpt(stage,true,true);
    kit.R.g.userData.chibi = true;
    return {...kit,
      orb(parent,tag,color,x,y,z,a,b=a,c=a,mode) {
        const palette = Array.isArray(color) ? color : [K.shade(color,.68),color];
        kit.orb(parent,tag,palette,x,y,z,a,b,c,mode==='light'?4:a>.25?7:2,a>.25?24:a>.06?14:9);
      },
      sweep(parent,tag,colors,points,depth=1,ink=true) {
        kit.blade(parent,tag,colors,points,depth,false,!ink?2:tag==='wing'?1:depth<.8?0:2);
      },
      eye(s,x,y,z,size,color,angle) { kit.gaze(s,x,y,z,.112*size,color,angle,.08,1.18); }
    };
  }

  // 眼睑、睫毛和眉毛保留在原眨眼节点，平面瞳孔和高光改成一片弧面。
  const iris = {qing:0x25cfb3,water:0x49bdff,axolotl:0xff569e,
    phoenix:0xffbb33,panda:0xffad5d,leopard:0x43f2ce,tiger:0x43b7ff,dragon:0xffbe24,duck:0x61b3d2,
    turtle:0x37dfb7,baize:0x9caaff,kun:0x509cff,qilin:0xffcd46};
  function polish(K,kind,stage,pet) {
    const {THREE} = K, art = K.sculpt(stage,true,true);
    pet.g.userData.chibi = true;
    // 灵凰的丹凤眼有独立的眼线和眼角，沿用它的专用轮廓。
    if (kind !== 'phoenix' || stage === 'baby') for (const lid of pet.eyes) {
      const rim = lid.children[0], geo = rim.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const size = geo.boundingBox.getSize(K.V()).multiply(rim.scale).multiplyScalar(.5);
      const color = iris[kind] ?? lid.children[1].material.color.getHex();
      const count = {qing:4,water:4,baize:6}[kind] || 5;
      for (const m of lid.children.slice(0,count)) lid.remove(m);
      const lens = art.group(lid,0,0,kind==='qing'?.023:kind==='leopard'?.012:.006);
      lens.scale.set(size.x,size.y,Math.max(size.x*.71,size.z*2.12));
      art.cornea(lens,color);
    }
    art.finish();

    const glass = ['water','axolotl','kun','turtle','dragon','qilin'].includes(kind);
    const plumes = ['qing','duck','phoenix'].includes(kind);
    const shells = [], coat = new Set();
    pet.g.traverse(m => {
      if (!m.isMesh) return;
      if (m.material === K.outlineMat) { shells.push(m); return; }
      const mat = m.material;
      if (!mat.isMeshToonMaterial || mat.transparent) return;
      // 旧几何会在左右肢、眼鼻之间复用。每个关节单独烘焙接触阴影。
      const geo = m.geometry = m.geometry.clone();
      const {position,uv,color} = geo.attributes;
      const grain = new THREE.BufferAttribute(new Float32Array(position.count*3),3);
      const tint = new THREE.BufferAttribute(new Float32Array(position.count*3),3);
      const mode = mat.map ? 3 : glass ? 2 : plumes && m.userData.part==='wing' ? 1 : 7;
      for (let i=0;i<position.count;i++) {
        grain.setXYZ(i,uv ? uv.getX(i)*2-1 : position.getX(i),uv ? uv.getY(i) : position.getY(i),mode);
        if (mat.vertexColors && color) tint.setXYZ(i,color.getX(i),color.getY(i),color.getZ(i));
        else tint.setXYZ(i,1,1,1);
      }
      geo.setAttribute('grain',grain);
      geo.setAttribute('color',tint);
      mat.vertexColors = true;
      mat.onBeforeCompile = art.silk.onBeforeCompile;
      mat.customProgramCacheKey = art.silk.customProgramCacheKey;
      mat.extensions = art.silk.extensions;
      coat.add(m);
    });
    for (const m of shells) m.parent.remove(m);
    art.shadeContacts(pet.g,m=>coat.has(m));
    return pet;
  }
  window.LingStyle = {models,round,resolve,select,chibiFor,has:kind=>kind==='moon'||dual.has(kind)||guardians.has(kind),get chibi(){return chibiFor();}};
})();
