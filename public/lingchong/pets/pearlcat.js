/* 珍珠灵猫 · 三态共用分片曲面与骨骼。长纱散珠跟随同一片网格的形变，不请求外部贴图。 */
(function(){
 'use strict';
 const pets=window.LingPets ||= Object.create(null);
 function build(K,stage,options={}){
 if(!['baby','adult','ascend'].includes(stage))throw new Error('珍珠灵猫没有这个形态');
 const T=K.THREE,baby=stage==='baby',adult=stage==='adult',ascend=stage==='ascend';
 const size=new T.Vector3(...(baby?[.64,.63,.74]:adult?[.84,.85,.9]:[1,1,1]));
 let skeleton;

 const {sin:S,cos:C,PI,abs:A,max,min,pow}=Math,tau=2*PI,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=(v)=>new T.Color(v),mix=(a,b,t)=>a+(b-a)*t,clamp=x=>max(0,min(1,x));
 let seed=213;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function joint(p,n,x=0,y=0,z=0){const j=new T.Bone();j.name=n;j.position.set(x,y,z);j.rotation.order='ZXY';p?.add(j);return j}
 const root=joint(null,'Pearl'),trunk=joint(root,'Spine'),head=joint(trunk,'Head',192,299,74),legs=[],ears=[],eyes=[],wings=[],train=[];
 const blinkL={value:V()},blinkR={value:V()},ut={value:0}, ug={value:0}, shut={value:0};
 const vert=[
 '#include <skinning_pars_vertex>',
 'varying vec4 clearEye;',
 'attribute vec4 tint;attribute vec3 wind;varying vec4 col; varying vec2 uv0;varying vec3 N;',
 'uniform vec3 tether;',
 'uniform vec3 glintL;uniform vec3 glintR;uniform float now;uniform float greeting;uniform float shut;varying float eyeV;varying float flank;',
 'void main(){col=tint;uv0=uv;vec3 objectNormal=normal;vec3 transformed=position;',
 '#include <skinbase_vertex>',
 '#include <skinnormal_vertex>',
 '#include <skinning_vertex>',
 'N=normalize(normalMatrix*objectNormal);vec3 p=transformed;',
 'clearEye=vec4(0.);eyeV=0.;flank=wind.z;',
 'if(tint.w>7.5&&tint.w<9.5){p+=mat3(skinMatrix)*(wind*shut+vec3(0.,0.,.84*4.*shut*(1.-shut)*uv.y));}else if(tint.w>3.5&&tint.w<4.5)eyeV=wind.y;',
 'else if(wind.x!=0.){float a=now*1.35+wind.y; p+=wind.x*vec3(sin(a)*.58,cos(a*.93)*wind.z+.6*greeting,sin(a*1.12-.2)*1.5);}',
 'if(abs(tint.w-.2901)<.00004)p+=mat3(skinMatrix)*tether*(1.-smoothstep(.0,.48,uv.y));',
 'if(tint.w< -2.||abs(tint.w-.2901)<.00004){vec3 a=(modelViewMatrix*vec4(p,1.)).xyz;vec3 b=(viewMatrix*vec4(glintL,1.)).xyz;vec3 c=(viewMatrix*vec4(glintR,1.)).xyz;clearEye=vec4(a.xy-b.xy,a.xy-c.xy)/max(.000001,length(modelMatrix[0].xyz));eyeV=smoothstep(13.,22.,min(length(clearEye.xy),length(clearEye.zw)));}',
 'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'
 ].join('\n');
 const frag=[
 'varying vec4 clearEye;',
 'varying vec4 col;varying vec2 uv0;varying vec3 N;uniform float shut;varying float eyeV;varying float flank;',
 'vec3 light(vec3 n,vec3 c,float m){',
 ' float key=clamp(dot(n,vec3(.62,.54,.56))*.6+.46,0.,1.);',
 ' float back=pow(max(0.,dot(n,normalize(vec3(-.84,.32,-.22)))),2.);',
 ' float edge=pow(1.-clamp(n.z,0.,1.),3.);',
 ' vec3 shade=mix(vec3(.52,.416,.396),vec3(1.,.98,.97),key);',
 ' vec3 t=c*shade+edge*vec3(.158,.129,.116)+back*vec3(.275,.228,.2);',
 ' float spot=max(0.,dot(n,normalize(vec3(-.26,.45,.86))));',
 ' float strip=pow(max(0.,dot(n,normalize(vec3(.7,.36,.57)))),14.);',
 " if(m>13.5){",
 " float q=abs(2.*uv0.x-1.);float v=uv0.y; float pleat=sin(q*14.+v*3.1+sin(q*9.));",
 " t=c*(.74+.23*key+.044*pleat)+vec3(.17,.13,.115)*pow(v,5.)+vec3(.118,.065,.044)*pow(q,4.)+vec3(.124,.114,.103)*pow(spot,5.);",
 " }else if(m>12.5){",
 " float flicker=sin(n.x*8.+n.y*6.-n.z*4.);",
 " t=c*(.29+.48*key+.106*flicker)+vec3(.37,.31,.29)*pow(spot,18.)+vec3(.413,.328,.277)*strip+vec3(.51,.413,.321)*pow(max(0.,1.-n.z),1.68);",
 " t+=vec3(.52,.39,.25)*pow(max(0.,dot(n,normalize(vec3(.12,-.71,.89)))),32.);",
 " }else if(m>11.5) {",
 " float wav=sin(n.x*5.-n.y*6.+.3); float fres=pow(max(0.,1.-n.z),1.2);",
 " t=c*(.29+.47*key+.126*wav)+vec3(.57,.4,.27)*(pow(spot,28.)+strip*.72)+vec3(.51,.42,.35)*fres;",
 " t+=vec3(.44,.36,.25)*pow(max(0.,dot(n,normalize(vec3(.07,-.63,.88)))),38.);",
 " } else if(m>10.5) {",
 " float lower=pow(max(0.,.37-n.y*.79+.12*n.x),1.3); float pearl=pow(max(0.,1.-n.z),1.24);",
 " t=c*(.64+.17*key)+vec3(.123,.167,.206)*pow(spot,4.)+vec3(.021,.055,.074)*pow(max(0.,n.x+.19),3.);",
 " t=mix(t,vec3(.595,.302,.211),smoothstep(.18,1.,lower)*.47);",
 " t+=vec3(.24,.23,.21)*pearl+vec3(.39,.43,.48)*pow(spot,86.)+.076*strip+vec3(.15,.077,.089)*pow(max(0.,-n.y),6.)+vec3(.14,.125,.11)*pow(max(0.,dot(n,normalize(vec3(.29,.64,.79)))),37.);",
 " } else if(m>9.5) {",
 " float v=uv0.x*2.-1.;float y=uv0.y; float lace=pow(abs(sin(v*12.7+y*.8+.43*sin(v*5.2-y))),14.);",
 " t=c*(.76+.18*key+.038*lace)+vec3(.095,.064,.04)*pow(abs(v),4.)+vec3(.12,.09,.04)*pow(y,5.);",
 " t+=vec3(.076,.072,.062)*pow(spot,4.);",
 " }",
 ' else if(m>1.5&&m<2.5) {t=c*(.48+.38*key+.15*sin(n.y*13.+n.x*6.))+pow(spot,24.)*.84+strip*.6+edge*.38+back*.56;}',
 ' else if(m>2.5&&m<3.5) {t=c*shade*.94+vec3(.145,.169,.212)*pow(spot,3.)+pow(spot,54.)*.61+strip*.22+edge*.31+back*.30+vec3(.09,.036,.015)*pow(max(0.,-n.y),5.);}',
 ' else if(m>3.5&&m<4.5){vec2 p=(uv0-.5)*2.;float r=length(p);float an=atan(p.y,p.x);',
 '   float low=1.-smoothstep(-.95,.47,p.y);',
 '   vec3 iris=mix(vec3(.288,.157,.129),vec3(.559,.42,.336),low);',
 '   iris+=.006*sin(48.*an+6.6*r)+.005*sin(91.*an-r*5.);',
 '   iris=mix(vec3(.182,.108,.085),iris,smoothstep(.299,.57,r));',
 '   iris=mix(iris,vec3(.314,.185,.134),smoothstep(.743,.963,r));',
 '   iris=mix(iris,vec3(.748,.532,.467)*(.73+.27*low),smoothstep(.923,1.139,r));',
 '   float sheen=exp(-19.*dot(p-vec2(-flank*.24,.34),p-vec2(-flank*.24,.34)));',
 '   t=iris+vec3(.021,.025,.024)+.184*sheen;',
 '   t+=vec3(.503,.535,.551)*(1.-smoothstep(.038,.177,length(p-vec2(-flank*.26,.275))));',
 '   t+=.117*exp(-125.*dot(p-vec2(.438,.221),p-vec2(.438,.221)));t+=.066*exp(-171.*pow(abs(length(p-vec2(0.,-.102))-.532),2.))*smoothstep(.078,.39,p.y);',
 '   t+=vec3(.026,.019,.016)*smoothstep(.11,.76,-p.y);',
 '   t*=1.-.179*smoothstep(.56,.966,eyeV);t+=vec3(.063,.044,.032)*(1.-smoothstep(.03,.41,abs(r-.78)))*smoothstep(.1,.77,-p.y);',
 ' }',
 ' else if(m>6.5&&m<8.5){float k=clamp(dot(n,vec3(.34,.43,.815))*.5+.485,0.,1.);',
 '   vec2 f=uv0;float wave=f.x*5.1+f.y*(.24+.64*sin(f.y*.097))+2.*sin(f.x*.32+f.y*.51);',
 '   float grain=.0031*(sin(wave*1.14)+sin(wave*1.88+1.6)+sin(wave*.4+1.));',
 '   t=c*mix(vec3(.676,.586,.548),vec3(.998,.978,.976),k)+edge*vec3(.116,.095,.073)+vec3(grain);if(m>7.5)t=mix(t,vec3(.804,.605,.535),.66*shut*uv0.y);',
 '   if(m<7.5&&f.y<7.&&f.y> -33.){',
 '    float x=abs(f.x);float z=f.y+8.32;',
 '    float blue=exp(-pow(x*.111,2.)-pow(abs(z)*.195,2.));',
 '    float top=clamp(1.0+.174*z,.22,1.12);',
 '    float nose=exp(-pow(x*.227/top,3.8)-pow(abs(z+.19)*.314,3.61));',
 '    float naris=exp(-pow(abs(x-2.53)*1.044,2.)-pow(abs(z+.026)*1.04,2.));',
 '    float seam=exp(-pow(x/1.05,2.)-pow(abs(z+4.89)/3.83,2.));',
 '    float mouth=exp(-pow(x/8.31,2.)-pow(abs(f.y+17.14+x*.38)/.82,2.));',
 '    float heart=exp(-pow(x/1.79,2.)-pow(abs(f.y+17.29)/1.34,2.));',
 '    t=mix(t,vec3(1.,.774,.724),blue*.211);',
 '    t=mix(t,vec3(1.,.653,.598),nose*.74);',
 '    t=mix(t,vec3(.813,.355,.281),naris*.67);',
 '    t=mix(t,vec3(.753,.401,.349),seam*.145+heart*.26+mouth*.261);',
 '   }',
 ' }',
 ' else if(m>8.5&&m<9.5){t=c*(.89+.10*key);if(uv0.y<.99)t=mix(t,vec3(.474,.267,.24),smoothstep(.72,.955,shut));}',
 ' else if(m>4.5&&m<5.5) t=c;',
 ' else if(m>5.5) t+=.11*pow(spot,4.)+vec3(.095,.067,.012)*strip;',
 ' else if(m<1.5){float ph=uv0.x*709.+sin(uv0.y*14.+uv0.x*51.)*2.7; float g=sin(ph*3.1)+sin(ph+uv0.y*24.)+.5*sin(ph*1.49);',
 ' t*=.989+.012*g*clamp(2.-fwidth(ph),.18,1.);t+=vec3(.036,.024,.021)*pow(max(0.,dot(n,vec3(-.2,.3,.93))),7.);}',
 ' return t;}',
 'void main(){vec3 n=normalize(N);if(n.z<0.)n=-n;',
 ' float m=col.a;vec3 c=light(n,col.rgb,m);float alpha=1.;',
 'if(m>3.5&&m<4.5&&(eyeV<.285*shut||eyeV>1.-.715*shut||shut>.991))discard;',
 '#ifdef SHEER',
 ' float across=uv0.x;float along=uv0.y;float edge=max(0.,abs(2.*across-1.));float angular=1.-abs(n.z);',
 ' float ridges=sin(across*22.+along*7.+.95*sin(along*6.));float line=pow(abs(sin(across*20.+along*5.+sin(along*6.))),18.);',
 ' float shine=pow(max(0.,dot(n,normalize(vec3(.12,.77,.62)))),9.);',
 ' c=col.rgb*(.81+.16*n.y+.071*ridges)+vec3(.051,.055,.073)+.195*shine+.184*angular+.054*line+vec3(.085,.062,.047)*pow(abs(ridges),4.);',
 ' float rim=smoothstep(.88,.996,edge);c=mix(c,vec3(1.,.902,.805),.68*rim);',
 ' if(m>1.){',
 ' float strand=across*17.+1.8*along+.9*sin(along*4.+across*11.);',
 ' float hairs=sin(strand*2.7)*.44+sin(strand*4.6+.5)*.24+sin(strand*1.23)*.32;',
 ' float end=smoothstep(.04,.31,along)*(1.-smoothstep(.76+.16*hairs,1.,along));',
 ' float f=pow(clamp(1.-edge*edge,0.,1.),.58);',
 ' c=col.rgb*(.82+.14*n.y+.092*along+.034*hairs+.04*angular+.067*edge)+.056*shine;',
 ' c=mix(c,vec3(1.,.945,.84),.43*pow(angular,2.)+.07*max(0.,hairs));',
 ' alpha=min(.99,(m-1.)*end*f*(.90+.21*hairs+.13*along));',
 ' }else{alpha=min(.97,m+.085*line+.23*rim+.18*angular+.15*shine+.064*ridges);}',

 " if(m<0. && m> -2.){",
 " float u=across-.5;float v=along;float core=u+.022*sin(v*7.7);",
 " float wid=max(.007,fwidth(core)*.74);float mid=1.-smoothstep(.003,.007+wid,abs(core));",
 " float branching=(v-.32*pow(abs(core)*2.,.84)+.028*sin(7.*v+3.*u))*18.;",
 " float lace=pow(abs(cos(branching)),26.)*smoothstep(.02,.2,abs(u))*(1.-smoothstep(.24,.489,abs(u)));",
 " float fiber=pow(max(0.,cos(across*36.+.92*sin(v*8.+across*4.))),7.);",
 " float luster=pow(max(0.,dot(n,normalize(vec3(.41,.19,.89)))),8.);",
 " if(m>-.999){",
 " float crest=clamp(mid*.57+lace*.46+rim*.81,0.,1.);",
 " float fold=cos(v*9.+u*4.4+sin(u*2.)*5.);",
 " float narrow=pow(max(0.,sin(15.*u+v*4.+fold)),18.);",
 " c=col.rgb*(.73+.15*n.y+.055*fiber+.155*fold)+vec3(.123,.078,.073)+vec3(.069,.092,.146)*luster+.089*angular;",
 " c=mix(c,vec3(.995,.87,.726),crest)+(.134*narrow+.116*shine);",
 " alpha=min(.91,-m*.77+.047*fiber+crest*.48+.155*angular+.106*shine+.131*(1.-v)+narrow*.22);",
 " }else{",
 " float k=-m-1.;float thread=sin(61.*u+v*5.+sin(13.*u-4.*v)*.6);float ripples=.48*sin(14.*u+6.*v)+.52*cos(21.*u-2.*v);",
 " float bend=cos(17.*u+12.*v+3.*sin(v*15.+k*8.)+.3*sin(24.*u-12.*v));",
 " float filament=exp(-19.*bend*bend)*smoothstep(.06,.73,v);",
 " float piping=1.-smoothstep(.009,.013+fwidth(edge)*.81,abs(edge-.982));",
 " float slip=smoothstep(.15,.95,abs(n.x-.31*n.y)+.3*angular);",
 " float stream=sin(v*29.+u*4.+sin(u*29.-v*38.)*.69-k*4.);",
 " float eddy=.5+.5*stream;",
 " float laceWarp=sin(95.*u+v*21.+1.2*sin(72.*v))+sin(36.*u-131.*v+k*25.+2.7*sin(u*13.+v*11.));",
 " float fleck=smoothstep(1.37,1.98,laceWarp)*smoothstep(.21,.72,v)*smoothstep(.26,.64,abs(u)+.14*eddy)*smoothstep(.17,.61,abs(n.x)+abs(n.y));",
 " float gild=clamp(pow(eddy,6.)*filament*.76+.59*piping+.21*slip+fleck*.98,0.,1.);",
 " float prism=(.5+.5*sin(u*11.+v*16.+k*14.))*pow(max(0.,luster+.24*n.y),2.);",
 " c=col.rgb*(.78+.115*n.y+.088*ripples+.028*thread+.126*bend)+vec3(.084,.052,.059)+.081*angular+vec3(.043,.079,.164)*prism+.11*shine;",
 " c=mix(c,vec3(1.,.884,.734),clamp(.19*rim+.77*gild,0.,1.));",
 " c+=vec3(.205,.216,.2)*pow(max(0.,ripples+.113*eddy),4.)+vec3(.071,.109,.147)*slip;",
 " c+=vec3(.44,.49,.59)*fleck; alpha=min(.94,k*.8+.29*fleck+.085*luster+.109*angular+.12*shine+.105*rim+.043*ripples+.015*thread+.36*gild);",
 " }",
 " }",
 " if(m< -2.){",
 " float u=across;float v=along;float silkWave=sin(u*19.+v*8.+1.2*sin(v*6.+u*4.));",
 " float fine=pow(max(0.,cos(u*51.+v*5.+.84*sin(4.*u+v*9.))),4.);",
 " float roll=pow(max(0.,sin(u*9.+v*5.+.46*sin(u*7.))),2.);",
 " float hem=smoothstep(.86,.99,edge)*(1.-smoothstep(.72,1.,v));",
 " float tip=1.-smoothstep(.81+.061*silkWave,1.,v);",
 " c=col.rgb*(.86+.08*n.y+.089*silkWave+.07*fine)+vec3(.097,.056,.054)+vec3(.127,.146,.168)*roll+.08*shine;",
 " c=mix(c,vec3(.985,.861,.762),hem*.68);",
 " alpha=eyeV*tip*min(.98,(-m-2.)*(.92+.094*fine+.083*silkWave)+.142*roll+.1*angular+.127*hem);",
 " }",
 ' if(abs(m-.2901)<.00004)alpha*=smoothstep(20.,27.,min(length(clearEye.xy),length(clearEye.zw)));',
 '#endif',
 ' gl_FragColor=vec4(c,alpha);}'
 ].join('\n');
 const mats=[0,1].map(s=>new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{now:ut,greeting:ug,shut,glintL:blinkL,glintR:blinkR},side:T.DoubleSide,defines:s?{SHEER:1}:{},transparent:!!s,depthWrite:!s}));
 const bins=new Map(),boneIndex=[],boneWeight=[],joints=[trunk];
 function bucket(j,k){if(!bins.has(j))bins.set(j,{});return bins.get(j)[k]??={pos:[],uv:[],col:[],w:[],idx:[]}}
 function grid(j,nu,nv,col,type,fn,layer=0){
  const b=bucket(j,layer),off=b.pos.length/3,bas=Q(col);
  for(let i=0;i<=nv;i++)for(let l=0;l<=nu;l++){
   const u=l/nu,v=i/nv,[p,c=bas,h=1,wx=0,wy=0,wz=0,x=u,y=v]=fn(u,v,l,i);
   b.pos.push(p.x,p.y,p.z);b.col.push(c.r*h,c.g*h,c.b*h,type);b.w.push(wx,wy,wz);b.uv.push(x,y);
   if(l<nu&&i<nv){const r=off+i*(nu+1)+l;b.idx.push(r,r+1,r+nu+1,r+nu+1,r+1,r+nu+2)}
  }
 }
 function compile(){
  const original=new Map(),packets=new Map(),p=V();
  root.updateMatrixWorld(true);
  for(const j of bins.keys())original.set(j,j.matrixWorld.clone());
  head.position.multiply(size);head.scale.setScalar(baby?.9:adult?.972:1);
  for(const l of legs){
    l.thigh.position.multiply(size);l.knee.position.multiply(size);l.paw.position.multiply(size);
    l.y=l.thigh.position.y;
  }
  wings.forEach(j=>{j.position.multiply(size);j.scale.setScalar(baby?.38:adult?.72:1)});
  plume.position.multiply(size);
  drop.position.multiply(size);drop.scale.setScalar(baby?.40:adult?.78:1);
  flight.position.multiply(size);flight.scale.setScalar(baby?.47:adult?.78:1);
  root.updateMatrixWorld(true);
  for(const j of bins.keys())if(j!==root&&!joints.includes(j))joints.push(j);
  skeleton=new T.Skeleton(joints);
  const layers=[];
  for(const [j,l] of bins)for(const [key,b] of Object.entries(l))layers.push({j,k:+key,b});
  layers.sort((a,b)=>a.k-b.k);
  for(const {j,k,b} of layers){
    const part=j===plume?'tail':wings.includes(j)?'wing':
      j===head||j===mask||eyes.includes(j)||ears.includes(j)||j===drop||j===flight?'head':'belly';
    const name=part+(k?'Silk':'Coat');
    if(!packets.has(name))packets.set(name,{part,k,pos:[],uv:[],col:[],w:[],idx:[],ids:[],wt:[]});
    const o=packets.get(name),base=o.pos.length/3,id=joints.indexOf(j);
    for(let i=0;i<b.pos.length/3;i++){
      p.fromArray(b.pos,i*3);
      if(part==='head'||part==='wing')p.applyMatrix4(j.matrixWorld);
      else {
        p.applyMatrix4(original.get(j)).multiply(size);
        if(j===plume&&!ascend&&p.x<0){
          const q=clamp(-p.x/(349*size.x));
          p.x*=1-(baby?.41:.17)*q;
          p.y+=q*q*((baby?48:13)*clamp((155-p.y)/111)-(baby?.51:adult?.22:0)*max(0,p.y-96));
        }
      }
      o.pos.push(p.x,p.y,p.z);
      if(j===root){for(let h=4*i;h<4*i+4;h++){o.ids.push(boneIndex[h]);o.wt.push(boneWeight[h])}}
      else {o.ids.push(id,0,0,0);o.wt.push(1,0,0,0)}
    }
    for(const n of ['uv','col','w'])for(const x of b[n])o[n].push(x);
    for(const i of b.idx)o.idx.push(base+i);
  }
  for(const [name,b] of packets){
    const geo=new T.BufferGeometry();
    for(const [n,att,k] of [['position',b.pos,3],['uv',b.uv,2],['tint',b.col,4],['wind',b.w,3],['skinWeight',b.wt,4]]){
      geo.setAttribute(n,new T.Float32BufferAttribute(att,k));
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.ids,4));geo.setIndex(b.idx);
    geo.computeVertexNormals();geo.computeBoundingSphere();geo.boundingSphere.radius+=62;
    const material=mats[b.k?1:0];material.skinning=true;
    const mesh=new T.SkinnedMesh(geo,material);
    mesh.name=name;mesh.userData.part=b.part;
    mesh.renderOrder=b.k?({tail:.2,wing:.4,belly:.6,head:.8})[b.part]:0;
    mesh.bind(skeleton,new T.Matrix4());root.add(mesh);
  }
  bins.clear();
 }

 function sphere(j,col,x,y,z,a,b=a,c=a,k=10,m=1){
  const p=V(x,y,z);k=max(4,Math.round(k*(a<4?.42:.62)));
  grid(j,k,Math.ceil(k*.63),col,m,(u,v)=>{const a0=(u-.25)*tau,d=(v-.5)*PI;return [V(C(a0)*C(d)*a,S(d)*b,-S(a0)*C(d)*c).add(p)]});
 }
 const gold=0xe6b278,cream=0xfff0e2,milk=0xfff7f1,silk=0xfacbc7,tea=0xa05e50;
 function bead(j,p,r,m=3,c=0xffe6ce){
   if(r<3.18){
    const b=bucket(j,0),i=b.pos.length/3,color=Q(c);
    for(const [x,y,z] of [[0,0,1],[1,0,0],[0,1,0],[-1,0,0],[0,-1,0],[0,0,-1]]){b.pos.push(p[0]+x*r,p[1]+y*r,p[2]+z*r);b.uv.push(.5+.5*x,.5+.5*y);b.col.push(color.r,color.g,color.b,m);b.w.push(0,0,0)}
    for(let u=0;u<4;u++)b.idx.push(i,i+u+1,i+1+(u+1)%4,i+5,i+1+(u+1)%4,i+u+1);
   }else sphere(j,c,...p.slice(0,3),r,r,r,r<2.2?6:r<6?9:17,m);
 }
 function F(P,t){
  const n=P.length-1,z=clamp(t)*n,i=min(n-1,Math.floor(z)),s=z-i,a=P[max(0,i-1)],b=P[i],c=P[i+1],d=P[min(n,i+2)];
  return b.map((x,k)=>x+.5*s*(c[k]-a[k]+s*(2*a[k]-5*x+4*c[k]-d[k]+s*(3*x-a[k]-3*c[k]+d[k]))))
 }
 function stalk(j,P,r,col=gold,mat=2,steps=(P.length-1)*3,k=5,tip=.12){
  let a,b,d,previous=V(0,0,1),ca=Q(col);steps=max(2,Math.round(steps*.37));k=max(3,k-2); grid(j,k,steps,col,mat,(u,t,l)=>{
   if(!l){a=V(...F(P,t));d=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();if(A(previous.dot(d))>.987)previous=V(0,1,0);b=d.clone().cross(previous).normalize();previous=b.clone().cross(d).normalize()}
   const rr=r*mix(1,tip,t);return [a.clone().addScaledVector(b,rr*C(u*tau)).addScaledVector(previous,rr*S(u*tau)),ca];
  });
 }
 function stack(j,P,col=cream,k=14,steps=(P.length-1)*2,deform=null){
  let last=-1,ring;
  grid(j,k,steps,col,1,(u,t)=>{
   if(t!==last){ring=F(P,t);last=t}
   const [y,x,z,rx,rz,ao=1]=ring,a=(u-.5)*tau,p=V(x+max(.015,rx)*S(a),y,z+max(.015,rz)*C(a));
   return deform?deform(p,a,t,ao):[p,undefined,ao]
  })
 }

 function patch(j,layer,nu,nv){
  const b=bucket(j,layer),off=b.pos.length/3,step=nu+1;
  function sample(u,t) {
    u=clamp(u)*nu;t=clamp(t)*nv;const i=min(nu-1,Math.floor(u)),k=min(nv-1,Math.floor(t));
    const a=off+step*k+i,x=u-i,y=t-k;
    const ids=x+y<=1?[a,a+1,a+step]:[a+step+1,a+step,a+1],wt=x+y<=1?[1-x-y,x,y]:[x+y-1,1-x,1-y];
    const sample3=attr=>[0,1,2].map(n=>ids.reduce((sum,id,index)=>sum+wt[index]*attr[3*id+n],0));
    return {p:sample3(b.pos),wind:sample3(b.w),ids,wt};
  }
  function atY(u,y) {
    let v=0;
    for(let i=0;i<nv;i++){
      const a=b.pos[(off+step*i)*3+1],b1=b.pos[(off+step*(i+1))*3+1];
      if((a-y)*(b1-y)<=0){v=(i+(y-a)/(b1-a||1))/nv;break;}
    }
    return sample(u,v)
  }
  return {sample,atY,off,j,layer};
 }
 function contact(P) {
  return P.p
 }
 function collar(y,a,lift=0,tag=null,j=trunk){
  const p=neck.atY(.5+(PI*.5-a)/tau,y);
  const x=tag?contact(p,neck,tag,j):p.p;
  return [x[0]+lift*C(a),x[1],x[2]+lift*S(a)]
 }
 function takeWind(j,start,w){
  const b=bucket(j,0);for(let n=start;n<b.w.length;n+=3){b.w[n]=w[0];b.w[n+1]=w[1];b.w[n+2]=w[2]}
 }
 function beadOn(j,g,uv,r,c,kind=11){
   const q=g.sample(...uv),slot=bucket(j,0),offset=slot.w.length;
   bead(j,q.p,r,kind,c);takeWind(j,offset,q.wind);
 }
 function clasp(j,P,rad=1,col=0xd79864){
   stalk(j,P,rad,col,13,Math.max(7,(P.length-1)*3),5,.72)
 }
 function sepal(j,b,e,r,turn,side=1,gold=false,light=0){
   const start=V(...b),finish=V(...e),axis=finish.clone().sub(start),d=axis.clone().normalize();
   let nr=V(.25,0,side).normalize();if(A(d.dot(nr))>.92)nr=V(0,1,0);
   const v=nr.cross(d).normalize().applyAxisAngle(d,turn),out=d.clone().cross(v).normalize();
   const c=Q(gold?0x99533c:light===2?0xa17f7e:light?0xc58576:0xba6d69);
   const end=Q(gold?0xffdda2:light===2?0xe4ccdf:light?0xf7dfd7:0xf1b4ab);
   grid(j,2,3,gold?0xf9bd86:0xffccbc,gold?13:14,(u,t)=>{
     const x=2*u-1,w=r*Math.pow(max(.0001,S(PI*pow(t,1.3))),gold?.79:.54);
     const kink=gold?0:t*t*t*(.084*Math.exp(-x*x*15)+.09*x*x+.034*S(x*7.+turn));
     const p=start.clone().addScaledVector(axis,t*(1-kink))
      .addScaledVector(v,w*(x+.2*S(t*4.3+2*turn)))
      .addScaledVector(out,w*(.28+.3*x*x+.16*S(t*5+x*4+turn))+.21*t*t*r);
     return [p,c.clone().lerp(end,clamp(t*.95+.15*x*x+.05*S(6*u)))];
   })
 }
 function chain(j,P,rx,studs,thick=.59){
    clasp(j,P,thick,0xd39860);
    for(const [t,r,m=11] of studs){const p=F(P,t).slice(0,3);bead(j,p,r*rx,m,m===11?0xfff0e2:0xe6a66f)}
 }

 const fit={ey: -1.99,ex:28.03,eyew:9.565,eyeh:.945,depth:2.63,cheeks:1.029,chin:1,maskX:-2.93,maskY:.73,roll:.047,yaw:.04,pitch:-.017,iris:7.65,noseY:-8.32,mouthY:-17.14};
 const mask=joint(head,'Malar',fit.maskX,fit.maskY,.03);
 mask.rotation.set(fit.pitch,fit.yaw,fit.roll,'ZXY');
 const marks={},soft=(x,y)=>Math.exp(-x*x-y*y),sq=x=>x*x;
 const PFace=[[.09,.1,-1],[22,21,-1],[33.5,32.2,-1],[40.6,39.2,-1],[45.5,43.5,-1],[49.1,46.2,-1],[51.8,47,0],[53.3,47.8,0],[54.32,48.2,.23],[54.73,48.7,.45],[54.2,48.8,.68],[52.9,49,.93],[51.21,49.12,1.21],[49.42,48.58,1.38],[46.92,47.34,1.95],[42.03,44.38,4.76],[35.08,39.9,7.58],[24.78,30.23,12.67],[.05,.05,19.41]];
 function profile(y){const v=F(PFace,(50-y)/90);v[0]*=1+(fit.cheeks-1)*Math.exp(-sq((y+13)/20));return v}
 function relief(x0,y,d){
  const x=A(x0),eye=soft((x-fit.ex)/11.5,(y-fit.ey)/9.3),brow=soft((x-26.3)/14.66,(y-8.3)/6.03);
  return Math.pow(max(.001,d),.72)*(
   -fit.depth*eye+1.78*brow+5.89*soft((x-29)/16.85,(y+14.28)/10.38)
    +3.14*soft(x/11,(y-1.6)/18.9)+2.1*soft(x/5.9,(y+6.4)/6.94)
    +11.38*soft((x-13.25)/19.61,(y+17.15)/11.16)+1.98*soft(x/15.5,(y+22.9)/6.6)
    +4.29*soft(x/24.1,(y+31.8)/7.32)+1.88*soft(x/3.46,(y-fit.noseY)/2.98)-.49*soft((x-2.46)/.81,(y-fit.noseY+.38)/.76)-.98*soft(x/2.6,(y-fit.mouthY)/1.77)-.37*soft(x/.92,(y+12.69)/2.88)
  )
 }
 function depthAt(x,y){const [w,r,o]=profile(y),d=Math.sqrt(max(0.,1-sq(x/w)));return o+d*r+relief(x,y,d)}
 function pigment(x,y,d=1){
  const c=Q(0xf2e4df);let g=.9+.1*S((50-y)/90*PI);
  if(d>.018){
   const upper=soft((x-27.95)/15.4,(y-.35)/11.86),lower=soft((x-32)/15.4,(y+11.6)/8.17);
   const brow=soft((x-28.6)/16,(y-7.5)/7.7);
   c.lerp(Q(0xb16b5d),.398*lower+.543*upper).lerp(Q(0xeeac96),.19*brow).lerp(Q(0xffefe7),.97*soft(x/37,(y+18.11)/11.5));
   g*=1-.133*upper-.033*brow+.034*soft((x-14)/20,(y+15)/14);
  }
  return [c,g]
 }
 const surf=(x,y,z=0)=>V(x,y,depthAt(x,y)+z);
 grid(mask,52,34,milk,7,(u,t)=>{
  const y=50-90*(t+.042*S(t*tau)),u0=(u-.5)*tau,a=u0-.67*S(u0),[w,r,o]=profile(y),xx=w*S(a),d=C(a),x=A(xx);
  const p=V(xx,y*(y<0?fit.chin:1),o+r*d);
  if(d>.018)p.z+=relief(xx,y,d);
  const [c,g]=pigment(x,y,d);
  return[p,c,g,0,0,0,xx,d>.0?y:100]
 });
 for(const s of [-1,1]){
  const ear=joint(head,'Pinna'+s,s*42,22,-7);ears.push(ear);
  const auricle=[[19,5,-1,.3,1],[17.7,5,-1,2.4,2],[13,5,0,7,4],[4,6,0,12,7],[-6,5,0,15,9],[-14,3,-1,13,8],[-22,-2,0,6,5],[-25,-4,0,.1,.1]];
  ear.mem=patch(ear,0,10,9);
  stack(ear,auricle,cream,10,9,(p,a,t)=>{
   const w=A(p.x-8),c=Q(0xffeee2);if(C(a)>.15){const r=soft((p.x-7)/9,(p.y-1)/14);p.z-=6*r;c.lerp(Q(0xe78984),.81*r)}
   p.x=(p.x+5+p.y*.68)*s;return[p,c]
  });

  const eye=joint(mask,'TeaIris'+s);eyes.push(eye);
  const eyelid=(q,v)=>{
   const z=Math.pow(max(0,1-q*q),.619),x=s*(fit.ex+fit.eyew*q-.147*q*q),k=fit.ey-3.21+.854*q+.064*q*q;
   const lower=k-5.02*z*fit.eyeh,upper=k+9.49*z*fit.eyeh,y=mix(lower,upper,v);
   const p=surf(x,y,.31+2.53*z*z*4*v*(1-v));return{p,x,y,lower,upper,z}
  };
  grid(eye,16,7,milk,4,(u,v)=>{
   const q=S((u-.5)*PI),{p,x,y}=eyelid(q,v);
   return[p,undefined,1,0,v,s,.5+(x-s*(fit.ex-.39))/(fit.iris*2),.5+(y-fit.ey+.37)/(fit.iris*2)]
  });
  const a=15;
  for(let upper=0;upper<2;upper++){
   const k=upper?1:-1;
   grid(eye,a,5,milk,8,(u,v)=>{
    const q=S((u-.5)*PI),open=eyelid(q,upper),close=eyelid(q,.285),edge=(upper?4.65:2.86)*open.z+.74;
    const base=open.y+edge*k*(1-v),dest=mix(open.y+k*edge,close.y-.11*k,v);
    const p=surf(open.x,base,-.26+.77*v+.08*S(v*PI));
    const tv=surf(open.x,dest,-.26+1.03*v+2.17*open.z*S(v*1.9));
    const dc=tv.sub(p);
    const [c,g]=pigment(A(open.x),base);c.multiplyScalar(g).lerp(Q(upper?0x8d5348:0xdfa698),Math.pow(v,1.85)*.84);
    return[p,c,1,dc.x,dc.y,dc.z,u,v]
   });
   grid(eye,a,2,milk,9,(u,v)=>{
    const q=S((u-.5)*PI),open=eyelid(q,upper),close=eyelid(q,.285),w=(upper?1.16:.369)*open.z+.093;
    const y=open.y+k*w*(v-.28),p=surf(open.x,y,.792+.08*S(PI*v));
    const dest=surf(open.x,close.y+k*w*(v-.28),1.14+2.21*open.z);
    const dc=dest.sub(p),c=Q(upper?0x632820:0xd9a48e).lerp(Q(upper?0xa66052:0xf2bcab),v*.55);
    return[p,c,1,dc.x,dc.y,dc.z,u,upper?1:.979]
   });
  }
  const lab=s===1?'R':'L';marks[lab+'p']=eyelid(0,.542).p;
 }
 const ny=fit.noseY,my=fit.mouthY;
 const onFace=(x,y,h=.34)=>surf(x,y,h).toArray();
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){
   const h=-13.6-i*2.15;
   stalk(mask,[onFace(14*s,h,.66),onFace(29*s,h+1.61,1.71),[s*47,h+1.41-i*2.15,44],[s*(67+i*3),h+3-i*4,32-i*2]],.121,0xffedde,1,10,3,.043)
  }
 }
 marks.lip=surf(0,my);
 const spine=[[-30,135,-9,1,2,.83],[-23,134,-8,31,32,.89],[-6,139,-2,45,46,.94],[23,141,7,51,48,.94],[57,148,18,45,43,.9],[91,165,29,46,40,.96],[125,179,40,59,47,.98],[154,167,49,52,44,.95],[182,176,57,38,33,.93],[195,177,62,1,1,.91]];
 grid(trunk,15,15,cream,1,(u,t)=>{
  const [x,y,z,ry,rz,a]=F(spine,t),v=tau*u;return[V(x,y+ry*C(v),z+rz*S(v)),undefined,a*(.91+.09*C(v))]
 });
 const neck=patch(trunk,0,16,15);
 stack(trunk,[[284,192,74,7,7,.75],[269,187,72,37,36,.78],[248,178,67,46,48,.87],[223,171,64,51,48,.93],[198,167,60,56,48,.93],[167,168,55,52,48,.94],[135,162,52,42,41,.91],[115,158,50,24,25,.89],[108,155,48,1,1,.83]],cream,16,15);
 for(const front of [true,false])for(const s of [-1,1]){
  const x=front?153+s*15:13-s*10,y=front?179:157,z=(front?54:4)+s*(front?32:30);
  const thigh=joint(root,(front?'Fore':'Hind')+s,x,y,z),knee=joint(thigh,'Knee',front?2:19,-(front?86:79),s*3),dx=front?s>0?29:9:s>0?43:-15,drop=front?93:78;
  const paw=joint(knee,'Wrist',dx-knee.position.x,10-drop,s*2);
  const L={front,s,thigh,knee,paw,x,y,z,dx};legs.push(L);

  const bi=joints.length;joints.push(thigh,knee,paw);
  const a=front?22.5:34,fx=dx-knee.position.x,ky=y+knee.position.y;
  const K=front?
    [[214,-7,-9,1,1,.75],[196,-6,-2,17,14,.86],[181,-7,0,22.7,20,.89],[162,-9,2,24,20,.96],[144,-11,3,20,16,.97],[121,-9,3,17.1,14.7,.99],[104,-4,4,14.6,13.7,1],[91,2+fx*.05,4,13.3,12.6,1],[69,2+fx*.37,4,11.8,10.2,1],[48,2+fx*.66,4,10.4,9.7,1],[33,2+fx*.86,4,10.7,10,.98],[23,dx-2,4,11.2,10.4,.96]]
    :[[187,-5,-11,1,1,.83],[174,-3,-5,24,19,.86],[156,-1,0,34,27,.91],[136,3,1,35.6,28,.94],[113,10,1,30,23,.95],[94,17,2,22,18,.96],[79,19,3,17.1,14.3,.99],[63,16+fx*.16,3,14.5,12,1],[46,11+fx*.34,4,10.5,9.7,.99],[34,12+fx*.57,4,10,9.4,.98],[23,14+fx*.83,4,10.5,9.8,.96]];
  K.push([16,dx-.35,5,12.45,11.6,.98],[13.2,dx+3,5,15,13.4,.98],[10.5,dx+5.9,5,16.4,14.5,.98],[7.9,dx+6.6,5,16.9,14.7,.97],[4.4,dx+6.9,5,16.5,14.9,.96],[1.8,dx+6,5,15.1,14.1,.94],[.62,dx+5,5,13,12.9,.86],[.15,dx+5,5,9,8,.74],[0,dx+4,5,.1,.1,.7]);
  const sampling=14;
  L.mem=patch(root,0,sampling,22);
  stack(root,K.map(([h,u,v,r,b,g])=>[h,u+x,s*v+z,r,b,g]),cream,sampling,22,(p,an,t,ao)=>{
    const h=p.y,at=p.z-z-s*5,toe=clamp((15.6-h)/5.5)*clamp((h+.4)/2.9)*clamp(S(an)*1.28);
    const crest=Math.pow(.5+.5*C(at*.74),.44);
    p.x+=toe*(crest*6.92-4.9);p.y+=toe*(crest*2-.5);
    const angle=(front?.53:.39)*clamp((25-h)/12),cross=p.x-x-dx-2;
    p.x+=cross*(C(angle)-1)-at*S(angle);p.z+=cross*S(angle)+at*(C(angle)-1);
    const curve=x=>{let u=clamp(x);return u*u*(3-2*u)};
    const core=curve((h-y+9)/41),shank=curve((ky+22-h)/44),pad=curve((26-h)/17);
    boneIndex.push(0,bi,bi+1,bi+2);boneWeight.push(core,1-core-shank,shank-pad,pad);
    return[p,Q(0xfff0e2).lerp(Q(0xe4ac9a),(.13+.53*(1-crest))*toe),ao*(.979+.019*C(an))*(1-.23*toe*(1-crest))]
  });
 }
 function veil(j,P,ca,cb,alpha,layer,{w=6,n=P.length*3,amp=0,phase=0,hem=.15,fold=.15,point=1,fade=true,depth=1}={}){
  const first=Q(ca),last=Q(cb);let a,r,y,z,p;const up=V(0,0,1);
  grid(j,max(2,w-3),max(2,Math.round(n*.51)),ca,alpha,(u,t,l)=>{
   if(!l){
    p=F(P,t);a=V(...p);const tangent=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();
    y=up.clone().cross(tangent);if(y.lengthSq()<.0001)y=V(0,1,0).cross(tangent);
    y.normalize().applyAxisAngle(tangent,p[4]||0);z=tangent.clone().cross(y).normalize();r=max(.035,p[3]);
   }
   const v=u*2-1;
   const d=(1-v*v)*r*hem+fold*r*S(v*5.2+t*8+phase)*(.5+.5*S(t*10+phase));
   const pos=a.clone().addScaledVector(y,v*r*(1+.033*S(21*t+v*1.6+phase))).addScaledVector(z,d);
   const c=first.clone().lerp(last,clamp(t+.14*S(9*t+phase)+.1*v));
   const force=amp*t*(fade?1-.56*t:1);
   return[pos,c,.91+.09*t,force,t*-5+phase,depth,u,t]
  },layer)
 }
 function P0(keys,j=null){
  return keys.map(([x,y,z=0,w=0,r=0])=>[x-400-(j?.x||0),431-y+z*.05889-(j?.y||0),z-(j?.z||0),w,r])
 }
 const plume=joint(root,'SilkenTrain',12,153,3);train.push(plume);
 const trailKeys=[
  [[439,268,-4,3,.8],[384,279,-39,30,.56],[349,330,-73,47,.24],[332,367,-88,59,.07],[294,373,-101,57,.23],[234,341,-117,50,.41],[195,336,-117,57,.76],[148,365,-95,50,.54],[125,396,-74,26,.1],[96,406,-55,1,.36]],
  [[432,271,8,2,1.3],[381,311,2,20,.8],[352,378,-20,42,.35],[301,396,-26,30,.38],[266,376,-52,37,.19],[215,318,-63,27,-.16],[154,319,-43,27,.56],[115,377,-12,28,.38],[133,410,4,11,-.22],[173,412,16,2,-.8]],
  [[406,268,-14,2,-1],[340,331,-94,33,-.74],[271,336,-127,50,-.4],[227,309,-131,44,-.15],[180,317,-92,34,.5],[143,372,-78,30,.38],[162,401,-57,20,.1],[208,398,-18,24,-.1],[244,368,6,6,.7],[253,355,18,.5,1.6]],
  [[442,271,12,1,1.2],[394,280,21,17,.47],[341,323,25,26,.42],[300,336,19,33,-.03],[243,308,13,38,.22],[196,298,23,23,.57],[156,314,44,21,.14],[108,357,64,15,-.34],[72,381,74,13,-.65],[62,410,78,8,-.52],[81,423,85,3,.42],[116,411,76,.12,1.3]],
  [[456,269,29,1,1],[418,287,56,19,.4],[368,325,72,24,-.1],[314,358,67,22,.53],[250,366,56,20,.44],[185,347,70,19,.03],[122,355,73,11,.81],[88,377,86,8,1.25],[51,370,111,8,2.4],[37,339,124,3,2.9],[62,313,126,5,3.8],[87,320,117,6,4.2],[87,336,95,.1,4.6]],
  [[430,275,-6,1,1],[373,288,-55,15,1.25],[342,301,-92,7,.21],[312,304,-118,6,.17],[301,280,-138,7,.64],[275,260,-127,2,.22],[281,279,-94,.2,.4]],
  [[424,278,-6,1,.19],[375,353,-56,30,1.3],[329,403,-64,21,.16],[288,400,-58,21,-.51],[263,373,-42,15,-.6],[211,373,-28,11,.16],[171,401,-9,4,1.19],[118,415,-3,6,.31],[90,409,11,2,.45]],
  [[457,261,8,2,1],[408,257,8,10,.59],[348,245,-3,8,.27],[297,225,0,16,-.54],[245,200,11,32,-.1],[210,160,29,27,.87],[183,129,44,17,1.35],[150,111,53,7,2.73],[118,113,62,4,3.8],[86,122,75,.1,4.12]],
  [[447,268,22,1,.27],[386,263,18,8,.41],[321,222,2,15,-.51],[273,206,-6,21,-.72],[246,218,-32,12,.1],[214,204,-41,6,.85],[202,163,-48,7,.44],[164,118,-39,4,1.83],[118,115,-26,.1,3.8]],
  [[429,271,-2,2,.86],[369,250,-20,7,.37],[359,205,-40,13,.44],[333,188,-52,19,1.1],[295,190,-43,11,.64],[271,210,-28,6,1.23],[254,213,-17,.1,2.2]]
 ];
 const tc=[[0xffecdf,0xffdbbd,.68],[0xf5c5b7,0xffe6d3,.54],[0xf3d4c7,0xffecdc,.39],[0xf6b9b7,0xfffff1,.35],[0xffb3af,0xffefd7,.42],[0xffc7ba,0xfffbf1,.23],[0xffb4b1,0xfde5db,.29],[0xffd5bf,0xffb7ab,.418],[0xffb399,0xffe0c8,.298],[0xffe1c7,0xffa4aa,.19]];
 const silkP=(P,i)=>P0(P.map(([x,y,z,w,a])=>[x,y,z+((i===2||i===5||i===6)?-61:160)*Math.pow(clamp((413-x)/345),1.25),w,a]),plume.position);
 const silkRegions=[];
 trailKeys.forEach((P,i)=>{
 if(baby&&![0,1,3,4,7].includes(i)||adult&&i===5)return;
 const layer=i===0?2:i<=2?3:i<=5?5:6;silkRegions[i]=patch(plume,layer,6,Math.round(P.length*4*.51));
 veil(plume,silkP(P,i),tc[i][0],tc[i][1],-1-tc[i][2],i===0?2:i<=2?3:i<=5?5:6,{w:9,n:P.length*4,amp:i<7?5.5:15,phase:i*.93,fold:.14,hem:.43,depth:i<7?.42:.98});});
 const leafs=[
  [[515,161,1,1,.73],[481,153,15,12,.13],[443,148,34,14,.49],[410,133,56,11,-.19],[388,117,63,7.3,.22],[350,112,79,4,.08],[325,119,82,.08,.54]],
  [[521,158,8,2,.82],[489,148,11,7,.25],[459,130,21,10,.61],[437,112,26,6,-.14],[400,101,43,.1,.76]],
  [[520,164,2,2,.6],[480,163,13,16,.22],[452,164,40,18,-.38],[422,174,49,12,.17],[398,170,54,6,-.24],[380,160,58,.15,.73]],
  [[522,164,8,1,.31],[482,176,35,13,.4],[453,191,57,15,.09],[436,205,65,11,.16],[409,211,74,.1,.96]],
  [[523,162,4,2,.58],[510,183,34,17,-.16],[481,204,54,12,.4],[455,217,61,7,.21],[429,215,69,.13,.8]],
  [[518,164,-1,1,.85],[486,159,33,10,.57],[459,159,56,9,.1],[429,144,75,.1,.63]],
  [[522,168,7,1,.1],[508,186,37,8,.86],[495,203,65,10,.62],[481,224,79,5,.36],[462,230,81,.1,.15]]
 ];
 for(const s of [-1,1]){
  const j=joint(trunk,'Wing'+s,131-10*s,270,42+41*s);wings.push(j);
  leafs.forEach((p,i)=>{
   if(baby&&i>1||adult&&i>3)return;
   let q=p.map(([x,y,z,w,r])=>[x-521,y?165-y:0,s*z,w,s*r]);
   if(s<0)q=q.map(([x,y,z,w,r])=>[x*.8,y*.9-6,z*1.68,w*.91,r]);else q=q.map(([x,y,z,w,r])=>[x,y-3,z*1.27,w*1.15,r]);
   veil(j,q,i<3?0xf7a894:0xe78e83,i<3?0xffeddb:0xffcebc,i<3?-.506:-.426,i<3?7:8,{amp:5,phase:2+i*.45,w:6,n:17,depth:.8,hem:.51,fold:.117});
  });
 }
 sphere(head,0xffebe0,-1,70,6,14,14.18,14,21,11);

 const longHair=(j,P,w,shade=0xffdfca,hi=0xfff9ef,a=.91,phase=rnd()*tau,layer=11)=>{
  if(j===head&&P[0][1]<0&&P[0][2]>29)return;
  if(j===head&&P[0][2]<14&&P[0][1]>26){P=P.map(([x,y,z,t],k)=>[x*.99,y+(k===3?4*S(x*.87):0),z*1.04,t]);w*=.91;}
  if(j===head&&P[0][2]>19&&A(P[0][0])>24){P=P.map(([x,y,z,t])=>[x*1.076,y,z*.87,t]);w*=.7;}
  if(j===head&&P[0][2]>13&&P[0][1]>30&&A(P[0][0])<25)return;
  const K=P.map(([x,y,z,tw=0],i)=>[x,y,z,w*[.35,1,.62,.01][i],tw]);
  if(j===mask){veil(j,K,shade,hi,1+a,layer,{w:2,n:7,fold:.045,hem:.16,phase});return}
  veil(j,K,shade,hi,1+a,layer,{w:2,n:4,fold:.11,hem:.31,phase})
 };
 function wisps(j,P,W,N=4,c=0xffdfc5,h=0xfff8ea,sc=.92,l=11){
  for(let k=0;k<N;k++){
   const shift=(rnd()-.5)*W*.88;
   const path=P.map(([x,y,z,t=0],i)=>{
    const m=i*.22+.15;return [x+shift+(rnd()-.5)*W*m,y+(rnd()-.5)*W*m,z+(rnd()-.5)*W*m,t+.42*(rnd()-.5)]
   });
   longHair(j,path,W*(k===0?1.06:.13+.47*rnd()),c,h,sc,rnd()*tau,l);
  }
 }
 for(const s of [-1,1]){
  const mirror=P=>P.map(([x,y,z,a=0])=>[x*s,y,z,a*s]);
  for(let i=0;i<6;i++){
   const d=i*6;wisps(head,mirror([[38,27-d,22],[49,23-d,28],[53+i*.44,7-d,22],[61-4*rnd(),1-1.05*d,15]]),7,3,0xe9bda9,0xffeee0,.96,12)
  }
  for(let i=0;i<7;i++){
   const x=i*6.7,z=40-Math.pow(i,2)*.355;
   longHair(head,mirror([[x,-18+i*.9,z+3.8],[x+10,-25+.74*i,z+3.1],[x+17,-29+i,z-1],[x+13+7*rnd(),-33+2.2*i+6*rnd(),z+1]]),3.6+2.7*rnd(),0xffe6ce,0xfffbf2,.69);
  }
  for(let i=0;i<7;i++){
   let x=i*5.49,z=46-x*x*.0076;const h=9+11*rnd()-6*C(i*1.1);
   longHair(head,mirror([[x*.31,42,z-26],[x*.75+1,36,z-10],[x+6,26,z+1],[x+3+9*rnd(),h+4.1*rnd(),z+3]]),8+rnd()*3,0xeca898,0xfffaeb,.78);
   longHair(head,mirror([[x*.29,41,z-19],[x*.73-1,33,z-5],[x+3,23,z+2],[x+2,h+6*rnd(),z+3]]),3.4+rnd(),0xffddbe,0xfff9ee,.7,1.1*i,12);
  }
  for(let i=0;i<6;i++){
   const ear=ears[s===1?1:0];let x=2+i*3;
   longHair(ear,mirror([[x,-13,7],[x+3,-2,10],[x+9,4,8],[x+12,9+i*2,4]]),4,0xf59591,0xffede1,.94)
  }
  for(let i=0;i<12;i++){
   const a=i/11*1.71+1.35,x=54*S(a),z=49*C(a);
   longHair(head,mirror([[x*.72,33,z*.71,.21],[x*.96,15,z*.94,.26],[x*1.1,-13,z*1.13,.53],[x*1.1,-21-24*rnd(),z*1.19,.86]]),7+3*rnd(),0xefb7ab,0xffefda,.96)
  }
  for(let i=0;i<16;i++){
   const a=i/15*PI,xx=C(a)*s,zz=S(a)*s;
   const x=180+xx*43,z=64+zz*42;
   const end=216-39*rnd(),roll=7+22*rnd();
   longHair(trunk,[[183+xx*33,263,67+zz*36,a],[x,251,z,a],[x+xx*17-roll*.7,229,z+zz*14,a+.31],[x+xx*24-roll,end,z+zz*22,a-.15]],11+5*rnd(),0xf3beaa,0xfff5e8,.84);
   longHair(trunk,[[181+xx*34,246,64+zz*40,a],[x+xx*6,232,z+zz*7,a],[x+xx*17-roll*.32,208,z+zz*20,a+.24],[x+xx*28-roll,end-31,z+zz*26+6,a+.45]],11+4*rnd(),0xf8c1aa,0xfff5e6,.99,4+i*.5,12);
   longHair(trunk,[[174+xx*44,208,60+zz*44,a],[173+xx*55,187,59+zz*53,a],[169+xx*51,164,58+zz*54,a+.34],[159+xx*47,124+27*rnd(),55+zz*55,a-.28]],7+rnd()*8,0xeeb9a3,0xffecd4,1.02);
  }
  for(let i=0;i<8;i++){
   let a=i/7*PI,x=133-i*15,z=s*(45+3*S(a))+x*.31,y=133+17*C(a);
   longHair(trunk,[[x,y+21,z],[x-8,y,z],[x-13,y-25,z-s*8],[x-18,y-36-14*rnd(),z-s*19]],14,0xe4b0a5,0xfff0da,.8);
  }
 }
 for(const L of legs){
  const {thigh,knee,s,front,dx}=L;
  const r=front?22:31;
  for(let i=0;i<7;i++){
   let x=r*C(i/6*PI),z=s*r*.82*S(i/6*PI),u=front?dx*.5:19;
   longHair(thigh,[[x-5,-9,z],[x-5,-32,z*1.16],[x+3,-59,z],[x+u-10,-79+rnd()*18,z*.86]],10,0xe4aa97,0xffefdc,.97);
   longHair(knee,[[x*.55,4,z*.68],[x*.62+u*.16,-12,z*.71],[x*.53+u*.33,-24,z*.65],[x*.66+u*.38-6,-37+rnd()*8,z*.65]],4.9,0xf1c9b2,0xfff0dd,.93);
  }
 }

 function floret(j,p,r,tilt=0,ang=0,lite=false){
  const origin=V(...p),frame=new T.Euler(tilt,ang,0,'YXZ');
  function pt(x,y,z){return V(x,y,z).applyEuler(frame).add(origin)}
  const base=Q(0xe28d7e),pale=Q(0xffebd8);
  for(let i=0;i<5;i++){
   const a=tau*i/5+.65,len=r*(.81+.28*rnd()),f=1.6*rnd();
   grid(j,2,3,silk,6,(u,t)=>{
    let v=2*u-1,w=Math.pow(max(.001,S(t*PI)),.56)*r*(.39+.135*t)*v,
        d=len*t-.14*len*t*t*t*(1-A(v)),z=r*(.12*S(t*PI)+t*t*.26+.09*v*v+.13*t*S(f+3*u));
    return[pt(C(a)*d-S(a)*w,S(a)*d+C(a)*w,z),base.clone().lerp(pale,t)]
   })
  }
  bead(j,pt(0,0,r*.2).toArray(),r*.22,2,0xf3b568);
  if(!lite){for(let i=0;i<5;i++){const a=i*tau/5+.16;bead(j,pt(C(a)*r*.24,S(a)*r*.24,r*.32).toArray(),max(.37,r*.054),3)}}
 }
 function garland(j,P,n,r,col=0xffead3,a=0,b=1){
  for(let i=0;i<n;i++)bead(j,F(P,mix(a,b,i/(n-1))),r*(i%3?1:.8),i%3?3:2,i%3?col:gold)
 }
 const inv=new T.Quaternion().setFromEuler(new T.Euler(0,.065,.352,'ZXY')).invert();
 const HP=(keys)=>P0(keys,head.position).map(([x,y,z,w,r])=>[...V(x,y,z).applyQuaternion(inv).toArray(),w,r]);
 const headPos=(x,y,z)=>HP([[x,y,z]])[0].slice(0,3);
 const coral=[
  [[566,81,73],[543,73,71],[518,65,58],[486,53,30],[460,36,29],[449,14,34]],
  [[538,71,68],[525,69,58],[513,67,53],[494,63,45],[476,57,44]],
  [[535,73,61],[520,61,51],[511,51,46],[505,36,45],[507,25,48]],
  [[519,62,47],[521,57,51],[522,49,49],[518,43,47]],
  [[504,68,59],[506,69,56],[499,72,56],[489,66,47]],
  [[568,77,65],[579,57,51],[568,38,53],[550,32,49],[529,30,38],[514,22,32]],
  [[562,36,52],[548,29,45],[540,18,40]],
  [[553,33,49],[545,39,44],[534,37,48]],
  [[572,47,51],[564,31,37],[562,25,35]],
  [[580,87,56],[599,76,45],[596,59,34],[585,36,22]],
  [[601,85,66],[611,78,56],[610,67,61]],
  [[610,86,67],[623,85,63],[634,74,63]]
 ];
 function bough(P,r,tint,end){
   let a,b,d,previous=V(0,0,1);const c1=Q(tint),c2=Q(end);
   grid(head,3,(P.length-1)*2,tint,12,(u,t,l)=>{
    if(!l){a=V(...F(P,t));d=V(...F(P,t+.002)).sub(V(...F(P,t-.002))).normalize();if(A(previous.dot(d))>.987)previous=V(0,1,0);b=d.clone().cross(previous).normalize();previous=b.clone().cross(d).normalize()}
    const rr=r*(.08+.92*Math.pow(1-t,.67))*(1+.16*Math.pow(C(t*(P.length-1)*PI),6)+.06*S(9*t+u*tau*2));
    return[a.clone().addScaledVector(b,rr*C(u*tau)).addScaledVector(previous,rr*S(u*tau)),c1.clone().lerp(c2,clamp(t+.21*S(u*tau)))];
   });
 }
 function petal(j,p,r,tilt,ang,spin,blade,col,edge,metal=false){
   const quat=new T.Quaternion().setFromEuler(new T.Euler(tilt,ang,spin,'YXZ')),base=V(...p),first=Q(col),last=Q(edge);
   grid(j,2,3,col,metal?12:10,(u,t)=>{
    const q=2*u-1,bulge=Math.pow(max(.001,S(PI*Math.pow(t,.96))),metal?.81:.47),q2=q*q;
    const width=r*blade*(bulge*(.7+.43*t)+(metal?0:.21)*t*t);
    const y=r*t*(1-(metal?0:.117)*Math.exp(-q2/.062)*t*t*t-.068*q2*t+.025*S(spin*4.+u*6.)*t);
    const z=r*(.26*q2*bulge+.25*t*t+.052*S(u*9.+spin*1.6)*t*t-.066*t);
    const pos=V(width*q,y,z).applyQuaternion(quat).add(base);
    return[pos,first.clone().lerp(last,clamp(.06+t*.91+.095*q2+.035*C(8*u)))];
   })
 }
 function ranunculus(j,p,r,tilt,ang,spin,num=5){
  const ring=r>9?3:0;
  for(let i=0;i<num+ring;i++){
   const k=i>=num?i-num:i,w=spin+k*tau/(i>=num?ring:num)+.08*C(i*5.07+spin)+(i>=num?.58:0);
   petal(j,p,r*(.96+.12*S(2.6*i+spin))*(i>=num?.64:1),tilt+.12*C(i*3.1+spin)+(i>=num?.12:0),ang+.16*S(i*4.9),w,i>=num?.57:.54,i>=num?0xe48178:0xd98676,i>=num?0xffdebd:i%2?0xffc7ba:0xffe6d3);
  }
  const [x,y,z]=p;bead(j,[x,y,z+r*.16],r*.18,12,0xffcd86);
  if(r>7)for(let k=0;k<4;k++){const a=spin+tau*k/4;bead(j,[x+S(a)*r*.23,y+C(a)*r*.23,z+r*.216],r*.074,11,0xffe6d4)}
 }
 const stems=[],seats=[[-8,52,10],[0,.246],[0,.208],[2,.18],[1,.38],[5,52,3],[5,.49],[5,.58],[5,.31],[13,47,14],[24,42,19],[32,39,20]];
 const gauges=[2.42,1.31,1.66,1.08,1.01,3.54,1.75,1.25,1.31,1.57,1.26,1.32];
 for(let i=0;i<coral.length;i++){
    const P=HP(coral[i]),a=seats[i],pink=i>=5&&i<=8;
    const base=a.length===3?a:F(stems[a[0]],a[1]);
    if(a.length===3)P.unshift(base.slice(0,3));else P[0]=base.slice(0,3);
    const keys=P.map(p=>p.slice(0,3));
    if(adult&&a.length===3)for(const p of keys)if(p[1]>58){p[0]*=.74;p[1]=58+(p[1]-58)*.6;}
    stems.push(keys);
    if(baby||adult&&![0,5,9].includes(i))continue;
    bough(keys,gauges[i],pink?0xcf866b:0xcb8652,pink?0xffb3a5:0xffdc9e);
    const tip=keys.at(-1),d=V(...tip).sub(V(...F(keys,.969))).normalize(),z=V(0,0,1);
    const size=[.99,.53,.99,.69,.66,1.09,.84,.56,.81,.94,.71,.74][i];
    const n=V(...tip).addScaledVector(d,-.81*size);
    bead(head,n.toArray(),size,pink?10:12,pink?0xffb8ab:0xffdb9e);
    if(i===2||i===8||i===10)petal(head,n.addScaledVector(d,-5.7).toArray(),6.2,-.08,.14,Math.atan2(-d.x,d.y)+.52,.23,0xcb8667,0xffd5a5,true);
 }
 for(const [j,t,r,a] of [[0,.77,5,.68],[0,.52,6,-.94],[2,.39,5,.34],[9,.73,7,-1.03],[10,.62,5.7,-.45],[5,.671,6,1.91],[5,.5,5,-.4]]){
   if(baby||adult&&![0,5,9].includes(j))continue;
   petal(head,F(stems[j],t),r,-.27,.1,a,.28,0xc17b54,0xffc7a6,true)
 }
 for(const [j,t,sign] of [[0,.35,-1],[5,.341,1],[9,.527,-1]]){
   if(baby)continue;
   const [x,y,z]=F(stems[j],t);
   stalk(head,[[x,y,z],[x+sign*3,y+1,z+2],[x+sign*5,y+5,z+4]],.63,0xe6a16c,12,8,4,.37);
   sphere(head,0xfac7b2,x+sign*5,y+5,z+4,1.31,1.73,1.31,8,11)
 }
 for(const s of [-1,1]){
   stalk(head,[[s*3,51,11],[s*13,59,10],[s*17,68,6],[s*14,75,7],[s*13,78,3]],1.73,0xebad60,12,16,6,.12);
   stalk(head,[[0,48,20],[s*7,55,18],[s*11,59,14],[s*12,65,13],[s*9,67,16]],.96,0xffc86d,12,17,5,.13);
 }
 function comb(P,r=.76,c=0xdfa269,taper=.24){
   const p=HP(P).map(v=>v.slice(0,3));stalk(head,p,r,c,13,Math.max(7,(P.length-1)*4),6,taper);return p
 }
 function nacre(x,y,z,r,aspect=1,c=0xffead5,kind=11){
   const p=headPos(x,y,z);sphere(head,c,...p,r,r*aspect,r*.96,r>2.65?13:8,kind);return p;
 }
 function fold(P,ca,cb,a,amp=1.81,flute=.14,phase=0){
  veil(head,HP(P),ca,cb,-2-a,21,{amp,phase,w:5,n:Math.max(7,(P.length-1)*4),hem:.34,fold:flute,depth:1.04});
 }
 function blade(b,tip,rad,phase=0,metal=0,c1=0xbe6757,c2=0xffe6d3){
   const a=V(...headPos(...b)),end=V(...headPos(...tip)),axis=end.clone().sub(a);
   const cross=V(0,0,1).cross(axis).normalize().applyAxisAngle(axis.clone().normalize(),phase);
   const d=axis.clone().cross(cross).normalize(),c=Q(c1),e=Q(c2);
   grid(head,2,3,c1,metal?13:14,(u,t)=>{
    const q=2*u-1,w=rad*Math.pow(max(.001,S(t*PI)),metal?.68:.54);
    const p=a.clone().addScaledVector(axis,t*(1-.067*q*q*t-(metal?0:.052)*Math.exp(-q*q*19)*Math.pow(t,6)))
     .addScaledVector(cross,w*(q+.14*S(4*t+phase))+.58*rad*S(t*4.6+phase)*t*(1-t))
     .addScaledVector(d,w*(q*q*.54+.24*S(u*5.7+t*4.+phase)+.43*q*t));
    return[p,c.clone().lerp(e,clamp(t+.14*q*q))];
   })
 }
 const gild=(p,e,r,s=0)=>blade(p,e,r,s,1,0x985732,0xf5c38c);
 function nest(P,a,b,phase){
   veil(head,HP(P),a,b,14,0,{w:6,n:16,hem:.54,fold:.184,phase})
 }
 nest([[575,80,83,2,.12],[564,85,86,7.2,-.12],[554,91,85,9,.21],[544,101,83,7,-.14],[540,112,82,1,.4]],0xce8263,0xffdac7,.65);
 nest([[540,104,75,.25,.18],[544,98,81,6.52,.46],[551,94,83,7.3,-.17],[564,91,88,7.25,.25],[573,85,94,1.15,.84]],0xfcdbbe,0xc17a66,2.4);
 nest([[566,84,86,1,.14],[578,82,90,4.71,.12],[588,81,87,7.34,.53],[600,82,88,8.35,.04],[615,91,82,7,.13],[624,103,87,.09,-.46]],0xad6045,0xf2bcab,5.6);
 nest([[574,85,96,1,.18],[584,85,94,4.68,.22],[596,84,91,5.72,.24],[603,85,86,4.12,-.33],[611,96,87,.09,.21]],0xd7a079,0xf7ceb7,2.73);
 comb([[544,113,93],[550,102,84],[553,94,84],[563,85,87],[570,85,90],[577,85,95]],1.37,0xca8157,.72);
 comb([[573,83,89],[583,85,92],[596,84,96],[603,80,91],[604,78,89],[611,81,85]],1.12,0xd78f55,.47);
 comb([[553,96,99],[551,99,104],[554,103,107],[557,101,107],[563,92,98]],.57,0xe0a772,.26);
 comb([[571,83,96],[569,88,104],[568,95,107],[571,94,102]],.7,0xd0a76e,.3);
 blade([568,85,93],[552,97,96],3.64,-.03,0,0x96432f,0xf6c9af);
 blade([576,82,99],[587,75,97],3.28,-.35,0,0xb66049,0xeb917b);
 blade([576,82,99],[584,81,100],2.54,.12,0,0xba6637,0xffdabd);
 gild([561,86,93],[565,95,99],1.53,.1);
 blade([572,83,98],[564,94,105],3.54,.14,0,0xb9775c,0xffe4d3);
 blade([572,84,96],[579,93,105],3.72,-.3,0,0xc17a5d,0xffe1db);
 blade([577,81,96],[593,87,102],2.45,.09,0,0x964934,0xffd2b2);
 blade([565,82,96],[553,86,102],3.37,.27,0,0xba7559,0xf5b6a2);
 gild([552,93,92],[538,103,99],1.72,.2);
 nacre(573,87.6,100.8,1.88,1.27,0xdfa98a,13);
 nacre(551,88,99,1.51,1.09,0xffe6da);
 nacre(563,92,100,1.06,1.16,0xffdcc4);
 nacre(593,83,100,1.06,1.09,0xffe6da);
 nacre(598,80,99,1.6,.96,0xffdbcd);
 const knot=[570,80,96],leftPin=[551,91,97],rightPin=[605,77,91];
 comb([knot,[564,82,94],[558,84,93],leftPin,[544,94,93],[533,96,88],[525,93,82]],1.57,0xb5724c,.18);
 comb([knot,[576,77,94],[585,73,91],[593,74,89],rightPin,[616,81,84],[623,90,79]],1.03,0xc17a51,.27);
 comb([[573,81,94],[581,82,94],[590,79,96],[599,80,98],[602,86,98]],.87,0xebb87e,.3);
 comb([[564,79,90],[566,84,96],[570,85,100],[574,83,98],[575,78,92],[571,74,90]],1.15,0xc98856,.45);
 nacre(570,80,100,2.83,1.08,0xffebce);
 nacre(570,85,101,1.44,.95,0xffead5);
 gild(knot,[580,88,102],2.65,.43);gild([564,82,95],[552,79,94],2.33,-.55);
 blade([560,84,93],[535,69,79],4.35,.25,0,0xc16952,0xffdec5);
 blade([556,85,97],[539,77,94],4.15,-.43,0,0xd66c5f,0xffd5bf);
 blade([557,84,98],[546,73,87],3.11,.41);
 blade([552,88,94],[531,82,87],3.14,-.14,0,0xb36a53,0xffe4c8);
 gild([549,85,88],[528,77,84],2.1,-.22);
 comb([[554,86,95],[546,83,99],[536,83,97],[526,81,93],[522,77,91]],.59,0xffd497);
 if(ascend){comb([[535,31,42],[540,46,57],[547,51,71],[551,57,79]],.78,0xd89757);
 blade([549,56,76],[545,47,74],3.2,.1,0,0xb96355,0xf7a297);
 nacre(550,54,76,2.4,1.14,0xffc2ab);}
 comb([leftPin,[546,95,101],[543,101,103],[544,109,102],[547,114,106],[553,108,109],[558,97,103],[563,92,98]],.77,0xaf7541,.55);
 comb([leftPin,[557,93,102],[557,98,105],[552,103,109],[548,109,108]],.6,0xe9b471,.31);
 comb([[545,107,103],[547,113,106],[547,120,110],[548,128,112],[546,134,113]],.77,0xb37c4a,.67);
 comb([[558,92,95],[554,94,101],[553,99,102],[549,105,107],[546,109,106]],.5,0xf0cd91);
 comb([[546,113,106],[554,112,112],[563,106,108],[568,100,108],[571,94,102]],.49,0xeac09b,.55);
 nacre(546,134.5,113,1.49,1.56,0xefbf8f,13);
 nacre(547,114,108,1.86,1.18,0xffefd7);
 nacre(553,101,110,1.36,1.4);
 nacre(558,109,112,1.11,1.03);
 nacre(566,102,108,1.23,.97,0xffeddb);
 nacre(551,91,101,2.4,.91,0xf9dfb6,13);
 gild(leftPin,[542,99,104],2.16,-.45);gild([559,88,96],[555,98,105],1.66,.2);
 blade(leftPin,[545,85,99],3.41,-.6);
 blade(leftPin,[537,90,100],3.47,.41,0,0xe17465,0xffc8bf);
 blade(leftPin,[534,98,96],3.18,-.19,0,0xc95f5c,0xffdbc9);
 blade(leftPin,[544,99,105],2.92,-.45,0,0xd88976,0xffedce);
 fold([[548,94,95,1,.1],[540,105,93,8,.27],[534,116,88,8.84,.39],[527,123,81,4,.18],[517,124,75,.1,-.26]],0xfacbc0,0xfff5e3,.67,2.3,.16,2);
 fold([[544,99,97,1,.18],[539,111,97,7.33,-.4],[536,121,96,8.8,-.18],[529,131,87,6.85,.21],[521,134,83,.1,.29]],0xf3ae9f,0xffe5dc,.73,2.55,.14,3.8);
 fold([[547,104,97,.8,.27],[542,117,105,6,.13],[536,132,105,7,.13],[532,141,101,4,-.23],[521,150,99,.2,-.39]],0xedb4a2,0xffddd8,.52,1.85,.19,4.2);
 fold([[540,119,99,.9,.13],[533,130,101,5.44,.48],[530,143,98,5,.32],[524,147,98,3,.16],[515,147,99,.1,.42]],0xe7837d,0xffcec3,.61,2.7,.21,1.12);
 comb([[549,91,94],[540,96,95],[530,103,90],[518,103,84],[514,99,83],[517,95,85]],.53,0xe8a371);
 blade([536,124,101],[527,120,103],3.17,.72,0,0xd46965,0xffb6a5);
 blade([536,124,101],[526,131,100],2.98,.12,0,0xdc7768,0xffdfd1);
 comb([[589,75,94],[596,80,97],[604,85,102],[612,91,105],[617,99,108],[620,105,110]],.91,0xc28b5b,.29);
 comb([[594,78,92],[601,84,96],[606,91,102],[609,96,109],[614,99,112],[616,96,110],[613,92,108]],.53,0xe4b177);
 comb([[606,77,88],[614,81,91],[625,80,86],[636,76,77],[640,73,74]],.78,0xfbd397,.3);
 gild([584,79,95],[597,86,100],2.94,.23);
 gild([606,78,90],[613,68,86],2.32,-.4);
 blade(rightPin,[602,67,92],4.26,.28,0,0xdc836e,0xffdfd9);
 blade(rightPin,[615,70,83],3.59,.05);
 blade(rightPin,[616,78,92],4.75,.71,0,0xd97a66,0xffe4ce);
 blade(rightPin,[601,83,96],3.47,.16,0,0xde8f7a,0xffe5d0);
 nacre(604,76,96,1.82,.9,0xffeed9);nacre(610,93,108,1.42,.97);
 fold([[607,79,92,.35,.08],[616,82,102,6,-.46],[620,92,100,6,-.12],[624,103,106,4,.21],[629,110,110,.25,.42]],0xf9bfac,0xffdbcd,.72,1.7,.14,1.8);
 fold([[611,76,85,.3,.2],[623,83,93,7.1,.2],[633,88,91,9,.36],[647,94,79,6,.17],[662,91,68,.21,-.51]],0xf4a192,0xffead9,.62,3.15,.22,2.9);
 fold([[619,86,93,.3,.12],[630,95,96,7.3,.31],[642,103,90,8,.61],[654,104,83,7,.29],[673,109,76,.25,-.35]],0xf3a197,0xffd9c9,.68,2.85,.18,2.42);
 fold([[625,91,91,.1,.07],[638,104,96,5.7,-.21],[650,117,93,8,.31],[669,121,78,4,-.23],[680,129,72,.25,-.54]],0xf4a597,0xffdfc5,.61,2.7,.2,1.7);
 fold([[636,105,94,.6,.05],[643,123,97,6.6,.24],[647,135,96,5,.22],[655,146,91,3,.19],[668,156,85,.25,.52]],0xefaa92,0xffcaba,.58,2.64,.15,.08);
 comb([[623,84,89],[633,86,91],[646,93,90],[657,98,79],[665,96,72],[666,90,67]],.48,0xe8c283);
 comb([[634,105,92],[642,117,100],[646,132,102],[643,143,100],[646,150,94]],.81,0xd7a26e,.51);
 comb([[642,124,98],[650,136,97],[655,145,91],[654,152,91],[650,157,94],[646,150,94]],.55,0xd1a066,.57);
 nacre(644,133,103,1.58,1.21,0xffecd5);nacre(646,150,95,2.41,1.29,0xffe8be,13);
 nacre(654,146,94,1.44,.95,0xffd7c5);gild([646,142,99],[654,134,94],2.61,.39);

 const backWire=[[0,21,-48],[16,23,-45],[33,28,-35],[43,28,-23],[48,25,-6],[46,27,17]];
 for(let s of [-1,1]){
   const h=backWire.map(([x,y,z])=>[x*s,y,z]);
   stalk(head,h,.83,0xd19356,12,22,5,.67);
   const v=h.map(([x,y,z],i)=>[x*(1+.082*S(i*PI/5)),y-6*S(i*PI/5),z-2*S(i*PI/5)]);
   stalk(head,v,.41,0xe5ac65,12,24,4,.93);
   for(const [t,r] of [[.13,1.31],[.26,1.71],[.53,1.14],[.67,1.55]])bead(head,F(v,t),r,11,0xfde5db);
   const lp=F(h,.52);petal(head,lp,10,.12,.19,-s*1.14,.28,0xca8056,0xffdb9f,true);
   const l=F(h,.292);petal(head,l,9,.15,.25,-s*.68,.32,0xc3785b,0xffc1a8,true);
 }
 ranunculus(head,[0,21,-49],8.3,Math.PI,0,.77);
 sphere(head,0xffdbc2,0,14.2,-50,2.18,2.87,2.12,10,11);
 for(let i=0;i<322;i++)rnd();
 const dropA=headPos(646,150,94);const drop=joint(trunk,'Pendant',246,286.54,94);
 const dropPath=P0([[646,150,94],[656,172,99],[668,197,101],[681,224,105],[690,242,107],[698,264,111],[706,301,112],[712,344,114],[716,392,116]],drop.position);
 stalk(drop,dropPath,.61,0xbf8752,13,35,6,.47);
 const dropTip=(t)=>F(dropPath,t).slice(0,3);
 for(const [t,r,a,c,m] of [[.043,1.76,1.03,0xffc88e,13],[.083,2.1,1.25,0xffead1,11],[.128,3.75,1.02,0xc58651,13],[.166,2.13,.77,0xf6d9a8,13],[.187,3.54,1.35,0xffe6d6,11],[.242,1.81,.74,0xc79552,13],[.306,2.67,1.07,0xffdaba,13],[.386,2.3,.96,0xffe9d8,11],[.434,2.54,.8,0xfec997,13],[.564,2.32,1.25,0xe5ac75,13],[.61,2.66,1.46,0xffe5cb,11]]){
   const q=dropTip(t);sphere(drop,c,...q,r,r*a,r,r>2.65?11:8,m)
 }
 for(const [ta,tb,r,sign] of [[.028,.137,2.88,-1],[.11,.235,5.1,1],[.219,.33,3.87,-1],[.301,.419,2.31,1],[.413,.495,3.33,-1]]){
   const P=Array.from({length:6},(_,i)=>{const u=i/5,[x,y,z]=dropTip(ta+u*(tb-ta));return[x+sign*r*S(PI*u),y+.31*r*S(PI*u),z+.61*r*S(PI*2*u)]});
   stalk(drop,P,.68,0xd49863,13,15,5,.69)
 }
 const jp=F(dropPath,.5).slice(0,3);
 sphere(drop,0xffe9d8,...jp,8.16,8.65,8.16,21,11);
 for(let i=0;i<5;i++){
   const a=tau*i/5;stalk(drop,[[jp[0]-3,jp[1]+11,jp[2]],[jp[0]-2+5*C(a),jp[1]+8,jp[2]+5*S(a)],[jp[0]-1+7*C(a),jp[1]+5,jp[2]+7*S(a)]],1.22,0xffc880,12,7,5,.08)
 }
 for(let i=0;i<2;i++){
  const P=dropPath.slice(5).map(([x,y,z],k)=>[x+3.45*(i-.5)*k*.36,y+(i%2)*2.1,z+(1-i)]);
  stalk(drop,P,.54,0xe4ac75,12,17,5,.71);bead(drop,P[P.length-1],1.61,2,0xfdd394);
 }
 for(let i=0;i<5;i++){
  const s=i-2;
  const P=P0([[698,267,110,1],[698+s,278,111+s,2.3],[702+s*2.7,298,111+s*2,2.7],[700+s*3.43,310+3*C(i),112+s,.74]],drop.position);
  veil(drop,P,i%2?0xff8f82:0xf3c680,0xfdb7a1,-1.62,9,{w:5,n:8,amp:3.1})
 }
 const knotEar=ears[1],cup=knotEar.mem.atY(.537,-8);
 const knotMount=V(...contact(cup,knotEar.mem,'right veil knot',knotEar));
 const bridgeShift=V(),turnBack=new T.Quaternion(),scarfSocket=V();
 function advanceTie(){
    scarfSocket.copy(knotMount).applyQuaternion(knotEar.quaternion).add(knotEar.position).multiplyScalar(head.scale.x).applyQuaternion(head.quaternion).add(head.position);
    bridgeShift.copy(scarfSocket).sub(flight.position).applyQuaternion(turnBack.copy(flight.quaternion).invert());
 }
 for(const s of [-1,1]){
    const ear=ears[s===1?1:0],base=ear.mem.atY(.537,-8),p=contact(base,ear.mem,'ear rosette '+s,ear);
    for(const [dx,dy,dz,r,shade] of [[-8,11,4,4.1,1],[-1,11,4,4.6,0],[8,6,5,4.4,1],[12,-2,7,3.14,0],[7,-9,4,3.24,1]]){
      sepal(ear,p,[p[0]+s*dx,p[1]+dy,p[2]+dz],r,.29*s,1,false,shade)
    }
    sphere(ear,0xffe0c3,p[0],p[1],p[2]+1.5,2.64,2.89,2.61,8,11);
 }

 const flight=joint(trunk,'Stole',242,321,58);
 const wraps=[
   [[642,111,58,1,.6],[665,114,50,11,.33],[685,131,44,14,.67],[709,162,28,8,1.6],[744,169,22,10,2.98],[763,181,14,6,3.8],[765,198,13,6,4.2],[751,209,6,.1,5.08]],
   [[642,129,62,1,.21],[662,166,45,11,.53],[682,196,28,11,.91],[720,216,9,16,1.9],[745,246,-1,15,2.76],[749,294,19,9,3.7],[720,337,37,12,4.6],[692,350,55,8,5.53],[676,370,61,.2,6.51]],
   [[644,140,51,1,.57],[679,177,49,10,.4],[714,211,45,9,.25],[737,249,34,11,.98],[748,291,39,8,1.62],[738,324,49,9,2.34],[715,363,54,.1,3.08]]
 ];
 wraps.forEach((p,i)=>veil(flight,[[0,0,0,.7,.5],...P0(p,flight.position).slice(1)],i===1?0xffdca9:0xffa4a8,i===0?0xfff9f1:0xffb3ac,.2901,5+i,{w:6,n:p.length*4,amp:11,phase:i*2}));

 const chestAngle=.316,claspStone=collar(231,chestAngle,30.05),bigPearl=collar(208,chestAngle+.02,38.5);
 const laceDown=[
   claspStone,collar(226,chestAngle+.022,31.9),collar(222,chestAngle+.03,34.4),collar(214,chestAngle+.027,37.7),
   bigPearl,collar(198,chestAngle+.022,38.25),collar(185,chestAngle+.026,37.2),collar(172,chestAngle+.041,38.1),collar(156,chestAngle+.088,43.2)
 ];
 const claspPlate=(g,s)=>{
   const dir=V(C(chestAngle),0,S(chestAngle)),lat=V(-S(chestAngle),0,C(chestAngle));
   const along=(x,y,d,stone=claspStone)=>V(...stone).addScaledVector(dir,d).addScaledVector(lat,x).add(V(0,y,0)).toArray();
   if(s>0){
    const mount=collar(231,chestAngle,0,'sternum',g);
    clasp(g,[mount,along(0,0,-6),claspStone],2.65,0xbe7755);
    chain(g,laceDown,1,[[.068,1.98,13],[.138,2.52],[.196,1.31,13],[.267,1.93],[.356,2.67,13],[.615,1.86,13],[.662,1.51],[.72,1.22,13],[.82,1.98],[.91,1.23,13],[1,1.74]],.76);
    const jewel=(P,r,h,c=0xffe6d3,k=11)=>sphere(g,c,...P,r,h,r,r>5?16:10,k);
    jewel(along(0,0,1.48),4.09,4.19);
    jewel(bigPearl,6.65,7.6,0xffeee6);
    jewel(along(0,-8,.14,bigPearl),2.13,1.86,0xd78f55,13);
    jewel(along(0,8,-.25,bigPearl),2.43,1.97,0xe39c5c,13);
    jewel(laceDown.at(-1),1.75,3.54,0xffd5bd);
   }
   for(const [x,y,d] of [[11,5,.24],[8,-3,.85],[3,7,-1.62]]){
     const u=along(x*s,y,d),radius=x>9?2.45:1.75;
     sepal(g,claspStone,u,radius,-.35,s,true)
   }
   const stem=[along(0,9,.29,bigPearl),along(4.44*s,6,.94,bigPearl),along(7.5*s,1.26,.8,bigPearl),along(6.11*s,-6,.43,bigPearl),along(0,-9,0,bigPearl)];
   chain(g,stem,1,[[.223,1.19],[.626,1.11,13]],.64);
   const upper=[along(0,2,0),along(10.24*s,1.85,-.8),along(14.65*s,-3.9,-1.5),along(10.9*s,-9,-.74),along(3*s,-5.7,.35),along(0,-1,.21)];
   chain(g,upper,1,[[.38,1.36,13],[.54,1.14]],.63);
 }
 function shoulderJewel(g,s){
   const wing=wings[s>0?1:0],base=wing.position.toArray();
   const a=chestAngle+s*2.15,b=chestAngle+s*1.77;
   const sew0=collar(248,a,0,'wing root '+s,g),sew1=collar(234,b,0,'wing saddle '+s,g);
   const claspPoint=collar(249,a,18.55);
   const tip=collar(231,b,24.42);
   const local=(x,y,z,p=claspPoint)=>[p[0]+x,p[1]+y,p[2]+s*z];
   const bridge=[base,local(-6,13,-13),claspPoint,collar(249,a,8.5),sew0];
   const rib=[sew0,collar(244,a-.045*s,5),claspPoint,local(7,-9,4),tip,sew1];
   const edge=(q,w,ang)=>q.map((p,i)=>[...p,w[i],ang[i]*s]);
   veil(g,edge(bridge,[3,10,14,9,2],[.54,-.22,.19,.3,.28]),0xeb8a7a,0xffd4ba,-.761,15,{w:8,n:17,hem:.48,fold:.16,phase:.71});
   veil(g,edge(rib,[1,5,8,6,5,1],[.15,.18,.22,.21,.23,.27]),0xedb399,0xffdbc2,-.48,16,{w:8,n:19,hem:.48,fold:.21,phase:2.6});
   clasp(g,bridge,1.25);clasp(g,rib,.84);
   for(const [x,y,z,r,ang,sh,b] of [
      [-47,29,25,9.4,.51,1,0],[-37,18,24,10.4,.23,0,0],[-43,-3,27,9,-.27,1,0],
      [-27,24,17,7.9,.47,0,0],[-28,8,21,6.3,-.08,1,0],[-29,-14,22,6.9,-.49,2,0],
      [-13,20,6,5.3,-.15,1,0],[-12,9,9,6.1,.64,0,0],[-16,-12,14,6,-.38,1,0],
      [-39,-10,17,9.1,-.28,1,1],[-28,-24,14,7,-.14,0,1],[-22,-29,12,6.4,.2,1,1],
      [-26,10,11,6.6,.6,2,1],[-21,-4,12,7.3,-.18,1,1],[-17,-15,14,6.6,.18,0,1],
      [-10,-17,9,5.1,-.14,1,1],[5,-16,11,4.3,.28,2,1]
   ]){
     const p=b?tip:claspPoint;
     sepal(g,p,local(x,y,z,p),r,ang*s,s,false,sh)
   }
   const f=[local(-15,8,11),local(-8,3,7),claspPoint,local(5,-4,5),local(10,-10,7),tip];
   clasp(g,f,1.22);
   for(const [t,h,k] of [[.13,1.61,11],[.256,2.35,13],[.4,4.12,11],[.58,2.18,13],[.64,1.72,11],[.87,2.42,11],[1,3.57,13]])bead(g,F(f,t),h,k,k===11?0xffead5:0xe9aa6e);
   ranunculus(g,local(0,0,2.4),9.2,-.61,.14*s,.36,5);ranunculus(g,local(0,0,1.4,tip),6.1,-.28,.6*s,.55,4);
   const drape=[claspPoint,local(-2,-7,8),local(2,-16,14),local(11,-22,13),tip];
   chain(g,drape,1,[[.26,1.84],[.51,2.28],[.64,1.37,13],[.88,1.44]],.56);
   const collarLine=[claspPoint,collar(249,chestAngle+s*1.84,17),collar(245,chestAngle+s*1.58,19),collar(241,chestAngle+s*1.27,21),collar(236,chestAngle+s*1.01,24),collar(233,chestAngle+s*.7,27.7),collar(232,chestAngle+s*.41,29.3),collar(231,chestAngle+s*.25,30.5),claspStone];
   chain(g,collarLine,1,[[.062,1.5,13],[.11,1.74],[.17,1.57],[.31,2.71,13],[.37,1.64],[.477,2.89],[.549,1.51],[.617,2.52],[.69,1.43,13],[.783,2.34],[.864,1.36],[.925,2.41,13]],.79);
   const collarFine=collarLine.map(([x,y,z],i)=>{const a=S(i*PI/8);return[x+a*2.41,y-7.9*a,z+s*2.9*a]});
   chain(g,collarFine,1,[[.234,1.47],[.438,1.61],[.524,1.44,13],[.676,1.8],[.8,1.23]],.44);
   if(s>0){
     const fall=[collarLine[4],collar(233,1.37,22),collar(228,1.33,26),collar(221,1.26,33.6),collar(215,1.24,40.5),collar(202,1.28,39.4),collar(181,1.314,35.65),collar(170,1.36,28.5)];
     chain(g,fall,1,[[.048,1.7],[.137,2.86,13],[.248,1.42],[.346,2.2],[.515,1.88,13],[.755,1.52],[.878,1.61],[1,1.81,13]],.69);
     const d=fall[4];sphere(g,0xffede4,...d,4.01,4.56,4.02,11,11);
     const curl=[fall[1],local(-4,-2,3,fall[2]),local(-4,-1,3,fall[3]),fall[4]];
     chain(g,curl,1,[[.45,1.39,13],[.6,1.29]],.47)
   }
   claspPlate(g,s);
   return tip
 }

 for(const s of [-1,1]){
  const m=(P)=>P.map(([x,y,z,t=0])=>[x,y,(x*.31)*(1-s)+s*z,t*s]);
  for(let i=0;i<6;i++){
   let x=i*12;
   wisps(trunk,m([[194-x*.3,256-i*3,113],[196-x*.76,248-i*4,120],[188-x*.79,233-i*3,124],[148-x*.64,217-i*3+9*rnd(),110]]),14,3,0xf3b5a9,0xfff8ea,.99,13);
   wisps(trunk,m([[188+x*.3,234-i*4,114],[204+x*.35,216-i*5,118],[204+x*.45,192-i*5,112],[194+x*.59,179-i*8+9*rnd(),101]]),13,3,0xe6b6aa,0xfff8ed,.93,13);
  }
  for(let i=0;i<4;i++){
   const k=i*12;longHair(trunk,m([[215-k,213,101],[221-k,188,121],[211-k,165,116],[207-k,113+18*rnd(),92]]),16,0xf2bdad,0xfff2db,.98);
  }
  const g=joint(trunk,'Mantle'+s,0,0,0);

  const shingle=[
   [[541,222,107,1,.4],[521,251,119,15,.61],[477,266,126,21,.27],[427,259,92,14,.32],[382,278,70,.15,.13]],
   [[518,239,111,1,.26],[474,276,95,16,.21],[435,309,83,23,.54],[403,340,65,21,.13],[366,377,64,2,1.1]],
   [[530,242,110,1,.25],[506,264,99,15,.55],[490,278,88,17,.26],[462,309,89,12,.31],[424,343,94,.12,.47]],
   [[509,246,131,1,.1],[478,257,90,12,.33],[433,255,86,12,.12],[393,264,71,11,.17],[361,288,66,.21,.87]],
   [[479,260,90,1,.69],[444,282,92,9,.29],[411,300,88,10,-.1],[364,327,84,7,.13],[322,345,73,.21,.84]],
   [[487,275,93,1,.17],[459,302,90,15,.23],[445,346,75,13,.44],[451,382,56,.21,1.55]]
  ];
  const mantleLeaves=[]; shingle.forEach((gk,i)=>{
   if(baby&&i>3||adult&&i>4)return;
   mantleLeaves.push(patch(g,14+i%2,3,7));
   const q=P0(gk).map(([x,y,z,w,a])=>[x,y,x*.31*(1-s)+z*s,w,s*a]);
   veil(g,q,i%2?0xfca29e:0xfdb4ad,i%3?0xffead8:0xffb6b0,-.418,14+i%2,{w:6,n:14,amp:4,phase:i*2.39});
  });
  if(baby){shoulderJewel(g,s);continue;}
  const gate=shoulderJewel(g,s),tie=collar(216,chestAngle+s*1.77,0,'mantle button '+s,g);
  const lift=collar(216,chestAngle+s*1.77,19.2);
  const couch=(u,t,puff=2.2)=>{const a=mantleLeaves[0].sample(u,t);return [a.p[0],a.p[1],a.p[2]+s*puff]};
  const top=couch(.52,.129),a=[gate,lift,top,couch(.48,.228),couch(.55,.356),couch(.39,.54),couch(.27,.658),couch(.36,.743),couch(.52,.893)];
  clasp(g,[tie,lift,gate],1.26);
  chain(g,a,1,[[.036,1.58,13],[.151,2.52],[.196,1.48,13],[.259,3.54],[.28,1.28,13],[.326,1.42],[.44,2.55],[.52,1.56,13],[.689,1.38],[.802,1.98],[.89,2.07,13],[.959,1.32]],.96);
  if(adult)continue;
  const laces=[[.25,.515,8.35],[.515,.749,12.25],[.749,1,7.85]];
  for(const [a0,b0,L] of laces){
   const f=Array.from({length:7},(_,i)=>{const u=i/6,q=F(a,mix(a0,b0,u));q[1]-=L*S(PI*u);q[2]+=s*L*.51*S(PI*u);return q});
   chain(g,f,1,[[.31,1.21],[.54,1.68],[.74,1.13,13]],.55);
  }
  for(const [t,h,ang] of [[.13,7.7,.54],[.353,5.51,1.67],[.51,7.48,1.31],[.744,5.17,-.41]]){
   const p=F(a,t);if(s>0)ranunculus(g,p,h,.2,.17,ang,4);
   for(const [dx,dy,dz,r,c] of [[-h*2.7,h*.89,3.7,h*.47,1],[-h*2.43,-h*.35,4,h*.58,0],[-h*2.12,-h*.99,1,h*.54,1],[h*.2,h*1.79,4,h*.52,0]]){
    const e=[p[0]+dx,p[1]+dy,p[2]+s*dz];sepal(g,p,e,r,s*(c?.4:-.32),s,false,c);
   }
   bead(g,[p[0],p[1],p[2]+s*1.68],2.08,11,0xffe6ce);
  }
  const shell=(y,a,l,tag)=>collar(y,chestAngle+s*a,l,tag,g);
  const scallop=[[216,1.6,4,.28],[205,1.79,4,-.23],[194,1.52,5,.24],[185,1.3,4,-.11]];
  const links=[];
  for(const [height,az,count,roll] of scallop){
   const stitch=shell(height,az,0,'shoulder sew '+s),rise=height>208?19:height>185?21.8:17.2;
   const pet=shell(height-2,az,rise);
   links.push(pet);
   const ptt=[stitch,shell(height+1,az+.03,rise*.55),pet];
   veil(g,ptt.map((v,n)=>[...v,n===1?7.1:2.5,s*(roll-.15)]),0xe08e81,0xffd5c8,-.52,16,{w:5,n:7,fold:.11,hem:.32});
   for(let j=0;j<count;j++){
    const u=j/(count-1),angle=az+(.5-u)*.74+.071*S(height+j*2.7),scale=.87+.2*S(j*3.1+height);
    const outer=height-8.3-(9.5+3.1*S(height+.31*j))*S(PI*u);
    const tip=shell(outer,angle,rise+4.65+.65*C(j));
    sepal(g,pet,tip,5.51*scale,(roll-.31+.5*u)*s,s,false,(j+count)%3);
   }
   const pearl=shell(height-3,az,rise+2.35);
   sphere(g,0xffdfd2,...pearl,2.52,2.96,2.49,8,11)
  }
  chain(g,[gate,...links],1,[[.15,1.66,13],[.34,1.22],[.45,1.72],[.62,1.39,13],[.819,1.31]],.49);
  const hemLine=[links[0],shell(204,1.424,23.2),shell(194,1.221,22.4),links[3]];
  chain(g,hemLine,1,[[.15,1.4],[.23,1.07,13],[.477,2.25],[.628,1.76],[.71,1.23,13]],.55);
  const cloak=[
    [[467,259,131,12,.33],[433,266,108,11,.05],[404,285,91,8,.35],[374,317,77,.43,.01]],
    [[466,267,130,12,.13],[443,283,117,11,.08],[418,287,100,6,-.27],[394,294,89,.54,.24]],
    [[486,278,127,10,.4],[471,304,112,13,.44],[463,333,92,11,.19],[470,356,78,.28,.7]],
    [[492,276,115,8,-.52],[489,296,109,14,-.38],[483,329,76,9,.51],[465,351,63,.14,.12]],
    [[505,276,113,9,.32],[510,301,91,10,.17],[491,322,74,7,.64],[497,350,55,.23,.15]]
  ];
  cloak.forEach((gk,i)=>{
   const q=P0(gk).map(([x,y,z,w,a])=>[x,y,x*.31*(1-s)+z*s,w,s*a]);
   q.unshift([...top,1,.34*s]);
   veil(g,q,i%2?0xf9a196:0xca776e,i%3?0xffead8:0xffb6b0,-.477,16,{w:6,n:14,amp:4,phase:i*2.39});
  });
  const drops=m([[11,155,83],[-1,136,82],[-6,110,87],[-10,89,85],[-16,72,86],[-13,58,87],[-14,43,84],[-18,25,82]]).map(q=>q.slice(0,3));
  if(s<0)drops.splice(4);drops.unshift(a[7]);chain(g,drops,1,[[.05,1.5],[.23,1.2,13],[.38,1.66],[.643,1.92,13],[.724,1.32],[.863,2.1],[.941,1.39,13]],.62);
  const p=drops.at(-1);sphere(g,0xffe3ce,...p,2.87,4.41,2.94,9,11);
  for(let n=0;n<60;n++)rnd();

 }
 for(const L of legs){
  if(!L.front||!ascend)continue;
  const {thigh,s,knee,dx}=L;
  for(let i=0;i<7;i++){
   const a=i/6*PI,x=23*C(a)-2,z=19.3*s*S(a),h=9-i*2;
   const petal=[[x*.76,h+8,z*.74,1.6,.37],[x-3,h-19,z*1.31,10,.24],[x+6,h-34,z*1.22,8,.51],[x+15,h-56+rnd()*13,z+.14,.3,.81]];
   veil(thigh,petal,0xf79288,0xffdcc6,.41,14,{w:4,n:9,amp:1,phase:i});
   const q=petal.map(([x,y,z,w,t])=>[x+4,y-15,z+3*s,w*.88,t+.12]);veil(thigh,q,0xdf9e9a,0xffe5e3,.39,15,{w:4,n:8,amp:2});
   if(i%2===0)bead(thigh,[x,h-17,z*1.36],2.42,3,0xffefe8);
  }
  for(let i=0;i<3;i++){
   const x=dx-2,a=s*(8+5*i);veil(knee,[[-11+i*5,22-i*6,a,1,.8],[x*.11,0-i*5,a,12,.3],[x*.52,-18-i*5,a,7,.22],[x*.91,-36-i*4,a*.59,.1,.26]],0xf8a5a0,0xfff1de,.41,14,{w:4,n:10,amp:1});
  }
  function arm(y,ang,d=0,tag=null){
    const u=s===1?.5+ang/tau:(ang>=0?1:0)-ang/tau;
    if(tag)y= Math.max(129,Math.min(164.52,y));
    const q=L.mem.atY(u,y);
    const v=V(...q.p).sub(thigh.position);
    return v.add(V(d*S(ang),0,d*s*C(ang))).toArray();
  }
  const scales=[
   [169,-.93,-.35,14,5,0],[169.2,-.41,.03,15,6.1,1],[169.5,.15,.41,18,6.6,2],[169.1,.71,.96,17,5.4,1],[168.7,1.13,1.4,17,4.7,0],
   [160,-.66,-.48,19,6.52,1],[158,-.19,.1,17,6.54,0],[158.5,.34,.64,19,6.31,1],[159,.83,1.09,21,5.38,2],
   [148,-.71,-.24,21,5.16,2],[149,-.25,.25,22,6.42,1],[148,.25,.68,26,6.3,0],[146,.81,1.19,22,5.54,1],
   [138,-.45,.14,24,5.32,0],[135,.17,.71,22,5.17,1],[133,.65,1.03,20,4.12,2]
  ];
  for(const [y,ang,end,len,r,c] of scales){
   const p=arm(y,ang,0,'sleeve '+s),e=arm(y-len,end,7.73+.68*S(ang*3.1+y));
   sepal(thigh,p,e,r*.89,s*(.69*ang+.08),s,false,c);
  }
  const sleeve=[arm(169.6,-.84,0,'sleeve braid '+s),arm(168,-.48,5),arm(165,-.08,7.4),arm(158,.23,7.42),arm(151,.53,7.7),arm(145,.73,7.4),arm(136,.8,6.74),arm(126,.71,5.96),arm(119,.51,3.9),arm(116,.45,0,'sleeve hem '+s)];
  chain(thigh,sleeve,1,[[.112,1.72],[.205,2.61],[.269,1.26,13],[.33,1.67],[.436,2.09,13],[.51,1.3],[.58,2.34],[.721,1.48],[.817,1.36,13]],.57);

 }
 const sew=[
  [7,.853,.39,2.1],[7,.824,.34,.86],[7,.677,.16,1.58],[7,.602,.34,1.17],[7,.496,.38,1.54],[7,.475,.43,.84],[7,.363,.81,1.28],[7,.201,.55,2.03],
  [5,.616,.37,1.71],[2,.401,.56,1.83],[2,.432,.75,1.32],[2,.662,.52,1.53],
  [3,.213,.7,1.58],[3,.292,.37,1.22],[3,.409,.41,2.19],[3,.438,.45,.93],[3,.503,.6,1.65],[3,.648,.36,1.02],[3,.736,.85,1.31],[3,.814,.2,2.02],
  [4,.066,.83,1.46],[4,.186,.52,1.97],[4,.199,.59,.78],[4,.248,.18,1.41],[4,.302,.73,1.68],[4,.338,.82,.92],[4,.384,.53,2.18],[4,.411,.5,.75],[4,.447,.42,1.59],[4,.525,.52,1.72],[4,.602,.68,1.24],[4,.705,.33,1.06],[4,.769,.69,1.02],[4,.801,.65,1.68],
  [0,.503,.11,1.91],[0,.545,.27,1.35],[0,.604,.81,1.18],[0,.733,.32,1.53],[1,.606,.53,2.11],[1,.694,.77,1.18],[1,.753,.15,1.11]
 ];
 for(let k=0;k<sew.length;k++){const [i,t,u,r]=sew[k];if(!silkRegions[i]||baby&&k%3||adult&&k%4===1)continue;beadOn(plume,silkRegions[i],[u,t],r,k%7===1?0xf6be83:k%4===0?0xffdfd4:0xfff3db,k%7===1?13:11)}

 const tip=silkP([[92,121,73],[75,134,91],[54,140,110],[37,131,126],[41,114,139]],7);
 const lastCord=bucket(plume,0).w.length;
 const hem=silkRegions[7].sample(.5,.996);tip[0]=hem.p;
 stalk(plume,tip,.71,0xf8b474,2,16,5,.41);
 for(let i=0;i<5;i++)bead(plume,tip[i],i===2?3.1:1.55,3,0xffcdaa);
 takeWind(plume,lastCord,hem.wind);

 function fineTufts(j,guide,R,n,c1=0xf5c4b5,c2=0xfff7df,layer=16){
  for(let i=0;i<n;i++){
   const shift=(rnd()-.5)*R*1.2,tips=(rnd()-.5)*R*.5;
   const points=guide.map(([x,y,z,tw=0],k)=>[x+shift*(1-k*.19)+tips*k*.58+(rnd()-.5)*R*.53,y+shift*.2+(rnd()-.5)*R*(.42+.18*k),z+shift*.33+R*.33*rnd(),tw+.42*(rnd()-.5)]);
   longHair(j,points,i?R*(.14+.27*rnd()):R,c1,c2,.95,rnd()*tau,layer);
  }
 }
 for(const s of [-1,1]){
  const X=P=>P.map(([x,y,z,a=0])=>[x*s,y,z,a*s]);
  for(let i=0;i<4;i++){
   const d=i*3;
   fineTufts(head,X([[6+d*.72,-9,55],[8+d*.86,-13-d*.17,54.8-d*.1],[9+d*1.13,-17.5,53.8-d*.45],[13+d*1.35,-21-d*.53,50-d*.62]]),1.75,2,0xffebe0,0xfff0e2,18);
   fineTufts(head,X([[4+d*.81,39,26],[4+d*1.8,29,39],[3+d*2.7,22-d*.34,44],[.8+d*3.2,8.2+d*.75,47-d*.67]]),7.2,3,0xf4c2b9,0xfff6e8);
   const v=i*7;
   fineTufts(head,X([[37,24-v,27],[47,18-v,31],[51,6-v,31],[63,3-v,23]]),8,3,0xf8c9bc,0xfff6e5);
   fineTufts(head,X([[48,18-v,12],[51,7-v,19],[58,-3-v,12],[70,-3-v,4]]),5,2,0xf3c2b9,0xfffaeb);
  }
  fineTufts(head,X([[4,34,32],[20,33,40],[25,22,40],[38,16,36]]),8.6,3);
  fineTufts(head,X([[37,25,26],[36,9,38],[42,-2,34],[54,-7,31]]),7.7,4,0xf5bfaf,0xffefdb);
  for(let i=0;i<5;i++){
   const P=[[208-i*12,256-i*3,111],[218-i*14,245-i*4,120],[217-i*16,229-i*5,121],[218-i*19,218-i*6,117]];
   fineTufts(trunk,P.map(([x,y,z])=>[x,y,x*.31*(1-s)+s*z]),13,3,0xe8c5ba,0xfff5df,16);
  }
  for(let i=0;i<10;i++)rnd();

 }
 for(let i=0;i<10;i++)rnd();
 for(const [path,w] of [
  [[[575,171,122],[548,182,117],[535,197,122],[501,202,123]],14],
  [[[564,180,118],[544,208,122],[506,231,127],[504,248,112]],11],
  [[[568,195,121],[534,209,127],[518,240,126],[490,255,124]],11],
  [[[580,193,119],[586,211,119],[561,219,129],[551,239,130]],19],
  [[[576,194,117],[563,208,126],[552,224,132],[556,249,136]],13],
  [[[562,215,119],[590,215,125],[606,227,144],[581,248,149]],15],
  [[[570,227,124],[596,232,133],[611,251,141],[615,273,139]],14],
  [[[590,229,124],[613,250,138],[620,282,133],[614,310,126]],17],
  [[[615,201,101],[634,227,106],[641,257,103],[636,281,96]],11],
  [[[623,184,96],[638,205,101],[644,221,94],[658,230,92]],10],
  [[[609,176,112],[616,194,112],[638,208,112],[648,220,108]],10],
  [[[616,222,105],[640,241,108],[645,265,90],[658,278,86]],12],
  [[[635,246,95],[649,266,91],[641,284,89],[647,298,78]],8],
  [[[614,249,123],[635,277,125],[624,299,117],[629,322,100]],12],
  [[[604,258,123],[614,296,120],[597,309,112],[595,339,110]],13]
 ])fineTufts(trunk,P0(path).map(a=>a.slice(0,3)),w,4,0xe3b5a5,0xffeddb,17);
 for(const {knee,s,front,dx,thigh} of legs){
  const q=dx-knee.position.x,rad=front?12:11;
  for(let i=0;i<(4);i++){
   const a=i/6*PI,x=13*C(a),z=14*s*S(a);
   longHair(knee,[[x-3,13,z],[x*.86-1,-1,z*1.17],[x*.84+q*.17,-13,z*1.05],[x+q*.26-3,-22-rnd()*9,z*.9]],8,0xf2c5ad,0xfff0de,.98,1+i*.36,17);
   longHair(knee,[[x+q*.45-3,-24,z],[x*.87+q*.65-3,-34,z*.96],[x*.9+q*.81-2,-44,z*.79],[x*.81+q*.84-4-rnd()*3,-53-rnd()*10,z*.78]],4.68,0xf8d0b4,0xffedda,.93,1+i*.35,17)
  }
 }

 for(const s of [-1,1]){
  for(let i=0;i<10;i++){
   let x=i*4.74,y=-30+11*(i/9)**2,z=33-26*(i/9)**2;
   let P=[[s*x,y+8,z+7],[s*(x+.72),y-1,z+4],[s*(x+1.6),y-6,z-.49],[s*(x+4.8),y-11-rnd()*7,z-6]];
   longHair(head,P,6.41,0xffe6d3,0xfff3e7,.83,Math.PI*rnd(),17);
  }
  for(let i=0;i<10;i++){
   let a=i/9*PI,x=184+C(a)*44*s,z=69+S(a)*42*s;
   longHair(trunk,[[189+(x-184)*.76,273,70+(z-69)*.8,a],[x,260,z+6*s,a],[x+(x-184)*.13,246,z+14*s,a-.31],[x+(x-184)*.27-14,227+7*rnd(),z+20*s,a-.39]],11,0xf5d4c3,0xfff1de,.95,rnd()*tau,16);
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   let x=169+8*i,z=x*.31+s*(49-1.6*i);
   longHair(trunk,[[x,189,z],[x+5,168,z+6*s],[x-8,146,z+1*s],[x-11,120+rnd()*14,z-18*s]],12,0xeecfba,0xffecd4,.94,rnd()*tau,16);
  }
 }

 const chestSlots=[[-1.01,12],[-.73,19],[-.52,10],[-.31,18],[-.12,12],[.1,14],[.27,19],[.48,10],[.68,16],[.91,12],[1.16,13]];
 for(let i=0;i<chestSlots.length;i++){
  const [a,r]=chestSlots[i],u=C(a),v=S(a),j=9*S(i*3.2);
  const x=167+56*u,z=53+56*v;
  longHair(trunk,[[x-9,194,z,a+1.57],[x+5,162,z+4,a+1.68],[x-8,132+j,z-2,a+1.38],[x-24,112+j,z-6,a+1.51]],r,0xe9bfae,0xffead9,.96,i*.61,17);
  longHair(trunk,[[x-12,156,z,a+1.49],[x-12,138,z,a+1.68],[x-22,111-j*.4,z-6,a+1.47],[x-36,91+j,z-8,a+1.57]],r,0xe8c5b2,0xffede0,1.04,i*.75,18);
 }

 const on=(s,arr)=>arr.map(([x,y,h,r=0])=>[s*x,y,depthAt(x,y)+h,s*r]);
 const lock=(s,pts,w,k,phase,c0=0xf7dfd8,c1=0xfff8f2)=>longHair(mask,on(s,pts),w,c0,c1,k,phase,18);
 for(const s of [-1,1]){
  for(let i=0;i<10;i++){
   const k=i/9,dx=.94*S(i*11+s),v=i*2.5,D=S(1.33*i+s),R=C(.77*i-2*s);
   lock(s,[[6.2*s+D*4+10*k,45+dx,2.3],[6+12*k+dx*6,39-6*k+D,3.3],[7+25*k+6*R,28.5+dx*5,2.1],[12+23*k+dx*6,10.05+9.03*k+dx*5+2.3*D,.43]],3.06+1.42*dx,.342,i*.7,0xffdccd,0xfff8f6);
   lock(s,[[5.6*s+9*k,44+R,.2],[3.3+21*k+dx*3,35+5*R,3.95],[1.5+18*k+4*D,28+6*dx,4.05],[1+22*k+dx*4,13+7*k+dx*6,2.15]],1.18+1.34*k,.448,i*1.3,0xf8ddd5,0xfffbf1);
   lock(s,[[2+i*.74+R,-10.7-v*.42+R*2,.24],[13+i*.81,-13.7-v*.46+D*2,1.2],[25+6*k+dx*4,-12-v*.44+dx,1.93],[41+3.1*dx,-9.6-v*.39+dx*2,1.24]],2.56+dx,.065,i*.81,0xf9ebe6,0xfff7f0);
   lock(s,[[2+3*k+dx,-10.65-v*.36+D,.24],[14,-12.65-v*.41+1.4*dx,1.81],[25+7*k,-10.41-v*.36+D,2.63],[35+2.54*dx,-9-v*.4+D,1.64]],.68+.22*dx,.139,i*1.31,0xfff0ec,0xfffaf3);
   const p=[[31+k*5,25-i*.34,-.1],[39+k*3,14+dx*3,.83],[42+3*k,1.9+dx*3,2.74],[42+1.2*k,-10-5*k+dx*3,1.54]];
   lock(s,p,3.43+dx, .48,i*1.72,0xf6d1bc,0xfff1e7);
   const q=[[22+6*k,-21-v*.16,-.1],[32+3*k,-20+dx-v*.19,1.92],[40+3*k,-12-i*.48+dx*1.8,2.42],[40+k*4,-6-v*.27+dx*4,1.55]];
   lock(s,q,3.5+dx,.32,i*.6,0xffdac9,0xfff5e9);
   if(i%2===0)lock(s,[[4+i,33,1],[7+2.4*i,28+dx*3,2.4],[14+2.36*i,26+D,4.1],[14+2.4*i,19+3*dx,1.61]],2.8+dx,.57,i*1.8,0xffebe5,0xfff8ef);
  }
  for(let i=0;i<11;i++){
   let k=i/10,D=S(i*1.65-s),E=C(i*2.7+s);
   const p=[[8+19*k,-26+3.4*k+E,-.3],[13+17*k,-29+6.6*k+E*1.15,1.38],[18+17*k,-29.4+8.4*k+E,2.4],[25+14*k,-31.6+10.57*k+1.1*D,1.62]];
   lock(s,p,2.53+.63*D,.31,i*2.26,0xffdac9,0xffeee0);
   if(i%2===0)lock(s,[[6*s+9*k,44,2],[4+9*k,34+E,4],[8+17*k+3*E,31+3*D,3.8],[17+18*k,28+5*D,2.8]],1.48+.65*D,.48,i*.9,0xffebdd,0xfff8ef);
   if(i<7)lock(s,[[27+k*7,24+E,1],[25+6*k+E,20+5*D,4.2],[23+11*k,16+6*D,3.53],[18+10*k,14+4*D,2.1]],1.21+.47*D,.316,i*.69,0xfbdcd0,0xfff7f1);
  }
 }

 for(const [P,w,k] of [
  [[[4,45,1.8],[-1,39,4.2],[-2.2,32,4.4],[5,26,2]],3.34,.76],
  [[[6,45,1],[1.2,38,5.75],[3.8,31,5.93],[-.42,24,3.1]],1.62,.68],
  [[[8,43,.32],[7,36,4.19],[12,32,4.85],[12.63,26.8,3.54]],2.1,.64],
  [[[-17,39,1.12],[-18,34,3.17],[-12.4,28.5,4.18],[-13,21.6,2.46]],2.5,.57],
  [[[-9,38,1.81],[-14,32,3.7],[-8,27,3.61],[-5,18,3.18]],2.37,.78],
  [[[19,36,2.2],[13.2,32,4.5],[13.2,26,4.4],[16.9,22.3,1.82]],2.74,.61],
  [[[-1,35,3.06],[-1,27,4.18],[4,21.8,3.25],[5,14.4,1.82]],2.36,.74],
  [[[-20,31,3.6],[-22,25.9,3.32],[-16,22.6,3.4],[-14,15.2,2.21]],2.35,.61],
  [[[28.5,25,2.3],[22.7,23.2,3.07],[22,17.4,3.1],[16.6,13.7,1.34]],1.46,.75],
  [[[-6.2,33.2,3.1],[-13.43,26.7,5.9],[-6.7,21.1,4.3],[-8.3,16.9,3.43]],.86,.69],
  [[[4.7,38.2,4.9],[7.3,33.4,6.12],[13,28.34,6.17],[14.78,24.38,4.8]],1.04,.84],
  [[[-23.2,31.7,2.1],[-19.42,25.3,3.1],[-19.7,21.6,3.21],[-16.4,18.8,2.1]],1.42,.78]
 ])lock(1,P,w,k,w*.612,0xffe6da,0xfffbf9);
 mats[1].uniforms.tether={value:bridgeShift};
 const dropRest=V(...dropA);compile();dropRest.multiplyScalar(head.scale.x);
 function animate(t=0,mode='idle',turn=0,tilt=null,power=0,nod=0){
  const greet=power;
  ut.value=t;ug.value=greet;
  head.rotation.z=.352+.024*S(t*1.52)+.081*greet;head.rotation.x=.023+.031*S(t*1.37)+.11*greet;head.rotation.y=.065+.05*S(t*.95)-.16*greet;
  if(tilt!==null) head.rotation.z=tilt+.024*S(t*1.52)+.081*greet;
  head.rotation.y+=turn;head.rotation.x+=nod;
  if(turn>0)head.rotateX(.193*clamp(turn/1.19));
  trunk.position.y=1.27*S(t*2.35);
  mask.updateWorldMatrix(true,false);blinkL.value.copy(marks.Lp).applyMatrix4(mask.matrixWorld);blinkR.value.copy(marks.Rp).applyMatrix4(mask.matrixWorld);
  drop.position.copy(dropRest).applyQuaternion(head.quaternion).add(head.position);
  drop.rotation.z=.034*S(t*1.74)+.11*greet;drop.rotation.x=.064*S(t*1.31);drop.rotation.y=head.rotation.y-.065;
  flight.rotation.z=.035*S(t*1.82);flight.rotation.x=.052*S(t*1.59);
  const blink=Math.abs(t%4.77-3.32);ears.forEach((v,i)=>{v.rotation.y=(2*i-1)*(.18+.05*S(t*1.9+i));v.rotation.x=.055*S(t*2+i)+.21*greet;shut.value=1-clamp((blink-.012)/.101)});
  for(const [i,l] of legs.entries()){
   const gait=mode==='steps'?Math.pow(Math.max(0,S(t*3.88+(i===0||i===3?0:PI))),2):0,h=i===1?greet:0;
   l.thigh.rotation.z=.407*h+.106*gait;l.knee.rotation.z=-.424*h-.158*gait;l.paw.rotation.z=-.41*h-.06*gait;l.thigh.position.y=l.y+size.y*(22*h+11.5*gait);
  }
  wings.forEach((j,i)=>{j.rotation.z=.058*S(t*1.82+i*.16)-greet*.15;j.rotation.x=(i*2-1)*(.079*S(t*1.48)+.17*greet)});
  advanceTie();
 }

 const scale=.00488,frameY=baby?.714:adult?.894:1.003;
 const g=new T.Group(),body=new T.Group(),control=new T.Object3D(),jaw=new T.Object3D();
 const top=new T.Object3D(),hand=new T.Object3D(),mouth=new T.Object3D(),lid=new T.Object3D();
 root.scale.setScalar(scale);g.add(body);body.add(root,top,control);control.add(jaw,lid);
 mask.add(mouth);mouth.position.copy(marks.lip);
 top.position.set(182*size.x*scale,frameY*2+.11,72*size.z*scale);
 const front=legs.find(l=>l.front&&l.s===1);front.paw.add(hand);hand.scale.setScalar(1/scale);
 const reduced=!!window.LingMotion?.reduced;
 let action='',request='',begin=-5,busy=false,lastSkill='',beat=-5;
 function bookMotion(key){
   if(key!=='paw'&&key!=='steps')return false;
   request=key;busy=true;return true;
 }
 function update(t,dt,state={}){
   if(request){begin=t;action=request;request=''}
   const now=reduced?0:t,duration=action==='steps'?3.24:1.62,k=clamp((t-begin)/duration);
   busy=k<1;
   const move=state.act==='cast'||state.act==='lunge'||state.act==='buff'?state.skill:'';
   if(move!==lastSkill){beat=t;lastSkill=move}
   const burst=!move||reduced?0:S(PI*clamp(state.phase??(t-beat)/.8))**2;
   const paw=move==='pearlCounter'||move==='basic',guard=move==='pearlWall';
   const power=max(action==='paw'&&busy?(reduced?.65:S(PI*k)**2):0,paw?burst:0,state.pet?.37:0);
   const walk=!reduced&&(busy&&action==='steps'||state.walkSpeed>0);
   const nod=control.rotation.x*.8+jaw.rotation.x*.16+(state.act==='eat'?.084*A(S(now*9.8)):0)+.16*burst*(guard?1:-1);
   const turn=(options.battle?.89:0)+control.rotation.y*.84;
   animate(now,walk?'steps':'idle',turn,(options.battle?.112:.352)+control.rotation.z*.45,power,nod);
   if(state.sleep)shut.value=1;else shut.value=max(shut.value,clamp(1-lid.scale.y));
   plume.rotation.y=.042*S(now*1.41)+.049*power+.09*burst;
   plume.rotation.z=-.004-.003*S(now*1.59)-.084*burst;
   if(burst)for(const j of wings)j.rotation.z-=burst*(guard?.36:.23);
 }
 // 仅图鉴按首次姿态采样；拖转只做支撑点投影，常驻、全家福和对战不采样。
 let support,a0,y0,view;
 function restingHull(){
   const p=V(),points=[];
   g.updateWorldMatrix(true,true);
   for(const mesh of root.children){
     if(!mesh.isSkinnedMesh)continue;
     mesh.updateMatrixWorld(true);
     const ribbon=mesh.userData.part==='tail',n=mesh.geometry.attributes.position.count;
     const stride=ribbon?3:12;
     for(let i=0;i<n;i+=stride){
       mesh.boneTransform(i,p);
       points.push(p.x*scale,p.y*scale-frameY,p.z*scale,ribbon?.104:.061);
     }
   }
   return new Float32Array(points);
 }
 function bookView(aspect,yaw){
   if(a0===aspect&&y0===yaw)return view;
   a0=aspect;y0=yaw;support ||= restingHull();
   const a=C(yaw),b=S(yaw),k=3.31/max(aspect,.1),q=Math.hypot(k,1);
   let lo=0,hi=0,h=3.74*frameY;
   for(let i=0;i<support.length;i+=4){
     const x=support[i],y=support[i+1],z=support[i+2],r=support[i+3];
     const u=(a*x+b*z)*k,d=-b*x+a*z,depth=.998*d+.06*y;
     lo=max(lo,depth-u+q*r);hi=max(hi,depth+u+q*r);
     h=max(h,depth+3.33*A(.998*y-.06*d)+3.48*r);
   }
   const z=max(h,(lo+hi)*.5);
   view={x:(hi-lo)*.5/k,y:frameY+.06*z,z};return view;
 }
 let done=false;
 g.userData.dispose=()=>{
   if(done)return;done=true;
   const geometries=new Set(),materials=new Set();
   g.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry);
     for(const m of Array.isArray(o.material)?o.material:[o.material])if(m&&m!==K.outlineMat)materials.add(m);
   });
   geometries.forEach(o=>o.dispose());materials.forEach(o=>o.dispose());skeleton.dispose();
 };
 update(0,0);
 return {g,body,head:control,jaw,eyes:[lid],blush:[],wings:[],mouth,top,hand,update,
   bookMotion,bookView,get bookBusy(){return busy;},localBreathing:true,modelHeight:2*frameY,
   walkYaw:1.26,forwardYaw:1.06,frameY,lookK:.12,headDown:.11,centerY:frameY,
   shadowAnchor:V(.55*size.x,0,.147*size.z),footprint:baby?.78:adult?.984:1.13,bouncy:baby?.31:adult?.18:.09};
 }
 pets.pearlcat={label:'珍珠灵猫',name:'珠珠',element:'水',voice:{pitch:1750,type:'sine'},
   egg:{shell:0xf6d2c2,spot:0xe7988b,glow:0xffe7c2},
   stageNotes:{baby:'额间一点珠光，抬爪试探水纹。',adult:'初展双翼，衣褶里藏着花苞。',ascend:'珊瑚托月，长纱曳过满池星光。'},build};
})();
