/* 潮铃水豚 · 抱心。按阶段加载，所有动作使用当前舞台的绘制时钟。 */
(function () {
  'use strict';
  const assets=new Map(),pending=new Map(),users=new Map();
  const heights={baby:1.425,adult:1.72,ascend:1.97};
  const glb=window.LingPetGLB;
  const {min,max,sin,cos,PI}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x)), smooth=x=>x*x*x*(10+x*(6*x-15));
  const ease=(a,b,t)=>smooth(clamp((t-a)/(b-a)));
  const pulse=(x,a,b)=>x<=a||x>=b?0:sin(PI*(x-a)/(b-a))**2;
  async function prepare(K,stage) {
    if(!Object.hasOwn(heights,stage))throw Error('暂不支持该形态');
    if(assets.has(stage))return;
    if(!pending.has(stage))pending.set(stage,(async()=>{
      await glb.loaders(K);
      const data=await glb.load(K,'models/chaoling-'+stage+'-plush1.glb');
      assets.set(stage,data.scene);
    })().finally(()=>pending.delete(stage)));
    return pending.get(stage);
  }

  // 横向独立、纵向有方向性的短绒微纹理。只生成一张，供同屏各实例复用。
  let nap, coats=0;
  function grain(T) {
    if(nap)return nap;
    const n=256,src=new Float32Array(n*n),dst=new Uint8Array(4*n*n);
    let seed=479;
    for(let i=0;i<src.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      src[i]=seed/4294967296-.5;
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=n*y+x;let thread=0;
      for(let j=-3;j<=3;j++)thread+=src[((y+j)&255)*n+x]*(4-Math.abs(j));
      dst[4*i]=max(0,min(255,Math.round(128+thread*42)));
      dst[4*i+1]=Math.round(127+246*src[i]);
      dst[4*i+2]=Math.round(127+244*src[(i*859+93)%src.length]);
      dst[4*i+3]=255;
    }
    nap=new T.DataTexture(dst,n,n,T.RGBAFormat);
    nap.wrapS=nap.wrapT=T.RepeatWrapping;
    nap.minFilter=T.LinearMipMapLinearFilter;nap.magFilter=T.LinearFilter;
    nap.generateMipmaps=true;nap.needsUpdate=true;
    return nap;
  }
  const vertexShader=`
    #include <common>
    #include <skinning_pars_vertex>
    #ifdef TUFT
      attribute vec2 tuft;
      varying float vTip;
    #endif
    varying vec3 vN, vP, vBase, vView, vColor;
    varying float vFiber, vOcclusion;
    void main() {
      vBase = normal;
      vP = position;
      vColor = mix(12.92*color.rgb, 1.055*pow(max(color.rgb,vec3(0.)),vec3(.4166667))-.055,step(vec3(.0031308),color.rgb));
      vFiber = 1.25*uv.x;
      vOcclusion = uv.y;
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      vN=normalize(normalMatrix*objectNormal);
      #include <begin_vertex>
      #include <skinning_vertex>
      #include <project_vertex>
      #ifdef TUFT
        vTip=step(0.,tuft.x);
        vec3 axis=normalize(vec3(vN.xy,0.)+vec3(.0003,.0001,0.));
        if(tuft.x<0.)mvPosition.xyz+=tuft.y*vec3(axis.y,-axis.x,0.)+vN*.0011;
        else mvPosition.xyz+=tuft.x*(vN+vec3(tuft.y,-.32,.08));
        gl_Position=projectionMatrix*mvPosition;
      #endif
      vView=-mvPosition.xyz;
    }`;
  const fragmentShader=`
    varying vec3 vN, vP, vBase, vView, vColor;
    varying float vFiber, vOcclusion;
    #ifdef TUFT
      varying float vTip;
    #endif
    #ifdef VELVET
      uniform sampler2D brush;
    #endif
    void main(){
      vec3 n=normalize(vN), e=normalize(vView);
      float rim=1.-clamp(dot(n,e),0.,1.);
      vec3 light=normalize(vec3(-.57,.79,.60)),fill=normalize(vec3(.68,.33,.41));
      float key=clamp(.49+.55*dot(n,light),0.,1.);
      float fillLight=clamp(.25+.75*dot(n,fill),0.,1.);
      float back=max(0.,dot(n,normalize(vec3(.21,.76,-.55))));
      float shine=clamp(dot(n,normalize(vec3(-.27,.53,.9))),0.,1.);
      vec3 c=vColor;
      float alpha=1.;
      #ifdef VELVET
        vec3 p=vP;
        p.y+=.012*sin(p.x*11.)+.011*cos(9.*p.z);
        vec2 a=vec2(p.x+.012*cos(15.*p.y)+.043*p.z,p.y+.13*p.z);
        vec2 b=vec2(p.z-.008*sin(12.*p.y)-.09*p.x,p.y+.19*p.x);
        vec2 d=vec2(p.x-.011*cos(p.z*17.),p.z-.03*p.y);
        vec3 w=pow(abs(vBase),vec3(4.));
        w/=max(.0001,w.x+w.y+w.z);
        vec3 fuzz=w.z*texture2D(brush,a*1.17).rgb+w.x*texture2D(brush,b*1.17).rgb+w.y*texture2D(brush,d*1.17).rgb-.5;
        float fleck=dot(fuzz,vec3(.139,.102,.039))*vFiber;
        vec3 soft=mix(vec3(.788,.712,.664),vec3(1.049,1.006,1.016),key);
        float glint=pow(rim,2.4)*(.135+.368*max(back,key));
        c*=soft+.067*fillLight+fleck;
        c+=vec3(1.,.844,.763)*vFiber*(glint+.084*back*back+.019*key);
        c+=vec3(.029,.014,.006)*vFiber*max(0.,-n.y);
        c*=1.-vec3(.477,.568,.57)*pow(max(0.,vOcclusion),.769);
        c+=vec3(.061,.053,.046)*key*key*(1.-vOcclusion)*vFiber;
        c+=vec3(.05,.042,.041)*pow(max(0.,dot(n,normalize(vec3(.48,.905,-.17)))),5.);
        float low=1.-smoothstep(.0,.30,vP.y);
        c*=1.-vec3(.235,.278,.304)*low;
        #ifdef TUFT
          alpha=(.184+.391*rim)*(1.-.44*vTip);
          c+=vTip*(.074+.15*rim);
        #endif
      #endif
      #ifdef GLAZE
        c*=.81+.22*key;
        c+=vec3(1.,.953,.90)*(.36*pow(shine,39.)+.123*pow(shine,8.));
      #endif
      #ifdef BELL
        c*=.677+.342*key;
        c+=vec3(.86,1.,1.)*(.15*rim*rim+.84*pow(shine,32.)+.24*pow(fillLight,26.));
      #endif
      #ifdef WATER
        c=mix(c*vec3(.89,.97,1.),vec3(.97,1.,1.),min(1.,.82*rim+.65*pow(shine,24.)));
        alpha=.58+.39*rim;
      #endif
      gl_FragColor=vec4(clamp(c,0.,1.),alpha);
    }`;
  function surface(T,mesh) {
    const name=mesh.material.name, water=name==='Water';
    const uniforms=name==='Velvet'?{brush:{value:grain(T)}}:{};
    const material=new T.ShaderMaterial({name,vertexColors:true,skinning:true,
      defines:{[name.toUpperCase()]:1},vertexShader,fragmentShader,uniforms,
      transparent:water,depthWrite:!water});
    if(name==='Velvet'){
      coats++;
      const release=()=>{
        material.removeEventListener('dispose',release);
        if(!--coats){nap.dispose();nap=null;}
      };
      material.addEventListener('dispose',release);
    }
    mesh.material=material;
    mesh.frustumCulled=false;
  }

  // 特写在模型表面按三角形面积均匀撒短绒。抽取根部顶点的蒙皮权重，
  // 同一根的三个顶点使用相同权重，走动时不拉长。小尺寸舞台只绘制绒面着色。
  const fluffCache=new WeakMap();
  function fuzz(T,mesh,count) {
    const source=mesh.geometry;
    if(fluffCache.has(source))return fluffCache.get(source);
    const {position,normal,color,uv,skinIndex,skinWeight}=source.attributes;
    const ids=source.index.array,area=new Float32Array(ids.length/3);
    // glTF 中的密度与遮蔽均为归一化的无符号 16 位数。
    const density=i=>uv.array[2*i]/65535, shadeAt=i=>uv.array[2*i+1]/65535;
    const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3();
    let sum=0,seed=182938;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<ids.length;i+=3) {
      a.fromBufferAttribute(position,ids[i]);
      b.fromBufferAttribute(position,ids[i+1]).sub(a);
      d.fromBufferAttribute(position,ids[i+2]).sub(a);
      sum+=b.cross(d).length()*density(ids[i]);
      area[i/3]=sum;
    }
    const p=new Float32Array(9*count),n=new Float32Array(p.length),tints=new Uint8Array(12*count);
    const coord=new Float32Array(6*count),tuft=new Float32Array(6*count);
    const joints=new Uint8Array(12*count),weights=new Uint8Array(12*count);
    let at=0;
    for(let i=0;i<count;i++){
      const target=sum*(i+random())/count;
      while(at+1<area.length&&area[at]<target)at++;
      const h=3*at,x=ids[h],y=ids[h+1],z=ids[h+2];
      const v=Math.sqrt(random()),u=random(),f=1-v,g=v*(1-u),k=v*u;
      const base=f>g&&f>k?x:g>k?y:z;
      const length=(.007+.014*random())*density(base);
      const bend=(random()-.5)*1.32,shade=.88+.35*random();
      const p0=i*9,c0=i*12;
      for(let j=0;j<3;j++){
        const pos=position.array,nor=normal.array;
        const value=f*pos[3*x+j]+g*pos[3*y+j]+k*pos[3*z+j];
        const dir=f*nor[3*x+j]+g*nor[3*y+j]+k*nor[3*z+j];
        const tint=min(255,Math.round(shade*color.array[4*base+j]));
        for(let l=0;l<3;l++){p[p0+3*l+j]=value;n[p0+3*l+j]=dir;tints[c0+4*l+j]=tint;}
      }
      for(let j=0;j<3;j++){
        const m=i*6+2*j,h=c0+4*j;
        tints[h+3]=255;
        coord[m]=density(base);coord[m+1]=shadeAt(base);
        tuft[m]=j===2?length:-.0016;
        tuft[m+1]=j===2?bend:(j===1?1:-1)*.00158;
        for(let l=0;l<4;l++){
          joints[h+l]=skinIndex.array[4*base+l];
          weights[h+l]=skinWeight.array[4*base+l];
        }
      }
    }
    const geo=new T.BufferGeometry();
    for(const [name,data,size,normalized=false] of [['position',p,3],['normal',n,3],['color',tints,4,true],
      ['skinIndex',joints,4],['skinWeight',weights,4,true],['uv',coord,2],['tuft',tuft,2]]){
      geo.setAttribute(name,new T.BufferAttribute(data,size,normalized));
    }
    fluffCache.set(source,geo);
    return geo;
  }
  function velvetLayer(T,coat,count){
    const geometry=fuzz(T,coat,count);
    const mat=new T.ShaderMaterial({name:'短绒',vertexColors:true,transparent:true,depthWrite:false,skinning:true,
      side:T.DoubleSide,defines:{VELVET:1,TUFT:1},vertexShader,fragmentShader,uniforms:coat.material.uniforms});
    const fringe=new T.SkinnedMesh(geometry,mat);
    fringe.name='短绒';fringe.bind(coat.skeleton,coat.bindMatrix);
    fringe.raycast=()=>{};fringe.frustumCulled=false;fringe.userData.fx=true;
    coat.parent.add(fringe);
    return fringe;
  }

  // 脚掌承重期间的前后移动与身体抵消。起步与停下各有一小段加减速。
  const length=3.12, ramp=.686, support=.668;
  function travel(c){
    if(c<=0)return 0;
    if(c>=length)return length-ramp;
    if(c>length-ramp)return length-ramp-travel(length-c);
    if(c>ramp)return c-ramp*.5;
    const t=c/ramp;
    return ramp*t*t*t*(1-.5*t);
  }
  function foot(c,phase,stride,finite){
    const cycle=c+phase,i=Math.floor(cycle),p=cycle-i;
    let u=clamp((p-support)/(1-support)),lift=1;
    let z=stride*(support*.5-p+smooth(u));
    if(finite){
      const offset=j=>j<=0?0:j>=3?length-ramp:travel(j-phase+support*.5);
      const before=offset(i),after=offset(i+1);
      const a=max(0,i-phase+support),b=min(length,i-phase+1);
      u=b>a?clamp((c-a)/(b-a)):0;
      z=stride*(before+(after-before)*smooth(u)-travel(c));
      lift=min(1,Math.sqrt(max(0,after-before)));
    }
    const liftY=sin(u*PI)**2*lift;
    return {z,lift:liftY,bend:liftY*cos(u*PI)};
  }
  function touchZones(T,model,bones,q,k) {
    // 柔软的脸、肚子和心都可摸。不要逐一对绒毛做射线检测。
    const inverse=new T.Matrix4(),local=new T.Ray(),sphere=new T.Sphere(new T.Vector3(),1);
    const zones=[
      [bones.head,'head',new T.Matrix4().makeScale(.984*k,.742*k,.922*k).setPosition(0,-.013,.071)],
      [bones.spine,'belly',new T.Matrix4().makeScale(1.02*q,.896*q,.825*q)],
      [bones.heart,'belly',new T.Matrix4().makeScale(.457*q,.365*q,.213*q)]
    ];
    model.raycast=(caster,hits)=>{
      for(const [bone,part,shape] of zones){
        inverse.multiplyMatrices(bone.matrixWorld,shape).invert();
        local.copy(caster.ray).applyMatrix4(inverse);
        const point=local.intersectSphere(sphere,new T.Vector3());
        if(!point)continue;
        point.applyMatrix4(shape).applyMatrix4(bone.matrixWorld);
        const distance=point.distanceTo(caster.ray.origin);
        if(distance>=caster.near&&distance<=caster.far)hits.push({object:model,part,distance,point});
      }
    };
  }
  function droplets(T,model){
    const batch=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshPhongMaterial({
      color:0x9fe5dd,specular:0xffffff,shininess:71,transparent:true,opacity:.81,depthWrite:false}),12);
    batch.frustumCulled=false;batch.visible=false;batch.userData.fx=true;
    batch.raycast=()=>{};
    const p=new T.Object3D();
    model.add(batch);
    function draw(t,h){
      batch.visible=t>.17&&t<.96;
      if(!batch.visible)return;
      for(let i=0;i<batch.count;i++){
        const s=i%2?1:-1,k=(i*17)%7/6;
        const u=clamp((t-.17-(i%3)*.075)/(.503+.098*k));
        const r=(.027+.027*k)*sin(PI*u)**.64;
        p.position.set(s*(.55+u*(.55+.53*k)),h+.23+(.37+.4*k)*4*u*(1-u)-u*u*.672,.12+.5*sin(i));
        p.scale.set(r,r*1.36,r);p.rotation.z=s*1.98*(u-.5);
        p.updateMatrix();batch.setMatrixAt(i,p.matrix);
      }
      batch.instanceMatrix.needsUpdate=true;
    }
    return {draw,dispose(){
      model.remove(batch);batch.geometry.dispose();batch.material.dispose();batch.dispose?.();
    }};
  }

  function controls(T,{model,body,bones,rest,look,eyes,stage,angle,g,s,book}) {
    const kid=stage==='baby',tall=stage==='ascend';
    const {head,spine,heart,ear_L,ear_R,bow,bell,jaw,cape,tide}=bones;
    const q=rest.spine.y/.907,k=(rest.head.y-1.319*q)/.72;
    const stride=.664*q, rate=kid?1.304:1.209;
    if(!book)touchZones(T,model,bones,q,k);
    const duration={walk:length/rate+1.01,probe:2.05,shake:1.55,hug:2.42,wave:2.36,doze:3.34};
    let action='',time=0,steps=0,pace=0,mist=null,sign=1,origin=0,attention=0;
    const start=new T.Vector3(),end=new T.Vector3();
    const previous=[];
    function remember(){
      previous.length=0;
      for(const node of [body,...Object.values(bones)])previous.push({
        node,p:node.position.clone(),q:node.quaternion.clone(),s:node.scale.clone()
      });
    }
    const arms=['L','R'].map((side,i)=>{
      const arm=Array.from({length:7},(_,j)=>bones[j===6?'forepaw_'+side:'arm_'+side+'_'+j]);
      const pose=arm.map(n=>n.position.clone());
      const axis=arm.map((_,j)=>new T.Vector3().subVectors(pose[min(j+1,6)],pose[max(j-1,0)]).normalize());
      return {arm,pose,axis,side,dir:i?1:-1,phase:i?.5:0};
    });
    function bookMotion(name){
      if(!Object.hasOwn(duration,name)||action===name)return false;
      if(action)remember();
      action=name;time=0;
      if(name==='walk'){
        start.copy(g.position);
        sign=start.x>.001?-1:1;
        origin=start.x;
        end.set(sign*(.924*q*s),0,0);
      }
      return true;
    }
    const gait=[
      [.510,1.052,.246],[.522,.914,.361],[.534,.703,.431],[.526,.49,.517],
      [.501,.307,.602],[.501,.159,.697],[.50,.033,.771]
    ];
    const raised=[
      [.451,1.282,.177],[.542,1.174,.346],[.653,1.115,.573],[.782,1.073,.821],
      [.92,1.154,.941],[1.042,1.334,1.016],[1.078,1.503,1.01]
    ];
    const tangent=new T.Vector3();
    function limbs(leg,cycle,w,finite,sway,bob,carry,lift,greet,wave,tilt) {
      const {arm,pose,axis,dir,phase,side}=leg;
      const front=foot(cycle,phase,stride,finite),back=foot(cycle,phase+.742,stride,finite);
      // 坐姿的前爪夹住爱心，背后六段沿曲线蒙皮。起身时由肩带动，掌尖最后离开爱心。
      for(let j=0;j<arm.length;j++){
        const i=j/6,tip=ease(.27,1,i),p=rest[arm[j].name],current=pose[j];
        const high=dir===1?greet:0;
        const u=raised[j],v=gait[j];
        const x=p.x+(dir*u[0]*q-p.x)*high+sway*(1-.4*tip)
          +q*tip*(dir*carry*.043+wave*high*(.21+.047*i));
        const y=p.y+(u[1]*q-p.y)*high+bob+tip*lift+q*high*tip*.052*wave;
        const z=p.z+(u[2]*q-p.z)*high+.059*tip*carry*q;
        current.set(x,y,z);
        const stretch=sin(w*PI);
        current.x+=(q*dir*(v[0]+front.lift*.038*tip)+sway*(1-tip)-x)*w+.173*q*dir*stretch*tip;
        current.y+=(q*(v[1]+.122*front.lift*tip)+bob*(1-tip)-y)*w;
        current.z+=(q*v[2]+front.z*(.14+.86*tip)-z)*w+.155*q*stretch*tip;
        current.y+=q*tilt*(1-tip);
      }
      for(let j=0;j<arm.length;j++){
        const b=arm[j];b.position.copy(pose[j]);
        tangent.subVectors(pose[min(6,j+1)],pose[max(0,j-1)]).normalize();
        b.quaternion.setFromUnitVectors(axis[j],tangent);
      }
      const footBone=bones['hindpaw_'+side];
      const p=rest[footBone.name];
      footBone.position.set(p.x+q*dir*(.039*w+.147*sin(w*PI)),
        p.y+w*q*(-.068+.122*back.lift)+.069*q*sin(w*PI),
        p.z+w*(-1.523*q+back.z));
      footBone.rotation.set(1.36*w+.14*back.bend*w,dir*.182*sin(w*PI),dir*.08*tilt);
      const thigh=bones['haunch_'+side];
      thigh.position.copy(rest[thigh.name]);
      thigh.position.x+=dir*q*.126*w;
      thigh.position.y+=w*(q*(-.047+.071*back.lift)+.51*bob);
      thigh.position.z+=w*(-.803*q+.57*back.z);
      thigh.rotation.x=-.28*w+.29*back.bend*w;
    }

﻿    function update(now,dt,ctx={}){
      const elapsed=max(0,min(.13,dt||0));
      time+=elapsed;
      const active=action?clamp(time/duration[action]):0;
      const phase=name=>action===name?active:0;
      const finite=action==='walk';
      const stroll=!book&&!ctx.sleep&&!ctx.held&&(ctx.walkSpeed>0||ctx.act==='lunge');
      pace+=((stroll?1:0)-pace)*min(1,elapsed*6.9);
      attention+=((ctx.pet?1:0)-attention)*min(1,elapsed*5.2);
      if(stroll)steps=(steps+elapsed*rate*max(.87,min(1.86,(ctx.walkSpeed||.61)/.45)))%1;
      const cycle=finite?clamp((time-.505)*rate/length)*length:steps;
      const w=finite?ease(0,.505,time)*ease(duration.walk,duration.walk-.505,time):smooth(pace);
      // 图鉴的小舞台自行走一段弧线，其余场合让桌宠、全家福等宿主决定移动距离。
      let yaw=angle;
      if(finite){
        const t=travel(cycle)/(length-ramp);
        const delta=Math.abs(end.x-origin);
        const arc=min(.706*q*s,.29*delta+.183*q*s);
        g.position.lerpVectors(start,end,t);
        g.position.z+=arc*sin(PI*t);
        yaw+=(Math.atan2(sign*delta,cos(PI*t)*PI*arc*.43)-angle)*w;
      }
      body.rotation.y=yaw;
      const cast=ctx.act==='cast'||ctx.act==='lunge'?clamp(ctx.phase||0):0;
      const probe=phase('probe')||(ctx.skill==='ambush'?cast:0);
      const shake=phase('shake')||(ctx.skill==='tideShake'?cast:0);
      const tideCast=ctx.skill==='tide'?sin(PI*cast):0;
      const hug=phase('hug'),hi=phase('wave'),nod=phase('doze');
      const cuddle=max(pulse(hug,.015,.986)**.49,attention*.82);
      const greet=ease(.01,.27,hi)*ease(.997,.76,hi);
      const wave=sin(tau*hi*3.13)*greet;
      const sleepy=ctx.sleep?1:ease(.06,.27,nod)*ease(.916,.72,nod);
      const tilt=pulse(nod,.704,.975);
      const sniff=pulse(probe,.08,.91);
      const nuzzle=sniff*(.62+.38*cos(tau*probe*3));
      const burst=pulse(shake,.08,.89),lift=pulse(shake,.01,.28);
      const swing=burst*sin(tau*(shake-.19)*4.66),lag=burst*sin(tau*(shake-.259)*4.66);
      const breathe=sin(now*(sleepy?1.87:2.55)),t=tau*cycle;
      const sway=q*(.038*sin(t)*w+.024*swing-.041*greet+.022*sniff);
      const bob=(.012*breathe+.073*burst-.043*lift-.027*sleepy+.046*sniff+.021*sin(2*t-.6)*w)*q;
      const raise=q*(.135*cuddle+.053*sniff+.031*tilt+.037*burst-.04*sleepy+.059*tideCast);
      const pitch=w*1.061;
      spine.position.set(sway,rest.spine.y+.151*q*w+bob*.48,rest.spine.z-.246*q*w);
      spine.rotation.set(pitch,-.047*w*sin(t),-.059*swing+.023*greet,'YXZ');
      spine.scale.set(1+.003*breathe,1+.012*breathe-.013*lift,1+.007*breathe-.091*w);
      cape.position.set(sway,.88*bob+q*(1.421-.044*w),q*(.293*w+.031*sniff));
      cape.rotation.set(1.04*w+.032*sniff+.036*nuzzle,.035*swing,.032*lag+.012*sin(t)*w);
      cape.scale.set(1-.083*w,1-.089*w,1-.175*w);
      const wink=action?0:max(pulse(now%4.36,2.24,2.438),pulse(now%7.16,4.29,4.494));
      const squeezed=clamp(max(wink,.91*sleepy,cuddle*.27,1-eyes[0].scale.y,burst*.71));
      const gaze=action?0:1;
      head.position.set(sway+.023*q*swing-.037*greet,rest.head.y+bob+.017*breathe-.052*cuddle-.063*sleepy+w*(1.556*q+.038*k-rest.head.y),
        rest.head.z+q*(.129*sniff+.059*nuzzle+.036*cuddle)+(.786*q+.034*k)*w);
      const roll=.157+.035*sin(now*1.72)-.242*cuddle+.058*sniff-.063*greet+.076*sleepy;
      head.rotation.set(-.093+.015*breathe+.042*w+.185*sleepy+.068*nuzzle-.128*sniff-.093*tilt
        +.077*lift-.055*burst+.11*cuddle+gaze*max(-.172,min(.147,look.rotation.x)),
        .032+.054*sin(now*1.21)+.239*swing+.12*sniff-.211*greet+.061*cuddle+gaze*max(-.29,min(.29,look.rotation.y)),
        roll*(1-.83*w)+.044*w*cos(t)-.134*lag+.086*tilt+gaze*max(-.126,min(.126,look.rotation.z)),'YXZ');
      heart.scale.set(1-.527*w+.052*cuddle,1-.558*w-.047*cuddle,1-.577*w+.078*cuddle);
      heart.position.copy(rest.heart);
      heart.position.x+=sway*.70-.039*greet;
      heart.position.y+=bob+raise-.347*q*w;
      heart.position.z+=q*(.052*cuddle-.157*w+.071*sniff+.039*sin(w*PI));
      heart.rotation.set(-.077*cuddle+.08*sniff+.231*w,.07*swing,.054*cuddle+.052*lag-.09*greet);
      for(const leg of arms){
        limbs(leg,cycle,w,finite,sway,bob,cuddle,raise,greet,wave,.033*burst);
        const {dir,side}=leg,ear=dir===1?ear_R:ear_L;
        const flick=pulse(now%4.16,dir===1?.71:.82,dir===1?1.03:1.15)*(1-sleepy);
        ear.rotation.set(.052*lag+.065*flick-.104*sleepy,.044*swing,-dir*(.143*flick+.16*burst+.069*sleepy+.048*w*cos(2*t)));
        bones['eye_'+side].scale.y=max(.242,1-.705*squeezed);
      }
      const open=clamp((jaw.rotation.x||0)*2.15+.37*greet);
      jaw.scale.set(.002+open,.002+1.79*open,.002+open);
      bow.rotation.set(.021*breathe+.057*lag,.058*lag,.022*sin(now*2.7)+.09*lag);
      bell.rotation.set(-.07+.085*cos(now*3.1)+.26*w*cos(2*t),0,-head.rotation.z+.098*sin(now*2.33)+.67*lag+.297*w*sin(t-.76));
      if(tide){
        tide.scale.y=1+.075*sin(now*2.58)+.13*burst+.29*tideCast;
        tide.rotation.z=.006*sin(now*1.86)+.006*lag;
      }
      if(shake>.17&&shake<.96&&!mist)mist=droplets(T,model);
      mist?.draw(shake,head.position.y);
      if(previous.length){
        // 连续点击动作，短暂混合两个姿势，避免前爪突然跳到另一个位置。
        const weight=1-ease(0,.224,time);
        if(!weight)previous.length=0;
        else for(const pose of previous){
          pose.node.position.lerp(pose.p,weight);
          pose.node.quaternion.slerp(pose.q,weight);
          pose.node.scale.lerp(pose.s,weight);
        }
      }
      if(active===1)action='';
    }
    return {update,bookMotion,speed:stride*rate*s,busy:()=>!!action,dispose:()=>mist?.dispose()};
  }

  function build(K,stage,{book=false,detail=book}={}) {
    if(!assets.has(stage))throw Error('潮铃水豚造型未就绪');
    const T=K.THREE,height=heights[stage];
    const g=new T.Group(),body=new T.Group(),model=T.SkeletonUtils.clone(assets.get(stage));
    const box=K.bounds(model),s=height/(box.max.y-box.min.y);
    g.add(body);body.add(model);
    model.position.y=-box.min.y*s;
    model.scale.setScalar(s);
    const bones=Object.create(null),rest=Object.create(null);
    const skeletons=new Set(),geometries=new Set();
    let coat;
    model.traverse(o=>{
      if(o.isBone){bones[o.name]=o;rest[o.name]=o.position.clone();}
      if(!o.isSkinnedMesh)return;
      if(o.material.name==='Water')o.userData.fx=true;
      o.raycast=K.noRay;
      skeletons.add(o.skeleton);geometries.add(o.geometry);
      surface(T,o);
      if(o.material.name==='Velvet')coat=o;
    });
    if(detail&&coat)geometries.add(velvetLayer(T,coat,detail==='studio'?125000:16000).geometry);
    const mount=(parent,x=0,y=0,z=0)=>{
      const p=new T.Group();p.position.set(x,y,z);parent.add(p);return p;
    };
    const {head,mouth,jaw,forepaw_R}=bones;
    const top=mount(head,0,box.max.y-rest.head.y+.17,0),hand=mount(forepaw_R,.06,0,.03);
    const look=mount(head),eyes=[new T.Group(),new T.Group()];
    const angle=.153;
    const motion=controls(T,{model,body,bones,rest,look,eyes,stage,angle,g,s,book});
    users.set(stage,(users.get(stage)||0)+1);
    let disposed=false;
    g.userData.dispose=()=>{
      if(disposed)return;
      disposed=true;motion.dispose();
      skeletons.forEach(x=>x.dispose());
      model.traverse(o=>{if(o.isSkinnedMesh)o.material.dispose();});
      users.set(stage,users.get(stage)-1);
      if(!users.get(stage))geometries.forEach(x=>x.dispose());
    };
    motion.update(0,0);
    return {g,body,head:look,mouth,jaw,eyes,top,hand,update:motion.update,
      bookMotion:book?motion.bookMotion:undefined,get bookBusy(){return motion.busy();},
      wings:[],blush:[],tail:null,crest:null,centerY:height*.46,headDown:.16,lookK:.40,
      footprint:height*.67,localBreathing:true,walkYaw:angle,forwardYaw:angle,modelHeight:height,
      walkPace:motion.speed,bouncy:.54,arenaBounce:.68};
  }
  const pets=window.LingPets=window.LingPets||{};
  pets.chaoling={
    label:'潮铃水豚',name:'潮铃',element:'水',voice:{pitch:1160,type:'sine'},
    egg:{shell:0xc0e8d3,spot:0x58ab99,glow:0xffe6a3},
    hatchLine:'叮咚，潮铃水豚来蹭蹭你的手心。',
    prepare,build
  };
})();
