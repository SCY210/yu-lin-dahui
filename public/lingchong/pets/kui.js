(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.kui = {
    label: '雷泽夔牛', name: '震鼓', element: '雷', tier: 'gift',
    voice: { pitch: 300, type: 'square' },
    egg: { shell: 0x3f86c4, spot: 0xf2c24e, glow: 0xbfeeff },   /* 苍青牛身、金色眼瞳、电蓝白雷光 */
    hatchLine: '咚！小震鼓单脚蹦出蛋壳，脚下一团电云噼啪响！',
    lines: {
      head: ['哞～', '额头光光的，没有角才好摸', '一只金眼一只银眼，好看吧？', '今晚打几局？'],
      belly: ['咚咚！肚皮就是鼓面', '轻点拍，会打雷的', '嘿嘿，鼓声好听吗'],
      wing: ['耳朵一抖，风雨就来', '别捏耳朵啦！', '嘘，听见远处的雷音没'],
      tail: ['尾巴一甩，细雨就落', '别拽，尾巴带着电', '滋啦～'],
      pet: ['哞…好舒服', '主人的手好暖', '再拍拍我的鼓肚子嘛'],
      eat: ['好吃！电力满格', '一口一个，咚！', '灵果最好吃了'],
      catch: ['接住啦！独足踏！', '一鼓作气，稳！', '再来一个！'],
      win: ['擂鼓三通，连胜继续！', '雷音一响，谁与争锋', '主人好厉害！'],
      night: ['Zzz…（咚…咚…）']
    },
    stageNotes: {
      baby: '青色小牛犊只有一条胖胖的独腿，单脚一蹦，脚下就冒出一团噼啪作响的电云，圆肚皮像一面小鼓。',
      adult: '苍身无角的夔牛独足而立，青蓝牛身向背脊染成靛色，背上生出云纹，身边细雨不歇。',
      ascend: '夔牛踏一团雷云出入风雨，身后悬起三面雷鼓，一金一银双目光如日月。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,tuft,wisp,filigree,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R;
      // 青蓝牛身，腹部浅、背脊靛。色带从下往上。
      const coat=baby?[0xd8fbf8,0x9ce8ef,0x5ccbe6,0x3ba3de,0x3577d0]:
        spirit?[0xc8f2f8,0x7cd4ec,0x3aa2e2,0x2f66d0,0x3040a8]:[0xc2eef4,0x7ccfe6,0x3c9fda,0x2f68c4,0x2c45a0];
      const crown=baby?[0x4ab8e2,0x3a92da,0x3a74cc]:[0x3b9ad8,0x2f6cc6,0x2d4aa6];
      const pale=baby?[0xa8eaf0,0xe4fbfb,0xffffff]:[0x9adbea,0xdcf6fa,0xffffff];
      const pad=[0x9c94c4,0xd8d4f0,0xf6f4ff], hoof=[0x10163a,0x26357a,0x6a7cc8];
      const gold=[0x8a4a18,0xffd36e,0xfff2b0], arc=[0x3d63ff,0x8ae9ff,0xf6ffff];
      const B=baby?.74:1, W=.36*B, H=.32*B, len=baby?.46:.8;
      const lift=spirit?.12:0, h=(baby?.6:.9)+lift;
      R.g.userData.modelId='kui';
      R.g.scale.setScalar(baby?1.08:spirit?.92:1);
      R.hover=false;
      // 横着的牛身：肩高臀低，前胸厚。
      const spine=group(body,0,h,0);
      spine.rotation.x=-.06;
      hull(spine,'belly',coat,[[-H,0,0,.03],[-H*.86,W*.68,len*.76,.03],[-H*.45,W*.95,len*.98,.01],
        [0,W,len,0],[H*.45,W*.93,len*.96,-.01],[H*.8,W*.66,len*.74,0],[H,0,0,0]],26);
      const side=(y,z)=>W*Math.sqrt(Math.max(0,1-(y/H)**2-(z/len)**2));
      const back=(x,z)=>H*Math.sqrt(Math.max(0,1-(x/W)**2-(z/len)**2));
      // 肩峰和前胸隆起，轮廓有起伏。
      orb(spine,'belly',coat.slice(1),0,H*.35,len*.52,W*.86,H*.85,len*.36,0,20);
      orb(spine,'belly',coat,0,-H*.1,len*.74,W*.72,H*.82,len*.28,0,18);
      // 后臀圆实，配重。
      orb(spine,'belly',coat.slice(1),0,H*.12,-len*.62,W*.88,H*.8,len*.3,0,18);
      // 颈背一溜短鬃，从后脑顺到肩峰。
      const mane=[0x2c45a0,0x3a74cc,0x6cc6ee];
      for(let i=0;i<7;i++){
        const z=len*(1.0-.09*i), y=H*(.98-.05*i);
        for(const s of [-1,1])wisp(spine,'belly',mane,[[s*.015,y-.05,z+.03],[s*.05,y+.05*B,z-.03],
          [s*.06,y+.06*B,z-.11],[s*.05,y+.01,z-.17]],(baby?.05:.065)*(1-i/12));
      }
      // 腹下一排蓬毛，打破光滑的轮廓。
      for(let i=0;i<7;i++){
        const z=len*(.45-.15*i), y=-H*.7+.1*H*Math.abs(i-3)/3;
        for(const s of [-1,1]){
          const x=s*side(y,z)*.9;
          tuft(spine,'belly',[0x5cb8e6,0xb4eaf6,0xeefcff],[x*.9,y+.03,z],[x*1.08,y-.03*B,z-.03],[x*1.02,y-.08*B,z-.06],baby?.05:.065);
        }
      }
      // 鼓腹：肋侧一面圆鼓面，幼崽是小鼓，成年后加金钉。
      for(const s of [-1,1]){
        const rr=H*.6, n=24, hoop=[];
        for(let i=0;i<=n;i++){
          const a=i/n*Math.PI*2, y=-H*.08+rr*Math.sin(a), z=-len*.08+rr*1.12*Math.cos(a);
          hoop.push([s*(side(y,z)+.008),y,z,i===0||i===n?0:baby?.014:.016]);
        }
        blade(spine,'belly',baby?[0xffffff,0xd8fbff]:gold,hoop,1,false,baby?2:3);
        for(let i=0;i<n;i+=3){
          const [x,y,z]=hoop[i];
          orb(spine,'belly',baby?[0x7fd8ff,0xe8fbff]:[0x2a46a8,0x8ae9ff],x+s*.004,y,z,.02,.02,.02,baby?2:4,8);
        }
        const c=s*(side(-H*.08,-len*.08)+.012);
        blade(spine,'belly',arc,[[c,H*.2,-len*.04,0],[c,H*.02,-len*.16,.022],[s*(side(-H*.08,-len*.02)+.012),-H*.06,-len*.0,.022],[c,-H*.34,-len*.12,0]],1,true);
      }
      // 背上云纹（成年起），涡头朝前，尾划向后。
      if(!baby){
        const cloud=(cx,cz,k,dir)=>{
          const pts=[[cx+dir*k*.4,0,cz-k*2.2,0]];
          for(let i=0;i<=12;i++){
            const a=i/12*Math.PI*2.2, r=k*(1-a/(Math.PI*3));
            pts.push([cx+dir*r*Math.cos(a),0,cz+r*Math.sin(a)*1.1,i===12?0:.017]);
          }
          for(const p of pts)p[1]=back(p[0],p[2])+.01;
          blade(spine,'belly',spirit?gold:[0x9ff0ff,0xe8fdff,0xffffff],pts,1,false,spirit?3:2);
        };
        cloud(.14,len*.05,.07,1);cloud(-.14,len*.05,.07,-1);
        cloud(.16,-len*.45,.065,1);cloud(-.16,-len*.45,.065,-1);
      }
      // 独足：结实的牛腿接在身下偏前，大腿收到膝、小腿再收到蹄，像鹤一样单腿立定。
      const L1=h-H*.55-lift*.9, fz=len*.24, leg=group(body,0,h-H*.55,fz);
      const lr=baby?.1:.1;
      orb(leg,'belly',coat.slice(1,4),0,.05,-.02,lr*1.9,.17,lr*2.3,0,16);
      blade(leg,'belly',[0x3a74cc,0x3c9fda,0x4cace2,0x62c0ea],[[0,.1,-.01,lr*1.75],[0,-L1*.22,-.05,lr*1.35],
        [0,-L1*.46,-.075,lr*1.0],[0,-L1*.58,-.06,lr*.9],[0,-L1*.8,-.01,lr*.78],[0,-L1+.15,.02,lr*.8]],1,false,0);
      orb(leg,'belly',coat.slice(1,4),0,-L1*.46,-.05,lr*1.05,lr*1.1,lr*1.1,0,12);
      orb(leg,'belly',pale,0,-L1+.15,.025,lr*1.15,.055,lr*1.2,0,16);
      for(let i=0;i<9;i++){
        const a=i/9*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
        tuft(leg,'belly',pale,[c*lr*.95,-L1+.17,s*lr*.95+.025],[c*lr*1.2,-L1+.14,s*lr*1.2+.025],[c*lr*1.22,-L1+.1,s*lr*1.22+.03],.035);
      }
      for(const d of [-1,1])orb(leg,'belly',hoof,d*lr*.55,-L1+.06,lr*.45,lr*.68,.062,lr*1.05,2,14);
      if(!baby)orb(leg,'belly',gold,0,-L1+.118,.024,lr*1.05,.02,lr*1.12,3,18);
      // 脚下：幼崽一团电云，成年水花，化形整团雷云。
      const bolts=[];
      const puff=(parent,x,y,z,r,cols,k=.72)=>orb(parent,'belly',cols,x,y,z,r,r*k,r,7,14);
      if(!spirit){
        const base=group(body,0,0,fz+.04);
        const mist=baby?[0x7fc8f0,0xd6f4ff,0xffffff]:[0x6fb8e8,0xc6eeff,0xffffff];
        const np=baby?7:5;
        for(let i=0;i<np;i++){
          const a=i/np*Math.PI*2+.3, r=(baby?.17:.19)+.04*Math.sin(i*3);
          puff(base,Math.cos(a)*r,.03,Math.sin(a)*r*.9,(baby?.075:.06)+.02*Math.cos(i*5),mist);
        }
        const fxg=K.fx(group(base));
        bolts.push(fxg);
        for(let k=0;k<3;k++){
          const pts=[];
          for(let i=0;i<=6;i++){
            const a=(k/3+i/6*.26)*Math.PI*2, r=(baby?.3:.34)+(i%2?.05:-.02);
            pts.push([r*Math.cos(a),.02+(i%2?.035:0),r*Math.sin(a),i===0||i===6?0:.012]);
          }
          blade(fxg,'belly',arc,pts,1,true);
        }
        if(!baby)for(let i=0;i<8;i++){
          const a=i/8*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
          blade(fxg,'belly',[0x6fc2ff,0xd8f6ff],[[c*.2,.02,s*.2,0],[c*.3,.11,s*.3,.012],[c*.36,.05+.03*(i%2),s*.36,0]],1,false,8);
          orb(fxg,'belly',[0x4fa8f0,0xc6eeff],c*.4,.05+.04*(i%2),s*.4,.018,.024,.018,8,8);
        }
      }else{
        // 雷云：上白下靛，云下垂几道电光，边上金色云头。
        const cloud=group(body,0,0,fz+.02);
        const storm=[0x2a3480,0x6c86d0,0xd6e6ff,0xffffff];
        for(let i=0;i<10;i++){
          const a=i/10*Math.PI*2, r=.32+.07*Math.sin(i*2.7);
          puff(cloud,Math.cos(a)*r,.07+.02*Math.sin(i*4),Math.sin(a)*r*.8,.15+.03*Math.cos(i*3),storm,.5);
        }
        for(let i=0;i<3;i++){
          const a=i/3*Math.PI*2+.6;
          puff(cloud,Math.cos(a)*.12,.1,Math.sin(a)*.1,.18,storm,.52);
        }
        const fxg=K.fx(group(cloud));
        bolts.push(fxg);
        for(let k=0;k<4;k++){
          const a=k/4*Math.PI*2+.4, x=Math.cos(a)*.34, z=Math.sin(a)*.28;
          blade(fxg,'belly',arc,[[x,.04,z,0],[x+.05,0,z,.012],[x-.02,-.03,z+.02,.012],[x+.04,-.07,z,0]],1,true);
        }
        glow(cloud,0x8ae9ff,.34,0,.1,0);
      }
      // 头：宽平额、长方脸，口鼻宽而方。
      head.position.set(0,h+(baby?.28:.3),len*(baby?1.0:1.0)+(baby?.02:.04));
      head.scale.setScalar(baby?1.3:.85);
      orb(head,'head',crown,0,.07,-.04,.26,.2,.23,0,24);
      const face=group(head,0,.06,.04);
      face.rotation.x=Math.PI/2+.42;
      const snout=baby?.7:1.14, mw=baby?.8:.84;
      // 脸沿 face 的 y 轴向前下方伸出：前半段青蓝，口鼻浅色。
      hull(face,'head',[0x3a92da,0x3fa2dc,0x5cc2e6,0xd8f6fa,0xeefcfc],[[-.06,0,0],[0,.2,.17],[.14*snout,.19,.15,-.01],
        [.28*snout,.175*mw,.14*mw,.0],[.38*snout,.2*mw,.15*mw,.01],[.45*snout,.19*mw,.13*mw,.01],[.48*snout,0,0,.01]],24);
      orb(face,'head',pad,0,.455*snout,-.035,.105*mw,.035,.055*mw,2,20);
      for(const s of [-1,1]){
        orb(face,'head',[0x1a0618,0x3a1030],s*.06*mw,.488*snout,-.035,.026*mw,.022,.034*mw,2,12);
        blade(face,'head',[0x1a0618,0x3a1030],[[s*.05*mw,.49*snout,-.065,0],[s*.075*mw,.488*snout,-.035,.018*mw],[s*.08*mw,.48*snout,0,0]],.6,false,2);
        // 两颊方方鼓起。
        orb(face,'head',pale,s*.12*mw,.36*snout,.05,.06*B,.08*B,.07*B,7,12);
      }
      const tipY=.06-(.45*snout)*Math.cos(.42)*0+(-Math.sin(.42))*(.45*snout);
      const tipZ=.04+Math.cos(.42)*(.45*snout);
      jaw.position.set(0,tipY-.1,tipZ-.14);
      orb(jaw,'head',[0x2a0f20,0x6a2a40],0,.0,.06,(baby?.07:.1)*mw,baby?.014:.02,.055,2,14);
      orb(jaw,'head',pale,0,-.025,.03,.13*mw,.04,.085,7,16);
      R.mouth.position.set(0,tipY-.12,tipZ-.03);
      R.top.position.set(0,.3,0);
      R.hand.position.set(-W*.9,.12,len*.7);
      const ears=[];
      for(const s of [-1,1]){
        // 眼睛在头两侧偏上：左金右银，眼后一点光。
        const iris=s<0?0xffc42e:0xf2f8ff;
        gaze(s,.165,.1,.17,baby?.088:.072,iris,.5,.04,baby?1.1:.96);
        glow(head,s<0?0xffd25a:0xdfefff,baby?.07:.09,s*.185,.1,.15);
        blade(head,'head',[0x2a46a8,0x3a74cc],[[s*.12,.205,.17,0],[s*.17,.222,.14,.01],[s*.22,.2,.08,0]],.6,false,2);
        const ear=wing(head,s,s*.24,.08,-.08);
        ears.push(ear);
        const flap=group(ear);
        flap.rotation.set(.15,0,-s*1.35);
        const E=baby?1.05:1;
        blade(flap,'wing',crown,[[0,-.02,0,.07*E],[s*.03,.08*E,.01,.085*E],[s*.04,.17*E,.02,.06*E],[s*.03,.24*E,.02,0]],.36);
        blade(flap,'wing',[0x8fd8ff,0xd4f2ff,0xf4fcff],[[s*.006,0,.026,.045*E],[s*.026,.08*E,.035,.055*E],[s*.03,.18*E,.03,0]],.25,false,7);
        for(let i=0;i<3;i++)tuft(flap,'wing',pale,[s*.02,.02+i*.03,.03],[s*.05,.04+i*.03,.05],[s*.07,.03+i*.035,.04],.02);
        if(!baby)filigree(flap,'wing',[[s*.06,.02,.0,0],[s*.075,.1,.01,.008],[s*.06,.2,.015,0]]);
      }
      // 额毛：无角，一撮蓬起的卷毛顶出轮廓，梢头带电蓝。
      const forelock=[0x2a46a8,0x3a92da,0x8ae9ff];
      for(let i=0;i<7;i++){
        const a=(i-3)/3, tall=(baby?.4:.75)*(1-.35*Math.abs(a));
        wisp(head,'head',forelock,[[a*.08,.2,.08],[a*.11,.3+.08*tall,.06],[a*.12,.34+.12*tall,-.04],[a*.1+.01,.26+.08*tall,-.1]],.05);
      }
      if(baby)blade(head,'head',arc,[[-.015,.19,.22,0],[.025,.155,.235,.016],[-.02,.12,.245,.016],[.02,.08,.25,0]],1,true);
      else blade(head,'head',gold,[[-.025,.2,.215,0],[.03,.155,.235,.02],[-.025,.115,.245,.022],[.025,.07,.25,0]],.7,false,3);
      if(spirit)jewel(head,'head',0,.24,.15,.026,0x6fe8ff);
      // 尾巴：向后上扬保持平衡，末端一簇电毛。
      tail.position.set(0,h+H*.45,-len*.92);
      const swish=group(tail);
      const tl=baby?.7:1;
      blade(swish,'tail',crown,[[0,0,0,.045],[0,.1*tl,-.14*tl,.035],[0,.26*tl,-.2*tl,.028],[0,.4*tl,-.14*tl,.025]],1,false,0);
      const tuftCols=spirit?arc:baby?[0x3a92da,0x8ae9ff,0xeaffff]:[0x2c45a0,0x3fa2dc,0xbff4ff];
      for(let i=0;i<9;i++){
        const a=i/9*Math.PI*2, c=Math.cos(a)*.035, s=Math.sin(a)*.035;
        wisp(swish,'tail',tuftCols,[[c*.5,.36*tl,-.15*tl+s*.5],[c*1.6,.45*tl,-.13*tl+s*1.6],
          [c*3,.55*tl,-.1*tl+s*3],[c*4,.6*tl+.03*Math.sin(i*3),-.08*tl+s*4]],.04);
      }
      if(!baby)glow(swish,0x8ae9ff,.14,0,.55*tl,-.1*tl);
      // 细雨：贴着身侧落下几缕细线和水滴（成年起）。
      const rain=[];
      if(!baby){
        for(let k=0;k<3;k++){
          const drop=K.fx(group(body));
          rain.push(drop);
          for(let i=0;i<4;i++){
            const s=i%2?1:-1, x=s*(W+.16+.08*Math.sin(i*3+k)), z=len*(-.05-.22*((i+k*1.3)%4)), y=h+.32+.18*Math.sin(i*2.3+k*1.7);
            blade(drop,'tail',[0x6fb6ff,0xc6ecff,0xffffff],[[x,y,z,0],[x+.01,y-.09,z,.006],[x+.02,y-.18,z,0]],1,true);
            orb(drop,'tail',[0x3f8fd8,0xa6dcff,0xeaf8ff],x+.024,y-.22,z,.016,.024,.016,8,8);
          }
        }
      }
      // 化形：身后三面雷鼓，金环相连，鼓边绕电。
      const drums=[];
      if(spirit){
        const rack=group(body,0,h+.22,-len*.4);
        rack.rotation.x=-.12;
        filigree(rack,'tail',[[-.6,.16,.02,0],[-.48,.42,-.02,.016],[0,.58,-.08,.02],[.48,.42,-.02,.016],[.6,.16,.02,0]]);
        for(const [x,y,z,sc] of [[-.5,.36,.02,.68],[0,.48,-.06,.8],[.5,.36,.02,.68]]){
          const holder=group(rack,x,y,z), drum=group(holder);
          holder.rotation.y=-x*1.1;
          holder.rotation.z=x*.35;
          drum.rotation.x=Math.PI/2;
          drum.scale.setScalar(sc);
          drums.push({holder,drum,x,y});
          const red=[0x4a1410,0xa8361f,0xe0643a,0xa8361f,0x4a1410];
          hull(drum,'tail',red,[[-.09,0,0],[-.09,.17,.17],[-.05,.195,.195],[0,.205,.205],[.05,.195,.195],[.09,.17,.17],[.09,0,0]],22);
          for(const f of [-1,1]){
            orb(drum,'tail',[0xb69a6a,0xeedcb2,0xfff4d6],0,f*.09,0,.165,.01,.165,2,22);
            orb(drum,'tail',gold,0,f*.094,0,.172,.006,.172,3,22);
            for(let i=0;i<8;i++){
              const a=i/8*Math.PI*2;
              orb(drum,'tail',gold,.168*Math.cos(a),f*.085,.168*Math.sin(a),.014,.014,.014,3,6);
            }
          }
          for(let i=0;i<4;i++){
            const a=i/4*Math.PI*2;
            orb(drum,'tail',gold,.205*Math.cos(a),0,.205*Math.sin(a),.03,.05,.03,3,8);
          }
          // 鼓面方回雷纹。
          const sq=[[0,0],[.028,0],[.028,.028],[-.028,.028],[-.028,-.056],[.056,-.056],[.056,.056],[-.084,.056],[-.084,-.084],[.1,-.084]];
          for(const f of [-1,1])for(let i=1;i<sq.length;i++)blade(drum,'tail',[0x2a46a8,0x3d63ff],[[sq[i-1][0],f*.1,-f*sq[i-1][1],.01],
            [(sq[i-1][0]+sq[i][0])/2,f*.1,-f*(sq[i-1][1]+sq[i][1])/2,.01],[sq[i][0],f*.1,-f*sq[i][1],.01]],1,true);
          glow(holder,0x9fe6ff,.2,0,0,-.06);
        }
        // 鼓与鼓之间跳着电弧。
        const zap=K.fx(group(rack));
        for(const s of [-1,1])blade(zap,'tail',arc,[[s*.4,.42,0,0],[s*.32,.52,-.02,.012],[s*.24,.47,-.03,.012],[s*.15,.54,-.05,0]],1,true);
      }
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0), k=state.sleep?.2:1;
        step+=dt*(6+speed*6);
        // 单足站稳：腿轻摆，尾巴和耳朵跟着找平衡。
        const sway=Math.sin(t*1.6)*k;
        leg.rotation.x=speed*.2*Math.sin(step)+.03*sway;
        leg.rotation.z=.04*sway;
        swish.rotation.z=-.22*sway+.08*Math.sin(t*3.3)*k;
        swish.rotation.x=.12*Math.cos(t*2.1)*k-speed*.2;
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*.1+.16*Math.sin(i*1.3+t*2.6)**9;v.rotation.x=.08*sway*(i?1:-1);});
        bolts.forEach((b,i)=>{b.rotation.y=t*(i%2?-1.1:1.3);});
        rain.forEach((d,i)=>{d.position.y=-.4*(((t*.8+i/3)%1));});
        for(const {holder,drum,x,y} of drums){
          holder.position.y=y+.03*Math.sin(t*1.6+x*2);
          drum.rotation.y=.2*Math.sin(t*.9+x);
        }
      };
      return finish();
    }
  };
})();
