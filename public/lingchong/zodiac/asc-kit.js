/* 十二辰 · 化形。沿用 LingPetKit 入口；保持独立、只读原有幼崽。 */
(function(w){
'use strict';
const Z=w.ZodiacModelKit, {t:{PI,TAU,rise,sideList,clamp,frac}}=Z, {cos,sin,abs,sqrt,max,min,pow}=Math;
const list=w.ZodiacAscended=Object.create(null);
const gold=[0x724325,0xd19340,0xffdc83,0xa55924],amber=[0xd76b24,0xffcb65,0xfff3c6],
 ice=[0x16465b,0x24959f,0x88ebd3,0xe7fff1],ink=[0x131d32,0x263346,0x477082,0x6bb2b4],
 ivory=[0x735640,0xd0ae79,0xfdf4d7,0xfff6e1];
function family(spec,make=Z.quad){
 const id=spec.id,old=w.LingPets[id],base=w.ZodiacModels[id]||{label:'衔灯鼠'};
 if(!old||list[id])throw Error('不完整的建模索引 '+id);
 const form=Object.assign({},base,spec);list[id]=Object.freeze(form);
 w.LingPets[id]={...old,stageNotes:{...old.stageNotes,ascend:spec.note},build(K,stage,opt={}){
  if(stage!=='ascend')return old.build(K,stage,opt);
  const b=make(K,stage,opt,form);b.g.userData.stage='ascend';b.g.userData.zodiac=id;
  const mats=new Set();
  b.g.traverse(o=>{if(o.isMesh&&o.material.uniforms?.fibers)mats.add(o.material);});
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
  return b;
 }};
}
function plume(c,p,col,path,depth=.46,up=[0,1,0],mode=1,res=11){
 c.tube(p,col,path,depth,mode,9,res,up);
}
function reed(c,p,path,col=gold,mode=3,r=.007){
 c.tube(p,col,path.map((v,i)=>[...v, (i===path.length-1||i===0)?.17*r:r]),.87,mode,6,max(8,path.length*2));
}
function bead(c,p,x,y,z,r,col=ice,k=1){
 c.orb(p,col,x,y,z,r,r*1.35*k,r*.94,4,0,0,10,9);
 if(!c.compact)c.orb(p,0xfff3d9,x-r*.41,y+r*.49*k,z+r*.74,r*.18,r*.27,r*.139,5,0,0,7,5);
}
function coronet(c,p,face,atY,atZ,hue=ice,size=1){
 // 额心与两侧额纹贴住头型。身体前倾、转向时一起跟随。
 for(const s of [-1,1]){
  const L=[];
  for(const [a,b,d] of [[0,0,.005],[.04,.037,.014],[.092,.075,.015],[.122,.13,.011],[.14,.175,.002]]){
   const z=atZ-size*b,[_,y,rx,ry]=c.find(face,z),x=min(a*size,.84*rx);
   L.push([s*x,y+ry*sqrt(max(0,1-(x/rx)**2))+.005,z,d*size]);
  }
  c.tube(p,gold,L,.69,3,7,12);
 }
 const [,y,rx,ry]=c.find(face,atZ+.004);
 const a=c.group(p,0,y+ry+.017,atZ,'额印');a.rotation.x=-.57;
 c.orb(a,gold,0,0,0,size*.036,size*.059,size*.023,3,0,0,14,9);
 bead(c,a,0,0,.014,size*.025,hue,1.35);
}
function sweep(c,o,col,at,tip,r,n=5,orientation=[1,0,0],twist=.03,gravity=.01,mode=1){
 const j0=c.compact?3:n;
 for(let j=0;j<j0;j++){
  const h=j/(j0-1)-.5,f=1-.28*abs(h)+.07*sin(j*3.79),d=h*r*1.85,R=r*(.26+.09*cos(j*2.9));
  const path=[];
  for(const [t,u] of [[0,.5],[.23,1.13],[.52,.83],[.79,.42],[1,0]]){
   const k=t*f;const v=at.map((a,i)=>a+k*(tip[i]-a)+d*orientation[i]*(.85+.49*t));
   v[0]+=h*twist*t*t;v[1]+=sin(PI*t)*(gravity+.014*sin(j*3.9))-.12*r*cos(4.9*j)*t;
   path.push([...v,R*u]);
  }
  plume(c,o,col,path,.65,[0,1,0],mode,12);
 }
}
function ring(c,p,center,rx,rz,r,tilt=0,col=gold,kind=3){
 const path=[];
 for(let i=0;i<=24;i++){let a=TAU*i/24;path.push([center[0]+rx*sin(a),center[1]+tilt*cos(a),center[2]+rz*cos(a),r])}
 c.tube(p,col,path,.94,kind,6,26,[0,1,0]);
}
function seam(c,p,profile,points,col=gold,r=.009,mode=3){
 const out=points.map(([z,y,w=1])=>[c.on(profile,y,z,.005),y,z,r*w]);
 c.tube(p,col,out,.77,mode,7,max(12,points.length*3));
}
function wrapBand(c,legs,main=gold,gem=ice,w=1){
 for(const l of legs){
  if(!l.fore)continue;
  const crown=c.group(l.shin,0,-l.lower*.632,.007,'护腕');
  const radius=l.upper*.26*w;
  c.tube(crown,main,[[0,-.061,0,radius*.72],[0,-.047,0,radius*.997],[0,-.018,0,radius*.923],[0,.016,0,radius*1.1],[0,.037,0,radius*1.03],[0,.047,0,radius*.8]],1.18,3,13,13);
  bead(c,crown,l.s*radius*.573,-.006,radius*.902,.022*w,gem);
 }
}
function klegs(k,d,z,dy,rz,t,sh,w,pW=1){
 const Q=Object.assign({},k);
 for(const key of ['front','back']){
  const fore=key==='front',a=k[key].slice(),h=fore?d:dy,oz=fore?z:rz,bx=fore?t:sh;
  a[1]+=h;a[2]+=oz;a[3]+=.50*h+.009;a[4]+=.5*h+.012;
  a[0]*=bx;a[6]*=w;a[7]*=w;
  Q[key]=a;Q[key+'Z']=k[key+'Z']+oz;
 }
 for(const foot of ['paw','rearpaw'])if(k[foot]?.w){const a=Q[foot]={...k[foot]};a.w*=pW;a.h*=pW;a.len*=pW}
 return Q;
}
w.AscKit={family,gold,amber,ice,ink,ivory,sweep,reed,bead,plume,coronet,ring,seam,wrapBand,klegs};
})(window);
