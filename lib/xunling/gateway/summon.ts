// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/summon.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 《寻灵》的灵蛋召唤：全部灵宠在同一个卡池里，先抽稀有度，再在这一档里均分。
// 只在合成网关里生效，不改 lib/domain 的七种灵蛋、价格和正式站。蛋的去向、占格与孵化仍走原领域入口。
import { grantEgg, holding } from '../../domain/pets';
import { isExclusivePet, petCatalog, petHoldLimit, petRarities, petRarity, petStorageLimit, type PetKind, type PetRarity } from '../../domain/pet-catalog';
import { petSlots } from '../../domain/pet-storage';
import { appendPetLedger, petCoinBalance } from '../../domain/treasure-ledger';
import { DomainError, type Account, type State } from '../../domain/types';
import { checkContract, type SummonDraw } from '../contracts/generated/spirit-garden';

export const summonPrice = 100;
export const summonBatch = 10;
/** 连续这么多次没有 SSR 或 SP 时，最后一次必出。 */
export const summonPity = 40;
export const summonRates: Record<PetRarity, number> = { R: .62, SR: .3, SSR: .065, SP: .015 };
/** 谱尼只定向发放，其余全部在池里。 */
export const summonPool = Object.fromEntries(petRarities.map(r =>
  [r, petCatalog.filter(p => petRarity[p.id] === r && !isExclusivePet(p.id)).map(p => p.id)])) as Record<PetRarity, PetKind[]>;

const high = (r: PetRarity) => r === 'SSR' || r === 'SP';
const fail = (message: string): never => { throw new DomainError(message); };

/** 在允许的档次里按原比例抽一档。 */
function tierOf(allowed: readonly PetRarity[], roll: number) {
  let left = roll * allowed.reduce((n, r) => n + summonRates[r], 0);
  for (const r of allowed) { if (left < summonRates[r]) return r; left -= summonRates[r]; }
  return allowed[allowed.length - 1];
}

/** 抽 count 次。dry 是之前连续没出 SSR 以上的次数，返回抽完后的次数。 */
export function drawKinds(count: number, dry: number, random: () => number) {
  const kinds: PetKind[] = [];
  let plain = true;
  for (let i = 0; i < count; i++) {
    const allowed = dry + 1 >= summonPity ? petRarities.filter(high)
      : count === summonBatch && i === count - 1 && plain ? petRarities.filter(r => r !== 'R') : petRarities;
    const tier = tierOf(allowed, random()), pool = summonPool[tier];
    kinds.push(pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]);
    if (tier !== 'R') plain = false;
    dry = high(tier) ? 0 : dry + 1;
  }
  return { kinds, dry };
}

const roomOf = (s: State, playerId: string) => {
  const h = s.players.find(p => p.id === playerId)?.pets;
  if (!h) return petStorageLimit;
  const { stored, waiting } = petSlots(h);
  return Math.max(0, Math.min(petHoldLimit - h.items.length, petStorageLimit - stored.length - waiting.length));
};

export function projectSummon(s: State, playerId: string, dry: number, now: number, revision: number, accountScope: string) {
  return checkContract('SummonPool', {
    accountScope, revision, serverTime: now, price: summonPrice, batch: summonBatch, room: roomOf(s, playerId),
    pity: summonPity, left: summonPity - dry,
    rates: petRarities.map(rarity => ({
      rarity, chance: summonRates[rarity],
      pets: summonPool[rarity].map(kind => { const { label, element } = petCatalog.find(p => p.id === kind)!; return { kind, label, element }; }),
    })),
  }, 'strict');
}

/** 一次召唤：扣一笔灵玉，按顺序发蛋。位置或灵玉不够时整次不执行，由网关还原状态。 */
export function summon(s: State, account: Account, want: { count: number; expectedPrice: number }, dry: number, now: number, requestId: string, random: () => number) {
  const { count, expectedPrice } = want, price = count * summonPrice;
  const player = s.players.find(p => p.id === account.playerId) ?? fail('没有找到本人的档案');
  if (count !== 1 && count !== summonBatch) fail(`一次只能召唤 1 只或 ${summonBatch} 只`);
  if (expectedPrice !== price) fail('409: 召唤价格已更新，请刷新后重新确认');
  const room = roomOf(s, player.id);
  if (room < count) fail(room ? `仓库只剩 ${room} 格，放不下 ${count} 颗灵蛋` : '仓库满了，先孵出、喂掉或卖掉几颗灵蛋');
  if (petCoinBalance(s, player.id) < price) fail('囊中灵玉不足');
  appendPetLedger(s, { playerId: player.id, delta: -price, kind: 'redeem', reason: count === 1 ? '灵蛋召唤' : `灵蛋召唤 ${count} 次`, actor: account.id, at: now, requestId });
  const had = new Set<string>(holding(player).items.map(x => x.kind));
  const roll = drawKinds(count, dry, random);
  const draws: SummonDraw[] = roll.kinds.map(kind => {
    const pet = grantEgg(s, player, kind, now) ?? fail('仓库放不下这些灵蛋');
    // 记下买价，卖蛋按这个价的一半，不按原来各种灵蛋的价格。
    pet.source = 'shop';
    pet.price = summonPrice;
    const fresh = !had.has(kind);
    had.add(kind);
    const { label, element } = petCatalog.find(p => p.id === kind)!;
    return { petId: pet.id, kind, label, element, rarity: petRarity[kind], fresh };
  });
  s.audits.push({ id: crypto.randomUUID(), at: now, actor: account.id, action: 'petSummon', reason: '灵蛋召唤', changes: { playerId: player.id, kinds: roll.kinds, price } });
  return { draws, dry: roll.dry };
}

/** 试玩用：给每个合成身份一笔灵玉，好试十连。每人只发一次，重复调用不再加。只给本机试玩和测试服用，夹具和金样不变。 */
export function treatEveryone(s: State, amount: number, now: number) {
  for (const a of s.accounts) {
    if (!a.playerId || !s.players.some(p => p.id === a.playerId)) continue;
    const requestId = `test-gift:${a.id}`;
    if (s.treasureLedger.some(row => row.requestId === requestId)) continue;
    appendPetLedger(s, { playerId: a.playerId, delta: amount, kind: 'grant', reason: '试玩灵玉', actor: a.id, at: now, requestId });
  }
}
