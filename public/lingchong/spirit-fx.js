/* 灵宠本命招式共用一条绘制管线。只消费战报，绝不在动画中掷命中或触发概率。 */
(function () {
  const styles={
    tiger:  [0x2347d3,0x82faff,'swipe rend crouch storm'],
    dragon: [0xd95210,0xffdb62,'claw scale roar thunder'],
    duck:   [0x482282,0x99ccff,'peck lurk ambush feint'],
    turtle: [0x075258,0x61ffcf,'slam shell coil mountain'],
    phoenix:[0xbe1433,0xffab29,'basic plume cry rebirth'],
    baize:  [0x3534ba,0x95edff,'basic plume cry rebirth reveal siphon edict'],
    kun:    [0x084ebc,0x65eaff,'flap soar swallow nine'],
    qilin: [0x106347,0x7dffcd,'butt jade quake bliss']
  };
  const skills=new Map(Object.entries(styles).map(([k,s])=>[k,new Set(s[2].split(' '))]));
  const native=(kind,move)=>skills.get(kind)?.has(move)===true;
  const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos;

  // 色带在观察空间中沿轨迹展开。每一笔的起止时间写入顶点，播放时只更新一个时间值。
  const vertexShader=`
    attribute vec3 tangentPath;
    attribute vec2 anchor;
    attribute vec4 brush;
    attribute vec3 pigment;
    uniform vec3 startAt, span;
    uniform float elapsed, direction, size;
    varying vec3 hue;
    varying vec4 line;
    void main(){
      vec3 scale=vec3(direction,1.,1.)*size;
      vec3 p=startAt+anchor.x*span+position*scale;
      vec4 view=modelViewMatrix*vec4(p,1.);
      if(brush.w<0.){
        float u=clamp((elapsed-brush.z)/(-brush.w),0.,1.);
        float light=4.*u*(1.-u);
        view.xyz+=mat3(modelViewMatrix)*(tangentPath*scale)*(u*(2.-u));
        view.xy+=brush.xy*size*light;
        line=vec4(sign(brush.xy),light,-1.);
      }else{
        vec2 dir=(mat3(modelViewMatrix)*(tangentPath*scale+anchor.y*span)).xy;
        vec2 side=vec2(-dir.y,dir.x)/max(.0001,length(dir));
        view.xy+=side*brush.x*size;
        line=vec4(sign(brush.x),brush.yzw);
      }
      hue=pigment;
      gl_Position=projectionMatrix*view;
    }`;
  const fragmentShader=`
    uniform float elapsed;
    varying vec3 hue;
    varying vec4 line;
    void main(){
      if(line.w<0.){
        vec2 d=abs(line.xy);
        float r=dot(d,d);
        float star=max(0.,1.-r-14.*d.x*d.y);
        float glow=max(0.,1.-r);
        gl_FragColor=vec4(mix(hue,vec3(1.),star),line.z*(star+.44*glow*glow));
        return;
      }
      float t=elapsed-line.z;
      float age=clamp(t/line.w,0.,1.);
      float edge=abs(line.x);
      float body=1.-smoothstep(.12,.49,edge);
      float halo=1.-smoothstep(.01,.97,edge);
      float pulse=smoothstep(.0,.14,age)*(1.-smoothstep(.41,1.,age));
      float taper=.55+1.8*line.y*(1.-line.y);
      float head=1.-smoothstep(.0,.26,abs(age-.23));
      float core=1.-smoothstep(.03,.16+.15*head,edge);
      float rim=1.-smoothstep(.0,.038,abs(edge-.39));
      vec3 color=mix(hue,vec3(1.,.992,.91),min(1.,core*.89+head*.13+rim*.36));
      gl_FragColor=vec4(color,pulse*taper*(.55*body+.49*halo+.25*rim));
    }`;

  // 只缓存已经退场的网格。连招交叠时各自持有独立的播放时间和起终点。
  const idle=[];
  function clear(){
    for(const entry of idle){
      entry.mesh.material.dispose();
      entry.mesh.geometry.dispose();
    }
    idle.length=0;
  }
  function create(THREE,kind,move,start,end,opts={}){
    if(!native(kind,move))return null;
    // 爪痕与每一击的时刻对应，不能把落空前后的两击挤到一起。
    const claw=kind==='tiger'||move==='claw';
    const pattern=claw?opts.outcomes?.slice(0,3).map(o=>o==='hit'?1:0).join(''):undefined;
    const key=[kind,move,!!opts.miss,claw?opts.n:0,pattern,opts.gap,
      !!opts.heal,!!opts.poison,!!opts.tricked,!!opts.book].join('/');
    const found=idle.findIndex(o=>o.key===key);
    const art=found<0?build(THREE,kind,move,opts):idle.splice(found,1)[0];
    if(!art)return null;
    art.key=key;
    const uniforms=art.mesh.material.uniforms;
    uniforms.startAt.value.copy(start);
    uniforms.span.value.subVectors(end,start);
    uniforms.size.value=opts.scale||1;
    uniforms.direction.value=start.x>end.x?-1:1;
    uniforms.elapsed.value=0;
    return art;
  }
  function build(THREE,kind,move,opts){
    const [dark,light]=styles[kind], gold=0xffc653;
    const near=['swipe','rend','storm','claw','slam','peck','ambush','basic','flap','butt'].includes(move);
    const guard=['crouch','shell','scale','lurk','rebirth','jade','bliss'].includes(move);
    const land=guard?0:near?.28:move==='thunder'?.48:.51;
    const xyz=[],tangents=[],anchors=[],brush=[],rgb=[],index=[];
    let duration=0;
    const from={x:0,y:0,z:0,t:0},to={x:0,y:0,z:0,t:1};
    const shift=(o,x,y,z)=>({x:o.x+x,y:o.y+y,z:o.z+z,t:o.t});
    const mix=(a,b,u)=>({x:0,y:0,z:0,t:a.t+(b.t-a.t)*u});
    function stroke(color,width,start,travel,life,count,path){
      const tint=new THREE.Color(color),pts=[];
      duration=Math.max(duration,start+travel+life);
      for(let i=0;i<=count;i++)pts.push(path(i/count));
      for(let i=0;i<=count;i++){
        const u=i/count,p=pts[i],a=pts[Math.max(i-1,0)],b=pts[Math.min(i+1,count)];
        const base=xyz.length/3,r=width*1.83*(.109+.891*Math.pow(sin(pi*u),.58));
        for(const s of [-1,1]){
          xyz.push(p.x,p.y,p.z);
          tangents.push(b.x-a.x,b.y-a.y,b.z-a.z);
          anchors.push(p.t,b.t-a.t);
          brush.push(s*r,u,start+u*travel,life);
          rgb.push(tint.r,tint.g,tint.b);
        }
        if(i)index.push(base-2,base-1,base,base,base-1,base+1);
      }
    }
    // 星屑和光带共用一次绘制。位移、亮度和收缩均由顶点着色器计算。
    function stars(at,time,color,n,radius){
      const tint=new THREE.Color(color);
      for(let i=0;i<n;i++){
        const a=i*2.39996,x=cos(a),y=sin(a);
        const r=radius*(.37+.61*(i%7)/6),size=i%4?.066:.136;
        const base=xyz.length/3,start=time+(i%6)*.025,life=.35+.038*(i%5);
        duration=Math.max(duration,start+life);
        for(const [u,v] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
          xyz.push(at.x+x*.104,at.y+y*.104,at.z+.31);
          tangents.push(x*r,y*r+.138,.16);
          anchors.push(at.t,0);
          brush.push(size*u,size*v,start,-life);
          rgb.push(tint.r,tint.g,tint.b);
        }
        index.push(base,base+1,base+2,base+2,base+1,base+3);
      }
    }
    function ring(at,r,color,start,tilt=.34,y=0,width=.049){
      stroke(color,width,start,.156,.396,38,u=>{
        const a=tau*u;
        return shift(at,r*cos(a),y+tilt*r*sin(a),.18+r*sin(a)*(1-tilt));
      });
    }
    function arc(at,angle,r,color,start,width=.073){
      stroke(color,width,start,.139,.256,22,u=>{
        const a=angle+(u-.5)*pi*1.07;
        return shift(at,r*cos(a),r*sin(a),.331+.22*u);
      });
    }
    function flight(bend,color,width,delay=0,reverse=false){
      const a=reverse?to:from,b=reverse?from:to;
      stroke(color,width,delay,reverse?.41:land,.34,30,u=>
        shift(mix(a,b,u),0,bend*sin(pi*u),.154+.17*sin(tau*u)));
    }
    function wings(at,spread,time,fire){
      for(const s of [-1,1])for(let i=0;i<6;i++){
        const size=spread*(1-i*.083);
        stroke(i%2?light:dark,.109-i*.007,time+.019*i,.21,.289,14,u=>
          shift(at,s*size*u,(.971-.204*i)*size*u-.167*sin(pi*u),.16+.053*i));
        if(fire&&i%2===0)stroke(gold,.029,time+.022*i,.246,.308,14,u=>
          shift(at,s*size*u,(.971-.204*i)*size*u-.13*sin(pi*u),.18+.053*i));
      }
    }
    function glyph(at,r,start,points,color){
      stroke(color,.046,start,.193,.431,points*6,u=>{
        const a=u*tau,b=Math.round(u*points)*tau/points;
        const radius=r*cos(pi/points)/cos(a-b);
        return shift(at,radius*cos(a),radius*sin(a),.239);
      });
    }
    function corona(at,time){
      for(let i=0;i<9;i++){
        const a=tau*i/9;
        stroke(i%2?light:gold,.041,time+.009*i,.186,.234,8,u=>{
          const r=.083+.601*u;
          return shift(at,r*cos(a+.34*u),r*sin(a+.34*u),.39);
        });
      }
    }
    function bolt(at,x,time){
      for(const [color,width] of [[dark,.142],[light,.073]]){
        stroke(color,width,time,.132,.264,27,u=>{
          const y=1-u;
          return shift(at,x*y+.152*sin(u*37+x*7)*sin(pi*u),1.753*y,.487);
        });
      }
    }
    const hit=!opts.miss, count=Math.max(1,Math.min(3,opts.n||1));
    if(guard){
      if(move==='rebirth'){
        ring(from,.79,light,0,.24,-.486);
        wings(from,1.076,.054,kind==='phoenix');
        corona(from,.189);
      }else if(move==='jade'){
        // 玉甲依次亮起七片玉鳞，外沿合成金盾。
        for(let i=0;i<7;i++){
          const a=tau*i/7;
          stroke(i%2?dark:light,.083,.034*i,.175,.42,26,u=>{
            const t=a+(u-.5)*1.143,r=.537+.155*sin(u*pi);
            return shift(from,r*cos(t),r*sin(t),.399+.082*sin(u*pi));
          });
        }
        ring(from,.77,gold,.17,.97,0,.043);
        glyph(from,.352,.29,4,light);
      }else if(move==='bliss'){
        ring(from,.832,gold,.013,.21,-.51);
        for(let i=0;i<6;i++)stroke(i%2?light:gold,.064,.03*i,.414,.467,34,u=>{
          const a=i*tau/6+u*3.94,r=.691-.244*u;
          return shift(from,r*cos(a),-.514+1.452*u,r*sin(a)+.082);
        });
        if(opts.heal)stars(shift(from,0,.559,0),.357,light,17,.631);
      }else if(move==='shell'){
        glyph(from,.69,.01,6,gold);
        glyph(from,.61,.038,6,dark);
        for(let i=0;i<6;i++)glyph(shift(from,.364*cos(i*pi/3),.364*sin(i*pi/3),0),.198,.061+.019*i,6,light);
      }else if(move==='scale'){
        for(let i=0;i<8;i++)arc(from,tau*i/8,.49+i*.016,i%2?gold:dark,i*.032);
        ring(from,.744,light,.013,.26,-.442);
      }else if(move==='crouch'){
        for(let i=0;i<3;i++)ring(from,.61+i*.12,i%2?light:dark,.052*i,.22,-.524+i*.099);
        for(const s of [-1,1])bolt(from,s*.545,.116);
      }else{
        for(let i=0;i<4;i++)ring(from,.419+i*.132,i%2?light:dark,.064*i,.291,-.426+i*.118);
      }
    }else if(kind==='qilin'){
      if(move==='butt'){
        for(const s of [-1,1])flight(s*.188,s<0?gold:light,.067);
        if(hit)arc(to,pi,.409,gold,land-.09,.147);
      }else{
        // 地鸣沿地面传到目标脚下，未命中不升起玉晶。
        for(let i=0;i<4;i++)ring(mix(from,to,i/4),.462+.076*i,i%2?gold:dark,.102*i,.193,-.593,.062);
        if(hit)for(let i=-2;i<=2;i++){
          const h=1.35-.283*Math.abs(i);
          for(const s of [-1,1])stroke(s<0?light:gold,.083,land-.117+.047*Math.abs(i),.188,.31,12,u=>
            shift(to,.22*i+.126*i*u+s*.097*sin(pi*u),-.592+h*u,.223));
        }
      }
    }else if(kind==='tiger'||move==='claw'){
      if(hit)for(let j=0;j<count;j++){
        if(opts.outcomes?.length&&opts.outcomes[j]!=='hit')continue;
        const t=land-.091+j*(opts.gap||.16);
        const slant=j%2?1:-1;
        for(let i=-1;i<=1;i++)stroke(i===0?light:dark,move==='rend'?.151:.105,t+.018*(i+1),.124,.225,18,u=>
          shift(to,slant*(u-.5)*1.091+.159*i,.694-1.387*u+.15*sin(pi*u)+.056*i,.48+.086*sin(pi*u)));
        if(move==='storm')bolt(to,j%2?.46:-.46,t);
      }
      arc(from,0,.437,light,.04);
    }else if(kind==='dragon'){
      if(move==='thunder'){
        ring(from,.449,gold,.024,.84);
        if(hit)for(const d of [0,-.496,.496])bolt(to,d,land-.14+Math.abs(d)*.089);
      }else{
        for(let i=0;i<3;i++)stroke(i===0?light:dark,.092,.03,land-.03,.31,42,u=>{
          const a=u*tau*1.77+i*tau/3,r=sin(pi*u)*.315;
          return shift(mix(from,to,u),0,r*cos(a)+.21*sin(pi*u),r*sin(a)+.152);
        });
        if(hit)ring(to,.63,gold,land-.04,.88);
      }
    }else if(kind==='duck'){
      ring(from,.522,dark,0,.187,-.368);
      if(move==='feint'){
        for(const s of [-1,1])flight(s*.504,s<0?dark:light,.091);
        if(hit&&opts.tricked){
          for(let i=0;i<3;i++)arc(shift(to,0,.616,0),i*tau/3,.232,i%2?gold:dark,land+i*.031);
        }
      }else if(hit){
        arc(to,-.46,.51,dark,land-.104,.143);
        if(move==='ambush')arc(to,pi-.46,.51,light,land-.06,.131);
      }
    }else if(kind==='turtle'){
      if(move==='coil'){
        stroke(0x592183,.109,.01,land,.281,34,u=>shift(mix(from,to,u),0,.19*sin(u*tau*2),.178+.095*cos(u*tau*2)));
        if(hit)stroke(opts.poison?0x983cf5:light,.093,land-.105,.343,.337,58,u=>
          shift(to,.458*cos(tau*2.311*u),-.446+1.008*u,.218+.381*sin(tau*2.311*u)));
      }else if(move==='mountain'){
        ring(from,.548,gold,.024,.31,-.456);
        if(hit)for(let i=-2;i<=2;i++){
          const peak=1.605-Math.abs(i)*.338;
          for(const s of [-1,1])stroke(s>0?dark:light,.119,.155+.027*Math.abs(i),.291,.284,13,u=>
            shift(to,.283*i+s*.291*(1-u),-.601+peak*u,.291+.083*i));
        }
      }else if(hit)glyph(to,.607,land-.065,6,gold);
    }else if(kind==='phoenix'){
      if(move==='basic'){
        if(hit)arc(to,-.314,.379,light,land-.079,.121);
      }else if(move==='cry'){
        for(let i=0;i<4;i++)ring(mix(from,to,.193+i*.223),.202+i*.091,i%2?light:dark,i*.091,.961);
      }else{
        wings(from,.854,.01,true);
        for(let i=-2;i<=2;i++)flight(i*.253,i%2?light:dark,i===0?.146:.083,.019*Math.abs(i));
        if(hit)corona(to,land);
      }
    }else if(kind==='baize'){
      const boosted=opts.book==='break'||opts.book==='spring';
      glyph(from,.542,.01,8,boosted?gold:light);
      for(const s of [-1,1]){
        stroke(s<0?dark:light,.087,.013,land,.349,32,u=>shift(mix(from,to,u),0,
          s*(move==='basic'?.181:.376)*sin(tau*u),.178+.091*cos(tau*u)));
      }
      if(hit&&move!=='basic'){
        glyph(to,boosted?.817:.602,land-.13,8,dark);
        if(move==='edict'){
          // 天诛：从上往下落印，八道星芒向印心汇聚。
          ring(to,.728,gold,land-.21,.27,.87);
          for(let i=0;i<8;i++){
            const angle=tau*i/8;
            stroke(i%2?light:gold,.078,land-.22,.249,.29,14,u=>
              shift(to,.735*(1-u)*cos(angle),1.31*(1-u),.24+.735*(1-u)*sin(angle)));
          }
          stars(to,land,gold,18,.83);
        }else if(move==='reveal'){
          for(const s of [-1,1])arc(to,s*pi/2,.511,light,land-.11,.068);
        }else if(move==='siphon'){
          ring(to,.476,0x52edc9,land,.673);
          if(opts.heal)flight(-.48,light,.056,land,true);
        }else if(move==='plume')for(let i=-2;i<=2;i++)stroke(i%2?light:dark,.109,land-.093+.028*Math.abs(i),.274,.337,18,u=>
          shift(to,.178*i+.071*sin(tau*u),-.516+u*(1.412-.216*Math.abs(i)),.327));
        else ring(to,.553,light,land,.919);
        if(boosted)corona(to,land);
      }
      if(opts.heal&&hit)flight(.512,0x52edc9,.073,land,true);
    }else if(kind==='kun'){
      if(move==='flap'){
        wings(from,.737,.01,false);
        if(hit)arc(to,pi,.491,light,land-.082);
      }else if(move==='swallow'){
        for(let i=0;i<3;i++)ring(mix(from,to,.206+i*.298),.197+i*.122,i%2?light:dark,.113*i,.894);
        if(opts.heal&&hit)for(const d of [-1,1])flight(d*.312,light,.077,land,true);
      }else{
        if(move==='soar')wings(from,.913,.013,false);
        for(let i=-1;i<=1;i++)flight(i*.317+.247,i===0?light:dark,.11,Math.abs(i)*.033);
        if(move==='nine'&&hit)for(const s of [-1,1])stroke(s>0?light:dark,.131,land-.141,.413,.264,59,u=>{
          const a=tau*2.342*u+s*pi/2,r=.249+u*.631;
          return shift(to,r*cos(a),-.582+1.634*u,.176+r*sin(a)*.582);
        });
      }
    }
    if(!index.length)return null;
    stars(from,0,light,guard?21:10,guard?.92:.514);
    if(hit&&!guard){
      stars(to,land-.076,light,near?11:21,.921);
      if(!near)stars(mix(from,to,.5),land*.34,kind==='baize'?gold:light,11,.486);
    }
    const geometry=new THREE.BufferGeometry();
    for(const [name,data,size] of [['position',xyz,3],['anchor',anchors,2],['tangentPath',tangents,3],['brush',brush,4],['pigment',rgb,3]])
      geometry.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
    geometry.setIndex(index);
    const elapsed={value:0};
    const material=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:{elapsed,
      startAt:{value:new THREE.Vector3()},span:{value:new THREE.Vector3()},direction:{value:1},size:{value:1}},
      transparent:true,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    const art={mesh,duration,land,near,guard,colors:[dark,light],step:t=>{elapsed.value=t;}};
    mesh.userData.recycle=()=>{
      if(idle.length===24){
        const old=idle.shift().mesh;
        old.material.dispose();old.geometry.dispose();
      }
      idle.push(art);
    };
    return art;
  }
  window.LingSkillArt={native,create,clear};
})();
