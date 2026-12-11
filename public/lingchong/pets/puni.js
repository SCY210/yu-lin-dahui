/* 用户提供的 PUNI3 原网格完整保留；原文件署名与改编说明见 models/puni-source.json。 */
(function () {
 'use strict';
 const LP=window.LingPets=window.LingPets||{},base=typeof document!=='undefined'&&document.currentScript?new URL('../',document.currentScript.src).href:'/lingchong/';
 const sealIds=['seal_void','seal_element','seal_energy','seal_life','seal_cycle','seal_eternal','seal_purity'];
 let asset,pending;
 const sheenCache=new WeakMap();
 // 模型自带的柔光反射环境，保持灵宠园、桌面、斗法与首领战里的银白高光一致。
 function sheenOf(T){
  if(sheenCache.has(T))return sheenCache.get(T);
  const N=64,faces=[],V=(x,y,z)=>new T.Vector3(x,y,z),lights=[
   {dir:V(-.72,.35,1).normalize(),u:.23,v:1.10,power:1.55,color:[1,.985,.94]},
   {dir:V(.85,.45,.75).normalize(),u:.27,v:.85,power:1.10,color:[.90,.95,1]},
   {dir:V(0,1,.20).normalize(),u:.70,v:.36,power:.85,color:[1,.98,.90]},
  ];
  for(const light of lights){light.right=V(0,1,0).cross(light.dir).normalize();light.up=light.dir.clone().cross(light.right).normalize()}
  for(let face=0;face<6;face++){
   const data=new Uint8Array(N*N*4);
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,d=(face===0?V(1,-v,-u):face===1?V(-1,-v,u):face===2?V(u,1,v):face===3?V(u,-1,-v):face===4?V(u,-v,1):V(-u,-v,-1)).normalize();
    const c=[.30,.30,.275];
    for(const light of lights){const f=d.dot(light.dir);if(f<=0)continue;const a=d.dot(light.right)/f/light.u,b=d.dot(light.up)/f/light.v,w=Math.exp(-(a*a*a*a+b*b*b*b)*1.25)*light.power;for(let k=0;k<3;k++)c[k]+=w*light.color[k]}
    const at=(y*N+x)*4;for(let k=0;k<3;k++)data[at+k]=Math.round(Math.min(1,c[k])*255);data[at+3]=255;
   }
   faces.push(new T.DataTexture(data,N,N,T.RGBAFormat));
  }
  const env=new T.CubeTexture(faces);env.format=T.RGBAFormat;env.encoding=T.LinearEncoding;env.minFilter=T.LinearMipmapLinearFilter;env.magFilter=T.LinearFilter;env.generateMipmaps=true;env.needsUpdate=true;sheenCache.set(T,env);return env;
 }
 async function prepare(K){
  if(asset)return;
  if(!pending)pending=(async()=>{await window.LingPetGLB.loaders(K);asset=(await new Promise((ok,no)=>new K.THREE.GLTFLoader().load(base+'models/puni.glb?v=20261211puni6',ok,undefined,no))).scene;})().finally(()=>{pending=null});
  await pending;
 }
 function build(K,stage){
  if(!asset)throw new Error('请先加载灵宠模型');
  const T=K.THREE,baby=stage==='baby',ascend=stage==='ascend',unit=(baby?1.00:ascend?1.90:1.48)/2.6;
  const g=new T.Group(),body=new T.Group(),scene=T.SkeletonUtils.clone(asset);g.add(body);body.add(scene);scene.scale.setScalar(unit);g.userData.modelId='puni';
  const bones=new Map(),mats=new Set(),geometries=new Set(),seals=[];
  scene.traverse(n=>{
   if(n.isBone)bones.set(n.name,n);
   if(!n.isMesh)return;
   n.material=n.material.clone();mats.add(n.material);n.frustumCulled=false;n.material.skinning=!!n.isSkinnedMesh;n.material.vertexColors=true;
   n.material.emissive=new T.Color(0xdcd5ba);n.material.emissiveIntensity=ascend?.014:.008;
   n.material.envMap=sheenOf(T);n.material.envMapIntensity=ascend?1.25:1.10;
   n.material.metalness=ascend?.62:baby?.48:.55;n.material.roughness=baby?.38:ascend?.30:.34;
   n.material.onBeforeCompile=shader=>{
    shader.uniforms.puniEdgeGain={value:ascend?.25:baby?.12:.18};shader.uniforms.puniBodyGlow={value:ascend?.26:baby?.18:.22};
    shader.fragmentShader='uniform float puniEdgeGain;\n uniform float puniBodyGlow;\n'+shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );','float puniCarving = smoothstep(.55, .82, diffuseColor.r);\n outgoingLight += diffuseColor.rgb * puniBodyGlow + vec3(1.0, .965, .84) * (pow(clamp(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 3.2) * puniEdgeGain + puniCarving * .12);\n gl_FragColor = vec4( outgoingLight, diffuseColor.a );');
   };
   n.userData.part=n.name==='Body'?'belly':'tail';
   if(n.name.startsWith('Pendant')){
    const index=Number(n.name.slice(7));n.userData.seal=sealIds[index];n.userData.growthPendant=index;seals[index]=n;
   }
   const raycast=n.raycast;
   n.raycast=function(ray,hits){const at=hits.length;raycast.call(this,ray,hits);for(let i=at;i<hits.length;i++){const p=scene.worldToLocal(hits[i].point.clone());hits[i].part=p.y<1.6?'tail':Math.abs(p.x)>.23?'wing':'head'}};
  });
  // 用户确认以原形为准：三阶段完全相同的原网格与静止骨架，只改变整体大小、材质和外部光效。
  const point=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a};
  const head=point(body),tail=point(body),crest=point(head),jaw=point(head),wings=[-1,1].map(s=>{const w=point(body);w.userData.s=s;return w}),eyes=[];
  for(const s of [-1,1]){
   const eye=point(bones.get('Head'),s*.038,.075,.165);eye.rotation.z=-s*.32;eye.userData.part='head';eyes.push(eye);
  }
  const mouth=point(bones.get('Head'),0,-.015,.17),top=point(bones.get('Crown'),0,.58,.04),hand=point(bones.get('LRibbon1'),-.51,.08,.07);
  const lineMat=new T.LineBasicMaterial({color:0xddd1a9,transparent:true,opacity:ascend?.56:.35});mats.add(lineMat);
  function ring(radius,y){const pts=[];for(let i=0;i<=96;i++){const a=i/96*Math.PI*2;pts.push(new T.Vector3(Math.cos(a)*radius,y,Math.sin(a)*radius))}const geo=new T.BufferGeometry().setFromPoints(pts);geometries.add(geo);const line=new T.Line(geo,lineMat);K.fx(line);scene.add(line);return line}
  const floor=ring(ascend?1.08:.96,-.025);if(!baby)ring(ascend?.99:.88,-.025);
  const motes=new Float32Array(48*3);for(let i=0;i<48;i++){const a=i*2.39996,r=.35+(i%11)*.065;motes[i*3]=Math.cos(a)*r;motes[i*3+1]=.3+(i%17)*.13;motes[i*3+2]=Math.sin(a)*r}
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(motes,3));geometries.add(dustGeo);
  const dustMat=new T.PointsMaterial({color:0xf1e8c9,size:.01,transparent:true,opacity:.45,depthWrite:false});mats.add(dustMat);const dust=new T.Points(dustGeo,dustMat);K.fx(dust);scene.add(dust);
  const rest=new Map([...bones].map(([name,b])=>[name,b.quaternion.clone()]));
  const rotation=new T.Quaternion(),euler=new T.Euler();
  const rotate=(name,x,y,z)=>{const b=bones.get(name);b.quaternion.copy(rest.get(name)).multiply(rotation.setFromEuler(euler.set(x,y,z)))};
  function update(now,dt,state={}){
   const hurt=state.act==='hit'||state.act==='hurt',lunge=state.act==='lunge',cheer=state.act==='cheer',eating=state.act==='eat';
   scene.position.y=.045+Math.sin(now*1.6)*.025;
   rotate('Head',head.rotation.x*.55+jaw.rotation.x*.08,head.rotation.y*.55,head.rotation.z*.55);
   rotate('Crown',head.rotation.x*.08,Math.sin(now*.85)*.010,head.rotation.z*.10);
   for(const s of [-1,1])for(let i=0;i<3;i++){
    const wave=(Math.sin(now*1.55+i*.7+s)-Math.sin(i*.7+s))*.007,w=wings[s<0?0:1].rotation.z;
    rotate((s<0?'L':'R')+'Ribbon'+i,wave+(lunge?-.025:0),(Math.sin(now*.95+i)-Math.sin(i))*.007,s*(wave+(cheer?.025:0)+(hurt?.018:0))+w*.07);
   }
   const lit=sealIds.indexOf(state.skill);
   for(let i=0;i<7;i++){
    rotate('Seal'+i,(Math.sin(now*1.1+i)-Math.sin(i))*.006+tail.rotation.x*.07,tail.rotation.y*.07,(Math.sin(now*.9+i)-Math.sin(i))*.006+tail.rotation.z*.06+(eating?.010:0));
    seals[i].material.emissiveIntensity=state.act&&i===lit?1.10:ascend?.014:.008;
   }
   floor.rotation.y=now*.07;dust.rotation.y=now*.035;mouth.scale.y=1+jaw.rotation.x;
  }
  update(0,0);g.updateMatrixWorld(true);
  // 取一次真实蒙皮边界供三种页面取景，隐藏分件与未展开的原始包围盒不撑大相机。
  const posed=new T.Box3(),v=new T.Vector3();
  scene.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;m.skeleton.update();const box=new T.Box3(),p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);m.boneTransform(i,v);box.expandByPoint(v)}m.userData.poseBounds=box;posed.union(box.clone().applyMatrix4(m.matrixWorld))});
  g.userData.dispose=()=>{scene.traverse(n=>{if(n.skeleton)n.skeleton.dispose()});mats.forEach(m=>m.dispose());geometries.forEach(x=>x.dispose())};
  return {g,body,head,tail,crest,jaw,eyes,wings,blush:[],mouth,top,hand,update,centerY:(posed.min.y+posed.max.y)/2,headDown:.12,footprint:posed.max.x-posed.min.x,bouncy:.65};
 }
 LP.puni={label:'谱尼',name:'谱尼',element:'圣灵',voice:{pitch:920,type:'sine'},egg:{shell:0xffe6a1,spot:0xd9a52a,glow:0xffefb7},hatchLine:'七印初醒，圣光与你并肩。',
  lines:{head:['圣光与你同在。','嗯……轻一些。'],belly:['修行，也要歇一歇。'],wing:['六道圣光，护你左右。'],tail:['抓不住流光哦。'],pet:['这份心意，我记下了。'],eat:['灵果清甜，谢过道友。'],catch:['这一球，接住了。']},
  stageNotes:{baby:'初醒：保留原始造型，小体型、柔金材质与微弱圣光。',adult:'成长：保留原始造型，体型长大、雕纹金色渐深，双层圣光环阵显现。',ascend:'化形：保留原始造型，完整体型与鎏金雕纹，七道被动魂印流转。'},prepare,build};
})();
