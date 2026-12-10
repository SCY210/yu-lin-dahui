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
  const skin=baby?0xffd9cd:evolved?0xffddcf:0xffced7, brown=0x705944,ink=0x312a31;
  const w=baby?.58:evolved?.66:.69,h=baby?.56:evolved?.91:.74,d=baby?.43:evolved?.49:.49;
  head.position.y=h+.075;
  sculpt(head,[[0,-h+(baby?.012:evolved?.11:.055),0,.001,.001],[0,-h*.91+(baby?.012:evolved?.085:.045),0,w*.53,d*.58],[0,-h*.65,0,w*.87,d*.88],[0,-h*.20,0,w,d],[0,h*.28,0,w*.91,d*.90],[0,h*.72,-.012,w*.67,d*.68],[0,h*.94,-.02,w*.32,d*.39],[0,h,-.025,.001,.001]],skin,'belly');
  for(const s of [-1,1]){
    const ear=joint(head,s*w*.61,h*.51,-.04);ear.scale.x=s;
    if(baby)sculpt(ear,[[ -.10,-.04,0,.10,.08],[.015,.01,0,.245,.155],[.17,.03,-.01,.20,.14],[.33,.03,-.03,.095,.075],[.40,.035,-.04,.004,.003]],brown,'head');
    else{
      const ex=evolved?.62:.44,ey=evolved?.52:.53;
      sculpt(ear,[[-.12,-.14,0,.16,.13],[0,0,0,.23,.16],[ex*.44,ey*.45,-.03,.202,.125],[ex*.75,ey*.78,-.07,.113,.075],[ex,ey,-.10,.004,.003]],skin,'head',[0,0,1],[.717,brown]);
    }
    const leg=joint(body,s*w*(baby?.62:.53),0,.06);leg.rotation.z=-s*(baby?.19:.12);
    sculpt(leg,[[0,.012,.09,.014,.025],[0,.055,.07,w*.23,d*.34],[0,h*.24,.015,w*.34,d*.48],[-s*.03,h*.48,-.01,w*.35,d*.48],[-s*.07,h*.67,-.01,.08,.08]],skin,'belly');
    if(!baby)for(let i=0;i<(evolved?2:1);i++)oval(leg,[(i-(evolved?.5:0))*.068,.069,.18],[evolved?.05:.078,.039,.036],0xfffaf5,'belly');
    const arm=joint(head,s*w*.73,baby?-.13:evolved?-.05:-.075,.07);arm.userData.s=s;wings.push(arm);
    const sleeve=joint(arm);sleeve.scale.x=s;
    if(baby)sculpt(sleeve,[[.025,-.105,0,.095,.10],[.055,-.04,.12,.125,.11],[.012,.025,.22,.11,.08],[-.07,.09,.30,.055,.045],[-.097,.108,.32,.001,.001]],skin,'wing',[0,1,0]);
    else{
      const lift=s<0?.42:.27,reach=evolved?.45:.38;
      sculpt(sleeve,[[-.10,-.095,-.03,.145,.145],[.01,-.02,.015,.166,.162],[reach*.48,lift*.48,.10,.152,.137],[reach*.84,lift*.86,.14,.12,.098],[reach,lift,.145,.062,.060],[reach+.032,lift+.018,.14,.003,.003]],skin,'wing');
      for(let i=0;i<3;i++){const x=reach-.052+(i-1)*.055,y=lift-.03-(i-1)*.028;sculpt(sleeve,[[x,y,.15,.043,.05],[x+.035,y+.047,.16,.04,.043],[x+.065,y+.105,.165,.001,.001]],evolved?skin:0xfffaf2,'wing');}
    }
    if(!baby){
      const wing=joint(body,s*.36,h+.05,-.32);wing.scale.x=s;wing.rotation.y=s*.12;
      const span=evolved?.76:.38;
      for(let i=0;i<3;i++){const ex=span*(1+i*.083),ey=evolved?(.62-i*.285):(.29-i*.15);
        sculpt(wing,[[-.10,-.18,.01,.095,.09],[.09,-.02,0,.21,.08],[ex*.55,ey*.48,-.065,.125,.059],[ex*.86,ey*.84,-.13,.061,.033],[ex,ey,-.16,.002,.001]],evolved?0xd4a0af:0xe9aebe,'wing');}
    }
  }
  // The forelock rolls forward from the crown and folds back underneath itself.
  crest.position.set(-.018,h*.77,.212);
  const curl=joint(crest);curl.rotation.x=-.30;curl.scale.setScalar(baby?.77:evolved?.94:1.04);
  const cr=.225,cy=.038,cz=.042;
  const lock=oval(curl,[0,cy,cz],[cr,.210,.206],skin);
  const vertices=lock.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){const z=vertices.getZ(i);if(z<0){vertices.setZ(i,z*1.72);vertices.setY(i,vertices.getY(i)+z*.22);}}
  lock.geometry.computeVertexNormals();
  lock.material.dispose();lock.material=new T.MeshLambertMaterial({color:skin,emissive:0x171315});
  // Follow the convex surface so the spiral stays attached in profile.
  const groove=[];
  for(let i=0;i<=58;i++){
    const t=i/58,angle=2.96+t*6.37,r=.203*(1-.81*t);
    const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
    groove.push([x,cy+y,cz+.206*Math.sqrt(Math.max(0,1-(x/cr)**2-(y/.210)**2))+.0025]);
  }
  line(curl,groove,baby?.0060:.0067,0x775455);
  const faceY=baby?.10:evolved?.27:.22;
  function faceZ(x,y){const ry=y/h;const rw=w*(1-.18*Math.max(0,ry));return d*(1-.18*Math.max(0,ry))*Math.sqrt(Math.max(.04,1-(x/rw)**2-.48*ry**2));}
  for(const s of [-1,1]){
    const x=s*(baby?.13:evolved?.115:.151),eye=joint(head,x,faceY,faceZ(x,faceY)+.003);eyes.push(eye);
    oval(eye,[0,0,0],[.025,baby?.061:evolved?.052:.071,.014],0x292a30);
    oval(eye,[0,-.027,.010],[.015,.021,.006],baby?0x96764e:0x658996);
    oval(eye,[-.004,.025,.014],[.010,.018,.006],0xffffff);
    if(!baby){const u=Math.abs(x)+.065;line(head,[[s*u,faceY+.08,faceZ(u,faceY+.08)],[s*(u+.034),faceY+.027,faceZ(u+.034,faceY+.027)],[s*(u+.032),faceY-.024,faceZ(u+.032,faceY-.024)],[s*u,faceY-.066,faceZ(u,faceY-.066)]],.006,ink);}
    if(!evolved){const cx=s*(baby?.232:.292),cy=faceY-.105;const cheek=oval(head,[cx,cy,faceZ(cx,cy)+.005],[.069,.023,.013],baby?0xf59177:0xf3aec3);cheek.rotation.y=s*.35;cheek.material.transparent=true;cheek.material.opacity=.86;blush.push(cheek);}
  }
  const my=faceY-(baby?.12:.144);jaw.position.set(0,my,faceZ(0,my)+.005);
  if(baby)line(jaw,[[-.086,.014,0],[-.04,-.002,.003],[0,-.015,.006],[.041,-.007,.003],[.083,.014,0]],.006,ink);
  else{
    const shape=new T.Shape(),height=evolved?.045:.162;shape.moveTo(-.103,.015);shape.quadraticCurveTo(.006,-.008,.105,.019);shape.bezierCurveTo(.078,-height,.003,-height*1.25,-.058,-height*.77);shape.quadraticCurveTo(-.094,-height*.44,-.103,.015);
    const smile=new T.Mesh(new T.ShapeGeometry(shape,24),K.basic(0x684858));jaw.add(smile);smile.userData.part='head';
    oval(jaw,[0,-height*.66,.003],[.054,height*.24,.004],0xe9a4b8);
    if(!evolved)sculpt(jaw,[[.061,-.036,.009,.002,.002],[.062,-.017,.009,.014,.009],[.060,.003,.009,.019,.009]],0xfffaf0,'head');
  }
  tail.position.set(.30,h*.41,-d*.66);
  const ts=baby?.49:evolved?1.06:.86;const coil=joint(tail);coil.scale.setScalar(ts);coil.rotation.y=-.63;
  sculpt(coil,[[0,0,.09,.16,.16],[.03,-.02,-.16,.21,.18],[.075,.055,-.34,.235,.19],[.105,.22,-.46,.21,.18],[.11,.40,-.435,.17,.16],[.10,.49,-.32,.128,.125],[.075,.45,-.21,.087,.082],[.06,.37,-.20,.045,.045],[.05,.34,-.24,.004,.005]],skin,'tail',[1,0,0]);
  const mouth=joint(jaw,0,-.035,.05),top=joint(head,0,h+.25,0),hand=joint(wings[1],baby?.04:.35,.16,.22);
  return {g,body,head,eyes,blush,jaw,mouth,top,crest,wings,tail,hand,centerY:h,headDown:.16,footprint:w*1.55,bouncy:baby?1.15:.94};
  }
  LP.fairy={label:'皮皮',name:'皮皮',element:'风',voice:{pitch:2000,type:'sine'},egg:{shell:0xffc7d8,spot:0xb9849a,glow:0xffdfec},
    hatchLine:'皮～皮！月亮把我送到你身边啦！',
    lines:{head:['皮皮～','卷卷毛要轻轻摸哦'],belly:['软乎乎，暖乎乎！','嘻～好痒呀'],wing:['小翅膀也想飞到月亮上'],tail:['尾巴卷卷，机缘满满'],pet:['皮～最喜欢你啦','今晚一起看月亮吧'],eat:['啊呜～甜甜的月亮味'],catch:['皮皮接住啦！','这一球送到月亮上！']},
    stageNotes:{baby:'皮宝宝形态：星形小身子、宽大的褐色耳朵、短手短脚，没有翅膀。',adult:'皮皮形态：粉色圆肚子、尖尖的褐色耳端、额前卷毛、小翅膀和卷尾巴。',ascend:'皮可西形态：身形长高、耳朵向两侧伸长，展开三尖翅膀，四肢和卷尾更舒展。'},build};
})();
