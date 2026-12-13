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
      const {R,baby,spirit,group,blade,scalePlate,hull,orb,gaze,eye,wing,tuft,wisp,filigree,jewel,glow,finish}=K.sculpt(stage,true);
      const {head,body,jaw,tail}=R;
      const gold=[0x8c3918,0xc97927,0xedc466,0xffe6a3], ivory=[0xd87531,0xffdd8f,0xfff9d6];
      const red=[0x3e1026,0x6a1723,0xae3020,0xfc8e4a], horns=spirit?[0x552481,0xaf70ff,0xffebad]:ivory;
      R.g.userData.modelId='dragon';
      R.hover=true;
      R.lift=baby?.085:.19;
      R.g.scale.setScalar(baby?1.12:spirit?.87:.924);
      const height=baby?.782:spirit?1.521:1.324, x=baby?-.18:-.31;
      head.position.set(x,height,.454);
      head.scale.setScalar(baby?1.052:.861);
      R.hand.position.set(x-.26,height-.48,.45);
      R.mouth.position.set(0,-.224,.608);
      R.top.position.set(0,baby?.502:.857,0);
      hull(head,'head',gold,[[-.279,0,0,.244],[-.219,.229,.378,.186],[-.144,.251,.421,.177],
        [-.063,.311,.338,.064],[.063,.32,.322,0],[.237,.219,.209,-.033],[.291,0,0,-.088]],18,2);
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
        const horn=group(head,s*.17,.171,.029);
        horn.scale.setScalar(baby?.635:1.174);
        blade(horn,'head',horns,[[0,0,0,.079],[s*.074,.179,-.129,.052],[s*.171,.332,-.334,.039],[s*.169,.452,-.436,.026],[s*.113,.571,-.492,0]],.92);
        for(const [a,y,z,d] of [[.073,.182,-.159,-.071],[.17,.308,-.314,.202]])
          blade(horn,'head',horns,[[s*a,y,z,.041],[s*(a+d*.71),y+.108,z-.019,.026],[s*(a+d),y+.229,z+.018,0]],.93);
        filigree(horn,'head',[[0,0,.069,0],[s*.056,.158,-.054,.013],[s*.166,.315,-.276,.009],[s*.207,.498,-.458,0]]);
        for(let i=0;i<10;i++){
          const a=1.521-i*.22,u=Math.cos(a),v=Math.sin(a);
          const length=(baby?.491:.916)+.192*Math.sin(i*5);
          const w=.074*Math.cos(i*17);
          const path=[[s*.119*u,.083*v,-.014],[s*.451*u,.389*v+w+.042,-.13],
            [s*(.281*u+w),.41*v-w+.064,-.531],[s*(.463*u+.047*Math.sin(i*3)),.247*v+.098*Math.cos(i*4),-length]];
          wisp(head,'head',red,path,.103,.773);
          wisp(head,'head',i%3?red:gold,path.map(([x,y,z],j)=>
            [x+s*.021*j,y-.031*j+w,z+.053*j]),.042);
          wisp(head,'head',red,[[s*.108*u,.089*v,.099],[s*.391*u,.31*v,.137],
            [s*.286*u,.356*v+w,-.209],[s*(.477*u+w),.269*v+w,-.414]],.071);
        }
        const w=group(head,s*.152,-.146,.529);
        whiskers.push(w);
        w.scale.setScalar(baby?.548:1);
        filigree(w,'head',[[0,0,0,.017],[s*.217,-.079,.081,.013],[s*.424,-.032,.053,.011],[s*.637,.104,-.095,.009],
          [s*.813,.146,-.259,.008],[s*.939,.078,-.462,.005],[s*.924,-.032,-.598,0]]);
      }
      for(let i=-1;i<=1;i++)blade(jaw,'head',red,[[i*.041,-.087,.14,.037],[i*.075,-.177,.137,.049],
        [i*.081,-.323+Math.abs(i)*.08,.256,0]],.64,false,0);
      jewel(head,'head',0,.151,.236,.053,spirit?0xa766fd:0xff361b);
      // 脊线的法向随弯道转动，鳞片和背鳍沿同一条曲线排布。
      const path=[[x,height,.455,.163],[x-.132,height*.707,.249,.161],[-.49,.394,.021,.183],
        [-.21,.239,-.031,.177],[.222,.316,.012,.163],[.505,baby?.363:.624,-.229,.16],
        [.463,baby?.34:.953,-.582,.132],[.687,1.129,-.863,.122],[.994,1.073,-.912,.098],[1.134,.768,-.794,.073],[1.068,.469,-.563,.046]];
      if(baby)path.splice(6,5,[.576,.582,-.463,.093],[.511,.776,-.56,.036]);
      blade(body,'belly',[0xeca748,0xe18428,0xffb835],path,1,false,0);
      const spline=new K.THREE.CatmullRomCurve3(path.map(([a,b,c])=>K.V(a,b,c)),false,'catmullrom');
      const steps=baby?27:38,frames=spline.computeFrenetFrames(steps,false);
      const step=spline.getLength()/steps;
      const scales=[[0x833010,0xd66c1c,0xf7a02b,0xffd77d],[0xad4310,0xe68c2c,0xffb835,0xffefad]];
      const pearl=[0x9f4f28,0xffba57,0xffebaa,0xfff0bc];
      for(let i=2;i<steps;i++){
        const p=spline.getPointAt(i/steps);
        const row=spline.getUtoTmapping(i/steps)*(path.length-1), a=Math.floor(row);
        const r=path[a][3]+(path[a+1][3]-path[a][3])*(row-a);
        const dir=frames.tangents[i],up=frames.normals[i],side=frames.binormals[i];
        for(let j=0;j<10;j++){
          const q=(j+(i%2)*.5)*Math.PI/5;
          const radial=up.clone().multiplyScalar(Math.cos(q)).addScaledVector(side,Math.sin(q));
          const belly=radial.z*.79-radial.y*.61>.64;
          scalePlate(body,belly?pearl:scales[(i+j)%2],p,dir,radial,r,step);
        }
        if(i%3===0){
          const n=K.V(0,1,-.28).addScaledVector(dir,-dir.dot(K.V(0,1,-.28))).normalize();
          const pt=(d,f)=>p.clone().addScaledVector(n,r*f).addScaledVector(dir,r*d).toArray();
          blade(body,'belly',red,[[...pt(0,.719),.064],[...pt(.19,1.156),.083],[...pt(.877,1.97),0]],.64);
        }
      }
      tail.position.set(...path.at(-1).slice(0,3));
      for(let i=-4;i<=4;i++){
        const d=i*.039;
        const path=baby?[[0,-.071,.015],[d+.026,.089,.039],[d*2-.094,.218,.042],[d+.03,.336+.089*Math.cos(i),.071]]:
          [[.029,.073,-.044],[d-.128,-.253,.079],[d*1.21-.294,-.186,.218],[d-.547,-.321+.091*Math.sin(i*4),.258+d]];
        wisp(tail,'tail',i%4?red:gold,path,.063);
      }
      for(const s of [-1,1])for(const front of [true,false]){
        if(baby&&!front)continue;
        const arm=front?wing(body,s,x-(baby?.079:.118)+s*.088,height*.612,.182):group(body,.46+s*.095,baby?.341:.577,-.268);
        claws.push(arm);
        arm.scale.setScalar(baby?.62:1);
        blade(arm,'wing',gold,[[0,0,0,.109],[s*.162,-.034,-.062,.096],[s*.219,-.089,-.038,.082],[s*.287,-.193,.149,.062],[s*.257,-.251,.26,.075]],.94);
        orb(arm,'wing',gold,s*.213,-.087,-.037,.089,.092,.097,2,10);
        orb(arm,'wing',gold,s*.263,-.231,.246,.089,.065,.082,2,10);
        for(let i=-1;i<=1;i++){
          blade(arm,'wing',gold,[[s*.258,-.22,.216,.042],[s*.267+i*.056,-.236,.312,.034],[s*.252+i*.076,-.26,.332,.019]]);
          blade(arm,'wing',ivory,[[s*.252+i*.076,-.246,.329,.024],[s*.248+i*.083,-.279,.353,.016],[s*.24+i*.091,-.32,.339,0]]);
        }
        tuft(arm,'wing',red,[s*.154,0,-.052],[s*.286,.012,-.157],[s*.386,.127,-.318],.071);
      }
      if(spirit){
        orb(body,'belly',[0x5627ca,0xc491ff,0xfff5ec],x,height*.61-.313,.573,.136,.136,.136,8,24);
        glow(body,0xe29fff,.338,x,height*.61-.313,.676);
        for(const s of [-1,1])blade(body,'belly',[0x9762ff,0xfffcee],[[x+s*.083,.66,.58,0],[x+s*.214,.76,.53,.013],[x+s*.17,.68,.53,.009],[x+s*.346,.76,.444,0]],.95,true);
      }
      // 脊线、腹甲与鳞片在同一个网格。相位系数只生成一次，逐帧位移留给显卡。
      finish();
      const skin=body.children.find(o=>o.isMesh&&o.userData.part==='belly');
      const pos=skin.geometry.attributes.position;
      const wave=new Float32Array(2*pos.count);
      for(let i=0;i<pos.count;i++){
        const depth=Math.max(0,Math.min(1,(.27-pos.getZ(i))*.78));
        wave[2*i]=.082*depth*Math.cos(depth*4);
        wave[2*i+1]=-.082*depth*Math.sin(depth*4);
      }
      skin.geometry.setAttribute('spineWave',new K.THREE.BufferAttribute(wave,2));
      skin.geometry.computeBoundingSphere();
      skin.geometry.boundingSphere.radius+=.082;
      const base=skin.material,phaseVector=new K.THREE.Vector2();
      skin.material=base.clone();
      skin.material.customProgramCacheKey=()=>base.customProgramCacheKey()+'-spine';
      skin.material.onBeforeCompile=shader=>{
        base.onBeforeCompile(shader);
        shader.uniforms.spinePhase={value:phaseVector};
        shader.vertexShader='attribute vec2 spineWave; uniform vec2 spinePhase;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\n transformed.y+=dot(spineWave,spinePhase);');
      };
      R.update=(t,dt,state={})=>{
        const k=state.sleep?.2:1;
        whiskers.forEach((v,i)=>{v.rotation.x=k*.25*Math.sin(t*2.85+i);});
        claws.forEach((v,i)=>{v.rotation.x=k*.128*Math.sin(t*2.31+i);});
        const phase=t*2.36;
        phaseVector.set(k*Math.sin(phase),k*Math.cos(phase));
        const end=path.at(-1),depth=Math.min(1,(.27-end[2])*.78);
        tail.position.y=end[1]+.082*depth*k*Math.sin(phase-4*depth);
        tail.rotation.z=k*.271*Math.sin(t*2.36);
      };
      return R;
    }
  };
})();
