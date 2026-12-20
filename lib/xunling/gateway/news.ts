// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/news.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 来讯：别人来挑战的战报、活动公告、没做完的斗法，以及玩法手册。只读投影，不改规则。
// 战报的文字和已读时刻沿用网页（lib/client/pet-news.ts、petBattleSeen），手册里的数字取自规则常量。
import { giftPackNotices } from '../../domain/gift-packs';
import { isClubOwner } from '../../domain/ownership';
import { petNews, type NewsLog } from '../../client/pet-news';
import { petCarryDayGames, petNestDayGames } from '../../domain/pet-activity-shared';
import { petBattleView } from '../../domain/pet-battle';
import { natureIds, natureTierNames, petNatureItem, petNatures } from '../../domain/pet-natures';
import { supportDays, supportGoal, supportLevel, supportPills } from '../../domain/pet-support';
import { battleLimits } from '../../domain/pet-battle-rules';
import { botRefreshMs, botTiers } from '../../domain/pet-bot-tiers';
import { petBagLimit, petBreakItem, petCareRules, petGrowth, petHatchGames, petQuickenItem, petStorageLimit, petWarmGain } from '../../domain/pet-catalog';
import { petInfo, petView } from '../../domain/pets';
import { realmLedger } from '../../domain/realm-rating';
import { redPacketRules } from '../../domain/red-packet-clock';
import type { Account, State } from '../../domain/types';
import { checkContract, type GuideBook, type NewsBoard, type Notice } from '../contracts/generated/spirit-garden';
import { wording } from './audits';
import { packetsOf } from './packets';
import { summonBatch, summonPity, summonPool, summonPrice } from './summon';

/** 来讯里最多列几场。未读数照实数，不受这个限制。 */
export const newsLimit = 20;

const kinds = Object.values(summonPool).reduce((n, pool) => n + pool.length, 0);
const standing: Notice[] = [
  { id: 'neighbors-1', title: '能看道友的灵宠了', page: 'bag',
    text: '打开「灵宠」，点右上角的「道友灵宠」，挑一位道友，就能看到对方背包里养了谁。' },
  { id: 'natures-1', title: '能给灵宠洗性格了', page: 'care',
    text: `打开「灵宠」，选一只破壳的点「培养」，再点「性格」。用${petNatureItem.name}换一种性格，一定和原来的不同。灵宠还没养起来的道友，另有新人扶持可领。` },
  { id: 'packets-1', title: '宗主会发红包了', page: 'packets',
    text: `点开大厅里的红包即可领取，每人限领一份。红包领完或发出 ${redPacketRules.hours} 小时后失效。` },
  { id: 'duels-1', title: '斗法、约战与演武', page: 'battle',
    text: `傀儡有 ${botTiers.length} 种难度，适合练手。「约战」可以和道友切磋，「演武」可以试用灵宠和招式。` },
  { id: 'summon-1', title: '灵蛋召唤', page: 'summon',
    text: `${kinds} 种灵宠同在一个池子，每次 ${summonPrice} 灵玉。一次召 ${summonBatch} 只，至少有一只 SR 以上。${summonPity} 次内至少有一只 SSR 或 SP。` },
];

const cupPhases: Record<string, string> = {
  signup: '正在报名', waiting: '报名已截止，等秘境开启', realm: '上古秘境开启中', gap: '秘境已关闭，等淘汰赛', knockout: '淘汰赛进行中',
};

const giftDays = 7 * 86400000, giftLimit = 5;
/** 宗主给本人的东西：赏赐、灵玉加减、灵蛋和回满气血。编号不变，客户端看过就不再提醒。 */
function giftsOf(s: State, a: Account, now: number): Notice[] {
  // 宝阁的宝物归羽林大会，不在《寻灵》里提。
  const rows: (Notice & { at: number })[] = giftPackNotices({ ...s, treasureOrders: [] }, a, now).filter(g => !g.coins || g.petCoins).map(g => ({
    id: g.id, at: g.at, title: `宗主赏赐「${g.pack}」`, page: g.coins || !g.item?.includes('气血') ? 'shop' : 'bag',
    text: `${g.coins ? `已收到 ${g.coins} 灵玉。` : wording(g.item ?? '') + '。'}${g.message ? `宗主说：${g.message}` : ''}`,
  }));
  const fresh = (at: number) => at <= now && at >= now - giftDays;
  for (const r of s.treasureLedger) {
    if (r.playerId !== a.playerId || r.currency !== 'pet' || r.kind !== 'grant' || r.packId || !fresh(r.at) || !isClubOwner(s, { id: r.actor }) || r.requestId?.startsWith('redpacket:')) continue;
    rows.push({ id: 'jade:' + r.id, at: r.at, title: `宗主${r.delta > 0 ? '给你加了' : '扣了你'} ${Math.abs(r.delta)} 灵玉`, text: wording(r.reason), page: 'shop' });
  }
  for (const x of s.players.find(p => p.id === a.playerId)?.pets?.items ?? []) {
    if (x.source === 'gift' && !x.hatchedAt && fresh(x.at)) {
      rows.push({ id: 'egg:' + x.id, at: x.at, title: '宗主送你一颗灵蛋', text: `「${petInfo(x.kind)?.label ?? x.kind}」的灵蛋已放入仓库。在「灵宠」中选中它，点「孵化」。`, page: 'care' });
    }
  }
  return rows.sort((x, y) => y.at - x.at).slice(0, giftLimit).map(({ at, ...n }) => n);
}

type Battle = ReturnType<typeof petBattleView>;

/** 活动公告。同一场活动的编号不变，客户端按编号记住看没看过。首领和大赛在《寻灵》里还没有页面，所以不带 page。 */
function noticesOf(view: Battle): Notice[] {
  const out: Notice[] = [], raid = view.raid?.raid, cup = view.cup?.cup;
  if (raid?.on) {
    const lead = raid.bosses.at(-1)?.name ?? '首领';
    out.push({ id: `raid:${raid.id}`, title: `${raid.eventName}：${lead}降临`, until: raid.endAt,
      text: '请到原站「斗法」挑战首领，按贡献领取灵蛋。《寻灵》暂未开放首领战。' });
  }
  const phase = cup && cupPhases[cup.phase];
  if (cup && phase) {
    out.push({ id: `cup:${cup.id}:${cup.phase}`, title: `灵宠大赛「${cup.name}」${phase}`, ...(cup.phase === 'signup' ? { until: cup.signupEnd } : {}),
      text: '请到原站「灵宠大赛」报名、进入秘境或参加淘汰赛。《寻灵》暂未开放大赛。' });
  }
  return [...out, ...standing];
}

export function projectNews(s: State, a: Account, now: number, revision: number, accountScope: string, dueling: boolean): NewsBoard {
  const ledger = realmLedger(s, now), view = petBattleView(s, a, ledger, now);
  const h = s.players.find(p => p.id === a.playerId)?.pets;
  const own = petView(s, a, ledger.byPlayer.get(a.playerId), now);
  // 被禁赛的人没有未读（与网页一致），旧战报仍能看。
  const packets = packetsOf(s, a, now).filter(p => p.canGrab).length;
  const all = petNews({ battles: view.battles as readonly NewsLog[] });
  return checkContract('NewsBoard', {
    accountScope, revision, serverTime: now, unseen: view.unseen,
    news: all.slice(0, newsLimit).map(({ id, at, won, text }) =>
      ({ id, at, won, text: text.replaceAll('灵兽币', '灵玉'), fresh: view.unseen > 0 && at > view.seenAt })),
    notices: [...giftsOf(s, a, now), ...noticesOf(view)],
    ...(dueling ? { resume: 'duel' as const } : view.manual ? { resume: 'manual' as const } : {}),
    canClaim: own.canClaim,
    ...(own.support?.need ? { supportEggs: own.support.need } : {}),
    ...(packets ? { packets } : {}),
    fought: !!(h?.battles?.some(b => b.attacker.playerId === a.playerId) || h?.botBattles?.length),
  }, 'strict');
}

const care = petCareRules, grow = petGrowth;
/** 玩法手册。和账号无关，数字全部取自规则，改了规则这里跟着变。 */
export function guideBook(): GuideBook {
  return checkContract('GuideBook', { chapters: [
    { seal: '初', title: '第一颗灵蛋', lead: '在「灵宠」的「守家与管理」里领取第一颗灵蛋。', lines: [
      '每人可免费领一颗灵蛋，种类从你还没有的常见灵宠中随机抽取。已收到宗主赠蛋的道友不能再领。',
      `「召唤」可抽到 ${kinds} 种灵宠，每次 ${summonPrice} 灵玉。${summonPity} 次内至少获得一只 SSR 或 SP。`,
      '「灵宠」右上角的「道友灵宠」，能看别的道友背包里养了谁。灵蛋和仓库里的看不到。去看过谁会记一笔，只有宗主能查。',
      `灵蛋存放在仓库，破壳后才可放入背包。背包有 ${petBagLimit} 格，仓库有 ${petStorageLimit} 格。`,
    ] },
    { seal: '孵', title: '孵化与长大', lead: '打开「灵宠」，选一颗灵蛋，点「孵化」。', lines: [
      `灵蛋在巢里每满一天，孵化进度加 ${petNestDayGames}。每天捂蛋一次，进度再加 ${petWarmGain}，满 ${petHatchGames} 就能破壳。`,
      `巢里一次只能放一颗蛋，换蛋会保留进度。用${petQuickenItem.name}可立即孵好。`,
      `破壳后，每携带满一天，陪伴进度加 ${petCarryDayGames}。`,
      `陪伴满 ${grow.adult.games}、亲密达到 ${grow.adult.level} 级，幼崽就能长大。成年后，陪伴满 ${grow.ascend.games}、亲密达到 ${grow.ascend.level} 级，再用一颗化形丹即可化形。`,
      `也可用${petBreakItem.name}直接升一阶。`,
    ] },
    { seal: '养', title: '每天照料', lead: '选中灵宠，点「培养」就能照料它。', lines: [
      `轻点一次，亲密 +${care.tap.gain}，一天 ${care.tap.max} 次。`,
      `抚摸一次，亲密 +${care.stroke.gain}，一天 ${care.stroke.max} 次。`,
      `每天可免费喂 ${care.fruit.max} 颗灵果，每颗亲密 +${care.fruit.gain}。`,
      `抛接一次羽毛球，亲密 +${care.catch.gain}，一天 ${care.catch.max} 次。`,
      '每只灵宠的照料次数单独计算，每天重置。',
    ] },
    { seal: '性', title: '性格', lead: '同一种灵宠，脾气也不一样。', lines: [
      `破壳就有性格，一共 ${natureIds.length} 种，在斗法和约战里改变攻击、防御、速度或会心。`,
      `${(['common', 'rare', 'legend'] as const).map(t => `${natureTierNames[t]}：${natureIds.filter(id => petNatures[id].tier === t).map(id => petNatures[id].name).join('、')}`).join('。')}。`,
      `${petNatureItem.name}会随机换一种不同的性格。选好灵宠，点「培养」再点「性格」。`,
      '更换后无法恢复原性格。灵宠被羁押时无法使用。',
    ] },
    { seal: '扶', title: '新人扶持', lead: `陪你练成 ${supportGoal} 只 ${supportLevel} 级的化形灵宠。`, lines: [
      `灵宠和灵蛋加起来不满 ${supportGoal} 只，可在「灵宠」的「守家与管理」里领一次绑定灵蛋，补到 ${supportGoal} 只。`,
      '绑定的灵蛋和灵宠一样能孵、能养、能出战，只是不能卖、不能喂掉，也不能当破境材料。',
      `每周照料满 ${supportDays} 天，送一颗${petBreakItem.name}和 ${supportPills} 颗悟道丹，直接放进储物戒。`,
      `${supportLevel} 级以前，每天免费照料加的亲密翻倍。`,
      `练成 ${supportGoal} 只 ${supportLevel} 级的化形灵宠就毕业，扶持到此为止，已经领的都留着。`,
    ] },
    { seal: '斗', title: '斗法', lead: '从「对手」中选择道友或傀儡。', lines: [
      `出征次数最多可攒 ${battleLimits.sortieCap} 次。灵宠受伤后会慢慢恢复气血，也可用丹药治疗。`,
      '挑战道友时，可派 1 到 3 只灵宠，选择自动斗法或亲自出招。',
      `傀儡分简单、普通、困难三档，每 ${botRefreshMs / 60000} 分钟可换一批。`,
      '「约战」会为你匹配一位道友。双方轮流出招，途中可以换宠。',
      '「演武」可自选双方阵容和招式，也能试用还没养过的灵宠。练习不扣气血，不计战绩。',
      '离线时也可能有道友来挑战。点大厅的铜铃可看守家战报。',
    ] },
    { seal: '克', title: '五行相克', lead: '水克火，火克风，风克土，土克雷，雷克水。', lines: [
      '招式属性克制对方灵宠时，伤害提高。招式被克制时，伤害降低。',
      '普通攻击无属性，不受五行克制影响。',
      '约战时若属性不利，可以换一只灵宠上场。',
    ] },
    { seal: '财', title: '灵玉与红包', lead: '点「市集」上方的「灵玉明细」查看收支。', lines: [
      '斗法获胜、领取赏赐或红包，都有机会获得灵玉。',
      '点选市集里的丹药或灵果，查看价格后再购买。',
      `大厅出现红包时，点开即可领取。每人限领一份，领完或发出 ${redPacketRules.hours} 小时后失效。`,
      '宗主的赏赐和赠蛋记录都在「来讯」的「公告」里。',
      '想用灵玉换灵蛋，请到「召唤」。',
    ] },
  ] }, 'strict');
}
