(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.dangkang = {
    label: '丰岁当康', name: '满仓', element: '土', tier: 'gift',
    voice: { pitch: 330, type: 'triangle' },
    egg: { shell: 0xf2d27a, spot: 0x8a5a2b, glow: 0xffcf3f },   /* 麦黄蛋壳，土褐斑点，金色丰光 */
    hatchLine: '当康、当康！满仓来报喜啦，今年准是好收成！',
    lines: {
      head: ['当康～', '摸摸头，来年五谷丰登', '今晚打几局？赢了分你一把米', '獠牙是用来拱土的，不咬人'],
      belly: ['肚子圆滚滚，是存粮呀', '嘿嘿，好痒', '别拍啦，谷子要漏出来了'],
      wing: ['耳朵一扇，就知道哪儿要丰收', '别捏耳朵嘛', '我听见麦浪的声音了'],
      tail: ['尾巴卷卷的，不许拉直！', '当康～摇摇尾巴', '尾巴也想要摸摸'],
      pet: ['呼噜呼噜…', '主人的手好暖，像晒过的谷子', '再挠挠背上的麦穗嘛'],
      eat: ['好吃！仓里又满一格', '吧唧吧唧～', '灵果配新米，最香了'],
      catch: ['拱牙一顶，接住啦！', '伏垄等你好久啦', '再来一个！'],
      win: ['大穰之年，连胜继续！', '开仓庆功！主人好厉害', '岁稔年丰，今天谁都赢不了你'],
      night: ['Zzz…（当康…当康…梦里全是麦田）']
    },
    stageNotes: {
      baby: '圆墩墩的土黄小团子，一身软茸，背上冒出一排麦芽似的嫩鬃，嘴角两颗小獠牙刚刚冒尖。',
      adult: '背上的鬃毛长成一排沉甸甸的麦穗，一对小獠牙向上弯起，脖子上挂着一只鼓鼓的粗布谷袋。',
      ascend: '獠牙化作温润的玉色，三只谷袋挂在胸前和身侧，身后拖着一条垂满稻粒的金穗长尾，所过之处岁稔年丰。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,filigree,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      // 土黄猪身，米白肚皮，背脊略深。
      const coat=spirit?[0xe6ad68,0xffe7b6,0xffd170,0xffb43e,0xeb962a]:[0xdca466,0xffe2b0,0xffc965,0xf4a53a,0xd98a28];
      const hide=[0xb0702e,0xeea544,0xffc65e,0xffe09a];
      const face=spirit?[0xf0bc7c,0xffe6b4,0xffd884,0xffc150,0xf5a83a]:[0xebb478,0xffe2ae,0xffd27c,0xf9b94c,0xeaa03a];
      const cream=[0xd9b98a,0xfcebc8,0xfff6e2];
      const nose=[0x9a6450,0xeeb096,0xffdccb];
      const hoof=[0x2f1c10,0x5a3a22,0x8a6440];
      const wheat=spirit?[0xb7781a,0xffd259,0xfff3b8]:[0x9c6a1c,0xf0c053,0xffe79a];
      const stalk=[0x8a6a2a,0xcfae5a,0xf2d98c];
      const cloth=[0x6e5233,0xb08b5c,0xdcc193], rope=[0x5a3c1f,0x9c7445,0xcfa46a], cord=[0x6a1a14,0xc23a2a,0xf07a55];
      const tusk=spirit?[0x1f6b4f,0x5fd09c,0xd9ffef]:[0xb59c70,0xfff3d6,0xffffff];
      const B=baby?.78:1, h=baby?.4:.54, len=baby?.38:.52;
      R.g.userData.modelId='dangkang';
      R.g.scale.setScalar(baby?1.1:1);
      R.hover=false;
      head.position.set(0,h+(baby?.25:.27),len*(baby?.86:.95));
      head.scale.setScalar(baby?1.12:1.04);
      // 圆滚滚的身体，竖轴为上下，前后由 len 撑开。
      const spine=group(body,0,h,0);
      const top=z=>.42*B*Math.sqrt(Math.max(0,1-(z/len)**2));
      hull(spine,'belly',coat,[[-.42*B,0,0,.04],[-.36*B,.33*B,len*.74,.03],[-.2*B,.47*B,len*.97,0],
        [0,.5*B,len,-.01],[.18*B,.47*B,len*.95,-.02],[.33*B,.33*B,len*.72,-.02],[.42*B,0,0,-.03]],24);
      const legs=[];
      for(const s of [-1,1]){
        for(const front of [-1,1]){
          const leg=group(body,s*.23*B,h,len*front*.5);
          legs.push({leg,phase:s*front});
          hull(leg,'belly',hide,[[-h+.03,0,0,.01],[-h+.05,.1*B,.11*B,.01],[-h*.55,.115*B,.125*B,0],
            [-.24,.13*B,.14*B,0],[-.12,.08*B,.09*B,0],[-.04,0,0,0]],14);
          // 分趾小蹄。
          for(const d of [-1,1])orb(leg,'belly',hoof,d*.042*B,-h+.035,.035*B,.05*B,.045*B,.07*B,2,12);
        }
      }
      // 圆头，短脸，鼻盘朝前。
      hull(head,'head',face,[[-.31,0,0,.08],[-.27,.23,.23,.06],[-.16,.35,.32,.03],
        [-.04,.4,.36,0],[.08,.395,.35,-.02],[.2,.34,.3,-.04],[.29,.21,.2,-.05],[.33,0,0,-.05]],26);
      orb(head,'head',[0xeab672,0xffd890,0xffc760],0,-.08,.33,.165,.135,.17,7,18);
      orb(head,'head',nose,0,-.07,.49,.145,.115,.045,7,20);
      for(const s of [-1,1])orb(head,'head',[0x3a1d16,0x6d3528],s*.05,-.075,.528,.022,.032,.012,2,10);
      jaw.position.set(0,-.2,.3);
      const gape=baby?.008:.025;
      orb(jaw,'head',[0x2a1210,0x6b2a26],0,-.002,.1,.085,.018+gape,.07,2,12);
      orb(jaw,'head',[0xeab070,0xffd9a0,0xffe6bc],0,-.026-gape,.07,.085,.04,.085,7,14);
      R.mouth.position.set(0,-.23-gape*.5,.44);
      R.top.position.set(0,.46,0);
      R.hand.position.set(-.32*B,.16,len);
      const ears=[],sheaves=[];
      let halo=null;
      for(const s of [-1,1]){
        gaze(s,.155,.07,.315,baby?.076:.068,0xc8862a,.42,baby?.05:.09,baby?1.05:.95);
        // 腮帮圆鼓，淡淡的红晕。
        orb(head,'head',[0xf4b866,0xffd8a0],s*.2,-.1,.22,.12,.1,.12,7,14);
        orb(head,'head',[0xffb39b],s*.24,-.06,.3,.05,.028,.02,2,10);
        // 獠牙从嘴角向上弯。
        const L=baby?.5:spirit?1.3:1;
        blade(jaw,'head',tusk,[[s*.1,0,.15,.026*L],[s*.15,.035*L+.01,.16,.021*L],
          [s*.18,.09*L+.01,.15,.013*L],[s*.17,.14*L+.01,.12,0]],.9,false,2);
        // 尖耳朝外微垂。
        const ear=wing(head,s,s*.22,.27,-.02);
        ears.push(ear);
        // 外层由舞台控制扇动，内层保持外撇角度。
        const flap=group(ear);
        flap.rotation.set(.35,0,-s*.55);
        const E=baby?.95:1.08;
        blade(flap,'wing',hide,[[0,-.02,0,.11*E],[s*.04*E,.1*E,.03,.12*E],[s*.08*E,.2*E,.07,.075*E],[s*.11*E,.29*E,.12,0]],.3);
        blade(flap,'wing',[0xc98a6a,0xf3b9a0],[[s*.008,.0,.035,.07*E],[s*.045*E,.1*E,.055,.075*E],[s*.09*E,.22*E,.1,0]],.22,false,7);
        if(spirit)filigree(flap,'wing',[[0,-.02,.04,0],[s*.05,.1,.07,.008],[s*.085,.2,.1,.006],[s*.11,.29,.12,0]]);
      }
      // 额顶一撮软毛向后梳。
      for(let i=-1;i<=1;i++)wisp(head,'head',hide,[[i*.04,.3,.22],[i*.06,.43,.2],[i*.08,.45,.06],[i*.1,.38,-.04]],.06);
      // 幼崽头顶冒出一棵小麦芽。
      if(baby){
        const sprout=group(head,.02,.36,.08);
        sprout.rotation.set(-.2,0,-.15);
        sheaves.push({g:sprout,base:-.2,i:-1});
        blade(sprout,'head',[0x7f8f34,0xa9b44c,0xd8d27a],[[0,-.05,0,.016],[0,.06,0,.012],[.01,.14,-.01,.008]],.9,false,0);
        for(const d of [-1,1])blade(sprout,'head',[0x7f8f34,0xb9c25a,0xe6e39a],[[0,.04,0,.012],[d*.07,.11,.01,.03],[d*.16,.13,-.02,0]],.3,false,7);
        for(let k=0;k<3;k++)for(const d of [-1,1])orb(sprout,'head',wheat,d*.016,.15+k*.032+d*.008,-.012,.02,.03,.018,2,8);
        orb(sprout,'head',wheat,0,.25,-.015,.016,.028,.015,2,8);
      }
      // 背脊上的麦穗鬃：幼崽是一排嫩芽，成年后长成沉甸甸的穗子。
      const count=baby?5:spirit?7:6;
      for(let i=0;i<count;i++){
        const a=i/(count-1), z=len*(.62-1.15*a);
        const g=group(body,0,h+top(z)-.03,z);
        g.rotation.x=-.1-.38*a;
        g.rotation.z=.05*Math.sin(i*2.3);
        const size=(baby?.8:spirit?1.32:1.18)*(1-.32*Math.abs(a-.3));
        sheaves.push({g,base:g.rotation.x,i});
        const at=u=>[0,u*.36*size,-.13*size*u*u];
        blade(g,'belly',baby?[0x8f9a3c,0xc6c46a,0xf0dc8a]:stalk,[[0,-.06,0,.022*size],[...at(.25),.015*size],[...at(.5),.012*size],[...at(.8),.008*size]],.9,false,0);
        const rows=baby?2:spirit?6:5, grain=spirit?3:2;
        for(let k=0;k<rows;k++){
          const u=.44+k*.5/rows, [,y,zz]=at(u), sh=1-k/rows*.4;
          for(const d of [-1,1]){
            orb(g,'belly',wheat,d*.021*size,y+d*.01*size,zz,.025*size*sh,.038*size*sh,.023*size*sh,grain,8);
            if(!baby)blade(g,'belly',[0xe8c165,0xfff0b8],[[d*.02*size,y+.02*size,zz,.004],
              [d*.05*size,y+.1*size,zz-.04*size,.003],[d*.07*size,y+.16*size,zz-.09*size,0]],.9,false,2);
          }
        }
        const [,ty,tz]=at(.95);
        orb(g,'belly',wheat,0,ty,tz,.02*size,.036*size,.019*size,grain,8);
        // 幼崽的穗芽旁各伸一片嫩叶。
        if(baby)for(const d of [-1,1])blade(g,'belly',[0x7f8f34,0xb9c25a,0xe6e39a],[[0,.02,0,.018],[d*.06,.1,-.01,.026],[d*.13,.14,-.04,0]],.3,false,7);
      }
      // 粗布谷袋。
      const bags=[];
      const pouch=(parent,x,y,z,size)=>{
        const p=group(parent,x,y,z);
        orb(p,'belly',cloth,0,-.12*size,0,.115*size,.125*size,.105*size,7,16);
        orb(p,'belly',cloth.slice(1),0,.01*size,0,.055*size,.045*size,.05*size,7,12);
        blade(p,'belly',rope,[[-.065*size,-.02*size,.0,.012],[-.03*size,-.025*size,.055*size,.014],
          [.03*size,-.025*size,.055*size,.014],[.065*size,-.02*size,0,.012]],.9,false,0);
        for(let i=0;i<4;i++)orb(p,'belly',wheat,(i-1.5)*.024*size,.05*size,(i%2)*.02*size,.018*size,.026*size,.016*size,2,8);
        if(spirit){
          filigree(p,'belly',[[-.1*size,-.15*size,.06*size,0],[0,-.17*size,.1*size,.008],[.1*size,-.15*size,.06*size,0]]);
          jewel(p,'belly',0,-.12*size,.105*size,.018,0x5fe0a8);
        }
        bags.push(p);
        return p;
      };
      if(!baby){
        // 绳圈贴着胸前斜绕，前低后高，顶段藏在大脑袋下面。
        const ring=[];
        for(let i=0;i<=28;i++){
          const a=i/28*Math.PI*2, z=len*.6-Math.cos(a)*.13, r=Math.sqrt(Math.max(0,1-(z/len)**2))+.04;
          ring.push([Math.sin(a)*.5*r,h+Math.cos(a)*.44*r,z,.016]);
        }
        blade(body,'belly',cord,ring,.9,false,0);
        const [,ly,lz]=ring[14];
        pouch(body,0,ly-.02,lz+.09,spirit?1.2:1.15);
        // 化形后绳上再挂两只，垂在肩侧。
        if(spirit)for(const i of [8,20]){
          const [x,y,z]=ring[i];
          pouch(body,x*1.1,y-.02,z+.03,.78);
        }
      }
      if(spirit){
        jewel(head,'head',0,.25,.33,.032,0x5fe0a8);
        filigree(head,'head',[[-.13,.2,.32,0],[-.065,.265,.34,.008],[0,.24,.355,.01],[.065,.265,.34,.008],[.13,.2,.32,0]]);
        // 脑后一轮金穗光环，不参与取景和点按。
        halo=K.fx(group(body,0,h+.3,len*.95-.3));
        const ringPts=Array.from({length:33},(_,i)=>{const a=i/32*Math.PI*2;return [Math.sin(a)*.5,Math.cos(a)*.5,0,.012];});
        filigree(halo,'head',ringPts);
        filigree(halo,'head',ringPts.map(([x,y])=>[x*.9,y*.9,0,.006]));
        const kernel=(x,y,dx,dy,l,r,col)=>blade(halo,'head',col,[[x-dx*l,y-dy*l,0,0],[x,y,.004,r],[x+dx*l,y+dy*l,0,0]],.7,false,3);
        for(let i=0;i<14;i++){
          const a=i/14*Math.PI*2, dx=Math.sin(a), dy=Math.cos(a);
          for(let k=0;k<4;k++){
            const r=.53+k*.045, tw=(k%2?1:-1)*.018;
            kernel(dx*r-dy*tw,dy*r+dx*tw,dx,dy,.026,.016,[0x9c5f14,0xffd35c,0xfff1b0]);
          }
          kernel(dx*.72,dy*.72,dx,dy,.022,.012,[0x9c5f14,0xffd35c,0xfff1b0]);
        }
        for(let i=0;i<4;i++){
          const a=i/4*Math.PI*2+Math.PI/4;
          jewel(halo,'head',Math.sin(a)*.5,Math.cos(a)*.5,.02,.026,0x5fe0a8);
        }
        glow(halo,0xffe28a,.8,0,0,-.03);
      }
      // 尾巴：小卷尾；化形后变成垂满稻粒的金穗长尾。
      tail.position.set(0,h+.1*B,-len*.97);
      const curl=group(tail);
      const branches=[];
      if(!spirit){
        const pts=[];
        for(let i=0;i<=12;i++){
          const a=i/12*Math.PI*2.5, r=.075*B*(1-i/18);
          pts.push([Math.sin(a)*r,.04*B+i*.007+Math.cos(a)*r*.7,-.04-i*.01-Math.cos(a)*r*.3,.026*B*(1-i/13)+.002]);
        }
        blade(curl,'tail',hide,pts,.9,false,7);
      }else{
        const pts=[[0,0,0,.05],[0,.26,-.16,.04],[0,.46,-.4,.032],[0,.47,-.66,.024],[0,.32,-.86,.015],[0,.12,-.94,0]];
        blade(curl,'tail',stalk,pts,.9,false,0);
        const along=t=>{
          const q=t*(pts.length-1), k=Math.min(pts.length-2,Math.floor(q)), f=q-k;
          return [0,1,2].map(j=>pts[k][j]+(pts[k+1][j]-pts[k][j])*f);
        };
        for(let i=0;i<14;i++){
          const t=.3+i*.048, [x,y,z]=along(t), side=i%2?1:-1;
          const br=group(curl,x,y,z);
          br.rotation.z=side*.25;
          branches.push({br,i,side});
          const L=1.15-.35*Math.abs(t-.62);
          blade(br,'tail',stalk,[[0,0,0,.01],[side*.05,-.07*L,-.02,.008],[side*.075,-.22*L,-.04,0]],.9,false,0);
          for(let k=0;k<5;k++)for(const d of [-1,1])orb(br,'tail',wheat,side*(.03+k*.01)+d*.014,-.045-k*.034*L,-.01-k*.006+d*.006,.017,.028,.016,3,7);
        }
        glow(curl,0xffd35a,.3,0,.36,-.66);
        glow(curl,0xfff0b0,.16,0,.12,-.94);
        glow(tail,0xffe08a,.34,0,.0,.1);
      }
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0);
        step+=dt*(7+speed*5);
        for(const {leg,phase} of legs){
          leg.rotation.x=speed*.5*phase*Math.sin(step);
          leg.position.y=h+speed*.05*Math.max(0,phase*Math.cos(step));
        }
        curl.rotation.z=Math.sin(t*3.1)*(state.sleep?.05:spirit?.12:.3);
        curl.rotation.x=(spirit?.05:.15)*Math.cos(t*2.2);
        for(const {br,i,side} of branches)br.rotation.z=side*.25+.1*Math.sin(t*2-i*.5);
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.15+.18*Math.sin(i+t*2.1)**9;});
        for(const {g,base,i} of sheaves)g.rotation.x=base+.07*Math.sin(t*1.7-i*.6);
        if(halo)halo.rotation.z=t*.25;
        for(const b of bags)b.rotation.x=.08*Math.sin(t*2.3)+speed*.15*Math.sin(step*2);
      };
      return finish();
    }
  };
})();
