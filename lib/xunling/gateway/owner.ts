// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/owner.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 宗主工具：资料投影和命令参数的换算。谁能改、能改成什么都由 lib/domain 判定（isClubOwner），这里不另立规则。
// 《寻灵》已经和羽林大会分开：钱只有灵玉，赏赐只有灵玉和灵宠道具，宝阁的宝物、灵符和羽币都不出现。
import { packPetItems } from '../../domain/gift-packs';
import { lotteryIsPet, treasureLottery } from '../../domain/gift-lottery';
import { botRewardMax, botTierInfo, botTiers, botRewardsOf } from '../../domain/pet-bots';
import { limitsOf, petBattleView, potionsOf, buffsOf, rewardsOf } from '../../domain/pet-battle';
import { battleLimitRange, battleRewardRange } from '../../domain/pet-battle-rules';
import { petMaxLevel, petRarity } from '../../domain/pet-catalog';
import { fieldFixMaxHours, fieldView, fieldWeightMax } from '../../domain/pet-field-settings';
import { fieldIds, fields } from '../../domain/pet-fields';
import { petHealTargets } from '../../domain/pet-healing';
import { petNatureItem } from '../../domain/pet-natures';
import { winWindowOpen } from '../../domain/pet-win-windows';
import { wisdomPriceOf } from '../../domain/pet-skills';
import { fruitPriceOf, giftablePets, naturePriceOf, peachPriceOf, petInfo, petLevelOf, petStage, quickenPriceOf, type PetRecord } from '../../domain/pets';
import { realmLedger } from '../../domain/realm-rating';
import { redPacketRules, redPacketSend, redPacketTakers } from '../../domain/red-packets';
import { rewardScheduleView } from '../../domain/reward-schedules';
import { randomPacketClock, randomPacketWeekdays } from '../../domain/reward-random-window';
import { madridDateTime } from '../../time-planning';
import { treasureBalance } from '../../domain/treasure-ledger';
import { fail, type Account, type State } from '../../domain/types';
import {
  checkContract, type CommandIntent, type OwnerDesk, type OwnerEgg, type OwnerNumber, type OwnerPet, type OwnerPlan, type OwnerValue, type RewardPlan,
} from '../contracts/generated/spirit-garden';
import { roleOf } from './projection';
import { sectLog, wording } from './audits';
import { studioPayload } from './studio';

const priceMost = 100000, logLimit = 60;
/** 缚灵索玩法取消后护主符不能再发，所以不列。 */
const goods = (Object.keys(packPetItems) as (keyof typeof packPetItems)[]).filter(x => x !== 'ward');
const jade = '灵玉';

/** 道具价格。灵蛋在《寻灵》里只从召唤出，各种蛋的旧价格用不上，不列；保存时它们原样不动。 */
export function priceNumbers(s: State): OwnerNumber[] {
  const p = potionsOf(s), b = buffsOf(s);
  const rows: [string, string, number][] = [
    ['fruit', '灵果', fruitPriceOf(s)], ['peach', '蟠桃', peachPriceOf(s)], ['heal', p.heal.name, p.heal.price], ['revive', p.revive.name, p.revive.price],
    ['wisdom', '悟道丹', wisdomPriceOf(s)], ['quicken', '催灵火', quickenPriceOf(s)], ['nature', petNatureItem.name, naturePriceOf(s)], ['raidBuff', b.raid.name, b.raid.price], ['regenBuff', b.regen.name, b.regen.price],
  ];
  return rows.map(([id, name, value]) => ({ id, name, unit: jade, value, least: 1, most: priceMost }));
}

export function limitNumbers(s: State): OwnerNumber[] {
  const L = limitsOf(s);
  const rows: [keyof typeof battleLimitRange, string, string][] = [
    ['sortieCap', '最多攒几次出征', '次'], ['sortieEvery', '多久回来一次出征', '分钟'], ['fullMinutes', '气血多久自己回满', '分钟'],
    ['challengedPerDay', '每只一天最多被挑战', '次'], ['restMinutes', '打完喘口气', '分钟'],
  ];
  return rows.map(([id, name, unit]) => ({ id, name, unit, value: L[id], least: battleLimitRange[id][0], most: battleLimitRange[id][1] }));
}

export function rewardNumbers(s: State): OwnerNumber[] {
  const r = rewardsOf(s);
  const rows: [keyof typeof battleRewardRange, string, string][] = [['knockout', '击倒一只得', jade], ['affinity', '赢了亲密加', '点'], ['fine', '出征输了扣', jade]];
  return rows.map(([id, name, unit]) => ({ id, name, unit, value: r[id], least: battleRewardRange[id][0], most: battleRewardRange[id][1] }));
}

export function botNumbers(s: State): OwnerNumber[] {
  const r = botRewardsOf(s);
  return botTiers.flatMap((tier, i) => [
    { id: 'win' + i, name: botTierInfo[tier].name + '赢了得', unit: jade, value: r.win[i], least: 0, most: botRewardMax },
    { id: 'fine' + i, name: botTierInfo[tier].name + '输了扣', unit: jade, value: r.fine[i], least: 0, most: botRewardMax },
  ]);
}

/** 没给的项沿用现在的值；不认识、重复或超出范围的直接拒绝。 */
function merge(now: OwnerNumber[], values: readonly OwnerValue[]): Record<string, number> {
  const out = Object.fromEntries(now.map(n => [n.id, n.value])), seen = new Set<string>();
  if (!values.length) fail('没有要改的内容');
  for (const { id, value } of values) {
    const n = now.find(x => x.id === id);
    if (!n || seen.has(id)) fail('有不认识或重复的设置项，请刷新后再改');
    if (value < n.least || value > n.most) fail(`「${n.name}」要在 ${n.least} 到 ${n.most} ${n.unit}之间`);
    seen.add(id);
    out[id] = value;
  }
  return out;
}

function schedule(plan: RewardPlan) {
  const { firstAt, everyHours, times, ...random } = plan;
  if (random.days !== undefined) {
    if (firstAt !== undefined || everyHours !== undefined || times !== undefined) fail('定时和每日随机只能选一种');
    return { random };
  }
  if (Object.keys(random).length) fail('每日随机要选重复日');
  if (firstAt === undefined) fail('请选择发送时间');
  if ((everyHours === undefined) !== (times === undefined)) fail('重复发放要同时填间隔和次数');
  return { firstAt, ...(everyHours !== undefined ? { repeat: { hours: everyHours, count: times } } : {}) };
}

/** 契约里的意图换成领域命令的参数。不是宗主命令时返回 undefined。钱一律是灵玉。 */
export function ownerPayload(s: State, intent: CommandIntent, requestId: string): unknown {
  switch (intent.type) {
    case 'petPotionPrice': return merge(priceNumbers(s), intent.values);
    case 'petBattleLimits': return merge(limitNumbers(s), intent.values);
    case 'petBattleRewards': return merge(rewardNumbers(s), intent.values);
    case 'petBotRewards': {
      const v = merge(botNumbers(s), intent.values);
      return { win: botTiers.map((_, i) => v['win' + i]), fine: botTiers.map((_, i) => v['fine' + i]) };
    }
    case 'petWinWindows': {
      const { knockout, affinity, fine } = rewardsOf(s);
      return { knockout, affinity, fine, winWindows: intent.windows };
    }
    case 'petFields': {
      const usual = fieldIds.map(id => ({ id, name: fields[id].name, unit: '', value: fields[id].weight, least: 0, most: fieldWeightMax }));
      if ((intent.fixed === undefined) !== (intent.hours === undefined)) fail('固定场地要同时选场地和时长');
      if (intent.hours !== undefined && (intent.hours < 1 || intent.hours > fieldFixMaxHours)) fail(`固定场地最多 ${fieldFixMaxHours} 小时`);
      return {
        enabled: intent.enabled, ...(intent.weights.length ? { weights: merge(usual, intent.weights) } : {}),
        ...(intent.fixed !== undefined ? { fixed: { field: intent.fixed, hours: intent.hours } } : {}),
      };
    }
    case 'jadeGrant': return { playerId: intent.playerId, amount: intent.amount, reason: intent.reason, currency: 'pet', requestId };
    case 'rewardGift':
    case 'rewardLottery': {
      const { title, playerIds, jade: coins, item: petItem, quantity, message } = intent;
      if ((coins === undefined) === (petItem === undefined)) fail('灵玉和道具选一种');
      if (petItem !== undefined && !goods.some(x => x === petItem)) fail('没有这种道具');
      return {
        title, playerIds, requestId, ...(coins !== undefined ? { coins, currency: 'pet' } : { petItem, quantity: quantity ?? 1 }), ...(message ? { message } : {}),
        ...(intent.type === 'rewardGift' && intent.plan ? { schedule: schedule(intent.plan) } : {}),
      };
    }
    case 'redPacketSend': {
      const { title, total, count, message, plan } = intent;
      return { total, count, currency: 'pet', requestId, ...(title ? { title } : {}), ...(message ? { message } : {}), ...(plan ? { schedule: schedule(plan) } : {}) };
    }
    default: return studioPayload(intent);
  }
}

/** 给了固定随机数时（金样和测试）直接交给原函数，其余情况走 apply，用它自己的安全随机数。返回 true 表示已经做完。 */
export function seededReward(s: State, a: Account, intent: CommandIntent, payload: unknown, now: number, random?: () => number) {
  if (!random) return false;
  if (intent.type === 'redPacketSend' && !intent.plan) redPacketSend(s, a, payload, now, random);
  else if (intent.type === 'rewardLottery') treasureLottery(s, a, payload, now, random);
  else return false;
  return true;
}

const origins: Record<PetRecord['source'], string> = { draw: '免费领的', gift: '宗主赠予', shop: '灵玉召来', raid: '首领战奖励', support: '绑定灵蛋' };
const stamp = (at: number) => { const [d, t] = madridDateTime(at).split('T'); return `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8, 10))} 日 ${t.slice(0, 5)}`; };

function plansOf(s: State, a: Account): OwnerPlan[] {
  return rewardScheduleView(s, a).filter(p => p.pet).map(p => {
    const r = p.random, last = p.history[0];
    const when = r ? `${r.days.map(d => randomPacketWeekdays[d - 1]).join('、')}，每天 ${r.perDay} 次，${randomPacketClock(r.start)} 到 ${randomPacketClock(r.end)} 之间随机`
      : p.count > 1 ? `每 ${p.intervalHours} 小时一次，共 ${p.count} 次` : '只发一次';
    return {
      id: p.id, kind: p.kind, title: p.title, details: wording(p.details), when, status: p.status, sent: p.sent, canControl: p.canControl,
      ...(p.nextAt !== null ? { next: p.nextAt } : {}),
      ...(last ? { last: `${stamp(last.at)} ${last.status === 'sent' ? '已发出' : last.status === 'skipped' ? '跳过' : '没发成'}${last.reason ? '：' + wording(last.reason) : ''}` } : {}),
    };
  });
}

export function projectOwnerDesk(s: State, a: Account, now: number, revision: number, accountScope: string): OwnerDesk {
  const view = petBattleView(s, a, realmLedger(s, now), now);
  const names = new Map(s.players.map(p => [p.id, p.name]));
  const banned = new Set(view.banTargets.filter(x => x.banned).map(x => x.playerId));
  const heal = new Map(petHealTargets(s).map(x => [x.playerId, x.granted])), hurt = new Map(view.reviveTargets.map(x => [x.playerId, x]));
  const accounts = new Map(s.accounts.map(x => [x.playerId, x]));
  const members = s.players.filter(p => p.enabled && !p.guestEventId && accounts.has(p.id)).map(p => {
    const pets: OwnerPet[] = [], eggs: OwnerEgg[] = [];
    for (const x of p.pets?.items ?? []) {
      const info = petInfo(x.kind), label = info?.label ?? x.kind;
      if (x.hatchedAt) pets.push({ petId: x.id, name: x.name ?? info?.name ?? label, kind: x.kind, label, stage: petStage(x), level: petLevelOf(x) });
      else eggs.push({ petId: x.id, kind: x.kind, label, from: origins[x.source] ?? '旧蛋', refund: x.source === 'shop' ? x.price ?? 0 : 0 });
    }
    return {
      playerId: p.id, name: p.name, role: roleOf(s, accounts.get(p.id)!), jade: treasureBalance(s, p.id, 'pet'), pets, eggs,
      hurt: hurt.get(p.id)?.hurt ?? 0, wounded: hurt.get(p.id)?.wounded ?? 0, banned: banned.has(p.id), heal: heal.get(p.id) ?? false,
    };
  }).sort((x, y) => Number(y.role === 'owner') - Number(x.role === 'owner') || x.name.localeCompare(y.name, 'zh-CN'));
  const ground = fieldView(s, now), rewards = rewardsOf(s);
  return checkContract('OwnerDesk', {
    accountScope, revision, serverTime: now, members,
    kinds: giftablePets().map(id => ({ id, name: petInfo(id)?.label ?? id, rarity: petRarity[id] })),
    goods: goods.map(id => ({ id, name: packPetItems[id] })),
    levelMost: petMaxLevel, takers: redPacketTakers(s, a.playerId).length, packetMax: redPacketRules.maxTotal,
    prices: priceNumbers(s), limits: limitNumbers(s), rewards: rewardNumbers(s), bots: botNumbers(s),
    windows: rewards.winWindows.map(w => ({ days: [...w.days], start: w.start, end: w.end })), windowOpen: winWindowOpen(rewards.winWindows, now),
    fieldsOff: ground.off, fields: fieldIds.map(id => ({ id, name: fields[id].name, tier: fields[id].tier, note: fields[id].note, weight: ground.weights[id], usual: fields[id].weight })),
    ...(ground.fixed ? { fixedField: ground.fixed.field, fixedUntil: ground.fixed.until } : {}),
    plans: plansOf(s, a),
    draws: (s.settings.giftLotteries ?? []).filter(d => lotteryIsPet(d.prize)).reverse().map(d => ({
      id: d.id, at: d.at, title: d.title, prize: wording(d.prize), winner: names.get(d.winnerId) ?? '', names: d.candidates.map(id => names.get(id) ?? ''),
    })),
    log: sectLog(s, logLimit),
  }, 'strict');
}
