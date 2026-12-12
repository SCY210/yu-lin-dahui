/* 《中山经》敖岸之山。四支独立的角，前短后长，角尖凝霜成冰。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.fuzhu = {
    label: '霜冕夫诸', name: '寒川', element: '水', tier: 'gift',
    voice: { pitch: 980, type: 'sine' },
    egg: { shell: 0xe7fff9, spot: 0x318e99, glow: 0x80fced },
    hatchLine: '山川解冻之前，我已听见你的脚步。',
    lines: {
      head: ['别靠太近，霜会沿指尖结冰。'], belly: ['这副冰甲，挡过千年的风雪。'],
      wing: ['北风带来了谁的战书？'], tail: ['跟紧我的足迹。'], catch: ['踏冰而来，分毫不差。'],
      win: ['此路已开。'], night: ['你且歇息，长夜由我守。']
    },
    stageNotes: { baby:'寒潭醒角，初踏霜原。', adult:'背负冰脊，四角擎霜。', ascend:'白鬃化作极光，鹿角托起冰川。' },
    build(K, stage) {
      const { R, baby, spirit, group, wing, hull, blade, eye, glow, ring } = K.sculpt(stage);
      const { body, head, crest, tail } = R;
      const night = 0x091731, marine = 0x115596, ice = 0x4afafb, snow = 0xe9ffff;
      const glacier = [night,marine,0x04c4e7,snow], pearl = [0x204376,0x9eeaf9,0xffffff], gold = [0x703919,0xffc674,0xfff6bb];
      const y = baby ? 0.62 : spirit ? 0.94 : 0.89;
      R.g.userData.modelId = 'fuzhu';
      R.centerY = y;
      R.hover = false;
      R.g.scale.setScalar(baby ? 0.91 : spirit ? 0.795 : 0.87);
      const chest = group(body,0,y,-0.05);
      chest.rotation.y = -0.5;
      chest.rotation.x = spirit ? -0.32 : baby ? 0.12 : -0.1;
      hull(chest,'belly',pearl,[[-0.36,0,0,0.19],[-0.28,0.214,0.487,0.142],[-0.056,0.34,0.755],[0.141,0.338,0.745],[0.298,0.228,0.603],[0.36,0,0,0.212]]);
      const rise = baby ? 0.382 : spirit ? 0.77 : 0.66;
      head.position.set(-0.2,y+rise,0.519);
      head.scale.setScalar(baby ? 1.09 : 0.95);
      const neck = group(body,-0.196,y,0.27);
      hull(neck,'belly',[marine,0xffffff,0x84b9dd],[[-0.24,0,0],[-0.032,0.305,0.341],[rise*0.46,0.23,0.29,0.071],[rise,0.155,0.19,0.158],[rise+0.086,0,0,0.147]]);
      hull(head,'head',[0x567398,snow,0xe6ffff,0xa0e6f4],[[-0.345,0,0,0.39],[-0.299,0.115,0.177,0.318],[-0.152,0.225,0.327,0.127],[0,0.283,0.318,0.026],[0.199,0.239,0.244,-0.052],[0.302,0,0,-0.094]]);
      hull(head,'head',[night,0x1d3853,night],[[-0.288,0,0,0.482],[-0.246,0.102,0.064,0.478],[-0.19,0.084,0.046,0.485],[-0.168,0,0,0.431]],8);
      R.mouth.position.set(0,-0.285,0.535);
      R.jaw.position.set(0,-0.265,0.304);
      blade(R.jaw,'head',pearl,[[0,-0.012,0,0.083],[0,-0.054,0.123,0.088],[0,-0.031,0.192,0]],0.38);
      R.hand.position.set(0.309,y-0.16,0.482);
      const height = baby ? 0.53 : spirit ? 1.2 : 0.96;
      R.top.position.y = height+0.2;
      const veils = [];
      for (const s of [-1,1]) {
        eye(s,0.177,-0.032,0.286,baby ? 0.91 : 0.81,ice,0.58);
        const cut = (colors,pts,depth,lit) => blade(head,'head',colors,pts.map(([x,...rest])=>[s*x,...rest]),depth,lit);
        cut([0x18365b,0x277697,0xf1ffff],[[0.036,-0.032,0.356,0.016],[0.163,0.067,0.293,0.078],[0.306,0.128,0.124,0.06],[0.398,0.239,-0.071,0]]);
        cut([night,marine,ice],[[0.11,-0.096,0.343,0],[0.212,-0.105,0.242,0.036],[0.261,-0.184,0.128,0.018],[0.302,-0.27,0.109,0]]);
        const ear = wing(head,s,s*0.193,0.056,-0.098);
        blade(ear,'wing',pearl,[[0,0,0,0.064],[s*0.178,0.076,-0.078,0.105],[s*0.41,0.094,-0.268,0]],0.69);
        blade(ear,'wing',[night,ice],[[0,0,0.032,0],[s*0.179,0.069,-0.011,0.068],[s*0.39,0.1,-0.238,0]],0.21);
        // 前角锐直，后角横向生出冰枝；四角各由独立角座长出。
        for (const outer of [true,false]) {
          const horn = group(head,s*(outer ? 0.193 : 0.105),0.125,outer ? -0.14 : 0.073);
          horn.name = 'antler';
          horn.scale.set(s*height,height,height);
          const axis = outer ? [[0,0,0,0.114],[0.176,0.297,-0.109,0.084],[0.537,0.453,-0.191,0.071],[0.734,0.65,-0.248,0.052],[0.809,0.997,-0.124,0]]
            : [[0,0,0,0.078],[0.07,0.213,0.005,0.067],[0.282,0.503,-0.033,0.043],[0.294,0.813,0.077,0]];
          blade(horn,'head',glacier,axis,0.97);
          blade(horn,'head',gold,axis.slice(0,3).map(([x,y,z,r],i)=>[x,y,z+r*0.88,i===2?0:r*0.26]),0.41,true);
          if (!baby && outer) {
            for (const [x,h,z,dx,dy] of [[0.299,0.351,-0.14,0.045,0.359],[0.529,0.45,-0.19,0.055,0.49],[0.611,0.539,-0.21,0.418,0.158]]) {
              blade(horn,'head',[marine,0x00c5dc,snow],[[x,h,z,0.06],[x+dx*0.74,h+dy*0.56,z+0.017,0.036],[x+dx,h+dy,z+0.133,0]],0.74);
            }
          }
          if (spirit) {
            const [x,h,z] = axis.at(-1);
            glow(horn,ice,0.189,x,h,z);
            blade(horn,'head',[ice,snow],[[x,h+0.016,z,0],[x,h+0.089,z,0.021],[x,h+0.19,z,0]],0.72,true);
          }
        }
        // 从颊侧到肩胛的逆风鬃毛
        for (let i=0;i<(baby ? 3 : 6);i++) {
          const lock = group(neck,0,rise-0.119-i*0.105,0.161-i*0.026);
          const length = (0.445+0.119*Math.sin(i*0.91))*(spirit?1.32:1);
          blade(lock,'belly',i%2 ? glacier : pearl,[[0,0,0,0.08],[s*0.245,-0.099,0.025,0.147],[s*length,-0.002,-0.194,0.079],[s*(length+0.085),0.148,-0.455,0]],0.94);
        }
        // 肋侧压出反向的冰蓝纹，随胸腔转动
        for(let i=0;i<3;i++) {
          const flank = group(chest,0,0,-0.116*i);
          blade(flank,'belly',i===1 ? gold : glacier,[[s*0.323,-0.115,0.164,0],[s*0.356,0.016,0.053,0.035],[s*0.311,0.174,-0.058,0.023],[s*0.217,0.305,-0.146,0]],0.81);
        }
        for (const front of [true,false]) {
          const leg = group(chest,s*0.193,0.018,front ? 0.42 : -0.438);
          const length = y+(front ? 1:-1)*(-chest.rotation.x*0.4);
          leg.scale.y = length+0.048;
          leg.rotation.x = spirit ? (front ? (s>0 ? -0.61 : -1.02) : (s>0 ? 0.89 : 0.61)) : -chest.rotation.x+(front ? 0.24 : -0.226)*s;
          const bend = front ? 0.077 : -0.141;
          hull(leg,'belly',[night,marine,0x9ec9e9,0xffffff],[
            [-0.93,0.052,0.059,0.042],[-0.773,0.044,0.05,0.023],[-0.535,0.068,0.068,bend],[-0.36,0.083,0.105,bend*0.4],[-0.146,0.14,0.187,0.015],[0.156,0.113,0.166],[0.213,0,0]],8);
          hull(leg,'belly',[night,0x12244c,ice],[[-1.02,0.089,0.099,0.082],[-0.926,0.069,0.076,0.049],[-0.877,0.048,0.048,0.03]],8);
          blade(leg,'belly',gold,[[0,-0.82,0.082,0],[0,-0.711,0.096,0.054],[0,-0.508,bend+0.085,0]],0.39);
        }
        if (spirit) {
          const veil = group(neck,s*0.178,0.361,-0.066);
          veils.push(veil);
          const arc = group(body,0,1.581,-0.532);
          for(let i=0;i<2;i++) {
            blade(arc,'tail',i ? gold : glacier,[[s*0.163,-0.775,0,0],[s*0.744,-0.489,0,0.058],[s*(1.008-i*0.106),0.032,0,0.094-i*0.062],[s*0.935,0.502,0,0.057-i*0.041],[s*(0.714-i*0.189),0.891,0,0]],0.52);
          }
          glow(arc,ice,0.227,s*0.931,0.502,0.071);
          for (let i=0;i<3;i++) {
            blade(veil,'tail',[0x153373,0x1081cf,0x20e8ff,snow],[[0,0,0,0.031],[s*0.31,0.05-i*0.095,-0.423,0.094],[s*0.722,0.408-i*0.185,-0.98,0.067],[s*(0.952+i*0.13),0.463-i*0.173,-1.237,0.021],[s*(1.051+i*0.136),0.729-i*0.244,-1.389,0]],0.47);
          }
        }
      }
      blade(crest,'head',[night,marine,ice],[[0,-0.176,0.436,0],[0,0.089,0.326,0.105],[0,0.27,0.161,0.063],[0,0.49,-0.078,0]],0.82);
      blade(crest,'head',gold,[[0,-0.101,0.431,0],[0,0.096,0.412,0.033],[0,0.292,0.197,0]],0.45,true);
      for (let i=0;i<3;i++) blade(neck,'belly',i===1?gold:glacier,[[0,0.33-i*0.106,0.296,0.068],[0,0.19-i*0.094,0.363,0.157],[0,-0.149-i*0.116,0.27,0]],0.518);
      tail.position.set(0.338,y+0.16,-0.606);
      for(let i=0;i<4;i++) blade(tail,'tail',i%2?pearl:glacier,[[0,0,0,0.084],[0.221,0.073-i*0.052,-0.23,0.109],[0.426,0.213-i*0.095,-0.395,0.07],[0.484+i*0.048,0.487-i*0.16,-0.62,0]],0.74);
      if (spirit) {
        const frost = group(R.g,0,0.021,0);
        ring(frost,ice,0.774,0.009).rotation.x = Math.PI/2;
        for (let i=0;i<21;i++) {
          const shard = group(frost);
          shard.rotation.y = i*2.39;
          const r = 0.55+i%5*0.085;
          blade(shard,'tail',glacier,[[0,0,r,0],[0,0.069,r,0.061],[0,0.14+i%4*0.091,r+0.19,0]],0.87);
        }
        K.fx(frost);
      }
      R.update = t => {
        tail.rotation.z = 0.134*Math.sin(t*2);
        veils.forEach((v,i)=>{v.rotation.x=0.124*Math.sin(t*2+i)});
      };
      return R;
    }
  };
})();
