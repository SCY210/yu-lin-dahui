// 灵宠搬到寻灵的冻结开关（lib/pet-freeze.ts），本地合成数据：开关一开，维护不再改灵宠，改灵宠的写入整批拒绝，
// 定时发放跳过灵兽币，灵宠接口归 410；别的写入照常；删掉开关就恢复。
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { sqliteD1 } from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output', { recursive: true });
const database = sqliteD1();
globalThis.__petFreeze = { env: { DB: database.db } };
await build({
  stdin: { contents: `export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';export {loadClubState} from './lib/club-maintenance';
    export {petsFrozen,forgetPetFreeze,petChangeIn,petApi,isPetRewardPlan,petFreezeKey} from './lib/pet-freeze';export {settleRewardSchedule} from './lib/domain/reward-schedules';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: '.test-output/pet-freeze.mjs',
  plugins: [{ name: 'freeze-env', setup(b) {
    b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'env', namespace: 'freeze' }));
    b.onLoad({ filter: /.*/, namespace: 'freeze' }, () => ({ loader: 'js', contents: 'export const env=globalThis.__petFreeze.env;' }));
  } }],
});
const api = await import(pathToFileURL(resolve('.test-output/pet-freeze.mjs')).href);
const now = Date.now(), day = 86400000;
const state = api.emptyState(), previous = structuredClone(state);
state.settings = { ...state.settings, initialized: true, ownerAccountId: 'acc-a', progressionVersion: 'weekly-v2', realmVersion: 'elo-v1', rankingVersion: 'signed-v1', scoringPolicy: 'all-ranked-v1', strengthVersion: 'realm-elo-v3', petCoinSplitAt: now - 9 * day };
state.accounts.push({ id: 'acc-a', email: '', playerId: 'p-a', role: 'admin' });
state.players.push({ id: 'p-a', ownerId: 'acc-a', name: '虚构', initialRating: 1000, rating: 1000, ratedGames: 0, enabled: true, ratingReason: '',
  pets: { items: [{ id: 'pet-a', kind: 'fire', source: 'draw', at: now - 9 * day, hatchedAt: now - 9 * day, grownAt: now - 8 * day, curve: 3 }] } });
await api.save(state, 'fixture-seed', previous);
const maintained = await api.loadClubState();

const edit = async (change, key) => { const s = await api.load(), before = structuredClone(s); change(s); await api.save(s, key, before); };
await edit(s => { s.players[0].pets.potions = { heal: 1 }; }, 'pet-before-freeze');

// 开关打开（切换脚本写这一行）。
database.sql.prepare('INSERT INTO settings(id,payload) VALUES(?,?)').run(api.petFreezeKey, JSON.stringify({ frozenAt: now }));
api.forgetPetFreeze();
assert.equal(await api.petsFrozen(), true);
const pets = JSON.stringify((await api.load()).players[0].pets);
await api.loadClubState();
assert.equal(JSON.stringify((await api.load()).players[0].pets), pets, 'maintenance leaves pets alone');

await assert.rejects(edit(s => { s.players[0].pets.potions = { heal: 2 }; }, 'pet-after-freeze'), /灵宠已经搬到寻灵/);
await assert.rejects(edit(s => { s.treasureLedger.push({ id: 'l-pet', requestId: 'r1', playerId: 'p-a', delta: 5, balance: 5, sequence: 1, kind: 'grant', reason: '灵兽币', actor: 'acc-a', at: now, currency: 'pet' }); }, 'coin-after-freeze'), /灵兽币已经搬到寻灵/);
await assert.rejects(edit(s => { s.settings.petRaid = { x: 1 }; }, 'raid-after-freeze'), /灵宠设置已经搬到寻灵/);
await edit(s => { s.players[0].name = '改名照常'; s.treasureLedger.push({ id: 'l-coin', requestId: 'r2', playerId: 'p-a', delta: 5, balance: 5, sequence: 1, kind: 'grant', reason: '羽币', actor: 'acc-a', at: now }); }, 'club-after-freeze');
assert.equal((await api.load()).players[0].name, '改名照常', 'other writes go on');

// 定时发放：灵兽币和灵宠道具的计划跳过，羽币的照常挑出来。
const plan = (id, reward) => ({ id, ownerId: 'acc-a', createdAt: now - day, reward, firstAt: now - 60000, interval: 3600000, count: 2, cursor: 0, status: 'active', history: [] });
const s = await api.load();
s.settings.rewardSchedules = [plan('pet-plan', { kind: 'packet', currency: 'pet', total: 10, count: 1, title: '灵兽币' }), plan('quicken-plan', { kind: 'gift', petItem: 'quicken', playerIds: ['p-a'], title: '催灵火' }), plan('coin-plan', { kind: 'packet', total: 10, count: 1, title: '羽币' })];
s.settings.rewardSchedules[2].firstAt = now - 30000;
assert.ok(api.isPetRewardPlan(s.settings.rewardSchedules[0]) && api.isPetRewardPlan(s.settings.rewardSchedules[1]) && !api.isPetRewardPlan(s.settings.rewardSchedules[2]));
assert.match(api.settleRewardSchedule(s, now, api.isPetRewardPlan).key, /coin-plan/);
assert.match(api.settleRewardSchedule(s, now).key, /pet-plan|quicken-plan/, 'without the switch the earliest plan goes first');

for (const p of ['/api/pet-world', '/api/pet-duel/ws', '/api/pet-raid', '/api/lingyuan', '/api/lingyuan/ws']) assert.ok(api.petApi(p), p);
for (const p of ['/api/club', '/api/auth', '/api/photos/x', '/api/realm-history', '/api/petx']) assert.ok(!api.petApi(p), p);

// 退回：删掉开关，灵宠写入恢复。
database.sql.prepare('DELETE FROM settings WHERE id=?').run(api.petFreezeKey);
api.forgetPetFreeze();
await edit(s => { s.players[0].pets.potions = { heal: 3 }; }, 'pet-after-rollback');
assert.deepEqual((await api.load()).players[0].pets.potions, { heal: 3 });
assert.ok(maintained);
console.log('PASS pet freeze: maintenance skips pets, pet writes are refused with 409, 灵兽币 plans are skipped, pet APIs are listed for 410, other writes go on, removing the switch restores pets.');
