'use client';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {hideRaid} from '../lib/client/raid-hidden';
import {useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {battleElementAt} from '../lib/domain/pet-trial';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {petArts,petDefense,sortieShare,type ArtId} from '../lib/domain/pet-battle-rules';
import {hitNotice} from '../lib/client/pet-hit';
import {leadRanks,raidBossKit,raidEnrage,rageOf,raidProject,raidTeamLimit,raidRulesVersion,raidStepMs,timelineOf,type RaidGo,type RaidStep} from '../lib/domain/pet-raid-rules';
import {madridDateTime} from '../lib/time-planning';
import {epoch} from './form-fields';
import {PetMark} from './pet-mark';
import {AvatarImage} from './avatar';
import {RaidStory} from './raid-story';
import {coinsTyped,rewardAt,rewardOr,rewardRules} from './raid-reward';
import './pet-raid.css';

/** 首领战 (docs/PET_RAID.md) on the 斗法 tab: the boss on now and its 气血, picking the pets that go (up to raidTeamLimit at
 * once if one likes), the damage board, and one's own go played live in the boss view (public/lingchong/raid.html). The
 * server decides everything (lib/domain/pet-raid.ts); between refreshes this page works the shared 气血 out on the clock
 * the same way (raidProject), so a boss brought down by someone else stops this go on screen at that very moment. */
type PetsView=ClubData['treasureShop']['pets'];
type BattleView=PetsView['battle'];
type RaidView=NonNullable<BattleView['raid']>;
type Raid=NonNullable<RaidView['raid']>;
type Log=NonNullable<Raid['last']>;
type Live=Raid['live'][number];
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(Math.max(0,Math.round(n)));
const label=(kind:string)=>petInfo(kind)?.label??petInfo(kind)?.name??'灵宠';
const nameOf=(kind:string)=>petInfo(kind)?.name??'灵宠';
function left(ms:number){if(ms<=0)return '已结束';const h=Math.floor(ms/3600000),m=Math.ceil(ms%3600000/60000);return h?`${h} 小时 ${m} 分`:`${m} 分钟`}

/** The server's clock, from the time the raid data was made: ticks every second while goes are being fought. */
function useServerClock(asOf:number,live:boolean){
 const skew=useRef(0),[now,setNow]=useState(asOf);
 useEffect(()=>{skew.current=asOf-Date.now()},[asOf]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()+skew.current),live?250:30000);return()=>clearInterval(t)},[live]);
 return Math.max(now,asOf);
}
/** The raid as it stands at `t`: the boss on now and its 气血, from the data and the goes still being fought. */
function projected(r:Raid,t:number){
 const b=r.bosses[r.stage],p=raidProject(b.hp,b.max,r.live as RaidGo[],t,escortsAt(r));
 return {hp:p.hp,fell:p.fell,done:p.done,escorts:p.escorts};
}
/** 白泽这一关的三护法，全宗共享的气血（只在白泽这一关算） */
function escortsAt(r:Raid){return r.bosses[r.stage]?.role==='首领'?r.escorts:undefined}
/** 「护法：小霜 8,200 · 团团 已倒下」 */
function escortLine(r:Raid,hp:readonly number[]|undefined){
 return '护法：'+r.escorts.map((e,k)=>{const h=hp?.[k]??e.hp;return `${e.name} ${h<=0?'已倒下':`${count(h)} / ${count(e.max)}`}`}).join(' · ');
}

/** Whichever is newer: the raid in the club view, or the one read on its own. */
const newer=(a:RaidView|undefined,b:RaidView|null)=>b&&(!a||(b.raid?.asOf??Infinity)>(a.raid?.asOf??0))?b:a;
/** Something the rest of the page shows has changed (one's own go over, a boss down, the raid over): fetch the whole
 * club view now (app/club-app.tsx listens). */
const clubStale=()=>window.dispatchEvent(new Event('yulin:club-stale'));
/** CPU (2026-12-11): while goes are being fought, the 斗法 page follows the raid on its own (/api/pet-raid, built from the
 * shared state without the rest of the club view), every 10 seconds when one's own go is on and 15 otherwise; the whole
 * view, which the server rebuilds after every save, is then read only every 30–60 seconds (app/club-app.tsx). */
function useFreshRaid(view:RaidView|undefined){
 const [fresh,setFresh]=useState<RaidView|null>(null),cur=newer(view,fresh),r=cur?.raid??null;
 const every=r?.live.length?(r.mine?10000:15000):0,key=r?`${r.id}:${r.stage}:${r.mine??''}`:'';
 const last=useRef(cur);
 useEffect(()=>{last.current=cur},[cur]);
 useEffect(()=>{
  if(!every)return;
  let stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
  const tick=async()=>{
   if(stopped)return;
   if(!document.hidden)try{
    const res=await fetch('/api/pet-raid',{cache:'no-store',credentials:'same-origin'});
    if(res.ok&&!stopped){
     const next=await res.json() as RaidView,was=last.current?.raid,now=next.raid;
     setFresh(next);
     if(was&&(!now||now.id!==was.id||now.stage!==was.stage||(!!was.mine&&!now.mine)||(!!now.wonAt&&!was.wonAt)||now.on!==was.on))clubStale();
    }
   }catch{/* the club view's own refresh reports the connection */}
   if(!stopped)timer=setTimeout(tick,every);
  };
  timer=setTimeout(tick,every);
  return()=>{stopped=true;clearTimeout(timer)};
 },[every,key]);
 return cur;
}
export function RaidBlock({data,battle,open,busy}:{data:ClubData;battle:BattleView;open:CardContext['open'];run:Run;busy:boolean}){
 const view=useFreshRaid(battle.raid as RaidView|undefined),r=view?.raid??null;
 const now=useServerClock(r?.asOf??0,!!r?.live.length);
 // one's own go fills the screen, live, until it is over (宗主 2026-12-11: no leaving mid-fight); the last finished one can be watched again
 const mine=r?.live.find(x=>x.id===r.mine)??null,[closed,setClosed]=useState<string[]>([]),[replay,setReplay]=useState<Log|null>(null);
 // the go is kept on screen after the server has settled it, with its result, until 「返回」
 const [held,setHeld]=useState<{go:Live;raid:Raid}|null>(null);
 if(mine&&r&&(held?.go!==mine||held.raid!==r))setHeld({go:mine,raid:r});
 const watching=held&&!closed.includes(held.go.id)?held:null,settled=!!watching&&!mine;
 const final=settled&&r?.last?.id===watching.go.id?r.last:null;
 // 宗主观战 (2026-12-11): the owner opens anyone's go that is on now, live, as its own player sees it, and leaves at any time
 const [spect,setSpect]=useState<{go:Live;raid:Raid}|null>(null),spectNow=spect&&r?.live.find(x=>x.id===spect.go.id);
 if(spect&&spectNow&&r&&(spect.go!==spectNow||spect.raid!==r))setSpect({go:spectNow,raid:r});
 const after=settled&&r&&watching?{dealt:final?.dealt??null,won:!!final?.won,fellByOther:!final?.won&&(r.stage>watching.go.stage||!!r.wonAt)}:undefined;
 if(!view)return null;
 if(!r)return view.canStart?<section className="raid raid-off"><b>首领战</b><p className="pet-note">还没有开启。</p><OwnerStart open={open} busy={busy} defaults={view.defaults}/></section>:null;
 const owner=battle.owner,proj=projected(r,now),on=r.on&&now<r.endAt&&!(proj.fell&&r.stage===r.bosses.length-1);
 const fighting=!!mine&&now<timelineOf(mine as RaidGo).end&&!proj.fell;
 const box=watching?<RaidStage key={watching.go.id} go={watching.go} raid={watching.raid} live now={now} after={after} onClose={()=>setClosed(c=>[...c,watching.go.id])}/>
  :spect?<RaidStage key={'w'+spect.go.id} go={spect.go} raid={spect.raid} live watch={spect.go.name} now={now} onClose={()=>setSpect(null)}/>
  :replay?<RaidStage key={'r'+replay.id} go={replay} raid={r} now={now} onClose={()=>setReplay(null)}/>:null;
 return <section className={'raid'+(r.on?'':' raid-over')} aria-label="首领战">
  {r.on&&!r.wonAt&&<RaidFold label="活动说明" note="来历、怎么出战、怎么共斗、怎么领奖"><RaidStory raid={r}/></RaidFold>}
  <div className="raid-head"><b>首领战 · 昆仑</b><span>{r.wonAt?'白泽已被打倒':r.stoppedAt?'宗主已结束':r.on&&now<r.endAt?`还剩 ${left(r.endAt-now)}`:'时间到了，没有打倒白泽'}</span></div>
  {/* 打完了可以隐藏（2026-12-13 群主）：只记在这台设备上，下一场开打照常显示；宗主要从这里开下一场，不给隐藏 */}
  {!on&&!view.canStart&&<button type="button" className="ghost raid-hide" onClick={()=>hideRaid(r.id)}>隐藏这场首领战<small>下一场开打会再出现</small></button>}
  <ol className="raid-stages">{r.bosses.map((b,i)=>{const hp=i===r.stage?proj.hp:b.hp,down=b.down||i===r.stage&&!!proj.fell;
   return <li key={i} className={down?'down':i===r.stage&&r.on?'now':''}>
   <PetMark kind={b.kind} stage="ascend" size="ring"/><div><b>{b.name}</b><small>{b.role} Lv.{b.level}{b.guard!==1?` · 防御 ×${b.guard}`:''}{b.aoe?' · 群攻':''}{b.role==='首领'?' · 带三护法':''}{(raidBossKit[b.kind as keyof typeof raidBossKit]?.arts??[]).map(x=>` · ${petArts[x as ArtId].name}`).join('')}</small>
    <div className="raid-hp"><i style={{width:Math.max(0,Math.min(100,hp/b.max*100))+'%'}}/></div><small>{down?`已被打倒${b.downByName?`（最后一击：${b.downByName}）`:''}`:`${count(hp)} / ${count(b.max)}`}</small>
    {b.role==='首领'&&!down&&<small>{escortLine(r,i===r.stage?proj.escorts:undefined)}</small>}</div></li>})}</ol>
  {r.live.length>0&&<p className="pet-note raid-now">正在打：{r.live.map(x=>x.name).join('、')}</p>}
  {owner&&r.live.some(x=>x.id!==r.mine)&&<div className="pet-actions raid-watch">{r.live.filter(x=>x.id!==r.mine).map(x=><button type="button" key={x.id} className="ghost" onClick={()=>setSpect({go:x,raid:r})}>观战：{x.name}</button>)}</div>}
  {on&&!fighting&&<Attack data={data} battle={battle} raid={r} open={open} busy={busy} now={now}/>}
  {r.prizes&&<Prizes raid={r} me={r.myPrize}/>}
  <Board raid={r} players={data.players}/>
  {/* a go that started just as the boss fell took nothing: leave it out */}
  {r.feed.some(x=>x.damage>0)&&<><h3>战况</h3><ul className="raid-feed">{r.feed.filter(x=>x.damage>0).slice(0,6).map((x,i)=><li key={i}><b>{x.name}</b> 带 {x.pets} 只灵宠打掉{r.bosses[x.stage]?.name??''} {count(x.damage)}{x.down?'，把它打倒了！':''}</li>)}</ul></>}
  {r.last&&!fighting&&<div className="pet-actions"><button type="button" className="ghost" onClick={()=>setReplay(r.last)}>回放我上一次出手</button></div>}
  <RaidRules raid={r}/>
  {owner&&!r.wonAt&&!r.stoppedAt&&!(proj.fell&&r.stage===r.bosses.length-1)&&<RaidFold label="宗主工具" note="结束时间、调整首领、奖励、排名资格、撤回伤害"><OwnerTools raid={r} boss={r.bosses[r.stage]} hp={proj.hp} open={open} busy={busy}/></RaidFold>}
  {owner&&!r.on&&view.canStart&&<OwnerStart open={open} busy={busy} defaults={view.defaults}/>}
  {box}
 </section>;
}

/** Pick the pets that go: every pet fit to fight is ticked to begin with. */
function Attack({data,battle,raid:r,open,busy,now}:{data:ClubData;battle:BattleView;raid:Raid;open:CardContext['open'];busy:boolean;now:number}){
 // 谱尼不能参加首领战（lib/domain/pet-raid.ts）
 const pets=data.treasureShop.pets.items.filter(p=>p.stage!=='egg'&&p.kind!=='puni'&&battle.pets[p.id]&&!battle.capture?.away[p.id]);
 const why=(id:string)=>{const v=battle.pets[id];return v.wounded?'重伤未愈':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:''};
 const fit=pets.filter(p=>!why(p.id)).map(p=>p.id);
 // 每次最多 raidTeamLimit 只（宗主 2026-12-11）：一开始勾上前几只，勾满以后别的勾不上
 const full=fit.slice(0,raidTeamLimit),[picked,setPicked]=useState<string[]>(full);
 const chosen=picked.filter(id=>fit.includes(id)),balance=data.treasureShop.petBalance,boss=r.bosses[r.stage];
 // 伏魔丹（lib/domain/pet-battle.ts petBuff）：服下后 1 小时内开打的首领战伤害 ×2
 const fury=(battle.buffsOn?.raid??0)>now;
 const toggle=(id:string)=>setPicked(x=>x.includes(id)?x.filter(y=>y!==id):x.filter(y=>fit.includes(y)).length>=raidTeamLimit?x:[...x,id]);
 if(r.excludedMe)return <p className="pet-note">宗主取消了你这次首领战的资格，不能再出手。</p>;
 if(!pets.length)return <p className="pet-note">还没有破壳的灵宠，孵出来就能参加首领战。</p>;
 const go=()=>open('首领战出手','petRaidHit',{petIds:chosen,expectedPrice:r.price},[],x=>({petIds:x.petIds,expectedPrice:x.expectedPrice}),
  `派 ${chosen.length} 只灵宠一起打${boss.name}${r.price?`，花 ${r.price} 灵兽币`:''}。它们用自己现在的气血上阵，打到全队倒下或${boss.name}倒下为止；打完剩多少气血就是多少，倒下的会重伤，要慢慢恢复或服丹药。${boss.aoe?`${boss.name}每 ${boss.aoe} 招放一次群攻，打到全队。`:''}从第 ${raidEnrage.from} 回合起它越打越狠。${fury?`伏魔丹生效中，这一场伤害 ×2。`:''}囊中现有 ${count(balance)} 灵兽币。`);
 return <div className="raid-attack">
  <p className="pet-note">九卷新秘术仅在斗法、约战和演武生效。首领战自动用本命招式补位，不改变原配招。</p>
  {fury?<p className="pet-note">伏魔丹生效中（还剩 {left(battle.buffsOn!.raid!-now)}）：现在开打的这一场伤害 ×2。</p>
   :battle.buffs?<p className="pet-note">商店里的{battle.buffs.raid.name}（{battle.buffs.raid.price} 灵兽币）服下后 1 小时内首领战伤害 ×2。</p>:null}
  {pets.length>raidTeamLimit&&<p className="pet-note">每次最多派 {raidTeamLimit} 只灵宠，已选 {chosen.length} 只。</p>}
  <ul className="raid-team">{pets.map(p=>{const v=battle.pets[p.id],no=why(p.id);return <li key={p.id} className={no?'off':''}>
   <label><input type="checkbox" checked={!no&&picked.includes(p.id)} disabled={!!no||!picked.includes(p.id)&&chosen.length>=raidTeamLimit} onChange={()=>toggle(p.id)}/><PetMark kind={p.kind} stage={p.stage} size="ring"/>
    <span><b>{p.name||label(p.kind)}</b><small>{petStageNames[p.stage]} Lv.{p.level} · 气血 {v.hp}/{v.max} · {petSpeedLabel(p,undefined,{raid:true})}{no?` · ${no}`:''}</small></span></label></li>})}</ul>
  <div className="pet-actions">
   {fit.length>1&&<button type="button" className="ghost" onClick={()=>setPicked(chosen.length===full.length?[]:full)}>{chosen.length===full.length?'全不选':fit.length>raidTeamLimit?`选满 ${raidTeamLimit} 只`:'全选'}</button>}
   <button type="button" className="primary" disabled={busy||!chosen.length||balance<r.price} onClick={go}>{!chosen.length?(fit.length?'先选灵宠':'灵宠都要先恢复'):balance<r.price?'灵兽币不够':`出手 · ${chosen.length} 只${r.price?` · ${r.price} 灵兽币`:''}`}</button>
  </div>
 </div>;
}

/** What a place would bring if 白泽 falls: the egg for the top six, coins for all. */
type BoardPlayer={id:string;name?:string;avatarId?:string};
function Board({raid:r,players}:{raid:Raid;players:readonly BoardPlayer[]}){
 if(!r.board.length)return <p className="pet-note">还没有人出手，第一个打出伤害的就是榜首。</p>;
 const byId=new Map(players.map(p=>[p.id,p])),top=r.board[0].damage||1,lead=r.bosses[r.bosses.length-1]?.name??'首领';
 const me=r.me?.playerId,inTop=r.me&&r.me.rank<=r.board.length,tenth=r.board[r.board.length-1];
 const face=(id:string,name:string,size='')=><AvatarImage p={{...byId.get(id),name}} size={size}/>;
 // while it is on, what each place stands to win; afterwards 奖励 shows what was given
 const chip=(rank:number)=>{if(!r.on)return null;const p=rewardAt(r.reward,rank,lead);return <span className="raid-prize">{p.egg&&<i>{p.egg}</i>}{p.coins} 灵兽币</span>};
 const podium=r.board.slice(0,3),order=[podium[1],podium[0],podium[2]].filter(Boolean);
 return <div className="raid-rank">
  <div className="raid-rank-head"><b>伤害排行</b><small>{r.players} 人上榜 · 出手 {r.hits} 次</small></div>
  <ol className="raid-podium">{order.map(x=><li key={x.playerId} className={'p'+x.rank+(x.playerId===me?' me':'')}>
   <span className="raid-face">{face(x.playerId,x.name)}<em>{x.rank}</em></span>
   <b>{x.name}</b><strong>{count(x.damage)}</strong>{chip(x.rank)}<i className="raid-step" aria-hidden="true"/></li>)}</ol>
  {r.board.length>3&&<ol className="raid-board" start={4}>{r.board.slice(3).map(x=><li key={x.playerId} className={x.playerId===me?'me':''}>
   <span className="raid-no">{x.rank}</span>{face(x.playerId,x.name,'raid-mini')}
   <div className="raid-who"><b>{x.name}</b><i className="raid-bar"><i style={{width:Math.max(3,x.damage/top*100)+'%'}}/></i></div>
   <div className="raid-num"><strong>{count(x.damage)}</strong>{chip(x.rank)}</div></li>)}</ol>}
  {r.me&&!inTop&&<ul className="raid-board raid-mine-row"><li className="me">
   <span className="raid-no">{r.me.rank}</span>{face(r.me.playerId,'我','raid-mini')}
   <div className="raid-who"><b>我</b><small>离第 {tenth.rank} 名还差 {count(Math.max(0,tenth.damage-r.me.damage)+1)}</small></div>
   <div className="raid-num"><strong>{count(r.me.damage)}</strong>{chip(r.me.rank)}</div></li></ul>}
  {r.excludedMe&&<p className="pet-note">宗主取消了你这次首领战的资格：不能再出手，之前打出的伤害不进排行榜、不领奖。</p>}
 </div>;
}
function Prizes({raid:r,me}:{raid:Raid;me:Raid['myPrize']}){
 return <div className="raid-prizes"><b>白泽被打倒了！奖励已经发出：</b>
  {me&&<p className="raid-mine">你第 {me.rank} 名：{me.egg?`${nameOf(me.egg.kind)}灵蛋（到背包或仓库查看）、`:''}{me.coins} 灵兽币。</p>}
  <ul>{(r.prizes??[]).slice(0,10).map(x=><li key={x.playerId}>第 {x.rank} 名 {x.name}：{x.egg?`${nameOf(x.egg.kind)}灵蛋 + `:''}{x.coins} 灵兽币</li>)}</ul></div>;
}
/** 整齐一点 (宗主 2026-12-11): a part of the 首领战 folded until tapped, like 首领战规则. */
function RaidFold({label,note,children}:{label:string;note:string;children:ReactNode}){
 const [open,setOpen]=useState(false);
 return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>{label}</b><small>{note}</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body">{children}</div>}</div>;
}
function RaidRules({raid:r}:{raid:Raid}){
 const [open,setOpen]=useState(false);
 return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>首领战规则</b><small>出手、结算和奖励</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body"><p className="pet-note">三大护法依次出场，都打倒以后白泽现身，四位都是 Lv.100{guardText(r)}。到了白泽这一关，三大护法会回到它身边一起上：护法各 {count(r.escortHp)} 气血，也是全宗门共享、实时扣减，倒下了就不再回来；灵宠每招随机打白泽或还没倒下的护法，打在护法身上的伤害也算进排名，但只有打在白泽身上的才扣白泽的气血。首领一招打不倒气血还有一半以上的灵宠，不会被秒杀。首领的气血全宗门共享，按时间实时扣减，谁打掉的就算谁的伤害；有人打倒首领时，别人正在打的那一场也当场停下。每次出手 {r.price} 灵兽币，不限次数；可以只派一只，每次最多派 {raidTeamLimit} 只一起上。灵宠用自己的气血，打完不会自动回满，倒下的会重伤。不限回合，从第 {raidEnrage.from} 回合起首领每回合攻击多 {Math.round(raidEnrage.per*100)}%（狂暴）。</p>
   <p className="pet-note">只有打倒白泽才发奖，按整场累计伤害排名（同样多的，先打到的在前）：{rewardRules(r.reward,r.bosses[r.bosses.length-1]?.name??'白泽')}。时间到了白泽没倒，就没有奖励。首领战得到的灵蛋可以孵化、喂养，不能卖。</p></div>}</div>;
}

function OwnerStart({open,busy,defaults}:{open:CardContext['open'];busy:boolean;defaults:RaidView['defaults']}){
 return <div className="pet-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>open('开启首领战','petRaidStart',{endAt:madridDateTime(Date.now()).slice(0,10)+'T23:59',price:defaults.price,guardianHp:defaults.guardianHp,bossHp:defaults.bossHp},
  [{key:'endAt',label:'结束时间',type:'datetime-local'},{key:'price',label:'每次出手的灵兽币',type:'number'},{key:'guardianHp',label:'每位护法的气血',type:'number'},{key:'bossHp',label:'白泽的气血',type:'number'}],
  x=>({endAt:epoch(String(x.endAt)),price:Number(x.price),guardianHp:Number(x.guardianHp),bossHp:Number(x.bossHp)}),
  '三大护法依次出场，再是白泽（都是 Lv.100，白泽防御 ×3、会群攻；不会一招秒杀灵宠）。打倒白泽的那一下按伤害排名发奖；时间到了没打倒就不发奖。开启后所有球友都会看到「白泽降临」的活动介绍和顶部横幅。')}>宗主：开启首领战</button></div>;
}
/** The owner, until 白泽 falls or it is called off (also once time has run out: a later end opens it again). Each form sends
 * only what was changed: the boss's 气血 moves while goes are on, so it is never sent back unchanged. */
function OwnerTools({raid:r,boss,hp,open,busy}:{raid:Raid;boss:Raid['bosses'][number];hp:number;open:CardContext['open'];busy:boolean}){
 const endAt=madridDateTime(r.endAt).slice(0,16),guardOf=(role:string)=>(r.bosses.find(b=>b.role===role&&!b.down)??r.bosses.find(b=>b.role===role))?.guard??1;
 const guardianGuard=guardOf('护法'),bossGuard=guardOf('首领'),guardiansLeft=r.bosses.some(b=>b.role==='护法'&&!b.down);
 return <div className="pet-actions">
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('修改结束时间','petRaidEdit',{endAt},
   [{key:'endAt',label:'结束时间',type:'datetime-local'}],x=>({endAt:epoch(String(x.endAt))}),'改了马上生效。时间已经到了的，改到以后就重新开打。')}>宗主：修改结束时间</button>
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('调整首领战','petRaidEdit',{price:r.price,hp,...(guardiansLeft?{guardianGuard}:{}),bossGuard,atk:r.atk},
   [{key:'price',label:'每次出手的灵兽币',type:'number'},{key:'hp',label:`${boss.name}剩下的气血（上限 ${count(boss.max)}）`,type:'number'},
    ...(guardiansLeft?[{key:'guardianGuard',label:'护法的防御倍数（0.5–10）',type:'number'} as const]:[]),{key:'bossGuard',label:`${r.bosses[r.bosses.length-1].name}的防御倍数（0.5–10）`,type:'number'},{key:'atk',label:'球友灵宠的攻击加成倍数（0.5–10）',type:'number'}],
   x=>({...(Number(x.price)!==r.price?{price:Number(x.price)}:{}),...(Number(x.hp)!==hp?{hp:Number(x.hp)}:{}),
    ...(guardiansLeft&&Number(x.guardianGuard)!==guardianGuard?{guardianGuard:Number(x.guardianGuard)}:{}),...(Number(x.bossGuard)!==bossGuard?{bossGuard:Number(x.bossGuard)}:{}),...(Number(x.atk)!==r.atk?{atk:Number(x.atk)}:{})}),
   '改了马上生效。气血不改就照现在实时的算。防御和攻击倍数从下一场出手起生效，正在打的那一场照开打时的打完。')}>宗主：调整首领战</button>
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('修改奖励','petRaidEdit',{coins:rewardOr(r.reward).coins.join(', '),rest:rewardOr(r.reward).rest,leadFrom:leadRanks(rewardOr(r.reward))[0],leadTo:leadRanks(rewardOr(r.reward))[1],eggFrom:rewardOr(r.reward).eggs[0],eggTo:rewardOr(r.reward).eggs[1]},
   [{key:'coins',label:'从第 1 名起每名的灵兽币（用逗号隔开，最多 50 个）'},{key:'rest',label:'再往后每人的灵兽币',type:'number'},
    {key:'leadFrom',label:`${r.bosses[r.bosses.length-1]?.name??'白泽'}灵蛋：从第几名（不发就填 0）`,type:'number'},{key:'leadTo',label:`${r.bosses[r.bosses.length-1]?.name??'白泽'}灵蛋：到第几名（不发就填 0）`,type:'number'},
    {key:'eggFrom',label:'护法灵蛋：从第几名（不发就填 0）',type:'number'},{key:'eggTo',label:'护法灵蛋：到第几名（不发就填 0）',type:'number'}],
   x=>({reward:{coins:coinsTyped(String(x.coins??'')),rest:Number(x.rest),eggs:[Number(x.eggFrom),Number(x.eggTo)],lead:[Number(x.leadFrom),Number(x.leadTo)]}}),
   `两种灵蛋的名次不能重叠，每人最多一颗。改了马上生效，打倒${r.bosses[r.bosses.length-1]?.name??'白泽'}的那一刻按这里发。`)}>宗主：修改奖励</button>
  {!!r.entrants?.length&&<button type="button" className="secondary" disabled={busy} onClick={()=>{const list=r.entrants!;open('排名资格','petRaidEdit',{playerId:list[0].playerId,on:list[0].excluded?'restore':'cancel'},
   [{key:'playerId',label:'参战的球友',type:'select',options:list.map(x=>[x.playerId,`${x.name} · 伤害 ${count(x.damage)}${x.excluded?' · 已取消资格':''}`] as [string,string])},
    {key:'on',label:'怎么处理',type:'select',options:[['cancel','取消排名资格'],['restore','恢复排名资格']]}],
   x=>({exclude:{playerId:String(x.playerId),on:x.on==='cancel'}}),
   '取消以后，这位球友不能再出手；之前打出的伤害照样算在首领身上（要退回用「撤回伤害」），但不进排行榜、不领奖，名次由后面的人补上。打倒白泽发奖之前随时可以恢复。')}}>宗主：排名资格</button>}
  {!!r.entrants?.length&&<button type="button" className="secondary" disabled={busy} onClick={()=>{const list=r.entrants!,first=[...list].sort((x,y)=>Number(y.excluded)-Number(x.excluded)||(y.onBoss??0)-(x.onBoss??0))[0];
   open('撤回伤害','petRaidEdit',{playerId:first.playerId,amount:first.onBoss??0},
   [{key:'playerId',label:'哪位球友',type:'select',options:list.map(x=>[x.playerId,`${x.name} · 总伤害 ${count(x.damage)} · 最近打在${boss.name}身上 ${count(x.onBoss??0)}${x.excluded?' · 已取消资格':''}`] as [string,string])},
    {key:'amount',label:`撤回多少伤害（${boss.name}加回这么多气血）`,type:'number'}],
   x=>({revoke:{playerId:String(x.playerId),amount:Number(x.amount)}}),
   `${boss.name}马上加回这么多气血（最多加到上限 ${count(boss.max)}），这位球友的伤害扣掉这么多。已经倒下的首领救不回来，只能撤回打在${boss.name}身上的。`)}}>宗主：撤回伤害</button>}
  <button type="button" className="ghost" disabled={busy} onClick={()=>open('结束首领战','petRaidStop',{},[],()=>({}),'现在就结束，不发奖。已经花掉的灵兽币不退。')}>宗主：结束（不发奖）</button>
 </div>;
}

/** One go in the boss view. `live`: on the server's clock, the boss's 气血 being everyone's at that moment, and stopping
 * where the boss fell, whoever brought it down. Otherwise a replay of a finished go, as far as it counted. */
/** `after`: one's own live go that the server has since settled, shown at its end with what it really did. */
function RaidStage({go,raid:r,live,watch,now,after,onClose}:{go:Live|Log;raid:Raid;live?:boolean;/** 宗主观战: whose go this is; 「退出观战」 any time */watch?:string;now:number;after?:{dealt:number|null;won:boolean;fellByOther:boolean};onClose:()=>void}){
 const ok=go.v<=raidRulesVersion,line=useMemo(()=>ok?timelineOf(go as RaidGo):null,[go,ok]);
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[local,setLocal]=useState(0);
 const post=useCallback((m:unknown)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 const stageAt=go.stage,boss=r.bosses[stageAt],proj=live?projected(r,now):null;
 // how far it has got: live by the clock (to where the boss fell, if it did), a replay by its own timer
 const fellAt=live&&proj?.fell&&r.stage===stageAt?proj.fell.t:Infinity;
 const shown=!line?0:live?line.events.filter(e=>e.t<=Math.min(now,fellAt)).length:Math.min(local,go.done||line.events.length);
 const total=live?line?.events.length??0:go.done||line?.events.length||0;
 const over=!!after||(live?(now>=Math.min(line?.end??0,fellAt)||(proj?.fell!==undefined&&r.stage===stageAt)):shown>=total);
 useEffect(()=>{const listen=(e:MessageEvent)=>{if(e.origin!==location.origin||e.source!==frame.current?.contentWindow||!e.data)return;
  if(e.data.type==='raid:ready')setReady(true);else if(e.data.type==='raid:nowebgl'||e.data.type==='raid:error'){setFlat(true);setReady(true)}};
  addEventListener('message',listen);return()=>removeEventListener('message',listen)},[]);
 const sent=useRef(0);
 useEffect(()=>{if(!ready||!line)return;
  const first=live?Math.max(0,shown-1):0;sent.current=first;
  const start=first?line.steps[first-1].hp:{team:go.team.map(x=>x.hp),boss:go.boss.hp,escorts:go.escorts?.map(x=>x.hp)};
  post({type:'raid:init',boss:{name:boss?.name??go.boss.name,max:go.boss.max,hp:live&&proj?proj.hp:start.boss,guard:goGuard(go),role:boss?.role??'首领'},
   team:go.team.map((f,i)=>({name:f.name||label(f.kind),max:f.max,hp:start.team[i]})),escorts:(go.escorts??[]).map((f,i)=>({name:f.name,max:f.max,hp:live&&proj?proj.escorts[i]??f.hp:start.escorts?.[i]??f.hp})),stages:r.bosses.map((b,i)=>({name:b.name.slice(-2),done:i<stageAt,now:i===stageAt})),note:live?'实时':'回放'});
 },[ready]); // eslint-disable-line react-hooks/exhaustive-deps
 // a replay steps on by itself
 useEffect(()=>{if(live||!ready||!line||local>=total)return;const t=setTimeout(()=>setLocal(x=>x+1),local?raidStepMs(line.steps[local-1]):900);return()=>clearTimeout(t)},[live,ready,line,local,total]);
 // send what is due: live, the boss's 气血 is everyone's at that moment
 useEffect(()=>{if(!ready||!line)return;
  while(sent.current<shown){const s=line.steps[sent.current++];
   const at=live&&proj?raidProject(boss.hp,boss.max,r.live as RaidGo[],line.events[sent.current-1].t,escortsAt(r)):null;
   const hp=at?{...s.hp,boss:at.hp,...(s.hp.escorts?{escorts:at.escorts}:{})}:s.hp;
   post({type:'raid:step',step:{...s,hp,...moveLook(s,go)}});post({type:'raid:rage',rage:Math.round(rageOf(s.round)*100)})}
  // the boss's 气血 is everyone's: it moves between one's own moves too, and falls here whoever brought it down
  if(live&&proj)post({type:'raid:boss',hp:proj.hp,...(go.escorts?.length?{escorts:proj.escorts}:{}),...(proj.fell&&proj.fell.goId!==go.id?{note:'被同门打倒了'}:{})});
  if(over)post({type:'raid:end',won:after?after.won:live?proj?.fell?.goId===go.id:!!(go as Log).won});
 },[ready,line,shown,over,live,proj?.hp]); // eslint-disable-line react-hooks/exhaustive-deps
 const step=shown>0&&line?line.steps[shown-1]:null,dealt=after?.dealt??(live?projectedDealt(r,go,now):go.dealt);
 const fellBy=live&&proj?.fell&&r.stage===stageAt?proj.fell:null;
 // 宗主 2026-12-11: the fight fills the screen, no words over it and no way out until it is over; then only the result
const head=after?.won?`打倒了${boss.name}！`:after?.fellByOther?`${boss.name}被同门打倒了`:fellBy?(fellBy.goId===go.id?`打倒了${boss.name}！`:`${boss.name}被同门打倒了`)
  :live?'全队倒下':(go as Log).won?`打倒了${go.boss.name}！`:`对${go.boss.name}`;
 const host=useSyncExternalStore(noStore,()=>document.body,()=>null);
 useEffect(()=>{const root=document.documentElement,was=root.style.overflow;root.style.overflow='hidden';return()=>{root.style.overflow=was}},[]);
const src=`/lingchong/raid.html?v=2&boss=${go.boss.kind}&team=${go.team.map(f=>`${f.kind}:${f.stage}`).join(',')}${go.escorts?.length?`&esc=${go.escorts.map(f=>f.kind).join(',')}`:''}`;
 if(!host)return null;
 return createPortal(<div className="raid-full" role="dialog" aria-modal="true" aria-label={watch?`观战：${watch}`:live?'首领战':'首领战回放'}>
  {!flat&&line&&<iframe ref={frame} src={src} title="首领战"/>}
  {flat&&line&&!over&&<p className="raid-flat" aria-live="polite">{step?raidCaption(step,go):'…'}</p>}
  {!live&&line&&!over&&<button type="button" className="raid-skip" onClick={()=>setLocal(total)}>跳过</button>}
  {watch&&!over&&<button type="button" className="raid-skip" onClick={onClose}>{`观战 ${watch} · 退出`}</button>}
  {(over||!line)&&<div className="raid-result">
   {line?<><b>{head}</b><strong>{count(live?dealt:go.dealt)}</strong><small>这次的伤害</small></>:<b>规则刚更新，刷新页面再看</b>}
   <button type="button" className="primary" onClick={onClose}>返回</button>
  </div>}
 </div>,host);
}
const noStore=()=>()=>{};
/** The 防御倍数 a go was fought with: the boss's defence over its own kind's at that level. */
const goGuard=(go:Live|Log)=>{const own=petDefense(go.boss.kind,'ascend',go.boss.level);return Math.round((go.boss.defense??own)/own*10)/10};
/** 「，白泽防御 ×3」 and the like, from what the owner has set now. */
function guardText(r:Raid){
 const g=r.bosses.find(b=>b.role==='护法')?.guard??1,lead=r.bosses[r.bosses.length-1];
 return `${g!==1?`，护法防御 ×${g}`:''}${lead&&lead.guard!==1?`，${lead.name}防御 ×${lead.guard}`:''}${r.atk!==1?`，球友灵宠攻击 ×${r.atk}`:''}`;
}
/** What one's own go has taken off the boss so far, on the clock. */
function projectedDealt(r:Raid,go:Live|Log,t:number){
 const line=timelineOf(go as RaidGo),p=projected(r,t),until=p.fell&&p.fell.t<t?p.fell.t:t;
 const due=line.events.filter(e=>e.t<=until);
 // 打在白泽身上的最多是它这一场开打时的气血；打在护法身上的另算
 return Math.min(go.boss.hp,due.reduce((n,e)=>n+Math.max(0,e.delta),0))+due.reduce((n,e)=>n+(e.esc??[]).reduce((m,x)=>m+Math.max(0,x),0),0);
}
/** How a move looks in the boss view: its 五行 (a 秘术 by its own) and whether it comes big. */
function moveLook(s:RaidStep,go:Live|Log){
 const kind=s.by===0?go.team[s.pet]?.kind:s.foe?go.escorts?.[s.foe-1]?.kind:go.boss.kind,art=s.move&&Object.hasOwn(petArts,s.move)?petArts[s.move as ArtId]:s.by===0&&s.move?go.team[s.pet]?.sheet?.[s.move as ArtId]:undefined;
 return {el:(art&&'element' in art?art.element:undefined)??s.plate??(kind?battleElementAt(kind,go.bv):undefined)??'通用',big:!!art};
}
function raidCaption(s:RaidStep,log:Live|Log){
 const pet=(k:number)=>log.team[k]?.name||label(log.team[k]?.kind??''),foe=(k=0)=>k?log.escorts?.[k-1]?.name??'护法':log.boss.name,boss=foe(s.foe),rage=rageOf(s.round)?`（狂暴 +${Math.round(rageOf(s.round)*100)}%）`:'';
 const dealt=(s.hits??[]).map(h=>hitNotice(h)??`${h.damage}${h.crit?'（会心）':''}${h.plateGuard?'（石板护身）':''}`).join('、');
 if(s.kind==='burn')return `第 ${s.round} 回合：${s.by===0?pet(s.pet):boss}${s.name==='中毒'?'中毒':'被灼烧'}，掉了 ${s.burn} 点气血。`;
 if(s.kind==='skip')return `第 ${s.round} 回合：${s.by===0?pet(s.pet):boss}${s.note??'动弹不得'}。`;
 if(s.kind==='passive')return `${s.round===0?'开场先机':'第 '+s.round+' 回合'}：${s.by===0?pet(s.pet):boss}自动触发「${s.name}」${dealt?`：${dealt}`:''}${s.heal?`，回复 ${s.heal}`:''}${s.note?`（${s.note}）`:''}。`;
 if(s.kind==='aoe'){
  const avoided=(s.hits??[]).flatMap((h,i)=>{
   const note=hitNotice(h,''),target=s.targets?.[i];
   if(!note||target===undefined)return [];
   return [h.missReason==='accuracy'?`对${pet(target)}失手`:pet(target)+note];
  });
  return `第 ${s.round} 回合：${boss}放出「${s.name}」，攻击全队${rage}${avoided.length?'，'+avoided.join('、'):''}${s.down?.length?`，${s.down.map(pet).join('、')}倒下了`:''}。`;
 }
 if(s.by===1)return `第 ${s.round} 回合：${boss}对${pet(s.targets?.[0]??0)}使出「${s.name}」${s.note?.includes('白泽图')?'（'+s.note+'）':''}${dealt?`：${dealt}`:''}${rage}${s.down?.length?`，${pet(s.down[0])}倒下了`:''}。`;
 const book=s.note&&(s.note.includes('白泽图')||s.move==='jade'&&s.plate)?'（'+s.note+'）':'';
 const at=s.target!==undefined?`对${foe(s.target)}`:'';
 return `第 ${s.round} 回合：${pet(s.pet)}${at}使出「${s.name}」${book}${dealt?`：${dealt}`:''}${s.heal?`，回复 ${s.heal}`:''}${s.bossDown?`，${foe(0)}倒下了！`:s.foeDown?`，${foe(s.foeDown)}倒下了`:''}。`;
}
