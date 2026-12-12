/* 绯月九尾。一尾、三尾、九尾各自带有待机、回眸和展尾动作。 */
(function () {
  'use strict';
  const pets = window.LingPets = window.LingPets || {};
  const stages = {
    baby:   {height: 1.52, forwardYaw: .38, paw: [.144, .068, .18], mouth: [.111, .407, .237]},
    adult:  {height: 1.78, forwardYaw: .8, paw: [.312, .21, .255], mouth: [.384, .962, .251]},
    ascend: {height: 2.08, forwardYaw: .49, paw: [.615, .165, .972], mouth: [.503, 1.062, .735]}
  };
  const assets = new Map(), pending = new Map(), restBoxes = new WeakMap();
  async function prepare(K, stage) {
    if (!Object.hasOwn(stages, stage)) throw new Error('绯月九尾形态未知');
    if (assets.has(stage)) return;
    if (!pending.has(stage)) {
      const loader = window.LingPetGLB;
      const task = loader.loaders(K)
        .then(() => loader.load(K, 'models/feiyue-' + stage + '.glb'))
        .then(asset => assets.set(stage, asset))
        .finally(() => pending.delete(stage));
      pending.set(stage, task);
    }
    await pending.get(stage);
  }

  // 复用设计预览的四盏灯和上下半球光。它们只参加本只狐狸的着色，不改变同场其他灵宠的光照。
  const studio = `
    GeometricContext geometry;
    geometry.position = -vViewPosition;
    geometry.normal = normal;
    geometry.viewDir = normalize(vViewPosition);
    IncidentLight key;
    key.visible = true;
    key.direction = normalize(vec3(-3.,5.16,5.));
    key.color = vec3(1.,.961,.925)*.61;
    RE_Direct(key, geometry, material, reflectedLight);
    key.direction = normalize(vec3(4.,2.16,2.));
    key.color = vec3(1.,.902,.957)*.20;
    RE_Direct(key, geometry, material, reflectedLight);
    key.direction = normalize(vec3(-4.,.16,-3.));
    key.color = vec3(1.,.835,.741)*.41;
    RE_Direct(key, geometry, material, reflectedLight);
    key.direction = normalize(vec3(1.,3.16,-4.));
    key.color = vec3(1.,.808,.839)*1.14;
    RE_Direct(key, geometry, material, reflectedLight);
    vec3 irradiance = PI*.39*mix(vec3(.627,.302,.349),vec3(1.,.91,.929),.5+.5*normal.y);
    RE_IndirectDiffuse(irradiance, geometry, material, reflectedLight);
  `;
  const velvet = `
    float facing=clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    float rim=pow(1.-facing,2.1);
    float bright=smoothstep(.18,.68,diffuseColor.g);
    float sky=smoothstep(-.78,.34,normal.y);
    vec3 incoming = outgoingLight;
    float dye = smoothstep(.166,.512,diffuseColor.g);
    vec3 under=diffuseColor.rgb*(vec3(.29,.215,.23)+.09*sky);
    incoming=mix(incoming,under,.109);
    incoming *= vec3(.982,.944,.987);
    float rimKey=smoothstep(-.87,.49,normal.y+.58*normal.x);
    vec3 bounce = vec3(.95,.738,.684)*pow(1.-facing,3.8)*(.08+.48*rimKey)*(.29+.71*bright);
    vec3 lace = vec3(1.,.89,.86)*rim*rimKey*(.085+.41*bright);
    float low = (1.-smoothstep(-.74,.38,normal.y));
    float warm=smoothstep(.04,.44,diffuseColor.r-diffuseColor.g);
    incoming += low*dye*vec3(.092,.048,.03);
    incoming *= mix(vec3(1.0),vec3(.944,.832,.801),smoothstep(.31,.82,facing)*low*.8);
    incoming += dye*pow(1.-facing,1.22)*vec3(.13,.086,.078);
    float brightRim = pow(1.-facing,3.55)*(.28+.72*rimKey)*(.17+.83*bright);
    vec3 silk = incoming+bounce+lace+brightRim*vec3(.71,.61,.596);
    silk += pow(1.-facing,1.66)*vec3(.14,.08,.105)*max(0.,normal.x)*bright;
    vec3 fiber = vec3(.54,.44,.4) * max(0.,dot(normal,normalize(vec3(.48,.84,-.23))));
    silk+=fiber*pow(1.-facing,1.08)*(.12+.26*dye)*(.54+.46*warm);
    silk=mix(silk,1.-exp(-1.18*silk),.28);
    // 由肩部开始压缩白绒上的亮度峰值，让耳背、头顶在逆光里仍有分层
    vec3 peak=max(silk-vec3(.69,.61,.62),vec3(0.));
    vec3 room=vec3(.313,.347,.366);
    vec3 rich=silk-peak+room*(1.-exp(-peak/room));
    float rear=1.-smoothstep(-.86,.46,viewMatrix[2].z);
    outgoingLight=mix(silk,rich,.34+.61*rear);
  `;
  const ink = `
    outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance
      + .10*(reflectedLight.directSpecular+reflectedLight.indirectSpecular);
  `;
  const silk = `
    float edgeLight=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    float edgeSky=smoothstep(-.7,.55,normal.y);
    outgoingLight += vec3(1.,.75,.65)*edgeLight*edgeSky*(.028+.245*max(normal.y,.0)+.084*abs(normal.x));
  `;
  // 金铃、宝石与九尾金环的暖色反射，无需另取环境贴图。
  const gilding = `
    vec3 r = reflect(-normalize(vViewPosition), normal);
    float band = pow(1.-abs(r.y-.15)*.8, 4.);
    float gleam = pow(max(0.,dot(r,normalize(vec3(-.4,.6,.7)))),22.);
    outgoingLight += diffuseColor.rgb * vec3(1.,.76,.49)*(.21+.55*band+1.6*gleam);
  `;
  function paint(T, src, baby) {
    const m = src.clone(), name = m.name;
    const finish = baby ? (['Ink','Iris','Garnet','Nose'].includes(name) ? ink : velvet)
      : name === 'Silk' ? silk : ['Gold','Ruby','Amber'].includes(name) ? gilding : '';
    if (m.transparent) m.depthWrite = false;
    m.customProgramCacheKey = () => 'feiyue-' + (baby ? 'kit-' : '') + name;
    m.onBeforeCompile = shader => {
      const output = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );';
      // 薄绒正反面使用同一组体积法线，背面不翻转。各页面默认线性输出，局部恢复设计稿的色彩空间。
      if (name === 'Wisp') shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
        T.ShaderChunk.normal_fragment_begin.replace('normal = normal * faceDirection;', ''));
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <lights_fragment_begin>', studio)
        .replace('#include <lights_fragment_maps>', '')
        .replace('#include <lights_fragment_end>', '')
        .replace(output, finish + '\n' + output)
        .replace('#include <encodings_fragment>', 'gl_FragColor = LinearTosRGB(gl_FragColor);');
    };
    return m;
  }

  function partOf(node) {
    for (let n = node; n; n = n.parent) {
      if (/^Tail\d/.test(n.name)) return 'tail';
      if (/^Ear[LR]/.test(n.name)) return 'wing';
      if (n.name === 'Head') return 'head';
    }
    return 'belly';
  }

  function build(K, stage) {
    const asset = assets.get(stage);
    if (!asset) throw new Error('请先加载绯月九尾模型');
    const T = K.THREE, cfg = stages[stage], baby = stage === 'baby';
    const group = (parent, x = 0, y = 0, z = 0) => {
      const o = new T.Group();
      o.position.set(x, y, z);
      parent.add(o);
      return o;
    };
    const g = new T.Group(), body = group(g), scene = asset.scene.clone(true);
    g.userData.modelId = 'feiyue-' + stage;
    body.add(scene);
    const materials = new Map(), shapes = [], pupils = [], blinks = [], sways = [];
    scene.traverse(m => {
      if (!m.isMesh) return;
      const src = m.material, geo = m.geometry;
      if (!materials.has(src)) materials.set(src, paint(T, src, baby));
      m.material = materials.get(src);
      if (m.material.transparent) { m.renderOrder = 2; m.raycast = K.noRay; }
      m.userData.part = partOf(m);
      // 形态键的极值不等于站姿尺寸，按原始顶点确定取景框。
      if (!restBoxes.has(geo)) restBoxes.set(geo, new T.Box3().setFromBufferAttribute(geo.attributes.position));
      m.userData.poseBounds = restBoxes.get(geo);
      const u = m.morphTargetInfluences;
      if (!u) return;
      shapes.push({u, base: u.slice()});
      if (m.morphTargetDictionary.Close !== undefined) blinks.push(u);
      if (src.name === 'Iris') pupils.push(u);
      if (m.morphTargetDictionary.Sway !== undefined) sways.push(u);
    });
    const bounds = K.bounds(scene), center = bounds.getCenter(new T.Vector3());
    const height = cfg.height, scale = height / (bounds.max.y - bounds.min.y);
    scene.scale.setScalar(scale);
    scene.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(scale);
    const skull = scene.getObjectByName('Head');
    const ears = ['EarL','EarR'].map(name => scene.getObjectByName(name));
    const tails = scene.getObjectByName('Root').children.filter(n => /^Tail\d+$/.test(n.name));
    const smile = scene.getObjectByName('Smile');
    const turn = [skull, ...ears, ...tails].map(node => ({node, base: node.quaternion.clone()}));
    // 外部控制与原始动作分离。喂食和接球的挂点跟随真实头部，头顶特效与球拍使用舞台单位。
    const head = group(body), tail = group(body), jaw = group(head);
    head.position.copy(skull.position).multiplyScalar(scale).add(scene.position);
    const eyes = [group(head), group(head)], wings = [-1, 1].map(s => {
      const w = group(body); w.userData.s = s; return w;
    });
    const muzzle = group(skull);
    muzzle.position.fromArray(cfg.mouth).sub(skull.position);
    muzzle.rotation.y = cfg.forwardYaw;
    muzzle.scale.setScalar(1 / scale);
    const mouth = group(muzzle);
    const top = group(body, head.position.x, height + .15, head.position.z);
    const hand = group(body);
    hand.position.fromArray(cfg.paw).multiplyScalar(scale).add(scene.position);

    const mixer = new T.AnimationMixer(scene);
    const actions = Object.fromEntries(asset.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
    const idle = actions.Idle.play();
    let active = idle, previousAct = null, stroking = false, focus = 0;
    function play(next) {
      if (next === active) return;
      active.fadeOut(.16);
      next.reset().fadeIn(.16).play();
      active = next;
    }
    const clamp = T.MathUtils.clamp;
    function update(now, dt, state = {}) {
      const act = state.act, asleep = !!state.sleep;
      if (asleep || (active !== idle && active.time + dt >= active.getClip().duration - .16)) play(idle);
      if (!asleep) {
        if (act && act !== previousAct && ['spin','flap','lunge','cast','cheer'].includes(act)) play(actions.Bloom);
        else if ((act !== previousAct && ['hop','eat','wake','roll'].includes(act)) || (state.pet && !stroking)) play(actions.Gaze);
      }
      previousAct = act;
      stroking = !!state.pet;
      // 混合器会跳过数值没变的轨道，先撤掉上帧互动偏移，静止和切换动作时才不会累积。
      for (const {node, base} of turn) node.quaternion.copy(base);
      for (const {u, base} of shapes) for (let i=0; i<u.length; i++) u[i] = base[i];
      mixer.update(dt * (asleep ? .24 : 1));
      for (const {node, base} of turn) base.copy(node.quaternion);
      for (const {u, base} of shapes) for (let i=0; i<u.length; i++) base[i] = u[i];

      skull.quaternion.multiply(head.quaternion);
      ears.forEach((ear, i) => ear.rotateZ(wings[i].rotation.z * .16 + (asleep ? (i ? -.16 : .16) : 0)));
      if (baby) {
        for (const u of sways) u[0] = clamp(u[0] + tail.rotation.y * .48, -1, 1);
        smile.morphTargetInfluences[0] = Math.max(smile.morphTargetInfluences[0], clamp(jaw.rotation.x * 1.65, 0, 1));
      } else {
        for (const t of tails) {
          t.rotateY(tail.rotation.y * .31);
          t.rotateX(tail.rotation.x * .27);
        }
      }
      const close = asleep ? 1 : clamp((1 - eyes[0].scale.y) / .92, 0, 1);
      for (const u of blinks) u[0] = Math.max(close, u[0]);
      // 幼态头部自然歪斜，先将屏幕坐标转到眼睛局部坐标，再叠加视线。
      focus += ((state.looking && !asleep ? 1 : 0) - focus) * Math.min(1, dt * 8);
      if (focus > .001 && state.look && baby) {
        const {x,y} = state.look, dx = x*.905 + y*.426, dy = y*.905 - x*.426;
        for (const u of pupils) {
          const k = (1 - u[0]) * focus;
          u[1] = (1 - focus)*u[1] + k*clamp(dx * 1.14, -1, 1);
          u[2] = (1 - focus)*u[2] + k*clamp(dy * .93, -.9, .9);
        }
      }
    }

    // 同场的同形态只共享几何与纹理。最后一只离场再释放共享的显存，保留可重建的源数据。
    asset.users = (asset.users || 0) + 1;
    let disposed = false;
    g.userData.dispose = () => {
      if (disposed) return;
      disposed = true;
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      const last = --asset.users === 0;
      const textures = new Set(), geometries = new Set(), owned = new Set(materials.values());
      g.traverse(n => {
        if (!n.isMesh) return;
        const shared = restBoxes.has(n.geometry);
        if (!shared || last) geometries.add(n.geometry);
        for (const m of [].concat(n.material)) {
          if (m === K.outlineMat) continue;
          owned.add(m);
          if ((!shared || last) && m.map) textures.add(m.map);
        }
      });
      textures.forEach(t => t.dispose());
      owned.forEach(m => m.dispose());
      geometries.forEach(geo => geo.dispose());
    };
    update(0, 0);
    return {g, body, head, tail, jaw, eyes, wings, blush: [], mouth, top, hand, update,
      frameY: height*.56, forwardYaw: cfg.forwardYaw, centerY: height*.48, headDown: .16, lookK: baby ? .42 : .53, footprint: height*.62, bouncy: baby ? .94 : stage === 'ascend' ? .46 : .74};
  }
  pets.feiyue = {
    label: '绯月九尾', name: '绒绒', element: '风火', voice: {pitch: 1560, type: 'sine'},
    egg: {shell: 0xffcad4, spot: 0xba2547, glow: 0xffe3bd}, hatchLine: '嘘，先别数尾巴。陪我打一球呀！',
    lines: {
      head: ['怎么，又看入迷了？', '耳朵后面也挠挠。'], belly: ['好痒！这局算你赢。'],
      wing: ['听见了，球在左边！'], tail: ['猜猜我藏了几条尾巴？', '尾巴可不借你当围巾。'],
      pet: ['再摸一会儿，就一会儿……'], eat: ['真甜，给你留一半。'], catch: ['看球呀，看我做什么？']
    },
    stageNotes: {baby: '一尾·绒绒，歪着头，眼睛追着你转。', adult: '三尾·绯铃，金铃轻响，踏花无痕。', ascend: '九尾·倾月，九尾如扇，回眸照月。'},
    prepare, build
  };
})();
