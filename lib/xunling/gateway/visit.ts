// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/visit.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 看道友背包里的灵宠。规则沿用网页版「光顾」（lib/domain/pet-garden.ts），这里只裁投影。
// 只给背包里的：仓库、灵蛋和待安置的不给看，也不透露有几只。宗主、副宗主藏起来的同样不露，名单里的数目也不算它。
import { petGardenView } from '../../domain/pet-garden';
import { isGuest } from '../../domain/guests';
import { carriedOwnPet, isHiddenPet, petLevelOf, petRarity, petStage } from '../../domain/pets';
import { isExclusivePet } from '../../domain/pet-catalog';
import { petNatures } from '../../domain/pet-natures';
import { petSlots } from '../../domain/pet-storage';
import { realmLedger } from '../../domain/realm-rating';
import { fail, type Account, type Player, type State } from '../../domain/types';
import { checkContract, type Neighbor, type NeighborBag, type NeighborList } from '../contracts/generated/spirit-garden';

const formal = (s: State, p: Player) => p.enabled && !isGuest(s, p.id) && s.accounts.some(x => x.playerId === p.id);
/** 别人看得到的那几只。专属灵宠不进《寻灵》，也不在这里露面。 */
const onShow = (s: State, p: Player) => petSlots(p.pets).bag.filter(x => !isExclusivePet(x.kind) && !isHiddenPet(s, p.id, x));

export function projectNeighbors(s: State, a: Account, now: number, revision: number, accountScope: string): NeighborList {
  const neighbors: Neighbor[] = s.players.filter(p => p.id !== a.playerId && formal(s, p)).map(p => {
    const pets = onShow(s, p), best = Math.max(0, ...pets.map(petLevelOf)), carried = carriedOwnPet(p.pets, now)?.id;
    const lead = pets.find(x => x.id === carried) ?? pets.find(x => petLevelOf(x) === best);
    return { playerId: p.id, name: p.name, count: pets.length, best, ...(lead ? { kind: lead.kind, stage: petStage(lead) } : {}) };
  });
  neighbors.sort((x, y) => y.best - x.best || y.count - x.count);
  return checkContract('NeighborList', { accountScope, revision, serverTime: now, neighbors }, 'strict');
}

export function projectNeighborBag(s: State, a: Account, playerId: string, now: number, revision: number, accountScope: string): NeighborBag {
  const p = s.players.find(x => x.id === playerId);
  if (!p || p.id === a.playerId || !formal(s, p)) fail('404: 没有这位道友');
  const shown = new Set(onShow(s, p).map(x => x.id));
  const view = petGardenView(s, a, p.id, realmLedger(s, now), now);
  return checkContract('NeighborBag', {
    accountScope, revision, serverTime: now, playerId: p.id, name: view.name,
    pets: view.pets.filter(x => shown.has(x.id)).map(x => ({
      kind: x.kind, name: x.name, stage: x.stage, rarity: petRarity[x.kind], level: x.level, hp: x.hp, max: x.max, wins: x.wins, losses: x.losses,
      carried: x.carried, wounded: x.wounded, away: !!x.away, ...(x.nature ? { nature: petNatures[x.nature].name } : {}),
    })),
  }, 'strict');
}
