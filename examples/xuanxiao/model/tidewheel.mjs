/** 八川潮轮。尺寸以外环半径为单位，Y 方向按原画略收扁。
 *  三层分开建模。八卦、玉座与镂金边在关闭泛光时也必须可见。
 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,blend,sides,bell,sqrt,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {png} from './fiber.mjs';
const B='Wheel',R=1.008,E=.903;
const origin=[.125,3.857,-1.244],N=[0,0,1];
const silk=[0x944827,0xc27d31,0xedb34f,0xffdb82,0xfff0b5,0xffffef];
const metal=(t,x,z)=>at(silk,.421+.36*z-.105*x+.124*sin(7*t+2.4*x));
const cloison=(t,x,z)=>at(silk,.4+.216*z+.064*x+.121*cos(8*t));
const stone=[0x0b282a,0x0d5251,0x318476,0x6aaca0,0x93d1a5,0xd4edc5,0xfffdec];
const polar=(a,r,h=0)=>[origin[0]+sin(a)*R*r,origin[1]+cos(a)*R*r*E,origin[2]+h];
const tintGold=phase=>(t,x,z)=>at(silk,.433+.346*z+.197*x+.095*sin(tau*t*5+phase));
// 烟金光晕使用嵌入式渐隐纹理，面片和金片共用深度遮挡关系。
export function aureole(){
 const w=256,out=Buffer.alloc(w*w*4);
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const u=(x+.5)*2/w-1,v=(y+.5)*2/w-1,r=u*u+v*v;
  const idx=4*(y*w+x);out[idx]=out[idx+1]=out[idx+2]=255;
  out[idx+3]=Math.round(255*sat((.71*exp(-5.3*r)+.29*exp(-27*r))*ease(1,.69,r)));
 }
 return png(w,w,out);
}
function flare(g,bone,F,x,y,w,h,z,col){
 g.patch('WheelGlow',bone,4,16,(t,v)=>{
  const u=sin(tau*v)*t,a=cos(tau*v)*t;
  return [F(x+u*w,y+a*h,z),col,[u,.5+a*.5]]
 });
}
function faceAt(i){
 const a=tau*i/8,ex=unit([cos(a),-E*sin(a),0]),ey=[-ex[1],ex[0],0];
 const p=polar(a,1);
 return (x=0,y=0,z=0)=>[p[0]+ex[0]*x+ey[0]*y,p[1]+ex[1]*x+ey[1]*y,p[2]+z]
}
function border(g){
 // 圈内一层窄窄的青黛底，避免高亮云层吞没金纹。镂空处仍能透见背景。
 g.patch('WheelBand',B,256,8,(t,v)=>{
  const a=tau*t,b=tau*v,r=1+.0318*sin(b);
  return [polar(a,r,-.0046+.0021*cos(b)),at([0x050e1d,0x102338,0x234156],.382+.184*cos(27*a)+.139*cos(7*a)+.081*sin(71*a))]
 });
 // 细环在卦象的内缘收住。圆角宽度独立于平面细分。
 for(const [r,w,d] of [[1.033,.0067,0],[.968,.0063,0],[.653,.0028,-.012]]){
  g.wire('WheelMetal',B,t=>polar(tau*t,r,d),w,(t,x,z)=>at(silk,.563+.305*z+.133*sin(tau*t*9)+.138*x-(r<.7?.211:0)),243,9,N)
 }
 for(let i=0;i<8;i++){
  const a=i*tau/8,b=a+tau/8;
  const F=(x,y,h=0)=>polar((a+b)*.5+x,1+y,h);
  // 一节由双回纹、两朵云头和中央菱花相扣，根部藏进嵌玉的金座。
  for(const s of sides){
   const f=(x,y,z=.002)=>F(s*x,s*y,z);
   const trace=(P,w=.0037)=>g.wire('WheelScroll',B,P.map(p=>f(...p)),t=>w*(.41+.63*sin(PI*t)**.53),cloison,g.lite?16:27,6,N);
   trace([[.009,.002],[.042,.022],[.084,.018],[.109,.002],[.105,-.017],[.081,-.019],[.068,-.007],[.079,.004],[.088,-.003]],.0042);
   trace([[.073,.018],[.118,.019],[.153,-.003],[.169,-.016],[.196,-.016],[.212,-.002],[.201,.014],[.178,.012],[.183,.0],[.194,.0]]);
   trace([[.162,-.012],[.194,-.022],[.223,-.012],[.239,.012],[.263,.017],[.273,.004],[.261,-.007],[.253,-.001]],.0045);
   trace([[.222,-.016],[.25,-.021],[.277,-.016],[.285,.013],[.319,.024]],.0033);
   if(!g.lite){
    trace([[.032,.003],[.051,-.017],[.058,-.024],[.072,-.021]],.0024);
    trace([[.112,.01],[.136,-.017],[.152,-.019]],.0023);
    trace([[.223,.012],[.235,.018],[.243,.02]],.0021);
    for(const l of [.061,.146,.219,.292])g.oval('WheelScroll',B,f(l,.014*sin(46*l),.006),[.0051,.0046,.0032],0xffedb5,[],5,7)
   }
  }
  g.wire('WheelScroll',B,t=>F(.03*sin(t*tau),.021*cos(t*tau),.004),.0035,metal,22,6,N);
  for(const v of [-1,1])g.wire('WheelScroll',B,t=>F(.033*v*t,.019*(1-t)*v),.00261,cloison,9,5,N);
  g.oval('WheelMetal',B,F(0,0,.008),[.009,.008,.006],0xffeca7,[],8,10);
  // 以分寸短线引向每一个卦位，无外突的尖角。
  g.wire('WheelScroll',B,t=>polar(a,.558+.092*t,-.012),t=>.00234*ease(0,.52,t),cloison,10,5,N);
  if(!g.lite)for(const d of sides){
   g.wire('WheelMetal',B,t=>polar(a+.009*d*sin(t*PI),.619+.032*t,-.009),.00182,0xecc488,11,5,N)
  }
 }
}
// 具有倒角和厚度的爻。前后都是矩形亮面，暗边只占爻高约十分之一。
function tablet(g,F,left,right,y,h){
 const w=(right-left)/2,x=(left+right)/2;
 const depth=.0107,r=.0029;
 const loop=[[-w+r,-h],[-w,-h+r],[-w,h-r],[-w+r,h],[w-r,h],[w,h-r],[w,-h+r],[w-r,-h]];
 const steps=[[-depth-.001,.0006,.0001,0xffefb4],[-depth-.001,w-r,h-r,0xffe6a3],[-depth,w,h,0xd28a31],[depth*.69,w,h,0xe29732],[depth*.997,w-r*.44,h-r*.44,0xffdf83],[depth,w-r,h-r,0xfff1b6],[depth,w*.77,h*.69,0xffffed],[depth,.0006,.0001,0xfffde9]];
 // 轻量版保留金片的面宽和间距，避免丢失阴爻的开口。
 const held=g.thread;g.thread=true;
 g.patch('Rune',B,steps.length-1,8,(t,v,i,j)=>{
  const [z,width,height,k]=steps[i],[u,b]=loop[j];
  return [F(x+u*width/w,y+b*height/h,z),k]
 });
 g.thread=held;
}
function symbols(g){
 // 以外爻、中爻、内爻依次编码。最上方为三道断爻，相对两组逐爻相反。
 const gua=[0,3,6,5,7,4,1,2];
 for(let i=0;i<8;i++){
  const whole=faceAt(i),a=i*PI/4;
  const s=.264+.003*cos(2*a);
  const c=[0,-.218*R+(.015*cos(a*2)),0];
  const F=(x,y,z)=>whole(c[0]+x,c[1]+y,z);
  for(let j=0;j<3;j++){
   const h=.0126,y=(1-j)*.055;
   const breaks=gua[i]&(1<<j)?[[-s/2,s/2]]:[[-s/2,-.0136],[.0136,s/2]];
   for(const [p,q] of breaks){
    tablet(g,F,p,q,y,h);
    flare(g,B,F,(p+q)*.5,y,(q-p)*.888,.054,-.014,0xff9421)
   }
  }
  flare(g,B,F,0,0,.285,.219,-.017,0xe68c1c)
 }
}
function orb(g,i){
 const bone='Pearl'+i,F=faceAt(i),r=.085;
 g.bone(bone,B,F());
 // 近圆的拱面青玉，控制色层和细脉在顶面渐亮，背面保留同色水纹。
 const volume=(x,y,side=1,h=0)=>add(F(),[x*r,y*r,side*(.041*sqrt(max(.0,1-x*x-y*y))+h)]);
 g.oval('WheelJade',bone,F(),[r,r,.041],(x,y,z)=>{
  const u=x*sin(i*2.83)+y*cos(i*2.83),v=x*cos(i*2.83)-y*sin(i*2.83);
  const cloud=.5+.5*cos(u*16+3.1*sin(v*9.115)+2.17*cos(u*12.821+v*6.37));
  const fleck=sin(57*x+6*cos(29*y))*sin(37*y+3.2*cos(44*x));
  const a=.236+.283*y+.279*abs(z)+.099*cloud+.064*fleck+.039*cos(13.71*u+8.573*v);
  const shell=at(stone,a);
  return tint(shell,0xf4ffdf,.783*bell(x+.338,y-.578,.252,.133)+.312*bell(x-.265,y-.647,.293,.16))
 },[],32,52);
 // 双钩云纹在玉面上微微起伏。
 for(const side of (g.lite?[1]:[1,-1])){
  for(const d of sides){
   const hook=[[.053,.199],[.291,.353],[.573,.37],[.733,.166],[.614,-.003],[.446,.057],[.513,.171],[.61,.144]];
   const loop=[[.0,.141],[.207,.083],[.45,-.066],[.506,-.29],[.299,-.461],[.139,-.349],[.212,-.218],[.307,-.272]];
   for(const [j,pattern] of [hook,loop].entries()){
    const P=pattern.map(([x,y])=>volume(d*x,y,side,.0006));
    g.wire('WheelJade',bone,P,t=>r*(.021+.057*sin(t*PI)),(t,x,z)=>at(stone,.464+.158*z+.09*t+.127*(1-j)+.046*sin(8*t+i)),16,6,[0,0,side]);
   }
  }
  g.wire('WheelJade',bone,[volume(.0,-.543,side),volume(.097,-.389,side),volume(.016,-.069,side),volume(-.061,.193,side),volume(-.016,.286,side),volume(.135,.429,side)],t=>.0029*sin(t*PI), (t,x,z)=>at(stone,.553+.193*z+.1*t),18,6,[0,0,side]);
  g.oval('WheelJade',bone,volume(-.285,.623,side,.001),[.009,.0036,.0023],0xf3ffed,[0,.02,.312],7,11)
 }
 g.wire('WheelMetal',bone,t=>F(.089*sin(t*tau),.089*cos(t*tau),.0),.0067,tintGold(.473*i),51,9,N);
 g.wire('WheelMetal',bone,t=>F(.083*sin(t*tau),.083*cos(t*tau),.013),.0032,metal,51,7,N);
 for(const d of sides){
  g.wire('WheelMetal',bone,t=>F(0,d*(.068+.038*t),.013),t=>.0066*(1-t*t),metal,10,6,[1,0,0]);
 }
 flare(g,bone,F,0,0,.211,.211,-.044,0xf9aa42);
 flare(g,bone,F,0,.101,.048,.048,.0,0xf7a835);
 g.oval('WheelMetal',bone,F(0,.106,.005),[.006,.006,.003],0xffefc6,[],7,9)
}
export function halo(g){
 if(!g.high)return;
 g.bone(B,'Root',origin.slice());border(g);symbols(g);
 for(let i=0;i<8;i++)orb(g,i)
}
