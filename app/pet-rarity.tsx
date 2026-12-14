import {petRarity,petRarityNote,petStageNames,type PetKind} from '../lib/domain/pet-catalog';
import {petStats,type FightStage} from '../lib/domain/pet-battle-rules';
import {petBattleSpeed,speedText} from '../lib/domain/pet-speed';
import {isNature,petNatures,type NatureId} from '../lib/domain/pet-natures';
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
