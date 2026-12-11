/* 流火夜的谱尼原模型经减面、补色、蒙皮后适配；署名和来源见 models/puni-source.json。 */
(function () {
  'use strict';
  const LP=window.LingPets=window.LingPets||{},base=typeof document!=='undefined'&&document.currentScript?new URL('../',document.currentScript.src).href:'/lingchong/';
  let asset,pending;
  async function prepare(K) {
    if(asset)return;
    if(!pending)pending=(async()=>{await window.LingPetGLB.loaders(K);const loader=new K.THREE.GLTFLoader();asset=(await new Promise((ok,no)=>loader.load(base+'models/puni.glb?v=20261211puni4',ok,undefined,no))).scene;})().finally(()=>{pending=null});
    await pending;
  }
  // 同一原件的三种生长轮廓：幼芽、展翼、圣灵。外加叶翼均跟随原骨架，不是静态贴图。
  function growShape(T,scene,bones,stage,mats,geometries,K) {
    const baby=stage==='baby',ascend=stage==='ascend';
    const gold=new T.MeshStandardMaterial({color:0xb89549,metalness:.62,roughness:.32,side:T.DoubleSide});
    const pale=new T.MeshStandardMaterial({color:0xffe6a0,metalness:.48,roughness:.27,emissive:0x735323,emissiveIntensity:.19});
    const dark=new T.MeshStandardMaterial({color:0x483e29,metalness:.52,roughness:.38,side:T.DoubleSide});
    const light=new T.MeshBasicMaterial({color:0xffefb8});
    [gold,pale,dark,light].forEach(m=>mats.add(m));
    const own=g=>{geometries.add(g);return g},V=(x,y,z=0)=>new T.Vector3(x,y,z);
    function atBone(name,obj){const b=bones.get(name);obj.position.sub(b.position);b.add(obj);return obj}
    function tube(points,r,material=pale,parent=scene){
      const curve=points.isCurve?points:new T.CatmullRomCurve3(points);
      const mesh=new T.Mesh(own(new T.TubeGeometry(curve,Math.min(64,Math.max(20,points.length||40)),r,4,false)),material);
      mesh.raycast=K.noRay;parent.add(mesh);return mesh;
    }
    // 把打印手办的粗触角收进内层，保留原本体的雕刻与蒙皮；外层叶翼重新塑出不同阶段的剪影。
    const body=scene.getObjectByName('Body'),source=body.geometry,original=source.attributes.position;
    // 原本体保留中央雕刻面与骨骼。打印版外侧粗触角、长针尾和短冠被新叶翼替代，避免两层轮廓穿插。
    const keep=[],oldIds=[],remap=new Map();
    for(let i=0;i<source.index.count;i+=3){
      const ids=[0,1,2].map(j=>source.index.getX(i+j));
      if(!ids.every(j=>Math.abs(original.getX(j))<.20&&original.getY(j)>1.10&&original.getY(j)<1.56))continue;
      for(const id of ids){if(!remap.has(id)){remap.set(id,oldIds.length);oldIds.push(id)}keep.push(remap.get(id))}
    }
    const geo=own(new T.BufferGeometry());
    for(const [name,attr]of Object.entries(source.attributes)){
      const values=new attr.array.constructor(oldIds.length*attr.itemSize);
      oldIds.forEach((id,j)=>values.set(attr.array.subarray(id*attr.itemSize,(id+1)*attr.itemSize),j*attr.itemSize));
      geo.setAttribute(name,new T.BufferAttribute(values,attr.itemSize,attr.normalized));
    }
    geo.setIndex(keep);const p=geo.attributes.position;body.geometry=geo;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x);
      const w=T.MathUtils.smoothstep(a,.12,.48),compact=baby?.28:ascend?.29:.56;
      x*=1-w*(1-compact);y=1.19+(y-1.19)*(1-w*(baby?.66:ascend?.59:.31));
      if(a<.17&&y>1.45)y=1.45+(y-1.45)*(baby?.30:ascend?.56:.70);
      z=.22+(z-.22)*(baby?.72:.58);p.setXYZ(i,x,y,z);
    }
    p.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
    body.material.color.setHex(baby?0xeed17c:0xc9ae71);body.material.emissiveIntensity=.025;
    // 一片有弧面、厚度感、亮边和脉络的叶翼；曲线在三维空间弯曲。
    function leaf(name,points,width,options={}){
      const group=new T.Group(),curve=new T.CatmullRomCurve3(points.map(q=>V(...q))),rows=38,cols=8,positions=[],indices=[],edges=[[],[]],vein=[];
      group.userData.growthLeaf=options.pendant?'pendant':'wing';
      for(let i=0;i<=rows;i++){
        const t=i/rows,c=curve.getPoint(t),tan=curve.getTangent(t),side=V(tan.y,-tan.x).normalize();
        const profile=Math.pow(Math.sin(Math.PI*t),options.pendant?.72:1.04)*(options.pendant?(.5+t*.8):1);
        for(let j=0;j<=cols;j++){
          const u=j/cols*2-1,q=c.clone().addScaledVector(side,width*profile*u);
          q.z+=width*.42*profile*(1-u*u);positions.push(q.x,q.y,q.z);
          if(j===0)edges[0].push(q.clone());if(j===cols)edges[1].push(q.clone());
          if(j===cols/2)vein.push(q.clone().add(V(0,0,.006)));
          if(i<rows&&j<cols){const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,b,a+1,b,b+1,a+1)}
        }
      }
      const geometry=own(new T.BufferGeometry());geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new T.Mesh(geometry,options.pendant?dark:gold);mesh.userData.part='wing';group.add(mesh);
      edges.forEach(e=>tube(e,baby?.008:.009,pale,group));tube(vein,.005,options.pendant?gold:pale,group);
      // 垂叶的卷草纹沿叶面铺开，前后转身仍有厚度，而不是悬空图案。
      if(options.pendant){
        const c=curve.getPoint(.59),spiral=[];
        for(let i=0;i<=76;i++){const t=i/76,a=t*Math.PI*3.4,r=width*.66*(1-t)+.014;spiral.push(V(c.x+Math.cos(a)*r*.72,c.y+Math.sin(a)*r*1.65,c.z+width*.50+.012))}
        tube(spiral,.009,pale,group);
        const inset=edges[0].map((e,i)=>e.clone().lerp(curve.getPoint(i/rows),.21).add(V(0,0,.015)));
        tube(inset,.004,pale,group);
      }
      atBone(name,group);return group;
    }
    const wingPaths=baby?[
      [[.08,1.30,.16],[.27,1.52,.13],[.23,1.83,.07]],
      [[.09,1.23,.20],[.40,1.19,.25],[.38,1.54,.12]],
      [[.08,1.12,.24],[.31,.91,.27],[.18,.74,.27]],
    ]:ascend?[
      [[.07,1.40,.17],[.42,1.87,.02],[.35,2.24,-.05],[.79,2.77,-.08]],
      [[.09,1.38,.13],[.64,1.78,-.01],[1.04,1.69,-.02],[1.36,1.85,-.06]],
      [[.10,1.32,.17],[.75,1.22,.13],[1.00,.72,.21],[.79,.13,.30]],
    ]:[
      [[.08,1.36,.15],[.42,1.65,.10],[.68,1.88,.05],[.82,2.07,-.03]],
      [[.10,1.32,.16],[.57,1.55,.09],[.90,1.48,.04],[1.06,1.66,.00]],
      [[.10,1.26,.19],[.59,1.15,.20],[.87,.91,.24],[.67,.76,.30]],
    ];
    for(const s of [-1,1])for(let i=0;i<3;i++){
      leaf((s<0?'L':'R')+'Ribbon'+i,wingPaths[i].map(([x,y,z])=>[x*s,y,z]),baby?[.07,.10,.10][i]:ascend?[.10,.105,.205][i]:[.10,.12,.095][i],{pendant:ascend&&i===2});
    }
    if(baby){
      // 幼崽像闭合的芽，六片短翼围住饱满的小躯体。
      const pod=new T.Mesh(own(new T.SphereGeometry(1,20,16)),gold);pod.scale.set(.19,.30,.15);pod.position.set(0,1.05,.27);atBone('Root',pod);pod.userData.part='belly';
      for(const s of [-1,1])leaf('Root',[[0,.77,.34],[s*.14,1.06,.40],[0,1.43,.34]],.08);
    }else{
      for(const s of [-1,1])leaf('Tail',[[s*.035,1.22,.31],[s*(ascend?.36:.25),.77,.40],[s*(ascend?.28:.19),ascend?.08:.36,.39]],ascend?.19:.115,{pendant:true});
      leaf('Tail',[[0,1.27,.28],[0,.69,.36],[0,ascend?.08:.35,.33]],ascend?.052:.045);
    }
    // 尖面罩与额心圣光，替代原打印模型显得空洞的脸部。
    leaf('Head',[[0,1.05,.35],[0,1.34,.40],[0,1.58,.33]],baby?.095:.105);
    const crestHeight=baby?.34:ascend?1.38:.72,turns=ascend?2.35:baby?.65:1.25;
    for(const side of [0,Math.PI]){
      const helix=[];
      for(let i=0;i<=88;i++){const t=i/88,a=t*Math.PI*2*turns+side,r=(baby?.047:ascend?.12:.082)*Math.pow(Math.sin(Math.PI*t),.72);helix.push(V(Math.cos(a)*r,1.53+t*crestHeight,.22+Math.sin(a)*r*.7))}
      const twist=new T.Group();twist.userData.growthCrown=true;
      tube(helix,baby?.008:ascend?.012:.011,pale,twist);atBone('Head',twist);
    }
    if(ascend){
      // 背后细长的圣光弧及地面环阵，让最终形态更接近参考图的纵向层次。
      const aura=new T.Group(),line=new T.LineBasicMaterial({color:0xd9bc78,transparent:true,opacity:.30});mats.add(line);
      for(const r of [.88,1.03]){
        const points=[];for(let i=0;i<=150;i++){const a=i/150*Math.PI*2;points.push(V(Math.cos(a)*r,1.43+Math.sin(a)*r*1.22,-.23))}
        const ring=new T.Line(own(new T.BufferGeometry().setFromPoints(points)),line);aura.add(ring);
      }
      K.fx(aura);scene.add(aura);
    }
    scene.userData.growthShape=stage;
  }
  function build(K,stage) {
    if(!asset)throw new Error('请先加载灵宠模型');
    const T=K.THREE,baby=stage==='baby',ascend=stage==='ascend',h=baby?1.12:ascend?1.78:1.55,unit=h/(baby?2.05:ascend?3.05:2.6);
    const g=new T.Group(),body=new T.Group(),scene=T.SkeletonUtils.clone(asset);g.add(body);body.add(scene);scene.scale.setScalar(unit);g.userData.modelId='puni';
    const bones=new Map(),shared=new Set(),mats=new Set(),ownGeometries=new Set();
    scene.traverse(n=>{
      if(n.isBone)bones.set(n.name,n);
      if(!n.isMesh)return;
      shared.add(n.geometry);n.material=n.material.clone();mats.add(n.material);n.frustumCulled=false;
      n.material.skinning=!!n.isSkinnedMesh;n.material.vertexColors=!!n.geometry.attributes.color;
      n.material.emissive=new T.Color(0x9b742d);n.material.emissiveIntensity=ascend?.09:.055;
      n.userData.part=n.name==='Body'?'belly':'wing';
      if(n.isSkinnedMesh){
        const raycast=n.raycast;
        n.raycast=function(ray,hits){const at=hits.length;raycast.call(this,ray,hits);for(let i=at;i<hits.length;i++){const p=scene.worldToLocal(hits[i].point.clone());hits[i].part=Math.abs(p.x)>.25?'wing':p.y>1.08?'head':p.y<.8?'tail':'belly';}};
      }
    });
    growShape(T,scene,bones,stage,mats,ownGeometries,K);
    const point=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
    const head=point(body,0,h*.65,h*.175),tail=point(body),crest=point(head),jaw=point(head),eyes=[];
    const sphere=new T.SphereGeometry(1,12,8);ownGeometries.add(sphere);
    function eyeMaterial(color){const m=new T.MeshLambertMaterial({color});mats.add(m);return m}
    for(const s of [-1,1]){
      const eye=point(bones.get('Head'),s*.039,.01,.133);eye.rotation.z=-s*.18;eye.userData.part='head';eyes.push(eye);
      if(baby){
        const iris=new T.Mesh(sphere,eyeMaterial(0xffedb5));iris.scale.set(.014,.027,.007);iris.userData.part='head';eye.add(iris);
        const pupil=new T.Mesh(sphere,eyeMaterial(0x30291a));pupil.position.z=.01;pupil.scale.set(.004,.019,.004);pupil.userData.part='head';eye.add(pupil);
        const shine=new T.Mesh(sphere,eyeMaterial(0xffffff));shine.position.set(-.008,.018,.016);shine.scale.set(.002,.006,.002);shine.raycast=K.noRay;eye.add(shine);
      }else{
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([s*.023,.012,.006,-s*.014,-.002,.006,s*.011,-.010,.010],3));geo.computeVertexNormals();ownGeometries.add(geo);
        const mat=new T.MeshBasicMaterial({color:0xfff0bd,side:T.DoubleSide});mats.add(mat);const slit=new T.Mesh(geo,mat);slit.userData.part='head';eye.add(slit);
      }
    }
    const wings=[-1,1].map(s=>{const w=point(body);w.userData.s=s;return w});
    const mouth=point(bones.get('Head'),0,-.083,.095),top=point(bones.get('Head'),0,.56,-.1),hand=point(bones.get('L'+'Ribbon1'),-.43,.02,0);
    const haloA=scene.getObjectByName('Halo5'),haloB=haloA.clone();haloB.material=haloA.material.clone();mats.add(haloB.material);scene.add(haloB);
    haloA.position.set(0,.20,.15);haloA.scale.setScalar(.60);haloA.visible=!baby&&!ascend;
    haloB.visible=false;
    // 从同一现成 3MF 的封印牌分件适配七道浮印，几何纹章随技能亮起。
    const sealSource=scene.getObjectByName('Seal');sealSource.visible=false;
    const sealIds=['seal_void','seal_element','seal_energy','seal_life','seal_cycle','seal_eternal','seal_purity'];
    const positions=baby?[[-.29,.75,.22],[.29,.75,.22],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]:[[-1.10,1.02,.15],[-.91,.73,.30],[-.58,.36,.48],[0,.20,.53],[.58,.36,.48],[.91,.73,.30],[1.10,1.02,.15]];
    const seals=[];
    const lineMat=new T.LineBasicMaterial({color:0xffe6ae,transparent:true,opacity:.8});mats.add(lineMat);
    function glyph(radius,n,plane){
      const a=[];function line(x,y,z,X,Y,Z){a.push(x,y,z,X,Y,Z)}
      for(const r of [radius,radius*.87])for(let i=0;i<64;i++){const t=i*Math.PI/32,u=(i+1)*Math.PI/32;line(Math.cos(t)*r,Math.sin(t)*r,0,Math.cos(u)*r,Math.sin(u)*r,0)}
      for(let i=0;i<n;i++){const t=i*Math.PI*2/n,u=(i+2)*Math.PI*2/n;line(Math.cos(t)*radius*.72,Math.sin(t)*radius*.72,0,Math.cos(u)*radius*.72,Math.sin(u)*radius*.72,0)}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));ownGeometries.add(geo);const lines=new T.LineSegments(geo,lineMat);lines.raycast=K.noRay;if(plane)lines.rotation.x=-Math.PI/2;return lines;
    }
    positions.forEach((xyz,i)=>{
      const seal=sealSource.clone();seal.material=sealSource.material.clone();mats.add(seal.material);seal.visible=(baby?[0,1]:ascend?[0,1,2,3,4,5,6]:[0,1,2,3,5]).includes(i);seal.userData.seal=sealIds[i];seal.position.set(...xyz);seal.scale.setScalar(baby?.27:ascend?.34:.32);seal.rotation.y=xyz[0]*-.22;seal.userData.part='wing';
      const mark=glyph(.071,5+i%3);mark.position.set(0,-.065,.115);seal.add(mark);scene.add(seal);seals.push({mesh:seal,base:seal.position.clone(),material:seal.material});
    });
    const floor=glyph(baby?.43:ascend?1.06:.80,7,true);floor.position.y=baby?.61:.045;K.fx(floor);scene.add(floor);
    const crown=glyph(.10,7);crown.position.set(0,2.98,.22);crown.visible=false;K.fx(crown);scene.add(crown);
    const motes=new Float32Array(64*3);for(let i=0;i<64;i++){const a=i*2.39996,r=.35+(i%11)*.082;motes[i*3]=Math.cos(a)*r;motes[i*3+1]=.15+(i%17)*.13;motes[i*3+2]=Math.sin(a)*r}
    const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(motes,3));ownGeometries.add(dustGeo);const dustMat=new T.PointsMaterial({color:0xffe8b3,size:.013,transparent:true,opacity:ascend?.7:.35,depthWrite:false});mats.add(dustMat);const dust=new T.Points(dustGeo,dustMat);K.fx(dust);scene.add(dust);
    const holyLight=new T.PointLight(0xffe5ad,.45,4);holyLight.position.set(0,1.8,1.5);scene.add(holyLight);
    const rest=new Map([...bones].map(([name,b])=>[name,b.quaternion.clone()]));
    const rotate=(name,x,y,z)=>{const b=bones.get(name);if(b)b.quaternion.copy(rest.get(name)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))};
    // 原骨架同时驱动新叶翼、螺旋冠和卷纹垂叶，三阶段共用交互锚点。
    function update(now,dt,state={}) {
      const hit=state.act==='hit'||state.act==='hurt',lunge=state.act==='lunge',cheer=state.act==='cheer';
      scene.position.y=.045+Math.sin(now*1.65)*.025;
      rotate('Head',head.rotation.x*.8+jaw.rotation.x*.1,head.rotation.y*.8,head.rotation.z*.8);
      rotate('Tail',tail.rotation.x*.6,tail.rotation.y*.6,Math.sin(now*1.7)*.035);
      for(const s of [-1,1])for(let i=0;i<3;i++){
        const w=wings[s<0?0:1].rotation.z,wave=Math.sin(now*1.8+i*.8+s)*.035;
        rotate((s<0?'L':'R')+'Ribbon'+i,(lunge?-.17:0)+wave,Math.sin(now*1.4+i)*.045+(hit?s*.13:0),s*(wave+(cheer?.16:0))+w*.34);
      }
      haloA.rotation.set(.12+Math.sin(now*.5)*.045,now*.24,.06);
      haloB.rotation.set(-.18, -now*.18, -.12);
      const sealOn=state.act?sealIds.indexOf(state.skill):-1;
      seals.forEach((s,i)=>{s.mesh.position.y=s.base.y+Math.sin(now*1.3+i*.7)*.025;s.mesh.rotation.z=Math.sin(now*.7+i)*.035;s.material.emissiveIntensity=i===sealOn?1.15:ascend?.24:.12;s.mesh.scale.setScalar((baby?.27:ascend?.34:.32)*(i===sealOn?1.12:1))});
      floor.rotation.z=now*.09;crown.rotation.z=-now*.13;dust.rotation.y=now*.045;

      mouth.scale.y=1+jaw.rotation.x;
    }
    g.userData.dispose=()=>{scene.traverse(n=>{if(n.skeleton)n.skeleton.dispose()});mats.forEach(m=>m.dispose());ownGeometries.forEach(x=>x.dispose())};
    update(0,0);
    const bounds=K.bounds(g);
    return {g,body,head,tail,crest,jaw,eyes,wings,blush:[],mouth,top,hand,update,centerY:(bounds.min.y+bounds.max.y)/2,headDown:.12,footprint:Math.max(h*.55,bounds.max.x-bounds.min.x),bouncy:.75};
  }
  LP.puni={label:'谱尼',name:'谱尼',element:'圣灵',voice:{pitch:920,type:'sine'},egg:{shell:0xffe6a1,spot:0xd9a52a,glow:0xffefb7},
    hatchLine:'七印初醒，圣光与你并肩。',
    lines:{head:['圣光与你同在。','嗯……轻一些。'],belly:['修行，也要歇一歇。'],wing:['六道圣光，护你左右。'],tail:['抓不住流光哦。'],pet:['这份心意，我记下了。'],eat:['灵果清甜，谢过道友。'],catch:['这一球，接住了。']},
    stageNotes:{baby:'初醒：六翼抱拢成芽，短小双螺旋冠与两道浮印初现。',adult:'成长：六翼舒展，卷纹垂叶渐长，五道浮印环绕。',ascend:'化形：修长叶翼与四瓣卷纹垂叶展开，双螺旋圣冠高耸，七印与圣光环阵齐现。'},prepare,build};
})();
