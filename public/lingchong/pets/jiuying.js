/* 九婴 · 凶水首领战最终首领（2026-12-15）。幼崽三首、成年六首、化形九首，水首蓝、火首红交替。
   每个头连同脖子单独成组：B.setHeads(alive) 按序号显隐，被斩的头缩回颈根，只留一截封印的断颈。 */
(function () {
  const LP = window.LingPets = window.LingPets || {};
  const COUNT = { baby: 3, adult: 6, ascend: 9 };
  // 序号按 x 从小到大排：灵宠面向镜头时就是画面上从左到右。0 号为水首，水火交替。
  const elements = stage => Array.from({ length: COUNT[stage] || 0 }, (_, i) => i % 2 ? '火' : '水');
  LP.jiuying = {
    label: '九婴', name: '九婴', element: '水火',
    voice: { pitch: 980, type: 'triangle' },
    egg: { shell: 0x3b2a5e, spot: 0x4fb4ff, glow: 0xff7a4a },
    hatchLine: '哇——哇——蛋里先传出三声啼哭，三个小脑袋一齐探了出来。',
    lines: {
      head: ['左边那个是我，右边那个也是我', '摸哪个头？都要摸！', '水头凉凉，火头暖暖'],
      belly: ['肚子只有一个，大家抢着吃', '咯咯咯好痒', '盘起来最舒服'],
      wing: ['小鳍一扇一扇', '左鳍是水，右鳍是火'],
      tail: ['尾巴卷卷，别拽', '尾鳍一半冰一半火'],
      pet: ['呜……好舒服', '每个头都要轮到哦'],
      eat: ['啊呜！我先吃！', '让火头先尝尝烫不烫', '嗝～嗝～嗝～'],
      catch: ['三个头一起接，稳！', '接住啦！'],
      win: ['九首齐鸣！', '主人好厉害！'],
      night: ['Zzz…（几个头靠在一起睡着了）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的身子上探出三个小脑袋，两蓝一红，哭声像婴儿。',
      adult: '成年 · 盘身生出六颈，水首长着鳍耳，火首顶着火冠，交替排开。',
      ascend: '化形 · 九首如扇展开，背后水火两半的光轮缓缓转动。'
    },
    headCount: stage => COUNT[stage] || 0,
    headElements: elements,
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,gaze,cornea,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {body,jaw,tail}=R, mainHead=R.head;
      const P=(b,a,s)=>baby?b:spirit?s:a;
      const n=COUNT[stage], kinds=elements(stage);
      const scale=[0x160f2c,0x2c1e52,0x4a3780,0x6d5aa6], belly=[0x8f7764,0xe8d3b4,0xfff3dc];
      const water={skin:[0x0d2f6a,0x1d62b8,0x46a4ec,0x9fe0ff],muzzle:[0x6aa8d8,0xcdeeff,0xf2fbff],
        neck:[0x2c1e52,0x214a96,0x2d7ed0],iris:0x40d6ff,fin:[0x1c58b0,0x6cc8ff,0xe6fbff],stub:[0x6ec4f4,0xc8f0ff,0xffffff]};
      const fire={skin:[0x5a0f1c,0xa8202a,0xe5482d,0xff9a5a],muzzle:[0xd77a5a,0xffd2b0,0xfff1e2],
        neck:[0x2c1e52,0x7a1c3c,0xc0302e],iris:0xffb02a,fin:[0xc4271d,0xff8a2a,0xfff0a0],stub:[0x7a1410,0xff6a1e,0xffe28a]};
      R.g.userData.modelId='jiuying';
      R.hover=false;R.lift=0;R.bouncy=baby?1.2:1;
      R.g.scale.setScalar(P(1.12,.98,.9));
      const coilY=P(.12,.15,.16), torsoH=P(.42,.6,.66), tw=P(.27,.31,.34);
      const torsoTop=coilY+torsoH;
      R.centerY=torsoTop*.55;
      // 盘身：蛇身从躯干底部向外盘一圈半，尾尖停在背后。
      const coil=[], cr=P(.4,.54,.6), ct=P(.12,.16,.17);
      for(let j=0;j<=24;j++){
        const f=j/24, a=.35+f*1.5*Math.PI*2, r=cr*Math.min(1,.35+f*3.2)*(1-.28*Math.max(0,f-.2));
        coil.push([r*Math.sin(a),ct*.95+ct*1.1*f*f,r*Math.cos(a),ct*(1-.5*f*f)]);
      }
      coil[0][1]+=.06;
      blade(body,'belly',[0x2c1e52,0x4a3780,0x5d4a96,0x3a2a6a],coil,.86,false,0);
      // 盘身背上一串水火相间的鳞斑。
      for(let j=3;j<coil.length-1;j+=2){
        const [x,y,z,r]=coil[j],c=(j>>1)%2?[0x8a2030,0xe5482d]:[0x1d62b8,0x46a4ec];
        orb(body,'belly',c,x,y+r*.86,z,r*.28,r*.12,r*.28,2,8);
      }
      // 盘身外侧一圈浅色腹鳞。
      blade(body,'belly',belly,coil.slice(4).map(([x,y,z,r])=>{const d=Math.hypot(x,z)||1;return [x*(1+.55*r/d),y-r*.45,z*(1+.55*r/d),r*.4];}),.5,false,2);
      const trunk=group(body,0,coilY,0);
      hull(trunk,'belly',scale,[[-.02,0,0,0],[.06,tw*.82,tw*.76,0],[torsoH*.35,tw,tw*.92,.02],[torsoH*.68,tw*.86,tw*.8,.03],
        [torsoH*.93,tw*.56,tw*.52,.02],[torsoH+.04,0,0,.02]],20);
      // 胸前一条浅色腹带，横纹分节。
      blade(trunk,'belly',belly,[[0,torsoH*.06,tw*.74,tw*.42],[0,torsoH*.36,tw*.92,tw*.55],[0,torsoH*.68,tw*.82,tw*.46],[0,torsoH*.94,tw*.5,tw*.22]],.32,false,2);
      for(let i=0;i<4;i++){
        const y=torsoH*(.18+i*.19),z=tw*[.86,.93,.86,.7][i],w=tw*[.46,.54,.5,.38][i];
        blade(trunk,'belly',[0xb59878,0xd9c09c],[[-w,y,z-.03,0],[-w*.5,y-.008,z+.04,.007],[w*.5,y-.008,z+.04,.007],[w,y,z-.03,0]],.6,false,2);
      }
      if(!baby){
        // 背脊短鳍，一蓝一红交错。
        for(let i=0;i<5;i++){
          const y=torsoH*(.2+.15*i),z=-tw*.95+.02*i,c=i%2?fire.fin:water.fin;
          blade(trunk,'belly',c,[[0,y,z+.04,.05],[0,y+.08,z-.05,.04],[0,y+.05,z-.14,0]],.35,false,2);
        }
      }
      // 两片侧鳍当作页面的 wings：左水右火。
      const fins=[];
      for(const s of [-1,1]){
        const f=wing(trunk,s,s*tw*.9,torsoH*.55,.02);
        fins.push(f);
        const c=s<0?water.fin:fire.fin;
        for(let i=0;i<3;i++)blade(f,'wing',c,[[0,0,0,.05],[s*(.12+.03*i),-.04-.06*i,-.05,.06],[s*(.24+.04*i),-.06-.1*i,-.1,.03],[s*(.3+.03*i),-.04-.13*i,-.16,0]],.3,false,2);
      }
      // 尾鳍：一半冰浪一半火焰。
      const end=coil.at(-1);
      tail.position.set(end[0],end[1],end[2]);
      const tip=group(tail);
      blade(tip,'tail',scale.slice(1),[[0,0,0,end[3]],[.02,.1,-.06,end[3]*.8],[.0,.22,-.12,end[3]*.5],[-.05,.32,-.1,0]],.8,false,0);
      blade(tip,'tail',water.fin,[[-.02,.24,-.11,.02],[-.12,.34,-.14,.05],[-.16,.46,-.1,0]],.3,false,2);
      blade(tip,'tail',fire.fin,[[.0,.25,-.12,.02],[.1,.36,-.16,.05],[.08,.5,-.14,0]],.3,true);
      // 头颈：主头在正前方，其余沿扇形排开。
      const hr=P(.22,.2,.18), Ra=P(.44,.64,.8), A=P(1.08,1.2,1.32), cy=torsoTop-P(.06,.04,.04);
      const spots=[];
      const others=n-1;
      for(let j=0;j<others;j++){
        const u=others>1?(j-(others-1)/2)/((others-1)/2):0, a=u*A;
        const back=others>2&&j%2===1;
        spots.push({x:Ra*1.05*Math.sin(a),y:cy+Ra*Math.cos(a)+(back?.09:0),z:.02-.1*Math.abs(u)-(back?.14:0),u,main:false,r:hr*(1-.08*Math.abs(u))});
      }
      spots.push({x:0,y:cy+Ra*P(.98,.78,.8),z:P(.1,.3,.34),u:0,main:true,r:hr*P(1.05,1.14,1.14)});
      spots.sort((a,b)=>a.x-b.x||(a.main?1:-1));
      const heads=[],jaws=[],lids=[];
      // 其余头的眼睛照 gaze 的写法挂在各自的头上，眨眼跟随主头。
      function eyeOn(parent,s,x,y,z,r,iris,yaw,slant,aspect){
        const socket=group(parent,s*x,y,z),lid=group(socket);
        socket.rotation.set(0,s*yaw,s*slant,'YXZ');
        socket.scale.set(r,r*aspect,r);
        lids.push(lid);
        cornea(lid,iris,false);
        blade(lid,'head',[0x060925,0x10102a],[[-s*1.04,-.07,0,.025],[-s*.67,.633,.096,.095],[0,1.005,.071,.116],[s*.69,.738,.084,.144],[s*1.28,.704,-.199,0]],.729,false,2);
        blade(lid,'head',[0x0b102b,0x372740,0x121323],[[-s*1.075,.012,.014,.028],[-s*.632,-.666,.098,.058],[0,-.988,.076,.064],[s*.733,-.621,.083,.061],[s*1.1,.111,-.023,.022]],.72,false,2);
      }
      function headParts(h,c,r,isMain,el){
        orb(h,'head',c.skin,0,0,0,r,r*.92,r*.94,0,P(24,20,18));
        orb(h,'head',c.muzzle,0,-r*.3,r*.58,r*.62,r*.42,r*.5,0,14);
        for(const s of [-1,1])orb(h,'head',[0x2a1a2a],s*r*.13,-r*.18,r*1.05,r*.045,r*.035,r*.03,2,8);
        // 婴孩脸：大眼、圆腮。
        for(const s of [-1,1]){
          if(isMain)gaze(s,r*.42,r*.12,r*.8,r*P(.34,.29,.29),c.iris,.42,.08,P(1.12,1,.98));
          else eyeOn(h,s,r*.42,r*.12,r*.8,r*P(.34,.29,.29),c.iris,.42,.08,P(1.12,1,.98));
          orb(h,'head',[0xff8fa0,0xffb6c0],s*r*.6,-r*.3,r*.62,r*.16,r*.09,r*.06,2,10);
        }
        const j=isMain?jaw:group(h);
        j.position.set(0,-r*.55,r*.45);
        orb(j,'head',c.muzzle,0,0,.01,r*.36,r*.14,r*.3,0,14);
        orb(j,'head',[0x4a1020,0xc04050],0,r*.06,r*.2,r*.2,r*.05,r*.12,2,10);
        if(!isMain)jaws.push(j);
        if(el==='水'){
          for(const s of [-1,1]){
            // 鳍耳直接写进头部网格，不另开关节。
            const bx=s*r*.82,by=r*.2,bz=-r*.15;
            for(let i=0;i<3;i++)blade(h,'head',c.fin,[[bx,by,bz,r*.12],[bx+s*r*(.36+.04*i),by+r*(.3-.16*i),bz-r*.25,r*.16],[bx+s*r*(.62+.06*i),by+r*(.52-.27*i),bz-r*.5,0]],.25,false,2);
          }
          jewel(h,'head',0,r*.55,r*.8,r*.11,0x4fd8ff);
          if(!baby)for(const s of [-1,1])blade(h,'head',[0xa9c6e6,0xf2fbff],[[s*r*.35,r*.75,-r*.1,r*.08],[s*r*.42,r*1.05,-r*.35,r*.05],[s*r*.35,r*1.22,-r*.62,0]],.9,false,2);
        }else{
          // 火冠：三簇火苗从头顶向后卷。
          for(let i=-1;i<=1;i++){
            const L=r*(1.05-.25*Math.abs(i));
            blade(h,'head',c.fin,[[i*r*.3,r*.78,r*.1,r*.14],[i*r*.4,r*.78+L*.45,-r*.05,r*.16],[i*r*.32,r*.78+L*.8,-r*.3,r*.08],[i*r*.5,r*.78+L,-r*.55,0]],.55,true);
          }
          jewel(h,'head',0,r*.55,r*.8,r*.11,0xff6a2a);
          if(!baby)for(const s of [-1,1])blade(h,'head',[0x1a0c12,0x4a2028,0x8a4a3a],[[s*r*.55,r*.6,-r*.15,r*.08],[s*r*.75,r*.85,-r*.35,r*.05],[s*r*.7,r*1.02,-r*.6,0]],.9,false,2);
        }
      }
      // 断颈：一截短颈和一枚封印。水首结冰，火首封成余烬。
      function stumpParts(st,c,path,el){
        const cut=path.slice(0,2).concat([path[1].map((v,i)=>i<3?v+(path[2][i]-v)*.35:v*.95)]);
        blade(st,'belly',c.neck,cut,.92,false,0);
        const [x,y,z,r]=cut.at(-1);
        orb(st,'belly',c.stub,x,y+r*.15,z,r*1.08,r*.55,r*1.08,4,12);
        blade(st,'belly',[0xffe9a8,0xffffff],[[x-r*.5,y+r*.62,z+r*.5,0],[x,y+r*.72,z+r*.6,r*.18],[x+r*.5,y+r*.62,z+r*.5,0]],.5,true);
      }
      spots.forEach((p,i)=>{
        const el=kinds[i], c=el==='水'?water:fire;
        const root=group(trunk,p.x*.18,torsoH-.1,p.main?.08:.0);
        const neck=group(root);
        const hx=p.x-root.position.x, hy=p.y-coilY-root.position.y, hz=p.z-root.position.z;
        const nr=P(.085,.08,.072)*(p.main?1.1:1);
        const path=[[0,-.04,0,nr*1.2],[hx*.2,hy*.38,hz*.3+.06,nr],[hx*.62,hy*.75,hz*.65+.02,nr*.92],[hx,hy-p.r*.55,hz-p.r*.35,nr*.95]];
        blade(neck,'belly',c.neck,path,.92,false,0);
        if(!baby)for(let k=1;k<4;k++){
          const q=path[Math.min(3,k)],qq=path[k-1];
          const m=[(q[0]+qq[0])/2,(q[1]+qq[1])/2,(q[2]+qq[2])/2];
          blade(neck,'belly',c.fin,[[m[0],m[1],m[2]-nr*.6,nr*.4],[m[0],m[1]+nr*.4,m[2]-nr*1.3,0]],.3,false,2);
        }
        if(spirit)blade(neck,'belly',[0x9b491d,0xffdb79,0xfff0a3],Array.from({length:9},(_,k)=>{
          const a=k/8*Math.PI*2;return [path[1][0]+nr*1.02*Math.sin(a),path[1][1]+.01*Math.cos(a),path[1][2]+nr*1.02*Math.cos(a),.014];
        }),.8,false,3);
        const pose=group(neck,hx,hy,hz);
        pose.rotation.set(-.05,p.u*.38,-p.u*.12);
        const h=p.main?mainHead:group(pose);
        if(p.main)pose.add(mainHead);
        const face=group(h);
        headParts(face,c,p.r,p.main,el);
        const stump=group(root);
        stumpParts(stump,c,path,el);
        stump.visible=false;
        heads.push({index:i,element:el,main:p.main,root,neck,head:h,stump,alive:true,k:1,phase:i*1.37});
      });
      R.mouth.position.set(0,-hr*1.14*.5,hr*1.14*.95);
      R.top.position.set(0,hr*1.14*1.6,0);
      R.hand.position.set(-tw*.9,coilY+torsoH*.5,.25);
      let halo=null;
      if(spirit){
        // 水火光轮：左半浪花，右半火舌。
        halo=K.fx(group(body,0,cy+.2,-.55));
        const rr=1.05;
        blade(halo,'tail',[0x2a6fd0,0x9fe0ff],Array.from({length:17},(_,k)=>{const a=Math.PI/2+k/16*Math.PI;return [rr*Math.cos(a),rr*Math.sin(a),0,.03];}),.6,false,8);
        blade(halo,'tail',[0xc0302e,0xffb43a],Array.from({length:17},(_,k)=>{const a=-Math.PI/2+k/16*Math.PI;return [rr*Math.cos(a),rr*Math.sin(a),0,.03];}),.6,true);
        for(let k=0;k<12;k++){
          const a=k/12*Math.PI*2+.13, left=Math.cos(a)<0;
          const x=rr*Math.cos(a),y=rr*Math.sin(a),ox=Math.cos(a),oy=Math.sin(a);
          if(left)blade(halo,'tail',water.fin,[[x,y,0,.05],[x+ox*.12-oy*.05,y+oy*.12+ox*.05,0,.05],[x+ox*.2-oy*.12,y+oy*.2+ox*.12,0,0]],.4,false,8);
          else blade(halo,'tail',fire.fin,[[x,y,0,.05],[x+ox*.14,y+oy*.14,0,.045],[x+ox*.26+oy*.05,y+oy*.26-ox*.05,0,0]],.4,true);
        }
        orb(halo,'tail',[0x9b491d,0xffdb79,0xfff0a3],0,0,-.02,.1,.1,.04,3,14);
        glow(halo,0xffe0b0,.55,0,0,-.04);
      }
      // 断首接口：alive 为布尔数组（true 为头还在），或剩余头数（从 0 号起保留）。
      // 默认约 0.3 秒缩回颈根、断颈封印浮现；长回时反过来。opts.instant 立即生效（回放跳转用）。
      function setHeads(alive,opts={}){
        const list=typeof alive==='number'?heads.map((_,i)=>i<alive):alive||[];
        heads.forEach((h,i)=>{
          h.alive=list[i]!==false;
          if(opts.instant){h.k=h.alive?1:0;apply(h);}
        });
        return heads.map(h=>h.alive);
      }
      function apply(h){
        const k=Math.max(.001,h.k);
        h.neck.scale.setScalar(k);
        h.neck.visible=h.k>.002;
        h.stump.visible=!h.alive||h.k<.999;
        h.stump.scale.setScalar(h.alive?Math.max(.001,1-h.k):Math.min(1,.4+.6*(1-h.k)));
      }
      let sway=0;
      R.update=(t,dt=0,state={})=>{
        const act=state.act,p=state.phase||0,k=state.sleep?.25:1;
        const strike=(act==='lunge'||act==='cast'||act==='whiff')?Math.sin(Math.min(1,p*1.3)*Math.PI):0;
        sway+=(strike-sway)*(dt?Math.min(1,dt*9):1);
        for(const h of heads){
          const target=h.alive?1:0;
          if(h.k!==target){h.k+=Math.sign(target-h.k)*Math.min(Math.abs(target-h.k),(dt||0)*3.2);apply(h);}
          h.neck.rotation.z=k*.06*Math.sin(t*1.6+h.phase);
          h.neck.rotation.x=k*.05*Math.sin(t*1.3+h.phase*.7)-.32*sway*(h.main?1:.7)+(state.sleep?.35:0);
        }
        const open=jaw.rotation.x;
        jaws.forEach(j=>{j.rotation.x=open;});
        const blink=R.eyes[0]?R.eyes[0].scale.y:1;
        lids.forEach(l=>{l.scale.y=blink;});
        tip.rotation.z=k*.2*Math.sin(t*2.2);
        fins.forEach((f,i)=>{f.rotation.y=f.userData.s*.15*Math.sin(t*2.4+i);});
        if(halo)halo.rotation.z=t*.22;
      };
      finish();
      // group 是整根颈（含断颈），head 是头部节点，可用来取世界坐标放斩首特效。
      R.heads=heads.map(h=>({index:h.index,element:h.element,main:h.main,get alive(){return h.alive;},group:h.root,head:h.head}));
      R.headElements=kinds.slice();
      R.setHeads=setHeads;
      return R;
    }
  };
})();
