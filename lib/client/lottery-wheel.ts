/** 宗主抽奖轮盘 (app/gift-lottery-wheel.tsx): the angle the wheel turns to, several turns and then the winner's slice
 * under the pointer at the top, a little off its middle (`jitter` between -0.5 and 0.5). */
export function wheelTarget(index:number,size:number,jitter:number,turns=6){
 const slice=360/size;return turns*360+(360-(index+0.5)*slice)+jitter*slice*0.7;
}
