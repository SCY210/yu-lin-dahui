(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.phoenix = {
    label: '赤霞灵凰', name: '小凰', element: '火', tier: 'rare',
    voice: { pitch: 1450, type: 'sine' },
    egg: { shell: 0xe45a66, spot: 0xf6c143, glow: 0xffcf4a },   /* crimson lightened ~10%, its gold markings, its sun-gold glow */
    hatchLine: '啾哩——！浴火出壳，第一眼就看见主人啦！',
    lines: {
      head: ['啾哩～', '凤冠别摸歪了哦', '今晚打几局？本凰陪你', '凤鸣一声，球场开张！'],
      belly: ['咯咯，肚子暖乎乎的', '别戳啦，要冒小火星了', '肚子软软的，像小太阳'],
      wing: ['扑——看我的金边翅膀！', '展翅，热身完毕！', '翅膀一扇，满场生风'],
      tail: ['尾羽是凤凰的宝贝，不许拔！', '哼，转一圈晃晕你', '尾巴上的眼睛在看你哦'],
      pet: ['啾…好舒服', '羽毛被顺得亮亮的', '主人的手暖暖的'],
      eat: ['好甜！凤凰也爱吃灵果', '嗝～冒了朵小火花', '吃饱了才能浴火嘛'],
      catch: ['接住啦！凤凰点头！', '这球，本凰拿下了', '再来一个！'],
      win: ['凤舞九天，主人最强！', '连胜继续，火力全开！'],
      night: ['Zzz…（尾羽一闪一闪）']
    },
    stageNotes: {
      baby: '雏凰额上长出三枚小冠羽，金色绒羽覆住前胸。',
      adult: '赤金长冠，弯喙金瞳，三根带眼斑的长尾羽从身后垂下。',
      ascend: '五根长尾迎风铺开，火红双翼与背后的日轮相映。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,hull,blade,tuft,orb,gaze,eye,wing,filigree,jewel,nimbus,glow,finish}=K.sculpt(stage);
      const {head,body,jaw,tail,crest}=R;
      const red=[0x691139,0xbb1231,0xf84327,0xff9834], sun=[0x972330,0xf75a1b,0xffb636,0xffeda1];
      const silk=[0xce3922,0xffad39,0xffe890,0xfff9d1], flame=[0x800e40,0xc80d3b,0xff3d1c,0xffbb29,0xfff6af];
      const h=baby?.393:spirit?.924:.697;
      R.g.userData.modelId='phoenix';
      R.g.scale.setScalar(baby?1.128:spirit?.819:.899);
      head.position.set(0,h+(baby?.437:.811),baby?.172:.376);
      head.scale.setScalar(baby?1.416:.986);
      R.mouth.position.set(0,-.116,.429);
      R.top.position.set(0,baby?.479:.691,-.112);
      R.hand.position.set(-.247,h-.369,.136);
      const chest=group(body,0,h,0);
      hull(chest,'belly',baby?silk:red,[[-.331,0,0],[-.263,.239,.301,0],[-.06,.36,.484,-.057],
        [.131,.338,.46,-.089],[.29,.214,.277,.011],[.343,0,0,.082]],18);
      if(!baby){
        blade(chest,'belly',red,[[0,.087,.07,.274],[0,.301,.238,.201],[0,.526,.199,.134],[0,.693,.276,.127],[0,.826,.366,.132]],.97,false,0);
        for(let i=0;i<7;i++)for(let j=-1;j<=1;j++){
          const y=.706-.083*i,z=.413+.047*Math.cos(i*.91);
          tuft(chest,'belly',silk,[j*.041,y,z-.084],[j*.068,y-.051,z+.024],[j*.094,y-.169,z+.056],.058,1);
        }
      }
      for(const s of [-1,1])for(let i=0;i<5;i++)for(let j=0;j<4;j++){
        const x=.017+i*.045, y=.29-j*.077+i*.023,z=.416-i*i*.0061-.008*j;
        tuft(chest,'belly',i<2?silk:sun,[s*x,y,.194],[s*(x+.028),y-.121,z+.018],
          [s*(x+.018*i),y-.318+i*.014,z-.053-.037*j],.072,1);
      }
      hull(head,'head',red,[[-.18,0,0,.109],[-.123,.192,.208,.072],[-.021,.239,.273,.011],
        [.124,.227,.232,-.026],[.211,.159,.17,-.076],[.257,0,0,-.115]],17);
      hull(head,'head',silk,[[-.157,0,0,.445],[-.101,.043,.081,.353],[-.058,.083,.086,.317],[.008,.058,.063,.278],[.031,0,0,.252]]);
      jaw.position.set(0,-.112,.214);
      orb(jaw,'head',sun,0,-.009,.076,.064,.029,.099);
      const legs=[],plumes=[],trains=[];
      for(const s of [-1,1]){
        if(baby)gaze(s,.122,.016,.241,.067,0xffc333,.52,.161,1.127);
        else eye(s,.128,.021,.244,.69,0xffe665,.607);
        filigree(head,'head',[[s*.047,.034,.287,0],[s*.131,.089,.224,.015],[s*.242,.123,.078,.024],[s*.356,.198,-.173,0]]);
        for(let i=0;i<5;i++)tuft(head,'head',i%2?red:sun,[s*.132,.047-i*.027,.082],[s*.223,.051-i*.038,-.023],[s*(.372-i*.023),.137-i*.054,-.255],.047,1);
        const leg=group(chest,s*.122,-.16,.045);
        legs.push(leg);
        const l=spirit?.527:h-.183;
        blade(leg,'belly',sun,[[0,0,0,.078],[0,-l*.391,-.042,.056],[0,-l*.537,-.076,.031],[0,-l,.017,.024]],.96,false,3);
        for(let i=-1;i<=1;i++)blade(leg,'belly',silk,[[0,-l,.017,.024],[i*.047,-l+.013,.105,.017],[i*.088,-l-.018,.187-.031*Math.abs(i),0]],.95);
        const root=wing(chest,s,s*.263,.132,-.023);
        const fan=group(root);
        fan.scale.setScalar(baby?.43:spirit?1.177:.902);
        if(!spirit)fan.rotation.set(.144,s*(baby?.9:1.021),s*(baby?-.297:-.196),'YZX');
        // 长飞羽组成弧形外轮廓，中层赭红，根部叠上短金羽。
        for(let row=0;row<3;row++){
          const count=(baby?6:11)-row;
          for(let i=0;i<count;i++){
            const t=i/(count-1), a=.649-t*1.418, length=(1.189-.46*t)*[1,.687,.406][row];
            const x=length*Math.cos(a),y=length*Math.sin(a),z=.061*row-.332*t;
            const w=.103-.009*row;
            blade(fan,'wing',row===2?sun:row?red:flame,[[0,0,0,.034],[s*x*.399,y*.425+.085,z*.25+.039,w],
              [s*x*.761,y*.739+.055,z*.551+.046,w*.812],[s*x,y,z-.148,0]],.382,false,1);
            if(!row&&i%2===0)filigree(fan,'wing',[[s*x*.436,y*.46+.096,z*.32+.077,0],
              [s*x*.758,y*.731+.059,z*.56+.072,.008],[s*x,y,z-.145,0]]);
          }
        }
        if(!baby)blade(tail,'tail',sun,[[s*.099,.018,.042,.024],[s*.587,.067,-.416,.039],
          [s*.975,.461,-.898,.026],[s*1.006,.842,-.977,.021],[s*.762,.966,-1.052,0]],.572);
      }
      const count=baby?1:2;
      for(let i=-count;i<=count;i++){
        const feather=group(crest,0,.157,-.059);
        plumes.push(feather);
        const x=i*.186,y=(baby?.346:.571)-.091*Math.abs(i);
        blade(feather,'head',sun,[[0,0,0,.041],[x*.424,y*.521,-.127,.028],[x*.858,y*.843,-.271,.053],[x*1.123,y,-.436,0]],.457,false,1);
        if(!baby)jewel(feather,'head',x*.814,y*.843,-.237,.029,0xff3635);
      }
      tail.position.set(0,h-.006,-.337);
      const spread=spirit?2:1;
      for(let i=-spread;i<=spread;i++){
        const train=group(tail);
        trains.push(train);
        const a=i/spread,x=a*(spirit?1.161:.858),y=-h+.164+Math.abs(a)*.223,z=-1.173+Math.abs(a)*.38;
        train.scale.setScalar(baby?.39:1);
        blade(train,'tail',flame,[[i*.041,0,0,.061],[x*.41,-.086,-.362,.084],[x*.641,y*.821,z*.691,.072],
          [x,y,z,.164],[x*1.081,y+.281,z-.399,0]],.432,false,1);
        if(!baby){
          blade(train,'tail',[0x490f40,0xba1434,0xffb329],[[x*.875,y-.046,z+.131,0],
            [x,y+.048,z+.031,.103],[x*1.047,y+.162,z-.182,0]],.66);
          jewel(train,'tail',x,y+.058,z+.092,.052,0xffb21b);
        }
      }
      if(spirit)for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const a=group(tail,0,-.073,-.052);
          a.rotation.y=s*(.216+i*.175);
          blade(a,'tail',flame,[[0,0,0,.073],[s*.159,-.192,-.363,.1],[s*.245,-.526,-.638,.105],
            [s*.334,-.729,-.741,.054],[s*.399,-.861,-.678,0]],.43,false,1);
        }
      }
      const wheel=spirit&&nimbus(1.191,-1.531,1.119,0xffaf3c,12);
      if(wheel)glow(wheel,0xff7024,1.136,0,0,0);
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        legs.forEach((v,i)=>{v.rotation.x=(spirit?.421:0)+(i?1:-1)*.477*Math.min(1,state.walkSpeed||0)*Math.sin(t*7);});
        plumes.forEach((v,i)=>{v.rotation.x=k*.095*Math.sin(3*t-i*.31);});
        trains.forEach((v,i)=>{v.rotation.x=k*.084*Math.sin(2.6*t-i*.671);});
        if(wheel)wheel.rotation.z=t*.129;
      };
      return finish();
    }
  };
})();
