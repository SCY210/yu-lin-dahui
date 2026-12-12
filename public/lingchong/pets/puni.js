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
    const c=[.082,.071,.061];
    for(const light of lights){const f=d.dot(light.dir);if(f<=0)continue;const a=d.dot(light.right)/f/light.u,b=d.dot(light.up)/f/light.v,w=Math.exp(-(a*a*a*a+b*b*b*b)*1.25)*light.power;for(let k=0;k<3;k++)c[k]+=w*light.color[k]}
    const at=(y*N+x)*4;for(let k=0;k<3;k++)data[at+k]=Math.round(Math.min(1,c[k])*255);data[at+3]=255;
   }
   faces.push(new T.DataTexture(data,N,N,T.RGBAFormat));
  }
  const env=new T.CubeTexture(faces);env.format=T.RGBAFormat;env.encoding=T.LinearEncoding;env.minFilter=T.LinearMipmapLinearFilter;env.magFilter=T.LinearFilter;env.generateMipmaps=true;env.needsUpdate=true;sheenCache.set(T,env);return env;
 }
 // 仅为镜面反射构建连续的辅助法线，保留原始顶点、法线和索引。
 function polish(T,geo){
  if(geo.attributes.polishNormal)return;
  const idx=geo.index.array,src=geo.attributes.normal.array;
  let a=src,b=new Float32Array(src.length);
  for(let pass=0;pass<4;pass++){
   b.fill(0);
   for(let i=0;i<idx.length;i+=3){
    const x=idx[i]*3,y=idx[i+1]*3,z=idx[i+2]*3;
    for(let k=0;k<3;k++){
     const sum=a[x+k]+a[y+k]+a[z+k];
     b[x+k]+=sum;b[y+k]+=sum;b[z+k]+=sum;
    }
   }
   for(let i=0;i<b.length;i+=3){
    const scale=1/Math.max(.00001,Math.hypot(b[i],b[i+1],b[i+2]));
    b[i]*=scale;b[i+1]*=scale;b[i+2]*=scale;
   }
   const old=a;a=b;b=pass?old:new Float32Array(src.length);
  }
  geo.setAttribute('polishNormal',new T.BufferAttribute(a,3));
 }
 async function prepare(K){
  if(asset)return;
  // 8.9 MB 的原模型先取 gzip 版（glb-pets.js 的 load，约 4.9 MB）；手机上还缓存着旧的 glb-pets.js 时照旧取原文件
  if(!pending)pending=(async()=>{const G=window.LingPetGLB;await G.loaders(K);asset=(await (G.load?G.load(K,'models/puni.glb'):new Promise((ok,no)=>new K.THREE.GLTFLoader().load(base+'models/puni.glb?v=20261212puni7',ok,undefined,no)))).scene;})().finally(()=>{pending=null});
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
   polish(T,n.geometry);
   n.material.envMap=sheenOf(T);n.material.envMapIntensity=.98;
   n.material.metalness=.92;n.material.roughness=baby?.45:ascend?.33:.38;
   n.material.onBeforeCompile=shader=>{
    shader.uniforms.puniGain={value:ascend?1:baby?.52:.76};
    shader.vertexShader='attribute vec3 polishNormal; varying vec3 puniPos; varying vec3 puniN;\n'+shader.vertexShader.replace('#include <beginnormal_vertex>',`
     #include <beginnormal_vertex>
     puniPos = position;
     puniN = polishNormal;
     objectNormal = normalize(mix(polishNormal, normal, .22));
    `);
    shader.fragmentShader='uniform float puniGain; varying vec3 puniPos; varying vec3 puniN;\n'+shader.fragmentShader
     .replace('#include <color_fragment>',`
      #include <color_fragment>
      float topGold = smoothstep(1.43, 2.12, puniPos.y);
      float carved = smoothstep(.60, .91, diffuseColor.r);
      vec3 rest = normalize(puniN);
      // 原件截面每 45 度重复一次，与交互动作用的七个骨骼分区无关。
      vec2 local = puniPos.xz;
      float az = atan(local.x,local.y+.00001);
      float u = length(local)*sin(az-.78539816*floor(az/.78539816+.5));
      float v = puniPos.y;
      u += mix(-.002,.007,smoothstep(.55,.7,v));
      float outer = smoothstep(.49,.64,length(local))*(1.-smoothstep(1.31,1.42,v))*(1.-smoothstep(.72,.76,length(local))*smoothstep(.91,1.,v));
      // 以原雕刻为中心，分别沿上下两道花瓣展开金属嵌线。
      float t=v-1.11;
      vec2 curl=vec2(u,v>.68?(v-1.12)*.85:(v-.29)*.90);
      float r=length(curl);
      float phi=atan(curl.y,curl.x+.00001)*.15915494+.5;
      float coil=abs(r-.008-.026*phi);
      float scroll=min(coil,abs(r-.034-.026*phi));
      float leaf=abs(u)+.335*sqrt(t*t+.006)-.121;
      float bud=length(vec2(u,(v-.303)*.63))+.06*(v-.303)-.095;
      float path=mix(bud,leaf,smoothstep(.55,.68,v));
      float aa=clamp(fwidth(path),.0005,.010);
      float rim=abs(path);
      float flutes=abs(path-.014-.010*sin(v*17.));
      float ring=min(abs(r-.063),scroll);
      float ornament=abs(abs(u)-.029-.022*cos(29.*curl.y)+.09*abs(curl.y));
      float veins=max(ornament,max(.054-abs(curl.y),abs(curl.y)-.134));
      float line=min(rim,min(ring,veins*1.14));
      float pixel=clamp(max(fwidth(u),fwidth(v)),.0004,.015);
      float raised=(1.-smoothstep(.0008,.0032+pixel*.88,line))*outer*min(1.,.010/pixel);
      float fine=(1.-smoothstep(.0001,.0019+aa,flutes))*outer*min(.65,.003/aa);
      raised=max(raised,fine);
      float groove=(1.-smoothstep(.0025,.005+aa,line))*outer;
      float inside=(1.-smoothstep(-.025,.001,path))*outer;
      float twine=smoothstep(2.01,2.1,v)*(1.-smoothstep(.12,.18,abs(puniPos.x)));
      float plume=smoothstep(.11,.25,abs(puniPos.x))*smoothstep(1.62,1.77,v);
      float strand=mix(rest.y,rest.x,twine);
      float rib=min(abs(strand-.12),abs(strand+.38));
      float braid=(1.-smoothstep(.008,.066+min(.19,fwidth(strand)),rib))*max(plume,twine)*smoothstep(.07,.55,abs(rest.z));
      // 按原翼中脊的横截面分布定位羽轴和两侧金丝。
      float x=abs(puniPos.x);
      float a=x-.30;
      float b=x-.40;
      float upper=v-(1.914+a*(.49+a*(.79+1.3*a)));
      float lower=v-(1.766+b*b*(.58+.19*b));
      float taper=smoothstep(.15,.32,x)*(1.-smoothstep(.78,1.01,x));
      float span=taper*(.021+.025*x);
      float vane=min(abs(upper)*.68,abs(lower));
      float borders=min(abs(vane-span),abs(vane-span*.69)*1.5);
      float feather=(1.-smoothstep(.0006,.003+.83*max(fwidth(vane),fwidth(v)),borders))*plume*taper;
      float spine=(1.-smoothstep(.001,.008+.55*fwidth(v),vane))*plume*taper;
      float crownBand=abs(length(local-vec2(.004,.064))-.097+.005*sin(19.*v+2.*az));
      float lace=(1.-smoothstep(.001,.004+.72*fwidth(crownBand),min(crownBand,abs(crownBand-.016))))*twine;
      float mask=length(vec2(x,(v-1.865)*.79));
      float brow=(1.-smoothstep(.0008,.0038+fwidth(mask),abs(mask-.073)))*smoothstep(.08,.15,local.y);
      float inlay=max(brow,max(raised,max(braid*.28,max(feather,max(spine*.57,lace)))));
      float bevel=clamp(inlay-.42*groove,-.5,1.);
      vec3 alloy=mix(vec3(.38,.275,.173),vec3(.60,.494,.34),topGold);
      alloy=mix(alloy,vec3(.19,.132,.076),inside*.82);
      alloy*=1.-groove*.56;
      diffuseColor.rgb=mix(alloy,vec3(.84,.715,.474),inlay)+carved*.044;
     `)
     .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.09*inside-.057*inlay,.273,.57);
     `)
     .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // 嵌丝只扰动表面受光，不位移顶点。远距离淡出细小倒角，抑制闪烁。
      vec2 grad=vec2(dFdx(bevel),dFdy(bevel));
      normal=normalize(normal-vec3(grad,0.)*.04*(1.-smoothstep(.002,.006,aa)));
     `)
     .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      vec3 eye=normalize(vViewPosition);
      vec3 N=normalize(normal);
      vec3 R=reflect(-eye,N);
      float grazing=pow(max(0.,1.-abs(dot(N,eye))),3.);
      // 斜置反光板与顶窗在曲面上形成随视角移动的亮带。
      float left=abs(R.x+.28*R.y+.53);
      float right=abs(R.x-.32*R.y-.68);
      float sky=abs(R.y-.71+.16*R.x);
      float facing=smoothstep(-.96,.68,R.z);
      float panels=(.87*exp(-7.*left)+.58*exp(-10.*right)+.61*exp(-8.*sky))*facing;
      float spec=(1.81*exp(-32.*left)+1.09*exp(-29.*right)+1.32*exp(-34.*sky))*(.23+.77*facing);
      float sun=smoothstep(-.65,.96,dot(N,normalize(vec3(-.69,.99,.47))));
      float bounce=.19+.12*sun+.083*topGold;
      // 极细拉丝沿纹路走向分布，投影小于像素时自动衰减。
      float grainCoord=mix(path,vane,plume)*960.;
      float grain=sin(grainCoord)*sin(grainCoord*.372+.63)*max(0.,1.-fwidth(grainCoord)*.27);
      float polish=(.58+.36*topGold)*(1.-.53*inside)+inlay*.22;
      vec3 whiteGold=vec3(1.,.939,.825);
      vec3 metal=diffuseColor.rgb;
      vec3 puniLight=(outgoingLight-totalEmissiveRadiance)*.74;
      puniLight+=metal*bounce+mix(metal,whiteGold,.32)*panels*polish;
      puniLight+=whiteGold*spec*polish*(1.+.085*grain)+mix(metal,whiteGold,.52)*grazing*(.52+.71*sun);
      puniLight+=puniGain*inlay*vec3(1.,.802,.486)*(.119+.36*sun+.68*panels);
      outgoingLight=1.-exp(-puniLight*1.23)+totalEmissiveRadiance;
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );
     `);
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
  const floor=ring(ascend?1.02:.96,-.025);
  if(!baby)ring(ascend?.945:.88,-.025);
  if(ascend){
   // 半透明金尘的加色叠层仅用于光阵，实体始终不透明。
   const points=[];
   for(let i=0;i<288;i++){
    const a=2.399963*i,r=.94*Math.pow((i+.5)/288,1.6);
    points.push(Math.cos(a)*r,-.025,Math.sin(a)*r);
   }
   const hazeGeo=new T.BufferGeometry();geometries.add(hazeGeo);
   hazeGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
   const hazeMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
     varying float intensity;
     void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(136.*length(modelViewMatrix[0].xyz)/max(.01,gl_Position.w),1.,96.);
      intensity=.115-.09*length(position.xz);
     }`,
    fragmentShader:`
     varying float intensity;
     void main(){
      vec2 p=gl_PointCoord-.5;
      gl_FragColor=vec4(1.,.733,.368,intensity*exp(-20.*dot(p,p)));
     }`
   });mats.add(hazeMat);
   const haze=new T.Points(hazeGeo,hazeMat);K.fx(haze);floor.add(haze);
   const lines=[],colors=[];
   function arc(r,a,b,w){
    for(const theta of [a,b]){
     lines.push(r*Math.cos(theta),-.023,r*Math.sin(theta));
     colors.push(w,w*.80,w*.48);
    }
   }
   for(let i=0;i<320;i++){
    const a=2*Math.PI*i/320,b=2*Math.PI*(i+1)/320;
    const power=.55+.35*Math.cos(a*8);
    arc(.74,a,b,power);arc(.725,a,b,.42);arc(.38,a,b,.94);
    if(i%4)arc(.83,a,b,power);
    if(i%5===0)arc(.80,a-.018,b,.81);
    for(let k=0;k<8;k++)arc(.18+k*.014,a,b,1-k*.095);
   }
   const geo=new T.BufferGeometry();geometries.add(geo);
   geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false});mats.add(mat);
   const glyph=new T.LineSegments(geo,mat);K.fx(glyph);floor.add(glyph);
  }
  const motes=new Float32Array(48*3);for(let i=0;i<48;i++){const a=i*2.39996,r=.35+(i%11)*.065;motes[i*3]=Math.cos(a)*r;motes[i*3+1]=.3+(i%17)*.13;motes[i*3+2]=Math.sin(a)*r}
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(motes,3));geometries.add(dustGeo);
  const dustMat=new T.PointsMaterial({color:0xf1e8c9,size:.018,transparent:true,opacity:.57,depthWrite:false});mats.add(dustMat);const dust=new T.Points(dustGeo,dustMat);K.fx(dust);scene.add(dust);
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
