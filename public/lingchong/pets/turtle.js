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
      const {R,baby,spirit,group,orb,blade,hull,wing,eye,gaze,wisp,scute,filigree,jewel,ring,glow,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail}=R;
      const jade=[0x152332,0x1b4c52,0x418579,0x91b69d], shell=[0x081721,0x143039,0x23505b];
      const gold=[0x914619,0xffd675,0xfff0a6], snake=[0x141329,0x332045,0x7d6799], rune=[0x50fceb,0xeaffca];
      R.g.userData.modelId='turtle';
      R.g.scale.setScalar(baby?1.032:spirit?.892:.974);
      R.hover=false;
      const y=baby?.452:.504;
      head.position.set(0,y+(baby?.162:.309),baby?.763:.891);
      head.scale.setScalar(baby?1.125:.868);
      R.mouth.position.set(0,-.158,.427);
      R.top.position.set(0,.387,.017);
      R.hand.position.set(-.546,.103,.621);
      blade(body,'belly',jade,[[0,y,.31,.234],[0,y,.596,.219],[0,y+.148,.785,.197],[0,y+(baby?.161:.308),.879,.164]],.94);
      hull(head,'head',jade,[[-.209,0,0,.104],[-.161,.264,.316,.113],[-.079,.312,.369,.073],
        [.081,.329,.347,.014],[.246,.212,.251,-.036],[.296,0,0,-.066]],21,2);
      jaw.position.set(0,-.15,.064);
      orb(jaw,'head',[0x5c6356,0xcbb994,0xffefd7],0,-.034,.092,.259,.095,.266);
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
          // 甲片截面分出外沿、收边与内凹的釉心。
          scute(plate);
          if(!baby)for(const s of [-1,1]){
            blade(plate,'belly',gold,[[s*.612,.308,.063,0],[s*.409,.335,.169,.034],
              [s*.249,.35,.111,.030],[s*.224,.351,-.071,.029],[s*.118,.352,-.195,.021],
              [0,.374,-.098,.023],[s*.107,.358,.031,0]],1,false,3);
            blade(plate,'belly',spirit?rune:gold,[[0,.346,.429,0],[s*.17,.351,.303,.021],[s*.492,.312,.306,0]],1,true);
          }
        }
      }
      const rim=ring(body,0xd69845,.79,.012,0,y-.047,0);
      rim.rotation.x=Math.PI/2;
      rim.scale.y=1.029;
      for(let i=0;i<20;i++){
        const a=i*Math.PI/10;
        const path=[[0,.019,.661,.076],[0,.015,.759,.134],[0,-.013,.842,.127],[0,-.006,.899,0]];
        const fin=group(body);
        fin.rotation.y=a;
        blade(fin,'belly',[0x142332,0x31535a,0xd39841],path.map(([x,h,z,r])=>[x,h+y-.053,z,r]),.34,false,2);
      }
      const legs=[];
      for(const s of [-1,1]){
        if(baby)gaze(s,.182,.014,.316,.078,0x7affda,.649,.178,1.1);
        else eye(s,.183,.017,.33,.841,0x73ffcf,.675);
        blade(head,'head',shell,[[s*.032,.057,.379,0],[s*.147,.115,.312,.026],[s*.287,.159,.146,.039],[s*.336,.172,-.082,0]]);
        blade(head,'head',[0x15344a],[[0,-.137,.442,.007],[s*.161,-.145,.386,.011],[s*.274,-.108,.239,0]]);
        if(!baby){
          filigree(head,'head',[[s*.088,.052,.378,0],[s*.251,.062,.243,.015],[s*.324,.045,.099,.022],
            [s*.345,.108,.023,.013],[s*.288,.101,.142,0]]);
          for(let i=0;i<5;i++)wisp(jaw,'head',[0x614d44,0xd8bc8a,0xfff0ce],
            [[s*.041*i,-.039,.264],[s*.056*i,-.098,.245],[s*.059*i,-.154,.159],[s*.074*i,-.282+.036*i,.107]],.046);
        }
        for(let j=0;j<3;j++)orb(head,'head',gold,s*(.29+j*.012),-.062+j*.029,.165-j*.051,.023,.013,.024,3,7);
        for(const f of [-1,1]){
          const leg=f>0?wing(body,s,s*.451,y-.084,.378):group(body,s*.453,y-.084,-.394);
          legs.push({leg,phase:f*s});
          blade(leg,'wing',jade,[[0,0,0,.153],[s*.113,-.128,f*.107,.186],[s*.198,-y+.197,f*.22,.148]],1);
          const cuff=group(leg,s*.089,-.081,f*.074);
          cuff.rotation.set(-f*.461,0,s*.419);
          orb(cuff,'wing',gold,0,0,0,.209,.071,.213,3,14);
          orb(cuff,'wing',shell,0,0,0,.215,.051,.219,2,14);
          for(let j=0;j<3;j++)for(let i=0;i<7;i++){
            const a=(i+j*.5)*Math.PI*2/7;
            const x=s*(.127+.034*j)+Math.sin(a)*.129,z=f*(.129+.035*j)+Math.cos(a)*.131;
            orb(leg,'wing',[0x0d2931,0x296264,0x73917f],x,-.159-.05*j,z,.074,.055,.072,2,8);
          }
          orb(leg,'wing',jade,s*.194,-y+.177,f*.226,.174,.098,.199);
          for(let i=-1;i<=1;i++)blade(leg,'wing',gold,[[s*.18+i*.078,-y+.172,f*.219+.083,.055],
            [s*.194+i*.082,-y+.176,f*.214+.196,.041],[s*.213+i*.091,-y+.096,f*.219+.238,0]],.86);
        }
      }
      tail.position.set(.447,y+.288,-.3);
      const cobra=group(tail);
      const neck=baby?.519:spirit?1.07:.839;
      blade(cobra,'tail',snake,[[-.533,-.216,-.493,.03],[-.038,-.122,-.382,.085],[.287,.008,-.064,.093],
        [.397,.239,.129,.101],[.306,neck*.594,.271,.096],[.116,neck*.781,.244,.079],[.143,neck*.981,.289,.078],[.224,neck,.413,.069]],1,false,0);
      const viper=group(cobra,.224,neck,.413);
      viper.scale.set(.862,.884,1.279);
      hull(viper,'tail',snake,[[-.081,0,0,.064],[-.046,.137,.192,.105],[.037,.156,.186,.088],
        [.123,.114,.092,.032],[.141,0,0,.024]],13);
      blade(cobra,'tail',[0x998686,0xe2cbbb,0xb79180],[[.422,.24,.21,0],[.302,neck*.594,.353,.046],
        [.116,neck*.781,.312,.044],[.139,neck*.941,.342,.032],[.218,neck,.453,0]],.953);
      for(let i=0;i<7;i++){
        const a=i/6;
        wisp(cobra,'tail',snake,[[.294-a*.161,neck*(.562+.393*a),.248],[.243-a*.151,neck*(.636+.348*a),.141],
          [.224-a*.137,neck*(.642+.372*a),.118],[.221-a*.158,neck*(.653+.426*a),.084]],.046);
      }
      jewel(viper,'tail',0,.106,.166,.037,0x55ffe9);
      orb(viper,'tail',[0x764476,0xffce8a],0,-.053,.104,.136,.063,.177);
      for(const s of [-1,1]){
        orb(viper,'tail',rune,s*.103,.039,.221,.039,.021,.022,4,10);
        orb(viper,'tail',[0x191238],s*.108,.042,.239,.009,.021,.009,4,8);
        blade(viper,'tail',gold,[[s*.032,.049,.272,0],[s*.103,.073,.21,.019],[s*.203,.135,.026,0]]);
        blade(viper,'tail',snake,[[s*.064,.051,.041,.039],[s*.163,.073,-.015,.046],[s*.238,.092,-.141,0]]);
        if(!baby)filigree(viper,'tail',[[s*.085,.084,.013,.036],[s*.139,.164,-.045,.025],[s*.138,.252,-.112,0]]);
      }

      if(spirit){
        for(let i=-1;i<=1;i++){
          const peak=group(body,i*.249,1,-.081+i*.078);
          peak.scale.y=i===0?1:i<0?.736:.666;
          blade(peak,'belly',[0x092e4c,0x00746f,0x31cdaa,0xdcfff0,0xffffff],
            [[0,-.156,0,.219],[0,.17,0,.192],[-.056,.407,0,.109],[-.078,.523,-.05,.076],[-.049,.683,-.073,0]],.841);
        }
        for(const r of [.628,.961,1.126])K.fx(ring(body,0x46dcca,r,.007,0,0,0)).rotation.x=Math.PI/2;
        const pine=group(body,-.337,1.117,-.092);
        blade(pine,'belly',[0x452a24,0x985e32],[[0,0,0,.028],[-.057,.178,0,.019],[-.031,.312,0,0]]);
        for(let i=0;i<5;i++){
          const x=(i%2?-1:1)*(.149-.029*i)-.047;
          const h=.143+i*.043;
          blade(pine,'belly',[0x512d25,0x94613c],[[-.044,h-.057,0,.014],[x,h,0,.009],[x*1.29,h+.028,0,0]],.91);
          for(let j=0;j<5;j++)orb(pine,'belly',[0x172b2a,0x38694a,0x9ca960],x+.031*(j-2),h+.032-.009*Math.abs(2-j),.019*Math.sin(j*4),.065,.024+.007*Math.cos(j*2),.064,2,8);
        }
        glow(viper,0x62fcff,.136,0,.166,0);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        cobra.rotation.z=k*.096*Math.sin(2*t);
        viper.rotation.y=-.334+k*.29*Math.sin(t*1.814);
        viper.rotation.x=.114*Math.sin(t*2.7)+(state.sleep?.53:0);
        for(const {leg,phase} of legs)leg.rotation.x=phase*.437*Math.min(1,state.walkSpeed||0)*Math.sin(t*7);
      };
      return finish();
    }
  };
})();
