/* 月下戏台只在出招时绘制。模型读取和动画均与主页面隔离。 */
function makeStage(host,defs) {
 const T=THREE,K=LingPetKit(T),R={shop:[{id:"luna",color:"#ffd581"},{id:"firefly",color:"#6ee5bb"},{id:"sun",color:"#ff906d"}]},main=host.querySelector('#actors'),effects=host.querySelector('#effects'),back=host.querySelector('#glow');
 const c=effects.getContext('2d'),d=back.getContext('2d');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const pi=Math.PI,tau=2*pi,sine=Math.sin,cos=Math.cos,cl=x=>Math.max(0,Math.min(x,1)),mix=(a,b,k)=>a+(b-a)*k;
 let renderer,scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,6000);
 try{
  const opts={alpha:true,antialias:true,powerPreference:'low-power'};
  const context=main.getContext('webgl2',opts)||main.getContext('webgl',opts);
  if(!context)throw Error('WebGL unavailable');
  renderer=new T.WebGLRenderer({canvas:main,context,...opts});
  renderer.setClearColor(0,0);
 }catch(e){renderer=null}
 const key=new T.DirectionalLight(0xfff0d7,.68),rim=new T.DirectionalLight(0xbdeeff,.45);
 key.position.set(1,5,4);rim.position.set(-2,3,-4);scene.add(new T.HemisphereLight(0xfff6ea,0x59607c,.64),key,rim);
 const library=new Map(),settings={lead:'feiyue',enemy:'wyrm',ally:'water',aura:'',battle:false,armor:true};
 let w=1,h=1,D=1,team=[],move=null,entry=0,now=0,last=0,stopped=false,ready=false;
 if(!renderer)throw Error("webgl");
 main.addEventListener('webglcontextrestored',()=>{if(ready)draw(0)});
 function asset(id){
  if(library.has(id))return library.get(id);
  const foe=!Object.hasOwn(defs,id);
  const B=foe?makeBeast(K,id):defs[id].build(K,defs[id].stage);
  const root=new T.Group(),face=new T.Group();root.add(face);face.add(B.g);
  const yaw=B.worldFacing?0:(foe?-.76:.855)-(B.forwardYaw||0);
  face.rotation.y=yaw;
  root.updateMatrixWorld(true);
  // 取真正的可见轮廓，避开灯芯粒子和浮游特效。
  const box=new T.Box3(),point=new T.Vector3();
  function visit(o){
   if(!o.visible||o.userData.fx)return;
   if(o.isMesh&&o.material.side!==T.BackSide){
    const p=o.geometry.attributes.position,skip=Math.max(1,Math.floor(p.count/2500));
    for(let i=0;i<p.count;i+=skip)box.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
   }
   o.children.forEach(visit);
  }
  visit(root);const size=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3());
  face.position.set(-mid.x,-box.min.y,-mid.z);
  const one={id,B,root,face,foe,size,yaw,mat:new Set(),clock:0};
  root.traverse(o=>{if(o.isMesh&&o.material?.emissive)one.mat.add(o.material)});
  library.set(id,one);return one
 }
 function dims(id,i){
  const narrow=w/h<1.4,base=narrow?.75:.775;
  const x=[.235,.765,.11][i]*w;
  let hh=[.465,.555,.244][i]*h;
  if(id==='lamp')hh=h*.35;
  if(id==='crab')hh=h*.39;
  const maxw=(i===1?.441:i===2?.18:.392)*w;
  return {x,y:base*h+(i===2?.075*h:0),hh,maxw}
 }
 function fit(){
  team.forEach((m,i)=>{
   const a=dims(m.id,i);
   const ratio=Math.min(a.maxw/m.size.x,a.hh/m.size.y);
   m.x=a.x;m.y=a.y;m.scale=ratio;m.H=m.size.y*ratio;m.W=m.size.x*ratio;
   m.root.scale.setScalar(ratio);
  })
 }
 function show(s,fresh=false){
  const ids=[s.lead,s.enemy];
  const change=ids.some((v,i)=>!team[i]||v!==team[i].id);
  Object.assign(settings,s);
  if(change){
   for(const a of team)scene.remove(a.root);
   team=ids.map(id=>asset(id));
   for(const a of team)scene.add(a.root);
   fit();
  }
  if(change||fresh)entry=now-1;
  const armor=team[1].B.armor;
  if(armor)armor.visible=settings.armor;
  ready=true;
  if(host.clientWidth!==w||host.clientHeight!==h)resize();
  else if(!document.hidden)draw(0);
 }
 function resize(){
  w=host.clientWidth;h=host.clientHeight;
  if(!w||!h)return;
  D=Math.min(devicePixelRatio||1,w<650?1.35:1.4,Math.sqrt(380000/(w*h)));
  for(const canvas of [back,effects]){
   canvas.width=Math.round(D*w);canvas.height=Math.round(D*h);canvas.getContext('2d').setTransform(D,0,0,D,0,0)
  }
  if(renderer){renderer.setPixelRatio(D);renderer.setSize(w,h,false)}
  Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});camera.position.set(0,235,2000);camera.lookAt(0,0,0);camera.updateProjectionMatrix();fit();
  if(ready&&!document.hidden)draw(0)
 }
 new ResizeObserver(resize).observe(host);resize();
 function pulse(ctx,x,y,r,color,opacity=1){
  if(r<=0||opacity<=0)return;
  ctx.save();ctx.globalAlpha*=cl(opacity);ctx.translate(x,y);
  const gr=ctx.createRadialGradient(0,0,0,0,0,r);
  gr.addColorStop(0,color);gr.addColorStop(.33,color+'77');gr.addColorStop(1,color+'00');
  ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fill();ctx.restore()
 }
 function circ(ctx,x,y,r,color,width=1,opacity=1,from=0,to=tau){
  if(r<=0)return;ctx.save();ctx.globalAlpha*=cl(opacity);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(x,y,r,from,to);ctx.stroke();ctx.restore()
 }
 function halo(x,y,r,color,elaborate,angle){
  d.save();d.translate(x,y);d.rotate(angle);d.globalCompositeOperation='lighter';
  circ(d,0,0,r,color,1,.62);circ(d,0,0,r*.91,color,1,.34);
  for(let i=0;i<36;i++){
   d.rotate(tau/36);const a=i%6===0;
   d.fillStyle=color;d.globalAlpha=a?.82:.43;
   d.beginPath();d.moveTo(0,r*1.03);d.lineTo(a?3:1,r*.97);d.lineTo(0,r*(a?.84:.936));d.lineTo(a?-3:-1,r*.97);d.closePath();d.fill();
   if(a&&elaborate){
    circ(d,0,r*.85,r*.105,color,1,.74);
    pulse(d,0,r,r*.18,color,.82)
   }
  }
  d.restore();
 }
 function moteScene(){
  d.clearRect(0,0,w,h);c.clearRect(0,0,w,h);
  d.save();d.globalCompositeOperation='lighter';
  for(let i=0;i<36;i++){
   const k=(i*.373+now*(.017+.007*sine(i)))%1;
   const x=(i*.618033%1)*w+11*sine(now*.92+i),y=(.98-.63*k)*h;
   pulse(d,x,y,1.2+1.9*(1+cos(i)),i%3?'#ffc766':'#6ff6e9',(.45+.4*sine(i+now*1.8))*sine(k*pi));
  }
  d.restore();
 }
 function syncActor(m,i,dt,action){
  const {B,root,face,id,foe}=m;
  let {strike=0,hurt=0,collapse=0,arrive=0,guard=0}=action,sgn=foe?-1:1;
  const assist=i===2, burst=!!move?.a.charged&&!foe, reveal=Math.min(1,(now-entry)*3.1);
  root.visible=!assist||arrive>0.005;
  if(!root.visible)return;
  const t=now+(foe?1.64:.1),float=B.hover?m.H*.058:0;
  let dx=sgn*(.089*w*strike-.024*w*hurt);
  const dy=m.H*(.05*strike+.032*hurt+(B.hover?.025*sine(t*2.35):0));
  if(!reduced){dx-=sgn*w*.035*(1-reveal)**2}
  let x=m.x+dx,y=m.y-dy-float;
  if(assist){x+=.068*w*arrive;y-=m.H*.4*arrive}
  const zy=(B.worldFacing?.006:0);
  root.position.set(x-w/2,(h*.5-y)/.9932,assist?65:0);
  const k=m.scale*(1-.86*collapse)*(assist?.25+.75*arrive:1);
  root.scale.setScalar(k);root.rotation.z=sgn*(.108*hurt-.07*strike+collapse*.65);
  if(renderer){
  face.rotation.y=m.yaw+sgn*.023*sine(t*1.2)+zy;
  const breath=.013*sine(t*2.5);
  B.body?.scale.set(1-breath*.35,1+breath-.052*guard,1-breath*.3);
  if(B.body)B.body.rotation.x=.075*strike-.118*hurt;
  if(B.head){B.head.rotation.x=.034*sine(t*2.37+.6)+.13*strike-.11*hurt+.08*guard;if(!B.worldFacing)B.head.rotation.y=.072*sine(t*1.42)}
  const blink=(t+(foe?.16:1.55))%3.82;
  B.eyes?.forEach(e=>e.scale.y=collapse>.4?.08:move&&blink<.16?Math.max(.06,Math.abs(1-blink/.08)):1);
  if(B.jaw)B.jaw.rotation.x=.075+.041*sine(t*2.4)+strike*.31;
  B.wings?.forEach(a=>a.rotation.z=(a.userData.s||1)*(.034+Math.sin(t*4.8)*.063+strike*.24));
  if(B.tail)B.tail.rotation.y=.091*sine(t*2.33)+.22*strike;
  B.update?.(t,dt,{hop:.14*strike,sleep:false,pet:false,act:strike>.25?(burst?'cast':'lunge'):null,mood:null,strike});
  for(const al of m.mat)al.emissiveIntensity=al.emissive.getHex()===0?0:Math.min(.6,Math.max(0,hurt*.43+strike*.12));
  }
  if(assist)d.globalAlpha=cl(arrive);
  d.save();d.globalAlpha*=cl(1-collapse);
  d.translate(x,m.y+2);d.scale(1,.21);pulse(d,0,0,Math.min(m.W*.64,m.H*.76),'#080e20',.9);
  if(!assist) {
   const accent=foe?(id==='blood'?'#ff604c':'#56ddd2'):defs[id].tint;
   circ(d,0,0,m.W*.48,accent,2,.52);circ(d,0,0,m.W*.44,accent,1,.38);
  }
  d.restore();
  if(i===0&&settings.aura){
    const color=R.shop.find(a=>a.id===settings.aura)?.color||'#ffd581';
    const rr=Math.min(m.H*.54,w*.175);
    halo(x,y-m.H*.48,rr,color,settings.aura==='luna',now*.37);
    for(let j=0;j<12;j++){const a=j*tau/12+now*.6;pulse(d,x+rr*cos(a),y-m.H*.48+rr*sine(a),rr*.11,color,.85)}
  }
  if(id==='blood')halo(x,y-m.H*.54,Math.min(m.H*.54,w*.195),'#ff4b57',true,-now*.32);
  if(guard>.02)halo(x,y-m.H*.43,m.H*(.47+guard*.05),'#8ffff0',true,now*1.8);
  d.globalAlpha=1;
 }
 function textFX(label,x,y,color,p,large=false){
  if(p<=0||p>=1)return;
  c.save();c.translate(x,y-h*.073*p);c.globalAlpha=cl((1-p)*3.5);
  c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round((large?1.55:1)*Math.min(23,Math.max(15,w*.032)))+'px "Microsoft YaHei",sans-serif';
  c.strokeStyle='#051820';c.lineJoin='round';c.lineWidth=4;c.strokeText(label,0,0);c.fillStyle=color;c.fillText(label,0,0);c.restore();
 }
 function gleam(x,y,r,col,p,major){
  if(p<=0||p>1)return;
  c.save();c.globalAlpha=1-p;c.globalCompositeOperation='lighter';
  pulse(c,x,y,r*.92,col,.85);circ(c,x,y,r*Math.sqrt(p),col,2,1-p);
  for(let j=0;j<(major?37:16);j++){
   const a=j*2.4,p1=r*(.17+.95*Math.sqrt(p))*(.62+.37*sine(3.43*j));
   c.beginPath();c.moveTo(x+p1*cos(a),y+p1*sine(a));c.lineTo(x+p1*.66*cos(a),y+p1*.66*sine(a));c.lineWidth=1+(j%3);c.strokeStyle=j%3?col:'#fff5d5';c.stroke()
  }
  c.restore();
 }
 function trail(x1,y1,x2,y2,t,col,arc,special){
  if(t<0||t>1)return;
  const loc=u=>[mix(x1,x2,u),mix(y1,y2,u)-sine(pi*u)*arc];
  const [x,y]=loc(t);
  c.save();c.lineCap='round';c.globalCompositeOperation='lighter';
  for(let i=0;i<17;i++){
   const k=1-i/17;
   const a=loc(Math.max(0,t-i*.014)),b=loc(Math.max(0,t-(i+1)*.014));
   c.globalAlpha=k*.9;c.lineWidth=(special?9:5)*k;
   c.strokeStyle=col;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
  }
  c.globalAlpha=1;pulse(c,x,y,special?34:18,col,1);
  if(special==='feather'){
   c.translate(x,y);c.rotate(Math.atan2((y2-y1)-arc*pi*cos(pi*t),x2-x1));
   c.fillStyle='#fffcda';c.beginPath();c.arc(0,0,4,0,tau);c.fill();
   for(let j=-2;j<=2;j++){
    c.rotate(j*.19);c.beginPath();c.moveTo(-2,0);c.lineTo(-18,-2);c.lineTo(-21,0);c.lineTo(-18,2);c.closePath();c.fill();c.rotate(-j*.19)
   }
  }
  c.restore()
 }
 function renderAction(p){
   const {a,en,before,lost,heal,after}=move;
   const parry=a.k==='parry',big=a.charged,aid=a.k==='aid',returning=parry&&en.heavy;
   const x=team[0].x,y=team[0].y-team[0].H*.51,tx=team[1].x,ty=team[1].y-team[1].H*.54;
   const col=parry?'#69ebff':big?'#ffcd68':defs[aid?settings.ally:settings.lead].tint;
   const ball=en.heavy?'#ff9457':'#ffc784';
   const impact=returning?.61:.384;
   const hitAt=parry?.292:.775;
   const peak=(start,dur)=>sine(pi*cl((p-start)/dur));
   const falling=(u,k)=>cl((p-u)/k)**2;
   let strike=peak(.01,.5),recoil=peak(impact,.19),guard=parry?peak(0,.66):a.block?peak(.2,.6):0;
   let foeStrike=parry?peak(0,.41):(after.enemy&&!a.block?peak(.46,.45):0);
   let hurt=a.incoming?peak(hitAt,.2):0;
   const active=[{strike:parry||aid?0:strike,hurt,guard,collapse:!after.hp?falling(.8,.19):0},
     {strike:foeStrike,hurt:recoil,collapse:!after.enemy?falling(impact+.06,1-impact-.07):0},
     {strike:aid?strike:0,arrive:aid?Math.min(cl(p/.13),cl((.7-p)/.2)):0}];
   function over(){
    if(parry){
     trail(tx,ty,x+w*.07,y,(p-.02)/.272,ball,h*.163,'feather');
     gleam(x+w*.07,y,h*.186,col,(p-hitAt)/.39,returning);
     if(returning){
       trail(x+w*.07,y,tx,ty,(p-hitAt)/(.61-hitAt),col,h*.095,'feather');
       textFX('回羽',w*.45,h*.44,'#caffea',(p-hitAt)/.55,true);
     }
    }else{
      const px=aid?x-w*.037:x+w*.063,py=aid?y+h*.12:y;
      if(!lost){halo(x,y,h*.158,col,false,p*2);}
      else if(big){
       for(let j=-2;j<=2;j++)trail(px,py,tx,ty,(p-.055-Math.abs(j)*.018)/.315,col,h*(.05+.096*j),true);
      }else trail(px,py,tx,ty,(p-.07)/.314,col,h*.12,false);
      if(after.enemy&&!a.block)trail(tx-w*.056,ty,x,y,(p-.521)/.254,ball,h*.1,en.heavy?'feather':false);
    }
    if(lost){
      gleam(tx,ty,h*(big?.315:.204),col,(p-impact)/.37,big||returning);
      textFX('−'+lost,tx,ty-h*.032,big?'#ffe383':'#fff1c7',(p-impact)/.47,big);
    }
    if(a.incoming){
      gleam(x,y,h*.14,ball,(p-hitAt)/.215,false);textFX('−'+a.incoming,x,y,'#ffb399',(p-hitAt)/.31);
    }
    if(heal)textFX('+'+heal,x,y,'#9bffd5',(p-.19)/.56);
    if(before.armor&&a.crack)textFX('破甲',tx,ty+h*.131,'#8efff1',(p-impact)/.42);
    else if(a.block&&!parry)textFX('免伤',x,y+h*.06,'#98ffee',(p-.48)/.46);
   }
   return {active,over};
 }
 function draw(dt){
   if(!ready||!w||!h||document.hidden)return;
   moteScene();
   const action=move?renderAction(move.p):null;
   for(let i=0;i<team.length;i++)syncActor(team[i],i,dt,action?.active[i]||{});
   if(renderer)renderer.render(scene,camera);
   action?.over();
 }

 // 仅在出招期间请求下一帧；静态姿势、弹层、离开战斗和后台均停止循环。
 let raf=0,delay=0;
 const fps=reduced?15:24;
 function cancel(){if(raf)cancelAnimationFrame(raf);raf=0;clearTimeout(delay);delay=0}
 function request(){
   if(stopped||!move||raf||delay||document.hidden||!ready)return;
   const wait=Math.max(0,1000/fps-(performance.now()-last)-8);
   if(wait>3)delay=setTimeout(()=>{delay=0;if(!stopped&&move&&!document.hidden&&ready)raf=requestAnimationFrame(loop)},wait);
   else raf=requestAnimationFrame(loop)
 }
 function loop(ms){
   raf=0;
   if(document.hidden||stopped||!move||!ready)return;
   const dt=(ms-last)/1000;
   if(dt>=1/fps-.0015){
     last=ms;const clipped=Math.min(dt,.092);now+=clipped;
     move.p=Math.min(1,move.p+Math.min(dt,.185)/move.duration);
     const {p}=move;
     if(p>.394&&!move.hit1){move.hit1=true;move.impact?.(1)}
     if(p>.775&&!move.hit2){move.hit2=true;move.impact?.(2)}
     draw(clipped);
     if(p>=1){const done=move.done;move=null;done()}
   }
   request()
 }
 function animate(pack,tempo,impact,done){
   if(pack.a.k==='aid'&&settings.ally&&!team[2]&&settings.ally!==settings.lead){team.push(asset(settings.ally));scene.add(team[2].root);fit()}
   move={...pack,p:0,duration:(reduced?.65:1.73)/tempo,impact,done};
   last=performance.now();request()
 }
 function pause(v){stopped=v;cancel();last=performance.now();if(!v)request()}
 document.addEventListener('visibilitychange',()=>{
   cancel();if(!document.hidden&&ready){last=performance.now();if(move)request();else if(!stopped)draw(0)}
 });
 function suspend(){
   if(!ready)return;
   cancel();move=null;stopped=false;ready=false;
   for(const a of team)scene.remove(a.root);team=[];
   if(renderer)renderer.clear()
 }
 return {show,animate,suspend,resize,asset,get webgl(){return !!renderer},get models(){return team},pause,get busy(){return !!move},draw};
}
