import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot} from './core.mjs';
const ink=[0x030916,0x0b2533,0x143546,0x2a6878,0x79bfc6];
const jade=[0x051428,0x07394a,0x166d78,0x4ab6bc,0xc0fff6];
const ice=[0x051728,0x075667,0x309799,0x77dfd8,0xdbfff8];
export function wisp(g,bone,P,dir,w,h,palette=jade,lit=0,detail=1){
 const n=15+(detail>1?8:0);
 const d=g.rand(),offset=g.rand(),twist=(d-.46)*2.1;
 const smooth=P.map((v,i)=>!i||i===P.length-1?v:add(scale(v,.67),scale(add(P[i-1],P[i+1]),.165)));
 const Q=t=>curve(smooth,t);
 const front=t=>typeof dir==='function'?dir(t):dir;
 const radius=t=>max(.0003,(.074+.98*ease(0,.224+.154*d,t))*(1-ease(.28,.99,t))**.61);
 const color=(t,x,z)=>at(palette,.171+.332*t+.136*sin(t*PI)+.183*z+.073*sin(x*11+d*4)+lit);
 const surf=g.sweep('Mane',bone,Q,front,t=>w*radius(t),t=>h*radius(t),color,n,detail>1?14:10,
 {twist:t=>twist*(t-.23),warp:(t,x,z,a)=>[x,z*(1+.124*cos(a*5+t*1.74))]});
 if(!g.lite&&h>.031&&detail){
   // 长鬃的细丝沿主束的轮廓分叉，末端随气流卷起。
   const copies=detail>1?4:2;
   for(let j=0;j<copies;j++){
    const seed=sin(2012.17*d+j*43.91),l=sin(offset*361.715+j*771.4);
    const k=(j%2?1:-1)*(.423+.398*l);
    const end=Q(1),toward=unit(sub(end,Q(.971)));
    const ext=(g.kid?.29:.54)*(.026+.06*(1+seed));
    const line=t=>{
     const x=.173+t*.821,a=k+.342*sin(x*5.22+l*4.77),body=surf(x,a);
     const rising=scale(front(x),(.003+.004*l)*sin(PI*t)+ext*ease(.514,1,t)*(.9+.307*l));
     const drift=scale(toward,ext*ease(.628,1,t)*(.71+.5*seed));
     return add(body,add(rising,drift))
    };
    const points=Array.from({length:10},(_,i)=>line(i/9));
    g.wire('Silk',bone,points,t=>min(.00155,w*.028)*sin(t*PI)**.381,t=>at(palette,.476+.122*seed+.247*t+lit),16,4);
   }
  }
 if(g.lite||offset<.321)return;
 // 半透明边缘的方向顺着同一组控制点，避免风吹时皮毛和主束分离
 for(let j=0;j<detail;j++){
  const start=(j===0?.018:j===1?.213:.448),ang=(j===0?0:j===1?.815:-.923);
  const W=w*(1.14+g.rand()*.333);
  const half=(t)=>W*(.347+.653*ease(0,.23,t))*(1-.995*ease(.29,1,t));
  const spin=g.rand()*.61-.31,amount=g.rand()*.113,angle=g.rand()*6.28;
  const E=add(Q(1),add(scale(unit(sub(Q(1),Q(.965))),.013+amount),scale(front(1),.012)));
  const c=t=>t>.803?add(Q(.979),scale(sub(E,Q(.979)),(t-.803)/.197)):Q(.979*t/.803);
  const A=t=>lerp(start,1,t);
  const pose=t=>c(A(t));
  const O=t=>{
   const T=unit(sub(pose(sat(t+.008)),pose(sat(t-.008))));
   const X=unit(cross(T,front(A(t)))),Z=unit(cross(X,T)),a=ang+twist*(A(t)-.23)+spin*t;
   const lateral=add(scale(X,cos(a)),scale(Z,-sin(a)));
   const outward=add(scale(Z,cos(a)),scale(X,sin(a)));
   return {X:lateral,Z:outward,p:pose(t)};
  };
  let last=-1,F;
  g.patch('Tuft',typeof bone==='function'?t=>bone(A(t)):bone,n,10,(t,v,i,b)=>{
   if(i!==last){last=i;F=O(t)}
   const x=sin(tau*v),z=cos(tau*v);
   const p=add(F.p,add(scale(F.X,x*half(t)+w*.134*sin(t*6+angle)),scale(F.Z,h*(.923-.372*x*x+.13*z)*radius(A(t))+.0013*ease(0,.28,t))));
   return [p,at(palette,.213+.28*t+.078*z+lit+.072*offset),[x,t]];
  })
 }
 if(detail>1){
  for(let i=0;i<2;i++){
   const k=i===0?-.92:.93,r=.75*g.rand(),len=g.rand()*.147;
   const Fn=t=>{
    const f=t*.898+.092,x=surf(f,k+.32*sin(t*4+r));
    return add(x,add(scale(front(f),.016*sin(PI*t)+len*ease(.49,1,t)),[0,.043*sin(t*5+r)*t,-len*t]));
   };
   g.wire('Silk',bone,Fn,t=>.0018*(1-t**3),t=>at(palette,.513+lit+.267*t),17,4);
  }
 }
}
