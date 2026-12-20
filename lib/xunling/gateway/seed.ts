// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/seed.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 假网关的起始数据。全部为合成数据：不含真实玩家、账号、邮箱或线上存档。
import { emptyState, type Account, type Player, type State } from '../../domain/types';
import { newPet, type PetRecord } from '../../domain/pets';
import { appendPetLedger, appendTreasureLedger } from '../../domain/treasure-ledger';
import type { Role } from '../contracts/generated/spirit-garden';

export type SeedIdentity = { key: string; label: string; accountId: string };
/** 假网关的输入：一份内存 State、可选的合成身份和起始时刻。 */
export type GatewaySeed = { state: State; identities: SeedIdentity[]; now: number };

/**
 * R01 夹具接入口，按 claude/r01-fixtures（4c81b84）的 fixtures/data 结构读取：
 * index.json 给夹具时钟 now，club.json 是完整 State，expect.json 的 identities 列出可登录的身份。
 * 只取这三处，战报（battles.json）由 R05 接入。R01 格式再变时只改这一处，假网关和契约不动。
 */
export type R01Files = {
  index: { fixtureVersion: number; now: number };
  club: State;
  expect: { identities: { key: string; label: string; accountId: string }[] };
};

export function seedFromFixture(files: unknown): GatewaySeed {
  const f = files as Partial<R01Files> | null;
  if (!f?.index || f.index.fixtureVersion !== 1 || !Number.isSafeInteger(f.index.now) || !f.club || !Array.isArray(f.expect?.identities)) {
    throw new Error('夹具缺少 index（fixtureVersion 1、now）、club 或 expect.identities');
  }
  const state = structuredClone(f.club);
  const identities = f.expect.identities.map(({ key, label, accountId }) => ({ key, label, accountId }));
  for (const id of identities) {
    if (!state.accounts.some(a => a.id === id.accountId)) throw new Error(`夹具身份 ${id.key} 没有对应账号`);
  }
  return { state, identities, now: f.index.now };
}

/** 2026-12-18 12:00 UTC，马德里 13:00，不跨日。 */
export const sampleNow = Date.parse('2026-12-18T12:00:00Z');

const people: { key: Role; label: string; role: Account['role']; tester?: true }[] = [
  { key: 'owner', label: '合成宗主', role: 'admin' },
  { key: 'deputy', label: '合成副宗主', role: 'admin' },
  { key: 'elder', label: '合成长老', role: 'member', tester: true },
  { key: 'member', label: '合成道友', role: 'member' },
];

function pet(id: string, kind: PetRecord['kind'], at: number, extra: Partial<PetRecord> = {}): PetRecord {
  return newPet(kind, 'draw', at, { id, ...extra });
}

/** R01 合入前的最小样本：四种身份、两种货币、背包与仓库、待孵蛋、携带和防守阵容。 */
export function sampleSeed(): GatewaySeed {
  const s = emptyState();
  s.settings.initialized = true;
  s.settings.name = '合成宗门';
  const day = 86400000, t = sampleNow - 30 * day;
  for (const p of people) {
    const playerId = `p-${p.key}`, accountId = `a-${p.key}`;
    const player: Player = { id: playerId, name: p.label, ownerId: accountId, initialRating: 1000, rating: 1000, ratedGames: 0, enabled: true, ratingReason: '' };
    s.players.push(player);
    s.accounts.push({ id: accountId, email: '', role: p.role, playerId, ...(p.tester ? { simulationTester: true } : {}) });
  }
  s.settings.ownerAccountId = 'a-owner';
  const coins: Record<Role, [number, number]> = { owner: [500, 800], deputy: [120.5, 300], elder: [40, 60], member: [0, 35] };
  for (const p of people) {
    const [coin, petCoins] = coins[p.key];
    if (coin) appendTreasureLedger(s, { playerId: `p-${p.key}`, actor: 'system:fixture', at: t, delta: coin, kind: 'grant', reason: '合成样本', requestId: `seed-coin-${p.key}` });
    if (petCoins) appendPetLedger(s, { playerId: `p-${p.key}`, actor: 'system:fixture', at: t, delta: petCoins, kind: 'grant', reason: '合成样本', requestId: `seed-pet-${p.key}` });
  }
  const holdings: Record<Role, PetRecord[]> = {
    owner: [
      pet('pet-owner-deer', 'starDeer', t, { hatchedAt: t + day, grownAt: t + 2 * day, affinity: 400, name: '星穗' }),
      pet('pet-owner-fire', 'fire', t, { hatchedAt: t + day, affinity: 60 }),
      pet('pet-owner-egg', 'qing', t + 3 * day, { nestAt: t + 3 * day }),
    ],
    deputy: [
      pet('pet-deputy-water', 'water', t, { hatchedAt: t + day, affinity: 120, hidden: true }),
      pet('pet-deputy-deer', 'starDeer', t, { hatchedAt: t + day, affinity: 30 }),
    ],
    elder: [
      pet('pet-elder-mink', 'mink', t, { hatchedAt: t + day, affinity: 10 }),
    ],
    member: [
      pet('pet-member-qing', 'qing', t, { hatchedAt: t + day, affinity: 5, name: '小青' }),
      pet('pet-member-egg', 'pangolin', t + 2 * day),
    ],
  };
  for (const p of people) {
    const player = s.players.find(x => x.id === `p-${p.key}`)!;
    const items = holdings[p.key];
    const hatched = items.filter(x => x.hatchedAt);
    const egg = items.find(x => x.nestAt);
    player.pets = {
      items, claimedAt: t,
      ...(hatched[0] ? { carry: [{ petId: hatched[0].id, at: t + day }] } : {}),
      ...(egg ? { nest: egg.id } : {}),
      ...(p.key === 'owner' ? { guards: ['pet-owner-deer', 'pet-owner-fire'], pills: 1, fruits: 3 } : {}),
    };
  }
  return { state: s, now: sampleNow, identities: people.map(p => ({ key: p.key, label: p.label, accountId: `a-${p.key}` })) };
}
