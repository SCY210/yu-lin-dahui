/** 分层的鬃与尾。发束先在局部坐标里定走向，再作随风的小弧和发尖分叉。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,blend,sides,bell,sqrt,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
const pearl=[0x4c5973,0x8293ae,0xc3cae0,0xe5edff,0xfffffb,0xfffcf4],ice=[0x0b4352,0x0b7381,0x2aaba7,0x91ead9,0xefffff];
export function lock(g,bone,P,w,h,D,shade=0,mode=0,detail=1){
 const n=g.rand(),m=g.rand(),c=g.rand(),tone=mode===1?ice:pearl;
 // 采用三次 B 样条，避免发尖在大幅转向时折出硬角。
 const padded=[P[0],P[0],...P,P[P.length-1],P[P.length-1]];
 const Q=t=>{
  const N=padded.length-3,j=Math.min(N-1,Math.floor(t*N)),s=t*N-j;
  const [a,b,c,d]=padded.slice(j,j+4);
  return a.map((v,k)=>(v*(1-s)**3+b[k]*(4-6*s*s+3*s**3)+c[k]*(1+3*s+3*s*s-3*s**3)+d[k]*s**3)/6)
 };
 const vec=typeof D==='function'?D:t=>D;
 const shape=t=>( .146+.873*ease(-.024,.178+.127*c,t))*(1-ease(.281,1,t))**.801;
 const r=(t,x,z)=>at(tone,.169+.397*t+.156*z+.129*(1-x*x)+.057*cos(9*x+6*t+n*3)+.071*m+shade*.621);
 const surf=g.sweep('Mane',bone,Q,vec,t=>w*shape(t),t=>h*shape(t),r,25+5*detail,12,
 {twist:t=>(.71+m*.34)*(t-.29)*cos(n*11),warp:(t,x,z,a)=>[x,z*(1+.128*cos(4*a+t*3))-.282*x*x]});
 if(g.lite)return;
 for(let j=0;j<(detail?3:1);j++){
  const delta=n*6+j*2.347,s=.52*sin(delta),ext=.024+.071*(.5+.5*cos(delta));
  const tangent=unit(sub(Q(1),Q(.969)));
  const drift=unit(cross(tangent,vec(.927)));
  const P=t=>{
   const u=.067+.93*t,a=s+.678*cos(delta+u*3.1),f=surf(u,a);
   return add(add(f,scale(vec(u),.0014+.05*h*sin(u*8.6))),scale(add(scale(drift,(.333*cos(delta)+.217*sin(t*4.74))*w*1.1),scale(tangent,ext)),ease(.613,1,t)))
  };
  g.wire('Silk',bone,P,t=>min(.0027,.043*w)*sin(PI*t)**.49,(t,x,y)=>at(tone,.621+.186*t+.052*y+.183*cos(delta)),20,4)
 }
}
export function grow(g){
 const {kid,high,head:p}=g,K=p.k;
 // 鬃根在枕后，两层发束沿不同曲线铺开，分束到发尖，保留负形。
 for(const d of sides){
  const dir=[d*.526,.061,.847];
  const B=(x,y,z)=>p(d*x,y,z);
  for(let i=0;i<24;i++){
   const j=i/23,t=j*PI,n=g.rand(),m=g.rand(),s=i%3,wind=.226+.444*j;
   const L=(kid?.404:high?.969:.922)*(.718+.34*m+.132*sin(i*54));
   const a=.273*cos(t),x=.143+.129*sin(t),w=.027+.071*n;
   const P=kid?[
    B(x*.71,a*.82,.095),B(x+.064,a*.979,.063),B(x+.127,a+.029+.037*n,-.021),
    B(x+.181,a+.039-.057*j,-.131-.086*m),B(x+.158+.027*m,a-.103*j+.022*sin(i),-.216-L*.274),
    B(x+.157-.061*cos(i*7),a-.134*j+.092*m,-.207-L*.581),B(x+.156+.111*n,a-.113+.126*n,-.247-L)]:
   [p(d*x*.71,.024+a*.82,.028),p(d*(x+.023),.012+a,-.099),p(d*(x+.139)-.038,a+.046-.087*j,-.185-L*.091),
    p(d*(x+.213)-.081-.142*j,a-.022-.189*j+.087*n,-.213-L*.217),
    p(d*(x+.206)-.158-.316*j,a-.123-.391*j+.093*n,-.249-L*.429),
    p(d*(x+.226)-.219-.436*j,a-.051-.563*j+.213*(m-.61),-.261-L*.616),
    p(d*(x+.231)-.326-.39*j,a-.176-.607*j+.229*(n-.53),-.31-L*.847),
    p(d*(x+.253)-.504-.466*j,a-.133-.837*j+.294*(n-.436),-.421-L)];
   const root=t=>blend('Head','Silk'+d,ease(.053,.774,t));
   lock(g,root,P,K*(kid?.058:.067)*(.661+.581*n),K*(kid?.031:.039),dir,.041+.072*m,s===1&&i%7===0?1:0,i%3);
  }
  // 贴面短鬃随颧骨后掠，颊部可见细碎绒毛。
  for(let i=0;i<17;i++){
   const u=i/16,q=g.rand(),h=.186-.329*u,r=.286+.036*sin(PI*u);
   const pth=kid?[B(.175,h,.168),B(.234,h-.006,.191),B(.293,h-.014,.206-.063*u),
     B(.342,h+.004-.013*u,.149),B(.374,h+.021-.056*u,.089),B(.445+.046*q,h+.092-.156*u,-.08-.101*q)]:
     [B(.121,h,.127),B(.199,h-.026,.173),B(.252,h-.037,.173-.044*u),
     B(r,h+.004-.051*u,.109),B(.371,h+.073-.107*u,.047),B(.431+.09*q,h+.133-.229*u,-.153-.16*q)];
   lock(g,'Head',pth,K*(.027+.019*q),K*.021,dir,.133,i%6===3?1:0,1)
  }
  if(kid)for(let i=0;i<10;i++){
   const t=i/9,q=g.rand(),a=.329-.181*t;
   const pts=[B(.128,a*.854,.176),B(.214,a*.755,.194),B(.289,a*.699,.161),B(.328,a*.65-.015,.071),B(.393+.064*q,a*.65+.057,-.033-q*.096)];
   lock(g,'Head',pts,K*.039,K*.028,dir,.131,i===7?1:0,0)
  }
 }
 for(let i=-13;i<=13;i++){
  const q=abs(i)/13,x=i*(kid?.017:.018),m=g.rand(),r=g.rand(),h=(kid?.414:.363)-.118*q+.126*m;
  const P=p.seq([[x*.43,kid?.241:.159,kid?.195:.147],[x*.798,(kid?.335:.275)-.041*q,kid?.229:.178],[x,h-.06,.106],[x*1.23-.031,h+.06*r,-.049],[x*1.424-.104,h+.071*r-.027,kid?-.18:-.306],[x*1.364-(kid?.066:.213),h+.094*m-.028,kid?-.334:-.501],[x*1.68-(kid?.11:.421),h+.069+.104*r,kid?-.381-.19*m:-.587-.29*r]]);
  lock(g,t=>blend('Head','Crest',ease(0,.62,t)),P,K*(.033+.029*m),K*.028,[0,.85,.569],.143,0,i%2)
 }
 if(!kid){
  // 长鬃越过左颈，卷向肩峰。用展示姿态的逆旋转定位，首尾保留不同骨骼权重。
  for(let i=0;i<29;i++){
   const t=i/28,a=g.rand(),b=g.rand(),c=g.rand(),w=.239+.316*(1-t),k=high?1:.962;
   const o=g.C(0);
   const P=[[.152,.184-.349*t,.391],[-.046,.256-.475*t,.203],[-.202,.239-.746*t,.197],
    [-.365,.174-.926*t-.119*a,.246],[-.546,.122-1.144*t+.135*b,.164+.152*c],
    [-.755,-.066-1.007*t+.126*a,.143+.238*b],[-.981+.112*a,-.128-1.019*t-.136*c,.21+.149*b],
    [-1.208-.251*b,-.016-1.204*t+.331*(c-.43),.17+.162*c]];
   const pts=P.map(([x,y,z],j)=>{
     const x1=j===0?.016:(x*(.79+.121*b)-.113*sin(a*8)*j/7);
     const Y=y+.134*sin(j*1.628+i*1.27)+.079*(b-.5),Z=z-.623-.026*a;
     const v=rotate(rotate([x1*k,Y*k,Z*k],[0,-.116,0]),[-.48,0,0]);
     return add(o,v)
   });
   lock(g,t=>blend('Head','Silk-1',ease(.064,.689,t)),pts,  .018+.039*a,.013+.012*b,[-.247,.273,.936],.133,i===15||i===26?1:0,i%2)
  }
 }
}
export function plumes(g){
 const {kid,high,C,surf,skin,F}=g;
 const end=C(21);
 for(let i=0;i<37;i++){
  const a=i/37*tau,t=.5+.5*cos(a),x=sin(a),z=cos(a),n=g.rand(),m=g.rand(),q=g.rand();
  const v=(kid?.627:high?1.057:1)*(.761+.428*n);
  const D=[.378*x,.772*sin(a),.78+.22*z];
  const point=(x,y,z)=>add(end,scale([x,y,z],v));
  const first=kid?12.5+2.641*n:16.888+1.466*q;
  const stream=.5+.5*sin(i*48.762),tide=.5+.5*cos(i*27.314);
  const pts=kid?[
   C(first),surf(first+1.049,PI+.68*x,.033*m),add(C(17),[.073*x,.088+.05*t,.107*z]),add(C(18),[.094*x,.072+.106*t,.116*z]),add(C(19),[.098*x,.079+.103*t,.144*z]),
   point(.166*x,.121*t+.047,.239*z),point(.192+.16*x,.076+.222*t,.256*z+.196),point(.494+.22*x,-.022+.194*t,.266*z+.263),point(.565+.29*x,-.072+.151*t,.251*z+.182)]
   :[C(first),surf(first+.737,PI+.61*x,.021+.038*t),add(C(19),[.053*x,.021+.045*x,.043*z]),
     add(C(20),[.126*x,.126*x+.029,.096*z]),
     point(.20*x,.044+.188*x,.14*z+.011),
     point(-.178+.191*x+.176*stream,-.051+.16*x,.186*z+.017),
     point(-.253+.28*x+.381*stream,-.214+.138*x+.187*q,.214*z+.021),
     point(-.158+.293*x+.503*stream,-.386-.119*n+.126*q+.147*x,.205*z+.076),
     point(.015+.59*x+.557*stream,-.467+.297*tide+.13*q,.161*z+.093),
     point(.115+.569*x+.589*stream+.157*m,-.428+.384*tide-.119*n,.213*z-.076)];
  const color=i%9===1||(x>.729&&stream>.69)?1:0;
  lock(g,u=>skin(first+(21-first)*ease(.01,.633,u)),pts,(.044+.055*n)*v,(.02+.027*m)*v,D,.036+.159*q,color,i%3)
 }
 if(kid){
  for(let i=0;i<25;i++){
   const j=i/24,m=g.rand(),z=g.rand(),s=i%3,dir=[-.493,.702,.451];
   const start=7.1+j*6.79;
   const pts=Array.from({length:6},(_,u)=>{
    const y=u/5,t=start+2.647*y;
    return add(C(t),scale([-.553-.242*z,.813-y*.373+.241*m,.449*z-.537],(.184-.06*j)*(.797+sin(y*2.82)*.338)+.13*y*y))
   });
   lock(g,t=>skin(start+2.627*t),pts,.032+.023*z,.027,dir,.102,s===2&&m>.771?1:0,1)
  }
 }else{
  for(let i=0;i<24;i++){
   const j=i/23,n=g.rand(),m=g.rand(),w=high?1:.912,h=high?1:.979;
   const pts=[[-.016,2.127,.254],[-.213,2.339-.148*j,.197],[-.438,2.457-.303*j,.158],
    [-.736,2.362-.278*j+.076*n,.17],[-1.064,2.248-.187*j+.187*m,.059],[-1.32,2.226-.371*j+.125*n,.033],[-1.527,2.186-.419*j+.134*m,.026],[-1.534-.29*m,2.109-.569*j+.259*n,.096-.132*n]].map(([x,y,z])=>[x*w,(y+.099*sin(i*2.39+7.61*x))*h+.118,z+.177*n+.01]);
   lock(g,t=>skin(6.719+3.21*t),pts,.024+.033*n,.014+.013*m,[-.321,.652,.684],.127,i===7?1:0,i%2)
  }
 }
}
