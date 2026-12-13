/* Shared building kit for 灵宠 models. Everything is plain geometry + toon shading + ink outline; no images. */
(function () {
  function makeKit(THREE) {
    const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
    const INK = 0x1c2422;
    const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    const noRay = () => {};
    const toon = (c, extra) => new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, extra || {}));
    function part(geo, color, o) {
      o = o || {};
      const m = new THREE.Mesh(geo, toon(color, o.mat));
      if (o.outline !== false) {
        /* ink shell: scaled about the geometry's own centre (so off-centre parts stay ringed evenly); without an explicit ow the
           shell is ~0.026 units thick whatever the part's size, so big bodies don't get a fat line and small bits still get one */
        if (!geo.boundingSphere) geo.computeBoundingSphere();
        const bs = geo.boundingSphere, ow = o.ow || Math.min(1.25, Math.max(1.03, 1 + 0.026 / Math.max(1e-3, bs.radius)));
        const ol = new THREE.Mesh(geo, outlineMat); ol.scale.setScalar(ow); ol.position.copy(bs.center).multiplyScalar(1 - ow); ol.raycast = noRay; m.add(ol);
      }
      if (o.part) m.userData.part = o.part;
      return m;
    }
    const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o || {}));
    /* vertex-colour gradient: colour without any texture */
    function vgrad(geo, c1, c2, lo, hi) {
      const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), a = new THREE.Color(c1), b = new THREE.Color(c2), t = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { const k = Math.min(1, Math.max(0, (pos.getY(i) - lo) / (hi - lo))); t.copy(a).lerp(b, k); col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
    }
    const mix = (c1, c2, k) => new THREE.Color(c1).lerp(new THREE.Color(c2), k).getHex();
    /* long curved plume: a thin shaft plus overlapping feather vanes that widen toward a glowing eye-spot */
    function plume(points, r, color, partName, tipColor, glowMat, vane) {
      const curve = new THREE.CatmullRomCurve3(points), g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, r * 0.45, 6), toon(color, glowMat)); shaft.userData.part = partName; g.add(shaft);
      const n = 7, up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const t = 0.22 + i / (n - 1) * 0.66, pnt = curve.getPointAt(t), tan = curve.getTangentAt(t);
        const w = vane * (0.55 + t * 0.6);
        const leaf = part(new THREE.SphereGeometry(1, 12, 8), i % 2 ? tipColor : color, { part: partName, ow: 1.08, mat: glowMat });
        leaf.scale.set(w, w * 1.9, w * 0.3); leaf.position.copy(pnt); leaf.quaternion.setFromUnitVectors(up, tan); g.add(leaf);
      }
      const end = curve.getPointAt(1);
      const eye = part(new THREE.SphereGeometry(1, 18, 12), tipColor, { part: partName, ow: 1.06 }); eye.scale.set(vane * 1.5, vane * 1.9, vane * 0.35); eye.position.copy(end); eye.rotation.x = -0.35; g.add(eye);
      const ring = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), toon(color)); ring.scale.set(vane * 0.95, vane * 1.2, vane * 0.4); ring.position.copy(end).z += vane * 0.12; ring.rotation.x = -0.35; g.add(ring);
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), basic(0xffffff)); core.scale.set(vane * 0.45, vane * 0.55, vane * 0.45); core.position.copy(end).z += vane * 0.26; g.add(core);
      return g;
    }
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    /* halo / aura / motes / clouds: flag a group as effect so cameras frame the pet's body, not its glow */
    const fx = o => { o.userData.fx = true; o.traverse(n => { n.raycast = noRay; }); return o; };
    /* world bounding box of everything except effect groups (userData.fx) — used by the pages to frame a pet */
    function bounds(root) {
      const box = new THREE.Box3(), b = new THREE.Box3();
      root.updateMatrixWorld(true);
      (function walk(o) {
        if (o.userData && o.userData.fx) return;
        if (o.isMesh && o.visible !== false) { const gm = o.geometry; if (!gm.boundingBox) gm.computeBoundingBox(); b.copy(o.userData.poseBounds || gm.boundingBox).applyMatrix4(o.matrixWorld); box.union(b); }
        o.children.forEach(walk);
      })(root);
      return box.isEmpty() ? box.setFromObject(root) : box;
    }
    // 单宠取景只量初始姿势，放到移动、转身的外层节点之前调用。
    // 采样到转轴的半径，长尾转向镜头时也有余量。蒙皮沿用模型提供的静止边界。
    function profile(pet) {
      const box = bounds(pet.g), p = V(), corners = new THREE.Box3();
      let radius = 0, top = box.max.y;
      function visit(o, effect) {
        if (!o.visible) return;
        effect = effect || o.userData.fx;
        if (o.isMesh && (!effect || o.geometry.type === 'TorusGeometry')) {
          const geo = o.geometry;
          if (o.isSkinnedMesh || effect) {
            if (!geo.boundingBox) geo.computeBoundingBox();
            corners.copy(o.userData.poseBounds || geo.boundingBox).applyMatrix4(o.matrixWorld);
            // 只为常驻光环的上缘留空，不让地面的水波和粒子决定主体大小。
            top = Math.max(top, corners.max.y);
            if (!effect) radius = Math.max(radius, Math.hypot(
              Math.max(Math.abs(corners.min.x), Math.abs(corners.max.x)),
              Math.max(Math.abs(corners.min.z), Math.abs(corners.max.z))));
          } else {
            const pos = geo.attributes.position, stride = Math.max(1, Math.ceil(pos.count / 1600));
            for (let i = 0; i < pos.count; i += stride) {
              p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
              radius = Math.max(radius, Math.hypot(p.x, p.z));
            }
          }
        }
        for (const child of o.children) visit(child, effect);
      }
      visit(pet.g, false);
      const lift = pet.lift ? pet.lift + .10 : 0;
      // 原来已为长尾模型留出的空间也要保留。
      const reach = pet.g.userData.modelId ? Math.hypot(
        Math.max(Math.abs(box.min.x), Math.abs(box.max.x)),
        Math.max(Math.abs(box.min.z), Math.abs(box.max.z))) + .15 : 0;
      return {box, radius, reach, height: box.max.y - box.min.y, top: top + lift, crown: box.max.y + lift};
    }

    function stageView(shape, aspect, focus) {
      const tan = Math.tan(17.5 * Math.PI / 180);
      const base = focus || .78, y = Math.max(base, shape.top * .46);
      const above = shape.crown + .15 - 1.9, below = 1.9 - base;
      // 原镜头内头顶到视线的夹角不超过半个视场，直接解出最短距离。
      const span = (above + below) / tan;
      const clearance = (span + Math.sqrt(Math.max(0, span * span + 4 * above * below))) / 2;
      // 只拉远过大的造型。身高、转身宽度、悬浮与头冠各自约束镜头。
      const distance = Math.max(4.9, 5.1 / aspect,
        clearance, shape.reach / Math.sin(Math.atan(tan * aspect)),
        shape.height / (2 * tan * .575),
        (shape.radius + .08) / Math.sin(Math.atan(tan * aspect * .745)),
        (shape.top + .13 - y) / (tan * .82) + .36 * shape.radius);
      return {y, distance};
    }

    // 同屏按身高排布时，再限制翼展和前后跨度，避免扁长造型按比例放大数倍。
    const groupScale = (size, height, minHeight, span) =>
      height / Math.max(minHeight, size.y, size.x / span, size.z / (span + .2));
    /* 山海经造型工具。按曲线扫出可变截面，宽轴尽量朝向镜头平面，适合羽片、飘带和鹿角。 */
    function sculpt(stage,detail=false,plush=false) {
      const baby = stage === 'baby', spirit = stage === 'ascend';
      function put(parent, object, x = 0, y = 0, z = 0) {
        object.position.set(x, y, z);
        if (parent) parent.add(object);
        return object;
      }
      const group = (parent, ...pos) => put(parent, new THREE.Group(), ...pos);
      const g = group(), body = group(g), head = group(body), jaw = group(head), tail = group(body);
      const R = { g, body, head, jaw, tail, mouth: group(head), top: group(head), hand: group(body),
        eyes: [], blush: [], wings: [], crest: group(head), centerY: 0.8, lift: spirit ? 0.15 : 0,
        hover: spirit, pitchK: baby ? 1.2 : 1, footprint: baby ? 0.75 : 1, bouncy: baby ? 1.3 : 1 };
      function wing(parent, s, ...pos) {
        const w = group(parent, ...pos);
        w.userData.s = s;
        R.wings.push(w);
        return w;
      }
      // 一个活动关节内按触摸部位合并网格。绒、羽、釉、金和发光纹共用顶点格式，
      // 避免每一束短绒都单独向显卡发一次绘制请求。
      // grain.z 依次对应绒毛、羽片、釉面、金属和发光纹（0～4）。
      const batches = new Map();
      const silk = new THREE.MeshPhongMaterial({vertexColors:true,side:THREE.DoubleSide,
        specular:0x10151b,emissive:0xffe6bd,emissiveIntensity:0});
      silk.customProgramCacheKey = () => 'shanhai-fiber-1';
      silk.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute vec3 grain; varying vec3 vGrain;\n' +
          shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGrain=grain;');
        // 横轴沿毛束或羽片的宽度，纵轴顺生长方向。纹理随几何体转动，不依赖屏幕坐标。
        shader.fragmentShader = 'varying vec3 vGrain;\n' + shader.fragmentShader.replace(
          'gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
          vec3 n = normal;
          vec3 viewDir = normalize(vViewPosition);
          float u=vGrain.x, t=vGrain.y, mode=vGrain.z;
          float edge=pow(1.-clamp(dot(n,viewDir),0.,1.),2.6);
          float key=clamp(dot(n,normalize(vec3(-.52,.72,.54)))*.57+.49,0.,1.);
          float fill=max(0.,dot(n,normalize(vec3(.94,.45,-.35))));
          vec3 dye=diffuseColor.rgb;
          vec3 gleam=mix(vec3(.58,.85,1.),vec3(1.,.75,.48),smoothstep(.0,.4,dye.r-dye.b));
          float satin=pow(max(0.,dot(n,normalize(viewDir+vec3(-.62,.73,.38)))),18.);
          float strand=0.;
          if(mode<1.5){
            float along=u*54.+3.5*sin(5.*t+u*2.)+sin(11.*t+u*17.);
            float across=83.*(t-.26*abs(u))+.65*sin(u*7.);
            float a=mode<.5?along:across;
            strand=(sin(a)+.52*sin(2.17*a+1.)+.32*sin(4.37*a))*.029;
            if(mode>.5){
              float quill=1.-smoothstep(.0,.055,abs(u));
              strand+=quill*.27-.19*smoothstep(.65,1.,abs(u));
            }
          }
          vec3 base=dye*(vec3(.37,.375,.455)+vec3(.68,.643,.57)*key+.17*fill+strand);
          float shiny=mode>1.5?1.:.34;
          base+=gleam*(edge*(.09+.38*max(0.,n.y)+.15*fill)+satin*.34*shiny);
          if(mode>2.5){
            float reflection=sin(n.y*13.+n.x*4.+n.z*3.)*.28+.73;
            base=dye*(reflection+.43*key)+vec3(1.,.85,.54)*(.48*satin+.24*edge);
          }
          if(mode>3.5)base=dye*(.9+.16*key)+gleam*edge*.06;
          vec3 high=max(base-vec3(.82),vec3(0.));
          base=base-high+.18*(1.-exp(-high/.18));
          gl_FragColor=vec4(base+totalEmissiveRadiance,diffuseColor.a);`);
      };
      // 精细材质。毛束与羽枝沿自身的生长方向，表面纹理固定在模型坐标上。
      // 额外模式 5 为虹膜，6 为金鳞，7 为短绒，8 为海水釉，9 为偏光镜片，10～12 为虎身、虎腿和虎脸。
      if(detail){
        silk.customProgramCacheKey=()=>plush?'spirit-plush-1':'spirit-satin-2';
        silk.extensions={derivatives:true};
        silk.onBeforeCompile=shader=>{
          const varying='varying vec3 vGrain; varying vec3 vLocal;\n';
          shader.vertexShader=varying+'attribute vec3 grain;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\n vGrain=grain; vLocal=position;');
          shader.fragmentShader=varying+`
          float thread(float phase){
            // 远处的细纹逐渐消失，避免手机小图在运动中闪动。
            #if defined(GL_OES_standard_derivatives) || __VERSION__ >= 300
              return sin(phase)*(1.-smoothstep(.85,3.1,fwidth(phase)));
            #else
              return sin(phase)*.36;
            #endif
          }
          float seed(vec3 p){
            p=fract(p*vec3(.1031,.103,.0973));
            p+=dot(p,p.yzx+33.33);
            return fract((p.x+p.y)*p.z);
          }
          float fuzz(vec3 p){
            vec3 cell=floor(p),f=fract(p);
            f=f*f*(3.-2.*f);
            vec3 x=vec3(1.,0.,0.),y=x.zxy,z=x.yzx;
            return mix(
              mix(mix(seed(cell),seed(cell+x),f.x),mix(seed(cell+y),seed(cell+x+y),f.x),f.y),
              mix(mix(seed(cell+z),seed(cell+z+x),f.x),mix(seed(cell+z+y),seed(cell+z+x+y),f.x),f.y),f.z)-.5;
          }
          float spot(vec2 p,float r){
            return 1.-smoothstep(r*.74,r,length(p));
          }
          vec3 enamelEye(vec2 p,vec3 iris){
            vec3 ink=vec3(.004,.006,.022);
            float d=length(p);
            float a=atan(p.y,p.x+.00001);
            float light=smoothstep(-.74,.81,-p.y);
            float spoke=thread(a*32.+2.*sin(18.*d))+.58*thread(a*53.-7.*d);
            vec3 c=mix(ink,iris,.13+.84*light+.078*spoke);
            c+=iris*.29*exp(-abs(d-.66)*18.)+vec3(.29,.21,.17)*pow(light,4.);
            c=mix(ink,c,1.-smoothstep(.75,.95,d));
            c=mix(ink,c,smoothstep(.43,.51,length((p-vec2(0.,.095))*vec2(1.11,.88))));
            c+=vec3(.16,.18,.23)*smoothstep(.01,.8,p.y)*(1.-smoothstep(.76,1.,d));
            c+=vec3(.99,.97,.88)*spot(p-vec2(-.29,.35),.191);
            c+=vec3(.81,.92,1.)*spot(p-vec2(.31,-.42),.095);
            c+=vec3(.5,.8,1.)*spot(p-vec2(-.023,.49),.056);
            return c;
          }
          // 虎额以中线为轴，三道横纹朝两侧弯曲，眼角的纹路沿颧弓转向。
          float inkStroke(float d,float w){
            return 1.-smoothstep(w,w+.005,abs(d));
          }
          float tigerMask(vec3 p){
            float x=abs(p.x),y=p.y;
            float ink=0.;
            for(int i=0;i<3;i++){
              float f=float(i),reach=.106+.059*f;
              float a=x/reach;
              float line=.121+.077*f-.037*a*a+.009*sin(5.*a+.5*f);
              ink=max(ink,inkStroke(y-line,.002+.015*(1.-a*a))*(1.-smoothstep(.69,1.,a)));
            }
            ink=max(ink,inkStroke(x,.009+.006*sin(45.*y))*smoothstep(.072,.139,y)*(1.-smoothstep(.261,.305,y)));
            float temple=sin((y+.042)*19.)*.038;
            ink=max(ink,inkStroke(x-.316-temple,.012+.006*cos(y*31.))*smoothstep(-.132,-.068,y)*(1.-smoothstep(.132,.223,y)));
            ink=max(ink,inkStroke(y-.042-.61*(x-.17),.018)*smoothstep(.053,.133,x)*(1.-smoothstep(.267,.312,x)));
            ink=max(ink,inkStroke(y+.096+.027*sin(27.*(x-.21)),.009)*smoothstep(.109,.201,x)*(1.-smoothstep(.29,.376,x)));
            ink=max(ink,inkStroke(y+.165+.046*sin(10.*(x-.08)),.014)*smoothstep(.154,.263,x)*(1.-smoothstep(.355,.406,x)));
            ink=max(ink,inkStroke(y+.027+.33*(x-.231),.011)*smoothstep(.197,.254,x)*(1.-smoothstep(.33,.378,x)));
            return ink*smoothstep(-.045,.121,p.z);
          }
          `+shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
          vec3 n=normal, v=normalize(vViewPosition), l=normalize(vec3(-.48,.77,.56));
          vec3 dye=diffuseColor.rgb;
          float u=vGrain.x,t=vGrain.y,m=vGrain.z;
          float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
          float key=clamp(dot(l,n)*.5+.5,0.,1.);
          float back=max(0.,dot(n,normalize(vec3(.83,.58,-.54))));
          float spec=max(0.,dot(n,normalize(l+v)));
          vec3 warm=vec3(1.,.8,.56),cool=vec3(.45,.79,1.);
          vec3 glint=mix(cool,warm,smoothstep(.01,.34,dye.r-dye.b));
          // 虎纹用躯干和腿部的曲面坐标绘制，随皮毛一起弯曲。
          if(m>11.5){
            dye=mix(dye,vec3(.014,.019,.053),tigerMask(vLocal));
          }else if(m>9.5){
            float bodyStripe=abs(fract(5.7*vLocal.z+.33*sin(11.*t+7.*vLocal.z)+.68*t)-.5);
            float legStripe=abs(fract(6.6*vLocal.y+.21*sin(12.*vLocal.z)+1.2*vLocal.z)-.5);
            float width=m<10.5?smoothstep(.22,.62,t)*(.182+.061*sin(17.*vLocal.z+6.*t)):
              .182*smoothstep(.22,.44,t)*(1.-smoothstep(.48,.84,t))*smoothstep(.023,.126,abs(vLocal.x));
            float d=m<10.5?bodyStripe:legStripe;
            float line=1.-smoothstep(width,width+.035,d);
            dye=mix(dye,vec3(.016,.029,.103)+vec3(.046,.081,.166)*smoothstep(.0,.19,d),line*smoothstep(0.,.04,width));
          }
          vec3 diffuse=mix(vec3(.18,.19,.32),vec3(1.08,1.02,.92),smoothstep(.07,.99,key));
          vec3 c=dye*(diffuse+.15*back)+glint*(.026+.26*back+.094*key)*rim;
          if(abs(m-7.)<.5||m>9.5){
            vec3 hair=vLocal*vec3(157.,28.,153.);
            hair.x+=2.9*sin(vLocal.y*7.+vLocal.z*6.);
            hair.z+=2.3*sin(vLocal.y*8.+vLocal.x*4.);
            float strands=fuzz(hair)*.144+fuzz(hair*.37)*.068;
            c+=dye*strands+glint*(.082*pow(spec,14.)+.17*back*rim);
          }else if(m<1.5){
            float along=139.*u+4.1*sin(6.*t+u*5.)+1.6*sin(12.*t+u*9.);
            if(m>.5){
              along=135.*(t-.23*abs(u)+.031*u*u)+.73*sin(8.*u+t*5.);
              float quill=1.-smoothstep(.0,.061-.027*t,abs(u));
              c*=1.-.24*smoothstep(.53,1.,abs(u));
              c+=glint*(.17*quill+.066*pow(spec,14.));
            }
            float threadLight=thread(along)+.63*thread(along*2.7+.8)+.39*thread(along*4.3);
            c+=dye*(.032*threadLight)+glint*(.09*pow(spec,13.)+.24*back*rim);
          }else if(m<2.5){
            c+=glint*(.22*pow(spec,24.)+.23*pow(spec,83.));
          }else if(m<3.5){
            float band=.5+.5*sin(9.*n.y+3.*n.x-2.*n.z);
            c=dye*(.38+.35*band+.57*key)+warm*(.62*pow(spec,18.)+.31*rim+.19*pow(band,6.));
          }else if(m<4.5){
            c=dye*(.93+.12*key);
          }else if(m<5.5){
            c=enamelEye(vec2(u,t),dye);
          }else if(m<6.5){
            float ridge=1.-smoothstep(.012,.068,abs(t-.81+.26*u*u));
            c*=.81+.27*t;
            c+=warm*(.14*ridge+.49*pow(spec,22.)+.054*thread(40.*t+9.*u*u));
          }else if(m<8.5){
            float wave=sin(22.*vLocal.y+3.*sin(10.*vLocal.x+4.*vLocal.z));
            c+=cool*(.035*wave+.2*rim+.42*pow(spec,42.));
          }else{
            float sky=smoothstep(-.25,.78,n.y+.26*n.x);
            c=dye*(.46+.76*sky)+vec3(.22,.31,.48)*sky*sky+glint*(.25*rim+.31*pow(spec,16.));
          }
          ${plush ? 'if(abs(m-5.)>.5)c=c*.87+dye*vec3(.319,.297,.292)+.027*rim;' : ''}
          vec3 high=max(c-vec3(.82),vec3(0.));
          gl_FragColor=vec4(max(vec3(0.),c-high+.18*(1.-exp(-high/.18)))+totalEmissiveRadiance,diffuseColor.a);`);
        };
      }
      function batch(parent,tag) {
        if (!batches.has(parent)) batches.set(parent,new Map());
        const tags=batches.get(parent);
        if (!tags.has(tag)) {
          const geo=new THREE.BufferGeometry(), m=put(parent,new THREE.Mesh(geo,silk));
          m.userData.part=tag;
          tags.set(tag,{geo,xyz:[],rgb:[],grain:[],ix:[],patches:[]});
        }
        return tags.get(tag);
      }
      // 在静止姿势下估计邻近表面的遮蔽。只在构建时采样，把接触阴影存进顶点色。
      function shadeContacts(root=g, accepts=o=>o.material===silk){
        const side=44, plane=side*side, size=plane*side;
        const field=new Float32Array(size),scratch=new Float32Array(size);
        const point=V(),normal=V(),normalMatrix=new THREE.Matrix3(), meshes=[];
        root.updateMatrixWorld(true);
        const grid=(v,offset)=>Math.min(side-2,Math.max(1,v*11+offset));
        function sample(pos,weight){
          const x=grid(pos.x,22),y=grid(pos.y,6),z=grid(pos.z,22);
          const base=Math.floor(x)+side*Math.floor(y)+plane*Math.floor(z);
          const dx=x%1,dy=y%1,dz=z%1;
          let total=0;
          for(let j=0;j<8;j++){
            const i=base+(j&1)+(j&2?side:0)+(j&4?plane:0);
            const w=(j&1?dx:1-dx)*(j&2?dy:1-dy)*(j&4?dz:1-dz);
            if(weight)field[i]=Math.min(1,field[i]+w*weight);
            else total+=field[i]*w;
          }
          return total;
        }
        root.traverse(o=>{
          if(!accepts(o))return;
          for(let p=o;p;p=p.parent)if(p.userData.fx)return;
          meshes.push(o);
          const {position,grain}=o.geometry.attributes;
          for(let i=0;i<position.count;i++){
            const mode=grain.getZ(i);
            if(mode===4||mode===5)continue;
            sample(point.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld),.23);
          }
        });
        for(const stride of [1,side,plane]){
          for(let i=stride;i<size-stride;i++)scratch[i]=.25*(field[i-stride]+field[i+stride])+.5*field[i];
          field.set(scratch);
        }
        for(const mesh of meshes){
          const a=mesh.geometry.attributes;
          normalMatrix.getNormalMatrix(mesh.matrixWorld);
          for(let i=0;i<a.position.count;i++){
            const mode=a.grain.getZ(i);
            if(mode===4||mode===5)continue;
            point.fromBufferAttribute(a.position,i).applyMatrix4(mesh.matrixWorld);
            normal.fromBufferAttribute(a.normal,i).applyNormalMatrix(normalMatrix);
            point.addScaledVector(normal,.095);
            point.y+=.057;
            const k=Math.min(.57,sample(point,0)*.71);
            const c=a.color;
            c.setXYZ(i,c.getX(i)*(1-k),c.getY(i)*(1-k*.936),c.getZ(i)*(1-k*.766));
          }
        }
      }
      // 每块曲面独立计算法线。横向取同一圈的相邻点，纵向取前后两圈，
      // 消除面积不均的三角形在转弯处造成的斜向折痕，不跨眼睑、鳞缘等接缝。
      function smoothNormals(geo,patches){
        const {position,normal}=geo.attributes;
        const a=V(),b=V(),v=V(),n=V();
        const delta=(dst,i,j)=>dst.fromBufferAttribute(position,i).sub(v.fromBufferAttribute(position,j));
        for(const [start,rows,count,first,last] of patches){
          const end=start+(rows-1)*count;
          for(let row=0;row<rows;row++){
            const base=start+row*count;
            if((first&&row===0)||(last&&row===rows-1))continue;
            for(let col=0;col<count;col++){
              const i=base+col;
              delta(a,Math.min(end,base+count)+col,Math.max(start,base-count)+col);
              delta(b,base+(col+1)%count,base+(col+count-1)%count);
              n.crossVectors(a,b);
              if(n.lengthSq()<1e-16)continue;
              n.normalize();
              normal.setXYZ(i,n.x,n.y,n.z);
            }
          }
        }
      }
      function finish() {
        for(const tags of batches.values()) for(const {geo,xyz,rgb,grain,ix,patches} of tags.values()) {
          for(const [name,data] of [['position',xyz],['color',rgb],['grain',grain]])
            geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
          geo.setIndex(ix);
          geo.computeVertexNormals();
          if(detail)smoothNormals(geo,patches);
        }
        if(detail)shadeContacts();
        batches.clear();
        return R;
      }
      // 以三次曲线同时插值中线和半径。端点保留细尖，转弯处用平行传递的截面。
      function curve(points,steps) {
        const last=points.length-1, out=[];
        for(let i=0;i<last*steps;i++) {
          const k=Math.floor(i/steps), t=i/steps-k;
          out.push(points[k].map((b,j)=>{
            const a=points[Math.max(0,k-1)][j], c=points[k+1][j], d=points[Math.min(last,k+2)][j];
            return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
          }));
        }
        out.push(points[last]);
        return out;
      }
      function surface(parent,tag,palette,rows,n,mode,point,first=false,last=false) {
        const {xyz,rgb,grain,ix,patches}=batch(parent,tag);
        const start=xyz.length/3;
        if(detail)patches.push([start,rows,n,first,last]);
        const cols=palette.map(c=>new THREE.Color(c)), tint=new THREE.Color();
        for(let i=0;i<rows;i++){
          const t=i/(rows-1), q=t*(cols.length-1), k=Math.floor(q);
          tint.copy(cols[k]).lerp(cols[k+1]||cols[k],q-k);
          const base=xyz.length/3;
          for(let j=0;j<n;j++){
            const angle=2*Math.PI*j/n, u=Math.cos(angle), w=Math.sin(angle);
            const p=point(i,u,w);
            xyz.push(p.x,p.y,p.z);
            const shade=mode<2 ? .59+.41*Math.min(1,t*2.35) : 1;
            rgb.push(tint.r*shade,tint.g*shade,tint.b*shade);
            if(mode===5)grain.push(p.x,p.y,mode);
            else grain.push(u,t,mode);
            if(i){
              const a=base+j,b=base+(j+1)%n;
              // 尖端共用一个顶点，省下的面数留给外轮廓和弯曲段。
              if(detail&&first&&i===1)ix.push(start,a,b);
              else if(detail&&last&&i===rows-1)ix.push(base,b-n,a-n);
              else ix.push(a-n,a,b,b,b-n,a-n);
            }
          }
        }
      }
      function hull(parent,tag,colors,levels,sides=12,style=detail?7:0) {
        const path=curve(levels.map(([y,w,d,z=0])=>[y,w,d,z]),3);
        surface(parent,tag,colors,path.length,sides+6,style,(i,u,w)=>{
          const [y,a,b,z]=path[i];
          return V(-w*Math.max(a,.0005),y,z+u*Math.max(b,.0005));
        });
      }
      function blade(parent,tag,colors,points,depth=.48,lit=false,style) {
        const mode=style??(lit?4:2);
        const thin=detail&&points.every(p=>p[3]<.052);
        let steps=lit?1:mode<2?3:2;
        if(detail){
          const length=points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(
            p[0]-points[i][0],p[1]-points[i][1],p[2]-points[i][2]),0);
          let scale=1;
          for(let node=parent;node&&node!==g;node=node.parent)scale*=Math.abs(node.scale.x);
          const spacing=lit?.095:thin?.067:.093;
          steps=Math.min(7,Math.max(2,Math.ceil(scale*length/(spacing*(points.length-1)))));
          if(lit&&scale*length<.6)steps=1;
          if(mode===3&&thin&&scale*length>.66)steps=6;
          if(!lit&&scale*length>.56&&points.length<=5)steps=Math.max(steps,4);
          if(colors.length>15)steps=7;
        }
        const path=curve(points,steps);
        // 对急弯做两次局部平滑，短线和点按锚点保持原位。
        if(detail&&steps>=2&&points.length>2){
          for(let pass=0;pass<2;pass++){
            let prev=path[0];
            for(let i=1;i<path.length-1;i++){
              const cur=path[i];
              path[i]=cur.map((v,j)=>v+(prev[j]+path[i+1][j]-2*v)*(j===3?.09:.21));
              prev=cur;
            }
          }
        }
        const line=path.map(([x,y,z])=>V(x,y,z));
        let axis=V(0,0,1);
        const frames=line.map((p,i)=>{
          const d=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize();
          if(Math.abs(d.dot(axis))>.985)axis=Math.abs(d.y)<.9?V(0,1,0):V(1,0,0);
          const u=V().crossVectors(d,axis).normalize();
          axis=V().crossVectors(u,d).normalize();
          return [u,axis];
        });
        const n=lit?4:thin?5:mode===3?6:mode<2&&!detail?10:8;
        surface(parent,tag,colors,path.length,n,mode,(i,u,w)=>{
          const [a,b]=frames[i],r=Math.max(.00025,path[i][3]);
          return line[i].clone().addScaledVector(a,r*u).addScaledVector(b,r*w*depth);
        },points[0][3]===0,points.at(-1)[3]===0);
      }
      // 一缕毛的中心线沿三次贝塞尔曲线前进。扁椭圆截面随切线偏转，发梢逐渐变窄。
      function wisp(parent,tag,colors,points,width,depth=.57){
        const [a,b,c,d]=points.map(p=>V(...p)), frames=[];
        let normal=V(0,0,1);
        const rows=width<.024?9:width>.1?15:11;
        for(let i=0;i<rows;i++){
          const t=i/(rows-1),k=1-t;
          const p=a.clone().multiplyScalar(k*k*k).addScaledVector(b,3*k*k*t)
            .addScaledVector(c,3*t*t*k).addScaledVector(d,t*t*t);
          const tangent=b.clone().sub(a).multiplyScalar(k*k).addScaledVector(c.clone().sub(b),2*k*t)
            .addScaledVector(d.clone().sub(c),t*t).normalize();
          if(Math.abs(normal.dot(tangent))>.97)normal=V(0,1,0);
          const side=V().crossVectors(tangent,normal).normalize();
          normal=V().crossVectors(side,tangent).normalize();
          const r=width*Math.max(.0001,Math.pow(Math.sin(Math.PI*t),.78)*(1.43-t));
          frames.push([p,side.multiplyScalar(r),normal.clone().multiplyScalar(r*depth)]);
        }
        surface(parent,tag,colors,rows,width<.024?4:width>.1?7:5,0,(i,u,w)=>{
          const [p,x,y]=frames[i];
          return p.clone().addScaledVector(x,u).addScaledVector(y,w);
        },true,true);
      }
      // 长羽的截面拱起，羽片上缘与下缘在不同位置开缺口。
      function feather(parent,tag,colors,points,depth=.34){
        const path=curve(points,5), line=path.map(([x,y,z])=>V(x,y,z));
        const frames=line.map((p,i)=>{
          const d=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize();
          const side=V().crossVectors(d,V(0,0,1)).normalize();
          return [side,V().crossVectors(side,d).normalize()];
        });
        surface(parent,tag,colors,path.length,8,1,(i,u,w)=>{
          const [a,b]=frames[i], r=Math.max(.00025,path[i][3]);
          const bias=u*(1+.045*u);
          return line[i].clone().addScaledVector(a,r*bias).addScaledVector(b,r*(depth*w-.18*u*u));
        },points[0][3]===0,points.at(-1)[3]===0);
      }
      // 甲片金边与釉心共用截面，避免分开的描边在圆角处穿进甲片。
      function scute(parent){
        const rings=[[1.06,-.061],[1.046,.043],[.991,.145],[.955,.18],[.917,.199],
          [.889,.214],[.831,.243],[.777,.263],[.55,.309],[.31,.331],[0,.345]];
        const colors=[0x132129,0x0b1c29,0x825127,0xffdb87,0x9c6633,0x142932,0x254751,
          0x112f37,0x204851,0x23505b,0x315e62];
        surface(parent,'belly',colors,rings.length,18,2,(i,u,w)=>{
          const a=Math.atan2(w,u),t=Math.acos(Math.cos(a*6))/6;
          const [radius,y]=rings[i];
          const r=radius*(.21+.79*Math.cos(Math.PI/6)/Math.cos(Math.PI/6-t));
          return V(-w*r,y,u*r);
        },false,true);
      }
      // 顺着脊线铺设扇形鳞，左右边缘沿躯干向内弯曲。
      function scalePlate(parent,colors,p,dir,radial,r,step){
        const side=V().crossVectors(dir,radial).normalize();
        surface(parent,'belly',colors,5,7,6,(i,u,w)=>{
          const width=[.21,.346,.379,.304,0][i];
          const x=r*u*width;
          const y=r*([.934,.994,1.048,1.064,1.032][i]+(i===4?0:w*.039))-x*x/(2*r);
          return p.clone().addScaledVector(radial,y).addScaledVector(side,x)
            .addScaledVector(dir,step*[-.79,-.29,.103,.58,.856][i]);
        },false,true);
      }
      // 多层发束，细枝在末端分开，根部收在相邻层下面。
      function lock(parent,tag,palette,path,depth=.62,style=0) {
        blade(parent,tag,palette,path,depth,false,style);
        const [,mid,outer,end]=path;
        for(const s of [-1,1]){
          const shift=(p,k)=>[p[0],p[1]+s*p[3]*k,p[2]+depth*p[3]*.56,p[3]*.32];
          blade(parent,tag,palette,[shift(mid,.5),shift(outer,.84),
            [end[0]+s*.012,end[1]+s*outer[3]*1.17,end[2]+.046,0]],.48);
        }
      }
      // 短绒和细覆羽使用五道截面，亮面沿尖端渐收。
      function tuft(parent,tag,colors,start,bow,end,width,mode=0) {
        const a=V(...start), b=V(...bow), c=V(...end);
        const mid=a.clone().lerp(c,.5), bend=b.clone().sub(mid);
        const normal=V(0,0,1);
        const frames=[0,.24,.51,.78,1].map((t,i)=>{
          const center=a.clone().lerp(c,t).addScaledVector(bend,4*t*(1-t));
          const dir=c.clone().sub(a).addScaledVector(bend,4-8*t).normalize();
          const side=V().crossVectors(dir,Math.abs(dir.z)>.98?V(0,1,0):normal).normalize();
          const r=width*[.2,.88,1,.6,.004][i];
          return [center,side.clone().multiplyScalar(r),V().crossVectors(side,dir).multiplyScalar(r*.52)];
        });
        surface(parent,tag,colors,5,5,mode,(i,u,w)=>{
          const [p,x,y]=frames[i];
          return p.clone().addScaledVector(x,u).addScaledVector(y,w);
        });
      }
      const gold=[0x9b491d,0xffdb79,0xfff0a3,0xba631e];
      const filigree=(parent,tag,path)=>blade(parent,tag,gold,path,.89,false,3);
      function jewel(parent,tag,x,y,z,r,color) {
        blade(parent,tag,[0x411830,color,0xfff8d2],[[x,y-r*1.6,z,0],[x,y,z,r],[x,y+r*1.6,z,0]],.88,false,3);
        blade(parent,tag,[0xfffee4],[[x-r*.44,y,z+r*.82,0],[x-r*.32,y+r*.24,z+r*.83,r*.19],[x,y+r*.67,z+r*.54,0]],.45,true);
      }
      // 不用贴图的柔光。顶点透明度从内向外衰减，始终朝向相机。
      function glow(parent,color,r,x,y,z) {
        const geo = new THREE.CircleGeometry(r,20), pos = geo.attributes.position;
        const c = new Float32Array(pos.count*4).fill(1);
        for (let i=1;i<pos.count;i++) c[i*4+3]=0;
        geo.setAttribute('color',new THREE.BufferAttribute(c,4));
        const m = put(parent,new THREE.Mesh(geo,basic(color,{vertexColors:true,blending:THREE.NormalBlending,
          transparent:true,depthWrite:false,opacity:0.38})),x,y,z);
        const q = new THREE.Quaternion();
        m.onBeforeRender = (renderer,scene,camera) => {
          m.quaternion.copy(parent.getWorldQuaternion(q)).invert().multiply(camera.quaternion);
          m.updateMatrixWorld(true);
        };
        return fx(m);
      }
      function eye(s,x,y,z,scale,color,angle) {
        if(detail)return gaze(s,x,y,z+.004,scale*.113,color,angle,.27,.603);
        const socket = group(head,s*x,y,z);
        socket.rotation.y = s*angle;
        socket.rotation.z = s*0.36;
        socket.scale.setScalar(scale);
        const lid = group(socket);
        R.eyes.push(lid);
        blade(lid,'head',[0x030615], [[-s*0.134,0,0,0],[-s*0.052,-0.01,0.01,0.064],[s*0.064,0.002,0,0.058],[s*0.209,0.051,-0.016,0]],0.55,true);
        blade(lid,'head',[0xffffff,color,color], [[-s*0.108,0,0.032,0],[-s*0.028,-0.013,0.05,0.036],[s*0.065,-0.01,0.043,0.028],[s*0.144,0.025,0.014,0]],0.4,true);
        blade(lid,'head',[0x060b1e],[[0,-0.047,0.059,0],[0,-.009,0.069,0.014],[0,0.031,0.06,0]],0.6,true);
        blade(lid,'head',[0xffffff], [[-s*.044,.003,.075,0],[-s*.03,.011,.078,.01],[-s*.02,.023,.074,0]],.5,true);
        glow(lid,color,0.052,0,0,0.057);
      }
      function ring(parent, color, radius, width, ...pos) {
        return put(parent,new THREE.Mesh(new THREE.TorusGeometry(radius,width,5,radius<.18?22:48),basic(color)),...pos);
      }
      // 顺着口鼻收尖的额骨和颌骨，眼眶嵌入面部两侧。
      function face(coat,mark,iris) {
        hull(head,'head',coat,[[-.33,0,0,.237],[-.275,.171,.222,.19],[-.19,.278,.325,.141],
          [-.094,.364,.391,.052],[.023,.39,.383,0],[.176,.352,.322,-.047],[.303,.239,.237,-.079],[.354,.129,.117,-.092],[.368,0,0,-.099]],22);
        const snout=.105;
        hull(head,'head',coat,[[-.251,0,0,.418],[-.213,snout,.115,.433],
          [-.146,snout*.94,.13,.422],[-.079,snout*.72,.126,.379],[.03,0,0,.324]]);
        hull(head,'head',[0x0d1434,0x42416a],
          [[-.199,0,0,.541],[-.151,snout*.53,.046,.54],[-.116,snout*.54,.043,.522],[-.107,0,0,.482]],10);
        jaw.position.set(0,-.231,.312);
        orb(jaw,'head',coat,0,-.029,.106,snout,.06,.113,7);
        R.mouth.position.set(0,-.246,.536);
        for(const s of [-1,1]){
          const cut=(colors,path,depth=.68,mode=0)=>blade(head,'head',colors,
            path.map(([x,...rest])=>[s*x,...rest]),depth,false,mode);
          gaze(s,.201,-.024,.36,baby?.083:.081,iris,.6,.18,baby?1.04:.87);
          cut([0x375795,0x6799ed,0xe9fbff],[[.091,.058,.367,0],[.174,.105,.32,.022],[.318,.134,.18,.019],[.377,.168,.042,0]]);
          cut(mark,[[.125,-.069,.392,0],[.209,-.104,.356,.019],[.282,-.129,.282,.025],[.347,-.199,.186,0]]);
          cut([0x22213a],[[0,-.195,.552,.006],[.055,-.228,.537,.008],[snout,-.211,.436,0]],.8,2);
          // 颧骨后方的毛沿耳根向外翻，近嘴的毛顺着下颌收回。
          const silk=[0x697394,0xd1d8ed,0xfffaf0,0xf6f0ee];
          for(let i=0;i<10;i++){
            const t=i/9,y=.112-.333*t,r=.423+.051*Math.sin(5.1*t);
            const wave=.052*Math.sin(3.43*i);
            wisp(head,'head',silk,[
              [s*.184,y,.062],[s*.355,y-.041,.161],[s*(r-.032),y-.164,.108],
              [s*r,y-.071-.177*t+wave,-.222]],.095);
            for(let j=0;j<2;j++){
              const endX=r+.054*Math.sin(i*9+j*2);
              wisp(head,'head',coat,[
                [s*.17,y-.017,.125],[s*(.326-.053*t),y-.074,.281],
                [s*(endX-.125),y-.216-.047*j,.158],[s*endX,y-.129-.147*t+wave,-.127-j*.063]],j?.021:.048);
            }
          }
        }
      }
      // 彩釉、毛皮及瞳孔都合入所属关节，圆面从下往上着色。
      function orb(parent,tag,colors,x,y,z,rx,ry,rz,mode=2,n=16) {
        const rows=Math.floor(n*.64)+1;
        surface(parent,tag,colors,rows,n,mode===0?7:mode,(i,u,w)=>{
          const a=Math.PI*(i/(rows-1)-.5), r=Math.max(.0001,Math.cos(a));
          return V(x-w*rx*r,y+ry*Math.sin(a),z+u*rz*r);
        },true,true);
      }
      // 一整片弧形角膜上按局部坐标画瞳孔与高光，眼皮缩放时不会穿出眼眶。

      function cornea(lid,iris,narrow=false) {
        surface(lid,'head',[iris],8,28,5,(i,u,w)=>{
          const a=i/7, px=a*u,py=a*w*(narrow?1-.44*px*px:1);
          return V(px,py,.062+.405*(1-a*a));
        },true,false);
      }
      function gaze(s,x,y,z,r,iris,yaw=.4,slant=.12,aspect=1.1) {
        const socket=group(head,s*x,y,z), lid=group(socket);
        socket.rotation.set(0,s*yaw,s*slant,'YXZ');
        socket.scale.set(r,r*aspect,r);
        R.eyes.push(lid);
        const narrow=aspect<.67;
        cornea(lid,iris,narrow);
        const top=narrow?1.54:1.28;
        blade(lid,'head',[0x060925,0x10102a],[
          [-s*1.04,-.07,0,.025],[-s*.67,.633,.096,.095],[0,1.005,.071,.116],
          [s*.69,.738,.084,.144],[s*top,.704,-.199,0]],.729,false,2);
        blade(lid,'head',[0x0b102b,0x372740,0x121323],[
          [-s*1.075,.012,.014,.028],[-s*.632,-.666,.098,.058],[0,-.988,.076,.064],
          [s*.733,-.621,.083,.061],[s*1.1,.111,-.023,.022]],.72,false,2);
        if(narrow)blade(lid,'head',[0x090c24],[[s*.612,.69,.083,.128],[s*.947,0,.084,.111],[s*1.496,.704,-.195,0]],.755);
      }
      // 光环独立于头部，转动时不参与取景与点按。
      function nimbus(y,z,r,color,count) {
        const wheel=group(body,0,y,z);
        ring(wheel,color,r,.009);
        ring(wheel,color,r*.94,.0035);
        for(let i=0;i<count;i++){
          const ray=group(wheel);
          ray.rotation.z=i*Math.PI*2/count;
          jewel(ray,'tail',0,r,0,r*.045,color);
          for(const s of [-1,1])filigree(ray,'tail',[[s*.035,r,0,0],[s*r*.12,r*.99,0,.014],[s*r*.23,r*.94,0,0]]);
        }
        return fx(wheel);
      }
      // 三排飞羽共用翼根，外缘的长羽向后扫，短覆羽遮住根部。
      function flight(root,s,span,colors,cover,tip,count=9) {
        const fan=group(root);
        fan.scale.set(s*span,span,span);
        for(let layer=0;layer<3;layer++){
          const n=count-layer, reach=[1,.71,.414][layer];
          for(let i=0;i<n;i++){
            const t=i/(n-1), x=reach*(1-t*.54), y=reach*(.349-t*.953+.062*Math.sin(t*5));
            const z=-t*.39-.16+layer*.097, w=(.094-layer*.009)*9/count;
            const path=[[.025,0,layer*.033,.008],[x*.38,y*.3+.075,z*.33+.07,w],
              [x*.77,y*.73+.05,z*.68+.055,w*.81],[x,y,z,0]];
            if(layer)blade(fan,'wing',cover,path,.32,false,1);
            else feather(fan,'wing',colors,path);
            if(!layer)blade(fan,'wing',tip,[[x*.48,y*.42+.091,z*.41+.094,0],
              [x*.77,y*.73+.053,z*.68+.08,.009],[x,y,z,0]],.55,true);
          }
        }
        return fan;
      }
      return { cornea, silk, shadeContacts, R, baby, spirit, wisp, feather, scalePlate, scute, face, orb, gaze, nimbus, flight, group, wing, hull, blade, lock, tuft, filigree, jewel, glow, eye, ring, finish };
    }
    return { sculpt, THREE, fx, bounds, profile, stageView, groupScale, INK, grad, outlineMat, noRay, toon, part, basic, shade, vgrad, mix, plume, V };
  }
  if (typeof window !== 'undefined') window.LingPetKit = makeKit;
  if (typeof module !== 'undefined') module.exports = makeKit;
})();
