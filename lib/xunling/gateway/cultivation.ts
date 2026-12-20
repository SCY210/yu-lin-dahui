// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/cultivation.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import type { Account, State } from '../../domain/types';
import { petCatalog, petRarity, petSoulCoins, petCareRules, petNameMax, petTrainingMaxLevel } from '../../domain/pet-catalog';
import { petView, petDay, storageClock } from '../../domain/pets';
import { natureEffect, natureIds, petNatures } from '../../domain/pet-natures';
import { supportDays, supportGoal, supportLevel, supportPills } from '../../domain/pet-support';
import { settlePetSlots } from '../../domain/pet-storage';
import { realmLedger } from '../../domain/realm-rating';
import { petSkillView } from '../../domain/pet-skills';
import { artsFor, artInfo, isArt } from '../../domain/pet-battle-rules';
import { checkContract, type CultivationPet } from '../contracts/generated/spirit-garden';

const species = petCatalog.map(({ id, label, element }) => ({
  kind: id, label, element, rarity: petRarity[id], refund: petSoulCoins(id),
}));

const natures = natureIds.map(id => ({ id, name: petNatures[id].name, tier: petNatures[id].tier, note: natureEffect(id), weight: petNatures[id].weight }));

export function freeFruitLeft(used: number) {
  return Math.max(0, petCareRules.fruit.max - used);
}

// 旧记录可能只有一个按获得时间排序的列表。原站在维护时先固定仓位，
// 合成档则在破壳写入内补齐，避免较早获得的蛋孵出后挤走背包中的灵宠。
export function prepareHatch(s: State, account: Account, petId: string, now: number) {
  const player = s.players.find(p => p.id === account.playerId);
  const h = player?.pets;
  if (!player || !h || h.nest !== petId) return;
  const egg = h.items.find(p => p.id === petId);
  if (egg && !egg.hatchedAt && !egg.storage) settlePetSlots(h, storageClock(s, player, now));
}

// 仅打开培养页时读取。静态名录不随每条玩家收据重发。
export function projectCatalog(s: State, a: Account, now: number, revision: number, accountScope: string) {
  const view = petView(s, a, realmLedger(s, now).byPlayer.get(a.playerId), now);
  const skills = petSkillView(s, a);
  const options: CultivationPet[] = view.items.map(p => {
    const learned = skills.pets[p.id];
    const moves = learned.choices.map(({ id, name }) => ({
      id: String(id), name, level: learned.skills[id] ?? 1, art: isArt(id), known: true,
    }));
    if (p.stage === 'adult' || p.stage === 'ascend') {
      for (const id of artsFor(p.kind, s.settings.petStudio)) {
        if (!learned.arts.includes(id)) moves.push({
          id, name: artInfo(id, s.settings.petStudio)!.name, level: 0, art: true, known: false,
        });
      }
    }
    const care = p.away || p.stage === 'egg' ? undefined : {
      tapLeft: Math.max(0, petCareRules.tap.max - p.care.tap),
      strokeLeft: Math.max(0, petCareRules.stroke.max - p.care.stroke),
      fruitLeft: freeFruitLeft(p.care.fruit),
      fruitForHealing: p.fruitForHealing,
    };
    return { id: p.id, foods: p.foods, moves, nextAffinity: p.nextAffinity, care, ...('nature' in p ? { nature: p.nature } : {}), ...(p.source === 'support' ? { bound: true } : {}) };
  });
  const eggs = new Map(view.eggs.map(p => [p.id, p]));
  for (const p of view.storage) options.push({
    id: p.id, foods: [], moves: [], sellPrice: eggs.get(p.id)?.sellPrice, releaseBlock: p.releaseBlock, ...('bound' in p ? { bound: true } : {}),
  });
  const plan = view.support;
  return checkContract('CatalogProjection', {
    revision, accountScope, species, options, canClaim: view.canClaim, releaseLeft: view.soulReleaseLeft,
    fruitPrice: view.fruit.price, peachPrice: view.peach.price, pillPrice: view.pillPrice,
    wisdomPrice: skills.wisdom.price, breakPrice: view.breakItem.price, quickenPrice: view.quicken.price,
    careDay: petDay(now), trainingCap: petTrainingMaxLevel, nameLimit: petNameMax,
    natures, naturePrice: view.natureItem.price,
    ...(plan ? { support: {
      active: plan.active, trained: plan.trained, goal: supportGoal, level: supportLevel, eggs: plan.need, granted: plan.granted,
      days: plan.days, daysNeed: supportDays, today: plan.today, paid: plan.paid, pending: plan.pending, pills: supportPills,
    } } : {}),
  }, 'strict');
}
