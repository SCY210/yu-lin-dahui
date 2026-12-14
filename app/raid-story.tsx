'use client';
import type {ClubData} from '../lib/contracts/club';
import {PetMark} from './pet-mark';
import {rewardShort} from './raid-reward';
import './raid-intro.css';

/** 白泽降临 (docs/PET_RAID.md): the 首领战 told to everyone, as a story and in three steps: the card at the top of the
 * 首领战 (app/pet-raid.tsx), and once per member a popup when it opens (RaidIntroPopup, app/club-app.tsx). */
export type RaidStoryRaid=NonNullable<NonNullable<ClubData['treasureShop']['pets']['battle']['raid']>['raid']>;
const when=(at:number)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);

export function RaidStory({raid:r,compact}:{raid:RaidStoryRaid;compact?:boolean}){
 const guards=r.bosses.filter(b=>b.role==='护法'),lead=r.bosses.find(b=>b.role==='首领');
 return <div className={'raid-story'+(compact?' compact':'')}>
  <div className="raid-story-cast" aria-hidden="true">{guards.map(b=><PetMark key={b.kind} kind={b.kind} stage="ascend" size="ring"/>)}{lead&&<span className="raid-story-lead"><PetMark kind={lead.kind} stage="ascend" size="ring"/></span>}</div>
  <p className="raid-story-tale">昆仑山巅雪落千年，通晓万物的瑞兽<b>{lead?.name??'白泽'}</b>降临人间。{guards.map(b=>b.name).join('、')}三大护法镇守山门，非同心协力不能破之。羽林大会全体弟子听令：先破三大护法，再战{lead?.name??'白泽'}！到了{lead?.name??'白泽'}跟前，三大护法还会重整旗鼓、回来护驾。</p>
  <ol className="raid-story-steps">
   <li><b>出战</b>灵宠园「斗法」里选好灵宠，每次最多派 6 只一起上。每次出手 {r.price} 灵兽币，不限次数。</li>
   <li><b>共斗</b>首领的气血全宗门共享，实时扣减。谁打掉的就算谁的伤害，护法和{lead?.name??'白泽'}的伤害合在一起排名。</li>
   <li><b>论功</b>打倒{lead?.name??'白泽'}的那一刻结算：{rewardShort(r.reward,lead?.name??'白泽')}</li>
  </ol>
  <p className="raid-story-note">截止 {when(r.endAt)}，到时没打倒{lead?.name??'白泽'}就不发奖。灵宠打完会掉气血、可能重伤，恢复了再上。</p>
 </div>;
}
