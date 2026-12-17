/** 本地引路只使用已收到的世界状态。没有新的接口、计时任务或发奖入口。 */
import {bagCap,cropIds,crops,fruitAffinity,gameIds,games,itemName,marks,pillIds,pills,plotSpots,seedKey,sellSeeds,sites,zones,
 type BagKey,type CropId,type GameId,type PillId,type SiteId,type WorldStatus} from './pet-world';

export type Goal='explore'|'feed'|'forage'|PillId;
export const goals:Goal[]=['explore','feed','forage',...pillIds];
export const goalTitle=(g:Goal)=>g==='explore'?'找地标':g==='feed'?'喂随行灵宠':g==='forage'?'今日采集':'炼'+pills[g].name;
export type Stop={kind:'site'|'mark'|'forage'|'plot';id:string|number;x:number;y:number};
export type Guide={label:string;detail:string;stop?:Stop;ready?:'bag'|'feed';done?:boolean};
const have=(s:WorldStatus,k:string)=>s.bag[k as BagKey]??0;
const note=(label:string,detail:string):Guide=>({label,detail});
const site=(id:SiteId,detail:string):Guide=>{
 const p=sites[id];return {label:p.game?zones[p.zone].name+' · '+p.name:p.name,detail,stop:{kind:'site',id,x:p.x,y:p.y}};
};
const land=(i:number,detail:string):Guide=>({label:'灵田 · 第 '+(i+1)+' 块',detail,stop:{kind:'plot',id:i,...plotSpots[i]}});
export function roomFor(s:WorldStatus,k:PillId){
 const p=s.potions;
 return Math.max(0,(k==='wisdom'?p.wisdomMax:p.healMax)-(p[k]??0));
}
export function batchLimit(s:WorldStatus,k:PillId){
 const material=Object.entries(pills[k].recipe).map(([v,n])=>Math.floor(have(s,v)/n));
 return Math.max(0,Math.min(roomFor(s,k),s.rules.brew[k]-s.brewed[k],...material));
}
export function feedLimit(s:WorldStatus,crop:CropId){
 const pet=s.pets.find(p=>p.id===s.petId);
 if(!pet||pet.capped||!crops[crop].affinity)return 0;
 return Math.max(0,Math.min(have(s,crop),s.rules.fedPerDay-pet.fed,Math.ceil((pet.remaining??Infinity)/fruitAffinity(crop,pet.elements))));
}
function landmark(id:string,detail:string):Guide{
 const m=marks.find(a=>a.id===id)!;
 return {label:zones[m.zone].name+' · 地标',detail,stop:{kind:'mark',id:m.id,x:m.x,y:m.y}};
}
function collect(st:WorldStatus,id?:string):Guide{
 const available=st.forage.filter(s=>!s.taken);
 const item=id?available.find(f=>f.id===id):available.find(f=>!f.held||Object.entries(f.held).every(([k,n])=>have(st,k)+n<=bagCap));
 if(!item)return available.length?note('先腾出背包','采集点的物品会留到今天结束'):!st.zones.includes('mist')?landmark(st.zones.includes('cave')?'c2':'b3','解锁雾谷后还有两个采集点'):{...note('今日采集完成','明天再来吧'),done:true};
 return {label:zones[item.zone].name+' · 采集',detail:item.held?'取回留在原处的材料':'沿指引走到采集点，按互动',stop:{kind:'forage',id:item.id,x:item.x,y:item.y}};
}
function fields(s:WorldStatus,c:CropId,now:number):Guide|null{
 const plots=s.plots.map((p,i)=>({p,i})).filter(t=>t.p?.crop===c).sort((a,b)=>a.p!.ready-b.p!.ready);
 const first=plots[0];
 if(!first)return null;
 const p=first.p!;
 if(p.ready<=now)return have(s,c)+crops[c].yield>bagCap?note('背包已满',crops[c].name+'还在田里，请先腾出位置'):site('basket',crops[c].name+'熟了，去收获筐一起收');
 if(plots.some(x=>!x.p!.watered))return site('well','到水井浇水，剩余时间减少 25%');
 const minutes=Math.ceil((p.ready-now)/60000);
 return land(first.i,crops[c].name+'还有 '+(minutes>=60?Math.floor(minutes/60)+' 小时 ':'')+(minutes%60?minutes%60+' 分':'')+'成熟');
}
function sow(s:WorldStatus,c:CropId):Guide|null{
 const empty=s.plots.findIndex(p=>!p);
 if(empty<0)return null;
 if(have(s,seedKey(c)))return land(empty,'选择'+crops[c].name+'种子，可一次种多块');
 if(sellSeeds.includes(c)&&s.balance>=s.rules.seeds[c])return site('shop','购买'+crops[c].name+'种子，每颗 '+s.rules.seeds[c]+' 灵兽币');
 return null;
}
function play(s:WorldStatus,g:GameId,detail:string):Guide{
 if(g==='dig'&&!s.zones.includes('cave'))return landmark('b3','先找竹林深处的洞口');
 return site(g,detail+' · 今日剩 '+Math.max(0,s.rules.gamesPerDay-(s.games[g]??0))+' 次');
}
export function worldGuide(s:WorldStatus,goal:Goal,now:number):Guide{
 if(goal==='explore'){
  if(!s.zones.includes('cave'))return landmark('b3','先去竹林深处，找通往古洞的石壁');
  if(!s.zones.includes('mist'))return landmark('c2','古洞里有辆旧矿车，藏着雾谷路引');
  const next=marks.find(m=>!s.marks.includes(m.id));
  return next?landmark(next.id,'探索图录 '+s.marks.length+'/'+marks.length+'，走近查看地标'):{...note('山海行者','已经找到全部地标'),done:true};
 }
 if(goal==='forage')return collect(s);
 if(goal==='feed'){
  const pet=s.pets.find(p=>s.petId===p.id);
  if(!pet)return note('先孵一只灵宠','回灵宠园把已破壳的灵宠放进背包');
  if(pet.capped||pet.fed>=s.rules.fedPerDay)return {...note(pet.capped?'已达培养上限':'今日已喂满','可更换随行灵宠'),ready:'feed'};
  const list=cropIds.filter(c=>crops[c].kind==='fruit');
  const fruits=list.filter(c=>feedLimit(s,c)>0).sort((a,b)=>fruitAffinity(b,pet.elements)-fruitAffinity(a,pet.elements));
  if(fruits.length)return {label:'喂'+pet.name,detail:'已有'+crops[fruits[0]].name+'，可以直接喂',ready:'feed'};
  const planted=list.map(c=>fields(s,c,now)).filter((v):v is Guide=>!!v);
  const target=planted.find(g=>g.stop?.id==='basket')??planted[0];
  if(target)return target;
  const preferred=list.find(c=>fruitAffinity(c,pet.elements)>(crops[c].affinity??0))??'zhuyan';
  if(!s.plots.includes(null)&&s.plots.some(p=>p&&p.ready<=now&&have(s,p.crop)+crops[p.crop].yield<=bagCap))return site('basket','先收下成熟作物，腾出空地');
  return sow(s,have(s,seedKey(preferred))?preferred:list.find(c=>have(s,seedKey(c))>0)??preferred)??note('暂时没有果子','可以先采集种子，等灵田有空位再种');
 }
 const k=goal,p=pills[k];
 if(s.rules.brew[k]<=s.brewed[k])return note('本周已炼满','周一零点重置');
 if(!roomFor(s,k))return note('暂时放不下','先用掉一些储物戒里的'+p.name);
 const missing=Object.entries(p.recipe).filter(([item,n])=>have(s,item)<n);
 if(!missing.length)return site('alchemy','材料已齐，回村炼'+p.name);
 const sources:Record<string,GameId>={fish:'fish',goldfish:'fish',dust:'bug',stone:'dig',iron:'dig',chizhi:'herb',huanhun:'herb',yuehua:'herb'};
 const choices:Guide[]=[];
 for(const [item,n] of missing){
  const shortage='还差 '+(n-have(s,item))+' 份'+itemName(item);
  const parcel=gameIds.find(g=>haveParcel(s,g,item));
  if(parcel)return {label:'背包 · 暂存',detail:'先领取'+itemName(item),ready:'bag'};
  const c=cropIds.find(id=>id===item);
  if(c){
   const farm=fields(s,c,now);if(farm?.stop?.id==='basket')return farm;
   const spot=s.forage.find(f=>!f.taken&&(f.held?f.held[c]:c==='wudao'?f.zone==='flower':c==='chizhi'||c==='huanhun'?f.zone==='bamboo'||f.zone==='mist':false));
   if(spot)return collect(s,spot.id);
   if(farm)choices.push(farm);
   else{const seed=sow(s,c);if(seed)choices.push(seed)}
  }
  const game=sources[item];
  if(game&&!s.parcels?.[game]&&(s.games[game]??0)<s.rules.gamesPerDay){
   const rare=item==='iron'||item==='goldfish'||item==='yuehua';
   return play(s,game,shortage+(rare?'，高分有机会获得':''));
  }
  if(game&&s.parcels?.[game])choices.push({label:'先处理暂存',detail:games[game].name+'还有物品待领',ready:'bag'});
 }
 return choices[0]??note('今天暂时凑不齐',missing.map(([i,n])=>itemName(i)+' ×'+(n-have(s,i))).join('、')+'，可先追踪其他目标');
}
function haveParcel(s:WorldStatus,g:GameId,k:string){return (s.parcels?.[g]?.items[k as BagKey]??0)>0}
