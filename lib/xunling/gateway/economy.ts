// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/economy.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import type { State, TreasureLedger } from '../../domain/types';
import { sumCoinAmounts, walletOf } from '../../domain/treasure-ledger';
import {
  eggOf, fruitPriceOf, kunlunEggOpen, peachPriceOf, petEggKinds, petFruitItem, petInfo,
  petPeachItem, petPillPrice, xiongshuiEggOpen,
} from '../../domain/pets';
import { buffsOf, potionsOf } from '../../domain/pet-battle';
import { buffMs, buffUntil, potionHoldLimit } from '../../domain/pet-battle-rules';
import { wisdomHoldLimit, wisdomPill, wisdomPriceOf } from '../../domain/pet-skills';
import { checkContract, type ShopItem, type WalletRequest } from '../contracts/generated/spirit-garden';

// 档案版本比较不需要按币种排序。保留和旧版 filter + map 完全相同的玩家内顺序。
export function groupLedger(rows: Iterable<TreasureLedger>) {
  const groups = new Map<string, [string, number, number | undefined][]>();
  for (const row of rows) {
    let list = groups.get(row.playerId);
    if (!list) groups.set(row.playerId, list = []);
    list.push([walletOf(row), row.delta, row.sequence]);
  }
  return groups;
}

const pageSize = 12;

// 只读账本，只给灵玉那一本。旧流水未写币种的不算灵玉，不迁移、不折算。实际顺序以序号优先。
export function projectWallet(s: State, playerId: string, revision: number, accountScope: string, request: WalletRequest) {
  const { currency, offset } = request;
  const rows = s.treasureLedger.filter(r => r.playerId === playerId && walletOf(r) === currency);
  const income: number[] = [], expense: number[] = [];
  for (const {delta} of rows) {
    if (delta < 0) expense.push(-delta);
    else income.push(delta);
  }
  const balance = sumCoinAmounts(rows.map(r => r.delta));
  if (balance < 0) throw new Error('个人账本余额异常');
  rows.sort((a, b) => (b.sequence ?? 0) - (a.sequence ?? 0) || b.at - a.at || a.id.localeCompare(b.id));
  const entries = rows.slice(offset, offset + pageSize).map(({ at, kind, delta, sequence }) =>
    ({ at, kind, delta, legacy: sequence === undefined }));
  return checkContract('WalletPage', {
    accountScope, revision, currency, balance, income: sumCoinAmounts(income), expense: sumCoinAmounts(expense),
    total: rows.length, offset, entries,
  }, 'strict');
}

export function projectShop(s: State, playerId: string, now: number, revision: number, accountScope: string) {
  const h = s.players.find(p => p.id === playerId)?.pets;
  const potions = potionsOf(s), buffs = buffsOf(s);
  const items: ShopItem[] = [
    {id:'fruit', label:petFruitItem.name, price:fruitPriceOf(s), held:h?.fruits ?? 0, limit:petFruitItem.holdLimit},
    {id:'peach', label:petPeachItem.name, price:peachPriceOf(s), held:h?.peaches ?? 0, limit:petPeachItem.holdLimit},
    {id:'pill', label:'化形丹', price:petPillPrice, held:h?.pills ?? 0},
    {id:'wisdom', label:wisdomPill.name, price:wisdomPriceOf(s), held:h?.potions?.wisdom ?? 0, limit:wisdomHoldLimit},
  ];
  for (const id of ['heal','revive'] as const) {
    items.push({id, label:potions[id].name, price:potions[id].price, held:h?.potions?.[id] ?? 0, limit:potionHoldLimit});
  }
  for (const id of ['raid','regen'] as const) {
    items.push({id, label:buffs[id].name, price:buffs[id].price, held:h?.potions?.[id] ?? 0, limit:potionHoldLimit,
      duration:buffMs, until:buffUntil(h?.buffs?.[id], now) || undefined});
  }
  const eggs = petEggKinds.map(egg => {
    const {name, price, odds} = eggOf(s, egg);
    const block = egg === 'poke' ? '已下架，已有灵蛋可照常孵化'
      : egg === 'kunlun' && !kunlunEggOpen(s, now) ? '首领战结束后上架'
      : egg === 'xiongshui' && !xiongshuiEggOpen(s, now) ? '九婴首领战结束后上架' : undefined;
    return {egg, label:name, price, block,
      odds:odds.map(({kind, chance}) => ({kind, label:petInfo(kind)?.label ?? kind, chance}))};
  });
  return checkContract('ShopProjection', {accountScope, revision, serverTime:now, items, eggs}, 'strict');
}
