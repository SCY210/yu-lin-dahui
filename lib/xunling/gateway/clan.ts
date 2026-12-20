// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/clan.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 全宗斗法与访问记录，只给宗主。口径照网页版「全宗斗法与光顾」（lib/domain/pet-battle.ts clubOverview）：
// 斗法、光顾各列最近 60 条，每人只留最近 10 场，双方都存了的算一场。比网页版多列约战。人机和演武不是道友之间的，不列。
import { petBattleView, overviewLimit } from '../../domain/pet-battle';
import { battleRulesVersion, replayableFrom } from '../../domain/pet-battle-rules';
import { isExclusivePet, type PetBattleLog } from '../../domain/pet-catalog';
import type { PetDuelLog } from '../../domain/pet-duel-store';
import { realmLedger } from '../../domain/realm-rating';
import { fail, type Account, type State } from '../../domain/types';
import { checkContract, type ClanFight, type ClanReplay, type ClanWatch, type PresentationEvent } from '../contracts/generated/spirit-garden';
import { duelPresentation, presentation } from './battle-replay';

type Found = { fight: ClanFight; show: () => PresentationEvent };
const gone = '已离开的道友';

function battle(log: PetBattleLog, name: (id: string) => string): Found | undefined {
  const team = log.team;
  if ([log.attacker, log.defender, ...team?.attackers ?? [], ...team?.defenders ?? []].some(x => isExclusivePet(x.kind))) return undefined;
  const side = (x: PetBattleLog['attacker']) => ({ name: name(x.playerId), kind: x.kind, stage: x.stage, ...(x.name ? { pet: x.name } : {}) });
  return {
    fight: { id: log.id, at: log.at, size: team?.attackers.length ?? 1, attacker: side(log.attacker), defender: side(log.defender), winner: log.winner, knockout: log.knockout,
      replay: log.v >= replayableFrom && log.v <= battleRulesVersion },
    show: () => presentation(log),
  };
}

function duel(log: PetDuelLog, name: (id: string) => string): Found | undefined {
  if (log.pets.flat().some(x => isExclusivePet(x.kind))) return undefined;
  const side = (i: 0 | 1) => {
    const lead = log.pets[i][0];
    return { name: name(log.players[i]), kind: lead.kind, stage: lead.stage, ...(lead.name ? { pet: lead.name } : {}) };
  };
  return {
    fight: { id: log.id, at: log.at, mode: 'duel', size: log.size, attacker: side(0), defender: side(1), winner: log.winner, knockout: log.reason === 'knockout', replay: true },
    // 约战战报平时写的是「我的对手、我的得失」。宗主是旁观，这几项不给。
    show: () => {
      const { mode: _, rival: _rival, prize: _prize, ...seen } = duelPresentation(log, log.players[0]) as Extract<PresentationEvent, { kind: 'battle' }>;
      return seen;
    },
  };
}

function fights(s: State): Found[] {
  const names = new Map(s.players.map(p => [p.id, p.name])), name = (id: string) => names.get(id) || gone, all = new Map<string, Found | undefined>();
  for (const { pets } of s.players) {
    for (const log of pets?.battles ?? []) if (!all.has(log.id)) all.set(log.id, battle(log, name));
    for (const log of pets?.duels ?? []) if (!all.has(log.id)) all.set(log.id, duel(log, name));
  }
  return [...all.values()].filter(x => x !== undefined).sort((x, y) => y.fight.at - x.fight.at).slice(0, overviewLimit);
}

/** 调用前网关已经核过宗主；领域层再核一次，不是宗主就没有 overview。 */
export function projectClan(s: State, a: Account, now: number, revision: number, accountScope: string): ClanWatch {
  const view = petBattleView(s, a, realmLedger(s, now), now).overview;
  if (!view) fail('403: 只有宗主可以看全宗记录');
  return checkContract('ClanWatch', {
    accountScope, revision, serverTime: now, fights: fights(s).map(x => x.fight),
    visits: view.visits.map(v => ({ at: v.at, by: v.by || gone, to: v.to || gone })),
    members: view.members.map(({ tally, ...m }) => ({ ...m, ...(tally ? { total: { since: tally.since, sorties: tally.sorties, challenged: tally.challenged, beaten: tally.beaten } } : {}) })),
  }, 'strict');
}

/** 只放名单里的那几场。算不回原来结果的不播。 */
export function clanReplay(s: State, id: string, accountScope: string): ClanReplay {
  const found = fights(s).find(x => x.fight.id === id);
  if (!found) fail('这场战报已经翻篇了，刷新再看');
  let report: PresentationEvent;
  try { report = found.show(); } catch { fail('这场战报对不上账，不能回放'); }
  return checkContract('ClanReplay', { accountScope, report }, 'strict');
}
