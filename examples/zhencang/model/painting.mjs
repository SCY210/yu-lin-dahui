/** 在脸部局部坐标里按毛流绘制底毛、眼线、银眉、胡须囊和口鼻的过渡。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round} from './core.mjs';
import {png} from './fiber.mjs';
const seed=()=>{
 let n=571817;
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
};
const byte=v=>max(0,min(255,round(v)));
export const marks=(kid)=>{
 const rows=[];
 for(let i=0;i<3;i++)for(let j=0;j<5-i%2;j++){
  const t=j/4,u=(.057+.026*j+.008*(i%2))*(kid?.871:1);
  rows.push([u,-.218-.022*i+.033*t+.006*t*t+.004*sin(i*8+j),.0049+.00146*cos(j*2.7+i)])
 }
 return rows
};
export function portraitMap(g){
 const {kid,high,lite}=g,N=lite?512:1024,rng=seed(),output=Buffer.alloc(4*N*N),dots=marks(kid);
 const q=N/.882,X=x=>N*.5+x*q,Y=y=>N*.5-y*q;
 const field=new Float32Array(N*N);
 const amber=kid?.106:.375;
 function shade(x,y){
  const u=abs(x),b=u-(kid?.184:.17),v=y-.008-amber*b;
  const eye=bell(b,v,kid?.102:.088,kid?.072:.044);
  const browLine=kid?.124-.96*(u-.159)**2:.073+.51*(u-.166);
  const brow=bell(u-.163,y-browLine,.123,.039);
  const outer=bell(u-.267,y-.074-.55*(u-.236),.076,.042);
  const inner=bell(u-.084,y-.094,.044,.091);
  const cheek=bell(u-.248,y+.096,.097,.079);
  const muzzle=bell(u-(kid?.079:.099),y+.243,kid?.106:.116,.074);
  const beard=bell(u,y+.364,.152,.062);
  const nose=bell(x,y+.122,.091,.115);
  const lip=-.277-.039*sat(u/.149)+.011*cos(22*u);
  let c=22+5*sin(85*u+y*33)+8*cos(45*u-9*y)+14*cheek+25*brow+14*outer+15*inner-42*eye;
  c+=21*bell(x,y-.182,.184,.128)+19*bell(u-.305,y+.037,.038,.113);
  // 眉心形成收拢的暗纹，眉弓顺着眶骨向太阳穴扬起
  c-=38*bell(u-(y-.014)*.476,y-.157,.014,.134);
  c+=18*bell(u-(y-.035)*.428,y-.173,.026,.13);
  c-=36*bell(u-.143,y-browLine-.044,.13,.012);
  c-=31*bell(u-.096+y*.39,y+.053,.015,.077);
  c+=18*bell(u-.116+y*.386,y+.081,.013,.087);
  c+=21*bell(u-.048+y*.265,y+.104,.024,.036);
  c-=29*bell(u-.068+y*.306,y+.098,.022,.015);
  // 眼下的银白反毛，内眼角藏一条深色泪纹
  const ly=v+(kid?.076:.043)-.84*b*b;
  c+=136*bell(b,ly,.062,.013)+27*bell(b,ly+.023,.093,.019);
  c-=32*bell(u-.123+.31*y,y+.065,.018,.104);
  c+=27*bell(u-.207,y+.047-.41*(u-.24),.108,.029);
  if(kid){
   c+=123*bell(b,y-.141+2.6*b*b,.062,.023)+37*bell(b,y-.182+2.6*b*b,.095,.025);
  }else{
   c+=143*bell(u-.134-.33*(y-.084),y-browLine-.011,.012,.034);
   c+=98*bell(u-.224,y-browLine+.024,.049,.015);
   c+=20*bell(u-.104,y-browLine,.027,.063);
  }
  c+=33*nose+15*bell(x,y+.106,.044,.046);
  c+=146*muzzle+65*bell(u-.132,y+.222,.064,.047)+(kid?196:208)*beard;
  c-=68*bell(x,y+.245,.011,.061);
  c-=96*bell(y-lip,0,.012)*ease(.201,.112,u);
  if(y<-.143&&y>-.308&&u<.22){
   for(const [a,b,r] of dots)c-=144*bell(u-a,y-b,r*1.12,r*.959);
   for(let i=0;i<3;i++)c-=36*bell(u-.108,y+.219+.022*i-.301*(u-.064),.067,.006);
  }
  c*=1-.53*ease(.301,.442,u);
  return min(232,max(8,c))
 }
 for(let j=0;j<N;j++)for(let i=0;i<N/2;i++){
  const x=(i+.5-N/2)/q,y=(N/2-j-.5)/q;
  const v=shade(x,y);field[j*N+i]=field[j*N+N-i-1]=v;
 }
 const buf=field.slice();
 const paint=(x,y,r,c,a)=>{
  const left=max(0,floor(x-r)),right=min(N-1,round(x+r)),top=max(0,floor(y-r)),bottom=min(N-1,round(y+r));
  for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
   const k=i+j*N,f=sat(r+.34-sqrt((i-x)**2+(j-y)**2));
   buf[k]+=(c-buf[k])*a*f;
  }
 };
 // 顺着毛囊方向分层，给眉梢和须垫保留独立的出毛角度。
 for(let pass=0;pass<3;pass++){
  const count=round([29000,94500,28700][pass]*(lite?.395:1));
  for(let j=0;j<count;j++){
   const x=(rng()-.5)*.84,y=rng()*.838-.418,u=abs(x),s=x<0?-1:1;
   let dx=.1+1.6*u,dy=y>.039?1:-.39;
   const a=bell(u-.176,y-.086-.34*(u-.16),.14,.058);
   if(y>.05)dx+=a*.88;
   if(y<.118&&y>-.181){
    const w=bell(u-.211,y+.021,.148,.141);
    dx+=w*.76;dy=lerp(1,1.53*y-.157,w);
   }
   if(y<-.127){dx=.24+u*5;dy=y<-.307?-1.9:-.19}
   if(y<-.3){dx=.32-u*4.12;dy=-1.59}
   const d=hypot(dx,dy),M=y<-.168&&y>-.298;
   dx=dx/d*s;dy=-dy/d;
   const x0=X(x),y0=Y(y),base=field[floor(y0)*N+floor(x0)];
   const bend=(rng()-.5)*.449+.135*cos(x*74+y*35),curl=(rng()-.5)*.42;
   const len=(M?.011:.019+.026*u+.014*a)*q*(.42+.921*rng())*(pass===0?1.36:pass===1?.96:.81);
   const v=(rng()-.492)*(M?57:47)+(pass===2?(.088+rng()**5)*38:0);
   const C=max(5,base+v);
   const size=(pass===0?1.89:pass===1?.865:.546)*N/1024,alpha=(pass===0?.34:.528)*(.68+.32*rng());
   for(let k=0;k<len;k+=.84){
    const t=k/len,offset=k*(bend+curl*(1-t));
    const i=x0+k*dx+dy*offset,j=y0+k*dy-dx*offset;
    paint(i,j,size*(1.17-.81*t),C,alpha*sin(t*PI)**.63)
   }
  }
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=i+j*N,c=buf[k]+(rng()-.5)*6,dark=1-ease(90,219,c);
  output[k*4]=byte(.966*c);output[k*4+1]=byte(.986*c+1);output[k*4+2]=byte(c+8*dark+3);output[k*4+3]=255;
 }
 return png(N,N,output)
}
export function irisMap(g){
 const N=g.lite?128:512,b=Buffer.alloc(N*N*4),rng=seed();
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(2*i+1)/N-1,y=(2*j+1)/N-1,r=hypot(x,y),a=Math.atan2(y,x);
  const ring=.179*sin(117*a+1.19*cos(r*10))+.052*cos(147*a+r*13)+.061*sin(48*a-r*4)+.04*sin(298*a);
  const spokes=(ring+.06*cos(r*84+sin(a*25)))*ease(.32,.68,r)*ease(1,.854,r);
  const v=.443+.434*y+.108*cos(7*r+.7)+spokes+(rng()-.5)*.061;
  let c=at([0x261424,0x6a2e16,0xbd5a12,0xffac20,0xffe079,0xffffca],v);
  c=tint(c,0x28121a,ease(.838,.984,r));c=tint(c,0xffbe38,.55*bell(r-.535,0,.032));
  for(let l=0;l<3;l++)b[(i+j*N)*4+l]=byte(c[l]);b[(i+j*N)*4+3]=255
 }
 return png(N,N,b)
}
