(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.huodou = {
    label: '吞焰祸斗', name: '炭团', element: '火', tier: 'gift',
    voice: { pitch: 640, type: 'triangle' },
    egg: { shell: 0x2e2729, spot: 0x8a2a1e, glow: 0xff9a3c },   /* 炭灰的蛋壳、暗红的炭纹、橘色的火光 */
    hatchLine: '汪！噗——炭团滚出来啦，鼻子还冒着烟呢。',
    lines: {
      head: ['汪？', '鼻子在冒烟，不是生气啦', '今晚打几局？我先暖暖场', '耳朵尖烫烫的，小心哦'],
      belly: ['肚子里是火囊，暖和吧', '嘿嘿，好痒', '别按，要打火嗝了…嗝～'],
      wing: ['耳朵尖是炭火的颜色', '别捏耳朵，会掉火星', '听见球拍的声音了！'],
      tail: ['尾巴一摇，火星乱飞', '别拽！尾巴尖烫手', '摇摇摇～'],
      pet: ['呼噜…像在炉边打盹', '主人的手好暖，和我一样', '再挠挠下巴嘛'],
      eat: ['衔炭！嘎嘣脆', '吞焰！好辣好过瘾', '嗝——冒烟了'],
      catch: ['接住啦！', '嗷呜，一口衔住', '再来一个！'],
      win: ['燎天！赢啦！', '主人好厉害！', '今天的火，烧得正旺'],
      night: ['Zzz…（鼻尖冒着一缕细烟）']
    },
    stageNotes: {
      baby: '圆滚滚的黑炭球小狗，耳尖泛着暗红，尾巴尖亮着一点火星，鼻子时不时冒一缕烟。',
      adult: '炭黑的身子透出层层暗红，背上一道火裂纹像没烧透的炭，颈下挂着一枚小铜铃。',
      ascend: '食火化形，脊背燃起一条低矮的火鬃，火囊透出橘光，身侧三处火斑明灭，脚下踏着一团烧红的烟云。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,filigree,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      // 炭色分层：底部深褐，顶部炭灰，边缘透出暗红。
      const coal=[0x1e1416,0x3c2c2d,0x5e4d4e,0x7a6a6b], dusk=[0x1d1416,0x3b2b2b,0x5a3f3a];
      const ash=[0x1a1214,0x3e3134,0x6a5a58,0x7e6c68];
      const ember=[0x2a1715,0x6a2218,0xb8391b,0xff8a3a], fire=[0x9a2410,0xff5c1c,0xffaa45,0xfff2c0];
      const muzzle=[0x1f1515,0x4a3632,0x66504a];
      const h=baby?.36:.6, len=baby?.4:.68;
      R.g.userData.modelId='huodou';
      R.g.scale.setScalar(baby?1.18:spirit?.9:1);
      R.hover=false;
      head.position.set(0,h+(baby?.4:.5),len*(baby?.78:1.04));
      head.scale.setScalar(baby?1.14:.94);
      const spine=group(body,0,h,0);
      if(baby)hull(spine,'belly',coal,[[-.3,0,0,.04],[-.24,.22,.3,.03],[-.09,.33,.43,.01],
        [.08,.35,.44,0],[.22,.28,.36,-.01],[.3,.14,.2,0],[.33,0,0,0]],22);
      else hull(spine,'belly',coal,[[-.3,0,0,.18],[-.24,.21,len*.6,.12],[-.08,.28,len*.9,.05],
        [.09,.3,len,.01],[.23,.25,len*.88,-.02],[.31,.12,len*.6,.02],[.33,0,0,.06]],22);
      // 颈背连到后脑。
      if(!baby)blade(spine,'belly',dusk.concat(coal.slice(2)),[[0,-.05,len*.5,.27],[0,.18,len*.78,.25],[0,.4,len*.98,.19]],1,false,0);
      // 狗头圆颅、短吻，鼻头湿亮。
      hull(head,'head',coal,[[-.29,0,0,.11],[-.25,.21,.22,.085],[-.16,.31,.29,.05],
        [-.05,.355,.31,.02],[.07,.355,.305,0],[.19,.32,.28,-.03],[.28,.24,.21,-.05],
        [.33,.13,.12,-.06],[.35,0,0,-.065]],28);
      const snout=baby?.72:1.15;
      hull(head,'head',muzzle,[[-.21,0,0,.27],[-.18,.125,.13*snout,.3+.03*snout],[-.11,.135,.165*snout,.31+.04*snout],
        [-.03,.115,.15*snout,.3+.03*snout],[.04,.07,.1*snout,.29],[.07,0,0,.27]],14);
      const tip=.3+.205*snout;
      orb(head,'head',[0x060405,0x1e1517,0x4a3a3a],0,-.065,tip-.012,.07,.046,.05,2,14);
      for(const s of [-1,1])orb(head,'head',[0x3a0f0a,0x8a2a14],s*.026,-.074,tip+.03,.012,.009,.008,4,8);
      const gape=baby?.026:.04;
      jaw.position.set(0,-.18,.2+.04*snout);
      orb(jaw,'head',[0x140a0c,0x4a1a1c,0x1a0c0e],0,-.015,.12,.1,.024+gape,.1*snout+.01,2,14);
      orb(jaw,'head',muzzle,0,-.035-gape,.11,baby?.085:.1,baby?.034:.042,.11*snout,7,16);
      orb(jaw,'head',[0xa8443e,0xe87a6c,0xf29a88],0,-.012-gape*.8,.16+.03*snout+(baby?.02:0),baby?.058:.06,baby?.02:.014,baby?.06:.045,2,12);
      R.mouth.position.set(0,-.215-gape*.46,tip-.03);
      R.top.position.set(0,.5,0);
      R.hand.position.set(-.3,.16,len);
      const legs=[],ears=[],flames=[],sparks=[];
      for(const s of [-1,1]){
        // 立耳，耳尖像没烧透的炭。
        const ear=wing(head,s,s*.2,.24,-.05);
        ears.push(ear);
        ear.rotation.z=-s*(baby?.42:.3);
        const tall=baby?.75:1;
        blade(ear,'wing',[0x2a2023,0x463a3c,0x5a2a22,0x9a3018,0xd8521e],[[0,-.02,0,.115],[s*.02,.1*tall,.005,.11],
          [s*.04,.21*tall,-.01,.07],[s*.06,.31*tall,-.03,0]],.42,false,0);
        blade(ear,'wing',[0x231718,0x4a2322,0x7a2a1c],[[0,0,.03,.075],[s*.02,.1*tall,.035,.07],
          [s*.035,.19*tall,.02,.04],[s*.05,.26*tall,0,0]],.3,false,7);
        if(spirit)for(const d of [-1,1])blade(ear,'wing',fire,[[s*.05+d*.012,.24,-.02,.04],[s*.07+d*.02,.32,-.04,.032],
          [s*.06+d*.03,.42-.04*(d>0),-.08,0]],.5,true);
        for(let i=0;i<4;i++)tuft(ear,'wing',ash,[s*(-.03+i*.02),.0,.045],[s*(-.01+i*.02),.06,.07],[s*(.0+i*.025),.1+i*.01,.05],.02);
        gaze(s,.15,.035,.3,baby?.078:.066,0xffa632,.43,baby?.06:.16,baby?1.02:.82);
        // 眉上两点火痕，像溅上的火星。
        orb(head,'head',[0x5a1a12,0xc2401c,0xff8a3a],s*.1,.165,.305,.024,.014,.01,4,8);
        // 腮边一撮软毛。
        for(let i=0;i<(baby?2:3);i++)tuft(head,'head',baby?coal:ash,[s*.24,-.06-.05*i,.17],[s*.31,-.09-.05*i,.17],[s*.33,-.14-.04*i,.1],.04);
        if(!baby)blade(head,'head',[0xf0e6d8,0xfffaf0],[[s*.06,-.22,tip-.06,.012],[s*.065,-.26,tip-.05,.008],[s*.06,-.285,tip-.06,0]],.8,false,2);
        for(const front of [-1,1]){
          const leg=group(body,s*(baby?.19:.2),h,len*front*(baby?.5:.62));
          const rest=baby?0:front>0?(s<0?(spirit?-.6:-.3):.17):s>0?.18:-.2;
          legs.push({leg,phase:s*front,rest});
          const joint=front>0?.02:-.06, w=baby?.085:.07;
          hull(leg,'belly',coal,[[-h+.04,0,0,.05],[-h+.08,w*1.1,w*1.1,.06],[-h+.17,w*1.25,w*1.4,.02],
            [-h*.58,w*1.25,w*1.3,joint],[-h*.32,w*1.6,w*1.9,.02],[-h*.1,w*1.95,w*2.3,.04],
            [.12,w*1.9,w*2.1,.01],[.24,0,0,-.03]],14);
          orb(leg,'belly',coal,0,-h+.09,.07,.12,.09,.145,7,12);
          // 化形后脚踝也拖着火苗。
          if(spirit)for(const d of [-1,0,1])blade(leg,'belly',fire,[[d*.04,-h+.16,-.06,.04],[d*.06,-h+.2,-.13,.03],
            [d*.05,-h+.28-.03*Math.abs(d),-.2,0]],.5,true);
          for(let i=-1;i<2;i++){
            orb(leg,'belly',[0x6a2418,0x2e2224,0x3a2e30],i*.062,-h+.065,.17-Math.abs(i)*.02,.048,.06,.075,7,10);
            blade(leg,'belly',ember.slice(1),[[i*.062,-h+.06,.225-Math.abs(i)*.02,.016],[i*.064,-h+.035,.255-Math.abs(i)*.02,.012],
              [i*.066,-h+.01,.265-Math.abs(i)*.02,0]],.8,false,4);
          }
        }
        // 胸前蓬起一圈炭毛，毛梢透暗红。
        const ruff=group(body,0,h,len*(baby?.55:.72));
        ruff.scale.setScalar(baby?.7:1);
        for(let i=0;i<9;i++){
          const a=i/8*1.6-.9, x=Math.cos(a), y=Math.sin(a);
          wisp(ruff,'belly',i%3?dusk:ash,[[s*x*.08,.14+y*.08,.12],[s*x*.2,.12+y*.12,.2],
            [s*x*.24,.02+y*.1,.12],[s*x*.22,-.1+y*.08,.04]],.1,.75);
        }
        for(let i=0;i<5;i++){
          const x=.02+i*.04;
          wisp(ruff,'belly',i%2?dusk:[0x1d1416,0x3b2b2b,0x5a3f3a,0x6a2a1e],[[s*x,.2,.16],[s*x,.08,.3-i*.015],
            [s*(x+.02),-.06,.29-i*.03],[s*x*.9,-.15+.02*i,.21-i*.04]],.085);
        }
        if(spirit){
          // 身侧三处火囊亮斑。
          for(let i=0;i<3;i++){
            const z=len*(.32-.32*i), y=.02+.04*Math.cos(i);
            orb(spine,'belly',[0xb8391b,0xff8a3a,0xffd88a],s*.287,y,z,.012,.055,.07,4,10);
            glow(spine,0xff8a2a,.13,s*.32,y,z);
          }
        }
      }
      // 颈下的小铜铃，化形后换成金项圈和火玉。
      if(!baby){
        const neck=group(body,0,h+.2,len*.8);
        const band=Array.from({length:11},(_,i)=>{
          const a=(i/10-.5)*5.2;
          return [.262*Math.sin(a),-.08*Math.cos(a),.255*Math.cos(a),.024];
        });
        blade(neck,'belly',spirit?[0x9b491d,0xffdb79,0xfff0a3,0xffdb79,0x9b491d]:[0x4a1210,0x8a2418,0xb83a22,0x8a2418,0x4a1210],
          band,.8,false,spirit?3:2);
        if(spirit){
          for(const s of [-1,1])filigree(neck,'belly',[[s*.02,-.13,.27,0],[s*.08,-.17,.24,.012],[s*.11,-.1,.24,.01],[s*.05,-.07,.26,0]]);
          jewel(neck,'belly',0,-.14,.285,.045,0xff4a1c);
        }else{
          orb(neck,'belly',[0x5a2a10,0xd89a3a,0xffe08a],0,-.14,.27,.05,.055,.05,3,12);
          orb(neck,'belly',[0x1a0a06],0,-.18,.3,.012,.008,.012,2,8);
        }
      }
      // 成年后背上一道火裂纹，像炭里透出的火。
      if(!baby){
        const crack=[];
        for(let i=0;i<9;i++){
          const a=i/8, z=len*(.55-1.1*a);
          crack.push([.04*Math.sin(i*2.3),.345-.055*(2*a-1)**2,z,i===0||i===8?0:.03+.012*Math.sin(i*1.7)]);
        }
        blade(spine,'belly',[0x8a2410,0xff6a22,0xffb04a,0xff6a22,0x8a2410],crack,.5,true);
        for(const [i,s] of [[2,1],[5,-1],[6,1]]){
          const [x,y,z]=crack[i];
          blade(spine,'belly',[0xff6a22,0x8a2410],[[x,y,z,.018],[x+s*.09,y-.035,z-.04,.012],[x+s*.15,y-.1,z-.05,0]],.5,true);
        }
      }
      // 化形：脊背燃起一条低矮的火鬃。
      if(spirit){
        for(let i=0;i<8;i++){
          const a=i/7, z=len*(.72-1.3*a), y=.32-.06*(2*a-1)**2+(a<.2?.08*(1-a*5):0);
          const flame=group(spine,0,y,z);
          flames.push(flame);
          const tall=.2+.12*Math.sin(Math.PI*a);
          for(const d of [-1,0,1]){
            const t=tall*(d?.72:1);
            blade(flame,'tail',d?fire.slice(0,3):fire,[[d*.045,0,.03,.07],[d*.07,t*.42,-.02,.058],
              [d*.05,t*.78,-.09,.03],[d*.02+.02*Math.sin(i*2),t,-.15,0]],.5,true);
          }
        }
        glow(spine,0xff7a1c,.42,0,.42,0);
        // 肚下火囊透光。
        orb(spine,'belly',[0xffd88a,0xff8a3a,0xb8391b],0,-.27,.05,.17,.05,len*.5,4,16);
        glow(spine,0xffa040,.36,0,-.3,.1);
        // 脚下一团烧红的烟云。
        const cloud=[0xff8a30,0xb8381a,0x4a3436,0x7a6e70,0x948a8a];
        for(let i=-3;i<=3;i++)orb(body,'belly',cloud,i*.19,-.04+.02*(i%2),.12*Math.sin(i*1.9),.26-.02*Math.abs(i),.1+.03*((i+3)%2),.62-.05*Math.abs(i),7,14);
        for(let i=0;i<6;i++){
          const a=i/6*Math.PI*2, x=.62*Math.cos(a), z=.55*Math.sin(a);
          blade(body,'belly',fire.slice(0,3),[[x,0,z,.05],[x*1.06,.07,z*1.06,.035],[x*1.1,.15,z*1.08,0]],.5,true);
        }
      }
      if(spirit)jewel(head,'head',0,.26,.25,.024,0xff6a2a);
      // 鼻尖一缕烟。
      const smoke=group(head,0,-.05,tip+.03);
      wisp(smoke,'head',[0x5a5254,0x8a8284,0xa8a2a2],[[0,0,0],[.0,.02,.06],[.04,.06,.08],[.02,.1,.07]],.016);
      [[.02,.1,.08,.04],[-.01,.17,.09,.055],[.02,.25,.08,.07]].forEach(([x,y,z,r])=>glow(smoke,0x6a6464,r,x,y,z));
      // 尾巴卷过背，尾尖火星。
      tail.position.set(0,h+(baby?.18:.2),-len*(baby?.8:.86));
      const curve=group(tail);
      const tailCols=[0x2b2023,0x463a3c,0x4a3a3c,0x574849,0x5a2a22,0x8a2a18,0xc8441c];
      const lift=baby?.95:1, curl=baby?.3:1;
      blade(curve,'tail',tailCols,[[0,0,0,.08],[0,.16*lift,-.1,.115],[0,.36*lift,-.1,.125],
        [0,.5*lift,.02*curl,.105],[0,.52*lift,.17*curl,.07],[0,(baby?.56:.42)*lift,.24*curl,0]],.9,false,0);

      const spark=group(curve,0,(baby?.57:.43)*lift,.25*curl);
      sparks.push(spark);
      orb(spark,'tail',fire.slice(1),0,.01,0,.045,.05,.045,4,10);
      glow(spark,0xff8a2a,baby?.16:.18,0,.02,0);
      if(baby)blade(spark,'tail',fire,[[0,.02,0,.035],[.01,.07,-.01,.026],[-.01,.13,-.03,0]],.6,true);
      else for(let i=-1;i<=1;i++)blade(spark,'tail',fire,[[i*.02,0,0,.04],[i*.05,.08,-.02,.032],
        [i*.06,.16+(spirit?.08:0)-Math.abs(i)*.04,-.06,0]],.6,true);
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        step+=dt*(6+speed*5);
        for(const {leg,phase,rest} of legs){
          leg.rotation.x=rest+speed*.47*phase*Math.sin(step);
          leg.position.y=h-(spirit?0:(1-Math.cos(rest))*h)+speed*.12*Math.max(0,phase*Math.cos(step));
        }
        // 狗尾左右摇，睡着时只轻轻晃。
        curve.rotation.z=Math.sin(t*(state.sleep?1.2:6.2))*(state.sleep?.04:.22);
        curve.rotation.x=.06*Math.cos(t*2.1);
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.2+.14*Math.sin(i+t*2.4)**9;});
        smoke.rotation.z=.12*Math.sin(t*1.7);
        smoke.scale.y=1+.12*Math.sin(t*2.3);
        flames.forEach((f,i)=>{f.scale.y=1+.18*Math.sin(t*7.3+i*1.9);f.rotation.x=.08*Math.sin(t*3.1+i);});
        sparks.forEach(f=>{f.scale.setScalar(1+.12*Math.sin(t*6.1));});
      };
      return finish();
    }
  };
})();
