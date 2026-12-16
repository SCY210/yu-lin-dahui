import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,blend,sides,chain,bell,pow,frame,sqrt,hypot} from './core.mjs';
import {gaze} from './gaze.mjs';
const {atan2,acos}=Math;
const length=a=>hypot(a[1],a[2]);
const phi=a=>atan2(a[2],-a[1]);
const flex=(v,a)=>[v[0],v[1]*cos(a)-v[2]*sin(a),v[2]*cos(a)+v[1]*sin(a)];
const quat=([x,y,z])=>{
 const a=cos(x/2),b=sin(x/2),c=cos(y/2),d=sin(y/2),e=cos(z/2),f=sin(z/2);
 return [b*c*e+a*d*f,a*d*e-b*c*f,a*c*f-b*d*e,a*c*e+b*d*f]
};
export function posture(g,u=0,mode='idle'){
 const {kid,high,L,Y,B,hip,shoulder}=g;
 const a=tau*u,b=sin(a),c=cos(a),air=sin(a*2),travel=mode==='walk'||mode==='run',fast=mode==='run';
 const cast=mode==='cast',look=mode==='look',nap=mode==='rest',signature=mode==='signature';
 const hold=ease(.01,.29,u)*ease(.99,.69,u),pulse=sin(PI*u)**2;
 const gather=cast?ease(0,.29,u)*ease(.601,.32,u):0,release=cast?ease(.294,.452,u)*ease(.94,.54,u):0;
 const rise=signature&&!kid?ease(.062,.319,u)*ease(.636,.43,u):0;
 const slam=signature&&!kid?bell(u-.668,0,.071):0;
 const wind=travel?1:release+.12+slam*.946+rise*.472;
 const sit=kid?(travel?0:1):0,reach=sit*(signature?.5+.477*hold:.891+.042*b-(nap?.812*hold:0));
 const rotation={},pos={},size={};
 function turn(k,x=0,y=0,z=0){rotation[k]=quat([x,y,z])}
 const drop=sit*.293+(nap?.113*hold:0)+gather*.081+.044*slam-(travel?.013*air:.009*b);
 const lean=-.536*sit+(high?(travel?-.038:-.086):0)+(travel?.023*air:0)-.031*release;
 const step=travel?0:1;
 const nod=.007*b+gather*.119-release*.112+.065*slam-.045*rise+(nap?.091*hold:0);
 pos.Root=[0,-drop,-.048*sit+.018*b*step+(travel?0:release*.077-gather*.047)];
 turn('Root',lean);
 turn('Chest',nod);
 const body=lean+nod;
 const chest=add(add(hip,pos.Root),flex(sub(shoulder,hip),lean));
 const yaw=travel?-.098:(kid?-.319:high?-.51:-.671)+(look?.78*hold:0)+.034*b;
 const pitch=(kid?-.047:high?.119:.154)+.014*b+(nap?.31*hold:0)-.052*release-.065*rise+.071*slam+(travel?.032+.022*air:0)+(kid&&signature?.069*(1-hold):0);
 turn('Neck',-body*.44+pitch*.24,yaw*.237);
 turn('Head',-body*.56+pitch*.76,yaw*.763,kid?.057+.036*b:look?.063*hold:.022*b);
 const blink=nap?hold:travel?0:bell(u-.382,0,.012)+.714*bell(u-.826,0,.011);
 const gate=(a,b,c,d)=>ease(a,b,u)*ease(d,c,u);
 const lock=gate(.056,.118,.41,.534),scan=gate(.495,.558,.771,.854);
 const az=look?(.881*gate(.005,.063,.172,.34)-.991*gate(.596,.654,.801,.967)):
   kid?(signature?.934*hold:.677*lock-.393*scan+.138*b):
   travel?.181*sin(a):.716*lock-.524*scan+.106*sin(2*a);
 const el=kid?(signature?-.63+.873*hold:.45*air-.22*scan):
  -.423*lock+.328*scan+.264*b+.609*rise-.566*release;
 const pupil=1+.071*b+.042*air-.179*release-.123*slam+.037*lock;
 for(const d of sides){
  const q=gaze(d,kid,high,az,el,pupil,.43*b+.27*air);
  pos['Gaze'+d]=q.move;rotation['Gaze'+d]=q.q;size['Pupil'+d]=q.pupil;pos['Reflex'+d]=q.light;
 }
 for(const s of sides){
  size['Eye'+s]=[1,max(.042,(kid?.962:.904)*(1-.966*blink)*(1-.058*lock+.023*air)),1];
  if(high)turn('Pendant'+s,.109*sin(a*2+s)-.258*wind,.029*b,-s*.047*cos(a*3));
  turn('Vibrissa'+s,.015*air,s*.042*sin(2*a+.58*s)+.058*s*wind,s*(.025*sin(2*a)-.062*release-.043*rise));
  turn('Ear'+s,.064*sin(2*a+s)+.21*bell(u-.61-.058*s,0,.026),.025*b,.043*sin(a+s));
  turn('Plume'+s,.061*sin(2*a+.92*s)+.131*wind,s*.048*sin(a*2+.4),s*.041*cos(a*3));
  turn('Mantle'+s,.067*sin(2*a+.76*s)+.115*wind,s*.056*sin(a*2+.4),s*.034*cos(a*3));
 }
 turn('Crest',.077*b-.084*wind,.079*air,.057*c);
 turn('Chin',.008*(1-c)+release*.083);
 const gaitDistance=kid?.52:fast?1.236:.824;
 for(const leg of g.legs){
  const {fore,s,bones,pts,k}=leg,near=s<0;
  const [A,M,H,P]=pts,up=sub(M,A),low=sub(H,M),paw=sub(P,H);
  const pivot=fore?add(chest,flex(sub(A,shoulder),body)):add(add(hip,pos.Root),flex(sub(A,hip),lean));
  const phase=(u+(near?0:.5)+(fore?0:.746))%1;
  const stance=fast?.458:.621;
  const swing=sat((phase-stance)/(1-stance));
  // 支撑期水平匀速，摆动期用 Hermite 曲线将脚尖带回，和地面速度连续。
  const travelZ=gaitDistance*(stance*.5-phase+ease(0,1,swing));
  const lift=sin(PI*swing)**2;
  const z=travel?travelZ:kid?(fore?(near?.04:.176+.346*reach):near?.105:.171):
   fore?(near?(high?.633:.595):-.334):(near?-.753:.219);
  const wave=fore&&!near?reach:0;
  const y=travel?lift*(kid?.113:fast?.202:.134):wave*1.041;
  const stamp=fore&&near?rise:0;
  const target=add(P,[0,y+.22*stamp,z-.19*stamp]);
  const l1=length(up),l2=length(low),l3=length(paw);
  // 肩胛沿躯干滑动，维持触地时的骨长。
  const shift=fore?[0,-(high?.042:0),z*(kid?.123:.183)]:[0,0,z*.112];
  const excess=max(0,length(sub(target,add(pivot,shift)))-l1-l2-l3+.022);
  const direction=unit(sub(target,pivot));
  const move=add(shift,scale(direction,min(.141,excess)));
  pos[bones[0]]=flex(move,fore?-body:-lean);
  for(let i=0;i<3;i++)pivot[i]+=move[i];
  const line=phi(sub(target,pivot));
  const flat=fore?.226:-.046;
  const angle=fore?line*.81+flat-.447*lift+.157*wave:lerp(.392,line,.836)+.22*lift+sit*.832;
  const aim=[paw[0],-l3*cos(angle),l3*sin(angle)];
  const wrist=sub(target,aim),basePt=sub(wrist,pivot),D=max(.001,length(basePt));
  const t=phi(basePt),alpha=acos(max(-1,min(1,(l1*l1+D*D-l2*l2)/(2*l1*D))));
  const k1=t+(fore?-alpha:alpha);
  const j1=[up[0],-l1*cos(k1),l1*sin(k1)];
  const j2=sub(basePt,j1),k2=phi(j2);
  const rot1=phi(up)-k1,rot2=phi(low)-k2,rot3=phi(paw)-angle;
  const final=-1.491*wave+.124*lift+.053*sin(tau*swing)+stamp*.396;
  turn(bones[0],rot1-(fore?body:lean));turn(bones[1],rot2-rot1);turn(bones[2],rot3-rot2);
  turn(bones[3],final-rot3,wave*-.156,-wave*1.023);
  pos[bones[2]]=sub(flex(j2,-rot2),low);
 }
 for(let i=0;i<7;i++){
  turn('Tail'+i,(i===0?-lean+sit*.22:0)+.036*sin(a-.55*i),.071*sin(a-.681*i)+.013*air,.03*cos(a-.535*i));
 }
 if(high){
  turn('Orbit',.023*air-body,.045*b,.016*c+rise*.038);
  for(let i=0;i<6;i++){
   const q=1+.051*sin(a*2+i)+.24*release+(.178*hold*(1+sin(a*3+i)))*(signature?1:0);
   size['Sigil'+i]=[q,q,q];
  }
 }
 turn('Wind',0,a,0);
 if(kid){
  const v=travel||nap?.001:1+.16*air+.23*release;
  size.Light=[v,v,v];pos.Light=[.017*b,(reach-.891)*1.037+.016*c,.032*air];
 }else size.Light=[1,1+.39*air+.19*sin(9*a)+release+rise*.86+slam*1.76,1+.27*b];
 return {rotation,pos,size}
}
export function animate(g,model,attribute){
 const pathKeys=['rotation','translation','scale'];
 const orig=model.nodes.map(n=>n.translation?.slice());
 const TRS=q=>g.bones.map(({name},i)=>[q.rotation[name]||[0,0,0,1],add(orig[i],q.pos[name]||[0,0,0]),q.size[name]||[1,1,1]]);
 const start=TRS(posture(g));
 for(const [i,row] of start.entries())row.forEach((v,j)=>model.nodes[i][pathKeys[j]]=v);
 if(!process.argv.includes('--animate'))return;
 model.animations=[];
 for(const [key,duration] of [['idle',4.6],['look',3.3],['walk',1.26],['run',.78],['signature',3.1],['cast',2.24],['rest',5.3]]){
  const n=Math.ceil(duration*28),times=Array.from({length:n+1},(_,i)=>duration*i/n);
  const keys=times.map((_,i)=>TRS(posture(g,i/n,key)));
  const input=attribute(new Float32Array(times),1,0,false,true);
  const channels=[],samplers=[];
  for(const [node,row] of start.entries())row.forEach((v,j)=>{
   const frames=keys.map(k=>k[node][j]);
   if(frames.every(a=>a.every((x,i)=>abs(x-v[i])<.000001)))return;
   if(j===0)for(let k=1;k<frames.length;k++){
    const dot=frames[k].reduce((sum,x,i)=>sum+x*frames[k-1][i],0);if(dot<0)frames[k]=scale(frames[k],-1);
   }
   const output=attribute(new Float32Array(frames.flat()),v.length);
   const sampler=samplers.push({input,output,interpolation:'LINEAR'})-1;
   channels.push({sampler,target:{node,path:pathKeys[j]}});
  });
  model.animations.push({name:key,channels,samplers});
 }
}
