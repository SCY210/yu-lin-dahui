'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {AuditLogPage} from '../lib/audit-log';
import {auditActorName} from '../lib/client/audit-actor';
import {petInfo} from '../lib/domain/pet-catalog';
import {RecordTime} from './owner-record';

type AuditView=ClubData['audits'][number];
const isAuditPage=(value:unknown):value is AuditLogPage=>{
 if(!value||typeof value!=='object'||!('accountId' in value)||typeof value.accountId!=='string'||!('from' in value)||typeof value.from!=='number'||!('to' in value)||typeof value.to!=='number'||!('nextCursor' in value)||!(value.nextCursor===null||typeof value.nextCursor==='string')||!('audits' in value)||!Array.isArray(value.audits))return false;
 return value.audits.every(row=>row&&typeof row==='object'&&typeof row.id==='string'&&typeof row.at==='number'&&typeof row.actor==='string'&&typeof row.action==='string'&&typeof row.reason==='string');
};

// 旧记录和未知动作保留原始说明。摘要只提取已公开给本次查看者的姓名、数值；不拿账号或数据库标识补缺。
const extraLabels:Record<string,string>={
 petHealGrant:'随时回血权限',
 petGift:'赠予灵蛋',petGiftRevoke:'收回灵蛋',petOwnerBoost:'提升灵宠',petBattleBan:'斗法资格',petReviveAll:'全员回满',petRevivePlayer:'恢复灵宠',
 petBattleReset:'重置出征与防守',petBattleLimits:'出征与恢复',petBattleRewards:'斗法奖励',petBotRewards:'斗法人机奖励',petWorldRules:'灵兽世界规则',petFields:'斗法场地',petCupStart:'开启灵宠大赛',petCupEdit:'修改灵宠大赛',petCupStop:'停止灵宠大赛',petTarnRewards:'落羽潭奖励',petTarnExchange:'落羽潭兑换',
 petDungeonHours:'暮羽开放时段',petWeeklyReward:'山海试炼奖励',petPotionPrice:'灵宠道具价格',petSkillDesign:'技能与秘术',
 rewardScheduleCreate:'新建发放计划',rewardScheduleControl:'调整发放计划',rewardScheduleFailure:'定时发放失败',rewardScheduleSent:'定时发放完成',
 rewardScheduleSkip:'跳过定时发放',treasureRedPacketGrab:'领取红包',treasureHornRemove:'收回传音或化名',
};
const signed=(n:unknown,unit:string)=>typeof n==='number'&&Number.isFinite(n)&&n!==0?(n>0?'+':'')+n+' '+unit:'';
function targetOf(a:AuditView,names:Map<string,string>){
 const c=a.changes;
 if(!c||typeof c!=='object'||!('playerId' in c)||typeof c.playerId!=='string')return '';
 const name=names.get(c.playerId);
 const egg=(a.action==='petGift'||a.action==='petGiftRevoke')&&'kind' in c&&typeof c.kind==='string'?petInfo(c.kind)?.label:'';
 const amount=a.action==='treasureGrant'&&'amount' in c?signed(c.amount,'currency' in c&&c.currency==='pet'?'灵兽币':'羽币'):
  a.action==='grantPoints'?['points' in c&&signed(c.points,'积分'),'rating' in c&&signed(c.rating,'修为')].filter(Boolean).join(' · '):'';
 return [name&&'对象：'+name,egg,amount].filter(Boolean).join(' · ');
}

function AuditRow({row,actor,label,target}:{row:AuditView;actor:string;label:string;target:string}){
 const [expanded,setExpanded]=useState(false);
 const sep=<span className="sr-only"> · </span>;
 return <details className="audit om-expand" onToggle={event=>setExpanded(event.currentTarget.open)}>
  <summary>
   <RecordTime at={row.at}/>{sep}<strong className="audit-actor">{actor}</strong>
   <span className="om-kind">{sep}{label}</span>
   <span className="om-reason">{sep}{row.reason}</span>
   {target&&<span className="om-target">{target}</span>}
  </summary>
  {expanded&&<div className="om-detail"><strong>原始改动</strong>
   <pre tabIndex={0} aria-label="原始改动">{JSON.stringify(row.changes??{},null,2)}</pre>
  </div>}
 </details>;
}

/** Mounted only when the disclosure opens. Weekly history is fetched in pages, independently of club polling. */
export default function AuditLog({data,labels}:{data:Pick<ClubData,'me'|'accounts'|'players'>;labels:Record<string,string>}){
 const [page,setPage]=useState<AuditLogPage|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const active=useRef<AbortController|null>(null),accountId=data.me.id;
 const load=useCallback(async(cursor?:string)=>{
  active.current?.abort();const controller=new AbortController();active.current=controller;
  try{
   const response=await fetch('/api/audits'+(cursor?'?'+new URLSearchParams({cursor}):''),{cache:'no-store',signal:controller.signal});
   const result=await response.json();if(controller.signal.aborted)return;
   if(!response.ok){if(response.status===401||response.status===403)setPage(null);throw new Error(result&&typeof result==='object'&&'error' in result&&typeof result.error==='string'?result.error:'操作日志读取失败')}
   if(!isAuditPage(result))throw new Error('操作日志读取失败，请刷新重试');
   if(result.accountId!==accountId)throw new Error('登录账号已切换，请刷新后重试');
   const next=result;
   setError('');
   setPage(previous=>{
    const prior=cursor&&previous?.accountId===accountId?previous.audits:[],seen=new Set(prior.map(row=>row.id));
    return {...next,audits:[...prior,...next.audits.filter(row=>!seen.has(row.id))].filter(row=>row.at>=next.from&&row.at<=next.to)};
   });
  }catch(error){if(!controller.signal.aborted)setError(error instanceof Error?error.message:'操作日志读取失败')}
  finally{if(!controller.signal.aborted)setBusy(false)}
 },[accountId]);
 useEffect(()=>{
  let cancelled=false;
  queueMicrotask(()=>{if(!cancelled)void load()});
  return ()=>{cancelled=true;active.current?.abort()};
 },[load]);
 const request=(cursor?:string)=>{setBusy(true);setError('');void load(cursor)};
 const current=page?.accountId===accountId?page:null;
 const names=useMemo(()=>new Map(data.players.map(player=>[player.id,player.name] as const)),[data.players]);
 // 没有可显示的球友名时，不把登录名或邮箱当作昵称公开在摘要中。
 const people=useMemo(()=>({players:data.players,accounts:data.accounts.map(({id,playerId})=>({id,playerId}))}),[data.accounts,data.players]);
 return <section className="om-log" aria-label="最近 7 天的操作日志">
  <header className="om-topline">
   <div><h3>最近 7 天{current?' · 已载入 '+current.audits.length+' 条':''}</h3>
    <p>从新到旧，每次 50 条 · 马德里时间</p></div>
   <button type="button" className="ghost" disabled={busy} onClick={()=>request()}>刷新日志</button>
  </header>
  {error&&<p className="om-notice" role="alert">{error}</p>}{busy&&<p className="om-notice" role="status">正在读取日志…</p>}
  {!busy&&!error&&current&&!current.audits.length&&<p className="om-notice" role="status">最近 7 天暂无操作日志。</p>}
  {current?.audits.map((a:AuditView)=><AuditRow key={a.id} row={a} actor={auditActorName(a.actor,people)}
   label={Object.hasOwn(labels,a.action)?labels[a.action]:Object.hasOwn(extraLabels,a.action)?extraLabels[a.action]:'其他操作'} target={targetOf(a,names)}/>)}
  {current?.nextCursor&&<button type="button" className="secondary om-older" disabled={busy} onClick={()=>request(current.nextCursor!)}>加载更早日志</button>}
 </section>;
}
