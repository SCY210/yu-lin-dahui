// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/projection.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 从现有 TS 领域视图裁出契约里的玩家投影。数值全部来自 petView、petSkillView、petHp 与账本，不在这里重算规则。
import type { Account, State } from '../../domain/types';
import { canHidePets, countedGames, petView, petRarity, petInfo, type PetRecord } from '../../domain/pets';
import { petSkillView } from '../../domain/pet-skills';
import { petHp, hpRate } from '../../domain/pet-health';
import { petHealAccess } from '../../domain/pet-healing';
import { isClubOwner } from '../../domain/ownership';
import { realmLedger } from '../../domain/realm-rating';
import { treasureBalance } from '../../domain/treasure-ledger';
import { petBagLimit, petStorageLimit } from '../../domain/pet-catalog';
import {
  apiVersion, checkContract, type Capability, type Identity, type PetPlace, type PetView, type PlayerProjection, type Role,
} from '../contracts/generated/spirit-garden';

/** 宗主、副宗主、长老、道友分开判定。宗主只看 ownerAccountId，不看 admin。 */
export function roleOf(s: State, a: Account): Role {
  if (isClubOwner(s, a)) return 'owner';
  if (a.role === 'admin') return 'deputy';
  return a.simulationTester === true ? 'elder' : 'member';
}

export function capabilitiesOf(s: State, a: Account, now = 0): Capability[] {
  const caps: Capability[] = [];
  if (canHidePets(s, a.playerId)) caps.push('pet.hide');
  // 宗主专属：只由 isClubOwner 打开，副宗主即便是 admin 也不发。
  if (isClubOwner(s, a)) caps.push('pet.gift', 'pet.ownerBoost', 'owner.tools');
  if (petHealAccess(s, a, s.players.find(x => x.id === a.playerId), now)) caps.push('pet.heal');
  return caps;
}

export function identityOf(s: State, a: Account, now = 0): Identity {
  const p = s.players.find(x => x.id === a.playerId);
  return { playerId: a.playerId, displayName: p?.name ?? '', role: roleOf(s, a), capabilities: capabilitiesOf(s, a, now) };
}

type Full = ReturnType<typeof petView>['items'][number];
type Summary = ReturnType<typeof petView>['waiting'][number];

function rarityOf(kind: string) {
  return Object.hasOwn(petRarity, kind) ? petRarity[kind as keyof typeof petRarity] : undefined;
}

export function projectPlayer(s: State, a: Account, now: number, revision: number, accountScope: string, keeperId?: PlayerProjection['keeperId']): PlayerProjection {
  const games = realmLedger(s, now).byPlayer.get(a.playerId);
  const view = petView(s, a, games, now);
  const skills = petSkillView(s, a);
  const player = s.players.find(x => x.id === a.playerId);
  const h = player?.pets;
  const records = new Map<string, PetRecord>((h?.items ?? []).map(x => [x.id, x]));
  const counted = countedGames(s, games);
  const eggs = new Map(view.eggs.map(x => [x.id, x]));

  const base = (x: Summary | Full, place: PetPlace): PetView => {
    const rarity = rarityOf(x.kind);
    return {
      id: x.id, kind: x.kind, name: x.name || (petInfo(x.kind)?.name ?? ''), stage: x.stage,
      ...(rarity ? { rarity } : {}), place, level: x.level, hatch: x.hatch,
      inNest: false, carried: false, away: x.away, hidden: !!records.get(x.id)?.hidden,
      canHatch: false, canGrow: false, canAscend: false,
    };
  };
  const full = (x: Full, place: PetPlace): PetView => {
    const record = records.get(x.id);
    const learned = skills.pets[x.id];
    const health = record?.hatchedAt ? petHp(record, h, counted, now, hpRate(s)) : undefined;
    return {
      ...base(x, place), affinity: x.affinity, inNest: x.inNest, carried: x.carried,
      canHatch: x.canHatch, canGrow: x.canGrow, canAscend: x.canAscend,
      ...(health ? { health: { hp: health.hp, max: health.max } } : {}),
      ...(learned ? {
        skills: Object.entries(learned.skills).map(([skill, level]) => ({ skill, level: level as number })),
        loadout: [...learned.carried],
      } : {}),
    };
  };
  const summary = (x: Summary, place: PetPlace): PetView => {
    const egg = eggs.get(x.id);
    if (egg) return full(egg, place);
    return { ...base(x, place), ...('health' in x && x.health ? { health: { hp: x.health.hp, max: x.health.max } } : {}) };
  };

  const projection: PlayerProjection = {
    apiVersion, revision, accountScope, serverTime: now, identity: identityOf(s, a, now),
    ...(keeperId ? { keeperId } : {}),
    wallets: [
      { currency: 'pet', balance: treasureBalance(s, a.playerId, 'pet') },
    ],
    inventory: {
      pills: view.pills, breaks: view.breaks, quickens: view.quicken.held, fruits: view.fruit.held, peaches: view.peach.held,
      wisdom: skills.wisdom.held, healPotions: h?.potions?.heal ?? 0, revivePotions: h?.potions?.revive ?? 0,
    },
    bag: view.items.map(x => full(x, 'bag')),
    storage: view.storage.map(x => summary(x, 'stored')),
    waiting: view.waiting.map(x => summary(x, 'waiting')),
    ...(view.nest ? { nestPetId: view.nest } : {}),
    ...(view.items.find(x => x.carried) ? { carriedPetId: view.items.find(x => x.carried)!.id } : {}),
    lineup: [...(h?.guards ?? [])],
    limits: { bag: petBagLimit, storage: petStorageLimit },
  };
  // 出口按白名单严格校验：多出一个字段也视为泄露。
  return checkContract('PlayerProjection', projection, 'strict');
}
