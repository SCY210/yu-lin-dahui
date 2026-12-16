/* 行雨龙：三阶独立关节、云檐鳞甲和实时水帘。仅为外观表现。 */
(function(w){
'use strict';
const PI=Math.PI,TAU=PI*2,{sin,cos,min,max,abs,hypot,floor,exp,pow}=Math;
const clamp=(v,l=0,h=1)=>max(l,min(h,v));
const ease=(v,l,h)=>{const a=clamp((v-l)/(h-l));return a*a*(3-2*a)};
const sides=[-1,1];
const configs={
 baby:{
  rank:0,yaw:-.83,scale:1.04,face:.984,
  // 龙首→肩→后腿→翘尾。幼崽动作支点留在四只脚上。
  path:[[-.54,1.04,.22,.141],[-.51,.85,.16,.135],[-.4,.65,.085,.149],[-.23,.49,.035,.178],[.036,.426,.001,.182],[.302,.394,-.011,.141],[.542,.375,-.049,.101],[.716,.433,-.079,.070],[.778,.62,-.091,.045],[.685,.773,-.108,.019]],
  legs:[[.338,-1,.21,.03,.17,.019,-.25],[.338,1,.21,.02,.22,.018,.11],[.561,-1,.20,.02,-.16,.024,-.15],[.561,1,.20,.019,.05,.032,.08]],
  scales:[0x234d4b,0x437b69,0x598d75,0x4c8383,0x315e61],mane:[0x2d5a5d,0x4f8985,0xa0d4c2,0xd4e7d4],belly:0xe9d0ab,
  plates:[[.463,.17,.16,.12],[.587,.15,.13,.09]],water:[0],flow:.163,horns:.57,tail:.77,fly:false,
 },
 adult:{
  rank:1,yaw:-1.04,scale:.88,face:1.01,
  path:[[-.83,1.33,.16,.157],[-.803,1.106,.14,.133],[-.712,.896,.087,.148],[-.515,.669,.026,.186],[-.21,.536,-.035,.199],[.158,.512,-.083,.208],[.526,.485,-.132,.172],[.768,.402,-.16,.125],[1.035,.364,-.232,.101],[1.242,.494,-.284,.067],[1.252,.684,-.332,.042],[1.138,.853,-.37,.024]],
  legs:[[.294,-1,.25,.03,.175,.020,-.27],[.294,1,.295,.265,.379,.035,.17],[.584,-1,.245,.031,-.155,.025,-.13],[.584,1,.217,.024,.083,.01,.15]],
  scales:[0x163c44,0x1e625a,0x48806a,0x2c7273,0x1d5158],mane:[0x163e51,0x306d78,0x5ca7a1,0x9cd8c2],belly:0xd9bf9f,
  plates:[[.43,.29,.238,.14],[.57,.27,.22,.158],[.688,.22,.18,.12]],water:[1,2],flow:.31,horns:.86,tail:1.15,fly:false,
 },
 ascend:{
  rank:2,yaw:-.96,scale:.7,face:1.191,
  // 初始轮廓是完整直立的 S：展开的肩背为上弧，后爪在转折，浪尾不挡前爪。
  path:[[-.66,2.38,.275,.190],[-.777,2.18,.282,.177],[-.866,1.947,.272,.199],[-.733,1.662,.214,.245],[-.45,1.54,.142,.25],[-.096,1.605,.06,.237],[.284,1.783,-.019,.225],[.621,1.817,-.153,.214],[.923,1.685,-.278,.206],[1.086,1.369,-.39,.19],[1.047,1.058,-.453,.185],[.833,.833,-.443,.165],[.448,.748,-.369,.157],[.09,.612,-.21,.134],[-.164,.415,-.036,.115],[-.099,.203,.006,.094],[.19,.137,-.032,.084],[.598,.158,-.074,.063],[.983,.27,-.128,.044],[1.177,.391,-.126,.024]],
  legs:[[.17,-1,.313,1.295,.31,.10,-.31],[.17,1,.335,1.155,.423,.075,.22],[.594,-1,.293,.516,-.083,.024,-.18],[.594,1,.258,.49,.124,.022,.21]],
  scales:[0x234957,0x245d66,0x3e7d6a,0x306e81,0x275674],mane:[0x244963,0x698fa6,0xb9cdd2,0xecefe7],belly:0xe2c7a6,
  plates:[[.297,.654,.322,.124],[.387,.658,.304,.167],[.475,.652,.282,.164]],water:[0,1,2],flow:.483,horns:1.1,tail:1.36,fly:true,
 }
};
function build(K,stage,opt={}){
 const D=configs[stage];
 if(!D)throw Error('行雨龙没有此形态');
 const {THREE:T}=K,compact=!!opt.compact,touch=!!(opt.touch??w.LingMotion?.mobile),blockout=!!opt.blockout;
 const A=w.LingShanhai.atelier(T,stage,compact);
 const {g,body,V,C,group,profile,raw}=A;
 const q=(n,lo)=>compact?n:max(lo,Math.round(n*(touch?.55:.82)));
 const color=blockout?Array(5).fill(0xaeafad):D.scales;
 const mane=blockout?Array(4).fill(0x9c9e9a):D.mane,flank=[color[0],color[1],color[2],color[3]];
 const belly=blockout?0xc1bdba:D.belly,ivory=blockout?[0xcac8c2,0xbfbfba]:[0xbc986e,0xdac6a6,0xf5dfbe];
 const claws=blockout?ivory:[0x816146,0xc3a17b,0xe9c9a2],hornCol=blockout?ivory:[0x795b43,0xb59163,0xe7ca98,0xf3dbad];
 const jades=blockout?mane:[0x203c39,0x316954,0x438378,0x7d9a83];
 const eaveEdge=blockout?ivory:[0x65533b,0xaa895c,0xccab6e,0xab8760];
 const ink=blockout?0x504f4c:0x101c25;
 const size=D.rank;
 const palette=(...c)=>blockout?c.map(()=>0xb8b8b2):c;
 const path=D.path,rig=[],waterMeshes=[],bones=[],rests=[];
 const rows=q([78,100,124][size],56),cols=q([34,39,44][size],24);
 const N=8,fN=compact?5:N;
 const center=t=>{const [x,y,z]=profile(path,t);return V(x,y,z)};
 const tangent=t=>center(min(1,t+.002)).sub(center(max(0,t-.002))).normalize();
 const rAt=t=>max(.012,profile(path,t)[3]);
 const spine=group(body,0,0,0,'行雨龙连续龙脊');spine.userData.part='belly';
 const frames=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,d=tangent(t),neck=1-ease(t,0,.305-size*.067);
  // 脊腹方向从龙首的颈后过渡到背部；在后半段连续传递，不折截面。
  let up=V(0,1-neck*.68,-neck*.78);
  if(i>rows*.45)up.lerp(frames[i-1][1],ease(t,.47,.74)*.97);
  let lateral=V().crossVectors(d,up).normalize();
  if(i&&lateral.dot(frames[i-1][0])<0)lateral.negate();
  let normal=V().crossVectors(lateral,d).normalize();
  frames.push([lateral,normal]);
 }
 const frame=t=>frames[Math.floor(clamp(t)*rows+.5)];
 const oval=(o,p,x,y,z,a,b,c,mode=0,tilt=0,turn=0,n=17,m=14)=>A.oval(o,p,x,y,z,a,b,c,mode,tilt,turn,q(n,8),q(m,6));
 const tube=(o,p,points,dep=1,mode=0,n=12,m=18,up)=>A.tube(o,p,points,dep,mode,q(n,6),q(m,7),up);
 const loft=(o,p,points,n,m)=>A.patch(o,p,q(n,18),q(m,23),0,(t,x,y)=>{
  const [z,cy,a,b]=profile(points,t);return V(x*a,cy+b*y,z);
 });
 function pushGrid(parent,m,n,mode,sample,pal,reverse=false){
  const buf=raw(parent),base=buf.p.length/3,shade=C(0),C0=C(pal[0]),C1=C(pal[1]),C2=C(pal[2]??pal[1]);
  for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
   const u=j/m,v=k/n,pt=sample(u,v);
   buf.p.push(pt.x,pt.y,pt.z);shade.copy(C0).lerp(C1,ease(u,0,.53)).lerp(C2,ease(u,.49,1));shade.toArray(buf.c,buf.c.length);
   buf.g.push(2*v-1,u,mode,.96);
   if(j<m&&k<n){const i=base+j*(n+1)+k,d=n+1;buf.i.push(...(reverse?[i,i+d,i+1,i+1,i+d,i+d+1]:[i,i+1,i+d,i+1,i+d+1,i+d]));}
  }
 }
 function attachAt(t,part,label){
  const base=center(t),node=group(body,...base.toArray(),label);node.userData.part=part;
  const u=t*(fN-1),lo=min(fN-2,floor(u)),a=ease(u,lo,lo+1);
  rig.push({node,base,lo,a});
  return node;
 }
 function deltaAt(q){
  const t=q/(fN-1),amp=(D.fly?.052:.015)+(D.fly?.097:.019)*stride+.09*force;
  const v=offsets[q],theta=phase-t*5.7;
  v.set(amp*sin(theta)*(.37+.57*t),((D.fly?.036:.008)+.052*stride)*cos(theta)+force*.146*pow(1-t,2),amp*cos(theta*.94)*(.37+.61*t));
 }
 const skinIndex=[],skinWeight=[],buf=raw(spine);
 const steps=compact?max(11,Math.round(rows*.28)):rows,segs=compact?max(10,Math.round(cols*.32)):cols;
 const line=Array.from({length:steps+1},(_,i)=>center(i/steps)),lengths=[0],c0=C(0),pal=color.map(C);
 for(let i=1;i<=steps;i++)lengths[i]=lengths[i-1]+line[i-1].distanceTo(line[i]);
 // 首尾各自分节，周向接缝多留一列顶点，避免 0° 和 360° 之间误插入整圈花纹。
 for(let i=0;i<=steps;i++){
  const t=i/steps,z=t*(fN-1),lo=min(fN-2,floor(z)),u=ease(z,lo,lo+1),[left,up]=frame(t),r=rAt(t);
  const a=lengths[i]/lengths[steps],to=t*(pal.length-1),k=floor(to);
  c0.copy(pal[k]).lerp(pal[k+1]||pal[k],to-k);
  for(let j=0;j<=segs;j++){
   const theta=j/segs*TAU,h=cos(theta),lateral=sin(theta),radius=r*(1+.019*sin(TAU*t*10)*cos(3.21*h));
   const p=line[i].clone().addScaledVector(left,radius*lateral*(size===0?1.06:.93)).addScaledVector(up,radius*h);
   buf.p.push(p.x,p.y,p.z);c0.toArray(buf.c,buf.c.length);
   buf.g.push(theta,a,blockout?0:11+size,.92+.08*h);
   skinIndex.push(lo,lo+1,0,0); skinWeight.push(1-u,u,0,0);
   if(i<steps&&j<segs){
    const v=i*(segs+1)+j,next=v+segs+1;buf.i.push(v,v+1,next,v+1,next+1,next);
   }
  }
 }
 const tail=attachAt(1,'tail','浪尾根');
 const tip=tangent(1),axis=V(tip.x*.49,max(.29,tip.y),-.062).normalize(),side=V().crossVectors(axis,V(0,-.08,1)).normalize();
 const fan=group(tail,0,0,0,'收展浪尾');
 const tailCount=compact?(size===2?3:2):4+size;
 for(let j=0;j<tailCount;j++){
  const s=j/(tailCount-1)*2-1;
  const l=D.tail*(.48+(.24-.145*s)*(1-abs(s)*.42)),w0=D.tail*(.115-abs(s)*.035);
  const P=(u,a,d)=>V().addScaledVector(axis,u*l).addScaledVector(side,a*D.tail).add(V(0,0,d));
  const wave=size===2?palette(0x1b515f,0x457f89,0x82b9b1,0xbdcfc5):mane;
  tube(fan,j%3===0?manesAlt(wave):wave,[
   [...P(-.025,.018*s,0).toArray(),.024],
   [...P(.22,.044*s+.018,.025).toArray(),w0*.84],
   [...P(.43,.15*s+.045,.045-s*.05).toArray(),w0],
   [...P(.64,.26*s+.085,.091-s*.052).toArray(),w0*.84],
   [...P(.84,.36*s+.145,.13-s*.055).toArray(),w0*.53],
   [...P(.979,.40*s+.086,.144-s*.055).toArray(),w0*.24],
   [...P(1,.424*s-.008,.151-s*.056).toArray(),.0001]
  ],.324,1,13,25,[0,0,1]);
 }
 function manesAlt(p){return [p[0],p[1],p[3],p[2]]}
 // 每一片是从脊线上长出来的厚檐鳞，三维卷边收成出水嘴。
 const waterMat=new T.ShaderMaterial({
  uniforms:{time:{value:0},gust:{value:0},lite:{value:compact?1:0}},transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'precision mediump float;varying vec2 vUV;uniform float time,gust,lite;void main(){float t=vUV.y,u=vUV.x;float flow=sin(t*39.-time*8.+u*2.7);float strips=pow(abs(sin(u*34.+1.8*t+flow*.31)),4.);float wall=smoothstep(.02,.14,u)*(1.-smoothstep(.85,.98,u));float drop=pow(.5+.5*sin(u*6.4+t*25.-time*9.1),2.);float rest=1.-smoothstep(.62+gust*.15,1.,t);float alpha=rest*wall*(.32+.45*strips+.17*drop);vec3 c=mix(vec3(.28,.65,.79),vec3(.86,.95,1.),.35+.55*strips+.10*flow);gl_FragColor=vec4(c,alpha*(.92+gust*.18));}'
 });
 function waterfall(node,lip,norm,len,width,i){
  const segments=compact?5:12,across=compact?3:8,pa=[],uv=[],ix=[];
  const rib=V().crossVectors(V(0,-1,0),norm).normalize();
  for(let l=0;l<=segments;l++)for(let j=0;j<=across;j++){
   const t=l/segments,u=j/across,r=(2*u-1)*width*(1-.5*t)*.5;
   const uneven=.92+.085*cos((u+i*.92)*11.8);
   const p=lip.clone().addScaledVector(rib,r).addScaledVector(norm,(.023*size+.026)*sin(t*2.5)).add(V(.014*t*t*cos(i+u*5),-len*t*uneven,.017*t*t*sin(i+u*5)));
   pa.push(...p.toArray());uv.push(u,t);
   if(l<segments&&j<across){const c=l*(across+1)+j,next=c+across+1;ix.push(c,next,c+1,c+1,next,next+1)}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pa,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);
  const mesh=new T.Mesh(geo,waterMat);mesh.name='檐口水帘';mesh.userData.fx=true;mesh.raycast=()=>{};mesh.renderOrder=2;
  node.add(mesh);waterMeshes.push({mesh,i});
 }
 const plateNodes=[];
 for(let i=0;i<D.plates.length;i++){
  const [t,len,width,hei]=D.plates[i],[lat,n]=frame(t),d=tangent(t),r=rAt(t);
  const node=attachAt(t,'belly','云檐鳞'+(i+1));plateNodes.push(node);
  const nearest=lat.z>=0?1:-1;
  const origin=center(t),pitch=center(t+.015).distanceTo(center(t-.015))/.03;
  const P=(a,b,h=0)=>{
   const w2=width*(.43+.64*sin(a*PI*.72));
   if(D.fly){
    // 每片顺着脊柱弯曲，并盖住下一片的起点；削薄根部、抬起檐口，像连缀的老瓦。
    const u=t+(a-.56)*len/pitch+.017*b*b*a,[side,up]=frame(u);
    const trace=center(u).sub(origin),curl=pow(abs(b),3.2);
    const rise=rAt(u)*.86+.018+hei*(.14+.62*pow(a,1.5)+.28*curl*a-.29*abs(b)*sin(a*PI));
    return trace.addScaledVector(side,b*w2).addScaledVector(up,rise+h);
   }
   const ridge=r*.72+len*.018+hei*(.16+.76*pow(a,1.68)-.65*pow(abs(b),1.16)*sin(a*PI)+.37*pow(abs(b),3)*a)+h;
   return V().addScaledVector(d,(a-.26)*len*.96+.14*len*b*b*a).addScaledVector(lat,b*w2).addScaledVector(n,ridge);
  };
  const quality=compact?6:q(18,9);
  pushGrid(node,quality,quality,0,(a,b)=>P(a,b*2-1),jades);
  const thick=a=>D.fly ? .015+.021*ease(a,.18,1) : .014*sin(a*PI);
  pushGrid(node,compact?3:q(10,6),compact?4:q(12,6),0,(a,b)=>P(a,b*2-1,-thick(a)*(D.fly?1:sin(b*PI))),flank,true);
  if(D.fly){
   const lip=palette(0x24414a,0x467c79,0x6da296);
   for(const direction of sides){
    pushGrid(node,compact?5:q(15,9),2,0,(a,b)=>P(a,direction,-b*thick(a)),lip,direction===1);
   }
   pushGrid(node,compact?7:q(16,10),2,0,(a,b)=>P(1,a*2-1,-b*thick(1)),eaveEdge);
  }
  for(const s of sides){
   const rim=[];
   for(let j=0;j<=5;j++){const a=j/5;rim.push([...P(a,s,.004).toArray(),sin(a*PI)*(.0043+size*.0016)+.002]);}
   tube(node,eaveEdge,rim,1,1,7,18);
   if(blockout)continue;
   if(!compact&&i>0&&!D.fly){
    // 融入鳞甲的浅青溪槽，不用额外常驻粒子。
    const inner=[];
    for(let j=0;j<=4;j++){const a=j/4;inner.push([...P(a,s*.42,.007).toArray(),.0065*(.1+sin(a*PI))]);}
    tube(node,palette(0x355e67,0x68b8bb,0xb6e6e1),inner,.62,4,7,14);
   }
  }
  if(!blockout&&D.water.includes(i)&&(!compact||i===D.water[0]||size===2&&i===D.water[2])){
   const edge=D.fly?.855:.76;
   waterfall(node,P(edge,nearest*.989,.007),lat.clone().multiplyScalar(nearest),D.flow*(.78+.086*i),width*(compact?.31:.38),i);
  }
 }
 const headBase=attachAt(0,'head','昂首关节'),head=group(headBase,0,0,0,'龙首');
 head.scale.setScalar(D.face);
 const jaw=group(head,0,-.075,.108,'衔口'),mouth=group(head,0,-.111,.505),crest=group(head,0,.2,-.03),top=group(head,0,size===0?.39:.67,-.10);
 const eyes=[],wings=[],whiskers=[],locks=[];
 const outline=size===0?
  [[-.285,.012,.002,.001],[-.212,.055,.151,.135],[-.112,.045,.221,.172],[-.012,.045,.238,.185],[.1,.021,.227,.157],[.197,-.002,.175,.100],[.269,-.026,.146,.069],[.364,-.026,.161,.075],[.439,-.013,.129,.065],[.461,-.017,.002,.002]]:
  size===1?[[-.32,.0,.001,.001],[-.272,.031,.159,.124],[-.137,.045,.219,.168],[-.02,.049,.223,.181],[.092,.014,.206,.158],[.196,-.016,.158,.103],[.332,-.023,.135,.064],[.459,-.009,.143,.075],[.535,-.022,.114,.055],[.556,-.026,.001,.002]]:
  [[-.32,.0,.001,.001],[-.272,.031,.162,.126],[-.137,.045,.23,.17],[-.02,.049,.231,.179],[.092,.019,.212,.158],[.201,-.009,.173,.108],[.319,-.013,.152,.073],[.459,-.011,.168,.083],[.529,-.022,.143,.061],[.556,-.026,.001,.002]];
 function headX(z,y){
  let a=0,b=1;
  for(let i=0;i<15;i++){const t=(a+b)*.5;if(profile(outline,t)[0]<z)a=t;else b=t;}
  const [,cy,rx,ry]=profile(outline,(a+b)*.5);
  return rx*Math.sqrt(max(.019,1-pow((y-cy)/ry,2)));
 }
 loft(head,flank,outline,33,38);
 const cr=raw(head),cream=C(belly),dark=C(blockout?0x8d9393:0x285652),glow=C(blockout?0xa9aea3:0x7c9f7d),tmp=C(0);
 for(let i=0;i<cr.p.length/3;i++){
  const k=i*3,[x,y,z]=[cr.p[k],cr.p[k+1],cr.p[k+2]];
  const trim=ease(z,.18,.46)*(.37+.36*ease(y,.0,.047));
  tmp.fromArray(cr.c,k).lerp(cream,1-ease(y,-.115,-.042))
   .lerp(dark,.44*ease(y,.059,.186)*ease(z,-.056,.269))
   .lerp(glow,trim*.57).toArray(cr.c,k);
 }
 // Closed, sculpted warm jaw; the dark lip is a narrow line, not a row of exposed tusks.
 const short=size===0?.82:1;
 loft(jaw,ivory,[[-.145,.017,.002,.003],[-.1,-.013,.124,.053],[.006,-.025,.163,.061],[.153,-.024,.119,.043],[.243*short,-.017,.125,.032],[.36*short,.004,.142,.037],[.42*short,.029,.099,.022],[.43*short,.031,.001,.001]],17,28);
 const beard=group(head,0,-.132,.263,'颔须');
 const beardColor=blockout?ivory:size===2?[0x48677a,0xa1adab,0xece7d7,0xf2eee3]:[0x5b826e,0xb0b899,0xdaddb8,0xebd2a4];
 const beardCount=compact?2:3+size;
 for(let j=0;j<beardCount;j++){
  const s=(j/(beardCount-1)-.5)*2,h=(.19+.108*size)*(.84+.16*(1-abs(s)));
  tube(beard,beardColor,[[s*.069,.013,-.012,.042],[s*.078,-.075,-.014,.055],[s*.071,-h*.61,-.098,.041],[s*.065,-h*.83,-.202,.034],[s*.096,-h,-.238,.0002]],.49,2,9,18,[0,0,1]);
 }
 const browCol=palette(0x496b4f,0x769471,0x9c9c75,0xcbb489);
 for(const s of sides){
  const mirror=group(head);mirror.scale.x=s;
  if(D.fly){
   // 杏形眼沿同一张龙脸曲面走。微凸虹膜、褐色眼框与上眼睑不再是几颗叠球。
   const z0=.147,y0=.054,x0=headX(z0,y0),eye=group(mirror,x0,y0,z0,'眼骨');eyes.push(eye);
   const rz=.095,ry=.035;
   const at=(t,u,v)=>{
    const z=rz*t*u,y=ry*v*t*(.85+.149*(1-pow(abs(u),3.)))+.155*z;
    return V(headX(z0+z,y0+y)-x0+.0045+.012*(1-t*t),y,z);
   };
   A.patch(eye,palette(0x0d1822,0x75603c,0x292a22),q(15,10),q(38,25),6,at);
   const data=raw(eye),darkEye=C(0x171b1c),amber=C(0xf8a62c),shadowEye=C(0x986125),pupil=C(0x110e15),soft=C(0);
   for(let j=0;j<data.p.length/3;j++){
    const k=j*3,z=data.p[k+2],y=data.p[k+1]-.155*z;
    const dist=hypot((z-.024)/.037,(y+.004)/.037),iris=1-ease(dist,.84,1.05);
    const core=1-ease(hypot((z-.031)/.014,(y+.002)/.036),.75,1.01);
    const mask=ease(data.g[j*4+1],.81,1);
    soft.copy(darkEye).lerp(amber,iris).lerp(shadowEye,iris*.48*ease(y,.003,.038)).lerp(pupil,core*iris).lerp(darkEye,.84*mask);
    soft.toArray(data.c,k);
   }
   const spot=at(.42,.52,.76);
   oval(eye,palette(0xffe6be),spot.x+.006,spot.y,spot.z+.007,.004,.0045,.0067,5,0,0,7,5);
   const faceBlend=palette(0x274938,0x557962,0x8e9b71,0xb7ae89);
   const shield=(z,y,l,r)=>[headX(z,y)+l,y,z,r];
   tube(mirror,faceBlend,[shield(.27,.083,-.008,.004),shield(.217,.086,.009,.023),
    shield(.137,.108,.015,.037),shield(.058,.118,.007,.041),shield(-.032,.142,.004,.035),
    shield(-.127,.184,-.006,.017),shield(-.187,.216,-.002,.0005)],.51,1,13,22,[1,0,0]);
   tube(mirror,palette(0x233d47,0x427362,0x718c70),[shield(.239,.039,.001,.006),shield(.188,.023,.005,.012),
    shield(.101,.013,.008,.013),shield(.024,.022,.003,.008),shield(-.028,.051,.003,.0001)],.65,0,11,18,[1,0,0]);
  }else{
   const eye=group(mirror,.184,size===0?.052:.049,size===0?.12:.139,'眼骨');eyes.push(eye);
   eye.rotation.y=.83;eye.rotation.z=.065;
   const width=size===0?.079:.074,height=size===0?.085:.053;
  oval(eye,palette(0x172326,0x242c20),0,0,.009,width*1.14,height,.042,6,0,0,20,14);
  oval(eye,palette(0x4d380e,0xe3aa38,0xc07d1e),-.015,.004,.032,width*.81,height*.85,.026,4,0,0,18,14);
  oval(eye,ink,-.027,.007,.054,width*(size===0?.40:.32),height*.72,.012,6,0,0,13,9);
  oval(eye,palette(0xffe6bc),-.041,.027,.063,.0102,.0123,.0045,5,0,0,8,7);
  const limit=size===0?.9:1;
   tube(mirror,browCol,[[.088,.099,.25*limit,.005],[.138,.098,.212*limit,.019],[.207,.109,.137,.029],[.256,.132,.066,.032],[.275,.163,-.025,.028],[.278,.188,-.093,.001]],.80,1,11,22);
   tube(mirror,mane,[[.108,-.052,.249*limit,.001],[.143,-.04,.215*limit,.013],[.189,-.041,.16,.019],[.233,-.034,.095,.023],[.26,-.016,-.016,.017],[.27,-.0,-.087,.0003]],.69,1,10,19);
  }
  const limit=size===0?.9:1;
  // 眉骨与唇线都贴住龙首截面，鼻孔保留侧视可读性。
  if(D.fly){
   const noseNear=palette(0x23444c,0x4c7864,0x71987d,0xc0ad83);
   tube(mirror,noseNear,[[.069,.055,.276,.014],[.092,.061,.335,.027],[.12,.06,.414,.036],[.127,.051,.488,.041],[.103,.039,.521,.024],[.072,.011,.546,.001]],.50,1,13,20,[0,1,0]);
   oval(mirror,ink,.13,.025,.507,.031,.018,.024,6,.49,.79,13,11);
  }else oval(mirror,ink,.105,.017,(size===0?.407:.487),.032,.016,.026,6,.22,.68,11,9);
  tube(mirror,[ink,palette(0x483a35)[0]],[[.131,-.073,.463*limit,.004],[.135,-.084,.348*limit,.006],[.12,-.077,.278*limit,.005],[.151,-.097,.187,.007],[.183,-.108,.128,.002]],.77,6,7,17);
  // 雕出紧贴颧骨的鳞脊。小龙只留一层，避免稠密饰件抢表情。
  for(let j=0;j<(compact||size===0?1:3);j++){
   const y=.051-j*.052,x=.202+.008*j,sd=.10-.037*j;
   const jadeFace=palette(0x214c43,0x4c8168,0x789b77,0xabc09a);
   tube(mirror,j===1?flank:jadeFace,[[x-.013,y+.01,sd+.02,.011],[x+.016,y,sd-.022,.022],
    [x+.019,y+.009,sd-.125,.031],[x+.005,y+.023,sd-.223,.024],[x-.03,y+.048,sd-.289,.0001]],.62,1,10,16,[1,0,0]);
  }
  const h=group(mirror,.125,.155,-.16,'鹿角根');
  h.rotation.y=-s*.061;h.scale.setScalar(D.horns);
  tube(h,hornCol,[[0,-.052,0,.047],[.035,.061,-.045,.056],[.101,.145,-.113,.047],[.162,.202,-.253,.041],[.198,.285,-.391,.034],[.186,.407,-.477,.029],[.15,.502,-.522,.022],[.159,.579,-.47,.001]],1,1,14,25);
  tube(h,hornCol,[[.08,.126,-.094,.035],[.102,.24,-.087,.038],[.093,.341,-.107,.023],[.050,.391,-.095,.014],[.025,.377,-.071,.001]],1,1,10,18);
  if(size>0){
   tube(h,hornCol,[[.168,.233,-.275,.031],[.232,.306,-.259,.032],[.26,.392,-.258,.025],[.243,.466,-.215,.013],[.212,.469,-.185,.001]],1,1,11,19);
   tube(h,hornCol,[[.185,.355,-.465,.031],[.251,.378,-.49,.026],[.319,.429,-.526,.024],[.335,.485,-.518,.012],[.306,.528,-.483,.001]],1,1,10,18);
   if(size===2&&!compact)tube(h,hornCol,[[.238,.345,-.26,.021],[.277,.399,-.172,.028],[.278,.47,-.145,.018],[.242,.523,-.147,.001]],1,1,10,15)
  }
  const ear=group(mirror,.179,.077,-.195,'听雨耳');ear.userData.s=s;wings.push(ear);
  tube(ear,mane,[[.009,-.016,.006,.019],[.081,.009,-.014,.058],[.139,.053,-.061,.045],[.206,.073,-.111,.021],[.254,.096,-.081,.0001]],.47,1,10,19,[0,0,1]);
  if(!compact)tube(ear,palette(0x50736a,0x8ca698,0xd5cd9f),[[.071,.005,.012,.009],[.117,.027,-.004,.022],[.164,.055,-.042,.016],[.224,.080,-.075,.0002]],.3,1,9,15,[0,0,1]);
  const whisk=group(mirror,.122,-.036,(size===0?.34:.389),'回旋金须');whiskers.push(whisk);
  const sweep=size===0?.69:size===1?.96:1.105,asym=s>0?1:.86;
  tube(whisk,blockout?ivory:[0x9b7952,0xc7a065,0xe9ce94,0xead8a6],[
   [0,0,0,.015], [.10*sweep,.011,.062,.015], [.22*sweep,-.011,.139,.012],
   [.37*sweep,-.066*asym,.167,.011], [.49*sweep,-.138*asym,.123,.009], [.63*sweep,-.163*asym,.015,.008],
   [.76*sweep,-.08*asym,-.083,.006], [.75*sweep,.061*asym,-.126,.005], [.646*sweep,.126*asym,-.125,.0001]
  ],.93,4,8,32);
  if(size===0&&s===1&&!blockout){
   const drip=group(whisk,.451,.023,-.113,'须尖雨露');
   tube(drip,palette(0xbae3d6,0x80b1bb,0xcef5ee),[[0,.03,0,0],[.008,.018,.003,.012],[.011,-.01,.006,.017],[.004,-.027,.002,.002]],1,4,10,11);
  }
  // 上、中、下三层贴颈鬃束；根和梢有不同厚度，能随昂首自然收展。
  for(let layer=0;layer<(compact?2:3);layer++){
   const L=group(mirror,.145+.014*layer,.113-.106*layer,-.085-.028*layer,'行雨鬃束');locks.push({node:L,s,layer});
   const strands=compact?2:3,l0=(.42+size*.13)*(1-.13*layer);
   if(D.fly){
    // 青底、雾银和背风白梢三层各顺颈后同一个风向；大束舒展，小束补过渡。
    const layerPal=layer===0?palette(0x355d6a,0x7d9ca5,0xd4e1df,0xe9ebe0):
     layer===1?palette(0x244d62,0x4d8995,0x9ec5c8,0xdae2d9):palette(0x27425d,0x6b8495,0xc0caca,0xe3e0d1);
    L.rotation.y=-.14*s;
    for(let j=0;j<2;j++){
     const drift=(s===1?1:.86)*(j===0?1:.83),bend=layer*.095,stem=j*.077;
     tube(L,layerPal,[[-.033,-.027,-.004,.034],[.058,.03-stem,-.084,.078-j*.014],
      [.131+stem,.079-bend,-.253*drift,.091-j*.012],[.165+stem,.104-bend*1.65,-.436*drift,.085-j*.02],
      [.195+stem,.168-bend*1.78,-.60*drift,.061-j*.016],[.137+stem,.241-bend*1.61,-.733*drift,.043-j*.014],
      [.123+stem,.299-bend*1.41,-.797*drift,.0001]],.41,1,15,28,[1,.02,.1]);
    }
    continue;
   }
   for(let j=0;j<strands;j++){
    const u=j/(strands-1),dd=.071*u,amp=s===1?1:.883,drift=u*.12+.02;
    tube(L,layer===0&&size===2?manesAlt(mane):mane,[
     [-.032,-.039*layer,-.008,.020],[.074,.039+dd,-.072,.053],[.128+drift,.063+dd,-l0*.39,.057],
     [.166+drift,.12+dd-.098*layer,-l0*.63*amp,.049],[.155+drift,.146+dd-.124*layer,-l0*.84*amp,.034],
     [.135+drift,.182+dd-.129*layer,-l0*.97*amp,.019],[.117+drift,.239+dd-.16*layer,-l0*amp,.0001]
    ],.45,2,11,24,[1,.04,.12]);
   }
  }
 }

 const legs=[];
 for(let i=0;i<4;i++){
  const [t,s,wid,h,front,endZ,yaw]=D.legs[i],fore=i<2,r=rAt(t),base=center(t);
  // 肩/髋、肘/膝和掌三个局部关节都带网格。掌爪的龙趾展开而非圆球拼接。
  const hip=attachAt(t,'belly',fore?'龙肩':'龙髋');
  const limb=group(hip,s*r*.53,-r*.09,s*.073,'龙臂');
  const bend=group(limb,s*wid*.42,(h-base.y)*.46,front*.36+endZ,'屈肘');
  const paw=group(bend,s*wid*.29,(h-base.y)*.54,front*.64,'四龙趾');
  for(const o of [limb,bend,paw])o.userData.part='belly';
  const big=(fore?1:.89)*(size===0?.78:size===1?1:1.21);
  const a=bend.position,b=paw.position;
  tube(limb,flank,[[0,.036,-.02,.080*big],[a.x*.18,a.y*.17,a.z*.15,.141*big],[a.x*.52,a.y*.36,a.z*.54,.122*big],[a.x*.91,a.y*.82,a.z*.92,.084*big],[a.x*1.03,a.y*1.1,a.z*1.03,.076*big]],.96,0,14,20,[0,0,1]);
  tube(bend,flank,[[-a.x*.18,-a.y*.21,-a.z*.16,.079*big],[0,0,0,.085*big],[b.x*.24,b.y*.24,b.z*.30,.077*big],[b.x*.67,b.y*.67,b.z*.71,.061*big],[b.x,b.y*1.05,b.z*1.05,.049*big]],.80,0,12,18,[0,0,1]);
  oval(paw,flank,0,-.014,.038,.102*big,.063*big,.10*big,0,0,0,13,12);
  for(const j of [-1,0,1]){
   const x=j*.073*big,l=big*(1-.07*abs(j));
   tube(paw,flank,[[x*.22,.013,.047,.046*l],[x*.64,-.016,.103*l,.046*l],[x*.95,-.027,.15*l,.033*l],[x*1.1,-.038,.169*l,.023*l]],.84,0,10,14);
   tube(paw,claws,[[x*.95,-.034,.162*l,.022*l],[x*1.19,-.039,.212*l,.023*l],[x*1.21,-.062,.224*l,.016*l],[x*1.19,-.087,.221*l,.0001]],.84,4,9,13);
  }
  tube(paw,claws,[[-s*.043,-.021,.033,.031*big],[-s*.095,-.022,-.014,.038*big],[-s*.116,-.072,-.039,.018*big],[-s*.123,-.101,-.008,.0001]],1,4,9,13);
  if(size>0){
   const colors=size===2?mane:[flank[0],flank[1],mane[1],mane[2]];
   tube(bend,colors,[[0,.014,.003,.05*big],[s*.059,.042,-.067,.055*big],[s*.087,.072,-.147,.046*big],[s*.124,.093,-.206,.032*big],[s*.131,.137,-.279,.0001]],.47,2,10,16,[1,0,0]);
  }
  paw.rotation.y=yaw+(fore?-.39:0);legs.push({limb,bend,paw,fore,s,yaw});
 }
 const hand=group(legs[1].paw,0,0,.138,'叼持锚点');
 const atlas=A.finish(),old=spine.children.find(o=>o.isMesh),geo=old.geometry,mat=old.material;
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));
 const skinned=new T.SkinnedMesh(geo,mat);skinned.name='分节蒙皮长脊';spine.remove(old);spine.add(skinned);
 const skinB=geo.boundingBox.clone().expandByScalar(D.fly?.12:.059);skinned.userData.poseBounds=skinB;skinned.frustumCulled=false;
 for(let i=0;i<fN;i++){
  const a=new T.Bone(),base=center(i/(fN-1));a.position.copy(base);a.name='龙脊-'+i;
  skinned.add(a);bones.push(a);rests.push(base);
 }
 const skeleton=new T.Skeleton(bones);
 skinned.updateMatrixWorld(true);skinned.bind(skeleton);
 // 与现有兽图集共用光照；本地扩展龙专用鳞片和蒙皮，避免污染其它灵宠。
 mat.vertexShader=mat.vertexShader
  .replace('attribute vec4 gait;', '#include <skinning_pars_vertex>\n attribute vec4 gait;')
  .replace('vec4 mv=modelViewMatrix*vec4(position+shift,1.);', 'vec3 transformed=position; vec3 objectNormal=normal;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <skinning_vertex>\n vec4 mv=modelViewMatrix*vec4(transformed+shift,1.);')
  .replace('vN=normalMatrix*normal;', 'vN=normalMatrix*objectNormal;');
 const bellyRGB=C(belly).toArray().map(x=>x.toFixed(5)).join(',');
 mat.fragmentShader=mat.fragmentShader.replace('if(mode>8.5){',[
  'if(mode>10.5){',
  ' float age=mode-11.; float a=u*.15915494, depth=cos(u), belly=1.-smoothstep(-.76,-.55,depth);',
  ' float nCirc=14.+2.*age, nLong=27.+10.*age;',
  ' float row=floor(t*nLong); vec2 xy=vec2(fract(a*nCirc+.5*mod(row,2.))-.5,fract(t*nLong));',
  ' float y=xy.y, ridge=y-min(.98,3.8*xy.x*xy.x);',
  ' if(ridge<0.){xy.x=fract(a*nCirc+.5*mod(row+1.,2.))-.5;ridge=1.+y-min(.98,3.8*xy.x*xy.x);}',
  ' float span=max(fwidth(a*nCirc),fwidth(t*nLong));float aw=max(.049,min(.18,span*.81));float clear=1.-smoothstep(.37,.91,span);',
  ' float seam=(1.-smoothstep(.021,.039+aw,abs(ridge-.025)))*clear;',
  ' float contour=(1.-smoothstep(.08,.38,ridge))*(1.-smoothstep(.22,.5,abs(xy.x)));',
  ' vec3 base=sqrt(max(vC,vec3(.0001)))*(.42+.57*k); vec3 dark=base*vec3(.53,.66,.68); vec3 jade=base*(.983+contour*.12)+vec3(.018,.035,.035)*contour;',
  ' float edgeGold=(.19+.1*age)*smoothstep(.18,.65,depth)*(.66+.34*sin(t*92.));',
  ' col=mix(jade,mix(dark,vec3(.6,.432,.224)*(.48+.42*k),edgeGold),seam*.86);',
  ' float bellyRib=smoothstep(.8,1.,fract(t*nLong*.81));',
  ' vec3 cream=sqrt(vec3('+bellyRGB+')); vec3 bellyTone=cream*(.36+.63*k)*(1.-.185*bellyRib)+vec3(.062,.063,.055)*b;',
  ' col=mix(col,bellyTone,belly);',
  '}else if(mode>8.5){',
 ].join('\n'));
 mat.extensions.derivatives=true;mat.needsUpdate=true;
 let elapsed=0,phase=.61,stride=0,force=0,scan=0,motion=null;
 const offsets=rests.map(()=>V());
 const signature=['挂露抬爪','回首引溪','云檐垂雨'][size];
 function bookMotion(action){
  if(action==='idle'){motion=null;return true}
  const durations={look:2.28,walk:3.34,signature:3.25};
  if(!Object.hasOwn(durations,action))return false;
  motion={action,t:0,len:durations[action]};return true;
 }
 function update(now,dt=.016,s={}){
  dt=clamp(dt,0,.08);elapsed+=dt*(s.sleep?.27:1);
  const momentum=1-exp(-11*dt);
  let cue=0,act='';
  if(motion){
   motion.t+=dt;act=motion.action;
   cue=ease(motion.t,0,.41)*(1-ease(motion.t,motion.len-.82,motion.len));
   if(motion.t>=motion.len)motion=null;
  }
  const gait=act==='walk'?cue:clamp(abs(s.walkSpeed||0)*1.25,0,1);
  stride+=(gait-stride)*momentum;
  force+=((act==='signature'?cue:s.act==='cast'||s.act==='lunge'?.84:0)-force)*momentum;
  scan+=((act==='look'?cue:0)-scan)*momentum;
  phase+=dt*(s.sleep?.5:1.75+5.25*stride+force*.44);
  for(let i=0;i<fN;i++){deltaAt(i);bones[i].position.copy(rests[i]).add(offsets[i]);}
  for(const a of rig)a.node.position.copy(a.base).addScaledVector(offsets[a.lo],1-a.a).addScaledVector(offsets[a.lo+1],a.a);
  headBase.rotation.set(-.021+cos(phase)*.034-force*.135,D.yaw+.045*sin(phase)+(.52*scan+.28*force)*sin(elapsed*2.727),-.019+.041*cos(phase)+.085*scan*sin(elapsed*2.1));
  fan.rotation.x=.063*cos(phase-1.6)+force*.28;
  fan.rotation.y=.204*sin(phase-1.8)-stride*.16;
  fan.rotation.z=.124*sin(phase-.89)+force*.19;
  for(let i=0;i<locks.length;i++){
   const {node,layer,s}=locks[i],x=phase-1.16*layer+.9*s;
   node.rotation.set(.087*sin(x)+.10*force,.079*cos(x)+s*.152*force,.043*sin(x+.6)*s);
  }
  for(let i=0;i<2;i++){
   const h=phase+.99*i;
   whiskers[i].rotation.set(.105*sin(h+.6)-.145*force,.086*cos(h)*(.5+stride),.085*cos(h-.2)+.052*force);
   if(motion||s.prototype){
    const blink=(elapsed+.29)%3.83;
    eyes[i].scale.y=s.sleep?.12:blink<.115?.09+.9*abs(blink/.0575-1):1;
    wings[i].rotation.z=.095*cos(h)*sides[i];
   }
  }
  if(motion||s.prototype)jaw.rotation.x=.005+force*.235;
  for(const [i,l] of legs.entries()){
   const {limb,bend,paw,s,fore,yaw}=l;
   const beat=sin(phase+(i===0||i===3?0:PI));
   const legUp=max(0,beat)*stride;
   const reach=force*(fore?(s>0?1:.66):-.26);
   limb.rotation.set(-.055*stride+beat*stride*.45-.38*reach,0,s*(.045*cos(phase)*Number(D.fly)+.164*reach));
   bend.rotation.set(.44*legUp+.28*reach+.075*cos(phase+i)*Number(D.fly),0,.068*s*force);
   paw.rotation.x=.045*cos(phase+i)+.24*stride*beat+.25*reach;
   paw.rotation.y=yaw+(fore?-.39:0)-.12*reach;
  }
  waterMat.uniforms.time.value=elapsed;
  waterMat.uniforms.gust.value=force;
 }
 g.scale.setScalar(D.scale);
 g.name='行雨龙·云檐承雨';g.userData.zodiac='rainDragon';g.userData.zodiacKind='raindragon';g.userData.zodiacForm=stage;g.userData.raindragonRevision='rain-eaves-v2';
 g.userData.raindragonRig={joints:bones.length,feet:legs.length,plateCount:plateNodes.length,outlets:waterMeshes.length,compact};
 let disposed=false;
 g.userData.dispose=()=>{
  if(disposed)return;disposed=true;
  const mats=new Set(),geom=new Set();
  g.traverse(o=>{if(o.isMesh){geom.add(o.geometry);for(const a of [].concat(o.material))if(a!==K.outlineMat&&a!==mat&&a!==waterMat)mats.add(a);}});
  for(const o of geom)o.dispose();for(const o of mats)o.dispose();
  atlas.dispose();waterMat.dispose();if(skeleton.dispose)skeleton.dispose();else skeleton.boneTexture?.dispose();
 };
 update(0,.016,{prototype:true});
 const stand=K.bounds(g);g.position.y=D.fly?.083:.005-stand.min.y;
 const range=K.bounds(g),modelHeight=range.max.y-range.min.y;
 const framing=new T.Box3(),turn=new T.Matrix4(),span=V(),middle=V(),view={x:0,y:0,z:0,targetY:0,targetZ:0};
 let oldAspect=0,oldYaw=10;
 function bookView(aspect,yaw){
  if(oldAspect!==aspect||abs(oldYaw-yaw)>.009){
   oldAspect=aspect;oldYaw=yaw;
   framing.copy(range).applyMatrix4(turn.makeRotationY(yaw)).getSize(span);framing.getCenter(middle);
   view.x=middle.x;view.y=middle.y+span.y*.22;
   view.z=5.72+max(0,span.x/(.62*max(.52,aspect))-4.96);view.targetY=middle.y;view.targetZ=middle.z;
  }
  return view;
 }
 return {g,body,head,tail,eyes,wings,blush:[],jaw,mouth,crest,top,hand,hover:D.fly,lift:0,
  centerY:range.min.y+modelHeight*.46,frameY:range.min.y+modelHeight*.51,modelHeight,
  walkYaw:0,forwardYaw:D.yaw,headDown:.16,lookK:.69,bouncy:.54,footprint:size===0?.72:.90,
  bookView,bookMotion,update,get bookBusy(){return motion!==null;},prototypeFx:{signature,legs}
 };
}
(w.LingPets??={}).raindragon={
 name:'行雨龙',label:'行雨龙',egg:{shell:0x75b9bc,spot:0x3e7d86,glow:0xa8e4ed},previewYaw:0,
 stageNotes:{baby:'小角挂露，四爪踩实，抬首听雨。',adult:'脊鳞上翘如瓦檐，回首便引来一线清流。',ascend:'盘云昂首，玉鳞承雨，三道水帘沿云檐落下。'},
 build
};
})(window);
