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
      ascend: '五根长尾迎风铺开，青色眼斑点缀金红尾羽，双翼的长羽向上翻起。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,hull,blade,tuft,orb,gaze,eye,wing,filigree,jewel,feather:flightFeather,wisp,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail,crest}=R;
      const red=[0x320b2a,0x861536,0xc93039,0xec6d41], sun=[0x761737,0xb32c32,0xfb9156,0xffea9f];
      const silk=[0xce3922,0xffad39,0xffe890,0xfff9d1], flame=[0x3e102a,0x9b1736,0xcf3a3b,0xfa904e,0xffe6a3];
      const h=baby?.393:spirit?1.086:.728;
      R.g.userData.modelId='phoenix';
      R.g.scale.setScalar(baby?1.128:spirit?.717:.894);
      head.position.set(0,h+(baby?.432:.916),baby?.172:.449);
      head.scale.setScalar(baby?1.232:.751);
      R.mouth.position.set(0,-.116,.429);
      R.top.position.set(0,baby?.479:.691,-.112);
      R.hand.position.set(-.247,h-.369,.136);
      const chest=group(body,0,h,0);
      if(!baby)chest.scale.x=.824;
      hull(chest,'belly',baby?silk:red,[[-.331,0,0],[-.263,.239,.301,0],[-.06,.36,.484,-.057],
        [.131,.338,.46,-.089],[.29,.214,.277,.011],[.343,0,0,.082]],18);
      if(!baby){
        blade(chest,'belly',red,[[0,.087,.07,.274],[0,.301,.238,.201],[0,.534,.183,.131],[0,.758,.251,.117],[0,.922,.431,.11]],.97,false,0);
        for(let i=0;i<8;i++){
          const y=.853-.073*i,z=.407+.063*Math.cos(i*.842);
          for(const s of [-1,1]){
            wisp(chest,'belly',sun,[[s*.017,y,z-.19],[s*.066,y-.063,z+.021],
              [s*.06,y-.114,z-.025],[s*.027,y-.216,z+.045]],.049);
            wisp(chest,'belly',red,[[s*.012,y,.195],[s*.156,y-.017,.218],[s*.167,y-.139,.051],[s*.144,y-.145,-.143]],.059);
          }
        }
      }
      for(const s of [-1,1])for(let i=0;i<7;i++){
        const a=i/6,x=.27*a,y=.265+.024*a,z=.458-.136*a*a;
        for(let j=0;j<2;j++)wisp(chest,'belly',a<.45?sun:red,[[s*.066,y,.21],
          [s*x,y-.031-j*.135,z+.066],[s*(x+.026),y-.236-j*.121,z+.029],
          [s*(x+.096*a),y-.485+.177*a-.096*j,z-.128]],.071);
      }
      hull(head,'head',red,[[-.18,0,0,.109],[-.123,.192,.208,.072],[-.021,.239,.273,.011],
        [.124,.227,.232,-.026],[.211,.159,.17,-.076],[.257,0,0,-.115]],17);
      hull(head,'head',silk,[[-.136,0,0,.511],[-.091,.044,.118,.368],[-.058,.083,.086,.317],[.008,.058,.063,.278],[.031,0,0,.252]]);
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
        const root=wing(chest,s,s*.258,.134,-.026);
        const fan=group(root);
        fan.scale.setScalar(baby?.451:spirit?1.341:1.027);
        if(spirit)fan.rotation.z=-s*.219;
        if(!spirit)fan.rotation.set(.144,s*(baby?.9:1.021),s*(baby?-.297:-.196),'YZX');
        // 长飞羽组成弧形外轮廓，中层赭红，根部叠上短金羽。
        for(let row=0;row<3;row++){
          const count=(baby?6:10)-row*2;
          for(let i=0;i<count;i++){
            const t=i/(count-1), a=.479-t*1.259;
            const length=(1.34-.601*t)*[1,.741,.448][row];
            const x=length*Math.cos(a),y=length*Math.sin(a),z=.096*row-.303*t;
            const w=.117-.007*row;
            const path=[[0,0,0,.014],[s*x*.422,y*.335+.061,z*.296+.083,w],
              [s*x*.802,y*.631+.017,z*.541+.044,w*.852],[s*x,y+.109*(1-t),z-.172,0]];
            flightFeather(fan,'wing',row===2?sun:row?red:flame,path,.36);
            if(row===0||row===2)blade(fan,'wing',[0x85341c,0xffbe6e,0xfff2ad],
              path.map(([u,v,f,r],j)=>[u,v,f+r*.371,j===1?.009:j===2?.005:0]),.6,false,2);
          }
        }
        if(!baby)for(let i=0;i<4;i++){
          const a=.25+i*.042;
          filigree(fan,'wing',[[s*.047,.027,.161,0],[s*.251,a-.088,.221,.018],[s*.44,a-.064,.116,.01],[s*.576,a,.043,0]]);
        }
      }
      const count=baby?1:2;
      for(let i=-count;i<=count;i++){
        const feather=group(crest,0,.157,-.059);
        plumes.push(feather);
        const x=i*.215,y=(baby?.346:.637)-.118*Math.abs(i);
        const quill=[[0,0,0,.018],[x*.426,y*.276,-.253,.021],[x*.852,y*.465,-.617,.014],[x,y,-.854,0]];
        if(baby)feather.scale.set(.691,.917,.526);
        filigree(feather,'head',quill);
        wisp(feather,'head',silk,[[x*.45,y*.3,-.256],[x*.861,y*.427,-.583],
          [x*1.16,y*.68,-.815],[x,y,-.841]],.043);
      }
      tail.position.set(0,h-.006,-.337);
      const spread=spirit?2:1;
      for(let i=-spread;i<=spread;i++){
        const train=group(tail);
        trains.push(train);
        const a=i/spread,x=a*(spirit?1.241:.932),y=-h+.125+.226*Math.abs(a),z=-1.108+.38*Math.abs(a);
        train.scale.setScalar(baby?.31:1);
        const bend=spirit?.304:.093;
        const path=[];
        const length=spirit?1.36:1.04;
        for(let j=0;j<=16;j++){
          const t=j/16, t2=t*t, fall=t2*(3-2*t);
          const u=x*(.029+.971*fall);
          const v=y*(.45*t+.55*fall)-bend*Math.sin(t*5.81)*Math.sin(t*3.14159);
          const d=z*t*length;
          const radius=.058+.036*Math.cos(t*6.28)+.061*Math.exp(-((t-.8)**2)*96);
          path.push([u,v,d,radius*(1-t**12)]);
        }
        blade(train,'tail',flame,path,.452,false,1);
        if(!baby){
          const [u,v,d]=path[13],tip=group(train,u,v+.058,d+.039);
          tip.rotation.set(-.614,0,-a*1.04);
          orb(tip,'tail',[0x8c3323,0xffb548,0xffebab],0,0,0,.082,.117,.037,3,12);
          orb(tip,'tail',[0x12304d,0x275483,0x5794b2],0,0,.028,.058,.086,.026,2,12);
          for(const s of [-1,1])blade(train,'tail',sun,path.map(([u,v,d,r])=>
            [u+s*r*.69,v+r*.409,d+r*.277,r*.111]),.68,true);
        }
      }
      if(!baby)for(const s of [-1,1])for(let i=0;i<5;i++){
        const x=.627+i*.167;
        wisp(tail,'tail',i%2?red:sun,[[0,.043,0],[s*.453,-h*.866,-.36],
          [s*x*.736,-.063-.153*i,-.764],[s*x,-.754+.106*i,-1.167]],.041);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        legs.forEach((v,i)=>{v.rotation.x=(spirit?.421:0)+(i?1:-1)*.477*Math.min(1,state.walkSpeed||0)*Math.sin(t*7);});
        plumes.forEach((v,i)=>{v.rotation.x=k*.095*Math.sin(3*t-i*.31);});
        trains.forEach((v,i)=>{v.rotation.x=k*.084*Math.sin(2.6*t-i*.671);});
      };
      return finish();
    }
  };
})();
