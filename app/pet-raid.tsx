'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {sortieShare} from '../lib/domain/pet-battle-rules';
import {raidFight,raidEnrage,rageOf,raidRulesVersion,type RaidStep} from '../lib/domain/pet-raid-rules';
import {madridDateTime} from '../lib/time-planning';
import {epoch} from './form-fields';
import {PetMark} from './pet-mark';
import './pet-raid.css';

/** 首领战 (docs/PET_RAID.md) on the 斗法 tab: the boss on now and its 气血, picking the pets that go (all of them at
 * once if one likes), the damage board, and the go just made played in the boss view (public/lingchong/raid.html). The
 * server decides everything (lib/domain/pet-raid.ts); the replay fights the go again from its seed. */
type PetsView=ClubData['treasureShop']['pets'];
type BattleView=PetsView['battle'];
type RaidView=NonNullable<BattleView['raid']>;
type Raid=NonNullable<RaidView['raid']>;
type Log=NonNullable<Raid['last']>;
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(Math.max(0,Math.round(n)));
const label=(kind:string)=>petInfo(kind)?.label??petInfo(kind)?.name??'灵宠';
const nameOf=(kind:string)=>petInfo(kind)?.name??'灵宠';
function left(ms:number){if(ms<=0)return '已结束';const h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);return h?`${h} 小时 ${m} 分`:`${m} 分钟`}

export function RaidBlock({data,battle,open,busy}:{data:ClubData;battle:BattleView;open:CardContext['open'];run:Run;busy:boolean}){
 const view=battle.raid as RaidView|undefined;
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t)},[]);
 // the go this member just made plays by itself once it arrives
 const last=view?.raid?.last??null,[seen]=useState(()=>last?.id??null),[closed,setClosed]=useState<string[]>([]),[picked,setPicked]=useState<Log|null>(null);
 const replay=picked??(last&&last.id!==seen&&!closed.includes(last.id)?last:null);
 const setReplay=(x:Log|null)=>{if(!x&&replay)setClosed(c=>[...c,replay.id]);setPicked(x)};
 if(!view)return null;
 const r=view.raid,owner=battle.owner;
 if(!r)return view.canStart?<section className="raid raid-off"><b>首领战</b><p className="pet-note">还没有开启。</p><OwnerStart open={open} busy={busy} defaults={view.defaults}/></section>:null;
 const boss=r.bosses[r.stage],on=r.on;
 const box=replay&&<RaidReplay key={replay.id} log={replay} raid={r} onClose={()=>setReplay(null)}/>;
 return <section className={'raid'+(on?'':' raid-over')} aria-label="首领战">
  <div className="raid-head"><b>首领战 · 昆仑</b><span>{r.wonAt?'白泽已被打倒':r.stoppedAt?'宗主已结束':on?`还剩 ${left(r.endAt-now)}`:'时间到了，没有打倒白泽'}</span></div>
  <ol className="raid-stages">{r.bosses.map((b,i)=><li key={i} className={b.down?'down':i===r.stage&&on?'now':''}>
   <PetMark kind={b.kind} stage="ascend" size="ring"/><div><b>{b.name}</b><small>{b.role}{b.guard>1?` · 防御 ×${b.guard}`:''}{b.aoe?' · 群攻':''}</small>
    <div className="raid-hp"><i style={{width:Math.max(0,Math.min(100,b.hp/b.max*100))+'%'}}/></div><small>{b.down?`已被打倒${b.downByName?`（最后一击：${b.downByName}）`:''}`:`${count(b.hp)} / ${count(b.max)}`}</small></div></li>)}</ol>
  {on&&<Attack data={data} battle={battle} raid={r} open={open} busy={busy}/>}
  {r.prizes&&<Prizes raid={r} me={r.myPrize}/>}
  <Board raid={r}/>
  {r.feed.length>0&&<><h3>战况</h3><ul className="raid-feed">{r.feed.slice(0,6).map((x,i)=><li key={i}><b>{x.name}</b> 带 {x.pets} 只灵宠打掉{r.bosses[x.stage]?.name??''} {count(x.damage)}{x.down?'，把它打倒了！':''}</li>)}</ul></>}
  {last&&<div className="pet-actions"><button type="button" className="ghost" onClick={()=>setReplay(last)}>回放我上一次出手</button></div>}
  <RaidRules raid={r}/>
  {owner&&on&&<OwnerTools raid={r} boss={boss} open={open} busy={busy}/>}
  {owner&&!on&&view.canStart&&<OwnerStart open={open} busy={busy} defaults={view.defaults}/>}
  {box}
 </section>;
}

/** Pick the pets that go: every pet fit to fight is ticked to begin with. */
function Attack({data,battle,raid:r,open,busy}:{data:ClubData;battle:BattleView;raid:Raid;open:CardContext['open'];busy:boolean}){
 const pets=data.treasureShop.pets.items.filter(p=>p.stage!=='egg'&&battle.pets[p.id]&&!battle.capture?.away[p.id]);
 const why=(id:string)=>{const v=battle.pets[id];return v.wounded?'重伤未愈':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:''};
 const fit=pets.filter(p=>!why(p.id)).map(p=>p.id);
 const [picked,setPicked]=useState<string[]>(fit);
 const chosen=picked.filter(id=>fit.includes(id)),balance=data.treasureShop.balance,boss=r.bosses[r.stage];
 const toggle=(id:string)=>setPicked(x=>x.includes(id)?x.filter(y=>y!==id):[...x,id]);
 if(!pets.length)return <p className="pet-note">还没有破壳的灵宠，孵出来就能参加首领战。</p>;
 const go=()=>open('首领战出手','petRaidHit',{petIds:chosen,expectedPrice:r.price},[],x=>({petIds:x.petIds,expectedPrice:x.expectedPrice}),
  `派 ${chosen.length} 只灵宠一起打${boss.name}${r.price?`，花 ${r.price} 羽币`:''}。它们用自己现在的气血上阵，打到全队倒下或${boss.name}倒下为止；打完剩多少气血就是多少，倒下的会重伤，要慢慢恢复或服丹药。${boss.aoe?`${boss.name}每 ${boss.aoe} 招放一次群攻，打到全队。`:''}从第 ${raidEnrage.from} 回合起它越打越狠。囊中现有 ${count(balance)} 羽币。`);
 return <div className="raid-attack">
  <ul className="raid-team">{pets.map(p=>{const v=battle.pets[p.id],no=why(p.id);return <li key={p.id} className={no?'off':''}>
   <label><input type="checkbox" checked={!no&&picked.includes(p.id)} disabled={!!no} onChange={()=>toggle(p.id)}/><PetMark kind={p.kind} stage={p.stage} size="ring"/>
    <span><b>{p.name||label(p.kind)}</b><small>{petStageNames[p.stage]} Lv.{p.level} · 气血 {v.hp}/{v.max}{no?` · ${no}`:''}</small></span></label></li>})}</ul>
  <div className="pet-actions">
   {fit.length>1&&<button type="button" className="ghost" onClick={()=>setPicked(chosen.length===fit.length?[]:fit)}>{chosen.length===fit.length?'全不选':'全选'}</button>}
   <button type="button" className="primary" disabled={busy||!chosen.length||balance<r.price} onClick={go}>{!chosen.length?(fit.length?'先选灵宠':'灵宠都要先恢复'):balance<r.price?'羽币不够':`出手 · ${chosen.length} 只${r.price?` · ${r.price} 羽币`:''}`}</button>
  </div>
 </div>;
}

function Board({raid:r}:{raid:Raid}){
 if(!r.board.length)return <p className="pet-note">还没有人出手，第一个打出伤害的就是榜首。</p>;
 const inTop=r.me&&r.me.rank<=r.board.length;
 return <><h3>伤害排行 <small>{r.players} 人上榜 · 一共出手 {r.hits} 次</small></h3>
  <ol className="raid-board">{r.board.map(x=><li key={x.playerId} className={r.me?.playerId===x.playerId?'me':''}><span>{x.rank}</span><b>{x.name}</b><em>{count(x.damage)}</em></li>)}
   {r.me&&!inTop&&<li className="me"><span>{r.me.rank}</span><b>我</b><em>{count(r.me.damage)}</em></li>}</ol></>;
}
function Prizes({raid:r,me}:{raid:Raid;me:Raid['myPrize']}){
 return <div className="raid-prizes"><b>白泽被打倒了！奖励已经发出：</b>
  {me&&<p className="raid-mine">你第 {me.rank} 名：{me.egg?`${nameOf(me.egg.kind)}灵蛋（已放进储物戒）、`:''}{me.coins} 羽币。</p>}
  <ul>{(r.prizes??[]).slice(0,10).map(x=><li key={x.playerId}>第 {x.rank} 名 {x.name}：{x.egg?`${nameOf(x.egg.kind)}灵蛋 + `:''}{x.coins} 羽币</li>)}</ul></div>;
}
function RaidRules({raid:r}:{raid:Raid}){
 const [open,setOpen]=useState(false);
 return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>首领战规则</b><small>出手、结算和奖励</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body"><p className="pet-note">三大护法依次出场，都打倒以后白泽现身。首领的气血全宗门共享，谁打掉的就算谁的伤害。每次出手 {r.price} 羽币，不限次数；可以只派一只，也可以全部一起上。灵宠用自己的气血，打完不会自动回满，倒下的会重伤。不限回合，从第 {raidEnrage.from} 回合起首领每回合攻击多 {Math.round(raidEnrage.per*100)}%（狂暴）。</p>
   <p className="pet-note">只有打倒白泽才发奖，按整场累计伤害排名（同样多的，先打到的在前）：第 1 名白泽灵蛋 + 200 羽币；第 2–6 名随机一颗护法灵蛋，另有 150、120、100、80、70 羽币；第 7–10 名 60、50、40、30 羽币；第 11 名起每人 20 羽币。时间到了白泽没倒，就没有奖励。首领战得到的灵蛋可以孵化、喂养，不能卖。</p></div>}</div>;
}

function OwnerStart({open,busy,defaults}:{open:CardContext['open'];busy:boolean;defaults:RaidView['defaults']}){
 return <div className="pet-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>open('开启首领战','petRaidStart',{endAt:madridDateTime(Date.now()).slice(0,10)+'T23:59',price:defaults.price,guardianHp:defaults.guardianHp,bossHp:defaults.bossHp},
  [{key:'endAt',label:'结束时间',type:'datetime-local'},{key:'price',label:'每次出手的羽币',type:'number'},{key:'guardianHp',label:'每位护法的气血',type:'number'},{key:'bossHp',label:'白泽的气血',type:'number'}],
  x=>({endAt:epoch(String(x.endAt)),price:Number(x.price),guardianHp:Number(x.guardianHp),bossHp:Number(x.bossHp)}),
  '三大护法依次出场，再是白泽（防御 ×5、会群攻）。打倒白泽的那一下按伤害排名发奖；时间到了没打倒就不发奖。开启后所有球友都能看到。')}>宗主：开启首领战</button></div>;
}
function OwnerTools({raid:r,boss,open,busy}:{raid:Raid;boss:Raid['bosses'][number];open:CardContext['open'];busy:boolean}){
 return <div className="pet-actions">
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('调整首领战','petRaidEdit',{endAt:madridDateTime(r.endAt).slice(0,16),price:r.price,hp:boss.hp},
   [{key:'endAt',label:'结束时间',type:'datetime-local'},{key:'price',label:'每次出手的羽币',type:'number'},{key:'hp',label:`${boss.name}剩下的气血（上限 ${count(boss.max)}）`,type:'number'}],
   x=>({endAt:epoch(String(x.endAt)),price:Number(x.price),hp:Number(x.hp)}),'改了马上生效。')}>宗主：调整首领战</button>
  <button type="button" className="ghost" disabled={busy} onClick={()=>open('结束首领战','petRaidStop',{},[],()=>({}),'现在就结束，不发奖。已经花掉的羽币不退。')}>宗主：结束（不发奖）</button>
 </div>;
}

/** One go, played in the boss view: the steps come from raidFight run again here. */
export function RaidReplay({log,raid:r,onClose}:{log:Log;raid:Raid;onClose:()=>void}){
 const result=useMemo(()=>log.v===raidRulesVersion?raidFight(log.team,log.boss,log.seed,log.bv):null,[log]);
 const steps:RaidStep[]=useMemo(()=>result?.steps??[],[result]);
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[at,setAt]=useState(-1),[fast,setFast]=useState(false);
 const post=useCallback((m:unknown)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 const stages=r.bosses.map((b,i)=>({name:b.name.slice(-2),done:i<log.stage,now:i===log.stage}));
 useEffect(()=>{const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
  if(e.data.type==='raid:ready')setReady(true);else if(e.data.type==='raid:nowebgl'||e.data.type==='raid:error'){setFlat(true);setReady(true)}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen)},[]);
 useEffect(()=>{if(!ready)return;
  post({type:'raid:init',boss:{name:log.boss.name,max:log.boss.max,hp:log.boss.hp,guard:r.bosses[log.stage]?.guard??1,role:r.bosses[log.stage]?.role??'首领'},
   team:log.team.map(f=>({name:f.name||label(f.kind),max:f.max,hp:f.hp})),stages,note:`出手伤害 ${count(log.damage)}`});
  const t=setTimeout(()=>setAt(0),500);return()=>clearTimeout(t)},[ready]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(at<0||!result)return;
  if(at>=steps.length){post({type:'raid:end',won:result.won});return}
  const s=steps[at];post({type:'raid:step',step:s});post({type:'raid:rage',rage:Math.round(rageOf(s.round)*100)});
  const wait=(s.kind==='aoe'?950:s.by===1?560:420)/(fast?4:1);
  const t=setTimeout(()=>setAt(x=>x+1),wait);return()=>clearTimeout(t);
 },[at,result,steps,post,fast]);
 const done=!result||at>=steps.length,shown=at>=0&&at<steps.length?steps[at]:null;
 const skip=()=>{if(!result)return;setAt(steps.length);post({type:'raid:step',step:{...steps[steps.length-1],kind:'skip',note:'跳过',hits:undefined,heal:undefined,targets:undefined}})};
 const src=`/lingchong/raid.html?boss=${log.boss.kind}&team=${log.team.map(f=>`${f.kind}:${f.stage}`).join(',')}`;
 return <div className="pb-replay" role="dialog" aria-modal="true" aria-label="首领战回放">
  <div className="pb-replay-box raid-replay">
   <div className="raid-arena">{!flat&&<iframe ref={frame} src={src} title="首领战回放"/>}{flat&&<p className="pet-note">这台设备显示不了 3D，下面照样逐步显示战况。</p>}</div>
   <p className="pb-caption" aria-live="polite">{!result?'这次出手用的是刚更新的规则，刷新页面就能看回放。':done?(log.won?`打倒了${log.boss.name}！这次一共打掉 ${count(log.damage)}。`:`全队倒下了，这次一共打掉${log.boss.name} ${count(log.damage)} 气血。`):shown?raidCaption(shown,log):'准备开打…'}</p>
   <div className="pet-actions">{!done&&<button type="button" className="ghost" onClick={()=>setFast(x=>!x)}>{fast?'正常速度':'快进 ×4'}</button>}
    {!done&&<button type="button" className="ghost" onClick={skip}>跳过</button>}
    <button type="button" className="primary" onClick={onClose}>{done?'关闭':'离开'}</button></div>
  </div>
 </div>;
}
function raidCaption(s:RaidStep,log:Log){
 const pet=(k:number)=>log.team[k]?.name||label(log.team[k]?.kind??''),boss=log.boss.name,rage=rageOf(s.round)?`（狂暴 +${Math.round(rageOf(s.round)*100)}%）`:'';
 const dealt=(s.hits??[]).map(h=>h.miss?'被躲开':h.immune?'没有伤到':`${h.damage}${h.crit?'（会心）':''}`).join('、');
 if(s.kind==='burn')return `第 ${s.round} 回合：${s.by===0?pet(s.pet):boss}${s.name==='中毒'?'中毒':'被灼烧'}，掉了 ${s.burn} 点气血。`;
 if(s.kind==='skip')return `第 ${s.round} 回合：${s.by===0?pet(s.pet):boss}${s.note??'动弹不得'}。`;
 if(s.kind==='aoe')return `第 ${s.round} 回合：${boss}放出「${s.name}」，打到全队${rage}${s.down?.length?`，${s.down.map(pet).join('、')}倒下了`:''}。`;
 if(s.by===1)return `第 ${s.round} 回合：${boss}对${pet(s.targets?.[0]??0)}使出「${s.name}」${dealt?`：${dealt}`:''}${rage}${s.down?.length?`，${pet(s.down[0])}倒下了`:''}。`;
 return `第 ${s.round} 回合：${pet(s.pet)}使出「${s.name}」${dealt?`：${dealt}`:''}${s.heal?`，回复 ${s.heal}`:''}${s.bossDown?`，${boss}倒下了！`:''}。`;
}
