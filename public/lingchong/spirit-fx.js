/* 灵宠本命招式共用一条绘制管线。只消费战报，绝不在动画中掷命中或触发概率。 */
(function () {
  const styles={
    crystallion:[0x5284de,0xddeeff,'lionClaw lionWing lionPounce lionBreak'],
    roselion:[0xca749a,0xffe6ee,'lionClaw lionWing lionPounce lionBreak'],
    pearlcat:[0x459cbc,0xc3f7ff,'basic pearlTwins pearlWall pearlTide pearlCounter'],
    darkfox:[0x263453,0xffd989,'darkClaw moonPursuit cinderStar ninefoldMirror'],
    dijiang: [0x982e45,0xffb467,'djTap djPair djTrio djDrum'],
    bifang:  [0x166982,0xff7436,'bfBeak bfWarn bfCinder bfSky'],
    fuzhu:   [0x448892,0xb7ffed,'fzMark fzFord fzReturn fzFlood'],
    qinglong:[0x066572,0x68efd7,'qlRipple qlRise qlReef qlSea'],
    zhuque:  [0xb82220,0xffac37,'zqSpark zqSend zqCall zqSky'],
    zhulong: [0x372343,0xf56a49,'zlHour zlDay zlNight zlEclipse'],
    qiongqi: [0x382e6e,0xb5b0ff,'qqBite qqSnarl qqWing qqHunt'],
    taowu:   [0x922f1e,0xffbb78,'twFang twRush twStand twLast'],
    taotie:  [0x206259,0xa2e9ae,'ttSnap ttBite ttMeal ttFeast'],
    xiezhi:  [0x5164a4,0xe9efff,'xzTap xzAsk xzMirror xzJudge'],
    pixiu:   [0xba5a10,0xffd75a,'pxCoin pxStore pxHeal pxVault'],
    huodou:  [0x2a1f24,0xff8a3a,'hdBite hdSpit hdGulp hdBlaze'],
    wenyao:  [0x23395a,0xdff6ff,'wyFin wyLeap wyDive wySky'],
    feilian: [0x2c6f68,0xc8fff0,'flPeck flGale flCalm flEight'],
    dangkang:[0x7a5420,0xffe08a,'dkTusk dkBrace dkFeast dkHarvest'],
    kui:     [0x2f4552,0x9fe8ff,'kuStep kuDrum kuRoar kuStorm'],
    tiger:  [0x2347d3,0x82faff,'swipe rend crouch storm'],
    dragon: [0xd95210,0xffdb62,'claw scale roar thunder'],
    duck:   [0x482282,0x99ccff,'peck lurk ambush feint'],
    turtle: [0x075258,0x61ffcf,'slam shell coil mountain'],
    phoenix:[0xbe1433,0xffab29,'basic plume cry rebirth'],
    feifei: [0x286781,0xb6fff2,'ffStep ffVeil ffEase ffDream'],
    baize:  [0x3534ba,0x95edff,'basic plume cry rebirth reveal siphon edict'],
    kun:    [0x084ebc,0x65eaff,'flap soar swallow nine'],
    moon:   [0x454985,0xdaeaff,'basic lull mend fullmoon'],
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
    if(!native(kind,move)||(kind==='moon'&&!opts.moon))return null;
    // 爪痕与每一击的时刻对应，不能把落空前后的两击挤到一起。
    const claw=kind==='tiger'||move==='claw';
    const pattern=claw?opts.outcomes?.slice(0,3).map(o=>o==='hit'?1:0).join(''):undefined;
    const key=[kind,move,!!opts.miss,claw||kind==='zhuque'?opts.n:0,pattern,opts.gap,
      !!opts.heal,!!opts.poison,!!opts.tricked,!!opts.book,
      kind==='moon'? [opts.outcomes?.[0],!!opts.weak,!!opts.reduced].join(':'):
      (kind==='crystallion'||kind==='roselion')?[opts.outcomes?.[0],!!opts.strike,!!opts.reduced].join(':'):
      kind==='pearlcat'?[opts.outcomes?.slice(0,2).join(','),opts.n,!!opts.reduced].join(':'):
      kind==='darkfox'?[opts.outcomes?.[0],!!opts.counter,opts.strike!==false,!!opts.reduced].join(':'):''].join('/');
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
    const lion=kind==='crystallion'||kind==='roselion',fox=kind==='darkfox',cat=kind==='pearlcat';
    const near=(lion&&(move==='lionClaw'||move==='lionPounce'))||['pearlCounter','ffStep','darkClaw','moonPursuit','swipe','rend','storm','claw','slam','peck','ambush','basic','flap','butt'].includes(move);
    const moon=kind==='moon';
    const guard=(lion&&move==='lionWing')||(cat&&move==='pearlWall')||(fox&&move==='ninefoldMirror')||(moon&&move==='mend')||['crouch','shell','scale','lurk','rebirth','jade','bliss'].includes(move);
    const land=guard?(fox?(opts.counter?.32:.48):lion&&opts.strike?.28:0):near?.28:move==='thunder'?.48:.51;
    const xyz=[],tangents=[],anchors=[],brush=[],rgb=[],index=[];
    let duration=0;
    const from={x:0,y:0,z:0,t:0},to={x:0,y:0,z:0,t:1};
    const shift=(o,x,y,z)=>({x:o.x+x,y:o.y+y,z:o.z+z,t:o.t});
    const mix=(a,b,u)=>({x:0,y:0,z:0,t:a.t+(b.t-a.t)*u});
    function stroke(color,width,start,travel,life,count,path){
      const tint=new THREE.Color(color),pts=[];
      if((moon||fox||cat||lion)&&opts.reduced){travel=0;life=Math.min(life,.32)}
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
    // 山海本命招式。只按战报绘制已发生的回复与命中，落空时不在对方身上落印。
    function mountainSea(){
      const tier=styles[kind][2].split(' ').indexOf(move);
      const n=tier+1,where=hit?to:mix(from,to,.73);
      const line=(bend,color,width=.066,delay=0)=>{
        stroke(color,width,delay,land,.29,28,u=>shift(mix(from,where,u),0,bend*sin(pi*u),.123+.158*sin(tau*u)));
      };
      switch(kind){
        case 'dijiang':
          // 六足成环，每招用不同数量的踏点标出步幅。
          for(let i=0;i<6;i++){
            const a=tau*i/6,o=shift(from,.588*cos(a),.588*sin(a),.26);
            ring(o,i<n?.144:.078,i<n?gold:dark,.033*i,.97,0,.032);
          }
          for(let i=0;i<n;i++)ring(mix(from,where,(i+1)/n),.19+.078*i,i%2?light:gold,land*(i+1)/n-.056,.884);
          break;
        case 'bifang':
          // 火线横在双方中间，焚霄沿一道独足的轨迹折下。
          if(move==='bfWarn'){
            stroke(light,.073,.02,.28,.533,28,u=>shift(mix(from,to,.56),0,-.55+1.23*u,.33));
            for(let i=0;i<7;i++)stroke(i%2?gold:dark,.056,.025*i,.216,.354,15,u=>shift(mix(from,to,.56),.21*sin(u*3.1),-.55+.15*i+.28*u,.19));
          }
          stroke(light,.072+.019*tier,0,land,.294,34,u=>shift(mix(from,where,u),0,(.33+.27*tier)*sin(pi*u)*u*1.41,.148));
          if(hit&&tier>1)for(const d of [-1,1])arc(to,d*pi/2,.32+.1*tier,d<0?gold:dark,land-.05);
          break;
        case 'fuzhu':
          for(let i=0;i<n;i++){
            ring(from,.341+i*.063,i%2?light:dark,i*.038,.165,-.47+i*.189);
            line(-.226+i*.181,i%2?light:dark,.044,.031*i);
          }
          if(hit)ring(to,.56,light,land-.047,.172,-.36);
          break;
        case 'qinglong':
          for(let i=0;i<=n;i++)stroke(i%2?dark:light,.06,.021*i,land,.3,42,u=>{
            const a=tau*(u*1.2+i/(n+1)),r=(.128+.069*n)*sin(pi*u);
            return shift(mix(from,where,u),0,r*cos(a),.103+r*sin(a));
          });
          if(hit&&tier>1)ring(to,.55,gold,land,.922);
          break;
        case 'zhuque':
          for(let i=-tier;i<=tier;i++)line(.248+.195*i,i%2?dark:light,.08,Math.abs(i)*.027);
          if(hit&&count>1){
            flight(.722,gold,.045,land,true);
            if(move==='zqSky')wings(from,.675,land+.144,true);
          }
          break;
        case 'zhulong':
          ring(from,.5,move==='zlNight'?dark:light,0,.968);
          for(const d of [-1,1])line(d*(.199+.118*tier),d<0?dark:light,.083);
          if(hit){
            arc(to,pi/2,.31+.07*tier,light,land-.12);
            arc(to,-pi/2,.31+.07*tier,dark,land-.12);
            if(tier===3)ring(to,.349,gold,land,.96);
          }
          break;
        case 'qiongqi':
          for(let i=0;i<n;i++)stroke(i%2?dark:light,.078,.035*i,land,.276,22,u=>
            shift(mix(from,where,u),0,(.196*i-.23)*sin(pi*u)+.214*sin(tau*u),.226));
          if(hit)for(let i=0;i<n;i++)arc(to,pi*(1+i*.09),.33+i*.1,light,land-.08+.024*i);
          break;
        case 'taowu':
          for(const d of [-1,1])stroke(d<0?dark:light,.098,0,land,.26,20,u=>
            shift(mix(from,where,u),0,-.23+.46*u*u*u,.24+d*.21*sin(pi*u)));
          if(hit)for(let i=0;i<n;i++)ring(to,.3+.11*i,light,land-.06+i*.052,.213,-.41);
          break;
        case 'taotie':
          for(let i=0;i<n+1;i++)glyph(mix(where,from,i/(n+1)),.142+.101*i,.016+i*.071,6,i%2?light:dark);
          if(hit)for(const d of [-1,1])arc(to,d*pi/2,.425,d>0?dark:light,land-.064);
          break;
        case 'xiezhi':
          line(0,light,.098);
          for(let i=0;i<n;i++)stroke(i%2?light:dark,.049,.043*i,.196,.306,10,u=>
            shift(from,.31*(u-.5),.256+.14*i,.31));
          if(hit)glyph(to,.3+.075*tier,land-.061,4,gold);
          break;
        case 'pixiu':
          for(let i=0;i<n;i++){
            const at=mix(from,where,(i+1)/n);
            ring(at,.173,light,.091*i,.983);
            glyph(at,.067,.024+.091*i,4,dark);
          }
          line(.042,gold,.053);
          break;
        case 'huodou':
          // 炭火一路滚过去，火囊越多火舌越多；吞焰反向把火收回来。
          if(move==='hdGulp'){for(let i=0;i<3;i++)stroke(i%2?light:gold,.07,.03*i,land,.28,22,u=>shift(mix(where,from,u),0,(.18-.12*i)*sin(pi*u),.2))}
          else for(let i=0;i<n;i++)line(-.2+.2*i,i%2?gold:light,.07+.02*tier,.03*i);
          if(hit&&tier>=1)for(let i=0;i<n;i++)ring(to,.22+.1*i,i%2?gold:light,land-.04+.03*i,.5,-.2);
          break;
        case 'wenyao':
          // 夜跃是一道向上的弧，俯冲从高处折下，月下飞鳐落地带一弯月。
          if(move==='wyLeap'){stroke(light,.08,0,.3,.42,26,u=>shift(from,.3*sin(pi*u),.9*u,.2));ring(from,.5,light,.25,.9,-.3)}
          else stroke(light,.07+.02*tier,0,land,.3,30,u=>shift(mix(from,where,u),0,(.5+.25*tier)*(1-u)*(1-u),.15));
          if(hit&&tier>=2){arc(to,pi/2,.42,light,land-.06);ring(to,.55,dark,land,.92)}
          break;
        case 'feilian':
          // 风环：几道交错的旋风，八风齐至把八道风同时收拢。
          for(let i=0;i<(move==='flEight'?8:n+1);i++)stroke(i%2?dark:light,.05,.018*i,land,.28,30,u=>{
            const a=tau*(u*1.5+i/8),r=.22*sin(pi*u);
            return shift(mix(from,where,u),0,r*cos(a),.12+r*sin(a));
          });
          if(move==='flCalm')ring(from,.6,light,land,.3,-.2);
          break;
        case 'dangkang':
          // 谷粒落地成垄，大穰时一圈金穗在对方脚下炸开。
          if(move==='dkBrace'){for(let i=0;i<3;i++)ring(from,.42+.1*i,i%2?gold:dark,.04*i,.18,-.45)}
          else line(-.12,gold,.09);
          if(hit)for(let i=0;i<n;i++)glyph(mix(where,from,.12*i),.1+.06*i,land-.05+.03*i,6,i%2?gold:light);
          break;
        case 'kui':
          // 鼓声一圈圈荡开，雷音和出入风雨从天上落下一道雷。
          for(let i=0;i<n;i++)ring(from,.3+.14*i,i%2?gold:light,.05*i,.97,-.4,.04);
          if(tier>=2&&hit)bolt(to,.2,land-.1);else line(0,light,.08);
          if(hit)ring(to,.5,light,land,.4,-.3);
          break;
      }
      if(opts.heal&&hit)ring(from,.62,0x79efd1,land,.317,-.211);
    }
    if(lion){
      // 盾只在自身合拢。扑击、破晶只有战报命中时才在目标身上留爪、碎晶。
      const connected=(opts.outcomes?.[0]??(hit?'hit':'miss'))==='hit';
      const end=connected?to:mix(from,to,.62),ruby=kind==='roselion'?0xf571a0:0xff4963;
      if(guard){
        // 折光先轻击、后护体。未命中也开盾；没有攻击段的旧消息只播护体。
        const delay=opts.strike?land+.06:0;
        if(opts.strike){
          stroke(light,.077,0,land,.159,20,u=>shift(mix(from,end,u),0,.103*sin(pi*u),.216));
          if(connected)arc(end,.68*pi,.224,light,land-.046,.046);
        }
        for(const s of [-1,1])for(let i=0;i<3;i++){
          const edge=i*.122;
          stroke(i===0?light:dark,.061-.007*i,delay+.027*i,.242,.366,16,u=>
            shift(from,s*(.48-edge)*sin(pi*u),.59-1.05*u-edge,.22+.20*sin(pi*u)));
        }
        glyph(shift(from,0,.047,.31),.129,delay+.10,4,ruby);
      }else if(near){
        const strike=move==='lionPounce';
        if(strike)for(const s of [-1,1])stroke(dark,.045,0,land,.17,15,u=>
          shift(mix(from,end,u),0,(.29+.081*s)*sin(pi*u),.12*s));
        for(let i=-1;i<=1;i++)stroke(i===0&&strike?ruby:light,.053,land-.08+.026*i,.115,.24,13,u=>
          shift(end,.119*i+(.5-u)*.395,.25-.50*u+.102*sin(pi*u),.39+.036*i));
        if(strike&&connected)arc(end,.43*pi,.354,dark,land,.046);
      }else{
        for(let i=-1;i<=1;i++)stroke(i===0?ruby:light,i===0?.067:.048,.024*Math.abs(i),land-.027,.21,24,u=>
          shift(mix(from,end,u),0,i*.39*sin(u*pi),.183+.12*sin(u*pi)));
        if(connected){
          glyph(to,.34,land-.17,6,dark);
          for(let i=0;i<6;i++){
            const a=i*pi/3;
            stroke(i%3?light:dark,.068,land,.155,.209,8,u=>{
              const r=.132+.517*u;
              return shift(to,r*cos(a),r*sin(a),.371-.13*u);
            });
          }
          if(!opts.reduced)stars(to,land,light,7,.49);
        }
      }
    }else if(cat){
      // 只读已结算的段数、结果及触发步。回爪截断双珠时，未打出的那颗不能飞过去。
      const peach=0xffadb0,ivory=0xfff0d7;
      const connects=i=>(opts.outcomes?.[i]??(hit?'hit':'miss'))==='hit';
      const target=i=>connects(i)?to:mix(from,to,.60);
      const pearl=(at,time,r)=>{
        ring(at,r,ivory,time,.94,0,.044);
        arc(at,.71*pi,r*.68,light,time,.034);
      };
      if(guard){
        const seat=shift(from,0,-.24,0);
        ring(seat,.62,dark,0,.36,0,.046);
        for(const s of [-1,1])stroke(s>0?peach:light,.072,.036,.29,.39,23,u=>{
          const a=pi*(u-.5);
          return shift(seat,s*.52*cos(a),.58+.59*sin(a),.08+.31*sin(u*pi));
        });
        pearl(shift(seat,0,.44,.28),.19,.171);
      }else if(near){
        const reply=move==='pearlCounter',end=target(0);
        for(let i=-1;i<=1;i++)stroke(i===0?ivory:peach,.061,land-.085+.023*i,.112,.22,14,u=>
          shift(end,i*.123+.42*(u-.5),.30-.6*(reply?1-u:u)+.069*sin(pi*u),.374+.03*i));
        if(reply){
          arc(from,-.39*pi,.24,ivory,.011,.038);
          if(connects(0))arc(to,.68*pi,.39,peach,land,.051);
        }
      }else if(move==='pearlTwins'){
        for(let i=0;i<Math.min(2,count);i++){
          const end=target(i),delay=i*(opts.gap??.16),sign=i===0?1:-1;
          const path=u=>shift(mix(from,end,u),0,sign*.285*sin(u*pi),.11+.18*u);
          stroke(dark,.073,delay,land,.224,29,path);
          stroke(i===0?ivory:peach,.041,delay+.043,land-.043,.17,26,path);
          if(connects(i))pearl(shift(end,0,.081*sign,.14),land+delay-.053,.154);
        }
      }else{
        const end=target(0);
        for(let i=-1;i<=1;i++)stroke(i===0?light:dark,i===0?.092:.062,.057*Math.abs(i),land-.06,.24,31,u=>
          shift(mix(from,end,u),0,(.187*i-.27)*sin(pi*u)+.118*sin(tau*u),.04+.095*i+.22*u));
        if(connects(0)){
          arc(to,.852*pi,.513,ivory,land-.05,.084);
          ring(to,.61,light,land,.27,-.28,.062);
          if(!opts.reduced)stars(to,land,ivory,9,.58);
        }
      }
    }else if(fox){
      // 玄曜九尾：九道折影沿扇面展开，主动上弦，战报触发的折返从下弦掠出。
      // 墨线先起，金锋稍慢半拍；失手或闪避时在两宠之间收光，不给对方盖印。
      const contact=(opts.outcomes?.[0]??(hit?'hit':'miss'))==='hit';
      const endpoint=contact?to:mix(from,to,.62);
      const ink=0x202c55, moonlight=0xaacffe, fire=0xff9949;
      const path=(color,width,bend,time=0)=>{
        stroke(color,width,time,Math.max(.05,land-time),.27,25,u=>
          shift(mix(from,endpoint,u),0,bend*sin(pi*u),.11+.22*u));
      };
      if(guard){
        const origin=shift(from,0,-.38,0);
        ring(origin,.66,moonlight,0,.24,.0,.035);
        for(let i=-4;i<=4;i++){
          const a=i*.34,delay=.033*Math.abs(i);
          const strand=u=>{
            const b=a+.14*sin(6.6*u+i*.58), r=.14+u*(1.14-.059*Math.abs(i));
            return shift(origin,r*sin(b),r*cos(b),-.14-.19*u);
          };
          stroke(ink,.117,delay,.21,.46,15,strand);
          stroke(light,.035,.15+delay,.136,.38,10,u=>strand(.63+.37*u));
        }
        if(opts.counter){
          path(ink,.115,-.26,.035);path(light,.038,-.26,.083);
          if(contact)arc(to,pi*.82,.30,light,land-.05,.049);
        }else if(opts.strike!==false){
          // 主动也有一次直接攻击，不能只亮起身边的镜阵。
          path(ink,.104,.21,.128);path(moonlight,.043,.236,.164);
          if(contact)arc(to,-pi*.28,.36,light,land-.035,.056);
        }
      }else if(move==='darkClaw'){
        for(let i=-1;i<=1;i++)stroke(i===0?light:ink,.059,
          land-.095+.029*i,.123,.242,15,u=>
            shift(endpoint,i*.122+.47*(u-.5),.40-.79*u+.135*sin(pi*u),.455+.026*i));
      }else if(move==='moonPursuit'){
        path(ink,.11,.342);path(moonlight,.043,.368,.044);
        stroke(light,.082,land-.083,.147,.31,28,u=>{
          const a=pi*(1.21+1.12*u);
          return shift(endpoint,.46*cos(a)-.11,.48*sin(a),.31+.17*u);
        });
      }else{
        path(ink,.135,.30);path(fire,.058,.33,.041);path(light,.037,.23,.09);
        if(contact){
          for(let i=0;i<6;i++)stroke(i%2?fire:light,.06,land-.01,.134,.31,13,u=>{
            const a=tau*i/6+.41*u;
            return shift(to,(.042+.5*u)*cos(a),(.042+.53*u)*sin(a),.45-.18*u);
          });
          if(!opts.reduced)stars(to,land,light,8,.482);
        }
      }
    }else if(guard&&!moon){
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
    }else if(kind==='feifei'){
      // 踏雪留下爪印。三招水风用卷尾形的弧线，是否接住或回流以战报为准。
      const frost=0xeafcfe;
      if(move==='ffStep'){
        for(let i=0;i<3;i++){
          const paw=shift(mix(from,to,(i+1)/4),0,-.27+.12*(i%2),.12);
          ring(paw,.082,light,.056*i,.79,0,.045);
          stars(paw,.056*i,frost,3,.112);
        }
        if(hit)for(let i=-1;i<=1;i++)arc(shift(to,.13*i,.08*i,0),-.76,.37,i?light:dark,land-.043,.051);
      }else if(move==='ffVeil'){
        flight(.18,dark,.124);
        flight(.27,light,.078,.016);
        if(hit)for(let i=0;i<3;i++)stroke([dark,light,frost][i],.10-i*.021,land+.032*i,.244,.403,42,u=>{
          const a=tau*(u*1.23-.13)+.074*i,r=(.78-.14*u-.37*u**4)+.065*i;
          return shift(from,r*cos(a),r*sin(a)-.17,.23+.31*u);
        });
      }else if(move==='ffEase'){
        flight(-.22,light,.117);
        if(hit&&opts.heal){
          flight(.42,frost,.064,land,true);
          for(let i=0;i<5;i++)stroke(i%2?light:0x5cd1b9,.049,land+.16+.023*i,.192,.35,22,u=>{
            const a=tau*i/5,r=.46*sin(pi*u);
            return shift(from,r*cos(a+u),.57*u-.39,r*sin(a+u)+.17);
          });
          stars(from,land+.22,frost,10,.63);
        }
      }else{
        // 一梦无忧，双股风带掠过月轮，命中时向内合拢。
        ring(from,.57,gold,.013,.93,.12,.036);
        for(const s of [-1,1])stroke(s>0?light:dark,.102,0,land,.291,41,u=>
          shift(mix(from,to,u),0,s*.39*sin(tau*u),.125+s*.21*cos(tau*u)));
        if(hit)for(let i=0;i<5;i++)stroke(i%2?frost:light,.091,land-.107,.234,.33,34,u=>{
          const a=i*tau/5+u*2.39,r=.86*(1-u*u);
          return shift(to,r*cos(a),r*sin(a),.35+.14*sin(pi*u));
        });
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
    }else if(moon){
      const landed=opts.outcomes?.[0]==='hit',resisted=opts.outcomes?.[0]==='immune';
      const endpoint=landed||resisted?to:mix(from,to,.73);
      const ink=0x5e75bb,pearl=0xc6deff;
      if(move==='basic'){
        // One small crescent; on a whiff the paw's arc stops short.
        stroke(ink,.079,land-.098,.112,.34,25,u=>{
          const a=-1.24+2.55*u;
          return shift(endpoint,-.23+.46*cos(a),.44*sin(a),.39);
        });
      }else if(move==='lull'){
        // A thin cold sweep. The small descending mark is status, independent of damage.
        stroke(pearl,.051,land-.25,.25,.30,24,u=>
          shift(mix(from,endpoint,u),0,.14+.26*sin(pi*u),.27));
        if(opts.weak)stroke(ink,.065,land,.082,.39,18,u=>
          shift(to,.44*(u-.5),.26-.35*sin(pi*u),.50));
      }else if(move==='mend'){
        // Keep the near rim over the cloud seat; its higher return is behind the pet.
        stroke(ink,.063,.045,.30,.48,40,u=>{
          const a=(.13+u*.88)*tau,q=sin(a);
          return shift(from,.86*cos(a),-.34-.23*q,.20+.57*q);
        });
        if(opts.heal)stroke(pearl,.051,.23,.17,.36,20,u=>
          shift(from,.48*(1-u),-.52+u*.43,.53-.12*u));
      }else{
        // A single large moon rim, held on landing, no secondary rays or particles.
        stroke(pearl,.105,land-.18,.11,.44,48,u=>{
          const a=(u+.25)*tau;
          return shift(endpoint,.70*cos(a)-.085,.65*sin(a)+.11,.48);
        });
      }
    }else mountainSea();
    if(!index.length)return null;
    if(!moon&&!fox&&!cat&&!lion)stars(from,0,light,guard?21:10,guard?.92:.514);
    if(!moon&&!fox&&!cat&&!lion&&hit&&!guard){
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
    const art={mesh,duration,land,near,guard,quiet:moon||fox||cat||lion,colors:[dark,light],step:t=>{elapsed.value=t;}};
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
