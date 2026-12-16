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
export function locks(g){
 g.seed=99317;
 const {kid,high,head:p}=g,K=p.k;
 // 鬃根在枕骨，主体顺颈后掠。颊侧短鬓向下翻卷，背侧长鬃向上扬。
 const layers=kid?[[15,-.254,.39,.246,.076],[18,-.086,.452,.22,.076],[14,.076,.412,.153,.068]]:
 high?[[22,-.438,.622,1.171,.156],[23,-.279,.719,.882,.138],[26,-.117,.681,.684,.118],[19,.023,.551,.438,.087]]:
 [[19,-.414,.546,.89,.142],[23,-.223,.634,.664,.128],[25,-.092,.581,.495,.102],[19,.07,.513,.386,.092]];
 for(const [l,[count,depth,radius,length,width]] of layers.entries()){
  const close=l===layers.length-1;
  for(let j=0;j<count;j++){
   const a=tau*(j+.483*(l%2)+.457*(g.rand()-.5))/count,x=sin(a),y=cos(a),under=sat(-y),top=sat(y),sx=x<0?-1:1;
   if(kid&&y>.115&&y<.85&&l>0)continue;
   if(close&&y>.318)continue;
   if(y<-.483)continue;
   const amp=(g.rand()-.5)*.216,wave=(.057+.143*g.rand())*(kid?.396:1)*(g.rand()<.51?1:-1);
   const R=radius*(1+amp)*(1-.329*top);
   const len=length*(kid?1:high?1.217:1.168)*(.743+g.rand()*.678),drift=(.054+.171*g.rand())*(kid?.33:high?1.32:1);
   const slope=(g.rand()-.55)*.32;
   const tpos=(r,b,z,drop=0)=>p(x*r+y*b,y*r-x*b-drop,z);
   const root=close?.236:kid?.189:l===0?.125:.201;
   const fall=kid?.091:high?.212:.168,fling=(g.rand()-.5)*.297;
   const P=[tpos(root,0,depth),tpos(.757*R,.013*sx,depth-len*.111,.039*under),
    tpos(R,.372*wave*sx,depth-len*.333,fall*(.178+under*.54)),
    tpos(R*(1.047+.053*amp),wave*sx,depth-len*.624,fall*(.568+under)),
    tpos(R+drift*.36,-.185*wave*sx,depth-len*.888,fall*(.70+under)-slope*.38),
    tpos(R+drift*.69,-wave*sx,depth-len,fall*(.62+under*1.33)-slope*.82),
    tpos(R+drift*.59,-wave*sx*1.27,depth-len*(1.068+fling),fall*(.58+under*1.44)-slope+fling*.69)];
   const bone=t=>{
    const v=(close?.49:1)*ease(.088,.829,t),c=(kid?.17:close?.32:.93)*ease(0,.82,t);
    return [['Head',(1-v)*(1-c)],['Mantle'+sx,v*(1-c)],['Plume'+sx,c]].filter(q=>q[1]>.0001);
   };
   const variation=g.rand(),light=-.131+.172*variation+.023*l-.063*under;
   const palette=variation<.3?ink:variation>.871?ice:jade;
   wisp(g,bone,P,[x,y,0],width*K*(.751+g.rand()*.593),width*K*.53,palette,light,l<2?2:1);
   if(j%2===1){
    const E=P.map((a,i)=>add(a,scale([x*.074+y*.039,y*.085-x*.039,-.049],ease(0,3,i))));
    wisp(g,bone,E,[x,y,0],width*K*.31,width*K*.19,palette,light+.076,0);
   }
  }
 }

 if(!kid)for(const s of sides)for(let i=0;i<13;i++){
  const t=i/12,q=g.rand(),len=(high?1.62:1.291)*(.856+.342*q),x=.17+.302*sin(PI*t*.847),y=.336-.52*t,z=-.14-.067*q;
  const R=(a,b,c)=>p(s*a,b,c);
  const a=.193*(g.rand()-.476),sign=i%2?1:-1;
  const P=[R(x*.66,y,z),R(x,y+.014,z-.184*len),R(x+.134,y+.143+a,z-.412*len),R(x+.177,y+.061+a,z-.567*len),R(x+.226,y-.059,z-.719*len),R(x+.249,y+.049*sign,z-.883*len),R(x+.252,y+.09*sign+a,z-len),R(x+.28,y-.025*sign+a*1.082,z-1.071*len),R(x+.31,y-.113*sign+a*1.18,z-len*1.044)];
  const weights=t=>blend('Head','Plume'+s,ease(.016,.457,t));
  wisp(g,weights,P,[s,.48-.424*t,0],(.023+.024*q)*K,.024*K,q>.457?jade:ice,.076,2);
 }
 // 眉心发尖朝下，发梢卷入额冠
 for(let j=-7;j<=7;j++){
  const side=abs(j)/7,x=j*.026,r=g.rand(),h=(kid?.436:high?.577:.519)-.123*side**1.5;
  const P=p.seq([[x*.641,.236,.149],[x*.87,.306-side*.063,.191],[x*.977+.011,h-.09,.163],[x*1.21-.012,h+.029*r,.046],[x*1.29-.041,h+(.12*r-.035),kid?-.066:-.123],[x*1.32-.061,h+.16*r-.082,kid?-.115:-.295-r*.079]]);
  wisp(g,t=>blend('Head','Crest',ease(0,.624,t)),P,[0,.75,.623],K*.059,K*.055,r>.7?ice:jade,.061+.138*g.rand(),2);
 }
 for(let j=-5;j<=5;j++){
  const x=.034*j,d=abs(j)/5,h=kid?.183:.116;
  const P=p.seq([[x*.442,h+d*.135,.368-d*.039],[x*.741,h+.13+.064*d,.357-.061*d],[x,h+.228,.273-d*.04],[x*1.201-.055,h+.291,.123],[x*1.4-.14,h+.331,-.034]]);
  wisp(g,'Head',P,[0,.573,.81],.046*K,.031*K,j%2===0?ice:jade,.061,1);
 }
 for(const s of sides){
  // 脸颊侧的贴面鬓毛
  for(let i=0;i<15;i++){
   const ratio=kid?.475:high?1.17:1,r=g.rand(),x=.185+.0143*i,z=.217-i*.012,y=-.283+.0266*i;
   const Q=(a,b,c)=>p(a*s,b,c);
   const f=.062+.062*r,L=ratio*(.711+.527*g.rand());
   const P=[Q(x*.779,y,z-.076),Q(x+.029,y-.079*L,z+.01),Q(x+.128,y-.173*L,z+.043*r),Q(x+.128+f*.42,y-.292*L,z-.03),Q(x+.112,y-.398*L,z-.124),Q(x+.149+f,y-.492*L,z-.236-.143*r)];
   wisp(g,t=>blend('Head','Mantle'+s,ease(.093,.843,t)*.573),P,[s*.598,0,.828],(.048+.035*r)*K,.044*K,r>.62?jade:ink,.021+g.rand()*.161,2);
  }
  for(let i=0;i<8;i++){
   const h=i*.038,a=g.rand();
   const P=p.seq([[.246*s,.113-h,.136],[.35*s,.094-h,.182],[s*(.437+.038*a),.138-h,.115],[s*.531,.112-h+.036*a,-.003],[s*(.563+.068*a),.061-h*1.22,-.169]]);
   wisp(g,'Head',P,[.56*s,.17,.89],.049*K,.034*K,a>.55?jade:ink,.049,1);
  }
 }
 // 颈前有单独的长髯
 for(let j=-11;j<=11;j++){
  const x=(kid?.019:.035)*j,d=abs(j)/11,z=kid?.111:.182-.087*d,y=kid?-.263:-.237+.076*d,r=g.rand();
  const length=(kid?.484:high?.977:.811)*(1-.256*d)*(.781+.334*r);
  const w=(.027+.068*r)*(j<0?-1:1);
  const path=p.seq([[x*.5,y,z-.111],[x*.872,y-.229*length,z+.019],[x*1.136+w,y-.445*length,z+(kid?.093:.134)],[x*1.22,y-.62*length,z+(kid?.081:.152)-d*.077],[x*1.138-w*.55,y-.849*length,z+.066],[x*1.32+w*.74,y-length,z-.037]]);
  wisp(g,t=>blend('Head','Chest',ease(.21,.98,t)*.68),path,[0,0,1],(kid?.059:.091)*K,(kid?.04:.066)*K,kid?[0x14162b,0x343546,0x93929a,0xe7dcd7]:r>.49?jade:ink,(kid?.061:.143)-.062*d,1);
 }
}
