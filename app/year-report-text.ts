import type {YearHelp,YearPair,YearReport} from '../lib/domain/year-report';

/** 年度总结每一屏的话（docs/YEAR_REPORT.md）。只写事实，不写俏皮话和感慨（宗主 2027-01-01） */
const parts=new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',weekday:'long'});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const count=(n:number)=>n<10000?String(n):new Intl.NumberFormat('en-US').format(n);
export function dateText(at:number,weekday=false){const p=Object.fromEntries(parts.formatToParts(at).map(x=>[x.type,x.value]));return `${p.month} 月 ${p.day} 日`+(weekday?` ${p.weekday}`:'')}
export const timeText=(at:number)=>clock.format(at);
export const dayText=(day:string)=>{const [,m,d]=day.split('-').map(Number);return `${m} 月 ${d} 日`};
export const hoursText=(minutes:number)=>minutes<90?` ${minutes} 分钟`:`约 ${Math.round(minutes/60)} 小时`;
const rate=(p:YearPair)=>p.wins/p.games;
/** 搭了几局、赢了几局 */
export const pairText=(p:YearPair,verb:'搭'|'交手')=>{
 const met=verb==='搭'?`搭 ${p.games} 局`:`交手 ${p.games} 局`;
 return p.wins===0?`${met}，一局没赢`:p.wins===p.games?`${met}，全赢`:rate(p)<.34?`${met}，只赢 ${p.wins} 局`:`${met}，赢 ${p.wins} 局`;
};
export const helpNames:Record<YearHelp['kind'],[string,string]>={scored:['录比分','场'],hosted:['开活动','场'],courts:['订场地','次'],balls:['买球','次'],guests:['带朋友来','位']};

export type YearPage='cover'|'first'|'days'|'games'|'best'|'worst'|'foes'|'three'|'realm'|'help'|'word'|'poster';
/** 每一屏停在长背景的哪个高度：0 是球场，1 是星空。没有的屏跳过，高度不变，画面和内容总对得上 */
export const altitude:Record<YearPage,number>={cover:0,first:.055,days:.165,games:.235,best:.315,worst:.455,foes:.545,three:.645,realm:.755,help:.85,word:.935,poster:1};
export function yearPages(r:YearReport):YearPage[]{
 const on:Record<YearPage,boolean>={cover:true,first:!!r.first,days:r.days.length>1,games:r.games>0,best:!!r.best,worst:!!r.worst||r.best!==undefined&&!!r.steady,foes:!!(r.nemesis||r.prey),three:[r.tight,r.sweet,r.rough].filter(Boolean).length>=2,
  // 一路往下掉的不画，没什么好看的
  realm:!!r.realm&&r.realm.high-r.realm.from>=15,help:r.help.length>0,word:true,poster:true};
 return (Object.keys(on) as YearPage[]).filter(p=>on[p]);
}
