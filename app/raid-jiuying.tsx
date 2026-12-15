'use client';
import type {CSSProperties} from 'react';
import {breathOf,headsOf} from '../lib/domain/pet-raid-events';
import {petInfo} from '../lib/domain/pet-catalog';
import {PetMark} from './pet-mark';
import type {RaidStoryRaid as Raid} from './raid-story';
import './raid-jiuying.css';

/** 凶水 · 九婴的首领战卡片（docs/PET_RAID.md，2026-12-15 宗主）：关卡路线、这一关的机制此刻怎样、潮汐和羿弓、自己的功勋和里程碑、
 * 阶段奖励、射日伤害榜和结算抽签。数据都来自 petRaidView 的 jiuying（lib/domain/pet-raid.ts），首领气血按时间算好了再传进来。
 * 别人的队伍强度不显示，逆势加成只估自己这一队的。 */
type Jiuying=NonNullable<Raid['jiuying']>;
type Boss=Raid['bosses'][number];
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(Math.max(0,Math.round(n)));
/** 「2 天 5 小时」「3 小时 10 分」「12 分钟」 */
export function dur(ms:number){
 if(ms<=0)return '马上';
 const m=Math.ceil(ms/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;
 return d?`${d} 天${h?` ${h} 小时`:''}`:h?`${h} 小时${mm?` ${mm} 分`:''}`:`${mm} 分钟`;
}
/** 五行的颜色：潮汐、吐息、九首都用 */
export const elementColor:Record<string,string>={水:'#2f7fd6',火:'#e0532f',风:'#2fa87a',土:'#b07a2e',雷:'#c99a00'};
const elStyle=(el:string)=>({'--el':elementColor[el]??'#6a7690'}) as CSSProperties;
/** 首领的图：九婴活动按新灵宠的编号（public/lingchong/icons 已有图），占位灵宠只管数值；昆仑照旧 */
export function BossFace({boss,size='ring'}:{boss:Pick<Boss,'kind'|'name'>&{id?:string};size?:'ring'|'entry'|'big'}){
 const id=boss.id&&/^[a-z]+$/.test(boss.id)?boss.id:null;
 if(!id)return <PetMark kind={boss.kind} stage="ascend" size={size==='big'?'ring':size}/>;
 // eslint-disable-next-line @next/next/no-img-element -- 和 PetMark 一样的小图标，Workers 构建没有图片优化
 return <img className={'pet-mark pet-mark-'+(size==='big'?'ring jy-face-big':size)} src={`/lingchong/icons/${id}-ascend.webp`} alt="" title={boss.name} loading="lazy" decoding="async" width={96} height={96}/>;
}
/** 灵蛋叫什么：按真正发的灵宠的全名（新灵宠进图鉴以前是占位灵宠） */
const eggName=(kind:string)=>`${petInfo(kind)?.label??petInfo(kind)?.name??'灵宠'}灵蛋`;

/** 九婴此刻还剩几个头：现在这一关是九婴就按算好的气血，不然按存下的 */
export function headsNow(r:Raid,hp:number){
 const i=r.bosses.findIndex(b=>b.mech==='jiuying'),b=r.bosses[i];
 if(!b)return 0;
 return i===r.stage?headsOf(hp,b.max):b.down?0:headsOf(b.hp,b.max);
}
/** 九个头摆成扇形：从外往里斩（序号 8 最外，先斩），左右交替，和 3D 画面里斩头的次序一样 */
const fanOrder=[8,6,4,2,0,1,3,5,7];
export function HeadsFan({list,alive}:{list:readonly string[];alive:number}){
 const n=list.length,mid=(n-1)/2;
 return <ol className="jy-heads" aria-label={`九首还剩 ${alive} 个`}>{fanOrder.filter(i=>i<n).map((i,k)=>{const up=i<alive,next=up&&i===alive-1;
  return <li key={i} className={(up?'up':'cut')+(next?' next':'')} style={{...elStyle(list[i]),'--tilt':`${(k-mid)*9}deg`,'--lift':`${Math.abs(k-mid)*3}px`} as CSSProperties}>
   <span>{up?list[i]:'断'}</span></li>})}</ol>;
}

/** 关卡路线：五害、九婴、射日，倒下的打勾，现在这一关亮起来 */
export function JiuyingTrack({raid:r}:{raid:Raid}){
 const sunOn=!!r.jiuying?.sunOpen;
 return <ol className="jy-track">{r.bosses.map((b,i)=><li key={i} className={b.down?'down':(i===r.stage||sunOn&&b.endless)&&!r.wonAt?'now':''}>
  <BossFace boss={b} size="entry"/><small>{b.name}</small></li>)}</ol>;
}

/** 现在这一关：首领、气血（九婴分九段，射日没有血条）和它的机制此刻的状态 */
export function JiuyingBoss({raid:r,hp,now,fell}:{raid:Raid;hp:number;now:number;fell:boolean}){
 const j=r.jiuying as Jiuying,b=r.bosses[r.stage],t=j.tune;
 if(!b)return null;
 const down=b.down||fell,share=Math.max(0,Math.min(100,hp/b.max*100));
 const heads=b.mech==='jiuying'?headsOf(hp,b.max):0;
 return <div className={'jy-boss jy-'+(b.mech??'')}>
  <div className="jy-boss-head"><BossFace boss={b} size="big"/>
   <div><b>{b.name}</b><small>{b.role==='五害'?`五害 · 第 ${r.stage+1} 关`:b.role==='首领'?'凶水之主':'隐藏关'} · Lv.{b.level}{b.guard!==1?` · 防御 ×${b.guard}`:''}{b.aoe?` · 每 ${b.aoe} 招${b.aoeName??'群攻'}`:''}</small>
    {b.endless?<p className="jy-endless">射日：没有血条，伤害照算，比射日伤害打到活动结束</p>
     :<><div className={'jy-hp'+(b.mech==='jiuying'?' nine':'')+(b.mech==='yayu'?' frenzy-mark':'')} style={b.mech==='yayu'?{'--mark':`${t.frenzyAt*100}%`} as CSSProperties:undefined}><i style={{width:share+'%'}}/></div>
      <small>{down?`已被打倒${b.downByName?`（最后一击：${b.downByName}）`:''}`:`气血 ${count(hp)} / ${count(b.max)}${b.mech==='jiuying'?` · ${heads} 首`:''}`}</small></>}
   </div></div>
  {!down&&<Mech raid={r} boss={b} hp={hp} now={now} heads={heads}/>}
 </div>;
}
function Mech({raid:r,boss:b,hp,now,heads}:{raid:Raid;boss:Boss;hp:number;now:number;heads:number}){
 const j=r.jiuying as Jiuying,t=j.tune;
 switch(b.mech){
  case 'fengxi':return <div className="jy-mech"><b>封豨破甲</b>
   <div className="jy-big"><strong>防御 ×{j.fengxi.guard}</strong><small>已有 {j.fengxi.players} 位道友出过手</small></div>
   <p>每多一位出过手的道友，防御永久降 {j.fengxi.per}，最低 ×{j.fengxi.floor}。还没出过手的道友上一次场，封豨就更好打。</p></div>;
  case 'dafeng':return <div className="jy-mech"><b>摧屋狂风</b>
   <p>每 {b.aoe??3} 招刮一阵狂风，打到全队，并把我方出手顺序打乱（速度慢的灵宠不吃亏，也可能抢到先手）。</p></div>;
  case 'xiushe':return <div className="jy-mech"><b>修蛇缠绕</b>
   <p>每 {t.bindEvery} 招缠住一只灵宠，它轮到时动弹不得；同伴打修蛇累计到它气血上限的 {t.bindRescue} 倍，就把它救出来。多派几只灵宠，好互相解救。</p></div>;
  case 'yayu':{const on=hp<b.max*t.frenzyAt;return <div className={'jy-mech'+(on?' hot':'')}><b>猰貐 · {on?'噬人':'吸血'}</b>
   <div className="jy-big"><strong>{on?'噬人中':'吸血中'}</strong><small>{on?`它的伤害 ×${t.frenzyHit}，挨打也 ×${t.frenzyTaken}`:`气血不到 ${Math.round(t.frenzyAt*100)}% 就进入噬人`}</small></div>
   <p>每招按打掉灵宠的气血回 {Math.round(t.drain*100)}%，全宗共享的气血会回升。噬人时它更狠，也更怕打。</p></div>}
  case 'zaochi':{const z=j.zaochi;if(!z)return null;const shield=z.phase==='shield';
   return <div className={'jy-mech '+(shield?'shield':'spear')}><b>凿齿 · {shield?'举盾':'挺矛'}</b>
    <div className="jy-big"><strong>{shield?'举盾':'挺矛'}</strong><small>{dur(z.next-now)}后换成{shield?'挺矛':'举盾'}</small></div>
    <p>{shield?`举盾时灵宠伤害只有 ×${z.shieldTaken}，不如等它换成挺矛再出手。`:`挺矛时伤害全额，但每次打中它，会被反击伤害的 ${Math.round(z.spearCounter*100)}%（气血一半以上的灵宠不会被打倒）。`}</p></div>}
  case 'jiuying':{const h=j.heads;if(!h)return null;
   return <div className="jy-mech"><b>九首</b>
    <HeadsFan list={h.list} alive={heads}/>
    <div className="jy-big"><strong>还剩 {heads} / {h.total} 首</strong><small style={elStyle(breathOf(h.list,heads))}>吐息：<em className="jy-el">{breathOf(h.list,heads)}</em>系</small></div>
    <p>每斩下一首就是一段气血，斩下的头不会再长回来。九婴每 {b.aoe??3} 招吐息打到全队，用剩下的头里占多数的那一系，按五行克制伤灵宠。</p>
    <p className="jy-regrow">九婴倒下活动就结束，马上按功勋和射日伤害发奖。</p></div>}
  case 'sun':return <div className="jy-mech sun"><b>射日</b>
   <div className="jy-big"><strong>{j.sun.me?`我的射日伤害 ${count(j.sun.me.damage)}`:'还没射过'}</strong><small>{j.sun.me?`第 ${j.sun.me.rank} 名`:'金乌不倒，伤害照算'}</small></div>
   <p>九婴伏诛，金乌当空。它没有血条，永远不倒；射日伤害第 1 名得一颗金乌灵蛋，其余射过的道友再抽 {t.sunLottery} 颗。</p></div>;
  default:return null;
 }
}

/** 特攻（2026-12-15 宗主，改成每小时换）：这一小时抽到的灵宠，带上阵攻防都更高；整点换（马德里时区和整点对齐） */
export function JiuyingFeatured({raid:r,now}:{raid:Raid;now:number}){
 const f=(r.jiuying as Jiuying).featured;
 if(!f.kinds.length)return null;
 return <div className="jy-feat"><div className="jy-feat-head"><b>本小时特攻</b><small>每个整点换 · 还有 {Math.max(1,Math.ceil((Math.floor(now/3600000)*3600000+3600000-now)/60000))} 分钟</small></div>
  <ul>{f.kinds.map(k=>{const p=petInfo(k);return <li key={k} style={elStyle(p?.element??'')}><PetMark kind={k} stage="adult" size="ring"/><b>{p?.label??k}</b>{p?.element&&<i>{p.element}</i>}</li>})}</ul>
  <p className="jy-feat-buff"><span>攻击 ×{f.atk}</span><span>防御 ×{f.guard}</span><small>带它们上阵就有</small></p></div>;
}

/** 凶水潮汐和羿弓：两块并排 */
export function JiuyingTide({raid:r,now}:{raid:Raid;now:number}){
 const j=r.jiuying as Jiuying,bow=j.bow,on=bow.until!==null&&bow.until>now;
 return <div className="jy-tiles">
  <div className="jy-tile jy-tide" style={elStyle(j.tide.element)}><small>凶水潮汐</small>
   <b>弱点 <em className="jy-el">{j.tide.element}</em> 系</b><span>{j.tide.element}系招式伤害 ×{j.tide.mult}</span><small>{dur(j.tide.next-now)}后换</small></div>
  <div className={'jy-tile jy-bow'+(on?' on':'')}>
   {on?<><small>羿弓开弦中</small><b>全员伤害 ×{bow.mult}</b><span>还剩 {dur(bow.until!-now)}</span><small>{bow.lastByName?`${bow.lastByName}拉满了弓`:'速来出手'}</small></>
    :<><small>羿弓蓄力</small><b>{bow.charge} / {bow.need} 人</b><i className="jy-meter"><i style={{width:Math.min(100,bow.charge/bow.need*100)+'%'}}/></i>
     <small>{bow.charged?'你已经添过力了':'出手一次就添一分力'}；蓄满后 {bow.minutes} 分钟全员伤害 ×{bow.mult}</small></>}
  </div>
 </div>;
}

/** 自己的功勋、今天第几次、里程碑进度；逆势加成只估自己 */
export function JiuyingMerit({raid:r}:{raid:Raid}){
 const j=r.jiuying as Jiuying,m=j.mine,ms=m.milestones,top=ms[ms.length-1]?.at??1,next=ms.find(x=>!x.got);
 return <div className="jy-merit">
  <div className="jy-merit-head"><small>我的功勋</small><strong>{count(m.merit)}</strong>
   <span>今天出手 {m.today} 次{m.today<m.dailyFull?`，还有 ${m.dailyFull-m.today} 次全额`:`，之后功勋 ×${m.dailyLate}`}{m.edge!==null&&m.edge>1?` · 上一次有大羿加持 ×${m.edge}`:''}</span></div>
  {ms.length>0&&<div className="jy-miles"><i className="jy-meter"><i style={{width:Math.min(100,m.merit/top*100)+'%'}}/></i>
   <ol>{ms.map(x=><li key={x.at} className={x.got?'got':''} style={{left:Math.min(100,x.at/top*100)+'%'}}><span>{count(x.at)}</span></li>)}</ol></div>}
  <ul className="jy-mile-list">{ms.map(x=><li key={x.at} className={x.got?'got':''}>
   <b>{count(x.at)}</b><span>{[x.coins?`${x.coins} 灵兽币`:'',x.egg?eggName(x.egg):''].filter(Boolean).join(' + ')}</span>
   {x.egg&&<PetMark kind={x.egg} stage="baby" size="entry"/>}<em>{x.got?'已领':next===x?`还差 ${count(x.at-m.merit)}`:''}</em></li>)}</ul>
 </div>;
}
/** 出手前：这一队的逆势加成预估（按全宗其他参战队伍强度的中位数，服务器开打时照这个算；别人的强度不显示） */
/** 羿之慈心按功勋名次：第 1 名没有，从第 2 名起越往后越高（2026-12-15） */
export function EdgeEstimate({raid:r,team}:{raid:Raid;team:readonly unknown[]}){
 const j=r.jiuying as Jiuying;if(!team.length)return null;
 const edge=j.mine.edgeNow;
 if(edge<=1)return null;
 return <p className="jy-edge up">这一次出手有大羿加持 <strong>×{edge}</strong><small>大羿怜惜势弱的道友，暗中相助</small></p>;
}

/** 射日（2026-12-15 用户：金乌排行榜也搞出来，同时打，九婴没了就结束活动）：金乌和九婴一起出场，射日伤害榜放在功勋榜旁边 */
export function JiuyingSun({raid:r}:{raid:Raid}){
 const j=r.jiuying as Jiuying,sun=j.sun,b=r.bosses.find(x=>x.endless),t=j.tune;
 if(!b||!j.sunOpen&&!sun.board.length&&!r.bosses[r.stage]?.endless)return null;
 return <div className="jy-records jy-sun">
  <div className="jy-boss-head"><BossFace boss={b} size="entry"/><div><b>射日 · {b.name}</b>
   <small>{j.sunOpen?'和九婴同时出场，出手时选射日':'射日伤害榜'} · 没有血条，永远不倒</small></div></div>
  <div className="jy-big"><strong>{sun.me?`我的射日伤害 ${count(sun.me.damage)}`:'还没射过'}</strong><small>{sun.me?`第 ${sun.me.rank} 名`:'伤害照算功勋'}</small></div>
  <p>射日伤害第 1 名得一颗{b.name}灵蛋，其余射过的道友再抽 {t.sunLottery} 颗。九婴倒下活动就结束，射日也一起停。</p>
  {/* 宗主上榜不领奖（2026-12-16 用户：宗主也不领金乌蛋）：射日榜照样有宗主，金乌灵蛋顺延给后面的人 */}
  {r.host&&sun.board.some(x=>x.playerId===r.host)&&<p className="pet-note">{r.hostMe?'你是宗主：照样上射日榜，但不领也不抽金乌灵蛋，顺延给后面的人。':`宗主照样上射日榜，但不领也不抽${b.name}灵蛋，第 1 名的蛋顺延给后面的人。`}</p>}
  <b>射日伤害榜</b>{sun.board.length?<ol>{sun.board.map(x=><li key={x.playerId} className={x.playerId===sun.me?.playerId?'mine':''}><span>{x.rank}</span><b>{x.name}{x.playerId===r.host&&<small className="raid-prize raid-host">宗主不领蛋</small>}</b><strong>{count(x.damage)}</strong></li>)}
   {sun.me&&sun.me.rank>sun.board.length&&<li className="mine"><span>{sun.me.rank}</span><b>我</b><strong>{count(sun.me.damage)}</strong></li>}</ol>:<p className="pet-note">还没有人射日，第一个出手的就是榜首。</p>}
 </div>;
}

/** 阶段奖励和结算抽签（射日伤害榜在 JiuyingSun） */
export function JiuyingRecords({raid:r}:{raid:Raid}){
 const j=r.jiuying as Jiuying;
 return <>
  {j.stageRewards.length>0&&<div className="jy-records"><b>阶段奖励</b><ul>{j.stageRewards.map(x=>{const b=r.bosses[x.stage];return <li key={x.stage} className={x.mine?'mine':''}>
   {b&&<BossFace boss={b} size="entry"/>}<div><b>{x.name}倒下</b><small>{x.players} 人各 {x.coins} 灵兽币{x.mine?'（有你）':''}</small>
    {x.eggs.length>0?<small>抽中灵蛋：{x.eggs.map(e=>`${e.name}（${eggName(e.kind)}）`).join('、')}</small>:b?.role==='五害'?<small>灵蛋按这一关出手次数抽签</small>:null}</div></li>})}</ul></div>}
  {j.lottery.length>0&&<div className="jy-records"><b>结算抽签</b><ul>{j.lottery.map((x,i)=><li key={i}><PetMark kind={x.kind} stage="baby" size="entry"/><div><b>{x.name}</b><small>{eggName(x.kind)} · {x.why}</small></div></li>)}</ul></div>}
 </>;
}
