import {battleRulesVersion} from '../lib/domain/pet-battle-rules';
import {pvpInitiativeSince,speedUnits} from '../lib/domain/pet-initiative';
import {isNature,petNatures} from '../lib/domain/pet-natures';
import {petBattleSpeed,petSpeedLabel,speedText,type SpeedPet} from '../lib/domain/pet-speed';
import './pet-speed.css';

/** 只在备战界面解释当前版本；不把新规则写进旧战报。 */
export function SpeedHelp({pet,version=battleRulesVersion}:{pet?:SpeedPet;version?:number}){
 const unified=version>=pvpInitiativeSince;
 const nature=pet&&isNature(pet.nature)?petNatures[pet.nature]:undefined;
 const base=pet&&nature?speedText(petBattleSpeed({...pet,nature:undefined},version)):'';
 const delta=nature?.spd??0;
 return <details className="pet-speed-help">
  <summary>{pet&&<b>{petSpeedLabel(pet,version)}</b>}{nature&&<small>含性格</small>}<span>先手规则</span>{!pet&&<small>{unified?'速度高的先出手':'不同模式判定不同'}</small>}</summary>
  <div>
   {unified?<p>自动单挑、自己出招、团体战、约战和练习都比双方首发的速度。速度高的一方先出手；同速各有 50% 机会，只在开局抽一次。之后双方轮流行动，换宠不重排，抢先招和永恒魂印也不插队。</p>
    :<><p><b>自动单挑：</b>第一回合只有一方用抢先招时，该方先手；否则按速度抽签。先手机会＝己方速度 ÷ 双方速度之和，抽定后顺序不变。</p>
     <p><b>自己出招、团体战、约战和练习：</b>首发速度高的先出手，同速守方先（约战为被挑战方），之后轮流行动。</p>
     <p>以上模式中，成年或化形的谱尼有永恒魂印，当前气血比对手高时可优先行动。</p></>}
   <p>{base&&nature?'基础速度 '+base+'，性格「'+nature.name+'」'+(delta?(delta>0?'提高':'降低')+Math.round(Math.abs(delta)*100)+'%':'不改变速度')+'。':'图鉴显示基础速度，出战速度计入性格。'}等级不加速。通常显示三位小数，有第四位时也会显示。</p>
   <p><b>首领战另算：</b>每回合按速度从高到低行动。同速时我方先，同一方按阵容顺序。雷纹白虎在首领战仍使用原基础速度 10.800。</p>
  </div>
 </details>;
}

/** 只显示此刻双方能确认的数值。旧缓存没有对手速度时，不猜性格或承诺先手。 */
export function leadNote(mine:SpeedPet,foeSpeed?:number,version=battleRulesVersion){
 const speed=petBattleSpeed(mine,version);
 if(speed===undefined||!isNature(mine.nature)||!speedText(foeSpeed)||foeSpeed===undefined)return '';
 const comparison=speedUnits(speed)-speedUnits(foeSpeed);
 const lead=version<pvpInitiativeSince?'':comparison===0?'，同速，开局各有 50% 机会先手':comparison>0?'，我方先手':'，对方先手';
 return '当前速度：我方 '+speedText(speed)+'，对方 '+speedText(foeSpeed)+lead+'。';
}
