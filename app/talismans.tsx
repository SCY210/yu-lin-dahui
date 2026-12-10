'use client';
import {ScrollText,Settings} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {fmt} from './form-fields';
import {talismanCatalog,type ActiveTalisman,type TalismanKind} from '../lib/domain/talisman-catalog';
import './talismans.css';

type Props={data:ClubData;open:CardContext['open'];busy?:boolean};
type Item=ClubData['treasureShop']['talismans']['items'][number];
const clock={hour:'2-digit',minute:'2-digit'} as const;
/** The glyph on each talisman's paper and on the seal by a member's name. */
export const talismanGlyph:Record<TalismanKind,string>={double:'聚',shield:'钟',streak:'脉',proxy:'替'};
export function activeLabel(t:ActiveTalisman){
 const name=talismanCatalog.find(x=>x.id===t.kind)?.name??'灵符';
 return t.until?`${name}生效中 · 至 ${fmt(t.until,clock)}`:`${name}生效中 · 等下一次触发`;
}

function confirmUse(data:ClubData,open:CardContext['open']){
 const perQuarter=data.treasureShop.talismans.perQuarter;
 return (t:Item)=>open('使用灵符','talismanUse',{kind:t.kind},[],v=>({kind:v.kind}),
  `使用「${t.name}」：${t.effect}只对使用之后才开打的比赛有效，用了不能撤回。这是本季度第 ${t.used+1} / ${perQuarter} 张${t.name}。`);
}
/** Why a held talisman cannot be used right now, or '' when it can. */
function blocked(t:Item,perQuarter:number){
 if(!t.held)return '储物戒里没有';
 if(t.active)return '生效中';
 if(t.used>=perQuarter)return perQuarter?'本季已用满':'暂未开放';
 return '';
}

function Paper({kind}:{kind:TalismanKind}){
 return <span className={'tl-paper tl-'+kind} aria-hidden="true"><span className="tl-paper-glyph">{talismanGlyph[kind]}</span></span>;
}

/** 羽林宝阁 · 符箓: since 2026-12-10 (群主要求) 灵符 are no longer sold; they only come out of the 机缘匣 (紫档). The
 * counter is read-only: what each talisman does, how many the member holds and has used this quarter, and which is in
 * force. Using one stays in the 储物戒 (TalismanBag). The owner still sets the quarterly limit here; the prices are no
 * longer set, as nothing is bought with them. */
export default function TalismanCounter({data,open,busy=false}:Props){
 const info=data.treasureShop.talismans;
 if(!info)return null;
 // 只改每季张数；价格原样带回，服务端不再用它收费。
 const edit=()=>open('灵符每季张数','talismanSettings',{perQuarter:info.perQuarter},
  [{key:'perQuarter',label:'每种灵符每季度最多可用张数（0 为暂停使用）',type:'number' as const,min:0,max:100,step:1}],
  v=>({perQuarter:Number(v.perQuarter)}),'只影响之后的使用；已抽到的灵符仍在储物戒里，已用的效果不变。灵符不再出售，不用设置价格。');
 return <section className="tl" aria-labelledby="tl-title">
  <div className="tl-head"><h2 id="tl-title"><ScrollText size={19} aria-hidden="true"/>符箓 · 灵符</h2>{info.canEdit&&<button type="button" className="ghost tl-edit" disabled={busy} onClick={edit}><Settings size={15} aria-hidden="true"/>设置</button>}</div>
  <p className="tl-rule"><strong className="tl-only">灵符不再出售，只能从机缘匣抽到（紫档）。</strong>抽到的灵符收进储物戒，在储物戒里使用。灵符只改季度积分，不影响修为、分组和羽币。要在开打前使用，只对之后开打的比赛有效；同一种一次只生效一张，每种每季最多用 {info.perQuarter} 张。生效时名字旁会亮出符印，大家都看得到。</p>
  <ul className="tl-grid">{info.items.map(t=><li key={t.kind} className={'tl-card'+(t.active?' tl-on':'')}>
   <Paper kind={t.kind}/>
   <div className="tl-body">
    <strong>{t.name}</strong>
    <p>{t.effect}</p>
    <small>储物戒 {t.held} 张 · 本季已用 {t.used} / {info.perQuarter}</small>
    {t.active&&<small className="tl-live">{activeLabel(t.active)}</small>}
   </div>
  </li>)}</ul>
 </section>;
}

/** 储物戒 · 灵符: the talismans the member holds or has in force, each with its use button. */
export function TalismanBag({data,open,busy=false,onOpenShop}:Props&{onOpenShop?:()=>void}){
 const info=data.treasureShop.talismans,use=confirmUse(data,open),list=info.items.filter(t=>t.held||t.active);
 if(!list.length)return <p className="tl-bag-empty">还没有灵符，灵符只能从机缘匣抽到。{onOpenShop&&<button type="button" className="ghost" disabled={busy} onClick={onOpenShop}>去宝阁启匣</button>}</p>;
 return <ul className="tl-bag" aria-label="我的灵符">{list.map(t=>{const reason=blocked(t,info.perQuarter);return <li key={t.kind} className={t.active?'tl-on':undefined}>
  <Paper kind={t.kind}/>
  <div className="tl-body"><strong>{t.name} × {t.held}</strong><small>{t.active?activeLabel(t.active):`本季已用 ${t.used} / ${info.perQuarter}`}</small></div>
  <button type="button" className="secondary tl-use" disabled={busy||!!reason} aria-label={'使用'+t.name} onClick={()=>use(t)}>{reason&&t.held?reason:'使用'}</button>
 </li>})}</ul>;
}

/** The seal by a member's name while a talisman is in force; the title says which and until when. */
export function TalismanSeal({list}:{list?:ActiveTalisman[]}){
 if(!list?.length)return null;
 const label=list.map(activeLabel).join('；');
 return <span className="tl-seal" title={label} aria-label={label} role="img">{list.map(t=><span key={t.kind} className={'tl-seal-mark tl-'+t.kind} aria-hidden="true">{talismanGlyph[t.kind]}</span>)}</span>;
}
