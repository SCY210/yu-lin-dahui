'use client';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {artEffect,artIds,petArts,skillMaxLevel} from '../lib/domain/pet-battle-rules';
import {rememberTour,tourSeen} from '../lib/client/feature-tour';
import {designBeasts} from '../lib/domain/pet-catalog';
import {mythTraits} from '../lib/domain/pet-myths';
import {fieldTune} from '../lib/domain/pet-fields';
import type {FieldView} from '../lib/domain/pet-field-settings';
import {FieldList} from './pet-field';
import {botRefreshMs,botTierInfo,defaultBotRewards,type BotRewards} from '../lib/domain/pet-bot-tiers';
import {petPlayNotice} from './pet-play-notice';
import {summonRules,type SummonFacts} from '../lib/client/pet-summon-text';
import './new-feature-tour.css';

/** 新玩法教程 (docs/PET_SUMMON.md, docs/PET_CUP.md, docs/PET_BOTS.md, docs/PET_FIELDS.md, docs/PET_SKILLS.md, docs/PET_DUEL.md): four pages on 灵宠大赛 (2026-12-15,
 * shown once as the popup while a 大赛 is on), then two on 斗法人机 (2026-12-15), three on 斗法场地 and the older four on 约战 by matching and on 悟道丹,
 * 技能等级 and 秘术, and last one on the five new pets of 2026-12-15 (only when read again from the button),
 * and one on 灵兽世界 (2026-12-16, docs/PET_WORLD.md; the world has its own three-page intro on first entry),
 * and last one on 打球与灵宠分开 (2026-12-18, docs/PETS.md; the 灵宠园 also shows it once as a notice, app/pet-play-notice.tsx).
 * 灵蛋召唤 (2026-12-21) comes first: the popup now shows only its two pages, and the 灵宠园 button reads it before the rest.
 * Each account sees it once on this device when entering the game (TourPopup); the 灵宠园 has a button to read it again
 * (TourButton). Whether it was seen is kept in lib/client/feature-tour.ts; nothing is sent to the server. */

export type TourWisdom={name:string;price:number;limit:number};
type Page={seal:string;title:string;lead:string;items:string[];arts?:boolean;fields?:boolean};
const pct=(x:number)=>Math.round(x*100)+'%';
const botPages=(r:BotRewards):Page[]=>[
 {seal:'傀',title:'斗法人机：和自己的傀儡过招',lead:'同级打不过、低级打了没奖励？斗法里多了三只只属于你的傀儡。',items:[
  '灵宠园 →「斗法」→ 自动斗法，「挑战谁」上面就是「人机傀儡」：简单、普通、困难三档。',
  `傀儡和出征的那只同品阶：简单低 ${-botTierInfo.easy.levelGap} 级，普通低 ${-botTierInfo.normal.levelGap} 级，困难高 ${botTierInfo.hard.levelGap} 级，困难多是稀有和山海灵宠。换出征的灵宠，傀儡也跟着变。`,
  `打赢的那一档马上换一只新的；输了它还在，可以再来。「换一批」三档一起换，之后等 ${Math.round(botRefreshMs/60000)} 分钟。`]},
 {seal:'币',title:'人机的得失',lead:'难度越高，赢得越多，输了也扣得越多。',items:[
  `赢了得：简单 ${r.win[0]}、普通 ${r.win[1]}、困难 ${r.win[2]} 灵兽币。`,
  `输了扣：简单 ${r.fine[0]}、普通 ${r.fine[1]}、困难 ${r.fine[2]} 灵兽币，余额不够只扣到 0。`,
  '不看胜利灵兽币时段，也不按以大欺小打折。',
  '和出征一样用掉 1 次出征次数、打完喘口气，气血照扣；赢了加亲密，不算灵宠胜负。人机战报只有自己看得到。']},
];
const fieldPages=():Page[]=>[
 {seal:'场',title:'斗法场地：每场一块随机场地',lead:'每场斗法开打时随机抽一块场地，有的帮你，有的坑你。',items:[
  '出征、营救、团体斗法、自己出招、约战和演武练习都有场地；首领战不受场地影响。',
  '约战选好阵容、开打那一刻才揭晓：舞台上先亮出场地名字和效果，3D 舞台的天色也会跟着变。',
  '战报和回放左上角写着这场的场地，点一下就能看效果。以前打完的战报照原来的样子回放。',
  '抽到「平地」就和以前一模一样，没有任何效果。']},
 {seal:'览',title:'十二块场地一览',lead:'五行场地帮一个属性、压一个属性；特殊和稀有场地改全场的规则。几率按宗主现在的设置算。',items:[],fields:true},
 {seal:'应',title:'怎么应对场地',lead:'场地看的是招式的属性和灵宠自己的属性，普通攻击不吃五行场地的加成。',items:[
  `五行场地：对应属性的招式伤害 +${pct(fieldTune.boost-1)}，被压的属性 -${pct(1-fieldTune.nerf)}。多带几种属性的招，就不怕抽到坑你的场地。`,
  '约战换宠时，每只灵宠旁标着「场地得利」或「场地吃亏」，可以换上合适的灵宠再打。',
  '「五行逆乱」把克制倒过来；「天劫之地」拖得越久双方掉血越多，速战速决更划算。',
  '想先试试？去演武练习，「斗法场地」可以自己选一块，不耗正式出征次数。']},
];
const cupPages=():Page[]=>[
 {seal:'赛',title:'灵宠大赛：报名 → 秘境 → 淘汰赛 → 灵宠王',lead:'宗主开一届，大家带自己的灵宠来比，冠军得「灵宠王」称号。',items:[
  '灵宠园 →「大赛」报名：挑 3–6 只自己已破壳的灵宠，点的顺序就是出战顺序。',
  '第一环节「上古秘境」：异步闯几天，随时上线走几步；活到最后、秘境积分高的前 16 名进淘汰赛。',
  '第二环节「约战淘汰赛」：6v6、每轮 BO5，一直打到决赛。']},
 {seal:'境',title:'秘境怎么玩',lead:'三条命、行动力、空间崩塌、神识。',items:[
  '每人 3 条命，行动力每 2 小时回 1 点（最多 6 点）：移动、探索、埋伏、挑战都要花。',
  '打一场是自动团体斗法，派前 3 只没倒下的灵宠，气血各自带着走；输的掉 1 条命。',
  '秘境会一圈圈崩塌（提前 6 小时预警），还在外面的掉命，逼大家往中心传承殿走。',
  '神识只看得到自己和相邻地点有几个人，同在一处才知道是谁。',
  '秘境是一座 3D 浮空山，你的灵宠就站在所在的地点；点「进入秘境」铺满屏幕，走路、打妖兽、崩塌都看得见。']},
 {seal:'谋',title:'斗智：埋伏、潜行、法宝',lead:'秘境里拼的不只是灵宠强弱。',items:[
  '埋伏：守在原地，有人走进来就先打，对方先掉一截气血。潜行多花 1 点行动力，但不会撞进埋伏。',
  '探索能找到法宝：隐身符、传送符、窥天镜、替身木偶、天雷符、回春丹，用法在大赛页的「说明」里。',
  '打赢的拿走对方一半秘境积分；中心传承殿有机会拿到大机缘。']},
 {seal:'决',title:'淘汰赛：先定场地再排阵',lead:'每一局先各禁一块场地，再抽场地、再秘密排上阵顺序。',items:[
  '每轮开打前可以从自己所有灵宠里换阵容；每轮有一个时段，两人都点「准备」就开打。',
  '开打后每 5 回合换一块场地（不会是禁掉的）；一招限时 15 秒，离开房间不算认输，会自动出招。',
  '先赢 3 局的晋级，决赛也是 BO5。所有人都能观战。']},
];
/** 灵蛋召唤（2026-12-21，docs/PET_SUMMON.md）：首次弹出只讲这两页。 */
const summonPages=(s:SummonFacts):Page[]=>[
 {seal:'召',title:'灵蛋召唤：新灵蛋只从这里来',lead:'商店里的灵蛋全部停售，换成照《寻灵》做的召唤台：所有能召的灵宠在同一个池子里。',items:[
  '灵宠园 →「商店」→「灵蛋」→「进入召唤台」，所有人都能用。',
  `召唤一次 ${s.price} 灵兽币，十连 ${s.price*s.ten}，十连至少一颗 SR 以上。连续 ${s.pity-1} 次没出 SSR 或 SP，第 ${s.pity} 次必出。`,
  '按下召唤以后，灵种升进月环；按住划过镜中的星点连成星宿（轻点一下自动连完），月门的光停在这次最高的稀有度：蓝 R、紫 SR、金 SSR、红 SP。',
  '召出来的是灵蛋，直接进仓库，孵化规则不变；手里的旧蛋照常孵化、出售。']},
 {seal:'规',title:'召唤规则',lead:'召唤台右上「规则」和「概率公示」随时能看。',items:summonRules(s).slice(1)},
];
/** 五只新灵宠（2026-12-15，docs/PET_NEW_BEASTS.md）：从灵宠园按钮再看时排在最后。 */
const beastPages=():Page[]=>[
 {seal:'兽',title:'五只新灵宠：异兽灵蛋',lead:'山海经里的五只异兽加入图鉴，五行各一只。灵蛋召唤里能召出来，夔牛最稀有（SP）；宗主也能赠送灵蛋。每只有自己的被动计数，四招围着它转。',items:
  designBeasts.map(b=>`${b.label}（${b.element}）·「${mythTraits[b.id].name}」：${mythTraits[b.id].effect.split('。')[0]}。`).concat('图鉴「限定预览」能看三阶造型；斗法里出招按钮会提示这一招对计数的影响。')},
];
const pages=(w:TourWisdom):Page[]=>[
 {seal:'战',title:'约战：随机匹配，亲自出招',lead:'不用找人下战帖，系统帮你配一位同时在找对手的球友。',items:[
  '灵宠园 →「斗法」→ 约战：选比几只（1、2 或 3 只），点「开始匹配」。',
  '只和选了一样只数的人配对，最多等 3 分钟，等不及可以点「不等了」。',
  '配上后两人进同一个对战房间：先用 20 秒选阵、定好谁先上场，再一人一招轮流出手。']},
 {seal:'克',title:'出招、换宠和五行克制',lead:'每招 20 秒，三选一：放技能、换宠，或者等超时自动普通攻击。',items:[
  '换宠会用掉这一招，对方下一招打到新上场的灵宠。灵宠倒下后可以免费换一只。',
  '约战里五行克制加重：克制 ×1.3，被克 ×0.77。水克火、火克风、风克土、土克雷、雷克水。极夜驯鹿的雪系克火也克水，被雷克。',
  '一方灵宠全部倒下就输；离开房间超过 20 秒算认输。',
  '算一次出征。赢了按击倒只数减自己倒下的只数得灵兽币，上场的灵宠得亲密。']},
 {seal:'丹',title:`${w.name}：把技能修到 Lv.${skillMaxLevel}`,lead:`灵宠的每招技能现在有等级，用${w.name}一级一级修上去。`,items:[
  `在灵宠园「商店」里买，${w.price} 灵兽币一颗，最多存 ${w.limit} 颗。斗法和约战都不掉。`,
  '选一只灵宠，点「技能」，每招旁边有「修炼到 Lv.x」：Lv.1→2 要 1 颗，2→3 要 2 颗，以此类推，修满一招共 10 颗。',
  '每升一级伤害和回复都提高，约 +2.5%～+5.5%（每种灵宠按平衡调过）；只防守的招式每级另回复一点气血。']},
 {seal:'秘',title:'秘术：成年以后学的大招',lead:'每只灵宠能学自己五行的秘术，也能学破军、定山击、揽岳、叠浪印和晚钟印。',items:[
  `成年后在「技能」里点「学习」，要 3 颗${w.name}；之后升级依次要 2、3、4、5 颗。`,
  '成年最多带 1 个秘术，化形最多带 2 个。在「换技能」里配招。不动明王、揽岳、流沙阵、漱玉、反震甲、镜花水月只能选一本。秘术分刚、巧、守三势，刚克巧、巧克守、守克刚。',
  '技能等级和秘术在出征、守家和约战里都生效；以前的战报回放不变。'],arts:true},
];

// 灵兽世界（2026-12-16，docs/PET_WORLD.md）：只在从按钮再看时出现；第一次进世界另有三页引导
const worldPages=():Page[]=>[
 {seal:'谷',title:'灵兽世界：横屏的小山谷',lead:'灵宠园顶上多了「进入灵兽世界」：带着灵宠在山谷里走，种灵田、炼丹、玩小游戏、探索。',items:[
  '把手机横过来。左下摇杆走路，也可以点地面；走到东西旁边，右下「互动」会亮起来。',
  '在灵宠村的杂货铺买种子，种在自家灵田里，按真实时间长。灵田果喂灵宠加亲密，药草在炼丹房炼成丹药。',
  '灵泉垂钓、竹林采药、花海捕灵蝶、古洞挖宝，每天前几次有奖励；每个地方藏着地标，每天还有一批采集点。',
  '世界里不产灵兽币，东西不能卖也不能送人；喂果子和炼丹都有每天或每周上限。右上「规则」随时能看。']},
];
// 打球与灵宠分开（2026-12-18，docs/PETS.md）：从按钮再看时排在最后；第一次进灵宠园另有一条通知（app/pet-play-notice.tsx）
const playPages=():Page[]=>[{seal:'分',title:petPlayNotice.title,lead:petPlayNotice.lead,items:[...petPlayNotice.items]}];
function Tour({wisdom,fields,bots,summon,onClose,onOpen,notice}:{wisdom:TourWisdom;fields?:FieldView;bots?:BotRewards;summon?:SummonFacts;notice?:boolean;onClose:()=>void;onOpen?:()=>void}){
 // 首次弹出只讲灵蛋召唤；从按钮再看时接着灵宠大赛、场地和以前的约战、技能教程
 const mine=summon?summonPages(summon):[],list=notice?mine:[...mine,...cupPages(),...botPages(bots??defaultBotRewards),...fieldPages(),...pages(wisdom),...beastPages(),...worldPages(),...playPages()],[at,setAt]=useState(0),page=list[at],last=at===list.length-1;
 return <Dialog open onOpenChange={open=>{if(!open)onClose()}}><DialogContent className="nf-tour" data-notice={notice||undefined}>
  <DialogHeader>
   <p className="nf-kicker">灵宠新玩法 · {at+1}/{list.length}</p>
   <div className="nf-head"><span className="nf-seal" aria-hidden="true">{page.seal}</span><DialogTitle>{page.title}</DialogTitle></div>
   <DialogDescription>{page.lead}</DialogDescription>
  </DialogHeader>
  {page.items.length>0&&<ol className="nf-items">{page.items.map(x=><li key={x}>{x}</li>)}</ol>}
  {page.fields&&<FieldList weights={fields?.weights} off={fields?.off}/>}
  {page.arts&&<table className="nf-arts"><caption>{artIds.length} 种系统秘术（Lv.1 → Lv.{skillMaxLevel}，实际倍率以灵宠面板为准）</caption><tbody>{artIds.map(id=><tr key={id}>
   <th scope="row">{petArts[id].name}<small>{petArts[id].element}</small></th><td>{artEffect(id,1)}<span aria-hidden="true"> → </span><span className="nf-sr">，满级 </span>{artEffect(id,skillMaxLevel)}</td></tr>)}</tbody></table>}
  <div className="nf-dots" aria-hidden="true">{list.map((_,i)=><i key={i} className={i===at?'on':''}/>)}</div>
  <div className="nf-actions">
   {at>0&&<button type="button" className="ghost" onClick={()=>setAt(at-1)}>上一步</button>}
   {!last&&<button type="button" className="primary" onClick={()=>setAt(at+1)}>下一步</button>}
   {last&&onOpen&&<button type="button" className="primary" onClick={()=>{onClose();onOpen()}}>{notice?'去召唤':'去灵宠园'}</button>}
   {last&&<button type="button" className={onOpen?'ghost':'primary'} onClick={onClose}>知道了</button>}
   {!last&&<button type="button" className="nf-skip" onClick={onClose}>跳过</button>}
  </div>
 </DialogContent></Dialog>;
}

/** Shown once per account on this device when the member visits the game (waits while another popup is open). */
export default function TourPopup({accountId,wisdom,fields,summon,blocked,onOpen}:{accountId:string;wisdom:TourWisdom;fields?:FieldView;summon:SummonFacts;blocked:boolean;onOpen?:()=>void}){
 const [closed,setClosed]=useState(()=>tourSeen(accountId));
 // 旧版本存下的页面数据里没有召唤：先不弹，也不记成看过
 if(closed||blocked||!summon)return null;
 return <Tour notice wisdom={wisdom} fields={fields} summon={summon} onOpen={onOpen} onClose={()=>{rememberTour(accountId);setClosed(true)}}/>;
}

/** 「新玩法教程」 in the 灵宠园: read the tutorial again any time. */
export function TourButton({wisdom,fields,bots,summon}:{wisdom:TourWisdom;fields?:FieldView;bots?:BotRewards;summon?:SummonFacts}){
 const [open,setOpen]=useState(false);
 return <>
  <button type="button" className="ghost nf-again" onClick={()=>setOpen(true)}>新玩法教程</button>
  {open&&<Tour wisdom={wisdom} fields={fields} bots={bots} summon={summon} onClose={()=>setOpen(false)}/>}
 </>;
}
