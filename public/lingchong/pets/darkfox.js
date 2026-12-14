/* 玄曜九尾 · 一尾、三尾、九尾。纯几何和程序笔触，不依赖外部图片、模型或定时器。 */
(function () {
  'use strict';
  const pets = window.LingPets ||= Object.create(null);
  const TAU = Math.PI * 2;
  const { cos, sin, max, min, pow, hypot, abs } = Math;
  const clamp = x => max(0, min(1, x));
  const mix = (a,b,t) => a+(b-a)*t;
  function spline(rows,t) {
    const k=clamp(t)*(rows.length-1), i=min(rows.length-2,Math.floor(k)), u=k-i;
    const a=rows[max(0,i-1)], b=rows[i], c=rows[i+1], d=rows[min(rows.length-1,i+2)];
    return b.map((v,j) => v+.5*u*(c[j]-a[j]+u*(2*a[j]-5*v+4*c[j]-d[j]+u*(3*(v-c[j])+d[j]-a[j]))));
  }

  // 相对画稿的定形镜头：截面中心 x、y，和沿视线的深度 z。各截面都在物空间生成。
  function build(K,stage) {
    if(!['baby','adult','ascend'].includes(stage)) throw new Error('玄曜九尾没有这个形态');
    const cub=stage==='baby', young=stage==='adult', divine=stage==='ascend';
    // 幼崽的额顶、肩高和髋宽分别变化。跟成年共用网格拓扑，不缩放成年成品。
    const height=h=>cub?h<=65?h:65+(h-65)*.43+.4*max(0,h-270):young?h-.10*max(0,h-65):h;
    const frameY=cub?.685:young?.83:1;
    const cameraY=frameY*1.9;
    const { THREE:T, V }=K;
    const g=new T.Group(), body=new T.Group(), model=new T.Group();
    g.add(body); body.add(model); model.scale.setScalar(.002);
    const D=hypot(434,2680), s=434/D, c=2680/D;
    function P(x,y,z) {
      const q=608-y, h=(q*(1-c*z/D)+s*z)/(c+q*s/D);
      return V((x-561)*(1-(s*h+c*z)/D),516+h,z);
    }
    function joint(root,name,p) {
      const j=new T.Group();
      j.name=name; if(p)j.position.copy(p);
      root.add(j); return j;
    }
    const add=(a,b)=>a.clone().add(b);
    const ink=0x171929, jet=0x0b0b16, dusk=0x23243a;
    const amber=0xffbf5f, light=0xffe6ba;
    const vtx=`
      attribute vec3 pigment;
      attribute vec2 brush;
      varying vec3 dye, n, view, rootPos;
      varying vec2 uv0, props;
      #include <skinning_pars_vertex>
      void main(){
        vec3 transformed=position;
        vec3 objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed,1.);
        gl_Position=projectionMatrix*mv;
        rootPos=position;uv0=uv;props=brush;dye=pigment;view=-mv.xyz;n=normalMatrix*objectNormal;
      }`;
    // 顺截面走向的细丝用物体坐标采样，转动和摆尾时仍跟着毛流走而不粘在屏幕上。
    const frag=`
      varying vec3 dye,n,view;
      uniform float flare;
      uniform sampler2D furMap;
      varying vec2 uv0,props;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      // 粗细毛束共用随蒙皮变形的局部坐标。近看见长丝，远看只剩连续的块面。
      float grain(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      // 顶点静止时的局部坐标固定在蒙皮之下；移动镜头、转颈、屈腿时不游移。
      varying vec3 rootPos;
      // 大绺、分叉小绺、断续细毫。短锋经 mipmap 汇合，不在远处落成亮点。
      vec3 brushwork(vec2 p,float width){
        float u=p.x,v=p.y;
        float z=u+width*(.021*sin(10.*v+6.2832*u)+.007*sin(21.*v+18.8496*u));
        vec4 a=texture2D(furMap,vec2(z,.04+1.6*v));
        vec4 b=texture2D(furMap,vec2(z*2.+.13+.024*sin(7.*v+6.2832*u),.965-2.49*v),-.32);
        float fine=texture2D(furMap,vec2(z*4.+.09*sin(11.*v+6.2832*u),v*2.9+.38),-.79).a;
        float tuft=.78*a.a+.22*a.r;
        float fleece=.65*b.a+.20*a.g+.15*b.g;
        float strand=.48*fine+.26*b.b+.26*a.b;
        return vec3(tuft,fleece,strand)-.50;
      }
      vec3 velvet(vec3 base,vec3 ink,vec3 tip,float fuzz){
        float ridge=.32*ink.x+.36*ink.y+.45*ink.z;
        float shine=smoothstep(.094,.32,ridge+.42*ink.z);
        return max(vec3(.026),base*(1.+fuzz*ridge)+tip*shine*(.5+fuzz*.5));
      }
      void main(){
        vec3 N=normalize(n), V=normalize(view);
        if(dot(N,V)<0.) N=-N;
        float front=max(0.,dot(N,V)), rim=1.-front;
        float hair=props.x, t=uv0.y, glow=props.y;
        vec3 col=dye;
        float glint=.5;
        bool mane=hair<-.01, plume=hair>1.5;
        float flow=abs(hair);
        bool strandShell=glow<-0.5;float xShell=-glow-1.;glow=max(0.,glow);
        float top=max(0.,dot(N,vec3(-.57,.79,.22)));
        float cool=max(0.,dot(N,vec3(.92,.26,.23)));
        vec3 shade;
        // 侧腰先向后舒展，肩与腿的毛再沿肘、膝、飞节分流；不绕着关节画横环。
        if(hair< -1.5){
          float x=.475*rootPos.x-.88*rootPos.z, h=rootPos.y;
          float lateral=.88*rootPos.x+.475*rootPos.z+55.;
          float d=abs(lateral), nearSide=smoothstep(-36.,36.,lateral);
          float f=smoothstep(-40.,100.,x), side=smoothstep(70.,110.,d);

          // 顺着胛骨向后、沿大腿向下过渡，只混合梳理方向，不叠两套互相穿过的纹理。
          float fore=mix(.14*(h-355.),.88*(355.-h),nearSide);
          float rear=64.-82.*smoothstep(22.,159.,h)+58.*smoothstep(178.,273.,h)-40.*smoothstep(275.,402.,h);
          rear=mix(rear,82.*(smoothstep(153.,336.,h)-1.),nearSide);
          float q=x+mix(fore,rear,f)*(1.-smoothstep(283.,401.,h));
          float arch=.58+.18*cos(.009*x+.008*d);
          float u=q+arch*max(h-329.,0.)+.19*d+.012*h;
          float v=.92-.00251*h+.00062*x+.0018*x*smoothstep(435.,596.,h);
          vec3 b=brushwork(vec2(.0031*u+.43,v),.78);
          float shortFur=texture2D(furMap,vec2(u*.0087+v*.061,h*.0079+.11+x*.0041),-.53).b;
          float wool=texture2D(furMap,vec2(u*.0058,.49+x*.0031-h*.0041),-.48).a;
          b+=vec3(.34*(wool-.5),.09*(shortFur-.5),.41*(shortFur-.5));
          float nape=smoothstep(398.,556.,h);
          vec3 flick=texture2D(furMap,vec2((h+.49*x+.12*d)*.0086,.0102*x+.0022*h),-.49).gab;
          b=mix(b,b*.53+(flick-.5)*.81,nape);
          float turn=smoothstep(.07,.90,rim+.53*b.x+.38*b.y);
          float fog=1.-smoothstep(12.,377.,h);
          float shaft=smoothstep(.03,.93,.58*N.x+.66*N.y+.18*front+.23*b.y);
          float spill=side*(.57+.43*cos(.027*x+.023*h))+.26*turn;
          float crest=smoothstep(.04,.93,.49*N.x+.65*N.y+.44*wool-.16);
          vec3 base=vec3(.079,.077,.084)+.115*fog+.024*top+.018*crest;
          base+=vec3(.079,.101,.153)*(shaft*.50+spill*.32+.46*turn);
          base+=vec3(.072,.066,.059)*pow(rim,2.1)*(.49+.51*fog);
          shade=velvet(base,b,vec3(.093,.102,.136),1.16);
          shade+=vec3(.53,.43,.315)*pow(rim,3.2)*(.19+.49*max(-N.x,0.)+.24*fog);
          shade+=vec3(.011,.016,.034)*smoothstep(.03,.72,shaft+.33*b.y-.28)*smoothstep(325.,571.,h);
        }else if(mane&&glow<.69){
          // 灰绒在颌下散开，贴着胸骨向下偏转。颜色跨越原毛瓣分界，
          // 各毛绺只贡献自己的笔触和背光，减弱深色底绒上的硬亮边。
          float y=rootPos.y, z=rootPos.z;
          float X=rootPos.x+201.+26.*sin((y-345.)*.020);
          float mid=1.-smoothstep(3.,84.,abs(X));
          float throat=mid*smoothstep(246.,423.,z)*smoothstep(188.,415.,y);
          float lower=1.-smoothstep(125.,496.,y);
          float lane=.75*uv0.x+.037*hair+.015*sin(9.*t+uv0.x*6.283);
          vec3 b=brushwork(vec2(lane,t),.6);
          float open=texture2D(furMap,vec2(lane*1.22+.12,t*1.46+.33),-.42).a;
          float fine=texture2D(furMap,vec2(lane*3.13+.020*open+.10,t*3.41+.51),-.73).b;
          float tear=.43*b.z+.41*b.y+.33*(fine-.5)+.39*(open-.5);
          if(strandShell && abs(xShell-.5)>.328+.42*tear+.040*sin(lane*283.+t*13.))discard;
          b+=vec3(.66*(open-.5),.40*(fine-.5),.58*(fine-.5));
          float cap=smoothstep(.057,.38,tear)*(.49+.51*open);
          float lift=smoothstep(.14,.81,t+.31*b.x);
          float white=clamp(.20*smoothstep(.10,.23,dye.r)+.80*throat,0.,1.);
          float blue=smoothstep(.055,.108,dye.b-dye.r);
          vec3 base=vec3(.070,.073,.086)+.014*top+.023*lower;
          base+=vec3(.063,.088,.145)*(.20+.67*blue+.36*cool)*(.23+.77*lift);
          base+=vec3(.088,.09,.115)*(.72*rim*rim+.32*top)*(.54+.46*lift);
          base+=vec3(.207,.201,.220)*white*(.56+.59*lift);
          vec3 p=velvet(base,b,vec3(.090,.10,.126),1.05);
          p+=vec3(.248,.221,.199)*pow(rim,2.2)*lift*(.61+.62*b.x);
          p+=vec3(.060,.067,.095)*cap*(.23+white*.69+lift*.42);
          // 颊后这几绺搭住肩峰，暗根与身体分色一致，转身时不出现深色硬茬。
          float mantle=smoothstep(-110.,-45.,rootPos.x)*smoothstep(401.,548.,y);
          p+=vec3(.057,.062,.084)*mantle*(.40+.44*open+.37*b.z);
          float scattered=smoothstep(.65,.98,rim+.18*tear)*smoothstep(.18,.67,t);
          p+=vec3(.151,.123,.082)*scattered*(.70+.68*b.z);
          if(strandShell)p*=.91+.20*open;
          p+=vec3(.109,.098,.105)*smoothstep(.23,.94,rim)*lift*(.36+.38*lower+.52*b.z);
          shade=p;
        }else if(hair>.01 && !plume && glow<.45 && abs(hair-.87)>.005){
          // 鼻梁与眼下由深向浅。毛尖在颊侧散开，保留原来的眼、额纹、耳饰。
          vec3 b=brushwork(vec2(uv0.x*hair+.21,t),.50);
          float pale=hair>.83?smoothstep(-2.,29.,-rootPos.y-.127*rootPos.z+13.*b.x+9.*b.y):0.;
          float side=smoothstep(.1,.82,rim);
          float light=smoothstep(.22,.38,dye.r);
          vec3 base=vec3(.082,.081,.093)+.036*top+.026*side;
          base+=vec3(.055,.069,.11)*(.2+.65*cool+.3*top+.42*rim);
          base+=vec3(.145,.116,.094)*pow(rim,1.92)+.343*max(pale,.75*light);
          vec3 p=velvet(base,b,vec3(.071,.077,.089),.98);
          shade=p;
        }else{
          // 金梢、细金丝、眼与花瓣沿用原来的调色和高光，黑毛不重复计算这一路。
          if(flow>.01){
            float arc=uv0.x+.009*sin(t*7.+uv0.x*25.13)+.023*sin(t*5.+uv0.x*18.85);
            float g=arc*min(flow,1.0)*378.;
            vec3 marks=texture2D(furMap,vec2(arc*min(flow,1.)+.48*hair,t),-.41).rgb;
            float brush=.48*marks.r+.52*grain(vec2(g*.14,t*6.7));
            float fibre=.27*marks.b+.73*grain(vec2(g,t*13.4));
            float wave=.39*marks.g+.61*grain(vec2(g*.33,t*12.7));
            float strand=.32*brush+.37*fibre+.31*wave;
            glint=.22*brush+.27*fibre+.34*strand+.17*wave;
            col*=.70+.49*strand;
            col+=vec3(.014,.019,.027)*smoothstep(.54,.91,strand);
            if(mane||plume){
              // 异色绺片用笔触分出二级绒线，不在每根上描轮廓。
              float clump=grain(vec2(g*.026,t*3.+.15*wave));
              float split=.36*clump+.34*brush+.30*wave;
              float mist=.63*fibre+.28*wave+.09*brush;
              if(strandShell&&abs(xShell-.5)>.287+.46*mist) discard;
              col+=vec3(.17,.17,.19)*smoothstep(.50,.90,mist)*(.48+clump);
              float edgeLight=smoothstep(.57,.87,split);
              col*=.51+.83*split;
              col+=vec3(.106,.108,.125)*edgeLight;
              glint=.22*glint+.78*split;
              if(mane)col*=mix(vec3(.69,.66,.68),vec3(1.09,1.08,1.11),smoothstep(.035,.72,t));
            }
            if(plume){
              float outer=step(2.275,hair);
              float kind=hair-.29*outer-2.;
              float gold=t+(.092*wave+.080*brush+.120*fibre-.142)+.059*rim+.011*outer+.263*kind;
              float a=smoothstep(.602,.903,gold);
              vec3 tip=mix(vec3(.79,.49,.21),vec3(1.,.86,.58),smoothstep(.711,.941,gold));
              float dust=hash(floor(vec2(g*.75,t*213.)));
              float spark=step(.976,dust)*smoothstep(.39,.66,t);
              a=max(max(a,spark),flare*smoothstep(.65,.86,t)*(.29+.65*strand));
              col=mix(col,tip*(.74+.45*fibre),a);
              glow=max(glow,a*.82);
              col+=vec3(.17,.11,.07)*flare*smoothstep(.73,.92,t);
            }
          }
          float edge=pow(rim,3.8);
          float beam=.71+.53*glint;
          shade=col*(.52+.61*top+.27*front+.24*glint);
          shade+=vec3(.058,.071,.139)*pow(cool,5.)*beam*(mane?.43:1.);
          shade+=vec3(.097,.107,.144)*pow(top,6.)*beam*(mane?.58:1.);
          shade+=vec3(.015,.017,.024)*smoothstep(.56,.74,glint)*front;
          vec3 border=mix(vec3(.42,.55,.88),vec3(1.,.79,.55),smoothstep(-.4,.48,-N.x+.3*N.y));
          if(mane) border=vec3(.48,.51,.72);
          float edgeDose=mane?.089:plume?.29:.65;
          shade+=border*(edge*edgeDose+.018*rim)*(.35+1.00*glint);
          if(hair>.01)shade+=vec3(.08,.063,.040)*smoothstep(.76,.97,top)*smoothstep(.33,.90,glint);
          if(plume){
            // 每条尾有自己的梳理起点与弯势；脊线高光在中部断开，先汇合再分锋。
            // 最后短段和所有细金丝保持第四版原来的材质、发光与闪点。
            float shift=hair*7.923;
            float lane=uv0.x+shift+.023*sin(shift*6.+t*9.);
            vec3 b=brushwork(vec2(lane,1.22*t),1.);
            float nib=texture2D(furMap,vec2(2.048*lane+.031*sin(7.*lane+19.*t),t*3.87),-.60).b;
            float fledged=texture2D(furMap,vec2(lane*1.45+t*.19,t*3.3),-.87).a;
            b+=vec3(.05,.12,.43)*(nib-.5)+vec3(.28,.11,.14)*(fledged-.5);
            float side=.5+.5*cos(uv0.x*6.283+2.*sin(t*4.+shift));
            float breakUp=.52+.48*sin(shift*3.+t*16.+side*2.15+.68*b.x);
            float sky=clamp(.64*rim+.25*side+.30*breakUp+.23*b.x,0.,1.);
            float cloud=smoothstep(.1,.96,sky)*(.55+.45*breakUp);
            vec3 base=vec3(.104,.103,.114)+.008*side+.015*top;
            base+=vec3(.065,.082,.130)*cloud;
            base+=vec3(.148,.149,.166)*pow(rim,1.68);
            base*=.87+.13*smoothstep(.07,.48,t);
            vec3 brushed=velvet(base,b,vec3(.070,.082,.114),.97);
            shade=mix(brushed,shade,max(smoothstep(.49,.705,t),smoothstep(.006,.27,glow)));
          }
        }
        gl_FragColor=vec4(mix(shade,col,glow),1.);
      }`;
    // 在局部 UV 中梳三层错长的弧形笔触。贴图只储存相对明暗和遮盖，
    // 不含角色轮廓；缩小时用 mipmap 合并细线，避免展尾时像素闪烁。
    const W=256,H=128;
    const brushBytes=new Uint8Array(W*H*4).fill(128);
    let seed=712169;
    const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(const [ch,count,wide,len] of [[0,85,11,82],[1,285,3.8,45],[2,880,1.3,36]]){
      for(let i=0;i<count;i++){
        const start=noise()*W, y0=Math.floor(noise()*(H+len)-len*.7);
        const length=Math.floor(len*(.35+.8*noise())), wind=noise()*TAU;
        const arc=(noise()-.5)*5, stop=min(H,y0+length);
        const power=(noise()-.49)*(ch===2?310:ch===1?184:123);
        for(let y=max(y0,0);y<stop;y++){
          const t=(y-y0)/length, fall=sin(t*Math.PI);
          const x=start+arc*fall+2.7*sin(y*.051+wind);
          const radius=.56+(.7+.24*cos(wind))*wide*fall;
          for(let j=Math.ceil(x-radius);j<=x+radius;j++){
            const k=((y*W+(j&(W-1)))*4)+ch, norm=(j-x)/radius;
            brushBytes[k]=max(0,min(255,brushBytes[k]+power*fall*(1-norm*norm)));
          }
        }
      }
    }
    // 原图的黑毛不是整条贯通的高光：每绺有一处蓬松的亮肩，
    // 阴面埋进底绒，上层的细锋先后收束。把它们画进原贴图的空闲 A 通道。
    // RGB 仍为原来的金梢笔触；四通道共享同一套 mip，不另请求贴图。
    for(let i=0;i<206;i++){
      const origin=noise()*W, row=Math.floor(noise()*(H+32))-23;
      const span=11+noise()*23, width=3+noise()*11;
      const bend=(noise()-.5)*17, lean=(noise()-.5)*20;
      const tint=noise()>.52?1:-1;
      for(let j=0;j<7;j++){
        const w=j===0?width:j===1?.36*width:.55+noise()*1.04;
        const x0=j===0?0:j===1?.55*width:(noise()-.5)*width*1.83;
        const start=j===0?0:.35*noise(), end=j===0?1:.54+.50*noise();
        const drift=(noise()-.5)*.51*width;
        const power=tint*(j===0?43:j===1?-55:j===2?81:(noise()-.59)*156);
        for(let y=max(0,Math.ceil(row+span*start));y<min(H,row+end*span);y++){
          const t=(y-row)/span,q=(t-start)/(end-start), plume=t*(1-t)*4;
          const fall=4*q*(1-q), radius=.52+w*fall*(1.17-.6*q);
          const center=origin+lean*t+(bend+x0)*plume+drift*t;
          for(let x=Math.ceil(center-radius);x<=center+radius;x++){
            const k=(y*W+(x&(W-1)))*4+3,d=(x-center)/radius;
            brushBytes[k]=max(0,min(255,brushBytes[k]+power*fall*(1-d*d)));
          }
        }
      }
    }
    const strokes=new T.DataTexture(brushBytes,W,H,T.RGBAFormat);
    strokes.wrapS=T.RepeatWrapping;strokes.wrapT=T.MirroredRepeatWrapping;
    strokes.minFilter=T.LinearMipmapLinearFilter;strokes.magFilter=T.LinearFilter;
    strokes.generateMipmaps=true;strokes.needsUpdate=true;
    const coat=new T.ShaderMaterial({vertexShader:vtx,fragmentShader:frag,side:T.DoubleSide});
    coat.uniforms.flare={value:0};
    const coatTails=coat.clone();coatTails.skinning=true;
    coat.uniforms.furMap=coatTails.uniforms.furMap={value:strokes};
    // 同一刚性部位的毛束、眼线和亮边均合并成一笔绘制。九尾共用一张 27 骨蒙皮。
    function batch(articulated=false) {
      let bone=0;
      const knit=[], scaffold=[];
      const pos=[], idx=[], rgb=[], uv=[], inkData=[], links=[], weights=[], seams=[];
      function grid(uN,vN,sample,wire,join) {
        const base=pos.length/3, stride=uN+1;
        for(let j=0;j<=vN;j++) for(let i=0;i<=uN;i++){
          const u=i/uN,v=j/vN;
          const [p,col,hair=0,glow=0,tx=u,ty=v,influence=1]=sample(u,v);
          if(i===uN){
            const k=3*(base+j*stride);
            if(abs(p.x-pos[k])+abs(p.y-pos[k+1])+abs(p.z-pos[k+2])<.001)seams.push(k,pos.length);
          }
          pos.push(p.x,p.y,p.z);
          rgb.push((col>>16&255)/255,(col>>8&255)/255,(col&255)/255);
          uv.push(tx,ty); inkData.push(hair,glow);
          if(articulated){
            links.push(0,bone,0,0);
            weights.push(1-influence,influence,0,0);
            if(join) {
              // 肩髋边界直接复用躯干的顶点和权重，不留重合的独立开口。
              const n=pos.length/3-1;
              knit[n]=i===uN?knit[n-i]:n;
              if(!j&&join.hem){
                const [row,column]=join.hem[i%uN];
                knit[n]=row*stride+column;
              }
            }
          }else if(wire){
            const f=clamp((ty-.20)/.64)*2;
            links.push(wire.index,wire.index+1,wire.index+2,0);
            weights.push(max(0,1-f),1-abs(f-1),max(0,f-1),0);
          }
          if(i&&j&&!join?.skip?.(j,i)) {
            const k=base+j*stride+i;
            if(join?.reverse)idx.push(k-stride-1,k,k-stride,k-stride-1,k-1,k);
            else idx.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
          }
        }
      }
      function sweep(rows,color,segments=12,sides=8,hair=.4,glow=0,wire,vertical=false) {
        const frames=[];
        rows=rows.map(([x,y,z,w,h=w])=>[x,y,z,w,h]);
        for(let j=0;j<=segments;j++) {
          const t=j/segments, r=spline(rows,t);
          const dt=wire?.plume ? .067 : .012;
          const p=V(...r), delta=V(...spline(rows,t+dt)).sub(V(...spline(rows,t-dt))).normalize();
          const w=vertical ? V(0,1,0).addScaledVector(delta,-delta.y).normalize() : V(-delta.y,delta.x,0).normalize();
          if(wire?.edges)w.copy(V(...spline(wire.edges,t)));
          const h=V().crossVectors(delta,w).normalize();
          frames.push({p,w:wire?.edges?w:w.multiplyScalar(max(.04,r[3])),h:h.multiplyScalar(max(.04,r[4]??r[3]))});
        }
        // 沿中心线局部圆整内弯，避免厚尾在急转处露出折环；根和尖不移动。
        if(wire?.plume)for(let pass=0;pass<2;pass++){
          const smooth=frames.map((f,i)=>{
            if(!i||i===segments)return f;
            const blend=k=>f[k].clone().multiplyScalar(.50).addScaledVector(frames[i-1][k],.25).addScaledVector(frames[i+1][k],.25);
            return {p:blend('p'),w:blend('w'),h:blend('h')};
          });
          frames.splice(0,frames.length,...smooth);
        }
        grid(sides,segments,(u,v)=>{
          const a=u*TAU, f=frames[Math.round(v*segments)];
          const billow=wire?.plume ? 1+.030*sin(a*5+v*7+wire.index)+.022*sin(a*3+v*10)+.021*cos(a*7-v*4) : 1;
          const p=f.p.clone().addScaledVector(f.w,cos(a)*billow).addScaledVector(f.h,sin(a)*billow);
          return [p,typeof color==='function'?color(v,cos(a),sin(a)):color,hair,glow,u,wire?mix(wire.from,wire.to,v):v];
        },wire);
        return frames;
      }
      function petal(rows,color,segments=10,sides=7,hair=.34,glow=0) {
        return sweep(rows.map(([x,y,z,...r])=>[...P(x,y,z).toArray(),...r]),color,segments,sides,hair,glow);
      }
      function oval(center,x,y,z,col,glow=0,sides=10,n=6) {
        grid(sides,n,(u,v)=>{
          const b=Math.PI*(v-.5), a=u*TAU, w=cos(b);
          const point=add(center,V(x*w*cos(a),y*sin(b),z*w*sin(a)));
          return [point,col,0,glow];
        });
      }
      function finish(parent,name,part='belly',offset=V()) {
        if(articulated){
          for(let i=0;i<idx.length;i++){
            const k=idx[i];
            if(knit[k]!==undefined)idx[i]=knit[k];
          }
          // 只在肩、腹股沟和大腿上部顺邻环磨平折线，保留腕骨与飞节折角。
          for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
            const n=idx[i+k], j=idx[i+(k+1)%3];
            if(knit[n]===undefined||pos[3*n+1]<88)continue;
            (scaffold[n]??=new Set()).add(j);
          }
          for(let pass=0;pass<4;pass++){
            const src=pos.slice();
            scaffold.forEach((adj,n)=>{
              const f=.13+.33*clamp((src[n*3+1]-240)/92);
              for(let k=0;k<3;k++){
                let sum=0;adj.forEach(j=>{sum+=src[3*j+k];});
                pos[3*n+k]=mix(src[3*n+k],sum/adj.size,f);
              }
            });
          }
        }
        const geo=new T.BufferGeometry();
        const attr=(name,values,n)=>geo.setAttribute(name,new T.Float32BufferAttribute(values,n));
        attr('position',pos,3);attr('pigment',rgb,3);attr('brush',inkData,2);attr('uv',uv,2);
        geo.setIndex(idx);geo.computeVertexNormals();
        const normals=geo.attributes.normal.array;
        for(let i=0;i<seams.length;i+=2){
          const a=seams[i],b=seams[i+1];
          const n=V().fromArray(normals,a).add(V().fromArray(normals,b)).normalize();
          n.toArray(normals,a);n.toArray(normals,b);
        }
        geo.translate(-offset.x,-offset.y,-offset.z);
        if(links.length){
          geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(links,4));
          attr('skinWeight',weights,4);
        }
        const m=links.length?new T.SkinnedMesh(geo,coatTails):new T.Mesh(geo,coat);
        m.name=name;m.userData.part=part;parent.add(m);return m;
      }
      return {grid,sweep,petal,oval,finish,link:i=>{bone=i;}};
    }

    // 原画主镜头下逐尾取形。截面左右两条边线独立取样，内弧在回锋处
    // 比外弧先收，避免用恒宽圆管弯出硬折。第五项是实际纵深，并非屏幕层序。
    // 初生单尾蓬大，重心在靠地的下弧；成年三尾贴近水面，从髋后分左右绕开耳尖。
    // 这两阶以本地空间里的中心、宽度、厚度造型；化形才将长尾展开到天幕。
    const plumes=cub ? [
      [[52,309,-205,48,42],[122,277,-257,65,56],[198,264,-287,86,79],[280,291,-286,102,92],
       [345,352,-261,109,91],[365,429,-226,98,86],[344,503,-181,79,71],[292,551,-145,53,54],
       [225,567,-131,29,33],[180,551,-105,13,16],[149,519,-83,.18,.28]]
    ] : young ? [
      [[22,432,-287,60,48],[-77,404,-329,75,65],[-198,332,-403,86,74],
       [-319,292,-459,90,83],[-441,301,-472,86,80],[-538,357,-460,75,71],
       [-579,440,-439,58,53],[-582,510,-375,32,29],[-557,575,-316,15,14],[-510,613,-277,.12,.19]],
      [[94,510,-293,59,53],[159,581,-382,78,62],[227,649,-471,92,76],
       [201,736,-539,91,78],[161,796,-615,75,67],[146,855,-635,55,46],
       [157,909,-619,29,26],[196,953,-568,11,10],[252,973,-516,.13,.2]],
      [[149,431,-242,61,62],[239,397,-223,82,73],[347,382,-217,90,81],
       [444,403,-196,102,81],[519,488,-134,92,79],[532,582,-84,70,62],
       [502,658,-71,48,44],[444,701,-95,27,25],[381,707,-147,10,9],[346,687,-218,.18,.21]]
    ] : [
      // 低左：肩后低扫，细锋朝里上挑。
      [[529,664,521,561,-297],[438,691,424,568,-321],[354,721,321,588,-334],
       [253,733,217,636,-325],[190,757,153,640,-310],[134,766,115,655,-288],
       [83,756,97,679,-260],[44,732,74,689,-242],[29,702,55,681,-222],
       [28,671,45,671,-211],[37,638,44,641,-205],[58,612,58,612,-197]],
      // 左外：尾腹低垂，向上绕肩，再反向压低尾锋。
      [[502,645,528,515,-363],[393,633,431,480,-478],[307,609,333,463,-563],
       [203,576,252,426,-632],[143,542,201,383,-662],[110,473,158,355,-678],
       [93,433,109,348,-683],[61,416,58,361,-718],[32,423,25,389,-740],
       [18,440,4,419,-756],[11,453,3,452,-771],[9,477,9,477,-779]],
      // 左中：肩颈上方折返的短浪。
      [[479,617,572,563,-323],[395,518,516,449,-335],[357,463,462,368,-327],
       [287,422,379,341,-308],[225,373,340,309,-275],[199,306,325,255,-253],
       [187,268,283,217,-248],[163,248,216,203,-236],[142,249,163,210,-219],
       [119,258,122,234,-211],[98,276,95,264,-207],[85,299,85,299,-198]],
      // 左冠：掠过左耳，压向外再回内，在末端拖长扫向左下。
      [[494,576,590,500,-425],[427,494,565,424,-525],[411,411,536,350,-614],
       [347,336,478,286,-693],[330,257,462,213,-770],[343,200,464,165,-811],
       [351,156,445,123,-831],[340,124,396,94,-800],[319,107,333,84,-738],
       [283,101,278,86,-674],[248,108,243,99,-621],[216,126,214,119,-572],[194,151,194,151,-522]],
      // 中冠：反 S 形长尾。左侧收进转折时，右侧仍沿高处向外铺开。
      [[520,536,623,556,-459],[524,468,641,486,-543],[519,424,643,409,-631],
       [482,351,622,333,-743],[463,278,619,261,-865],[484,209,655,200,-953],
       [542,151,684,148,-1005],[570,112,661,91,-1042],[559,70,630,56,-1059],
       [525,39,585,26,-1038],[491,24,525,11,-997],[454,24,464,15,-965],[424,38,424,38,-933]],
      // 右冠：窄腰细挑，薄锋扫过月边。
      [[572,512,670,572,-401],[597,438,692,492,-486],[629,361,736,416,-558],
       [677,291,811,348,-601],[681,245,835,252,-623],[692,196,816,204,-592],
       [722,161,819,165,-569],[774,127,835,139,-525],[830,110,862,123,-486],
       [875,112,882,121,-454],[914,122,911,127,-425],[938,145,938,145,-407]],
      // 右中：至远端陡升，外侧细锋垂下。
      [[605,538,705,600,-409],[659,463,758,555,-489],[754,405,823,525,-569],
       [812,381,915,475,-639],[836,344,951,405,-695],[846,285,958,343,-728],
       [877,240,967,290,-752],[922,215,985,259,-781],[975,208,1014,248,-813],
       [1031,222,1038,249,-852],[1067,253,1058,262,-884],[1080,299,1080,299,-897]],
      // 右外：圆阔横扫后上提，与右中之间保留一笔月白。
      [[665,532,692,661,-319],[742,517,752,651,-331],[819,521,808,660,-345],
       [881,530,900,676,-367],[915,512,1002,635,-396],[931,476,1038,566,-435],
       [960,434,1040,497,-479],[998,404,1058,457,-523],[1050,399,1080,445,-565],
       [1099,419,1099,451,-603],[1122,458,1110,462,-635],[1115,496,1115,496,-654]],
      // 低右：沿髋外压沉，重心在下半部，长弧回勾。
      [[734,597,658,692,-284],[803,631,674,743,-340],[856,679,729,822,-404],
       [900,693,823,869,-476],[959,695,932,862,-575],[987,679,1027,802,-647],
       [1004,654,1074,738,-701],[1027,624,1072,679,-737],[1052,604,1072,638,-772],
       [1071,596,1080,612,-797],[1096,592,1097,599,-816],[1128,595,1128,595,-832]]
    ];
    const tails=batch(), chains=[], axes=[], turns=33;
    for(const [i,p] of plumes.entries()) {
      const base=divine?[[...P(612+(i-4)*6,626,-242).toArray(),53,57]]:
        [[...(cub?[42,343,-163,39,45]:[74+(i-1)*11,457,-201,49,47])],...p];
      const edges=[];
      if(divine)p.forEach(([ax,ay,bx,by,z],j)=>{
        const lift=[.004,.012,.079,.102,.127,.10,.079,.018,0][i];
        const a=P(ax,ay-lift*max(0,535-ay),z), b=P(bx,by-lift*max(0,535-by),z);
        const axis=a.clone().sub(b).multiplyScalar(.5);
        const mid=a.add(b).multiplyScalar(.5);
        const radius=axis.multiplyScalar(1+.058*sin(j*Math.PI/(p.length-1))).length();
        if(!j)edges.push(axis.clone().setLength(40).toArray());
        if(j===p.length-1)axis.copy(V(...edges[j])).setLength(.2);
        edges.push(axis.toArray());
        base.push([...mid.toArray(),radius,radius*(.91+.08*cos(i*2.7+j*.64))]);
      });
      const wire={index:i*3,from:0,to:1,plume:true,edges:divine?edges:null};
      const tone=[2.19,2.01,2.06,2.23,2.17,2.10,2.22,2.13,2.07][i];
      const line=tails.sweep(base,(t,w,h)=>t<.22?0x0d0e17:h<-.38?0x10111c:
        w>.47?0x232332:i%2?0x1d1b25:0x1a1924,turns,10,tone,0,wire);
      axes.push(line);
      const chain=[];
      for(let j=0;j<3;j++){
        const bone=new T.Bone();
        bone.name='九尾.'+(i+1)+'.'+['根','腰','梢'][j];
        const d=j*11;
        bone.position.copy(line[d].p);if(j)bone.position.sub(line[d-11].p);
        if(j)chain[j-1].add(bone);
        chain.push(bone);
      }
      chains.push(chain);
      // 同一弯道的绺尖分开收锋，长绺护住外弧，短绺沿内弯向回挑。
      // 顶点取自相邻尾截面，与主尾使用同一蒙皮坐标，不做第二套动画。
      for(let k=0;k<23;k++){
        const seed=i*21.57+k*14.19, coin=sin(seed), roll=cos(seed*.43);
        const outer=k<9, tuft=k>=15, thin=k>=19;
        const start=tuft?.641+.13*coin:outer?.235+.060*k+.046*roll:.26+.054*(k-9)+.068*roll;
        const end=tuft?1:min(.943,start+.204+.052*coin);
        const a=outer||tuft?(k%2?Math.PI:0)+.21*coin:1.55+(.17+.86*cos(k*8.4+i*.44));
        const width=thin?.029:tuft?.18+.058*roll:outer?.245+.08*coin:.34+.096*roll;
        const reach=thin?13+10*roll:tuft?11+8*roll:outer?9+7*roll:4;
        const col=thin?(k%3?0xffdda4:0xd9b57a):k%4===0?0x181923:k%3?0x1e1e2d:0x252535;
        const steps=thin?8:tuft?10:6;
        tails.grid(thin?1:2,steps,(u,t)=>{
          const s=mix(start,end,t), j=s*turns, n=Math.floor(j);
          const f=line[n],g=line[min(turns,n+1)];
          const v=f.p.clone().lerp(g.p,j-n),w=f.w.clone().lerp(g.w,j-n),h=f.h.clone().lerp(g.h,j-n);
          const taper=sin(t*Math.PI), x=u*2-1;
          const ang=a+.25*sin(seed+t*3.25)+.33*coin*t+width*x*taper;
          const irr=.75+.31*t+.13*taper-(thin?0:.08*x*x*taper);
          const outward=w.multiplyScalar(cos(ang)).addScaledVector(h,sin(ang));
          const lift=tuft?pow(t,1.9):pow(t,2.45);
          v.addScaledVector(outward,irr);
          if(tuft) {
            const loose=line[turns-4].w.clone().normalize();
            v.addScaledVector(loose,(k%2?-1:1)*((reach+7)*taper*t+reach*lift*.5));
            v.addScaledVector(line[turns].p.clone().sub(line[turns-1].p),lift*(.48+1.25*coin));
            if(thin)v.addScaledVector(loose,x*.76*taper);
          }else v.addScaledVector(outward.normalize(),lift*reach);
          return [v,col,thin?0:tone+.29,thin?.73:-1-u,u*.14+i*.047+k*.101,s];
        },wire);
      }
    }
    const fan=tails.finish(model,cub?'玄曜·一尾':young?'玄曜·三尾':'玄曜·九尾','tail');
    chains.forEach(nodes=>fan.add(nodes[0]));
    g.updateMatrixWorld(true);
    fan.bind(new T.Skeleton(chains.flat()));
    fan.frustumCulled=false;
    const tail=joint(model,'展尾');
    const trunk=batch();
    trunk.petal([[419,724,95,96,129],[370,655,177,154,157],[345,605,240,138,121],
      [346,565,278,108,93],[359,496,274,58,66]],ink,15,12,.87);
    // 胸前深绒先接到肩和腿。余下的毛绺有独立的发根、厚度和卷梢，
    // 从颊后绕肩回卷，而不是在胸口并排悬几片带金边的硬瓣。
    const undercoat=[
      [[339,544,246,61],[295,602,242,115,98],[263,705,244,97,82],[277,795,222,70,53],[328,919,164,.4]],
      [[390,562,218,58],[433,619,215,100,92],[458,707,211,89,80],[430,805,202,56,39],[398,874,152,.4]],
      [[362,584,312,71],[345,650,314,117,91],[311,753,310,88,68],[298,825,268,53,51],[329,910,237,.4]],
      [[308,549,221,43],[247,581,197,54],[202,624,154,42],[177,665,117,15],[138,679,102,.2]],
      [[397,541,174,60],[469,558,147,58],[518,593,116,43],[562,606,88,20],[600,592,35,.4]]
    ];
    undercoat.forEach(p=>trunk.petal(p,0x10111c,11,7,-.61));
    // 左胛的大浪向外翻，右胛从肩峰向前划弧，中央灰绒偏左回落到胸骨。
    const groom=[
      [[284,554,252,31],[262,581,261,53],[221,614,239,41],[183,641,215,27],[139,657,185,10],[109,688,164,.2]],
      [[304,561,263,29],[260,603,297,48],[207,651,285,58],[175,713,265,32],[189,752,221,13],[219,784,225,.2]],
      [[311,577,273,31],[278,625,331,51],[238,664,317,46],[227,727,289,36],[252,786,256,17],[241,831,212,.2]],
      [[294,622,292,22],[244,681,328,47],[244,754,339,41],[271,801,302,26],[279,853,270,12],[249,893,240,.2]],
      [[293,581,285,28],[256,661,337,42],[282,742,368,41],[315,796,331,32],[307,858,272,18],[327,940,208,.2]],
      [[418,541,204,21],[466,572,217,48],[498,616,200,40],[504,673,188,28],[542,711,135,13],[541,766,94,.2]],
      [[409,560,224,31],[445,605,268,51],[494,674,255,41],[508,746,227,35],[495,805,198,16],[462,862,170,.2]],
      [[417,571,253,27],[448,605,296,49],[465,663,327,51],[449,707,326,33],[378,742,305,24],[346,803,286,.2]],
      [[459,633,235,26],[456,686,298,48],[449,743,305,35],[427,791,268,31],[435,841,252,18],[467,887,215,.15]],
      [[408,620,322,24],[409,686,374,47],[384,724,358,47],[352,777,354,33],[354,831,288,18],[373,859,259,.2]],
      [[332,578,283,24],[299,624,360,33],[278,667,381,36],[282,722,358,20],[295,764,329,10],[281,813,314,.2]],
      [[344,585,330,31],[358,613,396,53],[341,647,409,52],[310,680,422,39],[288,721,411,20],[306,776,376,.2]],
      [[383,582,309,20],[392,627,372,37],[366,683,401,42],[316,729,415,31],[298,792,390,16],[324,850,351,.2]],
      [[408,559,295,23],[432,595,369,29],[423,639,397,28],[383,672,412,21],[334,696,418,10],[304,742,413,.2]]
    ];
    const dark=[0x141522,0x171929,0x191b2a,0x10111c,0x1d1b2c];
    const blue=[0x24283d,0x292f45,0x373950,0x1c2032];
    const grey=[0x353544,0x42404f,0x444152,0x2c2d39,0x35323f];
    groom.forEach((p,i)=>{
      if(cub&&![1,2,3,5,6,7,10,11,12,13].includes(i)||young&&[0,4,8].includes(i))return;
      const soft=i===11||i===12;
      const palette=soft?grey:i===7||i===2?blue:dark;
      const line=trunk.petal(p,(v,w)=>v<.15||w<-.63?0x10101b:palette[(i+2)%palette.length],13,6,-.52);
      // 包覆体积的凹弧绺片，内侧埋入深色底绒，末端放开；长短、开合与卷向逐一错开。
      const count=soft?7:5;
      for(let j=0;j<count;j++){
        const seed=i*7.9+j*14.23, a=sin(seed), b=cos(seed*.72), short=j===2||j===4;
        const s0=.028+.084*j+.074*b, s1=min(.972,s0+.54+.122*a+(short?-.19:.11));
        const arc=j===0?.14:j===1?2.96:1.55+.58*cos(j*2.9+i*.27);
        const col=soft?grey[(i+j)%5]:j===0||j===1?(i%4?dark[(i+j)%5]:blue[(i+j)%4]):palette[(i+j)%palette.length];
        const w=(short?.31:.58)+.13*a;
        trunk.grid(2,9,(u,t)=>{
          const s=clamp(mix(s0,s1,t)), h=s*13, k=Math.floor(h), x=2*u-1;
          const q=line[k],r=line[min(13,k+1)], height=sin(Math.PI*t);
          const f=q.p.clone().lerp(r.p,h-k), n=q.w.clone().lerp(r.w,h-k), m=q.h.clone().lerp(r.h,h-k);
          const theta=arc+.48*sin(t*3.4+seed*.29)+w*x*height;
          const normal=n.multiplyScalar(cos(theta)).addScaledVector(m,sin(theta));
          f.addScaledVector(normal,.69+.47*t+.18*height-.17*x*x*height);
          f.addScaledVector(normal.normalize(),pow(t,1.9)*(8+7*b));
          f.x+=pow(t,3)*a*18;f.y-=pow(t,2.4)*(19+16*b);
          return [f,col,-.68,-1-u,.24*u+seed*.057,s];
        });
      }
    });
    // 由颈窝向胸口梳出的两层细灰毫和肩缘挑开的游丝。
    // 端点刻意越过主体，转侧面仍是立体的起伏，而不是描金线。
    const wisps=[
      [[293,555,292],[246,578,283],[180,601,222],[176,627,226],[157,648,217],[131,651,207]],
      [[268,561,289],[242,595,305],[195,630,303],[164,665,264],[166,701,235],[190,735,230]],
      [[242,630,284],[186,678,306],[170,731,285],[183,775,270],[196,792,241],[182,802,221]],
      [[227,690,337],[218,737,347],[248,778,317],[265,828,275],[247,878,262],[221,891,222]],
      [[258,699,345],[275,762,356],[315,816,324],[302,887,282],[315,928,241],[331,956,227]],
      [[429,553,239],[470,584,273],[503,631,257],[512,684,244],[558,709,179],[585,695,127]],
      [[438,554,280],[461,593,322],[458,627,366],[415,664,399],[353,686,424],[308,716,419]],
      [[428,600,286],[457,652,346],[452,694,373],[406,725,361],[373,769,359],[379,814,344]],
      [[461,647,293],[489,701,307],[485,751,300],[461,784,271],[460,832,223],[473,851,196]],
      [[481,622,241],[506,660,245],[531,725,214],[529,790,176],[508,826,155],[487,830,129]],
      [[359,592,379],[345,634,448],[310,669,456],[283,704,439],[286,748,411],[304,781,392]],
      [[374,595,376],[363,635,450],[330,677,463],[302,699,434],[292,744,419],[302,806,386]],
      [[388,606,378],[374,671,437],[337,722,429],[302,766,418],[306,815,382],[333,859,339]],
      [[424,547,253],[482,569,203],[515,615,188],[543,624,177],[576,619,128],[590,586,99]]
    ];
    wisps.forEach((path,i)=>{
      if(cub&&![1,2,5,6,8,10,12].includes(i)||young&&[0,4,8].includes(i))return;
      const chin=i>=10&&i<13; path=path.map(([x,y,z])=>P(x,y,z).toArray());
      for(let j=0;j<4;j++){
        const seed=i*7.13+j*3.82, phi=sin(seed), width=j===0?1.1:1.55+1.52*abs(phi);
        const col=chin?grey[(i+j)%5]:j===0?0xb5afb4:j===2?0x191926:blue[(i+j)%4];
        trunk.grid(1,14,(u,t)=>{
          const s=t*(.86+.14*cos(seed)), pos=V(...spline(path,s));
          const dir=V(...spline(path,s+.02)).sub(V(...spline(path,s-.02))).normalize();
          const fn=V(-dir.y,dir.x,0).normalize();
          const shift=sin(3.21*t)*((u-.5)*width+14*phi)+13*phi*t;
          pos.addScaledVector(fn,shift);pos.z+=11*cos(t*3+seed);
          return [pos,col,-.42,j===0?.74:.20,.046*u+seed*.143,t];
        });
      }
    });
    // 从肩后的墨绒向胸前穿过的挑丝；只有几缕会接到月光。
    const accents=[
      [[371,587,363],[352,635,421],[318,663,452],[291,698,437],[287,756,417],[301,791,382]],
      [[451,562,322],[446,618,371],[421,655,400],[378,682,403],[332,708,412],[302,751,395]],
      [[471,633,303],[479,683,361],[461,718,366],[413,736,391],[380,762,394],[364,808,385]],
      [[269,567,316],[240,598,358],[218,648,374],[187,691,355],[190,735,345],[215,768,338]],
      [[329,721,443],[301,753,437],[291,799,410],[314,835,386],[323,862,357],[313,908,295]],
      [[460,602,326],[529,601,231],[553,625,158],[547,675,142],[553,696,110],[572,713,104]],
      [[192,665,332],[181,695,347],[184,723,348],[203,758,338],[223,771,334],[229,803,285]],
      [[415,734,392],[397,754,410],[373,793,399],[371,818,364],[385,850,318],[384,876,296]]
    ];
    if(!cub)accents.forEach((curve,i)=>trunk.grid(1,17,(u,t)=>{
      const p=P(...spline(curve,t)), d=P(...spline(curve,t+.03)).sub(P(...spline(curve,t-.03)));
      p.addScaledVector(V(-d.y,d.x,0).normalize(),(u-.5)*sin(t*Math.PI)*(i%3?1.49:1.21));
      return [p,i%3?0x9b99a0:0xcac1b6,0,.10+.43*sin(t*Math.PI)];
    }));
    const chest=trunk.finish(model,'浮墨·胸鬃');
    // 短绒从耳后贴住前胸。幼兽留出能看清两只前爪的空隙，成年才垂下第二层灰毫。
    if(cub){
      chest.scale.set(.745,.665,.72);chest.position.set(-14,4,19);
    } else if(young){
      chest.scale.set(.83,.79,.84);chest.position.set(-12,54,14);
    }
    // 窄吻由后脑延伸至鼻尖，不用球体拼嘴套。眼裂按颧弓的收束角弯曲。
    const head=joint(model,'颈',cub?V(-149,452,246):young?V(-178,602,312):P(350,523,332));
    const mask=joint(head,'玄曜·面盘');
    mask.rotation.set(.063,.156,-.02,'YXZ');
    if(cub)mask.scale.set(1.43,1.52,1.22);
    else if(young)mask.scale.set(1.11,1.13,1.02);
    else mask.scale.setScalar(1.015);
    const face=batch(), ears=[], eyes=[];
    const skull=[
      [-82,3,1,1],[-69,2,47,51],[-39,4,82,75],[0,6,96,88],
      [33,0,96,76],[58,-6,82,65],[76,-13,64,55],[94,-23,43,41],
      [114,-34,29,30],[137,-44,22,19],[152,-46,17,14],[162,-46,.3,.3]
    ];
    face.grid(28,21,(u,t)=>{
      const [z,y,w,h]=spline(skull,t),a=u*TAU,xx=cos(a),yy=sin(a);
      const cheek=yy<-.2&&t>.36&&t<.96;
      const col=yy<-.58&&t>.33?0x9b949e:cheek?0x454458:yy>.63?0x191927:0x11101c;
      return [V(xx*w,y+yy*h,z),col,.86];
    });
    for(const dir of [-1,1]){
      const cheekRows=[
        [[48,0,17,43,41],[78,-5,12,34,32],[114,-11,0,19,15],[151,10,-10,.2]],
        [[59,10,9,38,33],[95,16,6,27,22],[121,17,2,13,14],[147,38,-5,.1]],
        [[45,-15,37,35,38],[76,-25,19,29,26],[109,-31,10,17,13],[140,-21,-4,.2]],
        [[71,31,-13,30,35],[95,37,-31,21,15],[132,48,-68,.12]],
        [[33,-31,97,5,6],[57,-23,76,10,10],[84,-20,39,9,10],[115,-13,28,.2]]
      ];
      cheekRows.forEach((pts,i)=>{
        if(cub&&i===4)return;
        const mirrored=pts.map(([x,...p])=>[x*dir,...p]);
        face.sweep(mirrored,i===4?0x3e3a4b:i===2?0x2a2a3a:ink,8,5,.38);
        const strand=pts.map(([x,y,z,r,h])=>[x*dir,y-(i%2?-.72:.69)*r,z+(h||r)*.83,r*.031+.06]);
        face.sweep(strand,i===1?light:i===4?0xe7d6ce:0xbc976f,8,4,0,.7);
      });
      // 鬓边的细长轮廓跟随头骨，不使用朝向镜头的贴片。
      const cheekLight=[
        [[61,-8,26],[88,-11,32],[119,-16,26],[144,-9,16],[162,8,7]],
        [[69,27,17],[95,28,21],[114,30,18],[130,42,10],[131,57,1]],
        [[62,-19,21],[89,-30,22],[123,-35,15],[150,-28,9],[174,-31,-10]]
      ];
      if(!cub)cheekLight.forEach((path,j)=>face.grid(1,12,(u,t)=>{
        const [x,y,z]=spline(path,t);
        return [V(x*dir,y+(u-.5)*1.6*sin(t*Math.PI),z),j===2?0x9693a1:0xe9c898,0,.81];
      }));
      const base=V(dir*56,44,-6);
      const ear=joint(mask,dir===-1?'右耳':'左耳',base), e=batch();
      if(cub)ear.scale.set(1.16,1.12,1.08);
      ears.push(ear);
      const outside=[[0,0,0,37,24],[9,27,-4,40,22],[20,70,-12,28,16],[31,103,-19,14,9],[39,129,-26,.65,.7]];
      e.sweep(outside.map(([x,...r])=>[x*dir,...r]),(t,w)=>t>.95?0x6a5246:w<-.67?dusk:jet,14,11,.54);
      const inner=[[1,3,23,10],[10,27,20,25],[20,67,6,19],[31,97,-9,9],[37,117,-19,.3]];
      const tint=[0x302635,0x765040,0xbd8555,0xffcf83,0xffecb8,0xda9d58,0x6f4939,0x3e3340];
      e.grid(10,11,(u,v)=>{
        const [x,y,z,w]=spline(inner,v), q=u*2-1;
        const col=tint[Math.round(clamp(v*.98+.12+.46*q*q)*7)];
        return [V((x+q*w)*dir,y,z+2+2*q*q),col,.36,.78];
      });
      for(let k=0;k<6;k++){
        const d=(k-2.5)*7.4;
        e.sweep([[d*dir,8,24,4],[d*dir,21,29,6],[dir*(d+8),44+6*sin(4*k),20,4],
          [dir*(8+1.2*d),54+12*cos(k*4),15,.1]],k%3===0?0xb47c51:0xf7cb84,6,5,.16,.56);
      }
      e.sweep([[dir*31,3,16,1.4],[dir*48,32,8,1.5],[dir*46,76,-2,1.2],[dir*39,128,-25,.3]],
        0xffc971,12,4,0,.88);
      e.finish(ear,'耳廓','head');
      const eye=joint(mask,dir===-1?'右瞳':'左瞳',V(36*dir,1,90.5));
      eye.rotation.set(-.05,-.0,dir*.453,'YXZ');
      const paint=batch();
      eyes.push(eye);
      // 眼线、瞳孔和高光共用一片弧面，缩放时不会眨到眼睑外面。
      function lens(span,height,offset,fn) {
        paint.grid(18,6,(u,v)=>{
          const a=2*u-1,x=span*a,y=(v*2-1)*height*pow(max(0,1-a*a),1.43);
          const z=offset-.62*x-.006*x*x-.011*y*y+max(0,-y)*.38;
          return [V(dir*x,y,z),fn(x,y),0,1];
        });
      }
      if(cub){
        // 圆弧上下睑和有色虹膜共面。幼崽眼睛较圆，不是把成年眼妆简单拉高。
        eye.position.set(dir*40,1.8,92);
        eye.rotation.z=dir*.13;
        function ovalLens(sx,sy,d,paintAt) {
          paint.grid(32,10,(u,v)=>{
            const a=u*TAU,x=cos(a)*sx*v,y=sin(a)*sy*v;
            const z=d-.515*x-.009*x*x-.010*y*y+.23*max(0,-y);
            return [V(dir*x,y,z),paintAt(x,y,v),0,1];
          });
        }
        ovalLens(22.7,18.6,7.5,()=>0x080916);
        ovalLens(19.8,16.3,8.5,(x,y,v)=>v>.91?0x713925:y<-10?0xffea9d:y<-4?0xffbf57:y>7?0xa95920:0xe98e35);
        ovalLens(9.9,13.3,9.5,(x,y)=>y<-7?0x3e201b:0x130f1b);
        paint.oval(V(-5,6,11.3+2.6*dir),4.4,4.1,2.1,0xffffee,1,11,6);
        paint.oval(V(7,-7,11.2-3.6*dir),2.1,2,1.2,0xfff8d5,1,9,4);
      }else{
        lens(26.5,young?11.2:10,6,()=>0x060612);
        lens(21.3,young?9.1:7.8,7,(x,y)=>abs(x)<1.55?0x321613:abs(x)<5.4&&y<1?0xfff6b8:y<0?0xffd675:abs(x)>13?0xc47125:0xf79d2b);
        paint.oval(V(-4*dir,2,10.2),2.4,1.9,1.3,0xffffed,1,8,5);
      }
      paint.finish(eye,'琥珀金瞳','head');
      if(!cub){
        face.sweep([[dir*12,-3,98,.1],[dir*33,16,93,1.6],[dir*53,28,74,1.4],[dir*76,41,46,.12]],
          0x343143,10,5,.22);
        face.sweep([[dir*14,-7,103,.38],[dir*40,6,92,.88],[dir*59,17,71,.52],[dir*83,29,44,.12]],
          0xe7ae69,10,4,0,.69);
      }
      if(!cub)face.sweep([[dir*17,-45,145,1.2],[dir*35,-34,112,3.8],[dir*58,-26,86,4.2],[dir*91,-18,43,.38]],
        0xcac1ba,8,4,.16,.29);
      face.sweep([[dir*2,-53.7,161,.52],[dir*10,-54,157,.85],[dir*18,-53,146,.65],[dir*20,-50,134,.14]],
        jet,10,4,0,.76);
      face.sweep([[dir*6,39,81,1.0],[dir*21,57,58,4.5],[dir*46,79,23,3],[dir*39,105,-17,.2]],
        dusk,9,6,.2);
    }
    face.oval(V(0,-43,159),11.2,7.8,8.5,0x0b0913,.28,12,7);
    face.oval(V(-2,-40,166),4.3,1.4,1.1,0x9f9493,.58,9,5);
    face.sweep([[0,20,97,.1],[0,35,89,5,3],[0,49,81,.25]],amber,8,7,0,.99);
    face.sweep([[0,24,97,.1],[0,35,93,2.3],[0,46,85,.2]],0xfff7ce,7,5,0,1);
    if(!cub)for(const [i,d] of [-1,1].entries()){
      face.sweep([[0,63,29,6],[d*9,80,7,9],[d*29,91+i*3,-36,.2]],ink,8,6,.22);
    }
    // 鼻梁与下巴在幼时较短，脸颊柔圆；鬓须与鼻尖随同一截面一起生长。
    const snout=z=>z-max(0,z-92)*(cub?.50:young?.13:0);
    const visage=face.finish(mask,'眉心·流金','head');
    if(!divine){
      const geo=visage.geometry,p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),blend=clamp((z-90)/51);
        const size=cub?1:.27;
        p.setXYZ(i,x-size*.54*max(0,abs(x)-95)*Math.sign(x)+x*.19*blend*size,
          y+size*(14*blend-5*clamp((-y-6)/30)*(1-blend)),snout(z));
      }
      geo.computeVertexNormals();
    }
    const mouth=joint(mask,'吻尖',V(0,cub?-38:-52,snout(158))), jaw=joint(mask,'下颌',V(0,cub?-33:-46,snout(128)));
    const top=joint(mask,'耳顶',V(0,cub?192:170,-12));

    // 背线、腹线、腰宽分开取样。每个肩和髋在躯干上开一个四格环，
    // 接出连续的变形网格；走动时根部不再有分离的甲片或圆管。
    const flesh=batch(true),legs=[],feet=[],hand=joint(model,'踏花');
    const loc=(u,h,v)=>V(.475*u+.88*v,h,.475*v-.88*u);
    const spine=[
      [-365,501,499,.4,-80],[-339,555,391,74,-80],[-305,590,339,110,-79],
      [-265,614,300,129,-79],[-206,611,278,136,-78],[-160,579,279,138,-76],
      [-105,564,284,136,-75],[-76,556,282,128,-72],[-36,551,290,117,-68],
      [0,546,307,102,-62],[40,548,337,95,-57],[86,563,365,86,-53],
      [117,585,368,93,-51],[151,600,356,109,-50],[199,622,351,122,-48],
      [252,616,346,139,-46],[308,581,355,124,-45],[355,537,378,98,-42],
      [380,502,419,57,-42],[391,463,462,.3,-41]
    ];
    if(!divine)for(const row of spine){
      row[0]*=cub?.71:.924;row[3]*=cub?.904:.935;row[4]*=cub?.904:.935;
      row[1]=height(row[1]);row[2]=height(row[2]);
    }
    const angles=[0,.13,.27,.46,.61,.8,.882,.966,1];
    const main=spine.map(([x,high,low,w,v])=>{
      const ring=[];
      for(let j=0;j<=16;j++){
        const a=Math.PI*angles[min(j,16-j)], c=cos(a), s=sin(a);
        const y=mix(low,high,.5+.5*c);
        ring.push(loc(x,y,v+(j>8?-1:1)*w*s*(1+.075*c)));
      }
      return ring;
    });
    const cork=(k,j)=>((k>2&&k<=6)||(k>13&&k<=17))&&((j>1&&j<=5)||(j>11&&j<=15));
    const fur=(p,strength,tone,amount=0)=>{
      const x=.475*p.x-.88*p.z, y=p.y, side=abs(.88*p.x+.475*p.z+55);
      const tx=.0031*x+.00077*side-.00158*y+.049*sin(.014*x-y*.016);
      const ty=clamp(1.02-y/621);
      return [p,tone,strength,.02,tx,ty,amount];
    };
    flesh.grid(16,19,(u,t)=>{
      const i=Math.round(t*19), j=Math.round(u*16), a=min(j,16-j);
      const color=a>5?0x171625:a<2?0x202136:i<7?0x1b1b2b:i<13?0x252336:0x191927;
      return fur(main[i][j],-1.68,color);
    },null,{skip:cork});
    // 先顺着肋骨绕到腰窝，再沿背脊拉出短锋；同一批绘制，动作时随躯干起伏。
    const flares=[
      [4.1,.95,7.9,1.22,.39,8],[4.7,.32,8.5,1.56,.51,12],[5.1,.81,8.2,2.38,.66,9],
      [5.4,1.45,7.9,3.55,.63,14],[6.3,1.15,9.3,3.43,.5,8],[6.9,2.21,8.6,4.2,.49,9],
      [6.8,2.86,8.7,5.46,.57,13],[7.4,3.23,9.5,5.21,.52,10],
      [8.33,1.22,11.56,1.02,.34,6],[9.36,1.58,12.18,1.17,.41,7],[10.52,1.9,12.66,1.4,.27,6],
      [10.55,3.7,12.3,5.63,.43,7],[9.9,4.82,11.8,6.07,.51,8]
    ];
    flares.forEach(([j0,s0,j1,s1,spread,lift],i)=>{
      for(const side of (i<6?[1,-1]:[1])){
        flesh.grid(2,8,(u,t)=>{
          const w=2*u-1, swell=sin(t*Math.PI);
          const j=mix(j0,j1,t)+.45*swell*cos(i*7.1+t*3.1);
          const s=mix(s0,s1,t)+.64*spread*swell*w+.20*swell*sin(i*3.72-t*4.2);
          const l=Math.floor(j), m=side*s+16, k=Math.floor(m);
          const row=id=>main[id][k%16].clone().lerp(main[id][(k+1)%16],m-k);
          const p=row(l).lerp(row(l+1),j-l);
          const out=loc(0,cos(s*.453),side*sin(s*.453));
          p.addScaledVector(out,lift*(-.98+1.25*t+.82*swell-.42*w*w*swell));
          p.y-=max(0,2.1-s)*6;
          p.addScaledVector(loc(.51,i>=11?-.7:.19,0),lift*t*t);
          const coat=i%4===0?0x262940:i%4===2?0x1d1b2c:i%4===3?0x191927:0x202339;
          return [p,coat,-.55,-1-u,.12*u+.057*i,t,0];
        });
      }
    });
    // 依次是踏花前足、支撑前足、收起的远后足、向后撑开的近后足。
    // 每根骨架沿肩峰→肘/膝→腕/飞节→跖骨逐个断面定形，收束至趾垫。
    const tracks=[
      [[-239,395,4,91,67,61,-12],[-254,341,-11,75,60,26,-15],
        [-260,298,-14,72,56,10,-10],[-277,261,-27,65,49,6,-8],
        [-314,220,-44,57,41,5,-4],[-363,178,-64,48,35,1,-1],
        [-399,147,-68,43,32],[-426,120,-66,34,27],
        [-445,99,-59,27,22],[-471,78,-57,27,23],
        [-491,61,-56,30,27],[-494,45,-56,23,24],[-494,43,-56,1,1]],
      [[-185,391,-174,84,66,57,-7],[-159,332,-167,62,47,18,-6],
        [-132,276,-158,47,39,7,-4],[-126,236,-149,36,33],
        [-134,190,-142,30,27],[-143,141,-139,27,23],
        [-136,88,-134,26,23],[-130,70,-129,26,24],
        [-126,51,-127,24,21],[-129,27,-126,25,24],[-130,11,-126,23,22],[-130,8,-126,1,1]],
      [[239,409,-137,111,71,48,-12],[214,355,-138,94,63,22,-14],
        [180,301,-127,78,56,13,-6],[164,264,-119,64,46,9,-4],
        [174,225,-119,54,41],[204,193,-109,44,33],
        [224,172,-99,40,28],[223,155,-94,32,26],
        [206,129,-102,27,23],[171,86,-109,26,22],
        [139,48,-109,23,21],[128,23,-108,27,25],
        [126,8,-108,24,23],[126,6,-108,1,1]],
      [[255,418,31,111,74,53,0],[245,358,43,97,62,22,-2],
        [244,302,39,80,54,10,-6],[266,271,46,68,46,6,-3],
        [309,234,50,53,40],[339,210,56,42,33],
        [356,185,61,38,31],[353,158,66,30,24],
        [344,122,75,25,22],[337,77,94,22,20],
        [335,49,105,24,21],[337,22,110,27,25],
        [337,8,110,22,21],[337,6,110,1,1]]
    ];
    // 幼崽前脚一抬一按，后掌向内，保留腕部弯度但不作夸张的交叉步。
    const toeCenters=[[-494,61,-56],[-130,21,-126],[126,21,-108],[337,21,109]];
    if(cub){
      // 四只短足分别从自然下落的肘线过渡到宽掌，后足的飞节稍向内收。
      tracks[0]=[[-168,248,3,68,54,30,-6],[-181,213,3,60,48,13,-4],[-194,179,1,50,42,6,-3],
        [-208,149,-4,45,38],[-222,120,-8,39,34],[-236,92,-13,33,30],[-246,63,-14,31,29],
        [-248,47,-14,22,22],[-248,43,-14,1,1]];
      tracks[1]=[[-141,249,-157,64,50,28,-6],[-137,218,-158,56,45,15,-3],[-133,186,-160,48,40,5],
        [-136,154,-161,40,36],[-143,121,-162,34,32],[-149,87,-163,31,29],
        [-154,52,-164,29,25],[-158,24,-164,27,25],[-158,10,-164,22,21],[-158,7,-164,1,1]];
      tracks[2]=[[169,258,-129,78,59,25,-7],[147,219,-124,68,51,13,-8],[135,184,-122,57,45,6,-4],
        [146,149,-116,45,36],[168,126,-111,38,31],[176,110,-108,32,28],[167,87,-107,30,26],
        [148,50,-106,28,25],[141,25,-104,27,24],[140,10,-104,23,21],[140,6,-104,1,1]];
      tracks[3]=[[181,265,30,83,60,26],[175,221,36,72,57,13],[176,181,41,60,49,6],
        [192,152,45,50,38],[215,130,49,38,31],[224,113,53,33,29],[226,87,58,29,26],
        [221,54,61,28,24],[217,26,63,29,27],[217,11,63,23,21],[217,6,63,1,1]];
      toeCenters.splice(0,4,[-248,61,-14],[-158,21,-164],[140,21,-104],[217,21,63]);
    }else if(young){
      const offsets=[[26,7],[9,22],[14,-7],[-13,-11]];
      for(const [i,path] of tracks.entries()){
        const [du,dv]=offsets[i];
        for(const row of [...path,toeCenters[i]]){
          const h=row[1],f=clamp((h-58)/323),low=1-f*f*(3-2*f);
          row[0]=(row[0]+du*low)*.924;
          row[1]=height(h);
          row[2]=row[2]*.935+dv*low;
          if(row.length>3){
            row[3]*=.94;
            row[4]*=.95;
            if(row[5])row[5]*=.90;
          }
        }
      }
    }
    const torso=new T.Bone();torso.name='弓背';
    tracks.forEach((path,i)=>{
      const side=i===0||i===3?1:-1, hip=i>1, at=hip?13:2;
      const position=loc(...toeCenters[i]);feet.push(position);
      const pivot=i===0?loc(cub?-153:young?-199:-215,height(455),12):position.clone();
      const limb=new T.Bone();limb.position.copy(pivot);
      limb.name=['右前足','左前足','右后足','左后足'][i];
      legs.push(limb);flesh.link(i+1);
      const opening=[[0,3],[0,2],[0,1],[1,1],[2,1],[3,1],[4,1],[4,2],
        [4,3],[4,4],[4,5],[3,5],[2,5],[1,5],[0,5],[0,4]];
      const margin=opening.map(([x,j])=>[at+x,side>0?j:16-j]);
      const roots=margin.map(([x,j])=>main[x][j]);
      const ribs=roots.map((start,k)=>{
        const a=TAU*k/16, ste=-cos(a), out=sin(a);
        const cols=path.map(([u,y,v,w,h,lift=0,offset=0])=>
          loc(u+w*ste+offset*out,y+lift*out,v+side*h*out));
        const first=start.clone().lerp(cols[0],.46);
        first.addScaledVector(loc(0,0,side),16*max(0,out)**2);
        return [start,first,...cols].map(p=>p.toArray());
      });
      const parts=25;
      const band=(k,t)=>V(...spline(ribs[k%16],t));
      const fall=t=>clamp((t-.05)/.42);
      flesh.grid(16,parts,(u,t)=>{
        const p=band(Math.round(16*u),t), level=sin(u*TAU);
        const color=level<-.39?0x171623:t>.78?0x1d1b28:level>.77?0x222033:
          t<.24?0x1c1b2c:0x1b1b2a;
        return fur(p,-1.68,color,fall(t));
      },null,{reverse:side>0,hem:margin});
      // 毛束贴着肩后、腿肚与飞节，和下方皮肤共用权重。末端松开而非描边。
      const flecks=i===0?[[5.9,.065,.341,25,1.3],[5.3,.095,.339,18,.82],[4.8,.121,.378,20,.61],
        [4.1,.222,.421,19,.49],[1.7,.161,.417,17,.61],[.58,.294,.532,13,.44],
        [5.8,.494,.690,12,.54],[1.2,.480,.614,10,.39],[4.7,.419,.638,8,.35]]:
        i===1?[[4.8,.264,.51,12,.4], [6.8,.491,.737,8,.47]]:
        i===2?[[7.1,.289,.492,13,.67],[1.3,.249,.444,14,.58],[7.7,.426,.596,12,.48]]:
        [[5.92,.109,.346,11,.59],[5.25,.160,.433,9,.44],[2.64,.125,.313,7,.35],
         [1.8,.13,.385,9,.53],[1.16,.234,.481,8,.46],[4.86,.365,.54,9,.41],[7.24,.471,.632,7,.35]];
      flecks.forEach(([a,t0,t1,len,spread],j)=>{
        const warm=j%3===0, seed=j*3.13+i*5.73, start=cos(seed);
        const swatch=warm?0x232335:j%3===1?0x171625:0x1d1b2c;
        flesh.grid(2,8,(u,t)=>{
          const w=2*u-1, s=mix(t0,t0+.55*(t1-t0),t), f=sin(Math.PI*t);
          const k=16+a+.55*spread*w*f+.44*cos(t*3.91+seed)+.35*t;
          const q=Math.floor(k), p=band(q,s).lerp(band(q+1,s),k-q);
          const mid=band(0,s).lerp(band(8,s),.5);
          const d=p.clone().sub(mid).normalize();
          p.addScaledVector(d,(-.62+.51*f+.76*t-.28*w*w*f)*len);
          p.addScaledVector(loc(.13,-.39,side*.09),len*(t*t+.14*start*t));
          return [p,swatch,-.61,-1-u,u*.18+seed*.174,t,fall(s)];
        });
      });
      const dx=i===3?-.08:i===0?-.23:-.29;
      // 一体趾垫沿足弓压低，在爪根处做三道起伏，避免用几颗球贴在直腿上。
      const sole=(x,y,z)=>add(position,V(.91*x+dx*z,y,.91*z-dx*x));
      const toes=(a,v)=>{
        const x=sin(a),z=cos(a),bulge=max(0,z),lobe=.5+.5*cos(8*a);
        const b=(v-.5)*Math.PI, width=cos(b), h=sin(b);
        const height= h<0 ? 20*h : h*(24+5*lobe*bulge);
        const len=z*(bulge>0?37+13*lobe:23);
        return sole((cub?36:32)*x*width,height-1.6*bulge*width,len*width+6-9*h);
      };
      flesh.grid(24,8,(u,v)=>{
        const a=u*TAU;
        return [toes(a,v),cos(8*a)<-.3?0x151523:0x262634,.46,.02,u,v];
      });
      for(let j=-1;j<=1;j++){
        const point=toes(j*Math.PI/4,.436);
        const tip=add(point,V(5*dx,-9,4));
        flesh.sweep([[point.x-dx*7,point.y+4,point.z-6,2.4,3.8],
          [point.x,point.y,point.z,2.4,3.1],[tip.x,tip.y,tip.z,.3,.2]],
          0xb8a894,4,5,0,.27);
      }
      if(i===0){limb.add(hand);hand.position.copy(position).sub(pivot);}
    });
    const pelt=flesh.finish(model,'玄曜·身步','belly');
    pelt.add(torso,...legs);g.updateMatrixWorld(true);
    pelt.bind(new T.Skeleton([torso,...legs]));
    pelt.frustumCulled=false;

    // 花与倒映只参与展示。花瓣是真实曲面；水纹合并在一层透明网格，不做二次场景渲染。
    const lotus=joint(model,'夜水蓝牡丹',add(feet[0],V(-22,-51,18)));
    const flower=batch();
    for(let n=0;n<3;n++)for(let k=0;k<8-n;k++){
      const a=TAU*k/(8-n)+n*2.7, d=V(cos(a),0,sin(a)),w=V(-sin(a),0,cos(a));
      const len=(139-31*n)*(1+.05*cos(k*2+n));
      flower.grid(6,5,(u,v)=>{
        const x=2*u-1, r=pow(v,.7)*(1-.18*x*x);
        const y=(13+n*3)*v+(46+n*4)*v*v+12*x*x*v+7*sin(9*u+3*a)*v;
        const p=V(0,y+2,0).addScaledVector(d,r*len).addScaledVector(w,x*len*.43*pow(v,.67));
        const col=v>.98?0x8ca5fc:v>.72?0x426bcd:v>.38?0x274ba6:0x1b2c72;
        return [p,col,.16,.80];
      });
    }
    for(let i=0;i<13;i++){
      const a=i*2.4, r=31+i%4*6;
      const p=V(r*cos(a),26+12*sin(3*a),r*sin(a));
      flower.oval(p,3.8,6.1,3.8,i%2?amber:light,1,5,3);
    }
    flower.finish(lotus,'照影牡丹');K.fx(lotus);
    const wave=new T.Mesh(new T.PlaneGeometry(1720,1720),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{clock:{value:0},pads:{value:feet}},
      vertexShader:`
        varying vec2 xz;
        void main(){xz=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform float clock;uniform vec3 pads[4];varying vec2 xz;
        void main(){
          float fade=1.-smoothstep(290.,850.,length(xz));
          float d=0.;float light=0.;
          for(int i=0;i<4;i++){
            vec2 p=xz-pads[i].xz;
            float r=length(p);
            float f=fract(clock*.35-r/59.);
            d+=1.-smoothstep(0.,75.,r);
            d+=.35*(1.-smoothstep(0.,142.,length(p*vec2(4.,1.)-vec2(0.,108.))));
            light+=smoothstep(.73,1.,sin(f*6.283))*(1.-smoothstep(20.,i==0?280.:148.,r))*.74;
          }
          vec3 sky=mix(vec3(.48,.62,.82),vec3(.18,.26,.45),min(d,.95));
          gl_FragColor=vec4(mix(sky,vec3(1.,.91,.73),light),fade*min(.88,.09+.48*d+.72*light));
        }`
    }));
    wave.rotation.x=-Math.PI/2;wave.position.y=.6;
    model.add(K.fx(wave));
    const reduced=!!window.LingMotion?.reduced;
    let start=-5, action='',requested='',busy=false;
    function pose(name,now) {action=name;start=now;}
    function bookMotion(name){
      if(name!=='fan' && name!=='bloom')return false;
      requested=name;busy=true;return true;
    }
    // 展尾后纵深超过一个身长。用尾轴上六组截面球、头颈和四足近似支撑面；
    // 根据当前转角和屏幕宽度求水平最佳中心，保留动势余量，不按帧扫描顶点。
    const support=divine?[
      [P(341,447,373),168],[P(386,716,245),223],
      [P(664,668,-162),167],[P(344,565,460),52],
      [add(feet[0],V(-45,0,20)),161],...feet.slice(1).map(p=>[p,53])
    ]:[
      // 两耳、额顶、鼻尖，另取三个腹部切面和踏花支撑点。
      ...[-1,1].map(side=>[add(head.position,V(side*(cub?170:114),cub?275:185,-49)),cub?42:36]),
      [head.position,cub?178:139],[add(head.position,V(8,-49,165)),62],
      [main[4][4],72],[main[9][0],104],[main[15][3],109],
      [add(feet[0],V(-35,0,16)),cub?94:126],...feet.slice(1).map(p=>[p,55])
    ];
    for(const line of axes)for(const i of [10,16,21,26,30,33]){
      const f=line[i];
      support.push([f.p,max(f.w.length(),f.h.length())+21+i*.84]);
    }
    const bounds=support.map(([p,r])=>[.002*p.x,.002*p.y-frameY,.002*p.z,.002*r]);
    let lastYaw,lastAspect,focus;
    function bookView(aspect,yaw){
      if(lastAspect===aspect&&lastYaw===yaw)return focus;
      const c=cos(yaw),s=sin(yaw),k=(cub?3.86:3.41)/aspect,kr=hypot(k,1);
      let left=0,right=0,height=4.60*frameY;
      for(const [x,y,z,r] of bounds){
        const u=(c*x+s*z)*k,d=-s*x+c*z,depth=.99*d+.154*y;
        left=max(left,depth-u+kr*r);right=max(right,depth+u+kr*r);
        height=max(height,depth+3.46*abs(.99*y-.154*d)+3.6*r-.09);
      }
      lastAspect=aspect;lastYaw=yaw;
      focus={x:(right-left)*.5/k,y:cameraY,z:max(height,(right+left)*.5)};
      return focus;
    }
    const neckHeight=head.position.y,chestHigh=chest.position.y,origins=legs.map(b=>b.position.clone());
    // 只读动作数据，与演武的本命招式同帧。折影触发判定完全由战报负责。
    let previous='',attackAt=-5;
    function update(t,dt,state={}) {
      if(requested){pose(requested,t);requested='';}
      const now=reduced?0:t, breath=sin(now*(cub?2.36:young?2.02:1.85));
      const phase=clamp((t-start)/1.89), pulse=reduced?(phase<.95?1:0):sin(Math.PI*phase)**2;
      busy=phase<1;
      const key=state.act==='cast'||state.act==='lunge'||state.act==='buff'?state.skill:'';
      if(previous!==key){previous=key;attackAt=t;}
      const arc=key&&!reduced?sin(Math.PI*clamp((t-attackAt)/(state.act==='lunge'?.67:.83)))**2:0;
      const lunge=key==='darkClaw'?arc:0, leap=key==='moonPursuit'?arc:0;
      const star=key==='cinderStar'?arc:0,guard=key==='ninefoldMirror'?arc:0;
      const sweep=action==='fan'&&phase<1?pulse:.95*guard+.35*star, touch=action==='bloom'?pulse:0;
      const flare=!reduced&&action==='fan'?sin(Math.PI*clamp((phase-.44)/.56))**2:0;
      coatTails.uniforms.flare.value=max(flare,guard,star);
      const step=reduced?0:pow(max(0,sin(now*(cub?1.84:young?1.6:1.39))),2)*(1-touch);
      const open=state.sleep?0:1;
      chest.position.y=chestHigh+breath*3-18*guard;
      torso.position.y=breath*3-17*guard;
      mask.rotation.x=(cub?.025:young?.075:.139)+.016*breath+step*.043+touch*.21-.098*sweep+.15*guard+.08*lunge-.12*star;
      mask.rotation.y=(cub?.11:young?.13:.156)+.04*sin(now*.86)-touch*.33-.19*leap;
      if(cub)mask.rotation.z=.091+.068*sin(now*1.52)-touch*.19-.21*sweep;
      // 低头时先探出颈根，避免鼻梁和眼睛沉进第二层胸毛。
      mask.position.z=58*touch+9*step+75*max(0,head.rotation.x)+36*guard+36*lunge;
      head.position.y=neckHeight+3.6*breath-1.6*step+6*sweep-14*touch-32*guard-16*lunge+13*star;
      ears.forEach((ear,i)=>{
        const twitch=pow(max(0,sin(now*2.67+i*.74)),13);
        ear.rotation.z=(i?-1:1)*((cub?.10:.04)+.029*breath+(cub?.24:.12)*twitch+.12*lunge);
        ear.rotation.x=-.06*twitch;
      });
      chains.forEach((bones,i)=>{
        const sway=now*1.52-i*.44;
        bones.forEach((b,k)=>{
          const a=sway-k*.53;
          b.rotation.set(.029*sin(a)+.006*breath,.022*cos(a*.81),(.012+.009*k)*sin(a*.88)*open);
          if(divine){
            if(k===0)b.rotation.z+=(i-4)*.046*(sweep-.67*flare);
            if(k>0)b.rotation.y+=.061*(i%2?1:-1)*sweep;
            b.rotation.x+=.044*(i<2||i>6?-1:1)*sweep;
          }else if(cub){
            b.rotation.y+=.052*cos(a*1.35)+(.175-.025*k)*sweep;
            b.rotation.z+=.033*sin(a*1.47)+(.16-.038*k)*(sweep-1.32*flare);
          }else{
            b.rotation.y+=.024*sin(a*1.1)+(i-1)*.063*sweep;
            b.rotation.z+=(i===0?-.066:.069)*(sweep-.48*flare);
          }
          b.rotation.y+=sin(.65*i-1.22*k)*.051*leap;
        });
      });
      legs[0].rotation.set(-.048*step-.14*touch-.21*lunge-.08*leap,-.016*step+.13*lunge,-.067*step-.163*touch-.28*lunge-.36*leap);
      legs[1].rotation.z=.007*breath;
      legs[2].rotation.z=.012*sin(now*1.85+.9);
      legs[3].rotation.z=-.009*sin(now*1.85+.6);
      if(state.walkSpeed>0&&!reduced)for(let i=0;i<4;i++){
        const gait=now*(cub?9:7)+(i===0||i===2?0:Math.PI), stride=sin(gait)*31;
        legs[i].position.copy(origins[i]).add(loc(stride,max(0,cos(gait))*21,0));
      }else legs.forEach((b,i)=>b.position.copy(origins[i]));
      const petal=cub?.64:young?.80:1;
      lotus.scale.set(1-step*.12+touch*.31,.91+.11*breath-step*.29+touch*.63,1-step*.12+touch*.31).multiplyScalar(petal);
      lotus.rotation.y=.10*sin(now*.92)+.68*touch;
      wave.material.uniforms.clock.value=now;
    }
    let disposed=false;
    g.userData.dispose=()=>{
      if(disposed)return;
      disposed=true;
      const materials=new Set();
      g.traverse(n=>{
        if(!n.isMesh)return;
        n.geometry.dispose();
        [].concat(n.material).forEach(m=>{if(m!==K.outlineMat)materials.add(m);});
      });
      materials.forEach(m=>m.dispose());fan.skeleton.dispose();pelt.skeleton.dispose();strokes.dispose();
    };
    update(0,0);
    return {g,body,head,tail,jaw,eyes,wings:[],blush:[],mouth,top,hand,update,
      pose,bookMotion,bookView,get bookBusy(){return busy;},
      localBreathing:true,modelHeight:cub?1.50:young?1.84:2.33,
      walkYaw:-.495,forwardYaw:-.32,frameY,lookK:.12,headDown:.1,centerY:frameY,
      footprint:cub?.62:young?.82:1,bouncy:cub?.36:young?.16:.05};
  }
  pets.darkfox={
    label:'玄曜九尾',name:'玄曜',element:'火',voice:{pitch:1620,type:'sine'},
    egg:{shell:0x314059,spot:0xc79552,glow:0xffdf8d},
    stageNotes:{baby:'一尾试水，耳边藏着月光。',adult:'三尾分潮，踏花无声。',ascend:'九尾拂云，落爪照影。'},build
  };
})();
