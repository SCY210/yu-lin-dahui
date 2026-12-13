(function () {
  const LP = window.LingPets = window.LingPets || {};
  LP.dragon = {
    label: '金霆灵龙', name: '小霆', element: '雷', tier: 'rare',
    voice: { pitch: 780, type: 'triangle' },
    egg: { shell: 0xf5be45, spot: 0x8a5cff, glow: 0xd9c9ff },
    hatchLine: '嗷呜～咔嚓！小龙破壳，自带雷声！',
    lines: {
      head: ['嗷呜～', '摸龙角会被电一下哦', '今晚打几局？本龙罩你', '别揉乱我的龙须'],
      belly: ['哈哈鳞片好痒', '龙肚皮可是金的！', '咕噜…别戳，会打雷'],
      wing: ['龙爪出击！', '看我的雷霆爪！', '握拍姿势标准吧'],
      tail: ['龙尾一甩，雷声隆隆！', '别拽尾巴，会冒火花', '转一圈给你看～'],
      pet: ['呼噜…好舒服', '摸得鳞片都亮了', '再摸摸，给你放个小闪电'],
      eat: ['好吃！嗷呜～', '嗝～冒了个火星', '灵果配雷电，绝了'],
      catch: ['接住啦！雷霆接杀！', '龙爪稳稳的！', '这球带电的吧！'],
      miss: ['够不着…龙也会失手', '球太快，被闪了一下', '飞太远啦'],
      win: ['龙颜大悦！', '连胜继续，雷霆万钧！', '今天谁都打不过你'],
      night: ['呼…Zzz…（噼啪）']
    },
    stageNotes: {
      baby: '小金龙盘起尾巴，琥珀眼，短鹿角，火红的尾焰。',
      adult: '金鳞随龙脊起伏，赤鬃向后扬起，长须掠过四爪。',
      ascend: '紫角雷龙腾空，龙珠在爪间流转，电弧映亮金鳞。'
    },
    build(K, stage) {
      const {R,baby,spirit,group,blade,hull,orb,gaze,eye,wing,tuft,filigree,jewel,glow,finish}=K.sculpt(stage);
      const {head,body,jaw,tail}=R;
      const gold=[0x903713,0xff9632,0xffd966,0xfff0a3], ivory=[0xd87531,0xffdd8f,0xfff9d6];
      const red=[0x661532,0xc0251c,0xfe6622,0xffd449], horns=spirit?[0x552481,0xaf70ff,0xffebad]:ivory;
      R.g.userData.modelId='dragon';
      R.hover=true;
      R.lift=baby?.085:.19;
      R.g.scale.setScalar(baby?1.12:spirit?.87:.924);
      const height=baby?.782:spirit?1.521:1.324, x=baby?-.18:-.31;
      head.position.set(x,height,.454);
      head.scale.setScalar(baby?1.136:1);
      R.hand.position.set(x-.26,height-.48,.45);
      R.mouth.position.set(0,-.224,.608);
      R.top.position.set(0,baby?.502:.857,0);
      hull(head,'head',gold,[[-.279,0,0,.244],[-.219,.229,.378,.186],[-.144,.251,.421,.177],
        [-.063,.311,.338,.064],[.063,.32,.322,0],[.237,.219,.209,-.033],[.291,0,0,-.088]],18);
      jaw.position.set(0,-.225,.222);
      blade(jaw,'head',ivory,[[0,0,-.072,.152],[0,-.041,.196,.181],[0,-.018,.341,.13],[0,-.004,.377,0]],.313);
      orb(head,'head',ivory,0,-.118,.497,.176,.094,.132);
      const whiskers=[],claws=[];
      for(const s of [-1,1]){
        if(baby)gaze(s,.174,.022,.287,.084,0xffad25,.619,.13,1.102);
        else eye(s,.181,.018,.309,.948,0xffad24,.583);
        const cut=(colors,path,depth=.68,mode=0)=>blade(head,'head',colors,
          path.map(([a,...p])=>[s*a,...p]),depth,false,mode);
        cut(red,[[.055,.071,.332,0],[.149,.139,.267,.042],[.304,.178,.124,.033],[.428,.295,-.128,0]]);
        cut([0x652020,0xa44b24],[[.046,-.093,.611,0],[.095,-.074,.588,.019],[.143,-.06,.544,0]]);
        cut([0x651e28],[[0,-.212,.589,.006],[.163,-.193,.492,.014],[.222,-.167,.322,.014],[.238,-.137,.267,0]]);
        if(!baby)cut(ivory,[[.149,-.166,.504,.032],[.158,-.223,.512,.028],[.147,-.296,.52,0]]);
        const horn=group(head,s*.172,.172,-.081);
        horn.scale.setScalar(baby?.481:1);
        blade(horn,'head',horns,[[0,0,0,.079],[s*.036,.179,-.08,.054],[s*.183,.366,-.224,.037],[s*.214,.656,-.36,0]],.92);
        for(const [a,y,z,d] of [[.06,.226,-.11,-.071],[.171,.358,-.226,.202]])
          blade(horn,'head',horns,[[s*a,y,z,.041],[s*(a+d*.71),y+.108,z-.019,.026],[s*(a+d),y+.229,z+.018,0]],.93);
        for(let i=0;i<8;i++){
          const a=1.48-i*.318, u=Math.cos(a), v=Math.sin(a), r=(baby?.31:.517)+.038*Math.sin(i*4);
          cut(red,[[.122*u,.121*v,.088,.068],[.259*u,.256*v,-.008,.109],
            [r*.841*u,r*.836*v+.027,-.179,.093],[r*u,r*v+.078,-.462,0]]);
          tuft(head,'head',gold,[s*.167*u,.163*v,.102],[s*.294*u,.306*v,.064],[s*r*u,r*v,-.187],.046);
        }
        const w=group(head,s*.152,-.146,.529);
        whiskers.push(w);
        w.scale.setScalar(baby?.548:1);
        filigree(w,'head',[[0,0,0,.017],[s*.319,-.084,.055,.014],[s*.626,.094,-.095,.012],[s*.837,.186,-.332,.009],[s*.91,.091,-.523,0]]);
      }
      for(let i=-1;i<=1;i++)blade(jaw,'head',red,[[i*.041,-.087,.14,.037],[i*.075,-.177,.137,.049],
        [i*.081,-.323+Math.abs(i)*.08,.256,0]],.64,false,0);
      jewel(head,'head',0,.151,.236,.053,spirit?0xa766fd:0xff361b);
      // 脊线的法向随弯道转动，鳞片和背鳍沿同一条曲线排布。
      const path=[[x,height,.455,.163],[x-.132,height*.707,.249,.161],[-.49,.394,.021,.183],
        [-.21,.239,-.031,.177],[.222,.316,.012,.163],[.505,baby?.363:.624,-.229,.16],
        [.463,baby?.34:.953,-.582,.132],[.324,1.173,-.881,.125],[.463,1.299,-1.046,.106],[.822,1.212,-1.107,.078],[1.096,spirit?1.604:1.381,-1.043,.044]];
      if(baby)path.splice(6,5,[.576,.582,-.463,.093],[.511,.776,-.56,.036]);
      blade(body,'belly',[0xeca748,0xe18428,0xffb835],path,1,false,0);
      const spline=new K.THREE.CatmullRomCurve3(path.map(([a,b,c])=>K.V(a,b,c)),false,'catmullrom');
      const steps=(path.length-1)*5,frames=spline.computeFrenetFrames(steps,false);
      for(let i=2;i<steps;i++){
        const p=spline.getPoint(i/steps), a=Math.floor(i/5);
        const r=path[a][3]+(path[a+1][3]-path[a][3])*(i%5)/5;
        const dir=frames.tangents[i],up=frames.normals[i],side=frames.binormals[i];
        for(let j=0;j<10;j++){
          const q=(j+(i%2)*.5)*Math.PI/5;
          const radial=up.clone().multiplyScalar(Math.cos(q)).addScaledVector(side,Math.sin(q));
          const pt=(d,f)=>p.clone().addScaledVector(radial,r*f).addScaledVector(dir,r*d).toArray();
          tuft(body,'belly',j%3?[0xb4511b,0xe68c2c,0xffcf61]:[0xbc6224,0xf5ab39,0xffe6a1],pt(-.58,.878),pt(0,1.012),pt(.521,.976),r*.323,2);
        }
        if(i%3===0){
          const n=K.V(0,1,-.28).addScaledVector(dir,-dir.dot(K.V(0,1,-.28))).normalize();
          const pt=(d,f)=>p.clone().addScaledVector(n,r*f).addScaledVector(dir,r*d).toArray();
          blade(body,'belly',red,[[...pt(0,.719),.064],[...pt(.19,1.156),.083],[...pt(.877,1.97),0]],.64);
        }
      }
      tail.position.set(...path.at(-1).slice(0,3));
      for(let i=-2;i<=2;i++)blade(tail,'tail',red,[[0,0,0,.045],[i*.04-.035,.105,.021+i*.038,.088],
        [i*.085-.075,.221,.042+i*.082,.075],[i*.099,.436-.069*Math.abs(i),.01+i*.113,0]],1.07,false,0);
      for(const s of [-1,1])for(const front of [true,false]){
        if(baby&&!front)continue;
        const arm=front?wing(body,s,x+s*.096,height*.612,.158):group(body,.46+s*.095,baby?.341:.577,-.268);
        claws.push(arm);
        arm.scale.setScalar(baby?.62:1);
        blade(arm,'wing',gold,[[0,0,0,.109],[s*.224,-.062,-.084,.08],[s*.283,-.219,.166,.064],[s*.257,-.251,.26,.081]],.94);
        for(let i=-1;i<=1;i++)blade(arm,'wing',ivory,[[s*.258,-.22,.216,.042],[s*.267+i*.062,-.236,.312,.034],[s*.244+i*.092,-.302,.344,0]]);
        tuft(arm,'wing',red,[s*.154,0,-.052],[s*.286,.012,-.157],[s*.386,.127,-.318],.071);
      }
      if(spirit){
        orb(body,'belly',[0x6c2de6,0xda9aff,0xfffaeb],x,height*.61-.313,.573,.136,.136,.136,3);
        glow(body,0xe29fff,.338,x,height*.61-.313,.676);
        for(const s of [-1,1])blade(body,'belly',[0x9762ff,0xfffcee],[[x+s*.083,.66,.58,0],[x+s*.214,.76,.53,.013],[x+s*.17,.68,.53,.009],[x+s*.346,.76,.444,0]],.95,true);
      }
      // 龙脊与鳞片使用同一批顶点，按离头部的距离给每一段分配不同相位。
      finish();
      const skin=body.children.find(o=>o.isMesh&&o.userData.part==='belly');
      const pos=skin.geometry.attributes.position,rest=pos.array.slice();
      const waveX=new Float32Array(pos.count),waveY=new Float32Array(pos.count);
      for(let i=0;i<pos.count;i++){
        const depth=Math.max(0,Math.min(1,(.27-pos.getZ(i))*.78));
        waveX[i]=.082*depth*Math.cos(depth*4);
        waveY[i]=.082*depth*Math.sin(depth*4);
      }
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        whiskers.forEach((v,i)=>{v.rotation.x=k*.25*Math.sin(t*2.85+i);});
        claws.forEach((v,i)=>{v.rotation.x=k*.128*Math.sin(t*2.31+i);});
        const phase=t*2.36,sin=k*Math.sin(phase),cos=k*Math.cos(phase);
        for(let i=0;i<pos.count;i++)pos.setY(i,rest[i*3+1]+waveX[i]*sin-waveY[i]*cos);
        const end=path.at(-1),depth=Math.min(1,(.27-end[2])*.78);
        tail.position.y=end[1]+.082*depth*k*Math.sin(phase-4*depth);
        pos.needsUpdate=true;
        tail.rotation.z=k*.271*Math.sin(t*2.36);
      };
      return R;
    }
  };
})();
