import {useEffect,useRef,useState} from 'react';
import {exchangeGoods,exchangeIds,exchangeLimits,initialTarnExchange,permanent,suggestedOffer,type ExchangeId,type ExchangeItem,type TarnExchange} from '../lib/domain/tarn-exchange';
import {fiveRewards,prizeLimits,rewardPreview,type TarnRewards} from '../lib/domain/tarn-rewards';
import {zoneNames as zones} from '../lib/domain/tarn-depths';
import type {CardContext} from './match-card';
import './tarn-editor.css';

type Props={saved?:TarnRewards;exchange?:TarnExchange;open:CardContext['open'];busy:boolean;close:()=>void};
type Row='base'|'marks'|'chance';
type Field=Exclude<keyof TarnRewards,Row|'revision'>;
const labels:Record<Field,string>={daily:'每次加赠月羽',risk:'每次引潮多给月羽',doubleMarks:'双引潮多给羽印',overflow:'满阶重复折为月羽',lunaChance:'天轮掉率（%）',lunaPity:'天轮保底胜场'};
const fields=Object.keys(labels) as Field[];
const limit=(id:Field)=>id==='doubleMarks'?prizeLimits.marks:id==='lunaChance'?prizeLimits.percent:id==='lunaPity'?prizeLimits.pity:prizeLimits.moon;
const valid=(v:number,max:number,min=0)=>Number.isInteger(v)&&v>=min&&v<=max;

export default function TarnEditor({saved:original,exchange=initialTarnExchange,open,busy,close}:Props){
 const saved=fiveRewards(original);
 const [edit,setEdit]=useState(saved),[tab,setTab]=useState(0);
 const panel=useRef<HTMLElement>(null);
 useEffect(()=>{panel.current?.scrollIntoView({block:'start',behavior:'auto'})},[]);
 function number(label:string,value:number,set:(n:number)=>void,max:number,min=0){
  return <input aria-label={label} type="number" step={1} min={min} max={max} inputMode="numeric"
   value={Number.isFinite(value)?value:''} aria-invalid={!valid(value,max,min)} disabled={busy}
   onChange={e=>set(e.currentTarget.valueAsNumber)}/>;
 }
 function cell(id:Row,i:number,label:string,max:number){
  return number(zones[i]+label,edit[id][i],n=>{
   const values=edit[id].slice();values[i]=n;setEdit({...edit,[id]:values});
  },max);
 }
 const okay=edit.base.every(v=>valid(v,prizeLimits.moon))&&edit.marks.every(v=>valid(v,prizeLimits.marks))&&
  edit.chance.every(v=>valid(v,100))&&fields.every(id=>valid(edit[id],limit(id),id==='lunaPity'?1:0));
 const same=fields.every(id=>edit[id]===saved[id])&&zones.every((_,i)=>edit.base[i]===saved.base[i]&&edit.marks[i]===saved.marks[i]&&edit.chance[i]===saved.chance[i]);
 function ask(){
  if(!okay||same||busy)return;
  const lines=zones.map((name,i)=>name+' '+edit.base[i]+' 月羽、'+edit.marks[i]+' 枚羽印，另有 '+edit.chance[i]+'% 机会多得一枚');
  open('确认调整落羽潭奖励','petTarnRewards',{},[],()=>edit,
   lines.join('。')+'。'+fields.map(id=>labels[id]+' '+edit[id]).join('，')+'。下一次正式入潭起对所有玩家生效，已入潭的对局仍按原设置结算。');
 }
 return <section ref={panel} className="tarn-editor" aria-label="调整落羽潭奖励">
  <div className="te-head"><b>落羽潭奖励</b><button type="button" className="ghost" onClick={close}>收起</button></div>
  <div className="te-tabs" role="group" aria-label="奖励设置">
   {['五境掉落','加赠与引潮','永久光环','月羽兑换'].map((name,i)=><button type="button" key={name} onClick={()=>setTab(i)} aria-pressed={tab===i}>{name}</button>)}
  </div>
  <ExchangeEditor key={exchange.revision} saved={exchange} open={open} busy={busy} active={tab===3}/>
  {tab!==3&&<>
  {tab===0?<><div className="te-table">
    <strong>难度</strong><span>基础月羽</span><span>保底羽印</span><span>加一枚 %</span>
    {zones.map((z,i)=><div className="te-line" key={z}><b>{z}</b>
     {cell('base',i,'基础月羽',prizeLimits.moon)}{cell('marks',i,'保底羽印',prizeLimits.marks)}{cell('chance',i,'额外一枚概率',prizeLimits.percent)}
    </div>)}
   </div><small>羽印保底 0–10 枚，额外掉落概率 0–100%。</small></>:
   <><div className="te-settings">{fields.slice(tab===1?0:4,tab===1?4:6).map(id=><label key={id}><span>{labels[id]}</span>
    {number(labels[id],edit[id],n=>setEdit({...edit,[id]:n}),limit(id),id==='lunaPity'?1:0)}</label>)}</div>
    <small>{tab===1?'每天补 3 次加赠，最多攒 9 次。加赠设为零时不消耗次数。':'月羽天轮 · 掉率 0–100%，保底 1–500 胜。保留累计进度和已有光环。'}</small></>}
  {okay?<div className="te-preview" aria-live="polite">
   <b>通关预览 · 月羽</b>
   <div><span>难度</span><span>基础</span><span>含加赠</span><span>再双引潮</span></div>
   {zones.map((z,i)=><div key={z}><span>{z}</span><span>{edit.base[i]}</span><span>{rewardPreview(edit,i,true).moons}</span><strong>{rewardPreview(edit,i,true,2).moons}</strong></div>)}
   <small>未计满阶羽印折算。每局仍为 10 灵兽币，冷却 15 分钟。</small>
  </div>:<p role="alert">请填完整的整数。月羽限 0–9999，羽印限 0–10，概率限 0–100，保底限 1–500。</p>}
  <div className="te-actions">
   <button type="button" disabled={busy} className="ghost" onClick={()=>setEdit({...fiveRewards(),revision:saved.revision})}>填入初始值</button>
   <button type="button" disabled={busy||!okay||same} className="primary" onClick={ask}>确认修改</button>
  </div>
  <small>确认后从新入潭的对局生效，已付费的对局不变。</small>
  </>}
 </section>;
}

/** 编号固定，勾选决定上架。保留切换页签、暂时下架时尚未提交的价格草稿。 */
function stock(saved:TarnExchange){
 return exchangeIds.map(id=>{
  const item=saved.items.find(x=>x.id===id);
  return {...(item??suggestedOffer(id)),listed:!!item};
 });
}
const terms=({price,limit}:ExchangeItem)=>price+' 月羽'+(limit?'，每周 '+limit+' 次':'，永久一次');
function ExchangeEditor({saved,open,busy,active}:Pick<Props,'open'|'busy'>&{saved:TarnExchange;active:boolean}){
 const [rows,setRows]=useState(()=>stock(saved));
 if(!active)return null;
 const items=rows.filter(x=>x.listed).map(({id,price,limit})=>({id,price,limit}));
 const changes=rows.flatMap(row=>{
  const before=saved.items.find(x=>x.id===row.id),name=exchangeGoods[row.id].name;
  if(!row.listed)return before?['下架 '+name]:[];
  if(!before)return ['上架 '+name+'（'+terms(row)+'）'];
  return before.price===row.price&&before.limit===row.limit?[]:[name+'：'+terms(before)+' → '+terms(row)];
 });
 function update(id:ExchangeId,patch:{listed?:boolean;price?:number;limit?:number}){
  setRows(list=>list.map(x=>x.id===id?{...x,...patch}:x));
 }
 function input(row:ExchangeItem,key:'price'|'limit'){
  const value=row[key],max=key==='price'?exchangeLimits.price:exchangeLimits.weekly;
  return <input type="number" step={1} min={1} max={max} inputMode="numeric" disabled={busy}
   aria-label={exchangeGoods[row.id].name+(key==='price'?'月羽价格':'每周限兑')}
   value={Number.isFinite(value)?value:''} aria-invalid={!valid(value,max,1)}
   onChange={e=>update(row.id,{[key]:e.currentTarget.valueAsNumber})}/>;
 }
 const okay=items.length>0&&items.every(x=>valid(x.price,exchangeLimits.price,1)&&(permanent(x.id)||valid(x.limit,exchangeLimits.weekly,1)));
 function ask(){
  if(!okay||!changes.length||busy)return;
  open('确认调整月羽小筑','petTarnExchange',{},[],()=>({revision:saved.revision,items}),
   changes.join('。')+'。确认后立即生效。已兑换的物品、光环和本周已兑次数保留，不改变入潭掉落。');
 }
 return <>
  <small>点奖励名上架或下架。每次兑换 1 件，月羽价格 1–9999，每周限兑 1–99 次。</small>
  <div className="te-exchange">
   <strong>奖励 · {items.length} 款在售</strong><span>月羽价格</span><span>每周限兑</span>
   {rows.map(x=><div key={x.id} className="te-line">
    <button type="button" aria-label={exchangeGoods[x.id].name+'上架'} aria-pressed={x.listed} disabled={busy}
     onClick={()=>update(x.id,{listed:!x.listed})}><span aria-hidden="true">{x.listed?'✓':'＋'}</span>{exchangeGoods[x.id].name}</button>
    {x.listed?<>{input(x,'price')}{permanent(x.id)?<small>永久一次</small>:input(x,'limit')}</>:<small className="te-off">未上架</small>}
   </div>)}
  </div>
  {!okay&&<p role="alert">{items.length?'请填写范围内的整数。':'请至少上架一款奖励。'}</p>}
  <small>确认后立即生效，不重置本周已兑次数。下架不收回已有物品或光环，月羽天轮仍只通过通关获得。</small>
  <div className="te-actions">
   <button type="button" disabled={busy} className="ghost" onClick={()=>setRows(stock(initialTarnExchange))}>填入初始值</button>
   <button type="button" disabled={busy||!okay||!changes.length} className="primary" onClick={ask}>确认修改兑换</button>
  </div>
 </>;
}
