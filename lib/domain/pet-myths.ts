import type {BattleStep,Side,Skill,SkillId} from './pet-battle-rules';

/** 山海本命招式。结算只读双方本场状态，不取账号、玩法库存或系统时钟。 */
export const mythTraits={
 dijiang:{name:'六足鼓阵',effect:'六拍一轮。本命招命中才走拍，正好落在第三拍回复气血上限的 9%，落在第六拍本击增伤 38%。越过拍点没有奖励。',counter:'看鼓点留防守。失手、闪避和免疫都会打乱节奏。'},
 bifang:{name:'火兆',effect:'布下火线后，看对手下一招。有冷却的招式引燃火兆，让毕方择机增伤或回血。零冷却招式可灭火。',counter:'看见火线，改用零冷却招式。若要放大招，准备接下反扑。'},
 fuzhu:{name:'刻水',effect:'用刻川记下当前气血。其后可用回澜收回一半净损失，或让决堤把落差变成伤害。两者只可选一次。',counter:'在刻川后用小招周旋，别让水位一次降得太多。'},
 qinglong:{name:'三候潮',effect:'潮位随命中在低潮、涨潮、满潮间循环。引澜能从低潮直达满潮。满潮可用叩川收潮，化形后也可留给四海倒悬。',counter:'看见满潮就准备防守，拖过强势一招。'},
 zhuque:{name:'离巢羽',effect:'寄出一根火羽，在随后第二次本命命中时飞回。可以提前召回，也可以等它自然回巢。',counter:'数清回羽时机。回羽也会失手，免疫期间不结算。'},
 zhulong:{name:'开阖昼夜',effect:'昼相本命伤害提高 18%。夜相自身受到的直接伤害减少 18%。每次本命命中切换，启明与闭晦可指定下个时相。',counter:'夜相留招，趁它转入白昼再打。'},
 qiongqi:{name:'逐凶',effect:'记住对手上一招直接造成的实际伤害。伤害越高，紧接的本命反扑越强，最多提高 40%。',counter:'用小招或辅助招隔开重击。持续伤害不会激起反扑。'},
 taowu:{name:'逆骨',effect:'冲撞用自己的气血换取高伤害，每次最多付出上限的 6%，最低留 1 点。生命越低，背水和不退越强。',counter:'留好收尾招，别在低血量阶段和它拖。'},
 taotie:{name:'吞时',effect:'吞掉对手最长冷却的一部分换取额外伤害。代价是对手会提前拿回那一招。',counter:'刚放过的长冷却大招可能更快转好，抓住提前出招的窗口。'},
 xiezhi:{name:'辨曲直',effect:'对手重用最近两招之一，就记下一条罪证，下次本命命中判罚。明察期间还查前三招和连续同冷却的招式。',counter:'明察时错开冷却时长。出招前看「会被判罚」提示。'},
 pixiu:{name:'聚散有时',effect:'最多攒三颗金珠。满珠再用衔金可掷珠增伤，成年后还可用散财回血，化形后用金阙大开爆发。',counter:'三珠时防大招。逼它提早散财，就少一次爆发。'},
 // 设计稿五只新灵宠（五只新灵宠设计.md）。
 huodou:{name:'食火',effect:'最多攒三个火囊。对方烧着时衔炭攒一个，吞焰把对方剩下的灼烧吃掉换成火囊和气血；别人烧它，它当场吞下也算一个。燎天把火囊全喷出去。两个以上算蓄力（巧）。',counter:'它身上有两个火囊时用刚势秘术打中，火囊全散。不让它点着你，它就攒不起来。'},
 wenyao:{name:'夜飞',effect:'夜跃后腾空到下一次出招前，直接伤害少受 20%。腾空时用穿浪、月下飞鳐会越过对方的护体并增伤，出招后落回水里。腾空算蓄力（巧）。',counter:'它腾空时别开护体，用刚势秘术打中能把它击落。落水那一手没有加成。'},
 feilian:{name:'八风',effect:'每次出招和上一招不同并且打中，风势加一层，最多三层，每层本命伤害 +7%。重复同一招、整招落空或被控住没出成招，风势清零。用秘术势克成功，风势直接满。',counter:'冰封、麻痹、声东击西和闪避都能吹散风势。别让它连着势克。'},
 dangkang:{name:'岁稔',effect:'被一招打掉上限 18% 以上的气血就囤一颗谷，最多三颗，每颗让直接伤害少受 4%。伏垄期间挨打必囤。开仓把谷换成气血，大穰按谷增伤，对方刚用过重击时更狠。',counter:'用小招和灼烧、中毒磨它，不给谷。它伏垄时算守，巧势秘术能拆掉。'},
 kui:{name:'一鼓作气',effect:'开场鼓气三点，每点本命伤害 +8%。擂鼓、雷音各耗一点，出入风雨耗两点，独足踏回一点。雷音打中会震散对方的蓄力和伏印，对方在巧势时再增伤。',counter:'开场两手最凶，先护体或用守势秘术反震。鼓气打空以后它要踏步回气。'}
} as const;
export type MythKind=keyof typeof mythTraits;
export function isMyth(kind:string):kind is MythKind{return Object.hasOwn(mythTraits,kind)}

const actions={
 dijiang:[
  ['djTap','踏拍',1,0,'前进一拍'],
  ['djPair','错步',1.43,3,'前进两拍'],
  ['djTrio','三叠舞',1.53,3,'前进三拍'],
  ['djDrum','天山六律',1.86,4,'前进四拍']],
 bifang:[
  ['bfBeak','啄星',1,0,'消耗已燃火兆时伤害提高 42%'],
  ['bfWarn','画地为烽',1.32,3,'布下火线，替换旧的火兆'],
  ['bfCinder','饮烬',1.5,3,'消耗已燃火兆时回复气血上限的 12%'],
  ['bfSky','焚霄一足',1.9,4,'消耗已燃火兆时伤害提高 48%']],
 fuzhu:[
  ['fzMark','刻川',1,0,'记下出招时的气血，替换旧水位'],
  ['fzFord','涉川',1.4,3,'已有水位且气血下降时增伤 20%，保留水位'],
  ['fzReturn','回澜',1.42,3,'消耗水位，回复净损失的 50%，最多为气血上限的 16%'],
  ['fzFlood','四渎决堤',1.87,4,'消耗水位，每损失上限的 1% 增伤 1.5%，最多提高 45%']],
 qinglong:[
  ['qlRipple','叩川',1,0,'潮位前进一格，满潮时收潮增伤 24%'],
  ['qlRise','引澜',1.31,3,'潮位前进两格'],
  ['qlReef','分水',1.48,3,'涨潮时增伤 35% 并回复上限的 6%，命中后退一格'],
  ['qlSea','四海倒悬',1.84,4,'满潮时伤害提高 42%，命中后退至低潮']],
 zhuque:[
  ['zqSpark','点朱',1,0,'推进回羽倒计时'],
  ['zqSend','寄羽',1.39,3,'若无在途火羽，寄出一羽，回巢追加 ×0.68'],
  ['zqCall','归翎',1.45,3,'提前召回在途火羽，并回复上限的 8%'],
  ['zqSky','南明照野',1.89,4,'召回在途火羽，回羽倍率提升至 ×1.05']],
 zhulong:[
  ['zlHour','移晷',1,0,'昼夜交替'],
  ['zlDay','启明',1.41,3,'命中后转为白昼'],
  ['zlNight','闭晦',1.38,3,'命中后转为黑夜'],
  ['zlEclipse','日月同辉',1.9,4,'昼夜交替，夜间施放额外回复上限的 9%']],
 qiongqi:[
  ['qqBite','咬风',1,0,'承接逐凶'],
  ['qqSnarl','听恶',1.36,3,'对手上一招没有直接伤害时，本招伤害提高 28%'],
  ['qqWing','倒翼',1.56,3,'追击时回复对手上招直接伤害的 30%，最多回复上限的 8%'],
  ['qqHunt','百里猎凶',1.9,4,'若对手上一招打掉至少 20% 气血，伤害再提高 12%']],
 taowu:[
  ['twFang','挑牙',1,0,'不消耗气血'],
  ['twRush','犀冲',1.9,3,'命中付出最多 6% 气血，最低留 1 点'],
  ['twStand','背水',1.37,3,'损血比例的一半转为增伤，收回上次犀冲付出的气血'],
  ['twLast','万山不退',1.85,4,'损血比例的六成转为增伤，最高 60%']],
 taotie:[
  ['ttSnap','吞音',1,0,'不消耗对手冷却'],
  ['ttBite','啮刻',1.33,3,'吞一回合冷却，伤害提高 34%'],
  ['ttMeal','鼎食',1.44,3,'吞一回合冷却，回复上限的 10%'],
  ['ttFeast','万象入鼎',1.87,4,'最多吞两回合冷却，每回合使本招伤害提高 21%']],
 xiezhi:[
  ['xzTap','叩角',1,0,'有罪证时判罚，伤害提高 40%'],
  ['xzAsk','明察',1.41,3,'判罚增伤 40%；无罪证时明察对手两招，查重扩为三招，连续同冷却也算重复'],
  ['xzMirror','照心',1.52,3,'判罚提高 40%，并回复气血上限的 8%'],
  ['xzJudge','一角定谳',1.9,4,'有罪证时判罚，伤害提高 55%']],
 pixiu:[
  ['pxCoin','衔金',1,0,'收一珠；已有三珠时改为掷出三珠，增伤 36%'],
  ['pxStore','聚宝',1.45,3,'收两珠'],
  ['pxHeal','散财',1.32,3,'每珠回复气血上限的 5%，花掉现有金珠'],
  ['pxVault','金阙大开',1.82,4,'每珠提高 20% 伤害，花掉现有金珠']],
 huodou:[
  ['hdBite','衔炭',1,0,'对方灼烧时攒一个火囊；已有三个时改为喷出，增伤 36%'],
  ['hdSpit','吐焰',1,3,'灼烧 3 回合'],
  ['hdGulp','吞焰',1.2,3,'吞掉对方剩下的灼烧，每回合攒一个火囊并回复气血上限的 4%'],
  ['hdBlaze','燎天',1.5,4,'每个火囊增伤 14%，花掉全部火囊']],
 wenyao:[
  ['wyFin','拍鳍',1,0,'腾空时改为掠水，增伤 25%'],
  ['wyLeap','夜跃',1.25,3,'腾空：到下一次出招前直接伤害少受 20%'],
  ['wyDive','穿浪',1.25,3,'腾空时越过护体，增伤 35%，回复气血上限的 6%'],
  ['wySky','月下飞鳐',1.55,4,'腾空时越过护体，增伤 45%']],
 feilian:[
  ['flPeck','啄风',1,0,'承接风势'],
  ['flGale','回风',1.35,3,'风势两层以上时追加一击 ×0.4'],
  ['flCalm','息羽',1.4,3,'花掉全部风势，每层回复气血上限的 5%'],
  ['flEight','八风齐至',1.75,4,'风势满三层时追加两击各 ×0.35，并花掉风势']],
 dangkang:[
  ['dkTusk','拱牙',1,0,'不消耗谷'],
  ['dkBrace','伏垄',1.2,3,'到下一次出招前直接伤害少受 20%，期间挨到攻击招必囤一颗谷'],
  ['dkFeast','开仓',1.35,3,'花掉全部谷，每颗回复气血上限的 6%'],
  ['dkHarvest','大穰',1.7,4,'每颗谷增伤 10%，不消耗；对方上一手是重击或刚势时再增伤 15%']],
 kui:[
  ['kuStep','独足踏',1,0,'回一点鼓气'],
  ['kuDrum','擂鼓',1.35,3,'耗一点鼓气'],
  ['kuRoar','雷音',1.4,3,'耗一点鼓气，震散对方的蓄力和伏印；对方在巧势时增伤 20%'],
  ['kuStorm','出入风雨',1.75,4,'耗两点鼓气']]
} as const;
/** 只供显式选择试用的练习副本使用。正式战斗仍读取原始 powerOf 和 petSkills。 */
export const trialPower:Record<MythKind,[number,number,number]>={
 dijiang:[0.85,0.99,1.255],
 bifang:[1.052,1.267,1.46],
 fuzhu:[0.862,0.99,1.26],
 qinglong:[0.885,1.015,1.225],
 zhuque:[0.827,0.921,1.17],
 zhulong:[0.837,1.095,1.19],
 qiongqi:[0.764,0.865,0.991],
 taowu:[0.71,0.742,0.865],
 taotie:[0.94,1.092,1.242],
 xiezhi:[0.7,0.804,1.04],
 pixiu:[0.896,1.123,1.41],
 // 设计稿五只新灵宠：scripts/pet-newpets-tune.ts 按同稀有度平均五成调。
 huodou:[0.694,0.848,0.988],wenyao:[0.77,0.81,1.029],feilian:[0.779,0.827,1.082],dangkang:[0.839,0.902,1.042],kui:[0.777,1.011,1.316],
};
export type MythMove=typeof actions[MythKind][number][0];
export const mythSkills={} as Record<MythKind,[Skill,Skill,Skill,Skill]>;
export const mythPower={} as Record<MythMove,number>;
for(const kind of Object.keys(actions) as MythKind[]){
 const list=actions[kind].map(([id,name,mult,cd,effect])=>{
  mythPower[id]=mult;
  return {id,name,cd,effect:'伤害 ×'+mult+'，'+effect};
 });
 mythSkills[kind]=[list[0],list[1],list[2],list[3]];
}
// phase 是每只灵宠的独立计数（拍点、潮位、水位或火兆）。只随本场、该只灵宠保存。
export type MythState={phase:number;stake?:number;lastDamage?:number;last?:SkillId;previous?:SkillId;third?:SkillId;lastCd?:number;watch?:number;
 /** 设计稿：当康伏垄中；飞廉自己的上一招；这一手开始了但还没出成（被控住就留着）。 */brace?:true;own?:SkillId;pending?:true};
/** 开场的计数：夔牛鼓气三点，其余从零起。 */
export const mythOpening=(kind:string)=>kind==='kui'?3:0;
type StanceFoe={stanceHeavy?:boolean;stanceTrick?:boolean;scrollMark?:unknown;charged?:boolean;tiger?:string};
/** 新灵宠自己的状态算哪一势（lib/domain/pet-stances.ts stanceState）：火囊两个以上、腾空算巧，伏垄算守。 */
export function mythStance(p:{f:{kind:string};myth?:MythState}):'qiao'|'shou'|undefined{
 const m=p.myth;if(!m)return;
 if(p.f.kind==='huodou'&&m.phase>=2||p.f.kind==='wenyao'&&m.phase===1)return 'qiao';
 if(p.f.kind==='dangkang'&&m.brace)return 'shou';
}
const tricky=(foe:Side)=>{const x=foe as Side&StanceFoe;return !!(x.scrollMark||x.charged||x.tiger==='ready'||x.stanceTrick||mythStance(foe)==='qiao')};
/** 刚势克打中或夔牛雷音：火囊散尽、文鳐击落。 */
export function mythScatter(p:{f:{kind:string};myth?:MythState}){
 if(mythStance(p)!=='qiao')return false;
 p.myth!.phase=0;return true;
}
/** 巧势克拆防护：伏垄也算一层。 */
export function mythStrip(p:{f:{kind:string};myth?:MythState}){
 if(mythStance(p)!=='shou')return '';
 delete p.myth!.brace;return '伏垄';
}
/** 自己这一手开始（被控住跳过也会调用）：伏垄到此为止；上一手没出成，飞廉的风势散掉。 */
export function mythBegin(me:{f:{kind:string};myth?:MythState}){
 const m=me.myth;if(!m)return;
 delete m.brace;
 if(me.f.kind==='feilian'){if(m.pending)m.phase=0;m.pending=true}
}
/** 自己这一手打完（本命招和秘术都算）。counter 是这一手势克成功。 */
export function mythAfter(me:{f:{kind:string};myth?:MythState},id:string,hits:readonly {damage:number;miss?:boolean}[],counter:boolean,step:{note?:string}){
 const m=me.myth;if(!m)return;
 if(me.f.kind==='wenyao'&&id!=='wyLeap'&&m.phase===1){m.phase=0}
 if(me.f.kind==='feilian'){
  delete m.pending;
  const whiffed=hits.length>0&&hits.every(h=>h.miss);
  if(id===m.own||whiffed){if(m.phase)note(step,'风势散了');m.phase=0}
  else{m.phase=counter?3:Math.min(3,m.phase+1);note(step,counter?'势克 · 风势满':'风势 '+m.phase+'/3')}
  m.own=id as SkillId;
 }
}
const tides=['低潮','涨潮','满潮'];
export function mythStatus(me:Side){
 const v=me.myth?.phase??0;
 switch(me.f.kind){
  case 'dijiang':return '鼓点 '+v+'/6';
  case 'bifang':return v===1?'火线 · 零冷却可灭火':v===2?'火兆已燃':'火息';
  case 'fuzhu':return v?'水位 '+v+' · 落差 '+Math.max(0,v-me.hp):'未刻水位';
  case 'qinglong':return tides[v];
  case 'zhuque':return v?'回羽还剩 '+v+' 招':'火羽在巢';
  case 'zhulong':return v?'夜 · 减伤':'昼 · 增伤';
  case 'qiongqi':return '逐凶 '+v+'%';
  case 'taowu':return '损血 '+Math.round(100*(1-me.hp/me.f.max))+'%'+(me.myth?.stake?' · 可收回 '+me.myth.stake:'');
  case 'taotie':return '吞时';
  case 'xiezhi':return v?'可判罚':me.myth?.watch?'明察 · 剩 '+me.myth.watch+' 招':'察招';
  case 'pixiu':return '金珠 '+v+'/3';
  case 'huodou':return '火囊 '+v+'/3'+(v>=2?' · 蓄力':'');
  case 'wenyao':return v?'腾空 · 减伤':'在水';
  case 'feilian':return '风势 '+v+'/3';
  case 'dangkang':return '谷 '+v+'/3'+(me.myth?.brace?' · 伏垄':'');
  case 'kui':return '鼓气 '+v+'/3';
  default:return '';
 }
}
export const isMythMove=(id:SkillId):id is MythMove=>Object.hasOwn(mythPower,id);
export const mythDefense=(me:Side)=>me.f.kind==='zhulong'&&me.myth?.phase===1?.82:
 me.f.kind==='wenyao'&&me.myth?.phase===1?.8:
 me.f.kind==='dangkang'&&me.myth?(1-.04*me.myth.phase)*(me.myth.brace?.8:1):1;
function longest(foe:Side){
 let key:SkillId|undefined,turns=0;
 for(const id of Object.keys(foe.cd) as SkillId[]){
  const remaining=foe.cd[id]??0;
  if(remaining>turns){key=id;turns=remaining}
 }
 return {key,turns};
}
function biteSize(id:SkillId,turns:number){
 return Math.min(turns,id==='ttFeast'?2:id==='ttBite'||id==='ttMeal'?1:0);
}
const nextTide=(k:number,id:SkillId)=>id==='qlSea'?0:(k+(id==='qlRise'||id==='qlReef'?2:1))%3;
const pearls=(k:number,id:SkillId)=>Math.min(3,k+(id==='pxStore'?2:1));
const wingHeal=(body:number,damage:number)=>Math.round(Math.min(body*.08,damage*.3));
const rushCost=(hp:number,body:number)=>Math.min(hp-1,Math.round(body*.06));
const beat=(k:number,id:SkillId)=>k+(id==='djTap'?1:id==='djPair'?2:id==='djTrio'?3:4);
export function mythFactor(me:Side,foe:Side,id:MythMove){
 const k=me.myth?.phase??0;
 switch(me.f.kind){
  case 'dijiang':return beat(k,id)===6?1.38:1;
  case 'bifang':return k===2?(id==='bfSky'?1.48:id==='bfBeak'?1.42:1):1;
  case 'fuzhu':return k>me.hp?(id==='fzFlood'?1+Math.min(.45,1.5*(k-me.hp)/me.f.max):id==='fzFord'?1.2:1):1;
  case 'qinglong':return id==='qlSea'&&k===2?1.42:id==='qlRipple'&&k===2?1.24:id==='qlReef'&&k===1?1.35:1;
  case 'zhulong':return k===0?1.18:1;
  case 'qiongqi':return (1+k/100)*(id==='qqSnarl'&&!me.myth?.lastDamage&&!k?1.28:id==='qqHunt'&&k>=20?1.12:1);
  case 'taowu':return 1+(1-me.hp/me.f.max)*(id==='twStand'?.5:id==='twLast'?.6:0);
  case 'taotie':return 1+biteSize(id,longest(foe).turns)*(id==='ttBite'?.34:id==='ttFeast'?.21:0);
  case 'xiezhi':return k?(id==='xzJudge'?1.55:1.4):1;
  case 'pixiu':return id==='pxVault'?1+k*.2:id==='pxCoin'&&k===3?1.36:1;
  case 'huodou':return id==='hdBlaze'?1+k*.14:id==='hdBite'&&k===3?1.36:1;
  case 'wenyao':return k===1?(id==='wySky'?1.45:id==='wyDive'?1.35:id==='wyFin'?1.25:1):1;
  case 'feilian':return 1+k*.07;
  case 'dangkang':return id==='dkHarvest'?(1+k*.1)*((foe as Side&StanceFoe).stanceHeavy?1.15:1):1;
  case 'kui':return (1+k*.08)*(id==='kuRoar'&&tricky(foe)?1.2:1);
  default:return 1;
 }
}


// 明察不看对手未选的动作。出招提示和实际判罚用同一条规则。
function repeats(m:MythState,id:SkillId,cd:number){
 return id===m.last||id===m.previous||!!m.watch&&(id===m.third||cd===m.lastCd);
}

/** 只读当前状态，展示命中时的变化。不会预先掷命中、会心或伤害。 */
export function mythHint(me:Side,foe:Side,move:Skill){
 const {id,cd}=move;
 const risk=foe.f.kind==='bifang'&&foe.myth?.phase===1?(cd?'越线点火':'可灭火'):
  foe.f.kind==='xiezhi'&&foe.myth&&!foe.myth.phase&&repeats(foe.myth,id,cd)?'会被判罚':
  foe.f.kind==='dangkang'&&foe.myth?.brace?'它在伏垄，挨打就囤谷':
  foe.f.kind==='wenyao'&&foe.myth?.phase===1?'它在腾空，少受 20%':'';
 const m=me.myth;
 if(!m||!isMythMove(id)||me.f.sheet?.[id]?.replace)return risk;
 const k=m.phase,delta=Math.round((mythFactor(me,foe,id)-1)*100);
 let hint=delta?'伤害 +'+delta+'%':'';
 if(me.f.kind==='dijiang'){
  const n=beat(k,id);
  hint=n===6?'第六拍 增伤38%':n===3?'第三拍 回气9%':'落在第 '+(n%6)+' 拍';
 }else if(me.f.kind==='bifang'&&id==='bfCinder'&&k===2)hint='可饮烬回气';
 else if(me.f.kind==='fuzhu'){
  if(id==='fzMark')hint=k?'重记水位':'记录水位';
  if(id==='fzReturn'&&k>me.hp)hint='可回气 '+Math.round(Math.min((k-me.hp)*.5,me.f.max*.16));
  if((id==='fzFlood'||id==='fzReturn')&&!k)hint='未记录水位';
 }else if(me.f.kind==='qinglong'){
  if(id==='qlRipple'&&k===2)hint='收潮 +24%';
  else if(id==='qlReef'&&k===1)hint='增伤 35% · 回气 6%';
  else if(!delta)hint='转为'+tides[nextTide(k,id)];
 }else if(me.f.kind==='zhuque'&&k&&(id==='zqSky'||id==='zqCall'||k===1))hint='火羽回巢';
 else if(me.f.kind==='qiongqi'&&id==='qqWing'&&m.lastDamage){
  const gain=wingHeal(me.f.max,m.lastDamage);
  if(gain)hint=[hint,'回气 '+gain].filter(Boolean).join(' · ');
 }else if(me.f.kind==='taowu'){
  if(id==='twRush')hint='付出 '+rushCost(me.hp,me.f.max)+' 气血';
  if(id==='twStand'&&m.stake)hint+=' · 收回 '+m.stake;
 }else if(me.f.kind==='taotie'&&id!=='ttSnap'){
  const n=biteSize(id,longest(foe).turns);
  hint=n?'吞 '+n+' 回合 · '+(id==='ttMeal'?'回气 10%':hint):'无冷却可吞';
 }else if(me.f.kind==='xiezhi'&&!k&&id==='xzAsk')hint='明察两招';
 else if(me.f.kind==='pixiu'){
  if(id==='pxHeal')hint=k?'回气 '+k*5+'%':'无珠可用';
  if(id==='pxVault'&&!k)hint='无珠可用';
  if(id==='pxStore'||id==='pxCoin')hint=id==='pxCoin'&&k===3?'掷三珠 +36%':'金珠 '+pearls(k,id)+'/3';
 }else if(me.f.kind==='huodou'){
  const lit=foe.burn&&foe.burnBy!=='coil'?foe.burn:0;
  if(id==='hdBite')hint=k===3?'喷三个火囊 +36%':lit?'攒火囊 '+(k+1)+'/3':'对方没烧着';
  if(id==='hdGulp')hint=lit?'吞 '+lit+' 回合灼烧 · 回气 '+lit*4+'%':'无火可吞';
  if(id==='hdBlaze'&&!k)hint='没有火囊';
 }else if(me.f.kind==='wenyao'){
  if(id==='wyLeap')hint=k?'已在腾空':'腾空 · 少受 20%';
  else if(k&&id!=='wyFin')hint+=' · 越过护体';
  else if(!k&&id!=='wyFin')hint='先夜跃才越过护体';
 }else if(me.f.kind==='feilian'){
  if(id===m.own)hint='重复上一招 · 风势会散';
  else if(id==='flEight'&&k===3)hint+=' · 追加两击';
  else if(id==='flCalm')hint=k?'回气 '+k*5+'%':'没有风势';
  else hint=[hint,'风势 → '+Math.min(3,k+1)+'/3'].filter(Boolean).join(' · ');
 }else if(me.f.kind==='dangkang'){
  if(id==='dkBrace')hint='伏垄 · 少受 20%';
  if(id==='dkFeast')hint=k?'回气 '+k*6+'%':'没有谷';
 }else if(me.f.kind==='kui'){
  if(id==='kuStep')hint=k<3?'鼓气 → '+(k+1)+'/3':'鼓气已满';
  else if(!k)hint='鼓气已竭';
  else if(id==='kuRoar'&&tricky(foe))hint+=' · 可震散蓄力';
 }
 return [hint,risk].filter(Boolean).join(' · ');
}
type Hit=NonNullable<BattleStep['hits']>[number];
type Action=Pick<BattleStep,'note'|'heal'>;
function note(step:Action,line:string){step.note=[step.note,line].filter(Boolean).join('，')}
function restore(me:Side,step:Action,amount:number){
 const before=me.hp;
 me.hp=Math.min(me.f.max,me.hp+Math.round(amount));
 if(me.hp>before)step.heal=(step.heal??0)+me.hp-before;
}
/** 每次本命出手只结算一次。火羽沿用普通命中通道，不额外获得回合。 */
export function castMyth(me:Side,foe:Side,id:MythMove,power:number,step:Action,hits:Hit[],strike:(mult:number,opts?:{breakWard?:boolean})=>Hit,body=me.f.max,more?:()=>boolean){
 const m=me.myth!,k=m.phase;
 const recover=(n:number)=>{if(me.f.sheet?.[id]?.heal===undefined)restore(me,step,n)};
 // 文鳐腾空时的穿浪、月下飞鳐越过护体。
 const over=me.f.kind==='wenyao'&&k===1&&(id==='wyDive'||id==='wySky');
 const hit=over?strike(power*mythFactor(me,foe,id),{breakWard:true}):strike(power*mythFactor(me,foe,id));hits.push(hit);
 if(hit.damage<=0)return;
 switch(me.f.kind){
  case 'dijiang':{
   const next=beat(k,id);
   m.phase=next%6;
   if(next===3)recover(body*.09);
   note(step,next===6?'第六拍 · 合律增伤':next===3?'第三拍 · 和鸣回气':mythStatus(me));break;
  }
  case 'bifang':
   if(id==='bfWarn'){m.phase=1;note(step,'布下火线 · 零冷却招式可灭火')}
   else if(k===2){
    m.phase=0;
    if(id==='bfCinder')recover(body*.12);
    note(step,id==='bfCinder'?'饮烬回气':'火兆引爆');
   }
   break;
  case 'fuzhu':
   if(id==='fzMark'){m.phase=me.hp;note(step,mythStatus(me))}
   else if(k&&(id==='fzReturn'||id==='fzFlood')){
    const loss=Math.max(0,k-me.hp);
    if(id==='fzReturn')recover(Math.min(loss*.5,body*.16));
    m.phase=0;note(step,(id==='fzReturn'?'回澜':'决堤')+' · 水位落差 '+loss);
   }else if(id==='fzFord'&&k>me.hp)note(step,'涉川借势');
   break;
  case 'qinglong':
   if(id==='qlReef'&&k===1)recover(body*.06);
   m.phase=nextTide(k,id);
   note(step,(id==='qlSea'&&k===2?'满潮决堤 · ':id==='qlRipple'&&k===2?'叩川收潮 · ':id==='qlReef'&&k===1?'趁势分水 · ':'')+mythStatus(me));break;
  case 'zhuque':{
   if(k&&(id==='zqSky'||id==='zqCall'||k===1)){
    if(foe.hp>0&&more&&!more())return;
    if(foe.hp>0)hits.push(strike(id==='zqSky'?1.05:.68));
    if(id==='zqCall')recover(body*.08);
    m.phase=0;note(step,'火羽回巢');
   }else if(k){m.phase--;note(step,mythStatus(me))}
   else if(id==='zqSend'){m.phase=2;note(step,'寄羽 · 两招后回巢')}
   break;
  }
  case 'zhulong':
   if(k&&id==='zlEclipse')recover(body*.09);
   m.phase=id==='zlDay'?0:id==='zlNight'?1:1-k;
   note(step,'转为'+mythStatus(me));break;
  case 'qiongqi':
   if(m.lastDamage&&id==='qqWing')recover(wingHeal(body,m.lastDamage));
   note(step,k?'逐凶 +'+k+'%':id==='qqSnarl'&&!m.lastDamage?'听恶先发':'循迹');m.phase=0;m.lastDamage=0;break;
  case 'taowu':
   if(id==='twRush'){
    const loss=rushCost(me.hp,body);
    me.hp-=loss;m.stake=loss;note(step,'冲撞消耗 '+loss+' 气血');
   }else if(id==='twStand'||id==='twLast'){
    note(step,'逆骨 · '+mythStatus(me));
    if(id==='twStand'&&m.stake){recover(m.stake);m.stake=0}
   }
   break;
  case 'taotie':{
   const {key,turns}=longest(foe),n=biteSize(id,turns);
   if(key&&n){foe.cd[key]=turns-n;note(step,'吞时 · 对方冷却缩短 '+n+' 回合');if(id==='ttMeal')recover(body*.1)}
   break;
  }
  case 'xiezhi':
   if(k){m.phase=0;note(step,'判罚');if(id==='xzMirror')recover(body*.08)}
   else if(id==='xzAsk'){m.watch=2;note(step,'明察两招 · 查重与同律')}
   break;
  case 'pixiu':
   if(id==='pxCoin'&&k===3){m.phase=0;note(step,'掷出三珠 · 衔金增伤')}
   else if(id==='pxHeal'||id==='pxVault'){
    if(id==='pxHeal')recover(body*.05*k);
    m.phase=0;note(step,'花费 '+k+' 颗金珠');
   }else{m.phase=pearls(k,id);note(step,mythStatus(me))}
   break;
  case 'huodou':
   if(id==='hdSpit'){foe.burn=3;foe.burnBy='spark';note(step,'灼烧')}
   else if(id==='hdGulp'){
    const n=foe.burnBy==='coil'?0:foe.burn;
    if(n){foe.burn=0;m.phase=Math.min(3,k+n);recover(body*.04*n);note(step,'吞焰 · 吃掉 '+n+' 回合灼烧 · '+mythStatus(me))}
   }else if(id==='hdBlaze'){if(k){m.phase=0;note(step,'喷出 '+k+' 个火囊')}}
   else if(k===3){m.phase=0;note(step,'喷出三个火囊')}
   else if(foe.burn&&foe.burnBy!=='coil'){m.phase=k+1;note(step,mythStatus(me))}
   break;
  case 'wenyao':
   if(id==='wyLeap'){m.phase=1;note(step,'腾空 · 直接伤害少受 20%')}
   else if(k===1){if(id==='wyDive')recover(body*.06);note(step,id==='wyFin'?'掠水':'越过护体 · 落回水中')}
   break;
  case 'feilian':
   if(id==='flGale'&&k>=2&&foe.hp>0&&(!more||more()))hits.push(strike(.4));
   else if(id==='flCalm'&&k){recover(body*.05*k);m.phase=0;note(step,'息羽 · 花掉 '+k+' 层风势')}
   else if(id==='flEight'&&k===3){
    for(let i=0;i<2&&foe.hp>0&&(!more||more());i++)hits.push(strike(.35));
    m.phase=0;note(step,'八风齐至');
   }
   break;
  case 'dangkang':
   if(id==='dkBrace'){m.brace=true;note(step,'伏垄 · 直接伤害少受 20%')}
   else if(id==='dkFeast'&&k){recover(body*.06*k);m.phase=0;note(step,'开仓 · 花掉 '+k+' 颗谷')}
   else if(id==='dkHarvest'&&k)note(step,'大穰 · '+k+' 颗谷');
   break;
  case 'kui':
   if(id==='kuStep')m.phase=Math.min(3,k+1);
   else{
    m.phase=Math.max(0,k-(id==='kuStorm'?2:1));
    if(id==='kuRoar'){
     const x=foe as Side&StanceFoe;
     if(x.scrollMark||x.charged||x.tiger==='ready'||mythStance(foe)==='qiao'){
      delete x.scrollMark;foe.charged=false;if(x.tiger==='ready')delete (foe as Side).tiger;mythScatter(foe);note(step,'雷音 · 震散蓄力');
     }
    }
   }
   note(step,mythStatus(me));break;
 }
}
/** 对手的技能，包括秘术和未命中的攻击。换宠、跳过和回合末的持续伤害不算出招。 */
export function observeMyth(foe:Side,move:Pick<Skill,'id'|'cd'>,previousHp:number,step:Action){
 const m=foe.myth;
 if(!m||foe.hp<=0)return;
 const {id,cd}=move;
 if(foe.f.kind==='bifang'&&m.phase===1){
  m.phase=cd>0?2:0;
  note(step,cd>0?'越过火线 · 火兆已燃':'避开火线 · 火兆熄灭');
 }
 if(foe.f.kind==='qiongqi'){
  m.lastDamage=Math.max(0,previousHp-foe.hp);
  m.phase=Math.min(40,Math.floor(100*m.lastDamage/foe.f.max));
 }
 if(foe.f.kind==='xiezhi'){
  if(!m.phase&&repeats(m,id,cd)){
   m.phase=1;m.watch=0;note(step,'獬豸识破 · 可判罚');
  }else if(m.watch)m.watch--;
  m.third=m.previous;m.previous=m.last;m.last=id;m.lastCd=cd;
 }
 if(foe.f.kind==='huodou'&&foe.burn&&foe.burnBy!=='coil'){
  foe.burn=0;m.phase=Math.min(3,m.phase+1);note(step,'祸斗吞下灼烧 · '+mythStatus(foe));
 }
 if(foe.f.kind==='dangkang'){
  const lost=Math.max(0,previousHp-foe.hp);
  if(m.phase<3&&lost>0&&(m.brace||lost>=foe.f.max*.18)){m.phase++;note(step,'当康囤谷 · '+mythStatus(foe))}
 }
}
/** 公共出招策略随机挑招时跳过的招：文鳐没有能接的招就不白跳。只对新灵宠返回 true。 */
export function mythSkip(me:Side,ready:readonly Skill[],move:Skill){
 return me.f.kind==='wenyao'&&move.id==='wyLeap'&&!me.myth?.phase&&!ready.some(s=>s.id==='wySky'||s.id==='wyDive')&&ready.some(s=>!isMythMove(s.id));
}
/** 只从已携带且不在冷却的招式里挑选。没有合适的连招时继续用公共出招策略。 */
export function mythChoice(me:Side,foe:Side,ready:Skill[]){
 if(!me.myth)return;
 const pick=(id:MythMove)=>ready.find(s=>s.id===id&&!me.f.sheet?.[id]?.replace);
 // 不让循环使用零冷却小招的策略挤掉携带的秘术。
 const hasAlternative=()=>ready.some(s=>!isMythMove(s.id)||me.f.sheet?.[s.id]?.replace);
 const k=me.myth.phase;
 if(foe.clear)return ready.find(s=>s.cd===0);
 switch(me.f.kind){
  case 'dijiang':{
   const rhythm=(['djDrum','djTrio','djPair','djTap'] as const).map(pick).filter((s):s is Skill=>!!s);
   const land=(n:number)=>rhythm.find(s=>beat(k,s.id)===n);
   return land(6)??(me.hp<me.f.max*.9?land(3):undefined)??(k===0?pick('djPair'):undefined);
  }
  case 'bifang':
   if(k===2)return (me.hp<me.f.max*.34&&foe.hp>foe.f.max*.26?pick('bfCinder'):undefined)??pick('bfSky')??pick('bfCinder')??pick('bfBeak');
   return !k?pick('bfWarn'):undefined;
  case 'fuzhu':
   if(!k&&me.hp>me.f.max*.23&&(pick('fzFlood')||pick('fzReturn')||pick('fzFord')))return pick('fzMark');
   if(k>me.hp){
    if(me.hp<me.f.max*.55&&foe.hp>foe.f.max*.28&&pick('fzReturn'))return pick('fzReturn');
    if(k-me.hp>=me.f.max*.2||foe.hp<foe.f.max*.3)return pick('fzFlood')??pick('fzReturn');
    return pick('fzFord')??pick('fzFlood')??pick('fzReturn');
   }
   return;
  case 'qinglong':
   if(k===2)return pick('qlSea')??pick('qlRipple');
   if(k===1)return pick('qlReef')??(hasAlternative()?undefined:pick('qlRipple'));
   if(!pick('qlSea')&&hasAlternative())return;
   return pick('qlSea')||!pick('qlReef')?pick('qlRise'):pick('qlRipple');
  case 'zhuque':return k?(me.hp<me.f.max*.42?pick('zqCall'):undefined)??pick('zqSky')??pick('zqCall'):pick('zqSend');
  case 'zhulong':return k?pick('zlEclipse')??pick('zlDay'):pick('zlNight');
  case 'qiongqi':return k>=20?pick('qqHunt')??pick('qqWing'):!k&&!me.myth.lastDamage?pick('qqSnarl'):undefined;
  case 'taowu':return me.hp<me.f.max*.56?pick('twLast')??pick('twStand'):me.myth.stake?pick('twStand'):pick('twRush');
  case 'taotie':{
   const n=longest(foe).turns;
   if(!n)return;
   if(me.hp<me.f.max*.6&&foe.hp>foe.f.max*.28&&pick('ttMeal'))return pick('ttMeal');
   return (n>=2?pick('ttFeast'):undefined)??pick('ttBite')??pick('ttMeal')??pick('ttFeast');
  }
  case 'xiezhi':return k?pick('xzJudge')??pick('xzMirror'):pick('xzAsk');
  case 'pixiu':
   if(k&&me.hp<me.f.max*.31&&foe.hp>foe.f.max*.28&&pick('pxHeal'))return pick('pxHeal');
   if(k>=2&&pick('pxVault'))return pick('pxVault');
   if(k===3)return (me.hp<me.f.max*.87&&foe.hp>foe.f.max*.25?pick('pxHeal'):undefined)??pick('pxCoin');
   return (k<2?pick('pxStore'):undefined)??(hasAlternative()?undefined:pick('pxCoin'));
  case 'huodou':{
   const lit=foe.burn&&foe.burnBy!=='coil';
   if(k>=2&&pick('hdBlaze'))return pick('hdBlaze');
   if(k===3)return pick('hdBite');
   if(lit)return pick('hdGulp')??(hasAlternative()?undefined:pick('hdBite'));
   return pick('hdSpit');
  }
  case 'wenyao':
   if(k)return pick('wySky')??pick('wyDive')??pick('wyFin');
   // 有秘术可出时，只为穿浪、月下飞鳐起跳；没有别的招才跳起来接掠水。
   return pick('wySky')||pick('wyDive')||!hasAlternative()&&pick('wyFin')?pick('wyLeap'):undefined;
  case 'feilian':{
   const fresh=ready.filter(s=>s.id!==me.myth!.own);
   if(k===3&&pick('flEight'))return pick('flEight');
   if(k>=2&&me.hp<me.f.max*.5&&foe.hp>foe.f.max*.25&&pick('flCalm'))return pick('flCalm');
   return fresh.find(s=>s.cd&&s.id!=='flEight'&&s.id!=='flCalm')??fresh.find(s=>s.id==='flCalm'&&!k)??fresh.find(s=>s.cd===0)??fresh[0];
  }
  case 'dangkang':
   if(k&&pick('dkFeast')&&foe.hp>foe.f.max*.25&&(me.hp<me.f.max*.4||k>=2&&me.hp<me.f.max*.62))return pick('dkFeast');
   if(k>=2&&pick('dkHarvest'))return pick('dkHarvest');
   return k<3?pick('dkBrace'):undefined;
  case 'kui':
   if(k>=2&&pick('kuStorm'))return pick('kuStorm');
   if(k>=1)return pick('kuRoar')??pick('kuDrum')??(k<3&&!hasAlternative()?pick('kuStep'):undefined);
   return pick('kuStep');
 }
}
