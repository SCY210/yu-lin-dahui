import {ropeOf} from '../domain/pet-capture-rules';

/** 缚灵索 results as the pages word them (app/pet-battle.tsx, lib/client/pet-news.ts). */
export type RopeRecord={result:'caught'|'broke'|'ward'|'taken';chance:number;kind?:string};
/** A chance as a percentage: whole numbers, and one decimal below 1% (the 夺灵索's 0.1%). */
export const ropePct=(chance:number)=>chance*100>=1?Math.round(chance*100):Number((chance*100).toFixed(1));
/** The battle record line, from the thrower's side (0) or the owner's (1). */
export function ropeLine(r:Pick<RopeRecord,'result'|'kind'>,side:0|1){
 const n=ropeOf(r.kind).name;
 return r.result==='taken'?(side===0?n+'把它夺为己有':'被'+n+'夺走，归对方所有'):r.result==='caught'?(side===0?n+'捆住了它':'被'+n+'捆走了'):r.result==='ward'?n+'被护主符挡下':n+'被挣断了';
}
/** The thrower's 结算 popup. */
export function ropeOutcome(r:RopeRecord,days:number,owner:string,pet:string){
 const n=ropeOf(r.kind).name;
 switch(r.result){
  case 'taken':return {title:'夺灵成功！',text:`千分之一的机缘！${owner} 的${pet}被${n}夺来，永久归你，已经放进你的储物戒。`};
  case 'caught':return {title:'捆住了！',text:`${n}捆住了 ${owner} 的${pet}，押在你座下 ${days} 天，可以携带它去打球，也可以提前放回。`};
  case 'ward':return {title:'被护主符挡下',text:`${owner} 带着护主符，${n}被挡下断开了。它 24 小时内会警觉。`};
  default:return {title:'没捆住',text:`${n}被 ${owner} 的${pet}挣断了。它 24 小时内会警觉，谁也不能再甩。`};
 }
}
