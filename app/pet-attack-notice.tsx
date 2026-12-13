'use client';
import {ChevronRight,Shield,ShieldCheck} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import type {PetAttackNotice} from '../lib/reminder-contract';
import {battleLogLimit} from '../lib/domain/pet-battle-rules';

export type AttackReport=ClubData['treasureShop']['pets']['battle']['battles'][number];
export const reminderTime=new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});

// 不能只按请求编号选回放。即使两人使用同一编号，也只能打开本人的这一场守家战。
export function attackReport(logs:readonly AttackReport[],notice:PetAttackNotice){
 return logs.find(b=>b.side===1&&b.id===notice.battleId&&b.at===notice.createdAt&&b.attacker.playerId===notice.attackerId);
}
export function reportExpired(logs:readonly AttackReport[],notice:PetAttackNotice){
 return logs.length>=battleLogLimit&&logs.every(b=>b.at>=notice.createdAt)&&!attackReport(logs,notice);
}

export function PetAttackCard({notice,opponent,expired,onRead}:{notice:PetAttackNotice;opponent:string;expired:boolean;onRead:()=>void}){
 const {won,defenders,attackers,createdAt,readAt}=notice,Seal=won?ShieldCheck:Shield;
 return <button type="button" className={'pet-attack-notice '+(won?'held':'lost')+(!readAt?' is-unread':'')} onClick={onRead}>
  <span className="pet-attack-head">
   <Seal aria-hidden="true" size={19}/><strong>灵宠遇袭</strong>
   <span className="pet-attack-result">{won?'守家成功':'守家失利'}</span>
   {!readAt&&<span className="pet-attack-dot" role="img" aria-label="未读"/>}
  </span>
  <span className="pet-attack-row"><span>守家</span><bdi>{defenders.join('、')}</bdi></span>
  <span className="pet-attack-row"><span>来袭</span><bdi>{opponent} · {attackers.join('、')}</bdi></span>
  <span className="pet-attack-foot">
   <time dateTime={new Date(createdAt).toISOString()}>{reminderTime.format(createdAt)}</time>
   {expired?<span>战报已过期</span>:<strong>查看战报<ChevronRight size={14} aria-hidden="true"/></strong>}
  </span>
 </button>;
}
