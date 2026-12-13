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
      ascend: '白虎举爪踏雷云，肩头展开冰蓝雷翼，长尾末端泛起一道青光。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,filigree,gaze,wing,flight,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      const snow=[0x475282,0xa7bbe3,0xf6f5ee,0xfffffb], white=[0x7284a9,0xfff5e8,0xfffdfb,0xc8d7ef];
      const ink=[0x0d183d,0x243377,0x101833], arc=[0x4062ff,0x58eaff,0xfffcc6];
      const h=baby?.533:.841, len=baby?.503:1.021;
      R.g.userData.modelId='tiger';
      R.g.scale.setScalar(baby?1.1:spirit?.87:1);
      R.hover=false;
      head.position.set(0,h+(baby?.412:.347),len*.897);
      head.scale.setScalar(baby?1.023:.951);
      const spine=group(body,0,h,0);
      hull(spine,'belly',white,[[-.36,0,0,.24],[-.273,.268,len*.687,.133],[-.087,.338,len*.978,.04],
        [.119,.377,len,.015],[.304,.268,len*.856,-.022],[.366,.102,len*.55,.033],[.37,0,0,.108]],22,10);
      blade(spine,'belly',snow,[[0,-.091,len*.514,.327],[0,.146,len*.736,.332],[0,.339,len*.828,.264]],1,false,0);
      // 虎头宽颧、短鼻梁。鼻垫分左右两瓣，口腔和下颌随咬合动作开合。
      const ivory=[0x9aabc5,0xf5f2eb,0xffffff,0xe9ebfc], soot=[0x0b1021,0x181831];
      hull(head,'head',white,[[-.302,0,0,.142],[-.258,.217,.227,.098],[-.174,.334,.306,.05],
        [-.076,.404,.336,.018],[.038,.407,.356,-.003],[.165,.374,.337,-.031],
        [.267,.301,.277,-.046],[.334,.181,.177,-.063],[.358,0,0,-.071]],28,12);
      hull(head,'head',ivory,[[-.181,0,0,.311],[-.138,.147,.117,.344],[-.066,.118,.121,.323],
        [.019,.099,.085,.293],[.102,.064,.034,.292],[.127,0,0,.269]],14);
      hull(head,'head',[0x301b27,0xac555b,0xf7948e,0x8c4649],[[-.156,0,0,.482],[-.124,.061,.041,.478],
        [-.082,.103,.051,.462],[-.062,.085,.038,.459],[-.061,0,0,.434]],14,2);
      const gape=baby?.01:.045;
      jaw.position.set(0,-.214,.172);
      orb(jaw,'head',[0x160d17,0x531d27,0x180d1c],0,-.02,.16,.177,.03+gape,.112,2,14);
      orb(jaw,'head',ivory,0,-.049-gape,.158,.17,.066,.132,7,16);
      orb(jaw,'head',[0xac5368,0xea8791],0,-.01-gape,.241,.096,.018,.052,2,12);
      R.mouth.position.set(0,-.235-gape*.46,.488);
      R.top.position.set(0,.51,0);
      R.hand.position.set(-.32,.16,len);
      const legs=[],ears=[],fans=[];
      if(spirit)for(let i=-2;i<=2;i++){
        orb(body,'belly',[0x24316c,0x728ede,0xdeeaff],i*.261,-.049,0,.31,.084+(i%2)*.025,.875,7,10);
      }
      for(const s of [-1,1]){
        const ear=wing(head,s,s*.283,.188,-.102);
        ears.push(ear);
        ear.rotation.z=-s*.18;
        // 圆耳外缘留墨色，耳根埋进鬓毛。
        orb(ear,'wing',soot,s*.053,.081,0,.119,.133,.067,7,15);
        orb(ear,'wing',[0x625468,0xe9d8d1,0xfff2e7],s*.054,.084,.023,.102,.114,.057,7,14);
        orb(ear,'wing',[0x6a5565,0xad7e81,0xd7b5af],s*.055,.086,.051,.076,.087,.033,7,12);
        orb(ear,'wing',ivory,s*.061,.103,-.063,.043,.049,.014,7,10);
        for(let i=0;i<5;i++)tuft(ear,'wing',white,[s*.011,.016,.051],[s*.029,.055,.091],[s*(.071+.015*i),.071+i*.014,.075],.018);
        gaze(s,.173,.013,.326,baby?.075:.068,0x40e2cc,.426,baby?.082:.247,baby?.962:.543);
        const cut=(colors,path,depth=.68,mode=0)=>blade(head,'head',colors,
          path.map(([x,...rest])=>[s*x,...rest]),depth,false,mode);
        cut(ivory,[[.064,.043,.343,0],[.143,.084,.332,.027],[.218,.111,.275,.04],[.289,.166,.164,0]]);
        cut(soot,[[.083,-.029,.358,0],[.108,.017,.35,.012],[.183,.045,.325,.013],[.277,.081,.256,0]],.668,2);
        cut(soot,[[.091,-.019,.348,0],[.137,-.04,.341,.011],[.215,-.029,.302,.008],[.255,.002,.274,0]],.58,2);
        orb(head,'head',ivory,s*.107,-.162,.358,.139,.104,.119,7,17);
        cut(soot,[[0,-.149,.506,.007],[.01,-.196,.473,.009],[.092,-.251,.411,.011],[.19,-.221,.372,.012],[.249,-.166,.283,0]],.94,2);
        cut([0x301b27],[[.038,-.116,.514,0],[.067,-.097,.507,.01],[.086,-.083,.49,0]],.841,2);
        if(!baby)cut([0xe8cda5,0xfff9db],[[.118,-.232,.402,.022],[.126,-.274,.436,.017],[.11,-.307,.427,0]],.861,2);
        for(let i=0;i<3;i++){
          for(let j=0;j<3;j++){
            const x=.104+j*.032+i*.009,y=-.136-i*.022-.006*j;
            const z=.359+.119*Math.sqrt(1-((x-.107)/.139)**2-((y+.162)/.104)**2);
            orb(head,'head',soot,s*x,y,z,.007,.004,.004,2,6);
          }
          const y=-.148-i*.024;
          cut([0xbecfec,0xfff9e9],[[.165,y,.465,.003],[.297,y+.019,.492,.003],
            [.452,y+.008-i*.023,.501,.002],[.59,y-.032-i*.056,.418,0]],1,2);
        }
        for(let i=0;i<8;i++){
          const a=i/7, y=.152-.318*a, x=.493+.058*Math.sin(a*4.6);
          const drop=.108+.227*a+.056*Math.sin(i*8);
          wisp(head,'head',i===2||i===5?ink:snow,[[s*.21,y,.073],[s*.386,y-.01,.178],
            [s*x,y-drop,.114],[s*(x+.021),y-drop+.069,-.182]],.095);
          wisp(head,'head',white,[[s*.211,y-.037,.126],[s*.358,y-.07,.237],
            [s*(x-.074),y-drop-.057,.185],[s*(x+.045*Math.sin(i*3)),y-drop-.049,-.036]],.053);
        }
        for(const front of [-1,1]){
          const leg=group(body,s*.234,h,len*front*.62);
          const rest=baby?0:front>0?(s<0?(spirit?-.57:-.33):.19):s>0?.184:-.211;
          legs.push({leg,phase:s*front,rest});
          const joint=front>0?.025:-.064;
          hull(leg,'belly',snow,[[-h+.039,0,0,.063],[-h+.082,.082,.084,.056],[-h+.18,.103,.119,.024],
            [-h*.58,.099,.108,joint],[-h*.34,.132,.169,.026],[-h*.123,.158,.205,.048],
            [.131,.154,.184,.012],[.269,0,0,-.029]],14,11);
          orb(leg,'belly',snow,0,-h+.102,.086,.14,.106,.166,7,12);
          for(let i=-1;i<2;i++)orb(leg,'belly',white,i*.075,-h+.075,.207-Math.abs(i)*.021,.058,.071,.089,7,10);
        }
        const mane=group(body,0,h,len*.65);
        mane.scale.setScalar(baby?.71:1);
        for(let i=0;i<12;i++){
          const a=i/11*2.52-.97, x=Math.cos(a), y=Math.sin(a);
          const z=.072*Math.cos(i*13.8);
          wisp(mane,'belly',snow,[[s*x*.117,.252+y*.148,.095],[s*x*.458,.282+y*.368,.166],
            [s*x*.571,.215+y*.401,-.21],[s*x*.491,.061+y*.413+z,-.472+z*2]],.126,.79);
          for(let j=0;j<2;j++)wisp(mane,'belly',white,[[s*x*.159,.251+y*.177,.152],
            [s*x*.533,.246+y*.469,.219],[s*x*.436,.176+y*.423,-.193],
            [s*x*(.519+j*.026),.082+y*.397+z,-.39+j*.185]],j?.021:.073);
        }
        for(let i=0;i<8;i++){
          const x=.022+i*.046;
          wisp(mane,'belly',i%2?snow:white,[[s*x,.212,.193],[s*x,.052,.434-i*.016],
            [s*(x+.061),-.187,.447-i*.029],[s*(x+.039),-.33+.019*i+.055*Math.cos(i*4),.292-i*.046]],.078);
        }
        if(!baby){
          const pin=group(mane,s*.491,.155,.037);
          pin.rotation.y=s*1.013;
          orb(pin,'belly',[0x613321,0xffc460,0xffeb9f],0,0,0,.112,.127,.046,3,12);
          orb(pin,'belly',[0x095767,0x33d1cf,0xb7ffe4],0,0,.037,.081,.088,.036,2,12);
          for(const d of [-1,1])filigree(pin,'belly',[[d*.046,-.108,.008,0],[d*.143,-.042,.002,.023],
            [d*.197,.058,-.017,.014],[d*.101,.039,.033,0]]);
          wisp(pin,'belly',[0x164056,0x047788,0x81ece0],[[0,-.077,.018],[0,-.176,.062],[0,-.211,.024],[.043,-.313,.054]],.032);
        }
        if(spirit){
          const fan=group(body,s*.29,h+.21,.16);
          fan.rotation.z=s*.51;
          fans.push({fan,s});
          flight(fan,s,1.08,[0x19276e,0x444ffb,0x3be4ff,0xffffda],arc,[0xffffff],7);
        }
      }
      if(spirit)jewel(head,'head',0,.268,.238,.024,0x43faff);
      tail.position.set(0,h,-len*.74);
      const curve=group(tail);
      const stripes=Array.from({length:13},(_,i)=>i%2?0x192039:0xf8f8ff).flatMap(c=>[c,c,c]);
      blade(curve,'tail',stripes,[[0,0,0,.116],[.103,-.129,-.309,.098],[.419,-.293,-.502,.091],
        [.731,-.241,-.546,.089],[.907,.106,-.551,.081],[.791,.311,-.371,.076],
        [.581,.306,-.239,.069],[.41,.297,-.167,0]],1,false,0);
      for(let i=-3;i<=3;i++)wisp(curve,'tail',arc,[[.662,.279,-.314],[.516,.41+.03*i,-.172+.018*i],
        [.337,.18+.046*i,-.144],[.197+.015*i*i,.315+.028*i,-.071+.027*i]],.056);
      glow(curve,0x64caff,.163,.367,.327,-.119);
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        step+=dt*(6+speed*5);
        for(const {leg,phase,rest} of legs){
          leg.rotation.x=rest+speed*.47*phase*Math.sin(step);
          leg.position.y=h-(spirit?0:(1-Math.cos(rest))*h)+speed*.12*Math.max(0,phase*Math.cos(step));
        }
        curve.rotation.z=Math.sin(t*2.15)*(state.sleep?.026:.115);
        curve.rotation.x=.15*Math.cos(t*2.15);
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.347+.137*Math.sin(i+t*2.4)**9;});
        for(const {fan,s} of fans)fan.rotation.z=s*(.51+.094*Math.sin(t*2.7));

      };
      return finish();
    }
  };
})();
