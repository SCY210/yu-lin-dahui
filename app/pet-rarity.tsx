import {petRarity,petRarityNote,petStageNames,type PetKind} from '../lib/domain/pet-catalog';
import {petStats,type FightStage} from '../lib/domain/pet-battle-rules';
import {petBattleSpeed,speedText} from '../lib/domain/pet-speed';
import {isNature,natureEffect,natureIds,natureOdds,natureTierNames,petNatures,type NatureId} from '../lib/domain/pet-natures';
import './pet-rarity.css';

const stages:FightStage[]=['baby','adult','ascend'];

/** 稀有度角标（lib/domain/pet-catalog.ts petRarity）：只代表获取难度，不代表强度。 */
export function RarityBadge({kind}:{kind:string}){
 const r=petRarity[kind as PetKind];if(!r)return null;
 return <em className={'pet-rarity rarity-'+r.toLowerCase()} title={petRarityNote} aria-label={'稀有度 '+r+'（只代表获取难度）'}>{r}</em>;
}

export const RarityNote=()=><p className="pet-note pet-rarity-note">{petRarityNote}</p>;

/** 三个阶段在同一等级、同一性格下的气血、攻击、防御和速度（与斗法面板同一套算法，不含技能、秘术、丹药和场上加成）。 */
export function StageStats({kind,level,nature,stage}:{kind:PetKind;level:number;nature?:string;stage?:string}){
 const n=isNature(nature)?nature as NatureId:undefined;
 const rows=stages.map(s=>({s,...petStats(kind,s,level,undefined,n),spd:speedText(petBattleSpeed({kind,stage:s,nature:n}))}));
 return <div className="pet-stage-stats">
  <table aria-label={'各阶段数值 · Lv.'+level+(n?' · '+petNatures[n].name:'')}>
   <thead><tr><th scope="col">阶段</th><th scope="col">气血</th><th scope="col">攻击</th><th scope="col">防御</th><th scope="col">速度</th></tr></thead>
   <tbody>{rows.map(r=><tr key={r.s} aria-current={r.s===stage||undefined}>
    <th scope="row">{petStageNames[r.s]}</th><td>{r.hp}</td><td>{r.atk}</td><td>{r.def}</td><td>{r.spd}</td></tr>)}</tbody>
  </table>
  <small>Lv.{level} · {n?petNatures[n].name+'性格':'不计性格'} · 不含技能、秘术和战斗中的加成</small>
 </div>;
}

const oddsText=(x:number)=>{const p=x*100;return (Number.isInteger(Math.round(p*10)/10)?String(Math.round(p)):p.toFixed(1))+'%'};
/** 性格一览（2026-12-14 宗主）：8 种性格的增减、破壳时的几率；给了 current 就多一列洗心丹的几率（不会洗回同一个，按剩下的重新分）。 */
export function NatureTable({current}:{current?:string}){
 const now=isNature(current)?current as NatureId:undefined,rest=now?1-natureOdds(now):1;
 return <div className="pet-stage-stats pet-nature-table">
  <table aria-label="性格一览与几率">
   <thead><tr><th scope="col">性格</th><th scope="col">斗法和约战里</th><th scope="col">破壳几率</th>{now&&<th scope="col">洗心丹几率</th>}</tr></thead>
   <tbody>{natureIds.map(id=>{const n=petNatures[id];return <tr key={id} aria-current={id===now||undefined}>
    <th scope="row">{n.name}<em className={'pet-nature-tier '+n.tier}>{natureTierNames[n.tier]}</em></th><td>{natureEffect(id)}</td><td>{oddsText(natureOdds(id))}</td>
    {now&&<td>{id===now?'现在的':oddsText(natureOdds(id)/rest)}</td>}</tr>})}</tbody>
  </table>
  <small>破壳时按这个几率随机一个性格；洗心丹换的不会和现在的一样，其余按同样的比例重新分。性格只在斗法和约战里起作用。</small>
 </div>;
}
