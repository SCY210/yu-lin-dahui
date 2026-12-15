/* 金乌 · 凶水首领战隐藏关「射日」（2026-12-15）。三足乌，玄羽金边，背负日轮。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.jinwu = {
    label: '金乌', name: '金乌', element: '火',
    voice: { pitch: 1180, type: 'triangle' },
    egg: { shell: 0x231c2c, spot: 0xffc23d, glow: 0xffd56a },
    hatchLine: '呀——！一颗小太阳从蛋里滚出来，原来是驮着日轮的小乌鸦。',
    lines: {
      head: ['呀！', '别把我当乌鸦，我是金乌', '头顶的金羽要摸顺'],
      belly: ['肚子暖得像晒过太阳', '咯咯，别戳', '三只脚站得最稳'],
      wing: ['翅膀一扇，满场金光', '扑扑！热身完毕'],
      tail: ['尾羽尖尖是金的', '别拽，会烫手'],
      pet: ['呀……好舒服', '主人比日头还暖'],
      eat: ['啄！好甜', '嗝～冒了一点金光'],
      catch: ['接住啦！三脚稳稳的', '这球亮得像太阳'],
      win: ['金乌当空！', '主人好厉害！'],
      night: ['Zzz…（日轮暗成一枚小月亮）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的小黑乌，三只小脚，肩后跟着一颗小日头。',
      adult: '成年 · 玄羽镶金，三足立定，背后日轮放出十二道金芒。',
      ascend: '化形 · 双翼高举，日轮燃起一圈火焰，金冠羽迎风扬起。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,wisp,gaze,wing,flight,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail,crest}=R;
      const P=(b,a,s)=>baby?b:spirit?s:a;
      // 玄羽偏紫黑，羽缘渐成金色；喙与三足是金橙。
      const black=[0x07070f,0x15131f,0x2a2438,0x3f3550], sheen=[0x0d0c18,0x2a2340,0x5a4a3a,0xd79a35];
      const gold=[0x7a3a10,0xe08a20,0xffc84a,0xfff0b0], beak=[0x6a2c0e,0xd2801f,0xffcf5a,0xffeeb0];
      const sun=[0x9a2c10,0xf0701e,0xffb43a,0xfff0a0], ray=[0xff9a2a,0xffe27a,0xffffff];
      R.g.userData.modelId='jinwu';
      R.hover=false;R.lift=spirit?.12:0;
      const h=P(.28,.42,.48);
      R.g.scale.setScalar(P(1.2,1.1,.98));
      R.bouncy=baby?1.1:1;
      R.centerY=h+.25;
      const chest=group(body,0,h,0);
      const bw=P(1.05,.92,.9);
      hull(chest,'belly',black,[[-.3,0,0,0],[-.25,.25*bw,.27,0],[-.06,.36*bw,.37,-.02],[.13,.34*bw,.35,-.04],[.28,.23*bw,.24,0],[.36,0,0,.03]],20);
      // 胸口一片金色喉羽，向腹部渐暗。
      orb(chest,'belly',[0x2a1d24,0xb8741f,0xffc850,0xffe9a0],0,.07,.2,.2*bw,.19,.2,0,18);
      // 背羽向后叠。
      for(let i=0;i<7;i++){
        const a=(i/6-.5)*1.6;
        wisp(chest,'belly',sheen,[[.2*Math.sin(a),.25,-.05+.1*Math.cos(a)],[.3*Math.sin(a),.2,-.2],[.32*Math.sin(a),.05,-.34],[.28*Math.sin(a),-.1,-.38]],.08);
      }
      // 头：圆头、粗金喙、红金色的眼。
      head.position.set(0,h+P(.42,.43,.45),P(.1,.13,.14));
      head.scale.setScalar(P(1.3,1.02,1));
      const hr=.27;
      orb(head,'head',black,0,0,0,hr,hr*.94,hr*.95,0,24);
      for(let i=0;i<6;i++)for(const s of [-1,1]){
        const y=hr*(.3-.16*i);
        wisp(head,'head',sheen,[[s*hr*.75,y,0],[s*hr*.98,y-.02,-hr*.25],[s*hr*.95,y-.05,-hr*.6],[s*hr*(.85+.06*Math.sin(i)),y-.04,-hr*.92]],.06);
      }
      blade(head,'head',beak,[[0,-hr*.06,hr*.72,hr*.3],[0,-hr*.1,hr*1.06,hr*.22],[0,-hr*.2,hr*1.36,hr*.1],[0,-hr*.32,hr*1.46,0]],.82,false,3);
      jaw.position.set(0,-hr*.3,hr*.75);
      blade(jaw,'head',beak,[[0,0,0,hr*.22],[0,-hr*.02,hr*.32,hr*.14],[0,-hr*.04,hr*.55,0]],.7,false,3);
      R.mouth.position.set(0,-hr*.25,hr*1.4);
      R.top.position.set(0,hr*1.1,0);
      for(const s of [-1,1]){
        gaze(s,hr*.48,hr*.14,hr*.78,P(.085,.07,.07),0xff6a2a,.5,P(.06,.12,.15),P(1.12,.92,.86));
        orb(head,'head',[0x2a1018,0x6a2a1a],s*hr*.18,-hr*.02,hr*1.03,hr*.04,hr*.03,hr*.03,2,8);
      }
      jewel(head,'head',0,hr*.62,hr*.78,hr*.1,0xff4a1a);
      // 金冠羽：幼崽一根呆毛，成年三根，化形五根。
      const plumes=[];
      const cn=P(0,1,2);
      for(let i=-cn;i<=cn;i++){
        const f=group(crest,i*hr*.12,hr*.85,-hr*.05);
        plumes.push(f);
        const L=P(.22,.36,.5)*(1-.18*Math.abs(i));
        blade(f,'head',gold,[[0,0,0,.025],[i*.03,L*.45,-L*.3,.032],[i*.06,L*.85,-L*.55,.02],[i*.05,L,-L*.85,0]],.5,false,1);
      }
      // 三足：左右两足加正前方一足。
      const legs=[];
      const L=h-.05;
      for(const [x,z] of [[-.17,-.07],[.17,-.07],[0,.2]]){
        const leg=group(chest,x,-.24,z);
        legs.push(leg);
        blade(leg,'belly',gold,[[0,.04,0,.07],[0,-L*.45,.01,.052],[0,-L+.02,.03,.042]],.9,false,3);
        blade(leg,'belly',[0x8a1a10,0xe0401e,0xff8a4a],Array.from({length:9},(_,i)=>{const a=i/8*Math.PI*2;return [.05*Math.sin(a),-L*.55,.015+.05*Math.cos(a),.014];}),.8,false,2);
        for(let i=-1;i<=1;i++)blade(leg,'belly',beak,[[0,-L+.02,.03,.028],[i*.05,-L,.08,.022],[i*.08,-L-.01,.14-.02*Math.abs(i),0]],.9,false,3);
        blade(leg,'belly',beak,[[0,-L+.02,0,.02],[0,-L,-.07,0]],.9,false,3);
      }
      // 双翼：玄羽金梢。页面按 wings 扇动。
      const fans=[];
      for(const s of [-1,1]){
        const root=wing(chest,s,s*.3*bw,.12,-.04);
        const fan=group(root);
        fans.push(fan);
        if(spirit){fan.rotation.set(0,s*.25,s*.55,'YZX');}
        else fan.rotation.set(.14,s*(baby?.95:1.05),s*-.22,'YZX');
        flight(fan,s,P(.42,.78,1.05),[0x07070f,0x1f1a30,0x6a4a1c,0xffc24a],[0x0b0b16,0x2a2238,0x4a3f5e],[0xffd468,0xfff2b8],P(6,8,9));
      }
      // 尾羽扇：五根玄羽，羽梢镶金。
      tail.position.set(0,h+.02,-.3);
      const tails=[];
      const tn=P(1,2,3);
      for(let i=-tn;i<=tn;i++){
        const t=group(tail);
        tails.push(t);
        const a=i/(tn||1),L2=P(.3,.55,.7)*(1-.12*Math.abs(a));
        t.rotation.set(-.35,0,a*.55);
        blade(t,'tail',[0x07070f,0x1f1a30,0x6a4a1c,0xffc24a],[[0,0,0,.04],[0,-L2*.2,-L2*.4,.07],[0,-L2*.35,-L2*.8,.06],[0,-L2*.4,-L2,0]],.3,false,1);
      }
      // 日轮：金盘、赤心、十二道金芒，化形时外圈燃起火焰。
      const disc=group(body,0,h+P(.34,.44,.58),P(-.4,-.36,-.44));
      const dr=P(.17,.42,.55);
      if(baby){
        // 幼崽驮的是一颗圆圆的小日头，从肩后探出来。
        disc.position.set(.24,h+.64,-.34);
        orb(disc,'tail',[0xe0501a,0xff9a2a,0xffd25a,0xfff2b0],0,0,0,dr,dr,dr,4,24);
        for(let i=0;i<8;i++){
          const a=i/8*Math.PI*2,c=Math.cos(a),sn=Math.sin(a);
          blade(disc,'tail',ray,[[c*dr*.95,sn*dr*.95,0,.03],[c*dr*1.25,sn*dr*1.25,0,.022],[c*dr*1.45,sn*dr*1.45,0,0]],.4,true);
        }
      }else{
        orb(disc,'tail',gold,0,0,0,dr,dr,dr*.12,3,28);
        orb(disc,'tail',sun,0,0,dr*.08,dr*.78,dr*.78,dr*.08,4,28);
        orb(disc,'tail',[0xfff4c0,0xffffff],0,0,dr*.14,dr*.32,dr*.32,dr*.05,4,18);
      }
      if(!baby){
        for(let i=0;i<12;i++){
          const a=i/12*Math.PI*2,c=Math.cos(a),sn=Math.sin(a),L3=i%2?.16:.26;
          blade(disc,'tail',ray,[[c*dr*.98,sn*dr*.98,0,.04],[c*(dr+L3*.5),sn*(dr+L3*.5),0,.035],[c*(dr+L3),sn*(dr+L3),0,0]],.3,true);
        }
        blade(disc,'tail',[0x9b491d,0xffdb79,0xfff0a3],Array.from({length:33},(_,i)=>{const a=i/32*Math.PI*2;return [dr*1.02*Math.cos(a),dr*1.02*Math.sin(a),dr*.02,.016];}),.8,false,3);
      }
      let corona=null;
      if(spirit){
        corona=K.fx(group(disc));
        for(let i=0;i<18;i++){
          const a=i/18*Math.PI*2+.17,c=Math.cos(a),sn=Math.sin(a),L4=.26+.08*Math.sin(i*2.3);
          const b=dr*1.02;
          blade(corona,'tail',[0xd8301a,0xff8a2a,0xffe27a],[[c*b,sn*b,-.03,.09],[c*(b+L4*.45)-sn*.06,sn*(b+L4*.45)+c*.06,-.03,.07],[c*(b+L4*.8)+sn*.02,sn*(b+L4*.8)-c*.02,-.03,.035],[c*(b+L4)+sn*.06,sn*(b+L4)-c*.06,-.03,0]],.35,true);
        }
        glow(disc,0xffc860,dr*1.7,0,0,-.05);
      }else glow(disc,0xffd27a,dr*1.25,0,0,-.04);
      R.hand.position.set(-.3,h-.05,.2);
      let step=0,flare=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0),k=state.sleep?.2:1;
        step+=dt*(6+speed*6);
        legs.forEach((v,i)=>{v.rotation.x=speed*.45*Math.sin(step+i*2.1);});
        const act=state.act;
        flare+=(((act==='lunge'||act==='cast'||act==='cheer'||act==='buff')?1:0)-flare)*(dt?Math.min(1,dt*7):1);
        plumes.forEach((v,i)=>{v.rotation.x=k*.08*Math.sin(t*3-i*.4);});
        tails.forEach((v,i)=>{v.rotation.y=k*.06*Math.sin(t*2.3+i*.5);});
        disc.rotation.z=t*(.15+.6*flare);
        disc.scale.setScalar(1+.08*flare+.02*Math.sin(t*2.2)*k);
        if(corona)corona.rotation.z=-t*.4;
      };
      return finish();
    }
  };
})();
