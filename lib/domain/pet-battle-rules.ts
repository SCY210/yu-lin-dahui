import {lionStatLean,lionAttackStages,lionPowerCurve,lionLearnScale,lion,lionSkills,lionLinked,lionGuard,interceptWing,finishWing,beginLion,crystalBase,type Crystal,type LionMove} from './pet-crystallion';
import {pearlEquipped,type TwinPearls,wakePearl,catchPearl,releasePearl,wakeBlocked,pearlLog,canReply,pearl,pearlAt,pearlBefore,pearlChain,pearlLow,pearlProtection,pearlSkills,type PearlMove} from './pet-pearlcat';
import {armMoonWard,finishMoon,recordMoonWard,spendMoon,moonEquipped,moonPhase,type MoonPhase} from './pet-moon-phase';
import {castFeifei,feifeiEffect,feifeiPower,feifeiSince,feifeiSkills,finishWorry,isFeifeiMove,storeWorry,worryChoice,type FeifeiMove,type Worry} from './pet-feifei';
import {castSnow,isSnowMove,snowballs,snowChoice,snowEffect,snowPower,snowSkills,type SnowMove} from './pet-snowdeer';
import {castXiongshui,isXiongshuiMove,xiongshuiAfter,xiongshuiAttack,xiongshuiChoice,xiongshuiDefend,xiongshuiDefense,xiongshuiDodged,xiongshuiEffect,xiongshuiElementPicks,xiongshuiHealTax,xiongshuiInit,xiongshuiPin,xiongshuiPower,xiongshuiShot,xiongshuiSince,xiongshuiSkills,xiongshuiStart,xiongshuiStrike,xiongshuiTaken,xiongshuiUnload,type XiongshuiHit,type XiongshuiMove,type XiongshuiState} from './pet-xiongshui';
import {battleRecovery,woundShare} from './pet-activity-shared';
import {stanceSince,stanceBegin,stanceOpen,stanceStrike,stanceClose,stanceTaken,stanceBurn,leaveStanceField,stanceCounter} from './pet-stances';
import {takeRecoil,scrollSince,scrollTrial,isScroll,legacyTrialScroll,nineArtsSince,scrollArts,compatibleArts,withoutScrolls,castScroll,interceptScroll,finishScrollAction,leaveScrollField,type ScrollSide,scrollElement,scrollPower,scrollSkill,scrollsOf,withScrolls,doubleProtection,scrollConflict,type ScrollId} from './pet-practice-books';
export {battleRecovery,battleSpirit,sortieShare,woundShare,woundShareSince,woundHealMs} from './pet-activity-shared';
import {shanhaiWard,shanhaiWardSince,wardSkill} from './pet-shanhai-ward';
import {applies,applyStatus,crafted,damageAt,describeDesign,editKey,healAt,studioSince,type CraftedId,type Design,type Recipe,type SkillSheet,type Studio} from './pet-design';
import {petGrades,petMaxLevel,isCrystalLion,isZodiacKind,type ZodiacKind,type DesignKind,type ShanhaiKind,type PetStage} from './pet-catalog';
import {castZodiac,isZodiacMove,zodiacAttack,zodiacBegin,zodiacEffect,zodiacFinish,zodiacHurt,zodiacLean,zodiacLeave,zodiacMatch,zodiacPower,zodiacSince,zodiacSkillsAt,zodiacWard,type ZodiacMove,type ZodiacState} from './pet-zodiac';
import {battleGrade as petGrade,battleInfo as petInfo,battleElementAt,lionDualSince,shanhaiWaterSince,shanhaiTrialWaterSince,isTrialKind,type BattleKind as PetKind} from './pet-trial';
import {darkChoice,darkFoxSince,darkFoxGiftSince,darkPower,darkSkills,darkStrike,finishMirror,interceptMirror,observeAttack,type DarkMove,type MirrorState} from './pet-darkfox';
import {castMyth,mythAfter,mythBegin,mythOpening,mythSkip,isMyth,isMythMove,mythChoice,mythDefense,mythPower,mythSkills,observeMyth,trialPower,type MythMove,type MythState} from './pet-myths';
import {pvpInitiativeSince,speedUnits} from './pet-initiative';
import {isNature,petNatures,type NatureId} from './pet-natures';
import {fieldAt,fieldBurn,fieldCooldown,fieldCrit,fieldDefense,fieldDodgeOdds,fieldGaleDodge,fieldInverts,fieldMiss,fieldSince,fieldStrike,fieldTick,type FieldId} from './pet-fields';

/** 灵宠斗法 (docs/PET_BATTLE.md): the numbers and the fight itself. Shared by the server, which fights with a random seed
 * and stores only the seed and both pets as they were, and the client, which fights again from the same seed to play
 * the replay. Nothing here reads or writes state. Changing anything that moves a fight needs a new battleRulesVersion,
 * so stored battles still replay as they were fought. */
export const moveElementSince=52;
/** 新入册的山海八兽，在正式斗法中沿用本命机制。 */
export const shanhaiCollectionSince=54;
export {shanhaiWaterSince,shanhaiTrialWaterSince};
export const arceusOpeningSince=56;
export const chaolingSince=58;
/** v61 只更新出征胜利灵兽币：赢方每高满 3 级少 30 个百分点。开局版本随房间和战报保存。 */
export const levelStride={since:61,every:3,tenths:3} as const;
/** v64 雷纹白虎的本命虎踞只保到自己的下回合，并把蓄力限定在下一次实际施招内。 */
export const tigerCrouch={since:64,ward:.2,power:1.5} as const;
/** 樱冠六角：非首领战的直击按段触发透明，挡住越过阈值的伤害。 */
export const clearStopSince=68;
/** 首领抗性（v76，2026-12-16 宗主）：按气血上限扣的伤害（悬日灼烤、灼烧、中毒、反震）打首领，一场合计最多是这一场打在首领身上的直接伤害的 ratio。
 * 不然弱队靠这些固定扣血也能刷功勋（pet-duel-rules.ts bossShareCap）。 */
export const bossShare={since:76,ratio:.25} as const;
/** 首领破防上限（v77，2026-12-16 宗主）：无视防御的招（神雷、雷击、激光、调校的无视防御、白泽图、大风掀天）打首领，最多无视一半防御，
 * 首领至少留着 keep 的防御（裂甲、加防这些照算）。pet-duel-rules.ts bossDefenseFloor。 */
export const bossPierce={since:77,keep:.5} as const;
/** 雪系入环（v78，2026-12-20 宗主）：雪的克制跟水走（克火、被雷克），另外还克水。第 77 版及以前雪和谁都不相克。 */
export const snowElementSince=78;
export const battleRulesVersion=Math.max(snowElementSince,bossPierce.since,bossShare.since,zodiacSince,fieldSince,lion.since,lionDualSince,xiongshuiSince,clearStopSince,stanceSince,tigerCrouch.since,shanhaiWaterSince,shanhaiTrialWaterSince,arceusOpeningSince,feifeiSince,chaolingSince,darkFoxGiftSince,levelStride.since,nineArtsSince,moonPhase.since,pearl.upgrade);
export const arceusStonePower=.85;
/** 商店正式版按幼崽、成年、化形校准到老珍稀一档，演武试用新招保留演武数值。 */
const shanhaiCollectionPower:Record<ShanhaiKind,readonly [number,number,number]>={
 qinglong:[.85,.78,.72],zhuque:[.82,.76,.73],zhulong:[.83,.775,.74],qiongqi:[.87,.82,.82],
 taowu:[1.055,1.04,1.02],taotie:[.785,.70,.67],xiezhi:[.92,.94,.92],pixiu:[.85,.75,.74],
};
export const arceusAllElementsSince=50;
export const arceusRenewal={since:arceusAllElementsSince,heal:.30,attack:1.20,turns:3} as const;
export const arceusPlateSince=48;
const isArceusStone=(kind:PetKind|undefined,id:SkillId,v:number)=>kind==='arceus'&&id==='jade'&&v>=arceusOpeningSince;
export const baizeElementNormalSince=49;
/** 免伤、技能闪避之后，每一击独立判定基础失手。回放使用开战时的版本。 */
export const baseMissChance=(v:number=battleRulesVersion)=>v>=47?0.04:0.07;
/** v2–v5 保留原有种类、闪避规则和 Lv.20 属性上限；v6 使用百级属性与开战防御快照；v7 加上技能等级和秘术（悟道丹，见 skillLevelOf）；
 * v8 樱冠六角换新技能（泡泡弹、爱心光波、霹雷、樱花激光）并重调攻击（skillsBefore、powerFrom）；v9 樱冠六角成年起会变透明（clearSkin）。
 * v10 让技能全是进攻的五种各换一招回血或防御（skillSwaps），涅槃复活 40%（rebirthShare）；v11 樱冠六角水雷双系（elementsOf）；v12 樱冠六角透明两回合免伤并回血（clearImmune）；v13 密探灵鸭加强（powerFrom）；v14 同系不克（sameElementSince）：雷系不再克制水雷双系的樱冠六角；v15 回合上限 12→50（roundsAt），约战每边 40→50 招；v16 调平衡：防御减伤按 Lv.20 换算（defenseScale），各灵宠攻击重调（powerFrom）；v17 樱冠六角残血开局也变透明（clearOpenSince）；v18 灵宠有了性格，加减攻击、防御、速度和会心几率（natureSince，lib/domain/pet-natures.ts）；v19 等级压制（levelGap）：等级差越大越难越级，并全部重调攻击（樱冠六角也回到同档约五成）；v20 最多携带四个技能（loadoutSince）；v21 等级压制从相差 10 级才开始（levelGrace）；v22 技能每级差距加大（skillGrowth）。 v24 秘术高一档（artTierSince）：每个秘术 Lv.1 就和灵宠自己最强的招差不多，修满明显更强。v25 普攻也能换掉（freeLoadoutSince）：四个携带技能随便选，四个都在冷却时本能地普通攻击一下。v26 固定出手顺序（turnOrderSince）：只有第一回合抽先后手，之后每回合同样的顺序，不再连着动两次；先出手的招和护体、偷袭照约战的意思算。；v28 昆仑四灵重调攻击（powerFrom）：三大护法回到珍稀一档，昆仑白泽比可买到的灵宠略强，首领战的首领仍按 v27（bossPowerV）；v29 白泽三项机制（baizeSince）并重调攻击；v31 白泽越级（baizeLift）；v32 去掉白泽越级，加强白泽技能倍数和数值（baizePower）；v33 白泽图（baizeBook）
 * v34 玄武的玄甲只挡一招，化形玄武的不动明王少回血；v35 化形樱冠六角樱华蚀愈（wiltRule）。
 * v36 只降低雷纹白虎的虎踞蓄力和九霄神雷伤害。v37 撤掉樱华蚀愈（wiltRule.until）。v38 不动明王降低回复，低气血时才护体两回合。v39 白泽技能倍率调高（baizeBookUp）；v40 知万物 ×1.2（baizeCryUp）。v41 绯月九尾狐媚（foxCharm）；v42 七档品级与跨品斗法（gradeSince）；v43 九尾的拂尾、踏花无痕重新设计（foxPhantom）。
v44 撤回品级压制（gradeUntil，2026-12-13 群主「太强制性了影响平衡」），v42、v43 的战报照旧回放。
 * v45 玩家白泽重做，白泽图减伤、观微回气、破妄穿防，取消瑞兽重生。
 * v46 宗主调整的技能与自制秘术以开战快照结算。
 * v47 基础失手率从 7% 降至 4%。v48 阿尔宙斯唤醒五方石板，旧战报保留旧属性和技能。v49 玩家白泽重新受五行克制减伤。
 * v50 阿尔宙斯开场采用全系，自我再生基础回气 30% 并暂时提高攻击。v51 统一普通 PvP 先手，雷纹白虎的基础速度由 10.8 调到 10.3。
 * v78 雪系入环：克火、克水，被雷克（snowElementSince）。 */
export const replayableFrom=2;
/** 白泽的机制（v29 起，2026-12-12 宗主：白泽太弱了，加点机制）。洞悉万物：它的攻击不被五行克制减伤，对方的闪避（潜伏、扶摇、
 * 魂印以外的）对它无效；昆仑神火：会心几率翻倍（18% → 36%）；瑞兽不灭：复活以后本场攻击 ×1.2（神威）。斗法、约战、团体战和首领战里的灵宠
 * 白泽都算；首领战的首领（petId 'boss'）不算，首领战难度不变。 */
/** 会心（2026-12-13 宗主：暴击统一叫会心，把机制写出来）：每次打中先按这几率判会心，会心这一下伤害 ×mult。技能自带几率的
 * （裂空爪、冰棱爪、昆仑神火、破军）换掉 base，性格的会心几率再加在上面。斗法、约战、团体战和首领战都一样。 */
export const critRule={base:0.18,mult:1.5,rend:0.36} as const;
export const baizeSince=29,baizeMight={crit:0.36,rebirthAtk:1.2} as const;
export const isBaize=(f:{kind:PetKind},v:number)=>f.kind==='baize'&&v>=baizeSince&&(f as {petId?:string}).petId!=='boss';
/** 第 29–48 版的洞悉可以抹去出招受到的五行减伤。第 49 版起仍看穿闪避，但不改克制。 */
export const baizeIgnoresElementWeakness=(f:{kind:PetKind},v:number)=>v<baizeElementNormalSince&&isBaize(f,v);
/** 白泽加强（v32，2026-12-12 宗主：去掉越级，把它技能倍数和数值提升）：昆仑神火 ×1.4 → ×1.6、会心几率 36% → 40%，知万物 ×0.6 → ×0.8，
 * 瑞兽不灭复活后神威攻击 +20% → +25%（复活仍是 40% 气血）。模拟（Lv.5/20/30，对珍稀和赠予灵宠平均）：同级成年约 76%、化形约 81%
 * （v31 约 57%，阿尔宙斯约 60%）；Lv.20 对手高 3 级约 52%。首领战的首领照旧（isBaize）。 */
export const baizePower={since:32,mult:{plume:1.6,cry:0.8} as Partial<Record<SkillId,number>>,crit:0.4,rebirthAtk:1.25};
const baizeUp=(f:{kind:PetKind},v:number)=>v>=baizePower.since&&isBaize(f,v);
/** v33 白泽图。层数只放在战斗中的白泽身上，旧版与首领不初始化。 */
export const baizeBook={since:33,max:2,plume:1.45,crit:0.3,cry:0.7,burst:1.25,heal:0.1} as const;
/** 白泽倍率调高（v39，2026-12-13 宗主：白泽技能倍率太低）：昆仑神火 ×1.45 → ×1.7，知万物 ×0.7 → ×0.85，破妄 +25% → +30%；
 * 会心几率、回春、层数不变。模拟（Lv.20，对珍稀和赠予 18 种）：不带秘术三个形态（5/20/30 级）平均约 72% → 82%；化形带昆仑神火、瑞兽不灭、
 * 三昧真火、破军，对手各带模拟里最好的四招，约 61% → 67%。首领不变（isBaize）。 */
export const baizeBookUp={since:39,plume:1.7,cry:0.85,burst:1.3} as const;
/** 知万物再调高（v40，2026-12-13 宗主：知万物改成 1.2）：×0.85 → ×1.2，命中降攻和满图回春不变。 */
export const baizeCryUp={since:40,cry:1.2} as const;
const bookOf=(v:number)=>v>=baizeCryUp.since?{...baizeBookUp,cry:baizeCryUp.cry}:v>=baizeBookUp.since?baizeBookUp:baizeBook;
/** v45 玩家白泽以攻击积图，逐层减伤，满图后下一次本命攻击命中时耗尽层数破防。首领始终保留旧招。 */
export const baizeAtlas={since:45,burst:1.35,pierce:.5,ward:.15,drain:.6,immuneHeal:.2,growth:.10} as const;
export const atlasActive=(f:{kind:PetKind},v:number)=>v>=baizeAtlas.since&&isBaize(f,v);
const usesBook=(f:{kind:PetKind},v:number)=>v>=baizeBook.since&&isBaize(f,v);
export const bookFull=(me:Pick<Side,'insight'>)=>me.insight===baizeBook.max;
export const bookBurst=(me:Pick<Side,'insight'>,id:SkillId,v:number=battleRulesVersion)=>bookFull(me)&&id==='plume'?bookOf(v).burst:1;
/** 第 33–44 版每招只结算一次。满图普攻或秘术可留层，失手、免疫和持续伤害都不触发。 */
export function resolveBook(me:Side,id:SkillId,step:{name?:string;note?:string;heal?:number;hits?:{damage:number}[]}){
 if(me.insight===undefined||!step.hits?.some(h=>h.damage>0))return;
 if(bookFull(me)){
  if(id!=='plume'&&id!=='cry')return;
  me.insight=0;
  if(id==='cry'){
   const before=me.hp;
   me.hp=Math.min(me.f.max,me.hp+Math.round(bodyOf(me.f)*baizeBook.heal));
   step.heal=me.hp-before;
  }
  step.name=(id==='plume'?'破妄·':'回春·')+step.name;
 }else{
  me.insight++;
  step.note=[step.note,'白泽图 '+me.insight+'/'+baizeBook.max].filter(Boolean).join('，');
 }
}
export const baizeMightOf=(f:{kind:PetKind},v:number)=>usesBook(f,v)?{crit:baizeBook.crit,rebirthAtk:1}:baizeUp(f,v)?{crit:baizePower.crit,rebirthAtk:baizePower.rebirthAtk}:baizeMight;
/** 绯月九尾狐媚（v41，2026-12-13 宗主：九尾也要和白泽一个档次，技能要有魅惑这类狐狸独有的）。魅惑：对方接下来两次出招，每次有
 * odds 的机会神魂颠倒、这一招作废（不进冷却），还被九尾吸走它 drain 的气血（吸不死，九尾回同样多）。拂尾打中有 basic 的机会魅惑；
 * 踏花无痕躲开对方的攻击时，对方中了幻影被魅惑；回眸一笑打中必定魅惑；九尾焚月打被魅惑的对方伤害 ×charmed。倍数见 mult。
 * 首领战的首领不吃魅惑，首领战里的九尾本身照样有这些招；谱尼的圣洁魂印免疫魅惑。攻击系数另调（powerFrom），模拟（不带秘术，
 * Lv.5/20/30，对珍稀和赠予 14 种）：幼体约 53% → 80%、成年 54% → 87%、化形 53% → 92%，和白泽一样；但白泽的洞悉万物看穿幻影，
 * 踏花无痕对它没用，九尾单挑白泽只有约 3%/10%/24%。 */
export const foxCharm={since:41,turns:2,odds:0.3,drain:0.05,basic:0.25,charmed:1.5,mult:{soar:0.8,lull:1,tide:2} as Partial<Record<SkillId,number>>};
export const isFeiyue=(f:{kind:PetKind},v:number)=>f.kind==='feiyue'&&v>=foxCharm.since&&(f as {petId?:string}).petId!=='boss';
const charmable=(foe:Side)=>!foe.f.bulk&&(foe.f as {petId?:string}).petId!=='boss'&&foe.hp>0;
/** 魅惑对方（圣洁魂印免疫）；step 记一笔。 */
export function charmFoe(foe:Side,step:{note?:string},v:number){
 if(!charmable(foe))return;
 if(hasPuniSeal(foe.f,'seal_purity',v)){step.note=[step.note,'圣洁魂印：免疫魅惑'].filter(Boolean).join('，');return}
 foe.charm=foxCharm.turns;step.note=[step.note,'魅惑'].filter(Boolean).join('，');
}
/** 被魅惑的一方出招前：没发作返回 undefined；发作了返回被吸走的气血（九尾在场时回给它）。 */
export function charmTakes(me:Side,foe:Side,rand:()=>number):number|undefined{
 if(!me.charm)return;
 me.charm--;
 if(rand()>=foxCharm.odds||me.pearls&&wakePearl(me))return;
 const n=Math.max(0,Math.min(me.hp-1,Math.round(bodyOf(me.f)*foxCharm.drain)));
 me.hp-=n;if(foe.f.kind==='feiyue'&&foe.hp>0)foe.hp=Math.min(foe.f.max,foe.hp+n);
 return n;
}
export const charmNote=(n:number)=>n?`被魅惑，神魂颠倒，被吸走 ${n} 气血`:'被魅惑，神魂颠倒';
/** 九尾这一招打的倍数另乘：九尾焚月打被魅惑的。 */
export const foxBurst=(me:Side,foe:Side,id:SkillId,v:number)=>isFeiyue(me.f,v)&&id==='tide'&&!!foe.charm?foxCharm.charmed:1;
/** 九尾的招打中以后：拂尾有机会魅惑，回眸一笑必定魅惑。 */
export function foxAfter(me:Side,foe:Side,id:SkillId,landed:boolean,step:{note?:string},rand:()=>number,v:number){
 if(!isFeiyue(me.f,v)||!landed||foe.hp<=0)return;
 if(id==='lull'||id==='basic'&&v<foxPhantom.since&&rand()<foxCharm.basic)charmFoe(foe,step,v);
}
/** 九尾技能重新设计（v43，2026-12-13 宗主：九尾单挑白泽打不过，不单独削白泽，重新设计一套技能）。v41 的魅惑主要靠踏花无痕躲开
 * 攻击时触发，白泽的洞悉万物看穿一切闪避，九尾单挑白泽只有约 3%/9%/24%。现在魅惑不靠闪避：踏花无痕不再闪避，改成留下幻影，
 * 到下一招前受伤减半（guard），并且必定魅惑对方；拂尾不再 25% 魅惑，改成打被魅惑的对方时吸取造成伤害的 steal 作气血。回眸一笑、
 * 九尾焚月和魅惑本身照第 41 版。攻击系数重调（powerFrom）。模拟（不带秘术，Lv.5/20/30，对珍稀和赠予 14 种）：幼体约 81%、
 * 成年 88%、化形 92%（白泽 80%/87%/92%）；单挑白泽约 39%/49%/55%。白泽一点没改。这些是不算品级保护（v42）时的技能强弱：
 * 同级同阶段对低品灵宠本来就有品级保护，真正比技能的是金品之间（白泽、山海三灵）和低品越级挑战。 */
export const foxPhantom={since:43,steal:0.5,guard:1};
const phantomFox=(f:{kind:PetKind},v:number)=>v>=foxPhantom.since&&isFeiyue(f,v);
/** 踏花无痕（v43）：留下幻影、必定魅惑。按幻影算了返回 true，不再闪避。 */
export function foxPhantomMove(me:Side,foe:Side,step:{note?:string},v:number){
 if(!phantomFox(me.f,v))return false;
 me.guard=Math.max(me.guard,foxPhantom.guard);step.note='留下幻影';charmFoe(foe,step,v);
 return true;
}
/** 拂尾（v43）：打被魅惑的对方，吸取造成伤害的一半。 */
export function foxSteal(me:Side,foe:Side,id:SkillId,hits:readonly {damage:number}[],step:{heal?:number},v:number){
 if(!phantomFox(me.f,v)||id!=='basic'||!foe.charm)return;
 const dealt=hits.reduce((n,h)=>n+h.damage,0),before=me.hp;
 me.hp=Math.min(me.f.max,me.hp+Math.round(dealt*foxPhantom.steal));if(me.hp>before)step.heal=me.hp-before;
}
/** 白泽图只强化原生攻击。秘术能积图，不能消耗。 */
export const atlasWard=(me:Pick<Side,'insight'>&Partial<Pick<Side,'f'>>,v:number)=>v>=baizeAtlas.since?(me.insight??0)*(me.f?.sheet?.atlas?me.f.sheet.atlas.ward/100:baizeAtlas.ward):0;
export const atlasBonus=(me:Side)=>me.f.sheet?.atlas?1+me.f.sheet.atlas.burst/100:baizeAtlas.burst;
export const atlasPierce=(me:Side)=>me.f.sheet?.atlas?me.f.sheet.atlas.pierce/100:baizeAtlas.pierce;
export const breaksAtlas=(me:Pick<Side,'insight'>,id:SkillId,v:number)=>v>=baizeAtlas.since&&bookFull(me)&&!isArt(id)&&!isScroll(id);
export function finishAtlas(me:Side,foe:Side,id:SkillId,step:{name?:string;note?:string;heal?:number;hits?:{damage:number;immune?:boolean}[]},v:number,hpBefore:number){
 if(!atlasActive(me.f,v))return resolveBook(me,id,step);
 const lost=hpBefore-foe.hp;
 if(!step.hits?.length)return;
 if(lost<=0){
  if(step.hits.every(h=>h.immune)&&me.f.sheet?.atlas?.observe!==false){
   me.insight=baizeBook.max;
   me.cd[id]=0;
   const before=me.hp;
   me.hp=Math.min(me.f.max,me.hp+Math.round(bodyOf(me.f)*(me.f.sheet?.atlas?me.f.sheet.atlas.immuneHeal/100:baizeAtlas.immuneHeal)));
   if(me.hp>before)step.heal=me.hp-before;
   step.note='观微，白泽图蓄满，本招冷却清零';
  }
  return;
 }
 if(id==='siphon'&&!me.f.sheet?.siphon?.replace&&me.f.sheet?.siphon?.drain===undefined){
  const before=me.hp;
  me.hp=Math.min(me.f.max,me.hp+Math.round(lost*baizeAtlas.drain));
  if(me.hp>before)step.heal=(step.heal??0)+me.hp-before;
 }
 if(breaksAtlas(me,id,v)){
  me.insight=0;step.name='破妄·'+step.name;
 }else{
  const bonus=id==='reveal'&&(foe.guard||foe.tiger==='guard'||foe.pearlWall||typeof foe.crystal==='object'||foe.armor)?1:0;
  me.insight=Math.min(baizeBook.max,(me.insight??0)+1+bonus);
 }
 step.note=[step.note,'白泽图 '+me.insight+'/'+baizeBook.max+(bookFull(me)?'，图满护身':'')].filter(Boolean).join('，');
}
const baseAt=(id:SkillId,v:number,dungeon=false)=>id==='pearlTwins'?pearlAt(v,dungeon).twins:id==='pearlTide'?pearlAt(v,dungeon).tide:damaging[id];
/** 一招的基础倍数，不含技能等级和满图加成。 */
export const moveBase=(effect:SkillId,f:{kind:PetKind},v:number,dungeon=false)=>{
 if(isArceusStone(f.kind,effect,v))return arceusStonePower;
 if(isFeiyue(f,v))return foxCharm.mult[effect]??damaging[effect];
 if(usesBook(f,v))return effect==='plume'?bookOf(v).plume:effect==='cry'?bookOf(v).cry:damaging[effect];
 return baizeUp(f,v)?baizePower.mult[effect]??damaging[effect]:baseAt(effect,v,dungeon);
};
/** 防守阵容最多几只（lib/domain/pet-battle.ts petGuards，2026-12-12 宗主）。 */
export const guardLineupMax=3;
export const petBattleActionNames=['petCupJoin','petCupLeave','petCupRealm','petCupRealmOrder','petCupLineup','petCupReady','petCupBan','petCupOrder','petPracticeStart','petBattle','petBotBattle','petBotRefresh','petGuards','petHeal','petPotion','petPotionBuy','petBuff','petBattleSeen','petRope','petWard','petRansom','petRelease','petDuelInvite','petDuelAnswer','petDuelCancel','petWisdomBuy','petSkillUp','petArtLearn','petArtEquip','petLoadout','petRaidHit','petRaidSkip','petRaidSnow','petRaidLamp','petRaidSearch','petRaidShop'] as const;
/** The owner of the club's 羁押 controls: not a member's own action. */
export const petCaptureAdminActions=['petCaptureSwitch','petCaptureFree'] as const;
/** The owner's 斗法 tools: heal every member's pets at once, the potion prices, and the sortie limits. */
export const petBattleAdminActions=['petCupStart','petCupEdit','petCupStop','petBattleBan','petSkillDesign','petHealGrant','petReviveAll','petRevivePlayer','petPotionPrice','petBattleLimits','petBattleRewards','petBattleReset','petRaidStart','petRaidEdit','petRaidStop','petFields','petBotRewards'] as const;
export type FightStage=Exclude<PetStage,'egg'>;
export const stageRank:Record<FightStage,number>={baby:0,adult:1,ascend:2};
/** v42 按场上双方判断。仅保护尚未被越级的高品级一方，达到门槛后仍按原有技能和属性交手。 */
export const gradeSince=42;
/** 品级压制只在 v42、v43 两版里有，v44 起撤回（2026-12-13 群主）：留着只为老战报照原样回放。 */
export const gradeUntil=44;
type GradeFighter={kind:string;level:number;stage:string};
export function gradeAdvantage(a:GradeFighter,b:GradeFighter,v=battleRulesVersion):0|1|undefined{
 if(v<gradeSince||v>=gradeUntil||a.kind===b.kind)return;
 const left=petGrade[a.kind as PetKind],right=petGrade[b.kind as PetKind];
 if(!left||!right||left===right)return;
 const diff=petGrades.indexOf(left)-petGrades.indexOf(right),gap=Math.abs(diff);
 const high=diff>0?a:b,low=diff>0?b:a;
 const lead=stageRank[low.stage as FightStage]-stageRank[high.stage as FightStage];
 // 每差一品需高 10 级，每少一个成长阶段优势再补 10 级。
 if(gap<=2&&lead>=0&&low.level-high.level>=10*(gap+Math.max(0,gap-lead)))return;
 return diff>0?0:1;
}
export function gradeSave(p:{hp:number},step:{note?:string}){
 p.hp=1;
 step.note=[step.note,'品级压制，保留 1 点气血'].filter(Boolean).join('，');
}


/** 每级攻击、防御和气血上限 +2%，当前到 Lv.100（+198%）；v2–v5 保留 Lv.20（+38%）上限。 */
export const levelBoost={perLevel:0.02,maxLevel:petMaxLevel} as const;
export const levelFactor=(level:number,v:number=battleRulesVersion)=>1+(Math.min(v<6?20:levelBoost.maxLevel,Math.max(1,level))-1)*levelBoost.perLevel;
/** 气血上限：幼崽 60、成年 100、化形 140，再按亲密等级加成（levelFactor）. */
export const stageHp:Record<FightStage,number>={baby:60,adult:100,ascend:140};
/** v16 起（2026-12-11 宗主要求调平衡）：防御减伤按 Lv.20 换算。减伤是 10/(10+防×0.5)，不是按比例，等级越高防御高的
 * 灵宠占便宜越多（Lv.20 调平的，Lv.60 时皮皮对同级胜率从 50% 涨到 80%）。换算后同等级对打的胜率不随等级变；
 * 等级高的一方仍然攻击和气血都更高。 */
export const defenseAtSince=16,defenseAtLevel=20;
/** 等级压制（v19 起，2026-12-11 宗主：拉大等级差距）：每高对方 1 级，打出的伤害 ×perLevel，低 1 级就 ÷perLevel，最多按 cap 级算。
 * 和亲密等级本身的攻击、气血加成叠加；低两三级还有机会越级，差十几级基本打不过。 */
export const levelGapRule={since:19,perLevel:1.015,cap:20};
export const levelGap=(mine:number,theirs:number,v:number)=>v<levelGapRule.since?1:levelGapRule.perLevel**Math.max(-levelGapRule.cap,Math.min(levelGapRule.cap,Math.max(1,mine)-Math.max(1,theirs)));
export const defenseScale=(level:number,v:number)=>v>=defenseAtSince?levelFactor(defenseAtLevel,v)/levelFactor(level,v):1;
export const maxHp=(stage:FightStage,level:number)=>Math.round(stageHp[stage]*levelFactor(level));
/** The 气血 that ends 重伤: woundShare of its most, rounded up, as 气血 is counted in whole points. */
export const woundLine=(max:number)=>Math.ceil(max*woundShare);
/** When 气血 `hp` of `max`, recorded at `at`, is back at woundLine by time alone. */
export const woundHealAt=(hp:number,max:number,at:number,rate:number)=>at+Math.max(0,Math.ceil((woundLine(max)-hp)/(max*rate)*3600000));
/** 重伤后休养（2026-12-11 宗主要求）：被打空之后，气血回到上限的这一成（向上取整）之前，别的球友不能挑战它（替补守家也跳过它）。
 * 它自己出过 25% 就能出征，营救也照旧；它自己再打一场，休养就结束。 */
export const recoverShare=0.5;
export const recoverLine=(max:number)=>Math.ceil(max*recoverShare);
export const guardRecoveryShare=0.4;
export const guardRecoveryLine=(max:number)=>Math.ceil(max*guardRecoveryShare);
export const guardRecovering=(pet:{guardRecovery?:true},hp:{hp:number;max:number})=>!!pet.guardRecovery&&hp.hp<guardRecoveryLine(hp.max);
/** The defaults; the owner may change all but `rounds` within battleLimitRange (lib/domain/pet-battle.ts limitsOf). 2026-12-11 起
 * （宗主要求）出征次数像体力一样攒着：最多 sortieCap 次，用掉的每 sortieEvery 分钟回来 1 次（之前每天 1 次、每周 3 次）；
 * 气血只靠时间从空到满要 fullMinutes 分钟（之前每小时 4%，约 25 小时）。 */
export const battleLimits={sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,restMinutes:1,rounds:12} as const;
export const battleLimitRange={sortieCap:[1,20],sortieEvery:[1,720],fullMinutes:[1,4320],challengedPerDay:[1,20],restMinutes:[0,120]} as const;
/** 回合上限：v15 起 50 回合（2026-12-11 宗主），之前 12 回合（battleLimits.rounds）。 */
export const roundsSince={v:15,rounds:50};
export const roundsAt=(v:number)=>v>=roundsSince.v?roundsSince.rounds:battleLimits.rounds;
export type BattleLimits={sortieCap:number;sortieEvery:number;fullMinutes:number;challengedPerDay:number;/** 喘口气（冷却）几分钟 */restMinutes:number;rounds:number};
/** 气血每小时回上限的几成（只靠时间）。 */
export const hourShare=(L:Pick<BattleLimits,'fullMinutes'>)=>60/L.fullMinutes;
/** Default prices; the owner may change them. 还魂丹 has no weekly limit. */
export const battlePotions={heal:{name:'回春丹',price:20},revive:{name:'还魂丹',price:40}} as const;
/** The most of each potion a member may keep. */
export const potionHoldLimit=20;
/** 伏魔丹、回元丹（2026-12-12 宗主）：可存进储物戒或当场服用，服用后对自己所有灵宠生效 1 小时：伏魔丹首领战伤害 ×2（生效时开打的那一场），
 * 回元丹气血随时间恢复 ×2（打球、灵果、丹药回的不变）。还在生效时再服，往后再接 1 小时，最多攒到 24 小时。宗主可以改价格。 */
export const battleBuffs={raid:{name:'伏魔丹',price:30,mult:2},regen:{name:'回元丹',price:20,mult:2}} as const;
export type BattleBuff=keyof typeof battleBuffs;
export const buffMs=3600000,buffAheadCap=24*3600000;
/** When a buff was on: one window per pill, end to end. */
export type BuffWindow={from:number;until:number};
/** How long of [a,b] falls inside the windows. */
export const inWindows=(w:readonly BuffWindow[]|undefined,a:number,b:number)=>(w??[]).reduce((n,x)=>n+Math.max(0,Math.min(b,x.until)-Math.max(a,x.from)),0);
/** The end of the buff on at `now` (the windows run end to end), or 0 when it is off. */
export function buffUntil(w:readonly BuffWindow[]|undefined,now:number){
 let end=0;for(const x of [...(w??[])].sort((p,q)=>p.from-q.from))if(x.until>now&&x.from<=Math.max(now,end))end=Math.max(end,x.until);
 return end;
}
/** Milliseconds until 气血 reaches `to` from `hp` at `now` by time alone, faster (×mult) inside the windows. */
export function msToReach(hp:number,to:number,max:number,rate:number,now:number,w?:readonly BuffWindow[],mult:number=battleBuffs.regen.mult){
 if(hp>=to)return 0;
 let need=(to-hp)/(max*rate)*3600000,t=now;
 for(const x of [...(w??[])].filter(x=>x.until>now).sort((p,q)=>p.from-q.from)){
  const from=Math.max(t,x.from);
  if(from>t){if(need<=from-t)return Math.ceil(t+need-now);need-=from-t;t=from}
  const fast=(x.until-t)*mult;if(fast<=0)continue;
  if(need<=fast)return Math.ceil(t+need/mult-now);need-=fast;t=x.until;
 }
 return Math.ceil(t+need-now);
}
/** 以大欺小（2026-12-10 起按宗主要求）：高品阶打赢低品阶，击倒灵兽币和亲密只给这么多：高一阶一半，高两阶三分之一。 */
export const bullyShare=[1,1/2,1/3] as const;
/** The share of the rewards for a winner of `winner` stage over a loser of `loser` stage. */
export const winShare=(winner:FightStage,loser:FightStage)=>bullyShare[Math.max(0,Math.min(2,stageRank[winner]-stageRank[loser]))];
/** 打等级比自己低的（v19 起，2026-12-11 宗主）：赢家每比输家高 1 级，击倒灵兽币、亲密和赢了回血少一成，高 10 级以上就都没有，
 * 也不得战意。和以大欺小（品阶）相乘。 */
export const levelBully={since:19,per:0.1};
/** v21 (2026-12-11 宗主: 只有相差 10 级或高一个品阶才开始减少)：高不到 10 级照拿满（击倒 10 灵兽币、回复上限 50% 气血），
 * 从高 10 级起每级少一成：高 10 级九成，高 19 级以上就都没有。品阶的以大欺小照旧相乘。 */
export const levelGrace={since:21,free:9};
export const levelShare=(winner:number,loser:number,v:number)=>{
 if(v<levelBully.since)return 1;
 const gap=Math.max(0,winner-loser)-(v>=levelGrace.since?levelGrace.free:0);
 return Math.max(0,1-levelBully.per*Math.max(0,gap));
};
type RewardRank={stage:FightStage;level:number};
/** 亲密、战意、胜后回血与出征败扣沿用原等级和品阶规则。 */
export const rewardShare=(winner:RewardRank,loser:RewardRank,v:number)=>winShare(winner.stage,loser.stage)*levelShare(winner.level,loser.level,v);
// 胜利灵兽币单独折算。每档以十分位计，品阶为 1、1/2、1/3；乘积可用整数份数 / 60 精确表示。
function winCoinUnits(winner:RewardRank,loser:RewardRank){
 const steps=Math.floor(Math.max(0,winner.level-loser.level)/levelStride.every);
 const tenths=Math.max(0,10-levelStride.tenths*steps);
 return tenths*Math.round(6*winShare(winner.stage,loser.stage));
}
export const winCoinsShare=(winner:RewardRank,loser:RewardRank,v:number)=>
 v<levelStride.since?rewardShare(winner,loser,v):winCoinUnits(winner,loser)/60;
/** 净击倒先合计再取整（45 × 70% → 32，两只共 63）；旧版保留原来的运算顺序。 */
export const winCoinsAmount=(base:number,winner:RewardRank,loser:RewardRank,v:number,count=1)=>
 v<levelStride.since?Math.round(base*rewardShare(winner,loser,v)*count):Math.round(base*count*winCoinUnits(winner,loser)/60);
/** 斗法输了扣灵兽币（v19 起，2026-12-11 宗主）：只有出征的一方输了才扣（守家输了不扣），扣 coins × rewardShare（赢家是对方：
 * 被比自己高很多的打输了扣得少，以下犯上输了扣满），营救不扣；囊中不够就扣到 0 为止。 */
export const loseFine={since:19,coins:5};
/** 宗主可改的斗法奖励（2026-12-11 宗主，lib/domain/pet-battle.ts rewardsOf）：击倒灵兽币、赢了加的亲密、进攻方输了扣的灵兽币；
 * 击倒和全胜按 winCoinsAmount，亲密和败扣按 rewardShare 折算。不改的用默认值（battleSpirit.knockout、battleSpirit.affinity、loseFine.coins）。 */
export type BattleRewards={knockout:number;affinity:number;fine:number;winWindows?:import('./pet-win-windows').PetWinWindow[]};
export const battleRewardRange={knockout:[0,1000],affinity:[0,100],fine:[0,1000]} as const;
export const fineOf=(winner:{stage:FightStage;level:number},loser:{stage:FightStage;level:number},v:number,coins:number=loseFine.coins)=>v<loseFine.since?0:Math.round(coins*rewardShare(winner,loser,v));
export const battleLogLimit=10;
/** Ordinary cooldown after an active sortie or arranged duel, not after passive defense. The owner can change it. */
export const battleRestMs=battleLimits.restMinutes*60000;
/** 首领战进行中（lib/domain/pet-raid.ts raidUntil）也算在斗：那一场结束结算以前，它不能出征，也不能被挑战。 */
export const restingUntil=(pet:{fought?:number;lastActiveFight?:number|null;raidUntil?:number;battleUntil?:number},L:Pick<BattleLimits,'restMinutes'>=battleLimits)=>Math.max(pet.lastActiveFight===null?0:(pet.lastActiveFight??pet.fought??0)+L.restMinutes*60000,pet.raidUntil??0,pet.battleUntil??0);
/** 守家不用喘口气（2026-12-13 宗主）：出征或守家打完马上能再守，只有正在首领战或自己出招的斗法里才守不了。 */
export const defendBusyUntil=(pet:{raidUntil?:number;battleUntil?:number})=>Math.max(pet.raidUntil??0,pet.battleUntil??0);

export type Element='风'|'火'|'水'|'雷'|'土'|'圣灵'|'雪';
/** Kept mild on purpose: luck and moves matter more than who counters whom. */
export const elementEdge={strong:1.1,weak:0.91} as const;
/** 水克火、火克风、风克土、土克雷、雷克水；圣灵不克制谁，也不被谁克制。雪（极夜驯鹿）不在这条环里，见 counters。 */
const beats:Partial<Record<Element,Element>>={水:'火',火:'风',风:'土',土:'雷',雷:'水'};
/** a 克不克 b。雪从 v78 起克火、克水，被雷克。 */
export const counters=(a:Element,b:Element,v:number)=>beats[a]===b||v>=snowElementSince&&(a==='雪'?b==='火'||b==='水':a==='雷'&&b==='雪');
/** A kind's element as shown: one character, or two for a 双系 kind (樱冠六角 is 水雷). */
export const elementOf=(kind:PetKind,v:number=battleRulesVersion,practiceMyth=false)=>(battleElementAt(kind,v,practiceMyth)??'土') as Element;
/** 双系 (v11, 2026-12-11 宗主: 六角是水雷系): the elements a kind fights with under rules `v`; before v11 only the first. */
export const dualSince=11;
export const elementsOf=(kind:PetKind,v:number=battleRulesVersion,practiceMyth=false):Element[]=>{
 const element=elementOf(kind,v,practiceMyth),all=element==='圣灵'?['圣灵' as const]:[...element] as Element[];
 return v>=dualSince?all:all.slice(0,1);
};
/** 同系不克 (v14, 2026-12-11 宗主: 雷系克制水雷系是 bug): an element never counters a defender that has that element too, so
 * 雷 no longer beats the 水雷 樱冠六角 through its 水 side. Being countered still counts as before. */
export const sameElementSince=14;
/** 克制 in steps: +1 for each of the defender's elements the attacker's element beats, −1 for each that beats it. A 双系
 * attacker strikes with whichever of its elements does best. One element against one gives −1, 0 or +1 as before. */
export function battleElementLabel(kind:PetKind,v:number=battleRulesVersion,practiceMyth=false){
 return kind==='arceus'&&v>=arceusAllElementsSince?'全系':elementOf(kind,v,practiceMyth)+'系';
}
const battleElementsOf=(kind:PetKind,v:number,practiceMyth=false):readonly Element[]=>kind==='arceus'&&v>=arceusAllElementsSince?arceusPlates:elementsOf(kind,v,practiceMyth);
function elementMatchup(xs:readonly Element[],ys:readonly Element[],v:number){
 return Math.max(...xs.map(x=>{const n=ys.reduce((n,y)=>n+(counters(x,y,v)?1:counters(y,x,v)?-1:0),0);return v>=sameElementSince&&ys.includes(x)?Math.min(n,0):n}));
}
export function elementSteps(a:PetKind,b:PetKind,v:number=battleRulesVersion){
 return elementMatchup(battleElementsOf(a,v),battleElementsOf(b,v),v);
}
type ArceusPlate=Exclude<Element,'圣灵'|'雪'>;
const arceusPlates:readonly ArceusPlate[]=['土','风','火','水','雷'];
export const plateName:Record<ArceusPlate,string>={土:'大地石板',风:'蓝天石板',火:'火球石板',水:'水滴石板',雷:'雷电石板'};
type Combatant=Pick<Side,'f'|'plate'|'xs'>;
export const combatElements=(p:Combatant,v:number):readonly Element[]=>(v>=xiongshuiSince?xiongshuiDefend(p):undefined)??(v>=arceusPlateSince&&p.f.kind==='arceus'&&p.plate?[p.plate]:battleElementsOf(p.f.kind,v,p.f.practiceMyth));
export function battleElementSteps(a:Combatant,b:Combatant,v:number){
 return elementMatchup(combatElements(a,v),combatElements(b,v),v);
}
/** 招式分属性（v52，2026-12-13 宗主：技能也要分类，不能单单看灵宠的）：五行克制按出手那一招的属性算，不再按灵宠。普通攻击
 * （本命第一招、不用冷却，含四招都在冷却时的本能一击和顺风追击）和通用秘术没有属性，不算克制；其余本命招式跟灵宠本系，双系的
 * 每招固定一系（moveElementPicks，没列的用第一系），阿尔宙斯的本命招式未举石板时是全系、举起后跟石板；秘术按秘术自己的属性。挨打的一方仍按
 * 灵宠（和石板）的属性算。v51 及以前仍按灵宠算，旧战报照原样回放。 */
export const moveElementPicks:Partial<Record<PetKind,Partial<Record<SkillId,Element>>>>={axolotl:{zap:'雷',laser:'雷'},feiyue:{tide:'火'},feifei:{ffVeil:'水',ffEase:'水',ffDream:'风'},...xiongshuiElementPicks};
export function moveElement(f:Pick<Fighter,'kind'|'stage'|'sheet'|'practiceMyth'>,id:SkillId,v:number=battleRulesVersion):Element|undefined{
 if(isScroll(id)){const e=scrollElement(id);return e==='通用'?undefined:e}
 if(isArt(id)){const e=crafted(id)?(f.sheet?.[id] as Recipe|undefined)?.element:petArts[id]?.element;return !e||e==='通用'?undefined:e}
 const first=skillsAt(f.kind,f.stage,moveVersion(f,v),f.practiceMyth)[0];
 if(id==='basic'||id==='pearlCounter'||first?.id===id&&!first.cd)return undefined;
 if(v>=lionDualSince&&isCrystalLion(f.kind)&&id==='lionPounce')return '雷';
 return moveElementPicks[f.kind]?.[id]??elementsOf(f.kind,v,f.practiceMyth)[0];
}
/** 这一招此刻打出的属性：阿尔宙斯的本命招式（不含秘术）未举石板时是全系，举起后跟石板；无属性为空。 */
export function strikeElements(me:Combatant,id:SkillId,v:number):readonly Element[]{
 const e=moveElement(me.f,id,v);
 // 九首齐吐（v67 九婴）：出招时按头多的那一系
 const jiuying=v>=xiongshuiSince?xiongshuiStrike(me,id):undefined;if(jiuying)return [jiuying];
 return !e?[]:me.f.kind==='arceus'&&!isArt(id)&&!isScroll(id)?combatElements(me,v):[e];
}
/** 一击的克制：v52 起按这一招（没给招式就是普通攻击，不算克制），之前按灵宠。 */
export function strikeSteps(me:Combatant,foe:Combatant,id:SkillId|undefined,v:number){
 if(v<moveElementSince)return battleElementSteps(me,foe,v);
 const xs=id===undefined?[]:strikeElements(me,id,v);
 return xs.length?elementMatchup(xs,combatElements(foe,v),v):0;
}
const canAttune=(foe:Combatant,v:number)=>!('noElement' in foe.f&&foe.f.noElement)&&!(v>=snowElementSince?['圣灵']:['圣灵','雪']).includes(elementOf(foe.f.kind));
/** 出招前预览和两种结算共用；双系取双方攻防克制净值最高的石板，平手按五行顺序。 */
export function plateFor(foe:Combatant,v:number):ArceusPlate|undefined{
 if(v<arceusPlateSince||!canAttune(foe,v))return;
 const against=combatElements(foe,v);
 if(against.length===arceusPlates.length)return; // 全系镜像没有可克制的单一石板
 if(against.length===1)return arceusPlates.find(e=>counters(e,against[0],v));
 let best=-Infinity,plate:ArceusPlate='土';
 for(const e of arceusPlates){
  const score=elementMatchup([e],against,v)-elementMatchup(against,[e],v);
  if(score>best){best=score;plate=e}
 }
 return plate;
}
/** 每只每场一次，换宠不重选，圣灵和无属性首领不消耗机会。 */
export function openingArceusPlate(me:Side,foe:Side,v:number):Pick<BattleStep,'move'|'name'|'note'|'plate'>|undefined{
 if(v<arceusOpeningSince||me.f.kind!=='arceus'||me.plate||me.hp<=0||foe.hp<=0)return;
 const plate=plateFor(foe,v);if(!plate)return;
 me.plate=plate;
 if(movesOf(me.f,v).some(s=>plateJudgment(me,s.id,v)))me.plateReady=true;
 return {move:'jade',name:'先机·五方创世碑',plate,note:plateName[plate]+'回应，转为'+plate+'系'+(me.plateReady?'，破障就绪':'')};
}
export function awakenArceusPlate(me:Side,foe:Side,step:{note?:string},v:number){
 if(v<arceusPlateSince||me.f.kind!=='arceus')return false;
 if(v>=arceusOpeningSince){step.note=(me.plate?plateName[me.plate]:'创世碑')+'砸向对手，防御上升';return true}
 const plate=me.plate?undefined:plateFor(foe,v);
 if(plate){
  me.plate=plate;
  if(movesOf(me.f,v).some(s=>plateJudgment(me,s.id,v)))me.plateReady=true;
  step.note='创世碑回应：'+plateName[plate]+'，转为'+plate+'系，防御上升'+(me.plateReady?'，破障就绪':'');
 }else{
  step.note=(me.plate?'守住'+plateName[me.plate]:'创世碑未响应')+'，防御上升';
 }
 return true;
}
const judgmentId=(me:Side)=>me.f.stage==='baby'?'butt':'quake';
/** 仅原生招式可用破障；未命中、被免疫、秘术和宗主完全替换的招式均不会消耗。 */
export const plateJudgment=(me:Side,id:SkillId,v:number)=>v>=arceusPlateSince&&me.f.kind==='arceus'&&!!me.plate&&id===judgmentId(me)&&!ruleFor(me.f,id,v)?.replace;
export const plateBurst=[1.30,1.32,1.50] as const;
export const plateWard={threshold:1.8,factor:[.87,.82,.75]} as const;
/** 仅对当前石板克制的对手生效；逐击判定，不叠层。看原始相克关系，不因白泽无视五行减伤而失效。 */
export function guardWithPlate(defender:Side,attacker:Side,mult:number,opts:StrikeOptions,v:number){
 return v>=arceusPlateSince&&!!defender.plate&&defender.f.kind==='arceus'&&(!!opts.atlas||mult>=plateWard.threshold)
  &&canAttune(attacker,v)&&battleElementSteps(defender,attacker,v)>0;
}
export function finishJudgment(me:Side,id:SkillId,step:{name?:string;hits?:BattleHit[];plate?:ArceusPlate},v:number){
 if(v<arceusPlateSince||!me.plate||me.f.kind!=='arceus')return;
 step.plate=me.plate;
 if(!plateJudgment(me,id,v))return;
 const broken=me.plateReady&&step.hits?.some(h=>h.damage>0);
 if(broken)delete me.plateReady;
 step.name=(broken?'破障·':'')+me.plate+'·'+step.name;
}
export type StrikeOptions={/** 掀天（v67 大风）：无视这一份防御 */xsPierce?:number;/** 反击独立随机流，不触发蓄力或会心。 */claw?:()=>number;crit?:number;ignoreDef?:boolean;atlas?:boolean;noWeak?:boolean;breakWard?:boolean;/** 出手的招式，v52 起按它的属性算克制 */move?:SkillId;/** 生肖破雾鸣只返还首段一半普通护体。 */zodiacHalfWard?:true};
/** 穿过本次护体、白泽图的减伤，不破坏层数或持续回合，不穿透基础防御和其他免伤。 */
export function afterWards(dmg:number,foe:Side,v:number,breakWard?:boolean,opts:StrikeOptions={},echo=false){
 if(breakWard)return dmg;
 const basic=foe.guard?0.5:foe.tiger==='guard'?tigerCrouch.ward:0;
 const ward=opts.zodiacHalfWard||foe.zodiac?zodiacWard(foe,basic,dmg,opts,v,echo):basic;
 if(ward)dmg*=1-ward;
 if(foe.insight)dmg*=1-atlasWard(foe,v);
 return dmg;
}
export const edgeFactor=(steps:number,edge:{strong:number;weak:number})=>steps>0?edge.strong**steps:steps<0?edge.weak**-steps:1;
export function elementFactor(a:PetKind,b:PetKind,v:number=battleRulesVersion){return edgeFactor(elementSteps(a,b,v),elementEdge)}

/** Attack, defence and speed at each stage; each kind leans one way. Tuned with scripts/pet-battle-sim.mjs so any two
 * pets of the same stage at full 气血 win 40% to 60% of the time. */
const stageStats:Record<FightStage,{atk:number;def:number;spd:number}>={baby:{atk:15,def:8,spd:10},adult:{atk:22,def:10,spd:10},ascend:{atk:29,def:12,spd:10}};
/** v23 新增谱尼；其他种类沿用原系数，历史战报按其保存的版本回放。 */
export const lean:Record<PetKind,{atk:number;def:number;spd:number;hp:number}>={
 ...zodiacLean,
 qinglong:{atk:1.03,def:1.02,spd:1.04,hp:1},
 zhuque:{atk:1.08,def:0.94,spd:1.1,hp:0.94},
 zhulong:{atk:1,def:0.99,spd:1.01,hp:1.01},
 qiongqi:{atk:1.06,def:0.92,spd:1.12,hp:0.976},
 taowu:{atk:1.04,def:1.05,spd:0.915,hp:1.079},
 taotie:{atk:0.98,def:1.08,spd:0.93,hp:1.086},
 xiezhi:{atk:1.03,def:1.014,spd:1.079,hp:0.998},
 pixiu:{atk:1.01,def:1.02,spd:0.985,hp:1.02},
 // 设计稿五只新灵宠（五只新灵宠设计.md）
 huodou:{atk:1.06,def:0.95,spd:1.05,hp:0.97},
 wenyao:{atk:1,def:0.98,spd:1.1,hp:0.98},
 feilian:{atk:1.02,def:0.96,spd:1.12,hp:0.97},
 dangkang:{atk:0.96,def:1.08,spd:0.9,hp:1.08},
 kui:{atk:1.08,def:1,spd:0.95,hp:1.02},
 // 圣诞四宠（2026-12-19）：糯团厚而慢，松猬均衡，灵狸快而薄，驯鹿攻高
 snowpuff:{atk:.95,def:1.1,spd:.9,hp:1.08},pinehog:{atk:1.02,def:1.05,spd:.96,hp:1},
 giftcoon:{atk:1.02,def:.95,spd:1.12,hp:.97},polardeer:{atk:1.06,def:1,spd:1.03,hp:1.01},
 puni:{atk:6,def:6,spd:3,hp:6},
 darkfox:{atk:1,def:1,spd:1.03,hp:1},
 crystallion:lionStatLean,roselion:lionStatLean,
 pearlcat:{atk:1,def:1.02,spd:1.02,hp:1.02},
 feiyue:{atk:0.98,def:0.96,spd:1.1,hp:0.97},
 qing:{atk:1.016,def:0.92,spd:1.15,hp:0.97},
 fire:{atk:0.948,def:0.95,spd:1.05,hp:0.97},
 water:{atk:1.057,def:1.03,spd:0.97,hp:1.03},
 /* 常见雷、土（2026-12-15 宗主）：紫电灵貂快而薄，岩甲灵鲮厚而慢 */
 mink:{atk:1.03,def:0.94,spd:1.12,hp:0.96},pangolin:{atk:0.96,def:1.1,spd:0.92,hp:1.06},
 dragon:{atk:0.838,def:1,spd:0.97,hp:1},
 phoenix:{atk:1.052,def:0.97,spd:1.03,hp:0.97},
 qilin:{atk:1.18,def:1.1,spd:0.92,hp:1.03},
 feifei:{atk:1.04,def:.984,spd:1.048,hp:1.035},
 starDeer:{atk:1.12,def:1,spd:0.99,hp:1},
 chaoling:{atk:1,def:1.04,spd:0.98,hp:1.06},
 /* 凶水八宠（v70，2026-12-15 宗主）：封豨厚重慢，大风最慢（逆风吃速度差），金乌、天狗快。 */
 fengxi:{atk:1,def:1.12,spd:.9,hp:1.06},dafeng:{atk:1.04,def:.97,spd:.88,hp:1},xiushe:{atk:1,def:1.02,spd:.96,hp:1.05},
 yayu:{atk:1.06,def:.98,spd:1,hp:1.02},zaochi:{atk:1.02,def:1.04,spd:.97,hp:1},jiuying:{atk:1.05,def:1,spd:1,hp:1.05},
 jinwu:{atk:1.04,def:.96,spd:1.08,hp:.97},tiangou:{atk:1,def:.97,spd:1.06,hp:.98},
 tiger:{atk:1.08,def:0.95,spd:1.08,hp:0.97},
 turtle:{atk:0.9,def:1.2,spd:0.85,hp:1.1},
 kun:{atk:1,def:1,spd:1.05,hp:1},
 axolotl:{atk:0.924,def:1.03,spd:0.95,hp:1.05},
 duck:{atk:1.016,def:0.95,spd:1.1,hp:0.97},
 fairy:{atk:1.23,def:1.23,spd:1.18,hp:1.15},
 psyduck:{atk:1.26,def:1.22,spd:1.22,hp:1.14},
 arceus:{atk:1.18,def:1.1,spd:0.92,hp:1.03},
 pikachu:{atk:0.838,def:1,spd:0.97,hp:1},
 moon:{atk:0.96,def:1.0,spd:1.05,hp:1.02},
 /* 昆仑灵蛋 (2026-12-11): each takes the build and moves of a rare pet it resembles, so the balance found for that pet holds —
  * 白狼 like 鲲鹏 (swift, lifesteal), 熊猫 like 玄武 (tough), 雪豹 like 白虎 (cat, crits and combos), 白泽原来的复活只留给第 44 版及之前的战报。 */
 wolf:{atk:1,def:1,spd:1.05,hp:1},
 panda:{atk:0.9,def:1.2,spd:0.85,hp:1.1},
 leopard:{atk:1.08,def:0.95,spd:1.08,hp:0.97},
 fuzhu:{atk:1.057,def:1.03,spd:0.97,hp:1.03},
 bifang:{atk:0.948,def:0.95,spd:1.05,hp:0.97},
 dijiang:{atk:1,def:1,spd:1.05,hp:1},
 baize:{atk:1.052,def:0.97,spd:1.03,hp:0.97},
};
/** Each pet's attack at each stage (baby, adult, ascend), found by scripts/pet-battle-tune.ts. */
export const power:Record<PetKind,[number,number,number]>={
 ...zodiacAttack,
 qinglong:[1,1,1],
 zhuque:[1,1,1],
 zhulong:[1,1,1],
 qiongqi:[1,1,1],
 taowu:[1,1,1],
 taotie:[1,1,1],
 xiezhi:[1,1,1],
 pixiu:[1,1,1],
 huodou:[1,1,1],wenyao:[1,1,1],feilian:[1,1,1],dangkang:[1,1,1],kui:[1,1,1],
 snowpuff:[1,1,1],pinehog:[1,1,1],giftcoon:[1,1,1],polardeer:[1,1,1],
 fuzhu:[0.993,1.029,0.891],bifang:[0.904,0.986,0.904],dijiang:[0.71,0.721,0.758],
 darkfox:[.90,.94,.98],
 crystallion:lionAttackStages,roselion:lionAttackStages,
 pearlcat:[1,1,1],
 feiyue:[0.819,1.108,1.221],
 feifei:[1,1,1],
 starDeer:[0.94,0.95,0.933],
 chaoling:[1,1,1],
 fengxi:[1,1,1],dafeng:[1,1,1],xiushe:[1,1,1],yayu:[1,1,1],zaochi:[1,1,1],jiuying:[1,1,1],jinwu:[1,1,1],tiangou:[1,1,1],
 mink:[0.917,0.907,0.804],pangolin:[1.252,1.33,1.379],
 puni:[1,1,1],qing:[0.959,1.097,1.041],fire:[0.904,0.986,0.904],water:[0.993,1.029,0.891],dragon:[1.001,1.043,0.941],phoenix:[0.814,0.999,0.914],qilin:[0.94,0.95,0.933],tiger:[0.814,0.863,0.895],turtle:[0.919,0.766,0.771],kun:[0.71,0.721,0.758],axolotl:[1.011,0.94,0.85],duck:[0.97,1.015,1.005],moon:[0.847,0.822,0.81],fairy:[1,1,1],psyduck:[1,1,1],arceus:[0.94,0.95,0.933],pikachu:[1.001,1.043,0.941],wolf:[0.71,0.721,0.758],panda:[0.919,0.766,0.771],leopard:[0.814,0.863,0.895],baize:[0.814,0.999,0.914]};
/** 攻击系数从某一版规则起改了的种类：樱冠六角 v8 换了新技能，按新技能重调（2026-12-11 宗主）；v12 透明免伤回血以后攻击调低，
 * 让同品阶胜率约七成（宗主要求）；密探灵鸭 v13 加强到对同品阶珍稀灵宠平均约 55%（亲密 Lv.5–30，2026-12-11 宗主：比珍稀灵宠强一点）。
 * v16（2026-12-11 宗主：调平衡，不算六角）：全部重调，同品阶、同稀有度对打各约五成（樱冠六角约七成、密探灵鸭约 55%、
 * 阿尔宙斯对珍稀约 65%，保持原来的定位）；见 docs/PET_BATTLE.md。旧战报仍用 power。
 * v19（2026-12-11 宗主：整体调平衡，樱冠六角太超模）：再全部重调（scripts/pet-battle-tune.ts 的做法，Lv.20），同稀有度对打各约五成，
 * 樱冠六角也回到约五成；密探灵鸭对珍稀约 55%、阿尔宙斯约 65% 照旧。 */
export const powerFrom:Partial<Record<PetKind,{since:number;p:[number,number,number]}[]>>={
 // 山海三灵按同档对手、同阶段 Lv.20 交替先后手模拟，分别调到约五成胜率。
 fuzhu:[{since:32,p:[1.161,1.266,1.187]}],
 darkfox:[{since:darkFoxSince,p:[.87,1,1.20]}],
 crystallion:lionPowerCurve,roselion:lionPowerCurve,
 pearlcat:[{since:pearl.since,p:[.88,1.33,1.43]}],
 // v41 九尾狐媚以后按白泽的胜率调（foxCharm）
 feiyue:[{since:41,p:[0.655,0.865,1.15]},{since:43,p:[0.82,1.02,1.25]}],
 bifang:[{since:32,p:[0.917,1.067,1.21]}],
 dijiang:[{since:32,p:[0.823,0.91,1]}],
 qing:[{since:16,p:[1.053,1.226,1.271]},{since:19,p:[1.155,1.318,1.338]}],
 fire:[{since:16,p:[0.974,1.083,1.165]},{since:19,p:[1.134,1.174,1.262]}],
 water:[{since:16,p:[1.116,1.205,1.18]},{since:19,p:[1.226,1.234,1.275]}],
 dragon:[{since:16,p:[1.254,1.259,1.084]},{since:19,p:[1.225,1.251,1.117]}],
 phoenix:[{since:16,p:[0.869,1.13,1.048]},{since:19,p:[0.877,1.145,1.057]}],
 feifei:[{since:feifeiSince,p:[.839,1.056,1.335]}],
 // 凶水八宠（v70）：九婴对标白泽（略强）；猰貐、金乌对标绯月九尾；其余五只走机制特攻，对红档约五成（天狗略低）。
 // 本命 Lv.1 自动单挑按 scripts/pet-xiongshui-sim.ts 调。
 fengxi:[{since:xiongshuiSince,p:[1.126,1.081,1.033]}],dafeng:[{since:xiongshuiSince,p:[0.907,0.922,1]}],xiushe:[{since:xiongshuiSince,p:[0.977,1.011,1.23]}],yayu:[{since:xiongshuiSince,p:[0.777,0.922,1.118]}],zaochi:[{since:xiongshuiSince,p:[1.43,1.111,1.09]}],jiuying:[{since:xiongshuiSince,p:[0.899,1.048,1.33]}],jinwu:[{since:xiongshuiSince,p:[0.93,1.204,1.497]}],tiangou:[{since:xiongshuiSince,p:[0.818,0.803,0.91]}],
 // 圣诞四宠（2026-12-19）：糯团、松猬对红档约五成，灵狸、驯鹿对金档约五成（scripts/pet-xiongshui-sim.ts 调）。
 snowpuff:[{since:0,p:[1.196,1.356,1.449]}],pinehog:[{since:0,p:[0.988,0.966,1.137]}],giftcoon:[{since:0,p:[1.207,1.326,1.5]}],polardeer:[{since:0,p:[0.78,0.965,1.07]}],
 // 星穗灵鹿在 v56 加入，沿用同系珍稀的基础模板；独立存入当期强度，不改变任何旧宠系数。
 starDeer:[{since:56,p:[1.08,1.14,1.221]}],
 chaoling:[{since:chaolingSince,p:[0.93,1.12,1.3]}],
 qilin:[{since:16,p:[1.022,1.092,1.229]},{since:19,p:[0.998,1.09,1.221]}],
 tiger:[{since:16,p:[0.924,1,1.127]},{since:19,p:[0.918,1,1.15]}],
 turtle:[{since:16,p:[1.022,0.894,1.017]},{since:19,p:[0.997,0.906,1.037]}],
 kun:[{since:16,p:[0.82,0.882,0.974]},{since:19,p:[0.816,0.886,1.004]}],
 axolotl:[{since:8,p:[0.867,0.901,0.794]},{since:9,p:[0.867,0.83,0.726]},{since:12,p:[0.867,0.765,0.68]},{since:16,p:[0.978,0.839,0.74]},{since:19,p:[0.857,0.746,0.664]}],
 duck:[{since:13,p:[1.07,1.16,1.27]},{since:16,p:[1.218,1.321,1.461]},{since:19,p:[1.204,1.343,1.505]}],
 moon:[{since:16,p:[0.959,1.005,1.132]},{since:19,p:[0.956,0.985,1.137]}],
 fairy:[{since:16,p:[0.659,0.493,0.545]},{since:19,p:[0.648,0.477,0.552]}],
 psyduck:[{since:16,p:[0.84,0.905,0.735]},{since:19,p:[0.825,0.911,0.759]}],
 arceus:[{since:16,p:[0.955,1.021,1.124]},{since:19,p:[0.93,1.01,1.128]},{since:arceusPlateSince,p:[1.004,1.111,1.297]}],
 pikachu:[{since:16,p:[1.254,1.259,1.084]},{since:19,p:[1.225,1.251,1.117]}],
 wolf:[{since:16,p:[0.79,0.848,0.974]},{since:28,p:[0.806,0.888,0.986]}],
 panda:[{since:16,p:[0.985,0.848,0.956]},{since:28,p:[1.015,0.911,1.038]}],
 leopard:[{since:16,p:[0.943,1.029,1.174]},{since:28,p:[0.945,1.041,1.199]}],
 baize:[{since:16,p:[0.861,1.129,1]},{since:28,p:[0.88,1.175,1.063]},{since:29,p:[0.851,1.142,0.957]},{since:baizeBook.since,p:[0.83,1.055,0.905]},{since:baizeAtlas.since,p:[.73,.85,.98]}]};
/** 首领战的首领和护法（petId 'boss'）按这一版的攻击系数出手：v28 调昆仑四灵当灵宠的强弱，不改首领战的难度（2026-12-12）。 */
export const bossPowerV=27;
/** 赢了回血 (2026-12-11, 宗主; changed to winnerHp below the same day): the side that won gets 气血 back once the fight is over. Defending (守家, side 1) and
 * winning, it is back where it was before the fight; setting out (出征, side 0) and winning, half of what it lost this
 * fight comes back. The replay still shows the fight as it was; the losing side keeps what it has left. In 约战
 * (lib/domain/pet-duel.ts) both sides set out: the winner's pets still standing get half back. From winnerHealSince on. */
export const winnerHealSince=Date.parse('2026-12-11T10:15:44Z');
/** The first rule, for battles from winnerHealSince until winnerMaxSince: half of what it lost; 守家 back to the start. */
export function winnerHalfHp(side:0|1,before:number,after:number){
 if(after>=before)return after;
 return side===1?before:after+Math.round((before-after)/2);
}
/** From winnerMaxSince (2026-12-11 宗主: 胜利了恢复上限的 50%): the winner gets back half of its 气血上限, up to full;
 * a 守家 win still ends no lower than it started. */
export const winnerMaxSince=Date.parse('2026-12-11T11:15:00Z'),winnerMaxShare=0.5;
export function winnerHp(side:0|1,before:number,after:number,max:number,share=1){
 // v19: a win over a lower level (rewardShare) brings less back; 守家 still ends no lower than it started
 const gained=Math.max(after,Math.min(max,after+Math.round(max*winnerMaxShare*share)));
 return side===1?Math.max(before,gained):gained;
}
/** 赢了回血 as it was when a battle at `at` was fought: none before winnerHealSince. */
export function winnerHpAt(at:number,side:0|1,before:number,after:number,max:number,share=1){
 return at>=winnerMaxSince?winnerHp(side,before,after,max,share):at>=winnerHealSince?winnerHalfHp(side,before,after):after;
}
/** The attack factor of a kind at a stage under rules `v`. */
/** v26 固定出手顺序 shifts some kinds in 斗法: those that lived on going first lose a little, those whose guards now always
 * count gain. Their attack in fight() is put back so that each wins about as often as under v25 (化形 Lv.20, every kind
 * against every other at each stage, within about a point). Only the auto battle: 约战 and 首领战 always took turns. */
/** [幼崽, 成年, 化形] */
export const turnOrderTune:Partial<Record<PetKind,[number,number,number]>>={fuzhu:[0.979,0.995,1.001],bifang:[1.009,1.015,1.01],dijiang:[0.999,1,1.039],qing:[1.001,1.019,1.03],fire:[1.009,1.015,1.01],water:[0.979,0.995,1.001],dragon:[0.97,0.989,0.992],phoenix:[1.007,1.013,1.035],qilin:[0.99,1,0.941],tiger:[0.996,0.976,0.991],turtle:[0.979,1,0.99],kun:[0.995,1,1.042],axolotl:[0.998,1.011,1.027],duck:[0.98,1.04,1.013],moon:[0.999,0.86,0.912],fairy:[1.003,0.988,1.025],psyduck:[0.982,1.013,0.982],arceus:[0.99,1,0.942],pikachu:[0.97,0.989,0.992],wolf:[0.999,1,1.039],panda:[0.978,1,1],leopard:[1.008,0.971,0.984],baize:[1.007,1.013,1.035]};
export const powerOf=(kind:PetKind,stage:FightStage,v:number=battleRulesVersion)=>{const o=powerFrom[kind]?.filter(x=>v>=x.since).at(-1);return (o?o.p:power[kind])[stageRank[stage]]};
/** 稀有度加成 (docs/PET_BATTLE.md): 珍稀 and 宗主赠予 pets hit harder and have more 气血 than the three common ones,
 * by the same factor on both, so they win clearly against a common pet of the same stage. Each tier is balanced within
 * itself by scripts/pet-battle-tune.ts. */
export const rarityEdge:Record<'draw'|'rare'|'gift'|'shanhai'|'zodiac',number>={draw:1,rare:1.18,gift:1.18,shanhai:1.2,zodiac:1.18};
export const rarityOf=(kind:PetKind)=>petInfo(kind)?.pool??'draw';
/** Single kinds stronger than their tier, from a rules version on: 阿尔宙斯 (2026-12-10, 宗主要求加强) from v3;
 * 昆仑白泽 (2026-12-11, 宗主: a bit stronger than the rare pets) like 密探灵鸭, about 57% against them. */
/** 密探灵鸭: v4 only ×1.14 instead of the gift ×1.18 (2026-12-11); from v5 see dodgeOdds. */
/** Per kind, from which rules version on: the last entry whose `since` the battle's version has reached counts. */
export const kindEdge:Partial<Record<PetKind,{edge:number;since:number}[]>>={jiuying:[{edge:1.22,since:xiongshuiSince}],jinwu:[{edge:1.22,since:xiongshuiSince}],yayu:[{edge:1.22,since:xiongshuiSince}],arceus:[{edge:1.3,since:3}],baize:[{edge:1.22,since:0}],duck:[{edge:1.14,since:4},{edge:1.22,since:5}]};
/** 密探灵鸭 from v5 (2026-12-11, 宗主: it was the dodging, not the numbers): 潜伏 dodges the next attack
 * and 声东击西 makes the next move miss only with these odds; before v5 both always worked. Other dodges (扶摇) are as they were.
 * To make up a little, ×1.22: about 36% against rare pets of its stage (it was 45%), still well ahead of the common ones. */
export const dodgeOdds={lurk:0.6,feint:0.75,since:5};
/** 变透明（v9 起，2026-12-11 宗主）：成年和化形的樱冠六角，一场里气血第一次掉到一半以下时身体变透明，
 * 接下来两回合受伤减半，每场一次。不是闪避：照样会被打中。 */
/** guard 3: what is left of this round wears one off, so the next two rounds (in 约战 the other side's next two moves) are halved. */
export const clearSkin={kind:'axolotl' as PetKind,below:0.5,guard:3,since:9};
/** v12 起（2026-12-11 宗主）：透明的两回合完全不受伤（灼烧、中毒也不掉），这两回合每回合回复 10% 气血。
 * rounds 3: the rest of the round it turned clear in and two more; in 约战 the other side's next two moves. */
export const clearImmune={since:12,rounds:3,heal:0.1};
/** 樱华蚀愈（v35 起，2026-12-13 宗主：六角打不过麒麟太离谱）：化形的樱冠六角伤害低、靠透明和吸血撑，碰上带不动明王的坦克几乎
 * 赢不了（化形 Lv.20、技能修满、带两个秘术，模拟里对碧玉麒麟约 1%、竹灵熊猫 1%、玄武 2%）。现在它每次打中对方，对方接下来两回合
 * （约战里是对方接下来两次出手）秘术回的气血（不动明王）只剩三成；普通回血招、吸血、复活和魂印照旧，所以不带秘术的对局不变。
 * 模拟（同档、各带破军和自己五行的秘术）：对麒麟约 35%、熊猫 38%、玄武 57%，对同档平均 44% → 52%。只有化形才有。
 * v37 起撤掉（2026-12-13 宗主：不能单独加强六角，要找原因）：上面的模拟给六角配的是泡泡弹、爱心光波、破军、玄冰封，没带樱花激光和
 * 九霄神雷。六角自己的招伤害低（化形攻击系数 0.66），本事在秘术上（种类系数 1.25）。同档每只都按模拟里最好的四招携带时，没有樱华蚀愈
 * 的六角平均约 78%、同档最高，带霹雷、樱花激光、玄冰封、九霄神雷对麒麟约 50%、熊猫和玄武约 76%；加上樱华蚀愈对熊猫、玄武到 94%。
 * 所以打不过坦克是携带的问题，不是数值问题。第 35、36 版的战报照原样回放。 */
export const wiltRule={kind:'axolotl' as PetKind,stage:'ascend' as FightStage,since:35,until:37,rounds:2,share:0.3};
export const wilts=(f:Pick<Fighter,'kind'|'stage'>,v:number)=>v>=wiltRule.since&&v<wiltRule.until&&f.kind===wiltRule.kind&&f.stage===wiltRule.stage;
/** A 秘术 heal under 樱华蚀愈 is cut; `wilt` is only ever set under v35 and v36, so other battles heal as they do. */
export const wiltHeal=(me:{wilt?:number},n:number)=>me.wilt?n*wiltRule.share:n;
/** v17 起（2026-12-11 宗主：残血开局也得触发）：开打时气血就不到一半，一上场就变透明——斗法里是第 1、2 回合免伤、各回 10%，
 * 约战里是轮到任一方出招、它在场上时（开局、换上场都算）。之前要等它再挨一下才会触发。 */
export const clearOpenSince=17;
/** 直击在每段扣血前判定，后续段会立即看到免伤。开场和非直击仍按原规则在存活时判定。 */
export function turnsClear(me:Side,v:number,hit?:BattleHit){
 if(v<clearSkin.since||me.cleared||me.f.kind!==clearSkin.kind||me.f.stage==='baby'||me.hp<=0)return false;
 const skin=me.f.sheet?.skin;
 if(hit){
  const at=skin?me.f.max*skin.threshold/100:me.f.max*clearSkin.below;
  if(v<clearStopSince||at<=0||hit.damage<=0||me.hp-hit.damage>at)return false;
  hit.damage=Math.max(0,me.hp-Math.ceil(at));
  hit.clearStart=true;
 }else if(me.hp>=me.f.max*(skin?skin.threshold/100:clearSkin.below))return false;
 me.cleared=true;
 if(v>=clearImmune.since)me.clear=clearImmune.rounds;else me.guard=Math.max(me.guard,clearSkin.guard);
 return true;
}
/** 透明回血 (v12): 10% of its 气血上限; what it actually got back. */
export function clearHeal(me:Side){const before=me.hp;me.hp=Math.min(me.f.max,me.hp+Math.round(bodyOf(me.f)*(me.f.sheet?.skin?me.f.sheet.skin.heal/100:clearImmune.heal)));return me.hp-before}
/** 稀有度加成 of a kind under the rules of version `v` (the current ones by default). */
export const edgeOf=(kind:PetKind,v:number=battleRulesVersion)=>{const k=kindEdge[kind]?.filter(x=>v>=x.since).at(-1);return k?k.edge:rarityEdge[rarityOf(kind)]};
export const hpLean=(kind:PetKind)=>lean[kind]?.hp??1;
export const petMaxHp=(kind:PetKind,stage:FightStage,level:number)=>Math.round(maxHp(stage,level)*hpLean(kind)*edgeOf(kind));
/** 攻击、防御、气血上限 as a fight starts, for the 灵宠园 page: each stage, and each 亲密 Lv up to Lv.100, raises all three.
 * 攻击 and 防御 are shown ×10 so a single level shows; 气血 is the real 气血上限. */
export const petDefense=(kind:PetKind,stage:FightStage,level:number)=>stageStats[stage].def*lean[kind].def*levelFactor(level);
export const petStats=(kind:PetKind,stage:FightStage,level:number,defense?:number,nature?:NatureId)=>{const s=side({kind,stage,level,hp:0,max:0,defense,nature},battleRulesVersion);return {atk:Math.round(s.atk*10),def:Math.round(s.def*10),hp:petMaxHp(kind,stage,level)}};

export type PuniSealId='seal_void'|'seal_element'|'seal_energy'|'seal_life'|'seal_cycle'|'seal_eternal'|'seal_purity';
export type SkillId=SnowMove|ZodiacMove|LionMove|XiongshuiMove|PearlMove|FeifeiMove|ScrollId|MythMove|'tideShake'|'reveal'|DarkMove|'siphon'|'edict'|ArtId|PuniSealId|'basic'|'gust'|'spin'|'tailwind'|'spark'|'foxfire'|'kindle'|'veil'|'surge'|'nourish'|'claw'|'flash'|'roar'|'thunder'|'plume'|'cry'|'rebirth'|'butt'|'jade'|'quake'|'bliss'|'pat'|'bubble'|'regen'|'tide'|'peck'|'lurk'|'ambush'|'feint'|'swipe'|'rend'|'howl'|'storm'|'slam'|'shell'|'coil'|'mountain'|'flap'|'soar'|'swallow'|'nine'|'lull'|'mend'|'fullmoon'|'bubbleshot'|'heart'|'zap'|'laser'|'breeze'|'ember'|'scale'|'crouch';
export type Skill={id:SkillId;name:string;effect:string;cd:number};
const sk=(id:SkillId,name:string,effect:string,cd=3):Skill=>({id,name,effect,cd});
/** 玄武和熊猫共用 shell。只调整玄武，旧战报和进行中的约战仍按开战版本结算。 */
const turtleTuneSince=34;
export const shellTurns=(kind:PetKind,v:number)=>kind==='turtle'&&v>=turtleTuneSince?1:2;
/** 踏雪灵豹的伏雪和谱尼的能量封印也使用 crouch，仍按双倍结算。 */
const tigerTune={since:36,charge:1.6,shenlei:0.85} as const;
const tunedTiger=(kind:PetKind|undefined,v:number)=>kind==='tiger'&&v>=tigerTune.since;
const modernCrouch=(kind:PetKind,v:number,raid=false)=>kind==='tiger'&&v>=tigerCrouch.since&&!raid;
const ordinaryCharge=(kind:PetKind,v:number)=>tunedTiger(kind,v)?tigerTune.charge:2;
export const chargeMultiplier=(kind:PetKind,v:number,raid=false)=>modernCrouch(kind,v,raid)?tigerCrouch.power:ordinaryCharge(kind,v);
const crouchText='减伤 20% 一回合，与护体、御势取高。下次出招首个命中段 ×1.5；整招落空、纯辅助或换宠则失效';
/** 仅在闪避、免疫、失手判定之后调用；拦截的是攻击倍率，不放大招式原值去触发石板。 */
export function consumeHitCharge(me:Side,v:number,echo=false){
 const ordinary=me.charged?ordinaryCharge(me.f.kind,v):1;
 me.charged=false;
 if(me.tiger!=='ready'||echo)return ordinary;
 delete me.tiger;
 return Math.max(ordinary,tigerCrouch.power);
}
/** 本次已实际施招，即使全空或纯辅助，也不能把旧蓄力留给再下一招。 */
export function finishCrouch(me:Side,wasReady:boolean,step:{note?:string}){
 if(!wasReady)return;
 const spent=!me.tiger;
 if(me.tiger==='ready')delete me.tiger;
 step.note=[step.note,spent?'虎踞·首个命中段 ×1.5':'虎踞·本招未造成伤害，蓄力消散'].filter(Boolean).join('，');
}
const tideShakeHeal=.1;
const tideShakeEffect=(heal:boolean)=>'半血及以下首次用这招打出伤害时，灼烧或中毒少一跳'+(heal?'，回复气血上限的 '+Math.round(tideShakeHeal*100)+'%':'');
/** The four moves of each pet: the first two as a baby, the third once grown, the last once ascended. */
const formerArceus:[Skill,Skill,Skill,Skill]=[
 sk('butt','撞击','普通攻击',0),sk('jade','宇宙力量','防御 +40% 三回合'),sk('quake','制裁光砾','伤害 ×1.5'),sk('bliss','自我再生','两回合受伤减半，回复 15% 气血',4),
];
export const petSkills:Record<Exclude<PetKind,ShanhaiKind|DesignKind|ZodiacKind>,[Skill,Skill,Skill,Skill]>={
 fuzhu:[sk('basic','踏浪','普通攻击',0),sk('veil','水镜','到下一招前受伤减半，第一回合抢先'),sk('surge','四海潮生','伤害 ×1.5，被克制也不减'),sk('nourish','莲露回春','回复 30% 气血',4)],
 bifang:[sk('basic','白喙','普通攻击',0),sk('spark','赤纹','伤害 ×0.9，灼烧 3 回合'),sk('foxfire','焚羽','伤害 ×1.6'),sk('ember','金乌引焰','回复 10% 气血，下一击 ×2',4)],
 dijiang:[sk('flap','踏拍','普通攻击',0),sk('soar','回风舞','伤害 ×0.6，躲开对方下一次攻击'),sk('swallow','和鸣','伤害 ×1.3，回复造成伤害一半的气血'),sk('nine','天山鼓震','伤害 ×1.7，第一回合抢先出手',4)],
 darkfox:darkSkills,
 crystallion:lionSkills,roselion:lionSkills,
 pearlcat:pearlSkills,
 feiyue:[
  sk('basic','拂尾','普通攻击，打被魅惑的对方时吸取造成伤害一半的气血',0),
  sk('soar','踏花无痕','伤害 ×0.8，留下幻影：到下一招前受伤减半，必定魅惑对方（接下来两次出招各 30% 神魂颠倒、什么也做不了，还被吸走 5% 气血）'),
  sk('lull','回眸一笑','伤害 ×1，必定魅惑对方，对方攻击 −20% 三回合'),
  sk('tide','九尾焚月','伤害 ×2，打被魅惑的对方伤害 +50%',4)],
 puni:[sk('basic','圣灵之击','普通攻击',0),sk('seal_void','虚无封印','第一回合抢先，必定闪避下一次攻击'),sk('seal_life','生命封印','回复 30% 气血',4),sk('thunder','圣灵魔闪光','伤害 ×1.7，无视防御',4)],
 qing:[sk('basic','啄击','普通攻击',0),sk('gust','疾风','伤害 ×1.2，第一回合抢先出手'),sk('breeze','清风护羽','回复 15% 气血，到下一招前受伤减半，第一回合抢先'),sk('tailwind','顺风','上一招打中了就立刻再动一次',4)],
 fire:[sk('basic','抓挠','普通攻击',0),sk('spark','火星','伤害 ×0.9，灼烧 3 回合'),sk('foxfire','狐火','伤害 ×1.6'),sk('ember','浴火','回复 10% 气血，下一击 ×2',4)],
 mink:[sk('claw','电爪','普通攻击',0),sk('soar','残影','伤害 ×0.6，躲开对方下一次攻击'),sk('zap','紫电','伤害 ×1.5，30% 麻痹对方一回合'),sk('thunder','雷殛','伤害 ×1.7，无视防御',4)],
 pangolin:[sk('butt','拱撞','普通攻击',0),sk('shell','卷甲','到下一招前受伤减半，第一回合抢先'),sk('quake','掘地','伤害 ×1.5'),sk('mountain','岩崩','伤害 ×1.5，防御 +40% 三回合',4)],
 water:[sk('basic','甩尾','普通攻击',0),sk('veil','水幕','到下一招前受伤减半，第一回合抢先'),sk('surge','涌潮','伤害 ×1.5，被克制也不减'),sk('nourish','润泽','回复 30% 气血',4)],
 dragon:[sk('claw','龙爪','普通攻击',0),sk('scale','龙鳞','防御 +40% 三回合，回复 12% 气血'),sk('roar','雷鸣','伤害 ×1.7'),sk('thunder','雷霆','伤害 ×1.7，无视防御',4)],
 phoenix:[sk('basic','啄击','普通攻击',0),sk('plume','焰羽','伤害 ×1.4'),sk('cry','凤鸣','伤害 ×0.6，对方攻击 −20% 三回合'),sk('rebirth','涅槃','本场第一次倒下时以 40% 气血复活（自动）',99)],
 feifei:feifeiSkills,
 ...xiongshuiSkills,
 snowpuff:[sk('basic','雪球啪','普通攻击',0),sk('veil','缩进雪堆','到下一招前受伤减半，第一回合抢先'),sk('surge','越滚越大','伤害 ×1.5，被克制也不减'),sk('mountain','糯团压顶','伤害 ×1.5，防御 +40% 三回合',4)],
 pinehog:[sk('butt','滚刺','普通攻击',0),sk('scale','松针甲','防御 +40% 三回合，回复 12% 气血'),sk('zap','彩灯漏电','伤害 ×1.5，30% 麻痹对方一回合'),sk('storm','全树亮灯','连击 3 次，每次 ×0.6',4)],
 giftcoon:[sk('claw','顺手一挠','普通攻击',0),sk('lurk','躲进口袋','60% 机会躲开对方下一次攻击，第一回合抢先'),sk('swallow','顺走','伤害 ×1.3，回复造成伤害一半的气血'),sk('nine','满载而归','伤害 ×1.7，第一回合抢先出手',4)],
 polardeer:snowSkills,
 starDeer:[sk('butt','角触','普通攻击',0),sk('jade','苔衣','防御 +40% 三回合'),sk('quake','踏星','伤害 ×1.5'),sk('bliss','穗光','两回合受伤减半，回复 15% 气血',4)],
 chaoling:[
  sk('basic','蹭蹭','普通攻击',0),
  sk('ambush','探头碰','对方还没出过手或上一招落空时伤害 ×1.8，否则 ×1'),
  sk('tideShake','抖抖水','伤害 ×1.25。'+tideShakeEffect(true)),
  sk('tide','潮铃回响','伤害 ×1.8',4)],
 qilin:[sk('butt','顶撞','普通攻击',0),sk('jade','玉甲','防御 +40% 三回合'),sk('quake','地鸣','伤害 ×1.5'),sk('bliss','祥瑞','两回合受伤减半，回复 15% 气血',4)],
 tiger:[sk('swipe','虎扑','普通攻击',0),sk('rend','裂空爪','伤害 ×1.2，会心几率翻倍'),sk('crouch','虎踞',`两回合受伤减半，下一击 ×${tigerTune.charge}`),sk('storm','雷霆虎魄','连击 3 次，每次 ×0.6',4)],
 turtle:[sk('slam','甲撞','普通攻击',0),sk('shell','玄甲','到下一招前受伤减半，第一回合抢先'),sk('coil','玄蛇缠','伤害 ×1.1，中毒 3 回合'),sk('mountain','镇岳','伤害 ×1.5，防御 +40% 三回合',4)],
 kun:[sk('flap','振翅','普通攻击',0),sk('soar','扶摇','伤害 ×0.6，躲开对方下一次攻击'),sk('swallow','鲸吞','伤害 ×1.3，回复造成伤害一半的气血'),sk('nine','九万里','伤害 ×1.7，第一回合抢先出手',4)],
 axolotl:[sk('bubbleshot','泡泡弹','普通攻击，吐出一串泡泡',0),sk('heart','爱心光波','伤害 ×1.2，回复造成伤害一半的气血'),sk('zap','霹雷','伤害 ×1.5，30% 麻痹对方一回合'),sk('laser','樱花激光','伤害 ×1.9，无视防御',4)],
 fairy:[sk('pat','拍打','普通攻击',0),sk('cry','撒娇','伤害 ×0.6，对方攻击 −20% 三回合'),sk('regen','月光','回复 25% 气血'),sk('tide','月亮之力','伤害 ×1.8',4)],
 psyduck:[sk('basic','抓挠','普通攻击',0),sk('veil','抱头','到下一招前受伤减半，第一回合抢先'),sk('surge','念力','伤害 ×1.5，被克制也不减'),sk('nourish','祈雨','回复 30% 气血',4)],
 arceus:[formerArceus[0],
  sk('jade','万象石板','防御 +40% 三回合。首次对五行灵宠施放时唤醒石板，本场转系并抵御被克对手的重击'),
  sk('quake','制裁光砾','伤害 ×1.5。唤醒后首次命中触发破障，穿过护体和白泽图减伤'),
  formerArceus[3]],
 pikachu:[sk('claw','撞击','普通攻击',0),sk('scale','电磁护盾','防御 +40% 三回合，回复 12% 气血'),sk('roar','十万伏特','伤害 ×1.7'),sk('thunder','打雷','伤害 ×1.7，无视防御',4)],
 duck:[sk('peck','啄啄','普通攻击',0),sk('lurk','潜伏','60% 机会躲开对方下一次攻击，第一回合抢先'),sk('ambush','偷袭','对方还没出过手或上一招落空时伤害 ×1.8'),sk('feint','声东击西','伤害 ×0.8，75% 机会让对方下一招落空',4)],
 moon:[sk('basic','软拍','普通攻击',0),sk('lull','清辉','伤害 ×0.8，对方攻击 −20% 三回合'),sk('mend','月华','回复 20% 气血，到下一招前受伤减半'),sk('fullmoon','满月','伤害 ×1.5，第一回合抢先出手',4)],
 wolf:[sk('flap','撕咬','普通攻击',0),sk('soar','踏雪无痕','伤害 ×0.6，躲开对方下一次攻击'),sk('swallow','饮血','伤害 ×1.3，回复造成伤害一半的气血'),sk('nine','啸月','伤害 ×1.7，第一回合抢先出手',4)],
 panda:[sk('slam','熊掌','普通攻击',0),sk('shell','团团抱竹','到下两招前受伤减半，第一回合抢先'),sk('coil','飞竹镖','伤害 ×1.1，中毒 3 回合'),sk('mountain','泰山压顶','伤害 ×1.5，防御 +40% 三回合',4)],
 leopard:[sk('swipe','扑击','普通攻击',0),sk('rend','冰棱爪','伤害 ×1.2，会心几率翻倍'),sk('crouch','伏雪','两回合受伤减半，下一击 ×2'),sk('storm','雪崩连爪','连击 3 次，每次 ×0.6',4)],
 baize:[
  sk('basic','灵犀','普通攻击，命中积图',0),
  sk('reveal','照骨','伤害 ×1.55。命中护体或防御提升的对手时，额外积 1 层白泽图'),
  sk('siphon','归元印','伤害 ×1.35，吸取对手实际损失气血的 60%'),
  sk('edict','万象天诛','伤害 ×2.1。满图时发动破妄',4)],
};
/** 换过技能的种类以前的技能：规则版本小于 until 的战报（回放、还没打完的约战）照旧用这些。 */
export const skillsBefore:Partial<Record<PetKind,{until:number;list:[Skill,Skill,Skill,Skill]}>>={
 pearlcat:pearlBefore,
 arceus:{until:arceusPlateSince,list:formerArceus},
 feiyue:{until:foxCharm.since,list:[sk('basic','拂尾','普通攻击',0),sk('soar','踏花无痕','伤害 ×0.6，躲开对方下一次攻击'),sk('lull','回眸一笑','伤害 ×0.8，对方攻击 −20% 三回合'),sk('tide','九尾焚月','伤害 ×1.8',4)]},
 baize:{until:baizeBook.since,list:[sk('basic','灵角','普通攻击',0),sk('plume','昆仑神火','伤害 ×1.6，会心几率 40%'),sk('cry','知万物','伤害 ×0.8，对方攻击 −20% 三回合；被动「洞悉万物」：攻击不被五行克制减伤、无视闪避'),sk('rebirth','瑞兽不灭','本场第一次倒下时以 40% 气血复活，之后攻击 +25%（自动）',99)]},
 tiger:{until:tigerTune.since,list:[petSkills.tiger[0],petSkills.tiger[1],sk('crouch','虎踞','两回合受伤减半，下一击 ×2'),petSkills.tiger[3]]},
 turtle:{until:turtleTuneSince,list:[petSkills.turtle[0],sk('shell','玄甲','到下两招前受伤减半，第一回合抢先'),petSkills.turtle[2],petSkills.turtle[3]]},
 axolotl:{until:8,list:[sk('pat','拍打','普通攻击',0),sk('bubble','泡泡','伤害 ×0.8，对方变慢三回合'),sk('regen','再生','回复 25% 气血'),sk('tide','樱潮','伤害 ×1.8',4)]},
};
/** 旧战报和未结束的约战保留当时的技能与名称。 */
export const skillsBetween:Partial<Record<PetKind,{from:number;until:number;list:[Skill,Skill,Skill,Skill]}>>={
 baize:{from:baizeBook.since,until:baizeAtlas.since,list:[
  sk('basic','灵角','普通攻击，满图时保留层数',0),
  sk('plume','昆仑神火','伤害 ×1.7，会心几率 30%。满图命中消耗 2 层发动破妄，本招伤害 +30%'),
  sk('cry','知万物','伤害 ×1.2，命中使对方攻击 −20% 三回合。满图命中消耗 2 层发动回春，回复上限 10% 的气血'),
  sk('rebirth','瑞兽不灭','首次倒下以 40% 气血重生，白泽图蓄满，昆仑神火冷却清零（自动）',99)]},
 feiyue:{from:foxCharm.since,until:foxPhantom.since,list:[
  sk('basic','拂尾','普通攻击，打中 25% 魅惑对方',0),
  sk('soar','踏花无痕','伤害 ×0.8，躲开对方下一次攻击；躲开时对方中了幻影，被魅惑'),
  sk('lull','回眸一笑','伤害 ×1，必定魅惑对方，对方攻击 −20% 三回合。魅惑：接下来两次出招各 30% 神魂颠倒、什么也做不了，还被吸走 5% 气血'),
  sk('tide','九尾焚月','伤害 ×2，打被魅惑的对方伤害 +50%',4)]},
};
export const skillCount:Record<FightStage,number>={baby:2,adult:3,ascend:4};
/** 技能更丰富 (v10, 2026-12-11 宗主: 四个技能不要都是进攻的): the five kinds whose moves were all attacks each trade one for a
 * move that heals or guards. `old` is the move it had before, for older battles; a level trained on it (悟道丹) carries over. */
export const skillSwaps:Partial<Record<PetKind,{slot:number;old:Skill;since:number}>>={
 qing:{slot:2,old:sk('spin','回旋羽刃','连击 2 次，每次 ×0.7'),since:10},
 fire:{slot:3,old:sk('kindle','燃心','伤害 ×1，下一击 ×2',4),since:10},
 dragon:{slot:1,old:sk('flash','电光','伤害 ×1.1，20% 麻痹对方一回合'),since:10},
 tiger:{slot:2,old:sk('howl','虎啸','伤害 ×1.3，30% 麻痹对方一回合'),since:10},
 pikachu:{slot:1,old:sk('flash','电光一闪','伤害 ×1.1，20% 麻痹对方一回合'),since:10},
};
/** 谱尼七大封印按站内回合与四技能携带机制适配；不是原游戏的数值复刻。 */
export const puniSkills:Skill[]=[
 petSkills.puni[0],petSkills.puni[1],sk('seal_element','元素封印','伤害 ×1.5，忽略属性克制造成的伤害减免'),
 sk('seal_energy','能量封印','两回合受伤减半，下一击 ×2'),petSkills.puni[2],
 sk('seal_eternal','永恒封印','其余携带技能冷却清零',5),
 sk('seal_purity','圣洁封印','解除灼烧、中毒、攻击下降与减速，两回合受伤减半，回复 15% 气血',4),
 sk('seal_cycle','轮回封印','携带后，本场第一次倒下时以 40% 气血复活（自动）',99),petSkills.puni[3],
];
export const puniSkillCount:Record<FightStage,number>={baby:3,adult:6,ascend:9};
/** v27：七道魂印独立于主动招式与四技能槽；v23 至 v26 战报仍按原来的选装封印回放。 */
export const puniPassiveSince=27;
export const puniPassives:{id:PuniSealId;name:string;effect:string;stage:FightStage}[]=[
 {id:'seal_void',name:'虚无',effect:'受到攻击伤害后，自动免疫下一次攻击伤害（对首领无效）',stage:'baby'},
 {id:'seal_element',name:'元素',effect:'登场清除对手的回合增益；清除成功使其下一次技能失效（对首领无效）',stage:'baby'},
 {id:'seal_energy',name:'能量',effect:'回合结束时，附加自身已损失气血 50% 的固定伤害',stage:'adult'},
 {id:'seal_life',name:'生命',effect:'回合结束回复 25% 气血，随机两个冷却中的技能再减少 1 回合冷却',stage:'adult'},
 {id:'seal_cycle',name:'轮回',effect:'每场一次，濒死时回溯至上次回合结束的气血、冷却与能力状态（对首领无效）',stage:'ascend'},
 {id:'seal_eternal',name:'永恒',effect:'气血高于对手时，每轮优先行动；约战每轮双方仍各行动一次（对首领无效）',stage:'adult'},
 {id:'seal_purity',name:'圣洁',effect:'自动免疫灼烧、中毒、麻痹、扑空与能力下降',stage:'ascend'},
];
const puniActive:Skill[]=[petSkills.puni[0],sk('roar','旋灭裂空阵','伤害 ×1.7'),sk('regen','圣光吟诵','回复 25% 气血',4),petSkills.puni[3]];
export const puniPassivesAt=(v:number=battleRulesVersion)=>v>=pvpInitiativeSince?puniPassives.map(s=>s.id==='seal_eternal'?{...s,effect:'普通斗法和约战不再改变出手顺序；对首领不生效。'}:s):puniPassives;
export const hasPuniSeal=(f:Pick<Fighter,'kind'|'stage'>,id:PuniSealId,v:number=battleRulesVersion)=>v>=puniPassiveSince&&f.kind==='puni'&&puniPassives.some(s=>s.id===id&&stageRank[f.stage]>=stageRank[s.stage]);
const sealEffects:Partial<Record<SkillId,SkillId>>={seal_void:'lurk',seal_element:'surge',seal_energy:'crouch',seal_life:'nourish',seal_cycle:'rebirth',seal_purity:'bliss'};
export const skillEffectId=(id:SkillId):SkillId=>sealEffects[id]??id;
/** The moves of a kind at a stage under rules `v`. */
export const skillsAt=(kind:PetKind,stage:FightStage,v:number=battleRulesVersion,trial=false)=>{
 if(isZodiacKind(kind))return zodiacSkillsAt(kind,stage,v);
 if(isTrialKind(kind)||trial&&isMyth(kind)){
  const list=mythSkills[kind].slice(0,skillCount[stage]);
  return kind==='taowu'&&stage==='ascend'&&v>=shanhaiWardSince?list.map(wardSkill):list;
 }
 if(kind==='arceus'&&v>=arceusRenewal.since){
  const list=[...petSkills.arceus.slice(0,3),sk('bliss','自我再生','两次对方出招受伤减半，基础回复 30% 气血，接下来 3 次实际出招攻击 +20%（不叠加）',4)];
  if(v>=arceusOpeningSince)list[1]={...list[1],effect:`召唤石碑攻击一次，伤害 ×${arceusStonePower}，防御 +40% 三回合。先机转系不占出招。`};
  return list.slice(0,skillCount[stage]);
 }
 if(kind==='puni'&&v>=puniPassiveSince)return puniActive.slice(0,stage==='baby'?2:stage==='adult'?3:4);
 if(kind==='puni'&&v>=23)return puniSkills.slice(0,puniSkillCount[stage]);
 const before=skillsBefore[kind],mid=skillsBetween[kind],base=before&&v<before.until?before.list:mid&&v>=mid.from&&v<mid.until?mid.list:petSkills[kind];
 const swap=skillSwaps[kind],list=swap&&v<swap.since?base.map((x,i)=>i===swap.slot?swap.old:x):base;
 const available=list.slice(0,skillCount[stage]);
 if(modernCrouch(kind,v))return available.map(s=>s.id==='crouch'?{...s,effect:crouchText}:s);
 const current=v>=pvpInitiativeSince?available.map(s=>s.effect.includes('第一回合抢先')?{...s,effect:s.effect.replace(/(?:，第一回合抢先(?:出手)?|第一回合抢先，)/,'')}:s):available;
 return kind==='fuzhu'&&stage==='ascend'&&v>=shanhaiWardSince?current.map(wardSkill):current;
};
// 旧技能按槽位承接。旧被动不能修炼，原先携带它的白泽改带主动大招。
const baizeLegacy:Partial<Record<SkillId,SkillId>>={plume:'reveal',cry:'siphon',rebirth:'edict'};
export const currentSkill=(kind:PetKind,id:SkillId):SkillId=>kind==='baize'?baizeLegacy[id]??id:id;
/** A pet's trained levels with the one of a swapped-out move carried to the move that took its place. */
export function carrySkillLevels<T extends Partial<Record<SkillId,number>>>(kind:PetKind,skills:T|undefined):T|undefined{
 if(kind==='baize'&&skills){
  const next={...skills};
  for(const old of Object.keys(baizeLegacy) as SkillId[]){
   const id=baizeLegacy[old]!,level=skills[old];
   if(level!==undefined&&level>(skills[id]??0))(next as Partial<Record<SkillId,number>>)[id]=level;
  }
  return next;
 }
 if(isTrialKind(kind)||isZodiacKind(kind))return skills;
 const swap=skillSwaps[kind];if(!swap||!skills)return skills;
 const from=skills[swap.old.id],to=petSkills[kind][swap.slot].id;
 return from===undefined||(skills[to]??0)>=from?skills:{...skills,[to]:from};
}

/** 悟道丹 (docs/PET_SKILLS.md, 2026-12-11 宗主): every move has a level, Lv.1 to Lv.5, and a grown pet may learn 秘术 of
 * its own element or the common one. Its own moves get a little stronger each level and cool down one move faster at
 * Lv.5; a 秘术 starts weaker than the pet's best move and only at Lv.5 is it the strongest thing it has. From rules v7. */
export const skillMaxLevel=5;
export type ArtId=CraftedId|ScrollId|'sanmei'|'xuanbing'|'wanjian'|'shenlei'|'budong'|'pojun';
export const petArts:Record<ArtId,{name:string;element:Element|'通用';cd:number}>={
 sanmei:{name:'三昧真火',element:'火',cd:4},xuanbing:{name:'玄冰封',element:'水',cd:4},wanjian:{name:'万剑归宗',element:'风',cd:4},
 shenlei:{name:'九霄神雷',element:'雷',cd:4},budong:{name:'不动明王',element:'土',cd:4},pojun:{name:'破军',element:'通用',cd:4},
 ...scrollArts,
};
export const artIds=Object.keys(petArts) as ArtId[];
export const isArt=(id:string):id is ArtId=>Object.hasOwn(petArts,id)||crafted(id);
/** 学习权限以灵宠原五行为准，不随战斗中临时切换的属性改变。 */
export const artsFor=(kind:PetKind,studio?:Studio,{v=battleRulesVersion,practiceMyth,learned}:{v?:number;practiceMyth?:boolean;learned?:readonly ArtId[]}={})=>{
 const elements=elementsOf(kind,v,practiceMyth);
 // 学习时不传 learned。仅正式烛龙可继续使用本身已学的火系秘术，仍受启用状态与携带上限限制。
 const accepts=(id:ArtId,el:Element|'通用')=>el==='通用'||elements.includes(el)||el==='水'&&elements.includes('雪')||
  (kind==='zhulong'&&!practiceMyth&&v>=shanhaiWaterSince&&el==='火'&&!isScroll(id)&&learned?.includes(id));
 const base=artIds.filter(id=>(!isScroll(id)||v>=scrollSince(id))&&accepts(id,petArts[id].element));
 if(!studio)return base;
 return [...base,...(Object.keys(studio.arts) as CraftedId[]).filter(id=>{
  const a=studio.arts[id];return crafted(id)&&a.active&&accepts(id,a.element);
 })];
};
export function artInfo(id:ArtId,studio?:Studio){
 return crafted(id)?studio?.arts[id]:petArts[id];
}
/** 只把这只灵宠的本命招式和实际携带的秘术写入战报，杜绝日后改动串到回放。 */
export function snapshotSkills(kind:PetKind,stage:FightStage,arts:ArtId[],studio?:Studio){
 if(!studio)return;
 const sheet:SkillSheet={};
 if(kind==='baize'&&studio.atlas)sheet.atlas={...studio.atlas};
 if(kind==='axolotl'&&studio.skin)sheet.skin={...studio.skin};
 if(!isTrialKind(kind))for(const {id} of skillsAt(kind,stage)){
  const rule=studio.edits[editKey(kind,id)];
  if(rule)sheet[id]={...rule};
 }
 for(const id of arts){
  if(isScroll(id))continue;
  const rule=crafted(id)?studio.arts[id]:studio.edits[editKey('art',id)];
  if(rule)sheet[id]={...rule};
 }
 return Object.keys(sheet).length?sheet:undefined;
}
/** How many 秘术 it takes into a fight: none as a baby, one grown (the one chosen), both once ascended. */
export const artSlots:Record<FightStage,number>={baby:0,adult:1,ascend:2};
const lvClamp=(lv:number|undefined)=>Math.min(skillMaxLevel,Math.max(1,Math.floor(lv??1)));
/** 秘术高一档（v24，2026-12-11 宗主：秘术应该比灵宠自己的技能高一档，要不然谁买）：从 v24 起 Lv.1 就和灵宠自己最强的招
 * （×1.7～1.9）差不多，每级照旧往上加，修满比任何自己的招都强一截；冷却照旧 4 回合。之前（v7～v23）秘术 Lv.1 比自己的强招弱，
 * 要修到 Lv.4～5 才追上，旧战报照原数值回放。 */
export const artTierSince=24;
/** v24 秘术伤害和回血再乘的种类系数，用模拟调出来（scripts/pet-art-tune.ts：化形 Lv.20、技能全修满、每种带破军和自己五行的秘术，
 * 同稀有度互打）：耐打或会复活的灵宠能多放几次秘术，靠特色技能的灵宠带秘术要让出技能，不调的话强弱会大洗牌。宗主选了折中：
 * 往不带秘术时的强弱调，但系数只在 0.8～1.25 之间，秘术对每种灵宠都还是高一档。赤霞灵凰另外削到 0.6（宗主：会复活，带满秘术
 * 仍太强）：同稀有度平均胜率约 73%→57%，和白虎、鲲鹏相当。没列的是 1。 */
export const artKindFactor:Partial<Record<PetKind,number>>={snowpuff:.89,pinehog:.96,giftcoon:.8,polardeer:1.25,huodou:1.25,wenyao:1.1,feilian:.8,dangkang:.8,kui:1.05,fengxi:.94,dafeng:1.25,xiushe:1.25,yayu:1.25,zaochi:.8,jiuying:.8,jinwu:1.25,tiangou:1.19,pearlcat:.78,darkfox:1.17,pixiu:.83,qiongqi:.87,taotie:.86,xiezhi:.91,zhulong:.925,fuzhu:0.82,bifang:1.25,dijiang:1.16,qing:0.98,fire:1.25,water:0.82,dragon:1.2,phoenix:0.6,qilin:0.8,feifei:.97,starDeer:0.9,chaoling:0.875,turtle:0.81,kun:1.16,axolotl:1.25,duck:1.25,moon:1.11,fairy:1.25,psyduck:1.25,pikachu:1.2,wolf:1.13,panda:0.8,leopard:1.25,baize:0.8};
/** 玄武不动明王（v30，2026-12-12 宗主：玄武有点强）：成年只有一个秘术位，玄甲和不动明王轮着放，几乎每招都受伤减半，再加不动明王
 * 回的四成气血，成年玄武（和照它做的竹灵熊猫）带上它，模拟里对同档最优携带约 73%，只输阿尔宙斯。从 v30 起这两种成年时的不动明王
 * 回血另按这里的系数（化形以后不带玄甲，原来就不强，不改）。 */
export const budongTune:{since:number;stage:FightStage;kind:Partial<Record<PetKind,number>>}={since:30,stage:'adult',kind:{turtle:0.6,panda:0.6}};
/** 第 38 版按出招前气血判定，回血、溢出和已有的护体都不改变判定。 */
const budongRule={since:38,threshold:35} as const;
export function applyBudong(me:Pick<Side,'hp'|'f'|'guard'>,step:{note?:string},v:number){
 const turns=v<budongRule.since||me.hp*100<=me.f.max*budongRule.threshold?2:1;
 me.guard=Math.max(me.guard,turns);
 step.note=v<budongRule.since?'不动明王护体':turns===2?'不动明王护体两回合':'不动明王护体一回合';
}
/** What a 秘术 does at a level under rules `v`; from v24 its damage and healing ×the kind's artKindFactor. */
export function artPower(id:ArtId,level:number,v:number=battleRulesVersion,kind?:PetKind,stage?:FightStage):{mult?:number;hits?:number;odds?:number;heal?:number;crit?:number}{
 const k=lvClamp(level)-1,f=kind?(id==='budong'&&v>=budongTune.since&&stage===budongTune.stage?budongTune.kind[kind]:undefined)??artKindFactor[kind]??1:1,r=(x:number)=>Math.round(x*f*100)/100;
 if(isScroll(id)){
  if(v<scrollSince(id))return {};
  const {power,hits,heal}=scrollPower(id,k+1,f);
  return heal!==undefined?{heal}:{mult:power,hits,...(id==='scrollMountain'?{crit:0}:{})};
 }
 if(v>=artTierSince)switch(id){
  case 'sanmei':return {mult:r(2.1+0.2*k)};
  case 'xuanbing':return {mult:r(1.6+0.1*k),odds:0.4+0.1*k};
  case 'wanjian':return {mult:r(0.6+0.05*k),hits:4};
  case 'shenlei':return {mult:r((2+0.2*k)*(tunedTiger(kind,v)?tigerTune.shenlei:1))};
  case 'budong':
   if(v>=budongRule.since){
    // 成年玄武、熊猫沿用第 30 版的低回复，其余统一为 20% 到 36%。
    // 设计稿：成年当康带不动明王同样偏强，和玄武、熊猫一样走低回复。
    const lower=stage==='adult'&&(kind==='turtle'||kind==='panda')||kind==='dangkang';
    return {heal:(lower?18+3*k:20+4*k)/100};
   }
   // 化形玄武改用固定的百分比曲线，不再乘种类系数。成年仍走 v30。
   if(kind==='turtle'&&stage==='ascend'&&v>=turtleTuneSince)return {heal:(20+5*k)/100};
   return {heal:r(0.3+0.05*k)};
  case 'pojun':return {mult:r(2.3+0.15*k),crit:0.25+0.05*k};
 }
 switch(id){
  case 'sanmei':return {mult:1+0.2*k};
  case 'xuanbing':return {mult:0.8,odds:0.25+0.1*k};
  case 'wanjian':return {mult:0.3+0.05*k,hits:4};
  case 'shenlei':return {mult:0.9+0.15*k};
  case 'budong':return {heal:0.1+0.05*k};
  case 'pojun':return {mult:1+0.15*k,crit:0.18+0.05*k};
  default:return {};
 }
}
const pct=(x:number)=>Math.round(x*100);
const times=(x:number)=>`×${Math.round(x*100)/100}`;
export function artEffect(id:ArtId,level:number,v:number=battleRulesVersion,kind?:PetKind,stage?:FightStage){
 if(isScroll(id))return v>=scrollSince(id)?scrollSkill(id,lvClamp(level),kind?artKindFactor[kind]??1:1).effect:'';
 const p=artPower(id,level,v,kind,stage);
 if(crafted(id))return '自制秘术';
 switch(id){
  case 'sanmei':return `伤害 ${times(p.mult!)}，灼烧 3 回合`;
  case 'xuanbing':return `伤害 ${times(p.mult!)}，${pct(p.odds!)}% 冰封对方一回合`;
  case 'wanjian':return `连击 4 次，每次 ${times(p.mult!)}`;
  case 'shenlei':return `伤害 ${times(p.mult!)}，无视防御`;
  case 'budong':return v<budongRule.since
   ?`两回合受伤减半，回复 ${pct(p.heal!)}% 气血`
   :`回复 ${pct(p.heal!)}% 气血，受伤减半 1 回合。出招前气血不超过 ${budongRule.threshold}% 时改为 2 回合`;
  case 'pojun':return `伤害 ${times(p.mult!)}，会心几率 ${pct(p.crit!)}%`;
 }
}
/** A pet's own move at a higher level. Before v22 each level gave +3% damage and +6% healing and Lv.5 one turn less to
 * cool down; heal-heavy kinds then gained far more from 悟道丹 than the others (Lv.5 against Lv.1: 60% to 100%), and most
 * of it came at Lv.5. From v22 (2026-12-11 宗主: 技能平衡、每一级都要有差距) every level adds the same kind-tuned share to
 * damage and healing (skillGrowthOf) and no cooldown jump, so each level is a step and every kind gains about alike. */
export const skillGrowth={since:22,old:{dmg:0.03,heal:0.06},step:0.05,guardHeal:0.015} as const;
/** Per-kind factor on skillGrowth.step (v22), tuned by simulation (化形 Lv.20, every kind against every other): all moves
 * at Lv.5 against the field at Lv.1 wins about 22 points more often than at Lv.1, alike for every kind, and with every
 * kind at Lv.5 each wins about as often as with every kind at Lv.1, so training does not reshuffle who is strong. Kinds that heal or guard a lot get less. */
export const skillGrowthKind:Partial<Record<PetKind,number>>={polardeer:1.7,crystallion:lionLearnScale,roselion:lionLearnScale,pearlcat:.8,darkfox:.87,fuzhu:0.55,bifang:1.1,dijiang:0.9,qing:0.8,fire:1.1,water:0.55,dragon:0.8,phoenix:0.8,qilin:0.5,starDeer:0.5,chaoling:1.1,tiger:0.7,turtle:0.7,kun:0.9,axolotl:0.85,duck:0.95,moon:0.75,fairy:0.75,psyduck:0.55,arceus:0.65,pikachu:0.8,wolf:0.85,panda:0.65,leopard:0.7,baize:0.75};
export const skillGrowthOf=(kind:PetKind|undefined,v:number=battleRulesVersion)=>kind==='baize'&&v>=baizeAtlas.since?{dmg:baizeAtlas.growth,heal:0}:v>=skillGrowth.since?{dmg:skillGrowth.step*(kind?skillGrowthKind[kind]??1:1),heal:skillGrowth.step*(kind?skillGrowthKind[kind]??1:1)}:skillGrowth.old;
export const skillDamageFactor=(level:number,v:number=battleRulesVersion,kind?:PetKind)=>1+skillGrowthOf(kind,v).dmg*(lvClamp(level)-1);
export const skillHealFactor=(level:number,v:number=battleRulesVersion,kind?:PetKind)=>1+skillGrowthOf(kind,v).heal*(lvClamp(level)-1);
/** A move that neither hits nor heals (水幕、玉甲、玄甲、虎踞、潜伏…): from v22 each level above 1 also brings back a little
 * 气血 (skillGrowth.guardHeal a level, times the kind's factor), so training it is a step too. */
export const guardOnly=(id:SkillId)=>{const effect=skillEffectId(id);return damaging[effect]===undefined&&heals[effect]===undefined&&effect!=='rebirth'&&!isArt(id)};
/** The share of 气血 a move brings back at `level` under rules `v`, or undefined: its own healing grown with the level, and from
 * v22 a guard-only move's small heal. Used by 斗法 and 约战 alike. */
export function moveHealShare(id:SkillId,level:number,v:number,kind?:PetKind){
 id=skillEffectId(id);
 if(id==='pearlWall'||id==='lionWing')return undefined;
 const base=kind==='arceus'&&id==='bliss'&&v>=arceusRenewal.since?arceusRenewal.heal:heals[id];
 if(base!==undefined)return v>=7?base*skillHealFactor(level,v,kind):base;
 if(v>=skillGrowth.since&&guardOnly(id)&&lvClamp(level)>1)return skillGrowth.guardHeal*(kind?skillGrowthKind[kind]??1:1)*(lvClamp(level)-1);
 return undefined;
}
/** How many turns faster a move cools down at `level`: one at Lv.5, before v22 only. */
const skillCdCut=(cd:number,level:number,v:number=battleRulesVersion)=>cd>=2&&lvClamp(level)>=skillMaxLevel&&v<skillGrowth.since?1:0;
export const skillLevelNote=(level:number,id?:SkillId,cd=3,kind?:PetKind)=>{const lv=lvClamp(level),cut=id?skillCdCut(cd,lv):lv>=skillMaxLevel?1:0,hits=!id||damaging[skillEffectId(id)]!==undefined||isArceusStone(kind,id,battleRulesVersion),mends=!id||heals[skillEffectId(id)]!==undefined,guard=id&&guardOnly(id)?moveHealShare(id,lv,battleRulesVersion,kind):undefined;
 // 山海试用的本命技统一按每级 5% 成长，不能套用原三灵旧招的回血型成长系数。
 if(id==='lionWing')return '';
 if(id&&Object.hasOwn(mythPower,id))kind=undefined;
 const parts=[hits?`伤害 +${pct(skillDamageFactor(lv,battleRulesVersion,kind)-1)}%`:'',mends?`回复 +${pct(skillHealFactor(lv,battleRulesVersion,kind)-1)}%`:'',guard?`另回复 ${pct(guard)}% 气血`:'',cut?`冷却 −${cut}`:''].filter(Boolean);
 return lv<=1||!parts.length?'':parts.join('、')};
/** 悟道丹 for the next level: its own move from Lv.n takes n; learning a 秘术 takes 3, and from Lv.n it takes n+1. */
export const wisdomCost={up:(level:number)=>lvClamp(level),learn:3,artUp:(level:number)=>lvClamp(level)+1} as const;
/** The level of a move in a fight under rules `v`: always 1 before v7. */
export const skillLevelOf=(f:Pick<Fighter,'skills'>,id:SkillId,v:number=battleRulesVersion)=>v>=7&&id!=='pearlWall'&&id!=='lionWing'?lvClamp(f.skills?.[id]):1;
// 首领战没有独立的出招表，首领白泽仍按 v44 的招式出招。
const moveVersion=(f:{kind:PetKind},v:number)=>f.kind==='baize'&&v>=baizeAtlas.since&&!isBaize(f,v)?baizeAtlas.since-1:v;
/** 只为内存中已开局的 v59 玄曜演武保留九卷；标记不随 JSON 进入正式对局。 */
const legacyFoxBooks=Symbol('v59 玄曜演武');
const localBookVersion=(f:object,v:number)=>v===darkFoxSince&&legacyFoxBooks in f;
/** 只在旧版玄曜九尾演武开局时调用；新版演武直接使用正式秘术。 */
export function bindPracticeScrolls<T extends Fighter>(f:T,v:number,legacyFox=false):T{
 const selected=f.moves?.filter(isScroll);
 if(!selected?.length)return f;
 const ids=f.moves!;
 if(!legacyFox||v!==darkFoxSince||selected.some(id=>!legacyTrialScroll(id)))throw new Error('这本秘术尚未开放演武');
 if(ids.length!==loadoutSize||new Set(ids).size!==ids.length||selected.length+(f.arts?.filter(id=>!isScroll(id)).length??0)>artSlots[f.stage])throw new Error('演武配招不合法');
 if(doubleProtection(ids))throw new Error(scrollConflict);
 const local=withScrolls(f,selected.map(id=>scrollSkill(id,skillLevelOf(f,id,v),artKindFactor[f.kind]??1)));
 if(legacyFox&&v===darkFoxSince)Object.defineProperty(local,legacyFoxBooks,{value:true});
 const valid=movesOf(local,v);
 if(!ids.every(id=>valid.some(x=>x.id===id)))throw new Error('演武配招已变更');
 return local;
}
/** The moves it has in a fight under rules `v`: those of its stage (a Lv.5 one cooling down faster), then its 秘术. */
export function movesOf(f:Pick<Fighter,'kind'|'stage'|'skills'|'arts'|'moves'|'sheet'|'practiceMyth'>,v:number=battleRulesVersion):Skill[]{
 const own=skillsAt(f.kind,f.stage,moveVersion(f,v),f.practiceMyth);
 if(v<7)return own;
 const allowed=f.arts?.length?artsFor(f.kind,undefined,{v,practiceMyth:f.practiceMyth,learned:f.arts}):[];
 const valid=(f.arts??[]).filter(id=>crafted(id)?!!ruleFor(f,id,v):allowed.includes(id));
 const arts=(v>=nineArtsSince?compatibleArts(valid):valid).slice(0,artSlots[f.stage]);
 const all:Skill[]=[...own.map(s=>{const cut=skillCdCut(s.cd,skillLevelOf(f,s.id,v),v);return cut?{...s,cd:s.cd-cut}:s}),
  ...arts.map(id=>({id,name:crafted(id)?(f.sheet![id] as Recipe).name:petArts[id].name,effect:artEffect(id,skillLevelOf(f,id,v),v,f.kind,f.stage),cd:petArts[id]?.cd??4}))];
 if(f.sheet&&v>=studioSince)for(let i=0;i<all.length;i++){
  const move=all[i];
  all[i]=adjustSkill(move,ruleFor(f,move.id,v),skillLevelOf(f,move.id,v),f,v);
 }
 const scrolls=scrollsOf(f);
 if(scrolls&&localBookVersion(f,v))all.push(...scrolls);
 return v<loadoutSince?all:pickLoadout(all,f.moves??(f.kind==='puni'&&v<puniPassiveSince?['seal_void','seal_life','thunder']:undefined),v);
}
/** 携带四技能 (v20, 2026-12-11 宗主): a pet takes at most loadoutSize moves into a fight. Its 普通攻击 (the first move, no
 * cooldown) always comes, so it never stands with nothing ready; the other three are those chosen (Fighter.moves) that
 * it has, then, if fewer, the next ones in order. Before v20 it took all it had (up to six once ascended). */
export const loadoutSince=20,loadoutSize=4;
/** 普攻也能换掉（v25，2026-12-11 宗主）：四个携带技能从它所有的技能里随便选，普通攻击也可以不带。选的不到四个时照旧按顺序补满
 * （先补普通攻击），所以只选过三个的灵宠和以前一模一样。四个都在冷却时，它本能地普通攻击一下（usableMoves），不会卡住。 */
export const freeLoadoutSince=25;
/** 历史快照可能列着已学但没有上阵的书；只有实际占格的九卷才启用新时序。 */
export const carriesScroll=(f:Fighter,v:number)=>f.arts?.some(isScroll)&&movesOf(f,v).some(m=>isScroll(m.id));
/** 固定出手顺序（v26，2026-12-11 宗主）：只在第一回合定先后手（先出手的招抢先，否则按速度随机），之后每回合同样的顺序，
 * 一方不会因为跨回合抢到先手而连着动两次。像约战一样：受伤减半和防御上升按对方出招的次数算，到自己出招时才减一（先后手一样），
 * 偷袭在对方还没出过手或它上一招落空时 ×1.8。 */
export const turnOrderSince=26;
export function pickLoadout<T extends {id:string}>(all:readonly T[],chosen:readonly string[]|undefined,v:number=battleRulesVersion):T[]{
 if(v>=freeLoadoutSince&&chosen?.length){
  const picked=all.filter(s=>chosen.includes(s.id)).slice(0,loadoutSize);
  for(const s of all)if(picked.length<loadoutSize&&!picked.includes(s))picked.push(s);
  return all.filter(s=>picked.includes(s));
 }
 const [basic,...rest]=all;if(!basic)return [];
 const picked=rest.filter(s=>chosen?.includes(s.id)).slice(0,loadoutSize-1);
 for(const s of rest)if(picked.length<loadoutSize-1&&!picked.includes(s))picked.push(s);
 return [basic,...rest.filter(s=>picked.includes(s))];
}
/** How hard a move hits in all, for picking the hardest one: the same as before for v6 and older. */
export function movePower(f:Pick<Fighter,'skills'|'sheet'|'practiceMyth'>,id:SkillId,v:number=battleRulesVersion,dungeon=false){
 if(isScroll(id)&&scrollsOf(f)){
  const p=scrollPower(id,skillLevelOf(f,id,v),artKindFactor[(f as Fighter).kind]??1);
  return p.power*p.hits;
 }
 const rule=ruleFor(f,id,v),custom=damageAt(rule,skillLevelOf(f,id,v));
 if(rule?.replace||custom!==undefined)return (custom??0)*(rule?.replace?rule.hits??1:hitsOf[id]??(id==='wanjian'?4:1))+(rule?.bonus??0)*(rule?.chance??100)/100;
 if(isArt(id)){const p=artPower(id,skillLevelOf(f,id,v),v,(f as Partial<Fighter>).kind,(f as Partial<Fighter>).stage);return (p.mult??0)*(p.hits??1)}
 const effect=skillEffectId(id),m=(f as Partial<Fighter>).kind?moveBase(effect,f as Fighter,v,dungeon):baseAt(effect,v,dungeon);return m===undefined?undefined:m*(hitsOf[effect]??1)*(v>=7?skillDamageFactor(skillLevelOf(f,id,v),v,f.practiceMyth?undefined:(f as Partial<Fighter>).kind):1);
}

/** One side as it went into the fight. */
export type Fighter={practiceMyth?:true;sheet?:SkillSheet;kind:PetKind;stage:FightStage;level:number;hp:number;max:number;/** 技能等级（v7 起，悟道丹）：没有的按 Lv.1。 */skills?:Partial<Record<SkillId,number>>;/** 带进这一战的秘术（v7 起）。 */arts?:ArtId[];/** 自己选的携带技能（v19 起，普通攻击以外最多三个）；没选按顺序取前几个。 */moves?:SkillId[];/** 实际开战防御，保存在战报中用于确定性回放。 */defense?:number;/** 报仇 (lib/domain/pet-capture.ts): its hits do this much more. */boost?:number;/** 性格（v18 起生效，lib/domain/pet-natures.ts）；旧战报没有。 */nature?:NatureId;
 /** 首领战的首领（lib/domain/pet-raid.ts，2026-12-11 起）：气血是普通身形的几倍。按气血上限算的灼烧、中毒、回血、涅槃和透明回血
  * 都按普通身形（max ÷ bulk）算，不然一次灼烧就是几千。普通斗法和旧战报没有这一项，照旧。 */bulk?:number};
/** The 气血 that percentage effects count from: the max, or for a raid boss its ordinary body. */
export const bodyOf=(f:Pick<Fighter,'max'|'bulk'>)=>typeof f.bulk==='number'&&Number.isFinite(f.bulk)&&f.bulk>1?f.max/f.bulk:f.max;
/** miss 仍表示这一击落空。额外的原因只用于展示，兼容未记录原因的旧房间。 */
export type BattleHit={
 /** 这一段直击触发透明；整招结束后将标记传给原有回放。 */clearStart?:true;
 damage:number;crit?:boolean;miss?:boolean;missReason?:'accuracy'|'dodge';
 strong?:boolean;weak?:boolean;seal?:PuniSealId;immune?:boolean;plateGuard?:true;
 /** 被踏花无痕躲开，攻击的一方中了幻影（v41） */charm?:boolean;
};
/** What happened, step by step, for the replay. `hp` is both sides after the step. */
export type BattleStep={plate?:ArceusPlate;round:number;by:0|1;move:SkillId;name:string;passive?:boolean;hits?:BattleHit[];
 heal?:number;/** `by` 透明中回的气血（v12） */clearHeal?:number;burn?:number;/** 场地的环境效果（v72，pet-fields.ts） */field?:FieldId;note?:string;down?:boolean;rise?:boolean;stunned?:boolean;/** 被魅惑、神魂颠倒没出成招（v41，也记 stunned） */charmed?:boolean;foiled?:boolean;/** 这一方变透明了（v9） */clear?:0|1;hp:[number,number]};
export type BattleResult={winner:0|1;rounds:number;hp:[number,number];knockout:boolean;steps:BattleStep[]};

/** mulberry32: small, fast and the same everywhere. */
export function seededRandom(seed:number){
 let a=seed>>>0;
 return ()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
}

export const ruleFor=(f:Pick<Fighter,'sheet'>,id:SkillId,v:number)=>v>=studioSince&&f.sheet&&!isScroll(id)?f.sheet[id]:undefined;
export const designedPower=(rule:Design|undefined,lv:number,base:number|undefined)=>damageAt(rule,lv)??base;
/** 原招的直接回复和吸血分开结算，按实际回复的合计数显示。 */
export function originalRecovery(me:Side,foe:Side,id:SkillId,lv:number,v:number,rule:Design|undefined,
 art:ReturnType<typeof artPower>|undefined,hpBefore:number,hits:NonNullable<BattleStep['hits']>,step:{heal?:number;note?:string}){
 const priorHeal=id==='ffEase'?(step.heal??0):0,before=me.hp;
 // 按每只灵宠的对战状态记一次，换下再上不重置。未造成伤害、整招改写都不消耗。
 const shake=id==='tideShake'&&me.f.kind==='chaoling'&&v>=chaolingSince&&!rule?.replace&&!me.shookWater&&before>0&&before*2<=me.f.max&&hits.some(h=>h.damage>0);
 if(shake){
  me.shookWater=true;
  const reduced=me.burn>0;
  if(reduced)me.burn--;
  step.note=[step.note,'潮铃轻响',reduced?(me.burnBy==='coil'?'中毒':'灼烧')+'少一跳':''].filter(Boolean).join('，');
 }
 const share=healAt(rule,lv)??art?.heal??(shake?tideShakeHeal:moveHealShare(id,lv,v,me.f.kind));
 if(share!==undefined){
  const n=bodyOf(me.f)*share;
  me.hp=Math.min(me.f.max,me.hp+Math.round(art?wiltHeal(me,n):n));
  step.heal=me.hp-before;
 }
 if(rule?.drain!==undefined){
  me.hp=Math.min(me.f.max,me.hp+Math.round((hpBefore-foe.hp)*rule.drain/100));
 }else{
  foxSteal(me,foe,id,hits,step,v);
  if(id==='swallow'||id==='heart'){
   const dealt=hits.reduce((n,h)=>n+h.damage,0);
   me.hp=Math.min(me.f.max,me.hp+Math.round(dealt/2));
  }
 }
 if(me.hp>before)step.heal=priorHeal+me.hp-before;
}
export const arceusRenewalAttack=(me:Pick<Side,'f'|'arceusRegenTurns'>,v:number)=>v>=arceusRenewal.since&&me.f.kind==='arceus'&&me.arceusRegenTurns?arceusRenewal.attack:1;
/** 只计该灵宠成功发动的主动出招；失手仍属出招，被控制跳过或换宠不属出招。 */
export function finishArceusRenewal(me:Side,id:SkillId,step:{note?:string},v:number){
 if(v<arceusRenewal.since||me.f.kind!=='arceus')return;
 if(id==='bliss'&&!ruleFor(me.f,id,v)?.replace){
  me.arceusRegenTurns=arceusRenewal.turns;
  step.note=[step.note,'自我再生：接下来 3 次出招攻击 +20%'].filter(Boolean).join('，');
 }else if(me.arceusRegenTurns){
  if(me.arceusRegenTurns===1)delete me.arceusRegenTurns;else me.arceusRegenTurns--;
 }
}
export const rebirthFor=(f:Fighter,v:number)=>healAt(ruleFor(f,'rebirth',v),1)??rebirthShare(v);
/** 调校只替换指定的数值，非数值机制仍来自对应的招式。按技能编号组合，不从中文中查找、
 * 替换数字：例如虎踞和浴火的「下一击」不是本招倍率，魅惑的 5% 也不是本招吸血。 */
function retainedEffect(s:Skill,rule:Design,f:Pick<Fighter,'kind'|'stage'>|undefined,v:number,art?:ReturnType<typeof artPower>){
 if(isFeifeiMove(s.id))return feifeiEffect(s.id,rule.heal!==undefined);
 if(isXiongshuiMove(s.id))return xiongshuiEffect(s.id);
 if(isSnowMove(s.id))return snowEffect(s.id);
 if(isZodiacMove(s.id))return zodiacEffect(s.id,f?.stage??'ascend');
 const fox=f&&isFeiyue(f,v);
 switch(s.id){
  case 'basic':return f?.kind==='pearlcat'?'无属性普通攻击':fox&&rule.drain!==undefined?'普通攻击':s.effect;
  case 'lionWing':return lionGuard;
  case 'claw':case 'butt':case 'pat':case 'peck':case 'swipe':case 'slam':case 'flap':case 'bubbleshot':
  case 'pearlWall':case 'shell':case 'veil':case 'lurk':case 'crouch':case 'tailwind':return s.effect;
  case 'soar':return fox?'留下幻影：到下一招前受伤减半，必定魅惑对方（接下来两次出招各 '+pct(foxCharm.odds)+'% 神魂颠倒、什么也做不了，还被吸走 '+pct(foxCharm.drain)+'% 气血）':'躲开对方下一次攻击';
  case 'lull':case 'cry':return (fox?'必定魅惑对方，':'')+'对方攻击 −20% 三回合';
  case 'lionBreak':return rule.power===undefined?'亮核后下一手改为基础 ×'+lion.lit:'';
  case 'pearlTide':return rule.power===undefined?'自身半血及以下时改为基础 ×'+pearlAt(v).low.toFixed(2):'';
  case 'tideShake':return tideShakeEffect(rule.heal===undefined);
  case 'tide':return fox?'打被魅惑的对方伤害 +'+pct(foxCharm.charmed-1)+'%':'';
  case 'nine':case 'gust':case 'fullmoon':return v<pvpInitiativeSince?'第一回合抢先出手':'';
  case 'breeze':return '到下一招前受伤减半'+(v<pvpInitiativeSince?'，第一回合抢先':'');
  case 'mend':return '到下一招前受伤减半';
  case 'spark':case 'sanmei':return '灼烧 3 回合';
  case 'ember':return '下一击 ×2';
  case 'surge':return '被克制也不减';
  case 'scale':case 'mountain':return '防御 +40% 三回合';
  case 'thunder':case 'laser':case 'shenlei':return '无视防御';
  case 'coil':return '中毒 3 回合';
  case 'zap':return '30% 麻痹对方一回合';
  case 'feint':return pct(dodgeOdds.feint)+'% 机会让对方下一招落空';
  case 'jade':return isArceusStone(f?.kind,s.id,v)?'防御 +40% 三回合。先机转系不占出招':s.effect;
  case 'quake':return f?.kind==='arceus'&&v>=arceusPlateSince?'唤醒后首次命中触发破障，穿过护体和白泽图减伤':'';
  case 'bliss':return f?.kind==='arceus'&&v>=arceusRenewal.since
   ?'两次对方出招受伤减半，接下来 '+arceusRenewal.turns+' 次实际出招攻击 +'+pct(arceusRenewal.attack-1)+'%（不叠加）':'两回合受伤减半';
  case 'reveal':return '命中护体或防御提升的对手时，额外积 1 层白泽图';
  case 'edict':return '满图时发动破妄';
  case 'xuanbing':return pct(art!.odds!)+'% 冰封对方一回合';
  case 'budong':return '受伤减半 1 回合。出招前气血不超过 '+budongRule.threshold+'% 时改为 2 回合';
  default:return '';
 }
}
const displayAmount=(x:number)=>Math.round(x*1e6)/1e6;
function adjustedEffect(s:Skill,rule:Design,lv:number,f:Pick<Fighter,'kind'|'stage'>|undefined,v:number){
 // 整招改写不继承任何原招机制；0 回复、0 吸血表示移除，不当作额外效果列出。
 if(rule.replace)return describeDesign({...rule,heal:healAt(rule,lv)?rule.heal:undefined,drain:rule.drain||undefined},lv)||'无主动效果';
 const id=skillEffectId(s.id),kind=f?.kind;
 if(id==='rebirth')return '本场第一次倒下时以 '+displayAmount((healAt(rule,1)??rebirthShare(v))*100)+'% 气血复活（自动）';
 const art=isArt(id)?artPower(id,lv,v,kind,f?.stage):undefined;
 const base=f?moveBase(id,f,v):baseAt(id,v);
 const power=designedPower(rule,lv,art?art.mult:base===undefined?undefined:base*skillDamageFactor(lv,v,kind));
 const hits=art?.hits??hitsOf[id]??1,parts:string[]=[];
 if(power!==undefined){
  const prefix=hits>1?'连击 '+hits+' 次，每次':isArceusStone(kind,id,v)?'召唤石碑攻击一次，':'';
  const damage='伤害 ×'+displayAmount(power);
  parts.push(id==='ambush'?'对方还没出过手或上一招落空时'+damage+'，否则 ×1':prefix+damage);
 }
 if(rule.crit!==undefined)parts.push('基础会心 '+rule.crit+'%');
 else if(id==='rend')parts.push('会心几率翻倍');
 else if(art?.crit!==undefined)parts.push('会心几率 '+pct(art.crit)+'%');
 const retained=retainedEffect(s,rule,f,v,art);
 if(retained)parts.push(retained);
 // 与 originalRecovery 一致：气血上限回复和按伤害吸血是两个独立的槽位。0 不能回退。
 const share=healAt(rule,lv)??art?.heal??moveHealShare(id,lv,v,kind);
 if(share)parts.push('回复气血上限的 '+displayAmount(share*100)+'%');
 if(rule.drain!==undefined){
  if(power&&rule.drain)parts.push('吸取对手实际损失气血的 '+rule.drain+'%');
 }else if(id==='swallow'||id==='heart')parts.push('回复造成伤害一半的气血');
 else if(id==='siphon')parts.push('吸取对手实际损失气血的 '+pct(baizeAtlas.drain)+'%');
 if(!parts.length)parts.push('无主动效果');
 if(rule.cool!==undefined)parts.push(rule.cool?'冷却 '+rule.cool:'无冷却');
 return parts.join('，');
}
export function adjustSkill(s:Skill,rule:Design|undefined,lv:number,f?:Pick<Fighter,'kind'|'stage'>,v:number=battleRulesVersion):Skill{
 if(!rule)return s;
 return {...s,cd:rule.cool??s.cd,effect:adjustedEffect(s,rule,lv,f,v)};
}

/** 两种结算模式共用。攻击仍经过原有的闪避、免伤、会心、护体和首领保护。 */
export function castDesigned(rule:Design,me:Side,foe:Side,id:SkillId,lv:number,v:number,
 hits:NonNullable<BattleStep['hits']>,step:{heal?:number;note?:string},
 strike:(power:number,opts:{ignoreDef?:boolean;atlas?:boolean})=>NonNullable<BattleStep['hits']>[number],rand:()=>number,more?:()=>boolean){
 const enemyHp=foe.hp,power=damageAt(rule,lv)??0,atlas=breaksAtlas(me,id,v);
 if(power>0)for(let k=0;k<(rule.hits??1)&&foe.hp>0;k++){
  if(k&&more&&!more())return;
  hits.push(strike(power*(atlas?atlasBonus(me):1),{ignoreDef:rule.pierce,atlas}));
 }
 if(!applies(rule,me,foe,enemyHp,hits,rand))return;
 if(rule.bonus&&foe.hp>0){
  if(hits.length&&more&&!more())return;
  hits.push(strike(rule.bonus,{ignoreDef:rule.pierce}));
  step.note='追加一击';
 }
 const before=me.hp,dealt=enemyHp-foe.hp;
 const restored=bodyOf(me.f)*(healAt(rule,lv)??0);
 me.hp=Math.min(me.f.max,me.hp+Math.round((isArt(id)?wiltHeal(me,restored):restored)+dealt*(rule.drain??0)/100));
 if(me.hp>before)step.heal=me.hp-before;
 const status=applyStatus(rule,me,foe,dealt>0);
 if(status)step.note=[step.note,status].filter(Boolean).join('，');
}

/** One pet in a fight; 约战 (lib/domain/pet-duel-rules.ts) uses the same. */
export type Side={/** 极夜驯鹿盖在它身上的积雪（pet-snowdeer.ts） */snow?:number;zodiac?:ZodiacState;crystal?:Crystal;/** 凶水八宠（v70）：自己的状态；被封豨叠的裂甲、被修蛇上的缠身；一招之内挨打的临时记录 */xs?:XiongshuiState;xsRend?:number;xsBound?:number;xsHit?:XiongshuiHit;pearls?:TwinPearls;pearlWall?:true;moon?:MoonPhase;mirror?:MirrorState;worry?:Worry;/** v53：开战时已携带对应本命招才有，旧战报、首领战没有。 */wardUses?:number;myth?:MythState;f:Fighter;atk:number;def:number;spd:number;hp:number;cd:Partial<Record<SkillId,number>>;burn:number;burnBy?:'spark'|'coil';guard:number;weak:number;armor:number;slow:number;
 /** 仅新版原生虎踞写入。护体结束后可等待实际出招；换宠或该招结束就清空。 */
 tiger?:'guard'|'ready';
 shookWater?:true;
 dodge:boolean;dodgeOdds:number;foiled:boolean;charged:boolean;stunned:boolean;/** 玄冰封只管战报文字。 */iced?:boolean;reborn:boolean;lastHit:boolean;acted:boolean;/** v26 上次攻击落空。 */missed?:boolean;/** 性格加的会心几率（v18） */critUp:number;/** 变透明用过了 */cleared?:boolean;/** 还透明几回合（v12，clearImmune） */clear?:number;/** 樱华蚀愈还剩几回合（v35，wiltRule） */wilt?:number;
 insight?:number;/** v48 创世碑已定下的战斗属性，独立于图鉴和存档。 */plate?:ArceusPlate;plateReady?:true;arceusRegenTurns?:number;/** 被九尾魅惑：还剩几次出招（v41，foxCharm） */charm?:number;
 puni?:{shield:boolean;entered:boolean;memory:PuniMemory};puniBlocked?:boolean};
type PuniMemory=Pick<Side,'hp'|'cd'|'burn'|'guard'|'weak'|'armor'|'slow'|'charged'|'stunned'|'iced'|'missed'|'foiled'|'dodge'|'dodgeOdds'|'charm'>;
export type PuniEvent={id:PuniSealId;note:string;heal?:number;damage?:number;rise?:boolean};
const memoryOf=(me:Side):PuniMemory=>({hp:me.hp,cd:{...me.cd},burn:me.burn,guard:me.guard,weak:me.weak,armor:me.armor,slow:me.slow,charged:me.charged,stunned:me.stunned,iced:me.iced,missed:me.missed,foiled:me.foiled,dodge:me.dodge,dodgeOdds:me.dodgeOdds,charm:me.charm});
export function puniRemember(me:Side,v:number){if(v>=puniPassiveSince&&me.puni&&me.hp>0)me.puni.memory=memoryOf(me)}
// Compare at full configured precision (four decimals); only true ties use the saved seed.
export function pvpInitiative(a:Pick<Side,'spd'>,b:Pick<Side,'spd'>,rand:()=>number):0|1{
 const dif=speedUnits(a.spd)-speedUnits(b.spd);
 return dif>0?0:dif<0?1:rand()<.5?0:1;
}
// Domain-separate the tie coin from accuracy, critical hits and automatic move choice.
export const pvpInitiativeRoll=(seed:number)=>seededRandom(seed^0x3c91d5a7);
export const puniFirst=(me:Side,foe:Side,v:number)=>hasPuniSeal(me.f,'seal_eternal',v)&&!foe.f.bulk&&me.hp>foe.hp;
export function puniEnter(me:Side,foe:Side,v:number):PuniEvent|undefined{
 if(v<puniPassiveSince||!me.puni||me.puni.entered)return;me.puni.entered=true;
 if(!hasPuniSeal(me.f,'seal_element',v)||foe.f.bulk)return;
 if(!foe.guard&&!foe.tiger&&!foe.pearlWall&&!foe.crystal&&!foe.armor&&!foe.charged&&!foe.dodge&&!foe.clear&&!foe.arceusRegenTurns)return;
 if(foe.moon?.watching)delete foe.moon.watching;
 delete foe.tiger;delete foe.pearlWall;delete foe.crystal;foe.guard=0;foe.armor=0;foe.charged=false;foe.dodge=false;foe.clear=0;delete foe.arceusRegenTurns;foe.puniBlocked=true;
 return {id:'seal_element',note:'元素魂印：清除对手回合增益，封住下一次技能'};
}
export function puniPreventHit(me:Side,foe:Side,v:number){
 if(v<puniPassiveSince||!me.puni?.shield||foe.f.bulk)return false;
 me.puni.shield=false;return true;
}
export function puniDamaged(me:Side,foe:Side,v:number){if(hasPuniSeal(me.f,'seal_void',v)&&me.puni&&!foe.f.bulk)me.puni.shield=true}
export function puniPurify(me:Side,v:number):PuniEvent|undefined{
 if(!hasPuniSeal(me.f,'seal_purity',v)||!me.burn&&!me.weak&&!me.slow&&!me.stunned&&!me.foiled&&!me.charm)return;
 me.burn=0;me.weak=0;me.slow=0;me.stunned=false;me.foiled=false;me.charm=0;
 return {id:'seal_purity',note:'圣洁魂印：免疫异常与能力下降'};
}
export function puniRewind(me:Side,foe:Side,v:number){
 if(me.hp>0||me.reborn||!me.puni||foe.f.bulk||!hasPuniSeal(me.f,'seal_cycle',v))return false;
 const saved=me.puni.memory;Object.assign(me,{...saved,cd:{...saved.cd},hp:Math.min(me.f.max,Math.max(1,saved.hp))});me.reborn=true;return true;
}
/** 网站没有 PP，生命以随机两个技能额外减冷却替代；轮回在致命伤时立即回溯，避免轮流约战中重复等待。 */
export function puniTurnEnd(me:Side,foe:Side,v:number,rand:()=>number,emit:(e:PuniEvent)=>void){
 if(v<puniPassiveSince||me.f.kind!=='puni'||me.hp<=0)return;
 if(hasPuniSeal(me.f,'seal_energy',v)&&foe.hp>0){const damage=Math.min(foe.hp,Math.max(0,Math.round((bodyOf(me.f)-me.hp)*.5)));if(damage){foe.hp-=damage;emit({id:'seal_energy',damage,note:'能量魂印：损失气血化为固定伤害'})}}
 if(hasPuniSeal(me.f,'seal_life',v)){
  const before=me.hp;me.hp=Math.min(me.f.max,me.hp+Math.round(bodyOf(me.f)*.25));
  const keys=(Object.keys(me.cd) as SkillId[]).filter(k=>(me.cd[k]??0)>0).sort();let restored=0;
  while(keys.length&&restored<2){const [id]=keys.splice(Math.floor(rand()*keys.length),1);me.cd[id]!--;restored++}
  if(me.hp>before||restored)emit({id:'seal_life',heal:me.hp-before,note:`生命魂印：回气${restored?'，两个技能以内的冷却减少':''}`});
 }
 puniRemember(me,v);
}
export function side(f:Fighter,v:number,options?:{raid?:true;raidScrolls?:true;scrolls?:typeof scrollTrial}):Side{
 if(options?.raid&&!options.raidScrolls)f=withoutScrolls(f);
 // 即使误将本机演武中的对象直接交给普通斗法或首领，也不沿用其非枚举标记。
 if(scrollsOf(f)&&(options?.scrolls!==scrollTrial||options?.raid||!localBookVersion(f,v)))f={...f};
 const base=stageStats[f.stage],l=lean[f.kind],lv=levelFactor(f.level,v);
 const def=v>=6&&typeof f.defense==='number'&&Number.isFinite(f.defense)&&f.defense>0?f.defense:base.def*l.def*lv;
 // 性格 (v18): on top of everything else, the stored 开战防御 included, so a replay works it out the same way
 const n=v>=natureSince&&isNature(f.nature)?petNatures[f.nature]:{atk:0,def:0,spd:0,crit:0};
 const trial=(f.practiceMyth||v>=shanhaiCollectionSince&&isTrialKind(f.kind))&&isMyth(f.kind)?trialPower[f.kind][stageRank[f.stage]]:undefined;
 const stockPower=v>=shanhaiCollectionSince&&!f.practiceMyth&&isTrialKind(f.kind)?(shanhaiCollectionPower as Partial<Record<PetKind,readonly number[]>>)[f.kind]?.[stageRank[f.stage]]??1:1;
 const factor=(trial??powerOf(f.kind,f.stage,(f as {petId?:string}).petId==='boss'?Math.min(v,bossPowerV):v))*stockPower;
 const result:Side={f,atk:base.atk*l.atk*factor*edgeOf(f.kind,v)*lv*(1+(n.atk??0)),def:def*(1+(n.def??0)),spd:base.spd*(f.kind==='tiger'&&v>=pvpInitiativeSince&&!options?.raid?1.03:l.spd)*(1+(n.spd??0)),hp:Math.max(0,Math.min(f.max,Math.round(f.hp))),cd:{},burn:0,guard:0,weak:0,armor:0,slow:0,
  dodge:false,dodgeOdds:1,foiled:false,charged:false,stunned:false,reborn:false,lastHit:false,acted:false,critUp:n.crit??0};
 if(v>=pearl.upgrade&&f.kind==='pearlcat'&&f.stage==='ascend'&&!options?.raid&&!f.bulk&&
   pearlEquipped(movesOf(f,v).map(m=>m.id),f.sheet))result.pearls={};
 if(trial!==undefined)result.myth={phase:mythOpening(f.kind)};
 if(f.kind==='moon'&&f.stage==='ascend'&&v>=moonPhase.since&&!options?.raid&&!f.bulk&&
   moonEquipped(movesOf(f,v).map(m=>m.id),f.sheet))result.moon={};
 if(f.kind==='darkfox'&&f.stage==='ascend'&&v>=darkFoxSince&&!options?.raid&&!f.bulk&&
   movesOf(f,v).some(m=>m.id==='ninefoldMirror'&&!ruleFor(f,m.id,v)?.replace))result.mirror={};
 if(f.kind==='feifei'&&v>=feifeiSince){
  const open=f.stage==='ascend'&&!ruleFor(f,'ffVeil',v)?.replace&&movesOf(f,v).some(m=>m.id==='ffVeil');
  result.worry={open,saved:0};
 }
 if(v>=shanhaiWardSince&&!options?.raid&&f.stage==='ascend'&&f.max>0&&
   (f.kind==='taowu'&&trial!==undefined||f.kind==='fuzhu'&&trial===undefined)){
  const moves=movesOf(f,v),has=(id:SkillId)=>moves.some(m=>m.id===id)&&!ruleFor(f,id,v)?.replace;
  if(f.kind==='taowu'?has('twRush')&&has('twStand')&&has('twLast'):has('veil'))result.wardUses=0;
 }
 if(usesBook(f,v))result.insight=atlasActive(f,v)&&f.stage==='ascend'?(f.sheet?.atlas?.opening??1):0;
 if(f.kind==='puni'&&v>=puniPassiveSince)result.puni={shield:false,entered:false,memory:memoryOf(result)};
 xiongshuiInit(result,v);
 return result;
}
/** 性格 counts from this version of the rules on. */
export const natureSince=18;
export const damaging:Partial<Record<SkillId,number>>={...snowPower,...zodiacPower,...xiongshuiPower,...feifeiPower,...mythPower,...darkPower,lionClaw:1,lionWing:lion.strike,lionPounce:lion.pounce,lionBreak:lion.power,pearlTwins:pearl.twins,pearlTide:pearl.tide,tideShake:1.25,reveal:1.55,siphon:1.35,edict:2.1,basic:1,claw:1,butt:1,pat:1,peck:1,gust:1.2,spin:0.7,tailwind:1,spark:0.9,foxfire:1.6,kindle:1,surge:1.5,flash:1.1,roar:1.7,thunder:1.7,plume:1.4,cry:0.6,quake:1.5,bubble:0.8,tide:1.8,ambush:1.8,feint:0.8,swipe:1,slam:1,flap:1,rend:1.2,howl:1.3,storm:0.6,coil:1.1,mountain:1.5,soar:0.6,swallow:1.3,nine:1.7,lull:0.8,fullmoon:1.5,bubbleshot:1,heart:1.2,zap:1.5,laser:1.9};
/** Moves that hit more than once, and how often. */
export const hitsOf:Partial<Record<SkillId,number>>={spin:2,storm:3,pearlTwins:2,xdBall:snowballs};
/** 涅槃: the share of 气血 it rises with; more from v10, where fights with the new heal-or-guard moves last longer. */
export const rebirthShare=(v:number=battleRulesVersion)=>v>=10?0.4:0.3;
/** Who gets back up once, ascended, and what the replay says: 赤霞灵凰 and, from 2026-12-11, 昆仑白泽. */
export const rebirthNote:Partial<Record<PetKind,string>>={puni:'轮回封印·圣灵重生',phoenix:'涅槃重生',baize:'瑞兽重生'};
export const heals:Partial<Record<SkillId,number>>={nourish:0.3,regen:0.25,bliss:0.15,mend:0.2,breeze:0.15,ember:0.1,scale:0.12};
const first=new Set<SkillId>(['gust','veil','lurk','shell','nine','fullmoon','breeze']);

/** The move a pet picks this round: healing when it is low, its hardest hit when the other is nearly down, a guard
 * when it is hurt, otherwise any ready move, the special ones a little more often. */
/** The moves it can use now: those it carries that are not cooling down. From v25, when none is ready (it left its 普通攻击
 * at home and all four are cooling down), its 普通攻击 anyway. */
export function usableMoves(f:Pick<Fighter,'kind'|'stage'|'skills'|'arts'|'moves'|'sheet'|'practiceMyth'>,cd:Partial<Record<string,number>>,v:number):Skill[]{
 const ready=movesOf(f,v).filter(s=>skillEffectId(s.id)!=='rebirth'&&!(cd[s.id]??0));
 if(ready.length||v<freeLoadoutSince)return ready;
 const basic=skillsAt(f.kind,f.stage,moveVersion(f,v),f.practiceMyth)[0];return basic?[adjustSkill(basic,ruleFor(f,basic.id,v),skillLevelOf(f,basic.id,v),f,v)]:[];
}
export function choose(me:Side,foe:Side,rand:()=>number,v:number,raid=false):Skill{
 const ready=usableMoves(me.f,me.cd,v);
 const share=me.hp/me.f.max,foeShare=foe.hp/foe.f.max;
 const healing=(s:Skill)=>{
  const rule=ruleFor(me.f,s.id,v);
  return rule?.heal!==undefined?!!healAt(rule,skillLevelOf(me.f,s.id,v)):!rule?.replace&&(heals[skillEffectId(s.id)]!==undefined||s.id==='budong');
 };
 const heal=ready.find(healing);
 if(me.crystal==='core'&&!foe.clear&&v>=lion.since){
  const next=ready.find(s=>s.id==='lionBreak'&&!ruleFor(me.f,s.id,v)?.replace);
  if(next)return next;
 }
 if(me.mirror){const preferred=darkChoice(me,foe,ready);if(preferred)return preferred}
 if(me.xs){const preferred=xiongshuiChoice(me,foe,ready,rand);if(preferred)return preferred}
 if(me.f.kind==='polardeer'){const preferred=snowChoice(me,foe,ready);if(preferred)return preferred}
 if(me.worry){
  const preferred=worryChoice(me,foe,ready);if(preferred)return preferred;
 }
 if(me.myth){
  if(heal&&share<.34)return heal;
  const preferred=mythChoice(me,foe,ready);
  if(preferred)return preferred;
 }
 if(atlasActive(me.f,v)){
  const find=(id:SkillId)=>ready.find(s=>s.id===id);
  // 免伤期间尽量保留主招。若没带普攻，仍遵守携带和冷却规则。
  if(foe.clear)return find('basic')??ready[0];
  const drain=find('siphon'),edict=find('edict'),reveal=find('reveal');
  if(drain&&share<.48&&foeShare>.19)return drain;
  if(bookFull(me)){
   if(edict)return edict;
   if(drain&&share<.8)return drain;
   if(reveal)return reveal;
  }
  if(reveal&&(foe.guard||foe.tiger==='guard'||foe.pearlWall||typeof foe.crystal==='object'||foe.armor))return reveal;
  if(foeShare<.27&&edict)return edict;
  const setup=ready.filter(x=>x.id!=='edict'&&(share<.9||x.id!=='siphon'));
  if(setup.length)return setup.sort((a,b)=>(movePower(me.f,b.id,v)??0)-(movePower(me.f,a.id,v)??0))[0];
  if(drain)return drain;
 }
 if(bookFull(me)){
  const fire=ready.find(s=>s.id==='plume'),recover=ready.find(s=>s.id==='cry');
  if(share<0.45&&recover&&foeShare>=0.25)return recover;
  if(fire)return fire;
 }
 if(heal&&share<0.45)return heal;
 if(foe.charm&&isFeiyue(me.f,v)){const moon=ready.find(s=>s.id==='tide');if(moon)return moon}
 if(foeShare<0.25){
  const power=(s:Skill)=>movePower(me.f,s.id,v,raid);
  const hit=ready.filter(power).sort((a,b)=>power(b)!-power(a)!)[0];if(hit)return hit;
 }
 if(v>=arceusPlateSince&&me.f.kind==='arceus'){
  const wanted=v<arceusOpeningSince&&!me.plate&&(v>=arceusAllElementsSince?plateFor(foe,v)!==undefined:canAttune(foe,v))?'jade':me.plateReady&&!foe.clear?judgmentId(me):undefined;
  const move=wanted&&ready.find(s=>s.id===wanted&&!ruleFor(me.f,s.id,v)?.replace);
  if(move)return move;
 }
 // 三势（v67）：手里有能势克的秘术，六成会选它。
 if(v>=stanceSince){const counter=ready.find(s=>stanceCounter(s.id,foe as ScrollSide,v));if(counter&&rand()<.6)return counter}
 const weights=ready.map((s):number=>me.myth&&mythSkip(me,ready,s)?0:(ruleFor(me.f,s.id,v)?healing(s):heals[skillEffectId(s.id)]!==undefined)?(share<0.8?1.5:0):['veil','lionWing','pearlWall','lurk','jade','shell','budong','crouch'].includes(skillEffectId(s.id))?(share<0.7?2:0.7):s.cd?2.2:1);
 const sum=weights.reduce((a,b)=>a+b,0);let r=rand()*sum;
 for(let i=0;i<ready.length;i++){r-=weights[i];if(r<0)return ready[i]}
 return ready[0];
}

/** The heal-or-guard moves of v10 (skillSwaps), in 斗法 and 约战 alike: what they do besides the healing in `heals`.
 * guard: rounds of 受伤减半; armor: rounds of 防御 +40%; charge: empower the next hit (chargeMultiplier). */
export const supportEffects:Partial<Record<SkillId,{guard?:number;armor?:number;charge?:boolean;note:string}>>={
 lionWing:{note:'折光·首段减伤'+lion.wall*100+'%'},
 pearlWall:{note:'抱珠护身·直击减伤 '+pearl.wall*100+'%'},
 breeze:{guard:1,note:'清风护体'},ember:{charge:true,note:'浴火重燃，下一击 ×2'},scale:{armor:3,note:'防御上升'},crouch:{guard:2,charge:true,note:'虎踞蓄势'},
};
export function supportMove(id:SkillId,me:Pick<Side,'guard'|'armor'|'charged'|'f'|'tiger'|'pearlWall'|'crystal'>,step:{note?:string},v:number,raid=false){
 if(id==='crouch'&&modernCrouch(me.f.kind,v,raid)){
  me.tiger='guard';step.note='虎踞·减伤 20% 一回合，下次出招首个命中段 ×1.5';return;
 }
 const e=supportEffects[id];if(!e)return;
 if(id==='lionWing'){
  if(v<lion.since||!isCrystalLion(me.f.kind))return;
  me.crystal={linked:lionLinked(me.f.stage,movesOf(me.f,v).map(m=>m.id),me.f.sheet)};
  step.note=e.note;return;
 }
 if(id==='pearlWall'){
  if(v<pearl.since)return;
  me.pearlWall=true;step.note='抱珠护身·直击减伤 '+pearlAt(v,raid).wall*100+'%';return;
 }
 if(e.guard)me.guard=Math.max(me.guard,e.guard);if(e.armor)me.armor=Math.max(me.armor,e.armor);if(e.charge)me.charged=true;
 step.note=id==='crouch'?`${e.note}，下一击 ×${chargeMultiplier(me.f.kind,v,raid)}`:e.note;
}

/** 越级（v31，2026-12-12 宗主：让白泽越级打 2～3 级都没事，偶尔 5～6 级也能赢）：对手比白泽等级高时，白泽的攻击、防御和
 * 等级差都按高出的 levels 级以内算（对手高 3 级以内就按同级，高 6 级按只差 3 级）；气血不变。首领战的首领不算（isBaize）。
 * v32 起去掉（宗主），只有第 31 版的战报回放还按越级算（until）。 */
export const baizeLift:{since:number;until:number;levels:number}={since:31,until:32,levels:3};
export const baizeLevel=(f:Pick<Fighter,'kind'|'level'>,foe:Pick<Fighter,'level'>,v:number)=>v>=baizeLift.since&&v<baizeLift.until&&isBaize(f,v)?f.level+Math.min(baizeLift.levels,Math.max(0,foe.level-f.level)):f.level;
export const liftFactor=(f:Pick<Fighter,'kind'|'level'>,foe:Pick<Fighter,'level'>,v:number)=>{const l=baizeLevel(f,foe,v);return l===f.level?1:levelFactor(l,v)/levelFactor(f.level,v)};
/** v33 用一次满图和神火冷却重置替代永久攻击加成。 */
export function baizeRise(me:Side,step:{note?:string},v:number){
 if(!isBaize(me.f,v))return;
 if(usesBook(me.f,v)){
  me.insight=baizeBook.max;me.cd.plume=0;step.note='瑞兽重生，白泽图蓄满，神火就绪';return;
 }
 const up=baizeMightOf(me.f,v).rebirthAtk;me.atk*=up;
 step.note=(step.note??'')+'，神威大振（攻击 +'+Math.round((up-1)*100)+'%）';
}
/** 轮回只有携带时生效；原有灵凰、白泽的自动重生规则保持原样。 */
export function canRebirth(f:Fighter,v:number){return !atlasActive(f,v)&&f.stage==='ascend'&&!!rebirthNote[f.kind]&&(f.kind!=='puni'||v>=23&&v<puniPassiveSince&&movesOf(f,v).some(s=>s.id==='seal_cycle'))}
export function puniSealEffect(id:SkillId,me:Side,step:{note?:string}){
 if(id==='seal_void'){me.dodgeOdds=1;step.note='虚无封印：闪避下一击'}
 if(id==='seal_purity'){me.burn=0;me.weak=0;me.slow=0;me.foiled=false;step.note='圣洁封印：净化护体'}
 if(id==='seal_eternal'){for(const k of Object.keys(me.cd) as SkillId[])if(k!==id)me.cd[k]=0;step.note='永恒封印：其余技能冷却清零'}
}
/** 原攻击全部结束而且持镜者仍在场才折返。固定反伤不掷骰、不触发连击、吸血或新的镜影。 */
export function mirrorReturn(owner:Side,attacker:Side,v:number){
 const amount=finishMirror(owner,attacker);
 if(!amount)return;
 const immune=!!attacker.clear||puniPreventHit(attacker,owner,v);
 const damage=immune?0:Math.min(attacker.hp,Math.round(afterWards(amount,attacker,v)));
 if(damage){attacker.hp-=damage;puniDamaged(attacker,owner,v)}
 return {move:'ninefoldMirror' as const,name:'九尾折影·折返',hits:[{damage,...(immune?{immune:true}:{})}]};
}
/** Fight it out: at most roundsAt(v) rounds; a pet with no 气血 left loses. If both stand at the end, the one
 * with the larger share of its 气血 wins, and nobody is knocked out. A tie goes to the side that was challenged. */
export function fight(a:Fighter,b:Fighter,seed:number,v:number=battleRulesVersion,options?:{explainMisses?:boolean;field?:FieldId}):BattleResult{
 const protectedSide=gradeAdvantage(a,b,v),field=fieldAt(options?.field,v);
 const rand=seededRandom(seed),s:[ScrollSide,ScrollSide]=[side(a,v),side(b,v)],steps:BattleStep[]=[];
 const books=v>=nineArtsSince&&(carriesScroll(a,v)||carriesScroll(b,v)),stanced=v>=stanceSince,hasZodiac=zodiacMatch(s[0],s[1],v);
 if(v>=turnOrderSince)for(const x of s)x.atk*=turnOrderTune[x.f.kind]?.[stageRank[x.f.stage]]??1;
 // 残血开局 (v17): already below half, it turns clear before the first round; clear for rounds 1 and 2
 const opening=v>=clearOpenSince?([0,1] as const).filter(i=>turnsClear(s[i],v)):[];
 for(const i of opening)s[i].clear=clearImmune.rounds-1;
 const hp=():[number,number]=>[s[0].hp,s[1].hp];
 if(v>=arceusOpeningSince)for(const i of [0,1] as const){
  const event=openingArceusPlate(s[i],s[1-i as 0|1],v);
  if(event)steps.push({round:0,by:i,passive:true,...event,hp:hp()});
 }
 let round=0;
 // v26: the order the first round drew holds for the whole fight; who has moved at all (偷袭)
 const turns=v>=turnOrderSince,speedOpen=v>=pvpInitiativeSince,moved=[false,false];
 const lead=speedOpen?pvpInitiative(s[0],s[1],pvpInitiativeRoll(seed)):undefined;
 let order:(0|1)[]|undefined=lead===undefined?undefined:[lead,(1-lead) as 0|1];
 // 自动斗法的结算结果和旧版摘要须逐字一致。回放按原种子重算时才附带落空原因。
 const missed=(reason:NonNullable<BattleHit['missReason']>,charm=false):BattleHit=>{
  const h:BattleHit={damage:0,miss:true};
  if(options?.explainMisses||hasZodiac)h.missReason=reason;
  if(charm)h.charm=true;
  return h;
 };
 const hit=(me:Side,foe:ScrollSide,mult:number,opts:StrikeOptions={},echo=false):BattleHit=>{
  const hitMult=mult;
  if(foe.clear)return {damage:0,immune:true};
  if(puniPreventHit(foe,me,v))return {damage:0,immune:true,seal:'seal_void' as const};
  // odds below 1 (潜伏 from v5) draw a number; a sure dodge does not, so older battles replay as they were
  // 洞悉万物（v29 白泽）：闪避对它无效；五行减伤是否保留由规则版本决定
  const sees=isBaize(me.f,v);
  if(xiongshuiPin(foe))foe.dodge=false;
  const odds=fieldDodgeOdds(field,foe.dodgeOdds);
  if(foe.dodge){foe.dodge=false;if(!sees&&(odds>=1||(opts.claw?opts.claw():rand())<odds)){
   // 踏花无痕（v41 九尾）：躲开的那一下，攻击的一方中了幻影被魅惑
   if(!opts.claw&&isFeiyue(foe.f,v)&&charmable(me)&&!hasPuniSeal(me.f,'seal_purity',v)){me.charm=foxCharm.turns;return missed('dodge',true)}
   xiongshuiDodged(me,foe);return missed('dodge')}}
  // 青冥风谷（v72）：风系另有一次闪避，只有这块场地才掷骰
  const gale=sees?0:fieldGaleDodge(field,combatElements(foe,v));
  if(gale&&(opts.claw?opts.claw():rand())<gale)return missed('dodge');
  if((opts.claw?opts.claw():rand())<fieldMiss(field,baseMissChance(v)))return missed('accuracy');
  let el=edgeFactor((fieldInverts(field)?-1:1)*strikeSteps(me,foe,opts.move,v),elementEdge);if((opts.noWeak||baizeIgnoresElementWeakness(me.f,v))&&el<1)el=1;
  const atk=me.atk*xiongshuiAttack(me,foe)*arceusRenewalAttack(me,v)*(me.f.boost??1)*(me.weak?0.8:1)*(opts.claw?1:xiongshuiUnload(foe,consumeHitCharge(me,v,echo)))*liftFactor(me.f,foe.f,v),def=opts.ignoreDef?0:foe.def*xiongshuiDefense(foe,opts)*(opts.atlas?1-atlasPierce(me):1)*(foe.armor?1.4:1)*fieldDefense(field)*liftFactor(foe.f,me.f,v);
  // defence takes a share off rather than a fixed amount, so a small edge in numbers stays a small edge
  let dmg=atk*mult*(0.7+(opts.claw?opts.claw():rand())*0.6)*el*levelGap(baizeLevel(me.f,foe.f,v),baizeLevel(foe.f,me.f,v),v)*10/(10+def*defenseScale(foe.f.level,v)*0.5);
  const crit=!opts.claw&&rand()<(opts.crit??critRule.base)+me.critUp+fieldCrit(field)&&xiongshuiUnload(foe,critRule.mult)>1;if(crit)dmg*=critRule.mult;
  if(field!=='plain')dmg*=fieldStrike(field,opts.move?strikeElements(me,opts.move,v):[],combatElements(foe,v));
  if(v>=shanhaiCollectionSince&&isTrialKind(foe.f.kind)&&foe.myth)dmg*=mythDefense(foe);
  if(me.pearls?.stored)dmg=releasePearl(me,dmg,opts,echo);
  const beforeWard=dmg;
  dmg=afterWards(dmg,foe,v,opts.breakWard,opts,echo);
  const plateGuard=guardWithPlate(foe,me,mult,opts,v);if(plateGuard)dmg*=plateWard.factor[stageRank[foe.f.stage]];
  if(foe.xs||foe.xsHit){dmg=xiongshuiTaken(foe,me,dmg,opts);xiongshuiShot(foe,crit)}
  const raw=Math.max(1,Math.round(dmg));
  let damage=raw;
  const wing=typeof foe.crystal==='object'&&!echo&&opts.move,prior=wing?foe.scrollGuard?.saved:undefined;
  if(!echo){
   if(foe.pearlWall)damage=pearlProtection(foe,beforeWard,damage,v,opts.breakWard);
   if(books&&foe.scrollGuard)damage=interceptScroll(foe,damage,opts,beforeWard,hitMult);
   else if(foe.mirror?.mark)damage=interceptMirror(foe,raw,opts);
   if(foe.worry?.open)damage=storeWorry(foe,damage,opts.breakWard);
  }
  if(foe.moon?.watching&&!echo&&!opts.breakWard)recordMoonWard(foe,beforeWard,damage);
  if(stanced)damage=stanceTaken(foe,damage,crit,critRule.mult);
  if(foe.pearls)damage=catchPearl(me,foe,damage,opts,echo);
  if(wing)damage=interceptWing(foe,beforeWard,damage,opts,prior);
  const result:BattleHit={damage,...(plateGuard?{plateGuard:true as const}:{}),...(crit?{crit}:{}),...(el>1?{strong:true}:{}),...(el<1?{weak:true}:{})};
  if(!echo&&v>=clearStopSince)turnsClear(foe,v,result);
  foe.hp=Math.max(0,foe.hp-result.damage);
  if(foe.zodiac)zodiacHurt(foe,result.damage,opts,echo);
  if(wilts(me.f,v)&&foe.hp>0)foe.wilt=wiltRule.rounds+1;
  puniDamaged(foe,me,v);
  return result;
 };
 const fall=(i:0|1,step:BattleStep)=>{
  const me=s[i];if(me.hp>0){if((me.clear&&step.hits?.some(h=>h.clearStart))||turnsClear(me,v))step.clear=i;return}
  if(me.crystal)delete me.crystal;
  zodiacLeave(me,s[1-i as 0|1]);
  if(books)leaveScrollField(me,s[1-i as 0|1]);
  if(stanced)leaveStanceField(me,s[1-i as 0|1]);
  if(puniRewind(me,s[1-i as 0|1],v)){step.rise=true;step.note='轮回魂印：回溯至上次回合结束的状态';return}
  if(canRebirth(me.f,v)&&!me.reborn){me.reborn=true;me.hp=Math.round(bodyOf(me.f)*rebirthFor(me.f,v));step.rise=true;step.note=rebirthNote[me.f.kind];baizeRise(me,step,v);return}
  if(protectedSide===i){gradeSave(me,step);return}
  step.down=true;
 };
 const passive=(i:0|1,e:PuniEvent)=>{
  const step:BattleStep={round,by:i,move:e.id,name:`魂印·${puniPassives.find(x=>x.id===e.id)!.name}`,passive:true,note:e.note,...(e.heal?{heal:e.heal}:{}),...(e.damage?{hits:[{damage:e.damage}]}:{}),hp:hp()};
  if(e.damage)fall(1-i as 0|1,step);step.hp=hp();steps.push(step);
 };
 const act=(i:0|1,move:Skill)=>{
  const me=s[i],foe=s[1-i as 0|1];me.acted=true;
  if(stanced)stanceBegin(me);
  // 新五只的计数（伏垄、腾空、风势）在首领战里也照常走，不依赖三势。
  mythBegin(me);
  const foeFresh=!moved[1-i],foeMissed=!!foe.missed;moved[i]=true;
  // v26: what protected it through the other side's moves wears off at the start of its own, as in 约战
  if(me.pearlWall)delete me.pearlWall;
  if(me.moon?.watching)delete me.moon.watching;
  if(turns){if(me.guard)me.guard--;if(me.tiger==='guard')me.tiger='ready';if(me.armor)me.armor--}
  const step:BattleStep={round,by:i,move:move.id,name:move.name,hp:hp()};
  const purified=puniPurify(me,v);if(purified)passive(i,purified);
  // 透明回血: once a round, from the round after it turned clear
  if(me.clear&&me.clear<clearImmune.rounds&&me.hp>0){const n=clearHeal(me);if(n)step.clearHeal=n}
  const reportPearl=me.pearls||foe.pearls?pearlLog(me,foe):undefined;
  const lit=me.crystal?beginLion(me,v):false;
  if(me.pearls)wakeBlocked(me);
  if(me.stunned){me.stunned=false;step.stunned=true;step.note=me.iced?'被冰封，动弹不得':'被麻痹，动弹不得';me.iced=false;step.hp=hp();reportPearl?.(step);steps.push(step);return}
  if(me.foiled){me.foiled=false;step.foiled=true;step.note='被声东击西骗过，扑了个空';step.hp=hp();reportPearl?.(step);steps.push(step);me.lastHit=false;me.missed=true;return}
  if(me.puniBlocked){me.puniBlocked=false;step.foiled=true;step.note='元素魂印：本次技能失效';step.hp=hp();reportPearl?.(step);steps.push(step);return}
  const drained=charmTakes(me,foe,rand);
  if(drained!==undefined){step.stunned=true;step.charmed=true;step.note=charmNote(drained);step.hp=hp();reportPearl?.(step);steps.push(step);return}
  const crouched=me.tiger==='ready';xiongshuiStart(me,foe);
  const zodiac=hasZodiac?zodiacBegin(me,foe,v):undefined;
  if(move.cd)me.cd[move.id]=fieldCooldown(field,move.cd,isArt(move.id));
  const hits:NonNullable<BattleStep['hits']>=[];
  const lv=skillLevelOf(me.f,move.id,v),art=isArt(move.id)?artPower(move.id,lv,v,me.f.kind,me.f.stage):undefined;
  const effect=skillEffectId(move.id);
  const hpBefore=foe.hp,rule=ruleFor(me.f,move.id,v),saved=foe.worry?.saved??0;
  const direct=(power:number,opts:StrikeOptions={})=>
   hit(me,foe,power,{...(rule?.crit===undefined?opts:{...opts,crit:rule.crit/100}),move:move.id});
  const ward=foe.wardUses===undefined?undefined:shanhaiWard(me,foe,!!art,hits,direct);
  const stance=stanced?stanceOpen(foe,move.id,v,step):undefined;
  const strike=stance?stanceStrike(stance,ward?.strike??direct):ward?.strike??direct;
  const chain=canReply(foe,v)&&!me.f.bulk?
   pearlChain(seed,round,i,hits,me,foe,seededRandom,(landed,continuing)=>{
    const part:BattleStep={...step,hits:landed,name:move.name+(continuing?'·续击':''),hp:hp()};
    delete step.clearHeal;reportPearl?.(part);steps.push(part);return part;
   },claw=>{
    const h=hit(foe,me,pearl.counter,{move:'pearlCounter',claw},true);
    const back:BattleStep={round,by:1-i as 0|1,passive:true,move:'pearlCounter',name:'珠影回爪',hits:[h],hp:hp()};
    fall(i,back);back.hp=hp();steps.push(back);
    return !!(back.down||back.rise);
   }):undefined;
  if(books&&isScroll(move.id)){
   castScroll(me,foe,move.id,lv,artKindFactor[me.f.kind]??1,hits,step,strike,chain?.more);
  }else if(rule?.replace){
   castDesigned(rule,me,foe,move.id,lv,v,hits,step,strike,rand,chain?.more);
  }else{
   const base=(lit&&effect==='lionBreak'&&rule?.power===undefined?crystalBase(me,step):undefined)??(effect==='fullmoon'?spendMoon(me,step):undefined)??(v>=pearl.since&&effect==='pearlTide'&&pearlLow(me)?pearlAt(v).low:moveBase(effect,me.f,v)),mult=designedPower(rule,lv,base===undefined?undefined:v>=7?base*skillDamageFactor(lv,v,me.f.kind):base);
   if(art){const strength=designedPower(rule,lv,art.mult);if(strength!==undefined)for(let k=0;k<(art.hits??1)&&(!k||foe.hp>0&&(!chain||chain.more()));k++)hits.push(strike(strength,{ignoreDef:effect==='shenlei',...(art.crit?{crit:art.crit}:{})}))}
   else if(me.worry&&isFeifeiMove(effect))castFeifei(me,effect,mult!,step,hits,strike);
   else if(isSnowMove(effect))castSnow(me,foe,effect,mult!,step,hits,strike,rand,bodyOf(me.f),chain?.more);
   else if(me.xs&&isXiongshuiMove(effect))castXiongshui(me,foe,effect,mult,step,hits,strike);
   else if(zodiac&&isZodiacMove(effect))castZodiac(me,foe,effect,mult!,step,hits,strike,chain?.more,rule?.heal!==undefined);
   else if(v>=shanhaiCollectionSince&&isTrialKind(me.f.kind)&&me.myth&&isMythMove(effect))castMyth(me,foe,effect,mult!,step,hits,strike,bodyOf(me.f),chain?.more);
   else if(me.f.kind==='darkfox'&&v>=darkFoxSince&&mult!==undefined)hits.push(strike(darkStrike(me,foe,effect,mult,step)));
   else if(breaksAtlas(me,effect,v))hits.push(strike(mult!*atlasBonus(me),{atlas:true}));
   else if(hitsOf[effect]){for(let k=0;k<hitsOf[effect]!&&(!k||foe.hp>0&&(!chain||chain.more()));k++)hits.push(strike(mult!))}
   else if(effect==='rend'||effect==='plume'&&isBaize(me.f,v))hits.push(strike(mult!*bookBurst(me,effect,v),{crit:effect==='rend'?critRule.rend:baizeMightOf(me.f,v).crit}));
   else if(effect==='ambush')hits.push(strike((turns?foeFresh||foeMissed:!foe.acted)?mult!:1));
   else if(effect==='surge')hits.push(strike(mult!,{noWeak:true}));
   else if(effect==='thunder'||effect==='laser')hits.push(strike(mult!,{ignoreDef:true}));
   else if(mult!==undefined&&me.plateReady&&plateJudgment(me,effect,v))hits.push(strike(mult*plateBurst[stageRank[me.f.stage]],{breakWard:true}));
   else if(mult!==undefined)hits.push(strike(mult*foxBurst(me,foe,effect,v)));
   foxAfter(me,foe,effect,hits.length>0&&hits.every(h=>!h.miss&&!h.immune),step,rand,v);
   if(effect==='spark'&&hits[0]&&!hits[0].miss){foe.burn=3;foe.burnBy='spark';step.note='灼烧'}
   if(effect==='coil'&&hits[0]&&!hits[0].miss){foe.burn=3;foe.burnBy='coil';step.note='中毒'}
   if(effect==='sanmei'&&hits[0]&&!hits[0].miss){foe.burn=3;foe.burnBy='spark';step.note='三昧真火灼烧'}
   if(effect==='xuanbing'&&hits[0]&&!hits[0].miss&&rand()<art!.odds!&&foe.hp>0){foe.stunned=true;foe.iced=true;step.note='冰封'}
   if(effect==='budong')applyBudong(me,step,v);
   if(effect==='howl'&&hits[0]&&!hits[0].miss&&rand()<0.3&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
   if(effect==='shell'){me.guard=Math.max(me.guard,shellTurns(me.f.kind,v));step.note='玄甲护体'}
   if(effect==='mountain'){me.armor=3;step.note='防御上升'}
   if(effect==='soar'&&!foxPhantomMove(me,foe,step,v)){me.dodge=true;me.dodgeOdds=1;step.note=isFeiyue(me.f,v)?'化作幻影':'扶摇而上'}
   if(effect==='flash'&&hits[0]&&!hits[0].miss&&rand()<0.2&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
   if(effect==='zap'&&hits[0]&&!hits[0].miss&&rand()<0.3&&foe.hp>0){foe.stunned=true;step.note='麻痹'}
   if(effect==='cry'&&(me.insight===undefined||hits[0]?.damage>0)){foe.weak=3;step.note='对方攻击下降'}
   if(effect==='lull'){foe.weak=3;step.note=step.note?'对方攻击下降，'+step.note:'对方攻击下降'}
   if(effect==='mend'){armMoonWard(me);me.guard=Math.max(me.guard,1);step.note='月华护体'}
   if(effect==='bubble'){foe.slow=3;step.note='对方变慢'}
   if(effect==='kindle'){me.charged=true;step.note='下一击 ×2'}
   if(effect==='veil'){me.guard=Math.max(me.guard,1);step.note='水幕护体'}
   if(effect==='jade'){me.armor=3;if(!awakenArceusPlate(me,foe,step,v))step.note='防御上升'}
   if(effect==='bliss'){me.guard=Math.max(me.guard,2);step.note='祥瑞护体'}
   if(effect==='lurk'){me.dodge=true;me.dodgeOdds=v>=dodgeOdds.since?dodgeOdds.lurk:1;step.note='潜伏起来'}
   supportMove(effect,me,step,v);puniSealEffect(move.id,me,step);
   if(effect==='feint'&&hits[0]&&!hits[0].miss&&(v<dodgeOdds.since||rand()<dodgeOdds.feint)){foe.foiled=true;step.note='声东击西'}
   if(!chain?.stopped)originalRecovery(me,foe,move.id,lv,v,rule,art,hpBefore,hits,step);
  }
  if(stance)stanceClose(me,foe,stance,hits,step);
  if(v>=xiongshuiSince){xiongshuiHealTax(me,foe,step);xiongshuiAfter(me,foe,hits,step)}
  mythAfter(me,move.id,hits,!!stance?.counter,step);
  if(hits.length)step.hits=hits;
  if(chain?.stopped){finishCrouch(me,crouched,chain.stopped);return}
  finishCrouch(me,crouched,step);
  finishJudgment(me,move.id,step,v);
  finishArceusRenewal(me,move.id,step,v);
  if(hits.some(h=>h.charm))step.note=[step.note,'扑中幻影，被魅惑'].filter(Boolean).join('，');
  finishAtlas(me,foe,effect,step,v,hpBefore);
  if(zodiac)zodiacFinish(me,foe,zodiac,move,art?.mult??moveBase(effect,me.f,v),hits,step);
  if(v>=shanhaiCollectionSince&&isTrialKind(foe.f.kind)&&foe.myth)observeMyth(foe,move,hpBefore,step);
  ward?.finish(step);
  if(foe.mirror)observeAttack(foe,move,hits,step);
  if(foe.worry?.open)finishWorry(foe,saved,step);
  const immune=puniPurify(foe,v);
  if(me.moon||foe.moon)finishMoon(me,foe,effect,step);
  if(foe.crystal)finishWing(foe,step);
  me.lastHit=hits.length>0&&hits.every(h=>!h.miss);if(hits.length)me.missed=!me.lastHit;
  chain?.remaining(step);
  step.hp=hp();fall(1-i as 0|1,step);step.hp=hp();reportPearl?.(step);steps.push(step);
  if(immune)passive(1-i as 0|1,immune);
  if(hits.some(h=>h.seal==='seal_void'))passive(1-i as 0|1,{id:'seal_void',note:'虚无魂印：免疫这次攻击伤害'});
  if(!step.rise&&chain?.finish())return;
  if(!rule?.replace&&move.id==='tailwind'&&me.lastHit&&foe.hp>0){
   const again:BattleStep={round,by:i,move:'basic',name:'顺风追击',hits:[hit(me,foe,1)],hp:hp()};
   if(foe.moon?.watching)finishMoon(me,foe,'basic',again);
   again.hp=hp();fall(1-i as 0|1,again);again.hp=hp();steps.push(again);
  }
 };
 const over=()=>s[0].hp<=0||s[1].hp<=0;
 while(round<roundsAt(v)&&!over()){
  round++;s[0].acted=s[1].acted=false;
  for(const i of [0,1] as const){const event=puniEnter(s[i],s[1-i as 0|1],v);if(event)passive(i,event)}
  const moves:[Skill,Skill]=[choose(s[0],s[1],rand,v),choose(s[1],s[0],rand,v)];
  if(!turns||!order){
   // Legacy: a quick move goes first; otherwise speed is only a probability.
   const quick=moves.map((move,i)=>!ruleFor(s[i].f,move.id,v)?.replace&&first.has(skillEffectId(move.id))),speed=(i:0|1)=>s[i].spd*(s[i].slow?0.6:1);
   const quickLead=quick[0]!==quick[1]?quick[0]:rand()<speed(0)/(speed(0)+speed(1));order=quickLead?[0,1]:[1,0];
  }
  const soulLead=speedOpen?undefined:puniFirst(s[0],s[1],v)?0:puniFirst(s[1],s[0],v)?1:undefined;
  const actingOrder:(0|1)[]=soulLead===undefined?order:soulLead===0?[0,1]:[1,0];
  if(soulLead!==undefined)passive(soulLead,{id:'seal_eternal',note:'永恒魂印：气血占优，优先行动'});
  for(const i of actingOrder){
   if(over())break;
   const from=steps.length;
   act(i,moves[i]);
   const j=1-i as 0|1;
   if(typeof s[j].crystal==='object')delete s[j].crystal;
   if(s[j].mirror){
    const reflected=mirrorReturn(s[j],s[i],v);
    if(reflected){
     const echo:BattleStep={round,by:j,passive:true,...reflected,hp:hp()};
     fall(i,echo);echo.hp=hp();steps.push(echo);
    }
   }
   if(books&&!over()){
    const recoil=takeRecoil(s[j]);
    if(recoil&&s[i].hp>0){
     s[i].hp=Math.max(0,s[i].hp-recoil);
     const back:BattleStep={round,by:j,move:'stanceRecoil',name:'反震甲·反震',passive:true,hits:[{damage:recoil}],hp:hp()};
     fall(i,back);back.hp=hp();steps.push(back);
    }
   }
   if(books&&!over()){
    const actions=steps.slice(from).filter(step=>step.by===i&&!step.passive);
    const echo=finishScrollAction(s[i],s[j],actions);
    if(echo){
     const strike=hit(s[j],s[i],echo.mult,{move:echo.id},true);
     const follow:BattleStep={round,by:j,move:echo.id,name:echo.name,note:echo.note,passive:true,hits:[strike],hp:hp()};
     fall(i,follow);follow.hp=hp();steps.push(follow);
    }
   }
  }
  for(const i of [0,1] as const){
   const me=s[i];
   if(me.burn&&me.clear)me.burn--;
   else if(me.burn&&me.hp>0&&!over()){const tick=Math.max(1,Math.round(bodyOf(me.f)*0.05*fieldBurn(field))),burn=stanced?stanceBurn(me,tick):tick;me.hp=Math.max(0,me.hp-burn);me.burn--;const poison=me.burnBy==='coil',step:BattleStep={round,by:(1-i) as 0|1,move:poison?'coil':'spark',name:poison?'中毒':'灼烧',burn,hp:hp()};fall(i,step);step.hp=hp();steps.push(step)}
   for(const k of Object.keys(me.cd) as SkillId[])if(me.cd[k])me.cd[k]!--;
   if(!turns){if(me.guard)me.guard--;if(me.armor)me.armor--}if(me.weak)me.weak--;if(me.slow)me.slow--;if(me.clear)me.clear--;if(me.wilt)me.wilt--;
  }
  if(field!=='plain'&&!over()){
   // 场地的环境效果（v72）：先按回合结束时的气血比例定谁落后，再依次结算
   const share=(i:0|1)=>s[i].hp/s[i].f.max,low=[share(0)<share(1),share(1)<share(0)];
   for(const i of [0,1] as const){
    const me=s[i];if(over()||me.hp<=0)continue;
    const tick=fieldTick(field,combatElements(me,v),round,bodyOf(me.f),low[i]);if(!tick)continue;
    if(tick.damage){
     if(me.clear)continue;
     me.hp=Math.max(0,me.hp-tick.damage);
     const step:BattleStep={round,by:(1-i) as 0|1,move:'spark',name:tick.name,burn:tick.damage,field,hp:hp()};fall(i,step);step.hp=hp();steps.push(step);
    }else if(tick.heal&&me.hp<me.f.max){
     const before=me.hp;me.hp=Math.min(me.f.max,me.hp+tick.heal);
     steps.push({round,by:i,move:'basic',name:tick.name,passive:true,heal:me.hp-before,field,hp:hp()});
    }
   }
  }
  if(!over())for(const i of [0,1] as const){if(over())break;puniTurnEnd(s[i],s[1-i as 0|1],v,rand,e=>passive(i,e))}
 }
 // the replay shows it on the first steps of the fight
 opening.forEach((i,k)=>{const at=steps.filter(x=>x.round!==0).slice(k).find(x=>x.clear===undefined);if(at)at.clear=i});
 const knockout=over();
 const winner:0|1=s[1].hp<=0?0:s[0].hp<=0?1:protectedSide??(s[0].hp/s[0].f.max>s[1].hp/s[1].f.max?0:1);
 return {winner,rounds:round,hp:hp(),knockout,steps};
}

/** 气血 now, from what was recorded at `at`: it comes back with time (`rate` of its most an hour, hourShare) and with each game it was carried for. */
export function hpNow(stored:{hp:number;at:number}|undefined,max:number,now:number,games:number,rate:number,regen?:readonly BuffWindow[]){
 if(!stored)return max;
 // 回元丹: the time inside its windows counts ×2
 const hours=(Math.max(0,now-stored.at)+inWindows(regen,stored.at,now)*(battleBuffs.regen.mult-1))/3600000;
 return Math.min(max,Math.floor(stored.hp+max*(rate*hours+battleRecovery.game*games)));
}
