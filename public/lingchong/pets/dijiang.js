/* 《西山经》天山。浑敦无面目，以囊上的日纹、四翼和六足表现节拍。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.dijiang = {
    label: '云乐帝江', name: '咚咚', element: '风', tier: 'gift',
    voice: { pitch: 620, type: 'sine' },
    egg: { shell: 0xff6945, spot: 0xffd065, glow: 0xffe6a3 },
    hatchLine: '咚咚，锵！谁在跟我打拍子？',
    lines: {
      head: ['别解开呀，里面装着风呢。'], belly: ['咚！再敲一下？', '这里装着一整支曲子。'],
      wing: ['四只翅膀，刚好合拍！'], tail: ['彩带转呀转。'], eat: ['咕咚！'], pet: ['呼噜，呼噜……'],
      catch: ['咚、咚、接！'], win: ['再跳一支庆功舞！'], night: ['嘘……最后一拍。']
    },
    stageNotes: { baby:'小锦囊扑着四片嫩翅，六足轻点。', adult:'丹霞覆羽，金绳束口，足下踏拍。', ascend:'四翼舒展，长绫绕身，金铃和鸣。' },
    build(K, stage) {
      const { R, baby, spirit, group, wing, orb, sweep, ring } = K.sculpt(stage);
      const { body, head, tail } = R;
      const gold = 0xffd264, light = 0xfff1b6, ruby = 0xb51d45, ink = 0x512142;
      const h = baby ? 0.428 : spirit ? 0.733 : 0.596;
      R.centerY = h;
      if (spirit) R.lift = 0.3;
      head.position.y = h;
      head.scale.setScalar(baby ? 0.78 : 1);
      R.top.position.y = 0.935;
      R.mouth.position.set(0,0,0.539);
      R.hand.position.set(0.453,h-0.298,0.318);
      const sack = orb(head,'head',[0xb30c42,0xff792c],0,0,0,0.554,baby ? 0.469 : 0.593,0.5);
      const p = sack.geometry.attributes.position;
      for (let i=0; i<p.count; i++) {
        const y = p.getY(i), a = Math.atan2(p.getZ(i),p.getX(i));
        const width = 1-0.165*y+Math.pow(Math.max(0,y),3)*0.073*Math.cos(a*8);
        p.setXYZ(i,p.getX(i)*width,y,p.getZ(i)*width);
      }
      sack.geometry.computeVertexNormals();
      const knot = group(R.crest,0,baby ? 0.403 : 0.516,0);
      for (let i=0; i<6; i++) {
        const fold = group(knot);
        fold.rotation.y = Math.PI*i/3;
        sweep(fold,'head',[ruby,0xff5523,0xffdf6c],[[0,-0.05,0.082,0.083],[0,0.116,0.097,0.109],[0,0.224,0.174,0.084],[0,0.269,0.255,0]],0.56);
      }
      for (let i=0; i<2; i++) ring(knot,i ? gold : ink,0.213,0.036,0,0.032*i,0).rotation.x = Math.PI/2;
      orb(knot,'head',0x2bf2cd,0,0.009,0.235,0.07,0.079,0.047);
      // 日轮纹顺着囊面弯曲，在正面保留完整的无面轮廓。
      const emblem = group(head,0,-0.035,0.508);
      emblem.scale.setScalar(baby ? 0.75 : 1);
      ring(emblem,gold,0.154,0.011,0,0,-0.008);
      ring(emblem,light,0.123,0.008,0,0,0);
      for (let i=0; i<8; i++) {
        const ray = group(emblem);
        ray.rotation.z = Math.PI*i/4;
        sweep(ray,'belly',[gold,light],[[0,0.151,-0.011,0],[0,0.206,-0.026,0.04],[0.034,i%2 ? 0.266 : 0.321,-0.062,0]],0.4,false);
      }
      if (spirit) {
        // 云肩沿囊面向两侧绕行
        for (const s of [-1,1]) {
          for (let i=0; i<2; i++) {
            const hem = group(head,0,i*0.056,0);
            sweep(hem,'head',[light,gold],[[0,0.303,0.393,0.011],[s*0.155,0.236,0.428,0.019],[s*0.34,0.174,0.373,0.019],[s*0.459,0.079,0.271,0.019],[s*0.536,0.016,0.132,0.011]],1,false);
          }
        }
      }
      const core = orb(emblem,'belly',light,0,0,0.011,0.086,0.086,0.037,'light');
      const feet = [], streamers = [], bells = [];
      for (const s of [-1,1]) {
        for (let i=0; i<3; i++) {
          const leg = group(body,s*(0.175+i*0.123)*(baby ? 0.78 : 1),h-(0.379-i*0.046)*(baby ? 0.73 : 1),0.326-i*0.259);
          leg.name = 'foot';
          leg.scale.setScalar(baby ? 0.67 : 1);
          leg.rotation.z = s*(0.22+0.29*i);
          orb(leg,'belly',[ink,ruby],0,-0.076,0,0.098,0.155,0.114);
          ring(leg,gold,0.108,0.014,0,-0.119,0).rotation.x = Math.PI/2;
          feet.push({leg,phase:i*2.094+s*1.57});
        }
        for (const upper of [true,false]) {
          const w = wing(body,s,s*(baby ? 0.307 : 0.414),h+(upper ? 0.152 : -0.07),upper ? -0.085 : -0.147);
          const base = group(w);
          base.rotation.z = s*((upper ? 0.56 : -0.39)-(spirit ? 0.29 : baby ? -0.29 : 0));
          base.rotation.y = s*(upper ? 0.21 : 0.47);
          base.scale.setScalar((upper ? 1 : 0.71)*(baby ? 0.337 : spirit ? 1.29 : 0.84));
          for (let i=0; i<5; i++) {
            const feather = group(base,0,0,-0.024*i);
            feather.rotation.z = s*(0.425-0.221*i);
            const l = 0.94-0.095*i;
            sweep(feather,'wing',[0xff7735,0xffc460,0xfff7ce,0xfffdf4],
              [[0,0,0,0.065],[s*l*0.47,-0.075,0,0.12],[s*l*0.846,-0.027,-0.063,0.077],[s*l,0.103,-0.114,0]],0.49);
          }
          sweep(base,'wing',[ruby,0xff4541,0xff9d36],[[0,0,0,0.143],[s*0.238,0.038,0.066,0.183],[s*0.416,0.124,0.054,0.123],[s*0.617,0.248,0,0]],0.77);
          sweep(base,'wing',[gold,light],[[s*0.034,-0.027,0.117,0],[s*0.189,0.01,0.204,0.03],[s*0.386,0.086,0.174,0]],0.45,false);
        }
        const ribbon = group(tail,0,h,-0.3);
        ribbon.scale.setScalar(baby ? 0.43 : spirit ? 1.31 : 0.75);
        sweep(ribbon,'tail',[0x342253,0x542a7d,0xcd2f61,0xff9842],[[0,0,0,0.065],[s*0.365,-0.27,-0.15,0.08],[s*0.581,-0.444,0.132,0.06],[s*0.884,-0.475,0.359,0.062],[s*1.036,-0.302,0.424,0]],0.49);
        streamers.push(ribbon);
        if (!baby) {
          const bell = group(knot,0,0,0.18);
          sweep(bell,'head',[gold],[[0,0,0,0.014],[s*0.293,-0.069,0.095,0.014],[s*0.431,-0.224,0.121,0.011],[s*0.446,-0.403,0.124,0.012]],1,false);
          orb(bell,'head',[0xe17117,0xffef76],s*0.446,-0.41,0.126,0.077);
          orb(bell,'head',ink,s*0.446,-0.441,0.194,0.019,0.019,0.01,'light');
          bells.push(bell);
        }
      }
      if (spirit) {
        const wheel = group(body,0,h,-0.71);
        for (const s of [-1,1]) {
          const scarf = group(body,0,h-0.43,0);
          sweep(scarf,'tail',[0xffbc28,0xff5634,0xc22354,0x651e64,0xff9949],
            [[0,0,-0.27,0.074],[s*0.33,-0.276,-0.23,0.086],[s*0.736,-0.31,0.05,0.077],[s*1.02,-0.156,0.339,0.049],[s*1.23,-0.159,0.511,0.033],[s*1.32,-0.234,0.533,0]],0.45);
          streamers.push(scarf);
        }
        for (let i=0; i<8; i++) {
          const star = group(wheel);
          star.rotation.z = i*Math.PI/4;
          sweep(star,'wing',[0xffc24a,light],[[0,0.78,0,0],[0,0.865,0,0.051],[0,0.95,0,0]],0.85,false);
        }
        ring(wheel,gold,0.865,0.009);
        K.fx(wheel);
        R.wheel = wheel;
      }
      R.update = (t,dt,state) => {
        const beat = t*(state?.sleep ? 1.2 : 5);
        for (const {leg,phase} of feet) leg.rotation.x = Math.sin(beat+phase)*(spirit ? 0.87 : 0.52);
        streamers.forEach((f,i) => { f.rotation.x = Math.sin(beat*0.6+i)*0.21; });
        bells.forEach((b,i) => { b.rotation.z = Math.sin(beat+i)*0.09; });
        core.scale.setScalar(0.081+Math.sin(beat)*0.018);
        if (R.wheel) R.wheel.rotation.z = t*0.29;
      };
      return R;
    }
  };
})();
