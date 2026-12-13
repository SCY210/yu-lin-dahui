(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.baize = {
    label: '昆仑白泽', name: '白泽', element: '火', tier: 'gift',
    voice: { pitch: 880, type: 'sine' },
    egg: { shell: 0xf3f5fa, spot: 0x6c83ad, glow: 0x8fb6ff },   /* white fur, the blue antlers, the blue spirit fire */
    hatchLine: '……你好呀。昆仑山上的事，我都知道哦。',
    lines: {
      head: ['嗯？', '小心别碰到角', '今晚打几局？我算算…', '额头的云纹会发光哦'],
      belly: ['嘿嘿，好痒', '胸毛最软了', '别挠啦！'],
      wing: ['耳朵听得见很远的声音', '别捏耳朵嘛', '我听见羽毛球的风声了'],
      tail: ['尾巴尖是灰色的', '别拽我尾巴', '尾巴扫扫～'],
      pet: ['好舒服…', '主人的手好暖', '再摸摸下巴'],
      eat: ['好吃！', '这颗灵果我认识，很甜', '嗝～'],
      catch: ['接住啦！', '我早就算到它会落在这儿', '再来一个！'],
      win: ['我就知道会赢', '主人好厉害！', '天下万物，今晚属你最强'],
      night: ['Zzz…（角尖亮着一点蓝光）']
    },
    stageNotes: {
      baby: '乖乖坐着的小白泽：雪白的毛，一双水汪汪的大眼睛，额前一个蓝色的云纹，头顶冒出两只分了一个小叉的鹿角芽和一撮火苗似的白毛，两只尖耳朵向两边张开，胸前一圈软毛，爪子是深灰色的。',
      adult: '端坐的成年白泽：头顶一对高高的分叉大鹿角，从浅蓝渐渐变成深蓝，额前三个蓝色云纹，大眼睛，火苗似的白色冠毛，胸前一大圈蓬松的毛，四条腿越往下越灰，深灰的爪子带着小尖爪，蓬松的尾巴搭在地上，尾尖是深灰色的。',
      ascend: '坐在一团云上，周身燃着蓝色的灵火，鹿角和云纹发出蓝光，身后一圈光环上跳着八簇蓝焰，身旁浮着一卷展开的白泽图。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,tuft,lock,filigree,jewel,face,wing,nimbus,glow,finish}=K.sculpt(stage);
      const {head,body,tail,crest}=R;
      const snow=[0x434786,0xb5c6ef,0xeaf5ff,0xfffffb], silk=[0x6880be,0xfff3e7,0xfffffb,0xd8dbff];
      const night=[0x151637,0x434579,0x898eba], azure=[0xc0eaff,0x6180ec,0x172b76,0x1b1245];
      const flame=[0x242394,0x416bff,0x77faff,0xffffff], blue=[0x172761,0x366cef,0x70defe];
      R.g.userData.modelId='baize';
      R.g.scale.setScalar(baby?1.09:spirit?.85:.91);
      const y=baby?.812:1.168;
      head.position.set(0,y,.211);
      head.scale.setScalar(baby?1.05:.958);
      R.top.position.set(0,baby?.697:1.13,0);
      R.hand.position.set(-.19,.12,.43);
      orb(body,'belly',snow,0,y*.463,-.104,.373,y*.501,.415,0,22);
      face(silk,blue,0xc0adff,false);
      const ears=[],wisps=[];
      for(const s of [-1,1]){
        const ear=wing(head,s,s*.258,.111,-.037);
        ears.push(ear);
        lock(ear,'wing',silk,[[0,0,0,.091],[s*.146,.047,0,.146],[s*.303,.148,-.026,.091],[s*.437,.303,-.089,0]]);
        blade(ear,'wing',[0x42347e,0xd198cb,0xffdeee],[[s*.064,.032,.069,0],[s*.172,.073,.092,.084],[s*.338,.206,.014,0]],.41);
        const horn=group(head,s*.19,.224,-.102);
        horn.scale.setScalar(baby? .58:spirit?1.09:.93);
        blade(horn,'head',azure,[[0,0,0,.093],[s*.095,.282,-.043,.074],[s*.322,.464,-.107,.046],
          [s*.423,.666,-.188,.029],[s*.403,.872,-.199,0]],.94);
        for(let i=0;i<(baby?1:3);i++){
          const [x,h,z,dx]=[[.122,.284,-.055,-.076],[.266,.429,-.091,.337],[.365,.539,-.143,-.127]][i];
          blade(horn,'head',azure.slice(1),[[s*x,h,z,.046],[s*(x+dx*.61),h+.114,z+.022,.032],
            [s*(x+dx),h+.284,z+.018,0]],.92);
        }
        if(!baby)filigree(horn,'head',[[0,0,.079,0],[s*.024,.169,.069,.018],[s*.143,.34,-.009,.013],[s*.354,.524,-.068,0]]);
        if(spirit)glow(horn,0x69beff,.172,s*.403,.823,-.199);
        for(let i=0;i<7;i++)for(let j=0;j<3;j++){
          const x=.032+i*.047, a=y-.162-j*.066, z=.449-i*i*.006-.026*j;
          tuft(body,'belly',j%2?snow:silk,[s*x,a,.229],[s*(x+.021),a-.147,z],
            [s*(x+.034*i),a-.403+.04*i+.04*Math.cos(i*3+j),z-.046-i*.032],.075);
        }
        orb(body,'belly',snow,s*.307,.247,-.17,.23,.265,.321,0);
        blade(body,'belly',[0xefffff,0xceebff,0x646e9a,0x323356],[[s*.172,y*.598,.18,.13],
          [s*.18,y*.37,.267,.119],[s*.172,.097,.336,.084]],.99);
        for(const [x,z] of [[.173,.383],[.397,.006]]){
          orb(body,'belly',night,s*x,.094,z,.119,.099,.156,0,12);
          for(let i=-1;i<2;i++)tuft(body,'belly',silk,[s*x+.06*i,.099,z+.115],[s*x+.06*i,.067,z+.154],[s*x+.06*i,.041,z+.171],.018);
        }
        if(!baby)blade(head,'head',blue,[[s*.044,.193,.268,0],[s*.121,.159,.272,.017],
          [s*.191,.184,.217,.015],[s*.171,.209,.204,0]],.72);
      }
      for(let i=-3;i<=3;i++){
        const wisp=group(crest,i*.043,.189,.013);
        wisps.push(wisp);
        blade(wisp,'head',snow,[[0,0,0,.048],[i*.017,.094,.035,.092],
          [i*.03,.212-Math.abs(i)*.041,-.044,.064],[i*.048+.048,.368-Math.abs(i)*.068,-.239,0]],.88,false,0);
      }
      blade(head,'head',blue,[[0,.054,.369,0],[-.064,.126,.316,.017],[0,.226,.237,.033],
        [.067,.133,.309,.021],[.013,.111,.331,.012],[0,.162,.302,0]],.72);
      if(!baby){
        for(const s of [-1,1])filigree(body,'belly',[[s*.376,y-.316,.216,0],[s*.206,y-.464,.506,.017],[0,y-.532,.526,.012]]);
        jewel(body,'belly',0,y-.559,.536,.071,0x3866ff);
      }
      tail.position.set(0,.222,-.366);
      for(let i=-4;i<=4;i++){
        const t=i*.036;
        blade(tail,'tail',[0x575383,0xb6c4ee,0xfffffa,0xcdd4f8,0x443b77,0x17153a],
          [[0,0,0,.092],[.354,.071+t,-.213,.144],[.667,.144+t,-.147,.175],
            [.857,.303+t,-.104,.136],[.906,.586+t,-.106,.084],[1.118-.011*i*i,.676+t,-.217,0]],.84,false,0);
      }
      const wheel=spirit&&nimbus(1.079,-.804,1.016,0x8fbaff,8);
      if(wheel){
        for(let i=0;i<8;i++){
          const fire=group(wheel);
          fire.rotation.z=i*Math.PI/4;
          blade(fire,'tail',flame,[[0,.966,0,0],[0,1.074,0,.064],[.048,1.142,0,.03],[.042,1.24,0,0]],.75);
        }
        K.fx(wheel);
        const scroll=group(body,-.808,.744,.077);
        scroll.rotation.set(-.15,.39,-.23);
        blade(scroll,'belly',[0xffe6aa,0xfff7dc,0xf1c783],[[-.239,0,0,.161],[0,0,-.056,.161],[.239,0,0,.161]],.103);
        for(const s of [-1,1])filigree(scroll,'belly',[[s*.239,-.211,0,.023],[s*.239,0,0,.027],[s*.239,.211,0,.023]]);
        for(let i=-3;i<=3;i++)for(let j=0;j<4;j++)blade(scroll,'belly',azure,
          [[i*.052-.012,.1-j*.058,-.035+i*i*.005,.008],[i*.052+.013,.109-j*.058,-.035+i*i*.005,.009]],.9);
        for(let i=-2;i<=2;i++)orb(body,'belly',snow,i*.231,-.053,0,.31,.123,.456,0,12);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.22:1;
        ears.forEach((v,i)=>{v.rotation.y=k*.189*Math.sin(2*t+i)**9;});
        wisps.forEach((v,i)=>{v.rotation.x=k*.104*Math.sin(t*2.7-i*.371);});
        tail.rotation.z=k*.095*Math.sin(t*1.72);
        if(wheel)wheel.rotation.z=-t*.124;
      };
      return finish();
    }
  };
})();
