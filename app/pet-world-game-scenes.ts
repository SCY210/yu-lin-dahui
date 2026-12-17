import {games,type GameId} from '../lib/domain/pet-world';

/** 灵兽世界六个小游戏的画面 (docs/PET_WORLD.md 第 6 节)：全用 canvas 现画，不带图片。
 * 每个场景是一个闭包：draw 每帧画一次（没开局时就是会动的背景），begin 开一局，down/move/up 是手指。
 * 玩法和计分跟第一版一样，只换了画面：一局完了只调一次 api.done(分数, 用时)。 */
export type Hud={score:number;left:number;total:number;note:string};
export type Sfx='good'|'bad'|'tick'|'win';
export type Api={hud:(h:Partial<Hud>)=>void;done:(score:number,ms:number)=>void;sfx:(k:Sfx)=>void;calm:boolean};
export type Scene={draw:(c:C2,w:number,h:number,now:number,dt:number)=>void;begin:(now:number)=>void;down?:(x:number,y:number,w:number,h:number,now:number)=>void;move?:(x:number,y:number,w:number,h:number,now:number)=>void;up?:()=>void};
type C2=CanvasRenderingContext2D;

export const roundMs=30000,reelMs=8000,biteMs=900;
const TAU=Math.PI*2;
/** 背景要每次画得一样：带种子的随机数 */
const rng=(seed:number)=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const poly=(c:C2,fill:string,...p:number[])=>{c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=fill;c.fill()};
const disc=(c:C2,fill:string,x:number,y:number,rx:number,ry=rx,rot=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.fillStyle=fill;c.fill()};
const grad=(c:C2,x0:number,y0:number,x1:number,y1:number,...stops:(number|string)[])=>{const g=c.createLinearGradient(x0,y0,x1,y1);for(let i=0;i<stops.length;i+=2)g.addColorStop(stops[i] as number,stops[i+1] as string);return g};
const glow=(c:C2,x:number,y:number,r:number,color:string)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)};
/** 圆角方框的路径（老手机没有 roundRect） */
const rr=(c:C2,x:number,y:number,w:number,h:number,r:number)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()};
/** 一排低多边形的山：左面亮、右面暗 */
const hills=(c:C2,w:number,base:number,amp:number,n:number,lit:string,dark:string,r:()=>number)=>{
 for(let i=0;i<n;i++){const x=(i+.5+(r()-.5)*.6)/n*w,hw=w/n*(.9+r()*.7),hh=amp*(.55+r()*.45),px=x+(r()-.5)*hw*.3;
  poly(c,lit,x-hw,base,px,base-hh,px+hw*.14,base);poly(c,dark,px,base-hh,x+hw,base,px+hw*.14,base)}
};
const pine=(c:C2,x:number,y:number,s:number,a:string,b:string)=>{poly(c,b,x-s*.5,y,x,y-s*1.1,x+s*.5,y);poly(c,a,x-s*.38,y-s*.6,x,y-s*1.7,x+s*.38,y-s*.6)};
/** 不变的背景先画到一张离屏画布上，之后每帧贴一下 */
const layer=(c:C2,w:number,h:number,paint:(c:C2,w:number,h:number)=>void)=>{
 const el=document.createElement('canvas');el.width=c.canvas.width;el.height=c.canvas.height;
 const k=el.getContext('2d');if(k){k.scale(el.width/w,el.height/h);paint(k,w,h)}
 return el;
};
const backdrop=(paint:(c:C2,w:number,h:number)=>void)=>{let bg:HTMLCanvasElement|null=null;
 return(c:C2,w:number,h:number)=>{if(!bg||bg.width!==c.canvas.width||bg.height!==c.canvas.height)bg=layer(c,w,h,paint);c.drawImage(bg,0,0,w,h)}};

/* ---------- 飞溅的小东西：水花、叶子、光点、飘起来的 +1 ---------- */
type Bit={x:number;y:number;vx:number;vy:number;g:number;t:number;life:number;r:number;color:string;text?:string;ring?:number};
const bits=()=>{const list:Bit[]=[];return{
 burst(x:number,y:number,n:number,colors:string[],speed=120,g=260,r=3,life=.7){
  for(let i=0;i<n&&list.length<180;i++){const a=Math.random()*TAU,v=speed*(.35+Math.random()*.65);
   list.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.4,g,t:0,life:life*(.6+Math.random()*.4),r:r*(.6+Math.random()*.8),color:colors[i%colors.length]})}},
 text(x:number,y:number,text:string,color:string){list.push({x,y,vx:0,vy:-46,g:0,t:0,life:.9,r:0,color,text})},
 /** 一圈往外扩的波纹；flat 是压扁多少（水面上的是扁的） */
 ring(x:number,y:number,color:string,grow=40,flat=.36,life=1.1){list.push({x,y,vx:grow,vy:0,g:0,t:0,life,r:6,color,ring:flat})},
 step(c:C2,dt:number){
  for(let i=list.length-1;i>=0;i--){const b=list[i];b.t+=dt;if(b.t>=b.life){list.splice(i,1);continue}
   const k=1-b.t/b.life;
   if(b.ring){const r=b.r+b.vx*b.t;c.globalAlpha=k*.8;c.strokeStyle=b.color;c.lineWidth=2;c.beginPath();c.ellipse(b.x,b.y,r,r*b.ring,0,0,TAU);c.stroke();continue}
   b.vy+=b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;c.globalAlpha=Math.min(1,k*1.6);
   if(b.text){c.font='800 22px system-ui,sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='rgba(20,30,28,.75)';c.strokeText(b.text,b.x,b.y);c.fillStyle=b.color;c.fillText(b.text,b.x,b.y)}
   else{c.fillStyle=b.color;c.beginPath();c.arc(b.x,b.y,b.r*(.5+k*.5),0,TAU);c.fill()}
  }
  c.globalAlpha=1;
 }}};
/** 点错了晃一下 */
const shaker=(api:Api)=>{let until=0;return{hit(now:number,ms=220){until=now+ms},apply(c:C2,now:number){if(now<until&&!api.calm)c.translate((Math.random()-.5)*8,(Math.random()-.5)*6)}}};

/* ====================== 灵泉垂钓 ====================== */
const fishShape=(c:C2,x:number,y:number,len:number,ang:number,body:string,fin:string,eye=true)=>{
 c.save();c.translate(x,y);c.rotate(ang);
 poly(c,fin,-len*.42,0,-len*.72,-len*.2,-len*.62,0,-len*.72,len*.2);poly(c,fin,-len*.05,-len*.16,len*.12,-len*.3,len*.2,-len*.14);
 disc(c,body,0,0,len*.48,len*.19);
 if(eye){disc(c,'#fff',len*.28,-len*.04,len*.05);disc(c,'#1c2422',len*.3,-len*.04,len*.025)}
 c.restore();
};
/** 玉做的拉力条：竖着的，绿玉是要停住的地方，小鱼按住往上、松开往下 */
const gauge=(c:C2,x:number,y:number,gw:number,gh:number,fish:number,zone:number,inside:boolean,held:number,now:number)=>{
 rr(c,x-7,y-12,gw+14,gh+24,13);c.fillStyle='#4a3222';c.fill();c.strokeStyle='#d9a63c';c.lineWidth=2;c.stroke();
 disc(c,'#d9a63c',x+gw/2,y-12,5);disc(c,'#d9a63c',x+gw/2,y+gh+12,5);
 rr(c,x,y,gw,gh,8);c.fillStyle=grad(c,0,y,0,y+gh,0,'#0c2e30',1,'#16504a');c.fill();
 c.strokeStyle='rgba(255,255,255,.12)';c.lineWidth=1;for(let i=1;i<8;i++){c.beginPath();c.moveTo(x+4,y+gh*i/8);c.lineTo(x+gw-4,y+gh*i/8);c.stroke()}
 const zh=gh*.26,zy=y+gh-(zone+.26)*gh;
 if(inside){c.globalAlpha=.5+.3*Math.sin(now/90);rr(c,x-2,zy-2,gw+4,zh+4,9);c.strokeStyle='#d8fff0';c.lineWidth=3;c.stroke();c.globalAlpha=1}
 rr(c,x+2,zy,gw-4,zh,7);c.fillStyle=grad(c,x,0,x+gw,0,0,inside?'#d2ffec':'#9aeccc',.5,inside?'#74e8bc':'#4fc49c',1,inside?'#4fd0a0':'#2f9a7a');c.fill();
 rr(c,x+5,zy+3,gw*.22,zh-6,4);c.fillStyle='rgba(255,255,255,.45)';c.fill();
 fishShape(c,x+gw/2,y+gh-fish*gh,gw*.86,-Math.PI/2+Math.sin(now/110)*.18,inside?'#ffffff':'#ffd27a',inside?'#bff4dc':'#f0a53a');
 // 左边一道细的：稳住了多久
 rr(c,x-22,y,7,gh,3.5);c.fillStyle='rgba(12,30,30,.6)';c.fill();
 const fh=gh*Math.min(1,held);if(fh>4){rr(c,x-22,y+gh-fh,7,fh,3.5);c.fillStyle='#7ff0c4';c.fill()}
};
function fishScene(api:Api):Scene{
 const fx=bits();
 const s={phase:'idle' as 'idle'|'wait'|'bite'|'lost'|'reel'|'land'|'done',start:0,biteAt:0,lostAt:0,react:0,hold:false,fish:.3,zone:.4,dir:1,inZone:0,reelStart:0,landAt:0,score:0,ripple:0,sec:-1,pct:-1};
 const bg=backdrop((c,w,h)=>{
  const r=rng(7),y0=h*.36;
  c.fillStyle=grad(c,0,0,0,y0,0,'#bfe3ea',1,'#f6edd2');c.fillRect(0,0,w,y0);
  glow(c,w*.74,h*.14,h*.34,'rgba(255,246,206,.95)');
  hills(c,w,y0,h*.26,5,'#a9cbbd','#8fb7aa',r);hills(c,w,y0,h*.14,8,'#86b58c','#6c9f7a',r);
  for(let i=0;i<40;i++)pine(c,r()*w,y0+2,h*(.035+r()*.03),i%2?'#4f8262':'#3f6f52','#35604a');
  c.fillStyle=grad(c,0,y0,0,h,0,'#b8e8dc',.35,'#5fbac2',1,'#2c8098');c.fillRect(0,y0,w,h-y0);
  c.fillStyle=grad(c,0,y0,0,y0+h*.09,0,'rgba(53,96,74,.45)',1,'rgba(53,96,74,0)');c.fillRect(0,y0,w,h*.09);
  for(let i=0;i<30;i++){const y=y0+h*(.03+r()*.6),l=(10+r()*30)*(y/h);c.fillStyle=`rgba(255,255,255,${(.1+r()*.16).toFixed(2)})`;c.fillRect(r()*w,y,l,1.5)}
  // 荷叶和荷花
  for(const [px,py,ps,lotus] of [[.17,.5,1,1],[.25,.57,.7,0],[.85,.5,1.1,1],[.75,.45,.6,0],[.9,.72,1.3,0],[.43,.43,.5,0],[.66,.84,1.2,1]]){
   const x=w*px,y=h*py,rx=h*.075*ps;c.beginPath();c.moveTo(x,y);c.ellipse(x,y,rx,rx*.42,0,.35,TAU-.15);c.closePath();c.fillStyle='#5fae6a';c.fill();
   c.beginPath();c.moveTo(x,y);c.ellipse(x,y-1.5,rx*.8,rx*.3,0,.6,TAU-.4);c.closePath();c.fillStyle='#7cc47c';c.fill();
   if(lotus)for(const a of[-.5,0,.5])poly(c,a?'#f6a8c6':'#ffd0e0',x-rx*.3+a*rx*.3,y-rx*.1,x-rx*.3+a*rx*.9,y-rx*.75,x-rx*.3+a*rx*.3+rx*.16,y-rx*.1)}
  // 左下角的木栈台
  poly(c,'#8a6640',0,h*.8,w*.2,h*.765,w*.255,h,0,h);poly(c,'#a9824f',0,h*.78,w*.2,h*.745,w*.2,h*.77,0,h*.805);
  c.strokeStyle='rgba(60,40,24,.35)';c.lineWidth=1.5;for(let i=1;i<5;i++){c.beginPath();c.moveTo(w*.045*i,h*(.805-.008*i));c.lineTo(w*.055*i,h);c.stroke()}
  poly(c,'#6e4a2e',w*.185,h*.72,w*.205,h*.72,w*.21,h*.82,w*.18,h*.82);
  // 岸边的芦苇
  for(let i=0;i<22;i++){const right=i%2,x=right?w*(.93+r()*.07):w*(.0+r()*.05)+(i%4===1?w*.26:0),len=h*(.14+r()*.16),lean=(r()-.5)*14,by=h*(right?1:.99);
   c.strokeStyle=i%3?'#6f9a58':'#8ab06a';c.lineWidth=2;c.beginPath();c.moveTo(x,by);c.quadraticCurveTo(x+lean*.3,by-len*.6,x+lean,by-len);c.stroke();
   if(i%3===0)disc(c,'#7a5236',x+lean,by-len,2.6,7,lean*.02)}
 });
 const cast=(now:number,note='等浮漂下沉…')=>{s.phase='wait';s.biteAt=now+1500+Math.random()*2500;api.hud({note,left:-1})};
 return{
  begin(now){Object.assign(s,{start:now,react:0,hold:false,inZone:0,score:0,sec:-1,pct:-1});api.hud({score:0});cast(now)},
  down(_x,_y,_w,_h,now){
   if(s.phase==='wait')cast(now,'太早了，浮漂还没动。重新抛竿…');
   else if(s.phase==='bite'){
    s.react=Math.round(20*Math.max(0,1-(now-s.biteAt)/biteMs));
    Object.assign(s,{phase:'reel',reelStart:now,fish:.3,zone:.4,inZone:0,hold:true,dir:1});api.sfx('good');
    api.hud({note:'按住往上，松开往下，让小鱼留在绿玉里。',left:reelMs,total:reelMs});
   }else if(s.phase==='reel')s.hold=true;
  },
  up(){s.hold=false},
  draw(c,w,h,now,dt){
   const bx0=w*.56,by0=h*.62,reel=s.phase==='reel',taut=reel||s.phase==='bite';
   // 这一帧的玩法
   if(s.phase==='wait'&&now>=s.biteAt){s.phase='bite';s.biteAt=now;api.hud({note:'咬钩了！快点！'});api.sfx('tick');fx.burst(bx0,by0,14,['#ffffff','#d8f6ff'],150,420,2.6);fx.ring(bx0,by0+4,'#ffffff',90,.36,.7)}
   else if(s.phase==='bite'&&now-s.biteAt>biteMs){s.phase='lost';s.lostAt=now;api.hud({note:'慢了一步，鱼跑了。再抛一竿…'});api.sfx('bad')}
   else if(s.phase==='lost'&&now-s.lostAt>1300)cast(now);
   else if(reel){
    const t=now-s.reelStart;
    // 绿玉自己上下漂；小鱼按住往上、松开往下
    s.zone+=s.dir*dt*(.16+.1*Math.sin(now/700));if(s.zone>.74){s.zone=.74;s.dir=-1}if(s.zone<0){s.zone=0;s.dir=1}
    if(Math.random()<dt*.5)s.dir=-s.dir;
    s.fish=Math.max(0,Math.min(1,s.fish+(s.hold?.55:-.45)*dt));
    if(s.fish>=s.zone&&s.fish<=s.zone+.26)s.inZone+=dt*1000;
    const sec=Math.ceil((reelMs-t)/1000),pct=Math.round(Math.min(1,s.inZone/reelMs)*100);
    if(sec!==s.sec||pct!==s.pct){s.sec=sec;s.pct=pct;api.hud({left:Math.max(0,reelMs-t),score:pct})}
    if(Math.random()<dt*7)fx.burst(bx0+(Math.random()-.5)*30,by0,2,['#ffffff','#d8f6ff'],90,380,2.2,.5);
    if(t>=reelMs){
     s.score=Math.max(0,Math.min(100,Math.round(s.react+80*Math.min(1,s.inZone/reelMs))));s.phase='land';s.landAt=now;
     const got=s.score>=games.fish.tiers[0];api.hud({left:-1,note:got?'上钩了！':'差一点，鱼挣脱了。'});api.sfx(got?'win':'bad');
     fx.burst(bx0,by0,26,['#ffffff','#d8f6ff','#9fe6f0'],220,520,3,.9);fx.ring(bx0,by0+4,'#ffffff',120,.36,.9);
    }
   }else if(s.phase==='land'&&now-s.landAt>1100){s.phase='done';api.done(s.score,now-s.start)}

   bg(c,w,h);
   // 水面的闪光
   for(let i=0;i<12;i++){const a=Math.sin(now/620+i*1.7);if(a<=0)continue;const x=(i*.083+.04+.02*Math.sin(i*5))*w,y=h*(.42+(i*37%50)/100);c.globalAlpha=a*.7;poly(c,'#ffffff',x-7,y,x,y-1.6,x+7,y,x,y+1.6)}
   c.globalAlpha=1;
   const landing=s.phase==='land',got=s.score>=games.fish.tiers[0],lp=landing?Math.min(1,(now-s.landAt)/1100):0;
   const dip=s.phase==='bite'?9+Math.sin(now/40)*3:reel?5+Math.sin(now/90)*4:Math.sin(now/520)*3;
   const bx=bx0+(reel?Math.sin(now/230)*w*.025:0),by=by0+dip;
   // 水下的鱼影
   if(!landing||!got){
    c.globalAlpha=.34;
    if(taut){fishShape(c,bx+Math.sin(now/150)*16,by+h*.07,h*.2,Math.sin(now/120)*.6,'#123a48','#123a48',false)}
    else if(s.phase==='lost'||landing){const p=Math.min(1,(now-(landing?s.landAt:s.lostAt))/900);c.globalAlpha=.34*(1-p);fishShape(c,bx+p*w*.3,by+h*.08+p*h*.1,h*.2,.3,'#123a48','#123a48',false)}
    else{const a=now/1500;fishShape(c,bx+Math.cos(a)*w*.13,by+h*.09+Math.sin(a)*h*.07,h*.18,a+Math.PI/2+Math.sin(now/200)*.15,'#123a48','#123a48',false)}
    c.globalAlpha=1;
   }
   if(s.phase!=='lost'&&now-s.ripple>(taut?320:1500)){s.ripple=now;fx.ring(bx,by0+5,'rgba(255,255,255,.9)',taut?70:34)}
   // 鱼竿、鱼线、浮漂
   const bend=taut?1:landing?1-lp:0,tipX=w*(.34+.03*bend),tipY=h*(.17+.07*bend);
   c.lineCap='round';c.strokeStyle='#5a3c26';c.lineWidth=5;c.beginPath();c.moveTo(w*.06,h*.93);c.quadraticCurveTo(w*.2,h*.5,w*.27,h*.3);c.stroke();
   c.strokeStyle='#7a5236';c.lineWidth=2.6;c.beginPath();c.moveTo(w*.27,h*.3);c.quadraticCurveTo(w*.3,h*(.21+.02*bend),tipX,tipY);c.stroke();
   const fishX=bx+(w*.3-bx)*lp,fishY=by-Math.sin(lp*Math.PI)*h*.46+lp*h*.12,endX=landing&&got?fishX:bx,endY=landing&&got?fishY:by-12;
   c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=1.3;c.beginPath();c.moveTo(tipX,tipY);c.quadraticCurveTo((tipX+endX)/2,(tipY+endY)/2+(taut||landing?0:h*.1),endX,endY);c.stroke();
   if(!(landing&&got)&&s.phase!=='lost'){
    c.strokeStyle='#2a2620';c.lineWidth=1.6;c.beginPath();c.moveTo(bx,by-12);c.lineTo(bx,by-24);c.stroke();
    c.beginPath();c.ellipse(bx,by,8,10,0,Math.PI,TAU);c.fillStyle='#e2553a';c.fill();c.beginPath();c.ellipse(bx,by,8,10,0,0,Math.PI);c.fillStyle='#ffffff';c.fill();
    c.fillStyle='rgba(95,186,194,.75)';c.fillRect(bx-10,by+4,20,8);
   }
   if(s.phase==='bite'){const k=1+.15*Math.sin(now/60);disc(c,'#ffd95a',bx,by-48,15*k);c.font='900 22px system-ui,sans-serif';c.textAlign='center';c.fillStyle='#5a2a00';c.fillText('!',bx,by-40)}
   if(landing&&got)fishShape(c,fishX,fishY,h*.2,-1.2+lp*3.4,'#ffd27a','#f08a4a');
   fx.step(c,dt);
   if(reel||landing){const gh=h*.6;gauge(c,w-64,h*.2,36,gh,s.fish,s.zone,reel&&s.fish>=s.zone&&s.fish<=s.zone+.26,s.inZone/reelMs,now)}
  },
 };
}

/* ====================== 竹林采药 ====================== */
type Bush={kind:'herb'|'poison';born:number;until:number}|null;
const herbPlant=(c:C2,x:number,y:number,s:number,now:number)=>{
 glow(c,x,y-16*s,44*s,'rgba(214,255,170,.75)');
 c.strokeStyle='#2f8f4c';c.lineWidth=3*s;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x,y-24*s);c.stroke();
 [-1.15,-.5,.5,1.15].forEach((a,i)=>{c.save();c.translate(x,y-4*s);c.rotate(a+Math.sin(now/300+i)*.05);disc(c,i%2?'#7fe08a':'#3fbf6a',0,-14*s,5.5*s,14*s);c.restore()});
 disc(c,'#fff6c8',x,y-29*s,7*s);disc(c,'#ffc94a',x,y-29*s,3.2*s);
 for(let i=0;i<3;i++){const p=(now/900+i/3)%1;c.globalAlpha=1-p;disc(c,'#fffbe0',x+Math.sin(i*2.4+now/400)*14*s,y-20*s-p*30*s,1.8*s)}c.globalAlpha=1;
};
const poisonPlant=(c:C2,x:number,y:number,s:number,now:number)=>{
 glow(c,x,y-14*s,42*s,'rgba(190,120,255,.6)');
 for(const a of[-1,-.35,.35,1])poly(c,'#4a2a66',x+a*6*s,y,x+a*20*s,y-13*s,x+a*10*s+3*s,y);
 rr(c,x-4.5*s,y-20*s,9*s,20*s,3*s);c.fillStyle='#eadcf4';c.fill();
 c.beginPath();c.ellipse(x,y-19*s,19*s,15*s,0,Math.PI,TAU);c.closePath();c.fillStyle='#8a3fc0';c.fill();
 disc(c,'#6a2c9a',x,y-19*s,19*s,3.5*s);
 for(const [dx,dy,r] of [[-9,-25,3.4],[2,-29,2.8],[10,-23,2.4],[-2,-22,1.8]])disc(c,'#f3d6ff',x+dx*s,y+dy*s,r*s);
 for(let i=0;i<3;i++){const p=(now/1100+i/3)%1;c.globalAlpha=.55*(1-p);disc(c,'#b98aff',x+Math.sin(i*2+now/500)*10*s,y-34*s-p*26*s,(3+p*5)*s)}c.globalAlpha=1;
};
/** 十二个草丛：三排，近大远小 */
const herbSpot=(i:number,w:number,h:number)=>{const row=Math.floor(i/4),col=i%4,span=w*(.5+.1*row);return{x:w/2+(col-1.5)*span/3.4+(row===1?span*.045:0),y:h*(.43+.175*row),s:(1.05+.24*row)*Math.min(1.25,Math.max(.8,h/330))}};
function herbScene(api:Api):Scene{
 const fx=bits(),shake=shaker(api);
 const s={on:false,start:0,next:0,score:0,sec:-1,flash:0,bushes:Array.from({length:12},()=>null) as Bush[]};
 const bg=backdrop((c,w,h)=>{
  const r=rng(11);
  c.fillStyle=grad(c,0,0,0,h,0,'#d6ecc4',.4,'#a9d39a',1,'#7cae6c');c.fillRect(0,0,w,h);
  // 远处的竹影
  for(let i=0;i<34;i++){const x=r()*w,bw=2+r()*3,lean=(r()-.5)*18;c.strokeStyle=`rgba(120,170,110,${(.35+r()*.3).toFixed(2)})`;c.lineWidth=bw;c.beginPath();c.moveTo(x,h*.52);c.lineTo(x+lean,-6);c.stroke()}
  // 光柱
  for(const [x,sw] of [[.22,.1],[.5,.14],[.76,.08]])poly(c,'rgba(255,250,210,.2)',w*x,0,w*(x+sw),0,w*(x+sw-.1),h*.8,w*(x-.16),h*.8);
  // 空地
  disc(c,'#b9dc9c',w/2,h*.66,w*.46,h*.32);disc(c,'#c9e6a8',w/2,h*.64,w*.36,h*.22);
  // 中间一排和两边的粗竹子：一节一节的，顶上有叶
  const stalk=(x:number,bw:number,top:number,col:string,dark:string,lean:number)=>{
   c.strokeStyle=col;c.lineWidth=bw;c.lineCap='butt';c.beginPath();c.moveTo(x,h+4);c.lineTo(x+lean,top);c.stroke();
   c.strokeStyle='rgba(255,255,255,.22)';c.lineWidth=bw*.25;c.beginPath();c.moveTo(x-bw*.22,h+4);c.lineTo(x+lean-bw*.22,top);c.stroke();
   c.strokeStyle=dark;c.lineWidth=2;for(let y=h-10-r()*20;y>top;y-=30+bw*1.6){const k=(h-y)/(h-top),nx=x+lean*k;c.beginPath();c.moveTo(nx-bw/2,y);c.lineTo(nx+bw/2,y);c.stroke();
    if(r()<.4){const d=r()<.5?-1:1;for(let j=0;j<3;j++)poly(c,j%2?'#6fb060':'#4f9550',nx,y,nx+d*(14+j*9),y-10-j*5,nx+d*(26+j*9),y-2-j*7)}}
  };
  for(let i=0;i<12;i++){const side=i%2?1:-1,x=w/2+side*w*(.3+r()*.2);stalk(x,7+r()*5,-10,i%3?'#6fa862':'#86b86c','#4a8a4c',(r()-.5)*16)}
  for(const [x,bw] of [[.03,20],[.1,14],[.95,22],[.885,13]])stalk(w*x,bw,-10,'#3f7a48','#2c5c36',(r()-.5)*10);
  // 草丛的土堆
  for(let i=0;i<12;i++){const p=herbSpot(i,w,h);disc(c,'#6f8f4c',p.x,p.y+3*p.s,30*p.s,10*p.s);disc(c,'#7a5a3a',p.x,p.y+1*p.s,20*p.s,6.5*p.s);
   for(let j=0;j<7;j++){const gx=p.x+(j-3)*6.5*p.s;poly(c,j%2?'#5a9a4c':'#4a8a44',gx-3*p.s,p.y+4*p.s,gx+(j-3)*1.2*p.s,p.y-(8+r()*8)*p.s,gx+3*p.s,p.y+4*p.s)}}
  // 地上的小石头和落叶
  for(let i=0;i<16;i++){const x=r()*w,y=h*(.5+r()*.5);if(r()<.5)disc(c,'#a8a89a',x,y,5+r()*5,3+r()*2);else poly(c,'#d8c46a',x,y,x+8,y-3,x+12,y+2)}
 });
 return{
  begin(now){Object.assign(s,{on:true,start:now,next:now+400,score:0,sec:-1});s.bushes.fill(null);api.hud({score:0,left:roundMs,total:roundMs,note:'绿的药草 +1，紫蘑菇是毒草 −2'})},
  down(x,y,w,h,now){
   if(!s.on)return;
   let best=-1,far=1e9;for(let i=0;i<12;i++){const p=herbSpot(i,w,h),d=Math.hypot(x-p.x,y-(p.y-14*p.s));if(d<far&&d<52*p.s){far=d;best=i}}
   if(best<0)return;
   const b=s.bushes[best],p=herbSpot(best,w,h);
   if(!b){fx.burst(p.x,p.y,4,['#b9a27a','#8a7a5a'],60,200,2,.4);return}
   s.bushes[best]=null;s.score=Math.max(0,s.score+(b.kind==='herb'?1:-2));api.hud({score:s.score});
   if(b.kind==='herb'){fx.burst(p.x,p.y-16*p.s,12,['#7fe08a','#3fbf6a','#fff6c8'],150,300,3.2);fx.text(p.x,p.y-40*p.s,'+1','#d8ffb0');api.sfx('good')}
   else{fx.burst(p.x,p.y-16*p.s,16,['#b98aff','#8a3fc0','#4a2a66'],170,120,4,.8);fx.text(p.x,p.y-40*p.s,'−2','#ff9a9a');shake.hit(now);s.flash=now;api.sfx('bad')}
  },
  draw(c,w,h,now,dt){
   if(s.on){
    const remain=roundMs-(now-s.start);
    if(remain<=0){s.on=false;s.bushes.fill(null);api.hud({left:0});api.sfx('win');api.done(Math.max(0,s.score),now-s.start)}
    else{
     const sec=Math.ceil(remain/1000);if(sec!==s.sec){s.sec=sec;api.hud({left:remain})}
     for(let i=0;i<12;i++)if(s.bushes[i]&&s.bushes[i]!.until<=now)s.bushes[i]=null;
     if(now>=s.next){s.next=now+500+Math.random()*220;const idle=s.bushes.map((b,i)=>b?-1:i).filter(i=>i>=0);
      if(idle.length)s.bushes[idle[Math.floor(Math.random()*idle.length)]]={kind:Math.random()<.22?'poison':'herb',born:now,until:now+1050}}
    }
   }
   c.save();shake.apply(c,now);bg(c,w,h);
   for(let i=0;i<12;i++){
    const p=herbSpot(i,w,h),b=s.bushes[i];
    // 没开局的时候草丛里偶尔冒一下，当背景
    const idle=!s.on&&Math.sin(now/900+i*2.1)>.86;
    if(!b&&!idle)continue;
    const age=b?now-b.born:200,left=b?b.until-now:400,k=Math.min(1,age/150),grow=(1+.5*Math.sin(k*Math.PI))*k*Math.min(1,left/170);
    c.save();c.translate(p.x,p.y);c.scale(grow,grow);(b?.kind==='poison'?poisonPlant:herbPlant)(c,0,0,p.s,now+i*100);c.restore();
   }
   fx.step(c,dt);c.restore();
   if(now-s.flash<260&&!api.calm){c.fillStyle=`rgba(150,60,200,${(.28*(1-(now-s.flash)/260)).toFixed(3)})`;c.fillRect(0,0,w,h)}
  },
 };
}

/* ====================== 捕灵蝶 ====================== */
type Fly={x:number;y:number;vx:number;vy:number;rare:boolean;phase:number};
const butterfly=(c:C2,x:number,y:number,s:number,flap:number,dir:number,rare:boolean)=>{
 if(rare)glow(c,x,y,30*s,'rgba(255,230,150,.7)');
 c.save();c.translate(x,y);c.rotate(dir*.22);c.scale(s,s);c.lineWidth=.9;c.strokeStyle=rare?'rgba(120,60,140,.55)':'rgba(70,100,140,.6)';
 for(const side of[-1,1]){c.save();c.scale(side*(.22+.78*flap),1);
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(4,-15,18,-14,14,-2);c.bezierCurveTo(12,1,4,2,0,0);c.fillStyle=rare?(side<0?'#ff8fc8':'#7ac8ff'):'#ffffff';c.fill();c.stroke();
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(5,2,13,6,9,12);c.bezierCurveTo(4,13,1,6,0,1);c.fillStyle=rare?(side<0?'#ffd95a':'#b98aff'):'#dcefff';c.fill();c.stroke();
  if(rare)disc(c,'#ffffff',9,-7,2);
  c.restore()}
 disc(c,'#3a3030',0,1,1.5,6.5);c.restore();
};
function bugScene(api:Api):Scene{
 const fx=bits();
 const s={on:false,start:0,next:0,score:0,sec:-1,list:[] as Fly[],trail:[] as {x:number;y:number;t:number}[],idle:[] as Fly[]};
 for(let i=0;i<5;i++)s.idle.push({x:Math.random(),y:.2+Math.random()*.6,vx:(i%2?1:-1)*(.05+Math.random()*.05),vy:0,rare:i===0,phase:i*1.3});
 const flowers=['#ff9ac0','#ffd95a','#ffffff','#c9a0ff','#ff8a7a'];
 const bg=backdrop((c,w,h)=>{
  const r=rng(23),y0=h*.42;
  c.fillStyle=grad(c,0,0,0,y0,0,'#bfe6f2',1,'#fbeccb');c.fillRect(0,0,w,y0);
  glow(c,w*.2,h*.16,h*.36,'rgba(255,244,200,.95)');
  for(const [x,y,sw] of [[.5,.12,.16],[.82,.2,.12],[.34,.24,.09]]){disc(c,'rgba(255,255,255,.8)',w*x,h*y,w*sw*.5,h*.035);disc(c,'rgba(255,255,255,.8)',w*(x+sw*.2),h*(y-.03),w*sw*.3,h*.035)}
  hills(c,w,y0,h*.2,6,'#b9cfc8','#a2bdb8',r);hills(c,w,y0,h*.11,9,'#a8d08c','#8fbe7c',r);
  c.fillStyle=grad(c,0,y0,0,h,0,'#c4e29a',.45,'#96c878',1,'#6fae62');c.fillRect(0,y0,w,h-y0);
  // 远处几棵开花的树
  for(let i=0;i<7;i++){const x=w*(.06+i*.15+r()*.05),y=y0+h*(.02+r()*.05),sz=h*(.07+r()*.03);c.fillStyle='#7a5a44';c.fillRect(x-sz*.07,y-sz*.6,sz*.14,sz*.7);
   disc(c,i%2?'#f79ac0':'#ffaccb',x+sz*.25,y-sz*.85,sz*.5);disc(c,i%2?'#ffb8d4':'#ffc8dc',x-sz*.2,y-sz*.95,sz*.55);disc(c,'#ffe0ea',x-sz*.05,y-sz*1.25,sz*.36)}
  // 一条一条的花
  for(let i=0;i<5;i++){const y=y0+h*(.08+i*.11),col=flowers[i%flowers.length];c.globalAlpha=.16;c.fillStyle=col;c.beginPath();c.moveTo(0,y);for(let x=0;x<=w;x+=w/12)c.lineTo(x,y+Math.sin(x/w*7+i*2)*h*.02);c.lineTo(w,y+h*.045);c.lineTo(0,y+h*.045);c.fill()}
  c.globalAlpha=1;
  for(let i=0;i<420;i++){const k=r()*r(),y=y0+h*.03+(1-k)*(h-y0)*.98,x=r()*w,sz=1.4+(y-y0)/(h-y0)*5.5,col=flowers[Math.floor(r()*flowers.length)];
   if(sz>4){c.strokeStyle='#4f9550';c.lineWidth=1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+sz*2.2);c.stroke();for(let p=0;p<5;p++)disc(c,col,x+Math.cos(p*1.257)*sz*.6,y+Math.sin(p*1.257)*sz*.6,sz*.42);disc(c,'#ffe27a',x,y,sz*.34)}
   else disc(c,col,x,y,sz*.7)}
 });
 const catchAt=(x:number,y:number,w:number,h:number)=>{
  const fx0=x/w,fy0=y/h,ratio=w/h,caught=s.list.filter(f=>Math.hypot(f.x-fx0,(f.y-fy0)/ratio)<.075);
  if(!caught.length)return;
  s.list=s.list.filter(f=>!caught.includes(f));s.score+=caught.reduce((n,f)=>n+(f.rare?3:1),0);api.hud({score:s.score});api.sfx('good');
  for(const f of caught){fx.burst(f.x*w,f.y*h,f.rare?18:9,f.rare?['#ffd95a','#ff8fc8','#7ac8ff','#ffffff']:['#ffffff','#dcefff','#fff6c8'],140,60,3,.7);fx.text(f.x*w,f.y*h-16,f.rare?'+3':'+1',f.rare?'#ffe27a':'#ffffff');fx.ring(f.x*w,f.y*h,f.rare?'#ffe27a':'#ffffff',70,1,.5)}
 };
 const sweep=(x:number,y:number,w:number,h:number,now:number)=>{if(!s.on)return;s.trail.push({x,y,t:now});if(s.trail.length>14)s.trail.shift();catchAt(x,y,w,h)};
 return{
  begin(now){Object.assign(s,{on:true,start:now,next:now+300,score:0,sec:-1,list:[],trail:[]});api.hud({score:0,left:roundMs,total:roundMs,note:'手指划过去兜住：白蝶 +1，彩蝶 +3'})},
  down:sweep,move:sweep,
  draw(c,w,h,now,dt){
   if(s.on){
    const remain=roundMs-(now-s.start);
    if(remain<=0){s.on=false;s.list=[];api.hud({left:0});api.sfx('win');api.done(s.score,now-s.start)}
    else{
     const sec=Math.ceil(remain/1000);if(sec!==s.sec){s.sec=sec;api.hud({left:remain})}
     for(const f of s.list){f.x+=f.vx*dt;f.y+=(f.vy+Math.sin(now/260+f.phase)*.1)*dt}
     s.list=s.list.filter(f=>f.x>-.1&&f.x<1.1);
     if(now>=s.next){s.next=now+440+Math.random()*180;const fromLeft=Math.random()<.5,speed=.22+Math.random()*.2;
      s.list.push({x:fromLeft?-.05:1.05,y:.16+Math.random()*.72,vx:fromLeft?speed:-speed,vy:(Math.random()-.5)*.08,rare:Math.random()<.12,phase:Math.random()*6})}
    }
   }else for(const f of s.idle){f.x+=f.vx*dt;if(f.x>1.08)f.x=-.08;if(f.x<-.08)f.x=1.08}
   bg(c,w,h);
   // 最前面几朵大花，跟着风晃
   for(let i=0;i<8;i++){const x=w*(.04+i*.135),sway=Math.sin(now/700+i*1.9)*6,top=h*(.86+.05*Math.sin(i*3.1)),col=flowers[i%flowers.length],sz=h*.034;
    c.strokeStyle='#3f8a48';c.lineWidth=3;c.beginPath();c.moveTo(x,h+4);c.quadraticCurveTo(x,h*.95,x+sway,top);c.stroke();
    for(let p=0;p<5;p++)disc(c,col,x+sway+Math.cos(p*1.257+i)*sz*.8,top+Math.sin(p*1.257+i)*sz*.8,sz*.6);disc(c,'#ffe27a',x+sway,top,sz*.45)}
   const sz=Math.max(1.3,Math.min(2,h/230));
   for(const f of s.on?s.list:s.idle){const fy=s.on?f.y:f.y+Math.sin(now/600+f.phase)*.05;
    if(f.rare&&s.on&&Math.random()<dt*14)fx.burst(f.x*w,fy*h,1,['#ffe27a','#ff9ad0','#9ad8ff'],20,-20,2,.6);
    butterfly(c,f.x*w,fy*h,sz*(f.rare?1.2:1),Math.abs(Math.sin(now/70+f.phase)),Math.sign(f.vx),f.rare)}
   // 网兜划过的痕迹和网兜
   s.trail=s.trail.filter(p=>now-p.t<280);
   if(s.trail.length>1){c.lineCap='round';for(let i=1;i<s.trail.length;i++){const a=s.trail[i-1],b=s.trail[i],k=1-(now-b.t)/280;c.strokeStyle=`rgba(255,250,220,${(k*.7).toFixed(2)})`;c.lineWidth=3+k*12;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke()}}
   const tip=s.trail[s.trail.length-1];
   if(tip){const r=w*.075*.82;c.globalAlpha=Math.max(0,1-(now-tip.t)/280);
    c.strokeStyle='#8a6a3a';c.lineWidth=5;c.beginPath();c.moveTo(tip.x+r*.7,tip.y+r*.7);c.lineTo(tip.x+r*1.9,tip.y+r*1.9);c.stroke();
    disc(c,'rgba(255,255,255,.18)',tip.x,tip.y,r);c.save();c.beginPath();c.arc(tip.x,tip.y,r,0,TAU);c.clip();c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=1;
    for(let k=-r*2;k<r*2;k+=9){c.beginPath();c.moveTo(tip.x+k,tip.y-r);c.lineTo(tip.x+k+r,tip.y+r);c.moveTo(tip.x+k+r,tip.y-r);c.lineTo(tip.x+k,tip.y+r);c.stroke()}
    c.restore();c.strokeStyle='#f4e6b8';c.lineWidth=3.5;c.beginPath();c.arc(tip.x,tip.y,r,0,TAU);c.stroke();c.globalAlpha=1}
   fx.step(c,dt);
  },
 };
}

/* ====================== 古洞挖宝：格子是按钮（app/pet-world-games.tsx），这里只画洞 ====================== */
function digScene():Scene{
 const motes=Array.from({length:22},(_,i)=>({x:(i*.137)%1,y:(i*.271)%1,v:.01+(i%5)*.004,p:i*1.7}));
 const crystals:[number,number,number,string,string][]=[[.05,.9,1.2,'#7fe0c4','#3fa88c'],[.12,.96,.8,'#ffd27a','#d99a2a'],[.2,.99,.6,'#9ad0ff','#5a98d8'],[.02,.62,.6,'#ffd27a','#d99a2a'],[.3,.985,.45,'#7fe0c4','#3fa88c']];
 const bg=backdrop((c,w,h)=>{
  const r=rng(31);
  c.fillStyle=grad(c,0,0,0,h,0,'#4a3c34',.5,'#33292a',1,'#1e1818');c.fillRect(0,0,w,h);
  // 洞壁的石块
  for(let i=0;i<34;i++){const x=r()*w,y=r()*h,sz=30+r()*60;poly(c,`rgba(${i%2?'110,92,78':'20,14,14'},${(.1+r()*.12).toFixed(2)})`,x,y,x+sz,y+sz*(r()-.5),x+sz*.8,y+sz*.8,x-sz*.2,y+sz*.6)}
  // 灯笼的光
  glow(c,w*.1,h*.2,h*.7,'rgba(255,190,110,.5)');
  // 钟乳石
  for(let i=0;i<16;i++){const x=(i+r())/16*w,bw=10+r()*22,len=h*(.06+r()*.2);poly(c,'#241c1c',x-bw,0,x+bw,0,x+bw*.1,len);poly(c,'#3a2e2a',x-bw,0,x-bw*.2,0,x+bw*.1,len)}
  for(let i=0;i<9;i++){const x=(i+r())/9*w*.42,bw=12+r()*18,len=h*(.04+r()*.07);poly(c,'#241c1c',x-bw,h,x+bw,h,x,h-len)}
  // 灯笼
  c.strokeStyle='#1c1414';c.lineWidth=2;c.beginPath();c.moveTo(w*.1,0);c.lineTo(w*.1,h*.14);c.stroke();
  rr(c,w*.1-11,h*.14,22,28,6);c.fillStyle='#ffcf7a';c.fill();c.strokeStyle='#7a3a22';c.lineWidth=2.5;c.stroke();c.fillStyle='#7a3a22';c.fillRect(w*.1-9,h*.14-3,18,5);c.fillRect(w*.1-9,h*.14+26,18,5);
  for(const [x,y,sc,a,b] of crystals){const cx=w*x,cy=h*y,k=h*.13*sc;poly(c,a,cx-k*.3,cy,cx,cy-k,cx+k*.12,cy);poly(c,b,cx,cy-k,cx+k*.34,cy,cx+k*.12,cy);poly(c,a,cx+k*.2,cy,cx+k*.5,cy-k*.6,cx+k*.56,cy);poly(c,b,cx+k*.5,cy-k*.6,cx+k*.74,cy,cx+k*.56,cy)}
 });
 return{
  begin(){},
  draw(c,w,h,now){
   bg(c,w,h);
   crystals.forEach(([x,y,sc,a],i)=>{c.globalAlpha=.35+.25*Math.sin(now/800+i*1.6);glow(c,w*x+h*.02,h*y-h*.06*sc,h*.16*sc,a);});
   c.globalAlpha=.6+.12*Math.sin(now/170)+.08*Math.sin(now/47);glow(c,w*.1,h*.14+14,h*.2,'rgba(255,214,140,.9)');
   for(const m of motes){const y=(m.y-now/1000*m.v+10)%1;c.globalAlpha=.25+.25*Math.sin(now/600+m.p);disc(c,'#ffe6b0',(m.x+Math.sin(now/2300+m.p)*.02)*w*.5,y*h,1.6)}
   c.globalAlpha=1;
  },
 };
}

/* ====================== 镜湖踏波 ====================== */
/** fix：踩上去以后荷叶不再漂，记下它离正中多远（像素），挪到脚下时慢慢回正 */
type Leaf={ph:number;om:number;amp:number;flower:boolean;fix?:number};
const hopMs=30000,hopRow=(r:number,w:number,h:number)=>{const k=Math.max(0,1-r/3);return{y:h*(.27+.53*Math.pow(k,1.6)),s:1-.5*Math.pow(Math.max(0,r)/3,.8)}};
const lotusLeaf=(c:C2,x:number,y:number,rx:number,flower:boolean,now:number)=>{
 const ry=rx*.4;
 disc(c,'rgba(20,70,80,.28)',x,y+ry*.5,rx*1.04,ry*1.05);
 c.beginPath();c.ellipse(x,y,rx,ry,0,.28,TAU-.28);c.lineTo(x+rx*.25,y);c.closePath();c.fillStyle='#2f8f5a';c.fill();
 c.beginPath();c.ellipse(x,y-ry*.12,rx*.88,ry*.8,0,.3,TAU-.3);c.lineTo(x+rx*.22,y-ry*.12);c.closePath();c.fillStyle='#4fb872';c.fill();
 c.strokeStyle='rgba(220,255,220,.35)';c.lineWidth=1.2;for(let i=0;i<7;i++){const a=.6+i*.78;c.beginPath();c.moveTo(x,y-ry*.12);c.lineTo(x+Math.cos(a)*rx*.8,y-ry*.12+Math.sin(a)*ry*.72);c.stroke()}
 if(flower){const fx=x-rx*.5,fy=y-ry*.5,s=rx*.2,sway=Math.sin(now/700+x)*.06;
  for(let i=-2;i<=2;i++){c.save();c.translate(fx,fy);c.rotate(i*.42+sway);poly(c,i%2?'#ffb3d0':'#ff8fbb',-s*.3,0,0,-s*1.5,s*.3,0);c.restore()}
  disc(c,'#ffe08a',fx,fy-s*.2,s*.28)}
};
const hopHero=(c:C2,x:number,y:number,s:number,lift:number,lean:number)=>{
 disc(c,'rgba(10,40,40,.3)',x,y,s*.5*(1-lift*.4),s*.16*(1-lift*.4));
 c.save();c.translate(x,y-lift*s*1.5);c.rotate(lean);
 // 袍子、腰带、袖子、头和发髻
 poly(c,'#1f6a5c',-s*.42,0,-s*.2,-s*.95,s*.2,-s*.95,s*.42,0);poly(c,'#2c8a76',-s*.2,-s*.95,s*.2,-s*.95,s*.3,-s*.1,0,0);
 c.fillStyle='#f4ecd6';c.fillRect(-s*.24,-s*.66,s*.48,s*.1);
 poly(c,'#2c8a76',-s*.2,-s*.9,-s*.52,-s*.5-lift*s*.5,-s*.38,-s*.4-lift*s*.5,-s*.14,-s*.7);poly(c,'#1f6a5c',s*.2,-s*.9,s*.52,-s*.5-lift*s*.5,s*.38,-s*.4-lift*s*.5,s*.14,-s*.7);
 disc(c,'#f3d9c0',0,-s*1.22,s*.3);
 c.beginPath();c.ellipse(0,-s*1.3,s*.32,s*.26,0,Math.PI,TAU);c.fillStyle='#2a2a30';c.fill();disc(c,'#2a2a30',0,-s*1.58,s*.13);
 c.fillStyle='#d9a63c';c.fillRect(-s*.2,-s*1.6,s*.4,s*.05);
 c.restore();
};
function hopScene(api:Api):Scene{
 const fx=bits(),shake=shaker(api),top=games.hop.max;
 const mk=(streak:number):Leaf=>({ph:Math.random()*TAU,om:(1.5+Math.min(streak,14)*.11)*(.85+Math.random()*.3),amp:.75+Math.random()*.25,flower:Math.random()<.3});
 const s={on:false,start:0,score:0,streak:0,sec:-1,leaves:[mk(0),mk(0),mk(0),mk(0)] as Leaf[],jump:-1,land:-1,from:0,fall:-1};
 const bg=backdrop((c,w,h)=>{
  const r=rng(31);
  c.fillStyle=grad(c,0,0,0,h*.3,0,'#bfe3ee',1,'#e9f4e6');c.fillRect(0,0,w,h*.3);
  disc(c,'rgba(255,246,214,.8)',w*.8,h*.1,h*.07);
  hills(c,w,h*.27,h*.2,6,'#9cc7b4','#84b3a4',r);hills(c,w,h*.28,h*.1,9,'#7fb58e','#689f7c',r);
  for(let i=0;i<16;i++)pine(c,r()*w,h*.285,10+r()*10,'#4f8f62','#3f7a54');
  // 对岸的亭子
  const px=w*.2,py=h*.27;c.fillStyle='#a8402f';for(const dx of [-14,-5,5,14])c.fillRect(px+dx-1.5,py-22,3,22);poly(c,'#3c4a52',px-26,py-22,px,py-40,px+26,py-22);poly(c,'#4f6068',px-18,py-22,px,py-36,px+18,py-22);
  c.fillStyle=grad(c,0,h*.27,0,h,0,'#9fd8d8',.35,'#5fb8c0',1,'#2f8a9a');c.fillRect(0,h*.27,w,h*.73);
  // 水面的横纹：越近越宽
  for(let i=0;i<46;i++){const y=h*(.29+Math.pow(r(),1.4)*.7),k=(y/h-.27)/.73,len=(10+r()*50)*(.4+k);c.strokeStyle=`rgba(255,255,255,${(.1+r()*.16).toFixed(2)})`;c.lineWidth=1+k*1.5;const x=r()*w;c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y);c.stroke()}
  // 两边的芦苇和远处的小荷叶
  for(let i=0;i<10;i++){const x=r()*w,y=h*(.3+r()*.12);disc(c,i%2?'#4fa870':'#3f9462',x,y,8+r()*8,3+r()*2)}
  for(const side of [0,1])for(let i=0;i<16;i++){const x=side?w-r()*w*.09:r()*w*.09,y=h*(.55+r()*.45),hh=40+r()*60;c.strokeStyle=i%2?'#4f8f52':'#6aa862';c.lineWidth=2+r()*1.5;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(side?-8:8),y-hh*.6,x+(side?-16:16)*r(),y-hh);c.stroke();if(i%3===0)disc(c,'#8a6a3a',x+(side?-6:6),y-hh*.86,2.5,8,.2)}
 });
 const xOf=(l:Leaf,row:number,w:number,t:number,sc:number)=>l.fix!==undefined?w/2+l.fix*Math.max(0,Math.min(1,row)):w/2+w*.3*l.amp*sc*Math.sin(l.ph+l.om*t);
 return{
  begin(now){Object.assign(s,{on:true,start:now,score:0,streak:0,sec:-1,jump:-1,land:-1,fall:-1});s.leaves=[{...mk(0),fix:0},mk(0),mk(0),mk(0)];api.hud({score:0,left:hopMs,total:hopMs,note:'荷叶漂到中间的光里再点'})},
  down(_x,_y,w,h,now){
   if(!s.on||s.jump>=0||s.land>=0||now<s.fall)return;
   const t=(now-s.start)/1000,row=hopRow(1,w,h),R=Math.min(w*.1,h*.2)*row.s,x=xOf(s.leaves[1],1,w,t,row.s),off=Math.abs(x-w/2)/R;
   s.jump=now;s.from=off<1?(off<.32?2:1):0;if(s.from)s.leaves[1].fix=x-w/2;
  },
  draw(c,w,h,now,dt){
   const t=s.on?(now-s.start)/1000:now/1000,R=Math.min(w*.1,h*.2);
   let shift=0,lift=0,heroRow=0;
   if(s.on){
    const remain=hopMs-(now-s.start);
    if(remain<=0){s.on=false;api.hud({left:0});api.sfx('win');api.done(Math.min(top,s.score),now-s.start)}
    else{const sec=Math.ceil(remain/1000);if(sec!==s.sec){s.sec=sec;api.hud({left:remain})}}
   }
   // 跳：260 毫秒飞过去；落在荷叶上就把一排荷叶往下挪一格，没落上就掉进水里
   if(s.jump>=0){
    const k=(now-s.jump)/260;
    if(k>=1){
     const p=hopRow(1,w,h),lx=w/2+(s.leaves[1].fix??0);s.jump=-1;
     if(s.from){s.land=now;s.streak++;s.score=Math.min(top,s.score+s.from);api.hud({score:s.score,note:s.from===2?(s.streak>=4?`正中！连中 ${s.streak} 片`:'正中！'):'踩到了边上'});api.sfx('good');
      fx.ring(lx,p.y,'rgba(255,255,255,.85)',50*p.s);fx.text(lx,p.y-R*1.5,'+'+s.from,s.from===2?'#fff3a8':'#d8fff0');if(s.from===2)fx.burst(lx,p.y-10,8,['#fff6c8','#9ff0d8'],120,220,2.6,.5)}
     else{s.fall=now+900;s.streak=0;api.hud({note:'落水了，等荷叶漂回来'});api.sfx('bad');shake.hit(now);fx.burst(w/2,p.y,18,['#ffffff','#bfeef6','#8fd8e8'],190,420,3.4,.7);fx.ring(w/2,p.y,'rgba(255,255,255,.9)',70*p.s)}
    }else{heroRow=k;lift=Math.sin(k*Math.PI)}
   }
   if(s.land>=0){const k=(now-s.land)/200;if(k>=1){s.land=-1;s.leaves.shift();s.leaves[0].fix=0;s.leaves.push(mk(s.streak))}else{shift=k;heroRow=1}}
   c.save();shake.apply(c,now);bg(c,w,h);
   // 中间那道光：荷叶漂进来的时候亮一下
   const r1=hopRow(1-shift,w,h),x1=xOf(s.leaves[1],1-shift,w,t,r1.s),close=s.on&&s.land<0?Math.max(0,1-Math.abs(x1-w/2)/(R*r1.s)):0;
   c.beginPath();c.moveTo(w/2-R*.2,h*.3);c.lineTo(w/2+R*.2,h*.3);c.lineTo(w/2+R*.55,h*.95);c.lineTo(w/2-R*.55,h*.95);c.closePath();
   c.fillStyle=grad(c,0,h*.3,0,h*.95,0,'rgba(255,250,200,0)',.5,`rgba(255,250,200,${(.1+close*.22).toFixed(3)})`,1,'rgba(255,250,200,0)');c.fill();
   for(let i=s.leaves.length-1;i>=0;i--){
    const row=i-shift;if(row<-.95)continue;const p=hopRow(row,w,h),l=s.leaves[i],x=xOf(l,row,w,t,p.s),bob=Math.sin(now/600+l.ph)*2*p.s;
    c.globalAlpha=row>2?Math.max(0,3-row):row<0?Math.max(0,1+row):1;
    lotusLeaf(c,x,p.y+bob,R*p.s,l.flower,now);
    if(i===1&&close>.68&&s.jump<0){c.globalAlpha=.5+.4*Math.sin(now/90);c.strokeStyle='#fffbd0';c.lineWidth=3;c.beginPath();c.ellipse(x,p.y+bob,R*p.s*1.08,R*p.s*.44,0,0,TAU);c.stroke()}
    c.globalAlpha=1;
   }
   // 小人：站在最近的荷叶上；落水的时候沉下去再冒出来
   const hp=hopRow(Math.min(1,heroRow)-shift,w,h),sunk=now<s.fall;
   if(sunk){const k=1-(s.fall-now)/900;c.globalAlpha=k<.5?0:(k-.5)*2}
   const hx=w/2+(s.jump>=0||s.land>=0?(s.leaves[1].fix??0)*(s.land>=0?1-shift:heroRow):0);
   hopHero(c,hx,hp.y+(lift?0:Math.sin(now/600+s.leaves[0].ph)*2),R*.62*hp.s,lift,s.jump>=0?.12:Math.sin(now/900)*.03);
   c.globalAlpha=1;
   fx.step(c,dt);c.restore();
  },
 };
}

/* ====================== 雪岭观星 ====================== */
const starMs=75000,starShow=560;
const starShape=(c:C2,x:number,y:number,r:number,color:string)=>{c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,k=i%2?r*.36:r;c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}c.closePath();c.fillStyle=color;c.fill()};
function starScene(api:Api):Scene{
 const fx=bits(),shake=shaker(api),info=games.star;
 /** 十颗星的位置（占画面的比例）：互相隔开，手指点得准 */
 const field=(r:()=>number)=>{const pts:{x:number;y:number}[]=[];for(let guard=0;pts.length<10&&guard<600;guard++){const x=.1+r()*.8,y=.17+r()*.44;if(pts.every(p=>Math.hypot((p.x-x)*2.1,p.y-y)>.2))pts.push({x,y})}
  while(pts.length<10)pts.push({x:.1+pts.length*.085,y:.2+(pts.length%3)*.18});return pts};
 const s={phase:'idle' as 'idle'|'show'|'input'|'pause'|'over',start:0,score:0,lives:3,n:3,seq:[] as number[],got:0,at:0,sec:-1,end:0,stars:field(rng(77)),wrong:-1,wrongAt:0,best:0};
 const deal=(now:number)=>{const order=s.stars.map((_,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  s.seq=order.slice(0,s.n);s.got=0;s.phase='show';s.at=now+500;api.hud({note:`看好顺序：这一关 ${s.n} 颗星`})};
 const finish=(now:number)=>{s.phase='over';s.end=now;api.hud({left:0,note:'星图收起来了，正在记分…'});api.sfx('win')};
 const bg=backdrop((c,w,h)=>{
  const r=rng(53);
  c.fillStyle=grad(c,0,0,0,h,0,'#0b1430',.5,'#1b3358',.8,'#3a6a86',1,'#5f8fa0');c.fillRect(0,0,w,h);
  // 极光
  for(let i=0;i<3;i++){c.fillStyle=grad(c,0,h*.05,0,h*.5,0,'rgba(120,255,210,0)',.5,`rgba(120,255,210,${.05+i*.02})`,1,'rgba(120,255,210,0)');c.beginPath();c.moveTo(0,h*(.1+i*.07));c.bezierCurveTo(w*.3,h*(.02+i*.09),w*.6,h*(.3+i*.03),w,h*(.12+i*.08));c.lineTo(w,h*(.3+i*.08));c.bezierCurveTo(w*.6,h*(.48+i*.03),w*.3,h*(.2+i*.09),0,h*(.3+i*.07));c.closePath();c.fill()}
  for(let i=0;i<150;i++){const x=r()*w,y=r()*h*.7;c.fillStyle=`rgba(255,255,255,${(.25+r()*.6).toFixed(2)})`;c.fillRect(x,y,r()<.15?2:1.2,r()<.15?2:1.2)}
  // 雪山：尖上是白的
  const peaks=(base:number,amp:number,n:number,lit:string,dark:string)=>{for(let i=0;i<n;i++){const x=(i+.5+(r()-.5)*.5)/n*w,hw=w/n*(.9+r()*.6),hh=amp*(.6+r()*.4);
   poly(c,lit,x-hw,base,x,base-hh,x+hw*.1,base);poly(c,dark,x,base-hh,x+hw,base,x+hw*.1,base);poly(c,'#f4fbff',x-hw*.26,base-hh*.74,x,base-hh,x+hw*.2,base-hh*.8,x+hw*.06,base-hh*.68,x-hw*.08,base-hh*.78)}};
  peaks(h*.8,h*.3,5,'#52708e','#3c5878');peaks(h*.86,h*.18,7,'#6f8fa6','#56788f');
  // 脚下的雪坡和观星台
  c.fillStyle=grad(c,0,h*.8,0,h,0,'#dfeef6',1,'#a9c4d6');c.beginPath();c.moveTo(0,h*.86);c.quadraticCurveTo(w*.3,h*.78,w*.55,h*.86);c.quadraticCurveTo(w*.8,h*.93,w,h*.84);c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill();
  for(let i=0;i<9;i++){const x=r()*w,y=h*(.86+r()*.1),sz=12+r()*14;pine(c,x,y,sz,'#3f6e6a','#2f5a5a');poly(c,'#f4fbff',x-sz*.2,y-sz*1.3,x,y-sz*1.7,x+sz*.2,y-sz*1.3)}
  const tx=w*.5,ty=h*.93;rr(c,tx-70,ty-10,140,22,5);c.fillStyle='#8f9aa8';c.fill();rr(c,tx-52,ty-22,104,14,4);c.fillStyle='#aab6c2';c.fill();
  // 浑天仪：三个圈
  c.strokeStyle='#d9a63c';c.lineWidth=3;for(const [rx,ry,rot] of [[26,26,0],[26,9,.5],[9,26,.3]] as const){c.beginPath();c.ellipse(tx,ty-50,rx,ry,rot,0,TAU);c.stroke()}
  c.fillStyle='#7a5236';c.fillRect(tx-3,ty-26,6,8);disc(c,'#ffe9a8',tx,ty-50,5);
 });
 return{
  begin(now){Object.assign(s,{start:now,score:0,lives:3,n:3,sec:-1,end:0,wrong:-1,best:0});s.stars=field(Math.random);api.hud({score:0,left:starMs,total:starMs});deal(now)},
  down(x,y,w,h,now){
   if(s.phase!=='input')return;
   const reach=Math.max(34,Math.min(w,h)*.12);let best=-1,far=reach;
   s.stars.forEach((p,i)=>{const d=Math.hypot(x-p.x*w,y-p.y*h);if(d<far){far=d;best=i}});
   if(best<0||s.seq.slice(0,s.got).includes(best))return;
   const p=s.stars[best];
   if(best===s.seq[s.got]){
    s.got++;s.score=Math.min(info.max,s.score+1);api.sfx('good');fx.burst(p.x*w,p.y*h,8,['#fff6c8','#ffd95a','#bfe8ff'],110,60,2.6,.5);fx.text(p.x*w,p.y*h-26,'+1','#fff3a8');
    if(s.got>=s.seq.length){s.best=Math.max(s.best,s.n);s.n=Math.min(9,s.n+1);s.phase='pause';s.at=now+750;api.hud({score:s.score,note:'连上了！下一关多一颗星'});fx.ring(p.x*w,p.y*h,'rgba(255,240,170,.9)',90,1,.8)}
    else api.hud({score:s.score,note:`该你了：第 ${s.got+1}/${s.seq.length} 颗`});
   }else{
    s.lives--;s.wrong=best;s.wrongAt=now;shake.hit(now);api.sfx('bad');fx.burst(p.x*w,p.y*h,12,['#ff9a9a','#c05a6a'],130,80,3,.5);
    if(s.lives<=0)finish(now);else{s.phase='pause';s.at=now+900;api.hud({note:`点错了，还能错 ${s.lives} 次。换一组再看`})}
   }
  },
  draw(c,w,h,now,dt){
   const playing=s.phase!=='idle'&&s.phase!=='over';
   if(playing){
    const remain=starMs-(now-s.start);
    if(remain<=0)finish(now);
    else{const sec=Math.ceil(remain/1000);if(sec!==s.sec){s.sec=sec;api.hud({left:remain})}
     if(s.phase==='pause'&&now>=s.at)deal(now);
     else if(s.phase==='show'&&now>=s.at+s.seq.length*starShow+250){s.phase='input';api.hud({note:`该你了：第 1/${s.seq.length} 颗`});api.sfx('tick')}}
   }else if(s.phase==='over'&&s.end&&now-s.start>=info.minMs+150&&now-s.end>=900){const ms=Math.max(now-s.start,s.score*(info.perScoreMs??0)+50);s.end=0;api.done(s.score,ms)}
   c.save();shake.apply(c,now);bg(c,w,h);
   const R=Math.max(9,Math.min(w,h)*.032),at=(i:number)=>({x:s.stars[i].x*w,y:s.stars[i].y*h});
   // 连线：看的时候一段一段亮出来，点的时候连到点对的那一颗
   const shown=s.phase==='show'?Math.min(s.seq.length,Math.max(0,Math.floor((now-s.at)/starShow)+1)):s.phase==='input'||s.phase==='pause'||s.phase==='over'?s.got:0;
   if(shown>1){c.strokeStyle=s.phase==='show'?'rgba(190,230,255,.75)':'rgba(255,226,140,.9)';c.lineWidth=2.5;c.lineCap='round';c.beginPath();for(let k=0;k<shown;k++){const p=at(s.seq[k]);if(k)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y)}c.stroke()}
   s.stars.forEach((_,i)=>{
    const p=at(i),k=s.seq.indexOf(i),tw=.75+.25*Math.sin(now/420+i*1.9);
    const lit=s.phase==='show'?k>=0&&k<shown&&now>=s.at:k>=0&&k<s.got,flash=s.phase==='show'&&k===shown-1&&now>=s.at?1-((now-s.at)%starShow)/starShow:0,bad=s.wrong===i&&now-s.wrongAt<500;
    glow(c,p.x,p.y,R*(lit?3.4+flash*2:2.2),bad?'rgba(255,120,120,.6)':lit?'rgba(255,226,140,.55)':`rgba(190,225,255,${(.22*tw).toFixed(3)})`);
    starShape(c,p.x,p.y,R*(lit?1.25+flash*.5:.9*tw+.1),bad?'#ff9a9a':lit?'#ffe9a0':'#e6f4ff');
   });
   // 三盏灯：还能错几次
   if(playing||s.phase==='over')for(let i=0;i<3;i++){const x=w/2+(i-1)*30,y=h*.93-86;glow(c,x,y,i<s.lives?16:6,i<s.lives?'rgba(255,190,90,.7)':'rgba(120,130,150,.5)');rr(c,x-6,y-8,12,16,4);c.fillStyle=i<s.lives?'#ffb24a':'#56627a';c.fill()}
   fx.step(c,dt);c.restore();
  },
 };
}

export const scenes:Record<GameId,(api:Api)=>Scene>={fish:fishScene,herb:herbScene,bug:bugScene,dig:digScene,hop:hopScene,star:starScene};
