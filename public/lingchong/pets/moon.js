/* 广寒灵兔：粉团与垂耳兔各有骨架，保留相同的互动节点和物件。全部造型随这一份脚本到达。 */
(function () {
  'use strict';
  const LP = window.LingPets = window.LingPets || {};
  const {sin,cos,sqrt,PI,abs,min,max,pow}=Math;
  const FUR=0, FACE=1, BELLY=2, EYE=3, INK=4, GOLD=5, SILK=6, PEARL=7, STAR=8, GEM=9, HALO=10;
  const pink=0xffcad0, rose=0xf5a7b9, cream=0xffebe6, milk=0xfff3e9, berry=0xef8490;
  const violet=0x9a85d5, golden=0xf2bc8e, cuff=0xeab991, sky=0xdbd6fb;
  const library=new Map();
  const sides=[-1,1],clamp=x=>max(0,min(1,x));

  // 以物体坐标生成短绒，远处淡出，眼睛与饰件用同一材质，避免给每颗小星星单独绘制。
  function material(T,natural,veil=false){
    const uniforms={flash:{value:0},pet:{value:0},light:{value:0}};
    return new T.ShaderMaterial({uniforms,side:T.DoubleSide,defines:{NATURAL:natural?1:0},
      transparent:veil,depthWrite:!veil,
      vertexShader:`
        attribute vec3 pigment; attribute vec3 grain;
        varying vec3 dye,local,norm,view,detail;
        void main(){
          dye=pigment;local=position;detail=grain;norm=normalMatrix*normal;
          vec4 mv=modelViewMatrix*vec4(position,1.);
          view=-mv.xyz;gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader:`
        uniform float flash,pet,light;
        varying vec3 dye,local,norm,view,detail;
        float seed(vec3 p){
          p=fract(p*vec3(.1031,.103,.0973));
          p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        float plush(vec3 p){
          vec3 q=p*vec3(414.,179.,414.);
          #if NATURAL
            q.y*=.55;
            q.xz+=.65*sin(q.y*.76+q.xz*.08)+q.y*vec2(.694,.53);
          #else
            q.xz+=.23*sin(q.y*.66+q.xz*.35);
          #endif
          #if defined(GL_OES_standard_derivatives) || __VERSION__ >= 300
            float visible=1.-smoothstep(.85,3.8,max(fwidth(q.x),fwidth(q.y)));
          #else
            float visible=.52;
          #endif
          return (seed(floor(q))-.5)*visible;
        }
        void main(){
          vec3 v=normalize(view),n=normalize(norm);
          if(dot(v,n)<0.)n=-n;
          vec3 key=normalize(vec3(-.46,.79,.53));
          float d=dot(key,n),rim=1.-abs(dot(v,n));
          float spec=max(dot(n,normalize(v+key)),0.);
          float id=detail.x;
          vec2 uv=detail.yz;
          vec3 c=dye;
          float alpha=1.;
          if(id<2.5){
            if(id>.5&&id<1.5&&local.z>0.){
              vec2 a=vec2(abs(uv.x),uv.y);
              float blush=1.-smoothstep(.11,.29,length((a-vec2(.57,-.22))*vec2(.88,1.52)));
              c=mix(c,vec3(1.,.51,.59),blush*(.38+pet*.29));
              #if NATURAL
                float mask=1.-smoothstep(.025,.31,length(vec2(a.x*.63,a.y+.28)*vec2(.8,.75))-.047);
                c=mix(c,vec3(1.,.953,.914),mask*.89);
              #endif
            }
            if(id>1.5&&local.z>0.){
              float cut=length(uv*vec2(1.48,.996));
              c=mix(c,vec3(1.,.925,.878),1.-smoothstep(.795,1.08,cut));
            }
            float fiber=plush(local);
            c*=.851+.137*d+.092*n.y+fiber*.043;
            c+=vec3(.009,.001,.012)+vec3(.108,.083,.073)*rim*rim+.034*pow(spec,7.);
          }else if(id<3.5){
            float r=length(uv);
            vec3 iris=mix(vec3(.20,.095,.17),vec3(.81,.59,.79),smoothstep(.06,.89,-uv.y));
            iris=mix(iris,vec3(.15,.058,.129),smoothstep(.79,.98,r));
            c=iris+vec3(.16,.095,.152)*smoothstep(.03,.93,uv.y);
            float pupil=1.-smoothstep(.51,.68,length((uv-vec2(0.,.066))*vec2(1.,.93)));
            c=mix(c,vec3(.186,.073,.154),pupil*.71);
            vec2 glint=abs(uv-vec2(-.16,.27));
            float sparkle=1.-smoothstep(.115,.19,glint.x+.74*glint.y);
            c=mix(c,vec3(1.,.977,.974),sparkle);
            c+=.16*pow(spec,14.);
          }else if(id<4.5){
            c*=.974+.055*d;
          }else if(id<5.5){
            c*=.887+.156*d;
            c+=vec3(.27,.29,.26)*pow(spec,13.)+vec3(.084,.093,.076)*rim*rim;
          }else if(id<6.5){
            c*=.833+.137*d;
            c+=vec3(.175,.166,.14)*pow(spec,4.)+vec3(.099,.098,.113)*rim;
          }else if(id<7.5){
            c*=.869+.115*d+.042*n.y;
            c+=vec3(.098,.086,.065)*pow(spec,8.)+.048*rim;
          }else if(id<8.5){
            c*=.976+.035*d;
          }else if(id<9.5){
            c*=.937+.12*d;
            c+=vec3(.17,.151,.22)*pow(spec,7.);
          }else{
            alpha=uv.x;
          }
          c=mix(c,vec3(1.,.774,.77),flash*.31)+vec3(.055,.042,.019)*light;
          gl_FragColor=vec4(c,alpha);
        }`});
  }

  function build(K,stage,options={}){
    const T=K.THREE,V=K.V,small=!!options.compact,phone=!!window.LingMotion?.mobile;
    const chibi=options.chibi!==false,natural=!chibi,baby=stage==='baby',high=stage==='ascend';
    const res=(a,b,c)=>small?c:phone?b:a;
    const key=stage+':'+chibi+':'+res(0,1,2);
    let entry=library.get(key);
    const cached=!!entry;
    if(!entry)entry={refs:0,meshes:new Map()};
    const parts=new Map(),drawing=new Map();
    const g=new T.Group();
    function joint(parent,name,x=0,y=0,z=0,part='belly'){
      const m=new T.Group();m.position.set(x,y,z);m.name=name;m.userData.part=part;
      parent.add(m);parts.set(name,m);return m;
    }
    const body=joint(g,'身'),root=joint(body,'坐姿');
    const arms=[],wings=[],ears=[],eyes=[],sashes=[],feet=[],motes=[];
    // 每块会动的部位只绘一次。周向首尾共用顶点，避免额头和垂耳中线的接缝。
    function surface(node,color,type,rows,cols,point){
      if(cached)return;
      let buf=drawing.get(node.name);
      if(!buf){buf={pos:[],rgb:[],grain:[],index:[]};drawing.set(node.name,buf);}
      const {pos,rgb,grain,index}=buf,base=pos.length/3;
      for(let j=0;j<=rows;j++){
        const t=j/rows;
        for(let i=0;i<cols;i++){
          const a=i/cols*PI*2,p=point(t,sin(a),cos(a),a);
          const c=typeof color==='function'?color(t,p,i):color;
          pos.push(p[0],p[1],p[2]);
          rgb.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);
          grain.push(type,p[3]||0,p[4]||0);
          if(j<rows){
            const l=base+j*cols+i,r=base+j*cols+(i+1)%cols;
            index.push(l,r,l+cols,r,r+cols,l+cols);
          }
        }
      }
    }
    function ball(node,color,type,x,y,z,rx,ry,rz,n=12,warp){
      const m=res(n,max(6,Math.round(n*.77)),max(5,Math.round(n*.54)));
      surface(node,color,type,max(4,Math.round(m*.67)),m,(t,u,v)=>{
        const k=sin(PI*t),a=u*k,b=-cos(t*PI),c=v*k;
        const p=warp?warp(a,b,c):[a,b,c];
        return [x+rx*p[0],y+ry*p[1],z+rz*p[2],p[3]??a,p[4]??b];
      });
    }
    // 小弧线、闭合星石与金月都并入父节点，不额外创建材质或贴图。
    function thread(node,color,type,n,r,path){
      if(cached)return;
      const pts=Array.from({length:n+1},(_,i)=>path(i/n)),width=typeof r==='function'?r:()=>r;
      const frames=pts.map((p,i)=>{
        const a=pts[max(0,i-1)],b=pts[min(n,i+1)];
        const f=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
        const l=V().crossVectors(f,abs(f.z)<.88?V(0,0,1):V(0,1,0)).normalize();
        return [p,l,V().crossVectors(l,f)];
      });
      surface(node,color,type,n,res(7,6,5),(t,u,v)=>{
        const [p,l,f]=frames[Math.round(t*n)],w=width(t);
        return [p[0]+w*(u*l.x+v*f.x),p[1]+w*(u*l.y+v*f.y),p[2]+w*(u*l.z+v*f.z)];
      });
    }
    function star(node,color,type,x,y,z,r,turn=0,opacity=1){
      surface(node,color,type,2,10,(t,u,v,a)=>{
        const angle=a+turn,w=(cos(5*a)>.1?r:.47*r)*sin(t*PI);
        return [x+w*sin(angle),y+w*cos(angle),z+r*.275*(t-.5),opacity,0];
      });
    }
    function moon(node,type,x,y,z,r,turn,opacity=1){
      const a=cos(turn),b=sin(turn);
      surface(node,golden,type,res(24,18,14),res(10,8,7),(t,u,v)=>{
        const q=(t-.5)*3.95,w=r*.22*pow(max(0,sin(t*PI)),.8);
        const X=(r*.88+w*u)*sin(q),Y=-(r*.88+w*u)*cos(q);
        return [x+a*X-b*Y,y+b*X+a*Y,z+w*v*.71,opacity,0];
      });
    }

    // 增加面颊横向体量而非拉长鼻梁；两种造型的眼部、口鼻都按同一面部截面取深度。
    const rx=natural?(baby?.472:.424):(baby?.514:.445);
    const ry=natural?(baby?.395:.341):(baby?.434:.389);
    const rz=natural?(baby?.402:.358):(baby?.443:.397);
    const height=natural?(baby?.69:high?.788:.758):(baby?.755:high?.923:.866);
    const head=joint(root,'头',0,height,natural?.158:.061,'head');
    const cheek=b=>1-(natural?.169:.096)*b-.034*b*b;
    function faceZ(x,y){
      const b=y/ry,a=x/(rx*cheek(b));
      return rz*sqrt(max(.001,1-a*a-b*b))*(1-(natural?.056:.023)*b);
    }
    const headColor=natural?0xffcbd1:pink;
    ball(head,headColor,FACE,0,0,0,rx,ry,rz,res(40,38,32),(a,b,c)=>
      [a*cheek(b),b,c*(1-(natural?.056:.023)*b),a,b]);
    function eye(s){
      const x=s*rx*(natural?.467:.396),y=ry*(natural?.018:-.039),z=faceZ(x,y);
      const r=rx*(natural?(baby?.135:.122):(baby?.163:.15));
      const lid=joint(head,'眼睑'+s,x,y,z,'head');eyes.push(lid);
      lid.rotation.y=s*(natural?.401:.315);
      ball(lid,0x522540,EYE,0,0,-.002,r,r*(natural?1.038:1.158),r*.48,22);
      for(let j=0;j<2;j++){
        const d=.58+j*.24;
        thread(lid,0x572d49,INK,4,t=>r*(.103-.091*t),t=>[
          s*r*(d+t*(.20+j*.068)),r*((j?.525:.858)+t*(.305-j*.107)+.06*t*t),.002-r*.15*t]);
      }
      for(let i=0;i<(baby?2:3);i++){
        const a=s*rx*[.676,.594,.523][i],b=-ry*[.126,.238,.179][i];
        star(head,0xffdbac,STAR,a,b,faceZ(a,b)+.006,rx*[.042,.022,.015][i],s*(i*.45-.08));
      }
    }
    for(const s of sides)eye(s);

    const lip=-(natural?.226:.174)*ry,span=rx*(natural?.148:.106);
    const front=faceZ(0,lip),lipH=span*(natural?.718:.82);
    const jaw=joint(head,'下颌',0,lip-lipH*.52,front-.029,'head');
    ball(jaw,cream,PEARL,0,-lipH*.34,.019,span*.716,lipH*.569,span*.45,14);
    for(const s of sides){
      const offset=s*span*.743;
      ball(head,milk,PEARL,offset,lip,front-.010,span,lipH,span*(natural?.62:.585),18,
        (a,b,c)=>[a*(1-.09*b),b,c-.166*a*s]);
      if(natural){
        // 轻短的兔须贴近丰厚脸颊，不让细长胡须成为剪影。
        for(let i=0;i<2;i++){
          thread(head,0xffefe3,STAR,6,t=>.00121*(1-.83*t),t=>{
            const x=span*(1.14+1.79*t);
            return [s*x,lip+lipH*(.12-.32*i)+.013*t*(1-2*i),front+.021-.025*t*t];
          });
        }
      }
    }
    const noseY=lip+lipH*.67,noseZ=front+span*(natural?.398:.385),nose=rx*(natural?.059:.062);
    ball(head,berry,GEM,0,noseY,noseZ,nose,nose*.635,nose*.362,14,
      (a,b,c)=>[a*(1+.52*b),b,c]);
    if(natural){
      const z=front+span*.421;
      thread(head,0xbe7e7e,INK,5,.00245,t=>[0,noseY-lipH*.31-t*lipH*.465,z+.002*t]);
      for(const s of sides)thread(head,0xbb7d79,INK,7,t=>.00261*(1-.61*t),t=>
        [s*span*.824*t,lip-lipH*.111-.010*sin(t*PI)+.002*t,z+.005*sin(t*PI)+.006*t]);
    }
    const mouth=joint(head,'嘴',0,lip-.012,front+.04,'head');
    const top=joint(head,'头顶',0,ry+.056,0,'head');
    const cx=baby?.193*rx:0,cy=ry*(baby?.706:.665);
    const crest=joint(head,'月冠',cx,cy,faceZ(cx,cy)+.006,'head');
    const mount=joint(crest,'镶嵌',0,0,0,'head');
    mount.rotation.x=-.666;
    moon(mount,GOLD,0,.019,.011,rx*(baby?.198:.218),baby?.574:0);
    if(!baby)star(mount,0xc3a3ea,GEM,0,.017,.024,rx*.079,.023);

    // 耳根从颅顶外侧弯下。写实版在眉线上形成宽拱，再垂到肩前，耳片本身有厚度和浅耳窝。
    for(const s of sides){
      const wide=natural?(baby?.134:.141):(baby?.103:.115);
      const len=natural?(baby?.576:high?.712:.675):(baby?.468:high?.642:.602);
      const w=joint(head,'耳根'+s,s*rx*(natural?.405:.762),ry*(natural?.598:.332),natural?.046:.137,'wing');
      w.userData.s=s;w.rotation.z=s*(high?.42:.06);wings.push(w);
      const e=joint(w,'垂耳'+s,0,0,0,'wing');ears.push(e);
      const bend=natural?(baby?.338:.335):(baby?.167:.203);
      const arc=t=>{
        if(natural){
          // 在耳根预留一小段向上的弓形，再沿头侧向下，不让整条耳朵横着伸离头部。
          const q=t<=.375?t/.375:(t-.375)/.625;
          const x=t<=.375?bend*(.445*q+.555*q*q*(3-2*q)):bend+.044*q*pow(1-q,2)-.024*q*q;
          const y=t<=.375?.112*sin(PI*q)-.061*q*q:-.061-(len-.061)*q;
          return [s*x,y,.171*sin(PI*t*.556)+.069*t*t];
        }
        const turn=1-pow(1-t,2.1);
        return [s*(bend*turn+.024*sin(t*PI*1.6)+.016*t),-len*t+.018*sin(PI*t)*pow(1-t,1.6),
          .054*sin(PI*t*.57)-.053*t*t];
      };
      function shape(t,u,v){
        const p=arc(t),r=pow(max(0,sin(t*PI)),.445)*(.699+.447*t);
        const c=wide*r;
        if(natural){
          const a=arc(max(0,t-.021)),b=arc(min(1,t+.021));
          const angle=Math.atan2(s*(b[0]-a[0]),a[1]-b[1]);
          const breadth=c*(u+.222*v)*(.835+.122*t);
          const well=.041*max(0,v*v*v)*r;
          return [p[0]+s*cos(angle)*breadth,p[1]+sin(angle)*breadth,
            p[2]+(.596*v-.428*u)*c-well,u,v];
        }
        return [p[0]+s*(u-.228*v)*c*.865,p[1]+u*c*(1-t)*.31,
          p[2]+(v*.57+.177*u)*c,u,v];
      }
      surface(e,(t,p)=>p[4]>.745&&t>.347&&t<.904?(natural?0xf7a6b0:0xfcc1ca):(natural?0xffcece:0xffc4cc),
        FUR,res(28,22,14),res(24,18,12),(t,u,v)=>shape(.5-.5*cos(PI*t),u,v));
      if(!baby){
        const band=natural?.51:.297;
        surface(e,cuff,GOLD,4,res(22,16,10),(t,u,v)=>{
          const a=band+(t-.5)*.043,p=shape(a,u,v),q=arc(a),k=1.04+.019*sin(PI*t);
          return [q[0]+(p[0]-q[0])*k,p[1],q[2]+(p[2]-q[2])*k];
        });
        if(high){
          const p=shape(band,-.23,.99);
          for(let j=0;j<4;j++)ball(e,0xf6c385,GOLD,p[0]+.021*cos(j*PI/2),p[1]+.021*sin(j*PI/2),p[2]+.006,.016,.017,.009,8);
          ball(e,0xffdfa3,GOLD,p[0],p[1],p[2]+.012,.011,.011,.009,8);
        }
      }
    }

    // 粉团捧爪端坐；垂耳兔胸腹前倾，前掌承重，折起的后腿构成更宽的坐姿。
    const w=natural?(baby?.315:.354):baby?.31:.348;
    const h=natural?(baby?.253:high?.342:.323):(baby?.274:high?.362:.342);
    const trunk=joint(root,'糯米肚',0,h-.008,natural?-.051:-.024);
    ball(trunk,headColor,BELLY,0,0,0,w,h,w*(natural?1.138:.951),32,
      (a,b,c)=>[a*(1-.191*b),b,c*(1-.073*b)+(natural?.365:.079)*b]);
    for(const s of sides){
      const k=baby?.85:1;
      const foot=joint(root,'后脚'+s,s*k*(natural?.251:.146),.078*k,natural?.071:.201);
      feet.push(foot);
      foot.rotation.y=s*(natural?.165:.177);
      if(natural){
        ball(foot,0xfbc4cb,FUR,0,.152*k,-.236*k,.171*k,.218*k,.262*k,24,
          (a,b,c)=>[a,b,c+.161*b]);
      }
      ball(foot,natural?cream:0xffc7d0,FUR,0,0,.014*k,.123*k,.082*k,(natural?.213:.15)*k,18,
        (a,b,c)=>[a*(1+.08*c),b,c]);
      const toeZ=natural?.145:.084;
      ball(foot,milk,PEARL,0,-.045*k,toeZ*k,.075*k,.018*k,.046*k,9);
      for(let j=-1;j<2;j++)ball(foot,rose,PEARL,j*.034*k,-.033*k,(toeZ+.036-abs(j)*.007)*k,
        .014*k,.012*k,.011*k,7);
      const arm=joint(root,'前爪'+s,s*k*(natural?.137:.202),h*1.476,natural?.22:.187);
      arms.push(arm);
      const x0=natural?-.046:-.138,z0=natural?.102:.158,y0=high?-.264:-.243;
      const y=natural?.062-h*1.476:(baby?-.221:y0)*k;
      const end=[s*k*x0,y,z0*k];
      surface(arm,natural?0xffe6df:0xffd5d9,FUR,res(18,14,10),res(16,12,8),(t,u,v)=>{
        t=.5-.5*cos(t*PI);
        const radius=k*(natural?.086:.089)*pow(max(0,sin(t*PI)),natural?.226:.475)*(1.16-.221*t);
        return [s*x0*k*t+u*radius+s*.015*sin(t*PI),y*t+.033*k*cos(PI*t)+v*radius*.202-u*radius*(natural?.097:.38),z0*k*t+v*radius];
      });
      if(natural)ball(arm,0xffeee6,FUR,end[0],end[1],end[2]+.017,.082*k,.061*k,.112*k,15);
      if(s===1){
        const hand=joint(arm,'持拍',...end);
        hand.rotation.set(.2,0,-.55);if(baby)hand.scale.setScalar(.78);
      }
    }
    const tail=joint(root,'云尾',0,.211,natural?-.423:-.347,'tail');
    const size=baby?.091:.121;
    for(const [x,y,z,k] of [[0,0,0,1.14],[-.65,-.22,-.48,.69],[.63,-.26,-.53,.71],[0,.49,-.705,.669],[.09,-.36,-.81,.55]])
      ball(tail,milk,FUR,size*x,size*y,size*z,size*k,size*k,size*k,13);
    if(!baby){
      // 披帛只有原来的两道宽褶。背后贴肩、两侧下垂，化形时末端才向后舒展。
      const sy=height-.244;
      surface(root,sky,SILK,res(24,18,12),res(10,8,6),(t,u,v)=>{
        const a=(t-.5)*PI;
        return [(.315+.029*v)*sin(a),sy+.059*u-.014*cos(a),-.026-(.319+.028*v)*cos(a)];
      });
      for(const s of sides){
        const side=joint(root,'披帛'+s,s*(natural?.303:.329),sy,natural?.095:.129);
        sashes.push(side);
        surface(side,sky,SILK,res(23,18,13),res(22,16,10),(t,u,v)=>{
          const drift=t*t*t,fold=sin(u*4.6+t*1.38);
          const x=.045*t+(high?.137:.107)*drift+(natural?.054:.037)*sin(t*PI);
          const y=-(sy+.048)*sin(t*1.426)+(.124+.037*fold)*drift;
          const z=-(natural?.087:.081)*t-(high?.396:.22)*drift;
          return [s*(x+.132*u*(.85+.261*t)+.018*fold+.014*v),
            y+.064*u*(1-t)+.014*fold+.019*v*drift,z+.143*u+.057*fold+.021*v-.109*pow(1-t,3)];
        });
      }
    }
    if(high){
      const seat=joint(root,'云座',0,-.017,0);
      surface(seat,milk,PEARL,res(14,11,8),res(56,44,32),(t,u,v,a)=>{
        const k=sin(t*PI)*(1+.076*cos(7*a+.45)+.023*sin(3*a));
        return [.491*u*k,-.074*cos(t*PI)+.019*sin(6*a)*k,.437*v*k];
      });
      const halo=joint(head,'月晕',0,(natural?.421:.455),-.23,'head');
      moon(halo,HALO,0,0,0,.236,0,.122);
      for(let j=-1;j<=1;j++)star(halo,0xffdb9c,HALO,.17*j,-.193+.036*abs(j),.014,j?.017:.023,.1,.326);
      for(const s of sides){
        const m=joint(root,'碎星'+s,s*.702,.84,-.274,'head');motes.push(m);
        star(m,0xffdbac,HALO,0,.434,0,.014,.3,.56);
        star(m,0xffefcd,HALO,s*.052,.16,0,.019,.1,.53);
        star(m,0xffe9b9,HALO,s*.082,-.135,0,.011,.1,.46);
      }
    }

    // 同屏、同阶、同采样的几何按引用计数；关节与状态始终每只独立。换宠在最后一次释放时清空缓存。
    if(!cached){
      for(const [name,b] of drawing){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
        geo.setAttribute('pigment',new T.Float32BufferAttribute(b.rgb,3));
        geo.setAttribute('grain',new T.Float32BufferAttribute(b.grain,3));
        geo.setIndex(b.index);geo.computeVertexNormals();geo.computeBoundingBox();
        entry.meshes.set(name,geo);
      }
      library.set(key,entry);
    }
    entry.refs++;
    const coat=material(T,natural),veil=high?material(T,natural,true):null;
    for(const [name,geo] of entry.meshes){
      const node=parts.get(name),mist=name==='月晕'||name.startsWith('碎星');
      const obj=new T.Mesh(geo,mist?veil:coat);
      obj.userData.part=node.userData.part;
      if(mist)obj.raycast=()=>{};
      node.add(obj);
    }
    drawing.clear();
    g.userData.chibi=chibi;
    let disposed=false;
    g.userData.dispose=()=>{
      if(disposed)return;disposed=true;
      coat.dispose();veil?.dispose();
      if(--entry.refs===0){
        entry.meshes.forEach(geo=>geo.dispose());library.delete(key);
      }
      // 舞台在建模后单独挂载球拍和头顶星星。
      g.traverse(o=>{
        if(!o.isMesh||o.material===coat||o.material===veil)return;
        o.geometry.dispose();
        for(const m of [].concat(o.material))if(m!==K.outlineMat)m.dispose();
      });
    };
    const facing=natural?-.26:-.173;
    g.rotation.y=facing;
    g.scale.setScalar(natural?(baby?1.29:high?1.17:1.324):baby?1.247:high?1.06:1.282);
    function update(t,dt,state={}){
      const a=state.act;
      const cast=a==='cast'||a==='lunge'||a==='catch'||a==='throw'?1:0;
      const hurt=a==='hurt'?1:0,walk=min(1,state.walkSpeed||0);
      const pulse=sin(t*(state.sleep?1.47:2.41));
      root.scale.y=1+.009*pulse;
      root.scale.x=1-.003*pulse;
      coat.uniforms.flash.value=hurt;
      coat.uniforms.pet.value=state.pet?1:0;
      coat.uniforms.light.value=a==='heal'||a==='buff'?1:0;
      for(let i=0;i<2;i++){
        const s=sides[i],w=wings[i],ear=ears[i];
        const stride=sin(t*9)*walk*s;
        arms[i].rotation.x=-.044*pulse-.71*cast*(i?.84:1)+.32*stride+.132*hurt;
        arms[i].rotation.z=s*(.008*pulse+.202*cast);
        feet[i].rotation.x=-.28*stride;
        ear.rotation.z=-w.rotation.z*.69+s*(-.31*(high?.42:.06)+.021*sin(t*2.83+s)+.077*cast);
        ear.rotation.x=.043*sin(t*2.06+s)-.065*hurt+.079*cast;
        const cloth=sashes[i];
        if(cloth){
          cloth.rotation.x=.016*sin(1.95*t)-.105*cast+.034*walk;
          cloth.rotation.z=s*(.006*sin(t*2.68+s*.44)+.065*cast);
        }
        const m=motes[i];
        if(m){
          m.position.y=.79+.107*sin(t*1.23+s*1.37);
          m.scale.setScalar(.78+.18*sin(t*2.34+s));
        }
      }
      if(high){
        const halo=parts.get('月晕');
        halo.position.y=(natural?.421:.455)+.009*sin(t*1.65);
        halo.rotation.z=3.88+.039*sin(t*1.48)+.09*cast;
      }
    }
    update(0,0);
    const lift=high?.23:0,modelHeight=K.bounds(g).getSize(V()).y;
    return {g,body,head,tail,crest,jaw,hand:parts.get('持拍'),mouth,top,eyes,blush:[],wings,update,lift,
      hover:high,modelHeight,centerY:height*.74,forwardYaw:facing,localBreathing:true,
      frameY:modelHeight*.501+lift,lookK:.72,pitchK:baby?1.3:1.05,headDown:.2,
      bouncy:baby?.82:high?.43:.55,arenaBounce:.38,trialFraming:true,footprint:baby?.84:1};
  }

  LP.moon = {
    label: '广寒灵兔', name: '小婵', element: '风',
    voice: { pitch: 1700, type: 'sine' },
    egg: { shell: 0xfde3ee, spot: 0xf7cd5c, glow: 0xc9d0ff },   /* the pink fur, the moon gold, the periwinkle 披帛 */
    hatchLine: '呼～从月亮上跳下来啦！主人好～',
    lines: {
      head: ['嘿嘿，月牙别碰歪了', '再摸摸头嘛', '今晚打几局？', '月亮出来啦～'],
      belly: ['肚子软软的像糯米团', '咯咯咯好痒', '别戳，要变成汤圆了'],
      wing: ['耳朵垂下来才可爱', '耳朵扇一扇，风就来了', '轻点揪耳朵嘛'],
      tail: ['尾巴是一朵云哦', '别抓，云要散啦'],
      pet: ['好舒服…想睡觉了', '主人的手好暖', '再揉揉耳朵根'],
      eat: ['好甜！比月饼还甜', '啊呜～', '灵果最好吃了'],
      catch: ['接住啦！清风送球～', '月下接杀，稳！', '再来一个！'],
      night: ['Zzz…（梦见广寒宫）']
    },
    stageNotes: {
      baby: '刚破壳的粉色小糯米团，几乎全是圆脑袋：一对短短的垂耳贴在脸旁，紫罗兰色的大眼睛闪着星光，脸颊上几颗金色小星星雀斑，奶白的兔子嘴，头顶歪别着一枚金月牙发夹，身后一小朵云做尾巴。',
      adult: '圆滚滚坐着的月宫灵兔：长长的垂耳戴着金耳环，额前一弯金月牙，月牙怀里嵌着一颗淡紫星石；肩上搭着一条淡紫披帛，两端垂在身侧轻轻飘动，小爪子轻轻收在身前，屁股上一大朵云尾巴。',
      ascend: '化形后坐着一朵小云飘在空中，全身泛着柔和的月光：耳环上开着小桂花，额前的月牙冠托着一颗发光的星石，披帛长长地向身后飘扬，脑后一弯月牙光环，身边几颗星星一闪一闪。'
    },
    build
  };
})();
