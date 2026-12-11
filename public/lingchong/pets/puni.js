/* 流火夜的谱尼原模型经减面、补色、蒙皮后适配；署名和来源见 models/puni-source.json。 */
(function () {
  'use strict';
  const LP=window.LingPets=window.LingPets||{},base=typeof document!=='undefined'&&document.currentScript?new URL('../',document.currentScript.src).href:'/lingchong/';
  let asset,pending;
  async function prepare(K) {
    if(asset)return;
    if(!pending)pending=(async()=>{await window.LingPetGLB.loaders(K);const loader=new K.THREE.GLTFLoader();asset=(await new Promise((ok,no)=>loader.load(base+'models/puni.glb?v=20261211puni3',ok,undefined,no))).scene;})().finally(()=>{pending=null});
    await pending;
  }
  function build(K,stage) {
    if(!asset)throw new Error('请先加载灵宠模型');
    const T=K.THREE,baby=stage==='baby',ascend=stage==='ascend',h=baby?1.12:ascend?1.78:1.55,unit=h/2.6;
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
    const point=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
    const head=point(body,0,h*.65,h*.175),tail=point(body),crest=point(head),jaw=point(head),eyes=[];
    const sphere=new T.SphereGeometry(1,12,8);ownGeometries.add(sphere);
    function eyeMaterial(color){const m=new T.MeshLambertMaterial({color});mats.add(m);return m}
    for(const s of [-1,1]){
      const eye=point(bones.get('Head'),s*.039,.01,.097);eye.rotation.z=-s*.18;eye.userData.part='head';eyes.push(eye);
      const iris=new T.Mesh(sphere,eyeMaterial(0xffedb5));iris.scale.set(.008,.035,.006);iris.userData.part='head';eye.add(iris);
      const pupil=new T.Mesh(sphere,eyeMaterial(0xd8ae5b));pupil.position.z=.01;pupil.scale.set(.003,.023,.003);pupil.userData.part='head';eye.add(pupil);
      const shine=new T.Mesh(sphere,eyeMaterial(0xffffff));shine.position.set(-.008,.018,.016);shine.scale.set(.002,.006,.002);shine.raycast=K.noRay;eye.add(shine);
    }
    const wings=[-1,1].map(s=>{const w=point(body);w.userData.s=s;return w});
    const mouth=point(bones.get('Head'),0,-.083,.095),top=point(bones.get('Head'),0,.56,-.1),hand=point(bones.get('L'+'Ribbon1'),-.43,.02,0);
    const haloA=scene.getObjectByName('Halo5'),haloB=haloA.clone();haloB.material=haloA.material.clone();mats.add(haloB.material);scene.add(haloB);
    haloA.position.set(0,.88,.15);haloA.scale.setScalar(1.05);haloA.visible=!baby;
    haloB.position.set(0,.70,.14);haloB.scale.setScalar(1.12);haloB.visible=ascend;
    // 从同一现成 3MF 的封印牌分件适配七道浮印，几何纹章随技能亮起。
    const sealSource=scene.getObjectByName('Seal');sealSource.visible=false;
    const sealIds=['seal_void','seal_element','seal_energy','seal_life','seal_cycle','seal_eternal','seal_purity'];
    const positions=[[-.61,.71,.22],[-.42,.48,.41],[-.23,.33,.53],[0,.28,.59],[.23,.33,.53],[.42,.48,.41],[.61,.71,.22]];
    const seals=[];
    const lineMat=new T.LineBasicMaterial({color:0xffe6ae,transparent:true,opacity:.8});mats.add(lineMat);
    function glyph(radius,n,plane){
      const a=[];function line(x,y,z,X,Y,Z){a.push(x,y,z,X,Y,Z)}
      for(const r of [radius,radius*.87])for(let i=0;i<64;i++){const t=i*Math.PI/32,u=(i+1)*Math.PI/32;line(Math.cos(t)*r,Math.sin(t)*r,0,Math.cos(u)*r,Math.sin(u)*r,0)}
      for(let i=0;i<n;i++){const t=i*Math.PI*2/n,u=(i+2)*Math.PI*2/n;line(Math.cos(t)*radius*.72,Math.sin(t)*radius*.72,0,Math.cos(u)*radius*.72,Math.sin(u)*radius*.72,0)}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));ownGeometries.add(geo);const lines=new T.LineSegments(geo,lineMat);lines.raycast=K.noRay;if(plane)lines.rotation.x=-Math.PI/2;return lines;
    }
    positions.forEach((xyz,i)=>{
      const seal=sealSource.clone();seal.material=sealSource.material.clone();mats.add(seal.material);seal.visible=(baby?[0,1]:ascend?[0,1,2,3,4,5,6]:[0,1,2,3,5]).includes(i);seal.userData.seal=sealIds[i];seal.position.set(...xyz);seal.scale.setScalar(baby?.6:.87);seal.rotation.y=xyz[0]*-.36;seal.userData.part='wing';
      const mark=glyph(.071,5+i%3);mark.position.set(0,-.065,.115);seal.add(mark);scene.add(seal);seals.push({mesh:seal,base:seal.position.clone(),material:seal.material});
    });
    const floor=glyph(1.13,7,true);floor.position.y=.045;K.fx(floor);scene.add(floor);
    const crown=glyph(.28,7);crown.position.set(0,2.75,-.38);crown.visible=ascend;K.fx(crown);scene.add(crown);
    const motes=new Float32Array(64*3);for(let i=0;i<64;i++){const a=i*2.39996,r=.35+(i%11)*.082;motes[i*3]=Math.cos(a)*r;motes[i*3+1]=.15+(i%17)*.13;motes[i*3+2]=Math.sin(a)*r}
    const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(motes,3));ownGeometries.add(dustGeo);const dustMat=new T.PointsMaterial({color:0xffe8b3,size:.013,transparent:true,opacity:ascend?.7:.35,depthWrite:false});mats.add(dustMat);const dust=new T.Points(dustGeo,dustMat);K.fx(dust);scene.add(dust);
    const holyLight=new T.PointLight(0xffe5ad,.45,4);holyLight.position.set(0,1.8,1.5);scene.add(holyLight);
    const rest=new Map([...bones].map(([name,b])=>[name,b.quaternion.clone()]));
    const rotate=(name,x,y,z)=>{const b=bones.get(name);if(b)b.quaternion.copy(rest.get(name)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))};
    // 幼崽保留谱尼六条触角与原轮廓，触角更收拢；化形展开并显现双层圣环。
    if(baby)for(const [name,b]of bones)if(name.includes('Ribbon'))b.scale.set(.76,.83,.83);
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
      seals.forEach((s,i)=>{s.mesh.position.y=s.base.y+Math.sin(now*1.3+i*.7)*.025;s.mesh.rotation.z=Math.sin(now*.7+i)*.035;s.material.emissiveIntensity=i===sealOn?1.15:ascend?.24:.12;s.mesh.scale.setScalar((baby?.6:.87)*(i===sealOn?1.12:1))});
      floor.rotation.z=now*.09;crown.rotation.z=-now*.13;dust.rotation.y=now*.045;

      mouth.scale.y=1+jaw.rotation.x;
    }
    g.userData.dispose=()=>{scene.traverse(n=>{if(n.skeleton)n.skeleton.dispose()});mats.forEach(m=>m.dispose());ownGeometries.forEach(x=>x.dispose())};
    update(0,0);
    return {g,body,head,tail,crest,jaw,eyes,wings,blush:[],mouth,top,hand,update,centerY:h*.52,headDown:.12,footprint:h*.77,bouncy:.75};
  }
  LP.puni={label:'谱尼',name:'谱尼',element:'圣灵',voice:{pitch:920,type:'sine'},egg:{shell:0xffe6a1,spot:0xd9a52a,glow:0xffefb7},
    hatchLine:'七印初醒，圣光与你并肩。',
    lines:{head:['圣光与你同在。','嗯……轻一些。'],belly:['修行，也要歇一歇。'],wing:['六道圣光，护你左右。'],tail:['抓不住流光哦。'],pet:['这份心意，我记下了。'],eat:['灵果清甜，谢过道友。'],catch:['这一球，接住了。']},
    stageNotes:{baby:'初醒：触角收拢，鎏金圣光中初现封印。',adult:'成长：细长触角舒展，五道浮印与圣环环绕。',ascend:'化形：七大封印齐现，双层圣环与圣光冠冕流转。'},prepare,build};
})();
