(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.feilian = {
    label: '御风飞廉', name: '八风', element: '风', tier: 'gift',
    voice: { pitch: 860, type: 'triangle' },
    egg: { shell: 0xd6f2ec, spot: 0x1d5864, glow: 0xeefcff },   /* 浅青鹿毛、深青豹纹、白青风光 */
    hatchLine: '啾——！一阵风吹开了蛋壳，八风来啦！',
    lines: {
      head: ['啾？', '摸摸小角，别弄乱羽冠', '今晚的风从哪边吹？我闻闻', '我是雀儿的头、小鹿的身子哦'],
      belly: ['肚皮是白的，豹纹都在背上', '嘿嘿，好痒，风都乱了', '别数我身上的圈圈'],
      wing: ['头边的羽簇听得见八方的风', '羽毛别揉乱啦', '一抖羽簇，风就来了'],
      tail: ['蛇尾巴可灵活了', '尾尖的飘羽会追着风跑', '别拽，会起旋风的'],
      pet: ['息羽…好舒服', '主人的手比春风还暖', '再顺顺我的羽冠嘛'],
      eat: ['啄一口！好吃', '灵果配清风，正好', '嗝～连打嗝都是一阵风'],
      catch: ['啄风！接住啦！', '回风一卷，球就回来了', '再来一个！'],
      win: ['八风齐至，谁挡得住？', '主人好厉害！', '这一局赢得像风一样快'],
      night: ['Zzz…（羽簇轻轻起伏，屋里吹着一点微风）']
    },
    stageNotes: {
      baby: '小飞廉像一只长了雀嘴的小鹿，豹纹还是浅浅的小圈，细细的蛇尾在身后卷成一个圈。',
      adult: '浅青鹿身布满深青豹纹环，圆圆的雀头顶着一对小角，四蹄离地半寸，蹄下踩着几道风纹。',
      ascend: '御风腾空，三道风环绕身流转，角上缠着金丝，蛇尾末端的飘羽舒展成长长的风带。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,orb,blade,hull,wisp,filigree,gaze,wing,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,tail,jaw}=R, V=K.V;
      // 浅青鹿毛：腹下发白，背脊转深。豹纹用深青墨色。
      const coat=[0x6a9fae,0xeefcf7,0x9fe6dc,0x52bfc1], shin=[0x7fd3cd,0xc4f0ea,0xeafbf7];
      const pale=[0x9ccbd0,0xffffff,0xebfbf7,0xb9ece5], cap=[0x4a9ea6,0x337f8c,0x205766];
      const ink=[0x123846,0x0c2733], beak=[0xc98b40,0xf2c46e,0x8a5a25], hoof=[0x16303b,0x2d5664,0x5d8c95];
      const plume=[0x5fc2c4,0xb9efea,0xf0fffc,0xffffff], wind=[0xffffff,0xdcfbff,0xa6efee];
      const jade=[0x2b7f86,0x84e6d9,0xeefff9];
      const h=baby?.46:.9, bx=baby?.2:.23, by=baby?.19:.235, bz=baby?.3:.52, clear=baby?0:.075;
      R.g.userData.modelId='feilian';
      R.g.scale.setScalar(baby?1.12:spirit?.8:.9);
      R.hover=spirit;
      const hy=h+(baby?.4:.52), hz=bz+(baby?.12:.22);
      head.position.set(0,hy,hz);
      head.scale.setScalar(baby?1.32:1.04);
      R.top.position.set(0,.27,-.02);
      R.hand.position.set(-.3,h*.4,bz*.9);
      // 躯干：一段横切面为椭圆的鹿身，胸口再垫一块，背深腹浅。
      const spine=group(body,0,h,0);
      const levels=[[-by*1.02,0,0,bz*.08],[-by*.88,bx*.62,bz*.6,bz*.08],[-by*.45,bx*.94,bz*.88,bz*.04],[by*.1,bx,bz,0],
        [by*.6,bx*.88,bz*.9,-bz*.03],[by*.92,bx*.52,bz*.7,-bz*.03],[by*1.04,0,0,0]];
      hull(spine,'belly',coat,levels,24);
      orb(body,'belly',coat,0,h-.03,bz*.6,bx*.9,by*.95,bz*.36,0,18);
      // 修长的鹿颈，从胸前斜向上托住雀头。
      blade(body,'belly',[0xc4f1ea,0x9fe6dc,0x8adbd5],[[0,h+.04,bz*.72,bx*.64],[0,h+(hy-h)*.5,bz+(hz-bz)*.45,bx*.47],
        [0,hy-.12,hz-.1,bx*.4]],1,false,7);
      // 按 hull 同样的三次插值求躯干表面一点和外法线，豹纹贴着它画。
      const lerp=t=>{
        const last=levels.length-1, k=Math.min(last-1,Math.floor(t)), f=t-k;
        return [0,1,2,3].map(j=>{
          const a=levels[Math.max(0,k-1)][j], b=levels[k][j], c=levels[k+1][j], d=levels[Math.min(last,k+2)][j];
          return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
        });
      };
      const onTorso=(s,t,phi)=>{
        const at=(t,phi)=>{const [y,w,d,z]=lerp(t);return V(s*w*Math.cos(phi),h+y,z+d*Math.sin(phi));};
        const p=at(t,phi), dt=at(t+.02,phi).sub(at(t-.02,phi)), dp=at(t,phi+.02).sub(at(t,phi-.02));
        const n=V().crossVectors(dp,dt).normalize();
        if(n.x*s<0)n.negate();
        return [p,n,dp.normalize()];
      };
      const onOrb=(c,r,s,lat,lon)=>{
        const d=V(s*Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon));
        const n=V(d.x/r[0],d.y/r[1],d.z/r[2]).normalize();
        return [V(c[0]+r[0]*d.x,c[1]+r[1]*d.y,c[2]+r[2]*d.z),n,V(-n.z,0,n.x).normalize()];
      };
      // 豹纹：几段断开的墨弧围成一个梅花环，幼崽的环色浅一些。
      function rosette(parent,[p,n,e1],size,seed){
        const e2=V().crossVectors(n,e1), parts=baby?3:4;
        const at=(a,k)=>{
          const x=Math.cos(a)*size*k, y=Math.sin(a)*size*k*.8;
          return p.clone().addScaledVector(e1,x).addScaledVector(e2,y).addScaledVector(n,.004-(x*x+y*y)*1.6).toArray();
        };
        for(let i=0;i<parts;i++){
          const a=i*6.283/parts+seed, len=(baby?1.35:1.05)+.25*Math.sin(seed*3+i*2.1);
          blade(parent,'belly',baby?[0x2e7b86]:ink,[[...at(a,1),0],[...at(a+len*.35,1.04),size*(baby?.22:.3)],
            [...at(a+len*.7,1.0+.1*Math.sin(i+seed)),size*(baby?.2:.24)],[...at(a+len,.97),0]],.55,false,7);
        }
      }
      const spots=baby?[[3,.05,.07],[3.6,-.6,.065],[4.4,.4,.06],[2.4,.6,.055]]:
        [[3,0,.075],[3.15,.6,.07],[3.05,-.6,.072],[4,.28,.068],[4,-.35,.066],[2.3,.25,.058],[2.4,-.5,.058],
          [4.4,-.05,.058],[3.7,1,.055],[3.6,-1.05,.056],[4.35,.75,.052],[4.35,-.8,.052]];
      for(const s of [-1,1])spots.forEach(([t,phi,size],i)=>rosette(body,onTorso(s,t,phi),size,i*1.7));
      // 雀头：圆颅、深色羽冠、白颊上一点墨斑、短尖喙。
      orb(head,'head',pale,0,0,0,.25,.24,.26,0,34);
      orb(head,'head',cap,0,.065,-.025,.238,.19,.25,0,36);
      blade(head,'head',beak,[[0,.008,.2,.064],[0,-.012,.27,.048],[0,-.034,.335,.022],[0,-.05,.37,0]],.86,false,2);
      jaw.position.set(0,-.07,.2);
      orb(jaw,'head',[0x2b1a16,0x5a3524],0,.008,.06,.04,.012,.065,2,12);
      blade(jaw,'head',beak.slice(0,2),[[0,0,.02,.044],[0,-.006,.09,.03],[0,-.012,.145,0]],.7,false,2);
      R.mouth.position.set(0,-.075,.34);
      const ears=[],legs=[];
      for(const s of [-1,1]){
        gaze(s,.152,.035,.2,baby?.074:.062,0xffc04a,.66,baby?.06:.15,baby?1.08:.98);
        orb(head,'head',ink,s*.214,-.085,.07,.024,.042,.05,0,10);
        // 一对小角，化形后缠上金丝。
        const horn=group(head,s*.085,.205,-.03);
        horn.scale.setScalar(baby?.5:spirit?1.25:1);
        blade(horn,'head',jade,[[0,-.01,.01,.052],[s*.025,.1,-.015,.04],[s*.06,.19,-.07,.027],[s*.055,.26,-.15,0]],.92,false,8);
        if(!baby)blade(horn,'head',jade.slice(1),[[s*.03,.12,-.03,.02],[s*.075,.16,0,.013],[s*.1,.2,.0,0]],.9,false,8);
        if(spirit){
          filigree(horn,'head',[[0,.02,.04,0],[s*.03,.1,.025,.01],[s*.055,.18,-.04,.008],[s*.05,.24,-.12,0]]);
          glow(horn,0xbaffff,.09,s*.05,.25,-.14);
        }
        // 头侧羽簇代替耳朵，随风张合。
        const ear=wing(head,s,s*.19,.07,-.1);
        ears.push(ear);
        const n=baby?4:spirit?7:5, reach=baby?.2:spirit?.42:.32;
        for(let i=0;i<n;i++){
          const a=i/(n-1), len=reach*(1-.35*Math.abs(a-.35));
          const x=s*len*(.75+.15*a), y=.12-.22*a, z=-len*.75;
          blade(ear,'wing',[0xf3fffc,0xb4ece5,0x5cb9bf,0x2d7d88],[[0,0,0,.035],[x*.4,y*.45+.03,z*.35,.05],[x*.8,y*.8+.02,z*.75,.04],[x,y,z,0]],.32,false,1);
        }
        // 四条细腿：前腿直，后腿在跗关节向后折。化形时前腿收起、后腿后蹬。
        for(const front of [1,-1]){
          const leg=group(body,s*bx*.5,h-.04,front>0?bz*.62:-bz*.64);
          const L=h-.04-clear;
          // 肩和大腿是埋进躯干的圆块，细腿从它下面伸出。
          if(front>0)orb(leg,'belly',coat,0,.03,0,bx*(baby?.36:.42),by*(baby?.6:.78),bz*.2,0,14);
          else{
            const c=[0,.04,-.01],r=baby?[bx*.4,by*.7,bz*.24]:[bx*.5,by*.92,bz*.27];
            orb(leg,'belly',coat,...c,...r,0,14);
            if(!baby)rosette(leg,onOrb(c,r,s,.05,-.35),.062,s*2.3);
          }
          const path=front>0?(spirit?[[0,.02,0,.08],[0,-.14,.02,.065],[0,-.34,.05,.045],[0,-.45,-.07,.038],[0,-.53,-.2,.036]]:
            [[0,.02,0,.08],[0,-.12,.01,.066],[0,-L*.48,0,.045],[0,-L*.78,.015,.037],[0,-L+.065,.02,.037]]):
            [[0,.02,-.01,.1],[0,-.1,.03,.085],[0,-L*.4,.07,.055],[0,-L*.6,-.055,.042],[0,-L*.84,-.03,.036],[0,-L+.065,0,.037]];
          if(baby)path.forEach(p=>{p[3]*=1.3;});
          blade(leg,'belly',[0x9fe6dc].concat(shin),path,1,false,7);
          const end=path.at(-1), tip=front>0&&spirit?[end[0],end[1]-.02,end[2]-.03]:[end[0],-L+.03,end[2]];
          for(const d of [-1,1])orb(leg,'belly',hoof,d*.021*(baby?1.3:1),tip[1],tip[2]+.012,baby?.032:.026,baby?.04:.036,baby?.055:.048,2,10);
          if(!baby){
            const ankle=path.at(-2);
            for(let i=-1;i<=1;i++)wisp(leg,'belly',plume.slice(0,3),[[i*.015,ankle[1]+.02,ankle[2]-.025],[i*.02,ankle[1]-.03,ankle[2]-.07],
              [i*.03,ankle[1]-.02,ankle[2]-.12],[i*.035,ankle[1]+.02,ankle[2]-.16]],.022);
            // 蹄下风纹：两道浅色弧线绕蹄打旋。
            for(let j=0;j<2;j++){
              const r=.075+j*.04, y0=tip[1]-.05+j*.014, pts=[];
              for(let k=0;k<7;k++){
                const a=j*2.4+k*.85, q=1-k*.07;
                pts.push([r*Math.cos(a)*q,y0+k*.007,tip[2]+r*Math.sin(a)*q,k===0||k===6?0:.015]);
              }
              blade(leg,'belly',[0xf2ffff,0x9df2f2,0x4ccbd3],pts,.45,true);
            }
          }
          const rest=spirit?(front>0?-.75:.55):0;
          leg.rotation.x=rest;
          legs.push({leg,phase:s*front,rest});
        }
        // 颈根一圈蓬松的白胸羽，盖住颈与胸的接缝。
        for(let i=0;i<(baby?4:6);i++){
          const a=i/(baby?3:5), y=h+.14-.05*a+(baby?.02:0), z=bz*.78+bx*.5*Math.cos(a*1.3), x=s*bx*.55*Math.sin(a*1.3+.15);
          wisp(body,'belly',[0xbfeee8,0xf2fffc,0xffffff],[[x*.6,y+.08,z-.04],[x*1.1,y,z+.06],[x*1.25,y-.1,z+.04],
            [x*1.3,y-.2-.03*Math.sin(i*2.1),z-.03]],baby?.07:.085);
        }
        // 化形后颈背生出一列风鬃，向后飘。
        if(spirit)for(let i=0;i<6;i++){
          const a=i/5, y=hy-.14-a*(hy-h-.16), z=hz-.16-a*(hz-bz*.62), x=s*.035;
          wisp(body,'belly',[0x9fe6df,0xe4fbf8,0xffffff],[[x,y,z],[x*2.5,y+.07,z-.1],[x*4.5,y+.06,z-.26],
            [x*(6+Math.sin(i*2)),y-.02-.02*i,z-.42]],.055);
        }
      }
      if(spirit){
        // 额心一颗风玉，颈根一圈金丝项圈，胸前垂一颗青玉。
        jewel(head,'head',0,.17,.2,.026,0x6ff6ff);
        const ring=[];
        for(let i=0;i<=8;i++){
          const a=-1.35+i/8*2.7;
          ring.push([Math.sin(a)*bx*.72,h+.2+.06*Math.cos(a)-.02*(1-Math.cos(a)),bz*.74+Math.cos(a)*bx*.6,i%8?.014:0]);
        }
        filigree(body,'belly',ring);
        jewel(body,'belly',0,h+.13,bz*.74+bx*.62,.042,0x4fe8e0);
      }
      // 蛇尾：细长、带深浅环纹，幼崽卷成一个圈，末端一束飘带般的长羽。
      tail.position.set(0,h+.06,-bz*.95);
      const curve=group(tail);
      const rings=Array.from({length:baby?7:11},(_,i)=>i%2?0x2a6f7a:0xb6e6df).flatMap(c=>[c,c,c]);
      const tailPath=baby?[[0,0,0,.06],[0,.01,-.12,.052],[0,.08,-.23,.045],[0,.21,-.26,.038],[0,.3,-.18,.032],
        [0,.27,-.07,.027],[0,.18,-.06,.022],[0,.15,-.13,.018],[0,.2,-.18,.012]]:
        spirit?[[0,0,0,.08],[0,-.06,-.26,.068],[.05,.0,-.56,.058],[.12,.24,-.76,.048],[.1,.52,-.8,.04],[0,.72,-.66,.032],[-.06,.78,-.48,.025]]:
        [[0,0,0,.075],[0,-.07,-.22,.064],[.04,-.02,-.46,.054],[.09,.16,-.62,.045],[.08,.38,-.64,.037],[.02,.52,-.52,.029],[-.03,.55,-.38,.023]];
      blade(curve,'tail',rings,tailPath,1,false,7);
      const [tx,ty,tz]=tailPath.at(-1), [px,py,pz]=tailPath.at(-2);
      const dir=V(tx-px,ty-py,tz-pz).normalize();
      // 飘羽先顺尾尖探出，再向后垂成飘带。
      const count=baby?4:spirit?9:6, long=baby?.2:spirit?.78:.5;
      for(let i=0;i<count;i++){
        const a=i/(count-1)-.5, w=(baby?.04:spirit?.07:.055)*(1-.4*Math.abs(a));
        const p1=[tx+dir.x*long*.2+a*long*.45,ty+long*.22,tz+dir.z*long*.2-long*.15];
        const p2=[tx+a*long*.85,ty+long*(.2-.2*Math.abs(a))+.05*Math.sin(i*1.9),tz-long*.55];
        const p3=[tx+a*long*.95+.06*Math.sin(i*2.7),ty-long*(.12+.3*Math.abs(a)),tz-long*.92+.06*Math.cos(i*2.1)];
        blade(curve,'tail',plume,[[tx,ty,tz,.018],[...p1,w],[...p2,w*.85],[...p3,0]],.55,false,1);
      }
      if(!baby)glow(curve,0xc8ffff,spirit?.2:.12,tx,ty+.05,tz-.05);
      // 化形：三道半透明风环绕身旋转。
      const halos=[];
      if(spirit)for(let i=0;i<3;i++){
        const tilt=group(body,0,h-.02,0);
        tilt.rotation.set([.28,-.22,.08][i],0,[.12,-.3,.42][i]);
        const spin=group(tilt), r=[.82,.94,1.06][i], pts=[];
        for(let j=0;j<=12;j++){
          const a=j/12*4.4, w=Math.sin(Math.PI*j/12);
          pts.push([r*Math.cos(a),.05*Math.sin(a*2),r*Math.sin(a),j%12?.07*Math.pow(w,.6):0]);
        }
        blade(spin,'tail',wind,pts,.2,true);
        halos.push({spin,tilt,speed:[.9,-.7,1.15][i]});
        K.fx(tilt);
      }
      finish();
      for(const {spin} of halos){
        for(const m of spin.children){
          const base=m.material, veil=base.clone();
          veil.onBeforeCompile=base.onBeforeCompile;
          veil.customProgramCacheKey=()=>base.customProgramCacheKey()+'-veil';
          veil.extensions=base.extensions;
          Object.assign(veil,{transparent:true,opacity:.55,depthWrite:false});
          m.material=veil;
        }
      }
      let step=0;
      R.update=(t,dt=0,state={})=>{
        const speed=Math.min(1,state.walkSpeed||0), k=state.sleep?.25:1;
        step+=dt*(6+speed*5);
        for(const {leg,phase,rest} of legs){
          leg.rotation.x=rest+(spirit?.08*Math.sin(t*1.6+phase):speed*.5*phase*Math.sin(step));
        }
        curve.rotation.z=k*.12*Math.sin(t*1.9);
        curve.rotation.x=k*.08*Math.cos(t*1.9);
        ears.forEach((v,i)=>{v.rotation.y=v.userData.s*k*.16*Math.sin(t*2.2+i)**5;});
        for(const {spin,speed:v} of halos)spin.rotation.y=t*v;
      };
      return R;
    }
  };
})();
