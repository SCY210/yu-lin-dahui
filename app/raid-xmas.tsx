'use client';
import {useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react';
import {ItemIcon} from './pet-items';
import {bellMult,coalSwap,coopAt,energyNow,flakeRule,giftName,giftPerDay,thiefRule,thiefSpots,treeRule,xmasMaxMult,xmasShopDays,xmasSock,type Energy} from '../lib/domain/pet-raid-xmas';
import {raidDay} from '../lib/domain/pet-raid-events';
import {petInfo} from '../lib/domain/pet-catalog';
import {xmasHintSeen,rememberXmasHint,subscribeXmasHints,type XmasHint} from '../lib/client/raid-xmas-hints';
import type {CardContext} from './match-card';
import {PetMark} from './pet-mark';
import {BossFace,dur} from './raid-jiuying';
import type {RaidStoryRaid as Raid} from './raid-story';
import './raid-xmas.css';

/** 霜鹿劫礼的首领战卡片（docs/PET_RAID.md，2026-12-19 宗主）：七关路线、这一关怎么打、体力、全宗一起点的圣诞树和抓小贼、礼盒和雪球、
 * 用雪晶换灵蛋的小铺。数据来自 petRaidView 的 xmas（lib/domain/pet-raid.ts）；体力、冷却和倒计时服务器只给起点时刻，这里按钟推。 */
type Xmas=NonNullable<Raid['xmas']>;
type Run=(action:string,payload:Record<string,unknown>)=>Promise<unknown>;
const count=(n:number)=>new Intl.NumberFormat('zh-CN').format(Math.max(0,Math.round(n)));
const clock=(at:number)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);
const date=(at:number)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);
const xm=(r:Raid)=>r.xmas as Xmas;

/** 现在有几点体力、什么时候恢复下一点；上限为 0 是不限 */
export function xmasEnergy(r:Raid,now:number){
 const e=xm(r).energy;if(e.max<=0)return null;
 return {...energyNow({n:e.n,at:e.at} as Energy,r.at,e.max,e.minutes,now),max:e.max,minutes:e.minutes};
}
/** 点按钮直接发的小动作：点完等回来以前不能再点；错误由页面统一提示 */
function useTap(run:Run){
 const [on,setOn]=useState(false);
 return [on,(action:string,payload:Record<string,unknown>)=>{if(on)return;setOn(true);void run(action,payload).catch(()=>{}).finally(()=>setOn(false))}] as const;
}
/** 第一次看到某一块时的一句说明，点「知道了」以后这台设备不再出现 */
function Hint({id,children}:{id:XmasHint;children:ReactNode}){
 const seen=useSyncExternalStore(subscribeXmasHints,()=>xmasHintSeen(id),()=>true);
 return seen?null:<p className="xm-hint" role="note"><span>{children}</span><button type="button" onClick={()=>rememberXmasHint(id)}>知道了</button></p>;
}

/** 七关路线：倒下的打勾，现在这一关亮起来，后面的照样看得见名字 */
export function XmasTrack({raid:r}:{raid:Raid}){
 return <ol className="jy-track xm-track">{r.bosses.filter(b=>!b.endless).map((b,i)=><li key={i} className={b.down?'down':i===r.stage&&!r.wonAt?'now':''}>
  <BossFace boss={faceOf(b,i)} size="entry"/><small>{xm(r).stages[i]?.title.replace('断角 · ','断角')}</small></li>)}</ol>;
}
/** 假驯鹿没倒以前编号是 decoy，没有自己的图标，按它装的样子显示 */
const faceOf=(b:Raid['bosses'][number],i:number)=>({kind:b.kind,name:b.name,id:b.id==='decoy'||!b.id?b.kind:b.id,key:i});

/** 现在这一关：首领、气血、怎么打，和它此刻的状态 */
export function XmasBoss({raid:r,hp,now,fell}:{raid:Raid;hp:number;now:number;fell:boolean}){
 const x=xm(r),b=r.bosses[r.stage],s=x.stages[r.stage];
 const done=!!b?.down&&r.bosses.every(y=>y.down||y.endless),sl=r.bosses.find(y=>y.endless);
 if(done&&sl)return <div className="jy-boss xm-boss"><div className="jy-boss-head"><BossFace boss={sl} size="big"/><div><b>{sl.name}</b>
   <small>七关全破！它驾着雪橇还在跑</small><p className="jy-endless">没有血条，追到活动结束。出手照样开礼盒，雪晶减半。</p></div></div></div>;
 if(!b||!s)return null;
 const down=b.down||fell,share=Math.max(0,Math.min(100,hp/b.max*100));
 return <div className={'jy-boss xm-boss jy-'+(b.mech??'')}>
  <div className="jy-boss-head"><BossFace boss={faceOf(b,r.stage)} size="big"/>
   <div><b>{b.name}</b><small>第 {r.stage+1} 关 · {s.title} · Lv.{b.level} · 防御 ×{b.guard}{b.aoe?` · 每 ${b.aoe} 招${b.aoeName??'群攻'}`:''}</small>
    <div className={'jy-hp xm-hp'+(b.mech==='horns'?' half':'')}><i style={{width:share+'%'}}/></div>
    <small>{down?`已被打倒${b.downByName?`（最后一击：${b.downByName}）`:''}，下一关马上开`:`气血 ${count(hp)} / ${count(b.max)}`}</small></div></div>
  {!down&&<div className="jy-mech"><Now raid={r} boss={b} hp={hp} now={now}/><p>{s.rule}</p></div>}
 </div>;
}
function Now({raid:r,boss:b,hp,now}:{raid:Raid;boss:Raid['bosses'][number];hp:number;now:number}){
 const x=xm(r);
 if(b.mech==='fengxi')return <div className="jy-big"><strong>防御 ×{b.guard}</strong><small>已有 {x.fengxi.players} 位道友出过手</small></div>;
 if(b.mech==='zaochi'&&x.zaochi){const on=x.zaochi.phase==='shield';return <div className={'jy-big xm-lamp'+(on?' on':'')}><strong>{on?'灯亮着':'灯灭了'}</strong><small>{on?`伤害 ×${x.zaochi.shieldTaken}`:'伤害全额，会漏电反击'} · {dur(x.zaochi.next-now)}后{on?'灭':'亮'}</small></div>}
 if(b.mech==='horns'){const first=(r.stage-5)*2+1,half=hp<=b.max/2;return <div className="jy-big"><strong>{half?`第 ${first} 角已断`:'双角完好'}</strong><small>{half?`打倒它，断第 ${first+1} 角`:`气血过半，断第 ${first} 角`}</small></div>}
 return null;
}

/** 圣诞钟声和自己的功勋 */
export function XmasBell({raid:r,now}:{raid:Raid;now:number}){
 const bow=xm(r).bow,on=bow.until!==null&&bow.until>now;
 return <div className={'jy-tile jy-bow xm-bell'+(on?' on':'')}>
  {on?<><small>圣诞钟声响了</small><b>全员伤害 ×{bow.mult}</b><span>还剩 {dur(bow.until!-now)}{bow.lastByName?` · ${bow.lastByName}敲响的`:''}</span></>
   :<><small>圣诞钟声</small><b>{bow.charge} / {bow.need} 人</b><i className="jy-meter"><i style={{width:Math.min(100,bow.charge/bow.need*100)+'%'}}/></i>
    <small>{bow.charged?'你已经敲过了。':'每人出手一次敲一下。'}敲满后 {bow.minutes} 分钟内全员伤害 ×{bow.mult}</small></>}
 </div>;
}

/** 体力：几颗糖，什么时候恢复 */
export function XmasStamina({raid:r,now}:{raid:Raid;now:number}){
 const e=xmasEnergy(r,now);if(!e)return null;
 const today=xm(r).bag.day,same=today?.day===raidDay(now),got=same?today!.n:0,left=flakeRule.first-(same?today!.k??0:0);
 return <div className="xm-energy" aria-label={`体力 ${e.n}，上限 ${e.max}`}><b>体力</b>
  <span aria-hidden="true">{Array.from({length:Math.max(e.max,e.n)},(_,i)=><i key={i} className={i<e.n?'on':''}/>)}</span>
  <small>{e.next===null?'满了，快去出手':`${clock(e.next)} 恢复一点，${e.minutes} 分钟一点`}<br/>今天出手得雪晶 {got}/{flakeRule.day}{left>0&&got<flakeRule.day&&<em>接下来 {left} 次翻倍</em>}</small></div>;
}

const span=(w:{from:number;to:number})=>`${new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',weekday:'short'}).format(w.from).replace('周',' 周')} ${clock(w.from)}–${clock(w.to)==='00:00'?'24:00':clock(w.to)}`;
/** 协力小游戏什么时候开：开着写开到几点，没开写下次，后面列出这次活动的全部场次 */
export function XmasCoopTimes({raid:r,now}:{raid:Raid;now:number}){
 const list=xm(r).coop,{open,next}=coopAt(list,now);
 return <section className={'xm-times'+(open?' on':'')} aria-label="协力开放时间">
  <b>{open?`协力开着，还剩 ${dur(open.to-now)}`:next?`下次开放：${span(next)}`:'协力小游戏这次活动已经开完了'}</b>
  <ol>{list.map(w=><li key={w.from} className={w===open?'now':w.to<=now?'past':''}>{span(w)}</li>)}</ol>
  <small>不用每晚来，没赶上也不影响打首领。</small></section>;
}
/** 画出来的圣诞树：挂了几盏亮几盏，三层各到数就整层发光 */
const bulbs=[[50,30],[43,40],[58,42],[36,55],[50,52],[64,56],[41,64],[60,67],[30,78],[44,80],[56,79],[70,80],[35,92],[50,94],[65,93]];
function TreeArt({lamps,needs,tier}:{lamps:number;needs:readonly number[];tier:number}){
 const full=needs[needs.length-1]||1,lit=Math.min(bulbs.length,Math.ceil(lamps/full*bulbs.length));
 return <svg className={'xm-tree t'+tier} viewBox="0 0 100 122" role="img" aria-label={`圣诞树亮了 ${tier} 层`}>
  <defs><radialGradient id="xm-glow"><stop offset="0" stopColor="#ffe9a8" stopOpacity=".95"/><stop offset="1" stopColor="#ffe9a8" stopOpacity="0"/></radialGradient></defs>
  <circle className="xm-tree-glow" cx="50" cy="62" r="56" fill="url(#xm-glow)"/>
  <rect x="45" y="100" width="10" height="14" rx="2" fill="#7a5236"/><ellipse cx="50" cy="115" rx="34" ry="6" fill="#fff" opacity=".9"/>
  <path d="M50 58 82 102Q50 110 18 102Z" fill="#2f7350"/><path d="M50 36 75 76Q50 83 25 76Z" fill="#37845c"/><path d="M50 14 67 50Q50 56 33 50Z" fill="#42966a"/>
  <path d="M50 14 57 29Q50 33 43 29ZM50 36l9 14q-9 4-18 0ZM50 58l10 14q-10 4-20 0Z" fill="#f4faff" opacity=".9"/>
  {bulbs.map(([x,y],i)=><circle key={i} cx={x} cy={y+4} r="3" className={i>=bulbs.length-lit?'on c'+i%4:'off'} style={{animationDelay:i*.23+'s'}}/>)}
  <path d="m50 4 2.6 6 6.4.6-4.8 4.3 1.4 6.4L50 18l-5.6 3.3 1.4-6.4-4.8-4.3 6.4-.6Z" className={tier>=3?'star on':'star'}/>
 </svg>;
}
/** 全宗一起点灯：够一层，首领就弱一截 */
export function XmasTree({raid:r,now,run,busy}:{raid:Raid;now:number;run:Run;busy:boolean}){
 const t=xm(r).tree,shut=!coopAt(xm(r).coop,now).open,[tapping,tap]=useTap(run),mine=t.mine?.day===raidDay(now)?t.mine.n:0,ready=t.mine?t.mine.at+treeRule.cool:0,next=t.needs[t.tier],over=r.bosses[r.stage]?.down||t.tier>=t.needs.length;
 const why=over?(t.tier>=t.needs.length?'这一关已经全亮':'七关都打完了'):shut?'开放时再来挂':mine>=treeRule.perDay?`这次 ${treeRule.perDay} 盏挂满了`:ready>now?`${clock(ready)} 再挂`:'';
 return <section className="xm-card xm-treebox" aria-label="全宗点灯"><TreeArt lamps={t.lamps} needs={t.needs} tier={t.tier}/>
  <div><h3>全宗点灯<small>{next!==undefined?`${t.lamps} / ${next} 盏`:'满树亮！'}</small></h3>
   <ol>{treeRule.tiers.map((x,i)=><li key={i} className={i<t.tier?'on':i===t.tier?'next':''}><b>{t.needs[i]} 盏</b>{x.effect}</li>)}</ol>
   <button type="button" className="primary" disabled={busy||tapping||!!why||!r.on} onClick={()=>tap('petRaidLamp',{})}>{why||`挂一盏灯 · +${treeRule.flakes} 雪晶`}</button>
   <small>每人隔 {treeRule.cool/60000} 分钟挂一盏，这次 {mine}/{treeRule.perDay}。亮了的灯一直留到这一关打完。</small></div>
 </section>;
}
/** 抓礼物小贼：六个地方，找错的大家都看得见 */
export function XmasThief({raid:r,now,run,busy}:{raid:Raid;now:number;run:Run;busy:boolean}){
 const t=xm(r).thief,shut=!coopAt(xm(r).coop,now).open,[tapping,tap]=useTap(run),done=t.mine?.day===raidDay(now),fresh=t.last&&now-t.last.at<86400000;
 return <section className="xm-card" aria-label="抓礼物小贼"><h3>抓礼物小贼<small>{done?'这次找过了':shut?'开放时再来找':'这次还能找一次'}</small></h3>
  {done&&t.mine&&<p className={'xm-found'+(t.mine.hit?' hit':'')}>{t.mine.hit?`在${thiefSpots[t.mine.spot]}抓个正着！这一轮找过的道友都有份。`:`${thiefSpots[t.mine.spot]}空空如也，帮大家排除了一个。抓到时你也有份。`}</p>}
  <ul className="xm-spots">{thiefSpots.map((s,i)=>{const out=t.out.includes(i);return <li key={s}><button type="button" className={out?'out':''} disabled={busy||tapping||done||out||shut||!r.on} onClick={()=>tap('petRaidSearch',{spot:i})}><Spot i={i}/><b>{s}</b>{out&&<small>没有</small>}</button></li>})}</ul>
  {fresh&&t.last&&<p className="pet-note">上一轮：{t.last.byName}在{thiefSpots[t.last.spot]}抓到了它，{t.last.n} 位道友有份。</p>}
  <small>每次开放每人找一次：找过就有 {thiefRule.search} 雪晶；抓到时这一轮找过的各 +{thiefRule.share}，抓到的人再 +{thiefRule.finder}，树上多 {thiefRule.lamps} 盏灯。</small>
 </section>;
}
const spotArt=['M8 28V14h16v14M6 14h20v-4H6ZM13 6q-2-3 1-5M19 7q3-3 0-5','M3 27q3-9 9-9 2-8 9-5 8 3 8 14Z','M16 3 26 18H6ZM16 12l12 15H4ZM14 27h4v3h-4Z','M4 14h11v14H4ZM17 10h11v18H17ZM9 14v14M22 10v18M4 20h11M17 17h11','M3 24q0 4 5 4h16q6 0 5-6M5 12h16l4 9H7Z','M16 3v4M10 13l6-6 6 6v11H10ZM13 28h6'];
function Spot({i}:{i:number}){return <svg viewBox="0 0 32 32" aria-hidden="true"><path d={spotArt[i]} fill="currentColor" fillOpacity=".18" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/></svg>}

/** 自己的礼盒账：煤、雪球、铃铛、圣诞袜，上一个礼盒开出什么；扔雪球 */
export function XmasBag({raid:r,open,busy}:{raid:Raid;open:CardContext['open'];busy:boolean}){
 const x=xm(r),b=x.bag,last=r.last?.gift;
 const toss=()=>open('扔雪球','petRaidSnow',{playerId:x.targets[0].playerId},[{key:'playerId',label:'砸谁',type:'select',options:x.targets.map(t=>[t.playerId,t.name] as [string,string])}],v=>({playerId:String(v.playerId)}),'用掉一个雪球。被砸的道友下一次出手，灵宠会顶着雪帽上场，只是好看，不影响伤害。');
 return <section className="xm-card" aria-label="我的礼盒"><h3>我的礼盒<small>每天前 {giftPerDay} 次出手各开一个 · 已开 {b.boxes} 个</small></h3>
  {last&&<p className="xm-last">上一个开出：<b>{giftName(last)}</b>{last.swap?`，集齐 ${coalSwap.need} 块煤，换到 ${coalSwap.coins} 灵兽币`:''}</p>}
  <ul className="xm-items"><li><b>{b.balls}</b>雪球</li><li><b>{b.bells}</b>铃铛<small>自动用，伤害 ×{bellMult}</small></li><li><b>{b.coal}</b>煤<small>每 {coalSwap.need} 块换 {coalSwap.coins} 币</small></li>
   <li className={x.sock?'got':''}><b>{x.sock?'已领':`${Math.min(x.hits,xmasSock.hits)}/${xmasSock.hits}`}</b>圣诞袜<small>出手 {xmasSock.hits} 次得 {xmasSock.coins} 灵兽币</small></li></ul>
  {x.snowed&&<p className="xm-found">{x.snowed.byName}拿雪球砸中了你！下一次出手，灵宠会顶着雪帽上场。</p>}
  {b.balls>0&&r.on&&<button type="button" className="secondary" disabled={busy||!x.targets.length} onClick={toss}>{x.targets.length?'扔一个雪球':'还没有人能砸'}</button>}
  {x.throws.length>0&&<ul className="xm-throws">{x.throws.slice(0,3).map(t=><li key={t.at+t.byName}>{t.byName} 砸中了 {t.toName}</li>)}</ul>}
 </section>;
}

/** 霜鹿小铺：雪晶换灵蛋 */
export function XmasShop({raid:r,now,open,busy}:{raid:Raid;now:number;open:CardContext['open'];busy:boolean}){
 const x=xm(r),b=x.bag,shut=now>=x.shop.until;
 const buy=(i:Xmas['shop']['items'][number])=>open(`兑换${i.name}`,'petRaidShop',{item:i.id,expectedPrice:i.price},[],v=>({item:v.item,expectedPrice:v.expectedPrice}),`花 ${i.price} 雪晶换${i.name}，你现在有 ${b.flakes} 雪晶。${i.kind?'每人限一颗，直接放进储物戒；这颗灵蛋可以孵化、喂养，不能卖。':i.good?`直接放进储物戒，${i.note}。每人最多换 ${i.limit} 份，已换 ${i.got} 份。`:''}`);
 const eggs=x.shop.items.filter(i=>i.kind),goods=x.shop.items.filter(i=>i.good),rest=x.shop.items.filter(i=>!i.kind&&!i.good);
 const button=(i:Xmas['shop']['items'][number])=>{const out=i.got>=i.limit,short=b.flakes<i.price;return <button type="button" className={out||short||shut?'ghost':'primary'} disabled={busy||out||short||shut} onClick={()=>buy(i)}>{out?(i.kind?'已换到':'换满了'):short?`还差 ${i.price-b.flakes}`:`${i.price} 雪晶`}</button>};
 return <section className="xm-card xm-shop" aria-label="霜鹿小铺"><h3>霜鹿小铺<small>{shut?'已关门':`开到 ${date(x.shop.until)}`}</small></h3>
  <p className="xm-purse"><Flake/><b>{count(b.flakes)}</b>雪晶<small>累计得过 {count(b.earned)}</small></p>
  <ul className="xm-eggs">{eggs.map(i=>{const p=petInfo(i.kind!);return <li key={i.id} className={i.got?'got':''}><PetMark kind={i.kind!} stage="adult" size="ring"/><b>{p?.label}</b><small>{i.note}</small>
   {!i.got&&<i className="xm-bar" style={{'--p':Math.min(100,b.flakes/i.price*100)+'%'} as CSSProperties}/>}{b.flakes<i.price&&!i.got&&<span>共需 {i.price} 雪晶</span>}{button(i)}</li>})}</ul>
  <h4>丹药和灵果<small>每样限量，直接进储物戒</small></h4>
  <ul className="xm-goods">{goods.map(i=><li key={i.id}><ItemIcon kind={i.good==='pill'?'ascend':i.good!} size={36}/><div><b>{i.name}</b><small>{i.note} · 已换 {i.got}/{i.limit}</small></div>{button(i)}</li>)}</ul>
  <h4>其他</h4>
  <ul className="xm-goods">{rest.map(i=><li key={i.id}><div><b>{i.name}</b><small>{i.note} · 已换 {i.got}/{i.limit}</small></div>{button(i)}</li>)}</ul>
 </section>;
}
const Flake=()=><svg className="xm-flake" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M12 6 9 3.500M12 6l3-2.500M12 18l-3 2.500M12 18l3 2.500M6.800 9 3 9.700M6.800 9 5.500 5.300M17.200 15l3.800-.7M17.200 15l1.300 3.700M17.200 9l3.800.700M17.200 9l1.300-3.700M6.800 15 3 14.300M6.800 15l-1.300 3.700" fill="none" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round"/></svg>;

/** 断角和每一关的奖励 */
export function XmasRecords({raid:r}:{raid:Raid}){
 const x=xm(r);if(!x.horns.length&&!x.stageRewards.length&&!x.coalKing)return null;
 return <div className="jy-records"><b>一路战果</b><ul>
  {x.stageRewards.map(s=>{const b=r.bosses[s.stage];return <li key={'s'+s.stage} className={s.mine?'mine':''}>{b&&<BossFace boss={faceOf(b,s.stage)} size="entry"/>}<div><b>{b?.name??s.name}倒下</b><small>出过手的 {s.players} 位各得 {s.coins} 灵兽币、{flakeRule.down} 雪晶{s.mine?'（有你）':''}</small></div></li>})}
  {x.horns.map(h=><li key={'h'+h.n} className={h.mine?'mine':''}><div><b>第 {h.n} 角断了</b><small>{h.byName}打断的{h.mine?'，你也有一份灵兽币':''}</small></div></li>)}
  {x.coalKing&&<li><div><b>煤老板：{x.coalKing.name}</b><small>攒了 {x.coalKing.coal} 块煤，圣诞老人补了一份安慰奖</small></div></li>}</ul></div>;
}

/** 四个页签：出手、协力、小铺、排行。只把现在要用的放在眼前，不用一直往下滑 */
const tabs=[['go','出手'],['help','协力'],['shop','小铺'],['rank','排行']] as const;
export type XmasTab=typeof tabs[number][0];
export function XmasTabs({raid:r,now,tab,onTab}:{raid:Raid;now:number;tab:XmasTab;onTab:(t:XmasTab)=>void}){
 const x=xm(r),day=raidDay(now),t=x.tree,openNow=r.on&&!!coopAt(x.coop,now).open,lamp=openNow&&!r.bosses[r.stage]?.down&&t.tier<t.needs.length&&(t.mine?.day===day?t.mine.n:0)<treeRule.perDay&&(!t.mine||now>=t.mine.at+treeRule.cool),seek=openNow&&x.thief.mine?.day!==day;
 const buy=now<x.shop.until&&x.shop.items.some(i=>i.kind&&!i.got&&x.bag.flakes>=i.price);
 return <div className="xm-tabs" role="tablist" aria-label="霜鹿劫礼">{tabs.filter(([id])=>r.on||id==='shop'||id==='rank').map(([id,name])=><button type="button" role="tab" key={id} aria-selected={tab===id} onClick={()=>onTab(id)}>{name}{(id==='help'&&(lamp||seek)||id==='shop'&&buy)&&<i aria-label="有可以做的事"/>}</button>)}</div>;
}
export function XmasHintFor({tab}:{tab:XmasTab}){
 return tab==='go'?<Hint id="go">每次出手用 1 点体力，很快就恢复。灵宠每次都满血上阵，打完不受伤，放心连着打。</Hint>
  :tab==='help'?<Hint id="help">这里不看战力：一起挂灯、抓小贼，首领就会变弱，全宗都受益。按场次开放，不用每晚来。</Hint>
  :tab==='shop'?<Hint id="shop">四只圣诞灵宠都在这里用雪晶换，每种一颗；往下还有丹药和灵果，每样限量。排名高低不影响能不能换。</Hint>:null;
}

/** 活动说明：来历和怎么玩；compact 是开场弹窗，只放一屏的要点 */
export function XmasStory({raid:r,compact}:{raid:Raid;compact?:boolean}){
 const x=xm(r),t=x.tune,eggs=x.shop.items.filter(i=>i.kind),cast=<div className="raid-story-cast" aria-hidden="true">{eggs.map(i=><PetMark key={i.id} kind={i.kind!} stage={i.kind==='polardeer'?'ascend':'adult'} size="ring"/>)}</div>;
 if(compact)return <div className="raid-story raid-story-xm compact">{cast}
  <p className="raid-story-tale">平安夜前，<b>极夜驯鹿</b>带着一帮小贼，把全宗的圣诞礼物卷跑了。雪夜追鹿，这就出发！</p>
  <ul className="raid-story-points">
   <li>七关连着打，打倒一个马上来下一个，每关玩法都不同</li>
   <li>晚上分场次一起挂灯、抓小贼，首领就会变弱，不用每晚来</li>
   <li>出手得雪晶，去小铺换四只圣诞灵宠，不看排名</li>
   <li>每次出手用 1 点体力，{t.regrowMinutes} 分钟恢复 1 点，最多攒 {t.dailyCap} 点</li>
  </ul>
  <p className="raid-story-note">{r.price?`每次出手 ${r.price} 灵兽币`:'出手不花灵兽币'} · {date(r.endAt)} 结束 · 小铺再开 {xmasShopDays} 天</p></div>;
 return <div className="raid-story raid-story-xm">{cast}
  <p className="raid-story-tale">平安夜前一阵铃响，满山的礼物不见了。雪地上留着一串蹄印：领头的是<b>极夜驯鹿</b>，糯团垫后、松猬放哨、灵狸装货。全宗听令，雪夜追鹿，把礼物抢回来！</p>
  <ol className="raid-story-steps">
   <li><b>七关</b>{x.stages.map(s=>s.title).join(' → ')}。打倒一个，下一个马上出场。七关都打完，剩下的时间追雪橇，雪晶减半。</li>
   <li><b>体力</b>每次出手用 1 点，每 {t.regrowMinutes} 分钟恢复 1 点，最多攒 {t.dailyCap} 点。灵宠每次都满血上阵，打完不掉血、不受伤。</li>
   <li><b>雪晶</b>伤害越高拿得越多，单场 {flakeRule.min}–{flakeRule.max}，每天前 {flakeRule.first} 次翻倍，一天出手最多得 {flakeRule.day}。每倒一关，这一关出过手的再得 {flakeRule.down}。</li>
   <li><b>协力</b>挂灯和抓小贼分场次开放：{x.coop.map(span).join('、')}。没赶上不影响打首领。</li>
   <li><b>点灯</b>开放时每人隔 {treeRule.cool/60000} 分钟给圣诞树挂一盏，一次最多 {treeRule.perDay} 盏。亮一层首领降防御，亮两层、三层各削一截气血。</li>
   <li><b>抓小贼</b>每次开放找一次，找错的地方大家都看得见。抓到时，这一轮找过的道友都有雪晶。</li>
   <li><b>钟声</b>{t.bowNeed} 位道友各出手一次就敲响，{t.bowMinutes} 分钟内全员伤害 ×{t.bowMult}。</li>
   <li><b>礼盒</b>每天前 {giftPerDay} 次出手，打完各开一个：灵兽币、灵果、雪球、铃铛，也可能是一块煤。出手满 {xmasSock.hits} 次，圣诞袜送 {xmasSock.coins} 灵兽币。</li>
   <li><b>小铺</b>{eggs.map(i=>`${petInfo(i.kind!)?.label} ${i.price}`).join('、')} 雪晶，每种每人一颗；还能换悟道丹、破境丹、催灵火、蟠桃这些，每样限量。极夜驯鹿是独有的雪系，和谁都不相克，会叠积雪、扔雪球、拆礼盒、开雪橇。活动结束后再开 {xmasShopDays} 天，没用完的雪晶到时作废。</li>
  </ol>
  <p className="raid-story-note">首领的气血按上一关出手的人数定，打得太快下一关会更硬，太慢会变软。加成全部叠起来最多 ×{xmasMaxMult}。{date(r.endAt)} 结束，按功勋名次另发灵兽币，名次不发灵蛋。</p>
 </div>;
}
/** 首领战规则（出手、结算），和活动说明不重复的部分 */
export function XmasRules({raid:r}:{raid:Raid}){
 const t=xm(r).tune;
 return <><p className="pet-note">每次出手要带上背包里所有能出战的灵宠，每次都满血上阵，打完不掉血、不受伤，重伤的也能上。首领的气血全宗共享、实时扣减，别人打倒它时你正在打的那一场也当场停下；如果你还没打到它，体力会退回来。</p>
  <p className="pet-note">大羿加持照旧：功勋名次越靠后，伤害越高，最高 ×{t.edgeMax}。伏魔丹、加持、钟声、铃铛叠在一起，最多 ×{xmasMaxMult}。</p>
  <p className="pet-note">功勋 = {t.meritBase} + {t.meritPer} × √伤害，每次出手都全额。活动结束时按功勋名次发灵兽币：前几名 {r.reward.coins.slice(0,5).join('、')}……其余每人 {r.reward.rest}。每倒一关，出过手的各得 {t.stageCoins} 灵兽币。宗主可以出手、上榜，也能用雪晶换灵蛋，但不领名次奖。</p></>;
}
