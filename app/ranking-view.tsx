'use client';
import Disclosure from './disclosure';
import type {ClubData} from '../lib/contracts/club';
import {Avatar} from './avatar';
import {memo,useMemo,useRef,useState,type RefObject} from 'react';
import {ChevronDown,LocateFixed} from 'lucide-react';
import RealmBadge,{PlacementBadge} from './realm-badge';
import {realms} from '../lib/domain/realm-rating';
import RealmHistoryButton from './realm-history-button';
import {QuarterPicker,YearPicker} from './month-picker';
import {rankingQuarter,quarterLabel} from '../lib/ranking-quarter';
import {seasonPointsPolicy,winningStreakBonus} from '../lib/domain/season-points';
import {pointsBreakdown,type BreakdownRow} from '../lib/client/ranking-breakdown';
import {TalismanSeal} from './talismans';
import FeatureGuide from './feature-guide';
import RankingPodium from './ranking-podium';
import './ranking-view.css';
import AliasNote from './alias-note';

type BoardRow=ClubData['quarterlyLeaderboard'][number];
type Player=ClubData['players'][number];
type Stat=ClubData['social']['stats'][number];

const signed=(n:number)=>(n>0?'+':'')+n;

export default function RankingView({data,period,setPeriod,onProfile,rankingPeriod='quarterly',setRankingPeriod,rankingFormat='all',setRankingFormat,year=Number(period.slice(0,4)),setYear}:any) {
 const [detailed,setDetailed]=useState(false);
 const annual=rankingPeriod==='annual',singles=rankingFormat==='singles';
 const quarter=rankingQuarter(period);
 const pendingPeriod=annual?data.rankingYear!==year:data.rankingQuarter!==quarter;
 // Singles and doubles scores are displayed on separate boards.
 const rows:BoardRow[]=pendingPeriod?[]:((singles?(annual?data.singlesAnnualLeaderboard:data.singlesQuarterlyLeaderboard):(annual?data.annualLeaderboard:data.quarterlyLeaderboard))??[]);
 const myRow=rows.find(r=>r.playerId===data.me.playerId);
 const myRowRef=useRef<HTMLDivElement>(null),cardRef=useRef<HTMLElement>(null);
 const locateMe=()=>{
  const target=myRowRef.current;
  if(!target)return;
  // 先让屏幕外的行都按实际高度排好（ranking-view.css），否则会停偏；滚完再放开。
  const card=cardRef.current;
  card?.classList.add('rv-all-rows');setTimeout(()=>card?.classList.remove('rv-all-rows'),1500);
  target.focus({preventScroll:true});
  target.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});
 };
 const scope=annual?year+'年':quarterLabel(quarter);
 const rule=data.seasons.find((s:any)=>s.id===period)?.rules??data.settings.rules;
 const leaders=rows.filter(r=>(r.games>0||r.points>0)&&r.rank<=3).slice(0,3);
 const upsets=[...seasonPointsPolicy.upsets].sort((x,y)=>x.gap-y.gap);
 return <>
  <div className="heading rv-heading">
   <div className="rv-title"><h1>{(annual?'年度':'季度')+(singles?'单打榜':'双打榜')}</h1></div>
   <div className="rv-period-switch" role="group" aria-label="排行榜周期"><button type="button" aria-pressed={!annual} onClick={()=>setRankingPeriod?.('quarterly')}>季度榜</button><button type="button" aria-pressed={annual} onClick={()=>setRankingPeriod?.('annual')}>年度榜</button></div>
   <div className="rv-period-switch rv-format-switch" role="group" aria-label="排行榜类型"><button type="button" aria-pressed={!singles} onClick={()=>setRankingFormat?.('all')}>双打榜</button><button type="button" aria-pressed={singles} onClick={()=>setRankingFormat?.('singles')}>单打榜</button></div>
   {/* Three rows: title and period, format and the two actions, then the date picker. */}
   <div className="rv-control-actions"><button type="button" className="ghost" aria-pressed={detailed} onClick={()=>setDetailed(!detailed)}>{detailed?'简洁排名':'详细数据'}</button><FeatureGuide topic={annual?'annualRanking':'ranking'} rules={rule} label="积分怎么算"/></div>
   <div className="actions rv-controls">
    {annual?<YearPicker value={year} onChange={value=>setYear?.(value)}/>:<QuarterPicker value={period} onChange={setPeriod}/>}
   </div>
  </div>
  {/* The top three stay fully in view first; my own rank follows them. */}
  <RankingPodium leaders={leaders} rankingRows={rows} players={data.players} onProfile={onProfile} loading={pendingPeriod}/>
  {data.me.playerId&&<section className="rv-my-ranking" aria-label="我的排名">
   <div className="rv-my-ranking-info" role="status">
    <span className="rv-my-ranking-label">我的排名<span>{scope} · {singles?'单打':'双打'}</span></span>
    {pendingPeriod?<p className="rv-my-ranking-empty">正在读取我的排名…</p>:myRow?<div className="rv-my-ranking-stats"><strong>第 {myRow.rank} 名</strong><span>/ {rows.length} 位球友</span><b>{myRow.points} 积分</b></div>:<p className="rv-my-ranking-empty">暂未上榜<span>当前榜单还没有你的排名</span></p>}
   </div>
   {myRow&&<button type="button" className="rv-locate-me" onClick={locateMe} aria-controls="rv-my-ranking-row"><LocateFixed size={17} aria-hidden="true"/>定位到我</button>}
  </section>}
  <section className="card ranking-card" ref={cardRef}><div className="section-title"><h2>全部排名</h2><span className="badge">{rows.length} 位球友</span></div>
   <RankingRows rows={rows} players={data.players} stats={data.social?.stats} playerId={data.me.playerId}
    accountId={data.me.id} myRowRef={myRowRef} annual={annual} detailed={detailed} onProfile={onProfile}/>
   {!rows.length&&<p className="empty" role={pendingPeriod?'status':undefined}>{pendingPeriod?'正在读取'+(annual?year+'年度':quarterLabel(quarter))+'榜单…':singles?scope+'还没有单打比赛成绩。完成一对一单打后即可在这里排名。':'群组还没有启用的球友。'}</p>}{rows.length>0&&!leaders.length&&<p className="hint">{annual?'本年':quarterLabel(quarter)}{singles?'尚无有效单打计分赛。':'尚无有效计分赛，所有球友已在榜单中。'}</p>}
  </section>
  <Disclosure label="积分规则"><section className="rv-calculation" aria-label={annual?'年度积分计算':'季度积分计算'}><strong>{annual?'年度积分 = 本年每个计分小局的赛季积分之和':'季度积分 = 本季度每个计分小局的赛季积分之和'}</strong><p>每局赢 {seasonPointsPolicy.win} 分、输扣 {-seasonPointsPolicy.loss} 分；赢下赛前平均修为比自己高 {upsets.map(u=>u.gap+' 分以上的对手另加 '+u.bonus+' 分').join('，高 ')}。积分只用于{annual?'本年':'本季度'}排名，不改变修为和境界；修为是长期实力，不随季度、年度重置。{singles?'单打榜只统计每方各 1 人的单打小局；宗主手动积分调整只计入双打榜。':'双打榜只统计 2 对 2 的双打小局；宗主手动积分调整计入指定月份，并汇总到季度、年度双打榜，不改变胜场；宗主单独填写的修为调整会改变修为和境界。'}</p><p>连胜加分：第 {seasonPointsPolicy.streak.start} 个连续胜局另加 {winningStreakBonus(2)} 分，第 3 个另加 {winningStreakBonus(3)} 分，第 4 个及之后每局另加 {seasonPointsPolicy.streak.cap} 分，每局连胜加分最多 {seasonPointsPolicy.streak.cap} 分，可与强弱加成叠加。按完赛时间、比赛编号、小局顺序计算，输掉一个计分小局就从头开始；单打与双打分别累计，每个马德里自然季度重新开始，年度榜汇总四个季度。友谊赛、让分局、取消和未完成记录不参与连胜；缺席判负会中断缺席者的连胜。修正或作废比分会重新计算连胜和积分。</p><p>15 分制积分赛：胜局基础积分、强弱加成及连胜加分均减半，保留 0.5；普通胜局为 1.5 分，负局扣分也减半为 0.5 分。半额规则只对马德里时间 2026 年 11 月 10 日 11:00 起结束的活动生效，更早结束的比赛保持原积分；修为和比赛局数不变。</p><p>每次活动迟到扣 1 积分，计入对应单打或双打榜，不扣修为。撤销误标返还这一分。迟到扣分按活动开始月份归属季度、年度。</p><p>进行中活动的小局即时计入榜单并标注“含进行中”，活动结束后与境界一起确认；让分局、友谊赛不计积分，只计入实际比赛数。</p><p>按实际开赛时间归属马德里自然{annual?'年':quarterLabel(quarter)}。同分依次比较{annual?'全年':'本季度'}计分小局胜率、局均净胜分，仍相同则并列。</p></section></Disclosure>
 </>;
}

type RowContext={
 accountId:string;myRowRef:RefObject<HTMLDivElement|null>;annual:boolean;detailed:boolean;onProfile?:(id:string)=>void;
};

// 分片刷新会复用未变的对象。排名页看过后也会在后台保留；无关更新不必遍历整榜。
const RankingRows=memo(function RankingRows({rows,players,stats,playerId,...context}:RowContext&{
 rows:BoardRow[];players:Player[];stats?:Stat[];playerId:string;
}){
 const [opened,setOpened]=useState<string|null>(null);
 const people=useMemo(()=>new Map(players.map(p=>[p.id,p])),[players]);
 const social=useMemo(()=>new Map(stats?.map(s=>[s.playerId,s])),[stats]);
 return rows.map(r=><RankingRow key={r.playerId} {...context} r={r} player={people.get(r.playerId)} stat={social.get(r.playerId)}
  mine={r.playerId===playerId} count={rows.length} opened={opened===r.playerId} setOpened={setOpened}/>);
});

// 展开明细只需重绘新旧两行，不重建其他球员的头像和境界图案。
const RankingRow=memo(function RankingRow({r,player,stat,accountId,mine,count,myRowRef,annual,detailed,opened,setOpened,onProfile}:RowContext&{
 r:BoardRow;player?:Player;stat?:Stat;mine:boolean;count:number;opened:boolean;setOpened:(id:string|null)=>void;
}){
 const score=r.realmScore??stat?.realmScore,realm=r.realm??stat?.tier??score?.realm??realms[0].name;
 const placing=r.provisional||score?.placement;
 return <div className={'leaderboard-row '+(mine?'is-me ':'')} ref={mine?myRowRef:undefined} id={mine?'rv-my-ranking-row':undefined}
  tabIndex={mine?-1:undefined} role={mine?'group':undefined} aria-label={mine?`我的排名，第 ${r.rank} 名，共 ${count} 位球友`:undefined}>
  <b className={'rank rank-'+(r.rank-1)}>{r.rank}</b>
  <button type="button" className="pp-rank-avatar-link" aria-label={'查看'+r.name+'的球员档案'} onClick={()=>onProfile?.(r.playerId)}><Avatar p={player??{name:r.name}} size="ranking-avatar"/></button>
  <div className="ranking-person">
   <strong><button type="button" className="rv-name-link" onClick={()=>onProfile?.(r.playerId)} aria-label={'查看'+r.name+'的球员档案'}>{r.name}</button><AliasNote p={player}/><TalismanSeal list={player?.activeTalismans}/>{mine&&<span className="me-label">我</span>}</strong>
   <div className="rv-realm-meta"><RealmHistoryButton playerId={r.playerId} accountId={accountId} name={r.name}>
    {placing?<PlacementBadge className="rv-realm-badge" games={score?.ratedGames} total={score?.placementGames}/>:<RealmBadge className="rv-realm-badge" realm={realm} stage={score?.stage??undefined}/>}
   </RealmHistoryButton></div>
   {detailed&&placing&&score&&<div className="rv-progress"><span>修为 {score.score??1000} · 定级完成后显示境界</span></div>}
   {detailed&&!placing&&score&&<div className="rv-progress" aria-label={`${realm}修为 ${score.score}，境界进度 ${score.progressPercent}%`}><span className="rv-progress-track" aria-hidden="true"><span style={{width:score.progressPercent+'%'}}/></span><span>修为 {score.score??1000} · {score.progressPercent}%</span></div>}
   <small>{r.games?`${r.games}局计分 · ${r.wins}胜 ${r.losses}负 · ${Math.round(r.rate*100)}% 胜率`:annual?'本年暂无计分赛':'本季度暂无计分赛'}</small>
   {detailed&&r.total!==r.games&&<small>实际比赛 {r.total} 局</small>}
   {detailed&&!!r.games&&<small>局均净胜 {r.margin.toFixed(1)}</small>}
  </div>
  <div className="ranking-result"><strong>{r.points}<span> 分</span></strong><button type="button" className="rv-breakdown-toggle" aria-expanded={opened} aria-controls={'rv-breakdown-'+r.playerId} aria-label={r.name+'的积分明细'} onClick={()=>setOpened(opened?null:r.playerId)}>明细<ChevronDown size={15} aria-hidden="true"/></button></div>
  {opened&&<PointsBreakdown r={r} name={r.name} id={'rv-breakdown-'+r.playerId}/>}
 </div>;
});

/** The sources of one row's points, adding up to its total (lib/client/ranking-breakdown.ts). */
function PointsBreakdown({r,name,id}:{r:BreakdownRow&{pendingGames?:number;pendingPoints?:number};name:string;id:string}){
 const lines=pointsBreakdown(r);
 return <div className="rv-breakdown" id={id} role="region" aria-label={name+'的积分明细'}>
  {lines.length>0&&<dl>{lines.map(line=><div key={line.label}><dt>{line.label}</dt><dd>{signed(line.points)}</dd></div>)}</dl>}
  <div className="rv-breakdown-total"><span>合计</span><b>{r.points} 分</b></div>
  {!!r.pendingGames&&<p className="rv-breakdown-note">含进行中 {r.pendingGames} 局（{signed(r.pendingPoints??0)}），活动结束后确认。</p>}
 </div>;
}
