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
    /* 山海经造型工具。按曲线扫出可变截面，宽轴尽量朝向镜头平面，适合羽片、飘带和鹿角。 */
    function sculpt(stage) {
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
      function batch(parent,tag) {
        if (!batches.has(parent)) batches.set(parent,new Map());
        const tags=batches.get(parent);
        if (!tags.has(tag)) {
          const geo=new THREE.BufferGeometry(), m=put(parent,new THREE.Mesh(geo,silk));
          m.userData.part=tag;
          tags.set(tag,{geo,xyz:[],rgb:[],grain:[],ix:[]});
        }
        return tags.get(tag);
      }
      function finish() {
        for(const tags of batches.values()) for(const {geo,xyz,rgb,grain,ix} of tags.values()) {
          for(const [name,data] of [['position',xyz],['color',rgb],['grain',grain]])
            geo.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
          geo.setIndex(ix);
          geo.computeVertexNormals();
        }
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
      function surface(parent,tag,palette,rows,n,mode,point) {
        const {xyz,rgb,grain,ix}=batch(parent,tag);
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
            grain.push(u,t,mode);
            if(i){
              const a=base+j,b=base+(j+1)%n;
              ix.push(a-n,a,b,b,b-n,a-n);
            }
          }
        }
      }
      function hull(parent,tag,colors,levels,sides=12) {
        const path=curve(levels.map(([y,w,d,z=0])=>[y,w,d,z]),3);
        surface(parent,tag,colors,path.length,sides+6,0,(i,u,w)=>{
          const [y,a,b,z]=path[i];
          return V(-w*Math.max(a,.0005),y,z+u*Math.max(b,.0005));
        });
      }
      function blade(parent,tag,colors,points,depth=.48,lit=false,style) {
        const mode=style??(lit?4:2);
        const path=curve(points,lit?1:mode<2?3:2);
        const line=path.map(([x,y,z])=>V(x,y,z));
        let axis=V(0,0,1);
        const frames=line.map((p,i)=>{
          const d=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize();
          if(Math.abs(d.dot(axis))>.985)axis=Math.abs(d.y)<.9?V(0,1,0):V(1,0,0);
          const u=V().crossVectors(d,axis).normalize();
          axis=V().crossVectors(u,d).normalize();
          return [u,axis];
        });
        const n=lit?4:mode===3?6:mode<2?10:8;
        surface(parent,tag,colors,path.length,n,mode,(i,u,w)=>{
          const [a,b]=frames[i],r=Math.max(.00025,path[i][3]);
          return line[i].clone().addScaledVector(a,r*u).addScaledVector(b,r*w*depth);
        });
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
      function face(coat,mark,iris,feline) {
        hull(head,'head',coat,[[-.33,0,0,.237],[-.275,.171,.222,.19],[-.19,.278,.325,.141],
          [-.094,.364,.391,.052],[.023,.39,.383,0],[.176,.352,.322,-.047],[.303,.239,.237,-.079],[.368,0,0,-.099]],20);
        const snout=feline?.151:.105;
        hull(head,'head',coat,[[-.251,0,0,.418],[-.213,snout,.115,.433],
          [-.146,snout*.94,.13,.422],[-.079,snout*.72,.126,.379],[.03,0,0,.324]]);
        hull(head,'head',feline?[0x301932,0x874157,0xd18d8d]:[0x0d1434,0x42416a],
          [[-.199,0,0,.541],[-.151,snout*.53,.046,.54],[-.116,snout*.54,.043,.522],[-.107,0,0,.482]],10);
        jaw.position.set(0,-.231,.312);
        orb(jaw,'head',coat,0,-.035,.107,snout,.061,.118,0);
        R.mouth.position.set(0,-.246,.536);
        for(const s of [-1,1]){
          const cut=(colors,path,depth=.68,mode=0)=>blade(head,'head',colors,
            path.map(([x,...rest])=>[s*x,...rest]),depth,false,mode);
          if(baby||!feline)gaze(s,.201,-.024,.339,baby?.081:.073,iris,.6,.18,baby?1.04:.75);
          else eye(s,.204,-.029,.348,.883,iris,.633);
          cut(mark,[[.068,.015,.39,0],[.195,.078,.328,.032],[.315,.138,.184,.053],[.407,.204,.004,0]]);
          if(feline)cut(coat,[[.091,.056,.365,0],[.214,.136,.293,.043],[.319,.182,.154,.043],[.425,.22,-.052,0]]);
          cut(mark,[[.125,-.069,.392,0],[.209,-.104,.356,.019],[.282,-.129,.282,.025],[.347,-.199,.186,0]]);
          cut([0x22213a],[[0,-.195,.552,.006],[.055,-.228,.537,.008],[snout,-.211,.436,0]],.8,2);
          // 颧骨后方的毛沿耳根向外翻，近嘴的毛顺着下颌收回。
          for(let i=0;i<8;i++){
            const t=i/7, y=.111-.33*t, x=.492+.044*Math.sin(t*4.3)-.103*t;
            cut(feline&&(i===1||i===4)?mark:coat,[[.23,y,.173,.033],[.334-t*.047,y-.022,.179,.077],
              [x-.081,y-.052,.069,.056],[x,y+.016-t*.132,-.135,0]]);
            for(let j=0;j<3;j++){
              const a=t+j*.051;
              tuft(head,'head',coat,[s*(.196+.04*a),y,.205],[s*(.341-.054*t),y-.051-j*.018,.246],
                [s*(x-.055+j*.017),y-.052-a*.113+.039*Math.cos(i*3+j),.016-j*.035],.044);
            }
          }
        }
      }
      // 彩釉、毛皮及瞳孔都合入所属关节，圆面从下往上着色。
      function orb(parent,tag,colors,x,y,z,rx,ry,rz,mode=2,n=16) {
        const rows=Math.floor(n*.64)+1;
        surface(parent,tag,colors,rows,n,mode,(i,u,w)=>{
          const a=Math.PI*(i/(rows-1)-.5), r=Math.max(.0001,Math.cos(a));
          return V(x-w*rx*r,y+ry*Math.sin(a),z+u*rz*r);
        });
      }
      function gaze(s,x,y,z,r,iris,yaw=.4,slant=.12,aspect=1.1) {
        const socket=group(head,s*x,y,z), lid=group(socket);
        socket.rotation.set(0,s*yaw,s*slant,'YXZ');
        socket.scale.set(r,r*aspect,r);
        R.eyes.push(lid);
        orb(lid,'head',[0x19142f,0x080e21],0,0,0,1.05,1,.43,4);
        orb(lid,'head',[iris,iris,0x112954,0x080e21],0,-.045,.16,.88,.84,.35,4);
        orb(lid,'head',[0x060c23],-s*.09,.11,.34,.5,.65,.25,4,12);
        orb(lid,'head',[0xfffef3],-.29,.39,.57,.23,.21,.066,4,10);
        orb(lid,'head',[0xffffff],.31,-.34,.49,.1,.095,.044,4,8);
        blade(lid,'head',[0x110e27],[[-s,-.28,0,0],[-s*.52,.73,.11,.13],
          [s*.35,.91,.12,.19],[s*1.41,.84,-.16,0]],.78,false,2);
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
          const n=count-layer, reach=[1,.72,.48][layer];
          for(let i=0;i<n;i++){
            const t=i/(n-1), x=reach*(1-t*.54), y=reach*(.32-t*.86+.09*Math.sin(t*4));
            const z=-t*.39-.16+layer*.072, w=(.094-layer*.009)*9/count;
            const path=[[.025,0,layer*.044,.02],[x*.38,y*.3+.075,z*.33+.07,w],
              [x*.77,y*.73+.05,z*.68+.055,w*.81],[x,y,z,0]];
            blade(fan,'wing',layer?cover:colors,path,.36,false,1);
            if(!layer)blade(fan,'wing',tip,[[x*.48,y*.42+.091,z*.41+.094,0],
              [x*.77,y*.73+.053,z*.68+.08,.009],[x,y,z,0]],.55,true);
          }
        }
        return fan;
      }
      return { R, baby, spirit, face, orb, gaze, nimbus, flight, group, wing, hull, blade, lock, tuft, filigree, jewel, glow, eye, ring, finish };
    }
    return { sculpt, THREE, fx, bounds, INK, grad, outlineMat, noRay, toon, part, basic, shade, vgrad, mix, plume, V };
  }
  if (typeof window !== 'undefined') window.LingPetKit = makeKit;
  if (typeof module !== 'undefined') module.exports = makeKit;
})();
