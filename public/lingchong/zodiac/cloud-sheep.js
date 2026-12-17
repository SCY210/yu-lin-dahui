/* 织云羊三阶。独立接入，不注册或覆盖其它生肖。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit,{t:{PI,TAU,rise,sideList}}=Z;
const {sin,cos,pow,max,min,abs,hypot}=Math;
const contours=new WeakMap();
function frontOf(c,path){
 let samples=contours.get(path);
 if(!samples){
  samples=Array.from({length:51},(_,i)=>c.A.profile(path,1-.013*i));
  contours.set(path,samples);
 }
 return (x,y)=>{
  let prev=-1;
  for(let i=1;i<samples.length;i++){
   const [z,cy,a,b]=samples[i],v=1-(x/a)**2-((y-cy)/b)**2;
   if(v>=0)return z+(samples[i-1][0]-z)*v/(v-prev);
   prev=v;
  }
  return samples[samples.length-1][0];
 };
}
function portraitEye(c,f,eyes,spec){
 const e=spec.eye,{x,y,rx,ry,col,slant=0,almond=.08,pupil=[.7,.78]}=e;
 const zAt=frontOf(c,spec.face),z=zAt(x,y);
 const lens=c.group(f,x,y,z,'眼睑');eyes.push(lens);
 const point=(u,v)=>{
  const X=rx*u,Y=ry*(v*(1-almond*u*u)+slant*u);
  return c.V(X,Y,zAt(x+X,y+Y)-z+.005+rx*.39*(1-u*u-v*v));
 };
 const m=c.compact?25:c.q(13,10),n=c.compact?48:c.q(32,23);
 c.A.patch(lens,0x151321,m,n,6,(r,u,v)=>point(u*r,v*r));
 c.paint(lens,(color,temp,X,Y,Z,a,r)=>{
  const u=X/rx,v=(Y/ry-slant*u)/(1-almond*u*u);
  const iris=hypot((u+.064)/pupil[0],(v-.028)/pupil[1]);
  color.setHex(col).multiplyScalar(.42+.64*rise(-v,-.15,.84));
  color.lerp(temp.setHex(0x140f19),1-rise(iris,.84,1.04));
  color.lerp(temp.setHex(0x100d17),rise(r,.79,.96));
 });
 const glint=(u,v,w,h,col)=>{
  const a=point(u*f.scale.x,v),r=rx*w;
  c.orb(lens,col,a.x,a.y,a.z+.001,r,h*ry,r*.83,5,0,0,9,7);
 };
 glint(-.24,.389,.193,.196,0xfffcf2);
 if(!c.compact)glint(.24,-.374,.079,.081,0xffe6bc);
}
// 沿头皮落笔，横向旋转也能贴合面弧。
function faceStroke(c,p,path){
 const zAt=frontOf(c,path);
 return (color,points,mode=6)=>{
  const line=[];
  for(let i=0;i<points.length*2-1;i++){
   const [x,y,r]=c.A.profile(points,i/(2*points.length-2));
   line.push([x,y,zAt(x,y)+.005,r]);
  }
  c.tube(p,color,line,.61,mode,7,c.compact?19:Math.max(9,line.length),[0,0,1]);
 };
}
// 织云羊：角如织轴，绒鬣由贴身绒垄逐级过渡到透光云纱。
const ramIvory=[0xd5c4ba,0xe6d6c6,0xffefd7,0xf4e4cc,0xe7d5c7];
const ramLockColors=[0xd8c6b7,0xe8dacb,0xfff1de,0xffe6c9,0xf6e6db];
const ramDarkLock=[0xc0adad,0xe1ccbc,0xf9e6d3,0xe5ddd7];
const ramCream=[0xdac6bc,0xfae8d3,0xe1c0ad,0xf9dec4];
const ramHoof=[0x30292b,0x514342,0x695a56,0x6d5550];

// 盘角/卷绒横截面各用独立半径。连续平行移动的截面不在拐角上翻转。
function ramSweep(c,p,path,palette,detail){
 const {mode,rows,cols,depth,groove}=detail;
 const m=c.q(rows,12),n=c.q(cols,8);
 const frames=Array.from({length:m+1},(_,i)=>c.A.profile(path,i/m));
 const front=c.V(0,0,1),tangent=c.V(),right=c.V(),up=c.V();
 const corners=frames.map((a,i)=>{
  const l=frames[max(0,i-1)],r=frames[min(m,i+1)];
  tangent.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]).normalize();
  if(abs(tangent.dot(front))>.955)front.set(0,1,0);
  right.crossVectors(front,tangent).normalize();
  up.crossVectors(tangent,right).normalize();
  front.copy(up);
  return [right.clone(),up.clone()];
 });
 const point=c.V();
 c.A.patch(p,palette,m,n,mode,(t,u,v,i)=>{
  const [x,y,z,r]=frames[i],[axis,normal]=corners[i],rough=groove(t,u,v),q=max(.00008,r)*rough;
  return point.set(x,y,z).addScaledVector(axis,q*u).addScaledVector(normal,q*v*depth);
 });
 return frames;
}
function ramFiber(c,p,path,palette=ramLockColors,depth=.68){
 return ramSweep(c,p,path,palette,{
  mode:1,rows:24,cols:13,depth,
  groove:(t,u,v)=>1+.068*cos(9*Math.atan2(v,u)+2.17*t)*sin(PI*t)+.028*cos(17*Math.atan2(v,u)-1.4*t)
 });
}
function ramHorn(c,p,stage){
 const path=[
  [[.136,.126,-.08,.054],[.176,.192,-.094,.056],[.24,.244,-.09,.046],[.296,.226,-.063,.033],
   [.309,.178,-.038,.021],[.277,.157,-.012,.013],[.255,.18,.009,0]],
  [[.153,.125,-.083,.076],[.177,.23,-.111,.087],[.275,.301,-.126,.091],[.394,.292,-.113,.081],
   [.474,.222,-.08,.071],[.49,.119,-.031,.057],[.451,.029,.015,.048],[.37,-.001,.03,.04],
   [.32,.049,.048,.03],[.319,.113,.067,.022],[.366,.155,.091,.012],[.391,.137,.094,0]],
  [[.158,.17,-.119,.10],[.221,.307,-.145,.122],[.334,.418,-.16,.128],[.488,.433,-.143,.112],
   [.607,.338,-.117,.106],[.66,.196,-.072,.09],[.636,.067,-.007,.077],[.533,-.024,.058,.067],
   [.437,-.006,.104,.057],[.382,.074,.137,.043],[.385,.161,.16,.031],[.441,.211,.177,.019],
   [.481,.191,.176,0]]
 ][stage];
 const ridges=[5,9,12][stage],rib=c.group(p,0,0,0,'盘卷玉角');
 const streak=(t,u)=>.5+.5*cos(TAU*(ridges*t+.17*u+.045*sin(t*19)));
 ramSweep(c,rib,path,[0x385651,0x527469,0x638278,0x80a493,0x699889,0xa0bcaa],{
  mode:4,rows:c.compact?70:111,cols:18,depth:.91,
  groove:(t,u,v)=>1+.034*cos(6*Math.atan2(v,u)+2.4*t)+.079*pow(streak(t,u),4)
 });
 // 凸起的金丝与角面共用顶点，不画相交的贴片。
 c.paint(rib,(color,ink,x,y,z,u,t)=>{
  const band=pow(streak(t,u),c.compact?4:8);
  const fleck=.026*cos(83*t+7*u)+.014*sin(132*t-17*u);
  color.multiplyScalar(.94+fleck+.075*cos(24*t+6*u));
  color.lerp(ink.setHex(0xc3a17a),band*.86);
 });
}
function ramPortrait(stage){
 const divine=stage===2,baby=stage===0,r=divine?1.13:baby?1.052:1;
 const face=[[-.244,.063,.001,.001],[-.182,.056,.157,.148],[-.077,.027,.221,.214],
  [.012,.01,.238,.205],[.081,.002,.22,.186],[.14,-.018,.194,.164],[.195,-.046,.164,.142],
  [.249,-.081,.132,.107],[.293,-.093,.092,.073],[.333,-.102,.001,.001]].map(a=>a.map(v=>v*r));
 return {
 face,faceCoat:ramCream,makeEye:portraitEye,
 eye:{x:(divine?.148:.136)*r,y:.024*r,rx:(baby?.05:.044)*r,ry:(baby?.043:.036)*r,
  slant:divine?-.175:-.11,col:divine?0x50cbb9:0x68bbac,pupil:[.715,.302],almond:.24},
 nose:{z:.295*r,y:-.09*r,w:r},
 drawMouth(c,o,path,{z,y,w}){
  const n=c.group(o,0,y,z,'羊吻');n.scale.setScalar(w);
  const jaw=c.group(n,0,-.045,-.061,'下颌'),mouth=c.group(n,0,-.055,.043,'嘴');
  c.orb(jaw,[0xc08f80,0xe4c3af,0xe4c3ad],0,-.006,.005,.089,.036,.071,0,0,0,15,12);
  for(const s of sideList){
   c.orb(n,[0xd5a992,0xf2d0b9,0xffe4c9],s*.037,-.026,-.036,.051,.041,.065,0,s*.029,s*.099,13,9);
   c.tube(n,0x594139,[[0,-.006,.052,.003],[0,-.028,.051,.004],[s*.036,-.048,.038,.004],
    [s*.066,-.035,.021,.005],[s*.077,-.029,.014,0]],1,6,6,12);
   c.tube(n,[0x8e5e53,0xbe8a78,0xaa7869],[[0,.003,.039,.008],[s*.024,.014,.032,.014],
    [s*.043,.018,.02,.012],[s*.054,.017,.007,.006],[s*.055,.019,0,0]],.81,4,8,13);
   if(!c.compact)c.orb(n,0x644139,s*.034,.018,.04,.008,.004,.004,6,0,s*.34,9,7);
  }
  c.orb(n,[0xb88a77,0xc79985,0xc48e7d],0,.006,.044,.017,.013,.012,4,0,0,12,8);
  return {jaw,mouth};
 },
 ear:{at:[.16*r,-.003*r,-.02*r],
  form:[(divine?.076:.088)*r,(baby?.197:.205)*r,-1.62,.75,.70,.61,.038,.09],
  tint:[0xaa8278,0xe1aa93,0xe8b69b,0xba8e79,0xc79985],back:ramCream},
 facePaint(c,f,x,y,z){
  const d=abs(x/r),Y=y/r,Z=z/r;
  c.lerp(f.setHex(0xfaf0d8),.67*(1-rise(d,.021,.143))*rise(Z,.041,.2));
  c.lerp(f.setHex(0xe5b7a3),.54*rise(d,.079,.186)*rise(Z,.081,.23)*(1-rise(Y,-.058,.09)));
  c.lerp(f.setHex(0xffefd0),.3*rise(Y,.036,.17));
 },
 faceDetail(c,p){
  ramHorn(c,p,stage);
  const pen=faceStroke(c,p,face);
  pen(divine?0x9e7660:0xc39c80,
   [[.093,.072,.001],[.117,.086,.009],[.143,.088,.011],[.171,.079,.007],
    [.186,.068,.001]].map(a=>a.map(v=>v*r)),6);
 },
 headDetail(c,p){
  const hood=c.group(p,0,.104*r,-.027*r,'额上织绒');hood.scale.setScalar(r);
  c.orb(hood,ramIvory,0,.042,-.067,.226,.143,.174,0,0,0,24,16);
  ramFiber(c,hood,[[-.128,.074,-.068,.056],[-.069,.135,.018,.085],[.051,.139,.103,.086],
   [.105,.079,.152,.066],[.075,.012,.167,.05],[.004,.012,.169,.031],[-.003,.064,.148,0]],ramLockColors,.64);
  ramFiber(c,hood,[[.117,.043,-.063,.033],[.153,.073,.018,.063],[.136,.111,.081,.048],
   [.089,.111,.125,.032],[.052,.09,.13,0]],ramDarkLock,.62);
  if(divine)ramFiber(c,hood,[[-.111,.078,-.151,.044],[-.187,.129,-.159,.054],[-.158,.164,-.102,.047],
   [-.116,.173,-.058,.035],[-.089,.141,-.017,0]],ramLockColors,.72);
 }
 };
}
function ramSkin(v,t,x,y){
 const angle=Math.atan2(y,x),flow=5.8*t-.25*sin(angle*2.7+.9);
 const ripple=.023+.031*pow(.5+.5*cos(TAU*flow),1.87)+.009*cos(angle*8-14*t);
 const d=ripple*rise(t,0,.15)*(1-rise(t,.89,1));
 v.x+=x*d;v.y+=y*d;return v;
}

// 云纱是一张纵向有弧度的透光织面，压金边直接随网格弯曲；根部固定在肩绒内。
function ramCloth(c,parent,stage){
 const T=c.T,geos=[],pieces=[];
 const uniforms={elapsed:{value:0},gust:{value:0}};
 const mat=new T.ShaderMaterial({
  uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:'varying vec2 tile; varying float theta; uniform float elapsed,gust; void main(){tile=uv; vec3 q=position; float k=uv.x*uv.x; float w=sin(elapsed*1.65-uv.x*8.2); q.y+=k*(.077*w+.083*gust*sin(uv.x*7.)); q.x+=k*(.066*sin(elapsed*1.3-uv.x*4.5)+.095*gust); q.z-=.09*gust*k; theta=w; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}',
  fragmentShader:'varying vec2 tile; varying float theta; void main(){float t=tile.x,v=tile.y; float rim=smoothstep(.845,.945,abs(2.*v-1.)); float folds=.5+.5*sin(v*20.+t*9.+theta); float warp=.5+.5*sin(v*137.+3.*sin(t*12.)); float silk=.3+.7*pow(folds,5.); vec3 jade=mix(vec3(.26,.66,.65),vec3(.76,.67,.91),smoothstep(.2,.8,sin(t*7.2+v*1.2)*.48+.5)); jade=mix(jade,vec3(.92,.98,1.),.43*silk+.063*warp); jade=mix(jade,vec3(.91,.75,.45),rim*.91); float a=smoothstep(0.,.143,t)*(1.-smoothstep(.957,1.,t))*(.33+.245*silk+.18*rim); gl_FragColor=vec4(jade,a);}'
 });
 const high=stage===2;
 const routes=high?[
  [[.249,1.229,.351,.023],[.379,1.327,.195,.11],[.498,1.445,-.097,.203],
   [.553,1.552,-.413,.246],[.508,1.717,-.63,.244],[.397,1.808,-.79,.179],
   [.323,1.768,-.997,.113],[.278,1.628,-1.127,.106],[.31,1.539,-1.073,.089],[.34,1.551,-.906,.013]],
  [[.233,1.211,.608,.018],[.352,1.162,.694,.085],[.491,1.041,.54,.146],
   [.545,.946,.228,.208],[.556,.94,-.182,.175],[.524,1.01,-.463,.141],
   [.461,1.09,-.765,.128],[.418,1.061,-.942,.054],[.428,1.073,-1.015,.002]]
 ]:stage===1?[
  [[.173,.862,.299,.014],[.289,.904,.156,.06],[.35,.956,-.157,.101],[.315,1.001,-.399,.14],
   [.198,1.084,-.56,.087],[.149,1.091,-.712,.065],[.136,.998,-.809,.014]]
 ]:[
  [[.183,.756,.297,.008],[.242,.781,.217,.045],[.276,.755,.143,.062],[.303,.721,.044,.058],
   [.29,.689,.011,.036],[.263,.677,.026,.002]]
 ];
 for(const raw of routes){
  const rows=c.compact?21:c.touch?31:48,cols=c.compact?5:9;
  const [X,Y,Z]=raw[0],path=raw.map(([x,y,z,w])=>[x-X,y-Y,z-Z,w]);
  const pos=[],uv=[],ix=[],cam=c.V(.58,.25,.79),dir=c.V(),axis=c.V(),up=c.V();
  for(let i=0;i<=rows;i++){
   const t=i/rows,[x,y,z,wide]=c.A.profile(path,t);
   const p=c.A.profile(path,max(0,t-.004)),q=c.A.profile(path,min(1,t+.004));
   dir.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
   axis.crossVectors(dir,cam).normalize();
   axis.applyAxisAngle(dir,.44*sin(t*11.7)+.23*t);
   up.crossVectors(axis,dir).normalize();
   for(let j=0;j<=cols;j++){
    const f=j/cols,v=f-.5,l=v*wide,k=(sin(f*TAU+t*8)*wide*.111)*sin(PI*t);
    pos.push(x+axis.x*l+up.x*k,y+axis.y*l+up.y*k,z+axis.z*l+up.z*k);
    uv.push(t,f);
    if(i&&j){const k=i*(cols+1)+j;ix.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)}
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(ix);geo.computeBoundingBox();geo.computeBoundingSphere();
  const pivot=c.group(parent,X,Y,Z,'活动云纱');
  const mesh=new T.Mesh(geo,mat);mesh.name='半透织面';mesh.frustumCulled=false;mesh.renderOrder=12;
  pivot.add(mesh);geos.push(geo);pieces.push(pivot);
 }
 return {
  update(t,p,a){uniforms.elapsed.value=t;uniforms.gust.value=p;
   pieces.forEach((g,i)=>{g.rotation.x=.066*sin(t*1.56-i)+.1*p;g.rotation.z=.076*sin(t*1.89-i*.74)+a*.048;});},
  dispose(){mat.dispose();for(const geo of geos)geo.dispose();}
 };
}
function ramBodyDetail(c,b,head,tail,legs,stage,trunk){
 const high=stage===2,grown=stage!==0,groups=[];
 // 丝绒只在足跟连出小束；完整下肢骨链仍是一根连续锥形轮廓。
 for(const {s,shin,lower,fore} of legs){
  const R=high?.044:grown?.037:.035;
  ramFiber(c,shin,[[s*-.006,-lower*.45,-.01,R*.27],[s*.008,-lower*.57,.005,R*.72],
   [s*.016,-lower*.65,.014,R*.84],[s*.017,-lower*.731,.029,R*.62],[s*.021,-lower*.779,.042,0]],
    ramLockColors,fore?.82:.91);
 }
 function layer(s,points,edge){
  const f=c.mirror(b,s);
  const cape=c.group(f,0,0,0,'织绒层');groups.push(cape);
  for(const [z,y,r,stretch,tilt] of points){
   const x=c.on(trunk,y,z,-.022),l=r*stretch;
   const o=c.fixed(cape,x,y,z);o.rotation.x=tilt;
   ramFiber(c,o,[[-.36*r,.3*r,.77*l,.43*r],[-.13*r,.786*r,.19*l,.91*r],
    [.194*r,.76*r,-.43*l,r],[.411*r,.298*r,-.788*l,.81*r],[.532*r,-.293*r,-.833*l,.59*r],
    [.537*r,-.564*r,-.553*l,.46*r],[.517*r,-.362*r,-.264*l,.24*r],[.465*r,-.04*r,-.293*l,0]],
     edge?ramDarkLock:ramLockColors,.61+.1*cos(z*12.2));
  }
 }
 for(const s of sideList){
  if(high){
   layer(s,[[.603,1.238,.197,1.78,-.47],[.394,1.259,.163,1.73,-.84],[.117,1.262,.178,1.67,-.29],
    [-.147,1.178,.167,1.72,.07],[-.4,1.13,.157,1.69,.29],[-.617,1.097,.143,1.55,.59]],false);
   layer(s,[[.503,1.032,.175,1.49,-.77],[.247,.999,.169,1.58,-.34],[.001,.984,.145,1.67,.17],
    [-.234,.984,.159,1.69,.3],[-.472,.943,.127,1.57,.14],[-.683,.934,.102,1.45,.23]],true);
  }else if(grown){
   layer(s,[[.402,.861,.144,1.66,-.42],[.177,.867,.135,1.62,-.21],[-.042,.837,.119,1.67,.08],
    [-.281,.84,.13,1.48,.31],[-.481,.802,.12,1.4,.51]],false);
   layer(s,[[.337,.689,.107,1.63,-.44],[.057,.689,.117,1.58,-.14],[-.224,.662,.121,1.52,.38],[-.459,.653,.099,1.42,.3]],true);
  }else{
   layer(s,[[.321,.763,.108,1.32,-.46],[.134,.744,.101,1.28,-.04],
    [-.091,.741,.103,1.48,.21],[-.289,.707,.102,1.27,.45]],false);
   layer(s,[[.254,.605,.083,1.47,-.68],[.051,.602,.098,1.25,-.16],[-.171,.564,.112,1.27,.31]],true);
  }
 }
 // 从两面肩胛连到前胸，同一片鬣毛分成宽板卷与露梢，保留面部和蹄的留白。
 const {r,y,z}=high?{r:.159,y:1.13,z:.715}:grown?{r:.112,y:.791,z:.502}:{r:.092,y:.686,z:.446};
 const collar=c.group(b,0,y,z,'云肩');
 for(const s of sideList){
  const o=c.mirror(collar,s),slant=s===1?-.14:.08;
  ramFiber(c,o,[[.75*r,1.01*r,-.53*r,.61*r],[1.49*r,.61*r,.14*r,.96*r],[1.46*r,-.17*r,.53*r,r],
   [.94*r,-.77*r,.806*r,.73*r],[.34*r,-.86*r,.75*r,.51*r],
   [.187*r,-.56*r,.62*r,.26*r],[.41*r,-.43*r,.42*r,0]],ramLockColors,.69);
  ramFiber(c,o,[[.7*r,.183*r,-.32*r,.7*r],[1.1*r,-.45*r,.17*r,.83*r],[.81*r,-1.13*r,.59*r,.75*r],
   [.19*r,-1.38*r+slant,.52*r,.53*r],[.18*r,-1.15*r,.33*r,.298*r],[.38*r,-.946*r,.31*r,0]],ramDarkLock,.78);
 }
 const fabric=ramCloth(c,b,stage);
 return {update(t,p,m,a){
  groups.forEach((g,i)=>{g.position.y=.006*sin(2.13*t-i*.67)+p*.014*sin(7.7*t-i*.371)+m*.012*sin(a-i*.817);});
  collar.rotation.x=.034*sin(t*2.2)+.081*p*sin(t*4.3);
  fabric.update(t,p,m);
 },dispose:fabric.dispose};
}
function cloudLamb(stage){
 const high=stage===2,grown=stage!==0;
 const trunk=high?[[-1,.882,.001,.001],[-.879,.926,.225,.221],[-.7,.974,.322,.283],[-.478,.988,.365,.325],
  [-.238,.957,.352,.308],[-.03,.967,.339,.324],[.217,1.019,.358,.386],[.428,1.091,.344,.415],
  [.582,1.153,.284,.419],[.694,1.236,.238,.321],[.756,1.316,.17,.223],[.819,1.347,.002,.002]]:
  grown?[[-.757,.61,.001,.001],[-.656,.638,.178,.182],[-.466,.651,.261,.24],[-.224,.654,.293,.255],
   [0,.661,.273,.237],[.257,.696,.279,.28],[.403,.74,.242,.292],[.502,.805,.197,.229],
   [.591,.877,.132,.165],[.673,.902,.001,.001]]:
  [[-.588,.499,.001,.001],[-.481,.525,.189,.173],[-.329,.544,.251,.225],[-.144,.559,.254,.234],
   [.025,.565,.239,.233],[.209,.583,.235,.259],[.348,.628,.235,.253],[.43,.687,.211,.221],
   [.519,.757,.143,.154],[.579,.779,.002,.002]];
 const [front,back,frontZ,backZ]=high?
  [[.233,.768,.409,.37,.45,1,.112,.08],[.243,.756,-.656,.385,.418,-1,.144,.075],.455,-.678]:
  grown?[[.149,.509,.311,.247,.305,1,.098,.064],[.165,.517,-.471,.266,.289,-1,.109,.063],.35,-.52]:
  [[.132,.398,.252,.183,.245,1,.085,.057],[.145,.413,-.335,.202,.24,-1,.098,.052],.278,-.38];
 return {
 id:'cloudSheep',sign:'羊',label:'织云羊',batch:2,
 title:'未 · 云锦',view:high?-.745:-.68,signature:'织云踏',scale:high?.93:1.04,
 note:high?'青玉盘角绕着金丝，耳边绒毛轻颤，抬蹄间胸前云鬃层层舒展。':
  grown?'青玉角逐渐盘起，抬蹄轻跃时，肩后的薄纱随风舒展。':'小卷角刚露尖，短尾轻颤，歪头时能看清额上的第一束云绒。',
 pivot:high?[.759,-.494]:grown?[.521,-.418]:[.389,-.361],speed:high?.51:grown?.425:.36,
 stride:high?.33:grown?.265:.195,stepHeight:high?.125:.092,frameY:high?1.05:grown?.66:.60,
 cy:high?.518:.52,vfit:high?.67:.72,hfit:.66,tilt:.45,
 warpBody:ramSkin,surface:[55,48,38,38],coat:ramIvory,trunk,
 headAt:high?[0,1.389,.68]:grown?[0,.934,.544]:[0,.805,.469],topY:high?.585:grown?.43:.37,
 ...ramPortrait(stage),
 legs:{front,back,frontZ,backZ,shin:high?[0xe8dbc4,0xccbaa2,0x6a8073,0x3f665e,0x8b9b8a]:ramIvory,joint:ramIvory,
  paw:{type:'hoof',cloven:true,w:high?.098:grown?.081:.069,len:high?.121:grown?.101:.081,h:high?.102:.081,col:ramHoof}},
 tail:{path:high?[[0,1.085,-.785,.083],[.028,1.127,-.937,.106],[.058,1.208,-1.017,.078],[.088,1.238,-.987,.051],[.064,1.233,-.954,0]]:
  grown?[[0,.724,-.622,.049],[.03,.79,-.755,.073],[.04,.862,-.803,.058],[.038,.889,-.779,.033],[.028,.888,-.738,0]]:
  [[0,.627,-.464,.047],[.035,.666,-.562,.063],[.043,.731,-.615,.062],[.036,.764,-.585,.044],[.019,.756,-.548,0]],
  amp:high?.048:.054,kick:.052,coat:ramIvory},
 bodyPaint(c,f,x,y,z,u,q){
  c.lerp(f.setHex(0xcbb7b3),.57*(1-rise(y,high?.62:.382,high?1.025:.63)));
  c.lerp(f.setHex(0xfff0d7),.38*rise(y,high?.932:.525,high?1.28:.82));
 },
 bodyDetail(c,b,head,tail,legs){return ramBodyDetail(c,b,head,tail,legs,stage,trunk);},
 pose(t,p,w,a,look){
  const q=p*sin(t*5.1),f=high?1:.75;
  return {head:-.20*p*f,yaw:.226*p+(grown?.335:.265)*look,pitch:-.083*p+.024*q,
   roll:.112*q+(grown?.061:.127)*look,ear:.143*q+.079*p};
 },
 customFeet(l,s,t){
  const lift=l.fore&&l.s===1?pow(max(0,sin(t*4.03)),2)*s.q:0;
  return [0,(high?.15:.102)*lift,.049*lift];
 }
 };
}
function cloudFiberFinish(model){
  const mats=new Set();
  model.g.traverse(o=>{if(o.isMesh&&o.material.uniforms?.fibers)mats.add(o.material);});
  for(const m of mats){
   // 纤维在局部坐标系采样，转动和换姿势时不漂。单独为化形调整明暗，不影响幼崽或公共材质。
   m.fragmentShader=m.fragmentShader.replace('if(mode<.5)grain*=.55;',`if(mode<.5){
     vec2 fp=vec2(1.54*vLocal.x+.64*vLocal.y, .29*vLocal.z+.036*vLocal.x);
     fp.x+=.018*sin(vLocal.z*17.+vLocal.y*4.);
     float sh=texture2D(fibers,fp).r-.5;
     grain=grain*.24+sh*.22;
   }`).replace('pow(b,2.)*.65+.26*pow(fr,3.)','pow(b,2.)*.34+.21*pow(fr,3.)')
      .replace('(.11+.21*grain)*satin+.22*rim','(.046+.21*grain)*satin+.125*rim')
      .replace('vec3 high=max(col-.79,vec3(0.));',`if(mode<2.5) {
        float bounce=max(0.,dot(n,normalize(vec3(.32,.43,-.87))));
        col+=vec3(.11,.23,.27)*bounce*bounce;
        col=mix(col*vec3(.75,.83,.94),col,clamp(k*.9+.35,0.,1.));
       }vec3 high=max(col-.79,vec3(0.));`);
  }
}
const specs={baby:cloudLamb(0),adult:cloudLamb(1),ascend:cloudLamb(2)};
// 首次出场时请求重塑网格，幼崽、成年与化形共用。加载中沿用原造型，失败可在下次进场重试。
const scriptURL=typeof document!=='undefined'&&document.currentScript?.src;
let job;
function prepare(K,stage){
 if(!Object.hasOwn(specs,stage)||!scriptURL||typeof w.LingZodiacRecast?.cloudsheep==='function')return Promise.resolve();
 if(!job)job=new Promise((resolve,reject)=>{
  const el=document.createElement('script');
  const fail=()=>{clearTimeout(timer);el.onload=el.onerror=null;el.remove();reject(new Error('织云羊造型加载失败'));};
  const timer=setTimeout(fail,8000);
  el.src=new URL('cloud-sheep-ascend.js?v=20261217growth1',scriptURL);
  el.onload=()=>{
   if(typeof w.LingZodiacRecast?.cloudsheep!=='function'){fail();return;}
   clearTimeout(timer);el.onload=el.onerror=null;resolve();
  };
  el.onerror=fail;
  document.head.appendChild(el);
 }).catch(()=>{job=undefined;});
 return job;
}
w.LingPets.cloudsheep={
 prepare,
 label:'织云羊',name:'织云羊',previewYaw:-.68,
 egg:{shell:0xd4cce1,spot:0x998ba6,glow:0xe9d2b8},
 stageNotes:Object.fromEntries(Object.entries(specs).map(([k,v])=>[k,v.note])),
 build(K,stage,opt={}){
  if(!Object.hasOwn(specs,stage))throw Error('未知生肖形态');
  let model;
  if(typeof w.LingZodiacRecast?.cloudsheep==='function'){
   try{model=w.LingZodiacRecast.cloudsheep(K,stage,opt);}catch(e){/* 兼容不支持新材质的客户机 */}
  }
  const fallback=!model;
  if(fallback){
   model=Z.quad(K,stage==='adult'?'baby':stage,opt,specs[stage]);
   if(stage==='ascend')cloudFiberFinish(model);
  }
  const {g,head}=model;
  if(stage==='adult'&&fallback){
   g.scale.x*=1.15;g.scale.y*=1.12;g.scale.z*=1.13;
   head.scale.multiplyScalar(.94);
   model.modelHeight*=1.12;model.centerY*=1.12;model.frameY*=1.12;
   g.updateMatrixWorld(true);
  }
  const run=model.update,release=g.userData.dispose;
  let released=false;
  g.userData.dispose=()=>{
   if(released)return;released=true;
   // 图鉴其后追加的通用道具不属于云羊材质。
   const geo=new Set(),mats=new Set();
   for(const node of [model.racket,model.stars])node?.traverse(o=>{
    if(o.isMesh){geo.add(o.geometry);for(const mat of [].concat(o.material))if(mat!==K.outlineMat)mats.add(mat);}
   });
   for(const x of geo)x.dispose();for(const x of mats)x.dispose();
   release?.();
  };
  model.update=(now,dt,state={})=>{
   if(model.bookBusy||state.act==='lunge')run(now,dt,{...state,prototype:model.bookBusy||state.prototype,act:state.act==='lunge'?'cast':state.act});
   else run(now,dt,state);
  };
  g.userData.zodiacForm=stage;g.userData.zodiacKind='cloudsheep';
  if(stage==='ascend')g.userData.stage=stage;
  return model;
 }
};
})(window);
