/* 密探灵鸭 — a chubby white spirit duck with a little pair of sunglasses, given by the club owner. See pets/CONTRACT.md for what build() must return. */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  /* four main colours: white plumage, butter yellow (duckling fluff / cream belly), orange bill and feet, navy shades */
  const C = { body: 0xfffaf0, belly: 0xfff6e0, fluff: 0xffe08a, bill: 0xf59a35, spy: 0x2a3148, glow: 0xc7beff };

  function eyesOn(K, head, pos, size) {
    const { THREE, basic, INK } = K, eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(); e.position.set(pos[0] * s, pos[1], pos[2]); e.rotation.y = 0.36 * s;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075 * size, 16, 12), basic(INK)); ball.scale.set(1, 1.18, 0.55); e.add(ball);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.024 * size, 10, 8), basic(0xffffff)); hl.position.set(0.022 * size, 0.035 * size, 0.04 * size); e.add(hl);
      const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.011 * size, 8, 6), basic(0xffffff)); hl2.position.set(-0.02 * size, -0.03 * size, 0.04 * size); e.add(hl2);
      head.add(e); eyes.push(e);
    }
    return eyes;
  }
  function blushOn(K, head, pos, r) {
    const { THREE, basic } = K, out = [];
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), basic(0xff9a8a, { transparent: true, opacity: 0.5 }));
      b.scale.set(1, 0.55, 0.3); b.position.set(pos[0] * s, pos[1], pos[2]); b.rotation.y = 0.7 * s; head.add(b); out.push(b);
    }
    return out;
  }
  /* boat-shaped duck body: an egg lying along z, chest round at the front, rear tapering and rising toward the tail */
  function duckBodyGeo(THREE, rx, ry, rz, rise, taper) {
    const geo = new THREE.SphereGeometry(1, 32, 22), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = Math.max(0, -z);
      p.setXYZ(i, x * (1 - taper * t) * rx, (y * (1 - taper * 0.7 * t) + rise * t * t) * ry, z * rz);
    }
    geo.computeVertexNormals(); return geo;
  }
  /* spoon-shaped bill: flat, wider at the tip, tip curving slightly up; centred on its own origin */
  function billGeo(THREE, w, h, l, flare, up) {
    const geo = new THREE.SphereGeometry(1, 24, 12), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), f = Math.max(0, z);
      p.setXYZ(i, p.getX(i) * w * (1 + flare * z), p.getY(i) * h * (1 - 0.2 * f) + up * f * f, z * l);
    }
    geo.computeVertexNormals(); return geo;
  }
  function billOn(K, head, pos, k) {
    const { THREE, part, shade } = K;
    const bill = new THREE.Group(); bill.position.set(pos[0], pos[1], pos[2]); head.add(bill);
    const upper = part(billGeo(THREE, k.w, k.h, k.l, k.flare, k.h * 0.7), C.bill, { part: 'head', ow: 1.08 }); upper.position.set(0, 0, k.l * 0.8); bill.add(upper);
    const jaw = new THREE.Group(); jaw.position.set(0, -k.h * 0.4, 0); bill.add(jaw);
    const lower = part(billGeo(THREE, k.w * 0.86, k.h * 0.6, k.l * 0.88, k.flare * 0.8, k.h * 0.25), shade(C.bill, 0.84), { part: 'head', ow: 1.1 }); lower.position.set(0, -k.h * 0.55, k.l * 0.7); jaw.add(lower);
    const mouth = new THREE.Object3D(); mouth.position.set(pos[0], pos[1] - k.h * 0.4, pos[2] + k.l * 1.9); head.add(mouth);
    return { jaw, mouth };
  }
  /* wide flat webbed paddle: three toes joined by triangular webbing, lying flat, toes toward +z */
  function footGeo(THREE) {
    const s = new THREE.Shape();
    s.moveTo(-0.04, 0); s.lineTo(-0.15, 0.22);
    s.quadraticCurveTo(-0.13, 0.27, -0.09, 0.235);
    s.quadraticCurveTo(-0.05, 0.215, 0, 0.27);
    s.quadraticCurveTo(0.05, 0.215, 0.09, 0.235);
    s.quadraticCurveTo(0.13, 0.27, 0.15, 0.22);
    s.lineTo(0.04, 0); s.quadraticCurveTo(0, -0.035, -0.04, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.016, bevelSegments: 2, curveSegments: 6 });
    geo.rotateX(Math.PI / 2); geo.center(); return geo;
  }
  function feetOn(K, body, o) {
    const { THREE, part } = K, geo = footGeo(THREE);
    for (const s of [-1, 1]) {
      const ft = part(geo, C.bill, { ow: 1.08, part: 'belly' }); ft.scale.setScalar(o.k);
      if (o.tuck) { ft.position.set(o.x * s, o.tuck, o.z); ft.rotation.set(-1.2, 0.15 * s, 0); body.add(ft); continue; }
      ft.position.set(o.x * s, 0.03 * o.k, o.z); ft.rotation.y = 0.22 * s; body.add(ft);
      if (o.leg) { const lg = part(new THREE.CylinderGeometry(0.05 * o.k, 0.055 * o.k, o.leg, 10), C.bill, { ow: 1.15, part: 'belly' }); lg.position.set(o.x * s, o.leg / 2 + 0.03, o.z - 0.07 * o.k); body.add(lg); }
    }
  }
  /* sunglasses: two rounded navy lenses and a bridge; `worn` ones are see-through so the eyes still show */
  function shadesOn(K, parent, o) {
    const { THREE, part, basic } = K;
    const g = new THREE.Group(); g.position.set(0, o.y, o.z); g.rotation.x = o.tilt || 0; parent.add(g);
    const lensGeo = new THREE.CylinderGeometry(o.r, o.r, 0.03, 22); lensGeo.rotateX(Math.PI / 2);
    const lensMat = o.worn ? { transparent: true, opacity: 0.72 } : null;
    const glints = [], dz = -o.gap * o.gap / (2 * o.R);
    for (const s of [-1, 1]) {
      const lens = part(lensGeo, C.spy, { part: 'head', ow: 1.12, mat: lensMat }); lens.scale.set(o.worn ? 1.3 : 1.2, o.worn ? 0.82 : 0.85, 1);
      lens.position.set(o.gap * s, 0, dz); lens.rotation.y = 0.36 * s; g.add(lens);
      if (o.rim) { const rim = new THREE.Mesh(new THREE.TorusGeometry(o.r, 0.012, 6, 28), basic(o.rim)); rim.scale.copy(lens.scale); rim.position.copy(lens.position); rim.rotation.y = lens.rotation.y; g.add(rim); }
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(o.r * 0.28, o.r * 0.95), basic(0xffffff, { transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      gl.position.set(o.gap * s - 0.3 * o.r, 0.12 * o.r, dz + 0.022); gl.rotation.set(0, 0.36 * s, -0.6); g.add(gl); glints.push(gl);
    }
    const br = part(new THREE.CylinderGeometry(0.012, 0.012, o.gap * 0.9, 8), C.spy, { part: 'head', ow: 1.3 }); br.rotation.z = Math.PI / 2; br.position.set(0, 0.25 * o.r, 0.005); g.add(br);
    if (o.arms) for (const s of [-1, 1]) {
      const arm = part(new THREE.BoxGeometry(0.018, 0.022, o.arms), C.spy, { part: 'head', ow: 1.2 });
      arm.position.set((o.gap + o.r * 1.1) * s, 0.1 * o.r, 2 * dz - o.arms / 2); arm.rotation.y = -0.12 * s; g.add(arm);
    }
    return { g, glints };
  }
  const glintPulse = (glints, now, period, base) => {
    const c = now % period, k = c < 0.5 ? Math.sin(c / 0.5 * Math.PI) : 0;
    glints.forEach(gl => { gl.material.opacity = base + k * (1 - base); gl.scale.y = 1 + k * 0.4; });
  };

  /* ---------- 幼崽: a fluffy rubber-duckling shape, big round head at the front, tail tuft flicked up ---------- */
  function buildBaby(K) {
    const { THREE, part, mix } = K;
    const g = new THREE.Group(); g.scale.setScalar(0.8);
    const body = new THREE.Group(); g.add(body);
    const torso = part(duckBodyGeo(THREE, 0.5, 0.44, 0.72, 0.48, 0.32), C.fluff, { part: 'belly' }); torso.position.set(0, 0.52, -0.16); body.add(torso);
    const chest = part(new THREE.SphereGeometry(0.34, 20, 14), mix(C.fluff, C.belly, 0.55), { part: 'belly', outline: false }); chest.scale.set(0.95, 0.8, 0.5); chest.position.set(0, 0.42, 0.3); body.add(chest);
    feetOn(K, body, { x: 0.18, z: -0.12, k: 0.95, leg: 0.1 });
    const head = new THREE.Group(); head.position.set(0, 0.76, 0.18); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.46, 28, 20), C.fluff, { part: 'head' }); skull.position.set(0, 0.22, 0.04); head.add(skull);
    const eyes = eyesOn(K, head, [0.17, 0.32, 0.45], 1.4);
    const blush = blushOn(K, head, [0.3, 0.16, 0.37], 0.085);
    const { jaw, mouth } = billOn(K, head, [0, 0.13, 0.42], { w: 0.17, h: 0.048, l: 0.11, flare: 0.42 });
    const crest = new THREE.Group(); crest.position.set(0, 0.66, 0.02); head.add(crest);
    for (let i = 0; i < 3; i++) {
      const k = i - 1, f = part(new THREE.SphereGeometry(1, 12, 10), C.fluff, { part: 'head', ow: 1.16 });
      const L = 0.11 - Math.abs(k) * 0.025; f.scale.set(0.045, L, 0.04);
      f.rotation.z = -k * 0.6; f.position.set(Math.sin(k * 0.6) * L * 0.8, Math.cos(k * 0.6) * L * 0.8, 0); crest.add(f);
    }
    const shades = shadesOn(K, head, { y: 0.6, z: 0.36, tilt: -0.85, r: 0.068, gap: 0.095, R: 0.46, arms: 0.12 });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(0.44 * s, 0.58, 0.02); w.userData.s = s; body.add(w);
      const m = part(new THREE.SphereGeometry(1, 16, 12), C.fluff, { part: 'wing' }); m.scale.set(0.07, 0.15, 0.28); m.position.set(0.0, -0.04, -0.2); m.rotation.y = 0.15 * s; m.rotation.x = 0.35; w.add(m);
      wings.push(w);
    }
    const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.8); body.add(tail);
    const geo = new THREE.ConeGeometry(0.11, 0.24, 12); geo.translate(0, 0.12, 0);
    const tf = part(geo, C.fluff, { part: 'tail', ow: 1.12 }); tf.scale.set(1.3, 1, 0.55); tf.rotation.x = -0.55; tail.add(tf);
    const top = new THREE.Object3D(); top.position.set(0, 0.95, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.08, -0.06, 0.18); hand.rotation.set(0.2, 0, -0.55); hand.scale.setScalar(0.75); wings[1].add(hand);
    const update = now => glintPulse(shades.glints, now, 4.2, 0.55);
    return { g, body, centerY: 0.55, head, mouth, top, eyes, blush, jaw, crest, wings, tail, hand, lift: 0, hover: false, pitchK: 1.3, footprint: 0.95, bouncy: 1.4, update };
  }

  /* ---------- 成年 / 化形: long boat-shaped duck, head at the front, big spoon bill ---------- */
  function buildGrown(K, stage) {
    const { THREE, part, basic, vgrad, mix } = K;
    const spirit = stage === 'ascend';
    const glowMat = spirit ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.2 } : null;
    const g = new THREE.Group(); g.scale.setScalar(spirit ? 1.02 : 1);
    const body = new THREE.Group(); g.add(body);
    const cy = 0.58;
    const bgeo = duckBodyGeo(THREE, 0.55, 0.42, 0.72, 0.5, 0.38);
    const torso = spirit
      ? part(vgrad(bgeo, mix(C.body, C.glow, 0.6), C.body, -0.4, 0.3), 0xffffff, { part: 'belly', mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.1 } })
      : part(bgeo, C.body, { part: 'belly' });
    torso.position.set(0, cy, -0.12); body.add(torso);
    const chest = part(new THREE.SphereGeometry(0.36, 22, 16), spirit ? mix(C.belly, 0xffffff, 0.6) : C.belly, { part: 'belly', outline: false }); chest.scale.set(0.95, 0.78, 0.45); chest.position.set(0, cy - 0.1, 0.38); body.add(chest);
    /* short thick neck joining head and body */
    const neck = part(new THREE.SphereGeometry(0.27, 20, 14), C.body, { part: 'belly', mat: glowMat ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.06 } : null }); neck.scale.set(1, 1.1, 1); neck.position.set(0, cy + 0.26, 0.3); body.add(neck);
    if (spirit) feetOn(K, body, { x: 0.15, z: -0.36, k: 1.05, tuck: 0.17 }); else feetOn(K, body, { x: 0.21, z: -0.12, k: 1.3, leg: 0.15 });
    const head = new THREE.Group(); head.position.set(0, cy + 0.36, 0.36); body.add(head);
    const skull = part(new THREE.SphereGeometry(0.4, 28, 20), C.body, { part: 'head', mat: glowMat ? { emissive: new THREE.Color(C.glow), emissiveIntensity: 0.06 } : null }); skull.position.set(0, 0.2, 0.04); head.add(skull);
    const eyes = eyesOn(K, head, [0.155, 0.31, 0.39], 1.08);
    const blush = blushOn(K, head, [0.27, 0.16, 0.33], 0.072);
    const { jaw, mouth } = billOn(K, head, [0, 0.12, 0.38], { w: 0.19, h: 0.055, l: 0.17, flare: 0.45 });
    const shades = spirit
      ? shadesOn(K, head, { y: 0.31, z: 0.43, tilt: 0, r: 0.092, gap: 0.15, R: 0.4, worn: true, rim: C.glow, arms: 0.2 })
      : shadesOn(K, head, { y: 0.53, z: 0.28, tilt: -0.95, r: 0.085, gap: 0.13, R: 0.4, arms: 0.15 });
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.userData.s = s; body.add(w);
      if (spirit) {
        /* spread spirit wing facing forward: one clean cartoon wing with a scalloped trailing edge */
        w.position.set(0.42 * s, cy + 0.12, 0.02);
        const fan = new THREE.Group(); fan.rotation.z = -0.3 * s; w.add(fan);
        const sh = new THREE.Shape(), P = (x, y) => [x * s, y];
        sh.moveTo(...P(0, 0.12));
        sh.quadraticCurveTo(...P(0.36, 0.34), ...P(0.8, 0.36));
        sh.quadraticCurveTo(...P(0.76, 0.22), ...P(0.64, 0.2));
        sh.quadraticCurveTo(...P(0.64, 0.06), ...P(0.5, 0.06));
        sh.quadraticCurveTo(...P(0.48, -0.08), ...P(0.34, -0.07));
        sh.quadraticCurveTo(...P(0.28, -0.2), ...P(0.14, -0.15));
        sh.quadraticCurveTo(...P(-0.02, -0.1), ...P(0, 0.12));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 8 });
        geo.computeBoundingBox(); const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2, cyw = (geo.boundingBox.min.y + geo.boundingBox.max.y) / 2;
        geo.center(); vgrad(geo, C.glow, C.body, -0.16, 0.12);
        const wing = part(geo, 0xffffff, { part: 'wing', ow: 1.05, mat: { vertexColors: true, emissive: new THREE.Color(C.glow), emissiveIntensity: 0.12 } });
        wing.position.set(cx, cyw - 0.02, -0.12); fan.add(wing);
      } else {
        /* folded wing lying flat along the side, tip lifted toward the tail */
        w.position.set(0.47 * s, cy + 0.12, 0.08);
        const m = part(new THREE.SphereGeometry(1, 20, 14), mix(C.body, C.belly, 0.4), { part: 'wing' }); m.scale.set(0.07, 0.19, 0.38); m.position.set(-0.02 * s, -0.06, -0.26); m.rotation.x = 0.26; m.rotation.y = 0.2 * s; w.add(m);
      }
      wings.push(w);
    }
    /* pointed upturned duck tail with one curled feather on top */
    const tail = new THREE.Group(); tail.position.set(0, cy + 0.16, -0.78); body.add(tail);
    const tgeo = new THREE.ConeGeometry(0.17, 0.36, 14); tgeo.translate(0, 0.18, 0);
    const tp = part(tgeo, spirit ? mix(C.body, C.glow, 0.25) : C.body, { part: 'tail', ow: 1.1, mat: glowMat });
    tp.scale.set(1.35, 1, 0.5); tp.rotation.x = -0.62; tail.add(tp);
    const curlR = spirit ? 0.13 : 0.09;
    const curl = part(new THREE.TorusGeometry(curlR, spirit ? 0.032 : 0.028, 8, 24, Math.PI * 1.55), spirit ? C.glow : C.body, { part: 'tail', ow: 1.15, mat: glowMat });
    curl.rotation.set(0, Math.PI / 2, 0.3); curl.position.set(0, 0.3 + curlR * 0.7, -0.17); tail.add(curl);
    const top = new THREE.Object3D(); top.position.set(0, 0.78, 0); head.add(top);
    const hand = new THREE.Object3D(); hand.position.set(0.1, -0.12, 0.12); hand.rotation.set(0.2, 0, -0.55); wings[1].add(hand);

    let update;
    if (spirit) {
      const halo = new THREE.Group(); halo.position.set(0, 1.0, -0.62); g.add(halo);
      halo.add(new THREE.Mesh(new THREE.RingGeometry(0.86, 0.92, 64), basic(C.glow, { transparent: true, opacity: 0.75, side: THREE.DoubleSide })));
      for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.045), basic(C.glow)); const a = i / 4 * Math.PI * 2 + Math.PI / 4; d.position.set(Math.cos(a) * 0.89, Math.sin(a) * 0.89, 0); d.scale.set(1, 1.6, 0.5); d.rotation.z = a; halo.add(d); }
      const motes = [];
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), basic(i % 2 ? 0xffffff : C.glow, { transparent: true, opacity: 0.9 })); g.add(f); motes.push(f); }
      update = now => {
        halo.rotation.z = now * 0.3;
        motes.forEach((f, i) => { const a = now * 0.7 + i * 1.047; f.position.set(Math.cos(a) * 1.15, 0.75 + Math.sin(now * 1.6 + i * 2) * 0.28, Math.sin(a) * 1.15); f.rotation.y = now * 2; f.material.opacity = 0.55 + 0.4 * Math.sin(now * 2 + i); });
        glintPulse(shades.glints, now, 3.6, 0.45);
      };
    } else {
      update = now => { glintPulse(shades.glints, now, 4.5, 0.55); curl.rotation.x = Math.sin(now * 2.2) * 0.08; };
    }
    return { g, body, centerY: cy, head, mouth, top, eyes, blush, jaw, crest: shades.g, wings, tail, hand, lift: spirit ? 0.4 : 0, hover: spirit, pitchK: spirit ? 0.9 : 1, footprint: spirit ? 0.85 : 1.1, bouncy: 1, update };
  }

  LP.duck = {
    label: '密探灵鸭', name: '小谍', element: '水',
    gift: true,
    voice: { pitch: 520, type: 'square' },
    egg: { shell: 0xfff6e4, spot: 0xf59a35, glow: 0xc7beff },
    hatchLine: '嘎！代号小谍，前来报到！',
    lines: {
      head: ['嘎！', '墨镜别碰歪了', '今晚打几局？嘎～', '嘘…我在执行秘密任务'],
      belly: ['嘎嘎嘎好痒', '肚子圆是伪装！', '别戳，要暴露位置了'],
      wing: ['扑棱棱！', '翅膀热身中', '这是机密翅膀，轻点摸'],
      tail: ['别揪我的小卷毛！', '哼，原地转身甩掉跟踪'],
      pet: ['嘎…好舒服', '主人最好了', '情报：我很喜欢你'],
      eat: ['嘎呜～好甜', '灵果已安全接收', '嗝～'],
      catch: ['目标已拦截！', '这球逃不过我的眼睛', '再来一个！'],
      miss: ['目标溜走了…', '墨镜挡视线啦', '飞太远啦']
    },
    stageNotes: {
      baby: '毛茸茸的鹅黄小鸭，像只小黄鸭玩具：圆脑袋顶在身子前头，短宽扁嘴，屁股上翘一撮尾巴毛，迷你墨镜推在额头上。',
      adult: '白胖的大鸭子，身子像条小船前圆后翘：宽大的勺子形橙色扁嘴，翅膀贴在两侧，蹼掌稳稳踩地，尾巴上翘一根小卷羽，墨镜推在头顶。',
      ascend: '化形离地悬浮，还是那副前圆后翘的鸭子身形：双翅展开、羽尖泛着淡紫灵光，墨镜正式戴上，卷羽变大发光，身后一圈光环，几点光尘环绕。'
    },
    build(K, stage) { return stage === 'baby' ? buildBaby(K) : buildGrown(K, stage); }
  };
})();
