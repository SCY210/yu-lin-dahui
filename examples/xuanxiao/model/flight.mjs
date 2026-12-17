/** 玄霄的羽翼。三阶在同一套羽骨上建模，主飞羽、次飞羽、覆羽和顶缘绒羽彼此独立。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,blend,sides,bell,sqrt,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {blade} from './wing.mjs';
const ink=[0x132937,0x00515d,0x048797,0x00b8c2,0x26e6e2,0xb6fff3];
const white=[0x3c465e,0x7d8ca5,0xbac7dd,0xe2e9fa,0xfffcfa,0xfffefa];
// 每一根长翎有独立的背弓、硬轴、羽片和几处自然的羽缺。
function vane(g,bone,P,w,f,blue,quality,etched,seed){
 const dir=[0,0,f],size=t=>w*(.164+.876*ease(-.02,.315,t))*(1-ease(.401,1,t))**.589;
 const z=.5+.5*sin(seed*19.241),h=.5+.5*cos(seed*8.15);
 const section=(t,x,y)=>{
  const split=(t-.6)*.12,gal=.023*sin(t*47+seed*3.1)+.018*cos(t*72+seed);
  const slit=(.21*exp(-(((t-.58-.12*h)/.020)**2))+.155*exp(-(((t-.772-.043*z)/.016)**2)))*ease(.41,1,x);
  return [x*(1+gal-slit)+.055*x*x,y*.68-.953*x*x+.333*(1-abs(x))+.23*x+.91*split]
 };
 const surf=g.sweep('Feather',bone,P,dir,size,t=>size(t)*.187,(t,x,y)=>{
  const w=.227+.637*t+ .126*y+.133*(1-x*x)-.053*x+.039*cos(t*15+x*3+seed)+.083*(z-.5);
  const cf=at(white,w),cb=at(ink,.128+t*.593+.169*y+.063*cos(8*x)+.083*(h-.52)+.051*x+.067*sin(14*t+x*2));
  let col=tint(cf,cb,blue*(.671+.329*ease(.19,.62,t)));
  if(blue>.3)col=tint(col,0xe9ffec,.569*ease(.802,.991,t));
  return col;
 },quality?25:13,quality?14:10,{warp:section,twist:t=>(t-.491)*(.167+h*.337)});
 if(g.lite)return;
 if(quality||h>.41){
  g.wire('Silk',bone,t=>surf(.074+.901*t,.009*sin(t*5)),t=>w*(.023+.019*blue)*sin(PI*t)**.624,blue>.7?0xb5fffb:0xfffef9,quality?22:14,4);
 }
 if(blue>.391&&quality){
  for(const d of sides)for(let i=0;i<4;i++){
   const t0=.223+.161*i+.032*sin(3*seed),rise=.213+.077*sin(16.74*seed+9*i);
   const P=t=>{const a=lerp(t0,Math.min(.999,t0+rise),t),u=d*(.87+.652*t);
    const p=surf(a,u);
    return add(p,scale(sub(p,surf(a,0)),.158*ease(.301,1,t)))
   };
   g.wire('Silk',bone,P,t=>w*.017*sin(t*PI)**.443,0xdbfff8,12,4)
  }
 }
 if(etched)g.wire('Gold',bone,t=>surf(.394+.598*t,1.43*f),t=>w*.029*sin(t*PI)**.648,(t,x,y)=>tint(0xcc8f39,0xfff6bf,.54+.269*y+.103*t),18,5);
}
const shoulder=[[.061,-.09,.018],[.506,-.011,-.184],[.966,.335,-.229],[1.224,.665,-.166],[1.36,.988,-.154],[1.67,1.251,-.181],[2.217,1.573,-.289],[2.81,1.944,-.587]];
// 从背侧最外端到肘下的扇面边界。白翎盖在青色主飞羽根部，露出长度逐渐错开。
const tealTips=[
 [3.521,2.389,-.713],[3.58,1.937,-.747],[3.432,1.554,-.798],[3.324,1.257,-.768],
 [3.148,1.044,-.769],[2.944,.817,-.866],[2.922,.587,-.847],[2.643,.367,-.808],
 [2.523,.119,-.758],[2.294,-.106,-.698],[2.105,-.227,-.62],[1.849,-.423,-.564],[1.617,-.528,-.537]];
const boundary=[[.587,-.628,-.439],[.922,-.617,-.486],[1.289,-.598,-.554],[1.651,-.501,-.589],[2.031,-.133,-.662],[2.519,.336,-.697],[2.934,1.088,-.627],[3.203,1.83,-.581],[3.098,2.119,-.561]];
export function wings(g){
 const {kid,high,k}=g;
 for(const d of sides){
  const A='Wing'+d,B='Wrist'+d,C='Palm'+d;
  const connect=g.C(5),v=kid?.361:high?1:.831;
  // 幼崽在肩后收拢，成年呈高弧，化形两翼沿海面横向展开。
  function W(x,y,z){
   if(kid) return add(connect,[d*(.093+.294*x+.042*y),.149+.242*y-.035*x,.356*z-.143*x-.045+.326*ease(.24,1.3,x)]);
   const spread=ease(.12,1.81,x);
   const X=(x*d*(high?1.012:.716)+.374*(1-spread)+.043*d)*k;
   const Y=high?2.531+y-.048*x+.063*sin(2.07*x)+.026*d*x:2.48+.841*y+.178*x*ease(.8,2.331,x)-.392*ease(1.894,3.502,x);
   return [X,Y,k*(z-.07-.081*spread)]
  }
  const pt=(t)=>W(...curve(shoulder,t));
  g.bone(A,'S5',pt(0));g.bone(B,A,pt(2/7));g.bone(C,B,pt(4/7));
  for(let j=0;j<3;j++)g.bone('Fan'+d+'_'+j,C,pt(.631-.064*j));
  const bw=x=>x<1.064?blend(A,B,ease(.602,1.042,x)):blend(B,C,ease(1.064,1.416,x));
  g.sweep('Feather',t=>bw(curve(shoulder,t)[0]),pt,[0,0,1],t=>v*(.156-.091*t)*(1-t**4),t=>v*.127*(1-t*t),(t,x,z)=>at(white,.576+.188*z+.09*x*d),37,16);
  for(const [j,end] of tealTips.entries()){
   const t=j/12,[x,y,z]=end,o=curve(shoulder,.637-.349*t);
   const q=.095+.121*sin(PI*t),a=.06-.27*(1-t)**1.833;
   const p=[o,[lerp(o[0],x,.257)+.073,lerp(o[1],y,.237)+.091,o[2]-.083],
    [lerp(o[0],x,.519)+.133,lerp(o[1],y,.556)+a*.22+.018,lerp(o[2],z,.487)-.019],
    [lerp(o[0],x,.826)+.034*t,lerp(o[1],y,.843)-.057+.057*t+.029*sin(j*5.673),lerp(o[2],z,.836)+.034],[x,y,z]];
   const fan='Fan'+d+'_'+min(2,Math.floor(t*3));
   const bone=u=>blend(j<8?C:B,fan,ease(.093,.635,u));
   vane(g,bone,p.map(a=>W(...a)),(.208-.069*t+.014*cos(5*j))*v,1,1,true,high,j);
  }
  for(let i=0;i<13;i++){
   const u=i/12,o=curve(shoulder,.028+.299*u),q=.067*sin(i*2.087);
   const tip=curve(boundary,.012+.38*u);
   const [x,y,z]=tip;
   const P=[o,[lerp(o[0],x,.224)+.056,lerp(o[1],y,.377),o[2]-.064],
    [x-.086+.082*u,y+.157+q,z+.055],[x-.048+.067*u,y+q,z]];
   vane(g,()=>bw(o[0]),P.map(a=>W(...a)),(.095+.029*u)*v,1,.05+.237*u+.076*sin(i),true,high&&i%3===0,31+i)
  }
  for(const f of [1,-1])for(let row=0;row<(f<0?3:4);row++){
   if(g.lite&&row===2)continue;
   const N=[28,27,25,26][row];
   for(let i=0;i<N;i++){
    const u=i/(N-1),k=i+row*101,z=.5+.5*sin(k*77.1+3.44),h=cos(k*63.966);
    const o=curve(shoulder,.012+.722*u+.006*sin(61*u));
    const a=curve(boundary,.006+.968*u);
    const b=lerp(.842,.89,u)-.135*row+.073*h;
    const tip=mix(o,a,b);
    const X=tip[0]+.076*z,Y=tip[1]+.092*h+.027*u,Z=tip[2];
    const sh=(.047+.056*row)*f;
    const path=[[o[0]-.064,o[1]-.031,o[2]+sh*.24],
     [lerp(o[0],X,.254)+.061,lerp(o[1],Y,.239)+.017,o[2]+sh+.015*f],
     [lerp(o[0],X,.612)+.076*(1-u),lerp(o[1],Y,.62)-.062*u,lerp(o[2],Z,.598)+sh+.056*f],
     [lerp(o[0],X,.845)+.024*(1-u),lerp(o[1],Y,.842)-.061*u,lerp(o[2],Z,.834)+sh+.011*f],[X,Y,Z+sh]];
    const color=(row===0?.049+(i%6===1?.147:.02):.019);
    vane(g,()=>bw(o[0]),path.map(a=>W(...a)),v*(.113-.0107*row)*(.82+.344*sin(PI*u)+.073*h),f,color,row===0&&f>0,high&&row===0&&i%7===1,67+k)
   }
  }
  for(let j=0;j<22;j++){
   const u=j/21,[x,y,z]=curve(shoulder,.086+.686*u);
   const l=(.227+.173*u)*(.963+.152*sin(13.167*j)),r=l*(.959+.246*cos(8.47*j));
   vane(g,()=>bw(x),[W(x-.073,y-.007,z+.038),W(x+.056,y+.052,z+.031),W(x+l*.6,y+r*.49,z-.018),W(x+l,y+r,z-.066)],v*.059,1,.012,false,j%4===0,39+j);
  }
  if(high)gauntlet(g,W,bw,d,v,C)
 }
}
function gauntlet(g,W,bw,d,v,C){
 const normal=[0,0,1];
 const band=[[.234,.015,.013],[.622,.057,-.083],[.893,.306,-.076],[1.179,.576,.018],[1.269,.838,.036],[1.409,.983,.024],[1.576,1.141,.036]];
 const cuff=(x,y,z)=>W(x,y,z+.145);
 const U=(X,p)=>[X[0],X[1]+p,X[2]+.051];
 const bone=t=>bw(curve(band,t)[0]);
 blade(g,bone,band.map(a=>cuff(...a)),normal,.126*v,true);
 for(const side of sides){
  const lace=band.map(([x,y,z])=>cuff(x+side*.061,y-side*.064,z+.066));
  blade(g,bone,lace,normal,.027*v);
 }
 for(let i=0;i<7;i++){
  const t=.088+i*.108,[x,y,z]=curve(band,t),s=i%2?1:-1;
  const q=(a,b,u)=>cuff(x+a,y+b,z+u+.071);
  blade(g,()=>bw(x),[q(.014,0,0),q(.041+.047*s,.105-.051*s,.012),q(.108+.097*s,.163-.084*s,.022),q(.189+.147*s,.271-.11*s,.01)],normal,.034*v)
 }
 const X=(x,y,z=.0)=>cuff(1.347+x,.879+y,.14+z);
 const tips=[
 [[-.111,-.141],[-.092,.036],[-.13,.14],[-.202,.193],[-.268,.294],[-.246,.371]],
 [[-.151,-.076],[-.098,.114],[.002,.175],[.157,.159],[.24,.254],[.205,.395]],
 [[-.114,.037],[-.167,.135],[-.136,.211],[-.026,.285],[.016,.364],[.023,.473]],
 [[.012,.076],[.126,.077],[.238,.046],[.312,.091],[.366, .169],[.336,.194]],
 [[-.052,-.207],[.078,-.153],[.195,-.143],[.27,-.093],[.356,-.087]]];
 for(const p of tips)blade(g,C,p.map(a=>X(...a)),normal,.033*v);
 for(let i=0;i<3;i++){
  const t=i*.329;
  g.wire('Gold',C,u=>{
   const a=tau*(u*1.117+.011)+t,r=.112*(1-u*.877);
   return X(.012+r*sin(a)-t*.175,r*cos(a)-.291*t,.012)
  },u=>.011*v*(1-u**2),goldTone,25,6);
 }
 g.oval('Gem',C,X(.003,.007,.006),scale([.061,.078,.031],v),(x,y,z)=>at(jade,.507+.391*z-.24*y),[0,0,-.478*d],12,14);
 g.wire('Gold',C,t=>X(.066*sin(t*tau),.085*cos(t*tau),.021),.009*v,goldTone,26,6,normal);
}
