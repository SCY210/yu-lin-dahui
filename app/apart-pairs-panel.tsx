'use client';
import {useState} from 'react';
import {Plus,Trash2} from 'lucide-react';
import type {ApartPair} from '../lib/domain/apart-pairs';
import {PlayerPicker} from './pairing-odds-panel';
import './pairing-odds-panel.css';

type Player={id:string;name:string;enabled?:boolean;guest?:boolean;guestEventId?:string;avatarId?:string};
type Ctx={data:{players:Player[];settings:{apartPairs?:ApartPair[]}};busy?:boolean;action:(name:string,payload:Record<string,unknown>,close?:boolean)=>Promise<unknown>};
const collator=new Intl.Collator('zh-Hans-CN-u-co-pinyin'),none=new Set<string>();

/** 不同场 (lib/domain/apart-pairs.ts): the owner and administrators only. Saved pairs are never put in one game. */
export default function ApartPairsPanel({ctx}:{ctx:Ctx}){
 const saved=ctx.data.settings.apartPairs??[];
 const [pairs,setPairs]=useState<string[][]>(saved.map(p=>[...p]));
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const players=ctx.data.players.filter(p=>p.enabled!==false&&!p.guest&&!p.guestEventId).sort((a,b)=>collator.compare(a.name,b.name));
 const changed=JSON.stringify(pairs)!==JSON.stringify(saved),valid=pairs.every(p=>p.length===2);
 async function save(){
  setSaving(true);setError('');
  try{await ctx.action('apartPairs',{pairs},false)}catch(e){setError((e as Error).message)}finally{setSaving(false)}
 }
 return <section className="card pairing-odds">
  <p className="hint">名单里的两人，自动排场时不会排进同一局：既不当搭档，也不当对手。所有活动都生效（预排、实时排场、固定搭档和单打），组织者手动换人不受限制。只有宗主和副宗主能看到这份名单。</p>
  {pairs.map((pair,i)=><div className="po-rule" key={i}>
   <PlayerPicker label="不同场的两人" options={players} signed={none} value={pair} max={2} onChange={v=>setPairs(list=>list.map((p,j)=>j===i?v:p))}/>
   <button type="button" className="ghost po-remove" aria-label="删除这一对" onClick={()=>setPairs(list=>list.filter((_,j)=>j!==i))}><Trash2 size={16} aria-hidden="true"/></button>
  </div>)}
  {!pairs.length&&<p className="empty">还没有不同场的球友。</p>}
  <button type="button" className="secondary po-new" disabled={pairs.length>=30} onClick={()=>setPairs(list=>[...list,[]])}><Plus size={16} aria-hidden="true"/>添加一对</button>
  {error&&<p className="error" role="alert">{error}</p>}
  <button type="button" className="primary po-save" disabled={!changed||!valid||saving||!!ctx.busy} onClick={()=>void save()}>{saving?'正在保存…':'保存'}</button>
 </section>;
}
