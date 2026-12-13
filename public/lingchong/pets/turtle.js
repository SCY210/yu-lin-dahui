(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.turtle = {
    label: '镇岳玄武', name: '小玄', element: '土', tier: 'rare',
    voice: { pitch: 520, type: 'triangle' },
    egg: { shell: 0x3d6b78, spot: 0xe6bd5c, glow: 0x7ff0d8 },   /* the teal shell plate, the gold plate rim, the aqua rune glow */
    hatchLine: '咕～小玄驮着小蛇慢慢爬出来了，主人安好！',
    lines: {
      head: ['咕～', '慢慢来，比较快', '今晚打几局？', '本龟可是镇山神兽'],
      belly: ['龟壳硬硬的，敲不坏', '哈哈，别挠肚皮', '一块块都是金边的哦'],
      wing: ['划水～划水～', '小短腿也很有力', '别拽我的脚！'],
      tail: ['嘶——小蛇说别碰它', '小蛇在打盹呢', '嘶嘶，它跟你打招呼'],
      pet: ['咕…好舒服', '主人的手好暖', '再摸摸龟壳嘛'],
      eat: ['慢慢嚼，真香', '小蛇也要吃一口', '灵果最好吃了'],
      catch: ['接住啦！稳如泰山！', '慢是慢，一个都不漏', '再来一个！'],
      win: ['稳扎稳打，又赢了！', '主人好厉害！', '今天谁都打不过你'],
      night: ['Zzz…（缩进壳里）']
    },
    stageNotes: {
      baby: '小玄武探出头，金边甲片上盘着一条紫蛇。',
      adult: '披甲的四足托起厚重的龟壳，金角灵蛇探头四望。',
      ascend: '背负三座翠玉仙山，甲上青纹点亮，松下水波绕足。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,wing,eye,gaze,filigree,jewel,nimbus,ring,glow,finish}=K.sculpt(stage);
      const {head,body,jaw,tail}=R;
      const jade=[0x094154,0x138578,0x78dfb9,0xc0fbca], shell=[0x091830,0x143457,0x205d6e];
      const gold=[0x914619,0xffd675,0xfff0a6], snake=[0x1e1242,0x493083,0x8669da], rune=[0x50fceb,0xeaffca];
      R.g.userData.modelId='turtle';
      R.g.scale.setScalar(baby?1.032:spirit?.892:.974);
      R.hover=false;
      const y=baby?.452:.504;
      head.position.set(0,y+.151,.763);
      head.scale.setScalar(baby?1.225:1);
      R.mouth.position.set(0,-.158,.427);
      R.top.position.set(0,.387,.017);
      R.hand.position.set(-.546,.103,.621);
      blade(body,'belly',jade,[[0,y,.31,.234],[0,y,.596,.219],[0,y+.139,.797,.2]],.94);
      hull(head,'head',jade,[[-.209,0,0,.104],[-.161,.264,.316,.113],[-.079,.312,.369,.073],
        [.081,.329,.347,.014],[.246,.212,.251,-.036],[.296,0,0,-.066]],17);
      jaw.position.set(0,-.15,.064);
      orb(jaw,'head',[0x14796b,0xb0f2c8,0xffefbf],0,-.034,.092,.259,.095,.266);
      jewel(head,'head',0,.159,.299,baby?.035:.065,0xffb741);
      orb(body,'belly',[0x785337,0xe4ab5a,0xffe6a1],0,y-.108,0,.714,.237,.768);
      hull(body,'belly',shell,[[y-.189,.51,.562],[y-.073,.769,.793],[y,.779,.802],
        [y+.253,.691,.714],[y+.436,.484,.489],[y+.553,0,0]],24);
      // 甲片沿背甲弧面逐圈外翻，金边与篆纹共用甲片坐标。
      for(const [count,angle,r] of [[1,0,.243],[6,.574,.261],[12,1.176,.224]]){
        for(let i=0;i<count;i++){
          const turn=group(body,0,y,0);
          turn.rotation.y=2*Math.PI*(i+(count===12?.5:0))/count;
          const plate=group(turn,0,.547*Math.cos(angle),.776*Math.sin(angle));
          plate.rotation.x=angle*.918;
          plate.scale.set(r,r,r);
          for(const [a,colors] of [[1.062,gold],[1,shell],[.754,[0x0b263e,0x146278,0x309d93]]]){
            const offset=a>1?-.05:a===1?0:.092;
            orb(plate,'belly',colors,0,offset,0,a,.315,a,2,6);
          }
          if(!baby){
            for(const s of [-1,1])blade(plate,'belly',spirit?rune:gold,[[0,.326,.516,0],[s*.349,.391,0,.054],
              [0,.342,-.452,.025],[0,.422,.096,0]],.834,true);
          }
        }
      }
      const rim=ring(body,0xffca63,.79,.026,0,y-.047,0);
      rim.rotation.x=Math.PI/2;
      rim.scale.y=1.029;
      const legs=[];
      for(const s of [-1,1]){
        if(baby)gaze(s,.182,.014,.316,.078,0x7affda,.649,.178,1.1);
        else eye(s,.183,.017,.33,.841,0x73ffcf,.675);
        blade(head,'head',shell,[[s*.032,.057,.379,0],[s*.147,.115,.312,.026],[s*.287,.159,.146,.039],[s*.336,.172,-.082,0]]);
        blade(head,'head',[0x15344a],[[0,-.137,.442,.007],[s*.161,-.145,.386,.011],[s*.274,-.108,.239,0]]);
        for(let j=0;j<3;j++)orb(head,'head',gold,s*(.29+j*.012),-.062+j*.029,.165-j*.051,.023,.013,.024,3,7);
        for(const f of [-1,1]){
          const leg=f>0?wing(body,s,s*.451,y-.084,.378):group(body,s*.453,y-.084,-.394);
          legs.push({leg,phase:f*s});
          blade(leg,'wing',jade,[[0,0,0,.153],[s*.113,-.128,f*.107,.186],[s*.198,-y+.197,f*.22,.148]],1);
          for(let i=0;i<3;i++){
            const cuff=group(leg,s*(.09+i*.043),-.071-i*.087,f*(.085+i*.049));
            cuff.rotation.set(-f*.461,0,s*.419);
            orb(cuff,'wing',i===1?gold:shell,0,0,0,.188,.071,.194,2,12);
          }
          orb(leg,'wing',jade,s*.194,-y+.177,f*.226,.174,.098,.199);
          for(let i=-1;i<=1;i++)blade(leg,'wing',gold,[[s*.18+i*.078,-y+.172,f*.219+.083,.055],
            [s*.194+i*.082,-y+.157,f*.214+.164,.036],[s*.213+i*.091,-y+.116,f*.219+.216,0]],.86);
        }
      }
      tail.position.set(.447,y+.288,-.3);
      const cobra=group(tail);
      const neck=baby?.519:spirit?1.07:.839;
      blade(cobra,'tail',snake,[[-.533,-.216,-.493,.03],[-.038,-.122,-.382,.085],[.287,.008,-.064,.093],
        [.394,.239,.129,.097],[.254,neck*.611,.259,.091],[.164,neck*.847,.274,.073],[.224,neck,.413,.069]],1);
      const viper=group(cobra,.224,neck,.413);
      hull(viper,'tail',snake,[[-.081,0,0,.064],[-.046,.137,.192,.105],[.037,.156,.186,.088],
        [.123,.114,.092,.032],[.141,0,0,.024]],13);
      blade(cobra,'tail',gold,[[.445,.267,.162,0],[.298,neck*.611,.338,.013],
        [.193,neck*.846,.337,.009],[.253,neck,.473,0]],.953);
      for(let i=0;i<6;i++)blade(cobra,'tail',snake,[[.267,neck*.53+i*.055,.23,.041],
        [.226,neck*.573+i*.062,.174,.059],[.279,neck*.54+i*.073,.061,0]],.718);
      jewel(viper,'tail',0,.106,.166,.037,0x55ffe9);
      orb(viper,'tail',[0x764476,0xffce8a],0,-.053,.104,.136,.063,.177);
      for(const s of [-1,1]){
        orb(viper,'tail',rune,s*.103,.039,.221,.039,.021,.022,4,10);
        orb(viper,'tail',[0x191238],s*.108,.042,.239,.009,.021,.009,4,8);
        blade(viper,'tail',gold,[[s*.032,.049,.272,0],[s*.103,.073,.21,.019],[s*.203,.135,.026,0]]);
        blade(viper,'tail',snake,[[s*.064,.051,.041,.039],[s*.163,.073,-.015,.046],[s*.238,.092,-.141,0]]);
        if(!baby)filigree(viper,'tail',[[s*.085,.084,.013,.036],[s*.139,.164,-.045,.025],[s*.138,.252,-.112,0]]);
      }
      const wheel=spirit&&nimbus(1.007,-1.032,1.026,0xffd569,8);
      if(spirit){
        for(let i=-1;i<=1;i++){
          const peak=group(body,i*.249,1,-.081+i*.078);
          peak.scale.y=i===0?1:i<0?.736:.666;
          blade(peak,'belly',[0x092e4c,0x00746f,0x31cdaa,0xdcfff0,0xffffff],
            [[0,-.156,0,.219],[0,.17,0,.192],[-.056,.407,0,.109],[-.078,.523,-.05,.076],[-.049,.683,-.073,0]],.841);
        }
        for(const r of [.628,.961,1.126])K.fx(ring(body,0x46dcca,r,.007,0,0,0)).rotation.x=Math.PI/2;
        const pine=group(body,-.326,1.103,-.063);
        blade(pine,'belly',[0x452a24,0x985e32],[[0,0,0,.028],[-.057,.178,0,.019],[-.031,.312,0,0]]);
        for(let i=0;i<3;i++)orb(pine,'belly',[0x103743,0x107158,0x78c080],-.061+.036*(i%2),.162+i*.069,0,.149-i*.022,.047,.094,2,10);
        glow(viper,0x62fcff,.136,0,.166,0);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        cobra.rotation.z=k*.096*Math.sin(2*t);
        viper.rotation.y=-.334+k*.29*Math.sin(t*1.814);
        viper.rotation.x=.114*Math.sin(t*2.7)+(state.sleep?.53:0);
        for(const {leg,phase} of legs)leg.rotation.x=phase*.437*Math.min(1,state.walkSpeed||0)*Math.sin(t*7);
        if(wheel)wheel.rotation.z=t*.086;
      };
      return finish();
    }
  };
})();
