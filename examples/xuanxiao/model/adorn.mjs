import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
import {wisp} from './silk.mjs';
import {blade} from './wing.mjs';
function feathers(g){
 const {kid,high,skin,F,surf,k,head:p}=g;
 for(let j=0;j<(kid?0:47);j++){
  const t=(kid?4.44:1.55)+j*(kid?.65:.379);
  const a=PI+(j%2?1:-1)*.612;
  const {p:pt,X,Z,T,r}=F(t),D=unit(sub(surf(t,a),pt));
  const size=(kid?.17:high?.32:.257)*(.53+.81*g.rand());
  const m=(n,w,x)=>add(surf(t+n,a,w),scale(X,x));
  const q=(j%2?1:-1)*.046;
  const L=[m(0,-.076,0),m(.17,.032,.011),m(.373,.227*size,q),m(.568,.275*size,q*.7),m(.839,.342*size,-q*.4)];
  wisp(g,u=>skin(t+.717*u),L,D,.22*r,.122*r,snow,.347,1)
 }
}
function pauldrons(g){
 const {high,kid,head:p,H}=g;
 if(kid)return;
 for(const d of sides){
  for(const fore of [true,false]){
   const id=(fore?'Fore':'Hind')+(d<0?'L':'R'),j=g.bones.find(x=>x.name===id+'Upper').p,b=g.bones.find(x=>x.name===id+'Wrist').p;
   const t=unit(sub(b,j)),r=unit(cross(t,[.183,.791,.418])),n=unit(cross(r,t));
   const V=(x,a,y=.0)=>add(mix(j,b,x),add(scale(r,(.136-.069*x+y)*sin(a)),scale(n,(.136-.069*x+y)*cos(a))));
   const joint=id+'Upper';
   for(let z=0;z<(high?5:3);z++){
    const u=.084+.119*z;
    for(let i=0;i<8;i++){
     const a0=(i+.5*(z%2))*tau/8;
     const pt=(a,v)=>V(u+v*(.18-.058*a*a),a0+.386*a,.014*v+.011*(1-a*a));
     g.patch('Scale',joint,5,8,(v,a)=>{
      const x=sin(a*tau),y=cos(a*tau);
      return [add(pt(x,v),scale(n,.003*y)),at(jade,.24+.401*v+.058*y)]
     });
     g.wire('Gold',joint,f=>pt(2*f-1,1),t=>.0036*sin(t*PI)**.49,goldTone,7,5)
    }
   }
   if(high){
    const P=[add(j,[.0,.026,.097]),add(j,[.015*d,.118,.123]),add(j,[d*.155,.169,.145]),add(j,[d*.221,.196,.112]),add(j,[d*.301,.298,.065])];
    blade(g,joint,P,[.316*d,.106,.939],.061);
    blade(g,joint,P.map(([x,y,z])=>[x-.021*d,y-.029,z+.033]),[0,0,1],.026,true);
    for(let i=0;i<2;i++){
     const a=i*.061;
     blade(g,joint,[add(j,[0,-.031,.109]),add(j,[.131*d,.047+a,.164]),add(j,[.216*d,.079+a,.132]),add(j,[.274*d,.151+a,.11])],[.173*d,0,.976],.026)
    }
   }
  }
  const horn=(x,y,z)=>p(d*x,y,z);
  for(let i=0;i<2;i++){
   const q=.034*i;
   blade(g,'Head',[horn(.142,.158,.068),horn(.221,.244+q,.031),horn(.299,.287+q,-.034),horn(.367,.356+q,-.122),horn(.454,.383+q,-.182)],[.539*d,.062,.827],.024*H);
  }
  for(let i=0;i<5;i++){
   const t=i*.035;
   g.oval('Gold','Head',horn(.208+t*.4,.26+t,.015-t),[.009,.012,.008],0xffda73,[],6,9)
  }
 }
}
export function adorn(g){
 feathers(g);pauldrons(g);
 if(g.kid){
  g.bone('Bubble','base',[.741,1.478,.434]);
  g.oval('GlassDrop','Bubble',[.741,1.478,.434],[.117,.12,.118],(x,y,z)=>tint(0x33b8da,0xeafffc,.287+.437*y+.30*(1-z)),[],22,32);
  g.oval('BubbleLight','Bubble',[.701,1.54,.528],[.011,.019,.009],0xedffff,[0,0,-.603],8,12);
 }
}
