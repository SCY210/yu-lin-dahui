import {z} from 'zod';
import {parseDomainCommand} from './command-contract';
import {isClubOwner} from './ownership';
import {member} from './pets';
import {activeCapture} from './pet-capture-rules';
import {petAffinityOf,petInfo,petLevelOf,type PetRecord} from './pet-catalog';
import {battleRulesVersion,choose,seededRandom} from './pet-battle-rules';
import {petDefenseOf} from './pet-defense';
import {natureOf} from './pet-natures';
import {fightLearning} from './pet-skills';
import {fightStage,maxOf} from './pet-health';
import {applyDuelMove,duelWaitingFor,startDuel,type DuelFighter,type DuelState} from './pet-duel-rules';
import {fieldIds,fields,isFieldId,type FieldId} from './pet-fields';
import {advanceRealm,collapseTime,openRealm,realmAct,realmMap,realmRules,realmStanding,realmView,alive,type CupRealm,type RealmContext} from './pet-cup-realm';
import {isGuest} from './guests';
import {fail,type Account,type State} from './types';

/** 灵宠大赛 (docs/PET_CUP.md)：宗主开一届，球友报名 3–6 只灵宠；先进「上古秘境」（lib/domain/pet-cup-realm.ts）异步闯三天，
 * 前 16 名进约战淘汰赛：6v6、每轮 BO5，每局先各禁一块场地、再抽场地、再秘密排上阵顺序，开打后每 5 回合换一次场地；
 * 冠军得「灵宠王」称号。一届的全部状态在 settings.petCup，只经 petCupView 给页面看（排阵、种子和秘境里的藏身都不外泄）。 */

export const cupRules={minPets:3,maxPets:6,qualify:16,wins:3,banMs:30000,orderMs:90000,breakMs:120000,every:5,
 /** 一局没人开房间打（两人都没来），排阵结束这么久以后按双方阵容自动打完 */autoAfterMs:60*60000,
 /** 不在房间的一方，轮到他时这么快替他出招 */awayMoveMs:2000,
 limit:80,moveSec:15,slotHours:2,roundGapHours:24,realmMinHours:12,hallKept:20} as const;
export type CupBan={field:FieldId|null;at:number};
export type CupOrder={pets:string[];at:number};
export type CupResult={winner:0|1;reason:'ko'|'limit'|'forfeit'|'left'|'auto';at:number;rounds:number;/** 双方剩下的气血占比（千分） */hp:[number,number];fields:FieldId[]};
export type CupGame={n:number;start:number;bans:[CupBan|null,CupBan|null];orders:[CupOrder|null,CupOrder|null];result?:CupResult};
export type CupMatch={id:string;round:number;index:number;sides:[string|null,string|null];ready:[number|null,number|null];games:CupGame[];winner?:0|1;how?:'play'|'bye'|'absent'|'seed';at?:number};
export type CupEntry={playerId:string;at:number;pets:string[]};
export type PetCup={id:string;n:number;name:string;by:string;at:number;bv:number;seed:number;
 signupEnd:number;realmStart:number;realmEnd:number;knockoutStart:number;roundGapHours:number;slotHours:number;limit:number;moveSec:number;
 entries:CupEntry[];realm?:CupRealm;qualifiers?:string[];lineups:Record<string,CupOrder>;matches?:CupMatch[];
 champion?:string;doneAt?:number;stoppedAt?:number;note?:string};
export type CupHonor={cupId:string;n:number;name:string;at:number;champion?:string;second?:string;top4:string[];survivors:string[]};

const id=z.string().min(1).max(80);
const pets=z.array(id).min(cupRules.minPets).max(cupRules.maxPets);
const times={signupEnd:z.number().int(),realmStart:z.number().int(),realmEnd:z.number().int(),knockoutStart:z.number().int(),
 roundGapHours:z.number().int().min(2).max(168),slotHours:z.number().int().min(2).max(24),limit:z.number().int().min(20).max(150),moveSec:z.number().int().min(10).max(30)};
const cupStartInput=z.object({name:z.string().trim().min(1).max(30).optional(),...times}).strict();
const cupEditInput=z.object({name:z.string().trim().min(1).max(30).optional(),...Object.fromEntries(Object.entries(times).map(([k,v])=>[k,v.optional()])) as {[K in keyof typeof times]:z.ZodOptional<(typeof times)[K]>}}).strict();
const schemas={
 petCupStart:cupStartInput,petCupEdit:cupEditInput,petCupStop:z.object({reason:z.string().trim().min(1).max(200)}).strict(),
 petCupJoin:z.object({pets}).strict(),petCupLeave:z.object({}).strict(),
 petCupRealm:z.object({action:z.discriminatedUnion('type',[
  z.object({type:z.literal('move'),to:z.number().int()}),z.object({type:z.literal('sneak'),to:z.number().int()}),
  z.object({type:z.literal('explore')}),z.object({type:z.literal('ambush')}),z.object({type:z.literal('challenge'),target:id}),
  z.object({type:z.literal('meditate')}),z.object({type:z.literal('item'),item:z.enum(['hide','teleport','mirror','decoy','thunder','elixir']),to:z.number().int().optional()})])}).strict(),
 petCupRealmOrder:z.object({pets}).strict(),
 petCupLineup:z.object({pets}).strict(),
 petCupReady:z.object({matchId:id}).strict(),
 petCupBan:z.object({matchId:id,n:z.number().int().min(1).max(5),field:z.string().max(20).nullable()}).strict(),
 petCupOrder:z.object({matchId:id,n:z.number().int().min(1).max(5),pets}).strict(),
};
export const petCupAdminActions=['petCupStart','petCupEdit','petCupStop'] as const;
export const petCupActions=Object.keys(schemas);

const H=3600000;
export const cupOf=(s:Pick<State,'settings'>)=>s.settings.petCup;
export const cupLive=(c:PetCup|undefined):c is PetCup=>!!c&&!c.doneAt&&!c.stoppedAt;
export type CupPhase='signup'|'waiting'|'realm'|'gap'|'knockout'|'done'|'stopped';
export function cupPhase(c:PetCup,now:number):CupPhase{
 if(c.stoppedAt)return 'stopped';
 if(c.doneAt)return 'done';
 if(now<c.signupEnd)return 'signup';
 if(now<c.realmStart)return 'waiting';
 if(now<c.realmEnd)return 'realm';
 if(!c.matches||now<c.knockoutStart)return 'gap';
 return 'knockout';
}
export const roundCount=(c:Pick<PetCup,'matches'>)=>c.matches?Math.max(0,...c.matches.map(m=>m.round))+1:0;
export const slotOf=(c:Pick<PetCup,'knockoutStart'|'roundGapHours'|'slotHours'>,round:number)=>{const start=c.knockoutStart+round*c.roundGapHours*H;return {start,end:start+c.slotHours*H}};
export const roundNames=(rounds:number)=>Array.from({length:rounds},(_,r)=>{const left=2**(rounds-r);return left===2?'决赛':left===4?'半决赛':`${left} 强`});

function owner(s:State,a:Account){if(!isClubOwner(s,a))fail('403: 只有宗主可以开关灵宠大赛')}
function checkTimes(t:{signupEnd:number;realmStart:number;realmEnd:number;knockoutStart:number;roundGapHours:number;slotHours:number},now:number,started:{signup:boolean;realm:boolean}){
 if(!started.signup&&t.signupEnd<=now+H)fail('报名截止要在一小时以后');
 if(t.realmStart<t.signupEnd)fail('秘境开启不能早于报名截止');
 if(!started.realm&&t.realmStart<=now)fail('秘境开启时间已经过了');
 if(t.realmEnd-t.realmStart<cupRules.realmMinHours*H)fail(`秘境至少开 ${cupRules.realmMinHours} 小时`);
 if(t.realmEnd-t.realmStart>7*24*H)fail('秘境最长 7 天');
 if(t.knockoutStart<t.realmEnd)fail('淘汰赛不能早于秘境关闭');
 if(t.slotHours>t.roundGapHours)fail('每轮的时段不能比两轮的间隔还长');
}
function seedOf(){const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]||1}
function cupStart(s:State,a:Account,p:z.infer<typeof cupStartInput>,now:number){
 owner(s,a);
 if(cupLive(cupOf(s)))fail('上一届灵宠大赛还没结束');
 checkTimes(p,now,{signup:false,realm:false});
 const n=(s.settings.petCupHall?.[0]?.n??cupOf(s)?.n??0)+1;
 s.settings.petCup={id:`cup-${now.toString(36)}`,n,name:p.name??`第 ${n} 届灵宠大赛`,by:a.id,at:now,bv:battleRulesVersion,seed:seedOf(),
  signupEnd:p.signupEnd,realmStart:p.realmStart,realmEnd:p.realmEnd,knockoutStart:p.knockoutStart,roundGapHours:p.roundGapHours,slotHours:p.slotHours,limit:p.limit,moveSec:p.moveSec,
  entries:[],lineups:{}};
 audit(s,a,'petCupStart',{name:s.settings.petCup.name,signupEnd:p.signupEnd,realmStart:p.realmStart,realmEnd:p.realmEnd,knockoutStart:p.knockoutStart,bv:battleRulesVersion},now);
}
function cupEdit(s:State,a:Account,p:z.infer<typeof cupEditInput>,now:number){
 owner(s,a);
 const c=cupOf(s);if(!cupLive(c))fail('现在没有进行中的灵宠大赛');
 const phase=cupPhase(c,now),signup=phase!=='signup',realm=phase==='realm'||phase==='gap'||phase==='knockout';
 const next={...c,...Object.fromEntries(Object.entries(p).filter(([,v])=>v!==undefined))};
 if(signup&&(next.signupEnd!==c.signupEnd||next.realmStart!==c.realmStart))fail('报名已经截止，报名和秘境开启时间不能再改');
 if(realm&&next.limit!==c.limit&&c.matches?.some(m=>m.games.length))fail('淘汰赛已经开打，回合上限不能再改');
 if(c.matches&&(next.knockoutStart!==c.knockoutStart||next.roundGapHours!==c.roundGapHours||next.slotHours!==c.slotHours)&&c.matches.some(m=>m.games.length||m.ready.some(Boolean)))fail('淘汰赛已经开始，时段不能再改');
 if(phase!=='realm'&&phase!=='signup'&&phase!=='waiting'&&next.realmEnd!==c.realmEnd)fail('秘境已经关闭，关闭时间不能再改');
 checkTimes(next,now,{signup,realm});
 Object.assign(c,next);
 audit(s,a,'petCupEdit',p,now);
}
function cupStop(s:State,a:Account,reason:string,now:number){
 owner(s,a);
 const c=cupOf(s);if(!cupLive(c))fail('现在没有进行中的灵宠大赛');
 c.stoppedAt=now;c.note=reason;
 audit(s,a,'petCupStop',{reason},now);
}
function audit(s:State,a:Account,action:string,changes:Record<string,unknown>,now:number){
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action,reason:typeof changes.reason==='string'?changes.reason:'灵宠大赛',changes});
}

/** 能报名、能上阵的灵宠：本人的（背包或仓库）、已破壳、没被羁押。 */
export function cupPetOk(pet:PetRecord|undefined,now:number):pet is PetRecord{return !!pet&&!!fightStage(pet)&&!activeCapture(pet,now)}
function ownPets(s:State,playerId:string,ids:string[],now:number){
 if(new Set(ids).size!==ids.length)fail('同一只灵宠不能选两次');
 const items=s.players.find(p=>p.id===playerId)?.pets?.items??[];
 for(const x of ids){const pet=items.find(p=>p.id===x);if(!pet)fail('只能用你自己的灵宠');if(!cupPetOk(pet,now))fail(`${petLabel(pet)}还不能参赛（要已破壳、没被羁押）`)}
 return ids;
}
const petLabel=(pet:PetRecord)=>pet.name??petInfo(pet.kind)?.name??'这只灵宠';
/** 大赛里的一只灵宠：满血，属性按现在的等级、性格和配招。 */
export function cupFighter(s:State,pet:PetRecord):DuelFighter|undefined{
 const stage=fightStage(pet);if(!stage)return;
 const level=petLevelOf(pet),max=maxOf(pet,stage);
 return {petId:pet.id,kind:pet.kind,stage,level,hp:max,max,defense:petDefenseOf(pet.kind,stage,level),nature:natureOf(pet),...fightLearning(pet,stage,s.settings.petStudio),name:pet.name??petInfo(pet.kind)?.name??'',affinity:petAffinityOf(pet)};
}
export function cupTeam(s:State,playerId:string,ids:string[],now:number){
 const items=s.players.find(p=>p.id===playerId)?.pets?.items??[];
 return ids.map(x=>items.find(p=>p.id===x)).filter(p=>cupPetOk(p,now)).map(p=>cupFighter(s,p!)).filter((f):f is DuelFighter=>!!f);
}
const nameOf=(s:State,playerId:string)=>s.players.find(p=>p.id===playerId)?.name??'道友';
function realmCtx(s:State,c:PetCup,now:number):RealmContext{
 const teams=new Map<string,DuelFighter[]>();
 const entry=(x:string)=>c.entries.find(e=>e.playerId===x);
 return {bv:c.bv,name:x=>nameOf(s,x),order:x=>entry(x)?.pets??[],
  team:x=>{let t=teams.get(x);if(!t){t=cupTeam(s,x,entry(x)?.pets??[],now);teams.set(x,t)}return t}};
}

function join(s:State,a:Account,ids:string[],now:number){
 const p=member(s,a,'报名灵宠大赛');
 const c=cupOf(s);if(!cupLive(c)||cupPhase(c,now)!=='signup')fail('现在不在报名时间');
 if(isGuest(s,p.id))fail('只有正式球友可以报名');
 ownPets(s,p.id,ids,now);
 const e=c.entries.find(x=>x.playerId===p.id);
 if(e){e.pets=ids;e.at=now}else c.entries.push({playerId:p.id,at:now,pets:ids});
}
function leave(s:State,a:Account,now:number){
 const p=member(s,a,'退出灵宠大赛'),c=cupOf(s);
 if(!cupLive(c)||cupPhase(c,now)!=='signup')fail('报名已经截止，不能退出了');
 const i=c.entries.findIndex(x=>x.playerId===p.id);if(i<0)fail('你还没有报名');
 c.entries.splice(i,1);
}
function realmOrder(s:State,a:Account,ids:string[],now:number){
 const p=member(s,a,'排秘境出战顺序'),c=cupOf(s);
 if(!cupLive(c)||!c.realm||cupPhase(c,now)!=='realm')fail('秘境现在没有开放');
 const e=c.entries.find(x=>x.playerId===p.id);if(!e)fail('你没有进入这一届秘境');
 if(ids.length!==e.pets.length||!ids.every(x=>e.pets.includes(x)))fail('只能调整报名灵宠的顺序');
 e.pets=ids;
}

// ---------- 淘汰赛 ----------
/** 标准种子位置：1 号和 2 号只会在决赛相遇。 */
export function seedSlots(size:number):number[]{
 let slots=[0];
 while(slots.length<size){const n=slots.length*2;slots=slots.flatMap(x=>[x,n-1-x])}
 return slots;
}
function buildBracket(c:PetCup,qualifiers:string[],now:number){
 c.qualifiers=qualifiers;
 const size=Math.max(2,2**Math.ceil(Math.log2(Math.max(2,qualifiers.length)))),rounds=Math.log2(size),slots=seedSlots(size);
 const matches:CupMatch[]=[];
 for(let r=0;r<rounds;r++)for(let i=0;i<size/2**(r+1);i++)matches.push({id:`r${r}m${i}`,round:r,index:i,sides:[null,null],ready:[null,null],games:[]});
 for(let i=0;i<size/2;i++){const m=matches[i];m.sides=[qualifiers[slots[2*i]]??null,qualifiers[slots[2*i+1]]??null]}
 c.matches=matches;
 for(const m of matches.filter(m=>m.round===0))if(!m.sides[0]||!m.sides[1])decide(c,m,m.sides[0]?0:1,'bye',now);
 for(const q of qualifiers)c.lineups[q]??={pets:c.entries.find(e=>e.playerId===q)?.pets??[],at:now};
}
function decide(c:PetCup,m:CupMatch,winner:0|1,how:NonNullable<CupMatch['how']>,now:number){
 m.winner=winner;m.how=how;m.at=now;
 const w=m.sides[winner];
 const next=c.matches!.find(x=>x.round===m.round+1&&x.index===m.index>>1);
 if(!next){if(w){c.champion=w;c.doneAt=now}else{c.doneAt=now;c.note='没有决出冠军'}return}
 next.sides[m.index&1]=w;
 // 对面那一枝整枝都没人：直接晋级
 const other=c.matches!.find(x=>x.round===m.round&&x.index===(m.index^1));
 if(other&&other.winner!==undefined&&!other.sides[other.winner])decide(c,next,(m.index&1) as 0|1,'bye',now);
 else if(!w&&other?.winner!==undefined)decide(c,next,(1-(m.index&1)) as 0|1,'bye',now);
}
export const wins=(m:CupMatch)=>[0,1].map(i=>m.games.filter(g=>g.result?.winner===i).length) as [number,number];
export function currentMatch(c:PetCup,playerId:string){return c.matches?.find(m=>m.winner===undefined&&m.sides.includes(playerId)&&m.sides.every(Boolean))}
function matchOf(c:PetCup|undefined,matchId:string,playerId:string){
 const m=c?.matches?.find(x=>x.id===matchId);if(!m)fail('没有这场比赛');
 const side=m.sides.indexOf(playerId);if(side<0)fail('这不是你的比赛');
 if(m.winner!==undefined)fail('这场比赛已经打完了');
 return {m,side:side as 0|1};
}
/** 一局走到哪一步了：禁场（30 秒）→ 排阵（90 秒）→ 开打 → 打完。两边都提交了就提前进下一步。 */
export function gameTimes(g:CupGame){
 const banEnd=g.bans[0]&&g.bans[1]?Math.max(g.bans[0].at,g.bans[1].at):g.start+cupRules.banMs;
 const orderEnd=g.orders[0]&&g.orders[1]?Math.max(banEnd,g.orders[0].at,g.orders[1].at):banEnd+cupRules.orderMs;
 return {banEnd,orderEnd};
}
export type GameStage='ban'|'order'|'fight'|'done';
export function gameStage(g:CupGame,now:number):GameStage{
 if(g.result)return 'done';
 const t=gameTimes(g);
 return now<t.banEnd?'ban':now<t.orderEnd?'order':'fight';
}
function hash(...xs:number[]){let h=0x9e3779b9;for(const x of xs){h=Math.imul(h^x,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16}return h>>>0}
const strHash=(t:string)=>{let h=0;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return h>>>0};
export const gameSeed=(c:PetCup,m:CupMatch,n:number)=>hash(c.seed,strHash(m.id),n)||1;
/** 这一局的场地：先抽一块（不含两人禁掉的），以后每 every 回合换成另一块（也不含禁掉的、不和当前一样）。按默认权重抽。 */
export function gameFields(c:PetCup,m:CupMatch,g:CupGame):FieldId[]{
 const banned=new Set(g.bans.map(b=>b?.field).filter((f):f is FieldId=>!!f)),pool=fieldIds.filter(f=>!banned.has(f));
 const random=seededRandom(hash(gameSeed(c,m,g.n),7));
 const pick=(not?:FieldId)=>{const xs=pool.filter(f=>f!==not),list=xs.length?xs:pool,total=list.reduce((n,f)=>n+fields[f].weight,0);let r=random()*total;for(const f of list){r-=fields[f].weight;if(r<0)return f}return list[list.length-1]};
 const plan:FieldId[]=[pick()];
 const count=Math.ceil(c.limit/cupRules.every)+1;
 while(plan.length<count)plan.push(pick(plan[plan.length-1]));
 return plan;
}
/** 上阵顺序：自己提交的，没交就按换宠窗口里登记的顺序。 */
export function gameOrder(c:PetCup,m:CupMatch,g:CupGame,side:0|1){
 const lineup=c.lineups[m.sides[side]!]?.pets??[],order=g.orders[side]?.pets;
 return order&&order.every(x=>lineup.includes(x))?order:lineup;
}
/** 房间开打要的一切（lib/pet-duel-room.ts /cup）。只在排阵结束以后、还没结果时给。 */
/** `finished`：打完的局也给（房间早已开过，观战回看用）。 */
export function cupGameSetup(s:State,c:PetCup,matchId:string,n:number,now:number,finished=false){
 const m=c.matches?.find(x=>x.id===matchId),g=m?.games.find(x=>x.n===n),stage=g&&gameStage(g,now);
 if(!m||!g||!(stage==='fight'||finished&&stage==='done'))return;
 const teams=[0,1].map(i=>cupTeam(s,m.sides[i]!,gameOrder(c,m,g,i as 0|1),now)) as [DuelFighter[],DuelFighter[]];
 return {cupId:c.id,matchId,n,players:m.sides as [string,string],names:[nameOf(s,m.sides[0]!),nameOf(s,m.sides[1]!)] as [string,string],
  teams,seed:gameSeed(c,m,n),bv:c.bv,cup:{fields:gameFields(c,m,g),every:cupRules.every,limit:c.limit},moveMs:c.moveSec*1000};
}
export type CupGameSetup=NonNullable<ReturnType<typeof cupGameSetup>>;
export function startCupGame(x:Pick<CupGameSetup,'players'|'teams'|'seed'|'bv'|'cup'>){
 return startDuel([{playerId:x.players[0],pets:x.teams[0]},{playerId:x.players[1],pets:x.teams[1]}],x.seed,x.bv,{cup:x.cup});
}
/** 一方没有能上场的灵宠：另一方直接赢。两边都没有：先手方算赢。 */
function emptySide(x:Pick<CupGameSetup,'teams'>){return x.teams[0].length&&x.teams[1].length?undefined:(x.teams[0].length?0:1) as 0|1}
/** 两人都没来开房间：按双方阵容自动打完（两边都按自动出招）。 */
export function autoCupGame(x:CupGameSetup):DuelState|0|1{
 const empty=emptySide(x);if(empty!==undefined)return empty;
 const st=startCupGame(x),pick=seededRandom(hash(x.seed,11));
 for(let n=0;n<4000&&!st.end;n++){
  const i=duelWaitingFor(st);if(i===undefined)break;
  const side=st.sides[i];
  if(st.replace===i){applyDuelMove(st,i,{type:'switch',to:side.pets.findIndex(p=>p.hp>0)});continue}
  applyDuelMove(st,i,{type:'skill',skill:choose(side.pets[side.active],st.sides[1-i].pets[st.sides[1-i].active],pick,st.bv).id});
 }
 return st;
}
const share=(st:DuelState,i:0|1)=>{const ps=st.sides[i].pets,max=ps.reduce((n,p)=>n+p.f.max,0);return max?Math.round(1000*ps.reduce((n,p)=>n+Math.max(0,p.hp),0)/max):0};
/** 一局的结果记下来；先赢 3 局的晋级，否则 2 分钟后下一局。已经有结果的（房间和自动结算撞上）不再改。 */
export function cupGameResult(c:PetCup,matchId:string,n:number,st:DuelState|0|1,now:number,auto=false){
 const m=c.matches?.find(x=>x.id===matchId),g=m?.games.find(x=>x.n===n);
 if(!m||!g||g.result||m.winner!==undefined)return false;
 if(typeof st==='number')g.result={winner:st,reason:'forfeit',at:now,rounds:0,hp:[st===0?1000:0,st===1?1000:0],fields:[]};
 else{
  if(!st.end)return false;
  const reason=auto?'auto':st.end.reason==='limit'?'limit':st.end.reason==='left'?'left':st.end.reason==='forfeit'?'forfeit':'ko';
  const shown=[st.cup?.fields[0]??'plain',...st.steps.filter(x=>x.shift).map(x=>x.shift!)] as FieldId[];
  g.result={winner:st.end.winner as 0|1,reason,at:now,rounds:Math.min(st.sides[0].moves,st.sides[1].moves),hp:[share(st,0),share(st,1)],fields:shown};
 }
 const w=wins(m);
 if(w[0]>=cupRules.wins||w[1]>=cupRules.wins)decide(c,m,w[0]>=cupRules.wins?0:1,'play',now);
 else m.games.push({n:g.n+1,start:now+cupRules.breakMs,bans:[null,null],orders:[null,null]});
 return true;
}
function ready(s:State,a:Account,matchId:string,now:number){
 const p=member(s,a,'参加灵宠大赛'),c=cupOf(s);if(!cupLive(c))fail('现在没有进行中的灵宠大赛');
 const {m,side}=matchOf(c,matchId,p.id);
 if(!m.sides[0]||!m.sides[1])fail('对手还没定');
 const slot=slotOf(c,m.round);
 if(now<slot.start)fail('这一轮的时段还没到');
 if(now>=slot.end&&!m.games.length)fail('这一轮的时段已经过了');
 if(m.games.length)return;
 m.ready[side]??=now;
 if(m.ready[0]!==null&&m.ready[1]!==null)m.games.push({n:1,start:now,bans:[null,null],orders:[null,null]});
}
function ban(s:State,a:Account,matchId:string,n:number,field:string|null,now:number){
 const p=member(s,a,'禁场地'),c=cupOf(s);if(!cupLive(c))fail('现在没有进行中的灵宠大赛');
 const {m,side}=matchOf(c,matchId,p.id),g=m.games.find(x=>x.n===n);
 if(!g||gameStage(g,now)!=='ban')fail('现在不是禁场地的时候');
 if(g.bans[side])fail('这一局已经禁过了');
 if(field!==null&&!isFieldId(field))fail('没有这块场地');
 g.bans[side]={field:field as FieldId|null,at:now};
}
function order(s:State,a:Account,matchId:string,n:number,ids:string[],now:number){
 const p=member(s,a,'排上阵顺序'),c=cupOf(s);if(!cupLive(c))fail('现在没有进行中的灵宠大赛');
 const {m,side}=matchOf(c,matchId,p.id),g=m.games.find(x=>x.n===n);
 if(!g||gameStage(g,now)!=='order')fail('现在不是排阵的时候');
 const lineup=c.lineups[p.id]?.pets??[];
 if(ids.length!==lineup.length||!ids.every(x=>lineup.includes(x)))fail('上阵顺序要包含这一轮登记的全部灵宠');
 g.orders[side]={pets:ids,at:now};
}
function lineup(s:State,a:Account,ids:string[],now:number){
 const p=member(s,a,'换宠'),c=cupOf(s);if(!cupLive(c)||!c.matches)fail('现在不是换宠的时候');
 if(!c.qualifiers?.includes(p.id))fail('你没有进淘汰赛');
 const m=c.matches.find(x=>x.winner===undefined&&x.sides.includes(p.id));
 if(!m)fail('你已经没有比赛了');
 if(m.games.length||m.ready.some(x=>x!==null))fail('这一轮已经开打，打完才能换宠');
 ownPets(s,p.id,ids,now);
 c.lineups[p.id]={pets:ids,at:now};
}

/** 时间推进（每次灵宠操作前、每次维护时）：开秘境、秘境崩塌、秘境关闭排名建对阵、时段到了还没来的判负、没人开房间的局自动打完。 */
export function advancePetCup(s:State,now:number){
 const c=cupOf(s);if(!c)return false;
 // 决赛的结果可能是房间写进来的：下一次推进时补上称号
 if(c.doneAt&&!s.settings.petCupHall?.some(h=>h.cupId===c.id)){honor(s,c);return true}
 if(!cupLive(c))return false;
 let changed=false;
 if(!c.realm&&now>=c.realmStart){
  const ids=c.entries.map(e=>e.playerId);
  if(ids.length<2){c.stoppedAt=c.realmStart;c.note='报名不到 2 人，这一届没有开成';return true}
  c.realm=openRealm(ids,c.realmStart,c.realmEnd,realmCtx(s,c,now),seededRandom(hash(c.seed,3)));changed=true;
 }
 if(c.realm&&!c.matches){
  const before=JSON.stringify([c.realm.collapsed,c.realm.log.length]);
  advanceRealm(c.realm,now,realmCtx(s,c,now));
  if(JSON.stringify([c.realm.collapsed,c.realm.log.length])!==before)changed=true;
  if(now>=c.realmEnd){
   const order=(x:string)=>c.entries.findIndex(e=>e.playerId===x);
   buildBracket(c,realmStanding(c.realm,order).slice(0,cupRules.qualify),c.realmEnd);changed=true;
  }
 }
 if(c.matches&&!c.doneAt)for(let guard=0;guard<64;guard++){
  let moved=false;
  for(const m of c.matches){
   if(m.winner!==undefined||!m.sides[0]||!m.sides[1])continue;
   const slot=slotOf(c,m.round);
   if(!m.games.length&&now>=slot.end){
    const [r0,r1]=m.ready;
    decide(c,m,r0!==null&&r1===null?0:r1!==null&&r0===null?1:c.qualifiers!.indexOf(m.sides[0]!)<=c.qualifiers!.indexOf(m.sides[1]!)?0:1,r0!==null||r1!==null?'absent':'seed',slot.end);
    moved=true;continue;
   }
   const g=m.games[m.games.length-1];
   if(g&&!g.result&&gameStage(g,now)==='fight'&&now>=gameTimes(g).orderEnd+cupRules.autoAfterMs){
    const setup=cupGameSetup(s,c,m.id,g.n,now)!;
    cupGameResult(c,m.id,g.n,autoCupGame(setup),gameTimes(g).orderEnd+cupRules.autoAfterMs,true);moved=true;
   }
  }
  if(!moved)break;changed=true;
 }
 if(c.doneAt&&!s.settings.petCupHall?.some(h=>h.cupId===c.id)){honor(s,c);changed=true}
 return changed;
}
function honor(s:State,c:PetCup){
 const final=c.matches?.find(m=>!c.matches!.some(x=>x.round>m.round));
 const second=final&&final.winner!==undefined?final.sides[1-final.winner]??undefined:undefined;
 const semis=c.matches?.filter(m=>m.round===(final?.round??0)-1)??[];
 const top4=semis.map(m=>m.winner!==undefined?m.sides[1-m.winner]:null).filter((x):x is string=>!!x);
 const survivors=c.realm?Object.entries(c.realm.players).filter(([,p])=>alive(p)).map(([x])=>x):[];
 const hall=s.settings.petCupHall??=[];
 hall.unshift({cupId:c.id,n:c.n,name:c.name,at:c.doneAt!,...(c.champion?{champion:c.champion}:{}),...(second?{second}:{}),top4,survivors});
 hall.splice(cupRules.hallKept);
}
/** 大赛到点就变的时刻（lib/club-read-cache.ts 用来让页面按时刷新）：各阶段开始结束、秘境崩塌、每轮时段、每局禁场排阵截止。 */
export function cupClockAt(c:PetCup|undefined,now:number):number[]{
 if(!cupLive(c))return [];
 const at=[c.signupEnd,c.realmStart,c.realmEnd,c.knockoutStart];
 if(c.realm)for(let r=0;r<3;r++)at.push(collapseTime(c.realm,r)-realmRules.warnMs,collapseTime(c.realm,r));
 for(const m of c.matches??[]){
  if(m.winner!==undefined)continue;
  const slot=slotOf(c,m.round);at.push(slot.start,slot.end);
  const g=m.games[m.games.length-1];
  if(g&&!g.result){const t=gameTimes(g);at.push(g.start,t.banEnd,t.orderEnd,t.orderEnd+cupRules.autoAfterMs)}
 }
 return at.filter(t=>t>now);
}
/** 一位球友身上的大赛称号（最近一届在前）：灵宠王、亚军、四强、秘境生还。 */
export function cupTitles(s:Pick<State,'settings'>,playerId:string){
 return (s.settings.petCupHall??[]).flatMap(h=>{
  const t=h.champion===playerId?'灵宠王':h.second===playerId?'灵宠大赛亚军':h.top4.includes(playerId)?'灵宠大赛四强':h.survivors.includes(playerId)?'秘境生还':null;
  return t?[{title:t,n:h.n,name:h.name}]:[];
 });
}

export function applyPetCup(s:State,a:Account,action:string,input:unknown,now:number,random:()=>number=Math.random){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 advancePetCup(s,now);
 switch(parsed.action){
  case 'petCupStart':cupStart(s,a,parsed.payload,now);break;
  case 'petCupEdit':cupEdit(s,a,parsed.payload,now);break;
  case 'petCupStop':cupStop(s,a,parsed.payload.reason,now);break;
  case 'petCupJoin':join(s,a,parsed.payload.pets,now);break;
  case 'petCupLeave':leave(s,a,now);break;
  case 'petCupRealm':{
   const p=member(s,a,'闯秘境'),c=cupOf(s);
   if(!cupLive(c)||!c.realm||c.matches)fail('秘境现在没有开放');
   realmAct(c.realm,p.id,parsed.payload.action,now,realmCtx(s,c,now),random);break;
  }
  case 'petCupRealmOrder':realmOrder(s,a,parsed.payload.pets,now);break;
  case 'petCupLineup':lineup(s,a,parsed.payload.pets,now);break;
  case 'petCupReady':ready(s,a,parsed.payload.matchId,now);break;
  case 'petCupBan':ban(s,a,parsed.payload.matchId,parsed.payload.n,parsed.payload.field,now);break;
  case 'petCupOrder':order(s,a,parsed.payload.matchId,parsed.payload.n,parsed.payload.pets,now);break;
 }
 return true;
}

/** 页面看到的大赛。排阵在开打前只给自己看；禁场在两人都禁完（或时间到）以后公开；种子从不给。 */
export function petCupView(s:State,a:Account,now:number){
 const c=cupOf(s);
 const hall=(s.settings.petCupHall??[]).slice(0,5).map(h=>({n:h.n,name:h.name,at:h.at,champion:h.champion?nameOf(s,h.champion):null,second:h.second?nameOf(s,h.second):null}));
 if(!c||(c.stoppedAt&&now-c.stoppedAt>7*24*H)||(c.doneAt&&now-c.doneAt>7*24*H))return {cup:null,hall,titles:a.playerId?cupTitles(s,a.playerId):[]};
 const me=a.playerId,phase=cupPhase(c,now),name=(x:string|null)=>x?nameOf(s,x):null;
 const entry=me?c.entries.find(e=>e.playerId===me):undefined;
 const mine=new Map((me?s.players.find(p=>p.id===me)?.pets?.items??[]:[]).map(p=>[p.id,p]));
 const petCard=(x:string)=>{const p=mine.get(x);return p?{id:x,kind:p.kind,name:p.name??petInfo(p.kind)?.name??'',level:petLevelOf(p),stage:fightStage(p)??null,ok:cupPetOk(p,now)}:{id:x,kind:'',name:'（已不在）',level:0,stage:null,ok:false}};
 const realm=c.realm?realmView(c.realm,me&&c.realm.players[me]?me:undefined,now):null;
 const rounds=roundCount(c),names=roundNames(rounds);
 const matches=(c.matches??[]).map(m=>{
  const side=me?m.sides.indexOf(me):-1,w=wins(m);
  return {id:m.id,round:m.round,roundName:names[m.round]??'',index:m.index,sides:m.sides.map(x=>x?{id:x,name:nameOf(s,x),seed:c.qualifiers!.indexOf(x)+1}:null),
   ready:m.ready.map(x=>x!==null),wins:w,winner:m.winner??null,how:m.how??null,slot:slotOf(c,m.round),mine:side>=0?side:null,
   games:m.games.map(g=>{
    const stage=gameStage(g,now),t=gameTimes(g),open=stage!=='ban';
    return {n:g.n,start:g.start,stage,banEnd:t.banEnd,orderEnd:t.orderEnd,
     bans:g.bans.map((b,i)=>open||i===side?b?.field??null:null),banned:g.bans.map(Boolean),
     field:open?gameFields(c,m,g)[0]:null,ordered:g.orders.map(Boolean),
     myOrder:side>=0?g.orders[side]?.pets??null:null,
     orders:stage==='fight'||stage==='done'?[0,1].map(i=>gameOrder(c,m,g,i as 0|1)):null,
     result:g.result??null};
   })};
 });
 const myMatch=me?currentMatch(c,me):undefined;
 return {cup:{id:c.id,n:c.n,name:c.name,phase,at:c.at,bv:c.bv,signupEnd:c.signupEnd,realmStart:c.realmStart,realmEnd:c.realmEnd,knockoutStart:c.knockoutStart,
  roundGapHours:c.roundGapHours,slotHours:c.slotHours,limit:c.limit,moveSec:c.moveSec,every:cupRules.every,rules:cupRules,note:c.note??null,
  entries:c.entries.length,joined:!!entry,myPets:entry?entry.pets.map(petCard):[],
  entrants:c.entries.map(e=>({id:e.playerId,name:nameOf(s,e.playerId),pets:e.pets.length})),
  realm,map:realmMap,names:realm?Object.fromEntries(Object.keys(c.realm!.players).map(x=>[x,nameOf(s,x)])):{},
  qualifiers:(c.qualifiers??[]).map(x=>({id:x,name:nameOf(s,x)})),rounds,roundNames:names,matches,
  /** 自己所有已破壳的灵宠：报名和换宠时从这里挑 */choices:[...mine.values()].filter(p=>fightStage(p)).map(p=>petCard(p.id)),
  myMatch:myMatch?.id??null,myLineup:me&&c.lineups[me]?c.lineups[me].pets.map(petCard):null,
  champion:name(c.champion??null),doneAt:c.doneAt??null,stoppedAt:c.stoppedAt??null},
  hall,titles:me?cupTitles(s,me):[]};
}
