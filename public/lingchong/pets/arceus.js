(function(){
 const LP=window.LingPets=window.LingPets||{};
 LP["arceus"]={
  label:"五曜碑灵",name:"阿曜",element:"土",voice:{pitch:330,type:'triangle'},egg:{shell:5591385,spot:2303277,glow:7452578},
  hatchLine:'一束灵光破壳而出。',stageNotes:["一枚悬空碑心，裂缝内有曜光。", "石碑分层悬浮，双侧碑页随动作张合。", "五方碑页绕主碑错层悬浮，发动时如印章落地。"],
  lines:{head:['我认得你的脚步。'],belly:['轻一点，会痒。'],wing:['看我的本事！'],tail:['等等，不要拽。'],pet:['今天也一起修行吧。'],eat:['灵果真香！'],night:['晚安。']},
  build(K,stage){
   const {R,baby,spirit,orb,blade,wing,group,gaze,jewel,wisp,finish}=K.sculpt(stage,true);
   const {g,head,body,tail}=R, T=K.THREE;
   const coat=[2303277,5591385,7452578],light=[5591385,12560501,0xfff0cc],edged=[2303277,7452578,12560501],inks=[2303277,0x141d2a];
   const legs=[],dangles=[];
   const s=baby?.86:spirit?1.12:1;
   g.userData.modelId="arceus";g.userData.originalPet=true;
   const O=(p,tag,col,x,y,z,a,b,c,mode=2,n=16)=>orb(p,tag,col,x,y,z,a,b,c,mode,n);
   const paw=(x,y,z,rx,ry,rz)=>{const a=group(body,x,y,z);legs.push(a);O(a,'belly',coat,0,-.099,.02,rx,ry,rz,0,14);O(a,'belly',light,0,-.16,.077,rx*.83,ry*.43,rz*.6,0,12);return a};
   const eyes=(x,y,z,r,col,yaw=.44)=>{for(const t of [-1,1])gaze(t,x,y,z,r,col,yaw,.12,.87)};
   const leaf=(p,tag,colors,path,w=.55)=>blade(p,tag,colors,path,w,false,1);
   
   R.hover=true;R.lift=.09;R.centerY=.79;
   head.position.set(0,1.115,-.015);
   R.mouth.position.set(0,-.106,.198);
   const anchored=new Map();
   const C={ stone:[0x3c3b42,0x56545a,0x787174,0x8c8585], dark:[0x242830,0x414048,0x615858,0x766b66], bronze:[0x72604a,0xa18356,0xc0a270,0xe0c894], jade:[0x4c7264,0x7fa995,0xa7cbb0,0xcee2c8], eye:[0x519782,0x9fe0c6,0xc3ffda,0xe3ffe9], tablet:[0x333e3e,0x536663,0x718078,0x8c9383]};
   const noise=(n)=>{const a=Math.sin(n*127.1+31.7)*43758.5453;return a-Math.floor(a)};
   const V=(x,y,z)=>new T.Vector3(x,y,z);
   function batchFor(parent,em=false){
     if(!anchored.has(parent))anchored.set(parent,[{p:[],c:[]},{p:[],c:[]}]);
     return anchored.get(parent)[em?1:0];
   }
   function tri(dst,a,b,c,palette,i,face=false) {
     const f=noise(i*1.63+11.7),mix=face?.24+.55*f:f;
     const g=new T.Color(palette[1]).lerp(new T.Color(palette[face?2:Math.min(3,Math.floor(f*4))]),mix);const d=[a,b,c];
     for(let q=0;q<3;q++){
       const v=d[q];const shade=.945+.085*noise(i*2.7+v.x*19+v.y*9+v.z*7);
       dst.p.push(v.x,v.y,v.z);dst.c.push(g.r*shade,g.g*shade,g.b*shade);
     }
   }
   // Layered rock plates: separate fractured faces, chamfer, and low-poly depth.
   // Points are the artist's front outlines, each with a small front-face depth offset.
   function plate(p, points, palette, depth, cut=.08, mirror=1, em=false){
     const ds=batchFor(p,em);
     const fp=points.map(([x,y,z])=>V(x*mirror,y,z||0));
     const center=fp.reduce((c,v)=>c.add(v),V(0,0,0)).multiplyScalar(1/fp.length);
     const bevel=fp.map(v=>v.clone().lerp(center,cut).add(V(0,0,depth*.11)));
     const rear=fp.map(v=>v.clone().lerp(center,cut*.72).add(V(0,0,-depth)));
     const faces=T.ShapeUtils.triangulateShape(bevel.map(v=>new T.Vector2(v.x,v.y)),[]);
     const safe=(a,b,c,n,front)=>{
      const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      if(front !== undefined && ((area>0)!==front))tri(ds,a,c,b,palette,n,front===true);else tri(ds,a,b,c,palette,n,front===true);
     };
     const seed=ds.p.length*3.1+points.length*7+1;
     for(let i=0;i<faces.length;i++){
       const [a,b,c]=faces[i];const m=bevel[a].clone().add(bevel[b]).add(bevel[c]).multiplyScalar(1/3);
       m.z+=(noise(seed+i)*.087+.021)*depth;
       for(const [j,l] of [[a,b],[b,c],[c,a]])safe(bevel[j],bevel[l],m,seed+j*1.81+i*.29,true);
       safe(rear[a],rear[b],rear[c],seed+i*.1,false);
     }
     let area=0;for(let i=0;i<fp.length;i++){const a=fp[i],b=fp[(i+1)%fp.length];area+=a.x*b.y-b.x*a.y;}
     for(let i=0;i<fp.length;i++){
       const j=(i+1)%fp.length;
       const band=(a,b,c,d,off)=>{if(area>0){safe(a,c,b,seed+i*3+off);safe(a,d,c,seed+i*3+off+.5)}else{safe(a,b,c,seed+i*3+off);safe(a,c,d,seed+i*3+off+.5)}};
       band(bevel[i],bevel[j],fp[j],fp[i],.14);band(fp[i],fp[j],rear[j],rear[i],.85);
     }
   }
   function groove(p,pts,palette,r=.008,mir=1,em=false){
      const ds=batchFor(p,em);
      for(let j=1;j<pts.length;j++){
        const a=pts[j-1],b=pts[j],dt=V((b[0]-a[0])*mir,b[1]-a[1],b[2]-a[2]).normalize();
        const q=V(0,0,1).cross(dt).normalize().multiplyScalar(r);
        const A=V(a[0]*mir,a[1],a[2]),B=V(b[0]*mir,b[1],b[2]);
        const D=A.clone().add(q),E=A.clone().sub(q),F=B.clone().add(q),G=B.clone().sub(q);
        tri(ds,E,G,F,palette,j*66);tri(ds,E,F,D,palette,j*44); // toward +z
      }
   }
   const filigree=(p,pts,mirror=1)=>{groove(p,pts,C.dark,.015,mirror);groove(p,pts.map(([x,y,z])=>[x,y,z+.012]),C.bronze,.009,mirror)};
   function shard(p,x,y,z,w,h,palette,rot=0){
     const g=group(p,x,y,z);g.rotation.z=rot;
     plate(g,[[-w,0,0],[-w*.38,h*.44,.013],[w*.3,h*.61,-.012],[w,h*.09,0],[w*.39,-h*.64,.015],[-w*.22,-h*.84,0]],palette,.07,.17);
     return g;
   }
   function bakeFacets(){
   for(const [joint,batches] of anchored){
     for(let i=0;i<2;i++){
       const {p,c}=batches[i];if(!p.length)continue;
       const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();
       const mat=i?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:15,emissive:0x1a1618,emissiveIntensity:.34,specular:0x24242f});
       if(!i&&spirit){
        mat.customProgramCacheKey=()=> 'original-guardian-weathered-stone-v6';
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 vGuardianPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGuardianPos = position;');
          shader.fragmentShader=`varying vec3 vGuardianPos;
          float rockHash(vec3 v){return fract(sin(dot(v,vec3(127.1,311.7,74.7)))*43758.5453);}
          float rockNoise(vec3 v){
            vec3 q=floor(v);vec3 f=fract(v);f=f*f*(3.-2.*f);
            return mix(mix(mix(rockHash(q),rockHash(q+vec3(1.,0.,0.)),f.x),mix(rockHash(q+vec3(0.,1.,0.)),rockHash(q+vec3(1.,1.,0.)),f.x),f.y),mix(mix(rockHash(q+vec3(0.,0.,1.)),rockHash(q+vec3(1.,0.,1.)),f.x),mix(rockHash(q+vec3(0.,1.,1.)),rockHash(q+vec3(1.,1.,1.)),f.x),f.y),f.z);
          }\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            vec3 p=vGuardianPos;
            float g=rockNoise(p*35.+vec3(p.y*18.,0.,0.));
            float m=rockNoise(p*18.);
            float coarse=rockNoise(p*8.);
            float gray=1.-clamp((diffuseColor.g-diffuseColor.r)*5.5,0.,.66);
            float weather=smoothstep(.745,.91,rockNoise(p*vec3(8.,92.,17.)+m*.27))*gray;
            diffuseColor.rgb*=.79+.23*m+.14*g+.13*coarse;
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.30,.18)*(.86+.29*g),weather*.35);
          `);
        };
       }
       const mesh=new T.Mesh(geo,mat);mesh.userData.part=joint.parent===head?'head':'belly'; joint.add(mesh);
     }
   }
   }
   if(baby){
     R.lift=.12;head.position.set(0,.45,.011);
     const little=group(head,0,0,.029);
     plate(little,[[-.348,.11,.015],[-.314,.263,-.028],[-.22,.326,.047],[-.108,.277,.112],[-.052,.343,.142],[.077,.354,.058],[.207,.294,.07],[.329,.172,.037],[.298,-.055,.052],[.258,-.178,.11],[.085,-.284,.169],[-.041,-.287,.206],[-.173,-.208,.12],[-.299,-.065,.047]],C.dark,.356,.089);
     for(const a of [-1,1]){
       plate(little,[[.061,.107,.232],[.117,.196,.222],[.244,.236,.111],[.306,.176,.087],[.32,.116,.08],[.253,.054,.144],[.112,.031,.243],[.062,.056,.257]],C.stone,.117,.072,a);
       plate(little,[[.035,.007,.264],[.085,.06,.265],[.205,.111,.193],[.25,.115,.149],[.214,.056,.19],[.094,-.046,.274],[.052,-.057,.286]],C.eye,.013,.072,a,true);
       plate(little,[[.052,-.078,.264],[.149,-.041,.234],[.25,.036,.127],[.259,-.082,.141],[.171,-.154,.18],[.126,-.195,.214],[.035,-.26,.205]],C.stone,.16,.065,a);
       filigree(little,[[.063,.074,.294],[.111,.167,.268],[.202,.202,.191],[.258,.169,.145],[.239,.136,.174],[.179,.162,.213],[.111,.126,.284]],a);
     }
     plate(little,[[-.121,.209,.154],[-.137,.343,.081],[-.081,.413,.054],[-.102,.474,.021],[-.03,.473,-.032],[.033,.538,-.081],[.083,.424,-.032],[.071,.317,.057],[.19,.259,.004],[.116,.156,.143],[.04,.231,.194],[.008,.141,.205],[-.041,.117,.205]],C.jade,.121,.078);
     const curl=[];for(let i=0;i<38;i++){const t=i/37,the=1.1+t*5.61,r=.083*(1-t*.77);curl.push([-.025+Math.sin(the)*r,.327+Math.cos(the)*r,.205+(t*.014)]);}
     groove(little,curl,C.bronze,.012);
     plate(little,[[-.036,.147,.271],[.026,.167,.265],[.086,.072,.227],[.054,.031,.285],[.034,-.15,.282],[-.003,-.182,.271],[-.047,-.082,.282]],C.bronze,.031,.075);
     const chips=[shard(body,-.064,.128,.004,.079,.095,C.stone,-.18),shard(body,.111,.096,-.022,.032,.055,C.jade,.23),shard(body,-.17,.314,-.196,.041,.067,C.dark,.2)];
     R.top.position.set(0,.47,.008);R.mouth.position.set(0,-.139,.28);R.hand.position.set(-.178,.44,.25);
     bakeFacets();
     const finished=finish();
     finished.update=(t,dt,opt={})=>{
       const active=opt.act==='cast'?1:0; little.rotation.z=.036*Math.sin(t*1.65)-active*.12;
       for(let i=0;i<chips.length;i++){chips[i].rotation.y=.22*Math.sin(t*1.3+i)+active*.55;chips[i].rotation.z=.22*Math.sin(t*1.7+i);}
     };
     return finished;
   }
   const helm=group(head,0,0,.03);
   if(spirit){
     // The face is a tapered mask, not the front of a helmet. Shallow eye sockets are built between four distinct planes.
     plate(helm,[[-.157,.101,-.041],[-.11,.149,.063],[.017,.157,.087],[.134,.099,.009],[.143,.004,.014],[.093,-.087,.089],[.021,-.161,.089],[-.069,-.138,.061],[-.123,-.059,.024]],C.dark,.205,.064);
     const crest=group(helm,0,.034,-.012);
     plate(crest,[[-.105,.085,.118],[-.143,.211,.054],[-.116,.267,.017],[-.143,.421,-.02],[-.098,.39,-.017],[-.064,.34,.047],[-.008,.317,.014],[.019,.203,.072],[.063,.127,.153],[.018,.04,.176]],C.jade,.067,.042);
     plate(crest,[[-.041,.292,.034],[.018,.283,.003],[.066,.242,.019],[.073,.161,.064],[.11,.089,.111],[.051,.045,.147],[.025,.138,.11],[.005,.217,.078]],C.dark,.09,.04);
     filigree(crest,[[.007,.064,.186],[.035,.124,.147],[.014,.208,.107],[-.035,.263,.077]]);
     for(const a of [-1,1]){
       plate(helm,[[.026,.108,.145],[.095,.148,.113],[.16,.124,.058],[.248,.145,-.005],[.246,.212,-.014],[.313,.254,-.062],[.297,.214,-.054],[.289,.111,.011],[.215,.063,.071],[.136,.055,.139],[.055,.055,.179]],C.stone,.081,.047,a);
       filigree(helm,[[.047,.098,.193],[.099,.123,.159],[.169,.106,.107],[.228,.12,.064],[.265,.137,.024],[.27,.206,.029],[.301,.235,-.023]],a);
       plate(helm,[[.04,.034,.177],[.095,.048,.155],[.175,.07,.092],[.165,.008,.105],[.113,-.022,.15],[.066,-.036,.18],[.034,-.017,.181]],C.dark,.042,.08,a);
       plate(helm,[[.047,.015,.201],[.111,.031,.172],[.151,.044,.141],[.14,.005,.149],[.097,-.011,.185],[.069,-.012,.203]],C.eye,.009,.04,a,true);
       plate(helm,[[.039,-.021,.18],[.095,-.025,.17],[.17,.029,.104],[.151,-.049,.123],[.102,-.087,.151],[.067,-.145,.162],[.026,-.175,.17]],C.stone,.074,.052,a);
       plate(helm,[[.078,.164,.149],[.093,.204,.106],[.111,.269,.032],[.139,.291,-.021],[.129,.237,.036],[.127,.187,.091],[.113,.119,.152]],C.jade,.034,.066,a);
     }
     plate(helm,[[-.024,-.174,.171],[-.033,-.114,.186],[-.024,-.035,.194],[-.047,.083,.177],[.003,.045,.223],[.063,.097,.152],[.032,.03,.192],[.022,-.021,.234],[.009,-.127,.211]],C.jade,.031,.048);
   }else{
   plate(helm,[[-.2,.102,.018],[-.117,.157,.102],[.039,.151,.113],[.177,.095,.037],[.19,-.009,.03],[.107,-.104,.088],[0,-.144,.128],[-.098,-.098,.097],[-.173,-.045,.04]],C.dark,.27);
   for(const a of [-1,1]){
     plate(helm,[[.048,.09,.157],[.123,.125,.11],[.209,.09,.053],[.229,.045,.02],[.176,.008,.076],[.105,.016,.147],[.045,.034,.179]],C.stone,.105,.07,a);
     plate(helm,[[.034,.009,.196],[.094,.023,.174],[.167,.032,.132],[.136,-.004,.148],[.072,-.021,.18]],C.eye,.007,.06,a,true);
     plate(helm,[[.051,-.047,.18],[.121,-.03,.168],[.174,.014,.101],[.178,-.049,.101],[.132,-.104,.112],[.091,-.096,.158],[.055,-.132,.173],[.029,-.141,.186]],C.dark,.084,.085,a);
     plate(helm,[[.07,.108,.174],[.119,.158,.128],[.255,.122,.061],[.283,.174,.022],[.25,.211,.024],[.335,.246,-.018],[.365,.218,-.044],[.316,.105,.018],[.242,.062,.086],[.167,.088,.137]],C.stone,.088,.05,a);
     filigree(helm,[[.097,.117,.200],[.131,.134,.173],[.23,.113,.11],[.276,.142,.101],[.282,.179,.08],[.337,.212,.037]],a);
     filigree(helm,[[.058,-.12,.197],[.078,-.091,.191],[.122,-.077,.175],[.14,-.053,.168]],a);
   }
   plate(helm,[[-.048,-.125,.192],[-.023,-.067,.227],[-.031,.057,.209],[-.058,.145,.163],[-.039,.215,.126],[-.017,.163,.167],[.027,.121,.211],[.064,.146,.152],[.049,.074,.175],[.034,-.025,.211],[.01,-.156,.22]],C.jade,.042,.055);
   // Three-pronged headdress: central jade slab, stepped bronze-sided blade and asymmetrical crown chips.
   if(spirit){
   plate(helm,[[-.05,.159,.119],[-.104,.276,.061],[-.122,.392,-.044],[-.073,.367,-.016],[-.032,.294,.041],[.031,.271,.075],[.052,.199,.113],[.011,.125,.163]],C.jade,.085);
   plate(helm,[[.021,.167,.112],[.077,.253,.057],[.048,.327,.008],[.02,.377,-.045],[.1,.358,-.084],[.143,.286,-.054],[.141,.213,.015],[.088,.131,.086]],C.stone,.093);
   filigree(helm,[[.081,.157,.153],[.111,.226,.103],[.11,.293,.012],[.07,.344,-.025]]);
   shard(helm,-.097,.31,-.024,.019,.066,C.bronze,.15);
   }else{
     for(const a of [-1,1]){
       plate(helm,[[.072,.09,.169],[.11,.164,.149],[.103,.23,.112],[.234,.23,.05],[.241,.293,.014],[.388,.318,-.077],[.405,.254,-.077],[.311,.242,-.019],[.306,.169,.002],[.206,.125,.095],[.128,.104,.138]],C.stone,.083,.05,a);
       filigree(helm,[[.117,.127,.20],[.154,.164,.18],[.154,.204,.169],[.275,.204,.096],[.283,.266,.059],[.382,.281,.005]],a);
     }
     plate(helm,[[-.05,.166,.169],[-.03,.231,.122],[.046,.32,.021],[.079,.362,-.008],[.085,.283,.052],[.037,.181,.143],[.033,.135,.177]],C.jade,.083,.05);
   }
   }
   const torso=group(body,0,.756,-.048);
   plate(torso,[[-.31,.209,.015],[-.187,.302,.023],[-.107,.203,.146],[-.019,.202,.171],[.103,.268,.096],[.285,.216,-.02],[.35,.124,-.053],[.278,-.014,.06],[.169,-.224,.073],[.057,-.337,.12],[-.128,-.256,.112],[-.238,-.134,.091]],C.dark,.28);
   const shoulders=[],hands=[];
   for(const a of [-1,1]){
     const shoulder=group(torso,a*(spirit?.176:.227),.112,-.013);
     if(spirit){shoulder.scale.set(.82,.88,.98);shoulder.rotation.y=a*.16;}
     shoulders.push(shoulder);
     plate(shoulder,[[.007,.077,.16],[.09,.212,.082],[.238,.268,.031],[.41,.148,-.032],[.534,-.013,-.089],[.391,.027,.02],[.319,-.137,.076],[.205,-.178,.13],[.168,-.032,.176],[.056,-.083,.177]],C.stone,.205,.083,a);
     plate(shoulder,[[.128,.128,.187],[.228,.185,.115],[.328,.126,.069],[.439,.064,.017],[.354,.055,.086],[.326,-.007,.119],[.26,.051,.157],[.211,.047,.18]],C.stone,.074,.07,a);
     plate(shoulder,[[.165,-.024,.201],[.223,.012,.177],[.322,-.047,.129],[.291,-.159,.111],[.21,-.218,.169],[.203,-.12,.204]],C.dark,.118,.10,a);
     filigree(shoulder,[[.017,.099,.223],[.104,.199,.172],[.223,.234,.134],[.361,.137,.071],[.463,.051,.028],[.379,.079,.082],[.294,.158,.118],[.21,.163,.142],[.132,.111,.202]],a);
     plate(torso,[[.038,.171,.224],[.134,.226,.199],[.261,.154,.117],[.208,.081,.176],[.241,-.011,.162],[.157,-.099,.244],[.095,-.046,.283],[.033,-.124,.251]],C.stone,.147,.08,a);
     plate(torso,[[.016,.226,.237],[.09,.196,.269],[.145,.147,.263],[.154,.07,.303],[.075,-.015,.309],[.037,-.063,.302],[.069,.069,.327],[.06,.144,.302]],C.jade,.068,.07,a);
     const wrist=group(body,a*.485,.51,.197);wrist.userData.originalJoint="wrist";hands.push(wrist);
     plate(wrist,[[.005,.168,.034],[.139,.152,-.036],[.182,.041,-.045],[.104,-.055,.035],[.058,-.007,.088],[-.031,.04,.089]],C.stone,.164,.1,a);
     plate(wrist,[[.045,.095,.093],[.135,.098,.058],[.135,.019,.055],[.116,-.032,.088],[.065,-.123,.122],[.004,-.178,.111],[.006,-.119,.1],[.036,-.007,.121]],C.jade,.061,.053,a);
     filigree(wrist,[[.004,.116,.13],[.084,.133,.119],[.144,.1,.074],[.131,.04,.114]],a);
     const palm=group(wrist,a*.125,-.078,.075);palm.rotation.set(spirit?1.03:.43,-a*.18,a*(spirit?.41:.26));if(spirit)palm.scale.set(.94,.99,.75);
     plate(palm,[[.012,-.078,.11],[-.023,-.022,.094],[-.052,.042,.011],[.04,.086,.016],[.183,.045,-.045],[.213,-.032,-.039],[.137,-.098,.019]],C.stone,.101,.10,a);
     const digits=[];
     for(let i=0;i<4;i++){
       const d=group(palm,a*(.065+i*.043),.025-i*.005,.037-i*.036);digits.push(d);d.rotation.z=(i-1.6)*a*.145;
       const len=(spirit?.092:.105)+(1-Math.abs(i-1.4)/2)*(spirit?.14:.09);if(spirit){d.scale.x=.73;d.rotation.x=-.57+i*.045;}
       plate(d,[[.012,-.044,.02],[.063,-.011,-.01],[.081,.052,-.024],[.057,len*.74,-.023],[.023,len*.57,.031],[.017,.053,.054],[-.008,-.021,.064]],i===3?C.dark:C.stone,.056,.12,a);
     }
     wrist.userData.digits=digits;
     const thumb=group(palm,-a*.026,.016,.091);
     plate(thumb,[[-.034,-.032,.02],[-.053,.022,-.007],[-.055,.104,.003],[-.012,.118,.031],[.012,.075,.039],[.012,-.021,.06]],C.stone,.061,.11,a);
     shard(body,a*.595,.449,-.048,.048,.077,C.dark,-a*.22);
   }
   const heart=group(torso,.025,.076,.19);
   if(spirit)heart.visible=false;
   plate(heart,[[-.075,.083,.05],[-.033,.136,.033],[.075,.09,.039],[.096,.033,.061],[.016,-.095,.079],[-.062,-.026,.061]],C.jade,.044);
   plate(heart,[[-.046,.045,.108],[-.017,.093,.092],[.038,.06,.105],[.058,.027,.119],[.007,-.048,.123],[-.032,-.011,.125]],C.eye,.011,.13,1,true);
   const skirt=group(body,.019,.438,-.014);
   if(spirit){skirt.scale.set(.775,1.52,.91);skirt.position.set(-.018,.63,-.03);torso.scale.set(.886,.81,.94);torso.position.set(.007,1.017,-.048);head.position.set(.025,1.331,-.012);head.scale.set(.84,.9,.94);}
   plate(skirt,[[-.27,.214,.014],[-.096,.37,.09],[.113,.354,.152],[.253,.183,.043],[.201,-.009,.018],[.098,-.166,.026],[-.014,-.342,.009],[-.102,-.207,.075],[-.16,-.062,.087],[-.222,-.083,.016]],C.dark,.236);
   for(const a of [-1,1]){
     plate(skirt,[[.042,.303,.205],[.161,.259,.157],[.278,.14,.071],[.201,-.017,.108],[.133,-.124,.136],[.069,-.287,.155],[.079,-.055,.202],[.068,.13,.244]],C.stone,.106,.083,a);
     plate(skirt,[[.026,.326,.239],[.081,.266,.253],[.115,.211,.22],[.126,.074,.232],[.089,-.026,.223],[.07,-.2,.198],[.025,-.292,.173],[.029,-.102,.202],[.03,.044,.213],[.064,.164,.252]],C.jade,.037,.053,a);
     filigree(skirt,[[.02,.269,.282],[.067,.244,.269],[.081,.16,.28],[.066,.093,.283],[.056,.03,.256],[.053,-.081,.249]],a);
   }
   plate(skirt,[[-.067,-.084,.13],[-.008,-.036,.164],[.078,-.151,.14],[.028,-.191,.185],[-.011,-.411,.079],[-.042,-.478,.009],[-.062,-.345,.052],[-.096,-.205,.09]],C.jade,.093,.076);
   plate(skirt,[[.073,.17,.262],[.141,.186,.206],[.108,.039,.249],[.166,-.05,.153],[.09,-.183,.141],[.075,-.104,.198],[.101,-.035,.199],[.056,.065,.258]],C.bronze,.027,.09);
   shard(skirt,.079,-.279,-.024,.047,.099,C.dark,-.21);
   shard(skirt,-.062,-.414,-.076,.042,.075,C.jade,.21);

   if(spirit){
    // Chunky crescent of jade starts at one collar and curves over, leaving a hollow beneath it.
    plate(torso,[[-.244,.211,.186],[-.174,.181,.232],[-.091,.139,.28],[-.009,.131,.299],[.076,.155,.31],[.152,.129,.288],[.239,.057,.206],[.191,.046,.262],[.168,.082,.296],[.125,.056,.335],[.067,-.004,.345],[.04,-.083,.326],[.011,-.085,.312],[.034,.024,.319],[-.024,.043,.31],[-.094,.083,.304],[-.169,.133,.261]],C.jade,.061,.041);
    const sail=group(skirt,-.022,.01,.015);
    plate(sail,[[-.173,.206,.185],[-.126,.285,.236],[-.089,.301,.252],[-.031,.361,.233],[.033,.369,.239],[.006,.309,.252],[-.082,.222,.236],[-.159,.139,.216],[-.199,.035,.194],[-.209,-.094,.152],[-.248,-.158,.097],[-.271,-.149,.068],[-.245,-.009,.125],[-.217,.1,.152]],C.jade,.089,.053);
    plate(sail,[[.15,.287,.16],[.197,.237,.127],[.22,.141,.129],[.204,.033,.125],[.127,-.099,.12],[.107,-.209,.119],[.051,-.326,.115],[.039,-.382,.097],[.052,-.217,.104],[.09,-.108,.133],[.142,.011,.158],[.158,.119,.158]],C.jade,.063,.052);
    filigree(sail,[[.061,.311,.268],[.142,.28,.228],[.135,.199,.262],[.07,.15,.292],[.073,.086,.293],[.086,.072,.292],[.076,.035,.292]]);
   }
   const pages=[];
   const pageDefs=spirit?[[-.511,1.586,-.405,-.165,.41],[.58,1.671,-.364,.135,.329],[-.77,1.011,-.295,-.24,.311],[.8,1.033,-.253,.15,.349],[.388,.507,-.395,-.094,.239]]:[];
   const sigils=[
     [[[-.03,.16],[-.03,-.21]],[[-.10,.09],[.04,.09],[.06,.17],[-.077,.17],[-.10,.09]],[[-.1,-.04],[-.035,.035],[.063,-.045]]],
     [[[0,.222],[0,-.171]],[[-.086,.072],[-.056,.142],[.02,.163],[.091,.114],[.084,.036],[.042,-.011],[-.047,.026],[-.086,.072]],[[.01,.066],[.032,.086]]],
     [[[-.09,.029],[.093,.029]],[[.022,.17],[.022,-.188]],[[-.078,-.057],[-.013,-.122],[.074,-.105]]],
     [[[.07,.186],[-.042,.141],[-.071,.062],[.057,.042],[.037,-.045],[-.074,-.086],[-.046,-.186],[.046,-.212]]],
     [[[.07,.176],[-.067,.176],[-.056,.119],[.038,.091],[.015,.029],[-.053,-.057],[.043,-.114],[-.03,-.181]]]
   ];
   for(let j=0;j<pageDefs.length;j++){
     const [x,y,z,roll,h]=pageDefs[j];const slab=group(body,x,y,z);
     slab.rotation.set(.03, x>0?-.22:.22,roll);slab.userData.originalJoint="tablet";
     const w=j<2?.132:.104;
     plate(slab,[[-w,-h*.46,.003],[-w*.99,h*.51,.003],[-w*.56,h*.66,.02],[w*.09,h*.79,-.014],[w*.79,h*.76,-.029],[w,h*.87,-.009],[w*.89,-h*.34,.006],[w*.46,-h*.68,.03],[w*.19,-h*.52,.015],[-w*.2,-h*.79,.008],[-w*.47,-h*.59,.003]],C.tablet,.118,.064);
     filigree(slab,[[-w*.94,h*.37,.075],[-w*.54,h*.43,.08],[-w*.57,h*.58,.078],[w*.07,h*.666,.045],[w*.64,h*.608,.043],[w*.86,h*.76,.043]]);
     filigree(slab,[[-w*.8,h*.28,.075],[-w*.37,h*.337,.067],[-w*.37,h*.51,.066],[w*.15,h*.55,.054],[w*.61,h*.515,.045]]);
     for(const line of sigils[j])groove(slab,line.map(([u,v])=>[u*w/.132,v*h,.067]),C.eye,.0059,1,true);
     shard(slab,-w*.58,-h*.76,-.019,w*.18,h*.128,C.tablet,-.08);
     shard(slab,w*.49,-h*.66,-.034,w*.145,h*.081,C.jade,.15);
     pages.push({slab,x,y,z,roll});
   }
   if(!spirit){
     R.lift=.1;head.position.y=1.017;
     torso.scale.set(.86,.78,.91);torso.position.y=.69;
     skirt.scale.set(.79,.76,.87);skirt.position.y=.392;skirt.position.x=-.028;
     const rockChips=[shard(body,-.078,.113,-.043,.053,.077,C.dark,-.16),shard(body,.114,.05,-.005,.028,.052,C.jade,.17)];
     const sealer=group(torso,.084,-.139,.257);
     plate(sealer,[[-.073,-.052,-.021],[-.114,.024,.021],[-.037,.116,.057],[.072,.123,.039],[.137,.072,.005],[.102,-.043,.013],[.048,-.092,.05]],C.jade,.048);
     const scroll=[];for(let i=0;i<32;i++){const t=i/31,a=1.4+t*6.28,r=.067*(1-.79*t);scroll.push([.009+Math.cos(a)*r,.043+Math.sin(a)*r,.089]);}
     groove(sealer,scroll,C.jade,.009);
   }
   bakeFacets();
   R.hand.position.set(-.6,spirit?.78:.54,.22);R.top.position.set(0,.39,.01);
   const moveExtra=(t,opt,active)=>{
     const charge=opt.act==='cast'?1:active?.47:0;
     torso.rotation.x=.025*Math.sin(t*1.6)-.09*charge;
     skirt.rotation.z=.047*Math.sin(t*1.35);skirt.rotation.y=.07*Math.sin(t*1.04)+.13*charge;
     heart.position.z=.19+.022*Math.sin(t*3)+.052*charge;
     for(let i=0;i<2;i++){
       const a=i?1:-1;const w=hands[i];
       w.position.set(a*((spirit?.485:.381)+.067*charge),(spirit?.724:.43)+.022*Math.sin(t*2+i)+.12*charge,.197+.082*charge);
       w.rotation.set(.14*Math.sin(t*1.5+i)-.29*charge,a*(.09+.18*charge),a*(.09+.11*Math.sin(t*1.6)+.28*charge));
       for(let j=0;j<4;j++)w.userData.digits[j].rotation.x=-.26*charge+.09*Math.sin(t*2.5+j*.4);
       shoulders[i].rotation.z=a*(.035*Math.sin(t*1.7)+.09*charge);
     }
     for(let j=0;j<pages.length;j++){
       const {slab,x,y,z,roll}=pages[j]; const p=t*1.8+j*.91;
       slab.position.set(x*(1+charge*.13),y+Math.sin(p)*.045+((j<2?.02:.078)*charge),z+Math.cos(p)*.033+.11*charge);
       slab.rotation.z=roll+Math.sin(p)*.038+(j%2===0?-.055:.055)*charge;
       slab.rotation.y=(x>0?-.22:.22)+.078*Math.sin(p*.71)+.16*charge;
     }
   };

   const finished=finish();
   finished.update=(t,dt,opt={})=>moveExtra(t,opt,Boolean(opt.act));
   return finished;
  }
 };
})();
