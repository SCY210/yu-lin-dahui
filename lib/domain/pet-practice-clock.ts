/** 只保存练习次数攒满的时刻。再次开局延长一格，不重置已经走过的时间。 */
export const practiceCap=3;
export const practiceMinutes=10;
export const practiceStep=practiceMinutes*60000;

export function practiceState(fullAt=0,now=Date.now()){
 const missing=Math.min(practiceCap,Math.max(0,Math.ceil((fullAt-now)/practiceStep)));
 return {left:practiceCap-missing,cap:practiceCap,next:missing?fullAt-(missing-1)*practiceStep:null,fullAt};
}

export function practiceCountdown(next:number,now:number){
 const seconds=Math.max(0,Math.ceil((next-now)/1000));
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
