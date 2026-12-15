/* 岩甲灵鲮 — 常见土属性灵宠（2026-12-15 宗主：50 灵蛋里补一只常见的土属性）。圆背穿山甲：背上一排排砂岩色鳞甲，
   奶油色的脸和肚皮，尖鼻子、小圆眼、短腿大爪，粗尾巴也覆着鳞；化形后鳞缘透出琥珀光，背脊长出三块青玉晶石。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.pangolin = {
    label: '岩甲灵鲮', name: '石团', element: '土',
    voice: { pitch: 980, type: 'triangle' },
    egg: { shell: 0xc9a46a, spot: 0x6e5132, glow: 0x9fe0a8 },   /* 砂岩色的壳、深褐的鳞斑、青玉的微光 */
    hatchLine: '咕噜咕噜～石团滚出来啦！',
    lines: {
      head: ['咕～', '鼻子尖尖的，闻到灵果味了', '今晚打几局？', '摸头要轻轻的'],
      belly: ['肚子是软的！', '嘿嘿，好痒', '别翻我，会卷成球的'],
      wing: ['鳞甲硬邦邦的', '敲一敲，咚咚响', '这片鳞最亮了'],
      tail: ['尾巴是我的盾', '别拽尾巴，要卷起来了', '咕噜！'],
      pet: ['咕噜咕噜…', '主人的手好暖', '再顺顺鳞片嘛'],
      eat: ['吧唧吧唧', '好吃，再来一颗', '灵果最好吃了'],
      catch: ['稳稳接住！', '石团守门，滴水不漏', '再来一个！'],
      win: ['稳扎稳打，赢啦！', '主人好厉害！'],
      night: ['Zzz…（卷成一团）']
    },
    stageNotes: {
      baby: '圆滚滚的小鲮崽：背上几排小小的砂岩鳞，奶油色的脸，尖鼻子和一对黑豆眼，短尾巴卷在身后。',
      adult: '圆拱的背覆满层层砂岩鳞甲，前爪粗壮，粗尾巴也铺满鳞片，额头一枚青玉小晶。',
      ascend: '鳞缘透出琥珀光，背脊长出三块青玉晶石，脚下浮着一圈碎岩。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,gaze,wing,jewel,glow,scalePlate,finish}=K.sculpt(stage,true);
      const {THREE}=K,V=K.V;
      const {head,body,tail,jaw}=R;
      const cream=[0x8f7a62,0xf0dfc2,0xfff6e4,0xfffaf0], skin=[0x6e5640,0xc8a98a,0xe8d3b8];
      const sand=[[0x5a3d22,0x9c7244,0xd1a66a,0xf2d8a4],[0x4c331d,0x87613a,0xbf9258,0xe6c78f]];
      const glowy=[[0x5a3d22,0xa6743c,0xe9b45c,0xffe9a8],[0x4c331d,0x93662f,0xdaa04a,0xfff0b6]];
      const jade=[0x1f5a46,0x47b58a,0xb8f5d2];
      const h=baby?.24:.34, len=baby?.4:.66, back=baby?.36:.5;
      R.g.userData.modelId='pangolin';
      R.g.scale.setScalar(baby?1.18:spirit?.94:1);
      R.hover=false;
      // 头：小而尖的锥形头，奶油色
      head.position.set(0,h+(baby?.2:.24),len*(baby?.95:1.0));
      head.scale.setScalar(baby?1.05:.82);
      hull(head,'head',cream,[[-.24,0,0,.05],[-.2,.19,.2,.05],[-.1,.25,.27,.06],[.02,.25,.27,.05],[.13,.2,.22,.03],[.21,0,0,.01]],22);
      // 尖吻
      hull(head,'head',cream,[[-.13,0,0,.22],[-.1,.1,.1,.28],[-.07,.085,.12,.36],[-.05,.06,.08,.44],[-.03,0,0,.48]],14);
      orb(head,'head',[0x2a1b14,0x5a3a2a,0x8a6048],0,-.05,.49,.045,.035,.03,2,12);
      jaw.position.set(0,-.14,.2);
      orb(jaw,'head',cream,0,-.01,.12,.09,.035,.12,7,12);
      R.mouth.position.set(0,-.13,.44);
      R.top.position.set(0,.3,0);
      R.hand.position.set(-.24,.08,len*.9);
      // 头顶的小鳞盖
      if(!baby)for(let i=0;i<3;i++)for(let j=-1;j<=1;j++){
        const z=.05-i*.1,radial=V(Math.sin(j*.55),Math.cos(j*.55),0);
        scalePlate(head,sand[(i+j+2)%2],V(0,-.02,z),V(0,-.15,-1).normalize(),radial,.25,.11);}
      if(!baby)jewel(head,'head',0,.21,.17,.03,0x5fe0a8);
      const legs=[],ears=[];
      for(const s of [-1,1]){
        gaze(s,.135,.04,.205,baby?.095:.08,0x6a3c1c,.5,baby?-.1:-.04,baby?1.08:1);
        const ear=wing(head,s,s*.18,.12,-.06);ears.push(ear);
        orb(ear,'wing',skin,s*.02,.02,0,.045,.04,.03,7,10);
        for(let i=0;i<4;i++)tuft(head,'head',cream,[s*.16,-.06-i*.02,.12],[s*.22,-.08-i*.03,.08],[s*(.26+.015*i),-.1-i*.03,-.02],.04);
        // 腿：短粗，前爪大
        for(const front of [-1,1]){
          const leg=group(body,s*(baby?.17:.22),h,len*front*(baby?.45:.52));
          legs.push({leg,phase:s*front});
          hull(leg,'belly',skin,[[-h+.03,0,0,.04],[-h+.06,.075,.085,.04],[-h*.5,.085,.095,.02],[0,.12,.14,0],[.12,0,0,0]],12);
          orb(leg,'belly',skin,0,-h+.04,.05,.085,.05,.1,7,12);
          const claws=front>0?3:2;
          for(let i=0;i<claws;i++){
            const x=(i-(claws-1)/2)*.04;
            blade(leg,'belly',[0x3a2a1c,0x7a6250,0xcdb9a0],[[x,-h+.05,.1,.016],[x,-h+.03,.16,.012],[x,-h+.005,.2,0]],.7,false,2);
          }
        }
      }
      // 身体：圆拱的背，奶油肚皮
      const core=group(body,0,h,0);
      const k=baby?.78:1;
      hull(core,'belly',cream,[[-.2*k,0,0,.02],[-.16*k,.22*k,len*.8,.02],[-.05*k,.27*k,len*.96,0],[.08*k,.27*k,len,0],[.18*k,.22*k,len*.86,-.02],[.24*k,0,0,-.04]],22);
      // 背上的鳞：沿背脊铺几圈
      const spine=new THREE.CatmullRomCurve3([V(0,h+back*.42,len*1.02),V(0,h+back*.64,len*.55),V(0,h+back*.72,0),V(0,h+back*.6,-len*.5),V(0,h+back*.26,-len*.92)]);
      const steps=baby?8:12,frames=spine.computeFrenetFrames(steps,false),step=spine.getLength()/steps;
      for(let i=0;i<steps;i++){
        const u=(i+.5)/steps,p=spine.getPointAt(u),dir=spine.getTangentAt(u);
        const up=V(0,1,0).addScaledVector(dir,-dir.y).normalize(),side=V().crossVectors(dir,up).normalize();
        const r=(baby?.25:.31)*(.82+.3*Math.sin(Math.PI*u));
        const lanes=baby?7:9;
        for(let j=0;j<lanes;j++){
          const q=((j-(lanes-1)/2)+(i%2)*.5)/(lanes-1)*2.9;
          const radial=up.clone().multiplyScalar(Math.cos(q)).addScaledVector(side,Math.sin(q));
          const pal=(spirit?glowy:sand)[(i+j)%2];
          scalePlate(body,pal,p.clone().addScaledVector(up,-r*.9),dir,radial,r,step*1.2);
        }
      }
      // 尾巴：粗而扁，覆鳞
      tail.position.set(0,h+.08,-len*.85);
      const curl=group(tail);
      const tpts=baby?[V(0,0,0),V(0,-.05,-.18),V(0,-.08,-.32),V(0,.02,-.42)]:[V(0,0,0),V(0,-.1,-.3),V(0,-.2,-.6),V(0,-.24,-.86)];
      const tcurve=new THREE.CatmullRomCurve3(tpts),tsteps=baby?4:7,tstep=tcurve.getLength()/tsteps;
      for(let i=0;i<tsteps;i++){
        const u=(i+.5)/tsteps,p=tcurve.getPointAt(u),dir=tcurve.getTangentAt(u);
        const up=V(0,1,0).addScaledVector(dir,-dir.y).normalize(),side=V().crossVectors(dir,up).normalize();
        const r=(baby?.12:.18)*(1-.55*u);
        blade(curl,'tail',cream,[[p.x,p.y-r*.3,p.z+tstep*.5,r*.9],[p.x,p.y-r*.3,p.z-tstep*.5,r*.85]],.8,false,0);
        for(let j=0;j<4;j++){
          const q=((j-1.5)+(i%2)*.5)/1.5*1.1;
          const radial=up.clone().multiplyScalar(Math.cos(q)).addScaledVector(side,Math.sin(q));
          scalePlate(curl,(spirit?glowy:sand)[(i+j)%2],p.clone().addScaledVector(up,-r*.8),dir,radial,r*1.1,tstep*1.2);
        }
      }
      // 化形：背脊三块青玉晶石，脚下一圈碎岩
      const rocks=[];
      if(spirit){
        for(const [z,k] of [[len*.32,.8],[0,1],[-len*.32,.8]]){
          const y=h+back*.72+.16;
          blade(body,'belly',jade,[[0,y-.08,z,.07*k],[0,y+.08*k,z,.06*k],[0,y+.2*k,z+.01,0]],.7,false,6);
          glow(body,0x7cf0c0,.12*k,0,y+.06,z);
        }
        for(let i=0;i<7;i++){
          const a=i/7*Math.PI*2,rk=group(body,Math.sin(a)*.72,.06+.05*(i%2),Math.cos(a)*.72);
          rocks.push(rk);
          orb(rk,'belly',[0x5a3d22,0xa07a4c,0xe0c090],0,0,0,.06+.02*(i%3),.05,.07,2,8);
        }
        glow(head,0xffe3a0,.26,0,.02,.1);
      }
      let stepT=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        stepT+=dt*(5+speed*5);
        for(const {leg,phase} of legs)leg.rotation.x=speed*.42*phase*Math.sin(stepT);
        curl.rotation.y=Math.sin(t*1.8)*(state.sleep?.04:.14);
        ears.forEach((v,i)=>{v.rotation.z=v.userData.s*.08*Math.sin(t*2+i);});
        rocks.forEach((v,i)=>{v.position.y=.08+.05*Math.sin(t*1.6+i);v.rotation.y+=dt*.6;});
      };
      return finish();
    }
  };
})();
