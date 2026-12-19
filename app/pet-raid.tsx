'use client';
import {petSpeedLabel} from '../lib/domain/pet-speed';
import {hideRaid} from '../lib/client/raid-hidden';
import {memo,useCallback,useEffect,useMemo,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import {battleElementAt} from '../lib/domain/pet-trial';
import {petInfo,petStageNames} from '../lib/domain/pet-catalog';
import {battleElementLabel,bossPierce,bossShare,petArts,petDefense,sortieShare,type ArtId} from '../lib/domain/pet-battle-rules';
import {hitNotice} from '../lib/client/pet-hit';
import {leadRanks,raidBossKit,raidEnrage,rageOf,raidProject,raidTeamLimit,raidRulesVersion,raidStepMs,timelineOf,type RaidGo,type RaidStep} from '../lib/domain/pet-raid-rules';
import {madridDateTime} from '../lib/time-planning';
import {epoch} from './form-fields';
import {PetMark} from './pet-mark';
import {AvatarImage} from './avatar';
import {RaidStory} from './raid-story';
import {coinsTyped,rewardAt,rewardOr,rewardRules} from './raid-reward';
import {XmasBag,XmasBell,XmasBoss,XmasCoopTimes,XmasHintFor,XmasRecords,XmasRules,XmasShop,XmasStamina,XmasTabs,XmasThief,XmasTrack,XmasTree,xmasEnergy,type XmasTab} from './raid-xmas';
import {giftName,xmasMaxMult,xmasTuneKeys} from '../lib/domain/pet-raid-xmas';
import {dur,EdgeEstimate,JiuyingBoss,JiuyingFeatured,JiuyingMerit,JiuyingRecords,JiuyingSun,JiuyingTide,JiuyingTrack} from './raid-jiuying';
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

/** The server's clock, from the time the raid data was made, ticking every `every` ms (0: not at all). */
function useServerClock(asOf:number,every:number){
 const skew=useRef(0),[now,setNow]=useState(asOf);
 useEffect(()=>{skew.current=asOf-Date.now()},[asOf]);
 useEffect(()=>{if(!every)return;const t=setInterval(()=>setNow(Date.now()+skew.current),every);return()=>clearInterval(t)},[every]);
 return Math.max(now,asOf);
}
/** The raid as it stands at `t`: the boss on now and its 气血, from the data and the goes still being fought. */
function projected(r:Raid,t:number){
 const b=r.bosses[r.stage],p=raidProject(b.hp,b.max,onStage(r),t,escortsAt(r),projOpts(r));
 return {hp:p.hp,fell:p.fell,done:p.done,escorts:p.escorts};
}
/** 白泽这一关的三护法，全宗共享的气血（只在白泽这一关算；九婴活动没有护法） */
function escortsAt(r:Raid){return r.bosses[r.stage]?.role==='首领'&&r.escorts.length?r.escorts:undefined}
/** 九婴活动（2026-12-15）：射日没有血条 */
function projOpts(r:Raid){return {endless:!!r.bosses[r.stage]?.endless}}
/** 凶水 · 九婴和霜鹿劫礼共用的那一份：功勋、倍数、规则数字 */
const evOf=(r:Raid)=>r.jiuying??r.xmas;
/** 打现在这一关的那几场：射金乌的不扣九婴的气血（2026-12-15 金乌和九婴同时打） */
const onStage=(r:Raid)=>r.live.filter(g=>g.stage===r.stage) as RaidGo[];
/** 名次奖励里的首领灵蛋：昆仑是白泽，九婴活动是九婴 */
const leadName=(r:Raid)=>r.bosses.find(b=>b.role==='首领')?.name??'白泽';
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
export function RaidBlock({data,battle,open,run,busy}:{data:ClubData;battle:BattleView;open:CardContext['open'];run:Run;busy:boolean}){
 const view=useFreshRaid(battle.raid as RaidView|undefined),r=view?.raid??null,[picked,setTab]=useState<XmasTab>('go');
 // 霜鹿劫礼结束以后只剩小铺和排行
 const tab:XmasTab=r?.xmas&&!r.on&&picked!=='rank'?'shop':picked;
 // 霜鹿劫礼分四个页签，别的首领战照旧一页到底
 const show=(t:XmasTab)=>!r?.xmas||tab===t;
 // one's own go fills the screen, live, until it is over (宗主 2026-12-11: no leaving mid-fight; 2026-12-15:「跳过」settles it at once); the last finished one can be watched again
 const mine=r?.live.find(x=>x.id===r.mine)??null,[closed,setClosed]=useState<string[]>([]),[replay,setReplay]=useState<Log|null>(null);
 // the go is kept on screen after the server has settled it, with its result, until 「返回」
 const [held,setHeld]=useState<{go:Live;raid:Raid}|null>(null);
 if(mine&&r&&(held?.go!==mine||held.raid!==r))setHeld({go:mine,raid:r});
 const watching=held&&!closed.includes(held.go.id)?held:null,settled=!!watching&&!mine;
 const final=settled&&r?.last?.id===watching.go.id?r.last:null;
 // 宗主观战 (2026-12-11): the owner opens anyone's go that is on now, live, as its own player sees it, and leaves at any time
 const [spect,setSpect]=useState<{go:Live;raid:Raid}|null>(null),spectNow=spect&&r?.live.find(x=>x.id===spect.go.id);
 if(spect&&spectNow&&r&&(spect.go!==spectNow||spect.raid!==r))setSpect({go:spectNow,raid:r});
 const after=settled&&r&&watching?{dealt:final?.dealt??null,won:!!final?.won,fellByOther:!final?.won&&(r.stage>watching.go.stage||!!r.wonAt),...(final?.flakes!==undefined?{loot:`雪晶 +${final.flakes}${final.gift?` · 礼盒：${giftName(final.gift)}`:''}`}:{})}:undefined;
 // 回放卡顿（宗主 2026-12-15）：全屏的首领战画面和外面这一页在同一个主线程上。画面打开时它自己走表（实时 0.25 秒、回放不用表），
 // 下面被盖住的这一页只每 5 秒跟一次；没开画面时有人在打每秒一次，没人打 30 秒一次。
 const covered=!!(watching||spect||replay),now=useServerClock(r?.asOf??0,r?.live.length?(covered?5000:1000):30000);
 if(!view)return null;
 if(!r)return view.canStart||view.canStartJiuying||view.canStartXmas?<section className="raid raid-off"><b>首领战</b><p className="pet-note">还没有开启。</p><OwnerStart open={open} busy={busy} defaults={view.defaults} xmas={view.canStartXmas} jiuying={view.canStartJiuying?view.jiuyingDefaults:null} kunlun={view.canStart}/></section>:null;
 const owner=battle.owner,proj=projected(r,now),on=r.on&&now<r.endAt&&!(proj.fell&&r.stage===r.bosses.length-1);
 const fighting=!!mine&&now<timelineOf(mine as RaidGo).end&&!proj.fell;
 // 跳过（宗主 2026-12-15：画面和灵宠都跳过然后回来）：服务器把剩下的招一起落下、马上结算（petRaidSkip），画面接着显示结果
 const skip=watching&&mine?()=>run('petRaidSkip',{goId:watching.go.id}):undefined;
 const box=watching?<RaidStage key={watching.go.id} go={watching.go} raid={watching.raid} live after={after} onSkip={skip} onClose={()=>setClosed(c=>[...c,watching.go.id])}/>
  :spect?<RaidStage key={'w'+spect.go.id} go={spect.go} raid={spect.raid} live watch={spect.go.name} onClose={()=>setSpect(null)}/>
  :replay?<RaidStage key={'r'+replay.id} go={replay} raid={r} onClose={()=>setReplay(null)}/>:null;
 const xm=!!r.xmas,jy=!!r.jiuying;
 return <section className={'raid'+(r.on?'':' raid-over')+(jy||xm?' raid-jy':'')+(xm?' raid-xm':'')} aria-label="首领战">
  {r.on&&!r.wonAt&&<RaidFold label="活动说明" note={xm?'来历、七关、雪晶、协力场次和小铺':jy?'后羿除六害、九首、潮汐、羿弓、功勋和奖励':'来历、怎么出战、怎么共斗、怎么领奖'}><RaidStory raid={r}/></RaidFold>}
  <div className="raid-head"><b>首领战 · {r.eventName??'昆仑'}</b><span>{r.wonAt?(evOf(r)?'活动结束，奖励已发':'白泽已被打倒'):r.stoppedAt?'宗主已结束':r.on&&now<r.endAt?`还剩 ${jy||xm?dur(r.endAt-now):left(r.endAt-now)}`:`时间到了，没有打倒${leadName(r)}`}</span></div>
  {/* 打完了可以隐藏（2026-12-13 群主）：只记在这台设备上，下一场开打照常显示；宗主要从这里开下一场，不给隐藏 */}
  {!on&&!view.canStart&&!view.canStartJiuying&&!view.canStartXmas&&!(r.xmas&&now<r.xmas.shop.until)&&<button type="button" className="ghost raid-hide" onClick={()=>hideRaid(r.id)}>隐藏这场首领战<small>下一场开打会再出现</small></button>}
  {/* 凶水 · 九婴（2026-12-15）：关卡路线、现在这一关和它的机制、潮汐和羿弓（app/raid-jiuying.tsx） */}
  {xm?<><XmasTrack raid={r}/><XmasBoss raid={r} hp={proj.hp} now={now} fell={!!proj.fell}/>{on&&<div className="xm-top"><XmasStamina raid={r} now={now}/><XmasBell raid={r} now={now}/></div>}<XmasTabs raid={r} now={now} tab={tab} onTab={setTab}/><XmasHintFor tab={tab}/></>:jy?<><JiuyingTrack raid={r}/><JiuyingBoss raid={r} hp={proj.hp} now={now} fell={!!proj.fell}/>{!r.wonAt&&!r.stoppedAt&&<><JiuyingFeatured raid={r} now={now}/><JiuyingTide raid={r} now={now}/></>}</>:
  <ol className="raid-stages">{r.bosses.map((b,i)=>{const hp=i===r.stage?proj.hp:b.hp,down=b.down||i===r.stage&&!!proj.fell;
   return <li key={i} className={down?'down':i===r.stage&&r.on?'now':''}>
   <PetMark kind={b.kind} stage="ascend" size="ring"/><div><b>{b.name}</b><small>{b.role} · {b.role==='首领'?'不受五行克制':battleElementLabel(b.kind as never)} Lv.{b.level}{b.guard!==1?` · 防御 ×${b.guard}`:''}{b.aoe?' · 群攻':''}{b.role==='首领'?' · 带三护法':''}{(raidBossKit[b.kind as keyof typeof raidBossKit]?.arts??[]).map(x=>` · ${petArts[x as ArtId].name}`).join('')}</small>
    {b.endless?<small>射日：没有血条，比伤害打到活动结束</small>:<><div className="raid-hp"><i style={{width:Math.max(0,Math.min(100,hp/b.max*100))+'%'}}/></div><small>{down?`已被打倒${b.downByName?`（最后一击：${b.downByName}）`:''}`:`${count(hp)} / ${count(b.max)}`}</small></>}
    {b.role==='首领'&&!down&&r.escorts.length>0&&<small>{escortLine(r,i===r.stage?proj.escorts:undefined)}</small>}</div></li>})}</ol>}
  {r.live.length>0&&<p className="pet-note raid-now">正在打：{r.live.map(x=>x.name).join('、')}</p>}
  {owner&&r.live.some(x=>x.id!==r.mine)&&<div className="pet-actions raid-watch">{r.live.filter(x=>x.id!==r.mine).map(x=><button type="button" key={x.id} className="ghost" onClick={()=>setSpect({go:x,raid:r})}>观战：{x.name}</button>)}</div>}
  {/* 九婴活动（2026-12-15 宗主：怎么没有排行榜）：功勋和排行放在出手选宠上面，不用滑到底 */}
  {jy&&<><JiuyingMerit raid={r}/><Board raid={r} players={data.players}/><JiuyingSun raid={r}/></>}
  {on&&!fighting&&show('go')&&<Attack data={data} battle={battle} raid={r} open={open} busy={busy} now={now}/>}
  {xm&&tab==='go'&&<XmasBag raid={r} open={open} busy={busy}/>}
  {xm&&tab==='help'&&<><XmasCoopTimes raid={r} now={now}/><XmasTree raid={r} now={now} run={run} busy={busy}/><XmasThief raid={r} now={now} run={run} busy={busy}/></>}
  {xm&&tab==='shop'&&<XmasShop raid={r} now={now} open={open} busy={busy}/>}
  {r.prizes&&show('rank')&&<Prizes raid={r} me={r.myPrize}/>}
  {!jy&&show('rank')&&<Board raid={r} players={data.players}/>}
  {xm&&tab==='rank'&&<XmasRecords raid={r}/>}
  {jy&&<JiuyingRecords raid={r}/>}
  {/* a go that started just as the boss fell took nothing: leave it out */}
  {show('rank')&&<RaidFeed raid={r} players={data.players} now={now}/>}
  {r.last&&!fighting&&show('go')&&<div className="pet-actions"><button type="button" className="ghost" onClick={()=>setReplay(r.last)}>回放我上一次出手</button></div>}
  <RaidRules raid={r}/>
  {owner&&!r.wonAt&&!r.stoppedAt&&!(proj.fell&&r.stage===r.bosses.length-1)&&<RaidFold label="宗主工具" note="结束时间、调整首领、奖励、排名资格、撤回伤害"><OwnerTools raid={r} boss={r.bosses[r.stage]} hp={proj.hp} open={open} busy={busy}/></RaidFold>}
  {owner&&!r.on&&(view.canStart||view.canStartJiuying||view.canStartXmas)&&!(r.xmas&&now<r.xmas.shop.until)&&<OwnerStart open={open} busy={busy} defaults={view.defaults} xmas={view.canStartXmas} jiuying={view.canStartJiuying?view.jiuyingDefaults:null} kunlun={view.canStart}/>}
  {box}
 </section>;
}

/** Pick the pets that go: every pet fit to fight is ticked to begin with. */
function Attack({data,battle,raid:r,open,busy,now}:{data:ClubData;battle:BattleView;raid:Raid;open:CardContext['open'];busy:boolean;now:number}){
 // 谱尼不能参加首领战（lib/domain/pet-raid.ts）
 const pets=data.treasureShop.pets.items.filter(p=>p.stage!=='egg'&&p.kind!=='puni'&&battle.pets[p.id]&&!battle.capture?.away[p.id]);
 const why=(id:string)=>{const v=battle.pets[id];return r.xmas?'':v.wounded?'重伤未愈':v.hp<v.max*sortieShare?`气血不到 ${Math.round(sortieShare*100)}%`:''};
 const fit=pets.filter(p=>!why(p.id)).map(p=>p.id);
 // 每次最多 raidTeamLimit 只（宗主 2026-12-11）：一开始勾上前几只，勾满以后别的勾不上
 const full=fit.slice(0,raidTeamLimit),[picked,setPicked]=useState<string[]>(full);
 const chosen=picked.filter(id=>fit.includes(id)),balance=data.treasureShop.petBalance;
 // 伏魔丹（lib/domain/pet-battle.ts petBuff）：服下后 1 小时内开打的首领战伤害 ×2
 const fury=(battle.buffsOn?.raid??0)>now;
 const toggle=(id:string)=>setPicked(x=>x.includes(id)?x.filter(y=>y!==id):x.filter(y=>fit.includes(y)).length>=raidTeamLimit?x:[...x,id]);
 // 九婴活动（2026-12-15 宗主）：背包里能出战的灵宠全都要上，不能取消
 const energy=r.xmas?xmasEnergy(r,now):null,tired=!!energy&&energy.n<1;
 const all=!!evOf(r),team=all?full:chosen,mine=r.jiuying?.mine,capped=!!mine&&mine.dailyCap>0&&mine.today>=mine.dailyCap,so=mine?.sortie,cool=so&&so.left<1?Math.max(1,Math.ceil(((so.next??now)-now)/60000)):0;
 if(r.excludedMe)return <p className="pet-note">宗主取消了你这次首领战的资格，不能再出手。</p>;
 if(!pets.length)return <p className="pet-note">还没有破壳的灵宠，孵出来就能参加首领战。</p>;
 // 金乌和九婴同时出场（2026-12-15）：选射日就打金乌，比射日伤害
 const sunBoss=r.jiuying?.sunOpen?r.bosses.find(b=>b.endless):undefined;
 const go=(sun=false)=>{const boss=sun&&sunBoss?sunBoss:r.xmas?.sunOpen?r.bosses.find(b=>b.endless)!:r.bosses[r.stage];open(sun?'射日':'首领战出手','petRaidHit',{petIds:team,expectedPrice:r.price,...(sun?{sun:true}:{})},[],x=>({petIds:x.petIds,expectedPrice:x.expectedPrice,...(x.sun?{sun:true}:{})}),
  `派 ${team.length} 只灵宠一起打${boss.name}${r.price?`，花 ${r.price} 灵兽币`:''}。${r.xmas?'它们满血上阵，':'它们用自己现在的气血上阵，'}打到全队倒下或${boss.name}${boss.endless?'的这一场打完':'倒下'}为止；${r.xmas?'打完不掉血、不受伤。':'打完剩多少气血就是多少，倒下的会重伤，要慢慢恢复或服丹药。'}${boss.aoe?`${boss.name}每 ${boss.aoe} 招放一次${boss.aoeName??'群攻'}，打到全队。`:''}从第 ${raidEnrage.from} 回合起它越打越狠。${fury?`伏魔丹生效中，这一场伤害 ×2。`:''}${jiuyingNote(r,now)}${r.xmas?`这次用 1 点体力${energy?`（现在 ${energy.n} 点）`:''}，所有加成叠起来最多 ×${xmasMaxMult}。`:''}囊中现有 ${count(balance)} 灵兽币。`)};
 // 霜鹿劫礼全队都要上，不用挑：一排头像、一个大按钮，长说明放在规则里
 if(r.xmas){const sleigh=r.xmas.sunOpen,off=!team.length||balance<r.price;
  return <div className="raid-attack xm-go"><EdgeEstimate raid={r} team={team}/>
   <ul aria-label="这次上阵的灵宠">{pets.map(p=><li key={p.id}><PetMark kind={p.kind} stage={p.stage} size="ring"/><small>{p.name||nameOf(p.kind)}</small></li>)}</ul>
   <button type="button" className="primary" disabled={busy||tired||off} onClick={()=>go()}>{tired?`体力用完了 · ${dur(energy!.next!-now)}后恢复一点`:!team.length?'背包里没有能出战的灵宠':balance<r.price?'灵兽币不够':`${sleigh?'追雪橇':'出手'} · ${team.length} 只全上${r.price?` · ${r.price} 灵兽币`:''}`}</button>
   <small>{fury?`伏魔丹生效中，还剩 ${left(battle.buffsOn!.raid!-now)}，伤害 ×2。`:'每次都满血上阵，打完不掉血、不受伤，不用吃丹药。'}</small></div>;
 }
 return <div className="raid-attack">
  {evOf(r)?<p className="pet-note">{r.eventName}里九卷秘术照常能用。</p>:<p className="pet-note">九卷新秘术仅在斗法、约战和演武生效。首领战自动用本命招式补位，不改变原配招。</p>}
  <p className="pet-note raid-share">首领抗性：悬日灼烤、灼烧、中毒、反震这类按气血上限扣的伤害打首领，一场最多算到这一场直接伤害的 {Math.round(bossShare.ratio*100)}%；无视防御的招（雷霆、神雷、激光、白泽图、掀天等）打首领最多无视 {Math.round((1-bossPierce.keep)*100)}% 防御。</p>
  {fury?<p className="pet-note">伏魔丹生效中（还剩 {left(battle.buffsOn!.raid!-now)}）：现在开打的这一场伤害 ×2。</p>
   :battle.buffs?<p className="pet-note">商店里的{battle.buffs.raid.name}（{battle.buffs.raid.price} 灵兽币）服下后 1 小时内首领战伤害 ×2。</p>:null}
  {all&&<p className="pet-note">{r.eventName}每次出征要带上背包里所有能出战的灵宠{mine&&mine.dailyCap>0?`；每人每天最多出手 ${mine.dailyCap} 次，今天还剩 ${Math.max(0,mine.dailyCap-mine.today)} 次`:''}{so?`；每次出手用掉一次出征次数（和斗法共用），现在还有 ${so.left}/${so.cap} 次`:''}。</p>}
  {!all&&pets.length>raidTeamLimit&&<p className="pet-note">每次最多派 {raidTeamLimit} 只灵宠，已选 {chosen.length} 只。</p>}
  {evOf(r)&&<EdgeEstimate raid={r} team={pets.filter(p=>team.includes(p.id))}/>}
  <ul className="raid-team">{pets.map(p=>{const v=battle.pets[p.id],no=why(p.id);return <li key={p.id} className={no?'off':''}>
   <label><input type="checkbox" checked={!no&&team.includes(p.id)} disabled={all||!!no||!picked.includes(p.id)&&chosen.length>=raidTeamLimit} onChange={()=>toggle(p.id)}/><PetMark kind={p.kind} stage={p.stage} size="ring"/>
    <span><b>{p.name||label(p.kind)}</b><small>{battleElementLabel(p.kind as never)} · {petStageNames[p.stage]} Lv.{p.level} · 气血 {v.hp}/{v.max} · {petSpeedLabel(p,undefined,{raid:true})}{no?` · ${no}`:''}</small>
     {p.kind==='pearlcat'&&<small>首领战伤害 +30%{p.stage==='ascend'?' · 每段直击受伤后 40% 回爪':''}</small>}</span></label></li>})}</ul>
  <div className="pet-actions">
   {!all&&fit.length>1&&<button type="button" className="ghost" onClick={()=>setPicked(chosen.length===full.length?[]:full)}>{chosen.length===full.length?'全不选':fit.length>raidTeamLimit?`选满 ${raidTeamLimit} 只`:'全选'}</button>}
   <button type="button" className="primary" disabled={busy||capped||!!cool||!team.length||balance<r.price} onClick={()=>go()}>{sunBoss&&!capped&&!cool&&team.length&&balance>=r.price?`打${r.bosses[r.stage].name} · ${team.length} 只${r.price?` · ${r.price} 灵兽币`:''}`:capped?`今天出手 ${mine!.dailyCap} 次已满，明天再来`:cool?`出征次数用完了 · 约 ${cool} 分钟后回来 1 次`:!team.length?(fit.length?'先选灵宠':'灵宠都要先恢复'):balance<r.price?'灵兽币不够':`出手 · ${team.length} 只${r.price?` · ${r.price} 灵兽币`:''}`}</button>
   {sunBoss&&<button type="button" className="primary raid-sun-go" disabled={busy||capped||!!cool||!team.length||balance<r.price} onClick={()=>go(true)}>{`射日 · 打${sunBoss.name}`}</button>}
  </div>
  {sunBoss&&<p className="pet-note">{sunBoss.name}和九婴一起出场：打九婴推进度，九婴倒下活动就结束；射日比射日伤害，第 1 名得{sunBoss.name}灵蛋。</p>}
 </div>;
}

/** 九婴活动出手前的提醒：潮汐、羿弓、凿齿的姿态（都按开打那一刻） */
function jiuyingNote(r:Raid,now:number){
 const j=r.jiuying;if(!j)return '';
 const bow=j.bow.until!==null&&j.bow.until>now;
 return `这一刻潮汐弱点${j.tide.element}系，${j.tide.element}系招式伤害 ×${j.tide.mult}。${bow?`羿弓开弦中，这一场伤害 ×${j.bow.mult}。`:''}${j.zaochi&&r.bosses[r.stage]?.mech==='zaochi'?(j.zaochi.phase==='shield'?`凿齿正举盾，灵宠伤害只有 ×${j.zaochi.shieldTaken}。`:'凿齿正挺矛，打中它会被反击。'):''}`;
}
/** What a place would bring if 白泽 falls: the egg for the top six, coins for all. */
type BoardPlayer={id:string;name?:string;avatarId?:string};
const ago=(ms:number)=>ms<60000?'刚刚':ms<3600000?`${Math.floor(ms/60000)} 分钟前`:ms<86400000?`${Math.floor(ms/3600000)} 小时前`:`${Math.floor(ms/86400000)} 天前`;
/** 战况（2026-12-15 用户：做好看一点）：最近几次出手一行一个，头像、谁、多久以前、带几只打的哪个首领，
 * 右边是大字伤害（九婴活动下面写功勋）；底下的条按这几条里最高的伤害比。自己的那行和打倒首领的那一下高亮。 */
function RaidFeed({raid:r,players,now}:{raid:Raid;players:readonly BoardPlayer[];now:number}){
 const rows=r.feed.filter(x=>x.damage>0).slice(0,6);
 if(!rows.length)return null;
 const jy=!!evOf(r),byId=new Map(players.map(p=>[p.id,p])),top=Math.max(...rows.map(x=>x.damage)),me=r.me?.playerId;
 return <section className="raid-feed-box" aria-label="战况"><h3>战况<small>最近 {rows.length} 次出手</small></h3>
  <ol className="raid-feed">{rows.map((x,i)=>{const boss=r.bosses[x.stage];
   return <li key={`${x.at}-${x.playerId}-${i}`} className={[x.playerId===me?'me':'',x.down?'kill':''].filter(Boolean).join(' ')||undefined}>
    <AvatarImage p={{...byId.get(x.playerId),name:x.name}} size="raid-mini"/>
    <div className="raid-feed-main">
     <p><b>{x.name}</b>{x.playerId===me&&<span className="raid-feed-tag">我</span>}<time>{ago(Math.max(0,now-x.at))}</time></p>
     <small>{x.pets} 只灵宠 → {boss?.name??'首领'}{x.down&&<em>打倒了！</em>}</small>
     <span className="raid-feed-bar" aria-hidden="true"><i style={{width:`${Math.max(4,x.damage/top*100)}%`}}/></span>
    </div>
    <div className="raid-feed-num"><strong>{count(x.damage)}</strong><small>{jy&&x.merit?`功勋 +${count(x.merit)}`:'伤害'}</small></div>
   </li>})}</ol>
 </section>;
}
function Board({raid:r,players}:{raid:Raid;players:readonly BoardPlayer[]}){
 if(!r.board.length)return <p className="pet-note">{evOf(r)?'功勋排行：还没有人打完一次，第一个打完的就是榜首。':'还没有人出手，第一个打出伤害的就是榜首。'}</p>;
 // 九婴活动按功勋排（2026-12-15），伤害照样写在名字下面
 const jy=!!evOf(r),score=(x:{damage:number;merit?:number})=>jy?x.merit??0:x.damage;
 const byId=new Map(players.map(p=>[p.id,p])),top=score(r.board[0])||1,lead=leadName(r);
 const me=r.me?.playerId,inTop=r.me&&r.me.rank<=r.board.length,tenth=r.board[r.board.length-1];
 const face=(id:string,name:string,size='')=><AvatarImage p={{...byId.get(id),name}} size={size}/>;
 // while it is on, what each place stands to win; afterwards 奖励 shows what was given
 // 宗主上榜但不领奖（2026-12-15）：宗主那一行写「宗主不领奖」，后面的人按 paid（往前顶一位）的奖励
 const chip=(paid:number|null)=>{if(!r.on)return null;if(paid===null)return <span className="raid-prize raid-host">宗主不领奖</span>;const p=rewardAt(r.reward,paid,lead);if(jy&&p.egg==='护法灵蛋')p.egg='五害灵蛋';return <span className="raid-prize">{p.egg&&<i>{p.egg}</i>}{p.coins} 灵兽币</span>};
 const podium=r.board.slice(0,3),order=[podium[1],podium[0],podium[2]].filter(Boolean);
 return <div className="raid-rank">
  <div className="raid-rank-head"><b>{jy?'功勋排行':'伤害排行'}</b><small>{r.players} 人上榜 · 出手 {r.hits} 次</small></div>
  <ol className="raid-podium">{order.map(x=><li key={x.playerId} className={'p'+x.rank+(x.playerId===me?' me':'')}>
   <span className="raid-face">{face(x.playerId,x.name)}<em>{x.rank}</em></span>
   <b>{x.name}</b><strong>{count(score(x))}</strong>{jy&&<small>伤害 {count(x.damage)}</small>}{chip(x.paid)}<i className="raid-step" aria-hidden="true"/></li>)}</ol>
  {r.board.length>3&&<ol className="raid-board" start={4}>{r.board.slice(3).map(x=><li key={x.playerId} className={x.playerId===me?'me':''}>
   <span className="raid-no">{x.rank}</span>{face(x.playerId,x.name,'raid-mini')}
   <div className="raid-who"><b>{x.name}</b><i className="raid-bar"><i style={{width:Math.max(3,score(x)/top*100)+'%'}}/></i></div>
   <div className="raid-num"><strong>{count(score(x))}</strong>{jy&&<small>伤害 {count(x.damage)}</small>}{chip(x.paid)}</div></li>)}</ol>}
  {r.me&&!inTop&&<ul className="raid-board raid-mine-row"><li className="me">
   <span className="raid-no">{r.me.rank}</span>{face(r.me.playerId,'我','raid-mini')}
   <div className="raid-who"><b>我</b><small>离第 {tenth.rank} 名还差 {count(Math.max(0,score(tenth)-score(r.me))+1)}</small></div>
   <div className="raid-num"><strong>{count(score(r.me))}</strong>{chip(r.me.paid)}</div></li></ul>}
  {r.host&&r.board.some(x=>x.playerId===r.host)&&<p className="pet-note">{r.hostMe?'你是宗主：照样上榜，但不领名次奖励，奖励往后顺延给排在你后面的人。':'宗主照样上榜，但不领名次奖励，排在宗主后面的人往前顶一位领奖。'}</p>}
  {r.excludedMe&&<p className="pet-note">宗主取消了你这次首领战的资格：不能再出手，之前打出的伤害不进排行榜、不领奖。</p>}
 </div>;
}
function Prizes({raid:r,me}:{raid:Raid;me:Raid['myPrize']}){
 const more=(x:{extra?:{kind:string;why:string}[]})=>(x.extra??[]).map(e=>`、${nameOf(e.kind)}灵蛋（${e.why}）`).join('');
 return <div className="raid-prizes"><b>{evOf(r)?`${r.eventName}结束了！按功勋发的奖励：`:'白泽被打倒了！奖励已经发出：'}</b>
  {!me&&r.hostMe&&r.board.some(x=>x.playerId===r.host)&&<p className="raid-mine">你是宗主：上榜不领奖，名次奖励已经顺延给后面的人。</p>}
  {me&&<p className="raid-mine">你第 {me.rank} 名：{me.egg?`${nameOf(me.egg.kind)}灵蛋（到背包或仓库查看）、`:''}{me.coins} 灵兽币{more(me)}。</p>}
  <ul>{(r.prizes??[]).slice(0,10).map(x=><li key={x.playerId}>第 {x.rank} 名 {x.name}：{x.egg?`${nameOf(x.egg.kind)}灵蛋 + `:''}{x.coins} 灵兽币{more(x)}</li>)}</ul></div>;
}
/** 整齐一点 (宗主 2026-12-11): a part of the 首领战 folded until tapped, like 首领战规则. */
function RaidFold({label,note,children}:{label:string;note:string;children:ReactNode}){
 const [open,setOpen]=useState(false);
 return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>{label}</b><small>{note}</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body">{children}</div>}</div>;
}
function RaidRules({raid:r}:{raid:Raid}){
 const [open,setOpen]=useState(false);
 if(r.xmas)return <RaidFold label="首领战规则" note="出手、加成和名次奖"><XmasRules raid={r}/><p className="pet-note">首领抗性：灼烧、中毒、反震这类按气血上限扣的伤害，一场最多算到直接伤害的 {Math.round(bossShare.ratio*100)}%；无视防御的招打首领最多无视 {Math.round((1-bossPierce.keep)*100)}% 防御。九卷秘术照常能用。</p></RaidFold>;
 if(r.jiuying){const t=r.jiuying.tune;return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>首领战规则</b><small>出手、功勋和奖励</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body"><p className="pet-note">五害（封豨、大风、修蛇、猰貐、凿齿）依次出场，再是九婴；金乌和九婴一起出场，出手时选打九婴还是射日，金乌没有血条，比射日伤害。九婴倒下活动就结束，马上结算；斩下的头不会长回来。首领的气血全宗门共享，按时间实时扣减。每次出手 {r.price} 灵兽币，每次最多派 {raidTeamLimit} 只。</p>
   <p className="pet-note">羿之慈心：大羿怜惜势弱的道友，出手时会暗中加持，不论灵宠强弱人人都有机会。</p>
   <p className="pet-note">阶段奖励：每倒下一位首领，这一关出过手的人各 {t.stageCoins} 灵兽币；五害的灵蛋每关 {t.stageEggs} 颗，按这一关的出手次数抽签。功勋达到 {t.milestones.join(' / ')} 各领一次奖，第一个另有天狗灵蛋。九婴倒下时按功勋发奖：{rewardRules(r.reward,leadName(r)).replace('护法灵蛋','五害灵蛋')}；另 1 颗九婴灵蛋在功勋达到 {t.lotteryMerit} 的人里抽；金乌灵蛋给射日伤害第 1 名，再抽 {t.sunLottery} 颗。宗主可以出手、也上榜，但不领名次奖励、不参加这些抽签，排在宗主后面的人往前顶一位领奖。</p></div>}</div>}
 return <div className="pet-fold"><button type="button" className="pb-toggle" aria-expanded={open} onClick={()=>setOpen(x=>!x)}><b>首领战规则</b><small>出手、结算和奖励</small><span aria-hidden="true">{open?'收起':'展开'}</span></button>
  {open&&<div className="pet-fold-body"><p className="pet-note">三大护法依次出场，都打倒以后白泽现身，四位都是 Lv.100{guardText(r)}。到了白泽这一关，三大护法会回到它身边一起上：护法各 {count(r.escortHp)} 气血，也是全宗门共享、实时扣减，倒下了就不再回来；灵宠每招随机打白泽或还没倒下的护法，打在护法身上的伤害也算进排名，但只有打在白泽身上的才扣白泽的气血。首领一招打不倒气血还有一半以上的灵宠，不会被秒杀。首领的气血全宗门共享，按时间实时扣减，谁打掉的就算谁的伤害；有人打倒首领时，别人正在打的那一场也当场停下。每次出手 {r.price} 灵兽币，不限次数；可以只派一只，每次最多派 {raidTeamLimit} 只一起上。灵宠用自己的气血，打完不会自动回满，倒下的会重伤。不限回合，从第 {raidEnrage.from} 回合起首领每回合攻击多 {Math.round(raidEnrage.per*100)}%（狂暴）。</p>
   <p className="pet-note">只有打倒白泽才发奖，按整场累计伤害排名（同样多的，先打到的在前）：{rewardRules(r.reward,leadName(r))}。时间到了白泽没倒，就没有奖励。宗主可以出手、也上榜，但不领名次奖励，排在宗主后面的人往前顶一位领奖。首领战得到的灵蛋可以孵化、喂养，不能卖。</p></div>}</div>;
}

function OwnerStart({open,busy,defaults,jiuying,xmas,kunlun=true}:{open:CardContext['open'];busy:boolean;xmas?:boolean;defaults:RaidView['defaults'];jiuying?:RaidView['jiuyingDefaults']|null;kunlun?:boolean}){
 // 宗主开启时选活动（2026-12-15）：凶水 · 九婴默认打 6 天多（最长 7 天）
 const jy=jiuying&&<button type="button" className="secondary" disabled={busy} onClick={()=>open('开启凶水 · 九婴','petRaidStart',{event:'jiuying',endAt:madridDateTime(Date.now()+(jiuying.days-1)*86400000).slice(0,10)+'T23:59',price:jiuying.price,bossHp:jiuying.bossHp},
  [{key:'endAt',label:'结束时间（最长 7 天）',type:'datetime-local'},{key:'price',label:'每次出手的灵兽币',type:'number'},{key:'bossHp',label:'九婴的气血（分九段；五害各关按默认，开打后可调）',type:'number'}],
  x=>({event:'jiuying',endAt:epoch(String(x.endAt)),price:Number(x.price),bossHp:Number(x.bossHp)}),
  '五害依次出场，再是九婴；金乌和九婴一起出场，可以选射日比伤害。排名按功勋，弱一些的道友有逆势加成；每倒下一位首领发阶段奖励，功勋到里程碑另有奖励。九婴倒下活动就结束，马上按功勋发最终奖励；时间到了九婴没倒就没有最终奖励。')}>宗主：开启凶水 · 九婴</button>;
 const xm=xmas&&<button type="button" className="primary" disabled={busy} onClick={()=>open('开启霜鹿劫礼 · 圣诞首领战','petRaidStart',{event:'xmas',price:0},
  [{key:'price',label:'每次出手的灵兽币（0 是不花）',type:'number'}],x=>({event:'xmas',price:Number(x.price)}),
  '从现在起打 8 天，第 8 天 21:00 自动结算。七关首领一个接一个，打倒一个马上来下一个；每人最多攒 10 点体力，20 分钟恢复一点，灵宠每次满血上阵、打完不受伤。出手得雪晶，在霜鹿小铺换四只圣诞灵宠，名次不发灵蛋。挂灯和抓小贼从今天起分五个晚上开放，20:00–24:00。开启后所有道友都会看到活动介绍和顶部横幅。')}>宗主：开启霜鹿劫礼（圣诞）</button>;
 if(!kunlun)return <div className="pet-actions">{xm}{jy}</div>;
 return <div className="pet-actions">{xm}{jy}<button type="button" className="secondary" disabled={busy} onClick={()=>open('开启首领战','petRaidStart',{endAt:madridDateTime(Date.now()).slice(0,10)+'T23:59',price:defaults.price,guardianHp:defaults.guardianHp,bossHp:defaults.bossHp},
  [{key:'endAt',label:'结束时间',type:'datetime-local'},{key:'price',label:'每次出手的灵兽币',type:'number'},{key:'guardianHp',label:'每位护法的气血',type:'number'},{key:'bossHp',label:'白泽的气血',type:'number'}],
  x=>({endAt:epoch(String(x.endAt)),price:Number(x.price),guardianHp:Number(x.guardianHp),bossHp:Number(x.bossHp)}),
  '三大护法依次出场，再是白泽（都是 Lv.100，白泽防御 ×3、会群攻；不会一招秒杀灵宠）。打倒白泽的那一下按伤害排名发奖；时间到了没打倒就不发奖。开启后所有球友都会看到「白泽降临」的活动介绍和顶部横幅。')}>宗主：开启首领战{jiuying?'（昆仑）':''}</button></div>;
}
/** The owner, until 白泽 falls or it is called off (also once time has run out: a later end opens it again). Each form sends
 * only what was changed: the boss's 气血 moves while goes are on, so it is never sent back unchanged. */
function OwnerTools({raid:r,boss,hp,open,busy}:{raid:Raid;boss:Raid['bosses'][number];hp:number;open:CardContext['open'];busy:boolean}){
 const endAt=madridDateTime(r.endAt).slice(0,16),guardOf=(role:string)=>(r.bosses.find(b=>b.role===role&&!b.down)??r.bosses.find(b=>b.role===role))?.guard??1;
 // 九婴活动：五害按「护法的防御倍数」调，九婴和金乌按首领的
 const harm=r.xmas?'守关':r.jiuying?'五害':'护法',guardianGuard=guardOf(harm),bossGuard=guardOf('首领'),guardiansLeft=r.bosses.some(b=>b.role===harm&&!b.down),bossHit=(r.bosses.find(b=>!b.down)??boss).boost;
 return <div className="pet-actions">
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('修改结束时间','petRaidEdit',{endAt},
   [{key:'endAt',label:'结束时间',type:'datetime-local'}],x=>({endAt:epoch(String(x.endAt))}),'改了马上生效。时间已经到了的，改到以后就重新开打。')}>宗主：修改结束时间</button>
  {(()=>{const left=r.bosses.map((b,i)=>({b,i})).filter(({b,i})=>!b.down&&!b.endless&&(!r.xmas||i===r.stage));if(!left.length)return null;
   return <button type="button" className="secondary" disabled={busy} onClick={()=>open('首领气血上限','petRaidEdit',Object.fromEntries(left.map(({b,i})=>['m'+i,b.max])),
    left.map(({b,i})=>({key:'m'+i,label:`${b.name}的气血上限（现在 ${count(b.max)}）`,type:'number' as const})),
    x=>{const maxHp:Record<string,number>={};for(const {b,i} of left){const v=Number(x['m'+i]);if(v!==b.max)maxHp[String(i)]=v}return Object.keys(maxHp).length?{maxHp}:{}},
    '改了马上生效。还没开打的首领换成新的满血；正在打的保留已经打掉的部分。打倒了的和射日不能改。')}>宗主：首领气血上限</button>})()}
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('调整首领战','petRaidEdit',{price:r.price,...(boss.endless?{}:{hp}),...(guardiansLeft?{guardianGuard}:{}),bossGuard,bossHit,atk:r.atk},
   [{key:'price',label:'每次出手的灵兽币',type:'number'},...(boss.endless?[]:[{key:'hp',label:`${boss.name}剩下的气血（上限 ${count(boss.max)}）`,type:'number'} as const]),
    ...(guardiansLeft?[{key:'guardianGuard',label:`${harm}的防御倍数（0.5–20）`,type:'number'} as const]:[]),{key:'bossGuard',label:`${r.xmas?'极夜驯鹿和雪橇':r.jiuying?'九婴和金乌':r.bosses[r.bosses.length-1].name}的防御倍数（0.5–20）`,type:'number'},{key:'bossHit',label:'首领的伤害倍数（还没倒下的都改，0.1–10）',type:'number'},{key:'atk',label:'球友灵宠的攻击加成倍数（0.5–10）',type:'number'}],
   x=>({...(Number(x.price)!==r.price?{price:Number(x.price)}:{}),...(!boss.endless&&Number(x.hp)!==hp?{hp:Number(x.hp)}:{}),
    ...(guardiansLeft&&Number(x.guardianGuard)!==guardianGuard?{guardianGuard:Number(x.guardianGuard)}:{}),...(Number(x.bossGuard)!==bossGuard?{bossGuard:Number(x.bossGuard)}:{}),...(Number(x.bossHit)!==bossHit?{bossHit:Number(x.bossHit)}:{}),...(Number(x.atk)!==r.atk?{atk:Number(x.atk)}:{})}),
   '改了马上生效。气血不改就照现在实时的算。防御、伤害和攻击倍数从下一场出手起生效，正在打的那一场照开打时的打完。')}>宗主：调整首领战</button>
  <button type="button" className="secondary" disabled={busy} onClick={()=>open('修改奖励','petRaidEdit',{coins:rewardOr(r.reward).coins.join(', '),rest:rewardOr(r.reward).rest,leadFrom:leadRanks(rewardOr(r.reward))[0],leadTo:leadRanks(rewardOr(r.reward))[1],eggFrom:rewardOr(r.reward).eggs[0],eggTo:rewardOr(r.reward).eggs[1]},
   [{key:'coins',label:'从第 1 名起每名的灵兽币（用逗号隔开，最多 50 个）'},{key:'rest',label:'再往后每人的灵兽币',type:'number'},
    {key:'leadFrom',label:`${leadName(r)}灵蛋：从第几名（不发就填 0）`,type:'number'},{key:'leadTo',label:`${leadName(r)}灵蛋：到第几名（不发就填 0）`,type:'number'},
    {key:'eggFrom',label:`${r.jiuying?'五害':'护法'}灵蛋：从第几名（不发就填 0）`,type:'number'},{key:'eggTo',label:`${r.jiuying?'五害':'护法'}灵蛋：到第几名（不发就填 0）`,type:'number'}],
   x=>({reward:{coins:coinsTyped(String(x.coins??'')),rest:Number(x.rest),eggs:[Number(x.eggFrom),Number(x.eggTo)],lead:[Number(x.leadFrom),Number(x.leadTo)]}}),
   `两种灵蛋的名次不能重叠，每人最多一颗。改了马上生效，打倒${leadName(r)}的那一刻按这里发。`)}>宗主：修改奖励</button>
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
  {evOf(r)&&<JiuyingTune raid={r} open={open} busy={busy}/>}
  <button type="button" className="ghost" disabled={busy} onClick={()=>open('结束首领战','petRaidStop',{},[],()=>({}),r.xmas?'现在就结束，不发名次奖。雪晶照样留着，小铺从现在起再开 3 天。':'现在就结束，不发奖。已经花掉的灵兽币不退。')}>宗主：结束（不发奖）</button>
 </div>;
}

/** 宗主改九婴活动的规则数字（petRaidEdit 的 tune）：只提交改过的；里程碑和各自的灵兽币用逗号隔开 */
const tuneLabels:Record<string,string>={fengxiPer:'封豨：每多一人防御降多少',fengxiFloor:'封豨：防御最低',bindEvery:'修蛇：每几招缠一次',bindRescue:'修蛇：救出要打掉被缠灵宠气血上限的几倍',
 drain:'猰貐：吸血比例',frenzyAt:'猰貐：气血低于几成噬人',frenzyHit:'猰貐：噬人伤害倍数',frenzyTaken:'猰貐：噬人挨打倍数',shieldMinutes:'凿齿：举盾、挺矛各几分钟',shieldTaken:'凿齿：举盾时灵宠伤害倍数',spearCounter:'凿齿：挺矛反击比例',
tideMult:'潮汐弱点倍数',bowNeed:'羿弓：几人蓄满',bowMinutes:'羿弓：窗口几分钟',bowMult:'羿弓：伤害倍数',edgeMax:'逆势加成最高几倍',dailyCap:'每人每天最多出手几次（0 是不限）',shareSorties:'出手次数和斗法共用出征次数（1 开，0 关）',roundCap:'每几回合首领放一次大招',roundHit:'大招打掉每只灵宠当前气血的几成（0.5 是一半）',featCount:'特攻：每小时几种（0 关掉）',featAtk:'特攻：攻击倍数',featGuard:'特攻：防御倍数',
 meritBase:'功勋保底',meritPer:'功勋：伤害那一项的系数',meritPow:'功勋：伤害的几次方（0.5 是开根号，1 是按伤害）',dailyFull:'每天前几次全额功勋',dailyLate:'之后功勋倍数',milestones:'功勋里程碑（逗号隔开）',milestoneCoins:'各里程碑的灵兽币（逗号隔开）',
 stageCoins:'阶段奖励：每人灵兽币',stageEggs:'阶段奖励：每一害灵蛋几颗',lotteryMerit:'九婴灵蛋抽签：功勋门槛',sunLottery:'金乌灵蛋：另抽几颗'};
const xmasLabels:Record<string,string>={dailyCap:'体力：最多攒几点（0 是不限出手）',regrowMinutes:'体力：几分钟恢复一点',bowNeed:'钟声：几人敲满',bowMinutes:'钟声：响几分钟',bowMult:'钟声：伤害倍数',fengxiPer:'糯团：每多一人防御降多少',fengxiFloor:'糯团：防御最低',bindEvery:'灵狸：每几招偷一次宠',bindRescue:'灵狸：抢回来要打掉被偷灵宠气血上限的几倍',shieldMinutes:'松猬：灯亮、灯灭各几分钟',shieldTaken:'松猬：灯亮时灵宠伤害倍数',spearCounter:'松猬：灯灭时漏电反击比例'};
function JiuyingTune({raid:r,open,busy}:{raid:Raid;open:CardContext['open'];busy:boolean}){
 const t=evOf(r)!.tune,keys=(r.xmas?xmasTuneKeys:Object.keys(tuneLabels)) as readonly (keyof typeof t)[],tuneLabels_=r.xmas?{...tuneLabels,...xmasLabels}:tuneLabels;
 const shown=Object.fromEntries(keys.map(k=>[k,Array.isArray(t[k])?(t[k] as number[]).join(', '):t[k]]));
 return <><button type="button" className="secondary" disabled={busy} onClick={()=>open(r.xmas?'霜鹿劫礼规则':'九婴规则','petRaidEdit',shown,keys.map(k=>Array.isArray(t[k])?{key:k,label:tuneLabels_[k]}:{key:k,label:tuneLabels_[k],type:'number' as const}),
  x=>{const tune:Record<string,unknown>={};for(const k of keys){const was=t[k];if(Array.isArray(was)){const now=coinsTyped(String(x[k]??''));if(now.join()!==was.join())tune[k]=now}else if(Number(x[k])!==was)tune[k]=Number(x[k])}return {tune}},
  '改了马上生效；机制的数字从下一场出手起按新的，正在打的那一场照开打时的打完。')}>{r.xmas?'宗主：霜鹿劫礼规则':'宗主：九婴规则'}</button>
  {r.jiuying&&<button type="button" className="secondary" disabled={busy} onClick={()=>open('收回保底功勋','petRaidEdit',{},[],()=>({floorBack:true}),'每人减去这一场拿过的保底功勋（照每次出手当时的保底和当天第几次算），不到 0 的按 0。再点一次只收之后新拿的。打伤害得来的功勋不动；里程碑已经发的灵兽币和灵蛋不收回。')}>宗主：收回保底功勋</button>}</>;
}

/** One go in the boss view. `live`: on the server's clock, the boss's 气血 being everyone's at that moment, and stopping
 * where the boss fell, whoever brought it down. Otherwise a replay of a finished go, as far as it counted. */
/** `after`: one's own live go that the server has since settled, shown at its end with what it really did. */
type StageProps={go:Live|Log;raid:Raid;live?:boolean;/** 宗主观战: whose go this is; 「退出观战」 any time */watch?:string;after?:{dealt:number|null;won:boolean;fellByOther:boolean;/** 霜鹿劫礼：雪晶和礼盒 */loot?:string};
 /** 自己正在打的这一场：跳过，马上结算 */onSkip?:()=>Promise<unknown>;onClose:()=>void};
/** 外面那一页重画时画面不跟着重画：只看这几样有没有变。onClose 每次是新的箭头函数，但同一个画面（key 是这一场的编号）关的总是同一场。 */
const sameStage=(a:StageProps,b:StageProps)=>a.go===b.go&&a.raid===b.raid&&a.live===b.live&&a.watch===b.watch&&!a.onSkip===!b.onSkip
 &&a.after?.dealt===b.after?.dealt&&a.after?.won===b.after?.won&&a.after?.fellByOther===b.after?.fellByOther&&a.after?.loot===b.after?.loot;
const RaidStage=memo(function RaidStage({go,raid:r,live,watch,after,onSkip,onClose}:StageProps){
 const [skipping,setSkipping]=useState(false);
 const skip=async()=>{if(!onSkip||skipping)return;setSkipping(true);try{await onSkip()}catch{setSkipping(false)/* the page shows the server's message */}};
 const now=useServerClock(r.asOf,live?250:0);
 const ok=go.v<=raidRulesVersion,line=useMemo(()=>ok?timelineOf(go as RaidGo):null,[go,ok]);
 // 画面上的「本场伤害」（2026-12-15 用户：攻击到 boss 身上可以看到造成了多少伤害）：每一招以后这一场自己累计打掉多少，首领和护法都算
 const sums=useMemo(()=>(line?.events??[]).reduce<number[]>((out,e)=>[...out,(out.at(-1)??0)+Math.max(0,e.delta)+(e.esc??[]).reduce((n,x)=>n+Math.max(0,x),0)],[]),[line]);
 const frame=useRef<HTMLIFrameElement>(null),[ready,setReady]=useState(false),[flat,setFlat]=useState(false),[local,setLocal]=useState(0);
 const post=useCallback((m:unknown)=>frame.current?.contentWindow?.postMessage(m,location.origin),[]);
 // 每走一下表只算一次全宗气血，后面的伤害也用这一份
 const stageAt=go.stage,boss=r.bosses[stageAt],proj=useMemo(()=>live?projected(r,now):null,[live,r,now]);
 // 射日没有血条（2026-12-15）：画面显示这一场自己的累计伤害，不按全宗的气血
 const endless=!!boss?.endless;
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
  post({type:'raid:init',boss:{name:boss?.name??go.boss.name,max:go.boss.max,hp:live&&proj&&!endless?proj.hp:start.boss,guard:goGuard(go),role:boss?.role??'首领',...jiuyingLook(r,go)},
   team:go.team.map((f,i)=>({name:f.name||label(f.kind),max:f.max,hp:start.team[i]})),escorts:(go.escorts??[]).map((f,i)=>({name:f.name,max:f.max,hp:live&&proj?proj.escorts[i]??f.hp:start.escorts?.[i]??f.hp})),stages:r.bosses.map((b,i)=>({name:b.name.slice(-2),done:i<stageAt,now:i===stageAt})),note:live?'实时':'回放',dealt:first?sums[first-1]:0});
 },[ready]); // eslint-disable-line react-hooks/exhaustive-deps
 // a replay steps on by itself
 useEffect(()=>{if(live||!ready||!line||local>=total)return;const t=setTimeout(()=>setLocal(x=>x+1),local?raidStepMs(line.steps[local-1]):900);return()=>clearTimeout(t)},[live,ready,line,local,total]);
 // send what is due: live, the boss's 气血 is everyone's at that moment
 useEffect(()=>{if(!ready||!line)return;
  while(sent.current<shown){const s=line.steps[sent.current++];
   const at=live&&proj&&!endless?raidProject(boss.hp,boss.max,onStage(r),line.events[sent.current-1].t,escortsAt(r),projOpts(r)):null;
   const hp=at?{...s.hp,boss:at.hp,...(s.hp.escorts?{escorts:at.escorts}:{})}:s.hp;
   post({type:'raid:step',step:{...s,hp,...moveLook(s,go),dealt:sums[sent.current-1]}});post({type:'raid:rage',rage:Math.round(rageOf(s.round)*100)})}
  // the boss's 气血 is everyone's: it moves between one's own moves too, and falls here whoever brought it down
  if(live&&proj&&!endless)post({type:'raid:boss',hp:proj.hp,...(go.escorts?.length?{escorts:proj.escorts}:{}),...(proj.fell&&proj.fell.goId!==go.id?{note:'被同门打倒了'}:{})});
  if(over)post({type:'raid:end',won:after?after.won:live?proj?.fell?.goId===go.id:!!(go as Log).won,dealt:after?.dealt??(live&&proj?projectedDealt(go,now,proj):go.dealt)});
 },[ready,line,shown,over,live,proj?.hp]); // eslint-disable-line react-hooks/exhaustive-deps
 const step=shown>0&&line?line.steps[shown-1]:null,dealt=after?.dealt??(live&&proj?projectedDealt(go,now,proj):go.dealt);
 const fellBy=live&&proj?.fell&&r.stage===stageAt?proj.fell:null;
 // 宗主 2026-12-11: the fight fills the screen, no words over it and no way out until it is over; then only the result
const head=after?.won?`打倒了${boss.name}！`:after?.fellByOther?`${boss.name}被同门打倒了`:fellBy?(fellBy.goId===go.id?`打倒了${boss.name}！`:`${boss.name}被同门打倒了`)
  :live?'全队倒下':(go as Log).won?`打倒了${go.boss.name}！`:`对${go.boss.name}`;
 // 假驯鹿被打倒：先让画面露出真身，再出结果
 const duck=!!r.xmas&&go.boss.mech?.kind==='decoy'&&(after?.won||after?.fellByOther||!!fellBy||!live&&!!(go as Log).won);
 const host=useSyncExternalStore(noStore,()=>document.body,()=>null);
 useEffect(()=>{const root=document.documentElement,was=root.style.overflow;root.style.overflow='hidden';return()=>{root.style.overflow=was}},[]);
const src=`/lingchong/raid.html?v=6&boss=${bossModel(r,go)}&team=${go.team.map(f=>`${f.kind}:${f.stage}`).join(',')}${go.escorts?.length?`&esc=${go.escorts.map(f=>f.kind).join(',')}`:''}${r.event==='jiuying'?`&ev=jiuying&mech=${boss?.mech??''}`:r.xmas?`&ev=xmas&mech=${go.boss.mech?.kind??''}&bs=${go.stage===5?'adult':'ascend'}&tier=${r.stage===stageAt?r.xmas.tree.tier:0}${go.snow?'&hat=1':''}`:''}`;
 if(!host)return null;
 return createPortal(<div className="raid-full" role="dialog" aria-modal="true" aria-label={watch?`观战：${watch}`:live?'首领战':'首领战回放'}>
  {!flat&&line&&<iframe ref={frame} src={src} title="首领战"/>}
  {flat&&line&&!over&&<p className="raid-flat" aria-live="polite">{step?raidCaption(step,go):'…'}</p>}
  {!live&&line&&!over&&<button type="button" className="raid-skip" onClick={()=>setLocal(total)}>跳过</button>}
  {live&&!watch&&onSkip&&line&&!over&&<button type="button" className="raid-skip" disabled={skipping} onClick={()=>void skip()}>{skipping?'结算中…':'跳过'}</button>}
  {watch&&!over&&<button type="button" className="raid-skip" onClick={onClose}>{`观战 ${watch} · 退出`}</button>}
  {(over||!line)&&<div className={'raid-result'+(duck?' late':'')}>
   {line?<><b>{duck?'哪来的驯鹿，原来是密探灵鸭！':head}</b><strong>{count(live?dealt:go.dealt)}</strong><small>这次的伤害</small>{after?.loot&&<em className="raid-loot">{after.loot}</em>}</>:<b>规则刚更新，刷新页面再看</b>}
   <button type="button" className="primary" onClick={onClose}>返回</button>
  </div>}
 </div>,host);
},sameStage);
const noStore=()=>()=>{};
/** 九婴活动的画面按首领真正的新灵宠编号加载模型（public/lingchong/pets 已有），占位灵宠只管数值；昆仑照旧用首领自己的 */
function bossModel(r:Raid,go:Live|Log){if(r.xmas)return go.boss.mech?.kind==='decoy'?'polardeer':go.boss.kind;const id=r.event==='jiuying'?r.bosses[go.stage]?.id:undefined;return id&&/^[a-z]+$/.test(id)?id:go.boss.kind}
/** 九婴活动这一场开打时的样子，画面顶上标出来：潮汐、凿齿的姿态、九婴和金乌不吃控制、逆势加成、羿弓；九婴的九个头各是水还是火；射日没有血条 */
function jiuyingLook(r:Raid,go:Live|Log){
 const m=go.boss.mech;if(!m)return {};
 if(r.xmas){const on=m.phase==='shield',ends=!!r.bosses[go.stage]?.endless;
  const tags=[m.phase?(on?'灯亮着':'灯灭了'):'',r.stage===go.stage&&r.xmas.tree.tier?`圣诞树亮 ${r.xmas.tree.tier} 层`:'',m.steady?'不吃控制、克制':'',go.edge&&go.edge>1?`大羿加持 ×${go.edge}`:'',go.bow?`钟声 ×${r.xmas.tune.bowMult}`:'',go.bell?'铃铛':''].filter(Boolean);
  return {mech:m.kind,tags,...(m.phase?{lamp:on}:{}),...(ends?{endless:true,start:go.boss.hp}:{})}}
 const tags=[m.tide?`潮汐 ${m.tide} ×${m.tideMult??1}`:'',m.phase==='shield'?'举盾':m.phase==='spear'?'挺矛':'',m.steady?'不吃控制、克制':'',go.edge&&go.edge>1?`大羿加持 ×${go.edge}`:'',go.bow?`羿弓 ×${r.jiuying?.tune.bowMult??2}`:''].filter(Boolean);
 return {mech:m.kind,tags,...(m.heads?{heads:m.heads}:{}),...(r.bosses[go.stage]?.endless?{endless:true,start:go.boss.hp}:{})};
}
/** The 防御倍数 a go was fought with: the boss's defence over its own kind's at that level. */
const goGuard=(go:Live|Log)=>{const own=petDefense(go.boss.kind,'ascend',go.boss.level);return Math.round((go.boss.defense??own)/own*10)/10};
/** 「，白泽防御 ×3」 and the like, from what the owner has set now. */
function guardText(r:Raid){
 const g=r.bosses.find(b=>b.role==='护法')?.guard??1,lead=r.bosses[r.bosses.length-1];
 return `${g!==1?`，护法防御 ×${g}`:''}${lead&&lead.guard!==1?`，${lead.name}防御 ×${lead.guard}`:''}${r.atk!==1?`，球友灵宠攻击 ×${r.atk}`:''}`;
}
/** What one's own go has taken off the boss so far, on the clock. */
function projectedDealt(go:Live|Log,t:number,p:ReturnType<typeof projected>){
 const line=timelineOf(go as RaidGo),until=p.fell&&p.fell.t<t?p.fell.t:t;
 const due=line.events.filter(e=>e.t<=until);
 // 打在白泽身上的最多是它这一场开打时的气血；打在护法身上的另算
 return Math.min(go.boss.hp,due.reduce((n,e)=>n+Math.max(0,e.delta),0))+due.reduce((n,e)=>n+(e.esc??[]).reduce((m,x)=>m+Math.max(0,x),0),0);
}
/** How a move looks in the boss view: its 五行 (a 秘术 by its own) and whether it comes big. */
function moveLook(s:RaidStep,go:Live|Log){
 if(s.move==='pearlCounter')return {el:'通用',big:false};
 const kind=s.by===0?go.team[s.pet]?.kind:s.foe?go.escorts?.[s.foe-1]?.kind:go.boss.kind,art=s.move&&Object.hasOwn(petArts,s.move)?petArts[s.move as ArtId]:s.by===0&&s.move?go.team[s.pet]?.sheet?.[s.move as ArtId]:undefined;
 return {el:(art&&'element' in art?art.element:undefined)??s.plate??(kind?battleElementAt(kind,go.bv):undefined)??'通用',big:!!art||s.move==='xdSleigh'};
}
function raidCaption(s:RaidStep,log:Live|Log){
 const pearlNote=s.note&&/逆潮珠|醒珠/.test(s.note)?`（${s.note}）`:'';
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
  return `第 ${s.round} 回合：${boss}放出「${s.name}」，攻击全队${rage}${pearlNote}${avoided.length?'，'+avoided.join('、'):''}${s.down?.length?`，${s.down.map(pet).join('、')}倒下了`:''}。`;
 }
 if(s.by===1)return `第 ${s.round} 回合：${boss}对${pet(s.targets?.[0]??0)}使出「${s.name}」${s.note?.includes('白泽图')?'（'+s.note+'）':pearlNote}${dealt?`：${dealt}`:''}${rage}${s.down?.length?`，${pet(s.down[0])}倒下了`:''}。`;
 const book=s.note&&(s.note.includes('白泽图')||s.move==='jade'&&s.plate)?'（'+s.note+'）':pearlNote;
 const at=s.target!==undefined?`对${foe(s.target)}`:'';
 return `第 ${s.round} 回合：${pet(s.pet)}${at}使出「${s.name}」${book}${dealt?`：${dealt}`:''}${s.heal?`，回复 ${s.heal}`:''}${s.bossDown?`，${foe(0)}倒下了！`:s.foeDown?`，${foe(s.foeDown)}倒下了`:''}。`;
}
