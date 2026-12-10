(function () {
  const LP=window.LingPets=window.LingPets||{};
  function build(K,stage){
  const {THREE:T, V}=K;
  const baby=stage==='baby', evolved=stage==='ascend';
  function joint(parent,x=0,y=0,z=0){
    const node=new T.Group();node.position.set(x,y,z);parent.add(node);return node;
  }
  const g=new T.Group(),body=joint(g),head=joint(body),crest=joint(head),jaw=joint(head),tail=joint(body);
  const eyes=[],blush=[],wings=[];
  // Each cross section gives the spine position and the two elliptical radii.
  // Transporting the frame along the spine keeps bent limbs and tapered tips continuous.
  function sculpt(parent,sections,color,tag,axis=[0,0,1],cap=null){
    const spine=new T.CatmullRomCurve3(sections.map(p=>V(...p.slice(0,3))),false,'catmullrom',.42);
    const profile=new T.CatmullRomCurve3(sections.map(p=>V(p[3],p[4],0)),false,'catmullrom',.42);
    const positions=[],indices=[],colors=[],rings=(sections.length-1)*6,sides=32;
    const guide=V(...axis),baseColor=new T.Color(color),tipColor=new T.Color(cap?cap[1]:color);
    for(let i=0;i<=rings;i++){
      const t=i/rings,center=spine.getPoint(t),tangent=spine.getTangent(t);
      const side=V().crossVectors(tangent,guide).normalize(),depth=V().crossVectors(side,tangent).normalize();
      const radii=profile.getPoint(t),tint=cap&&t>=cap[0]?tipColor:baseColor;
      for(let j=0;j<sides;j++){
        const a=Math.PI*2*j/sides,p=center.clone().addScaledVector(side,Math.cos(a)*Math.max(.0003,radii.x)).addScaledVector(depth,Math.sin(a)*Math.max(.0003,radii.y));
        positions.push(p.x,p.y,p.z);colors.push(tint.r,tint.g,tint.b);
        if(i){const n=i*sides+j,m=i*sides+(j+1)%sides;indices.push(n-sides,n,m,n-sides,m,m-sides);}
      }
    }
    const geo=new T.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const mesh=K.part(geo,0xffffff,{part:tag,ow:1.011,outline:tag!=='belly',mat:{vertexColors:true}});
    mesh.material.dispose();mesh.material=new T.MeshLambertMaterial({vertexColors:true,emissive:0x171315});parent.add(mesh);return mesh;
  }
  function oval(parent,xyz,radii,color,tag='head'){
    const mesh=K.part(new T.SphereGeometry(1,28,20),color,{part:tag,outline:false});
    mesh.position.set(...xyz);mesh.scale.set(...radii);parent.add(mesh);return mesh;
  }
  function line(parent,points,r,color,tag='head'){
    const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),32,r,8,false);
    const mesh=new T.Mesh(geo,K.basic(color));mesh.userData.part=tag;parent.add(mesh);
  }
  const gold=0xf4ca7d,blue=0x70a9d0,cream=0xf3dfc5,ivory=0xfffaf0,ink=0x312f35;
  function bill(parent,width,length,lower=false){
    // Transverse sections flare at the bill tip and rise into the central nasal ridge.
    const rows=lower?[[0,0,.03,.20], [.08,-.012,.73,.60],[.40,-.028,.77,.64],[.70,-.06,.96,.80],[.88,-.08,.88,.68],[1,-.078,.04,.05]]:
      [[-.11,.015,.04,.06],[0,.055,.72,.72],[.15,.048,.88,1],[.40,-.014,.77,.78],[.62,-.06,.92,.72],[.77,-.076,.95,.65],[.90,-.084,.75,.49],[.974,-.087,.39,.29],[1,-.088,.04,.04]];
    return sculpt(parent,rows.map(([z,y,w,r])=>[0,y,z*length,w*width,r*(lower?.045:.123)]),cream,'head',[0,1,0]);
  }
  function footWeb(parent,width,length){
    const outline=new T.Shape();
    outline.moveTo(0,-.52);outline.bezierCurveTo(.47,-.55,.61,-.09,.76,.26);
    outline.quadraticCurveTo(.86,.47,.97,.72);outline.quadraticCurveTo(.65,.62,.48,.64);
    outline.quadraticCurveTo(.23,.66,0,1.04);outline.quadraticCurveTo(-.22,.71,-.43,.65);
    outline.quadraticCurveTo(-.62,.60,-.98,.72);outline.quadraticCurveTo(-.83,.40,-.73,.19);
    outline.bezierCurveTo(-.60,-.17,-.46,-.53,0,-.52);
    const rim=outline.getSpacedPoints(72).slice(0,-1),positions=[],indices=[];
    const layers=[[.002,.066],[.45,.055],[.76,.040],[.96,.026],[1,.018],[.97,.009],[.68,.001],[.002,0]];
    for(let i=0;i<layers.length;i++)for(let j=0;j<rim.length;j++){
      const [radius,y]=layers[i],p=rim[j];
      positions.push(p.x*width*radius,y,p.y*length*radius);
      if(i){const n=i*rim.length+j,m=i*rim.length+(j+1)%rim.length;indices.push(n-rim.length,m,n,n-rim.length,m-rim.length,m);}
    }
    const geo=new T.BufferGeometry();geo.setIndex(indices);geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
    const mesh=K.part(geo,cream,{part:'belly',ow:1.012,mat:{side:T.DoubleSide}});
    mesh.material.dispose();mesh.material=new T.MeshLambertMaterial({color:cream,side:T.DoubleSide,emissive:0x493e31});parent.add(mesh);
  }
  if(!evolved){
    const hy=baby?.86:1.26;head.position.set(0,hy,baby?.035:0);
    const w=baby?.415:.52,bh=baby?.77:1.30;
    sculpt(body,[[0,.07,-.04,.002,.003],[0,bh*.14,-.04,w*.67,w*.64],[0,bh*.34,-.06,w,w*.88],[0,bh*.60,-.045,w*.99,w*.89],[0,bh*.83,0,w*.71,w*.71],[0,bh,0,.09,.09]],gold,'belly');
    const hw=baby?.545:.495,hh=baby?.445:.43,hd=baby?.45:.435;
    sculpt(head,[[0,-hh,0,.005,.005],[0,-hh*.79,.01,hw*.65,hd*.70],[0,-hh*.38,.015,hw*.96,hd*.92],[0,hh*.10,0,hw,hd],[0,hh*.60,-.015,hw*.81,hd*.80],[0,hh*.92,-.03,hw*.38,hd*.42],[0,hh,-.035,.007,.008]],gold,'head');
    for(const s of [-1,1]){
      const e=joint(head,s*hw*.439,hh*.255,hd*.875);e.rotation.y=s*.37;e.rotation.x=-.04;eyes.push(e);
      const sclera=oval(e,[0,0,0],[baby?.115:.122,.084,.023],0x38343a);
      oval(e,[0,0,.007],[sclera.scale.x*.956,.080,.023],0xfffdfb);
      oval(e,[s*.002,.002,.031],[.007,.008,.003],ink);
      const arm=joint(body,s*(baby?.325:.41),baby?.54:.92,.022);arm.userData.s=s;wings.push(arm);
      const limb=joint(arm);limb.scale.x=s;
      if(baby){
        sculpt(limb,[[-.055,.065,-.02,.08,.08],[.015,.00,0,.115,.118],[.075,-.12,.12,.12,.105],[.05,-.18,.23,.09,.08],[-.015,-.20,.29,.035,.038],[-.036,-.205,.31,.003,.003]],gold,'wing',[0,1,0]);
      }else{
        sculpt(limb,[[-.065,-.14,-.045,.074,.09],[.052,-.15,-.024,.148,.154],[.14,-.055,0,.168,.16],[.159,.10,.045,.155,.145],[.112,.28,.08,.125,.11],[.065,.42,.095,.092,.073],[.022,.475,.085,.043,.04],[.008,.492,.084,.002,.002]],gold,'wing');
        for(let i=0;i<3;i++){const x=.011+i*.042,y=.425-Math.abs(i-1)*.025;sculpt(limb,[[x,y,.086,.036,.035],[x-.012,y+.041,.090,.034,.033],[x-.027,y+.083,.087,.002,.002]],gold,'wing');}
      }
      const foot=joint(body,s*(baby?.20:.239),.077+(!baby&&s>0?.085:0),baby?.17:(s>0?.26:.084));foot.rotation.y=s*(baby?.34:.24);
      foot.rotation.x=baby?-.32:s>0?-.69:-.09;footWeb(foot,baby?.16:.188,baby?.23:.275);
    }
    const upper=joint(head,0,-.085,hd*.72);bill(upper,baby?.272:.303,baby?.48:.55);
    jaw.position.set(0,-.120,hd*.72);bill(jaw,baby?.263:.291,baby?.48:.55,true);
    for(const s of [-1,1]){line(upper,[[s*.064,.170,.071],[s*.071,.169,.085],[s*.075,.163,.101]],.0048,0x806848);}
    crest.position.set(-.015,hh*.95,-.035);
    [[-.105,.190,-.025],[.078,.269,-.045],[.185,.130,-.074]].forEach(([x,y,z])=>sculpt(crest,[[0,-.023,0,.021,.018],[x*.45,y*.47,z*.5,.030,.025],[x*.88,y*.90,z*.84,.034,.024],[x,y,z,.017,.014],[x*1.025,y*1.03,z,.002,.002]],0x39383a,'head'));
    tail.position.set(-.16,baby?.24:.35,-.28);const plume=joint(tail);plume.rotation.y=.83;
    sculpt(plume,[[0,0,.07,.155,.16],[.028,-.025,-.11,.16,.14],[.082,-.006,-.28,.115,.102],[.153,.070,-.44,.061,.057],[.20,.145,-.55,.002,.002]],gold,'tail',[0,1,0]);
  }else{
    head.position.set(0,1.56,.14);
    sculpt(body,[[0,.48,-.17,.03,.03],[0,.59,-.15,.28,.24],[0,.77,-.15,.39,.295],[0,1.01,-.11,.36,.28],[0,1.22,-.065,.33,.24],[0,1.35,-.025,.28,.20],[0,1.45,.045,.168,.16],[0,1.61,.12,.14,.15]],blue,'belly');
    sculpt(head,[[0,-.23,.035,.04,.05],[0,-.16,.025,.17,.17],[0,-.035,0,.266,.235],[0,.13,-.01,.285,.245],[0,.26,-.04,.207,.19],[0,.30,-.07,.08,.10]],blue,'head');
    // Four swept points wrap around the skull in depth.
    for(const s of [-1,1]){
      sculpt(crest,[[s*.116,.065,-.03,.15,.15],[s*.17,.215,-.04,.147,.12],[s*.235,.37,-.092,.096,.078],[s*.306,.56,-.15,.036,.032],[s*.334,.632,-.18,.002,.002]],blue,'head');
      sculpt(crest,[[s*.14,.005,-.05,.115,.10],[s*.236,.116,-.11,.128,.10],[s*.317,.226,-.17,.09,.075],[s*.42,.334,-.215,.041,.039],[s*.478,.406,-.25,.002,.002]],blue,'head');
      const e=joint(head,s*.132,.047,.208);e.rotation.y=s*.48;eyes.push(e);
      const mask=joint(e);mask.scale.x=s;
      function eyeShape(scale,color,z){const sh=new T.Shape();sh.moveTo(-.078,-.052);sh.quadraticCurveTo(.019,.004,.111,.094);sh.quadraticCurveTo(.10,.007,.062,-.046);sh.quadraticCurveTo(.01,-.064,-.078,-.052);const m=new T.Mesh(new T.ShapeGeometry(sh,18),K.basic(color,{side:T.DoubleSide}));m.scale.setScalar(scale);m.position.z=z;m.userData.part='head';mask.add(m);}
      eyeShape(1.05,ink,0);eyeShape(.89,ivory,.003);
      oval(mask,[.037,-.004,.008],[.024,.040,.008],0xc87956);oval(mask,[.04,-.004,.013],[.009,.030,.007],ink);
      const arm=joint(body,s*.235,1.275,-.07);arm.userData.s=s;wings.push(arm);const limb=joint(arm);limb.scale.x=s;
      sculpt(limb,[[-.09,-.03,.00,.095,.10],[.035,.004,0,.14,.13],[.19,-.015,-.015,.126,.11],[.344,.017,.008,.10,.10],[.393,.025,.074,.106,.10],[.41,-.046,.19,.093,.083],[.432,-.126,.31,.082,.080],[.47,-.194,.42,.135,.091],[.49,-.218,.46,.085,.055]],blue,'wing',[0,1,0]);
      const palm=joint(limb,.47,-.193,.397);
      for(let i=-1;i<=1;i++){const x=i*.124;sculpt(palm,[[x*.48,.019,-.05,.057,.055],[x*.70,-.006,.015,.059,.055],[x,-.053,.099,.047,.045],[x*1.18,-.116,.17-Math.abs(i)*.02,.032,.030],[x*1.23,-.145,.19-Math.abs(i)*.02,.009,.012]],blue,'wing',[0,1,0]);sculpt(palm,[[x*1.14,-.102,.15-Math.abs(i)*.02,.026,.03],[x*1.18,-.13,.175-Math.abs(i)*.02,.032,.034],[x*1.25,-.21,.20-Math.abs(i)*.02,.002,.002]],ivory,'wing',[0,0,1]);}
      const membrane=joint(palm,0,-.059,.077);membrane.rotation.x=.59;membrane.scale.set(.76,.6,.77);footWeb(membrane,.211,.16);
      const leg=joint(body,s*.22,.77,-.13);leg.scale.x=s;
      sculpt(leg,[[-.08,.07,-.02,.14,.13],[.03,-.015,0,.184,.175],[.14,-.145,.078,.175,.162],[.21,-.255,.14,.128,.137],[.216,-.33,.096,.107,.116],[.224,-.44,-.01,.097,.100],[.253,-.53,-.115,.103,.101],[.274,-.61,-.095,.108,.107],[.30,-.67,-.012,.137,.11]],blue,'belly');
      const foot=joint(leg,.30,-.694,-.022);foot.rotation.y=.20;
      footWeb(foot,.189,.35);
      for(let i=-1;i<=1;i++){const x=i*.15,z=.32-Math.abs(i)*.087;
        sculpt(foot,[[x*.36,.046,-.06,.069,.055],[x*.58,.052,.04,.068,.058],[x*.84,.033,z*.58,.048,.042],[x,.026,z,.032,.034]],blue,'belly',[0,1,0]);
        sculpt(foot,[[x,.022,z-.025,.026,.031],[x*1.02,.026,z+.012,.033,.031],[x*1.08,-.018,z+.091,.002,.002]],ivory,'belly',[0,1,0]);}
    }
    oval(head,[0,.15,.239],[.042,.044,.026],0xaa4b34);oval(head,[0,.152,.25],[.032,.034,.022],0xeb7856);oval(head,[-.012,.165,.266],[.009,.009,.004],ivory);
    const upper=joint(head,0,-.075,.157);
    sculpt(upper,[[0,.014,-.055,.09,.045],[0,.030,.025,.166,.079],[0,.038,.12,.139,.074],[0,.015,.25,.109,.055],[0,-.005,.38,.077,.045],[0,-.025,.455,.027,.027],[0,-.041,.468,.002,.004]],cream,'head',[0,1,0]);
    for(const s of [-1,1])oval(upper,[s*.052,.101,.116],[.007,.005,.021],0x796149);
    jaw.position.set(0,-.124,.142);
    const lower=joint(jaw);lower.rotation.x=.40;
    sculpt(lower,[[0,0,.00,.12,.035],[0,-.01,.07,.148,.046],[0,-.012,.19,.121,.043],[0,-.018,.31,.083,.037],[0,-.021,.39,.047,.028],[0,-.018,.413,.002,.003]],cream,'head',[0,1,0]);
    oval(lower,[0,.020,.185],[.113,.018,.193],0x9e6875);
    tail.position.set(.12,.70,-.30);const plume=joint(tail);plume.rotation.y=-.57;
    sculpt(plume,[[0,-.016,.10,.22,.21],[.025,-.038,-.095,.22,.184],[.097,.004,-.33,.178,.155],[.185,.097,-.57,.14,.125],[.27,.24,-.78,.106,.096],[.355,.43,-.97,.071,.061],[.40,.63,-1.09,.035,.03],[.419,.745,-1.134,.003,.003]],blue,'tail',[0,1,0]);
  }
  const mouth=joint(jaw,0,-.036,evolved?.41:.54),top=joint(head,0,evolved?.65:.65,0),hand=joint(wings[1],evolved?.46:.09,evolved?-.19:.1,.32);
  return {g,body,head,eyes,blush,jaw,mouth,top,crest,wings,tail,hand,centerY:evolved?1:baby?.62:.80,headDown:.15,footprint:evolved?1.19:.90,bouncy:baby?1.09:.9};
  }
  LP.psyduck={label:'可达鸭',name:'可达鸭',element:'水',voice:{pitch:620,type:'triangle'},egg:{shell:0xf8d373,spot:0xc9a76b,glow:0xffe6aa},
  hatchLine:'可达？……可达！原来你就是主人呀！',
  lines:{head:['可达……脑瓜里又有灵光了','主人，轻一点鸭'],belly:['可达！好痒！','肚子圆圆，不许笑鸭'],wing:['我在认真想刚才那球'],tail:['尾巴可不是球拍'],pet:['可达～好多了','再摸摸就不头痛了'],eat:['可达！还想再来一颗'],catch:['可达？接住了！','念力接球……哎呀！']},
  stageNotes:{baby:'幼年可达鸭：大头短身、宽大的扁嘴、小翅膀垂着，蹼足向前坐稳。',adult:'成年可达鸭：站起的梨形身子、三根黑毛、圆眼大嘴，两只手抱住脑袋发呆。',ascend:'哥达鸭形态：蓝色修长身躯、尖形头冠、红色额宝石，展开带蹼的利爪，长尾向后伸展。'},build};
})();
