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
      const { R, baby, spirit, group, wing, hull, blade, eye, glow, ring, lock, tuft, filigree, jewel, finish } = K.sculpt(stage);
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
      const veils=[], wisps=[], mantles=[], legs=[];
      const deep=[0x132347,0x10618b,0x6cdcfa,0xd7fffd];
      const frost=[0x516f98,0xbdd9ec,0xf8fdff,0xffffff];
      for (const s of [-1,1]) {
        eye(s,0.177,-0.039,0.307,baby ? 0.91 : 0.81,ice,0.58);
        const cut = (colors,pts,depth,lit) => blade(head,'head',colors,pts.map(([x,...rest])=>[s*x,...rest]),depth,lit);
        cut([0x18365b,0x277697,0xf1ffff],[[0.036,-0.032,0.356,0.012],[0.163,0.077,0.293,0.054],[0.306,0.128,0.124,0.06],[0.398,0.239,-0.071,0]]);
        cut([night,marine,ice],[[0.11,-0.096,0.343,0],[0.212,-0.105,0.242,0.036],[0.261,-0.184,0.128,0.018],[0.302,-0.27,0.109,0]]);
        const ear = wing(head,s,s*0.193,0.056,-0.098);
        blade(ear,'wing',pearl,[[0,0,0,0.064],[s*0.178,0.076,-0.078,0.105],[s*0.41,0.094,-0.268,0]],0.69);
        blade(ear,'wing',[night,ice],[[0,0,0.032,0],[s*0.179,0.071,0.019,0.071],[s*0.363,0.097,-0.205,0]],0.21);
        for(let i=0;i<4;i++)tuft(ear,'wing',frost,[s*.04,.012,.033],[s*.149,.013+i*.016,.055],
          [s*(.213+.02*i),.003+i*.018,-.029],.024);
        // 前角锐直，后角横向生出冰枝；四角各由独立角座长出。
        for (const outer of [true,false]) {
          const horn = group(head,s*(outer ? 0.193 : 0.105),0.125,outer ? -0.14 : 0.073);
          horn.name = 'antler';
          horn.scale.set(s*height,height,height);
          const axis = outer ? [[0,0,0,0.114],[0.176,0.297,-0.109,0.084],[0.537,0.453,-0.191,0.071],[0.734,0.65,-0.248,0.052],[0.809,0.997,-0.124,0]]
            : [[0,0,0,0.078],[0.07,0.213,0.005,0.067],[0.282,0.503,-0.033,0.043],[0.294,0.813,0.077,0]];
          blade(horn,'head',glacier,axis,0.97);
          blade(horn,'head',gold,axis.slice(0,3).map(([x,y,z,r],i)=>[x,y,z+r*0.95,i===2?0:r*0.26]),0.41,true);
          for(let j=0;j<(baby?1:3);j++){
            const t=.28+j*.155;
            const band=ring(horn,0xffcf76,(outer?.114:.078)-t*(outer?.029:.011),.009,
              axis[1][0]*t,axis[1][1]*t,axis[1][2]*t);
            band.quaternion.setFromUnitVectors(K.V(0,0,1),K.V(...axis[1]).normalize());
          }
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
        // 额边碎发和向后收的耳下绒
        for(let i=0;i<7;i++){
          const h=.211-.042*i;
          tuft(head,'head',frost,[s*.042,h,-.108],[s*.103,h-.018,-.302],
            [s*(.158+i*.011),h-.132,-.411-.027*Math.cos(i)],.078);
        }
        // 颊绒盖在披肩上，内侧短绒朝下，外层长毛向后翻起。
        for(let i=0;i<5;i++){
          const h=.046-i*.041;
          tuft(head,'head',frost,[s*.151,h,.115],[s*.263,h-.047,.115],
            [s*(.405-i*.026),h+.024-i*.033,-.126],.051);
        }
        const mane=group(neck,0,rise-.102,.092);
        mantles.push(mane);
        for(let row=0;row<3;row++){
          const span=baby?3:5;
          for(let i=0;i<span;i++){
            const t=i/(span-1),h=-rise*.78*t+.04*row;
            const len=(.512+.105*Math.sin(t*3.3+row*.36)-row*.084)*(spirit?1.18:baby?.85:1);
            const z=.031+row*.079-.113*t;
            const colors=row===0?deep:row===1?pearl:frost;
            const end=[s*len,h+.189-.207*t-.063*row+.036*Math.cos(i+row*2),z-.469+.056*row,0];
            const path=[[s*.075,h+.057,z-.037,.003],[s*.245,h-.069,z+.034,.117],
              [s*len*.83,h-.064-.044*t+.032*Math.sin(i+row),z-.164,.089],end];
            if(row===1)lock(mane,'belly',colors,path,.78);
            else blade(mane,'belly',colors,path,.82,false,0);
            tuft(mane,'belly',colors,[s*.183,h+.004,z+.059],[s*(len*.69),h-.162,z-.035],
              [s*(len+.023),h-.054-.105*t,z-.256],.049);
          }
        }
        // 胸毛自锁骨向下交叠，颜色从霜白过渡到淡蓝。
        for(let row=0;row<3;row++)for(let i=0;i<4;i++){
          const x=.019+.052*i,h=rise*.55-.113*row+.018*(i%2),z=.363-.012*i*i-.021*row;
          tuft(neck,'belly',row===2?pearl:frost,[s*x,h+.112,z-.119],
            [s*x*1.41,h-.084,z+.064],[s*x*1.91,h-.34+.048*i+.022*Math.sin(4*i+row),z+.033],.066+.009*Math.cos(i));
        }
        // 枝角上的鎏金包边、悬链和蓝晶坠。
        if(!baby){
          const X=.193+.535*height,Y=.125+.45*height;
          filigree(head,'head',[[s*(.105+.074*height),.125+.224*height,.101,.009],
            [s*.421,.249*height,.131,.009],[s*X,Y,-.107,.01]]);
          jewel(head,'head',s*.421,.249*height-.049,.128,.034,0x04c9f8);
          if(spirit){
            filigree(head,'head',[[s*X,Y,-.107,.007],[s*(X+.135),Y-.045,-.174,.008],[s*(X+.278),Y+.211,-.33,.006]]);
            jewel(head,'head',s*(X+.135),Y-.117,-.174,.049,ice);
          }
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
          legs.push({leg,rest:leg.rotation.x,phase:(front?1:-1)*s});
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
      jewel(crest,'head',0,.116,.411,.042,ice);
      blade(crest,'head',gold,[[0,-0.101,0.431,0],[0,0.096,0.412,0.033],[0,0.292,0.197,0]],0.45,true);
      // 颈后、脊背和尾根的长绒在背面也保持连续。
      for(let i=0;i<8;i++){
        const h=rise*(1-i*.11);
        for(const s of [-1,1])tuft(neck,'belly',i%2?pearl:frost,
          [s*.06,h,-.031],[s*.13,h-.044,-.177],[s*(.16+.066*Math.sin(i)),h-.184,-.398+i*.012],.126);
      }
      for(let i=0;i<5;i++){
        const z=.226-.122*i;
        tuft(chest,'belly',frost,[0,.236,z],[0,.362,z-.111],[0,.379-i*.026,z-.301],.074);
      }
      // 脊侧软毛将颈背衔接到肩胛
      for(const s of [-1,1])for(let i=0;i<6;i++) {
        const h=rise*(.98-.107*i);
        tuft(neck,'belly',pearl,[s*.099,h,-.096],[s*.203,h-.079,-.181],[s*.319,h-.149,-.369],.093);
      }
      if(!baby){
        for(const s of [-1,1])filigree(neck,'belly',[[s*.279,rise*.55,.249,.013],
          [s*.217,rise*.48,.399,.014],[s*.105,rise*.397,.453,.012],[0,rise*.37,.488,.014]]);
        jewel(neck,'belly',0,rise*.37-.061,.489,.067,0x24f6ff);
      }
      tail.position.set(.338,y+.16,-.606);
      for(let i=0;i<7;i++){
        const f=group(tail);
        f.rotation.y=(i-3)*.153;
        f.name='tail-lock';
        wisps.push(f);
        const j=(i%3)*.081;
        lock(f,'tail',i%2?pearl:frost,[[0,0,0,.074],[.195,.044-j,-.229,.136],
          [.379,.189-j,-.381,.113],[.505,.454-1.6*j,-.693,0]],.87);
      }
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
      let stride=0, step=0;
      R.update = (t,dt=0,state={}) => {
        const breeze=state.sleep ? .018 : .054;
        stride+=((state.walkSpeed||0)-stride)*Math.min(1,dt*9);
        step+=dt*(5+stride*6);
        for(const {leg,rest,phase} of legs){
          const swing=phase*Math.sin(step);
          leg.rotation.x=rest+stride*.46*swing;
          leg.position.y=.018+stride*.089*Math.max(0,phase*Math.cos(step));
        }
        mantles.forEach((m,i)=>{m.rotation.x=breeze*Math.sin(2.1*t+i*.38);});
        wisps.forEach((f,i)=>{f.rotation.x=breeze*2.7*Math.sin(t*2.36-i*.48);});
        tail.rotation.z = 0.134*Math.sin(t*2);
        veils.forEach((v,i)=>{v.rotation.x=0.124*Math.sin(t*2+i)});
      };
      return finish();
    }
  };
})();
