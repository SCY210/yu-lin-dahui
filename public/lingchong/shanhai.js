/* 山海三灵共享曲面、材质与关节。模型脚本只加载当前种类。 */
(function (scope) {
// 山海三灵。局部 +Z 为鼻尖方向，所有装饰随各自的关节转动。
function atelier(T, stage, compact, prepared){
 const nodes=[];
 const baby=stage==='baby', high=stage==='ascend';
 const {sin,cos,PI,pow,abs}=Math, tau=2*PI;
 const V=(...a)=>new T.Vector3(...a), C=x=>new T.Color(x);
 let seed=76213;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function group(parent,x=0,y=0,z=0,name=''){
  const o=new T.Group();nodes.push(o);o.name=name;o.position.set(x,y,z);if(parent)parent.add(o);return o;
 }
 const g=group(null,0,0,0,'山海'),body=group(g,0,0,0,'躯干'),blocks=new Map(),anim=[];
 const black=0x211323,white=0xfff9ef, gold=[0x94441c,0xf5b554,0xffdb8d,0xc5782f],ink=[0x130f20,0x302032,0x0b1021];
 const noise=new Uint8Array(512*256*4);
 for(let y=0;y<256;y++)for(let x=0;x<512;x++){
   const k=(y*512+x)*4;
   noise[k]=rand()*255;noise[k+1]=rand()*255;noise[k+2]=rand()*255;noise[k+3]=255;
 }
 const tex=new T.DataTexture(noise,512,256,T.RGBAFormat);
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
 const steps=Array.from({length:4},()=>V());
 const mat=new T.ShaderMaterial({
  uniforms:{steps:{value:steps},fibers:{value:tex},flash:{value:0}},side:T.DoubleSide,
  vertexShader:`
    attribute vec4 gait; uniform vec3 steps[4];
    attribute vec3 pigment; attribute vec4 grain;
    varying vec3 vN,vV,vC,vLocal;varying vec4 vG;
    void main(){
      vec3 shift=steps[0]*gait.x+steps[1]*gait.y+steps[2]*gait.z+steps[3]*gait.w;
      vec4 mv=modelViewMatrix*vec4(position+shift,1.);
      gl_Position=projectionMatrix*mv;
      vLocal=position;vV=-mv.xyz;vN=normalMatrix*normal;vC=pigment;vG=grain;
    }`,
  fragmentShader:`
    varying vec3 vN,vV,vC,vLocal; varying vec4 vG;
    uniform sampler2D fibers;uniform float flash;
    void main(){
      vec3 n=normalize(vN), v=normalize(vV);
      if(!gl_FrontFacing)n=-n;
      float u=vG.x,t=vG.y,mode=vG.z,ao=vG.w;
      vec3 key=normalize(vec3(-.44,.81,.45)), back=normalize(vec3(.71,.63,-.52));
      vec3 halfV=normalize(key+v);
      float facing=clamp(dot(n,v),.0,1.);
      float fr=1.-facing, rim=fr*fr;
      float k=clamp(.42+.57*dot(n,key),0.,1.);
      float b=max(0.,dot(n,back));
      float side=max(0.,dot(n,normalize(vec3(.7,.47,.71))));
      float shine=pow(max(0.,dot(n,halfV)),32.);
      float amber=smoothstep(-.05,.2,vC.r-vC.b);
      vec3 edge=mix(vec3(.67,.87,1.),vec3(1.,.79,.61),amber);
      vec3 light=mix(vec3(.31,.28,.36),vec3(1.09,1.02,.985),k)+side*.195+vec3(.11,.09,.13)*n.y;
      vec3 col=vC*light;
      if(mode<2.5){
        float phase=u*.28+.034*sin(6.*t+2.*u)+.007*sin(u*15.+t*7.);
        if(mode>1.5)phase=.57*(t-.21*abs(u)+.045*u*u);
        vec2 st=vec2(phase,t*.033);
        float hair=texture2D(fibers,st).r-.5;
        float fiber=texture2D(fibers,st*vec2(.31,1.7)).g-.5;
        float stroke=texture2D(fibers,st*vec2(.102,2.1)).b-.5;
        float grain=hair*.185+fiber*.189+stroke*.131;
        if(mode<.5)grain*=.55;
        col*=1.+grain;
        if(mode>1.5) {
          float shaft=1.-smoothstep(.0,.048,abs(u));
          col+=edge*shaft*.16*(1.-t)+b*vec3(.05,.18,.26);
          col*=1.-.16*smoothstep(.86,1.,abs(u));
        }
        col*=ao;
        float satin=pow(max(.0,dot(n,normalize(vec3(.32,.65,.78)))),14.);
        col+=edge*((.075+.13*grain)*shine+(.11+.21*grain)*satin+.22*rim);
        col+=edge*(pow(b,2.)*.65+.26*pow(fr,3.)*max(0.,n.y))*(1.+grain);
        col+=vec3(.15,.077,.055)*max(0.,-n.y)*facing;
      }else if(mode<3.5){
        vec3 r=reflect(-v,n);
        float stripe=pow(abs(sin(4.4*r.y+1.93*r.x+.56)),6.);
        col=vC*(.36+.84*k+.37*stripe)+vec3(1.,.88,.52)*(.95*shine+.62*pow(side,9.)+.36*rim);
        col+=vec3(1.,.89,.59)*pow(max(0.,dot(r,normalize(vec3(-.61,.12,.87)))),12.)*.97;
      }else if(mode<4.5){
        col=vC*(.52+.58*k+.3*fr)+edge*(.23*rim+.58*shine+pow(side,32.)*.28);
      }else if(mode<5.5)col=vC;
      else {
        col=vC*(.41+.65*k)+vec3(.26,.26,.35)*(.28*rim+.25*shine);
      }
      if(mode>8.5){
        // 碧玉麒麟的鳞纹直接沿连续体表绘制，动作时与四肢共用同一组蒙皮权重。
        float z=vLocal.z,y=vLocal.y,x=abs(vLocal.x);
        float flank=smoothstep(-.15,-.061,y+.033*cos(z*8.));
        float cover=max(flank,.94*smoothstep(.215,.323,x)*smoothstep(-.39,-.18,y));
        cover*=1.-smoothstep(.523,.82,z)*smoothstep(.06,.61,y);
        float bend=y-.044*cos(z*6.);
        vec2 uv=vec2(z+.43*y,bend-.105*z)*vec2(9.2,15.);
        float row=floor(uv.y);
        float u0=fract(uv.x+.5*mod(row,2.))-.5;
        float u1=fract(uv.x+.5*mod(row+1.,2.))-.5;
        float dist=fract(uv.y)-3.48*u0*u0;
        if(dist<0.)dist=fract(uv.y)+1.-3.48*u1*u1;
        float seam=1.-smoothstep(.008,.066,abs(dist));
        vec3 jade=mix(vec3(.014,.059,.073),vec3(.057,.264,.217),k);
        jade+=vec3(.039,.096,.071)*(1.-smoothstep(.1,1.,dist));
        jade+=edge*(.09*rim+(.16+.27*seam)*shine);
        jade=mix(jade,vec3(.894,.594,.227)*(.51+.56*k),seam*.86);
        col=mix(vC*light,jade,cover*(mode>9.5?.943:.516));
      }else if(mode>6.5){
        vec2 p=vLocal.xy/(mode>7.5?.379:.336);
        float angle=atan(p.y,p.x+.00001),radius=length(p);
        vec2 s=vec2(radius*.58,angle*.31831+radius*.59);
        float strands=texture2D(fibers,s*vec2(.042,.29)).g;
        float band=smoothstep(.57,1.,radius+sin(7.*angle+radius*8.)*.025+strands*.063);
        float glint=pow(max(0.,dot(n,normalize(vec3(-.32,.529,.775)))),45.);
        col=mix(vec3(.065,.024,.126),vec3(.397,.035,.086),pow(radius,2.4))+vec3(1.,.345,.036)*band;
        if(mode>7.5)col+=vec3(.825,.171,.035)*(.63+.347*strands+.6*(1.-radius));
        col+=vec3(1.,.61,.316)*glint*.56;
      }
      vec3 high=max(col-.79,vec3(0.));
      if(mode<4.5)col=col-high+.21*(1.-exp(-high/.21));
      gl_FragColor=vec4(col+flash*vec3(.69,.61,.55),1.);
    }`
 });
 mat.defaultAttributeValues.gait=[0,0,0,0];
 mat.emissive=new T.Color(0xffefd2);
 Object.defineProperty(mat,'emissiveIntensity',{get:()=>mat.uniforms.flash.value,set:value=>{mat.uniforms.flash.value=value}});
 function meshData(parent){
   if(!blocks.has(parent))blocks.set(parent,{p:[],c:[],g:[],i:[]});
   return blocks.get(parent)
 }
 function patch(parent,colors,m,n,mode,sample,shade=()=>1){
  if(prepared)return;
  // 小窗和多人场景仍用同一根曲线，只减少沿曲线和圆周的采样点。
  const original=m;
  if(compact){m=Math.max(2,Math.round(m*.24));n=Math.max(3,Math.round(n*.26))}
  // 固定覆羽按翼臂合批。活动飞羽保留自己的旋转中心。
  const merge=parent.userData.staticFeather;
  if(merge)parent.updateMatrix();
  const {p,c,g,i}=meshData(merge?parent.parent:parent),pal=(Array.isArray(colors)?colors:[colors]).map(C),color=C(0);
  for(let j=0;j<=m;j++){
    const t=j/m, idx=t*(pal.length-1),k=Math.floor(idx);
    color.copy(pal[k]).lerp(pal[k+1]||pal[k],idx-k);
    const base=p.length/3;
    for(let a=0;a<n;a++){
      const u=cos(a*tau/n),w=sin(a*tau/n),q=sample(t,u,w,compact?Math.round(t*original):j);
      if(merge)q.applyMatrix4(parent.matrix);
      p.push(q.x,q.y,q.z);c.push(color.r,color.g,color.b);g.push(u,t,mode,shade(t,u,w));
      if(j){const x=base+a,y=base+(a+1)%n;i.push(x-n,x,y,y,y-n,x-n)}
    }
  }
 }
 function profile(path,t){
   const last=path.length-1,q=t*last,j=Math.min(last-1,Math.floor(q)),h=q-j;
   return path[j].map((b,l)=>{
    const a=path[Math.max(0,j-1)][l],c=path[j+1][l],d=path[Math.min(last,j+2)][l];
    return b+.5*h*(c-a+h*(2*a-5*b+4*c-d+h*(3*(b-c)+d-a)))
   })
 }
 function tube(parent,pal,path,dep=1,mode=0,n=14,m=(path.length-1)*6,up=[0,0,1]){
  if(prepared)return;
  const pts=Array.from({length:m+1},(_,i)=>profile(path,i/m));
  const line=pts.map(([x,y,z])=>V(x,y,z));
  let normal=V(...up);
  const frames=line.map((p,j)=>{
   const d=line[Math.min(m,j+1)].clone().sub(line[Math.max(0,j-1)]).normalize();
   if(abs(d.dot(normal))>.98)normal=abs(d.y)>.96?V(1,0,0):V(0,1,0);
   const side=V().crossVectors(d,normal).normalize();
   normal=V().crossVectors(side,d).normalize();
   return [side,normal];
  });
  patch(parent,pal,m,n,mode,(t,u,w,j)=>{
   const [a,b]=frames[j],r=Math.max(.00005,pts[j][3]),h=Math.max(.00005,pts[j][4]??r*dep);
   return line[j].clone().addScaledVector(a,u*r).addScaledVector(b,w*h)
  },t=>mode===0?1:.64+.36*Math.min(1,t*2.9));
 }
 function oval(parent,pal,x,y,z,a,b,c,mode=0,tilt=0,turn=0,n=24,m=16){
   const q=new T.Quaternion().setFromEuler(new T.Euler(0,turn,tilt,'YXZ'));
   patch(parent,pal,m,n,mode,(t,u,w)=>{
    const r=Math.max(.00004,sin(t*PI));
    return V(-w*r*a,-cos(t*PI)*b,u*r*c).applyQuaternion(q).add(V(x,y,z));
   })
 }
 function loft(parent,pal,path,mode=0,n=38,m=42){
   const pts=Array.from({length:m+1},(_,i)=>profile(path,i/m));
   patch(parent,pal,m,n,mode,(t,u,w,j)=>{
     const [y,rx,rz,z]=pts[j];return V(-w*Math.max(.0001,rx),y,z+u*Math.max(.0001,rz));
   });
 }
 function wire(parent,pal,p,w=.008,mode=3,n=7,m=(p.length-1)*6){
  tube(parent,pal,p.map(a=>[...a,w]),1,mode,n,m)
 }
 function loop(parent,x,y,z,rx,ry,w,tilt=0,pal=gold,n=36){
   const path=[];
   for(let j=0;j<=n;j++){
    const a=tau*j/n;
    path.push([x+rx*cos(a),y+ry*sin(a)*cos(tilt),z+ry*sin(a)*sin(tilt)]);
   }
   wire(parent,pal,path,w,3,7,n);
 }
 function gem(parent,x,y,z,r,pal){
   const mount=group(parent,x,0,0);
   loft(mount,pal,[[y-r*1.65,0,0,z],[y-r*.52,r,r*.75,z],[y+r*.12,r*.9,r*.77,z],[y+r*1.46,0,0,z]],4,12,16);
   oval(mount,white,-.22*r,y+r*.1,z+.72*r,r*.18,r*.235,r*.09,5,0,0,10,6)
 }
 function dot(o,c,x,y,z,r){oval(o,c,x,y,z,r,r,r,5,0,0,10,6)}
 function thread(o,pal,p,w=.004){tube(o,pal,p.map((a,i)=>[...a,i===0||i===p.length-1?.00001:w]),.71,1,5,9)}
 // 丝束的主体、细绒与游离的轮廓线都沿同一条三维弧线生长。
 function hair(o,pal,path,depth=.68,side=1,count=5){
  const main=path.map(([x,y,z,r])=>[x,y,z,r]);
  tube(o,pal,main,depth,1,12,20);
  for(let j=0;j<count;j++){
    const a=j*2.399+side*.65,width=.038+rand()*.137,k=.88+rand()*.34;
    const strand=main.map(([x,y,z,r],i)=>{
     const f=i/(main.length-1),d=r*(.81+rand()*.26)+f*f*(.007+.045*rand());
     return [x+cos(a)*d,y+sin(a)*d*.75,z+sin(a+.9)*d*depth+.036*f*f*cos(a),r*width*k];
    });
    if(!compact||j===0)tube(o,pal,strand,.78,1,5,11);
  }
 }
 function finish(){
   const geometries=prepared||new Map();
   if(!prepared)for(const [parent,{p,c,g,i,gait}] of blocks){
    const geo=new T.BufferGeometry();
    for(const [name,data,size] of [['position',p,3],['pigment',c,3],['grain',g,4]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
    // 体表之后又挂在同一节点上的甲片、宝石没有步态权重：补零到与顶点数一致。
    // 桌面浏览器会把越界读成零，手机 GPU 会整块不画，躯干和腿就不见了（2026-12-16）。
    if(gait){const full=new Float32Array(p.length/3*4);for(let k=Math.min(full.length,gait.length);k--;)full[k]=gait[k];geo.setAttribute('gait',new T.Float32BufferAttribute(full,4))}
    geo.setIndex(i);geo.computeVertexNormals();geo.computeBoundingBox();
    geometries.set(nodes.indexOf(parent),geo);
   }
   for(const [id,geo] of geometries){
    const parent=nodes[id],mesh=new T.Mesh(geo,mat);
    parent.add(mesh);
   }
   blocks.clear();
   return {g,geometries,update:(t,dt,state={})=>anim.forEach(f=>f(t,dt,state)),dispose(){
    mat.dispose();tex.dispose()
   }};
 }
 return {V,C,compact,prepared,steps,raw:meshData,baby,high,group,g,body,anim,patch,profile,tube,loft,oval,wire,loop,gem,dot,thread,hair,finish,ink,gold,white,black,rand};
}

// 将躯干和四肢放在同一距离场中雕刻，关节处作平滑融合。
// 相邻网格单元共用边上的过零点，提取的表面从肩连到蹄，转到侧面也没有切口。
function coat(A,parent,strokes,h,qilin=false){
 const {V,profile,raw}=A;
 if(A.prepared)return;
 const [unit,nx,ny,nz]=A.compact?[.042,26,69,83]:[.014,75,203,244];
 const area=nx*ny,N=nx*ny*nz;
 const ox=-.518,oy=-1.38,oz=-1.781;
 const field=new Float32Array(N).fill(1),tmp=new Float32Array(N).fill(1),touch=[];
 const clamp=(i,n)=>Math.max(0,Math.min(i,n-1));
 for(const [path,k] of strokes){
  const step=Math.ceil(path.length*8);
  for(let n=0;n<=step;n++){
   const [x,y,z,r]=profile(path,n/step);
   const cx=(x-ox)/unit,cy=(y-oy)/unit,cz=(z-oz)/unit,rad=(r+k+.033)/unit;
   const lo=clamp(Math.floor(cx-rad),nx),hi=clamp(Math.ceil(cx+rad),nx);
   const ly=clamp(Math.floor(cy-rad),ny),hy=clamp(Math.ceil(cy+rad),ny);
   const lz=clamp(Math.floor(cz-rad),nz),hz=clamp(Math.ceil(cz+rad),nz);
   for(let c=lz;c<=hz;c++)for(let b=ly;b<=hy;b++){
    const i=c*area+b*nx,q=(b-cy)**2+(c-cz)**2;
    if(q>rad*rad)continue;
    for(let a=lo;a<=hi;a++){
     const v=unit*Math.sqrt(q+(a-cx)**2)-r;
     if(v<tmp[i+a]){if(tmp[i+a]===1)touch.push(i+a);tmp[i+a]=v}
    }
   }
  }
  for(const p of touch){
    const a=field[p],b=tmp[p],t=Math.max(0,k-Math.abs(a-b));
    field[p]=Math.min(a,b)-.25*t*t/k;
    tmp[p]=1
  }
  touch.length=0
 }
 const cells=new Int32Array(N).fill(-1),xyz=[],index=[],edges=[];
 const strides=[1,nx,area];
 for(let i=0;i<8;i++)for(let d=0;d<3;d++){
   const bit=1<<d;
   if(i&bit)continue;
   edges.push([i&1,(i>>1)&1,(i>>2)&1,d]);
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
   const p=x+y*nx+z*area;
   if(Math.abs(field[p])>unit*2)continue;
   let q=[0,0,0],count=0;
   for(const [a,b,c,d] of edges){
    const j=p+a+b*nx+c*area,l=field[j],r=field[j+strides[d]];
    if((l<0)===(r<0))continue;
    q[0]+=a;q[1]+=b;q[2]+=c;q[d]+=l/(l-r);count++;
   }
   if(!count)continue;
   const id=cells[p]=xyz.length/3;
   xyz.push(ox+unit*(x+q[0]/count),oy+unit*(y+q[1]/count),oz+unit*(z+q[2]/count));
   for(let d=0;d<3;d++){
    if((field[p]<0)===(field[p+strides[d]]<0))continue;
    const a=strides[(d+1)%3],b=strides[(d+2)%3],l=cells[p-a],m=cells[p-a-b],r=cells[p-b];
    if(!(l>=0&&m>=0&&r>=0))continue;
    if(field[p]<0)index.push(id,l,m,id,m,r);else index.push(id,r,m,id,m,l);
   }
 }
 // 消除体素采样造成的细纹
 for(let iteration=0;iteration<(A.compact?2:5);iteration++){
  const sum=new Float32Array(xyz.length),weight=new Uint8Array(xyz.length/3);
  for(let i=0;i<index.length;i++){
    const a=index[i],b=index[i%3===2?i-2:i+1];
    weight[a]++;for(let j=0;j<3;j++)sum[3*a+j]+=xyz[3*b+j];
  }
  for(let i=0;i<xyz.length;i++)if(weight[i/3|0])xyz[i]=.46*xyz[i]+.54*sum[i]/weight[i/3|0];
 }
 const data=raw(parent),base=data.p.length/3;
 const pal=qilin?[0xfff7df,0xe7ebd8,0xafccb0,0x609678,0xa0c7a2,0xd1e4c2]:
   [0x11223b,0x1b546c,0x74b3c6,0xc0e1e9,0xf3ebdb,0xfffcf4];
 const colors=pal.map(A.C);
 for(let i=0;i<xyz.length;i+=3){
   const [x,y,z]=xyz.slice(i,i+3);
   const t=Math.max(0,Math.min(1,(y/h+.918-Math.max(0,Math.abs(z)-.802)*.31)*1.149));
   const u=t*5,j=u|0;const c=colors[j].clone().lerp(colors[j+1]||colors[j],u-j);
   data.p.push(x,y,z);data.c.push(c.r,c.g,c.b);data.g.push(y+.11*Math.sin(z*3.),z,qilin?(A.baby?9:10):0,1);
 }
 // 每个顶点只跟随最近的蹄。肩胛和髋部权重降到零，四肢与躯干始终连续。
 const gait=data.gait=new Float32Array(data.p.length/3*4);
 for(let i=0;i<xyz.length;i+=3){
   const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
   if(y>-.123)continue;
   const limb=(x>0?2:0)+(z>0?0:1),leg=strokes[2+limb][0];
   const r=Math.min(1,Math.max(0,(-y-.132)/(-leg.at(-1)[1]-.16)));
   gait[(base+i/3)*4+limb]=r*r*(3-2*r);
 }
 for(const i of index)data.i.push(base+i);
}

// 羽轴与两侧羽片共用脊线，刻出羽缘缺口和中脊的弧度。
function wingBrush(A){
 const {V,patch,profile,wire,tube,thread,rand}=A;
 return function plume(o,pal,p,width,style=1,axis=[0,0,1]){
  if(A.prepared){
    // 保持装饰用的伪随机数序列和生成网格时完全一致。
    for(let i=0;i<(style===2?24:12);i++)rand();
    return;
  }
  const n=style===2?35:style?22:14;
  const line=Array.from({length:n+1},(_,i)=>V(...profile(p,i/n)));
  let up=V(...axis);
  const frames=line.map((a,i)=>{
   const d=line[Math.min(n,i+1)].clone().sub(line[Math.max(i-1,0)]).normalize();
   if(Math.abs(up.dot(d))>.97)up=V(0,1,0);
   const v=V().crossVectors(d,up).normalize();up=V().crossVectors(v,d).normalize();
   return [v,up,d]
  });
  const cuts=Array.from({length:style===2?6:3},()=>[.49+.43*rand(),.02+rand()*.035,.11+rand()*.19,rand()<.5?1:-1]);
  function spot(t,u,w,i){
    const [side,normal,dir]=frames[i];
    const radius=width*Math.pow(Math.sin(Math.PI*t),.614)*(1.26-.6*t);
    let dent=0;
    for(const [a,b,c,s] of cuts)if(s*u>.66)dent+=c*Math.max(0,1-Math.abs(t-a)/b);
    return line[i].clone().addScaledVector(side,(radius+.00002)*u*(1-dent))
      .addScaledVector(normal,radius*(.23*w-.163*u*u)).addScaledVector(dir,radius*.491*u*u);
  }
  patch(o,pal,n,style===2?14:10,2,spot,(t,u)=>.53+.47*Math.min(1,t*1.72)-.061*Math.abs(u));
  if(!style)return;
  const quill=line.map((a,i)=>spot(i/n,0,1,i).toArray());
  wire(o,style===2?[0x764522,0xffd388,0xfff1bc]:[pal[0],pal[1],pal.at(-1)],quill,style===2?.0046:.003,style===2?3:1,5,n);
  if(style===2)for(let j=0;j<7;j++){
    const t=.42+.071*j, i=Math.round(t*n),s=j%2?1:-1;
    const a=spot(t,s*.34,.97,i),b=spot(t,s*.926,.42,i+2),c=b.clone().addScaledVector(frames[i][2],.062);
    thread(o,[pal[0],pal.at(-1),pal.at(-1)],[a.toArray(),b.toArray(),c.toArray()],.0043);
  }
 }
}

// 为近景保留原始采样。桌宠、灵宠园和首领战使用同一曲面的远景采样。
const workerMode=typeof document==='undefined'&&typeof importScripts==='function';
const script=typeof document!=='undefined'?document.currentScript:null;
const compactPage=script?.dataset?.compact==='true';
const factories=new Map(), ready=new Map(), pending=new Map();
let worker;
function sendMesh(kind,stage,compact){
 if(!['fuzhu','bifang','dijiang','qilin'].includes(kind)||!['baby','adult','ascend'].includes(stage))throw Error('未知灵兽');
 if(!scope.THREE)importScripts('three.min.js');
 if(!factories.has(kind))importScripts('pets/'+kind+'.js'+scope.location.search);
 const b=factories.get(kind)(scope.THREE,stage,compact),data=[],buffers=[];
 for(const [id,geo] of b.geometries){
  const attributes=Object.entries(geo.attributes).map(([name,a])=>[name,a.array,a.itemSize]);
  data.push([id,attributes,geo.index.array]);
  buffers.push(...attributes.map(a=>a[1].buffer),geo.index.array.buffer);
 }
 b.dispose();
 scope.postMessage({kind,stage,data},buffers);
}
if(workerMode){
 scope.window=scope;
 scope.onmessage=({data})=>sendMesh(data.kind,data.stage,data.compact);
}
function decode(T,data){
 const map=new Map();
 for(const [id,attributes,index] of data){
  const geo=new T.BufferGeometry();
  for(const [name,array,size] of attributes)geo.setAttribute(name,new T.BufferAttribute(array,size));
  geo.setIndex(new T.BufferAttribute(index,1));geo.computeBoundingBox();map.set(id,geo);
 }
 return map;
}
function prepare(K,kind,stage){
 const key=kind+stage;
 if(ready.has(key)||typeof Worker==='undefined'||!script?.src)return Promise.resolve();
 if(pending.has(key))return pending.get(key).promise;
 // 单个后台线程串行处理，避免多人同屏时同时分配多个体素场。
 if(!worker){
  try{worker=new Worker(script.src)}catch{return Promise.resolve()}
  worker.onmessage=({data})=>{
   const id=data.kind+data.stage,request=pending.get(id);
   if(!request)return;
   ready.set(id,{geo:decode(K.THREE,data.data),users:0});
   pending.delete(id);request.resolve();
   if(!pending.size){worker.terminate();worker=null}
  };
  worker.onerror=()=>{
   // 禁用后台线程时由 build 同步生成，参数、随机种子和动作相同。
   worker.terminate();worker=null;
   for(const request of pending.values())request.resolve();
   pending.clear();
  };
 }
 let resolve;
 const promise=new Promise(done=>{resolve=done});
 pending.set(key,{promise,resolve});
 worker.postMessage({kind,stage,compact:compactPage});
 return promise;
}
function anchor(parent,x=0,y=0,z=0){
 const o=new parent.constructor();o.position.set(x,y,z);parent.add(o);return o;
}
function pivot(node){
 const o=anchor(node.parent,...node.position.toArray());
 node.position.set(0,0,0);o.add(node);return o;
}
function region(o){
 for(let q=o.parent;q;q=q.parent){
  if(['鹿耳','肩翼','云翅','垂翅'].includes(q.name))return 'wing';
  if(['流苏尾','流火长翎','天轮','流水绫','流苏'].includes(q.name))return 'tail';
  if(['鹿首','鹤首','玉角','云冠','蚀日'].includes(q.name))return 'head';
 }
 return 'belly';
}
function rig(K,stage,kind,model,release){
 const deer=kind==='fuzhu'||kind==='qilin',bird=kind==='bifang',baby=stage==='baby',high=stage==='ascend';
 const T=K.THREE,g=new T.Group(),body=anchor(g);
 const pose=model.g,torso=pose.getObjectByName('躯干');
 body.add(pose);
 const find=name=>pose.getObjectByName(name);
 const skull=find(deer?'鹿首':bird?'鹤首':'日心');
 const wings=[],eyes=[],lids=[];
 pose.traverse(node=>{
  if(node.isMesh){node.userData.part=region(node);return}
  if(node.name==='眼睑')lids.push(node);
  if(node.name===(deer?'鹿耳':'翼臂'))wings.push(node);
 });
 const head=pivot(skull);
 for(const lid of lids)eyes.push(pivot(lid));
 const controls=wings.map(node=>{const ctrl=pivot(node);ctrl.userData.s=1;ctrl.rotation.z=.06;return ctrl});
 const tailNode=find(deer?'流苏尾':bird?'流火长翎':'天轮');
 const tail=tailNode?pivot(tailNode):null;
 const jaw=find('下喙')||anchor(head);
 const snout=new T.Vector3(...(deer?[0,-.183,.413]:bird?[0,-.042,baby?.61:.854]:[0,0,.733]));
 const mouth=anchor(head);
 const top=anchor(head,0,deer?(baby?.721:high?1.39:1.074):bird?.58:1.14,0);
 const hand=anchor(torso,...(deer?[.395,baby?.62:1.08,.451]:bird?[.414,baby?.599:1.113,.212]:[.632,baby?.654:1.017,.23]));
 model.update(.62,0,{});
 const followMouth=()=>mouth.position.copy(snout).multiply(skull.scale).applyQuaternion(skull.quaternion);
 followMouth();
 const bounds=K.bounds(pose),size=bounds.getSize(new T.Vector3());
 const target=baby?1.54:high?2.36:2.02;
 const scale=Math.min(target/size.y,(high?2.89:2.53)/Math.max(size.x,size.z));
 pose.scale.setScalar(scale);
 pose.position.y=-bounds.min.y*scale+.015;
 const modelHeight=size.y*scale, facing=torso.rotation.y;
 const lift=(high||(!deer&&!bird)) ? .145 : 0;
 // 这两个形态抬头最高，轻点时按较高弧线抛球。手势抛球仍由实际速度决定。
 const tapThrowMs=(deer&&high)||(bird&&stage==='adult') ? 87 : 160;
 g.userData.modelId=kind;
 let freed=false;
 g.userData.dispose=()=>{
  if(freed)return;
  freed=true;
  // 球拍、眩晕星星等由互动舞台另外挂入，不属于共享几何。
  g.traverse(n=>{
   if(n.isMesh&&!n.geometry.attributes.grain){n.geometry.dispose();n.material.dispose()}
  });
  model.dispose();release();
 };
 let phase=.62,flare=0,walk=0,step=0;
 function update(t,dt=.016,state={}){
   dt=Math.min(.09,Math.max(0,dt));
   const speed=state.sleep?0:Math.min(1,state.walkSpeed||0);
   walk+=(speed-walk)*(1-Math.exp(-dt*10));
   step+=dt*(4.6+5*walk);
   phase+=dt*(state.sleep ? .26 : 1);
   const beating=state.act==='flap'||state.act==='cast'||state.act==='cheer'||state.act==='lunge'||state.held;
   flare+=((beating?1:0)-flare)*(1-Math.exp(-dt*6));
   model.update(phase,dt,{...state,flare,walk,step});
   // 帝江的悬浮动画挂在内层丹囊上，外层步幅只取当前帧，不能逐帧累加。
   if(!deer)torso.position.y=(bird?torso.position.y:0)+walk*.062*Math.abs(Math.sin(step));
   if(deer||bird)skull.rotation.y*=1-walk;
   followMouth();
   for(const w of controls)w.rotation.z=(w.rotation.z-.06)*(deer ? .28 : .24)+walk*.125*Math.sin(step);
   if(tail)tail.rotation.y*=.62;
 }
 return {g,body,head,eyes,blush:[],jaw,wings:controls,tail,crest:null,mouth,top,hand,update,tapThrowMs,carryAnchor:mouth,
  centerY:modelHeight*.47,localBreathing:true,forwardYaw:facing,walkYaw:facing,lookK:.53,
  modelHeight,frameY:modelHeight*.49+lift,headDown:.19,pitchK:baby?1.18:1,lift,hover:false,footprint:baby?.79:1};
}
function model(kind,factory){
 factories.set(kind,factory);
 return {
  prepare:(K,stage)=>prepare(K,kind,stage),
  build(K,stage,compact=compactPage){
   const key=kind+stage, cacheable=compact===compactPage;
   let entry=cacheable&&ready.get(key);
   const built=factory(K.THREE,stage,compact,entry?.geo);
   if(!entry){
    entry={geo:built.geometries,users:0};
    if(cacheable)ready.set(key,entry);
   }
   entry.users++;
   return rig(K,stage,kind,built,()=>{
    if(--entry.users)return;
    for(const geo of entry.geo.values())geo.dispose();
    if(ready.get(key)===entry)ready.delete(key);
   });
  }
 };
}
scope.LingShanhai={model,atelier,coat,wingBrush};


})(typeof window!=='undefined'?window:self);
