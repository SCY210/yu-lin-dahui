'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {battleRecovery,battleRulesVersion,battleSpirit,elementFactor,elementOf,fight,skillsAt,sortieShare,stageRank,type BattleStep,type FightStage} from '../lib/domain/pet-battle-rules';
import {PetMark} from './pet-mark';
import './pet-battle.css';

/** 灵宠斗法 (docs/PET_BATTLE.md) on the 灵宠园 page: each pet's 气血 and moves, sending one out, the battles and their
 * 3D replay (public/lingchong/arena.html). The server decides everything (lib/domain/pet-battle.ts); the replay fights
 * the battle again here from its seed with the same rules, so it shows exactly what happened. */
type PetsView=ClubData['treasureShop']['pets'];
type BattleView=PetsView['battle'];
type Pet=PetsView['items'][number];
type Log=BattleView['battles'][number];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(n);
const pct=(hp:number,max:number)=>max?Math.max(0,Math.min(100,Math.round(hp/max*100))):0;
function waitText(ms:number){const h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);return h?`${h} 小时${m?` ${m} 分`:''}`:`${m} 分钟`}
const relation=(a:string,b:string)=>{const f=elementFactor(a as never,b as never);return f>1?'克制对方':f<1?'被对方克制':'五行无克'};

export function HpBar({hp,max,small}:{hp:number;max:number;small?:boolean}){
 const p=pct(hp,max);
 return <div className={'pb-hp'+(small?' small':'')} role="meter" aria-label="气血" aria-valuemin={0} aria-valuemax={max} aria-valuenow={hp}><i className={p<=25?'low':p<=50?'mid':''} style={{width:p+'%'}}/></div>;
}

/** Under a hatched pet: its 气血, marks, record, moves and the two pills. */
export function PetVitals({pet,battle,balance,open,busy}:{pet:Pet;battle:BattleView|undefined;balance:number;open:CardContext['open'];busy:boolean}){
 // data saved on the device before 斗法 existed has no battle part yet
 const v=battle?.pets[pet.id];if(!battle||!v||pet.stage==='egg')return null;
 const stage=pet.stage as FightStage,skills=skillsAt(pet.kind as never,stage),all=skillsAt(pet.kind as never,'ascend');
 const heal=battle.potions.heal,revive=battle.potions.revive,full=v.hp>=v.max;
 const take=(kind:'heal'|'revive')=>{const p=battle.potions[kind];open(`服用${p.name}`,'petPotion',{petId:pet.id,kind,expectedPrice:p.price},[],x=>({petId:x.petId,kind:x.kind,expectedPrice:x.expectedPrice}),
  kind==='heal'?`花 ${p.price} 羽币，让它马上回复 ${Math.round(battleRecovery.heal*100)}% 气血。囊中现有 ${count(balance)} 羽币。`:`花 ${p.price} 羽币，让它马上回满气血${v.wounded?'并解除重伤，下一场活动照常陪你':''}。每周只能服 1 颗。囊中现有 ${count(balance)} 羽币。`)};
 return <section className="pb-vitals" aria-label="气血与技能">
  <div className="pb-vitals-head"><b>气血 {v.hp}/{v.max}</b>
   {v.wounded&&<em className="hurt">重伤</em>}{v.spirit&&<em className="spirit">战意</em>}
   <span>{v.wins} 胜 {v.losses} 负</span></div>
  <HpBar hp={v.hp} max={v.max}/>
  <p className="pet-note">{v.wounded?'重伤中：下一场活动里它不算携带（没有陪伴羽币、天赋和道缘加成），那场打完就好。':full?'气血是满的。':`不用管也会慢慢恢复，再过约 ${waitText(v.full)} 回满；带着它打球每局也回 ${Math.round(battleRecovery.game*100)}%，喂灵果回 ${Math.round(battleRecovery.fruit*100)}%。`}
   {v.spirit?` 带着战意：下一场活动陪伴羽币 ×${battleSpirit.companion}、天赋羽币 ×${battleSpirit.talent}，每赢一局多 ${battleSpirit.seasonPoints} 季度积分。`:''}</p>
  <ul className="pb-skills">{all.map((s,i)=><li key={s.id} className={i<skills.length?'':'locked'}><b>{s.name}</b>{s.effect}{i>=skills.length?`（${i===2?'成年':'化形'}解锁）`:''}</li>)}</ul>
  <div className="pet-actions">
   <button type="button" className="secondary" disabled={busy||full||balance<heal.price} onClick={()=>take('heal')}>{heal.name} · {heal.price} 羽币</button>
   <button type="button" className="secondary" disabled={busy||(!v.wounded&&full)||balance<revive.price||battle.revivedThisWeek>=revive.perWeek} onClick={()=>take('revive')}>{battle.revivedThisWeek>=revive.perWeek?'还魂丹本周已服':`${revive.name} · ${revive.price} 羽币`}</button>
  </div>
 </section>;
}

/** The 斗法 section: who to send, whom to fight, and the latest battles. */
export function PetBattleSection({data,open,run,busy,viewId}:{data:ClubData;open:CardContext['open'];run:Run;busy:boolean;viewId?:string}){
 const battle=data.treasureShop.pets.battle as BattleView|undefined;
 return battle?<BattleSection data={data} battle={battle} open={open} run={run} busy={busy} viewId={viewId}/>:null;
}
function BattleSection({data,battle,open,run,busy,viewId}:{data:ClubData;battle:BattleView;open:CardContext['open'];run:Run;busy:boolean;viewId?:string}){
 const pets=data.treasureShop.pets,fighters=pets.items.filter(p=>p.stage!=='egg'&&battle.pets[p.id]);
 const [pick,setPick]=useState(''),[replayId,setReplayId]=useState<string|null>(null),[closed,setClosed]=useState<string|null>(null);
 const mine=fighters.find(p=>p.id===pick)??fighters.find(p=>p.id===viewId)??fighters.find(p=>p.carried)??fighters[0];
 // a battle this member just started plays by itself once its record arrives
 const [firstTop]=useState(()=>battle.battles[0]?.id),latest=battle.battles[0];
 const fresh=latest&&latest.id!==firstTop&&latest.side===0&&closed!==latest.id?latest:null;
 const replay=(replayId?battle.battles.find(b=>b.id===replayId):undefined)??fresh;
 const closeReplay=()=>{setReplayId(null);setClosed(latest?.id??null)};
 // battles fought against this member while away: seen once this section is open
 const seen=useRef(false);
 useEffect(()=>{if(battle.unseen&&!seen.current){seen.current=true;void run('petBattleSeen',{}).catch(()=>undefined)}},[battle.unseen,run]);
 if(!fighters.length)return <section className="pb-section" aria-label="斗法"><h3>斗法</h3><p className="pet-note">灵蛋破壳以后就能派它去和球友的灵宠斗法。</p></section>;
 const v=mine?battle.pets[mine.id]:undefined,stage=mine?.stage as FightStage|undefined;
 const left=Math.max(0,Math.min(battle.limits.perDay-battle.sortiesToday,battle.limits.perWeek-battle.sortiesWeek));
 const why=!mine||!v?'':battle.busy?'活动进行中不能斗法':battle.block??(v.wounded?'它重伤未愈':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:'');
 const challenge=(o:BattleView['opponents'][number])=>{if(!mine||!v)return;
  open('派灵宠出征','petBattle',{targetId:o.playerId,petId:mine.id},[],x=>({targetId:x.targetId,petId:x.petId}),
   `派「${mine.name||label(mine.kind)}」（${petStageNames[mine.stage]} Lv.${mine.level}，气血 ${v.hp}/${v.max}）去挑战 ${o.name} 的${label(o.kind)}（${petStageNames[o.stage]} Lv.${o.level}，气血 ${o.hp}/${o.max}）。${elementOf(mine.kind as never)}对${elementOf(o.kind as never)}，${relation(mine.kind,o.kind)}。打完不会回满血，被打空就重伤、缺席下一场活动；赢了得到战意。本周还能出征 ${battle.limits.perWeek-battle.sortiesWeek} 次。`)};
 return <section className="pb-section" aria-label="斗法">
  <h3>斗法 <small>今天还能出征 {left} 次 · 本周 {battle.sortiesWeek}/{battle.limits.perWeek}</small></h3>
  {fighters.length>1&&<label className="pet-desk-pick">出征的灵宠<select value={mine?.id??''} onChange={e=>setPick(e.target.value)}>{fighters.map(p=><option key={p.id} value={p.id}>{p.name||label(p.kind)} · {petStageNames[p.stage]} · 气血 {battle.pets[p.id].hp}/{battle.pets[p.id].max}</option>)}</select></label>}
  {why&&<p className="pet-note pb-why">{why}，现在不能出征。</p>}
  {battle.opponents.length?<ul className="pb-opponents">{battle.opponents.map(o=>{
   const smaller=!!stage&&stageRank[o.stage]<stageRank[stage],off=o.wounded?'重伤中':o.tired?'今天被挑战够了':o.busy?'活动中':smaller?'品阶低于你的':'';
   return <li key={o.playerId}><PetMark kind={o.kind} stage={o.stage} size="ring"/><div><b>{o.name}</b><small>{label(o.kind)} · {petStageNames[o.stage]} Lv.{o.level}{mine?` · ${relation(mine.kind,o.kind)}`:''}</small><HpBar hp={o.hp} max={o.max} small/></div>
    <button type="button" className="secondary" disabled={busy||!!why||!!off} onClick={()=>challenge(o)}>{off||'挑战'}</button></li>})}</ul>
   :<p className="pet-note">还没有别的球友携带破壳的灵宠。</p>}
  <p className="pet-note">规则：每天出征 {battle.limits.perDay} 次、每周 {battle.limits.perWeek} 次；只能挑战品阶不低于自己的灵宠；每只灵宠每天最多被挑战 {battle.limits.challengedPerDay} 次；活动进行中不能斗法。击倒对方多得 {battleSpirit.knockout} 羽币。</p>
  {battle.battles.length>0&&<><h3>斗法记录</h3><ul className="pb-logs">{battle.battles.map(b=><li key={b.id}><BattleLine b={b}/><button type="button" className="ghost" onClick={()=>setReplayId(b.id)}>回放</button></li>)}</ul></>}
  {replay&&<BattleReplay key={replay.id} log={replay} onClose={closeReplay}/>}
 </section>;
}

function BattleLine({b}:{b:Log}){
 const me=b.side,won=b.winner===me,when=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(b.at);
 const mine=me===0?b.attacker:b.defender,theirs=me===0?b.defender:b.attacker,who=me===0?b.defenderName:b.attackerName;
 return <div><b className={won?'win':'lose'}>{won?'胜':'负'}</b>{me===0?`你的${mine.name||label(mine.kind)}挑战${who}的${label(theirs.kind)}`:`${who}派${label(theirs.kind)}来挑战你的${mine.name||label(mine.kind)}`}
  {b.knockout?(won?' · 击倒对方':' · 被击倒'):''}{b.knockout&&won&&b.coins?` · +${b.coins} 羽币`:''}<small>{when}</small></div>;
}

/** The replay: the arena in an iframe, the two health bars and what each step did, one step at a time. */
function BattleReplay({log,onClose}:{log:Log;onClose:()=>void}){
 const result=useMemo(()=>log.v===battleRulesVersion?fight(log.attacker,log.defender,log.seed):null,[log]);
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[at,setAt]=useState(-1);
 const steps=useMemo(()=>result?.steps??[],[result]),done=!result||at>=steps.length;
 const names=[log.side===0?'你的'+(log.attacker.name||label(log.attacker.kind)):log.attackerName+'的'+label(log.attacker.kind),log.side===1?'你的'+(log.defender.name||label(log.defender.kind)):log.defenderName+'的'+label(log.defender.kind)];
 const post=useCallback((m:Record<string,unknown>)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 useEffect(()=>{
  const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
   if(e.data.type==='arena:ready')setReady(true);else if(e.data.type==='arena:nowebgl'||e.data.type==='arena:error'){setFlat(true);setReady(true)}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen);
 },[]);
 useEffect(()=>{if(ready&&at<0){const t=setTimeout(()=>setAt(0),500);return()=>clearTimeout(t)}},[ready,at]);
 useEffect(()=>{
  if(at<0||!result)return;
  if(at>=steps.length){post({type:'arena:end',winner:result.winner});return}
  const s=steps[at];
  post({type:'arena:step',by:s.by,hit:!!s.hits?.length&&!s.burn,miss:!!s.hits?.length&&s.hits.every(h=>h.miss),heal:!!s.heal,burn:!!s.burn,stunned:!!s.stunned,foiled:!!s.foiled,down:!!s.down,rise:!!s.rise,downSide:1-s.by});
  const t=setTimeout(()=>setAt(at+1),s.down||s.rise?1700:1250);return()=>clearTimeout(t);
 },[at,result,steps,post]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',key);return()=>removeEventListener('keydown',key)},[onClose]);
 const shown=at<0?null:steps[Math.min(at,steps.length-1)];
 const hp=done&&result?result.hp:shown?shown.hp:[log.attacker.hp,log.defender.hp];
 const won=log.winner===log.side;
 const src=`/lingchong/arena.html?a=${log.attacker.kind}&as=${log.attacker.stage}&b=${log.defender.kind}&bs=${log.defender.stage}`;
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="斗法回放">
  <div className="pb-replay-box">
   <div className="pb-replay-bars">{[log.attacker,log.defender].map((f,i)=><div key={i} className={i===1?'right':''}><b>{names[i]}</b><small>{petStageNames[f.stage]} Lv.{f.level} · {hp[i]}/{f.max}</small><HpBar hp={hp[i]} max={f.max}/></div>)}</div>
   <div className="pb-arena">{!flat&&<iframe ref={frame} src={src} title="斗法回放"/>}{flat&&<p className="pet-note">这台设备不支持 3D 显示，下面照样逐回合显示战况。</p>}</div>
   <p className="pb-caption" aria-live="polite">{!result?'这场斗法是旧规则打的，只能看结果。':done?(won?`赢了！${log.knockout?'把对方打到重伤。':'打满回合，剩余气血比对方多。'}`:`输了。${log.knockout?'被打到重伤，下一场活动它要歇着。':'打满回合，剩余气血比对方少。'}`):shown?caption(shown,names):'准备开打…'}</p>
   <div className="pet-actions">{!done&&<button type="button" className="ghost" onClick={()=>setAt(steps.length)}>跳过</button>}<button type="button" className="primary" onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
function caption(s:BattleStep,names:string[]){
 const who=names[s.by],foe=names[1-s.by];
 if(s.burn)return `${foe}被灼烧，掉了 ${s.burn} 点气血${s.down?'，倒下了':''}。`;
 if(s.stunned||s.foiled)return `第 ${s.round} 回合：${who}${s.note}。`;
 let text=`第 ${s.round} 回合：${who}使出「${s.name}」`;
 if(s.hits?.length)text+='，'+s.hits.map(h=>h.miss?'被躲开了':`造成 ${h.damage} 点伤害${h.crit?'（会心！）':''}${h.strong?'（克制）':''}`).join('，再');
 if(s.heal)text+=`，回复 ${s.heal} 点气血`;
 if(s.note&&!s.rise)text+=`（${s.note}）`;
 if(s.rise)text+=`。${foe}倒下了，又浴火重生！`;else if(s.down)text+=`。${foe}倒下了！`;
 return text+(text.endsWith('！')?'':'。');
}
