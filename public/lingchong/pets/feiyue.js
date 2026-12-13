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
  function paint(T, src, baby, skinning) {
    const m = src.clone(), name = m.name;
    m.skinning = skinning;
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

  // 单材质节点本身就是网格，多材质节点的网格在下一层。保留原节点名和局部坐标，
  // 这样 GLB 的旋转、形态键仍作用在蒙皮之前，金环和绒毛也能共用一条骨链。
  function bindSkin(T, node, bones, weight, neckWeight) {
    let meshes;
    if (node.isMesh) {
      const mesh = node;
      node = new T.Group();
      node.name = mesh.name;
      node.position.copy(mesh.position);
      mesh.parent.add(node);
      for (const child of mesh.children.slice()) node.add(child);
      meshes = [mesh];
    } else {
      meshes = node.children.filter(m => m.isMesh && m.name.startsWith(node.name + '_'));
    }
    node.add(bones[0]);
    node.updateMatrixWorld(true);
    const skeleton = new T.Skeleton(bones);
    for (const mesh of meshes) {
      const geo = mesh.geometry;
      // 同形态只计算一次权重。每帧只更新关节，不重写顶点。
      if (!geo.attributes.skinWeight) {
        const p = geo.attributes.position, v = new T.Vector3();
        const indices = new Uint8Array(4*p.count), weights = new Float32Array(4*p.count);
        for (let i=0; i<p.count; i++) {
          const x = T.MathUtils.clamp(weight(v.fromBufferAttribute(p,i),i,geo), 0, bones.length-1);
          const torso = neckWeight && x<=1;
          const a = torso ? 0 : Math.min(Math.floor(x), bones.length-2), t = x-a;
          indices[4*i] = a;
          indices[4*i+1] = a+1;
          weights[4*i+1] = t*t*(3-2*t);
          weights[4*i] = 1-weights[4*i+1];
          // 身体的前两根骨骼为髋、胸。只从胸部原有的权重中分出颈部份额。
          if (torso) {
            indices[4*i+2] = 2;
            weights[4*i+2] = weights[4*i+1]*neckWeight(v);
            weights[4*i+1] -= weights[4*i+2];
          }
        }
        geo.setAttribute('skinIndex', new T.BufferAttribute(indices,4));
        geo.setAttribute('skinWeight', new T.BufferAttribute(weights,4));
      }
      const skin = new T.SkinnedMesh(geo, mesh.material);
      skin.name = mesh.name === node.name ? node.name + '_skin' : mesh.name;
      mesh.parent.remove(mesh);
      node.add(skin);
      skin.bind(skeleton, node.matrixWorld);
    }
    return node;
  }

  // 各尾静态模型的半径和三个弯曲中心，坐标相对于该尾根部。
  const paths = {
    baby: [[.43, [-.08,.04,.01],[-.16,.06,.12],[-.22,.05,.24]]],
    adult: [
      [.59,[-.09,-.06,-.05],[-.21,-.15,-.08],[-.34,-.25,-.07]],
      [.63,[-.10,.04,.04],[-.24,.13,.09],[-.40,.20,.11]],
      [.81,[-.03,.15,-.06],[-.07,.36,-.08],[-.16,.55,-.06]]
    ],
    ascend: [
      [.81,[-.13,-.05,.07],[-.32,-.13,.18],[-.51,-.17,.29]],
      [.62,[-.07,.06,-.04],[-.25,.13,-.03],[-.39,.21,.03]],
      [1.08,[.08,.16,-.12],[-.06,.44,-.16],[-.44,.61,-.01]],
      [1.59,[.17,.23,-.17],[.17,.70,-.22],[-.02,1.14,-.18]],
      [2.05,[.23,.20,-.30],[.42,.84,-.35],[.47,1.42,-.16]],
      [2.51,[.31,.17,-.38],[.81,.70,-.63],[1.19,1.34,-.55]],
      [2.35,[.35,.13,-.29],[.96,.48,-.41],[1.38,1.06,-.20]],
      [2.15,[.35,.12,-.23],[.98,.28,-.27],[1.45,.67,-.09]],
      [2.12,[.40,-.03,-.10],[1,.01,.03],[1.39,.37,.68]]
    ]
  };
  function bindTail(T, root, path, i) {
    const [length,...centers] = path, bones = [new T.Bone()];
    const prev = new T.Vector3();
    for (const center of centers) {
      const joint = new T.Bone();
      joint.position.fromArray(center).sub(prev);
      prev.fromArray(center);
      bones[bones.length-1].add(joint);
      bones.push(joint);
    }
    const node = bindSkin(T, root.getObjectByName('Tail'+(i+1)), bones, p => p.length()*4/length-.55);
    return {node, joints:bones.slice(1)};
  }

  // 对应三份原始 GLB 的连续网格区间（测试锁定摘要）。顺序为近、远前腿和近、远后腿。
  // 坐卧模型只有露在外面的两只完整前爪，从本形态复制腿部的三角面和贴图坐标补齐后腿。
  const gait = {
    baby: {rise:.064, stride:.068, lift:.048, yaw:.48, lean:.34, pitch:.19, ranges:[[4352,8976],[8976,13600]]},
    adult: {rise:0, stride:.18, lift:.124, yaw:1.26, lean:.49, pitch:.39,
      ranges:[[11082,14284],[8190,11082],[5202,8190],[2352,5202]]},
    ascend: {rise:.45, stride:.32, lift:.21, yaw:1.13, lean:.52, pitch:.16, ranges:[[13126,17596],[17596,21932]]}
  };
  const legsByGeometry = new WeakMap();
  function standingPose(T, geo, stage) {
    if (legsByGeometry.has(geo)) return legsByGeometry.get(geo);
    const cfg = gait[stage], ranges = cfg.ranges.slice();
    const n = geo.attributes.position.count;
    if (ranges.length === 2) {
      const start = ranges[0][0], end = ranges[1][1], offset = n-start;
      for (const [name,attr] of Object.entries(geo.attributes)) {
        const k = attr.itemSize, buffer = new attr.array.constructor((n+end-start)*k);
        buffer.set(attr.array);
        buffer.set(attr.array.subarray(start*k,end*k),n*k);
        geo.setAttribute(name,new T.BufferAttribute(buffer,k,attr.normalized));
      }
      const faces = Array.from(geo.index.array);
      for (let i=0; i<geo.index.count; i+=3) {
        const a = geo.index.getX(i);
        if (a>=start && a<end) faces.push(a+offset,geo.index.getX(i+1)+offset,geo.index.getX(i+2)+offset);
      }
      geo.setIndex(faces);
      ranges.push(...cfg.ranges.map(([a,b])=>[a+offset,b+offset]));
    }
    const p = geo.attributes.position, stand = p.clone(), normal = geo.attributes.normal.clone(), v = new T.Vector3();
    const legWeights = new Float32Array(p.count);
    ranges.forEach(([start,end],leg) => {
      const rear = leg>=2, near = leg%2===0;
      const raised = stage==='adult' && leg===0;
      if (stage === 'ascend' || raised) {
        // 将交叉的长袖形前腿按原模型的截面展开。旋转每个截面，保留腿的粗细和爪尖。
        const count = raised ? 43 : near ? 65 : 59, width = raised ? 34 : near ? 42 : 44;
        const centers = Array.from({length:count},(_,r)=>{
          const c = new T.Vector3();
          for(let j=0;j<width;j++) c.add(v.fromBufferAttribute(p,start+r*width+j));
          return c.divideScalar(width);
        });
        const x = raised ? .10 : rear ? (near ? -.66 : -.52) : (near ? .16 : .44);
        const z = raised ? .16 : rear ? (near ? .16 : -.19) : (near ? .46 : .17);
        const down = new T.Vector3(0,-1,0), rot = new T.Quaternion(), target = new T.Vector3();
        const toe = centers[count-1], base = raised ? .54 : rear ? .46 : .67;
        for(let r=0;r<count;r++){
          const f = r/(count-1), bend = Math.sin(f*Math.PI*2)*(raised ? -.022 : rear ? .092 : -.052);
          target.set(x+bend+.045*f,base+((raised ? .057 : .145)-cfg.rise-base)*f,z+.028*f);
          v.subVectors(centers[Math.min(r+1,count-1)],centers[Math.max(0,r-1)]).normalize();
          rot.setFromUnitVectors(v,down);
          for(let j=0;j<width;j++){
            const i = start+r*width+j;
            v.fromBufferAttribute(p,i).sub(centers[r]).applyQuaternion(rot).add(target);
            stand.setXYZ(i,v.x,v.y,v.z);
            v.fromBufferAttribute(normal,i).applyQuaternion(rot);
            normal.setXYZ(i,v.x,v.y,v.z);
            legWeights[i] = 2+leg*3+Math.min(2,f*2.35);
          }
        }
        for(let i=start+count*width;i<end;i++){
          rot.setFromAxisAngle(new T.Vector3(0,0,1),raised ? .74 : near ? .62 : .1);
          v.fromBufferAttribute(p,i).sub(toe).applyQuaternion(rot).add(target);
          stand.setXYZ(i,v.x,v.y,v.z);
          v.fromBufferAttribute(normal,i).applyQuaternion(rot);
          normal.setXYZ(i,v.x,v.y,v.z);
          legWeights[i] = 4+leg*3;
        }
      } else {
        for(let i=start;i<end;i++){
          v.fromBufferAttribute(p,i);
          const f = stage==='baby' ? (.23-v.y)/.18 : (.49-v.y)/.39;
          const w = T.MathUtils.clamp(f,0,1);
          legWeights[i] = 2+leg*3+Math.min(2,w*2.25);
          if(stage==='baby'){
            if(rear) { v.x-=.085; v.y-=.045; v.z-=.18; }
            v.y -= w*(cfg.rise-(rear ? .045 : 0));
          } else if(rear) v.x += (near ? .115 : -.045)*w;
          stand.setXYZ(i,v.x,v.y,v.z);
        }
      }
      // 踏地的最低点统一对齐，休息时补足的后腿收在体内。
      let ground = Infinity;
      for(let i=start;i<end;i++) ground=Math.min(ground,stand.getY(i));
      for(let i=start;i<end;i++){
        stand.setY(i,stand.getY(i)-(.001+cfg.rise+ground)*(legWeights[i]-2-leg*3)/2);
        if(i>=n) {
          if(stage==='baby') p.setXYZ(i,0,.12,0);
          else p.setXYZ(i,-.53,.32,0);
        }
      }
    });
    if(stage==='ascend'){
      // 起身时把原本趴在地上的后腿长毛收回髋部。
      for(let i=3640;i<13126;i++){
        v.fromBufferAttribute(p,i);
        stand.setXYZ(i,-.57+(v.x+.57)*.7,.32+(v.y-.32)*.76,v.z*.55);
      }
      for(let i=21932;i<22796;i++){
        v.fromBufferAttribute(p,i);
        stand.setXYZ(i,.16+(v.x-.12)*.65,v.y+.035,.45+(v.z-.5)*.8);
        legWeights[i] = 2+T.MathUtils.clamp((.59-v.y)*2,0,1);
      }
    }
    stand.name = 'Stand';
    geo.morphAttributes.position = [stand];
    geo.morphAttributes.normal = [normal];
    geo.morphTargetsRelative = false;
    legsByGeometry.set(geo,legWeights);
    return legWeights;
  }

  // 站姿中每只爪子的腕部坐标（以地面为零）和从原姿势转到掌垫朝下、趾尖朝前的四元数。
  // 只驱动已有的 Paw 关节，不改原网格、形态键和蒙皮权重。
  const pawPoses = {
    baby: [
      [[.032,.024,.159],[0,0,0,1]],
      [[.119,.024,.151],[0,0,0,1]]
    ],
    adult: [
      [[.145,.0463,.188],[.41466,-.37045,.33199,.76198]],
      [[.19953,.02059,.00263],[.01025,.10473,-.02321,.99418]],
      [[-.38493,.02845,.08478],[.01869,.46158,-.01849,.88671]],
      [[-.31654,.01877,-.17043],[.01144,-.01504,-.03753,.99912]]
    ],
    ascend: [
      [[.205,.12729,.488],[-.23936,-.00218,.10942,.96474]],
      [[.485,.06493,.198],[.02504,.78698,-.04551,.61479]]
    ]
  };
  const pawCache = new WeakMap();
  function pawContacts(T, stage, geo, torso, legs, forward) {
    if (pawCache.has(geo)) return pawCache.get(geo);
    const {skinIndex,skinWeight} = geo.attributes, standing = geo.morphAttributes.position[0];
    const v = new T.Vector3(), poses = pawPoses[stage], baby = stage==='baby';
    const lateral = new T.Vector3(forward.z,0,-forward.x);
    const normals = Array.from({length:33},(_,k)=>{
      const angle = (k-8)/40;
      return new T.Vector3(Math.sin(angle)*forward.x,-Math.cos(angle),Math.sin(angle)*forward.z);
    });
    const contacts = legs.map((leg,i)=>{
      const [xyz,q] = poses[i%poses.length], wrist = new T.Vector3().fromArray(xyz);
      if (i>=2 && baby) { wrist.x-=.085; wrist.z-=.18; }
      if (i>=2 && stage==='ascend') { wrist.x-=i===2 ? .82 : .96; wrist.z-=i===2 ? .30 : .36; }
      wrist.y -= gait[stage].rise;
      const flat = new T.Quaternion().fromArray(q).normalize(), bone = torso.indexOf(leg[2]);
      if(!baby) flat.premultiply(new T.Quaternion().setFromAxisAngle(lateral,-.022));
      const ranges = gait[stage].ranges, [first,last] = ranges[i%poses.length];
      const start = i<poses.length ? first : standing.count-(ranges[1][1]-first);
      const end = start+last-first, pad = end-(baby ? 1802 : 1740);
      // 幼崽坐姿的绒掌原本收在腿后。起身时让这部分跟着同侧脚腕，避免露出两排脚趾。
      const tuck = i%2 ? new T.Vector3(-.021,.001,.072) : new T.Vector3(.068,.001,.052);
      // 预先量出脚掌从抬趾到蹬地各角度所需的腕高。每帧只插值，不扫描网格。
      const heights = new Float32Array(33);
      for (let j=start;j<end;j++) {
        if (skinIndex.getX(j)+Math.round(skinWeight.getY(j))!==bone) continue;
        v.fromBufferAttribute(standing,j).sub(wrist);
        if(baby && j>=pad) v.add(tuck);
        v.applyQuaternion(flat);
        for(let k=0;k<heights.length;k++) heights[k]=Math.max(heights[k],v.dot(normals[k]));
      }
      const rest = wrist.clone(), ankle = new T.Quaternion();
      if(stage==='ascend' || (stage==='adult' && i===0)){
        const width=stage==='adult'?34:i%2?44:42;
        const axis = new T.Vector3();
        rest.set(0,0,0);
        for(let j=pad-width;j<pad;j++){
          rest.add(v.fromBufferAttribute(geo.attributes.position,j));
          axis.add(v.fromBufferAttribute(standing,j-6*width));
        }
        rest.divideScalar(width);
        // 站起前交叉的腿仍有侧向弯曲，承重时把腕部轴线转到掌心正上方。
        axis.divideScalar(width).sub(wrist).normalize();
        ankle.setFromUnitVectors(axis,new T.Vector3(0,1,0));
      }
      const joint = new T.Vector3();
      if (!baby) {
        for(let j=pad;j<pad+528;j++) joint.add(v.fromBufferAttribute(standing,j));
        joint.divideScalar(528).sub(wrist);
      }
      return {wrist,rest,flat,heights,bone,tuck,joint,ankle,from:baby?pad:start,to:baby?end:pad};
    });
    // 把左右腕点排在同一横线上，让同侧前后爪沿同一条轨迹迈步。
    contacts.forEach((c,i)=>{
      const depth = contacts[i^1].wrist.dot(forward)-c.wrist.dot(forward);
      const side = contacts[i^2].wrist.dot(lateral)-c.wrist.dot(lateral);
      c.offset = forward.clone().multiplyScalar(depth*.5).addScaledVector(lateral,side*.5);
    });
    pawCache.set(geo,contacts);
    return contacts;
  }

  // 原来的脚掌关节也带着一截小腿。让小腿跟着腕点平移，抵消脚掌转动造成的扭折。
  // 仅在绘制时修正已有的关节矩阵，不改模型、绑定和材质外观。
  function stabilizeAnkles(T, material, contacts) {
    const corrections = contacts.map(()=>new T.Matrix4());
    const key = material.customProgramCacheKey()+'-ankles-'+contacts[0].from;
    material.customProgramCacheKey = () => key;
    const paintShader = material.onBeforeCompile;
    material.onBeforeCompile = shader => {
      paintShader(shader);
      shader.uniforms.ankleCorrection = {value:corrections};
      const shins = contacts.map(({from,to,bone},i)=>`
        if (gl_VertexID >= ${from} && gl_VertexID < ${to}) {
          if (skinIndex.x == ${bone}.0) boneMatX *= ankleCorrection[${i}];
          if (skinIndex.y == ${bone}.0) boneMatY *= ankleCorrection[${i}];
        }`).join('');
      shader.vertexShader = 'uniform mat4 ankleCorrection[4];\n'+shader.vertexShader.replace(
        '#include <skinbase_vertex>', '#include <skinbase_vertex>\n#if __VERSION__ >= 300\n'+shins+'\n#endif\n');
    };
    return corrections;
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
    const skull = scene.getObjectByName('Head'), neck = skull.position.y;
    const hips = new T.Bone(), chest = new T.Bone(), cervical = new T.Bone(), torso = [hips,chest,cervical];
    hips.add(chest);
    chest.add(cervical);
    const step = gait[stage], forward = new T.Vector3(Math.sin(step.yaw),0,Math.cos(step.yaw));
    const lateral = new T.Vector3(forward.z,0,-forward.x);
    const neckBase = skull.position.clone().addScaledVector(forward,-.12*neck);
    neckBase.y = .52*neck;
    const baseDepth = neckBase.dot(forward);
    const original = scene.getObjectByName('Root');
    const mainGeo = original.isMesh ? original.geometry : original.children.find(m=>m.material?.name===(baby?'Ruff':'Silk')).geometry;
    const legWeights = standingPose(T, mainGeo, stage);
    const legs = Array.from({length:4},(_,i)=>{
      const bones = ['Shoulder','Knee','Paw'].map(name=>{
        const bone = new T.Bone();
        bone.name = name+i;
        hips.add(bone);
        torso.push(bone);
        return bone;
      });
      return bones;
    });
    const paw = legs[0][2];
    const root = bindSkin(T, original, torso, (p,i,geo) => {
      if (geo===mainGeo && legWeights[i]) return 1+legWeights[i];
      // 三尾的项圈、金铃作为整体随颈部转动，避免拉扁。
      if (stage==='adult' && geo!==mainGeo) return 2;
      return T.MathUtils.clamp((p.y/neck-.26)/.53,0,1);
    }, p => T.MathUtils.smoothstep(p.y/neck,.52,.9)
      * T.MathUtils.smoothstep((p.dot(forward)-baseDepth)/neck,-.45,-.15));
    cervical.add(skull);
    const chains = paths[stage].map((path,i) => bindTail(T,root,path,i));
    const materials = new Map(), shapes = [], pupils = [], blinks = [], sways = [];
    let stand, legMaterial;
    scene.traverse(m => {
      if (!m.isMesh) return;
      const src = m.material, geo = m.geometry;
      const key = src.uuid + (m.isSkinnedMesh ? '-skin' : '') + (geo===mainGeo ? '-legs' : '');
      if (!materials.has(key)) materials.set(key, paint(T, src, baby, !!m.isSkinnedMesh));
      m.material = materials.get(key);
      if (geo===mainGeo) {
        legMaterial = m.material;
        m.material.morphTargets = true;
        m.material.morphNormals = true;
        stand = m.morphTargetInfluences;
      }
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
    const ears = ['EarL','EarR'].map(name => scene.getObjectByName(name));
    const tails = chains.map(c => c.node);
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
    const hand = group(paw);
    hand.position.fromArray(cfg.paw);
    hand.scale.setScalar(1/scale);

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
    // 静态造型的歪头已经烘进网格。用两眼的真实连线求出原来的偏航和侧倾，
    // 走路时以行进方向为准，绕水平的双眼轴轻轻点头。
    const across = skull.getObjectByName('EyeR').position.clone()
      .sub(skull.getObjectByName('EyeL').position).normalize();
    const roll = Math.asin(across.y);
    const inverseFace = new T.Quaternion().setFromEuler(new T.Euler(0,Math.atan2(-across.z,across.x),roll,'YXZ')).invert();
    const heading = new T.Euler(0,step.yaw,0,'YXZ');
    const level = new T.Quaternion(), counter = new T.Quaternion();
    const bases = tails.map(t=>t.position.clone());
    const reaching = new T.Vector3().fromArray(cfg.paw);
    const standingPaw = stage==='ascend' ? new T.Vector3(.205,.125-step.rise,.49)
      : stage==='adult' ? new T.Vector3(.142,.068,.215) : reaching.clone().setY(.004);
    let time = 0, alert = 1, excitement = 0, stride = 0, walking = 0, spring = 0, feeding = 0;
    let headBlend = 0, speed = 0, walkTime = 0;
    const tau = 2*Math.PI;
    const contacts = pawContacts(T,stage,mainGeo,torso,legs,forward);
    const corrections = stabilizeAnkles(T,legMaterial,contacts);
    const pivot = new T.Vector3(), rotated = new T.Vector3(), flex = new T.Quaternion(), align = new T.Quaternion();
    function rollPaw(foot,i,f,swingTime,motion) {
      const {wrist,rest,flat,heights,offset} = contacts[i];
      pivot.lerpVectors(rest,wrist,stand[0]);
      // 支撑中段放平掌垫，末段绕趾尖蹬地。离地收爪，前伸时抬趾，再柔和落掌。
      const smooth = T.MathUtils.smoothstep;
      const angle = motion*(f<swingTime
        ? .35+.18*smooth(f/swingTime,0,.24)-.65*smooth(f/swingTime,.24,.87)
        : -.12+.12*smooth(f,swingTime,swingTime+.085)+.35*smooth(f,.82,1));
      const t=8+angle*40, k=Math.floor(t);
      const h=heights[k]+(heights[k+1]-heights[k])*(t-k);
      foot.quaternion.identity().slerp(flat,motion).premultiply(flex.setFromAxisAngle(lateral,angle));
      // 原关节与身体共用原点，旋转时把支点移到腕部，并补偿掌底滚动的前后位移。
      rotated.copy(pivot).applyQuaternion(foot.quaternion);
      foot.position.add(pivot).sub(rotated).addScaledVector(forward,angle*(heights[8]+h)*.5);
      foot.position.addScaledVector(offset,motion);
      foot.position.y += (bounds.min.y-step.rise-wrist.y+h)*motion + step.lift*.20*motion*(1-motion);
      if(baby){
        corrections[i].identity().setPosition(rotated.copy(contacts[i].tuck).multiplyScalar(stand[0]));
      } else {
        align.identity().slerp(contacts[i].ankle,motion);
        flex.copy(foot.quaternion).invert().multiply(align);
        rotated.copy(pivot).applyQuaternion(flex).negate().add(pivot).addScaledVector(contacts[i].joint,motion);
        corrections[i].makeRotationFromQuaternion(flex).setPosition(rotated);
      }
    }
    function moveLegs(dt,state,asleep) {
      const target = asleep ? 0 : (state.walkSpeed || 0);
      const attack = state.act==='lunge' || state.act==='cast';
      const air = clamp((state.hop || 0)*3 + (state.held ? .7 : 0),0,1);
      const change = 1-Math.exp(-dt*13);
      // 起步先移重心，停步先收爪、再落座。连续转向时不重置步相。
      if (target>0) {
        speed += (target-speed)*(walking<.001 ? 1 : change);
        walkTime += dt;
      } else if (walking<.001) walkTime = 0;
      walking += ((target>0 ? 1 : 0)-walking)*(1-Math.exp(-dt*(target>0 ? 9 : 8)));
      headBlend = T.MathUtils.smoothstep(walking,0,.98);
      spring += (air-spring)*change;
      feeding += ((state.act==='eat' ? 1 : 0)-feeding)*change;
      const up = Math.max(T.MathUtils.smoothstep(walking,0,1),spring*.85);
      stand[0] = up;
      const trot = T.MathUtils.smoothstep(speed,.78,1.3);
      const swingTime = .395+.105*trot;
      const distancePerSecond = speed*height/scale;
      // 慢走的支撑时间更长。步频略有变化时一并调整步幅，支撑脚仍与地面同速。
      const rhythm = 1+(.05*Math.sin(walkTime*2.7)+.025*Math.sin(walkTime*4.9))*(1-trot);
      const pace = clamp(distancePerSecond/(4*step.stride),1.02,2.95)*rhythm;
      const span = Math.min(step.stride*1.42,distancePerSecond*(1-swingTime)/(2*pace));
      stride = (stride+dt*pace*walking)%1;
      const phase = stride*tau, motion = T.MathUtils.smoothstep(walking,.08,.91);
      const sway = motion*Math.sin(phase+.85);
      const shift = step.lift*(.21-.09*trot)*sway;
      const rise = step.rise*up - step.lift*(.10+.08*trot)*motion*Math.cos(2*phase+.54);
      hips.position.copy(lateral).multiplyScalar(shift);
      hips.position.y = rise;
      chest.position.y += step.lift*(.09*motion*Math.sin(2*phase-.7)-.64*feeding);
      chest.rotation.y = -.083*motion*Math.sin(phase-.48);
      chest.rotation.z += .036*sway*forward.z;
      chest.rotation.x = -.036*sway*forward.x;
      skull.rotateX(.20*feeding);
      // 以肩为支点伸颈，头部俯角独立控制，避免脖子竖直而只低下鼻尖。
      cervical.quaternion.setFromAxisAngle(lateral,step.lean*headBlend);
      cervical.position.copy(neckBase).applyQuaternion(cervical.quaternion).negate().add(neckBase);
      // 偶尔侧眼听声，耳朵先动，目光随后回正。追球时始终看前方。
      const beat = walkTime%9.4;
      const listen = beat%4.7;
      const glance = motion*(1-trot)*(beat<4.7 ? 1 : -1)
        * T.MathUtils.smoothstep(listen,2.12,2.63)*(1-T.MathUtils.smoothstep(listen,2.86,3.54));
      heading.y = step.yaw+.19*glance;
      heading.x = step.pitch + .024*Math.sin(2*phase-.97) + .007*Math.sin(phase+.35);
      hand.position.lerpVectors(reaching,standingPaw,up);
      legs.forEach(([shoulder,knee,foot],i)=>{
        const rear = i>=2;
        // 慢走时同侧后爪先起，前爪跟上；追球时渐变为对角小跑。
        const f = (stride+(i%2)*.5+(rear ? .235+.245*trot : 0))%1;
        const u = Math.min(1,f/swingTime);
        const swing = Math.sin(Math.PI*u)**2;
        // 抬爪和落地两端与支撑期速度连续，落爪前逐渐放缓。
        const reach = f<swingTime ? 2*u-1-Math.sin(tau*u)/(Math.PI*(1-swingTime))
          : 1-2*(f-swingTime)/(1-swingTime);
        const tuck = spring*(rear ? -.74 : attack ? 1.15 : -.38);
        const distance = span*reach*motion+step.stride*tuck;
        const lift = step.lift*(swing*motion*((rear ? .69 : .82)+.18*trot+.13*Math.cos(Math.PI*u))+spring*(rear ? .82 : .64));
        shoulder.position.copy(forward).multiplyScalar(distance*.17);
        shoulder.position.y = lift*.16+(rear ? 0 : chest.position.y*.5);
        knee.position.copy(forward).multiplyScalar(distance*.48+(rear ? 1 : -1)*lift*(.54+.23*Math.cos(Math.PI*u)));
        knee.position.addScaledVector(contacts[i].offset,.56*motion);
        knee.position.y = lift*(rear ? .58 : .7);
        foot.position.copy(forward).multiplyScalar(distance);
        foot.position.addScaledVector(lateral,-shift+(i%2 ? 1 : -1)*lift*.14*swing);
        foot.position.y = lift + step.rise*up-rise;
        rollPaw(foot,i,f,swingTime,motion);
        if(i===0) {
          const wave = step.lift*(.15*Math.sin(time*2.35-.9)+.49*excitement+.32*feeding)*(1-up)*alert;
          foot.position.y += stage==='adult' ? wave : Math.max(0,wave);
          knee.position.y += .5*wave;
        }
      });
      tails.forEach((t,i)=>{
        t.position.copy(bases[i]);
        t.position.y += rise*(stage==='ascend' ? .61 : 1);
        // 站起后将扇面转到身后，侧向走时避免整片尾巴挡住头和脚。
        const trail = baby ? -1.38 : stage==='ascend' ? .98+.44*Math.max(0,i-6) : 0;
        t.rotateY(up*trail + motion*(.075*Math.sin(phase-1.1-.18*i)+.055*Math.sin(time*1.7-.41*i)));
      });
    }
    function animateRig(dt, asleep, state) {
      const follow = 1-Math.exp(-dt*6);
      alert += ((asleep ? 0 : 1)-alert)*follow;
      excitement += ((asleep ? 0 : active === actions.Bloom ? 1 : state.pet ? .65 : 0)-excitement)*follow;
      time += dt*(.42+.58*alert+.32*excitement);
      const breath = Math.sin(time*2.35);
      chest.position.y = neck*(.022*breath-.05*(1-alert)-.07*(state.hop || 0));
      chest.rotation.z = .022*alert*Math.sin(time*1.72);
      moveLegs(dt,state,asleep);
      skull.rotateY(.115*alert*Math.sin(time*1.36));
      skull.rotateX(.042*alert*Math.sin(time*2.35-.7));
      if (headBlend > 0) {
        // 抵消胸部摆动，停步时平滑交还给原有的回眸、进食和待机动作。
        counter.copy(chest.quaternion).multiply(cervical.quaternion).invert();
        level.setFromEuler(heading).multiply(inverseFace).premultiply(counter);
        skull.quaternion.slerp(level,headBlend);
      }
      ears.forEach((ear,i) => {
        const beat = (time + (i ? 1.53 : 0)) % 4.7;
        const flick = beat < .38 ? Math.sin(beat*16.5)*Math.sin(beat*8.25) : 0;
        const cue = walkTime%4.7;
        const turn = (walkTime%9.4<4.7 ? i===1 : i===0) && cue>1.91 && cue<2.49
          ? Math.sin((cue-1.91)*Math.PI/.58)**2*headBlend : 0;
        ear.rotateZ((i ? -1 : 1)*alert*(.20*flick+.052*Math.sin(time*3.1+i)+.17*turn));
      });
      chains.forEach(({joints},i) => {
        const phase = time*(2.15+.09*Math.sin(i*2)) - i*.79;
        const low = i === 0 || i === 8;
        const strength = (.12+.88*alert+.65*excitement)*(baby ? 1.15 : 1);
        joints.forEach((joint,j) => {
          const wave = phase - j*.88;
          const bend = strength*(.062+.035*j);
          // 贴地的尾巴向两侧扫，较高的尾巴在扇面内外错峰弯曲。
          joint.rotation.set(
            baby ? -bend*.34*(1+Math.cos(wave)) : bend*(low ? .18 : .86)*Math.cos(wave*.93),
            bend*(low ? 1.45 : .67)*Math.sin(wave+.64),
            baby ? 0 : bend*(low ? (i === 0 ? -.38 : .38)*(1+Math.sin(wave)) : Math.sin(wave))
          );
        });
      });
    }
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
      if (baby) root.scale.setScalar(1); // 幼崽原有的全身呼吸改由胸部骨骼承担。
      for (const {node, base} of turn) base.copy(node.quaternion);
      for (const {u, base} of shapes) for (let i=0; i<u.length; i++) base[i] = u[i];

      // 在展尾片段的局部角度上限位。行走转向超过 90° 后再改欧拉角会让长尾翻到身前。
      if (tails[8]) tails[8].rotation.z = Math.max(-.043, tails[8].rotation.z);
      skull.quaternion.multiply(head.quaternion);
      animateRig(dt, asleep, state);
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
      // 只对仍然保留的幼态歪头角度补偿视线。
      focus += ((state.looking && !asleep ? 1 : 0) - focus) * Math.min(1, dt * 8);
      if (focus > .001 && state.look && baby) {
        const angle = roll*(1-headBlend), c = Math.cos(angle), s = Math.sin(angle);
        const {x,y} = state.look, dx = x*c + y*s, dy = y*c - x*s;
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
      const skeletons = new Set(), textures = new Set(), geometries = new Set(), owned = new Set(materials.values());
      g.traverse(n => {
        if (!n.isMesh) return;
        if (n.skeleton) skeletons.add(n.skeleton);
        const shared = restBoxes.has(n.geometry);
        if (!shared || last) geometries.add(n.geometry);
        for (const m of [].concat(n.material)) {
          if (m === K.outlineMat) continue;
          owned.add(m);
          if ((!shared || last) && m.map) textures.add(m.map);
        }
      });
      skeletons.forEach(s => s.dispose());
      textures.forEach(t => t.dispose());
      owned.forEach(m => m.dispose());
      geometries.forEach(geo => geo.dispose());
    };
    update(0, 0);
    return {g, body, head, tail, jaw, eyes, wings, blush: [], mouth, top, hand, update, localBreathing: true, walkYaw:step.yaw, modelHeight:height,
      walkCenter: stage==='ascend' ? .39 : 0, deskMargin: baby ? 1.12 : stage==='ascend' ? 1.08 : 1,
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
