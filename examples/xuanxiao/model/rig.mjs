const quat=([x,y,z])=>{
 const a=cos(x/2),b=sin(x/2),c=cos(y/2),d=sin(y/2),e=cos(z/2),f=sin(z/2);
 return [b*c*e+a*d*f,a*d*e-b*c*f,a*c*f-b*d*e,a*c*e+b*d*f]
};

import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
export function posture(g,u=0,mode='idle'){
 const {kid,high,k,H}=g;
 const a=tau*u,b=sin(a),c=cos(a),hold=ease(.03,.31,u)*ease(.973,.644,u);
 const soar=mode==='walk',dive=mode==='run',nap=mode==='rest'?hold:0,look=mode==='look'?hold:0,call=mode==='signature',cast=mode==='cast';
 const lift=call?ease(.028,.312,u)*ease(.67,.435,u):0,pulse=call?bell(u-.68,0,.079):0;
 const build=cast?ease(0,.248,u)*ease(.476,.252,u):0,lash=cast?ease(.24,.435,u)*ease(.86,.548,u):0;
 const flaps=soar?-.39*b:dive?-.47*b:call?.121*sin(2*a):.078*b;
 const rotation={},pos={},size={};
 function turn(name,x=0,y=0,z=0){rotation[name]=quat([x,y,z])}
 const speed=soar||dive;
 pos.Root=[0,(kid&&!speed?0:.044*b+(dive?.089:soar?.058:.014)*c+.154*lift-.091*pulse-.143*nap+.106*lash)*k,(kid?0:-.027*c+.187*lash-.031*build)*k];
 turn('Root',.021*b+(soar?.092:dive?.219:0)+.079*nap+.069*build-.054*lash,.026*sin(a+.121)+.037*lift,kid?0:.017*c-.021*look);
 for(let i=0;i<5;i++){
  const t=(5-i)/5;
  turn('S'+i,.012*sin(a-t*.737)+.032*nap+.021*build-.029*lift,.014*cos(a-1.653*t)-.066*look,.013*sin(a-t))
 }
 for(let i=6;i<22;i++){
  const t=(i-5)/16,q=a-5.317*t;
  const ang=(kid&&!speed?.139:1)*(.021+t*.031);
  turn('S'+i,ang*sin(q)+.004*nap,ang*cos(q+.051)+.009*lash,ang*.78*sin(q+.621)-.01*lift)
 }
 turn('Head',(kid?-.238:.524)+.022*sin(a-.53)+.183*nap+.074*build-.078*lift+.043*lash-(speed?.166:0),(kid?.279:.073)+.042*c-.321*look-.013*lash,kid?.041+.049*b:-.006+.026*sin(a+.67));
 turn('Jaw',(kid?0:.008+.011*b+.153*lift+.186*lash));
 turn('Crest',.079*b-.129*lash,.036*sin(a+.7),.051*c);
 const blink=nap||speed?nap:bell(u-.361,0,.017)+.601*bell(u-.849,0,.012);
 for(const d of sides){
  const turnWing=flaps+.158*lift-.208*pulse-.127*build+.096*lash-.361*nap;
  turn('Wing'+d,.058*b+.034*lash,d*(.027*c+(dive?.326:kid?.089:.007)+nap*.161),d*(turnWing*(kid?.69:.79)+(kid?-.019:.018)));
  turn('Wrist'+d,.018*c,d*(.08*sin(a-.51)+(dive?.33:0)+.126*nap),d*(.016+.044*sin(a-.73)-.12*nap+.068*lift));
  turn('Palm'+d,.061*sin(a-1.24),d*(.052*c+.061*build),d*.055*sin(a-1.106));
  for(let i=0;i<3;i++)turn('Fan'+d+'_'+i,.051*sin(a-1.465-i*.162),d*.018*c,d*(.036*sin(a-1.22-.146*i)+.049*(1-i)*lift));
  for(const name of ['Fore','Hind']){
   const fore=name==='Fore',h=fore?1:.73;
   const move=kid&&!speed&&!(fore&&d>0)?0:1;
   turn(name+(d<0?'L':'R')+'Upper',move*(.076*sin(a+d)+h*(build*.26-lash*.412+nap*.16)+(speed?.239:0)),d*.065*b*move,d*.084*lift*move);
   turn(name+(d<0?'L':'R')+'Wrist',move*(-.092*b-.143*lift+.168*build),d*.044*c*move,d*.07*lift);
   turn(name+(d<0?'L':'R')+'Paw',move*(.046*c+.172*lift-.145*lash),d*.091*b*move,move*.055*cos(a+d))
  }
  turn('Ear'+d,.051*b+.133*bell(u-.694-.032*d,0,.033),.101*c,d*.069*sin(2*a));
  turn('Silk'+d,.039*sin(a+.448*d)-.193*lash,.051*d*c,.078*sin(a+d));
  for(let i=0;i<5;i++)turn('Thread'+d+'_'+i,.015*sin(a*2-.727*i)+.017*lash,.016*cos(a-.68*i)+.033*d*build,d*(.039*sin(2*a-.707*i)+.033*lift));
  size['Eye'+d]=[1,max(.037,1-.963*blink),1];
  const eyeX=(kid?.011:.007)*(.58*sin(a+.32)+.37*cos(2*a-.4)-.52*look),eyeY=(kid?.004:.0021)*c;
  pos['Gaze'+d]=[eyeX*H,eyeY*H,-eyeX*d*.585*H];
  turn('Gaze'+d,-eyeY*9,eyeX*6,0);
  const pupil=1+.101*b-.244*lash-.126*lift;
  size['Pupil'+d]=[pupil,pupil,1];pos['Reflex'+d]=[-.28*eyeX,.001*sin(a),.0014]
 }
 for(const {name,axis,index,fore,open} of g.digits||[]){
  const grip=(.034+.048*sin(a-.379*index+.216)+(fore?.31:.181)*build+.263*nap-.112*lift+.356*pulse+(open?.274:.214)*lash+.131*Number(dive))*(.817+.159*sin(index*3.1));
  rotation[name]=[...scale(axis,sin(grip/2)),cos(grip/2)]
 }
 if(kid){pos.Bubble=[.035*b,.059*sin(2*a)+.074*lift,.061*c];const v=speed?.001:(1+.036*b)*(1-.999*ease(.091,.746,nap));size.Bubble=[v,v,v]}
 if(high){
  pos.Wheel=[-.041*look,.026*b-.038*nap,-.383*look-(dive?.689:soar?.109:0)-.061*lash];
  turn('Wheel',.19+.023*b,-.062+.017*c,-.013*c+lift*.121);
  for(let i=0;i<8;i++){
   const q=1+.022*cos(2*a-i*.785)+.028*lift+.135*bell(u-.26-i*.037,0,.042)*Number(call);
   size['Pearl'+i]=[q,q,q];
  }
 }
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
