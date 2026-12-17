import {PI,abs,tau,sin,cos,min,max,sat,lerp,scale,add,sub,unit,cross,curve,ease,tint,rotate,at,coal,gold,sea,blend,plait,sides,chain,bell,pow,frame,sqrt,hypot,floor,round,exp,mix,jade,snow,brass,goldTone} from './core.mjs';
// 沿弧线抛光的金箔和玉饰。
export function blade(g,bone,P,dir,w,crystal=false){
 const shape=t=>(.056+.967*ease(0,.274,t))*(1-ease(.291,1,t))**.54;
 const surface=g.sweep(crystal?'Gem':'Gold',bone,P,dir,t=>w*shape(t),t=>w*.44*shape(t),
 (t,x,y)=>at(crystal?jade:brass,(crystal?.189:.316)+.211*y+.138*cos(12*x)+.081*sin(11*t)),21,12,
 {warp:(t,x,y)=>[x,y*(1-.666*abs(x))]});
 for(const s of sides)g.wire('Gold',bone,t=>surface(t,.96*s),t=>w*.079*shape(t),goldTone,23,6,dir)
}
