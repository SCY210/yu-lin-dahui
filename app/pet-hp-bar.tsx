/** 气血条（斗法回放、约战舞台、灵宠园、灵墟寻宝的妖兽战斗共用）。单独放着，斗法舞台不用为了它拉进整个斗法页面（2026-12-16）。
 * 样式在 app/pet-battle.css 的 .pb-hp。 */
const pct=(hp:number,max:number)=>max?Math.max(0,Math.min(100,Math.round(hp/max*100))):0;
/** `chip` (斗法舞台): a light bar stays behind for a moment where the 气血 was, so a hit shows how much it took. */
export function HpBar({hp,max,small,chip}:{hp:number;max:number;small?:boolean;chip?:boolean}){
 const p=pct(hp,max);
 return <div className={'pb-hp'+(small?' small':'')+(chip?' chip':'')} role="meter" aria-label="气血" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}>{chip&&<b className="pb-hp-chip" style={{width:p+'%'}}/>}<i className={p<=25?'low':p<=50?'mid':''} style={{width:p+'%'}}/></div>;
}
