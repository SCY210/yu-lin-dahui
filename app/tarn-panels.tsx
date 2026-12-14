import {useState} from 'react';
import {PetMark} from './pet-mark';
import * as T from '../lib/domain/tarn';
import {deepZones,hiddenCounter} from '../lib/domain/tarn-depths';
import {offers} from '../lib/domain/tarn-exchange';
import type {useTarn} from './use-tarn';
type Game=ReturnType<typeof useTarn>;
type Panel={g:Game;back:()=>void};
const stages:Record<string,string>={baby:'幼崽',adult:'成年',ascend:'化形'};

export function Roster({g,lead,ally,change,back}:Panel&{lead?:T.RosterPet;ally?:T.RosterPet;change:(lead:string,ally:string)=>void}){
 const [helper,setHelper]=useState(false);
 const chosen=helper?ally:lead;
 function pick(id:string){
  if(helper&&lead)change(lead.id,id);
  if(!helper)change(id,ally?.id===id?lead?.id??'':ally?.id??'');
 }
 return <>
  <div className="ty-switch"><button aria-pressed={!helper} onClick={()=>setHelper(false)}>主战灵宠</button><button aria-pressed={helper} onClick={()=>setHelper(true)}>协战 · 可不带</button></div>
  <div className="ty-scroll">
   {helper&&<button className="ty-row" aria-pressed={!ally} onClick={()=>pick('')}>单宠出战</button>}
   {g.pets.filter(p=>!helper||p.id!==lead?.id).map(p=><button key={p.id} className="ty-row" aria-pressed={chosen?.id===p.id} onClick={()=>pick(p.id)}>
    <PetMark kind={p.kind} stage={p.stage} size="entry"/><span><b>{p.name}</b> · {stages[p.stage]} Lv.{p.level}
    <small>{helper?'协战一次 · '+T.assist(p).name:p.moves.map(m=>m.name+' '+m.lv+'级').join(' / ')}</small></span><i>{p.id===chosen?.id?'✓':''}</i>
   </button>)}
   {!g.pets.length&&<p>灵蛋破壳后，就能携自己的灵宠入潭。</p>}
  </div>
  <p className="ty-note">沿用斗法配招。所有主动招都在冷却时，会临时出现本能普攻。</p>
  <button className="ty-main" onClick={back}>定下阵容</button>
 </>;
}
export function Rewards({g,back}:Panel){
 const [tab,setTab]=useState(0),p=g.progress,prize=g.rewards;
 return <>
  <div className="ty-switch">{['通关掉落','保底与养成','入潭规矩'].map((x,i)=><button key={x} aria-pressed={tab===i} onClick={()=>setTab(i)}>{x}</button>)}</div>
  <div className="ty-scroll">
   {tab===0?<><div className="ty-sheet">
    <div className="ty-grid"><span>难度</span><span>基础月羽</span><span>有加赠时</span><span>必得羽印</span></div>
    {T.zones.map((z,i)=><div key={z.name} className="ty-grid"><strong>{z.name}</strong><b>{prize.base[i]}</b><b>{prize.base[i]+prize.daily}</b><span>{prize.marks[i]} 枚</span></div>)}
    <small>额外掉落 1 枚羽印的概率为{T.zones.map((z,i)=>z.name+' '+prize.chance[i]+'%').join('、')}。</small>
   </div><div className="ty-sheet"><h3>每日加赠 · 剩余 {p.bonus} 次</h3>
    <p>每天不限局数。加赠每天增加 3 次，最多存 9 次。{prize.daily?`通关自动用 1 次，多得 ${prize.daily} 月羽。次数用完仍有基础掉落。`:'当前加赠为零，不消耗次数。'}</p>
    <p>每次选「引潮」让后续敌人伤害提高 25%，通关加 {prize.risk} 月羽。两次引潮出现蚀月螭，胜后共加 {prize.risk*2} 月羽、{prize.doubleMarks} 枚羽印。</p>
   </div></>:tab===1?<><div className="ty-sheet"><h3>月羽天轮 · {p.owned.includes('luna')?'已获得':T.total(p)>=prize.lunaPity?'下次通关必得':T.total(p)+' / '+prize.lunaPity}</h3>
    <p>每次通关有 {prize.lunaChance}% 机会获得永久光环，累计第 {prize.lunaPity} 胜必得。难度共用，失败不会清零。</p><progress value={Math.min(prize.lunaPity,T.total(p))} max={prize.lunaPity}/></div>
    <div className="ty-sheet"><h3>六种羽印 · 最多佩戴两枚</h3>
    <p>每次等概率抽 1 枚。同款累计 1、5、15 枚升到一、二、三阶。未集齐前连出 3 枚重复，下一枚必出缺少的种类。</p>
    <p>满阶再出同款，每枚换成 {prize.overflow} 月羽。羽印只在潭内生效，月羽不能换回灵兽币。</p></div>
    <div className="ty-sheet"><h3>月渊 · 九回合破月</h3><p>首领气血 800，隐藏首领 860。每次落羽都会引动两枚羽印，每枚按阶额外造成 6 / 48 / 72 点伤害。第 9 回合结束仍未击败首领即落败。</p></div>
    {deepZones.map(d=><div key={d.name} className="ty-sheet"><h3>{d.name} · {d.title}</h3>
     <p>{d.hint}{d.beats[d.release]}额外造成 {d.bonus} 点伤害。首领气血 {d.boss[0]}，隐藏首领 {d.boss[1]}，限 {T.moonTurns} 回合。羽印破月与月渊相同。对隐藏首领连招再加 {hiddenCounter} 点。</p>
    </div>)}
    </>:<><div className="ty-sheet"><h3>三波共用一次入场</h3>
    <p>确认入潭扣 10 灵兽币。成功、失败或主动放弃后，全部难度共用 15 分钟冷却。失败或放弃不退费、没有掉落，不消耗加赠。</p>
    <p>返回斗法保留进度，继续不再收费。试炼和教程免费，不计奖励或冷却，不影响灵宠园气血与斗法战绩。</p></div>
    <div className="ty-sheet"><h3>水镜与潮汐</h3>
    <p>保留本人的招式和等级，伤害、治疗与特殊效果按副本折算。每波敌人的气血和攻击略有变化。深潭会拉近攻血差距，招式治疗减半，普通减伤上限 15%，回羽、落羽仍能完全挡住重击。</p>
    <p>引潮后，回羽还能按难度回复 {T.undertow.join(' / ')} 点气血。每日潮汐与加赠按马德里时间零点更新。</p></div></>}
  </div>
  <button className="ty-main" onClick={back}>回到潭边</button>
 </>;
}
export function Stamps({g,back}:Panel){
 const p=g.progress;
 const [eq,setEq]=useState(p.equipped),[aura,setAura]=useState(p.aura);
 const [tab,setTab]=useState(false);
 const items=[...T.shop.filter(x=>!x.limit),{id:'luna',name:'月羽天轮'}];
 function toggle(i:number){setEq(l=>l.includes(i)?l.filter(k=>k!==i):l.length<2?[...l,i]:l)}
 return <>
  <div className="ty-switch"><button aria-pressed={!tab} onClick={()=>setTab(false)}>羽印 · {eq.length}/2</button><button aria-pressed={tab} onClick={()=>setTab(true)}>出场光环</button></div>
  <div className="ty-scroll">{tab?<>{items.map(x=><button key={x.id} className="ty-row" disabled={!p.owned.includes(x.id)} aria-pressed={aura===x.id} onClick={()=>setAura(aura===x.id?'':x.id)}>
   <i>◎</i><b>{x.name}</b><span>{aura===x.id?'已佩戴':p.owned.includes(x.id)?'佩戴':x.id==='luna'?'通关掉落':g.exchange.items.some(item=>item.id===x.id)?'小筑兑换':'暂未上架'}</span></button>)}</>:
   <div className="ty-seals">{T.seals.map((v,i)=>{
    const lv=T.rank(p.counts[i]),on=eq.includes(i);
    return <button key={v.name} disabled={!lv||!on&&eq.length>=2} aria-pressed={on} onClick={()=>toggle(i)}>
     <b>{v.name} {on?'✓':''}</b><small>{lv?lv+' 阶 · '+p.counts[i]+'/'+(lv===1?5:15):'尚未获得'}</small>
     <span>{v.what} +{v.v[Math.max(0,lv-1)]}</span>
    </button>;
   })}</div>}
   <p className="ty-note">{tab?'光环只改变潭内出场效果。':'点已选羽印可卸下。每次落羽对月渊及后两境首领额外造成 '+eq.reduce((s,i)=>s+T.moonResonance[T.rank(p.counts[i])],0)+' 点伤害。'}</p>
  </div>
  <button className="ty-main" disabled={g.busy} onClick={()=>{if(!T.total(p))back();else void g.manage({type:'wear',equipped:eq,aura}).then(ok=>{if(ok)back()})}}>{T.total(p)?'保存佩戴':'回到潭边'}</button>
 </>;
}
export function Store({g,back}:Panel){
 const p=g.progress,exchange=g.exchange;
 const [choice,setChoice]=useState<{item:typeof T.shop[number];revision:number;week:number}>();
 const [notice,setNotice]=useState(''),[tab,setTab]=useState(false);
 if(choice){
  const {item,revision,week}=choice;
  if(!g.busy&&(revision!==exchange.revision||week!==p.week))return <div className="ty-buy">
   <p role="alert">货架或兑换周次已更新，未扣月羽，请重新选择。</p>
   <button className="ty-main" disabled={g.busy} onClick={()=>setChoice(undefined)}>查看新货架</button>
  </div>;
  const confirm=()=>void g.manage({type:'buy',id:crypto.randomUUID(),week,item:item.id,price:item.price,exchangeRevision:revision})
   .then(ok=>{setNotice(ok?item.name+' 已兑换':'');setChoice(undefined)});
  return <div className="ty-buy"><h2>{item.name}</h2><p>消耗 {item.price} 月羽，剩余 {p.coins-item.price} 月羽。</p>
   <p>{item.limit?'兑换后放入储物戒，本周还可换 '+(item.limit-(p.used[item.id]??0)-1)+' 次。':'永久拥有，仅在潭中展示。'}</p>
   <button disabled={g.busy} className="ty-main" onClick={confirm}>确认兑换</button>
   <button disabled={g.busy} onClick={()=>setChoice(undefined)}>暂不兑换</button></div>;
 }
 const list=offers(exchange).filter(x=>tab?!x.limit:x.limit);
 return <>
  <div className="ty-switch"><button aria-pressed={!tab} onClick={()=>setTab(false)}>每周补给</button><button aria-pressed={tab} onClick={()=>setTab(true)}>永久光环</button></div>
  {g.exchangeError?<p role="alert" className="ty-warn">{g.exchangeError}</p>:notice&&<p role="status">{notice}</p>}
  <div className="ty-scroll">{!list.length&&<p className="ty-note">本栏暂未上架奖励。</p>}{list.map(x=>{
   const full=x.limit?(p.used[x.id]??0)>=x.limit:p.owned.includes(x.id);
   return <div key={x.id} className="ty-row"><i>{x.limit?'✧':'◎'}</i><span><b>{x.name}</b><small>{x.limit?'本周已换 '+(p.used[x.id]??0)+' / '+x.limit:'潭内出场光环'}</small></span>
    <button disabled={full||p.coins<x.price||g.busy} onClick={()=>setChoice({item:x,revision:exchange.revision,week:p.week})}>{full?x.limit?'本周已满':'已拥有':x.price+' 月羽'}</button></div>;
  })}<p className="ty-note">{tab?'月羽天轮仅由首领掉落。':'每周一马德里时间零点重置限额。月羽余额保留。'}</p></div>
  <button className="ty-main" onClick={back}>回到潭边</button>
 </>;
}
