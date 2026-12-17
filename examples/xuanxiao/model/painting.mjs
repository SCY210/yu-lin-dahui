/** 在脸部局部坐标里按毛流绘制底毛、眼线、银眉、胡须囊和口鼻的过渡。 */
import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round} from './core.mjs';
import {png} from './fiber.mjs';
const seed=()=>{
 let n=571817;
 return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
};
const byte=v=>max(0,min(255,round(v)));
export function irisMap(g){
 const N=g.lite?128:512,b=Buffer.alloc(N*N*4),rng=seed();
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(2*i+1)/N-1,y=(2*j+1)/N-1,r=hypot(x,y),a=Math.atan2(y,x);
  const ring=.179*sin(117*a+1.19*cos(r*10))+.052*cos(147*a+r*13)+.061*sin(48*a-r*4)+.04*sin(298*a);
  const spokes=(ring+.06*cos(r*84+sin(a*25)))*ease(.32,.68,r)*ease(1,.854,r);
  const v=.443+.434*y+.108*cos(7*r+.7)+spokes+(rng()-.5)*.061;
  let c=at([0x021127,0x07345d,0x037688,0x1de1dc,0x96fff0,0xf5fff2],v+(g.kid?.056:.238));
  c=tint(c,0x021526,ease(.838,.984,r));c=tint(c,0x5dfcff,.55*bell(r-.535,0,.032));
  for(let l=0;l<3;l++)b[(i+j*N)*4+l]=byte(c[l]);b[(i+j*N)*4+3]=255
 }
 return png(N,N,b)
}
