/* 凿齿 · 凶水首领战第五关（2026-12-15）。凿形长牙，一手雷盾一手长矛；举盾与挺矛各有姿势。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.zaochi = {
    label: '凿齿', name: '凿齿', element: '雷',
    voice: { pitch: 540, type: 'square' },
    egg: { shell: 0x4b5478, spot: 0xffcf45, glow: 0xb8a4ff },
    hatchLine: '铛！小雷盾先顶开蛋壳，两颗长牙跟着冒了头。',
    lines: {
      head: ['别碰牙，凿得动石头的！', '嗯？要比力气吗', '头盔歪了没有？'],
      belly: ['肚子是软的，盾是硬的', '哈哈别挠', '吃饱了才举得动盾'],
      wing: ['盾在左，矛在右！', '看我挺矛！', '举盾——稳住！'],
      tail: ['短尾巴也会放电哦', '别揪，会噼啪'],
      pet: ['呼……好舒服', '主人的手比盾还暖'],
      eat: ['咔嚓！长牙咬得最快', '嗝～'],
      catch: ['盾一挡，接住啦！', '矛尖挑球，稳！'],
      win: ['雷盾不破！', '主人好厉害！'],
      night: ['Zzz…（盾上还亮着一点雷纹）']
    },
    stageNotes: {
      baby: '幼崽 · 两颗小凿牙刚冒头，抱着锅盖大的小雷盾和一根短矛。',
      adult: '成年 · 凿形长牙垂过下巴，铜盾上盘着雷纹，长矛挂着紫缨。',
      ascend: '化形 · 戴雷纹铜盔，矛尖化作闪电，身后六面雷鼓绕成一圈。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail}=R;
      const P=(b,a,s)=>baby?b:spirit?s:a;
      // 雷云色的皮毛，浅褐口鼻，铜甲与紫色雷纹。
      const fur=[0x1b1d33,0x343a5e,0x5d6690,0x8d97bd], tan=[0x6f5a63,0xc9a99a,0xf0dccb];
      const dark=[0x0f1022,0x22253f,0x3a3f63], bronze=[0x4d2414,0xa1602b,0xf0b866,0x8c4a22];
      const ivory=[0xa99880,0xf2e6cf,0xfffcf2], violet=[0x2c1458,0x6d3fd8,0xc6a8ff];
      const bolt=[0xffb43a,0xfff08a,0xffffff], plum=[0x2a1236,0x6a2f74,0xb05aa8];
      R.g.userData.modelId='zaochi';
      R.hover=false;R.lift=0;
      // 幼崽头大、手里还举着矛，跳得低一点免得矛尖出画。
      R.bouncy=P(.92,.85,.85);
      const legL=P(.2,.4,.43), torsoH=P(.4,.64,.68), hr=P(.36,.31,.31);
      const top=legL+torsoH;
      R.g.scale.setScalar(P(1.18,1,.94));
      R.centerY=top*.62;
      // 躯干：圆肚，背略后仰。
      const trunk=group(body,0,legL,0);
      hull(trunk,'belly',fur,[[-.04,0,0,.02],[.03,.24,.22,.02],[torsoH*.32,.31,.29,.04],[torsoH*.62,.3,.26,.01],
        [torsoH*.88,.24,.2,-.02],[torsoH,.13,.13,-.03],[torsoH+.04,0,0,-.03]],20);
      orb(trunk,'belly',tan,0,torsoH*.4,.13,.22,torsoH*.36,.17,0,18);
      // 胸前和两肋的短毛，顺着肚子往下翻。
      for(const s of [-1,1])for(let i=0;i<5;i++){
        const y=torsoH*(.86-i*.13),x=.17+.03*Math.sin(i);
        wisp(trunk,'belly',fur,[[s*x*.6,y,.12],[s*x,y-.02,.2],[s*(x+.07),y-.1,.12],[s*(x+.1),y-.16,-.02]],.07);
      }
      const legs=[];
      for(const s of [-1,1]){
        const leg=group(body,s*.15,legL,.01);
        legs.push({leg,s});
        hull(leg,'belly',dark.concat(fur.slice(1)),[[-legL,0,0,.05],[-legL+.03,.11,.14,.05],[-legL*.55,.11,.11,.01],
          [-.02,.13,.13,0],[.08,0,0,0]],14);
        orb(leg,'belly',dark,0,-legL+.05,.07,.12,.075,.15,2,14);
        for(let i=-1;i<=1;i++)orb(leg,'belly',ivory,i*.055,-legL+.035,.2-Math.abs(i)*.02,.03,.03,.035,2,8);
      }
      if(!baby){
        // 铜腰带和雷纹带扣。
        blade(trunk,'belly',bronze,Array.from({length:13},(_,i)=>{
          const a=i/12*Math.PI*2;return [.315*Math.sin(a),torsoH*.18+.01*Math.cos(a),.285*Math.cos(a)+.035,.032];
        }),.7,false,3);
        orb(trunk,'belly',bronze,0,torsoH*.19,.33,.075,.06,.03,3,14);
        blade(trunk,'belly',bolt,[[-.03,torsoH*.23,.36,0],[.02,torsoH*.2,.365,.012],[-.015,torsoH*.17,.365,.012],[.03,torsoH*.13,.36,0]],.6,true);
      }
      // 头：大圆脑袋、短口鼻、两颗凿牙。
      head.position.set(0,top+hr*.62,.05);
      head.scale.setScalar(P(1.25,1.08,1.06));
      orb(head,'head',fur,0,0,0,hr,hr*.93,hr*.92,0,26);
      orb(head,'head',tan,0,-hr*.34,hr*.62,hr*.56,hr*.4,hr*.43,0,20);
      orb(head,'head',[0x150f1c,0x3b2a38,0x6a5060],0,-hr*.16,hr*1.02,hr*.2,hr*.13,hr*.11,2,14);
      orb(head,'head',[0xffffff],-hr*.06,-hr*.1,hr*1.1,hr*.05,hr*.03,hr*.02,2,8);
      jaw.position.set(0,-hr*.62,hr*.55);
      orb(jaw,'head',tan,0,0,.02,hr*.34,hr*.16,hr*.28,0,14);
      R.mouth.position.set(0,-hr*.6,hr*.95);
      R.top.position.set(0,hr*1.05,0);
      // 凿牙：扁平、平口，从上唇垂下。
      const tooth=P(.13,.36,.42);
      for(const s of [-1,1]){
        const x=s*hr*.17, z=hr*.93;
        blade(head,'head',ivory,[[x,-hr*.42,z,.032],[x,-hr*.42-tooth*.35,z+.01,.04],[x,-hr*.42-tooth*.8,z+.015,.044],
          [x,-hr*.42-tooth,z+.008,.042],[x,-hr*.42-tooth-.015,z,.018],[x,-hr*.42-tooth-.02,z-.004,0]],.42,false,2);
        if(!baby)blade(head,'head',bronze,Array.from({length:9},(_,i)=>{
          const a=i/8*Math.PI*2;return [x+.05*Math.sin(a),-hr*.5-.012*Math.cos(a),z+.012+.025*Math.cos(a),.012];
        }),.8,false,3);
        gaze(s,hr*.44,hr*.12,hr*.84,P(.095,.075,.075),0xffc43c,.44,P(.06,.14,.17),P(1.12,.86,.8));
        // 粗眉毛，成年后往上挑。
        blade(head,'head',dark,[[s*hr*.18,hr*.38,hr*.86,0],[s*hr*.34,hr*(baby?.4:.43),hr*.8,.03],[s*hr*.6,hr*(baby?.36:.5),hr*.6,0]],.6,false,0);
        // 圆耳。
        const ear=group(head,s*hr*.74,hr*.62,-hr*.1);
        ear.rotation.z=-s*.5;
        orb(ear,'head',fur,0,0,0,hr*.24,hr*.27,hr*.12,0,14);
        orb(ear,'head',plum,0,-hr*.02,hr*.07,hr*.15,hr*.17,hr*.05,2,12);
        // 腮毛向后翻。
        for(let i=0;i<5;i++){
          const y=hr*(.05-.13*i);
          wisp(head,'head',fur,[[s*hr*.7,y,hr*.3],[s*hr*1.0,y-.02,hr*.2],[s*hr*1.08,y-.06,-hr*.1],[s*hr*(1.15+.05*Math.sin(i)),y-.04,-hr*.45]],.07);
        }
      }
      // 额前雷纹。
      if(!baby)blade(head,'head',bolt,[[-.03,hr*.72,hr*.7,0],[.03,hr*.58,hr*.82,.016],[-.025,hr*.5,hr*.88,.016],[.035,hr*.36,hr*.95,0]],.55,true);
      else orb(head,'head',bolt,0,hr*.55,hr*.82,.035,.035,.02,4,10);
      // 头顶短鬃。
      for(let i=-2;i<=2;i++)tuft(head,'head',fur,[i*.05,hr*.88,hr*.1],[i*.07,hr*1.08,-hr*.05],[i*.09,hr*1.05,-hr*.4],.07);
      if(spirit){
        // 雷纹铜盔：盔沿、护额和两道闪电盔缨。
        blade(head,'head',bronze,Array.from({length:17},(_,i)=>{
          const a=-1.9+i/16*3.8;return [hr*.98*Math.sin(a),hr*.5+.04*Math.cos(a),hr*.92*Math.cos(a),.04];
        }),.7,false,3);
        orb(head,'head',bronze,0,hr*.72,0,hr*.86,hr*.42,hr*.84,3,22);
        jewel(head,'head',0,hr*.64,hr*.86,.045,0x8f5bff);
        for(const s of [-1,1])blade(head,'head',bolt,[[s*hr*.4,hr*.95,0,.03],[s*hr*.62,hr*1.3,-.05,.04],[s*hr*.48,hr*1.38,-.07,.03],
          [s*hr*.75,hr*1.72,-.12,.025],[s*hr*.6,hr*1.75,-.14,.02],[s*hr*.85,hr*2.08,-.2,0]],.5,true);
      }
      // 双臂：左手雷盾，右手长矛。页面按 wings 摆动双臂。
      const arms=[];
      const shoulderY=legL+torsoH*.8;
      let spear,shield;
      for(const s of [-1,1]){
        const arm=wing(body,s,s*.3,shoulderY,.02);
        arms.push(arm);
        const len=P(.24,.4,.42);
        blade(arm,'wing',fur,[[0,0,0,.1],[s*.07,-len*.4,.03,.09],[s*.09,-len*.8,.08,.085],[s*.08,-len,.12,.09]],.95,false,0);
        orb(arm,'wing',dark,s*.08,-len-.02,.13,.095,.09,.1,2,14);
        if(!baby)orb(arm,'wing',bronze,s*.03,-.02,0,.15,.12,.15,3,16);
        const hand=group(arm,s*.08,-len-.02,.13);
        if(s>0){
          shield=group(hand,s*.1,.02,.06);
          shield.rotation.y=s*.95;
          const sr=P(.27,.36,.4);
          orb(shield,'wing',bronze,0,0,0,sr,sr,.06,3,26);
          orb(shield,'wing',violet,0,0,.035,sr*.8,sr*.8,.04,2,24);
          blade(shield,'wing',bronze,Array.from({length:25},(_,i)=>{
            const a=i/24*Math.PI*2;return [sr*.92*Math.cos(a),sr*.92*Math.sin(a),.05,.028];
          }),.8,false,3);
          // 回旋雷纹：螺旋向心收拢。
          blade(shield,'wing',bolt,Array.from({length:14},(_,i)=>{
            const a=i*.62,r=sr*(.66-.045*i);return [r*Math.cos(a),r*Math.sin(a),.08,i===13?0:.018];
          }),.5,true);
          orb(shield,'wing',bronze,0,0,.08,sr*.14,sr*.14,.04,3,14);
          for(let i=0;i<4;i++){const a=i*Math.PI/2+.78;orb(shield,'wing',bronze,sr*.8*Math.cos(a),sr*.8*Math.sin(a),.075,.025,.025,.02,3,8);}
          if(spirit)glow(shield,0xb39cff,sr*.9,0,0,.1);
          R.hand.position.set(s*.38,shoulderY-len,.3);
        }else{
          spear=group(hand,0,0,0);
          const up=P(.5,.95,1),down=P(.26,.5,.52);
          blade(spear,'wing',[0x3b1f17,0x7a4529,0xa86a3c],[[0,-down,0,.022],[0,0,0,.026],[0,up,0,.024]],.9,false,2);
          for(const y of [-down,up*.08,up*.92])blade(spear,'wing',bronze,[[0,y-.025,0,.03],[0,y,0,.034],[0,y+.025,0,.03]],.9,false,3);
          // 矛头：铜叶刃，化形时化作闪电。
          const tip=spirit?bolt:bronze;
          blade(spear,'wing',tip,[[0,up,0,.03],[0,up+.08,0,.07],[0,up+.2,0,.06],[0,up+.34,0,0]],.3,spirit,spirit?undefined:3);
          if(spirit){
            blade(spear,'wing',bolt,[[0,up+.05,0,.02],[.07,up+.16,0,.02],[-.04,up+.22,0,.018],[.05,up+.33,0,0]],.4,true);
            glow(spear,0xfff0a0,.2,0,up+.18,0);
          }
          // 紫缨。
          for(let i=0;i<5;i++){
            const a=i/5*Math.PI*2;
            wisp(spear,'wing',plum,[[0,up-.01,0],[.05*Math.cos(a),up-.06,.05*Math.sin(a)],[.08*Math.cos(a),up-.14,.08*Math.sin(a)],[.07*Math.cos(a),up-.22,.07*Math.sin(a)]],.04);
          }
          spear.rotation.z=-s*.08;
        }
      }
      // 短尾，尾尖一撮电光。
      tail.position.set(0,legL+torsoH*.25,-.27);
      const stub=group(tail);
      blade(stub,'tail',fur,[[0,0,0,.08],[0,.05,-.12,.09],[0,.14,-.2,.06],[0,.22,-.2,0]],.9,false,0);
      for(let i=-1;i<=1;i++)wisp(stub,'tail',spirit?violet:dark,[[0,.15,-.2],[i*.04,.24,-.22],[i*.07,.3,-.18],[i*.08,.34,-.12]],.04);
      let drums=null;
      if(spirit){
        // 背后六面雷鼓连成一圈，慢慢转动。
        drums=K.fx(group(body,0,legL+torsoH*.95,-.42));
        const rr=.7;
        blade(drums,'tail',bronze,Array.from({length:33},(_,i)=>{const a=i/32*Math.PI*2;return [rr*Math.cos(a),rr*Math.sin(a),0,.018];}),.8,false,3);
        for(let i=0;i<6;i++){
          const a=i/6*Math.PI*2,d=group(drums,rr*Math.cos(a),rr*Math.sin(a),0);
          orb(d,'tail',[0x5c1622,0xb4363a,0xe9714d],0,0,0,.12,.12,.07,2,16);
          orb(d,'tail',[0xf4e3c4,0xfff7e6],0,0,.06,.1,.1,.02,2,16);
          blade(d,'tail',bolt,[[-.04,.05,.085,0],[.02,.01,.088,.012],[-.02,-.01,.088,.012],[.04,-.05,.085,0]],.5,true);
        }
        glow(drums,0xb7a2ff,.5,0,0,-.02);
      }
      let step=0,thrust=0,guard=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0),act=state.act,p=state.phase||0;
        step+=dt*(5+speed*5);
        for(const {leg,s} of legs)leg.rotation.x=speed*.5*s*Math.sin(step);
        // 出招挺矛，受击和闪避时举盾。
        const k=Math.min(1,dt*10);
        thrust+=(((act==='lunge'||act==='whiff')?Math.sin(Math.min(1,p*1.4)*Math.PI):act==='cast'?.5:0)-thrust)*(dt?k:1);
        guard+=(((act==='hurt'||act==='dodge'||act==='buff')?1:0)-guard)*(dt?k:1);
        arms[0].rotation.x=-.25*Math.sin(t*1.7)*.2-1.15*thrust;
        arms[1].rotation.x=-.05*Math.sin(t*1.7+1)-.95*guard;
        spear.rotation.x=2.5*thrust;
        shield.rotation.y=.95-.7*guard;
        stub.rotation.z=(state.sleep?.03:.18)*Math.sin(t*3.1);
        if(drums)drums.rotation.z=t*.35;
      };
      return finish();
    }
  };
})();
