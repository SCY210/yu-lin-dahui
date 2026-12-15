/* 天狗 · 凶水首领战功勋里程碑奖励（2026-12-15）。《西山经》「其状如狸而白首」：狸色身、白脑袋、额上一弯新月。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.tiangou = {
    label: '天狗', name: '天狗', element: '风',
    voice: { pitch: 1320, type: 'sine' },
    egg: { shell: 0xe9d2ad, spot: 0x34406e, glow: 0xfff1b0 },
    hatchLine: '汪呜？白脑袋的小狸犬钻出蛋壳，先抬头看了看月亮。',
    lines: {
      head: ['汪！', '额头的月牙要轻轻摸', '白脑袋最好摸了'],
      belly: ['肚子软乎乎', '咯咯别挠', '肚皮上有小星星'],
      wing: ['耳朵听得见风声', '大耳朵扇扇～'],
      tail: ['尾巴一圈一圈的，别数啦', '尾巴卷起来像一阵风'],
      pet: ['呜……好舒服', '再挠挠下巴嘛'],
      eat: ['啊呜！这颗像月亮', '嗝～'],
      catch: ['接住啦！汪！', '追到天边也接得住'],
      win: ['天狗啸月！', '主人好厉害！'],
      night: ['Zzz…（梦里啃了一口月亮）']
    },
    stageNotes: {
      baby: '幼崽 · 狸色小狗崽，白白的大脑袋，额上一点星光。',
      adult: '成年 · 白首狸身，额上一弯新月，颈上系着挂铃的星纹围巾。',
      ascend: '化形 · 踏一朵风云，身后浮着被咬了一口的圆月，星点缀满尾巴。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,gaze,wing,glow,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail}=R;
      const P=(b,a,s)=>baby?b:spirit?s:a;
      const T=K.THREE;
      // 狸色身（背深腹浅），白首白胸，耳背与尾环是栗褐。
      const coat=[0xfff6ea,0xe9c79a,0xc48d58,0x8c5c36], white=[0xb8b4c4,0xf4f1f0,0xffffff,0xfffcf6];
      const chestnut=[0x3a2418,0x6e4128,0x9a6038], cream=[0xd8c2a0,0xfff3dc];
      const gold=[0xc77a1a,0xffd04a,0xfff4b8], night=[0x1e3478,0x3f6fd6,0x8fb8ff];
      R.g.userData.modelId='tiangou';
      R.hover=spirit;R.lift=spirit?.14:0;
      const h=P(.2,.36,.38), len=P(.3,.5,.52);
      R.g.scale.setScalar(P(1.3,1.15,1.1));
      R.bouncy=P(.86,.92,.8);
      R.centerY=h+.2;
      const spine=group(body,0,h+.14,0);
      hull(spine,'belly',coat,[[-.17,0,0,.02],[-.13,.17,len*.72,.02],[-.02,.22,len,0],[.1,.21,len*.96,-.02],[.18,.15,len*.74,-.03],[.22,0,0,-.03]],22);
      // 白胸毛垂到前腿之间。
      orb(spine,'belly',white,0,.02,len*.72,.16,.16,.16,0,16);
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.035;
        wisp(spine,'belly',white,[[x,.08,len*.82],[x*1.3,.0,len*.98],[x*1.2,-.1,len*.95],[x*1.4,-.17,len*.84]],.05);
      }
      // 身侧星点：四角小星。
      if(!baby)for(const s of [-1,1])for(const [y,z,r] of [[.08,.1,.05],[.0,-.15,.035],[.12,-.28,.04]]){
        const x=s*(.225-.02*Math.abs(z));
        blade(spine,'belly',gold,[[x,y-r,z,0],[x+s*.01,y,z,r*.25],[x,y+r,z,0]],.4,true);
        blade(spine,'belly',gold,[[x+s*.01,y,z-r,0],[x+s*.015,y,z,r*.25],[x+s*.01,y,z+r,0]],.4,true);
      }
      const legs=[];
      for(const s of [-1,1])for(const front of [-1,1]){
        const leg=group(body,s*.13,h,len*front*.6);
        legs.push({leg,phase:s*front,front});
        hull(leg,'belly',[0x7a5034,0xb88050,0xd6a06a],[[-h,0,0,.03],[-h+.03,.07,.09,.03],[-h*.5,.065,.07,0],[0,.08,.09,0],[.12,0,0,0]],12);
        orb(leg,'belly',white,0,-h+.04,.05,.08,.05,.1,0,12);
      }
      // 白首：圆额、短吻、大眼。
      head.position.set(0,h+P(.42,.48,.5),len*P(.8,.88,.9));
      head.scale.setScalar(P(1.28,1.02,1));
      const hr=.28;
      orb(head,'head',white,0,0,0,hr,hr*.9,hr*.9,0,24);
      orb(head,'head',white,0,-hr*.32,hr*.62,hr*.46,hr*.34,hr*.4,0,18);
      orb(head,'head',[0x14101a,0x2a2230,0x4a4050],0,-hr*.18,hr*1.0,hr*.13,hr*.09,hr*.08,2,12);
      orb(head,'head',[0xffffff],-hr*.04,-hr*.13,hr*1.06,hr*.035,hr*.02,hr*.015,2,8);
      jaw.position.set(0,-hr*.56,hr*.6);
      orb(jaw,'head',white,0,0,.0,hr*.3,hr*.12,hr*.24,0,12);
      orb(jaw,'head',[0xc04a5a,0xff8a9a],0,hr*.02,hr*.18,hr*.12,hr*.04,hr*.06,2,10);
      R.mouth.position.set(0,-hr*.5,hr*.95);
      R.top.position.set(0,hr*1.05,0);
      const ears=[];
      for(const s of [-1,1]){
        gaze(s,hr*.42,hr*.1,hr*.8,P(.09,.074,.074),0x3f6dff,.44,P(.05,.1,.12),P(1.12,.95,.9));
        orb(head,'head',[0xffa0b0,0xffc4cc],s*hr*.6,-hr*.3,hr*.62,hr*.13,hr*.07,hr*.05,2,10);
        // 两颊白毛向后翻。
        for(let i=0;i<5;i++){
          const y=hr*(-.05-.1*i);
          wisp(head,'head',white,[[s*hr*.72,y,hr*.25],[s*hr*.98,y-.01,hr*.12],[s*hr*1.05,y-.04,-hr*.15],[s*hr*(1.12+.04*Math.sin(i*2)),y-.03,-hr*.45]],.06);
        }
        // 大耳当作 wings：耳背栗色，耳尖墨色，内里白绒。
        // 页面按 wings 扇动耳朵；内层只跟随四分之一，出招时耳朵不会被压平。
        const ctrl=wing(head,s,s*hr*.52,hr*.58,-hr*.12), ear=group(ctrl);
        ears.push({ctrl,ear,s});
        ear.rotation.z=-s*.28;
        const eh=P(.34,.36,.4);
        blade(ear,'wing',chestnut.concat([0x1c1210]),[[0,0,0,.11],[s*.02,eh*.4,-.01,.1],[s*.03,eh*.78,-.02,.05],[s*.03,eh,-.02,0]],.42,false,0);
        blade(ear,'wing',cream,[[0,.02,.03,.075],[s*.02,eh*.4,.03,.065],[s*.025,eh*.72,.02,0]],.3,false,0);
      }
      // 额上：幼崽一点星，成年后一弯新月。
      if(baby){
        blade(head,'head',gold,[[0,hr*.48,hr*.86,0],[0,hr*.56,hr*.84,.025],[0,hr*.64,hr*.8,0]],.4,true);
        blade(head,'head',gold,[[-.035,hr*.56,hr*.84,0],[0,hr*.56,hr*.85,.012],[.035,hr*.56,hr*.84,0]],.4,true);
      }else{
        blade(head,'head',gold,Array.from({length:7},(_,i)=>{
          const a=-1.25+i/6*2.5;return [hr*.17*Math.sin(a),hr*.58+hr*.17*Math.cos(a)*.8-hr*.08,hr*.86-.01*Math.abs(Math.sin(a)),.022*Math.cos(a*1.2)];
        }),.4,true);
      }
      // 头顶一撮狸色毛。
      for(let i=-1;i<=1;i++)tuft(head,'head',[0xd9a46c,0xc48d58],[i*.03,hr*.84,hr*.22],[i*.035,hr*.95,hr*.14],[i*.045,hr*.94,-hr*.02],.035);
      if(!baby){
        // 星纹围巾与铃铛，两条巾尾随风飘。
        blade(spine,'belly',night,Array.from({length:13},(_,i)=>{
          const a=-2.4+i/12*4.8;return [.2*Math.sin(a),.2+.03*Math.cos(a),len*.66+.17*Math.cos(a),.05];
        }),.55,false,2);
        orb(spine,'belly',gold,0,.12,len*.66+.21,.05,.05,.05,3,14);
        orb(spine,'belly',[0x2a1a08],0,.1,len*.66+.255,.02,.008,.01,2,8);
        for(let i=0;i<5;i++){const a=-2+i;blade(spine,'belly',gold,[[.2*Math.sin(a*.45),.24,len*.66+.17*Math.cos(a*.45),0],[.2*Math.sin(a*.45),.245,len*.66+.18*Math.cos(a*.45),.012],[.2*Math.sin(a*.45)+.01,.25,len*.66+.17*Math.cos(a*.45),0]],.5,true);}
      }
      const scarf=[];
      if(!baby)for(const s of [-1,1]){
        const sc=group(spine,s*.12,.2,len*.5);
        scarf.push(sc);
        blade(sc,'belly',night,[[0,0,0,.045],[s*.08,-.02,-.12,.05],[s*.12,.02,-.28,.045],[s*.1,.06,-.4,0]],.35,false,2);
      }
      // 环纹大尾巴，向上卷起，尾尖白色。
      tail.position.set(0,h+.24,-len*.92);
      const curl=group(tail);
      const rings=[];
      for(let i=0;i<7;i++)rings.push(...(i%2?[0x5a3420,0x6e4128]:[0xd9a46c,0xe9c08a]));
      rings.push(0xfff6ea,0xffffff,0xffffff,0xffffff);
      const tl=P(.8,1,1.05);
      blade(curl,'tail',rings,[[0,-.02,.02,.07],[0,.08*tl,-.18*tl,.13],[0,.28*tl,-.3*tl,.17],[0,.46*tl,-.24*tl,.17],[0,.54*tl,-.08*tl,.14],[0,.5*tl,.06*tl,.09],[0,.42*tl,.1*tl,0]],.92,false,0);
      if(spirit)for(const [y,z] of [[.28,-.3],[.46,-.24],[.54,-.08]]){
        const x=.175;
        blade(curl,'tail',gold,[[x,y*tl-.04,z*tl,0],[x+.01,y*tl,z*tl,.012],[x,y*tl+.04,z*tl,0]],.4,true);
        blade(curl,'tail',gold,[[x+.01,y*tl,z*tl-.04,0],[x+.015,y*tl,z*tl,.012],[x+.01,y*tl,z*tl+.04,0]],.4,true);
      }
      let moon=null;
      if(spirit){
        // 风云托身，身后一轮被咬过一口的圆月。
        for(let i=-2;i<=2;i++)orb(body,'belly',[0x6f7db8,0xc8d4f4,0xf6f9ff],i*.18,.0,i*.08,.2-.02*Math.abs(i),.09,.32,0,12);
        moon=K.fx(group(body,-.05,h+.95,-.7));
        const mr=.42, bite=new T.Vector2(mr*.62,mr*.6), br=mr*.42, pts=[];
        for(let i=0;i<96;i++){
          const a=i/96*Math.PI*2, u=new T.Vector2(Math.cos(a),Math.sin(a)), d=u.dot(bite), q=d*d-bite.lengthSq()+br*br;
          let r=mr;
          if(q>0){const t=d-Math.sqrt(q);if(t>0&&t<mr)r=t;}
          pts.push(u.multiplyScalar(r));
        }
        const disc=new T.Mesh(new T.ShapeGeometry(new T.Shape(pts),2),K.basic(0xfff0b8,{side:T.DoubleSide}));
        moon.add(disc);
        for(const [x,y,r] of [[-.14,-.08,.07],[.05,-.2,.05],[-.2,.15,.045],[.02,.04,.035]]){
          const crater=new T.Mesh(new T.CircleGeometry(r,16),K.basic(0xf0d98a,{side:T.DoubleSide}));
          crater.position.set(x,y,.002);moon.add(crater);
        }
        glow(moon,0xfff2c0,.7,0,0,-.02);
      }
      R.hand.position.set(-.16,h+.1,len*.9);
      let step=0,pounce=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0),k=state.sleep?.2:1;
        step+=dt*(6+speed*6);
        // 出招时前爪前扑、后腿蹬地。
        const act=state.act,p=state.phase||0;
        pounce+=(((act==='lunge'||act==='whiff')?Math.sin(Math.min(1,p*1.5)*Math.PI):act==='cast'?.4:0)-pounce)*(dt?Math.min(1,dt*10):1);
        for(const {leg,phase,front} of legs)leg.rotation.x=speed*.5*phase*Math.sin(step)+(front>0?-.55:.35)*pounce;
        const rest=R.hover?.42:.06;
        ears.forEach(({ctrl,ear,s},i)=>{
          ear.rotation.z=-s*.28-.75*(ctrl.rotation.z-s*rest)-s*rest;
          ear.rotation.y=s*.12*Math.sin(t*2.2+i)**5;
        });
        curl.rotation.z=k*.16*Math.sin(t*2.3);
        curl.rotation.x=k*.05*Math.cos(t*2.3);
        scarf.forEach((v,i)=>{v.rotation.y=.25*Math.sin(t*3.1+i*1.4);v.rotation.x=.12*Math.sin(t*2.6+i);});
        if(moon){moon.position.y=h+.95+.03*Math.sin(t*1.2);moon.rotation.z=.08*Math.sin(t*.7);}
      };
      return finish();
    }
  };
})();
