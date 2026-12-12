/* 《西山经》章莪山。独脚、白喙、青羽赤纹，飞羽按腕骨展开。 */
(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.bifang = {
    label: '焚霄毕方', name: '燎原', element: '火', tier: 'gift',
    voice: { pitch: 1260, type: 'triangle' },
    egg: { shell: 0x287a98, spot: 0xfe5442, glow: 0xffc257 },
    hatchLine: '长空万里，且看我先行。',
    lines: {
      head: ['看准风向。'], belly: ['薪火未尽。'], wing: ['翼下即是燎原之势。'],
      tail: ['火痕所指，便是去路。'], catch: ['风起之前，我早已看清落点。'],
      win: ['再上九霄！'], night: ['留一星火给你照路。']
    },
    stageNotes: { baby:'玄翎初燃，收翼蓄势。', adult:'独足临风，丹火顺着羽脊流动。', ascend:'破云俯冲，翼尖拖出熔金焰迹。' },
    build(K,stage) {
      const { R,baby,spirit,group,wing,hull,blade,eye,glow } = K.sculpt(stage);
      const { body,head,tail,crest } = R;
      const black = 0x080c20, cobalt = 0x183a68, sea = 0x0096ae, hot = 0xff3511, gold = 0xffab20;
      const steel = [black,cobalt,sea,0x68f7fb], flame = [0x850327,hot,gold,0xfff2af], brass = [0x4c1026,0xf28520,0xffef8e];
      const y = baby ? 0.618 : spirit ? 0.937 : 1.034;
      R.g.scale.setScalar(baby ? 0.92 : spirit ? 0.84 : 1);
      R.g.userData.modelId = 'bifang';
      R.centerY = y;
      R.lift = spirit ? 0.24 : 0;
      const breast = group(body,0,y,0);
      breast.rotation.x = baby ? 0.76 : spirit ? 1.21 : 0.34;
      hull(breast,'belly',[black,cobalt,0x196181,black],[[-0.661,0,0],[-0.375,0.233,0.239],[-0.032,0.356,0.349],[0.223,0.387,0.312],[0.45,0.193,0.207],[0.561,0,0]]);
      const rise = baby ? 0.373 : spirit ? 0.21 : 0.743;
      const z = baby ? 0.409 : spirit ? 0.701 : 0.357;
      head.position.set(0,y+rise,z);
      head.scale.setScalar(baby ? 1.11 : spirit ? 1.025 : 0.939);
      hull(body,'belly',steel,[[y-0.144,0,0,0.04],[y+0.041,0.19,0.189,z*0.49],[y+rise*0.72,0.146,0.207,z*0.79],[y+rise,0.181,0.219,z],[y+rise+0.139,0,0,z]]);
      hull(head,'head',[0x03091c,0x12304e,0x058198,black],[[-0.251,0,0,0.057],[-0.177,0.231,0.225,0.022],[0.019,0.306,0.349],[0.207,0.228,0.252,-0.047],[0.291,0,0,-0.138]]);
      // 喙根宽而厚，上喙压住下喙，最前端回钩
      const tip = baby ? 0.566 : 0.732;
      blade(head,'head',[0x9ca9c2,0xffffef,0xfdffed,0xcfdbef,0x475975],
        [[0,0.015,0.212,0.132],[0,-0.024,0.358,0.122],[0,-0.051,tip-0.129,0.066],[0,-0.115,tip-0.023,0.038],[0,-0.195,tip,0]],0.99);
      R.jaw.position.set(0,-0.151,0.192);
      blade(R.jaw,'head',[black,0xb7c9d6,0xfff6d5],[[0,0,0,0.078],[0,0,0.178,0.092],[0,0.023,tip-0.307,0.041],[0,0.037,tip-0.244,0]],0.51);
      R.mouth.position.set(0,-0.161,tip);
      R.top.position.y = baby ? 0.516 : 0.753;
      R.hand.position.set(0.39,y,0.28);
      const coals = [];
      for(const s of [-1,1]) {
        eye(s,0.168,0.003,0.28,0.888,0xffae12,0.57);
        const feather = (parent,tag,colors,coords,d,lit) =>
          blade(parent,tag,colors,coords.map(([x,...rest])=>[x*s,...rest]),d,lit);
        feather(head,'head',[0x6a0321,hot,0xff8215],[[0.029,-0.008,0.365,0.029],[0.182,0.105,0.309,0.059],[0.315,0.205,0.007,0.059],[0.385,0.378,-0.278,0]],0.79);
        feather(head,'head',brass,[[0.078,0.015,0.376,0],[0.214,0.122,0.331,0.019],[0.339,0.229,-0.021,0]],0.65,true);
        for(let i=0;i<3;i++) {
          feather(head,'head',i===1 ? flame : steel,[[0.128,-0.055-i*0.031,0.159,0.11],[0.284,-0.072-i*0.062,0.041,0.073],[0.361-i*0.026,0.012-i*0.092,-0.214,0.045],[0.478-i*0.066,0.136-i*0.113,-0.427,0]]);
        }
        // 胸甲和侧腹羽从锁骨沿胸骨向下交叠
        for(let i=0;i<4;i++) {
          const b = group(breast,0,0.224-i*0.124,0.011);
          b.scale.setScalar(1-i*0.097);
          feather(b,'belly',i%2 ? [black,0x104879,0x32d4e4] : [0x07385b,0x0c8b9b,0xffcc60],
            [[0,-0.159,0.339,0.019],[0.206,-0.032,0.281,0.117],[0.347,0.084,0.063,0.096],[0.392,0.198,-0.205,0]]);
        }
        const w = wing(body,s,s*0.242,y+0.13,0.019);
        const elbow = group(w);
        elbow.rotation.z = s*(baby ? -1.02 : spirit ? -0.216 : -0.655);
        elbow.rotation.y = s*(baby ? 1.031 : spirit ? 0.27 : 0.816);
        elbow.scale.setScalar(baby ? 0.552 : spirit ? 1.104 : 0.872);
        const count = baby ? 6 : spirit ? 10 : 8;
        // 大翼的上缘折向腕骨；外侧飞羽最长，独立的红色羽脊穿过深蓝翼面
        for(let i=0;i<count;i++) {
          const root = group(elbow,s*(0.429-i*0.038),0.165-i*0.029,-0.061-i*0.023);
          root.rotation.z = s*(0.584-i*1.371/(count-1));
          const l = 1.207-0.067*i;
          feather(root,'wing',[black,0x0b2848,0x066a88,i%3 ? 0x42c7e9 : hot],
            [[0,0,0,0.087],[l*0.322,-0.121,0,0.156],[l*0.696,-0.07,-0.078,0.086],[l*0.858,0.005,-0.104,0.052],[l,0.163,-0.11,0]],0.361);
          feather(root,'wing',i%2 ? [0x931024,hot,0xffb120] : [0x1d477e,0x33c6d9,0xc0fcff],
            [[l*0.183,-0.079,0.045,0],[l*0.43,-0.135,0.063,0.033],[l*0.784,-0.033,-0.043,0.02],[l,0.161,-0.104,0]],0.36,true);
          if(spirit && i%2===0) {
            const ember = group(root,s*l*0.719,-0.019,-0.098);
            feather(ember,'wing',flame,[[0,0,0,0.026],[0.17,0.049,0.023,0.058],[0.354,0.172,0.066,0.033],[0.477,0.312,-0.111,0.026],[0.571,0.37,-0.194,0]],0.41,true);
            coals.push(ember);
            glow(ember,hot,0.21,s*0.206,0.087,0.044);
          }
        }
        feather(elbow,'wing',[black,cobalt,sea,0x55dcca],[[0,-0.11,0,0.163],[0.31,0.104,0.043,0.224],[0.616,0.214,0.019,0.103],[0.909,0.516,-0.132,0]],0.74);
        for(let i=0;i<5;i++) {
          const cap = group(elbow,s*(0.059+i*0.082),-0.218+i*0.096,0.143);
          cap.rotation.z = s*(i*0.129-0.318);
          feather(cap,'wing',i%2 ? brass : flame,[[0,0,0,0.024],[0.18,-0.015,0.054,0.062],[0.338,-0.008,0.049,0.043],[0.557,0.107,-0.049,0]],0.58);
        }
      }
      if (spirit) {
        for (const s of [-1,1]) {
          const streamer = group(crest,s*0.095,0.231,-0.146);
          blade(streamer,'head',flame,[[0,0,0,0.037],[s*0.175,0.163,-0.336,0.044],[s*0.4,0.291,-0.694,0.025],[s*0.541,0.57,-1.001,0]],0.53,true);
        }
      }
      for(let i=-1;i<=1;i++) {
        const tuft=group(crest,0,0.161,0.073);
        tuft.scale.setScalar((baby ? 0.66 : 1)*(i ? 0.792 : 1));
        blade(tuft,'head',i ? [black,cobalt,sea] : flame,[[0,-0.105,0.241,0.028],[i*0.091,0.139,0.025,0.104],[i*0.151,0.216,-0.287,0.086],[i*0.19,0.364,-0.628,0.054],[i*0.224,0.622,-0.817,0]],0.669);
      }
      // 直立时显露胸前的熔金脊线
      for (let i=-1;i<=1;i++) {
        const panel = group(breast,i*0.073,-0.07,0.318);
        panel.rotation.z = -i*0.345;
        blade(panel,'belly',[0xffcf56,hot,0x911426],[[0,-0.243,-0.092,0],[0,-0.016,0.037,0.047],[0,0.128,-0.027,0]],0.68,true);
      }
      const foot = group(body,0,0.075,baby ? 0.078 : 0.029);
      foot.name = 'foot';
      if (spirit) { foot.position.set(0,0.426,-0.514);foot.rotation.x=0.76; }
      blade(foot,'belly',[0x842603,0xff7c1d,black,cobalt],[[0,0,0,0.066],[0,y*0.36,-0.139,0.049],[0,y*0.47,-0.114,0.08],[0,y*0.89,0.019,0.115]],0.86);
      for(let i=-1;i<=1;i++) blade(foot,'belly',[0xffbe4b,0xfb7110,black,black],[[0,0,0,0.044],[i*0.108,0.028,0.137,0.046],[i*0.178,-0.007,i?0.191:0.287,0.031],[i*0.193,-0.071,i?0.214:0.324,0]],1.127);
      tail.position.set(0,y-0.123,-0.203);
      for(let i=-2;i<=2;i++) {
        const feather = group(tail,0,0,0);
        feather.scale.setScalar(baby ? 0.57 : spirit ? 1.02 : 0.855);
        feather.rotation.y = i*0.277;
        blade(feather,'tail',i%2 ? steel : flame,[[0,0,0,0.086],[0,-0.17,-0.462,0.131],[0,-0.266,-0.902,0.069],[0,-0.121,-1.34,0.039],[0,(spirit ? 0.24 : -0.02)-i*0.085,-1.687,0]],0.628);
      }
      R.update = t => {
        tail.rotation.z = Math.sin(t*2.39)*0.154;
        coals.forEach((f,i)=>{f.scale.x=0.997+0.153*Math.sin(t*6.5+i*2.74);f.rotation.z=0.079*Math.sin(t*3.2+i)});
      };
      return R;
    }
  };
})();
