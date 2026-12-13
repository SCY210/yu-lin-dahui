(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.tiger = {
    label: '雷纹白虎', name: '小啸', element: '雷', tier: 'rare',
    voice: { pitch: 720, type: 'sawtooth' },
    egg: { shell: 0xeef2fb, spot: 0x2b2e5e, glow: 0x8fd8ff },   /* snow-white fur, the indigo stripe, the ice-blue lightning glow */
    hatchLine: '嗷呜！小虎踏雷而出，谁敢惹主人？',
    lines: {
      head: ['嗷～', '摸摸额头的王字，威风吧？', '今晚打几局？', '本虎可是雷霆之主'],
      belly: ['肚子白白的，不许笑！', '嘿嘿，好痒', '别数我的条纹'],
      wing: ['耳朵一动，雷声就到', '耳朵背后有白点哦', '别捏耳朵啦！'],
      tail: ['尾巴会放电，小心！', '滋啦～', '别拽，雷尾不好惹'],
      pet: ['呼噜呼噜…', '主人的手好暖', '再挠挠下巴嘛'],
      eat: ['好吃！电力满格', '嗷呜一口！', '灵果最好吃了'],
      catch: ['接住啦！虎扑！', '雷霆一扑，稳！', '再来一个！'],
      win: ['虎啸山林，连胜继续！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（呼噜，噼啪）']
    },
    stageNotes: {
      baby: '幼虎额上初现王纹，圆耳背后藏着一点雪白，卷尾带着小电花。',
      adult: '雪白的虎身覆上靛蓝雷纹，冰蓝双眼下的鬃毛顺着脸颊向后生长。',
      ascend: '白虎举爪踏雷云，肩头展开冰蓝雷翼，八面雷鼓绕身而转。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,face,wing,flight,nimbus,jewel,glow,finish}=K.sculpt(stage);
      const {head,body,tail}=R;
      const snow=[0x475282,0xa7bbe3,0xf6f5ee,0xfffffb], white=[0x7284a9,0xfff5e8,0xfffdfb,0xc8d7ef];
      const ink=[0x0d183d,0x243377,0x101833], arc=[0x4062ff,0x58eaff,0xfffcc6];
      const h=baby?.58:.861, len=baby?.49:.835;
      R.g.userData.modelId='tiger';
      R.g.scale.setScalar(baby?1.1:spirit?.87:1);
      R.hover=false;
      head.position.set(0,h+(baby?.395:.37),len*.91);
      head.scale.setScalar(baby?1.147:.928);
      const spine=group(body,0,h,0);
      hull(spine,'belly',white,[[-.36,0,0,.24],[-.273,.268,len*.687,.133],[-.087,.338,len*.978,.04],
        [.119,.377,len,.015],[.304,.268,len*.856,-.022],[.366,.102,len*.55,.033],[.37,0,0,.108]],19);
      blade(spine,'belly',snow,[[0,-.091,len*.514,.327],[0,.146,len*.736,.332],[0,.339,len*.828,.264]],1,false,0);
      face(white,ink,0x63ecff,true);
      R.top.position.set(0,.51,0);
      R.hand.position.set(-.32,.16,len);
      const legs=[],ears=[],fans=[];
      if(spirit)for(let i=-2;i<=2;i++){
        orb(body,'belly',[0x24316c,0x728ede,0xdeeaff],i*.261,-.049,0,.367,.101+(i%2)*.036,.55,0,12);
      }
      for(const s of [-1,1]){
        const ear=wing(head,s,s*.236,.206,-.16);
        ears.push(ear);
        blade(ear,'wing',ink,[[0,0,0,.104],[s*.084,.112,0,.122],[s*.115,.197,0,.084],[s*.127,.229,0,0]],.648);
        blade(ear,'wing',[0x302138,0xbb7e85,0xf7cdbe],[[s*.017,.046,.078,0],[s*.085,.113,.074,.083],[s*.11,.206,.047,0]],.248);
        orb(ear,'wing',white,s*.079,.107,-.07,.049,.048,.015);
        for(let i=0;i<6;i++)tuft(ear,'wing',white,[s*.021,.003,.068],[s*(.011+i*.027),.066,.099],[s*(.029+i*.027),.133-.01*i,.086],.024);
        for(let i=0;i<3;i++){
          const y=-.157-i*.022;
          blade(head,'head',[0xb4c2ed,0xffffff],[[s*.087,y,.508,.006],[s*.269,y+.022,.533,.005],[s*.476,y+.086-i*.068,.471,0]],1);
        }
        for(const front of [-1,1]){
          const leg=group(body,s*.241,h,len*front*.61);
          const rest=spirit&&s<0&&front>0?-.69:0;
          legs.push({leg,phase:s*front,rest});
          const joint=front>0?.025:-.092;
          hull(leg,'belly',snow,[[-h+.059,.071,.089,.056],[-h+.18,.103,.119,.024],
            [-h*.58,.099,.108,joint],[-h*.34,.132,.169,.026],[-h*.123,.158,.205,.048],
            [.131,.154,.184,.012],[.269,0,0,-.029]],12);
          for(let i=0;i<3;i++){
            const y=-h*(.126+i*.128);
            blade(leg,'belly',ink,[[s*.091,y,-.106,0],[s*(.159-i*.012),y-.009,.019,.027],
              [s*.106,y-.055,.148,.029],[s*.056,y-.091,.195,0]],.54);
          }
          orb(leg,'belly',snow,0,-h+.102,.086,.14,.106,.166,0);
          for(let i=-1;i<2;i++)orb(leg,'belly',white,i*.075,-h+.075,.207-Math.abs(i)*.021,.057,.072,.089,0,10);
        }
        for(let i=-3;i<=3;i++){
          const z=i*len*.206, a=Math.sqrt(1-(z/len)**2);
          blade(body,'belly',ink,[[0,h+.353,z,.025],[s*.239*a,h+.302,z+.034,.049],
            [s*.363*a,h+.166,z-.017,.038],[s*.336*a,h-.079,z+.033,0]],.53);
        }
        for(let i=0;i<4;i++)for(let j=0;j<5;j++){
          const x=i*.072,y=h+.24-j*.045;
          tuft(body,'belly',snow,[s*x,y,len*.78],[s*(x+.054),y-.093,len+.167-i*.031],
            [s*(x+i*.029),y-.272+.043*i+.023*Math.sin(i+j*3),len+.127-i*.078],.083);
        }
        if(spirit){
          const fan=group(body,s*.29,h+.21,.16);
          fan.rotation.z=s*.51;
          fans.push({fan,s});
          flight(fan,s,1.08,[0x19276e,0x444ffb,0x3be4ff,0xffffda],arc,[0xffffff],7);
        }
      }
      for(const [y,w,z] of [[.107,.145,.339],[.171,.116,.285],[.238,.154,.231]])
        blade(head,'head',ink,[[-w,y+.016,z-.04,0],[0,y,z,.018],[w,y+.016,z-.04,0]],.82);
      blade(head,'head',ink,[[0,.054,.369,0],[0,.153,.305,.019],[0,.224,.239,.028],[0,.322,.111,0]]);
      if(spirit)jewel(head,'head',0,.268,.204,.043,0x43faff);
      tail.position.set(0,h,-len*.74);
      const curve=group(tail);
      const stripes=Array.from({length:14},(_,i)=>i%2?0x151b48:0xf8fcff).flatMap(c=>[c,c,c]);
      blade(curve,'tail',stripes,[[0,0,0,.112],[.27,-.054,-.24,.104],[.54,.012,-.384,.098],
        [.717,.232,-.439,.09],[.78,.53,-.42,.085],[.72,.826,-.394,.082],
        [.548,1.04,-.35,.077],[.364,1.08,-.29,.073],[.31,1.039,-.24,0]],1,false,0);
      blade(curve,'tail',arc,[[.339,1.036,-.254,.035],[.209,1.081,-.24,.041],[.238,.999,-.24,.03],[.092,1.009,-.224,0]],.67,true);
      glow(curve,0x64caff,.155,.238,1.01,-.24);
      const wheel=spirit&&nimbus(1,-1.305,1.085,0xffda73,8);
      if(wheel)for(let i=0;i<8;i++){
        const drum=group(wheel);
        drum.rotation.z=i*Math.PI/4;
        orb(drum,'tail',[0x322359,0xffb03a,0xffedac],0,1.085,0,.099,.099,.052,3);
        orb(drum,'tail',ink,0,1.085,.032,.072,.072,.035);
        jewel(drum,'tail',0,1.085,.067,.032,0x72ffff);
      }
      if(wheel)K.fx(wheel);
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        step+=dt*(6+speed*5);
        for(const {leg,phase,rest} of legs){
          leg.rotation.x=rest+speed*.47*phase*Math.sin(step);
          leg.position.y=h+speed*.12*Math.max(0,phase*Math.cos(step));
        }
        curve.rotation.z=Math.sin(t*2.15)*(state.sleep?.026:.115);
        curve.rotation.x=.15*Math.cos(t*2.15);
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.52+.17*Math.sin(i+t*2.4)**9;});
        for(const {fan,s} of fans)fan.rotation.z=s*(.51+.094*Math.sin(t*2.7));
        if(wheel)wheel.rotation.z=t*.16;
      };
      return finish();
    }
  };
})();
