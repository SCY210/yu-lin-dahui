import {battleRulesVersion,petMaxHp,petDefense} from '../lib/domain/pet-battle-rules';
import {manualFight,type ManualMove} from '../lib/domain/pet-manual-battle';
import type {DuelFighter} from '../lib/domain/pet-duel-rules';
import type {OpeningChoice} from './pet-story-opening-script';

function build(kind:'qing'|'turtle',name:string,ratio:number,other=false):DuelFighter{
 const stage='ascend',level=12,max=Math.round(petMaxHp(kind,stage,level)*(other?ratio:1));
 return {kind,stage,level,petId:other?'shadow':'loan',name,max,hp:other?max:Math.round(max*ratio),
  defense:petDefense(kind,stage,level),boost:other?.61:1,
  ...(other?{moves:['slam','shell','coil','mountain']}:{moves:['gust','breeze','tailwind'],skills:{gust:4,breeze:4,tailwind:4}})};
}
export function openingBattle(choice:OpeningChoice,moves:readonly ManualMove[],attempts:number,seed=24){
 const flight=choice==='rope'||attempts>0?1:.86;
 const shadow=choice==='rope'?.74:.60,retry=attempts>=2?.77:1;
 return manualFight([build('qing','青羽灵雀',flight)],
  [build('turtle','裂碑影',shadow*retry,true)],seed,battleRulesVersion,moves);
}
