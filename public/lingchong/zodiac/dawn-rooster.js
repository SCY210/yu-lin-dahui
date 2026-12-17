/* 报晓鸡 · 垂云晓钟，三阶独立成长。独立的三阶网格；朝向为局部 +Z，外层保留图鉴/斗法的通用关节。 */
(function (scope) {
'use strict';
const { PI, sin, cos, abs, atan2, acos, hypot, exp, min, max, floor } = Math;
const tau=2*PI, sides=[-1,1];
const clamp=(v,lo=0,hi=1)=>max(lo,min(hi,v));
const mix=(a,b,t)=>a+(b-a)*t;
const frac=x=>x-floor(x);
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const ramp=(x,a,b)=>ease((x-a)/(b-a));
const VERMILION=[0x59122a,0xb51e26,0xf33723,0xfe6442];
const PEARL=[0x7d3527,0xd18d45,0xffdc95,0xfff0cc];
const GINGER=[0x742832,0xcf5421,0xf69728,0xffd469];
const CHALCEDONY=[0x111028,0x272345,0x155177,0x38afa9,0x334567];
const REGAL=[0x181028,0x251a40,0x193b60,0x147690,0x20486d,0x65415d,0xdb5630,0xffba39,0xffef94];
const BODY=[0x28182f,0x12162b,0x102b3e,0x15515c,0x249ea1,0x7e452c,0xca7329,0xffda8c];
const CLAW=[0x6a2a19,0xc96b1c,0xe29d43,0xffdf8d];
const shade=(a,b,t)=>{
 t=clamp(t);
 return (Math.round(mix(a>>16,b>>16,t))<<16)|(Math.round(mix((a>>8)&255,(b>>8)&255,t))<<8)|Math.round(mix(a&255,b&255,t));
};
function color(p,t){
 if(typeof p==='number')return p;
 const x=clamp(t)*(p.length-1), i=min(p.length-2,floor(x));
 return shade(p[i],p[i+1],x-i);
}
// 用羽轴和横断面坐标绘制细羽、包金和云气纹，随关节一起转动；没有贴图或逐帧重建网格。
function plumage(T,lite){
 const m=new T.ShaderMaterial({
  uniforms:{dawn:{value:0},flash:{value:0}},side:T.DoubleSide,
  extensions:{derivatives:true},defines:lite?{SMALL_ROOSTER:1}:{},
  vertexShader:`
    attribute vec3 pigment;attribute vec4 feather;
    varying vec3 vN,vV,vP;varying vec4 vF;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*mv;
      vV=-mv.xyz;vN=normalMatrix*normal;vP=pigment;vF=feather;
    }
  `,
  fragmentShader:`
    varying vec3 vN,vV,vP;varying vec4 vF;
    uniform float dawn,flash;
    float tracer(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
    float scroll(vec2 p,float turn){
      float a=atan(p.y,p.x+.00001)*turn;
      float r=length(p);
      float spiral=abs(fract(r*1.52-a*.159155+.28)-.5);
      return (1.-smoothstep(.59,.82,r))*(1.-smoothstep(.017,.041+min(.19,fwidth(r)),spiral))*
         smoothstep(.05,.21,r);
    }
    void main(){
      vec3 n=normalize(vN), v=normalize(vV);if(!gl_FrontFacing)n=-n;
      float u=vF.x,t=vF.y,mode=vF.z,ao=vF.w;
      vec3 sun=normalize(vec3(-.44,.81,.45)),back=normalize(vec3(.67,.54,-.58));
      float K=clamp(.52+.56*dot(n,sun),0.,1.);
      float H=max(0.,dot(n,normalize(sun+v)));
      float B=max(0.,dot(n,back));
      float F=max(0.,dot(v,n)),edge=(1.-F)*(1.-F);
      float fill=max(0.,dot(n,normalize(vec3(.65,.38,.77))));
      float warm=smoothstep(-.07,.08,vP.r-vP.b);
      vec3 gold=vec3(1.,.69,.27),cold=vec3(.39,.73,1.);
      vec3 rim=mix(cold,vec3(1.,.78,.53),warm);
      vec3 light=mix(vec3(.245,.169,.241),vec3(1.089,1.034,.976),K)+vec3(.138,.138,.152)*fill;
      vec3 col=vP*light*ao;
      float spec=pow(H,24.);
      if(mode<3.5){
        float hair=0.;
        #ifndef SMALL_ROOSTER
        float phase=(mode<.5?u*.63+.041*sin(3.*t+u*1.4):t-(.32+.045*sin(5.*t))*abs(u)+.118*u*u);
        float q=phase*(mode<1.5?154.:266.);
        hair=(.088*sin(q)+.057*sin(q*2.35)+.073*cos(.416*q+2.*u))*(1.-smoothstep(1.,4.7,fwidth(q)));
        col*=1.+hair*(mode<.5?.09:.91);
        #endif
        col+=rim*(.141*spec+.143*edge+.48*B*B)*(.81+.19*ao);
        if(mode>.5){
          float vline=abs(u),edgeAA=clamp(fwidth(u),.012,.12);
          float spine=tracer(u,.004,edgeAA+.02);
          col+=rim*spine*.149*(1.-t);
          col*=1.-.25*smoothstep(.66,1.,vline);
          if(mode>1.5){
            float tail=1.-step(2.5,mode);
            float lightBand=smoothstep(.44,.9,t);
            float glow=tail*lightBand+(1.-tail)*(.9-.64*t);
            float band=tracer(vline-.968,.012,edgeAA+.016)*smoothstep(.13,.41,t);
            float pulse=1.-smoothstep(.02,.31,abs(t-dawn*1.18));
            col+=gold*glow*(.19+.23*pulse)+vec3(.15,.06,.008)*pulse;
            col=mix(col,vec3(1.,.765+.11*pulse,.365),band*(.68+.21*glow));
            #ifndef SMALL_ROOSTER
            if(mode<2.5){
              vec2 z=vec2((t-.678)*9.14,(u+.21)*1.16);
              float arabesque=scroll(z,-1.);
              col+=smoothstep(.2,.48,t)*(1.-smoothstep(.61,.79,t))*
                (gold*.46*tracer(u-.11,.004,edgeAA+.014)-vec3(.04,.05,.077)*tracer(u-.071,.016,edgeAA+.012));
              arabesque=max(arabesque,.87*scroll(vec2((t-.791)*10.4,(u-.06)*1.69),1.));
              float c=u+.37+.29*cos(t*25.8)-.115*sin(t*49.7);
              arabesque=max(arabesque,tracer(c,.009,edgeAA+.018)*smoothstep(.45,.65,t)*(1.-smoothstep(.73,.88,t)));
              float hem=tracer(u-.73+.044*sin(t*22.),.002,edgeAA+.02);
              float ripple=tracer(u+.42-.21*sin(t*15.)+t*.05,.004,edgeAA+.022);
              col+=gold*(hem*.48*smoothstep(.1,.53,t)+ripple*.30*smoothstep(.38,.57,t));
              col+=gold*.25*smoothstep(.78,.93,t);
              col=mix(col,vec3(1.,.796,.381),arabesque*(.85+.14*pulse));
            }else{
              float stroke=tracer(u+.38+.26*sin(t*11.),.007,.034+edgeAA);
              col+=gold*(.53-.42*t)*stroke;
              float mist=scroll(vec2((t-.391)*5.31,(u+.34)*1.3),-1.);
              col+=gold*.33*mist*(1.-t);
              float fire=tracer(u-.46+.22*cos(t*9.2),.014,.055+edgeAA);
              col=mix(col,vec3(1.,.65,.18),fire*.50*(1.-t));
            }
            #endif
          }else {
           float trim=tracer(t-.895+.15*u*u,.006,fwidth(t)+.018);
           float copper=smoothstep(.09,.24,vP.b-vP.r);
           col+=gold*(.078*smoothstep(.83,1.,t)+trim*copper*.11);
          }
        }
      }else if(mode<4.5){
        col*=.889+.078*K;col+=vec3(1.,.88,.5)*(.58*spec+.21*edge+.204*pow(fill,8.));
      }else if(mode<5.5){
        col+=.081*rim*edge+.23*vec3(.83,.88,1.)*pow(H,67.);
      }else col=vP;
      gl_FragColor=vec4(clamp(col+flash*vec3(.86,.74,.66),0.,1.),1.);
    }
  `
 });
 m.emissive=new T.Color(0xffda82);
 Object.defineProperty(m,'emissiveIntensity',{get:()=>m.uniforms.flash.value,set:v=>{m.uniforms.flash.value=v}});
 return m;
}

// 用封闭截面围绕中心线扫掠。每根主镰羽一组，翼面、绒羽和鳞片按关节合批。
function forge(T,lite,touch,unit){
 const bins=new Map(),mat=plumage(T,lite);
 const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 function group(parent,name,x=0,y=0,z=0,part='belly'){
   const o=new T.Group();o.name=name;o.position.set(x*unit,y*unit,z*unit);o.userData.part=part;
   if(parent)parent.add(o);return o;
 }
 function count(n,low){return max(low,Math.round(n*(lite?.46:touch?.73:.948)))}
 function curve(P,t){
   const f=t*(P.length-1),i=min(P.length-2,floor(f)),h=f-i;
   const a=P[max(0,i-1)],b=P[i],c=P[i+1],d=P[min(P.length-1,i+2)];
   return b.map((x,j)=>x+.5*h*(c[j]-a[j]+h*(2*a[j]-5*x+4*c[j]-d[j]+h*(3*(x-c[j])+d[j]-a[j]))));
 }
 function rings(parent,mode,n,r,sample){
   let b=bins.get(parent);if(!b){b={p:[],c:[],f:[],i:[]};bins.set(parent,b)}
   for(let j=0;j<=n;j++){
     const base=b.p.length/3, ring=sample(j/n,j);
     for(let k=0;k<r;k++){
       const angle=tau*k/r,u=cos(angle),v=sin(angle);
       const [x,y,z,p,ao=1,across=u]=ring(u,v);
       b.p.push(x*unit,y*unit,z*unit);b.c.push((p>>16)/255,((p>>8)&255)/255,(p&255)/255);
       b.f.push(across,j/n,mode,ao);
       if(j){const a=base+k,d=base+(k+1)%r;b.i.push(a-r,d-r,a,d-r,d,a)}
     }
   }
 }
 function beam(o,pal,P,N=[1,0,0],mode=1,n=10,r=8,paint){
   const m=count(n,mode===2?18:4),nr=count(r,mode===2?8:5);
   const ext=vec(...N);
   const pts=Array.from({length:m+1},(_,j)=>curve(P,j/m));
   const path=pts.map(p=>vec(p[0],p[1],p[2]));
   rings(o,mode,m,nr,(t,j)=>{
     const p=path[j],D=path[min(m,j+1)].clone().sub(path[max(0,j-1)]).normalize();
     const A=vec().crossVectors(ext,D);
     if(A.lengthSq()<.0001)A.crossVectors(abs(D.z)<.95?vec(0,0,1):vec(0,1,0),D);
     A.normalize();const B=vec().crossVectors(D,A).normalize();
     A.multiplyScalar(max(.002,pts[j][3]));B.multiplyScalar(max(.002,pts[j][4]??pts[j][3]));
     const col=color(pal,t),ao=mode>=1&&mode<=3?.57+.43*ramp(t,0,.51):1;
     return (u,v)=>[p.x+A.x*u+B.x*v,p.y+A.y*u+B.y*v,p.z+A.z*u+B.z*v,paint?paint(col,t,u,v):col,ao];
   });
 }
 function orb(o,pal,x,y,z,rx,ry,rz,mode=0,n=12,r=16,yaw=0,tilt=0){
   const ca=cos(yaw),sa=sin(yaw),cb=cos(tilt),sb=sin(tilt);
   rings(o,mode,count(n,5),count(r,7),t=>{
     const h=max(.0001,sin(t*PI)),dy=-ry*cos(t*PI),col=color(pal,t);
     return (a,b)=>{
       const dx=rx*h*b,dz=rz*h*a,xx=dx*cb-dy*sb;
       return [x+xx*ca+dz*sa,y+dy*cb+dx*sb,z+dz*ca-xx*sa,col];
     }
   });
 }
 // 环的参数为高度、半宽、前后两个端点；胸线与腰线分别建模。
 function loft(o,pal,path,n=29,r=32,paint,down=false){
   rings(o,0,count(n,10),count(r,13),t=>{
     const [y,rx,front,back]=curve(path,t),col=color(pal,t);
     return (a,b)=>{
       const swatch=paint?paint(col,t,a,b,y):col;
       if(!down)return [rx*b,y,mix(back,front,.5+a*.5),swatch];
       const lobe=exp(-(((a-.39)/.432)**2+((y+3.99)/3.7)**2))*(1-ramp(y,-2.36,-.87));
       const contour=1+.042*lobe;
       return [rx*b*contour,y-.31*lobe,mix(back,front,.5+a*.5)*contour,shade(swatch,0xffdda8,.69*lobe)];
     };
   });
 }
 function finish(){
   const geos=new Set();
   for(const [o,b] of bins){
     const geo=new T.BufferGeometry();
     for(const [k,data,size] of [['position',b.p,3],['pigment',b.c,3],['feather',b.f,4]])geo.setAttribute(k,new T.Float32BufferAttribute(data,size));
     geo.setIndex(b.i);geo.computeVertexNormals();geo.computeBoundingBox();
     const mesh=new T.Mesh(geo,mat);mesh.userData.part=o.userData.part;mesh.name=o.name+'·羽面';
     o.add(mesh);geos.add(geo);
   }
   bins.clear();
   return ()=>{for(const geo of geos)geo.dispose();mat.dispose()};
 }
 return {group,mat,beam,orb,loft,finish};
}
function build(K,stage,opt={}){
 if(!['baby','adult','ascend'].includes(stage))throw Error('未知报晓鸡形态');
 const baby=stage==='baby',high=stage==='ascend',lite=!!opt.compact;
 const touch=!!(opt.touch??scope.LingMotion?.mobile),T=K.THREE;
 const unit=baby?.0196:high?.0186:.0181;
 const {group,mat,beam,orb,loft,finish}=forge(T,lite,touch,unit);
 const primary=baby?1:high?3:2,yaw=baby?-.873:high?-1.121:-1.113;
 const g=group(null,'报晓鸡'),body=group(g,'躯干'),rig=group(body,'站位',0,0,baby?2.8:9.1);
 g.rotation.y=yaw;
 const mid=baby?26:39;
 const ribs=group(rig,'胸骨',0,mid,0),trunk=group(ribs,'羽躯',0,-mid,0);
 const belly=baby?[[10,.1,.6,.4],[12,7,10,-8],[16,12,16,-14],[23,14,19,-18],[29,14,19,-20],
   [34,12,18,-16],[39,9,16,-8],[42,4,14,4],[43,.1,10,9.9]]:
   [[17,.1,1,.9],[18,6,9,-7],[22,12,16,-15],[29,16,21,-21],[35,18,24,-24],[41,19,25,-25],
    [46,18,24,-24],[51,15.7,22,-18],[56,12,21,-10],[61,9,21,0],[64,6,19,6],[66,.1,14,13.9]];
 loft(trunk,baby?[0x93492b,0xcd8743,0xffdb8b,0xffedb5,0xf5bd4b]:BODY,belly,32,40,
   (c,t,a,b,y)=>baby?shade(c,0xfff1cc,.66*ramp(a,.2,1)):shade(c,0x23162a,.44*(1-ramp(a,-.2,.6))*(1-ramp(y,39,61))));
 // 交错的胸前短覆羽：沿弧面逐层变宽，低档只保留轮廓层。
 for(let j=0;j<(baby?3:5);j++){
   if(lite&&j%2&&!baby)continue;
   const h=baby?18.56+4.96*j:23.6+5.5*j,r=baby?[16.34,19.1,19.2][j]:[15.2,21.5,24.7,25.9,25.18][j];
   const smax=lite?2:baby?6:4;
   for(let i=-smax;i<=smax;i++){
     const a=(i+(j%2?.32:-.14))*(lite?.54:baby?.194:.3),x=sin(a)*r*.77,z=r*cos(a);
     const w=(baby?2.54:4.09)*(lite?1.67:1);
     const fwd=ramp(z,8,24),fall=sin(i*4.37+j*3.35),bow=1.27*cos(i*3.51+j*1.938),tip=.68+.51*fall;
     const p=baby?[0xe6b963,0xffd898,0xffe8be,0xffedc9]:[0x0c0d19,0x191733,
       shade(0x10142b,0x177487,(j*.245+.113*fall)*fwd),shade(0x222033,0x27958c,(.13+j*.16+.17*fall)*fwd)];
     beam(trunk,p,[[x*.8,h+6,z*.79,w*.45,1.1],[x,h+2.6,z,w,1.51],
       [x*(baby?1.018:1.043)+bow*.49,h-.2,z+(baby?.21:.44),w*.85,baby?.79:1.3],[x*1.014+bow*1.3,h-w*((baby?1.4:.98)+.49*tip),z-(baby?1.82:1.42)-bow*.39,.02,.02]],
       [sin(a),0,cos(a)],1,7,7);
   }
 }
 const neckY=baby?33:high?51:50,neckZ=baby?8.3:10.4;
 const neck=group(trunk,'引颈',0,neckY,neckZ,'head');
 const neckH=baby?11.8:high?31:26.3;
 const faceZ=baby?2.85:5.13;
 const head=group(neck,'鸡首',0,neckH,faceZ,'head');
 const skull=group(head,'顾盼',0,0,0,'head');
 if(baby)skull.scale.set(1.41,1.335,1.46);else if(!high)skull.scale.setScalar(1.017);
 const mantle=baby?[0xb95d1c,0xffbc38,0xffe599,0xffe9ac]:[0x6d2119,0xc45c1f,0xffb644,0xffda8c,0xffeac3];
 loft(neck,mantle,[[-10,.01,2.1,2],[-8,baby?10:14,10,-15],[-3,baby?10:14.6,12.88,-14.5],
  [2,baby?9.8:13.6,13,-12],[neckH*.36,10.5,12.4,-9],[neckH*.68,8.52,11.1,-5.7],
  [neckH*.91,7,10.1,-3],[neckH+1,.04,4,3.98]],24,28);
 // 颈羽不悬空：由喉根沿胸廓放射至肩，前白后朱，中间压一层琥珀色。
 for(let layer=0;layer<(baby?1:3);layer++){
   if(lite&&layer===1)continue;
   const N=lite?11:23;
   for(let i=0;i<N;i++){
     const a=tau*(i+.22+layer*.47)/N,s=sin(a),c=cos(a),warm=(1-c)*.5;
     const len=baby?13.29:high?34.4-layer*6.3:29.3-layer*4.81;
     const from=baby?9.8:neckH-4.1+layer*1.55;
     const end=from-len+3.45*sin(i*4.616+layer)+2.3*warm;
     const radial=(baby?12.96:18.33)-1.43*layer+(baby?.7:1.55)*warm;
     const W=(baby?2.35:2.89)*(lite?1.67:1)*(1+.101*sin(i*3.732));
     const tone=clamp(.08+.77*warm+.14*sin(i*6.1+layer)+.20*cos(i*3.5));
     const pal=baby?[0xd58922,0xffc951,0xffebb2,0xfff3ca]:
       [0x71201d,shade(0xb86726,0xb51d16,tone),shade(0xf6b851,0xd64410,tone),shade(0xffedc4,0xe56c15,tone),shade(0xffdf9c,0xd83c0c,tone)];
     const bend=sin(i*2.08+layer*.52),endZ=radial*c*(c>0?.9:1.04)-warm*(high?5:3)-layer*.6;
     const drift=sin(a)*1.83+1.57*bend;
     beam(neck,pal,[[5.7*s,from,faceZ+5.6*c,W*.38,.7],[8.65*s,mix(from,end,.27),3.7+8.66*c,W*.75,1.38],
       [s*(radial*.77),mix(from,end,.65),mix(3.2+9.3*c,endZ,.58),W,1.44],
       [s*radial*.94+drift*.36,mix(from,end,.811),mix(3.2+9.3*c,endZ,.844)+bend*.86,W*.65,1.05],
       [s*radial+drift,end+(c<0?2.6:0),endZ-3.1*bend-1.6,.02,.02]],[s,0,c],1,10,8);
   }
 }
 // 外层披肩细翎延伸出主体轮廓，色彩从腹侧乳白过渡到后颈赤霞。
 if(!lite)for(const s of sides)for(let i=0;i<(baby?5:12);i++){
   const a=(i+.41)/(baby?5:12),bend=sin(i*4.17),x=sin(a*PI),z=cos(a*PI);
   const p=baby?[0xc48b31,0xffca63,0xfff1d2]:a<.44?[0xd38c46,0xfbc45d,0xfff3d9]:a<.67?GINGER:[0x952423,0xef4217,0xff8430];
   const start=baby?8.2:neckH-9.76, end=baby?-6.5:-6.71+6.6*bend+4.41*a;
   const rz=(baby?14.27:17.63)*z-(high?5.83:3.1)*a,rx=(baby?12.68:17.57)*x;
   const w=baby?.42:.96;
   beam(neck,p,[[s*6*x,start,4.0+7*z,w,.52],[s*rx*.84,mix(start,end,.55),.87*rz,w*1.24,.47],
    [s*rx*.97,mix(start,end,.85),rz,w*.59,.25],[s*(rx+1.27*bend),end,rz-.93,w*.29,.14],
    [s*(rx+.42*bend),end+2.01*bend,rz-(a>.48?5.52:2.11),.014,.014]],[s*x,0,z],1,13,6);
 }
 // 面颊向后收成一簇，额线向喙根收尖。幼雏的额顶更圆，乳白绒毛包住眼下。
 const face=baby?[[-9,.04,.1,-.1],[-8,5.41,6.1,-5.9],[-5.31,9.92,9.24,-8.97],[-1.88,9.57,9.11,-9.6],
   [2,9.2,8.94,-9.56],[6,7.5,7.1,-7.95],[8.5,4.1,4.35,-4.73],[9.6,.01,.1,-.01]]:
   [[-9,.1,.05,-.05],[-7.6,5.1,5.73,-5.9],[-4.5,7.2,7.91,-8.4],[-1.42,8,9.38,-9.23],
    [2.4,7.8,9.75,-9.3],[5.3,6.6,8.36,-7.81],[7.3,4.32,5.13,-5.33],[8.9,.05,.1,-.02]];
 loft(skull,baby?[0xdf8227,0xffdf93,0xffe1ad,0xd98228,0xffc054,0xffdc7c]:
    [0xc65f19,0xffc984,0xeab577,0xc4672b,0x922420,0xc54816,0xec7a16],face,30,38,
    (c,t,a,b,y)=>shade(c,baby?0xffeac3:0x752226, (baby?.83:.51)*ramp(a,0,.85)*ramp(y,-5,-1)*(1-ramp(y,2.4,5.5))),baby);
 const eyes=[];
 for(const s of sides){
   const f=group(skull,'面侧',0,0,0,'head');f.scale.x=s;
   const ex=baby?6.62:6.29,ey=baby?.71:1.02,ez=baby?5.84:5.53,L=baby?2.614:high?1.67:1.868;
   const eye=group(f,'琥珀眼',ex,ey,ez,'head');eye.rotation.y=baby?-.753:-.635;
   eyes.push(eye);
   orb(eye,0x4a1515,0,0,0,L*.37,L*1.092,L*1.12,5,14,22);
   orb(eye,[0xffdf73,0xe8891c,0x8c3410,0x240d14],L*.103,0,.02,L*.379,L*.99,L,5,16,24);
   orb(eye,[0x461e10,0x1a1014,0x13121d],L*.242,.082*L,.094*L,L*.326,L*(baby?.806:.648),L*(baby?.787:.627),5,16,21);
   orb(eye,0xfff9ed,L*.496,L*.381,L*.34,.122*L,.174*L,.18*L,6,9,10);
   if(!lite)orb(eye,0xffd896,L*.451,-.23*L,-.353*L,.069*L,.088*L,.107*L,6,6,8);
   // 上眼线从喙根渐隐，沿琥珀虹膜的弧线抬起；幼雏不压眉。
   const rim=(Y,Z,R)=>[.139*L,Y*L,Z*L,R*L,R*L*.87];
   beam(eye,baby?[0x825026,0x4c2318,0x64220f,0xa96a29]:[0x51201c,0x2d0d19,0x451023,0x862417],
    [rim(-.28,1.22,.025),rim(.38,1.03,.095),rim(.942,.54,.144),rim(1.102,-.127,.16),
      rim(.91,-.73,.19),rim(.61,-1.27,.118),rim(.56,-1.65,.02)],[1,0,0],0,18,8);
   beam(eye,baby?[0xbb7224,0xffcb71,0xffefb4]:[0x8f4c20,0xffd996,0xd97427],
    [rim(-.35,1.14,.02),rim(-1.03,.65,.107),rim(-1.17,-.12,.119),rim(-.83,-.93,.11),rim(-.32,-1.22,.018)],[1,0,0],0,13,7);
   if(!baby)beam(f,[0x8c3520,0x661527,0xae2c11,0xfe9b2c],
      [[2.66,2.38,9.44,.15,.23],[5.49,2.78,7.36,.68,.59],[7.42,3.54,4.22,.94,.71],
        [7.56,3.93,.72,.69,.61],[6.79,4.8,-3.85,.022,.02]],[1,.52,.62],1,14,8);
   // 额边细羽从眼眶往后梳。雏鸟不刻意画横眉，白颊托住眼底，但不挡眼。
   for(let j=0;j<(lite?5:12);j++){
     const a=j/(lite?4:11),bend=sin(j*3.86);
     const z=baby?7.11-6.93*a:5.98-4.74*a,y=baby?-2.48+1.89*a:-1.15+1.52*a;
     const x=baby?6.01+3.34*a:5.67+1.96*a;
     const len=baby?4.86+1.96*a+1.09*bend:6.11+5.82*a+1.73*bend;
     const drop=baby?3.53+.73*cos(j*2.39)-1.42*a:7.42+1.67*sin(2.21*j)-1.97*a;
     const W=(lite?1.43:.86)*(baby?.79:1.26);
     const p=baby?[0xec9e3f,0xffdf98,0xfff0cc,0xffedc8]:[0xbe753b,0xfbd68e,0xfff3d9,0xffdb9c];
     beam(f,p,[[x*.87,y,z-.43,W*.21,.48],[x+.43,y-.233*drop,z-.12*len,W*.9,.68],
       [x+(baby?1.15:1.61)*(1.37-.57*a),y-.47*drop,z-.35*len,W,.84],
       [x+(baby?1.52:1.79)*(1.36-.61*a),y-.73*drop,z-.68*len,W*.56,.46],
       [x+(baby?1.68-.46*a:2.06)+.46*bend,y-drop,z-len,.011,.018]],[1,.21,.08],1,10,7);
   }
   if(!lite&&baby)for(let j=0;j<16;j++){
     const a=j/15,tip=cos(3.24*j),y=-2.24-3.31*a,z=4.59-.71*a;
     beam(f,[0xe48b31,0xffcc66,0xffe6b6,0xffefcf],
       [[7.31,y+.67,z+.04,.29,.21],[8.97,y+.17,z-.71,.74,.46],[9.9-.81*a,y-.22,z-2.78,.71,.37],
        [10.26-.53*a+.36*tip,y-1.06,z-4.32,.37,.31],[10.61-.48*a+.47*tip,y-1.93+.49*tip,z-5.17-1.37*tip,.014,.017]],[1,.1,.13],1,8,6);
   }
   if(!lite&&baby)for(let j=0;j<13;j++){
     const a=j/12,dy=1.27*sin(j*4.57),z=5.49-9.61*a,x=5.88+1.86*sin(a*PI);
     const H=3.69+1.78*a+.34*dy;
     beam(f,[0xd28929,0xffc954,0xffe6aa],
       [[x*.77,H+1.72,z+.1,.44,.28],[x-.84,H+.48,z-1.27,.83,.44],
        [x+.27,H-.49,z-1.97,.59,.31],[x+1.26,H-1.71+dy,z-2.99-1.57*a,.012,.011]],[1,.33,.13],1,7,5);
   }
   if(!lite&&!baby)for(let j=0;j<7;j++){
     const a=j/6,dy=.63*sin(j*4.57),z=5.64-5.34*a,x=5.58+a*2.27;
     const H=3.51+a*.73;
     const p=[0x83192a,0xb53317,0xe4491c];
     beam(f,p,[[x*.8,H+.13,z,.43,.16],[x,H,z-1.61,.62,.49],[x+.38,H-.71+dy,z-3.63,.43,.21],
        [x+.59,H-1.54+dy,z-6.84-3.24*a,.011,.011]],[1,.3,.28],1,8,6);
   }
   // 由眼下转入白颊，再顺颈侧下垂，不做贴在脸上的平行翼片。
   for(let j=0;j<(lite?5:9);j++){
     const a=j/(lite?4:8),h=baby?.511:1.094,base=baby?8.98:7.19;
     const col=baby?[0xe29d3f,0xffdb81,0xffe6a2,0xfff0cc]:
       a<.37?[0x782131,0xc13821,0xdc471a,0xff9a27]:a<.91?PEARL:GINGER;
     const y=(baby?1.56:3.37)-a*(baby?5.89:6.97),z=(baby?3.44:3.18)-.45*a;
     const len=mix(14.86,5.97,a)+sin(j*3.54),down=mix(2.83,11.31,a)+1.4*sin(j*4.62);
     const W=(lite?2.21:1.64)*(baby?.66:1);
     beam(f,col,[[base*.81,y,z,W*.63,.68],[base,y-.7,z-1.42,W,.96],
       [base+(baby?.26:.59),y-.26*down*h,z-.48*len*h,W,.94],[base+(baby?.38:1.1),y-.81*down*h,z-.79*len*h,.63*W,.75],
       [base+(baby?.87:.69),y-h*down,z-h*len,.022,.02]],[1,.1,.036],1,10,8);
   }
 }
 const mouth=group(skull,'喙尖',0,-.8,baby?13.7:16.55,'head');
 const beak=group(skull,'喙根',0,-.91,7.54,'head');
 if(baby)beak.scale.set(.84,.839,.74);else beak.scale.set(.92,.923,1.071);
 const jaw=group(beak,'下喙',0,0,0,'head'),open=group(jaw,'引吭',0,0,0,'head');
 beam(beak,[0x713226,0xbd6125,0xf6a621,0xffde74,0xfff2c3],
   [[0,.81,-1.73,.27,.25],[0,1.11,.61,4.08,1.79],[0,1.36,3.38,2.96,1.66],
     [0,1.01,6.49,1.81,1.18],[0,.62,8.2,.89,.53],[0,.03,9.43,.01,.01]],[0,1,0],4,17,14);
 beam(open,[0x611c21,0xaf4922,0xf4991f,0xffdc67],[[0,-.61,-1,2.84,.81],[0,-1.1,.89,3.91,1.15],
   [0,-1.15,3.22,2.84,1.29],[0,-.72,6.66,1.32,.56],[0,-.55,8.26,.05,.03]],[0,1,0],4,13,12);
 beam(open,[0x351326,0x87222b,0xed6146],[[0,0,-.33,2.94,.43],[0,-.08,1.57,3.26,.48],
    [0,-.32,5.23,1.63,.32],[0,-.65,7.51,.02,.02]],[0,1,0],5,11,10);
 for(const s of sides)orb(beak,0x612718,s*2.61,2.11,3.65,.37,.352,.915,5,6,8,-s*.364);
 const pendants=group(skull,'垂髯',0,-2.16,8.14,'head');
 if(baby)pendants.scale.setScalar(.12);
 for(const s of sides){
    beam(pendants,[0x611227,0x92182a,0xd41921,0xef3621,0xa30e27],
      [[s*.91,1,-1,.91,.8],[s*1.25,-2.36,.69,1.22,1.35],[s*1.88,-5.74,2.13,1.82,1.97],
        [s*2.3,-8.04,2.68,2.45,2.42],[s*2.21,-10.13,2.52,1.73,1.88],[s*2.17,-10.94,2.61,.02,.02]],[0,0,1],0,19,12);
 }
 const crest=group(skull,'冠根',0,baby?6.92:5.51,0,'head'),fan=group(crest,'晓冠',0,0,0,'head');
 const combScale=baby?.834:high?1.071:.836;fan.scale.setScalar(combScale);
 orb(fan,[0x78172c,0xcc241b,0xf7421c],0,1.17,-.25,1.38,1.96,9.78,0,12,17);
 const spikes=[[9.44,7.18,7.75,2.01],[6.26,12.69,2.07,3.16],[2.93,15.77,-4.55,4.27],
   [-.59,22.07,-8.71,5.08],[-3.73,13.43,-17.2,5.26],[-6.58,6.88,-20.97,4.71],[-8.26,.84,-20.46,3.17]];
 spikes.slice(0,baby?5:high?7:6).forEach(([z,h,d,r],j)=>{
   if(baby){
    orb(fan,VERMILION,0,2.44+h*.149,z-.42,1.91,h*.342,3.08,0,14,14);
   }else{
    const pal=high?[0xffb130,0xf65112,0xdb2116,0xb41526,0x701626]:[0xc92719,0xd71918,0xcb1420,0x91132c];
    beam(fan,pal,[[0,-.67,z,1.43,1.22],[0,h*.22+.26,mix(z,d,.28),r*.77,1.73],
       [0,h*.61+.35,mix(z,d,.71),r*.78,1.46],[0,h*.82,mix(z,d,.877),r*.40,.74],
       [0,h,d,.02,.02]],[1,0,0],3,14,13);
   }
 });
 const top=group(crest,'冠顶',0,baby?9:18,0,'head');
 // 肩背的蓑羽沿两侧压住翼根，腰间短翎盖住镰羽最宽的起点。
 for(const s of sides){
   const amount=lite?5:12;
   for(let j=0;j<amount;j++){
     const a=j/(amount-1),x=sin(a*1.72),z=cos(a*1.66),wave=sin(j*3.89);
     const midX=x*(baby?12:16.61),midZ=-(baby?18.5:22.64)*z;
     const h=baby?31:47,drop=baby?6.91:11.42;
     const ink=baby?[0xde973e,0xffc757,0xffe6a3,0xffefbf]:a<.58?
       [0xa53d27,0xd36417,0xffab2b,0xffdf8d]:[0x8c1d24,0xbe3015,0xed6019,0xffb137];
     beam(trunk,ink,[[s*midX*.51,h+drop*.73,midZ*.14,1.37,1],
       [s*midX*.87,h+drop*.3,midZ*.63,2.77,1.74],
       [s*midX*1.09,h+drop*.21,midZ*.98,3.54,1.31],
       [s*midX*1.19,h+drop*.14,midZ-4.2,2.02,.92],
       [s*midX*1.24,h+2.82*wave-(baby?3:1.6),midZ-(baby?6.4:10.22)+2.77*wave,.012,.014]],
       [s*x,.71,-z],1,12,8);
   }
 }
 // 每翼分前臂、飞羽两节，三层不同长宽的覆羽包住收翼轮廓。
 const wings=[],tips=[];
 for(const s of sides){
   const wing=group(trunk,'翼肩',s*(baby?11:14.5),baby?31:47,baby?6.86:8.8,'wing');
   wing.userData.s=s;wings.push(wing);
   const mantle=group(wing,'覆羽',0,0,0,'wing');
   const ws=baby?.624:high?1:.951;
   mantle.scale.set(s*ws,ws,ws);
   mantle.rotation.x=baby?-.308:-.46;
   const tip=group(mantle,'翼尖',4.31,-4,-14.5,'wing');tips.push(tip);
   beam(mantle,[0x681b26,0xdb4a17,0x263552,0x212542,0x451330],
     [[0,-.8,5.3,.51,.5],[2.2,-.82,-2,8.35,5.01],[3.1,-3.96,-11,10.64,5.14],
      [3.9,-6.14,-21,8.48,3.48],[1.7,-9,-30,4.32,1.66],[.3,-10.65,-36,.02,.02]],[1,0,0],0,18,16);
   // 肩前的小覆羽顺着肩关节收拢，飞行时整片翼缘不会和身体分家。
   for(let i=0;i<(lite?4:9);i++){
     const a=i/(lite?3:8),y=6.26-12.31*a,z=4.53-3.25*a,x=3.74+3.01*sin(a*PI);
     const w=lite?3.12:1.93;
     const c=[0x75231d,0xbd3718,0xf77226,0xfdc560];
     beam(mantle,c,[[.23,y*.78,z-.89,w*.49,.67],[x*.69,y*.93,z-.17,w*.82,1.43],
       [x,y-.49,z-2.47,w,1.32],[x+.93,y-1.77,z-5.89,w*.74,.91],
       [x+.61,y-2.28+.57*cos(4.29*i),z-8.98,.02,.02]],[1,.1,.4],1,11,8);
   }
   const N=lite?5:8;
   for(let j=0;j<N;j++){
     const a=j/(N-1),h=8.91-14.2*a,slip=1.31*sin(a*PI);
     const z=-18.82-6.24*a-2.15*sin(a*tau*2.39);
     const p=j%3===0?[0x13182d,0x22214b,0x393259,0xab381d,0xf5a333]:
      [0x1b1933,0x102c45,0x442235,0xb64210,0xee7711];
     const w=lite?3.96:2.99;
     beam(tip,p,[[-1,h*.61,6.43,w*.65,1.4],[2.65,h*.82,1.3,w,1.66],
        [3.16+slip,h*.82-2.11,-8.7,w,1.22],[2.83,h-1.4,z*.81,w*.74,.93],
        [1.32,h-2.74,z,.01,.01]],[1,0,0],1,13,9);
   }
   // 沿翼长排布的金边次级飞羽、橘红中覆羽、肩上的小覆羽。
   for(let row=0;row<3;row++){
     if(lite&&row===1)continue;
     const n=lite?6:row===2?8:10;
     for(let j=0;j<n;j++){
       const f=j/(n-1),curve=sin(PI*f),wave=cos(j*3.872+row);
       const y=2.69+5.23*f+1.43*curve+.65*row;
       const z=4.16-(row===0?19.98:row===1?16.96:12.41)*f;
       const width=(lite?3.39:2.14)-.193*row;
       const end=[-10.86,-4.31,-.11][row]+8.34*f-4.19*curve+.862*wave;
       const aft=z-[10.92,8.27,5.84][row]-5.28*f-1.071*wave;
       const x=7.99+3.06*curve+.97*row-1.17*f+.41*wave;
       const p=row===0?[0x0b152a,0x1e2d4d,0x224466,0x283b53,0x4d4a57,0xeab053]:
         row===1?[0x7d1b14,0xc4390e,0xe24519,0xf79134,0xffcf53]:
         [0x852122,0xbc231a,0xdb3214,0xf14617,0xfdb746];
       const ink=row!==0&&wave>.53?[0x6f1420,0x9e1913,0xe53313,0xef690b,0xffc845]:p;
       beam(mantle,ink,[[1.27,y*.79,z-1.04,width*.51,.69],
         [x*.79,y,mix(z,aft,.17),width*.71,1.29],
         [x,mix(y,end,.42),mix(z,aft,.31),width,1.55],
         [x*1.022,mix(y,end,.78),mix(z,aft,.66),width*.89,1.01],
         [x*1.027,mix(y,end,.948),mix(z,aft,.87),width*.55,.66],
         [x*1.01,end,aft,.027,.023]],[1,0,0],1,11,8,(col,t,u)=>{
           const tip=ramp(t,.765,.951),trim=ramp(abs(u),.69,.99)*ramp(t,.35,.74);
           return shade(col,row===0?0xffbe5b:0xffb43a,clamp(.827*tip+.282*trim));
         });
     }
   }
 }
 const hand=group(trunk,'持物点',baby?11:17,baby?26:39,baby?9:13,'wing');
 const tail=group(trunk,'尾根',0,baby?27:44,baby?-13:-16.5,'tail');
 const quills=[];
 // 幼崽一钩、成年双镰、化形三重晓云；曲线前段离开腰背，末端向内卷，避免像扇尾、凤尾。
 const profiles=[
   [[0,-4,5,3.1,2.1],[0,6,-.6,4.8,1.63],[0,23,-6,5.9,1.43],[0,37,-16,6.71,1.27],
    [0,45,-29,6.98,1.16],[0,45.3,-41,6.84,1.18],[0,39.7,-49.1,5.29,1.08],
    [0,31,-53,3.71,.884],[0,24.3,-53,1.69,.526],[0,20.36,-50,.025,.02]],
   [[0,-3,3,2.8,1.86],[1,6,-3.5,4.12,1.72],[2,16,-11,5.19,1.45],[3,23.5,-21.5,5.74,1.32],
    [4,26.24,-32,6,1.27],[5,24.56,-40.41,5.81,1.2],[6.5,19,-46.25,4.62,1.03],
    [7.03,12,-48.3,3.14,.91],[7.68,6.1,-47.53,1.72,.64],[7.98,1.73,-44.5,.01,.01]],
   [[0,-3,.3,1.74,1.39],[1.7,1,-7,4.26,1.81],[3.4,6,-15,4.92,1.56],[5,9.21,-23.5,5.35,1.33],
    [6.8,9.5,-31,5.59,1.18],[7.91,7,-37.4,5.37,1.17],[9.2,2,-41.66,4.36,1.09],
    [10,-4.53,-42.9,2.96,.79],[10.61,-10,-41.44,1.62,.52],[11.25,-13.1,-37.73,.02,.02]]
 ];
 function sickle(n,s=0){
   const o=group(tail,'第'+(n+1)+'层镰羽',s*(1+n*1.62),0,0,'tail');
   const depth=baby?.408:high?1.075:.927,height=baby?.436:high?1.047:.846;
   const path=profiles[n].map(([x,y,z,rad,w],j)=>{
     const f=j/(profiles[n].length-1);
     return [s*x*.67+sin(f*PI)*.71,(y+(n===2?-2.15*f:n===1?3.54*f:3.71*f))*height,z*depth*(s<0?(high?1.173:1.073):n===2?.884:1.088),rad*(baby?.837:high?1.019:1.004),w*(baby?.72:.931)];
   });
   beam(o,REGAL,path,[1,0,0],2,44,20,(col,t,u,v)=>{
     const blue=shade(0x168795,0x26acc0,ramp(t,.31,.6));
     const aqua=ramp(t,.23,.49)*(1-ramp(t,.53,.73))*ramp(-u,-.12,.73);
     col=shade(col,blue,.72*aqua);
     col=shade(col,0x281848,.63*ramp(u,-.04,.56)*(1-ramp(t,.58,.82)));
     return shade(col,0xe58017,.6*ramp(t,.52,.76)*ramp(-u,-.16,.83));
   });
   o.userData.tier=n+1;quills.push({o,n,s});
 }
 for(let n=0;n<primary;n++)sickle(n,n===0?0:n===1?-1:1);
 for(const side of sides){
   const saddle=group(tail,'腰羽',0,0,0,'tail');saddle.scale.x=side;
   if(baby)saddle.scale.multiplyScalar(.46);
   saddle.rotation.x=-.33;
   const N=lite?4:8;
   for(let j=0;j<N;j++){
     const f=j/(N-1),x=1.31+10*f,h=17-13*f+2.1*sin(j*2.5),d=18+11*f+4.74*cos(3.37*j);
     const pal=j%5===0?[0x69232a,0xd74e16,0xffb345,0xffd778]:
       j%2===0?[0x171627,0x321732,0xa31f2b,0xef581f]:CHALCEDONY;
     beam(saddle,pal,[[x*.68,-3,12,2,1.61],[x,1.24,2.45,3.72,1.47],[x*1.08,h*.66,-5.7,3.43,1.34],
       [x*1.19,h*.65-2,-d*.6,2.41,1.19],[x*1.23,h*.3-3.7,-d*.76,1.67,.97],
       [x*1.1,-9.71-2.67*f,-d*.82,1.12,.73],[x*.97,-13.7-2.42*f+1.79*sin(j*3.81),-d*.67,.03,.02]],[1,0,0],1,25,8);
   }
 }
 // 以足底为目标解出胫节及跗跖角度，站立脚不继承胸骨的上下摆动。
 const legs=[],stride=baby?10.3:15.8;
 const legH=baby?19.9:30.3,upper=baby?9.87:14.92,lower=baby?12.62:17.89;
 for(const s of sides){
   const hip=group(rig,'腿根',s*(baby?6.6:10.21),legH,-1.7);
   const shin=group(hip,'跗跖',0,-upper,0),paw=group(shin,'足心',0,-lower,0);
   const sz=baby?.826:1.083,plume=group(hip,'腿羽');plume.scale.set(sz,upper/16.48,sz);
   const pal=baby?[0xba722a,0xffd86e,0xffe6a8,0xd49533]:[0x1c1729,0x243b52,0x20182f,0x142235];
   beam(plume,pal,[[0,6,0,3.9,5.6],[0,1.3,0,8.27,8.48],[0,-5,0,7.73,7.04],
      [0,-11,0,5.75,5.95],[0,-15.7,0,2.1,2.38],[0,-16.73,.4,.03,.03]],[0,0,1],0,14,13);
   if(!lite)for(let k=0;k<8;k++){
     const a=k*tau/8,x=sin(a),z=cos(a);
     beam(plume,pal,[[5*x,-2,4.4*z,3.1,1.8],[7.54*x,-6,6*z,3.24,1.66],[6.21*x,-11.72,5.47*z,2.26,1.1],
       [4.69*x,-16.37+1.74*sin(3.71*k),4.71*z,.02,.02]],[x,0,z],1,7,6);
   }
   const shank=group(shin,'金鳞');shank.scale.set(sz,lower/17.61,sz);
   beam(shank,[0x6b3223,0xc2691a,0xd78a24,0xab5010,0xd27d1c],
      [[0,2.4,0,1,1],[0,.8,.2,2.39,2.33],[0,-4,.04,1.93,2.05],
       [0,-12,0,1.57,1.65],[0,-16.51,-.08,1.71,1.79],[0,-17.5,0,1.3,1.41]],[0,0,1],4,13,11);
   const turns=lite?4:8;
   for(let j=0;j<turns;j++){
     const a=j/(turns-1);
     orb(shank,[0x743111,0xce7721,0xffbb44],0,-1.69-13.6*a,.49,2.1-.36*a,lite?1.89:1.052,1.89-.24*a,4,5,9);
   }
   const foot=group(paw,'四趾');foot.scale.set(1.117*sz,sz,sz*1.132);
   orb(foot,[0x944317,0xf3b332,0xe6892e],0,.45,.72,2.46,1.26,3.23,4,8,10);
   for(const j of [-1,0,1,2]){
     const x=j===2?-s*2.4:j*6.14,z=j===2?-5.2:j===0?9.78:7.15;
     beam(foot,[0xab4c11,0xf2a226,0xc76c13,0xe99526],[[0,.44,.28,1.16,1.14],
       [x*.32,.45,z*.31,1.21,1.15],[x*.58,.07,z*.64,1.07,.89],
       [x*.83,.14,z*.86,.86,.75],[x,.18,z,.54,.56]],[0,1,0],4,9,8);
     beam(foot,CLAW,[[x*.86,.12,z*.86,.73,.68],[x,.24,z,.77,.71],
       [x*1.13,.05,z*1.11,.48,.46],[x*1.25,-.68,z*1.216,.025,.025]],[0,1,0],4,7,7);
   }
   legs.push({hip,shin,paw,s,phase:s>0?0:.5,rest:1.1+s*(baby?-5.25:-8.81),ground:.98*sz});
 }
 const release=finish();
 const easeTo=(a,b,k,d)=>a+(b-a)*(1-exp(-k*d));
 let t=0,steps=.11,distance=0,walk=0,chant=0,look=0,plumes=0,cmd=null,released=false;
 function bookMotion(k){
   if(k==='idle'){cmd=null;return true}
   if(!['walk','look','signature'].includes(k))return false;
   cmd={k,t:0,len:k==='walk'?3:k==='look'?2.54:2.86};return true;
 }
 function update(_,dt=.016,state={}){
   dt=clamp(dt,0,.08);t+=dt*(state.sleep?.34:1);
   let k='',a=0,q=0;
   if(cmd){cmd.t+=dt;k=cmd.k;q=cmd.t;a=ramp(q,0,.37)*(1-ramp(q,cmd.len-.49,cmd.len));if(q>=cmd.len)cmd=null}
   const battle=state.act==='cast'||state.act==='lunge'||state.act==='cheer';
   const sing=k==='signature'?a:battle?.72:0;
   walk=easeTo(walk,state.sleep?0:k==='walk'?a:clamp((state.walkSpeed||0)*1.31),12,dt);
   chant=easeTo(chant,sing,10.2,dt);plumes=easeTo(plumes,chant,5.6,dt);
   look=easeTo(look,k==='look'?a:state.looking?.41:0,9,dt);
   const shift=walk*stride*1.63*dt;steps+=shift/stride;distance+=unit*shift;
   const f=tau*steps,breath=sin(t*2.7),peep=baby?sin(t*9.17):sin(t*6.37);
   const nod=k==='signature'?sin(PI*ramp(q,0,.41)):0;
   const voice=chant*(.812+.151*peep+.046*sin(17*t));
   ribs.rotation.set(-.052*chant+.043*nod+.019*walk*sin(f*2),0,.053*walk*cos(f));
   ribs.position.y=unit*(mid+breath*.31+walk*.84*sin(f*2)+.47*chant);
   neck.rotation.set(-.169*chant+.139*nod+.065*walk*sin(f*2)+.014*breath,.049*sin(t*1.71)+.394*look*sin(t*3.1),.023*sin(t*2.72));
   neck.position.y=unit*(neckY+voice*1.71+breath*.34);
   skull.rotation.set((baby?-.191:-.301)-(baby?.168:.244)*chant+.056*walk*sin(f*2+.72)+.094*nod,.077*sin(t*1.9)+.24*look*sin(t*3.37),.064*look*sin(t*4.18));
   fan.rotation.set(-.039*breath+.17*voice,.096*chant*sin(t*5.33),.054*sin(t*2.7)+.117*chant*cos(t*7.37));
   open.rotation.x=clamp((baby?.501:.001)+voice*1.067-jaw.rotation.x,0,.884);
   pendants.rotation.set(.115+.235*chant+.043*voice+.053*walk*sin(f+.314),0,.044*sin(t*3.12)+.066*chant*sin(t*10.51));
   if(state.prototype||k){
     const blink=frac((t+.657)/3.35);
     for(const e of eyes)e.scale.y=state.sleep?.08:blink<.04?max(.08,abs(blink-.02)/.02):1;
   }
   for(let j=0;j<wings.length;j++){
     const wing=wings[j],s=wing.userData.s,wave=chant*(.49+.51*sin(t*7.7)**2);
     wing.rotation.y=-s*(.023*breath+.397*wave+.069*walk);
     wing.rotation.x=.066*sin(t*2.72+.1)+wave*.139;
     tips[j].rotation.set(.093*chant*sin(t*7.71),-.211*wave,.152*wave);
   }
   tail.rotation.z=.092*walk*sin(f-.36)+.047*breath+.077*plumes*sin(t*3.43);
   for(const {o,n,s} of quills){
     o.rotation.x=.021*sin(t*1.96-n*.49)+(.087-.019*n)*plumes+.031*plumes*sin(t*6.53-.47*n);
     o.rotation.y=-s*(.023*sin(t*2.33-.56*n)+.122*plumes);
     o.rotation.z=.038*sin(t*1.79+n*.62)+s*.031*walk*sin(f);
   }
   mat.uniforms.dawn.value=plumes;
   for(const l of legs){
     const h=frac(steps+l.phase),k=ramp(h,.61,1),lift=sin(k*PI)*(baby?5.8:6.62)*walk;
     const test=baby&&l.s<0?(1-walk)*(1-chant)*(.95+.05*breath):0;
     const y=l.ground+lift+test*5.42-legH,z=l.rest+(k+.33-h)*stride*walk+test*6.59;
     const d=clamp(hypot(y,z),.01,upper+lower-.001),turn=atan2(-z,-y);
     l.hip.rotation.x=turn+acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
     l.shin.rotation.x=-acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
     l.paw.rotation.x=-l.hip.rotation.x-l.shin.rotation.x-.032*lift-.273*test;
     l.paw.rotation.y=l.s*(.235-.29*test);l.contact=lift+test*5.2<.19;
   }
 }
 update(0,0);
 const box=K.bounds(g),height=box.max.y-box.min.y;
 const fx={legs,quills,signature:high?'破雾鸣':baby?'试啼':'报晓',
   get distance(){return distance},get walk(){return walk},get phase(){return steps}};
 const B={g,body,head,tail,eyes,wings,jaw,crest,top,mouth,hand,blush:[],lift:0,hover:false,centerY:mid*unit,frameY:height*.478,
   modelHeight:height,forwardYaw:yaw,walkYaw:yaw,headDown:.16,lookK:.54,bouncy:.49,footprint:height*.54,
   update,bookMotion,get bookBusy(){return !!cmd},prototypeFx:fx};
 // 镰羽偏在身后，俯视时也要留出羽尖和脚趾的空间；仅图鉴重定取景，不影响多人站位。
 B.bookView=(aspect,a=0)=>{
   const center=(baby?-2:high?-12.8:-9.03)*unit,facing=yaw+a;
   const angle=abs(sin(facing)),depth=unit*(baby?66:high?110:99);
   const width=depth*(.555+.483*angle);
   const size=max(height*1.043,width/max(.28,aspect));
   return {x:center*sin(facing),y:height*(.783+.02*chant),z:size*1.997+height*.18,
     targetY:height*(.478+.022*chant),targetZ:center*cos(facing)};
 };
 Object.assign(g.userData,{dawnRevision:'cloud-bell-9',zodiac:'dawnRooster',zodiacKind:'dawnrooster',zodiacForm:stage,stage});
 g.userData.dispose=()=>{
   if(released)return;released=true;
   const resources=new Set();
   for(const arm of [B.racket,B.stars])arm?.traverse(o=>{
     if(!o.isMesh)return;
     resources.add(o.geometry);
     for(const m of [].concat(o.material))if(m!==K.outlineMat)resources.add(m);
   });
   for(const r of resources)r.dispose();release();
 };
 return B;
}
const pets=scope.LingPets=scope.LingPets||{};
pets.dawnrooster={name:'报晓鸡',label:'报晓鸡',previewYaw:0,egg:{shell:0xd8ad68,spot:0xa5613e,glow:0xf9cb74},
 stageNotes:{baby:'绒羽映晨光，一弯小尾学着报晓。',adult:'朱冠舒展，双镰羽渐长。',ascend:'三重云镰如晓钟，啼声起，金光逐羽而上。'},build};
})(window);
