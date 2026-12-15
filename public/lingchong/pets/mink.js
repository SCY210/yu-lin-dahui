/* 紫电灵貂 — 常见雷属性灵宠（2026-12-15 宗主：50 灵蛋里补一只常见的雷属性）。细长的貂身、圆耳、蓬松长尾，
   淡紫绒毛配奶白口鼻和肚皮，身侧和尾尖有金色闪电纹；化形后踏着紫色雷云，尾巴分成两条电尾。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.mink = {
    label: '紫电灵貂', name: '小闪', element: '雷',
    voice: { pitch: 1650, type: 'square' },
    egg: { shell: 0xb9a6ee, spot: 0x5b3fb0, glow: 0xffe36a },   /* 淡紫的绒毛、深紫的斑、金色的电光 */
    hatchLine: '吱！噼啪～小闪来报到！',
    lines: {
      head: ['吱～', '耳朵一竖，电就来了', '今晚打几局？', '摸头会起静电哦'],
      belly: ['肚子软软的，别挠！', '嘻嘻，好痒', '噼啪～被你电到了吧'],
      wing: ['圆耳朵灵得很', '听见球拍响了', '别捏耳朵啦'],
      tail: ['尾巴带电，小心！', '滋啦～', '别拽尾巴，会炸毛的'],
      pet: ['呼噜…', '主人的手暖暖的', '再顺顺毛嘛'],
      eat: ['吧唧吧唧', '电力补满！', '灵果最好吃了'],
      catch: ['闪电一扑，接住啦！', '比球还快！', '再来一个！'],
      win: ['快如闪电，又赢啦！', '主人好厉害！'],
      night: ['Zzz…（噼啪）']
    },
    stageNotes: {
      baby: '圆滚滚的小貂崽：淡紫绒毛、奶白口鼻，一对圆耳竖得高高的，短尾巴末端噼啪冒着小电花。',
      adult: '细长灵巧的貂身，身侧两道金色闪电纹，蓬松长尾末端折成一道闪电，额头一枚金色电纹。',
      ascend: '脚踏紫色雷云，长尾分成两条发光的电尾，周身绕着跳动的金色电弧。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      const fur=[0x3d2b72,0x7c62cc,0xb9a5f2,0xe9e0ff], deep=[0x2a1d58,0x5a43a8,0x8c74dc];
      const cream=[0x9c8fb9,0xf1eaff,0xfffaf3,0xfffdf8], ink=[0x1a1438,0x2f2463];
      const arc=[0xff9c16,0xffd84a,0xfff6c2], arcHot=[0xffc22e,0xfff39a,0xffffff];
      const h=baby?.3:.44, len=baby?.42:.74;
      R.g.userData.modelId='mink';
      R.g.scale.setScalar(baby?1.12:spirit?.92:1);
      R.hover=false;
      // 头：圆额、短吻，奶白口鼻向两颊铺开
      head.position.set(0,h+(baby?.36:.36),len*(baby?.78:.98));
      head.scale.setScalar(baby?1.08:.98);
      hull(head,'head',fur,[[-.3,0,0,.11],[-.262,.214,.22,.08],[-.17,.318,.3,.04],[-.06,.36,.33,.01],
        [.06,.352,.326,-.01],[.17,.3,.282,-.03],[.26,.2,.19,-.05],[.3,0,0,-.06]],26);
      hull(head,'head',cream,[[-.25,0,0,.27],[-.21,.16,.12,.3],[-.13,.2,.14,.3],[-.04,.16,.12,.28],[.02,0,0,.25]],16);
      // 鼻子、嘴
      orb(head,'head',[0x7a2d4a,0xe8728f,0xffb3c4],0,-.12,.43,.05,.035,.035,2,12);
      blade(head,'head',[0x3a1d34],[[-.045,-.2,.405,0],[0,-.182,.42,.006],[.045,-.2,.405,0]],.6,false,2);
      jaw.position.set(0,-.22,.2);
      orb(jaw,'head',cream,0,-.02,.13,.12,.05,.11,7,14);
      R.mouth.position.set(0,-.235,.42);
      R.top.position.set(0,.42,0);
      R.hand.position.set(-.26,.12,len*.8);
      // 金色额纹：一道小闪电
      if(!baby)blade(head,'head',arc,[[-.035,.33,.2,0],[.04,.25,.28,.03],[-.03,.2,.31,.028],[.035,.11,.345,0]],.4,false,2);
      const ears=[],legs=[],tails=[];
      for(const s of [-1,1]){
        gaze(s,.155,.02,.29,baby?.085:.084,0xffcf3a,.45,baby?.06:.14,baby?1.08:.98);
        // 腮边的短绒
        for(let i=0;i<5;i++)tuft(head,'head',cream,[s*.2,-.08-i*.025,.15],[s*.3,-.1-i*.03,.12],[s*(.36+.02*i),-.12-i*.035,.02],.05);
        // 圆耳
        const ear=wing(head,s,s*.2,.25,-.04);ears.push(ear);
        ear.rotation.z=-s*.25;
        orb(ear,'wing',deep,s*.03,.07,0,.11,.12,.06,7,14);
        orb(ear,'wing',[0x9b7fc9,0xf3c6e6,0xffe4f2],s*.03,.075,.035,.075,.085,.03,7,12);
        if(!baby)blade(ear,'wing',arc,[[s*.03,.17,.02,0],[s*.06,.21,.02,.012],[s*.04,.26,.02,0]],.5,false,3);
        // 胡须
        for(let i=0;i<3;i++)blade(head,'head',[0xf4efff],[[s*.08,-.12-i*.02,.39,.004],[s*.24,-.1-i*.035,.42,.003],[s*.4,-.08-i*.06,.36,0]],1,false,2);
        // 腿：短而有力，奶白爪尖
        for(const front of [-1,1]){
          const leg=group(body,s*(baby?.16:.15),h,len*front*(baby?.5:.62));
          legs.push({leg,phase:s*front});
          hull(leg,'belly',deep,[[-h+.03,0,0,.05],[-h+.07,.08,.09,.05],[-h*.55,.085,.095,.02],[-h*.2,.11,.13,0],[.12,.13,.16,0],[.22,0,0,0]],12);
          orb(leg,'belly',cream,0,-h+.06,.06,.085,.06,.11,7,12);
          for(let i=-1;i<2;i++)orb(leg,'belly',[0xe8def8,0xffffff],i*.04,-h+.035,.15,.022,.02,.03,2,8);
        }
        // 身侧金色闪电纹
        if(!baby){
          const z0=len*.45,y0=h+.08;
          for(const [dz,k] of [[0,1],[-.36,.75]])blade(body,'belly',arc,[[s*.262,y0+.13*k,z0+dz,0],[s*.29,y0+.01,z0+dz-.12,.06*k],[s*.295,y0+.08*k,z0+dz-.2,.055*k],[s*.262,y0-.11*k,z0+dz-.36,0]],.25,false,2);
        }
      }
      // 身体：细长的貂身，奶白肚皮
      const spine=group(body,0,h,0);
      hull(spine,'belly',fur,[[-.24,0,0,.05],[-.2,.2,len*.74,.03],[-.07,.255,len*.96,0],
        [.08,.26,len,0],[.2,.21,len*.86,-.02],[.26,0,0,-.03]],22);
      hull(spine,'belly',cream,[[-.245,0,0,.12],[-.21,.14,len*.58,.14],[-.1,.17,len*.58,.18],[-.03,0,0,.2]],16);
      // 颈部的绒毛把头和身体连起来
      for(let i=0;i<8;i++){
        const a=i/7*Math.PI-Math.PI/2,x=Math.sin(a)*.16;
        wisp(body,'belly',i%2?fur:cream,[[x,h+.1,len*.72],[x*1.2,h+.2,len*.86],[x*1.1,h+.26,len*.98],[x*.8,h+.22,len*1.05]],.09);
      }
      // 尾巴：蓬松长尾，末端金色闪电
      tail.position.set(0,h+.05,-len*.9);
      const tailCount=spirit?2:1;
      for(let k=0;k<tailCount;k++){
        const t=group(tail),side=tailCount>1?(k?1:-1):0;
        t.rotation.y=side*.38;
        tails.push(t);
        const L=baby?.55:1;
        blade(t,'tail',spirit?[0x3d2b72,0x8a70de,0xc9b8ff,0xfff0a6]:[0x3d2b72,0x7c62cc,0xb9a5f2,0xd8ccff],
          [[0,0,0,.13],[0,.12*L,-.25*L,.18],[0,.32*L,-.5*L,.2],[0,.58*L,-.62*L,.17],[0,.82*L,-.58*L,.11],[0,.98*L,-.46*L,0]],.9,false,0);
        if(!baby){
          // 末端折成闪电
          blade(t,'tail',arc,[[0,.84,-.6,0],[0,1.06,-.5,.09],[0,1.02,-.32,.08],[0,1.24,-.22,.07],[0,1.44,-.02,0]],.45,false,2);
          if(spirit)glow(t,0xffe76a,.3,0,1.2,-.3);
        }else{
          blade(t,'tail',arc,[[0,.5,-.36,0],[0,.6,-.3,.03],[0,.58,-.22,.025],[0,.66,-.16,0]],.5,false,3);
        }
      }
      // 化形：雷云托身，周身电弧
      const sparks=[];
      if(spirit){
        for(let i=-2;i<=2;i++)orb(body,'belly',[0x2a1d5e,0x6b55c8,0xd8ccff],i*.24,-.04,(i%2)*.18,.28,.08+(i%2?.02:0),.7,7,10);
        for(let i=0;i<5;i++){
          const sp=group(body,0,h+.15,0);sp.rotation.y=i*Math.PI*2/5;sparks.push(sp);
          blade(sp,'tail',arcHot,[[.5,-.05,0,0],[.6,.1,.05,.035],[.55,.18,.02,.03],[.68,.36,.06,0]],.5,false,3);
        }
        jewel(head,'head',0,.3,.26,.024,0xffe14a);
        glow(head,0xd9c4ff,.3,0,.05,.1);
      }
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        step+=dt*(7+speed*6);
        for(const {leg,phase} of legs)leg.rotation.x=speed*.5*phase*Math.sin(step);
        tails.forEach((v,i)=>{v.rotation.z=Math.sin(t*2.6+i)*(state.sleep?.03:.16);v.rotation.x=.08*Math.cos(t*2.6+i);});
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.3+.12*Math.sin(i+t*2.8)**9;});
        sparks.forEach((v,i)=>{v.rotation.y+=dt*1.4;v.visible=Math.sin(t*9+i*2.1)>-.3;});
      };
      return finish();
    }
  };
})();
