/* 樱冠六角 · 以曲面生成鳃羽、背鳍和冠饰。每个关节一批，三个品阶共用一套材质程序。 */
(function () {
  'use strict';
  const LP = window.LingPets = window.LingPets || {};
  const {sin, cos, PI, sqrt, abs, pow, max, min} = Math;
  const tau = PI * 2, clamp = x => min(1, max(0, x));
  const SKIN = 0, PETAL = 1, GOLD = 2, PEARL = 3, EYE = 4, INK = 5, FIN = 6, LIGHT = 7, FACE = 8, MASK = 9;
  const ivory = 0xf3cdc2, snow = 0xffe6da, blush = 0xe58992, rose = 0xae1c40, berry = 0x5b0d27;
  const gilt = [0x804222,0xecc17e,0x974310], pearl = [0xb44f7e,0xffd5e0,0xfff7dc];
  const garnet = [0x55071e,0xc41c38,0xff8989];

  // 只在六角出场时读取眼部色样。多只同场共用图像，每只独立管理自己的显存。
  let pigment=null, pending=null;
  async function prepare(K){
    if(pigment)return;
    if(!pending){
      pending=new K.THREE.ImageLoader().loadAsync('models/axolotl-eye.webp?v=20261213sakura1')
        .then(image=>{pigment=image;}).finally(()=>{pending=null;});
    }
    await pending;
  }
  function cornea(T){
    if(!pigment)throw new Error('樱冠六角尚未加载眼部色样');
    const texture=new T.Texture(pigment);
    texture.flipY=false;
    texture.generateMipmaps=false;
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.needsUpdate=true;
    return texture;
  }
  function porcelain(T, gaze, paint, eyelids, current) {
    const mat = new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,emissive:0xffe6dc,emissiveIntensity:0});
    mat.socketPigment=paint;
    mat.customProgramCacheKey = () => 'sakura-porcelain-v1';
    mat.onBeforeCompile = shader => {
      shader.uniforms.flow={value:current};
      shader.uniforms.socketPigment={value:paint};
      shader.uniforms.eyelids={value:eyelids};
      shader.uniforms.gaze = {value:gaze};
      shader.vertexShader = 'attribute vec3 detail; varying vec3 vDetail; varying vec3 objectP; uniform vec2 flow;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vDetail=detail; objectP=position;
          if(detail.z>9.5){
            float d=length(position);
            float wave=flow.x-6.1*d+position.y*1.7;
            transformed.z+=d*d*flow.y*(.059*sin(wave)+.011*sin(2.31*wave+4.*position.x));
            transformed.y+=d*d*.034*cos(wave);
            vDetail.z=1.;
          }`);
      shader.fragmentShader = `varying vec3 vDetail; varying vec3 objectP;
        uniform vec2 gaze;
        uniform sampler2D socketPigment;
        uniform vec2 eyelids;
        float spot(vec2 p, vec2 c, float r) {
          return 1.-smoothstep(.72*r,r,length(p-c));
        }
        // 虹膜的放射纹、星点和双层窗光随眼球转动。高光固定在角膜。
        float grain(vec2 st) {
          vec3 a=fract(vec3(st.xyx)*.1031);
          a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z)-.5;
        }
        vec3 iris(vec2 xy,vec3 skin){
          float s=sign(xy.x);
          vec2 pos=vec2(177.+(abs(xy.x)-71.25)*4.59,112.-(xy.y-2.)*4.29);
          vec2 v=(pos+.5)/vec2(384.,240.);
          float rim=length((pos-vec2(181.,111.))/vec2(82.,70.));
          float mask=smoothstep(.0,.159,min(v.x,1.-v.x))*smoothstep(.0,.252,min(v.y,1.-v.y));
          vec2 offset=vec2(s,-1.)*gaze*.149*(1.-smoothstep(.36,.969,rim));
          vec3 enamel=texture2D(socketPigment,v-offset).rgb;
          float close=1.-(s>0.?eyelids.y:eyelids.x);
          float u=clamp((abs(xy.x)-44.)/66.,0.,1.);
          float edgeY=-18.+34.*u-9.*sin(u*3.1415926);
          float lidY=edgeY+46.*(1.-close);
          float lid=max(smoothstep(-1.,1.,xy.y-lidY),smoothstep(.836,.973,close));
          float line=exp(-pow(abs(xy.y-lidY)/1.69,2.))*sin(u*3.1415926);
          vec3 pigment=mix(enamel,skin*vec3(.97,.824,.87),lid);
          pigment=mix(pigment,vec3(.183,.042,.078),line*smoothstep(.0,.498,close));
          return mix(skin,pigment,mask);
        }
      `+shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        vec3 N=normal;
        vec3 V=normalize(vViewPosition);
        vec3 L=normalize(vec3(-.66,.79,.51));
        vec3 R=reflect(-V,N);
        float sky=.5+.5*N.y;
        float face=clamp(dot(N,V),0.,1.);
        float edge=pow(1.-face,2.4);
        float key=clamp(dot(N,L)*.54+.5,0.,1.);
        float back=max(0.,dot(N,normalize(vec3(.79,.47,-.56))));
        float sheen=max(0.,dot(N,normalize(L+V)));
        vec3 dye=diffuseColor.rgb;
        float mode=vDetail.z;
        float u=vDetail.x,t=vDetail.y;
        vec3 shade=mix(vec3(.381,.207,.316),vec3(1.027,.952,.939),smoothstep(.0,1.068,key));
        shade+=vec3(.15,.132,.179)*back+.012*sky;
        vec3 c=dye*shade;
        c+=vec3(.14,.083,.087)*pow(1.-sky,3.);
        vec3 rim=mix(vec3(.92,.44,.382),vec3(.824,.68,.85),smoothstep(-.7,.58,N.x));
        c+=rim*edge*(.046+.349*sky+.115*back);
        if(mode<.5){
          c+=vec3(.063,.063,.071)*pow(sheen,23.)+.047*pow(sheen,221.);
          c+=vec3(.12,.062,.044)*pow(back,3.);
        }else if(mode<1.5 || abs(mode-6.)<.5){
          float v=u+.088*sin(5.*t+.9*u);
          float fibre=sin(28.*v+4.*t)+.6*sin(55.*v+8.*t)+.26*sin(93.*v);
          float vein=1.-smoothstep(0.,.068,abs(u));
          float edgeLine=smoothstep(.72,1.,abs(u));
          c+=vec3(1.,.68,.64)*(.021*fibre+.055*vein+.076*edgeLine)*smoothstep(0.,.35,t);
          c+=vec3(.082,.04,.034)*pow(sheen,13.)+.054*pow(sheen,70.);
          c+=vec3(.069,.017,.024)*(1.-face);
          if(mode>5.5) {
            float wave=.5+.5*sin(u*8.+t*22.);
            c=dye*(.426+.406*key+wave*.107);
            c+=vec3(.32,.23,.26)*(.628*edge+.332*pow(sheen,13.));
            c+=vec3(.267,.159,.119)*pow(max(0.,.5+.5*u),6.);
            float flutes=sin(29.*u-4.*sin(18.*t+u)+4.*t);
            c+=vec3(.84,.49,.387)*(.013*flutes+.009*fibre);
            vec2 petal=vec2(fract(t*5.2+.63)-.5,u+.24-.21*sin(15.*t));
            petal.x*=6.18;
            float flowerAngle=atan(petal.y,petal.x)+6.*t;
            float scallop=.368+.122*cos(flowerAngle*5.);
            float silkRose=(1.-smoothstep(.0,.051,length(petal)-scallop))*smoothstep(.25,.57,t);
            silkRose*=.39+.61*smoothstep(.15,.43,length(petal));
            c+=vec3(.82,.61,.41)*spot(petal,vec2(.0),.046)*smoothstep(.25,.57,t);
            c+=vec3(.27,.094,.076)*silkRose;
          }
        }else if(mode<2.5){
          float band=smoothstep(-.1,.19,R.y)-smoothstep(.19,.54,R.y);
          c=dye*(.221+.376*key+.54*band+.244*sin(R.y*8.+R.x*2.));
          c+=vec3(1.,.88,.5)*(.138*edge+.78*pow(sheen,38.)+.631*pow(back,9.)+.188*band);
        }else if(mode<3.5){
          c=dye*(.239+.81*key)+rim*(.158*edge+.101*back);
          c+=vec3(1.,.97,.91)*(.736*pow(sheen,149.)+.071*pow(sheen,14.));
          c+=vec3(.164,.023,.039)*pow(max(0.,-N.y),4.);
        }else if(mode<4.5)c=dye;
        else if(mode<5.5)c=dye*(.754+.338*key);
        else if(mode<7.5)c=dye;
        else {
          float freckles=grain(floor(objectP.xy*239.+objectP.z*117.));
          float gloss=pow(sheen,46.);
          c=dye*(.547+.449*key+.028*sky)+vec3(.086,.047,.049)*gloss;
          c+=vec3(.93,.475,.423)*edge*(.036+.22*back+.087*sky);
          c+=vec3(.066,.049,.043)*freckles*(.335+.652*gloss);
          c+=vec3(.17,.072,.089)*pow(back,3.);
          if(mode<8.5)c+=vec3(.09,.045,.04)*pow(sheen,65.);
          if(mode>8.5&&objectP.z>.03)c=iris(vDetail.xy,c);
        }
        // 只在金属和角膜上保留小面积高光。皮肤的高光滚降更早，避免粉白过曝。
        if(abs(mode-4.)>.5 && mode<7.5){
          vec3 level=vec3(.64,.532,.541);
          vec3 excess=max(vec3(0.),c-level);
          vec3 knee=vec3(.245,.251,.254);
          c=c-excess+knee*(1.-exp(-excess/knee));
          c*=vec3(.957,.945,.957);
        }
        gl_FragColor=vec4(c+totalEmissiveRadiance,diffuseColor.a);
      `);
    };
    return mat;
  }

  // 默认档适合多宠同屏。近景预览额外细分表面、鳃丝和金饰。
  function build(K,stage,{high=false}={}) {
    const T=K.THREE, V=K.V, baby=stage==='baby', queen=stage==='ascend';
    const choose=(a,b,c)=>baby?a:queen?c:b;
    const group=(parent,x=0,y=0,z=0)=>{
      const o=new T.Group();
      o.position.set(x,y,z);
      if(parent) parent.add(o);
      return o;
    };
    const g=group(), facing=group(g), body=group(facing), chest=group(body), neck=group(chest);
    if(queen)g.scale.setScalar(.869);
    facing.rotation.y=queen?-.721:-.14;
    const head=group(neck,0,choose(.685,.799,1.157),choose(.35,.495,.442));
    neck.position.copy(head.position);
    head.position.set(0,0,0);
    const crest=group(head), crown=group(head), jaw=group(head), mouth=group(head), top=group(head), hand=group(body);
    const eyes=[], wings=[], fronds=[], feet=[], drops=[];
    const gaze=new T.Vector2(),current=new T.Vector2(0,1),eyelids=new T.Vector2(1,1),paint=cornea(T),mat=porcelain(T,gaze,paint,eyelids,current);
    // 关节之间不共享可变顶点。每片鳃丝、花瓣和金线都并入其所属关节。
    const batches=new Map();
    function batch(parent,tag){
      if(!batches.has(parent)){
        const geo=new T.BufferGeometry(), mesh=new T.Mesh(geo,mat);
        mesh.userData.part=tag;
        parent.add(mesh);
        batches.set(parent,{mesh,geo,xyz:[],col:[],attr:[],ix:[]});
      }
      return batches.get(parent);
    }
    function finish(){
      for(const {geo,xyz,col,attr,ix} of batches.values()){
        geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
        geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
        geo.setAttribute('detail',new T.Float32BufferAttribute(attr,3));
        geo.setIndex(ix);
        geo.computeVertexNormals();
      }
    }
    // 闭合截面，色带沿中心线插值。点函数可返回附加的明暗及材质坐标。
    function surface(parent,tag,palette,mode,rows,n,at){
      const {xyz,col,attr,ix}=batch(parent,tag);
      const colors=palette.map(c=>new T.Color(c)), tint=new T.Color();
      for(let i=0;i<=rows;i++){
        const t=i/rows,f=t*(colors.length-1),k=Math.floor(f),offset=xyz.length/3;
        tint.copy(colors[k]).lerp(colors[k+1]||colors[k],f-k);
        for(let j=0;j<n;j++){
          const a=tau*j/n,u=cos(a),v=sin(a);
          const [p,light=1,x=u,y=t,color=tint]=at(i,u,v,t,a);
          xyz.push(p.x,p.y,p.z);
          col.push(color.r*light,color.g*light,color.b*light);
          attr.push(x,y,mode);
          if(i){
            const l=offset+j,r=offset+(j+1)%n;
            ix.push(l-n,l,r,r,r-n,l-n);
          }
        }
      }
    }
    function spline(points,steps){
      const last=points.length-1, out=[];
      for(let i=0;i<last*steps;i++){
        const k=Math.floor(i/steps),t=i/steps-k;
        out.push(points[k].map((b,j)=>{
          const a=points[max(0,k-1)][j],c=points[k+1][j],d=points[min(last,k+2)][j];
          return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
        }));
      }
      out.push(points[last]);
      return out;
    }
    // 路径最后两列是宽、厚半径。截面朝向随曲线平行传递，弯尖处不翻面。
    function sweep(parent,tag,palette,mode,points,depth=1,n=8,steps=2,axis=V(0,0,1),cup=0){
      if(!high){n=max(4,Math.round(n*.624));steps=max(1,Math.round(steps*.56));}
      const path=spline(points,steps),line=path.map(([x,y,z])=>V(x,y,z));
      const frame=line.map((p,i)=>{
        const d=line[min(i+1,line.length-1)].clone().sub(line[max(0,i-1)]).normalize();
        if(abs(d.dot(axis))>.985)axis=V(0,1,0);
        const width=V().crossVectors(d,axis).normalize();
        axis=V().crossVectors(width,d).normalize();
        const r=max(.00012,path[i][3]);
        return [width.multiplyScalar(r),axis.clone().multiplyScalar(max(.00012,path[i][4]??r*depth)),axis,r];
      });
      surface(parent,tag,palette,mode,path.length-1,n,(i,u,v,t)=>{
        const [w,h,normal,r]=frame[i];
        const p=line[i].clone().addScaledVector(w,u).addScaledVector(h,v).addScaledVector(normal,r*cup*u*u);
        return [p,(mode===PETAL||mode===FIN)?.53+.47*min(1,t*1.7):1];
      });
    }
    function orb(parent,tag,colors,mode,x,y,z,w,h=w,d=w,n=8){
      if(!high)n=max(4,Math.round(n*.53));
      surface(parent,tag,colors,mode,Math.ceil(n*.65),n,(_,u,v,t)=>{
        const r=max(.0001,sin(PI*t));
        return [V(x+w*r*u,y-h*cos(PI*t),z+d*r*v)];
      });
    }
    const wire=(parent,tag,path,r=1)=>sweep(parent,tag,gilt,GOLD,path,r,6,2);
    const bead=(p,tag,x,y,z,r,pal=pearl)=>orb(p,tag,pal,PEARL,x,y,z,r,r,r,r>.045?19:r>.016?12:8);
    function gem(p,tag,x,y,z,r,pal=garnet,sign=1){
      sweep(p,tag,pal,PEARL,[[x,y-sign*r*1.18,z,0],[x,y-sign*r*.6,z,r*.84],[x,y,z,r],[x,y+sign*r*1.8,z,0]],.768,17,5);
      bead(p,tag,x-r*.32,y+r*.27,z+r*.67,r*.165,[snow]);
    }


    // 正脸按设计稿的半脸 134、额顶到下颌 183 个单位定形。颅顶、颊骨、鼻梁和下颌分段雕出。
    const W=choose(.571,.468,.456), px=W/134, H=px*91;
    const profileHead=spline([
      [-92,.05,.01,.0],[-86,43,42,3],[-72,84,78,6],[-52,115,97,5],
      [-26,132,107,0],[0,134,111,-2],[24,129,106,-3],[51,114,92,-7],
      [72,88,69,-9],[86,53,43,-9],[92,.01,.01,-9]
    ],9);
    function section(y){
      const k=y/px;
      let i=1;
      while(i<profileHead.length-1 && profileHead[i][0]<k)i++;
      const a=profileHead[i-1],b=profileHead[i],f=clamp((k-a[0])/(b[0]-a[0]));
      return [1,2,3].map(j=>(a[j]+(b[j]-a[j])*f)*px);
    }
    const gauss=(x,y)=>Math.exp(-x*x-y*y);
    function cheekDepth(a,b){
      const socket=gauss((a-74)/35,(b-3-(a-74)*.506)/21);
      const orbit=b-4-(a-74)*.501;
      const dome=gauss((a-73)/20,orbit/15);
      const fold=gauss((a-77)/25,(orbit-15)/5.7);
      return px*(-10*socket+7.61*dome+2.35*fold+6*gauss((a-86)/32,(b+27)/23)+
        22*gauss(a/61,(b+38)/28)+9*gauss(a/24,(b+8)/38)+9*gauss(a/67,(b+59)/14));
    }
    function face(x,y){
      const [rx,rz,z]=section(y);
      return z+cheekDepth(abs(x/px),y/px)+rz*pow(max(0,1-pow(abs(x/rx),2.16)),1/2.16);
    }
    const tone=new T.Color(),flushColor=new T.Color(0xbf5b63),shadow=new T.Color(0x711b32);
    const ivorySkin=new T.Color(0xe6a69c),carmine=new T.Color(0x972745),chin=new T.Color(0x825042);
    surface(head,'head',[snow],MASK,high?74:38,high?128:60,(_,u,v,t)=>{
      const y=-H*cos(t*PI),[rx,rz,z]=section(y);
      const x=rx*Math.sign(u)*pow(abs(u),2/2.16),b=y/px,a=abs(x/px);
      const dye=clamp((b-30)/67+.797*pow(a/142,3)+.29*(1-v));
      const orbit=b-4-(a-74)*.501;
      const socket=gauss((a-77)/47,orbit/19)*clamp(v*4);
      tone.copy(ivorySkin).lerp(carmine,.877*dye).lerp(chin,clamp((-b-34)/49))
        .lerp(flushColor,.893*gauss((a-97)/39,(b+14)/27)).lerp(shadow,.896*socket);
      return [V(x,y,z+rz*Math.sign(v)*pow(abs(v),2/2.16)+cheekDepth(a,b)*clamp(v*5)),1-.138*clamp((-v+.36)*a/120),x/px,2+(b-2)/choose(1.265,1.123,1.138),tone];
    });
    const eyeX=px*75,eyeY=px*3;
    // 按开合量重投影到头部表面，避免上眼线穿进脸或在侧面浮起。
    function conform(part,baseX,baseY,referenceY){
      const geo=batches.get(part).geo;
      const pos=geo.attributes.position,rest=pos.array.slice();
      pos.setUsage(T.DynamicDrawUsage);
      let previous=1;
      return weight=>{
        if(abs(weight-previous)<.0001)return;
        previous=weight;
        for(let i=0;i<pos.count;i++){
          const x=baseX+rest[3*i],y=baseY+rest[3*i+1],top=referenceY(x);
          const ny=top+(y-top)*weight;
          pos.setY(i,ny-baseY);
          pos.setZ(i,face(x,ny)+rest[3*i+2]-face(x,y));
        }
        pos.needsUpdate=true;
      };
    }
    for(const s of [-1,1]){
      const x0=s*eyeX,y0=eyeY,z0=face(x0,y0);
      eyes.push(group(head,x0,y0,z0));
      // 珠白小斑沿颊线渐隐。
      for(const [a,b,r] of [[80,-31,1],[86,-28,1.29],[92,-21,1.2],[103,-22,2.38],[112,-14,1.68],[97,-27,.99],[82,-24,.66],[117,-9,.82],[29,34,1.3]]){
        const x=s*a*px,y=b*px;
        orb(head,'head',[0xd79088],FACE,x,y,face(x,y)+.001,r*px,r*.741*px,r*.78*px,5);
      }
      const nx=W*.178*s,ny=-H*.421;
      orb(head,'head',[0x79363d],INK,nx,ny,face(nx,ny)+.001,.008,.005,.006,12);
    }
    // 四枚平贴额心的深绯花钿。
    if(!baby)for(let i=0;i<4;i++){
      const a=i*PI/2,length=i===2?.138:i===0?.229:.196;
      const path=Array.from({length:7},(_,j)=>{
        const f=j/6,u=length*(f+.056);
        const x=sin(a)*u*H*1.23,y=H*(.448+cos(a)*u+.079*abs(sin(a))*f);
        return [x,y,face(x,y)+.004,.022*pow(sin(PI*f),.811)*(i===2?.616:1)];
      });
      sweep(head,'head',[0x8c2935,0x92303e,0x842838],INK,path,.141,7,1);
    }
    const lipY=-H*.652,lipW=W*choose(.397,.464,.465);
    const smile=x=>lipY+H*(choose(.116,.119,.122)*x*x*x*x+.003*(cos(x*PI*2)-1));
    const lips=[];
    for(let i=-10;i<=10;i++){
      const u=i/10,x=u*lipW,y=smile(u);
      lips.push([x,y,face(x,y)+.006,(.00421+.00041*u*u)*(abs(i)===10?.05:1)]);
    }
    sweep(head,'head',[0x8c4a41,0x6a2b29,0x8c4a41],INK,lips,.76,6,1);
    mouth.position.set(0,lipY,face(0,lipY)+.046);
    // 开口量由页面的下颌信号驱动，沿下巴表面展开内唇和舌尖。
    const inside=group(head);
    function lipPatch(width,base,height,color,bias){
      surface(inside,'head',color,INK,5,24,(_,u,v,t)=>{
        const a=u*t*width, x=a*lipW, y=smile(a)-H*(1-a*a)*(base+height*v*t);
        return [V(x,y,face(x,y)+bias+.004)];
      });
    }
    lipPatch(.99,.135,.14,[0x541027,0x9d1839],.009);
    lipPatch(.711,.193,.068,[0xff7792,0xffa6a8],.012);

    // 花托上的五瓣各自有弧度、卷边和浅缺刻，花心向镜头前方探出。
    function blossom(parent,tag,x,y,z,r,turn=0){
      for(let j=0;j<5;j++){
        const a=turn+j*tau/5;
        surface(parent,tag,[berry,rose,0xd4717b,0xe8a29a,0xeaa596],PETAL,high?11:7,high?14:9,(_,u,v,t)=>{
          const w=.43*r*pow(max(.0001,sin(PI*t)),.58)*(.62+.7*t);
          const along=r*(.065+.935*t-.134*pow(t,4)*(1-abs(u)));
          return [V(x+sin(a)*along+cos(a)*w*u,y+cos(a)*along-sin(a)*w*u,
            z+r*(.164*t*t+.115*sin(PI*t)+.112*u*u*t+.091*v*sin(t*PI)))];
        });
      }
      bead(parent,tag,x,y,z+r*.164,r*.134,gilt);
      if(high)for(let k=0;k<11;k++){
        const a=tau*k/11+.347;
        const tip=V(x+cos(a)*r*.316,y+sin(a)*r*.316,z+r*.313);
        wire(parent,tag,[[x,y,z+r*.152,.0011],[tip.x,tip.y,tip.z,.00072]]);
        bead(parent,tag,tip.x,tip.y,tip.z,r*.037,gilt);
      }
      for(let j=0;j<5;j++)bead(parent,tag,x+sin(j*tau/5)*r*.302,y+cos(j*tau/5)*r*.302,z+r*.274,r*.04,[ivory]);
    }
    // 发冠用弯金丝托住一枚绯玉，尾端落在鳃根的樱花里。
    // 贴额的花丝冠。以头骨截面的高度定冠座，内外两层金叶和包镶宝石在同一曲面上。
    if(baby){
      blossom(crown,'head',.197,H-.053,.168,.104,.23);
      bead(crown,'head',.112,H+.005,.128,.045);
    }else{
      const goldColors=[0x8c4a26,0xd78e50,0xffcb87,0x964623];
      function contour(x,y){
        // 越过冠顶时逐渐收往后脑；两端贴入鳃根。
        const edge=91*sqrt(max(0,1-(x/134)**2));
        const clampY=min(y,edge-5.3);
        return max(.038,face(x*px,clampY*px)+.005-(y-clampY)*px*.59);
      }
      const center=V(0,96*px,42*px);
      for(const s of [-1,1]){
        const curve=(coords,depth,ratio)=>{
          const path=spline(coords,high?5:2).map(([x,y,r])=>
            [s*x*px,y*px,contour(x,y)+depth*px,max(.0001,r*px)]);
          sweep(crown,'head',goldColors,GOLD,path,ratio,10,1);
        };
        // 与金叶重叠的底带，绕过颞部。
        curve([[0,75,3.8],[24,80,5.25],[51,82,5.7],[73,75,4.69],[94,64,3.86],[109,48,3.6],[126,24,.9]],.55,.624);
        curve([[0,71,1.3],[27,76,1.34],[53,77,1.13],[77,69,1.6],[99,53,1.1],[124,31,.1]],3.2,1);
        curve([[17,81,1.3],[23,92,2.4],[37,96,2.6],[46,91,1.9],[44,85,1.71],[37,85,1.56],[36,89,.63]],3.8,.864);
        curve([[28,79,.16],[46,89,4.64],[65,87,3.41],[81,75,.09]],1.68,.46);
        curve([[33,81,.26],[48,86,1.1],[66,84,1.33],[81,76,.28]],4.16,.85);
        curve([[41,61,1.77],[38,65,1.36],[43,69,1.77],[57,69.8,1.88],[70,65,1.63],[90,53,.22]],.29,.927);
        curve([[54,69,.19],[70,70,2.43],[86,63,2.69],[104,47,.13]],1.3,.617);
        curve([[71,79,.2],[80,82,2.76],[93,70,3.4],[100,55,.21]],1,.511);
        for(const [x,y,r] of [[41,61,2.1],[77,65,1.48],[60,86,2.57],[27,80,2.01]]){
          bead(crown,'head',s*x*px,y*px,contour(x,y)+.007,r*px,gilt);
        }
      }
      // 宝石底托、圆弧包边、上尖和下方小垂花。
      orb(crown,'head',[0x813721,0xdda761,0xa7643f],GOLD,center.x,center.y,center.z-.012,19*px,21*px,12*px,26);
      const rim=Array.from({length:53},(_,i)=>{
        const a=tau*i/52;
        return [16.4*px*cos(a),center.y+18.47*px*sin(a),center.z+.011-.009*sin(a),px*1.72];
      });
      sweep(crown,'head',gilt,GOLD,rim,1,9,1);
      orb(crown,'head',[0xa81425,0x520615,0x270515,0x471323],PEARL,0,center.y,center.z+.009,15*px,16.9*px,11*px,32);
      for(const s of [-1,1]){
        const arch=[[2,75,1.04],[17,82,1.93],[21,96,1.65],[13,112,2.079],[0,123,.61]];
        sweep(crown,'head',gilt,GOLD,arch.map(([x,y,r])=>[s*x*px,y*px,center.z+(96-y)*px*.47,r*px]),.921,12,5);
      }
      gem(crown,'head',0,76*px,contour(0,76)+.011,.014,gilt);
      bead(crown,'head',0,123*px,center.z-12.31*px,.0062,gilt);
    }
    top.position.set(0,H+choose(.154,.262,.376),0);

    // 每侧三枝鳃。带厚度的鳃轴上长出错层的丝状分支，截面朝向随水流卷曲。
    const plumes=[
      [[0,0,0],[.126,.119,-.11],[.218,.359,-.192],[.339,.515,-.213],[.492,.562,-.227],[.569,.494,-.243]],
      [[0,0,0],[.139,.038,-.176],[.384,.178,-.299],[.601,.206,-.424],[.729,.147,-.501],[.769,.062,-.511]],
      [[0,0,0],[.138,-.115,-.201],[.314,-.189,-.38],[.497,-.24,-.565],[.601,-.342,-.641],[.568,-.453,-.651]]
    ];
    // 细丝用双面带状网格，法线依据该层的弯曲方向计算。
    function strip(parent,tag,colors,n,steps,at,mode){
      const {xyz,col,attr,ix}=batch(parent,tag);
      const palette=colors.map(c=>new T.Color(c)),tint=new T.Color();
      for(let i=0;i<=steps;i++){
        const f=i/steps,t=f*(colors.length-1),k=Math.floor(t);
        tint.copy(palette[k]).lerp(palette[k+1]||palette[k],t-k);
        for(let j=0;j<=n;j++){
          const u=j/n*2-1,index=xyz.length/3;
          const [p,brightness=1]=at(f,u);
          xyz.push(p.x,p.y,p.z);
          col.push(tint.r*brightness,tint.g*brightness,tint.b*brightness);
          attr.push(u,f,mode);
          if(i&&j) ix.push(index-n-2,index-1,index,index-n-2,index,index-n-1);
        }
      }
    }
    const length=choose(.59,.798,.816),bulk=choose(.708,.829,.944);
    let seed=5905;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(const s of [-1,1]){
      const root=group(head,s*W*.793,H*.073,-.049);
      const signal=group(root);
      signal.userData.s=s; wings.push(signal);
      plumes.forEach((base,j)=>{
        const plume=group(root,0,(1-j)*H*.264,.02*(1-j));
        fronds.push({plume,s,j,signal});
        const path=base.map(([x,y,z],i)=>[
          s*x*length,y*length*(j===0&&queen?1.086:1),z*length,
          [.062,.056,.038,.019,.005,.0001][i]*bulk
        ]);
        const center=spline(path,24);
        function point(t,off,d){
          const q=clamp(t)*119.999,k=Math.floor(q),a=center[k],b=center[k+1],f=q-k;
          const prev=center[max(0,k-1)],next=center[min(120,k+2)];
          const dx=(b[0]-prev[0])*(1-f)+(next[0]-a[0])*f;
          const dy=(b[1]-prev[1])*(1-f)+(next[1]-a[1])*f,l=Math.hypot(dx,dy);
          return V(a[0]+f*(b[0]-a[0])-s*dy*off/l,a[1]+f*(b[1]-a[1])+s*dx*off/l,a[2]+f*(b[2]-a[2])+d);
        }
        sweep(plume,'wing',[0x49091b,0x7b0a24,0xad2648,0xda6476,0xb3465b],PETAL,path,.907,18,8);
        const count=high?choose(82,122,153):choose(20,25,27);
        for(const side of [-1,1]) for(let i=0;i<count;i++){
          const f=(i+.33*random())/count,t=.015+f*.774;
          const long=i%4===1;
          const length=(long?.254:.182)*(.81+.361*random());
          const spread=(.139+.055*sin(PI*f)-.066*f)*bulk*(.657+.57*random())*(j===2?.871:1);
          const z=(random()-.439)*.208;
          const width=(long?.0021:.00282+random()*.00657)*bulk*(high?1:2.59);
          const colors=i%3===0?[0x690b27,0xc04b65,0xee93a2]:i%3===1?[0x450619,0x891936,0xcd5974]:[0x520b22,0xae354b,0xe58094];
          const curl=random()*.48+.49;
          const knots=[];
          for(let k=0;k<=6;k++){
            const a=k/6;
            const delta=spread*sin(PI*(.51+curl*.185)*a)+.006*(1-a);
            const d=z*sin(PI*a*.763)+.021*sin(5.3*a)+.012*(1-a);
            knots.push(point(t+length*(a+.11*sin(PI*a)-curl*.084*sin(2*PI*a)),side*delta+.012*sin(PI*a*2.51+f*9.3)*a,d).toArray());
          }
          const segments=high?18:6,line=spline(knots,segments/6).map(p=>V(...p));
          strip(plume,'wing',colors,1,segments,(a,u)=>{
            const k=Math.round(a*segments),tangent=line[min(segments,k+1)].clone().sub(line[max(0,k-1)]);
            const axis=V(-tangent.y,tangent.x,tangent.z*.38).normalize();
            return [line[k].clone().addScaledVector(axis,u*width*(1-a*a)*(.543+.457*sin(a*PI))),.715+.259*f];
          },PETAL);
        }
        for(let i=0;i<5;i++){
          strip(plume,'wing',[0x810d26,0xd4566d,0xf6a7ac],1,18,(t,u)=>{
            const k=t*.89+.036;
            const l=Math.floor(120*k),f=120*k-l;
            const r=center[l][3]*(1-f)+center[l+1][3]*f;
            return [point(k,(i-2)*r*.231+u*.00172*(1-t),r*(.923-.041*(i-2)**2)),.938];
          },PETAL);
        }
      });
      const pin=group(root,s*(W*.187),.054,.185);
      pin.rotation.y=s*.674;
      sweep(root,'wing',[berry,rose,0xc35366],PETAL,[[0,0,0,.033],[s*.078,.025,.066,.059],[s*W*.184,.054,.184,.033]],.82,13,6);
      blossom(pin,'wing',0,0,0,choose(.081,.091,.092),s*.27);
      if(!baby){
        const chain=group(pin,s*.045,-.06,.02);
        drops.push({chain,s});
        const L=queen?.247:.188;
        wire(chain,'wing',[[0,0,0,.005],[s*.024,-L*.471,.039,.004],[s*.046,-L,.052,.004]]);
        bead(chain,'wing',s*.025,-L*.46,.036,.013,gilt);
        if(high)for(let k=1;k<=8;k++){
          const t=k/9;
          bead(chain,'wing',s*.048*t,-L*t,.052*t+.013*sin(PI*t),.0056,gilt);
        }
        gem(chain,'wing',s*.046,-L,.052,queen?.023:.021,[0x9c0c1a,0x420714,0x240612]);
      }
    }

    // 用同一条脊柱从下颌下方扫到尾尖。每个控制点同时决定左右、上下半径。
    const tail=group(chest), train=group(chest);
    const trunk=choose(
      [[0,.646,.345,.148,.135],[0,.458,.211,.287,.246],[0,.311,.023,.352,.263],[0,.265,-.244,.316,.231],[0,.244,-.441,.201,.17],
        [.012,.227,-.639,.113,.11],[.126,.243,-.86,.071,.089],[.34,.353,-1.022,.038,.06],[.548,.481,-1.056,.002,.001]],
      [[0,.788,.49,.143,.151],[0,.623,.356,.226,.221],[0,.414,.164,.275,.246],[0,.322,-.106,.266,.221],[0,.289,-.381,.211,.191],
        [.014,.259,-.621,.139,.129],[.167,.227,-.912,.083,.086],[.475,.268,-1.096,.059,.068],[.769,.434,-1.076,.042,.034],[.974,.69,-.942,.001,.001]],
      [[0,1.128,.488,.149,.158],[0,.941,.382,.199,.196],[0,.731,.207,.239,.226],[.02,.656,-.056,.226,.213],[.086,.619,-.338,.193,.18],
        [.179,.62,-.561,.169,.151],[.448,.587,-.808,.124,.125],[.824,.493,-.891,.105,.112],[1.028,.304,-.672,.092,.078],
        [1.109,.149,-.258,.059,.069],[1.058,.029,.18,.047,.044],[.816,-.079,.602,.037,.036],
        [.428,-.151,.934,.027,.021],[.002,-.137,1.181,.013,.012],[-.397,.066,1.272,.001,.001]]
    );
    const profile=spline(trunk,4), split=20;
    const spine=profile.map(([x,y,z,w,h],i)=>{
      const a=profile[max(0,i-1)],b=profile[min(profile.length-1,i+1)];
      const dir=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      const side=V(-dir.z,0,dir.x).normalize();
      const up=V().crossVectors(side,dir).normalize();
      return {p:V(x,y,z),w,h,side,up};
    });
    const last=spine.length-1, white=new T.Color(0xe4b6a8), pink=new T.Color(0xc45672), wine=new T.Color(0x730d2a);
    const skin=new T.Color();
    const onSpine=(i,u,v)=>{
      const {p,w,h,side,up}=spine[i];
      return p.clone().addScaledVector(side,w*u).addScaledVector(up,h*v);
    };
    // 连续皮肤：在躯干网格的四个椭圆肩窝上直接向外拉出腿，不让两个闭合球体相交。
    const circumference=high?56:28, sides=circumference/2, stepSize=high?3:2;
    const joints=[];
    for(const s of [-1,1])for(const front of [true,false]){
      const row=(front?8:16)*stepSize,col=(s===1?0:sides)-s*(high?2:1);
      joints.push({s,front,row,col,rx:high?(front?6:7):4,ry:high?(front?5:6):3});
    }
    const torso=batch(chest,'belly');
    const ring=(i,j)=>circumference*i+(j+circumference)%circumference;
    function sampleDense(id,u,v){
      const k=Math.floor(id),t=id-k;
      if(t<.00001)return onSpine(k,u,v);
      const a=onSpine(max(k-1,0),u,v),b=onSpine(k,u,v),c=onSpine(k+1,u,v),d=onSpine(min(k+2,last),u,v);
      return b.multiplyScalar(1-2.5*t*t+1.5*t*t*t).addScaledVector(a,-.5*t*(1-t)*(1-t))
        .addScaledVector(c,.5*t*(1+4*t-3*t*t)).addScaledVector(d,-.5*t*t*(1-t));
    }
    for(const front of [true,false]){
      const parent=front?chest:train,tag=front?'belly':'tail';
      const b=batch(parent,tag),end=front?split:last;
      const start=b.xyz.length/3,first=front?0:split;
      const rows=(end-first)*stepSize;
      for(let i=0;i<=rows;i++)for(let j=0;j<circumference;j++){
        const a=tau*j/circumference,u=cos(a),v=sin(a),id=i/stepSize+first;
        let p=sampleDense(id,u,v);
        const q=clamp((id-5)/(last-6)),k=clamp(.24+.639*v+q*.559),ao=clamp(id/9);
        skin.copy(white).lerp(pink,k).lerp(wine,clamp(.79*v+.811*q-.313)*ao);
        if(front){
          for(const slot of joints){
            const dx=(i-slot.row)/slot.rx,dy=(j-slot.col+circumference+sides)%circumference-sides;
            const d=dy/slot.ry;
            const square=max(abs(dx),abs(d));
            if(square>0&&square<1.6){
              const gain=1+(square/Math.hypot(dx,d)-1)*clamp((1.6-square)/.6);
              const angle=(slot.col+gain*dy)*tau/circumference;
              p=sampleDense((slot.row+dx*slot.rx*gain)/stepSize,cos(angle),sin(angle));
              skin.lerp(pink,.66*clamp((1.53-square)*2));
            }
          }
        }
        const value=(.625+.375*ao)*(.971+.066*u*u);
        b.xyz.push(p.x,p.y,p.z);b.col.push(skin.r*value,skin.g*value,skin.b*value);b.attr.push(u,i/rows,FACE);
        if(!i)continue;
        if(front&&joints.some(slot=>abs(i-.5-slot.row)<slot.rx&&abs((j+.5-slot.col+circumference+sides)%circumference-sides)<slot.ry))continue;
        const l=start+ring(i,j),r=start+ring(i,j+1);
        b.ix.push(l-circumference,l,r,r,r-circumference,l-circumference);
      }
    }
    // 脊背上的樱纹沿皮肤法向贴合。
    function blossomMark(parent,tag,i,s,r){
      const theta=.851+.114*sin(i*7);
      const n=V().addScaledVector(spine[i].side,s*cos(theta)).addScaledVector(spine[i].up,sin(theta)).normalize();
      const side=V().addScaledVector(spine[i].side,-s*sin(theta)).addScaledVector(spine[i].up,cos(theta)).normalize();
      const forward=V().crossVectors(n,side).normalize();
      const center=onSpine(i,s*cos(theta),sin(theta)).addScaledVector(n,.003);
      for(let j=0;j<5;j++){
        const a=j*tau/5+.167*i;
        strip(parent,tag,[0x872941,0xd66c80,0xe68c8d],1,5,(t,u)=>{
          const len=r*t,w=u*r*.338*pow(max(0,sin(t*PI)),.594);
          return [center.clone().addScaledVector(side,len*cos(a)+w*sin(a)).addScaledVector(forward,len*sin(a)-w*cos(a))
            .addScaledVector(n,.006*sin(t*PI)-.5*len*len/spine[i].w),.831];
        },FACE);
      }
      bead(parent,tag,center.x,center.y,center.z,.007,gilt);
    }
    for(const s of [-1,1]){
      if(!baby){
        blossomMark(chest,'belly',12,s,.081);
        blossomMark(train,'tail',queen?24:21,s,.062);
      }
      for(let j=0;j<(high?43:16);j++){
        const i=8+j%13,a=.387+random()*.561;
        const p=onSpine(i,s*cos(a),sin(a));
        const r=.0016+.0061*random();
        orb(i<split?chest:train,i<split?'belly':'tail',[0xdf9599],FACE,p.x,p.y,p.z,r,r,r,7);
      }
    }
    // 半透明鳍膜从背部起，绕过尾弯后由竖向翻到斜向。在弧面边缘压一根极细的金丝。
    const strandWeights=[];
    function veil(sign,layer){
      const start=sign===1?(layer?21:10):19;
      const end=last-(layer?0:queen?3:0);
      const base=choose(.19,.298,.502)*(sign===1?1:.678);
      const phase=layer?1.69:sign===1?0:1.13;
      const at=(t,u)=>{
        const id=start+(end-start)*t;
        const k=(u+1)*.5,flute=sin(t*(queen?29:16)-k*2.35+phase);
        const width=base*pow(max(0,sin(PI*t)),.627)*(.978+.144*flute);
        const turn=queen?clamp((id-25)/20):.06;
        const angle=(layer?1.149:.109)+turn*.357+.271*sin(phase+11*t)+k*.292*flute;
        const r=k*width*(.97+.019*sin(31*t+k*5+phase));
        const k0=Math.floor(id),k1=min(last,k0+1),f=id-k0;
        const axis=spine[k0].up.clone().lerp(spine[k1].up,f);
        const side=spine[k0].side.clone().lerp(spine[k1].side,f);
        return sampleDense(id,0,sign*.59).addScaledVector(axis,r*sign*cos(angle)).addScaledVector(side,r*sin(angle)*(layer?-1:1));
      };
      const cols=high?(queen?19:14):7,rows=(end-start)*(high?4:1);
      const first=batches.get(train).xyz.length/3;
      strip(train,'tail',[0x6a0d26,0x851835,0xbd475e,0x971d3b,0x670e29,0xc45c70],cols,rows,(t,u)=>{
        const bright=.785+.287*pow((u+1)/2,2);
        return [at(t,u),bright];
      },FIN);
      const edgeStart=batches.get(train).xyz.length/3;
      const path=Array.from({length:rows+1},(_,i)=>{
        const t=i/rows,p=at(t,1);
        return [p.x,p.y,p.z,.00081+sin(t*PI)*(queen?.0029:.0022)];
      });
      sweep(train,'tail',queen?[0x6b1931,0xe29589,0xe5b587,0xb6605c]:[rose,blush,rose],PETAL,path,1,4,1);
      strandWeights.push([first,edgeStart,start,end],[edgeStart,batches.get(train).xyz.length/3,start,end]);
    }
    veil(1,0);veil(-1,0);
    if(queen)veil(1,1);

    // 胸前金链落在左右肩之间。
    if(!baby){
      const y=queen?.762:.464,z=queen?.546:.557;
      for(const s of [-1,1]){
        const chain=[[0,y,z,.007],[s*.105,y+.024,z-.027,.007],[s*.18,y+.068,z-.074,.006],
          [s*.209,y+.108,z-.176,.007],[s*.193,y+.144,z-.264,.005],[s*.104,y+.18,z-.306,.002]];
        wire(chest,'belly',chain);
        for(let i=1;i<=3;i++)bead(chest,'belly',...chain[i].slice(0,3),.011,gilt);
      }
      for(let i=0;i<5;i++){
        const a=tau*i/5;
        wire(chest,'belly',[[0,y,z,.007],[.034*cos(a),y+.034*sin(a),z+.009,.012],[.057*cos(a),y+.057*sin(a),z+.015,.001]]);
      }
      bead(chest,'belly',0,y,z+.013,.018,gilt);
      wire(chest,'belly',[[0,y-.012,z,.005],[0,y-.054,z+.005,.004],[0,y-.088,z+.014,.005]]);
      gem(chest,'belly',0,y-.094,z+.014,.024,[0x830621,0x4c0216,0x280314]);
    }
    // 每条腿从肩环延伸至柔软的腕部，前后掌跟随腕部位置独立转动。
    for(const {s,front,row,col,rx,ry} of joints){
      const ids=[];
      for(let i=-rx;i<rx;i++)ids.push(ring(row+i,col-ry));
      for(let j=-ry;j<ry;j++)ids.push(ring(row+rx,col+j));
      for(let i=rx;i>-rx;i--)ids.push(ring(row+i,col+ry));
      for(let j=ry;j>-ry;j--)ids.push(ring(row-rx,col+j));
      const origin=V(),first=torso.xyz.length/3,verts=ids.map(i=>V().fromArray(torso.xyz,i*3));
      verts.forEach(v=>origin.add(v));
      origin.divideScalar(ids.length);
      const paw=group(body);
      const x=s*origin.x,z=origin.z,offset=0;
      const span=front?choose(.109,.108,.205):choose(.131,.132,.092);
      const stride=front?choose(.133,.151,.269):choose(-.052,-.057,-.131);
      const sole=queen?(front?.417:.37):.042;
      const radius=front?choose(.079,.071,.06):choose(.094,.082,.072);
      const end=V(s*(x+span),sole,z+stride);
      const elbow=origin.clone().lerp(end,.487).add(V(s*.051,-.017,front?-.056:.042));
      const control=origin.clone().lerp(elbow,.291).add(V(s*.019,0,0));
      const centerline=spline([origin.toArray(),control.toArray(),elbow.toArray(),end.toArray()],high?8:4).map(p=>V(...p));
      const n=ids.length;
      let prev=ids;
      const axes=verts.map(p=>p.clone().sub(origin).normalize());
      const a=new T.Vector3(),rotation=new T.Quaternion(),normal=V(s,.0,0);
      const elbowColor=new T.Color(0xc87882),wristColor=new T.Color(0xd07988);
      const base=ids.map(i=>new T.Color().fromArray(torso.col,i*3));
      for(let i=1;i<centerline.length;i++){
        const t=i/(centerline.length-1),center=centerline[i];
        const d=centerline[min(i+1,centerline.length-1)].clone().sub(centerline[i-1]).normalize();
        if(i===1){
          normal.crossVectors(axes[0],axes[Math.floor(n/4)]).normalize();
          if(normal.x*s<0)normal.negate();
        }
        rotation.setFromUnitVectors(normal,d);
        normal.copy(d);
        const r=radius*(.996+.139*sin(PI*t)-.46*t*t);
        const next=[];
        for(let j=0;j<n;j++){
          const v=axes[j];
          v.applyQuaternion(rotation);
          v.addScaledVector(d,-v.dot(d)).normalize();
          const w=clamp(t/.44),k=1-(1-w)**2.1;
          a.copy(center).addScaledVector(v,r*k).addScaledVector(verts[j],1-k).addScaledVector(origin,k-1);
          next.push(torso.xyz.length/3);
          const tone=base[j].clone().lerp(elbowColor,clamp(t*2)).lerp(wristColor,t*t);
          torso.xyz.push(a.x,a.y,a.z);
          torso.col.push(tone.r,tone.g,tone.b);
          torso.attr.push(0,t,FACE);
        }
        for(let j=0;j<n;j++){
          const l=(j+1)%n;
          torso.ix.push(prev[j],next[l],next[j],next[l],prev[j],prev[l]);
        }
        prev=next;
      }
      const lastVertex=torso.xyz.length/3;
      orb(paw,'belly',[0xb64c5d,0xcd7785,0xc47985],FACE,0,0,.024,.061,.042,.071,22);
      const digits=front?4:5;
      for(let j=0;j<digits;j++){
        const side=j/(digits-1)*2-1;
        const reach=(.163-.053*side*side)*(baby?.813:1);
        sweep(paw,'belly',[0xc17480,0xd5808d,0xc27682],FACE,[
          [side*.039,.004,.021,.022],[side*.053,-.008,.06,.021],[side*.081,-.022,reach-.013,.015],
          [side*.085,-.024,reach+.006,.011],[side*.087,-.023,reach+.017,.001]
        ],.962,12,4);
      }
      feet.push({s,front,x,z,offset,paw,span,stride,sole,first,lastVertex});
    }
    // 对缝合处和它的邻接环做局部拉普拉斯平滑，消除肩部急折，同时锁定手腕。
    function relaxShoulders(){
      const neighbors=new Map(),moving=new Set();
      for(const {first,lastVertex} of feet)for(let k=first;k<first+Math.floor((lastVertex-first)*.48);k++)moving.add(k);
      const {xyz,ix,col}=torso;
      for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
        const a=ix[i+j],b=ix[i+(j+1)%3];
        if(!neighbors.has(a))neighbors.set(a,[]);
        neighbors.get(a).push(b);
      }
      for(let i=0;i<3;i++)for(const k of [...moving])for(const q of neighbors.get(k)||[])moving.add(q);
      for(const values of [xyz,col]){
        const temp=new Float32Array(values.length);
        for(let i=0;i<(high?17:7);i++){
          temp.set(values);
          for(const k of moving){
            const set=neighbors.get(k);
            for(let channel=0;channel<3;channel++){
              let v=0;
              for(const q of set)v+=temp[3*q+channel];
              values[3*k+channel]=.46*temp[3*k+channel]+.54*v/set.length;
            }
          }
        }
      }
    }
    relaxShoulders();
    hand.position.set(.366,queen?.437:.218,.395);
    hand.rotation.z=-.49;

    for(const {plume} of fronds){
      const {attr}=batches.get(plume);
      for(let j=2;j<attr.length;j+=3)attr[j]=10;
      plume.name='樱鳃';
    }
    finish();
    // 鳍纱使用独立的半透明绘制批次。与尾柄共用顶点，摆尾时缝线始终闭合。
    const tailMesh=batches.get(train).mesh;
    const tailGeo=tailMesh.geometry;
    const indices=tailGeo.index.array, detail=tailGeo.attributes.detail, solid=[], silk=[];
    for(let i=0;i<indices.length;i+=3){
      const ids=detail.getZ(indices[i])===FIN?silk:solid;
      ids.push(indices[i],indices[i+1],indices[i+2]);
    }
    const voile=porcelain(T,gaze,paint,eyelids,current);
    voile.transparent=true;voile.depthWrite=false;voile.opacity=.726;
    tailMesh.material=[mat,voile];
    tailGeo.setIndex(solid.concat(silk));
    tailGeo.addGroup(0,solid.length,0);
    tailGeo.addGroup(solid.length,silk.length,1);
    function deform(joint){
      const {geo}=batches.get(joint),pos=geo.attributes.position;
      pos.setUsage(T.DynamicDrawUsage);
      return {geo,pos,base:pos.array.slice(),weight:geo.attributes.detail};
    }
    const stream=deform(train);
    // 摆尾时模型可能越过待机包围球，不让视锥剔除尾端。
    tailMesh.frustumCulled=false;
    const bendWeight=new Float32Array(stream.pos.count);
    // 尾柄、鳍膜、金线按脊柱弧长取相同权重，避免相邻截面在转弯时滑开。
    const trunkVertices=((last-split)*stepSize+1)*circumference;
    for(let i=0;i<trunkVertices;i++)bendWeight[i]=stream.weight.getY(i);
    for(const [first,end,lo,hi] of strandWeights)for(let i=first;i<end;i++)
      bendWeight[i]=clamp((lo+(hi-lo)*stream.weight.getY(i)-split)/(last-split));
    for(let i=trunkVertices;i<strandWeights[0][0];i++){
      let nearest=Infinity;
      for(let j=split;j<=last;j++){
        const p=spine[j].p;
        const d=(p.x-stream.pos.getX(i))**2+(p.z-stream.pos.getZ(i))**2+(p.y-stream.pos.getY(i))**2;
        if(d<nearest){nearest=d;bendWeight[i]=(j-split)/(last-split);}
      }
    }
    const skinMesh=deform(chest);
    const gape=conform(inside,0,0,x=>smile(x/lipW));
    // 爬行使用独立的步幅和支撑相。爪子着地期间，局部后移量和前进距离正好相抵。
    const crawl={amount:0,distance:0,phase:0,feet:feet.map(f=>f.paw),enabled:false};
    const strideLength=choose(.299,.407,.472),rate=choose(1.47,1.26,1.14);
    const home=neck.position.clone(),drop=choose(.019,.066,.401),stance=.605;
    const footStart=feet[0].first;
    const bendSkin=new Float32Array(footStart);
    const lowerSkin=new Float32Array(footStart);
    // 肩和胯反向扭动，颈部稍稍前探。项链和背上的纹样跟随所在截面。
    const bodyBend=z=>Math.tanh((z+.101)*5.8);
    const bow=z=>choose(.121,.173,.206)*clamp((z-.108)/.358);
    for(let i=0;i<footStart;i++){
      const z=skinMesh.base[i*3+2],y=skinMesh.base[i*3+1];
      bendSkin[i]=bodyBend(z);
      lowerSkin[i]=bow(z)*clamp((y-drop-.081)/.241);
    }
    // 脊柱各截面保存落地姿态。鳍膜随尾轴向后展开，并保留背侧褶皱。
    const coil=new Float32Array(stream.base.length),baseRing=spine[split].p;
    const lateralWeight=new Float32Array(stream.pos.count);
    const axisX=V(),axisY=V(),radial=V();
    for(let i=0;i<bendWeight.length;i++){
      const f=bendWeight[i],id=split+f*(last-split);
      const c=sampleDense(id,0,0),left=Math.floor(id),right=min(last,left+1);
      const x=stream.base[3*i],y=stream.base[3*i+1],z=stream.base[3*i+2];
      lateralWeight[i]=(1-f)*bodyBend(z);
      if(f===0){coil[3*i]=x;coil[3*i+1]=y;coil[3*i+2]=z;continue;}
      // 沿脊柱连续插值截面朝向，让金边和鳍膜随轴一起翻转。
      axisX.copy(spine[left].side).lerp(spine[right].side,id-left).normalize();
      axisY.copy(spine[left].up).lerp(spine[right].up,id-left).normalize();
      radial.set(x-c.x,y-c.y,z-c.z);
      const w=clamp(f*3.1),k=w*w*(3-2*w);
      const trail=choose(.556,.925,2.081);
      const tip=choose(.134,.113,.126)+.033*sin(2*PI*f);
      coil[3*i]=baseRing.x*(1-f)+.045*sin(f*tau)+radial.x*(1-k)+radial.dot(axisX)*k;
      coil[3*i+1]=baseRing.y+(drop+tip-baseRing.y)*f*(2-f)+radial.y*(1-k)+radial.dot(axisY)*(queen?.618:.81)*k;
      coil[3*i+2]=baseRing.z-trail*f+radial.z*(1-k);
    }
    const ease=(a,b,k)=>a+(b-a)*k;
    let time=0, step=0, walk=0, bloom=0, rest=0, joy=0;
    let crawlWasActive=false;
    function update(now,dt,state={}){
      dt=min(.08,max(0,dt||0));
      const change=1-Math.exp(-7*dt);
      const crawling=!state.sleep && (state.act==='crawl'||(!queen && state.walkSpeed>0 && !state.act && !state.held));
      crawl.amount=ease(crawl.amount,crawling?1:0,1-Math.exp(-5.6*dt));
      if(abs(crawl.amount-(crawling?1:0))<.0004)crawl.amount=crawling?1:0;
      const down=crawl.amount**2*(3-2*crawl.amount);
      const cadence=state.walkSpeed>0?min(2.65,state.walkSpeed/strideLength):rate;
      const advance=dt*cadence*down*down;
      crawl.phase=(crawl.phase+advance)%1;
      crawl.distance+=advance*strideLength*g.scale.x;
      const beat=crawl.phase*tau, flex=choose(.041,.062,.074)*sin(beat-.32)*down;
      const speed=(state.sleep||crawling?0:state.walkSpeed||0)*(1-down);

      const jump=clamp((state.hop||0)*2.5);
      walk=ease(walk,clamp(speed*4),change);
      rest=ease(rest,state.sleep?1:0,change);
      joy=ease(joy,state.pet||state.held?1:0,change);
      bloom=ease(bloom,['cast','spin','lunge','flap','cheer'].includes(state.act)?1:0,change);
      time+=dt*(1-.69*rest);
      current.set(2.93*time,1+.63*walk+.79*bloom-.48*rest);
      step+=tau*dt*min(2.6,.57+speed*1.14)*walk;
      const breath=sin(time*2.37),sway=sin(step)*walk;
      const h=choose(.006,.009,.012)*sin(2*beat)*down;
      chest.scale.set(1+.012*breath*(1-down),1+.019*breath*(1-down),1);
      crown.rotation.x=crest.rotation.x*.18;
      chest.position.y=(-choose(.026,.048,.065)*rest+.016*walk*sin(2*step))*(1-down)-drop*down+h;
      neck.position.set(home.x+flex,home.y-down*(bow(home.z)+.012*cos(2*beat)),home.z+down*choose(.097,.154,.196));
      const lookBack=queen?1.084*(1-.836*walk)*(1-.421*rest)*(1-down):0;
      neck.rotation.set(-.144+.044*walk+.035*joy-.027*breath-.1*bloom+down*(.072+.035*cos(beat*2)),
        lookBack-.047*sway+down*(.127+.097*sin(beat+.48)),.047*joy+.026*sway-.074*lookBack-.38*flex,'YXZ');
      if(down||crawlWasActive){
        const {base,pos}=skinMesh;
        for(let i=0;i<footStart;i++){
          pos.setXYZ(i,base[3*i]+flex*bendSkin[i],base[3*i+1]-down*lowerSkin[i],base[3*i+2]+down*lowerSkin[i]*.799);
        }
      }
      crawlWasActive=down>0;
      eyelids.set(clamp((eyes[0].scale.y-.08)/.92),clamp((eyes[1].scale.y-.08)/.92));
      inside.visible=jaw.rotation.x>.048;
      if(inside.visible)gape(clamp(jaw.rotation.x*1.88));
      gaze.x=ease(gaze.x,state.looking&&state.look?.x?state.look.x*.117:0,change);
      gaze.y=ease(gaze.y,state.looking&&state.look?.y?state.look.y*.11:0,change);
      for(const {plume,s,j,signal} of fronds){
        const beat=sin(time*2.26-j*.685+s*.369);
        plume.rotation.z=s*(down*(j===2?.286:.075)+.054*beat+(1-j)*(.126*bloom-.114*rest)+.105*joy-.129*rest
          +.155*(s*signal.rotation.z-(queen?.42:.06)));
        plume.rotation.y=s*(-(s>0?.458:.197)*lookBack+.049*sin(time*1.89+j)+.155*walk+.16*jump-.201*bloom+.104*down);
        plume.rotation.x=.067*beat-(s>0?.485:.174)*lookBack;
      }
      for(const {chain,s} of drops){
        chain.rotation.z=-s*.18+.054*sin(time*2.9+s)+.17*sway-.17*jump*s;
        chain.rotation.x=-.127+.076*sin(time*2.077)+.19*walk;
      }
      // 尾根固定，波沿尾柄传到鳍尖，动作停止后收回。
      const {base,pos}=stream;
      const wave=time*2.52+walk*sin(step),spread=.068+.104*walk+.057*bloom;
      const floor=(.006-chest.position.y)/chest.scale.y;
      for(let i=0;i<pos.count;i++){
        const x=base[3*i],y=base[3*i+1],z=base[3*i+2],f=bendWeight[i];
        const bend=sin(wave-4.3*f);
        const undulation=down?sin(beat-4.9*f-.32):0;
        const lateral=lateralWeight[i]*flex+down*f*choose(.091,.173,.303)*undulation;
        const tx=ease(x+f*(spread*bend-.393*tail.rotation.y),coil[3*i],down)+lateral;
        const tz=ease(z+.036*f*bend,coil[3*i+2],down);
        let height=ease(y+f*(.056*cos(wave-5*f)+.128*bloom+.18*tail.rotation.x),
          coil[3*i+1]+(down?.027*f*cos(beat-4.9*f):0),down);
        if(!queen||down){
          const minHeight=floor-(queen?(1-down)*.51:0);
          if(height<minHeight+.061)height=minHeight+.061*Math.exp((height-minHeight-.061)/.061);
        }
        pos.setXYZ(i,tx,height,tz);
      }
      pos.needsUpdate=true;
      for(const {s,front,x,z,offset,paw,span,stride,sole,first,lastVertex} of feet){
        const phase=step+(front===(s===1)?0:PI), swing=max(0,sin(phase));
        const paddle=queen?sin(time*2.38+phase):0;
        const p=(crawl.phase+(front===(s===1)?0:.5)+(front?0:.036))%1;
        const swingT=clamp((p-stance)/(1-stance));
        const reach=(stance*.5-p+swingT*swingT*(3-2*swingT))*strideLength;
        const lift=sin(PI*swingT)**2;
        const dy=ease(sole+.062*swing*swing*walk+.061*jump+.048*paddle,.042+.076*lift,down);
        const dz=ease(stride-.093*cos(phase)*walk-.082*jump+.061*paddle,(front?.111:-.047)+reach,down);
        const dx=ease(span+.021*s*sway+.041*jump+(queen?.037*cos(time*2.38+phase):0),
          span+choose(.049,.087,.092)+.043*lift,down);
        paw.position.set(s*(x+dx)+offset,dy,z+dz);
        const pitch=ease((queen?(front?.698:1.61):0)+jump*.49+.229*walk*swing+.13*paddle,
          lift*(.084+.32*cos(PI*swingT)),down);
        paw.rotation.set(pitch,s*((front?.32:.94)+down*(.168-.273*lift)),0,'YXZ');
        const skin=skinMesh;
        const stretchX=paw.position.x/chest.scale.x-(s*(x+span)+offset);
        const stretchY=(dy-chest.position.y)/chest.scale.y-sole;
        for(let i=first;i<lastVertex;i++){
          const f=clamp(skin.weight.getY(i)),k=f*f*(3-2*f),elbow=4*f*(1-f)*down;
          const sourceZ=skin.base[i*3+2];
          const lower=down?bow(sourceZ)*clamp((skin.base[i*3+1]-drop-.081)/.241):0;
          skin.pos.setXYZ(i,skin.base[i*3]+stretchX*k+(down?flex*bodyBend(sourceZ)*(1-k):0)+s*.053*elbow,
            skin.base[i*3+1]+stretchY*k-down*lower*(1-k)+elbow*(.041+.029*lift),
            sourceZ+(dz-stride)*k+down*lower*.799*(1-k)+(front?-.044:.032)*elbow);
        }
      }
      skinMesh.pos.needsUpdate=true;
    }
    // 舞台、庭园和桌宠在切换品阶或离场时调用，清理随模型创建的资源。
    let disposed=false;
    const geometry=[...batches.values()].map(item=>item.geo);
    batches.clear();
    g.userData.dispose=()=>{
      if(disposed)return;
      disposed=true;
      for(const geo of geometry)geo.dispose();
      mat.dispose();voile.dispose();paint.dispose();
    };
    update(0,0);
    return {g,body,head,tail,eyes,wings,blush:[],crest,jaw,mouth,top,hand,update,crawl,
      centerY:choose(.224,.356,.66),walkYaw:facing.rotation.y,forwardYaw:facing.rotation.y+(queen?1.084:0),lift:queen?.438:0,hover:queen,localBreathing:true,
      pitchK:choose(1.19,1,.95),footprint:choose(.89,1,.87),bouncy:choose(1.24,1,.72),
      frameY:choose(.69,.85,1.125),lookK:.62,headDown:.19};
  }

  LP.axolotl = {
    label: '樱冠六角', name: '小樱', element: '水雷',
    voice: { pitch: 2100, type: 'sine' },
    egg: { shell: 0xf9b4cc, spot: 0xe2488a, glow: 0xffb4da },
    hatchLine: '啵～破壳啦！女王大人万福～',
    lines: {
      head: ['嘤～再摸一下', '皇冠别碰歪了！', '本宫今天美吗？', '今晚平抽谁？'],
      belly: ['咕噜噜…好痒', '肚皮软乎乎的吧', '别戳啦，要冒泡泡了'],
      wing: ['别揪我的腮花！', '腮花炸开啦～', '这是本宫的羽冠，轻点摸'],
      tail: ['尾巴是划水用的！', '哼，本宫转个圈给你看'],
      pet: ['咕噜噜…好舒服', '主人最好了', '再摸摸腮花这里'],
      eat: ['啊呜～好甜', '吐个泡泡谢谢你', '灵果最好吃了'],
      catch: ['平抽接住！', '这球我抽回去了！', '女王面前没有漏球']
    },

    stageNotes: {
      baby:'樱簪压着小脑袋，六朵短鳃一颤一颤。小樱拢着圆爪，拖一片粉红的小尾鳍。',
      adult:'额前冠镶绯玉，三对樱鳃渐次舒展，鳃边的珠坠随步轻摇。背鳍顺着脊背汇入长尾。',
      ascend:'绯玉映眉心，小樱踏波回眸。六枝樱鳃随水舒展，绣着花影的尾纱绕到身前。'
    },
    prepare,build
  };
})();
