(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.duck = {
    label: '密探灵鸭', name: '小谍', element: '水',
    exclusive: { owner: '碟中谍' },
    voice: { pitch: 520, type: 'square' },
    egg: { shell: 0xfff6e4, spot: 0xf59a35, glow: 0xc7beff },
    hatchLine: '嘎！代号小谍，前来报到！',
    lines: {
      head: ['嘎！', '墨镜别碰歪了', '今晚打几局？嘎～', '嘘…我在执行秘密任务'],
      belly: ['嘎嘎嘎好痒', '肚子圆是伪装！', '别戳，要暴露位置了'],
      wing: ['扑棱棱！', '翅膀热身中', '这是机密翅膀，轻点摸'],
      tail: ['别揪我的小卷毛！', '哼，原地转身甩掉跟踪'],
      pet: ['嘎…好舒服', '主人最好了', '情报：我很喜欢你'],
      eat: ['嘎呜～好甜', '灵果已安全接收', '嗝～'],
      catch: ['目标已拦截！', '这球逃不过我的眼睛', '再来一个！'],
      miss: ['目标溜走了…', '墨镜挡视线啦', '飞太远啦']
    },
    stageNotes: {
      baby: '毛茸茸的鹅黄小鸭：圆脑袋高高抬着，一双眼角压低的锐利小眼睛，头顶三根往后梳的尖翘呆毛，短扁嘴，迷你墨镜推在额头上，一副随时出任务的机灵样。',
      adult: '金羽别在礼帽上，墨镜映着微光，藏青短披肩用金扣和领带收在胸前。',
      ascend: '帽带和镜片泛起紫光，双翼层层展开，羽色由深蓝渐变为淡紫。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,hull,blade,orb,gaze,wing,flight,tuft,filigree,jewel,wisp,feather,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail,crest}=R;
      const down=baby?[0xe18229,0xffcf46,0xffea80,0xfff5ba]:[0x8484b4,0xe5eaff,0xfffdf4,0xffefd7];
      const navy=[0x050920,0x14182f,0x233666,0x141934], plum=[0x392268,0x8e6dff,0xd3caff];
      const bill=[0xb83c1e,0xff8d1d,0xffca53], metal=[0x934519,0xffc763,0xfff4af];
      R.g.userData.modelId='duck';
      R.g.scale.setScalar(baby?1.194:1.021);
      const h=baby?.453:.654;
      head.position.set(0,h+(baby?.446:.669),.198);
      head.scale.setScalar(baby?1.015:.817);
      R.mouth.position.set(0,-.139,.656);
      R.hand.position.set(-.429,h,.209);
      R.top.position.set(0,baby?.591:.743,0);
      hull(body,'belly',down,[[baby?.114:.184,0,0],[baby?.176:.242,.286,.368,-.064],[h-.034,.421,.632,-.117],
        [h+.198,.401,.494,-.039],[h+.38,.246,.301,.104],[h+.481,0,0,.117]],19);
      hull(head,'head',down,[[-.321,0,0],[-.264,.268,.261,.008],[-.122,.421,.394,.021],[.068,.417,.409],
        [.267,.337,.322,-.021],[.398,.157,.169,-.043],[.424,0,0,-.038]],23);
      jaw.position.set(0,-.144,.324);
      orb(jaw,'head',bill,0,-.033,.144,.203,.052,.171);
      orb(head,'head',[0x68241a],0,-.143,.493,.224,.016,.167);
      blade(head,'head',bill,[[0,-.076,.308,.166],[0,-.075,.421,.188],[0,-.099,.58,.234],[0,-.126,.668,0]],.266);
      const feet=[],fan=[];
      if(!baby){
        // 短披肩由两襟向背后铺开。肩部抬起，衣摆沿羽根起伏。
        const cloak=group(body,0,h+.164,0);
        hull(cloak,'belly',navy,[[0,.546,.56,-.094],[.024,.55,.561,-.094],
          [.148,.454,.489,-.027],[.248,.32,.354,.08],[.291,.209,.266,.137]],28,2);
        for(let i=0;i<22;i++){
          const a=i/22*Math.PI*2;
          const x=Math.sin(a),z=Math.cos(a);
          blade(cloak,'belly',navy,[[x*.146,.261,z*.232+.151,.039],
            [x*.406,.141,z*.463,.094],[x*.539,.013,z*.549-.091,.091],
            [x*.574,-.052-.048*z*z,z*.596-.099,0]],.586,false,0);
          filigree(cloak,'belly',[[x*.43,.161,z*.432,.003],
            [x*.536,.035,z*.574-.086,.007],[x*.573,-.061,z*.605-.096,0]]);
        }
        for(const s of [-1,1]){
          filigree(cloak,'belly',[[0,.123,.516,.012],[s*.172,.096,.491,.011],[s*.289,.139,.386,.011],[s*.353,.168,.307,0]]);
          for(let i=0;i<3;i++)wisp(cloak,'belly',metal,[[s*.069,.124,.498],
            [s*.126,.146,.512],[s*.201,.186-i*.059,.476],[s*.258,.16-i*.072,.446]],.014);
        }
      }
      for(const s of [-1,1]){
        orb(head,'head',[0x883719],s*.091,-.046,.512,.018,.009,.027,2,9);
        gaze(s,.211,.028,.345,.084,0x6647b4,.556,.172,1.016);
        const lens=group(head,s*(baby?.119:.204),baby?.302:.037,baby?.273:.402);
        lens.rotation.set(baby?-.705:0,s*.369,s*.101,'YXZ');
        lens.scale.setScalar(baby?.559:.903);
        orb(lens,'head',metal,0,0,0,.177,.166,.042,3,26);
        orb(lens,'head',spirit?[0xa780ff,0x493399,0x202041,0x8fcaff]:[0x394664,0x11142e,0x090c1d,0x404276],0,0,.015,.165,.154,.043,9,26);
        for(const a of [-.076,-.023])blade(lens,'head',[spirit?0xffe6ff:0x9db5d7],
          [[a-.058,-.039,.048,0],[a,.033,.059,a<-.05?.018:.007],[a+.058,.104,.047,0]],.286,true);
        filigree(lens,'head',[[s*.169,.02,0,.018],[s*.219,.029,-.118,.015],[s*.26,.025,-.338,.009]]);
        const foot=group(body,s*.169,.187,.016);
        foot.rotation.y=s*.192;
        feet.push(foot);
        orb(foot,'belly',bill,0,-.026,0,.041,.139,.049);
        for(let i=0;i<3;i++)orb(foot,'belly',bill,0,-.079-i*.021,.003,.046+i*.004,.018,.052,2,9);
        orb(foot,'belly',bill,0,-.139,.091,.124,.047,.186);
        for(let i=-1;i<=1;i++){
          const toe=group(foot,i*.033,-.142,.117);
          toe.rotation.y=i*.393;
          orb(toe,'belly',bill,0,0,.051,.054,.038,.137);
        }
        const arm=wing(body,s,s*.357,h+.118,.03);
        if(spirit)fan.push(flight(arm,s,.986,[0x151b4d,0x473199,0xbebaff,0xfffbff],plum,[0xffdd98],8));
        else{
          for(let i=0;i<6;i++)blade(arm,'wing',baby?down:[0xffffff,0xdfdffe,0x414370,0x0d152f],
            [[0,0,.121,.078],[s*.076,.042-i*.052,-.084,.119],[s*.096,.092-i*.078,-.375,.078],
              [s*.037,.151-i*.113,-.516,0]],.742,false,1);
        }
        if(!baby){
          for(let i=0;i<3;i++){
            const start=.019+i*.039;
            filigree(body,'belly',[[s*.239,h+.246,.512,0],[s*(.263+start),h+.301,.46,.009],
              [s*(.312+start),h+.309,.433,.007],[s*(.323+start),h+.342,.382,0]]);
          }
          blade(body,'belly',navy,[[s*.438,h+.541,-.067,0],[s*.326,h+.369,.151,.139],[s*.257,h+.254,.359,.116],[s*.096,h+.036,.533,0]],.547);
          filigree(body,'belly',[[s*.422,h+.524,-.044,0],[s*.356,h+.352,.211,.014],[s*.278,h+.236,.421,.011],[s*.111,h+.046,.54,0]]);
        }
        for(let i=0;i<4;i++)tuft(head,'head',down,[s*.234,-.048,.19],[s*.361,-.106-i*.022,.188],[s*.467,-.067-i*.052,.044],.047);
      }
      filigree(head,'head',[[-.064,baby?.302:.078,baby?.302:.461,.016],[0,baby?.326:.093,baby?.321:.476,.012],[.064,baby?.302:.078,baby?.302:.461,.016]]);
      if(baby){
        for(let i=-1;i<=1;i++)blade(crest,'head',down,[[0,.312,0,.062],[i*.069,.446,-.051,.071],[i*.131,.596-.067*Math.abs(i),-.144,0]],.7,false,0);
      }else{
        const hat=group(crest,0,.271,-.018);
        hat.rotation.set(.073,-.193,-.134);
        orb(hat,'head',navy,0,0,0,.537,.047,.502,2,28);
        hull(hat,'head',navy,[[0,.37,.354],[.121,.341,.336],[.297,.325,.302],[.349,.274,.25],[.322,0,0]],22);
        hull(hat,'head',spirit?plum:[0x704018,0xd78e33,0xffd485],[[.042,.372,.362],[.09,.361,.351],[.129,.351,.344]],22);
        jewel(hat,'head',.179,.093,.306,.042,0xffc574);
        feather(hat,'head',metal,[[.193,.091,.267,.011],[.346,.273,.214,.087],[.47,.456,.136,.061],[.647,.536,.04,0]]);
        filigree(hat,'head',[[.191,.094,.291,.009],[.346,.272,.254,.008],[.499,.471,.152,.006],[.638,.54,.055,0]]);
        blade(body,'belly',spirit?plum:navy,[[0,h+.309,.511,.068],[0,h+.221,.537,.037],[0,h-.06,.547,.067],[.067,h-.194,.473,0]],.412);
        jewel(body,'belly',0,h+.292,.542,.045,0xc0adff);
        orb(head,'head',navy,.411,-.013,-.012,.076,.122,.116);
        orb(head,'head',plum,.476,-.013,-.012,.028,.076,.082);
        orb(head,'head',metal,.503,-.011,-.013,.009,.048,.05,3,12);
        blade(head,'head',navy,[[.461,-.067,.016,.012],[.464,-.192,.153,.014],[.28,-.209,.337,.012]],1);
        orb(head,'head',navy,.278,-.211,.334,.046,.026,.031);
      }
      tail.position.set(0,h,-.486);
      for(let i=-2;i<=2;i++)blade(tail,'tail',baby||i?down:navy,[[i*.041,0,0,.066],[i*.069,.104,-.185,.104],
        [i*.101,.234,-.301,.071],[i*.137,.468-.106*Math.abs(i),-.258,0]],.67,false,1);
      if(!baby)orb(body,'belly',metal,0,h+.303,.521,.072,.064,.03,3,12);
      R.update=(t,dt,state={})=>{
        const k=Math.min(1,state.walkSpeed||0);
        feet.forEach((v,i)=>{v.rotation.x=(i?1:-1)*k*.692*Math.sin(t*9);});
        tail.rotation.z=.127*Math.sin(t*3);
        fan.forEach((v,i)=>{v.rotation.y=(i?1:-1)*.142*Math.sin(t*3.2);});
      };
      return finish();
    }
  };
})();
