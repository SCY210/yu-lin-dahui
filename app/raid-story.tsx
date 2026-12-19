'use client';
import type {ClubData} from '../lib/contracts/club';
import {PetMark} from './pet-mark';
import {rewardShort} from './raid-reward';
import {BossFace} from './raid-jiuying';
import {XmasStory} from './raid-xmas';
import './raid-intro.css';

/** 白泽降临 (docs/PET_RAID.md): the 首领战 told to everyone, as a story and in three steps: the card at the top of the
 * 首领战 (app/pet-raid.tsx), and once per member a popup when it opens (RaidIntroPopup, app/club-app.tsx). */
export type RaidStoryRaid=NonNullable<NonNullable<ClubData['treasureShop']['pets']['battle']['raid']>['raid']>;
const when=(at:number)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Europe/Madrid',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(at);

export function RaidStory({raid:r,compact}:{raid:RaidStoryRaid;compact?:boolean}){
 if(r.xmas)return <XmasStory raid={r} compact={compact}/>;
 if(r.jiuying)return <JiuyingStory raid={r} compact={compact}/>;
 const guards=r.bosses.filter(b=>b.role==='护法'),lead=r.bosses.find(b=>b.role==='首领');
 return <div className={'raid-story'+(compact?' compact':'')}>
  <div className="raid-story-cast" aria-hidden="true">{guards.map(b=><PetMark key={b.kind} kind={b.kind} stage="ascend" size="ring"/>)}{lead&&<span className="raid-story-lead"><PetMark kind={lead.kind} stage="ascend" size="ring"/></span>}</div>
  <p className="raid-story-tale">昆仑山巅雪落千年，通晓万物的瑞兽<b>{lead?.name??'白泽'}</b>降临人间。{guards.map(b=>b.name).join('、')}三大护法镇守山门，非同心协力不能破之。羽林大会全体弟子听令：先破三大护法，再战{lead?.name??'白泽'}！到了{lead?.name??'白泽'}跟前，三大护法还会重整旗鼓、回来护驾。</p>
  <ol className="raid-story-steps">
   <li><b>出战</b>灵宠园「斗法」里选好灵宠，每次最多派 6 只一起上。每次出手 {r.price} 灵兽币，不限次数。</li>
   <li><b>共斗</b>首领的气血全宗门共享，实时扣减。谁打掉的就算谁的伤害，护法和{lead?.name??'白泽'}的伤害合在一起排名。</li>
   <li><b>论功</b>打倒{lead?.name??'白泽'}的那一刻结算：{rewardShort(r.reward,lead?.name??'白泽')}</li>
  </ol>
  <p className="raid-story-note">截止 {when(r.endAt)}，到时没打倒{lead?.name??'白泽'}就不发奖。灵宠打完会掉气血、可能重伤，恢复了再上。战斗画面右上角可以「跳过」：这一场马上打完结算，伤害照算，灵宠立刻回来。</p>
 </div>;
}

/** 凶水 · 九婴（2026-12-15 宗主）：后羿除六害的来历，五害依次出场、九首、潮汐、羿弓、逆势加成、功勋、阶段奖励和里程碑、射日。
 * 数字都按这一场现在的规则（宗主可以改，petRaidView 的 jiuying.tune）。 */
function JiuyingStory({raid:r,compact}:{raid:RaidStoryRaid;compact?:boolean}){
 const t=r.jiuying!.tune,harms=r.bosses.filter(b=>b.role==='五害'),lead=r.bosses.find(b=>b.role==='首领'),sun=r.bosses.find(b=>b.role==='射日');
 const ms=t.milestones.map(x=>new Intl.NumberFormat('zh-CN').format(x)).join(' / ');
 // 开场弹窗（compact）只放一屏的要点（2026-12-15 宗主：别做成要一直往下滑的）；完整规则在首领战页的「活动说明」里
 if(compact)return <div className="raid-story raid-story-jy compact">
  <div className="raid-story-cast" aria-hidden="true">{harms.map(b=><BossFace key={b.name} boss={b} size="ring"/>)}{lead&&<span className="raid-story-lead"><BossFace boss={lead} size="ring"/></span>}</div>
  <p className="raid-story-tale">十日并出，{harms.length?'五害':'凶兽'}与<b>{lead?.name??'九婴'}</b>为害人间，全宗随大羿依次讨伐。</p>
  <ul className="raid-story-points">
   <li>五害、{lead?.name??'九婴'}、{sun?.name??'金乌'}依次出场，每关一个机制</li>
   <li>羿之慈心：势弱的道友会得到大羿暗中加持</li>
   {t.featCount>0&&<li>每小时换 {t.featCount} 种特攻灵宠，攻防 ×{t.featAtk}</li>}
   <li>每倒一关都发奖励，功勋到点领灵蛋</li>
  </ul>
  <p className="raid-story-note">每次出手 {r.price} 灵兽币 · 截止 {when(r.endAt)} · 详细规则见首领战页「活动说明」</p>
 </div>;
 return <div className={'raid-story raid-story-jy'}>
  <div className="raid-story-cast" aria-hidden="true">{harms.map(b=><BossFace key={b.name} boss={b} size="ring"/>)}{lead&&<span className="raid-story-lead"><BossFace boss={lead} size="ring"/></span>}</div>
  <p className="raid-story-tale">上古十日并出，禾稼焦枯，{harms.map(b=>b.name).join('、')}与凶水之主<b>{lead?.name??'九婴'}</b>趁乱为害人间。大羿受命持弓下界，一路除害。羽林大会全体弟子听令：随羿出征，先破五害，再斩九婴于凶水之上！九婴伏诛之后，空中金乌犹在——射日之战，开弓无悔。</p>
  <ol className="raid-story-steps">
   <li><b>五害</b>{harms.map(b=>b.name).join(' → ')}依次出场，各有一手：封豨防御高，出过手的道友越多它越好打；大风打乱出手顺序；修蛇缠住灵宠；猰貐吸血、半血后噬人；凿齿举盾与挺矛轮换。</li>
   <li><b>九首</b>{lead?.name??'九婴'}的血条分九段，一段一个头，分水、火两系；吐息用剩下的头里多的那一系。斩下的头不会再长回来。</li>
   <li><b>不吃控制</b>{lead?.name??'九婴'}和{sun?.name??'金乌'}不会被冰封、麻痹，也不吃声东击西；也不受五行克制，属性相克打它都按 ×1（潮汐弱点照算）。</li>
   <li><b>潮汐</b>每小时换一次弱点属性，那一系的招式伤害 ×{t.tideMult}。看准了派对的灵宠。</li>
   <li><b>羿弓</b>不看伤害看人数：凑满 {t.bowNeed} 位道友出手就蓄满，接下来 {t.bowMinutes} 分钟全员伤害 ×{t.bowMult}，顶上横幅会告诉全宗。</li>
   <li><b>慈心</b>大羿怜惜势弱的道友，出手时会暗中加持；排名看功勋：每次出手 {t.meritBase} + {t.meritPer}×{t.meritPow===0.5?'√伤害':`伤害的 ${t.meritPow} 次方`}，每天前 {t.dailyFull} 次全额。人人有机会，不是强者恒强。</li>
   <li><b>特攻</b>每个整点重新抽 {t.featCount} 种灵宠当特攻，带它们上阵的那只攻击 ×{t.featAtk}、防御 ×{t.featGuard}。这一小时抽到谁，看首领战卡片上的「本小时特攻」。</li>
   <li><b>奖励</b>每倒下一位首领，这一关出过手的都有 {t.stageCoins} 灵兽币，五害的灵蛋按出手次数抽签；功勋到 {ms} 各领一次，第一个就送天狗灵蛋。九婴倒下活动就结束，马上按功勋发最终奖励；时间到了九婴还没倒就没有最终奖励。</li>
   <li><b>射日</b>{sun?.name??'金乌'}和九婴一起出场，出手时选打九婴还是射日。它没有血条，比射日伤害，九婴倒下就一起停；第 1 名得{sun?.name??'金乌'}灵蛋，另抽 {t.sunLottery} 颗。</li>
  </ol>
  <p className="raid-story-note">每次出手 {r.price} 灵兽币，每 {t.roundCap} 回合首领放一次大招、打掉每只灵宠当前 {Math.round(t.roundHit*100)}% 的气血，每次最多派 6 只灵宠。战斗画面右上角可以「跳过」：这一场马上打完结算，伤害和功勋照算，灵宠立刻回来。截止 {when(r.endAt)}，到时九婴没倒就没有最终奖励（阶段奖励和里程碑照发）。</p>
 </div>;
}
