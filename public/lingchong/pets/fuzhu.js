/* 《中山经》敖岸之山。四支独立的角，前短后长，沿水流长成玉色。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.fuzhu = {
    label: '听澜夫诸', name: '露露', element: '水', tier: 'gift',
    voice: { pitch: 980, type: 'sine' },
    egg: { shell: 0xe7fff9, spot: 0x318e99, glow: 0x80fced },
    hatchLine: '嘘，听见了吗？小溪也在唱歌。',
    lines: {
      head: ['四只角，都要摸一摸。', '角尖上有一滴雨。'], belly: ['这里藏着一朵小莲花。'],
      wing: ['耳朵里有潮声。'], tail: ['别把露水抖掉啦！'], catch: ['踏着水花接住啦！'],
      night: ['今晚听雨睡吧……']
    },
    stageNotes: { baby:'卧在浅滩的白鹿，四角初生。', adult:'长出两对青玉弯角，颈系莲花。', ascend:'踏浪而起，角悬明珠，清流绕身。' },
    build(K, stage) {
      const { R, baby, spirit, group, wing, orb, sweep, eye, ring } = K.sculpt(stage);
      const { body, head, tail, crest } = R;
      const fur = [0xb2d8e6,0xfffcf6], jade = 0x138c98, gold = 0xffc45b;
      const y = baby ? 0.39 : 0.83;
      const trunk = group(body,0,y,-0.09);
      trunk.rotation.y = -0.37;
      orb(trunk,'belly',fur,0,0,0,0.355,0.345,0.55);
      head.position.set(-0.09,y+(baby ? 0.39 : 0.64),0.34);
      head.scale.setScalar(baby ? 1.12 : 0.92);
      orb(body,'belly',fur,-0.08,y+0.23,0.25,0.29,0.41,0.28);
      orb(head,'head',[0xd3e9f4,0xffffff],0,0,0,0.445,0.395,0.4);
      orb(head,'head',0xfff9eb,0,-0.128,0.314,0.216,0.15,0.14,'soft');
      orb(head,'head',0x342439,0,-0.095,0.453,0.055,0.034,0.024,'light');
      R.jaw.position.set(0,-0.174,0.42);
      sweep(R.jaw,'head',[0x6f3449],[[-0.056,0.017,0.016,0],[0,-0.004,0.022,0.009],[0.056,0.017,0.016,0]],1,false);
      R.mouth.position.set(0,-0.18,0.48);
      R.top.position.y = baby ? 0.59 : spirit ? 1.08 : 0.94;
      if (baby) R.centerY = 0.49;
      if (spirit) R.hover = false;
      R.hand.position.set(0.35,y,0.38);
      tail.position.set(0.17,y+0.1,-0.52);
      sweep(tail,'tail',[jade,0x7eeee4,0xffffff],[[0,0,0,0.055],[0.17,0.1,-0.11,0.15],[0.27,0.22,-0.19,0.11],[0.27,0.38,-0.22,0]],0.85);
      const ripples = [];
      for (const s of [-1,1]) {
        eye(s,0.225,-0.015,0.343,baby ? 1.09 : 0.94,0x26c8b7,0.49);
        const ear = wing(head,s,s*0.32,0.14,0);
        sweep(ear,'wing',fur,[[0,0,0,0.05],[s*0.17,0.06,0,0.122],[s*0.3,0.14,-0.028,0.09],[s*0.405,0.26,-0.067,0]],0.6);
        sweep(ear,'wing',[0xff93a2,0xffdbc3],[[s*0.055,0.018,0.042,0],[s*0.174,0.07,0.067,0.073],[s*0.327,0.17,0.017,0]],0.22,false);
        for (const outer of [true,false]) {
          const horn = group(head,s*(outer ? 0.25 : 0.09),outer ? 0.225 : 0.31,outer ? -0.083 : 0.071);
          horn.name = 'antler';
          horn.scale.setScalar((baby ? 0.42 : spirit ? 1.1 : 0.9)*(outer ? 1 : 0.69));
          sweep(horn,'head',[0x144b74,jade,0x75f5d6,0xffe6a1],
            [[0,0,0,0.079],[s*0.107,0.21,-0.03,0.077],[s*0.235,0.4,-0.075,0.056],[s*0.21,0.56,-0.07,0.031],[s*0.142,0.71,0.02,0]]);
          if (!baby) {
            const band = ring(horn,gold,0.079,0.015,s*0.107,0.21,-0.03);
            band.rotation.set(Math.PI/2,-s*0.58,0);
          }
          if (outer && spirit) {
            sweep(horn,'head',[gold],[[s*0.245,0.43,-0.059,0.008],[s*0.34,0.29,0.025,0.009],[s*0.34,0.2,0.075,0.006]],1,false);
            orb(horn,'head',0xffe9ad,s*0.34,0.2,0.075,0.046,0.069,0.046,'light');
          }
        }
        // 颊边短发，颈侧两层向后翻起的水鬃
        sweep(head,'head',[0xe1fcf8,0x65cecc],[[s*0.3,-0.14,0.16,0.062],[s*0.417,-0.16,0.119,0.063],[s*0.509,-0.092,0.06,0]],0.75);
        for (let i=0; i<(baby ? 1 : 3); i++) {
          const lock = group(body,-0.08,y+0.37-i*0.087,0.29-i*0.072);
          sweep(lock,'belly',[0x228798,0x8af5df,0xf6ffff],[[0,0,0,0.094],[s*0.23,-0.07,0.018,0.126],[s*0.36,-0.01,-0.061,0.085],[s*0.44,0.102,-0.125,0]],0.9,false);
        }
        for (const front of [true,false]) {
          const leg = group(trunk,s*0.19,-0.115,front ? 0.29 : -0.29);
          const length = y-0.18;
          if (baby) leg.rotation.x = front ? -0.9 : 0.83;
          if (spirit) leg.rotation.x = front ? (s > 0 ? -0.24 : -1.12) : (s > 0 ? 0.73 : 0.34);
          sweep(leg,'belly',[0xe4faf7,0xffffff,0x84e1dc,jade],[[0,0.115,0,0.128],[0,-length*0.26,0,0.107],[0,-length*0.58,front ? 0.045 : -0.063,0.069],[0,-length,0,0.057]]);
          orb(leg,'belly',0x1b5469,0,-length,0.02,0.079,0.07,0.106);
        }
        for (let i=0; i<3; i++) orb(trunk,'belly',0xffdd94,0.323*s,0.08+0.04*(i%2),-0.13*i,0.028,0.043,0.027,'light');
        if (spirit) {
          const ribbon = group(body,0,y,-0.28);
          sweep(ribbon,'tail',[jade,0xaefff0,0x38bebf,0xfeffe8],[[0,0,0,0.04],[s*0.43,-0.17,-0.27,0.091],[s*0.82,0.033,0.15,0.127],[s*0.925,0.392,0.318,0.072],[s*0.789,0.622,0.341,0.046],[s*0.681,0.527,0.317,0]],0.39,false);
          sweep(ribbon,'tail',[0x42adaa,0xf6fffe],[[s*0.38,-0.179,-0.2,0],[s*0.668,-0.209,0.26,0.037],[s*0.923,-0.115,0.369,0.071],[s*1.065,0.134,0.32,0]],0.53,false);
          for (let i=0; i<3; i++) orb(ribbon,'tail',0x95fff1,s*(1.027+i*0.055),0.288+0.168*i,0.31,0.041-i*0.007,0.06,0.037,'light');
          ripples.push(ribbon);
        }
      }
      // 额心水滴和莲花项坠
      sweep(crest,'head',[0x136793,0x49e6cd,gold],[[0,0.09,0.402,0],[0,0.168,0.38,0.058],[0,0.29,0.297,0]],0.53);
      const lotus = group(body,-0.078,y+0.114,0.546);
      for (let i=-2; i<=2; i++) {
        const petal = group(lotus,0,0,-Math.abs(i)*0.024);
        petal.rotation.z = i*0.695;
        sweep(petal,'belly',[0xff7299,0xffdee4],[[0,0,0,0.016],[0,0.077,0,0.049],[0,0.174,0,0]],0.55,false);
      }
      orb(lotus,'belly',gold,0,0.015,0.025,0.043,0.043,0.043,'light');
      if (spirit) {
        const pool = group(R.g,0,0.015,0);
        for (const radius of [0.47,0.66]) ring(pool,0x6df0e8,radius,0.011,0,0,0).rotation.x = Math.PI/2;
        K.fx(pool);
        const moon = group(body,0,y+0.586,-0.471);
        ring(moon,0xffdb87,0.802,0.012);
        ring(moon,0xa0f9f2,0.85,0.009);
        for (let i=0; i<8; i++) {
          const bud = group(moon);
          bud.rotation.z = Math.PI*i/4;
          sweep(bud,'wing',[0xffb3bc,0xfff1de],[[0,0.796,0,0],[0,0.884,0,0.046],[0,0.965,0,0]],0.65,false);
        }
        K.fx(moon);
      }
      R.update = t => {
        tail.rotation.z = 0.16*Math.sin(2.4*t);
        ripples.forEach((r,i) => { r.rotation.x = 0.22*Math.sin(2*t+i); });
      };
      return R;
    }
  };
})();
