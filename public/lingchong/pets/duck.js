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
      ascend: '镜片和帽带泛起紫光，收起的白羽略带鸢尾色，展翅时露出内侧的蓝紫飞羽。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,hull,blade,orb,gaze,wing,tuft,filigree,jewel,wisp,feather,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail,crest}=R;
      const down=baby?[0xe18229,0xffcf46,0xffea80,0xfff5ba]:[0x8484b4,0xe5eaff,0xfffdf4,0xffefd7];
      const navy=[0x050920,0x14182f,0x233666,0x141934], plum=[0x392268,0x8e6dff,0xd3caff];
      const bill=[0xb83c1e,0xff8d1d,0xffca53], metal=[0x934519,0xffc763,0xfff4af];
      R.g.userData.modelId='duck';
      R.g.scale.setScalar(baby?1.194:1.021);
      const h=baby?.466:.696;
      R.hover=false;
      head.position.set(0,h+(baby?.431:.686),.198);
      head.scale.setScalar(baby?1.015:.789);
      R.mouth.position.set(0,-.139,.656);
      R.hand.position.set(-.429,h,.209);
      R.top.position.set(0,baby?.591:.743,0);
      hull(body,'belly',down,[[baby?.114:.184,0,0],[baby?.176:.242,.286,.368,-.064],[h-.067,.406,.621,-.116],
        [h+.184,.371,.48,-.039],[h+.38,.246,.301,.104],[h+.481,0,0,.117]],19);
      hull(head,'head',down,[[-.321,0,0],[-.264,.268,.261,.008],[-.122,.421,.394,.021],[.068,.417,.409],
        [.267,.337,.322,-.021],[.398,.157,.169,-.043],[.424,0,0,-.038]],23);
      jaw.position.set(0,-.144,.324);
      orb(jaw,'head',bill,0,-.033,.144,.203,.052,.171);
      orb(head,'head',[0x68241a],0,-.143,.493,.224,.016,.167);
      blade(head,'head',bill,[[0,-.076,.308,.166],[0,-.075,.421,.188],[0,-.099,.58,.234],[0,-.126,.668,0]],.266);
      const feet=[],fan=[];
      let spread=0;
      if(!baby){
        // 短披肩由两襟向背后铺开。肩部抬起，衣摆沿羽根起伏。
        const cloak=group(body,0,h+.164,0);
        hull(cloak,'belly',navy,[[-.024,.541,.561,-.094],[-.008,.55,.567,-.092],
          [.087,.495,.518,-.046],[.148,.429,.484,-.026],[.25,.331,.361,.081],
          [.277,.279,.283,.105],[.349,.317,.307,.106],[.372,.323,.311,.101]],38,2);
        // 用一道闭合金线沿衣摆滚边，衣料在肩部收紧。
        const hem=[];
        for(let i=0;i<=44;i++){
          const a=i/44*Math.PI*2;
          hem.push([.544*Math.sin(a),-.021,.564*Math.cos(a)-.094]);
        }
        filigree(cloak,'belly',hem.map(p=>[...p,.006]));
        for(const s of [-1,1]){
          filigree(cloak,'belly',[[0,.123,.516,.009],[s*.146,.096,.491,.009],[s*.249,.112,.378,.009],[s*.311,.131,.275,0]]);
          for(let i=0;i<2;i++)wisp(cloak,'belly',metal,[[s*.069,.124,.498],
            [s*.126,.146,.512],[s*.154,.173-i*.049,.475],[s*.204,.153-i*.052,.438]],.014);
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
        // 翼臂从肩下向尾部折回。长飞羽贴在内层，短覆羽由前向后压在上面。
        const arm=wing(body,s,s*.329,h+.051,.142);
        const fold=group(arm), tips=group(fold,.248,-.042,0);
        fan.push({arm,fold,tips,s});
        fold.scale.set(s*(baby?.776:1),baby?.771:1,baby?.68:1);
        const lining=baby?[0xde8e24,0xffcb43,0xffea85,0xffdf70]:[0x978883,0xe1d7ca,0xfff6e8,0xfffefa];
        const white=baby?[0xc87724,0xffcf51,0xffe98a]:[0xa49b97,0xe1d9cb,0xfff7e9,0xffffff];
        orb(fold,'wing',white,.271,-.101,.011,.272,.159,.119,7,18);
        for(let row=0;row<3;row++){
          const count=(spirit?8:7)-row;
          for(let j=0;j<count;j++){
            const t=j/(count-1),reach=[1,.755,.533][row];
            const x=(.793-.331*t**1.67)*reach;
            const y=.023-.362*t+.023*row;
            const z=.076+row*.046-.122*(t-.336)**2-.021*x;
            const pal=row===0&&spirit?[0x423669,0xb9aee2,0xf4e8ff,0xfffffd]:row===0?lining:white;
            const offset=row===0?.248:0,depth=.429;
            const path=[[.017,.041-t*.119,0,.009],[x*.36,y*.488-.016,z*.773,.064],
              [x*.748,y*.948-.018,z+.027,.073],[x*.932,y-.008,z+.016,.041],
              [x,y+.016,z-.006,0]];
            blade(row===0?tips:fold,'wing',pal,path.map(([u,v,f,r])=>[u-offset,v+(row===0?.042:0),f,r]),depth,false,1);
          }
        }
        // 背面有浅色里羽，转身和展翅时仍然能看到完整翅形。
        for(let j=0;j<5;j++){
          const u=j/4;
          wisp(fold,'wing',lining,[[.031,0,-.013],[.262,-.201*u,-.141],
            [.409,-.346*u,-.096],[.609-.148*u,.104-.423*u,-.027]],.078);
        }
        if(!baby){
          blade(body,'belly',navy,[[s*.357,h+.504,-.085,0],[s*.293,h+.378,.168,.104],
            [s*.214,h+.296,.385,.082],[s*.115,h+.169,.489,0]],.537);
          filigree(body,'belly',[[s*.357,h+.504,-.085,0],[s*.283,h+.381,.241,.009],
            [s*.212,h+.296,.436,.009],[s*.104,h+.155,.493,0]]);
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
        const opening=state.act==='cast'||state.act==='flap'||state.act==='cheer'||state.held;
        const flutter=Math.max(0,Math.abs(fan[0].arm.rotation.z)-.068);
        const target=Math.min(1,(opening?.834:0)+flutter*.796+(state.hop||0)*.621);
        spread+=(target-spread)*Math.min(1,dt*11);
        for(const {arm,fold,tips,s} of fan){
          fold.rotation.order='YXZ';
          fold.rotation.y=s*(1.491-spread*1.269+.021*Math.sin(t*2.08));
          fold.rotation.z=s*(-.074+.401*spread);
          arm.rotation.z=arm.userData.s*Math.min(.48,Math.abs(arm.rotation.z));
          tips.rotation.z=(.029+.225*spread)*Math.sin(t*3.159-.514);
        }
      };
      return finish();
    }
  };
})();
