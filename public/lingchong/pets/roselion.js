/* 粉晶天狮兽 · 晶甲天狮兽配色变体 · 三形态共用四足、下颌、分段羽翼和尾骨。不依赖外部贴图。 */
(function(scope){
'use strict';
function build(K,stage){
 if(!['baby','adult','ascend'].includes(stage))throw Error('未知晶甲天狮兽形态');
 const T=K.THREE,baby=stage==='baby',adult=stage==='adult',ascend=stage==='ascend';
 const g=new T.Group(), joints=[], nodes={};
 const P=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const X=P(1,0,0),Y=P(0,1,0),Z=P(0,0,1),V=a=>Array.isArray(a)?P(...a):a.clone();
 const off=(p,x=0,y=0,z=0)=>V(p).add(P(x,y,z));
 const loc=(p,a,f,b,h=0)=>V(p).addScaledVector(a,f).addScaledVector(b,h);
 const mix=(a,b,t)=>V(a).lerp(V(b),t);
 const pi=Math.PI,sn=Math.sin,cs=Math.cos;
 function bone(name,parent,x,y,z){
   const b=new T.Bone();b.name=name;b.rest=P(x,y,z);
   b.position.copy(b.rest).sub(parent?.rest||P());b.i=joints.length;
   (parent||g).add(b);joints.push(b);nodes[name]=b;return b
 }
 const trunk=bone("Thorax",null,0,3.05,0);
 const neck=bone("Collar",trunk,0,3.71,1.27),head=bone("Skull",neck,0,4.79,1.67),jaw=bone("Mandible",head,0,4.94,2.06);
 const wings=[],legs=[],tail=[];
 for(const s of [-1,1]){
   const base=bone('WingRoot'+s,trunk,s*.72,3.83,.72);
   const elbow=bone('Carpus'+s,base,s*1.73,4.94,-.03);
   const veil=bone('Remiges'+s,elbow,s*2.16,4.84,-.20);
   const penn=bone('Primaries'+s,elbow,s*2.16,5.38,-.13);
   wings.push({s,base,elbow,veil,penn});
   for(const front of [true,false]){
     const side=(front?'Fore':'Hind')+s;
     const z0=front?1.55:-1.43;
     const x=s*(front?.89:.90);
     const upper=bone('Brachium'+side,trunk,x,front?3.46:2.96,z0);
     const knee=bone('Knee'+side,upper,x*1.05,front?2.05:1.98,front?1.65:-1.08);
     const ankle=bone('Hock'+side,knee,x*1.075,front?.84:1.33,front?2.18:-2.22);
     const foot=bone('Foot'+side,ankle,x*1.11,.40,front?2.31:-2.34);
     legs.push({s,x,front,upper,knee,ankle,foot});
   }
 }
 const course=[[0,2.97,-1.9],[-.09,2.61,-2.55],[-.34,1.99,-3.02],[-.50,1.48,-3.52],[-.37,1.34,-4.10],[.01,1.56,-4.60],[.42,1.94,-4.88]];
 for(let n=0;n<course.length;n++)tail.push(bone('Plume'+n,tail.at(-1)||trunk,...course[n]));
 const light=0xfff2ea,pearl=0xe9cccc,lilac=0xc4a0aa,blue=0xa47789,slate=0x654952,gun=0x38252f,black=0x241825,shade=0x190f1c;
 const gilt=0xe0b780,ochre=0x906247,red=0xff638a,aqua=0xffd7e7,sky=0xe988ad;
 const layers=['armor','mechanism','ice','glass','lit','bloom'].map(name=>({name,p:[],c:[],b:[]}));
 const cc=new Map();const rgb=c=>{if(!cc.has(c))cc.set(c, new T.Color(c).convertSRGBToLinear());return cc.get(c)};
 function tint(a,b,t){return rgb(a).clone().lerp(rgb(b),t).convertLinearToSRGB().getHex()}
 function vertex(d,b,p,c){
   // 保留原蒙皮，只为口鼻、羽面和金属选取符合粉晶款的局部材料色。
   const l=((c>>16)*.2126+((c>>8)&255)*.7152+(c&255)*.0722)/255;
   const faceFront=(b===head||b===jaw)&&p.z>1.68&&p.y>4.58;
   const noseOrEye=(p.z>2.90&&Math.abs(p.x)<.17&&p.y>=4.94)||(p.y>5.15&&p.y<5.46&&p.z>2.34&&Math.abs(p.x)>.12&&Math.abs(p.x)<.65);
   if(faceFront&&!noseOrEye&&l<.53&&(d.name==='mechanism'||d.name==='armor'))c=tint(c,0xe9cec8,p.y<5.19?.73:.51);
   if(/^(WingRoot|Carpus|Remiges|Primaries)/.test(b.name)&&d.name==='armor'&&l>.58)c=tint(c,0xffbbd0,.27);
   const q=rgb(c);d.p.push(p.x,p.y,p.z);d.c.push(q.r,q.g,q.b);
   d.b.push(b.i)
 }
 function face(b,k,a,c,d,color,other=color,end=other){
   const l=layers[k];vertex(l,b,V(a),color);vertex(l,b,V(c),other);vertex(l,b,V(d),end)
 }
 function tile(b,k,a,c,d,e,col,co=col,ce=co,cf=col){
   face(b,k,a,c,d,col,co,ce);face(b,k,d,e,a,ce,cf,col)
 }
 function frame(a,b,n=Z){
   const v=V(b).sub(V(a)).normalize(),h=V(n);
   if(Math.abs(v.dot(h.normalize()))>.977)h.copy(Math.abs(v.y)<.8?Y:X);
   const w=P().crossVectors(v,h).normalize();return [w,P().crossVectors(w,v).normalize(),v]
 }
 function shaft(b,k,a,d,r,h,c,n=7){
   if(!ascend)n=Math.min(n,baby?5:7);
   const [u,v]=frame(a,d),ring=(p,rad)=>Array.from({length:n},(_,i)=>loc(p,u,rad*cs(2*pi*i/n),v,rad*sn(2*pi*i/n)));
   const l=ring(a,r),m=ring(d,h);
   for(let i=0;i<n;i++){const j=(i+1)%n;tile(b,k,l[i],l[j],m[j],m[i],c);face(b,k,a,l[j],l[i],c);face(b,k,d,m[i],m[j],c)}
 }
 function shell(b,k,sections,c,n=10,wide=X,lit){
   let prev;
   sections.forEach(([x,y,z,r,h],i)=>{
     const p=P(x,y,z),pre=sections[Math.max(0,i-1)],post=sections[Math.min(sections.length-1,i+1)];
     const t=P(post[0]-pre[0],post[1]-pre[1],post[2]-pre[2]).normalize();
     let v=P().crossVectors(t,wide).normalize(),u=P().crossVectors(v,t).normalize();
     const ring=Array.from({length:n},(_,j)=>loc(p,u,r*cs(2*pi*j/n),v,h*sn(2*pi*j/n)));
     for(let j=0;j<n;j++){
       const l=(j+1)%n,col=lit?lit(i,j,n):c;
       if(prev)tile(b,k,prev[j],prev[l],ring[l],ring[j],col);
       if(i===0||i===sections.length-1)face(b,k,p,ring[j],ring[l],col)
     }
     prev=ring
   })
 }
 function gem(b,k,pos,r,c,sc=[1,1,1],m=8,n=5){
   if(!ascend){m=Math.min(m,baby?5:7);n=Math.min(n,baby?3:4)}
   const p=V(pos),q=(i,j)=>off(p,r*sc[0]*cs(j*2*pi/m)*sn(i*pi/n),r*sc[1]*cs(i*pi/n),r*sc[2]*sn(j*2*pi/m)*sn(i*pi/n));
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
     let a=q(i,j),d=q(i,j+1),e=q(i+1,j+1),f=q(i+1,j);
     if(i>0)face(b,k,a,d,f,c);
     if(i<n-1)face(b,k,d,e,f,c)
   }
 }
 // A tapered, ridge-cut crystal or a beveled ceramic blade. Broad-face normal is n.
 const master={
  pearl:[blue,lilac,light,pearl,slate],white:[lilac,pearl,0xffffff,light,blue],
  edge:[gun,slate,lilac,blue,gun],metal:[shade,gun,slate,gun,black],
  shadow:[shade,black,gun,black,shade],gold:[ochre,0xe8bd85,0xfff0cd,gilt,ochre],
  ice:[0x9f3b63,0xb44d71,0xf2b7c1,0xbb627f,0x8e3a5d],
  frost:[0xa85372,0xd9a3af,0xfae4e8,0xcb7a91,0xa44f6f],
  ocean:[0x7f2f53,0xad3d67,0xdf879c,0xa63662,0x97305b],
  dusk:[0x772f50,0x702c3f,0xad4f69,0x7b3b57,0x743953],
  prism:[0xcc758d,0xefa6b4,0xffffff,0xde869c,0xb77288],
  rose:[0xae2d50,0xcf4f71,0xf29fb5,0xcf5677,0xa13a55],
  cyan:[0xcf6786,0xe48a9f,0xfbebed,0xeba3b1,0xbe6682]
 };
 function shard(b,a,d,w,h,n=Z,paint='pearl',opt={}){
   const [u,v,t]=frame(a,d,n),colors=Array.isArray(paint)?paint:master[paint];
   const k=opt.layer??(paint==='dusk'||paint==='ocean'?3:paint==='ice'||paint==='frost'||paint==='prism'?2:paint==='rose'||paint==='cyan'?4:0);
   const skew=opt.skew||0,sweep=opt.sweep||0,bend=opt.bend||0;
   const align=(f,x,z)=>loc(mix(a,d,f),u,w*(x+sweep*4*f*(1-f)),v,h*(z+bend*4*f*(1-f)));
   const cuts=opt.cuts||[[0,.28],[.27,1],[.70,.63],[1,.003]],rim=opt.rim??.79;
   const profile=opt.slim?[[-1,0],[.11,1],[1,.05],[0,-.5]]:[[-1,0],[-rim,.42],[opt.ridge??.08,1],[rim,.29],[1,0],[.17,-.58]];
   let prev;
   for(let i=0;i<cuts.length;i++){
     const [f,r]=cuts[i],col=opt.tips&&i===cuts.length-1?opt.tips:null;
     const ring=profile.map(([x,z])=>align(f+x*skew*r,r*x,z*r));
     const ln=profile.length;
     for(let j=0;j<ln;j++){
       const l=(j+1)%ln,index=opt.slim?[1,3,4,0][j]:[0,1,3,4,4,0][j],c=colors[index],edge=colors[2];
       if(prev){
         const m=prev[j],p=prev[l],q=ring[l],r0=ring[j];
         const tip=j===(opt.slim?1:2)||l===(opt.slim?1:2);
         const stripe=k===2||k===3||k===4;
         const c0=stripe&&tip?(i===1?colors[0]:index===1?colors[1]:colors[3]):c;
         const c1=stripe?(tip?edge:c):(j===1?colors[2]:c);

         if(!stripe&&i!==cuts.length-1&&j===1){
            const shadow=tint(c,colors[0],.29);
            face(b,k,m,p,q,shadow,c,c1);face(b,k,m,q,r0,shadow,c1,c);continue
         }
         if(i===cuts.length-1)face(b,k,m,p,q,c0,c1,col??(stripe?edge:c1));
         else if((i+j)%2){
            face(b,k,m,p,r0,c0,c1,c);
            face(b,k,p,q,r0,c1,tip?edge:c,c);
         }else {
            face(b,k,m,p,q,c,c1,tip&&stripe?edge:c);
            face(b,k,m,q,r0,c,tip&&stripe?edge:c,c0)
         }
       }else face(b,k,a,ring[l],ring[j],c)
     }
     if(i===2&&opt.inlay&&!opt.slim){
       const edge=slot=>loc(mix(prev[2],ring[2],slot),v,.006,u,0);
       const pts=[edge(.14),edge(.40),edge(.74)];
       face(b,4,pts[0],loc(pts[1],u,-w*.062,v,-.001),pts[2],opt.inlay);
       face(b,4,pts[0],pts[2],loc(pts[1],u,w*.053,v,-.001),opt.inlay);
       for(let j=0;j<2;j++)tile(b,1,loc(pts[j],u,-w*.055,v,-.013),loc(pts[j],u,w*.05,v,-.01),loc(pts[j+1],u,w*.05,v,-.012),loc(pts[j+1],u,-w*.055,v,-.01),gun);
     }
     prev=ring;
   }
 }
 function glow(b,p,w,h,normal,color,angle=0){
   const v=P().crossVectors(V(normal),X).normalize(),u=P().crossVectors(v,V(normal)).normalize();
   const point=(x,y)=>loc(p,u,w*x*cs(angle)-h*y*sn(angle),v,h*y*cs(angle)+w*x*sn(angle));
   const src=layers[5];if(!src.uv)src.uv=[];
   tile(b,5,point(-1,-1),point(1,-1),point(1,1),point(-1,1),color);
   src.uv.push(0,0,1,0,1,1,1,1,0,1,0,0)
 }
 function line(b,a,d,r,col){shaft(b,4,a,d,r,r*.4,col,3)}
 function axle(b,p,s,r,active=false){
   const q=V(p);
   for(const [z,m,col] of [[-.50,1,black],[.48,.98,gun],[.58,.79,shade],[.69,.58,slate],[.72,.43,black],[.81,.23,active?red:ochre]]){
     if(!ascend&&(z===.69||z===.58&&baby||z===.72&&!active))continue;
     const l=off(q,s*z*r,0,0);shaft(b,active&&col===red?4:1,l,off(l,s*(z<0?1.04:.13)*r,0,0),m*r,m*r*.89,col,z<.6?9:7)
   }
 }

 // Ribcage, compact couplings, spine, opposing layers of skirt armour
 shell(trunk,1,[[0,2.94,-2.16,.36,.40],[0,2.96,-1.79,.77,.75],[0,2.97,-1.28,.91,.86],[0,2.91,-.68,.72,.69],[0,3.01,.08,.76,.75],[0,3.12,.84,.96,1.04],[0,3.19,1.51,1.02,1.12],[0,3.31,1.95,.76,.92],[0,3.42,2.25,.39,.57]],gun,12,X,(i,j)=>[shade,black,gun,gun,black][(i<6?j:Math.abs(j-1))%5]);
 shell(neck,1,[[0,3.37,1.30,.82,.78],[0,3.92,1.42,.76,.79],[0,4.40,1.56,.57,.69],[0,4.96,1.86,.55,.53]],black,11);
 for(let i=0;i<6;i++){
    const z=1.19-i*.54,y=[4.02,3.87,3.71,3.60,3.71,3.69][i];
    shard(trunk,[0,y-.10,z+.19],[0,y+.31,z-.72],.37,.19,Y,i<3?'pearl':'edge',{skew:.08});
 }
 for(const s of [-1,1]){
   const D=(x,y,z)=>P(s*x,y,z),N=D(.86,.23,.57);
   for(let i=0;i<5;i++){
     if(baby&&i%2)continue;
     const f=i/4,x=.89-.22*sn(pi*f),y=3.02-.06*sn(pi*f),z=.88-i*.47;
     shard(trunk,D(x*.82,y+.40,z+.38),D(x,y-.51,z-.28),.278,.16,D(1,.07,.15),i%2?'metal':'edge',{skew:-s*.13});
     shard(trunk,D(x,y+.17,z+.29),D(x+.05,y-.20,z-.02),.068,.041,D(1,.04,.15),i===2?'rose':'metal',{slim:true});
     shard(trunk,D(.50,y+.42,z+.26),D(.89,y+.63,z-.57),.252,.152,D(.67,.82,.27),i===1?'white':'pearl',{skew:s*.16});
   }
   shard(neck,D(.22,3.56,2.08),D(.56,4.88,2.18),.27,.18,D(.38,.02,1),'metal');
   for(let i=0;i<4;i++){
     if(baby&&i%2)continue;
     let y=3.65+.25*i;
     shard(neck,D(.15,y,2.25),D(.73,y+.66,1.54),.21,.13,D(.8,.2,1),i%2?'edge':'metal',{skew:s*.18});
     shard(neck,D(.55,y+.08,1.87),D(.89,y+.77,1.16),.18,.122,D(1,.1,.23),i===2?'frost':'pearl');
   }
   // Shield-like overlapping breast panels that clip firmly to the sternum
   const chest=(a,d,w,h,name,sk=0,sweep=0)=>shard(trunk,D(...a),D(...d),w,h,D(.42,.08,1),name,{skew:sk*s,sweep:s*sweep});
   chest([.03,2.66,2.17],[1.14,4.35,1.56],.54,.26,'metal',.16);
   chest([.04,3.22,2.40],[1.12,4.50,1.97],.27,.17,'pearl',.14,-.08);
   chest([.05,3.57,2.43],[.90,4.24,2.16],.126,.092,'rose',.23);
   chest([.16,3.32,2.46],[1.08,4.03,2.17],.20,.125,'white',.14,.08);
   chest([.30,3.20,2.35],[.86,3.74,2.19],.123,.089,'metal');
   chest([.39,3.26,2.38],[.69,3.57,2.29],.051,.052,'gold');
   chest([.49,3.28,2.22],[.08,2.42,2.25],.19,.155,'pearl',-.11);
   chest([.74,3.55,2.12],[.48,2.75,2.18],.145,.162,'edge');
   chest([.28,3.10,2.33],[.08,2.32,2.22],.119,.104,'pearl',0,.07);
   // Scapular carapace with high swept tips
   shard(trunk,D(.78,3.43,1.42),D(1.69,4.48,1.12),.407,.28,N,'metal',{skew:s*.20});
   shard(trunk,D(.73,3.52,1.75),D(1.83,4.66,1.19),.31,.23,N,'pearl',{skew:s*.17,sweep:s*.13});
   shard(trunk,D(.93,3.46,1.78),D(1.55,4.15,1.55),.21,.166,N,'white',{skew:-s*.11});
   shard(trunk,D(.98,3.68,1.74),D(1.46,4.11,1.56),.043,.057,N,'gold',{slim:true});
   shard(trunk,D(.85,3.85,1.29),D(1.52,4.89,.75),.24,.19,N,'ice',{skew:s*.12});
   shard(trunk,D(.75,3.95,1.54),D(1.23,4.58,1.26),.18,.14,N,'white');
   shard(trunk,D(1.13,3.43,1.56),D(1.57,3.98,.59),.23,.14,D(.96,.17,.18),'edge');
   shard(trunk,D(.94,3.19,1.69),D(1.55,3.91,1.29),.20,.16,N,'metal');
   axle(trunk,D(1.10,3.39,1.52),s,.25,true);
 }
 shard(trunk,[0,3.28,2.43],[0,2.28,2.32],.21,.14,Z,'metal');
 shard(trunk,[0,3.0,2.54],[0,2.32,2.35],.119,.143,Z,'ice');
 const dCuts={cuts:[[0,.01],[.54,1],[1,0]]};
 shard(trunk,[0,3.14,2.42],[0,3.99,2.44],.345,.14,Z,'edge',dCuts);
 shard(trunk,[0,3.24,2.57],[0,3.90,2.57],.245,.165,Z,'rose',dCuts);
 shard(trunk,[0,3.26,2.678],[0,3.66,2.71],.128,.105,Z,'cyan',dCuts);
 shard(trunk,[0,3.34,2.747],[0,3.60,2.79],.046,.077,Z,[aqua,aqua,light,0xffffff,aqua],{...dCuts,layer:4});
 // Set the heart into a bevelled rose brass chest well, fastening both scapulae into the collar.
 shell(trunk,1,[[0,2.79,1.78,.53,.36],[0,3.12,1.806,.778,.606],[0,3.57,1.795,.831,.699],[0,3.81,1.689,.724,.664],[0,4.079,1.546,.516,.588]],black,11);
 shaft(trunk,1,[0,3.54,2.244],[0,3.54,2.556],.428,.249,gun,7);
 shard(trunk,[0,3.06,2.37],[0,3.944,2.396],.402,.15,Z,'metal',dCuts);
 shard(trunk,[0,3.141,2.54],[0,3.884,2.549],.331,.155,Z,'edge',dCuts);
 shard(trunk,[0,3.321,2.759],[0,3.658,2.794],.139,.099,Z,'cyan',dCuts);
 shard(trunk,[0,3.337,2.87],[0,3.554,2.900],.06,.035,Z,[sky,aqua,light,aqua,sky],{...dCuts,layer:4});
 for(const s of [-1,1]){
    const D=(x,y,z)=>P(s*x,y,z),n=D(.38,.1,1),sideN=D(.79,.09,.67);
    shard(trunk,D(.034,3.242,2.60),D(.772,3.866,2.267),.112,.133,n,'metal',{skew:s*.07});
    shard(trunk,D(.159,3.474,2.739),D(.652,3.865,2.422),.046,.051,n,'rose',{slim:true});
    shard(trunk,D(.073,3.327,2.772),D(.364,3.600,2.512),.044,.048,n,'cyan',{slim:true});
    shard(trunk,D(.32,3.213,2.461),D(.51,3.531,2.378),.054,.052,n,'gold',{slim:true});
    for(let j=0;j<3;j++){
      const y=3.80+.151*j;
      shard(neck,D(.026,y,2.357),D(.43,y+.335,2.235),.131,.101,n,j===1?'edge':'metal',{skew:s*.119});
      shard(neck,D(.083,y+.053,2.451),D(.334,y+.267,2.306),.041,.044,n,'edge',{slim:true});
    }
    shard(trunk,D(.67,3.04,2.004),D(1.46,4.10,1.858),.249,.229,sideN,'metal',{skew:s*.06});
    shard(trunk,D(.696,3.236,2.049),D(1.54,4.303,1.712),.236,.183,sideN,'pearl',{skew:s*.115});
    shard(trunk,D(.797,3.185,1.999),D(1.521,3.92,1.976),.128,.119,sideN,'white',{skew:-.13*s});
    shard(trunk,D(.884,3.433,2.108),D(1.447,3.996,1.908),.053,.054,sideN,'edge',{slim:true});
    shard(trunk,D(.96,3.036,1.952),D(1.438,3.514,1.87),.209,.162,sideN,'edge',{skew:-.07*s});
    shard(trunk,D(.927,3.169,2.006),D(1.201,3.362,1.981),.048,.037,n,'gold',{slim:true});
    for(let j=0;j<5;j++){
       const z=1.12-.60*j,y=3.69+.257*cs(j*pi/2);
       shard(trunk,D(.087,y-.061,z),D(.59,y+.26,z-.58),.183,.155,D(.3,1,-.26),j%2?'edge':'pearl',{skew:s*.184});
       shard(trunk,D(.791,y-.326,z-.12),D(.866,y-.142,z-.686),.155,.13,D(1,.38,-.22),j%2?'metal':'edge',{skew:-s*.16});
    }
    shard(trunk,D(.19,3.19,-2.136),D(.82,3.688,-1.928),.257,.233,D(.399,.26,-1),'pearl',{skew:s*.137});
    shard(trunk,D(.08,2.923,-2.165),D(.729,3.37,-2.076),.167,.108,D(.2,.12,-1),'edge',{skew:-s*.17});
    shard(trunk,D(.222,3.036,-2.184),D(.628,3.224,-2.181),.044,.06,D(.3,.2,-1),'rose',{slim:true});
 }
 // A low shell locks both sides of the focal gem to the chest.
 gem(trunk,1,[0,3.454,2.469],.369,gun,[.972,1.11,.56],9,6);
 glow(trunk,[0,3.58,2.77],.64,.52,Z,0xde315f);
 glow(trunk,[0,3.446,2.91],.303,.322,Z,0xdf537d);
 glow(trunk,[0,3.412,2.91],.143,.24,Z,0xe77e98);
 for(const s of [-1,1]){
   glow(trunk,[s*.406,3.74,2.598],.361,.107,P(s*.34,.09,1),0xd1476c,.52*s);
   for(let i=0;i<4;i++){
     const z=.606-i*.46,y=3.158+.044*i;
     shard(trunk,[s*.709,y+.096,z+.176],[s*.808,y-.425,z-.618],.212,.108,P(s,.2,0),'metal',{skew:s*.11,inlay:i===1?0xc75a77:0});
   }
 }
 // Four kinematic chains. The broad toe blocks articulate with the hock, not the rib cage.
 for(const leg of legs){
   const {s,upper,knee,ankle,foot,front}=leg;
   const a=upper.rest,b=knee.rest,d=ankle.rest,e=foot.rest;
   const D=(p,x,y,z)=>off(p,x*s,y,z),faceN=P(s*.27,0,.95),sideN=P(s,0,.27),thighN=P(s*.67,.16,.78);
   const plate=(j,l,r,w,h,normal,name,sk=.08)=>shard(j,l,r,w,h,normal,name,{skew:s*sk});
   const a1=mix(a,b,.48),d0=mix(b,d,.53),p0=off(e,0,-.18,.12);
   const breadth=front?.41:.51;
   shaft(upper,1,a,b,breadth,.275,black,10);
   gem(upper,1,a,breadth,gun,[1.03,1.13,1.15]);
   axle(knee,b,s,.26);
   shaft(knee,1,b,d,.258,.187,gun,8);shaft(ankle,1,d,e,.185,.21,black,8);
   axle(ankle,d,s,.194,true);axle(foot,e,s,.166);
   if(front){
      plate(upper,D(a,-.03,.11,.26),D(b,.02,.12,.21),.253,.183,faceN,'metal');
      plate(upper,D(a,.34,-.11,-.13),D(b,.20,.10,.046),.28,.13,sideN,'pearl',-.16);
      plate(upper,D(a,.28,-.29,.15),D(b,.13,.14,.18),.172,.121,thighN,'white',-.12);
      plate(upper,D(a,.19,-.41,-.23),D(b,.30,.42,-.56),.20,.132,sideN,'edge',.15);
      plate(upper,D(a1,.06,-.14,.28),D(b,.048,.043,.28),.081,.062,faceN,'gold');
      plate(knee,D(b,0,.19,.21),D(d,.014,-.13,.16),.298,.205,faceN,'edge',-.16);
      plate(knee,D(b,0,.06,.31),D(d,-.025,-.10,.204),.238,.164,faceN,'white',-.164);
      plate(knee,D(b,.25,-.13,.12),D(d,.12,-.06,.12),.186,.11,sideN,'pearl');
      plate(knee,D(d0,.18,-.14,.03),D(b,.368,.43,-.42),.186,.14,thighN,'pearl',-.14);
      plate(knee,D(d0,.189,-.13,-.04),D(b,.285,.20,-.54),.165,.132,sideN,'ice');
   }else{
      gem(upper,1,a1,.41,gun,[1,1.30,1.27]);
      plate(upper,D(a,.08,.59,.10),D(b,.05,-.09,.36),.418,.233,thighN,'metal');
      plate(upper,D(a,.36,.52,.04),D(b,.26,-.08,.24),.415,.234,sideN,'pearl',-.14);
      plate(upper,D(a,.32,.50,.24),D(b,.26,.28,.325),.289,.176,thighN,'white',.09);
      plate(upper,D(a,.14,.11,-.38),D(b,.32,.04,-.30),.277,.21,sideN,'metal',.13);
      plate(upper,D(a,.32,.27,-.19),D(b,.44,.44,-.273),.232,.11,sideN,'edge');
      plate(upper,D(a,.37,.21,-.273),D(a,.62,.86,-.74),.174,.17,sideN,'ice');
      plate(upper,D(a,.185,.44,-.33),D(a,.45,.31,-1.24),.232,.17,P(s,.8,-.2),'pearl');
      plate(upper,D(a,.19,.09,-.47),D(a,.27,-.05,-1.12),.174,.13,P(s,.8,0),'metal');
      plate(knee,D(b,.19,.12,.05),D(d,.10,.035,.015),.192,.165,sideN,'pearl');
      plate(knee,D(b,.23,.03,-.14),D(d,.16,.1,.05),.103,.101,sideN,'edge');
      plate(ankle,D(d,-.03,.20,-.01),D(e,.00,-.068,.26),.22,.154,faceN,'white');
      plate(ankle,D(d,.145,.16,-.12),D(e,.169,-.07,.04),.182,.12,sideN,'pearl',-.17);
      plate(ankle,D(d,.16,-.13,-.13),D(d,.258,.415,-.31),.11,.134,sideN,'edge');
   }
   if(front){
      axle(upper,D(a,.30,-.254,.03),s,.232,true);
      axle(knee,D(b,.095,-.044,.052),s,.209);
      plate(knee,D(d,.059,.22,.077),D(b,.323,.215,-.255),.194,.134,sideN,'ice',-.18);
      plate(upper,D(a,-.075,-.04,.354),D(b,-.058,.192,.31),.223,.175,faceN,'edge',-.12);
      plate(upper,D(a,.084,-.18,.385),D(b,.03,.239,.343),.117,.133,faceN,'pearl',.15);
      plate(upper,D(a,.375,-.077,.014),D(b,.328,.116,.017),.194,.164,sideN,'metal');
      plate(upper,D(a,.412,-.167,.083),D(b,.357,.428,.099),.137,.123,sideN,'pearl',.12);
      plate(upper,D(a,.323,-.194,-.16),D(b,.372,.216,-.189),.127,.123,sideN,'edge',-.18);
      shaft(upper,1,D(a,.392,-.36,-.126),D(b,.315,.128,-.091),.039,.036,ochre,6);
      plate(knee,D(b,.205,.064,-.14),D(d,.172,.13,-.146),.154,.163,sideN,'metal');
      plate(knee,D(b,.312,-.108,-.11),D(d,.211,.184,-.098),.116,.137,sideN,'pearl',-.11);
   }else{
      plate(upper,D(a,.378,.337,-.267),D(b,.41,.077,-.294),.23,.19,P(s,.3,-.65),'edge');
      plate(upper,D(a,.26,.179,-.287),D(b,.27,.179,-.41),.246,.204,P(s,.13,-.73),'pearl');
      plate(ankle,D(d,.03,.086,-.201),D(e,.084,-.025,-.165),.167,.14,P(s*.1,.06,-1),'edge');
      plate(ankle,D(d,.094,-.015,-.198),D(e,.076,.082,-.177),.113,.095,P(s*.3,.06,-1),'pearl');
   }
   for(let i=0;i<2;i++)plate(foot,D(e,-.066+.11*i,.156,-.15),D(e,.072+.077*i,-.329,-.205),.166,.121,P(.51*s,.11,-.93),i?'pearl':'edge');
   shaft(knee,1,D(b,.122,-.03,-.16),D(d,.14,.00,-.14),.059,.041,ochre,6);
   plate(ankle,D(d,0,.05,.15),D(e,.045,-.08,.29),.17,.145,faceN,'pearl');
   plate(ankle,D(d,.11,-.04,-.04),D(e,.325,.37,-.18),.107,.097,sideN,'metal');
   shell(foot,1,[[p0.x,.075,e.z-.18,.25,.212],[p0.x,.075,e.z+.12,.35,.224],[p0.x,.075,e.z+.41,.353,.135]].map(q=>[q[0],.201,q[2],q[3],q[4]*.85]),black,8);
   plate(foot,D(e,0,.13,.09),D(e,0,-.117,.56),.30,.18,P(0,.78,1),'pearl',-.10);
   for(let j=-1;j<=1;j++){
     const a0=off(e,j*.24,-.14,.26-.07*Math.abs(j));
     const p1=off(a0,j*.058,-.248,.516-.058*Math.abs(j));
     shard(foot,off(a0,0,-.047,-.084),off(p1,0,.002,0),.142,.14,P(0,1,.282),'shadow',{cuts:[[0,.51],[.35,1],[.80,.89],[1,0]],ridge:-.12});
     shard(foot,off(a0,0,.096,-.07),off(p1,.016*j,.018,.013),.125,.162,P(0,1,.28),j===0?'white':'pearl',{cuts:[[0,.6],[.36,1],[.71,.86],[1,0]],skew:j*.081});
   }
 }
 for(let i=0;i<tail.length-1;i++){
   const a=tail[i].rest,b=tail[i+1].rest,k=tail[i];
   shaft(k,1,a,b,.157-.013*i,.139-.012*i,gun,8);
   gem(k,1,a,.148-i*.013,black);
   shard(k,off(a,0,.095,0),off(b,0,.138,-.115),.134-i*.009,.10,Y,i%2?'edge':'pearl');
   line(k,off(a,.098,.04,0),off(b,.098,.04,0),.016,i%2?red:sky);
 }
 const end=tail.at(-1),tip=end.rest;
 for(let i=-2;i<=2;i++)shard(end,off(tip,.01*i,0,0),off(tip,.43+i*.19,.72-.07*Math.abs(i),-.62-.076*i),.123,.084,Z,i%2?'prism':'pearl');

 // Feline mask: low brow, forward-facing infraorbital planes and a broad, blunt mirror muzzle.
 shell(head,1,[[0,5.15,1.33,.48,.48],[0,5.25,1.59,.71,.66],[0,5.22,1.99,.723,.63],[0,5.20,2.34,.606,.488],[0,5.075,2.617,.435,.284],[0,5.02,2.798,.286,.184]],gun,11,X,(i,j)=>i<3?[black,gun,slate][j%3]:black);
 shell(jaw,1,[[0,4.87,2.037,.364,.18],[0,4.782,2.366,.411,.174],[0,4.765,2.670,.285,.113],[0,4.789,2.822,.221,.084]],black,9);
 shard(jaw,[0,4.814,2.756],[0,4.463,2.496],.209,.131,Z,'edge');
 shard(jaw,[0,4.781,2.842],[0,4.564,2.628],.163,.107,Z,'pearl');
 for(const s of [-1,1]){
   const P0=(x,y,z)=>P(s*x,y,z),f=P0(.37,.17,.91),n=P0(.86,.22,.59),o=P0(.63,.55,.51);
   const mask=(a,d,w,h,paint,sk=0,n0=f,opt={})=>shard(head,P0(...a),P0(...d),w,h,n0,paint,{skew:s*sk,...opt});
   // Folded triangular ears. A dark inner face differentiates ears from the ice ruff.
   mask([.40,5.50,1.91],[.93,6.11,1.68],.226,.18,'metal',.01,f,{cuts:[[0,.54],[.31,1],[.62,.62],[1,0]]});
   mask([.46,5.55,2.025],[.91,6.114,1.75],.18,.111,'pearl',.04);
   mask([.50,5.615,2.108],[.875,6.033,1.786],.121,.081,'shadow',.01);
   mask([.56,5.689,2.13],[.825,5.986,1.854],.038,.031,'gold');
   // Armor around the temples, the cheek gills sweep backwards instead of forward horns.
   mask([.39,5.128,2.42],[.933,5.587,1.525],.263,.152,'metal',-.16,n);
   mask([.51,5.24,2.406],[.84,5.679,1.698],.158,.117,'pearl',.15,n);
   mask([.256,4.893,2.637],[.876,5.35,1.701],.213,.12,'edge',.19,n);
   mask([.349,4.954,2.592],[.824,5.193,1.932],.156,.131,'pearl',.12,n);
   mask([.393,4.871,2.407],[.933,4.991,1.797],.153,.106,'edge',-.13,n);
   mask([.438,4.873,2.36],[.812,4.852,1.941],.127,.124,'ice',-.08,n);
   // Intentionally lean almond eye apertures with independent inner emissive points.
   mask([.127,5.163,2.729],[.646,5.464,2.316],.183,.125,'shadow',-.03,f);
   mask([.151,5.182,2.806],[.589,5.401,2.469],.057,.055,'rose',-.038,f,{cuts:[[0,0],[.423,1],[.742,.63],[1,0]]});
   mask([.212,5.206,2.823],[.520,5.35,2.57],.025,.026,[0xd4476d,0xed7b9a,0xffecda,0xee829f,red],0,f,{layer:4,slim:true});
   mask([.087,5.228,2.75],[.61,5.615,2.22],.162,.129,'white',.112,f,{sweep:s*.088});
   mask([.217,5.321,2.707],[.73,5.637,2.097],.102,.10,'pearl',.10);
   mask([.169,5.099,2.731],[.661,5.294,2.309],.086,.073,'pearl',.13);
   mask([.181,5.07,2.71],[.675,5.185,2.238],.103,.09,'edge',.08);
   mask([.082,5.507,2.55],[.62,5.866,1.924],.216,.158,'pearl',-.12,o);
   mask([.204,5.577,2.42],[.674,5.938,1.818],.127,.088,'frost',-.17,o);
   glow(head,P0(.404,5.321,2.750),.394,.121,f,0xd92656,.49*s);
   glow(head,P0(.35,5.29,2.808),.199,.046,f,0xe97896,.49*s);
   // Short paired whisker pads and retracting lower jaw.
   mask([.263,5.144,2.768],[.401,4.905,2.782],.174,.136,'edge',-.058,f);
   mask([.11,5.079,2.88],[.377,4.928,2.838],.127,.095,'pearl',.141,f);
   mask([.168,4.917,2.879],[.385,4.888,2.744],.064,.058,'white',-.07);
   mask([.26,4.913,2.839],[.277,4.705,2.821],.05,.06,'white',0,f,{slim:true});
   shard(jaw,P0(.30,4.89,2.25),P0(.207,4.651,2.74),.153,.115,n,'edge');
   shard(jaw,P0(.32,4.817,2.402),P0(.163,4.672,2.779),.095,.080,n,'white');
 }
 shard(head,[0,5.24,2.747],[0,5.843,1.994],.304,.161,P(0,.71,.68),'pearl',{cuts:[[0,0],[.49,1],[.76,.89],[1,0]]});
 shard(head,[0,5.267,2.803],[0,5.998,2.072],.197,.124,P(0,.65,.75),'white',{cuts:[[0,.02],[.42,1],[.81,.58],[1,0]]});
 shard(head,[0,5.44,2.665],[0,5.893,2.242],.062,.055,P(0,.65,.75),'ice',dCuts);
 shard(head,[0,5.31,2.713],[0,5.005,2.956],.166,.10,P(0,.42,.93),'pearl');
 shard(head,[0,5.117,2.943],[0,4.91,2.975],.209,.094,Z,'metal',{cuts:[[0,.49],[.28,1],[.56,.84],[1,0]]});
 for(const s of [-1,1])line(head,[s*.136,5.054,3.009],[s*.047,5.005,3.043],.014,shade);
 // Crystalline sunburst: a flat overlapping fan closest to the face, then a full flowing ruff behind.
 for(const s of [-1,1]){
   const M=(x,y,z)=>P(s*x,y,z);
   const tips=[[.12,6.28,1.53],[.356,6.249,1.45],[.603,6.211,1.289],[.962,6.045,1.148],[1.188,5.822,1.178],[1.342,5.591,1.115],[1.393,5.313,1.166],[1.41,5.033,1.211],[1.305,4.775,1.169],[1.22,4.419,1.34],[1.015,4.187,1.59],[.76,4.036,1.827]];
   for(let i=0;i<tips.length;i++){
     if(baby&&i%2===1)continue;
     const a=(i+.16)*pi/12.9,root=M(.49*sn(a),5.13+.47*cs(a),i<9?1.83:2.03),
       end=M(...tips[i]),w=.172+.067*sn(a),norm=M(.486*sn(a),.41*cs(a),.9);
     if(baby)end.lerp(root,.51);else if(adult)end.lerp(root,.205);
     const z=off(root,0,0,-.306),q=off(end,.05*s,-.14,-.417);
     if(!baby)shard(head,z,q,w*1.18,.146,norm,i%3?'ice':'edge',{skew:.155*s});
     shard(head,root,end,w,.149,norm,i%3?'frost':'prism',{skew:s*(i%2?.096:-.108)});
     if(baby||adult&&i%2)continue;
     const sub=off(mix(root,end,.67),s*.102,.047,.217);
     shard(head,off(root,0,-.092,.126),sub,w*.657,.093,norm,i%3===1?'white':'ice',{skew:.082*s,slim:true});
     if(i===3||i===6||i===8||i===10)glow(head,off(mix(root,end,.72),0,0,.093),.166,.166,norm,0xd27690);
   }
   for(let i=0;i<5;i++){
     if(!ascend&&i%2===1)continue;
     const start=M(.23+.061*sn(i*2),5.57-i*.26,1.294);
     shard(head,start,M(.616+.054*cs(i),5.878-i*.326,.726),.194,.136,M(.34,.2,-.9),i%2?'frost':'prism');
     shard(neck,M(.171,4.69-.17*i,1.138),M(.363,4.277-.197*i,.457),.218,.141,M(.28,.12,-.9),i%2?'metal':'pearl',{skew:.13*s});
   }
   for(let i=0;i<6;i++){
     if(baby&&i%2)continue;
     const y=4.91+.16*i;
     shard(head,M(.34,y,1.72),M(.58+.047*i,y+.097,.493-.032*i),.18,.168,M(.63,.22,-.66),i%2?'ice':'pearl')
   }
 }

 // 左右两套晶羽共用形态函数。绑定空间的有符号 x 轴顺着各侧翼展。
 // 羽根、腕与两层羽列独立摆动。
 for(const {s,base,elbow,veil,penn} of wings){
   const D=(x,y,z)=>P(s*x,y,z),f=D(.17,.05,.99);
   const a=base.rest,b=elbow.rest,carp=D(2.13,5.66,-.1);
   shaft(base,1,a,b,.321,.24,black,11);
   shaft(elbow,1,b,carp,.209,.17,gun,9);
   axle(elbow,off(b,s*.10,0,.07),s,.265);
   // Each blade has a leading edge, a spine and a staggered hollow, not a stack of scaled diamonds.
   function axis(root,tip,n,w,h,bow,crown){
     const [u,v]=frame(root,tip,n);u.multiplyScalar(s);
     return (t,x=0,z=0)=>loc(mix(root,tip,t),u,w*(x+4*bow*t*(1-t)),v,h*(z+4*crown*t*(1-t)));
   }
   function arc(bn,at,k,a,c,d,color,other=color,end=other){
     face(bn,k,at(...a),at(...c),at(...d),color,other,end)
   }
   function sickle(bn,root,tip,w,h,curve,idx,back=1) {
     const norm=D(.19+.09*cs(.9*idx),-.03+.07*sn(idx),back);
     const at=axis(root,tip,norm,w,h,curve*back,.43);
     const lightness=idx===3||idx===0?.33:idx===1?.10:.23;
     const lip=0xfffaf4,flank=tint(0xb58798,0xffe3e8,lightness),marble=tint(0xe5c5ce,0xffffff,lightness);
     // Leading edge has two swept facets and a split nib; trailing edge is stepped for the next blade.
     const rows=[
       [[.01,-.21,0],[0,-.13,.22],[.00,.04,.39],[.02,.34,.12],[.02,.49,.03],[0,.01,-.25]],
       [[.27,-.94,0],[.30,-.76,.38],[.24,-.11,1.0],[.28,.87,.12],[.30,1,.02],[.26,.16,-.68]],
       [[.53,-1.02,.06],[.52,-.94,.38],[.58,-.13,.98],[.42,.83,.31],[.43,.98,.02],[.45,.09,-.7]],
       [[.766,-.64,.11],[.755,-.56,.32],[.72,-.05,.85],[.57,.68,.32],[.57,.75,.0],[.64,.05,-.54]],
       [[.88,-.35,.09],[.87,-.298,.18],[.847,.035,.56],[.712,.579,.08],[.717,.62,.0],[.84,-.05,-.34]],
       [[1,0,.01],[1,0,.01],[1,0,.01],[1,0,.01],[1,0,.01],[1,0,.01]]];
     const tones=[
      [gun,slate,blue,pearl,light,lip],
      [slate,blue,flank,marble,light,lip],
      [gun,slate,flank,pearl,marble,lip],
      [black,gun,slate,blue,flank,light],
      [gun,slate,flank,pearl,flank,light],
      [slate,blue,pearl,light,marble,lip]];
     for(let i=1;i<rows.length;i++)for(let j=0;j<6;j++){
       const t=tones[j],u=rows[i-1],v=rows[i],q=(j+1)%6;
       const k=j===3?1:0;
       const c0=t[i-1],c1=t[i],c2=j===0||j===5?tint(c1,lip,.4):j===2?tint(c1,slate,.4):c1;
       arc(bn,at,k,u[j],u[q],v[q],c0,c2,c1);
       if(i<5)arc(bn,at,k,u[j],v[q],v[j],c0,c1,j===1?tint(c1,lip,.42):c2);
     }
     // Cutout in the polished shell into a midnight inset, with a narrow ivory lip.
     arc(bn,at,1,[.32,-.53,.87],[.60,-.22,1.02],[.66,-.54,.77],gun,slate,blue);
     arc(bn,at,0,[.60,-.22,1.02],[.66,-.54,.77],[.773,-.29,.68],slate,blue,pearl);
     arc(bn,at,0,[.60,-.22,1.04],[.66,-.54,.81],[.54,-.38,1.01],blue,light,lilac);
     arc(bn,at,1,[.45,.1,.92],[.664,.26,.65],[.766,.153,.72],slate,blue,gun);
     arc(bn,at,0,[.58,.13,.90],[.66,.285,.68],[.755,.154,.73],lilac,light,marble);
     arc(bn,at,0,[.57,-.88,.49],[.78,-.647,.391],[.932,-.234,.18],light,0xfff9f3,lip);
     arc(bn,at,1,[.32,.72,.41],[.62,.677,.26],[.68,.396,.53],black,gun,blue);
     // Back: deliberately separate planar ridge catches the camera on a turn.
     arc(bn,at,0,[.17,.13,-.57],[.65,.03,-.61],[.536,-.496,-.40],gun,lilac,slate);
     arc(bn,at,0,[.65,.03,-.61],[.536,-.496,-.4],[.88,-.05,-.28],lilac,pearl,light);
     // The shoulder returns toward the distal edge in two articulated planes. Both front
     // and back of the blade are ridged, including the slender bevel visible broadside.
     arc(bn,at,0,[.544,-.72,.704],[.628,-.119,1.045],[.862,-.266,.477],gun,blue,pearl);
     arc(bn,at,0,[.628,-.119,1.064],[.778,-.281,.777],[.862,-.266,.481],slate,light,0xfff1ef);
     arc(bn,at,0,[.625,-.114,1.095],[.718,-.22,.96],[.761,-.17,.834],gun,blue,light);
     arc(bn,at,1,[.42,.48,.626],[.602,.271,.805],[.579,.486,.608],shade,gun,slate);
     arc(bn,at,0,[.576,.557,.603],[.676,.466,.505],[.761,.45,.398],pearl,light,light);
     arc(bn,at,1,[.231,.128,-.74],[.536,-.344,-.627],[.806,.027,-.415],black,gun,slate);
     arc(bn,at,0,[.46,-.176,-.793],[.676,.011,-.683],[.823,-.076,-.426],blue,marble,light);
     arc(bn,at,0,[.45,.36,-.605],[.677,.016,-.664],[.809,.066,-.428],slate,blue,lilac);
     arc(bn,at,0,[.549,.256,-.659],[.666,.095,-.677],[.706,.234,-.532],gun,pearl,lilac);
     const collar=at(.19,-.05,.91),lance=at(.60,-.23,1);
     shard(bn,collar,lance,w*.41,h*.56,norm,'metal',{slim:true,sweep:-.21*s,skew:.14*s});
     shard(bn,at(.24,0,1.24),at(.56,-.24,1.05),w*.274,h*.414,norm,'edge',{slim:true,skew:.12*s});
     arc(bn,at,0,[.38,-.12,1.565],[.475,-.21,1.394],[.48,.06,1.348],ochre,gilt,0xf6d598);
     arc(bn,at,1,[.70,-.27,.93],[.745,-.187,.876],[.794,-.217,.766],gun,blue,lilac);
   }
   // Prism shell is a tapered irregular hexagonal cut. Its inner vein and reflection edges
   // belong to this bone too, so they have parallax instead of sticking to the screen.
   function prism(bn,root,tip,w,h,bow,index,ember=0) {
     const n=D(.16+.09*sn(index),.07*cs(index),1),at=axis(root,tip,n,w,h,bow,.23);
     const ruby=ember===2;
     const col=ruby?[0x392434,0x572c40,0x8a3c59,0xb45676,0xe8779b,0xfbb0c6,0xfff3f1]:
         [0x4f293f,0x673448,0x894762,0xb45f7e,0xd687a5,0xf5b6cd,0xfff0f3];
     const cut=[[0,.22],[.235,.9],[.477,.987],[.698,.778],[.853,.36],[1,0]];
     const outline=[[-1,0],[-.80,.48],[-.18,.91],[.15,1],[.84,.35],[1,0],[.42,-.79],[-.38,-.86]];
     let last;
     for(let i=0;i<cut.length;i++){
       const [t,r]=cut[i];
       const coords=outline.map(([x,z],q)=>[t+(.055*sn(q*2.71+i*1.75+index*.9)+.071*x)*r,x*r+(i===5?0:.07*sn(index+i)),z*r]);
       for(let j=0;j<8;j++){
         const k=(j+1)%8,seed=index*2.15+j*3.275+i*1.713;
         const a=[1,1,3,1,3,1,2,0][j]+(i>1?1:0),highlight=(j===2||j===7);
         if(!last){arc(bn,at,3,[.01,0,0],coords[k],coords[j],col[0]);continue}
         const tone=col[Math.max(0,a-1)],lit=col[Math.min(6,a+1+(sn(seed)>.44?1:0))];
         if(i===5)arc(bn,at,3,last[j],last[k],coords[j],tone,col[a],col[highlight?6:4]);
         else if(sn(seed*4)<.0){
           arc(bn,at,3,last[j],last[k],coords[j],tone,col[a],lit);
           arc(bn,at,3,coords[j],last[k],coords[k],tone,col[a],col[sn(seed)>0?3:2]);
         }else {
           arc(bn,at,3,last[j],last[k],coords[k],tone,col[a],col[a]);
           arc(bn,at,3,last[j],coords[k],coords[j],tone,lit,col[a-1>=0?a-1:0]);
         }
       }
       last=coords;
     }
     // A partially hollow spine, ink-blue heart and a fine bonded seam of ice or ruby light.
     shard(bn,at(.138,.026,.023),at(.932,-.087,.045),w*.64,h*.59,n,ruby?'dusk':'ocean',{layer:2,skew:.066*s,sweep:.15*s,slim:true});
     const cool=ember?0xe95980:0xe38ba0,glint=ember?0xf3a1b7:0xf8d9de,shadow=ember?0x6f293c:0x8d385b;
     const lead=[
       [.258,-.043,.99],[.412,.153,1.08],[.59,-.168,1.056],[.729,.080,.932],[.91,.018,.455],[.987,0,.083]];
     for(let i=1;i<lead.length;i++){
       const a=lead[i-1],b=lead[i],z=[a[0]+(b[0]-a[0])*.56,(a[1]+b[1])*.5+(ember?.052:.031)*(i===2?1.33:.79),.057+(a[2]+b[2])*.5];
       const c=i===4?glint:cool;
       arc(bn,at,4,a,b,z,shadow,c,i===2?glint:cool);
       if(i===2||i===3){
         const an=[b[0]+.146,b[1]+(i===2?-.434:.342),b[2]*.625];
         arc(bn,at,4,z,b,an,c,shadow,glint)
       }
     }
     const zones=[[[.27,-.55,.69],[.61,-.693,.60],[.69,-.29,.91]],
       [[.523,.395,.903],[.69,.446,.702],[.749,.05,.902]],
       [[.72,-.694,.49],[.734,-.58,.52],[.932,-.193,.255]]];
     for(const [a,b,c] of zones)arc(bn,at,3,a,b,c,col[1],col[5],col[3]);
     arc(bn,at,2,[.171,-.18,-.78],[.78,-.265,-.58],[.54,-.50,-.79],col[1],col[5],col[3]);
     arc(bn,at,0,[.63,-.881,.298],[.664,-.823,.32],[1,0,0],col[1],col[5],col[6]);
     if(index===0||index===4||index===11||index===12||index===3||index===5){
       // Fine lightning inclusions, either blue or ruby. They lie just below the glass' outer bevel.
       const inner=ruby||ember?0xd24d71:0xd06786;
       const branch=[[.312,.178,.979],[.522,-.261,1.054],[.633,-.117,.992],[.748,-.294,.832],[.863,-.177,.598],[.926,-.125,.349]];
       for(let j=0;j<branch.length-1;j++){
         const a=branch[j],b=branch[j+1];
         const h=[a[0]*.30+b[0]*.70,.30*a[1]+b[1]*.70-.036,.30*a[2]+.70*b[2]+.026];
         arc(bn,at,4,a,b,h,shadow,inner,j%2?glint:cool);
         if(j===2)arc(bn,at,4,b,h,[.777,-.625,.45],cool,glint,inner)
       }
       arc(bn,at,4,[.557,.41,.867],[.622,.236,.964],[.65,.171,.994],shadow,cool,glint);
       arc(bn,at,3,[.666,-.132,-.767],[.785,-.461,-.488],[.892,-.128,-.453],col[2],col[5],col[4]);
     }
     // A small integral, moving star flash in the actual facet plane.
     const t= .57+.037*sn(index*3.7),d=at(t,-.121,1.126);
     glow(bn,d,.212,.272,n,cool,.39*index);
     if(index%3!==1){
       const d0=at(t-.015,-.084,1.129),d1=at(t-.033,.012,1.129);
       face(bn,4,d,d0,at(t+.087,-.16,1.039),glint,0xfceff1,cool);
       face(bn,4,d,d1,at(t+.05,-.362,.936),glint,0xfceff1,cool)
     }
   }
   const upper=[
     [2.168,8.05,.465,.276,.58],[4.236,8.191,-.594,.355,.41],[4.969,7.701,-.943,.431,.462],
     [5.305,6.386,-1.187,.413,.491],[4.872,5.532,-1.27,.403,.339]];
   const icy=[
     [3.755,8.365,.124,.361,.19,1],[3.556,7.716,.29,.121,.129,2],
     [4.484,6.921,-1.389,.418,.21,0],[4.464,6.442,-1.532,.128,.096,2]];
   const lower=[
     [4.743,4.814,-1.047,.264,.049,2],[5.274,3.774,-1.119,.463,.259,0],
     [4.583,3.196,-1.904,.370,.19,0],[5.014,2.201,-1.702,.495,.207,0],
     [3.968,2.184,-1.259,.211,.067,2],[4.216,1.103,-1.809,.494,.158,0],
     [3.355,1.404,-1.976,.381,.12,0],[2.706,2.061,-2.089,.334,-.08,0],
     [2.854,2.930,-2.476,.289,-.222,0]];
   upper.forEach(([x,y,z,w,curve],i)=>{
     if(baby&&i!==0&&i!==2&&i!==3||adult&&i===1)return;
     const root=D(1.714+.103*i,5.226+.311*cs((i+.5)*.7),-.151-.11*i);
     const end=D(x,y,z);
     sickle(penn,root,end,w,.201+i*.005,curve,i);
   });
   icy.forEach(([x,y,z,w,c,e],i)=>{
     if(baby||adult&&i!==0)return;
     prism(penn,D(1.745+.167*i,5.26+.095*i,-.041-.092*i),D(x,y,z),w,.193,c,11+i,e)
   });
   lower.forEach(([x,y,z,w,c,e],i)=>{
     if(baby&&i!==1&&i!==5||adult&&i%2!==1)return;
     const p=D(1.769+.144*sn(i),4.822-.039*i,-.124-.055*i);
     const d=D(x,y,z),n=D(.14,.086,1);
     prism(veil,p,d,w,.196+.03*sn(i),c,i,e);
     if(i===5||i===3){
       // A silver crescent continuous with the glass's outer rim.
       const at=axis(p,d,n,w,i===5?.214:.146,c,.22);
       arc(veil,at,0,[.34,-.828,.4],[.57,-1.097,.125],[.582,-.91,.405],slate,light,pearl);
       arc(veil,at,0,[.57,-1.097,.125],[.809,-.736,.113],[.582,-.91,.405],lilac,light,pearl);
       arc(veil,at,0,[.582,-.91,.405],[.809,-.736,.113],[.816,-.453,.387],slate,light,pearl);
       arc(veil,at,0,[.809,-.736,.113],[1,0,0],[.816,-.453,.387],pearl,light,light);
       if(i===5){
          arc(veil,at,0,[.801,-.737,.192],[1,0,0],[.901,-.169,.416],lilac,light,light);
          arc(veil,at,1,[.543,-.51,.894],[.689,-.81,.38],[.739,-.595,.51],gun,slate,blue)
       }
     }
   });
   // There are three planes at the wrist: the dark chassis, scissored shoulder plumes, and
   // shorter alternate white coverts. Their envelopes turn away from the face.
   const little=[
     [1.904,6.214,.34,.277],[2.581,6.934,.332,.248],[3.20,6.542,.431,.297],
     [3.914,6.278,.309,.301],[4.468,5.911,.085,.273],[4.121,5.361,.123,.314],
     [3.608,4.946,.16,.226],[4.063,4.322,.019,.301],[3.964,3.681,-.19,.302],
     [3.438,3.232,-.484,.364],[2.966,2.69,-.784,.344],[2.414,3.296,-.96,.278]];
   for(let i=0;i<little.length;i++){
     if(baby&&![2,4,7,10].includes(i)||adult&&i%3===1)continue;
     const [x,y,z,w]=little[i],r=D(1.633+.133*sn(i*.76),4.923+.162*cs(i*.25),.069-.02*i);
     const d=D(x,y,z),n=D(.26,.033,1),lo=i>=7,bn=lo?veil:penn;
     const at=axis(r,d,n,w,.157,lo?.16:-.13,.19);
     const edge=lo?['frost','edge','ice','pearl','edge'][i-7]:i===1||i===3||i===4?'pearl':i===6?'edge':'white';
     shard(bn,at(.0,.047,-.526),at(1.013,.078,-.84),w*1.06,.175,n,'metal',{skew:.096*s,slim:true,sweep:-.088*s});
     shard(bn,at(.04,0,-.249),d,w,.171,n,edge,{skew:-.143*s,ridge:-.152*s,sweep:.114*s,cuts:[[0,.339],[.34,1],[.669,.818],[1,0]]});
     arc(bn,at,0,[.226,-.288,.898],[.531,-.801,.600],[.841,-.208,.487],slate,pearl,light);
     arc(bn,at,1,[.234,-.21,.912],[.752,.11,.793],[.52,.29,.832],gun,blue,slate);
     arc(bn,at,0,[.234,-.21,.962],[.602,.077,.996],[.467,.175,.934],blue,light,pearl);
     if(i===2||i===4||i===7||i===9){
       arc(bn,at,0,[.449,.053,1.123],[.722,.135,.781],[.65,.289,.852],ochre,0xffefbd,gilt);
       arc(bn,at,1,[.508,-.562,.889],[.686,-.328,.849],[.628,-.064,.991],gun,blue,black);
     }
   }
   for(const side of [1,-1]){
     // Articulated coaxial cuff and its silver scutes.
     const n=D(.186,.062,side),q=(x,y,z)=>D(x+.141,y,z*side);
     for(let i=0;i<8;i++){
       if(!ascend&&(i%2===1||side<0))continue;
       const a=1.116-i*.32,lr=1.25+.219*sn(i*1.89);
       const p=q(1.563+.132*cs(a),4.95+.154*sn(a),.123),end=q(1.862+lr*cs(a),4.96+1.20*lr*sn(a),.564-.091*cs(a)+.043*sn(i*1.67));
       shard(elbow,p,end,.221,.181,n,'metal',{skew:s*.169,sweep:.156*s});
       shard(elbow,off(p,0,0,.123*side),off(end,0,0,.084*side),.164,.118,n,i===1||i===4?'white':i%2?'edge':'pearl',{skew:-.14*s,sweep:-.17*s});
       const at=axis(p,end,n,.22,.178,.10,.22);
       arc(elbow,at,1,[.24,.1,1.27],[.78,.18,1.11],[.689,.552,1.022],gun,slate,blue)
     }
     if(side<0&&!baby){
       // Full return row over the carrier spars; the underside is visible in the rear view.
       const under=[
         [2.38,6.910,-.583,.240],[3.237,6.823,-.981,.324],[3.97,6.30,-1.31,.313],
         [4.241,5.684,-1.453,.278],[3.926,5.215,-1.573,.302],[3.923,4.464,-1.608,.25],
         [3.62,3.791,-1.77,.341],[3.28,3.243,-1.79,.338],[2.658,2.907,-1.94,.318]];
       for(let i=0;i<under.length;i++){
         if(adult&&i%2===1)continue;
         const [x,y,z,w]=under[i],bn=i<5?penn:veil;
         const start=D(1.617+.076*sn(i),4.879+.162*cs(i*.58),-.44);
         const end=D(x,y,z);
         const at=axis(start,end,n,w,.176,i<5?.213:-.096,.29);
         shard(bn,at(.036,.18,0),at(1,.045,0),w,.171,n,'metal',{slim:true,skew:-.093*s});
         shard(bn,at(.095,.016,.567),at(.972,.086,.455),w*.856,.123,n,i<3?'pearl':i<6?'edge':'frost',{sweep:.092*s,skew:.16*s,slim:true});
         arc(bn,at,0,[.233,-.34,.925],[.536,-.51,.963],[.836,.04,.809],gun,pearl,light);
         arc(bn,at,1,[.224,-.08,.939],[.522,-.024,1.231],[.736,.227,.822],black,gun,slate);
         if(i===1||i===5||i===7)arc(bn,at,0,[.418,.027,1.36],[.694,.274,.845],[.63,.024,1.125],ochre,gilt,0xf1d6a1);
       }
     }
     const q0=q(1.841,4.989,.403);
     for(const [u,v,c,rad] of [[0,.105,black,.315],[.101,.157,slate,.272],[.156,.191,gun,.236],[.181,.221,shade,.201]]){
       shaft(elbow,1,off(q0,0,0,u*side),off(q0,0,0,v*side),rad,rad*.93,c,9)
     }
     shard(elbow,q(1.668,4.667,.73),q(2.064,5.368,.722),.124,.091,n,'edge',{skew:.117*s});
     shard(elbow,q(1.746,4.809,.811),q(1.992,5.203,.864),.082,.078,n,'ocean',{skew:-.114*s,layer:2,slim:true});
     shard(elbow,q(1.799,4.893,.899),q(1.958,5.151,.914),.019,.026,n,'rose',{slim:true});
     glow(elbow,q(1.889,5.033,.953),.160,.211,n,red);
     // Silver fork curves around rather than conceals the pin.
     shard(elbow,q(1.765,4.579,.83),q(2.484,5.302,.692),.108,.117,n,'metal',{skew:.16*s,sweep:1.303*s*side});
     shard(elbow,q(1.75,4.581,.899),q(2.436,5.327,.755),.089,.081,n,'pearl',{skew:.16*s,sweep:1.398*s*side});
     shard(elbow,q(1.766,4.732,.937),q(2.256,4.999,.884),.057,.042,n,'white',{skew:.151*s,sweep:.973*s*side});
   }
   // Smooth continuous bridge from the existing shoulder hinges.
   shard(base,D(.77,3.76,.878),D(1.98,5.172,.149),.302,.201,f,'metal',{skew:.184*s});
   shard(base,D(.775,3.887,.868),D(1.934,5.638,.15),.229,.201,f,'pearl',{skew:.206*s,sweep:-.32*s});
   shard(base,D(1.014,4.224,.838),D(1.876,5.368,.323),.141,.109,f,'white',{skew:.18*s,sweep:-.233*s});
   shard(elbow,D(1.601,4.801,.671),D(2.112,6.576,.585),.186,.173,f,'white',{skew:.182*s,sweep:-.54*s});
   shard(elbow,D(1.713,5.814,.562),D(1.525,6.591,.521),.081,.091,f,'pearl',{skew:.22*s});
   shard(elbow,D(1.609,4.847,.849),D(1.772,5.979,.787),.087,.071,f,'pearl',{skew:.138*s,sweep:-.669*s});
   for(let i=0;i<3;i++){
     const p=D(.763+.216*i,3.864+.316*i,.371-.186*i),n=D(-.24,.34,-.93);
     shard(base,p,off(p,.588*s,.917,-.412),.29,.159,n,'metal',{skew:s*.163});
     shard(base,off(p,0,.016,-.068),off(p,.43*s,.84,-.572),.208,.157,n,i===1?'edge':'pearl',{skew:s*.178});
   }
   for(let i=0;i<4;i++){
     shard(base,D(.99+.117*i,4.074+.206*i,.689-.072*i),D(1.538+.212*i,4.621+.249*i,.47-.048*i),.11,.086,f,i===2?'gold':'edge',{slim:true});
   }
   const socket=off(base.rest,0,0,.30);
   shaft(base,1,socket,off(socket,0,0,.062),.173,.169,black,10);
   shaft(base,0,off(socket,0,0,.069),off(socket,0,0,.084),.119,.113,slate,8);
   shaft(base,4,off(socket,0,0,.089),off(socket,0,0,.095),.056,.046,red,6);
 }

  // 在绑定骨架之前，使用同一个体型函数调整关节与绑定顶点。化形保留原始比例。
 const legDrop=baby?.83:adult?.31:0,span=baby?.48:adult?.743:1;
 const shift=(y)=>y-legDrop*Math.min(1,y/2.35);
 function proportions(p,b){
   if(ascend)return p;
   const a=b.name;
   if(b===head||b===jaw){
     p.x*=baby?1.307:1.078;p.y=shift(4.92)+(p.y-4.92)*(baby?1.194:1.044);
     p.z=1.842+(p.z-1.842)*(baby?.944:.986)+(baby?.022:.008);
   }else if(/^(WingRoot|Carpus|Remiges|Primaries)/.test(a)){
     p.x=Math.sign(p.x)*(.832+(Math.abs(p.x)-.72)*span);
     p.y=shift(3.83)+(p.y-3.83)*(baby?.409:.713);
     p.z=.37+(p.z-.72)*(baby?.552:.802);
   }else if(a.startsWith('Plume')){
     p.y=shift(2.97)+(p.y-2.97)*(baby?.71:.91);
     p.z=-1.88+(p.z+1.90)*(baby?.57:.82);
   }else{
     p.y=shift(p.y);
     if(b===trunk||b===neck)p.x*=baby?1.043:1.027;
     if(p.z<0)p.z*=baby?.882:.961;
   }
   return p
 }
 if(!ascend){
   const v=P();
   for(const layer of layers){
     for(let j=0;j<layer.p.length;j+=3){
       v.fromArray(layer.p,j);
       proportions(v,joints[layer.b[j/3]]).toArray(layer.p,j);
     }
   }
   for(const b of joints){
     proportions(b.rest,b);
     b.position.copy(b.rest);
     if(b.parent.isBone)b.position.sub(b.parent.rest);
   }
 }
 const palette=[
   [0xae828f,62,1],[0x864d64,36,1],[0xce91a0,69,1],[0xb66d84,73,.67],[0,0,1],[0,0,1]
 ];
 g.updateMatrixWorld(true);
 const rig=new T.Skeleton(joints),meshes=[];
 for(let i=0;i<layers.length;i++){
   const d=layers[i],geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(d.p,3));
   geom.setAttribute('color',new T.Float32BufferAttribute(d.c,3));
   // 四元属性为 Three.js 的蒙皮契约。甲片只受一根骨骼驱动，35 关节和 0/1 权重都可无损存为字节。
   const index=new Uint8Array(d.b.length*4),weight=new Uint8Array(index.length);
   for(let j=0;j<d.b.length;j++){index[4*j]=d.b[j];weight[4*j]=1}
   geom.setAttribute('skinIndex',new T.BufferAttribute(index,4));
   geom.setAttribute('skinWeight',new T.BufferAttribute(weight,4));
   geom.computeVertexNormals();
   const [specular,shininess,opacity]=palette[i],params={side:T.DoubleSide,skinning:true,vertexColors:true};
   const mat=i>=4?new T.MeshBasicMaterial(params):new T.MeshPhongMaterial({...params,specular,shininess,opacity,transparent:opacity<1,depthWrite:opacity===1});
   if(i===5){
     geom.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2));
     mat.transparent=true;mat.depthWrite=false;mat.blending=T.AdditiveBlending;mat.extensions={derivatives:true};
     mat.onBeforeCompile=shader=>{
       shader.vertexShader='varying vec2 iris;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n iris=uv;');
       shader.fragmentShader='varying vec2 iris;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n float w=abs(dFdx(iris.x)*dFdy(iris.y)-dFdy(iris.x)*dFdx(iris.y)); gl_FragColor.a=pow(max(1.-length(iris*2.-1.),0.),2.6)*.89*(1.-smoothstep(.002,.036,w));');
     }
   }
   if(i===2||i===3){
     mat.onBeforeCompile=shader=>{
       shader.vertexShader='varying vec3 sculpt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sculpt=position;');
       shader.fragmentShader='varying vec3 sculpt;\n'+shader.fragmentShader.replace('#include <envmap_fragment>',
         '#include <envmap_fragment>\n'+
         ' vec3 look=normalize(vViewPosition);float edge=pow(max(0.,1.-abs(dot(normal,look))),3.); '+
         ' vec3 loc=sculpt*vec3(12.1,17.3,9.1);float seed=dot(floor(loc),vec3(1.0,71.,13.)); '+
         ' float star=step(.966,fract(sin(seed)*739.311))*pow(max(.0,1.-length(fract(loc)-.5)*2.2),2.); '+
         ' float facets=sin(loc.x*1.31+loc.z*1.02+loc.y)+cos(loc.y*1.27-loc.z*.65);'+
         ' vec3 cs=diffuseColor.rgb;vec3 frost=mix(vec3(1.,.56,.70),vec3(1.,.43,.57),step(cs.b,cs.r)); '+
         ' outgoingLight=outgoingLight*.81+.033*cs+(.14*edge+.159*max(facets-1.34,0.))*frost+vec3(2.5,2.14,2.11)*star; '
       );
     }
   }
   // 主舞台、演武和桌宠均为线性输出。局部补入原样稿的冷边光与色彩转换，
   // 不修改宿主渲染器或其他灵宠的色彩。透明晶面仍沿用同一组骨骼。
   const prepare=mat.onBeforeCompile;
   mat.customProgramCacheKey=()=> 'roselion-v1-'+i;
   mat.onBeforeCompile=shader=>{
     prepare(shader);
     if(i<4)shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_fragment>',
       '#include <envmap_fragment>\n'+
       ' vec3 cn = inverseTransformDirection(normal,viewMatrix); '+
       ' float blueRim=max(0.,dot(cn,vec3(-.327,.592,-.743))); '+
       ' float violetFill=max(0.,dot(cn,vec3(-.631,.333,.694))); '+
       ' outgoingLight+=diffuseColor.rgb*(vec3(.47,.32,.37)*blueRim+vec3(.33,.25,.27)*violetFill+vec3(.146,.125,.133)); '
     );
     shader.fragmentShader=shader.fragmentShader.replace('#include <encodings_fragment>','gl_FragColor=LinearTosRGB(gl_FragColor);');
   };
   const obj=new T.SkinnedMesh(geom,mat);
   if(i===5)obj.renderOrder=2;
   obj.name=d.name;obj.frustumCulled=false;
   g.add(obj);obj.bind(rig,new T.Matrix4());meshes.push(obj)
 }

 // Register actual toe support vertices once. Hip-to-sole correction keeps paw plates at ground height.
 const soleQ=P(),baseM=new T.Matrix4(),distal=new T.Matrix4();
 for(const leg of legs){
   const sole=new Map();
   for(const d of layers)for(let i=0;i<d.p.length;i+=3){
     if(d.p[i+1]>.167||d.b[i/3]!==leg.foot.i)continue;
     const q=P(d.p[i],d.p[i+1],d.p[i+2]).sub(leg.foot.rest);
     sole.set(q.x+':'+q.y+':'+q.z,q);
   }
   leg.foot.userData.sole=[...sole.values()];
 }
 // GPU 属性已独立，释放建模时的临时坐标和配色。
 layers.length=0;cc.clear();
 function settle(upper,knee,ankle,foot,h){
   upper.scale.y=1;upper.updateMatrix();knee.updateMatrix();ankle.updateMatrix();foot.updateMatrix();
   baseM.multiplyMatrices(trunk.matrix,upper.matrix);distal.multiplyMatrices(knee.matrix,ankle.matrix).multiply(foot.matrix);
   const e=baseM.elements;let ratio=1.26;
   for(const q of foot.userData.sole){
     soleQ.copy(q).applyMatrix4(distal);
     const r=(h-e[13]-e[1]*soleQ.x-e[9]*soleQ.z)/(e[5]*soleQ.y);
     if(r>0&&r<ratio)ratio=r;
   }
   upper.scale.y=Math.max(.81,Math.min(1.22,ratio))
 }
 function update(t,action='idle',weight=1){
   const walk=action==='walk'?weight:0,roar=action==='roar'?weight:0,flight=action==='wings'?weight:0,
   wave=cs(t*1.72),pace=5.38*t,stretch=sn(t*2.68),beat=cs(t*3.176);
   const raise=.5-.5*cs(t*2.83);
   trunk.position.set(0,trunk.rest.y+.041*wave+.035*walk*cs(2*pace)+.271*flight*raise-.091*roar*raise,0);
   trunk.rotation.set(-.028*wave-.055*roar*raise,.023*walk*sn(pace),.017*walk*sn(pace));
   neck.rotation.set(.024*wave-.23*roar*raise,.060*sn(t*.94),0);
   head.rotation.set(.092+.032*wave-.24*roar*raise+.031*walk*cs(pace),.069+.037*sn(t*1.17),-.019+.018*sn(t*.716));
   jaw.rotation.x=.025+.013*wave+.57*roar*raise+.033*walk*(1+sn(2*pace));
   for(const {s,base,elbow,veil,penn} of wings){
     const up=.5+.5*sn(t*2.893);
     base.rotation.y=s*(-.138+.043*sn(t*1.42)+.156*flight*beat+.024*walk*cs(pace));
     base.rotation.z=s*(.023*sn(t*1.482)+.072*roar*raise+.197*flight*stretch);
     elbow.rotation.y=s*(.029-.052*wave+.149*flight*cs(t*2.71-.42));
     elbow.rotation.z=s*(.038*cs(t*1.23)+.145*flight*sn(t*2.573-.44));
     penn.rotation.z=s*(.022*sn(t*1.27)+.121*flight*sn(t*2.80-.73));
     veil.rotation.z=s*(.032*sn(t*1.62-.42)+.042*roar*raise+.17*flight*(up-.26));
     veil.rotation.y=s*(.068+.06*wave+.11*flight*sn(t*2.573-.81))
   }
   trunk.updateMatrix();
   for(const {s,front,upper,knee,ankle,foot} of legs){
     const phase=pace+(front?0:pi)+(s>0?0:pi),swing=sn(phase)*walk,lift=Math.max(0,cs(phase))*walk;
     upper.rotation.x=(front?-.20:-.243)*swing+(front?.131:-.101)*lift-(front?.071:-.048)*roar*raise;
     knee.rotation.x=(front?-.49:.401)*lift+.037*swing+.069*flight*raise;
     ankle.rotation.x=(front?.233:-.278)*lift-.063*swing;
     foot.rotation.x=-(upper.rotation.x+knee.rotation.x+ankle.rotation.x)-trunk.rotation.x+.125*lift;
     settle(upper,knee,ankle,foot,.001+.422*lift+.231*flight*raise)
   }
   for(let i=0;i<tail.length;i++){
     const b=tail[i];b.rotation.y=(.123+.083*walk)*sn(t*1.78-i*.62);
     b.rotation.x=.077*cs(t*1.456-i*.43)+.122*roar*raise-(i<2?.021:0)*walk
   }
 }
 // 展示、触摸、喂食和演武只消费已有舞台状态，不修改养成数据。
 const group=new T.Group(),body=new T.Group(),look=new T.Group(),beak=new T.Group(),eye=new T.Group();
 const size=baby?.214:adult?.242:.257,frontYaw=-.358;
 group.add(body);body.add(g);g.rotation.y=frontYaw;g.scale.setScalar(size);
 function pin(bone,where){
   const p=new T.Group();p.position.copy(proportions(where,bone)).sub(bone.rest);
   p.scale.setScalar(1/size);bone.add(p);return p
 }
 const mouth=pin(jaw,P(0,4.887,3.08)),top=pin(head,P(0,6.53,1.92)),hand=pin(nodes.FootFore1,P(1.21,.312,2.85));
 // 用随骨骼转动的包围球做相交判断，避免单次轻点逐三角面变形、求交。
 for(const obj of meshes)obj.raycast=K.noRay;
 const probes=[],point=P(),contact=new T.Sphere(P(),1);
 function hit(b,x,y,z,r,part){
   probes.push([b,proportions(P(x,y,z),b).sub(b.rest),r,part])
 }
 hit(head,0,5.18,2.052,baby?1.13:.959,'head');
 hit(trunk,0,3.08,1.48,1.165,'belly');
 hit(trunk,0,2.937,-.39,.928,'belly');
 for(let i=2;i<tail.length;i+=2)probes.push([tail[i],P(),.385,'tail']);
 for(const {s,penn,veil} of wings){
   hit(penn,3.01*s,6.18,-.42,1.374*span,'wing');
   hit(veil,3.47*s,3.863,-1.064,1.436*span,'wing');
 }
 group.raycast=(r,out)=>{
   for(const [b,local,radius,part] of probes){
     contact.center.copy(local).applyMatrix4(b.matrixWorld);
     contact.radius=radius*b.matrixWorld.getMaxScaleOnAxis();
     if(!r.ray.intersectSphere(contact,point))continue;
     const distance=point.distanceTo(r.ray.origin);
     if(distance>=r.near&&distance<=r.far)out.push({distance,point:point.clone(),part,object:group});
   }
 };
 let active='',requested='',start=-8,busy=false,openness=0;
 function bookMotion(key){
   if(key!=='roar'&&key!=='wings'&&key!=='walk')return false;
   requested=key;busy=true;return true
 }
 function animate(t,dt,state={}){
   if(requested){start=t;active=requested;requested=''}
   const reduced=!!scope.LingMotion?.reduced;
   const duration=active==='walk'?2.86:active==='wings'?2.25:2.02;
   const age=t-start,k=Math.min(1,Math.max(0,age/duration));
   busy=k<1;
   const audition=busy?active:'',sig=state.act;
   const attacking=sig==='cast'||sig==='lunge'||sig==='buff'||sig==='cheer';
   const walk=(state.walkSpeed>0||audition==='walk')&&!state.sleep;
   const flare=attacking?sn(pi*Math.max(0,Math.min(1,state.phase??.5)))**2:0;
   const action=audition==='wings'||sig==='flap'||(sig==='cast'&&state.skill==='lionBreak')||sig==='buff'||sig==='cheer'?'wings':
     audition==='roar'||sig==='cast'||sig==='lunge'?'roar':walk?'walk':'idle';
   const weight=audition?Math.min(1,k*6,(1-k)*6):attacking?flare*.68:1;
   // 演武沿用已有位移、起跳和倒地；不再叠加完整图鉴展翼的离地幅度。
   const clock=audition?age:attacking?(state.phase??.5)*(action==='wings'?1.19:2.13):t;
   const factor=reduced?weight*.12:weight;
   update(reduced?.41:clock,action,factor);
   openness=action==='wings'?factor:0;
   const eat=sig==='eat'?Math.abs(sn(10.6*t)):0;
   head.rotation.x+=look.rotation.x*.81+(state.sleep?.196:0)+(state.pet?.075:0)+.043*eat;
   head.rotation.y+=look.rotation.y*.75;head.rotation.z+=look.rotation.z*.9;
   jaw.rotation.x+=Math.max(0,beak.rotation.x)*.61+.198*eat;
   if(state.sleep)for(const {s,base,penn} of wings){base.rotation.y+=s*.321;penn.rotation.z-=s*.118}
   if(!reduced&&attacking)for(const {s,base,veil} of wings){
     base.rotation.z+=s*.069*flare;veil.rotation.z+=s*.081*flare
   }
   if(!reduced&&attacking&&state.skill==='lionWing'){
     const early=Math.min(1,(state.phase??.5)*1.79);
     nodes.BrachiumFore1.rotation.x-=.31*sn(early*pi)**2
   }
   if(!reduced&&sig==='lunge'&&(state.skill==='lionClaw'||state.skill==='lionPounce')){
     const power=state.skill==='lionPounce'?.54:.38;
     nodes.BrachiumFore1.rotation.x-=power*flare;
     nodes.HockFore1.rotation.x+=power*.31*flare;
     if(state.skill==='lionPounce')nodes['BrachiumFore-1'].rotation.x-=.32*flare
   }
 }
 const height=(baby?5.79:adult?6.92:8.45)*size,frameY=height*.488;
 const viewRadius=(baby?4.74:adult?5.57:6.27)*size,view={x:0,y:0,z:0};
 function bookView(aspect){
   // 约束用展开时的外沿与踱步中最靠近相机的脚尖，旋转不抽动镜头。
   const limit=.3153*Math.max(.18,aspect);
   const width=viewRadius*Math.hypot(1,1/(.923*limit));
   const vertical=(baby?14.27:adult?16.16+openness*.53:18.76+openness*1.75)*size;
   view.z=Math.max(width,vertical);view.y=frameY+.096*view.z;
   return view
 }
 let disposed=false;
 group.userData.dispose=()=>{
   if(disposed)return;disposed=true;
   const materials=new Set(),geometries=new Set();
   group.traverse(o=>{
     if(o.geometry)geometries.add(o.geometry);
     if(o.material)for(const m of [].concat(o.material))if(m!==K.outlineMat)materials.add(m)
   });
   geometries.forEach(o=>o.dispose());materials.forEach(m=>m.dispose());rig.dispose?.()
 };
 animate(0,0);
 return {g:group,body,head:look,jaw:beak,eyes:[eye],blush:[],wings:[],mouth,top,hand,
   update:animate,bookMotion,bookView,get bookBusy(){return busy},footprint:baby?.775:adult?.98:1.118,
   localBreathing:true,viewRadius,modelHeight:height,frameY,centerY:frameY,lookK:.42,headDown:.19,bouncy:.23,
   walkYaw:frontYaw,forwardYaw:frontYaw,arenaBounce:.36};
}
const pets=scope.LingPets ||= Object.create(null);
pets.roselion={label:'粉晶天狮兽',name:'玫晶',element:'土',voice:{pitch:484,type:'triangle'},
 egg:{shell:0xf9dfe3,spot:0xb06c82,glow:0xeb6d8f},
 lines:{head:['听见晶核在响吗？','等你很久了。'],wing:['当心，我要展开翅膀了。'],tail:['尾尖也有一枚晶石。']},
 stageNotes:{baby:'晶鬃初生，肩后露出两片羽芽。',adult:'珍珠羽渐长，粉晶翼开始舒展。',ascend:'珍珠长羽覆在粉晶翼上，玫瑰晶脉与胸前晶核相映。'},build};
})(window);
