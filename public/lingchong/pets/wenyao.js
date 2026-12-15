(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.wenyao = {
    label: '夜飞文鳐', name: '汐羽', element: '水', tier: 'gift',
    voice: { pitch: 1040, type: 'triangle' },
    egg: { shell: 0x7f93a8, spot: 0xf4f8ff, glow: 0xdff6ff },   /* 青灰鱼身、白首、月白荧光 */
    hatchLine: '啾～汐羽扑着小鳍飞出来啦，今晚月亮好圆！',
    lines: {
      head: ['啾～', '摸摸白脑袋，亮不亮？', '今晚打几局？', '嘴巴红红的，不是偷吃果子哦'],
      belly: ['肚子是银白色的！', '嘻嘻，鳞片好痒', '别数我身上的波纹'],
      wing: ['拍鳍！呼——飞起来了', '翅膀边会发光哦', '轻点，羽鳍好薄的'],
      tail: ['尾巴一甩，夜跃！', '别拽，要穿浪了', '哼，溅你一身水花'],
      pet: ['咕噜噜…好舒服', '主人的手凉凉的，像海风', '再摸摸嘛'],
      eat: ['啊呜！好吃', '吃饱了才能飞一整夜', '灵果最好吃了'],
      catch: ['接住啦！夜跃！', '穿浪一扑，稳！', '再来一个！'],
      win: ['月下飞鳐，连胜继续！', '主人好厉害！', '今晚谁都追不上我们'],
      night: ['Zzz…（夜里才是飞的时候呀）']
    },
    stageNotes: {
      baby: '圆头小鳐刚离水，白白的脑袋配一点红喙，胸前一对巴掌大的小羽鳍。',
      adult: '青灰鱼身浮起深色水纹，羽鳍展开比身子还宽，翼缘亮着一线月白荧光。',
      ascend: '化形的文鳐踏着月牙夜飞，尾鳍拖出两条长飘带，身下一圈水环与浪花。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,wisp,gaze,wing,flight,jewel,glow,ring,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      // 夜色：深靛脊背、青灰体侧、银白腹面，白首赤喙。
      const sea=[0xc9d6e4,0x8da3bb,0x587593,0x34506f,0x1b2c4d], ink=[0x101a36,0x1b2850];
      const snow=[0x7a8fb0,0xc9d6e8,0xf4f8fd,0xffffff,0xeef4fb], beak=[0x8e1d2d,0xd8384a,0xff6c5c,0xffae8c];
      const feathers=[0x18234f,0x2b5a92,0x5ea8d0,0xc6ecff,0xf7fcff], cover=[0x141d44,0x2a4a7e,0x6a9cc8];
      const shine=[0xb9f7ff], fin=[0x1c2a55,0x3d6593,0xa9d8f0,0xeefaff];
      const h=baby?.52:.8;
      R.g.userData.modelId='wenyao';
      R.g.scale.setScalar(baby?1.12:spirit?.87:.96);
      R.hover=true;
      R.lift=baby?.16:.2;
      // 鱼身是一枚椭球，前端埋进白首，后接带环纹的尾柄。
      const E=baby?{y:-.03,z:-.06,rx:.25,ry:.26,rz:.36}:{y:-.03,z:-.14,rx:.27,ry:.29,rz:.56};
      const spine=group(body,0,h,0);
      orb(spine,'belly',sea,0,E.y,E.z,E.rx,E.ry,E.rz,8,20);
      const on=(s,phi,v,out=1.004)=>{
        const k=Math.sqrt(Math.max(0,1-v*v))*out;
        return [s*E.rx*k*Math.cos(phi),E.y+E.ry*k*Math.sin(phi),E.z+E.rz*v];
      };
      for(const s of [-1,1]){
        // 苍文：体侧几道波浪形深色水纹，从腹侧弯上脊背。
        const bands=baby?[.05,-.35]:[.28,.02,-.26,-.52];
        bands.forEach((v0,j)=>{
          const path=[];
          for(let i=0;i<=5;i++){
            const phi=-.15+i*.3, v=v0+.06*Math.sin(i*1.9+j)-.04*i;
            path.push([...on(s,phi,v),i===0||i===5?0:.011]);
          }
          blade(spine,'belly',ink,path,2.4,false,2);
        });
        // 侧线上一串银白小点。
        for(let i=0;i<(baby?3:6);i++){
          const p=on(s,.12+.03*Math.sin(i*2.3),.3-i*.16,1.01);
          orb(spine,'belly',[0xb7c8de,0xffffff],...p,.013,.013,.013,4,7);
        }
        // 腹鳍。
        const [px,py,pz]=on(s,-.9,-.05);
        blade(spine,'belly',fin,[[px,py,pz,.016],[px+s*.06,py-.09,pz-.08,.02],[px+s*.08,py-.16,pz-.2,0]],2.6,false,1);
      }
      // 背鳍：几片羽状鳍条向后斜立。
      const dorsal=baby?2:4;
      for(let i=0;i<dorsal;i++){
        const v=(baby?.05:.22)-i*(baby?.2:.17), [,y,z]=on(1,Math.PI/2,v,.96);
        const tall=(baby?.12:.2)*(1-i*.13);
        blade(spine,'belly',fin,[[0,y,z,.018],[0,y+tall*.5,z-.06,.022],[0,y+tall,z-.16-.02*i,0]],3.2,false,1);
      }
      // 白首：圆头略扁，额前收出红喙。
      head.position.set(0,h+(baby?.04:.02),baby?.24:.34);
      head.scale.setScalar(baby?1.08:1);
      const Hd={rx:.3,ry:.29,rz:.34};
      orb(head,'head',snow,0,0,0,Hd.rx,Hd.ry,Hd.rz,2,22);
      const hz=(x,y,dir=1)=>dir*Hd.rz*Math.sqrt(Math.max(0,1-(x/Hd.rx)**2-(y/Hd.ry)**2));
      const bk=baby?.78:spirit?1.06:1;
      blade(head,'head',beak,[[0,-.05,.24,.085*bk],[0,-.062,.24+.1*bk,.068*bk],[0,-.08,.24+.19*bk,.034*bk],[0,-.1,.24+.24*bk,0]],.66,false,2);
      jaw.position.set(0,-.105,.27);
      blade(jaw,'head',[0x5e1020,0xb52a3c,0xe9605a],[[0,0,-.01,.06*bk],[0,-.012,.1*bk,.042*bk],[0,-.022,.18*bk,0]],.55,false,2);
      R.mouth.position.set(0,-.115,.27+.2*bk);
      R.top.position.set(0,.33,0);
      R.hand.position.set(-.33,h,.18);
      const er=baby?.098:spirit?.08:.086;
      const crest=[],wings=[],ribbons=[];
      for(const s of [-1,1]){
        gaze(s,.19,.05,hz(.19,.05)-.012,er,0xffbf55,.62,.06,baby?1.08:spirit?.84:.94);
        if(!spirit)orb(head,'head',[0xf3a4b4,0xffc7cf],s*.205,-.075,hz(.205,-.075)-.012,.05,.026,.02,2,10);
        // 腮盖一道银线，分开白首和鱼身。
        if(!baby){
          const arc=[[.27,.17],[.31,.04],[.3,-.09],[.24,-.2]].map(([x,y],i)=>[s*x,y,hz(x,y,-1)+.01,i===0||i===3?0:.011]);
          blade(head,'head',[0x6b7fa3,0xe9f3ff,0xffffff,0x8aa1c3],arc,.9,false,3);
        }
        // 胸鳍长成的羽翼：深靛翼根渐变成月白，羽尖一线荧光。
        const root=wing(body,s,s*(baby?.22:.24),h-.01,baby?.06:.06);
        const bend=group(root);
        bend.rotation.set(.62,s*.1,-s*(baby?.2:.3));
        wings.push(bend);
        const span=baby?.5:spirit?1.5:1.22;
        flight(bend,s,span,spirit?[0x141c46,0x2c4f8c,0x7fc4e6,0xe6f8ff,0xffffff]:feathers,cover,shine,baby?5:spirit?11:9);
        blade(bend,'wing',[0x0f1838,0x223c70,0x9fc6e4],[[0,0,0,.11],[s*.45*span,.13*span,-.02,.08],
          [s*.83*span,.21*span,-.06,.04],[s*span,.33*span,-.14,0]],.5);
        blade(bend,'wing',[0x9ff6ff,0xe8fdff],[[s*.06*span,.065,.03,0],[s*.45*span,.16*span,.0,.012],
          [s*.83*span,.24*span,-.05,.008],[s*span,.34*span,-.14,0]],.6,true);
      }
      // 头顶冠羽：幼崽一撮，成年三片，化形加长并点上月珠。
      const plumes=baby?1:spirit?5:3;
      for(let i=0;i<plumes;i++){
        const c=i-(plumes-1)/2, len=(baby?.14:spirit?.42:.26)*(1-Math.abs(c)*.16);
        const f=group(head,c*.045,.29,.02);
        crest.push(f);
        f.rotation.z=-c*.14;
        blade(f,'head',[0xe4eef8,0xffffff,0x9fe8ff],[[0,0,0,.02],[0,len*.45,-len*.3,.026],[0,len*.75,-len*.75,.016],[0,len*.7,-len*1.15,0]],2.4,false,1);
        if(spirit)blade(f,'head',shine,[[0,len*.6,-len*.55,0],[0,len*.75,-len*.85,.008],[0,len*.7,-len*1.15,0]],.6,true);
      }
      if(spirit){
        jewel(head,'head',0,.19,hz(0,.19)+.005,.026,0xbff6ff);
        glow(head,0xdff6ff,.09,0,.19,hz(0,.19)+.03);
      }
      // 尾柄环纹与分叉尾鳍。
      const L=baby?.36:.62, arch=baby?.12:.22;
      tail.position.set(0,h+E.y,E.z-E.rz*.62);
      const stripes=Array.from({length:baby?5:9},(_,i)=>i%2?0x1b2a4c:0x6a86a6).flatMap(c=>[c,c,c]);
      blade(tail,'tail',stripes,[[0,0,.12,baby?.19:.2],[0,.01,-.1,baby?.15:.17],[0,.02,-L*.6,baby?.09:.1],[0,.03,-L,.05]],1.18,false,8);
      const fluke=group(tail,0,.03,-L+.02);
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const r=(baby?.3:.5)*(1-j*.12), a=.62+j*.24;
        blade(fluke,'tail',fin,[[0,0,0,.016],[0,s*r*Math.sin(a)*.45,-r*Math.cos(a)*.45-.04,.024],
          [0,s*r*Math.sin(a)*.85,-r*Math.cos(a)*.85-.05,.018],[0,s*r*Math.sin(a),-r*Math.cos(a)-.04,0]],3,false,1);
      }
      if(spirit){
        // 尾后两条长飘带。
        for(const s of [-1,1]){
          const rib=group(fluke,0,s*.06,-.08);
          ribbons.push(rib);
          wisp(rib,'tail',[0x1d2b66,0x3c7fcf,0x9ff0ff,0xf4fbff],[[0,0,0],[s*.32,s*.12-.2,-.45],[s*.58,.25,-.95],[s*.42,-.12,-1.45]],.05);
          wisp(rib,'tail',shine,[[0,.01,0],[s*.3,s*.12-.17,-.46],[s*.55,.28,-.96],[s*.4,-.08,-1.42]],.016);
        }
      }
      // 化形：身下一圈水环、几点浪花和一弯月牙。
      let halo=null;
      if(spirit){
        halo=group(body,0,h-.58,0);
        const flat=group(halo);
        flat.rotation.x=Math.PI/2;
        ring(flat,0xc6f2ff,.66,.012);
        ring(flat,0x8fd8ff,.58,.005);
        for(let i=0;i<9;i++){
          const a=i/9*Math.PI*2, r=.62+.05*Math.sin(i*3);
          orb(halo,'belly',[0x5fb8e8,0xd8f8ff,0xffffff],r*Math.cos(a),.03+.02*(i%3),r*Math.sin(a),.022,.034,.022,2,8);
          blade(halo,'belly',[0x8fd8ff,0xeefcff],[[r*Math.cos(a),0,r*Math.sin(a),.018],[r*1.05*Math.cos(a+.06),.09,r*1.05*Math.sin(a+.06),0]],1,false,2);
        }
        const moon=[];
        for(let i=0;i<=8;i++){
          const a=-Math.PI/2+(i/8-.5)*2.2, w=Math.sin(Math.PI*i/8);
          moon.push([.5*Math.cos(a),.5+.5*Math.sin(a)+.02,-.05,.004+.05*w]);
        }
        blade(halo,'belly',[0xffd98a,0xfff4cf,0xffd98a],moon,.7,false,4);
        glow(halo,0xcff3ff,.6,0,.04,0);
        K.fx(halo);
      }
      R.update=(t,dt=0,state={})=>{
        const k=state.sleep?.25:1, sp=1+Math.min(1,state.walkSpeed||0)*.8;
        tail.rotation.y=.17*k*Math.sin(t*2.3*sp);
        tail.rotation.x=arch+.05*k*Math.sin(t*1.15*sp);
        fluke.rotation.y=.32*k*Math.sin(t*2.3*sp-.8);
        ribbons.forEach((v,i)=>{v.rotation.y=.28*k*Math.sin(t*2.1-1.5+i*.7);v.rotation.x=.12*k*Math.sin(t*1.6+i);});
        // 羽翼随拍鳍轻轻翻转，冠羽跟着摆。
        wings.forEach((v,i)=>{v.rotation.x=.62+.07*k*Math.sin(t*3.2+i*.4);});
        crest.forEach((v,i)=>{v.rotation.x=.08*k*Math.sin(t*2.6-i*.5);});
        if(halo)halo.rotation.y=t*.4;
      };
      return finish();
    }
  };
})();
