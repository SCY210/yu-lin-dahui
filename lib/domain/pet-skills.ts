import {saveSkillDesign} from './pet-studio';
import {fillSupportWisdom,wisdomLimit} from './pet-support';
import type {Studio} from './pet-design';
import {bagPets} from './pet-storage';
import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {appendPetLedger,petCoinBalance} from './treasure-ledger';
import {holding,member,petOf,petStage} from './pets';
import {activeCapture} from './pet-capture-rules';
import {isClubOwner} from './ownership';
import {compatibleArts,doubleProtection,scrollConflict} from './pet-practice-books';
import {skillEffectId,currentSkill,carrySkillLevels,artSlots,artsFor,isArt,loadoutSize,movesOf,artInfo,snapshotSkills,skillMaxLevel,skillsAt,wisdomCost,type ArtId,type FightStage,type SkillId} from './pet-battle-rules';
import type {PetRecord} from './pet-catalog';
import {fail,type Account,type State} from './types';

/** 悟道丹 (docs/PET_SKILLS.md): bought in the 宝阁 like the other pills and kept in the 储物戒; spent to raise a pet's
 * moves to Lv.5, to learn a 秘术 and to raise that. A grown pet carries one 秘术 into a fight (the one chosen), an
 * ascended one up to two. The fight itself is in lib/domain/pet-battle-rules.ts (movesOf, from rules v7). */
export const wisdomPill={name:'悟道丹',price:30} as const;
/** The most a member may keep. */
export const wisdomHoldLimit=wisdomLimit;
export const wisdomPriceOf=(s:Pick<State,'settings'>)=>s.settings.petPotionPrices?.wisdom??wisdomPill.price;

const id=z.string().min(1).max(80),requestId=z.string().uuid();
const skillId=z.string().min(1).max(40);
export const petWisdomBuyInput=z.object({quantity:z.number().int().min(1).max(20),expectedPrice:z.number().int().min(1).max(1000000),requestId}).strict();
export const petSkillUpInput=z.object({petId:id,skill:skillId,requestId}).strict();
export const petArtLearnInput=z.object({petId:id,art:skillId,requestId}).strict();
export const petArtEquipInput=z.object({petId:id,art:skillId}).strict();
export const petLoadoutInput=z.object({petId:id,moves:z.array(skillId).min(1).max(loadoutSize)}).strict();
const schemas={petWisdomBuy:petWisdomBuyInput,petSkillUp:petSkillUpInput,petArtLearn:petArtLearnInput,petArtEquip:petArtEquipInput,petLoadout:petLoadoutInput};
export const petSkillActions=Object.keys(schemas) as (keyof typeof schemas)[];

const stageOf=(pet:PetRecord):FightStage|undefined=>{const st=petStage(pet);return st==='egg'?undefined:st};
export const skillLevel=(pet:Pick<PetRecord,'skills'|'kind'>,skill:SkillId)=>Math.min(skillMaxLevel,Math.max(1,carrySkillLevels(pet.kind,pet.skills)?.[skill]??1));
// 只能用服务端保存的已学列表承接改系前的秘术，不能从请求中带入。
function knownArts(pet:Pick<PetRecord,'kind'|'arts'>,studio?:Studio){
 if(!pet.arts?.length)return [];
 const allowed=artsFor(pet.kind,studio,{learned:pet.arts});
 return pet.arts.filter(a=>isArt(a)&&allowed.includes(a));
}
/** The 秘术 it takes into a fight: none as a baby; grown, the one chosen (or the first learnt); ascended, its first two compatible ones. */
export function equippedArts(pet:Pick<PetRecord,'kind'|'arts'|'artOn'>,stage:FightStage,studio?:Studio):ArtId[]{
 const known=knownArts(pet,studio);
 if(stage==='ascend')return compatibleArts(known).slice(0,artSlots.ascend);
 if(stage==='adult'){const on=pet.artOn&&known.includes(pet.artOn)?pet.artOn:known[0];return on?[on]:[]}
 return [];
}
/** What it may carry besides its 普通攻击 (携带四技能, rules v20): its own moves of its stage, then the 秘术 it has learnt. */
export function loadoutChoices(pet:Pick<PetRecord,'kind'|'arts'>,stage:FightStage,studio?:Studio):{id:SkillId;name:string}[]{
 // v25 起普通攻击也能换掉，所以也在可选的里面
 const own=skillsAt(pet.kind,stage).map(s=>({id:s.id,name:s.name}));
 const arts=artSlots[stage]?knownArts(pet,studio).map(a=>({id:a as SkillId,name:artInfo(a,studio)!.name})):[];
 return [...own,...arts];
}
/** The 秘术 it takes along: those in its chosen moves if it chose any, else as before (equippedArts). */
function carriedArts(pet:PetRecord,stage:FightStage,studio?:Studio):ArtId[]{
 const known=knownArts(pet,studio);
 const chosen=compatibleArts(known.filter(x=>(pet.loadout??[]).includes(x))).slice(0,artSlots[stage]);
 return chosen.length?chosen:equippedArts(pet,stage,studio);
}
/** What a pet takes into a fight from its learning: its levels, its 秘术 and the moves it chose (lib/domain/pet-battle.ts fighter, pet-duel.ts). */
export const fightLearning=(pet:PetRecord,stage:FightStage,studio?:Studio)=>{const arts=carriedArts(pet,stage,studio),sheet=snapshotSkills(pet.kind,stage,arts,studio);return {...(sheet?{sheet}:{}),...(pet.skills?{skills:{...carrySkillLevels(pet.kind,pet.skills)}}:{}),...(arts.length?{arts}:{}),...(pet.loadout?.length?{moves:pet.loadout.map(id=>currentSkill(pet.kind,id))}:{})}};
/** The four moves it takes into a fight now, 普通攻击 first. */
export const carriedMoves=(pet:PetRecord,stage:FightStage,studio?:Studio)=>movesOf({kind:pet.kind,stage,...fightLearning(pet,stage,studio)}).map(s=>s.id);

function done(s:State,a:Account,action:string,requestId:string){
 return s.audits.some(x=>x.action===action&&x.actor===a.id&&(x.changes as {requestId?:string}|undefined)?.requestId===requestId);
}
function usable(pet:PetRecord,now:number){
 const stage=stageOf(pet);if(!stage)fail('灵蛋还不会技能');
 if(activeCapture(pet,now))fail('它被羁押在别人那里，回来以后再修炼');
 return stage;
}
function spend(h:ReturnType<typeof holding>,cost:number){
 const held=h.potions?.wisdom??0;if(held<cost)fail(`悟道丹不够：要 ${cost} 颗，储物戒里有 ${held} 颗`);
 h.potions={...h.potions,wisdom:held-cost};
 fillSupportWisdom(h);
}

/** Buy 悟道丹 to keep: one charge per request, up to wisdomHoldLimit held. */
export function petWisdomBuy(s:State,a:Account,input:unknown,now:number){
 const c=petWisdomBuyInput.parse(input),p=member(s,a,'购买悟道丹'),h=holding(p),price=wisdomPriceOf(s);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.reason!==`${wisdomPill.name} ×${c.quantity}`)fail('此请求编号已经用于其他操作');return}
 if(c.expectedPrice!==price)fail(`409: ${wisdomPill.name}价格已更新，请刷新后重新确认`);
 const held=h.potions?.wisdom??0;if(held+c.quantity>wisdomHoldLimit)fail(`${wisdomPill.name}最多存 ${wisdomHoldLimit} 颗，现在有 ${held} 颗`);
 const total=price*c.quantity;if(petCoinBalance(s,p.id)<total)fail('囊中灵兽币不足');
 appendPetLedger(s,{playerId:p.id,delta:-total,kind:'redeem',reason:`${wisdomPill.name} ×${c.quantity}`,actor:a.id,at:now,requestId:c.requestId});
 h.potions={...h.potions,wisdom:held+c.quantity};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petWisdomBuy',reason:`购买${wisdomPill.name} ${c.quantity} 颗`,changes:{playerId:p.id,quantity:c.quantity,price}});
}
/** One level up for a move it has now, or a 秘术 it has learnt. */
export function petSkillUp(s:State,a:Account,input:unknown,now:number){
 const c=petSkillUpInput.parse(input),p=member(s,a,'修炼技能'),h=holding(p),pet=petOf(p,c.petId);
 if(done(s,a,'petSkillUp',c.requestId))return;
 const stage=usable(pet,now),skill=c.skill as SkillId,art=isArt(skill);
 if(art?!knownArts(pet,s.settings.petStudio).includes(skill):!skillsAt(pet.kind,stage).some(x=>x.id===skill))fail(art?'它还没学会这个秘术':'它现在还没有这个技能');
 if(skill==='lionWing')fail('晶翼折光是固定招式，不消耗悟道丹');
 if(skill==='pearlWall')fail('抱珠护身是固定招式，不消耗悟道丹');
 if(skillEffectId(skill)==='rebirth')fail('这一招是天生的，不用修炼');
 const level=skillLevel(pet,skill);if(level>=skillMaxLevel)fail('已经修炼到满级了');
 const cost=art?wisdomCost.artUp(level):wisdomCost.up(level);spend(h,cost);
 pet.skills={...pet.skills,[skill]:level+1};
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petSkillUp',reason:`修炼技能到 Lv.${level+1}`,changes:{playerId:p.id,petId:pet.id,skill,level:level+1,cost,requestId:c.requestId}});
}
/** Learn an elemental or universal 秘术 once grown: it starts at Lv.1. */
export function petArtLearn(s:State,a:Account,input:unknown,now:number){
 const c=petArtLearnInput.parse(input),p=member(s,a,'学秘术'),h=holding(p),pet=petOf(p,c.petId);
 if(done(s,a,'petArtLearn',c.requestId))return;
 const stage=usable(pet,now);if(!artSlots[stage])fail('成年以后才能学秘术');
 if(!isArt(c.art)||!artsFor(pet.kind,s.settings.petStudio).includes(c.art))fail('它学不了这个秘术：只能学自己五行的和通用的');
 if((pet.arts??[]).includes(c.art))fail('已经学会了');
 spend(h,wisdomCost.learn);
 pet.arts=[...(pet.arts??[]),c.art];pet.skills={...pet.skills,[c.art]:1};if(!pet.artOn)pet.artOn=c.art;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'petArtLearn',reason:`学会秘术${artInfo(c.art,s.settings.petStudio)!.name}`,changes:{playerId:p.id,petId:pet.id,art:c.art,cost:wisdomCost.learn,requestId:c.requestId}});
}
/** Which 秘术 a grown pet carries into its fights (an ascended one can carry two). */
export function petArtEquip(s:State,a:Account,input:unknown){
 const c=petArtEquipInput.parse(input),p=member(s,a,'换秘术'),pet=petOf(p,c.petId);
 if(!isArt(c.art)||!knownArts(pet,s.settings.petStudio).includes(c.art))fail('它还没学会这个秘术');
 pet.artOn=c.art;
 if(pet.loadout?.some(isArt))pet.loadout=[...new Set(pet.loadout.map(x=>isArt(x)?c.art:x))] as SkillId[];
}
/** 换技能 (携带四技能, 2026-12-11 宗主): which moves it takes into 斗法 and 约战, at most four; from rules v25 its 普通攻击 too
 * can be left at home (pickLoadout). Free. */
export function petLoadout(s:State,a:Account,input:unknown){
 const c=petLoadoutInput.parse(input),p=member(s,a,'换技能'),pet=petOf(p,c.petId),stage=stageOf(pet);
 if(!stage)fail('灵蛋还不会技能');
 const choices=loadoutChoices(pet,stage,s.settings.petStudio).map(x=>x.id),moves=[...new Set(c.moves)] as SkillId[];
 if(moves.length!==c.moves.length)fail('同一个技能只能带一次');
 const bad=moves.find(x=>!choices.includes(x));if(bad)fail(isArt(bad)?'它还没学会这个秘术':'它现在还没有这个技能');
 const arts=moves.filter(isArt);if(arts.length>artSlots[stage])fail(`${stage==='adult'?'成年':'现在'}最多带 ${artSlots[stage]} 个秘术`);
 if(doubleProtection(arts))fail(scrollConflict);
 pet.loadout=moves;if(stage==='adult'&&arts[0])pet.artOn=arts[0];
 return pet.loadout;
}
export function applyPetSkills(s:State,a:Account,action:string,input:unknown,now:number){
 if(action==='petSkillDesign'){saveSkillDesign(s,a,input,now);return true}
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 switch(parsed.action){
  case 'petWisdomBuy':petWisdomBuy(s,a,parsed.payload,now);break;
  case 'petSkillUp':petSkillUp(s,a,parsed.payload,now);break;
  case 'petArtLearn':petArtLearn(s,a,parsed.payload,now);break;
  case 'petArtEquip':petArtEquip(s,a,parsed.payload);break;
  case 'petLoadout':petLoadout(s,a,parsed.payload);break;
 }
 return true;
}
/** For the 灵宠园 page: the price, how many this member holds, and each of their hatched pets' learning. */
export function petSkillView(s:State,a:Account){
 const p=s.players.find(x=>x.id===a.playerId);
 const studio=s.settings.petStudio;
 return {studio:studio&&isClubOwner(s,a)?studio:studio?{...studio,arts:Object.fromEntries(Object.entries(studio.arts).filter(([,art])=>art.active)) as Studio['arts']}:undefined,wisdom:{name:wisdomPill.name,price:wisdomPriceOf(s),held:p?.pets?.potions?.wisdom??0,limit:wisdomHoldLimit},owner:isClubOwner(s,a),
  pets:Object.fromEntries(bagPets(p?.pets).filter(pet=>stageOf(pet)).map(pet=>[pet.id,{skills:{...carrySkillLevels(pet.kind,pet.skills)},arts:pet.arts??[],artOn:pet.artOn??null,
   equipped:carriedArts(pet,stageOf(pet)!,studio),carried:carriedMoves(pet,stageOf(pet)!,studio),choices:loadoutChoices(pet,stageOf(pet)!,studio)}]))};
}
