/* 《西山经》章莪山。独脚、白喙、青羽赤纹，飞羽按腕骨展开。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.bifang = {
    label: '流焰毕方', name: '阿焰', element: '火', tier: 'gift',
    voice: { pitch: 1260, type: 'triangle' },
    egg: { shell: 0x287a98, spot: 0xfe5442, glow: 0xffc257 },
    hatchLine: '毕——方！第一声就叫对自己的名字啦。',
    lines: {
      head: ['别压歪了我的冠羽！'], belly: ['一只脚也站得稳。'], wing: ['翅尖有点烫哦。'],
      tail: ['看，尾羽在写字！'], catch: ['一喙就叼住了！'], night: ['留一星火给你照路。']
    },
    stageNotes: { baby:'单足团成一颗青绒球。', adult:'引颈独立，赤纹从眉梢延至翼尖。', ascend:'长翼掠日，三道流火随尾羽翻飞。' },
    build(K, stage) {
      const { R, baby, spirit, group, wing, orb, sweep, eye, ring } = K.sculpt(stage);
      const { body, head, crest, tail } = R;
      const blue = [0x122959,0x21a8ac], snow = [0x98dce6,0xfffdee], red = [0x9f1442,0xff412c,0xffbc36];
      const y = baby ? 0.563 : spirit ? 0.72 : 0.85;
      R.centerY = y;
      if (baby) body.parent.scale.setScalar(0.86);
      const chest = group(body,0,y,0);
      chest.rotation.x = baby ? 0 : spirit ? 0.84 : 0.46;
      orb(chest,'belly',blue,0,0,0,0.335,0.47,0.348);
      orb(chest,'belly',snow,0,-0.008,0.103,0.287,0.405,0.284,'soft');
      head.position.set(0,y+(baby ? 0.32 : spirit ? 0.44 : 0.68),baby ? 0.105 : spirit ? 0.49 : 0.28);
      head.scale.setScalar(baby ? 1.17 : 0.87);
      if (!baby) {
        const z = head.position.z;
        sweep(body,'belly',blue,[[0,y,0.08,0.24],[0,y+0.23,z*0.68,0.224],[0,head.position.y-0.18,z,0.168],[0,head.position.y,z,0.179]]);
        sweep(body,'belly',snow,[[0,y+0.01,0.355,0.116],[0,y+0.235,z*0.68+0.187,0.127],[0,head.position.y-0.18,z+0.135,0.118],[0,head.position.y,z+0.118,0.125]],0.58,false);
      }
      orb(head,'head',blue,0,0,0,0.408,0.36,0.394);
      orb(head,'head',snow,0,-0.098,0.105,0.387,0.264,0.309,'soft');
      const tip = baby ? 0.573 : 0.796;
      sweep(head,'head',[0xffe6a1,0xfffff7,0xffffff],[[0,-0.074,0.351,0.081],[0,-0.072,0.431,0.099],[0,-0.093,tip,0]],0.67);
      R.jaw.position.set(0,-0.118,0.373);
      sweep(R.jaw,'head',[0xf2a361,0xfff2d3],[[0,0,0,0.072],[0,-0.007,0.073,0.083],[0,0.014,tip-0.396,0]],0.46);
      R.mouth.position.set(0,-0.109,tip);
      R.top.position.y = baby ? 0.57 : 0.77;
      R.hand.position.set(0.387,y,0.34);
      // 胸前火纹和眉心的一点金
      sweep(head,'head',[0xffb02c,0xffef9d],[[0,0.127,0.38,0],[0,0.198,0.341,0.033],[0,0.294,0.237,0]],0.56,false);
      for (let i=-1; i<=1; i++) {
        const flame = group(chest,0,-0.128,0.369);
        flame.rotation.z = i*0.6;
        sweep(flame,'belly',red,[[0,0,0,0],[0,0.082,0.024,0.04],[0.021,i ? 0.154 : 0.218,0.029,0]],0.56,false);
      }
      // 冠羽和眼尾的丹砂纹
      for (let i=-1; i<=1; i++) {
        const plume = group(crest,0,0.26,-0.047);
        plume.scale.setScalar((i ? 0.79 : 1)*(baby ? 0.6 : 1));
        sweep(plume,'head',i ? blue : red,[[i*0.049,0,0,0.064],[i*0.094,0.167,0,0.089],[i*0.14,0.287,-0.196,0.056],[i*0.19,0.436,-0.32,0]],0.74);
      }
      for (const s of [-1,1]) {
        eye(s,0.206,-0.008,0.354,baby ? 1.05 : 0.93,0xffa029,0.53);
        sweep(head,'head',red,[[s*0.081,0.134,0.364,0],[s*0.233,0.172,0.279,0.038],[s*0.38,0.148,0.119,0.06],[s*0.485,0.23,-0.089,0]],0.65,false);
        sweep(head,'head',blue,[[s*0.265,-0.101,0.107,0.074],[s*0.409,-0.066,0.019,0.064],[s*0.494,0.037,-0.116,0]],0.81);
        const w = wing(body,s,s*0.238,y+0.145,0.022);
        const arm = group(w);
        arm.rotation.z = s*(baby ? -0.67 : spirit ? -0.07 : -0.79);
        arm.rotation.y = s*(spirit ? 0.16 : baby ? 0.29 : 0.78);
        arm.scale.setScalar(baby ? 0.54 : spirit ? 1.03 : 0.877);
        // 外侧初级飞羽轮廓较长，内侧逐渐收短，覆羽盖住羽根。
        for (let i=0; i<7; i++) {
          const f = group(arm,s*(0.253-i*0.029),0.049-i*0.027,-i*0.022);
          f.rotation.z = s*(0.38-i*0.192);
          const l = 0.843-0.062*i;
          sweep(f,'wing',i%3===0 ? [0x162853,0x143457,0xf84337,0xffbe53] : [0x19366d,0x15699c,0x32d4cf,0xfff3c1],
            [[0,0,0,0.066],[s*l*0.46,-0.056,0,0.102],[s*l*0.837,-0.011,-0.061,0.057],[s*l,0.053,-0.12,0]],0.41);
        }
        sweep(arm,'wing',blue,[[-s*0.068,-0.074,0.031,0.115],[s*0.239,-0.021,0.07,0.216],[s*0.471,0.068,0.034,0.133],[s*0.718,0.205,-0.01,0]],0.58);
        for (let i=0; i<3; i++) {
          const cover = group(arm,s*(0.124-i*0.038),-i*0.072,0.174);
          cover.rotation.z = -s*i*0.16;
          sweep(cover,'wing',i===1 ? red : [0x2197aa,0x77f6e2],[[0,0,0,0],[s*0.205,0.017,-0.012,0.047],[s*(0.49-i*0.08),0.094,-0.061,0]],0.32,false);
        }
      }
      const foot = group(body,0,0.047,baby ? 0.168 : 0.045);
      foot.name = 'foot';
      if (spirit) {
        foot.position.set(0,0.18,-0.39);
        foot.rotation.x = 0.57;
      }
      sweep(foot,'belly',[0x431e42,0xba2442,0xff8544],[[0,0,0,0.037],[0,y*0.345,-0.065,0.044],[0,y*0.87,0.033,0.068]]);
      for (const i of [-1,0,1]) sweep(foot,'belly',[0xff8a37,0xa82038],[[0,0,0,0.032],[i*0.073,0,0.098,0.029],[i*0.151,-0.041,i ? 0.162 : 0.236,0]],0.87);
      tail.position.set(0,y-0.127,-0.211);
      const trails = [];
      for (let i=-1; i<=1; i++) {
        const f = group(tail,0,0,0);
        f.scale.setScalar(baby ? 0.36 : spirit ? 1 : 0.8);
        sweep(f,'tail',[0x101946,0x2684aa,0x21ece2,0xffefb8],[[0,0,0,0.089],[i*0.163,-0.115,-0.369,0.103],[i*0.404,-0.23,-0.71,0.063],[i*0.609,-0.043,-0.963,0]],0.65);
        if (spirit) {
          sweep(f,'tail',red,[[i*0.287,-0.17,-0.59,0.052],[i*0.672,-0.279,-0.856,0.092],[i*0.895,-0.112,-1.02,0.047],[i*1.04,-0.188,-1.187,0]],0.47,false);
          trails.push(f);
        }
      }
      if (spirit) {
        const sun = group(body,0,y+0.37,-0.376);
        ring(sun,0xffb03d,0.618,0.019);
        ring(sun,0xffed96,0.67,0.007);
        for (let i=0; i<12; i++) {
          const ray = group(sun);
          ray.rotation.z = i*Math.PI/6;
          sweep(ray,'wing',[0xff5d20,0xffe651],[[0,0.62,0,0],[0,0.717,0,0.043],[0.033,i%2 ? 0.792 : 0.87,0,0]],0.5,false);
        }
        K.fx(sun);
        R.update = t => {
          sun.rotation.z = t*0.11;
          trails.forEach((f,i) => { f.rotation.x = Math.sin(t*2.7+i)*0.156; });
        };
      }
      return R;
    }
  };
})();
