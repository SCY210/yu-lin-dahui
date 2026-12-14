/* 星穗灵鹿三阶共用一套轻量原形、两段动作与骨架，只改变体型。 */
(function () {
  'use strict';
  const pets = window.LingPets = window.LingPets || {};
  const sizes = {baby: 1.24, adult: 1.62, ascend: 1.98};
  let source, pending, users = 0;
  async function prepare(K) {
    if (source) return;
    if (!pending) {
      const loader = window.LingPetGLB;
      pending = loader.loaders(K).then(() => loader.load(K, 'models/star-deer.glb'))
        .then(asset => { source = asset; }).finally(() => { pending = null; });
    }
    await pending;
  }
  function build(K, stage) {
    if (!source || !Object.hasOwn(sizes, stage)) throw new Error('星穗灵鹿造型未就绪');
    const T = K.THREE, g = new T.Group(), body = new T.Group(), pivot = new T.Group();
    const deer = T.SkeletonUtils.clone(source.scene), height = sizes[stage];
    g.add(body); body.add(pivot); pivot.add(deer);
    g.userData.modelId = 'starDeer-' + stage;
    const box = K.bounds(deer), scale = height / (box.max.y - box.min.y);
    deer.position.y = -box.min.y;
    pivot.scale.setScalar(scale);

    const materials = new Map(), geometry = new Set(), skeletons = new Set();
    deer.traverse(n => {
      if (!n.isMesh) return;
      geometry.add(n.geometry);
      if (n.skeleton) skeletons.add(n.skeleton);
      if (!materials.has(n.material)) {
        const mat = n.material.clone();
        mat.skinning = true;
        // 游戏场景默认是线性输出，局部恢复设计稿的 sRGB，不改变同场其它灵宠。
        mat.onBeforeCompile = shader => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <encodings_fragment>',
            'gl_FragColor = LinearTosRGB(gl_FragColor);');
        };
        mat.customProgramCacheKey = () => 'star-deer-srgb';
        materials.set(n.material, mat);
      }
      n.material = materials.get(n.material);
      n.frustumCulled = false;
      n.userData.part = 'belly';
    });

    const point = (parent, x, y, z) => { const p = new T.Group(); p.position.set(x,y,z); parent.add(p); return p; };
    const headBone = deer.getObjectByName('Head');
    const head = point(headBone,0,.12,.02), mouth = point(headBone,-.19,.025,.17);
    const hand = point(deer.getObjectByName('ForeNHoof'),0,0,0);
    const top = point(pivot,-.13,1.9,.04), jaw = new T.Group();
    const mixer = new T.AnimationMixer(deer);
    const idle = mixer.clipAction(source.animations.find(c => c.name === 'Idle'));
    const walk = mixer.clipAction(source.animations.find(c => c.name === 'Walk'));
    let active = idle;
    idle.play();
    function update(now, dt, state = {}) {
      const moving = !state.sleep && (state.walkSpeed > .02 || state.act === 'lunge');
      const next = moving ? walk : idle;
      if (next !== active) { next.reset().play().crossFadeFrom(active,.18,false); active = next; }
      walk.timeScale = T.MathUtils.clamp((state.walkSpeed || .42) * 2.2,.58,1.55);
      idle.timeScale = state.sleep ? .22 : 1;
      mixer.update(dt);
    }
    users++;
    let disposed = false;
    g.userData.dispose = () => {
      if (disposed) return;
      disposed = true;
      mixer.stopAllAction();
      mixer.uncacheRoot(deer);
      skeletons.forEach(s => s.dispose());
      materials.forEach(m => m.dispose());
      if (--users === 0) geometry.forEach(x => x.dispose());
    };
    update(0,0);
    // 参考视角下鹿头朝左前方；转身时使用真实前进轴。
    return {g,body,head,jaw,mouth,hand,top,eyes:[],wings:[],blush:[],update,walkYaw:-.96,forwardYaw:-.96,
      modelHeight:height,frameY:height*.50,centerY:height*.47,footprint:height*.65,headDown:.16,bouncy:.54};
  }
  pets.starDeer = {
    label:'星穗灵鹿',name:'星穗',element:'土',voice:{pitch:1660,type:'sine'},
    egg:{shell:0xf4f0e2,spot:0xb58d55,glow:0xffe6a3},
    hatchLine:'嘘，星穗落到你的手心里了。',
    stageNotes:{baby:'幼崽·初穗，步履轻软。',adult:'成年·凝穗，鹿角间微光摇曳。',ascend:'化形·引星，踏步似有星屑相随。'},
    prepare,build
  };
})();
