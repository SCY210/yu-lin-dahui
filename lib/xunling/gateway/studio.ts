// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/studio.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 技能调校：宗主看得到的资料和命令参数的换算。能改什么、怎么才算合理都由 lib/domain/pet-studio 判定，这里不另立规则。
import { isExclusivePet, petCatalog, petRarity, type PetKind } from '../../domain/pet-catalog';
import { artEffect, artIds, artPower, battleRulesVersion, moveBase, moveHealShare, petArts, skillDamageFactor, skillEffectId, skillsAt, type Skill } from '../../domain/pet-battle-rules';
import { artElements, atlasDefaults, describeDesign, editKey, skinDefaults, statuses, timed, triggers, type Design, type Recipe } from '../../domain/pet-design';
import { isScroll } from '../../domain/pet-practice-books';
import { fail, type State } from '../../domain/types';
import { checkContract, type CommandIntent, type SkillDesign, type SkillStudio, type StudioMove, type StudioTemplate } from '../contracts/generated/spirit-garden';
import { wording } from './audits';

/** 与 pet-studio.ts 里「最多保存 24 门」一致，测试会核对。 */
const madeMost = 24;
const templates: StudioTemplate[] = [
  { name: '破阵', design: { replace: true, power: 1.4, power5: 2.2, cool: 4, trigger: 'hit', chance: 70, status: 'weak', turns: 2 } },
  { name: '回春', design: { replace: true, heal: 15, heal5: 30, cool: 4, trigger: 'low', threshold: 50, chance: 100, status: 'guard', turns: 1 } },
  { name: '连击', design: { replace: true, power: .5, power5: .75, hits: 3, drain: 30, cool: 4, trigger: 'hit', chance: 100, status: 'none' } },
];

const tidy = (n: number) => Math.round(n * 10000) / 10000;
const share = (n: number | undefined) => n === undefined ? undefined : tidy(n * 100);
const words = (rule: Design) => [1, 5].map(level => wording(describeDesign(rule, level)));
const drop = <T extends object>(x: T) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T;

/** 原招在一级和五级的倍率与回复，算法和网页技能调校页的「原值」相同。 */
function usual(kind: PetKind | 'art', move: Skill) {
  const [a, b] = [1, 5].map(level => {
    if (kind === 'art') { const p = artPower(move.id as never, level); return { power: p.mult, heal: p.heal }; }
    const base = moveBase(move.id, { kind }, battleRulesVersion);
    return {
      power: base === undefined ? undefined : base * skillDamageFactor(level, battleRulesVersion, kind),
      heal: skillEffectId(move.id) === 'rebirth' ? .4 : moveHealShare(move.id, level, battleRulesVersion, kind),
    };
  });
  return drop({ power: a.power === undefined ? undefined : tidy(a.power), power5: b.power === undefined ? undefined : tidy(b.power), heal: share(a.heal), heal5: share(b.heal) });
}

export function projectStudio(s: State, revision: number, accountScope: string): SkillStudio {
  const studio = s.settings.petStudio;
  const move = (kind: PetKind | 'art', m: Skill): StudioMove => {
    const design = studio?.edits[editKey(kind, m.id)];
    return {
      id: m.id, name: m.name, effect: wording(m.effect), cool: m.cd, basic: !m.cd, passive: skillEffectId(m.id) === 'rebirth',
      ...usual(kind, m), ...(design ? { design: { ...design }, words: words(design) } : {}),
    };
  };
  return checkContract('SkillStudio', {
    accountScope, revision, studio: studio?.revision ?? 0, madeMost,
    // 专属灵宠不进《寻灵》的名录，也不在这里列。
    pets: petCatalog.filter(p => !isExclusivePet(p.id)).map(p => ({
      kind: p.id, name: p.label, element: p.element, rarity: petRarity[p.id], moves: skillsAt(p.id, 'ascend').map(m => move(p.id, m)),
    })),
    arts: artIds.filter(id => !isScroll(id)).map(id => move('art', { id, name: petArts[id].name, cd: petArts[id].cd, effect: artEffect(id, 1) ?? '' })),
    made: Object.entries(studio?.arts ?? {}).map(([id, recipe]) => {
      const { name, element, active, ...design } = recipe as Recipe;
      return { id, name, element, active, design, words: words(design) };
    }),
    atlas: { ...studio?.atlas ?? atlasDefaults }, atlasChanged: !!studio?.atlas, skin: { ...studio?.skin ?? skinDefaults }, skinChanged: !!studio?.skin,
    statuses: (Object.keys(statuses) as (keyof typeof statuses)[]).map(id => ({ id, name: statuses[id], ...(timed(id) ? { needs: 'turns' } : {}) })),
    triggers: (Object.keys(triggers) as (keyof typeof triggers)[]).map(id => ({
      id, name: triggers[id], ...(id === 'low' || id === 'execute' ? { needs: 'threshold' } : {}), ...(id === 'full' ? { only: 'baize' } : {}),
    })),
    elements: [...artElements], templates,
  }, 'strict');
}

/** 新内容和「恢复」必须明说一样，漏了字段不能当成恢复。 */
function pick<T>(next: T | undefined, restore: boolean | undefined): T | null {
  if ((next === undefined) === (restore !== true)) fail('要么给新的设置，要么选恢复');
  return next ?? null;
}

/** 契约里的意图换成 petSkillDesign 的参数。不是技能调校时返回 undefined。 */
export function studioPayload(intent: CommandIntent): unknown {
  switch (intent.type) {
    case 'skillEdit': return { type: 'edit', revision: intent.studio, kind: intent.kind, skill: intent.skill, rule: pick<SkillDesign>(intent.design, intent.restore) };
    case 'skillCraft': return { type: 'create', revision: intent.studio, ...(intent.id !== undefined ? { id: intent.id } : {}), name: intent.name, element: intent.element, active: intent.active, rule: intent.design };
    case 'skillAtlas': return { type: 'atlas', revision: intent.studio, values: pick(intent.values, intent.restore) };
    case 'skillSkin': return { type: 'skin', revision: intent.studio, values: pick(intent.values, intent.restore) };
    default: return undefined;
  }
}
