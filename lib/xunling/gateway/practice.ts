// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/practice.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 演武：用本机配招和系统对手练习。规则、配招校验和自动出招沿用网页演武与 lib/domain，这里只保存种子和出招序列。
// 不计战绩，不结算气血、灵玉或道具；练习次数走领域命令 petPracticeStart。
import { practiceLineups, practiceOptions, practicePet, practiceSkills, selectionIssue, trialOriginals, type PracticePet, type PracticeSize, type PracticeTeams } from '../../client/pet-practice';
import { petBattleView } from '../../domain/pet-battle';
import { artSlots, battleRulesVersion, isArt, loadoutSize, petMaxHp, skillEffectId, skillLevelNote, skillMaxLevel, type ArtId, type SkillId } from '../../domain/pet-battle-rules';
import { isCrystalLion, isExclusivePet, isPetKind, petCatalog, petMaxLevel, petRarity, type PetKind } from '../../domain/pet-catalog';
import { duelSizes, type DuelFighter, type DuelState } from '../../domain/pet-duel-rules';
import { crystalGuide } from '../../domain/pet-crystallion';
import { feifeiTrait } from '../../domain/pet-feifei';
import { fieldIds, fields, isFieldId, pickField, type FieldId } from '../../domain/pet-fields';
import { manualFight, manualMoveOf, type ManualMove } from '../../domain/pet-manual-battle';
import { moonGuide } from '../../domain/pet-moon-phase';
import { isMyth, mythTraits } from '../../domain/pet-myths';
import { isNature, natureEffect, natureIds, petNatures } from '../../domain/pet-natures';
import { defenseScroll, isScroll, scrollConflict, scrollTrial, stanceScroll } from '../../domain/pet-practice-books';
import { practiceMinutes, practiceState } from '../../domain/pet-practice-clock';
import { pearlTrait } from '../../domain/pet-pearlcat';
import { petSkillView } from '../../domain/pet-skills';
import { petSpeedLabel } from '../../domain/pet-speed';
import { isTrialKind, practiceBeasts } from '../../domain/pet-trial';
import { isXiongshui, xiongshuiTraits } from '../../domain/pet-xiongshui';
import { petView } from '../../domain/pets';
import { realmLedger } from '../../domain/realm-rating';
import { fail, type Account, type State } from '../../domain/types';
import { checkContract, type CommandIntent, type PracticeHall, type PracticeSetup, type PracticeSheet, type PracticeState } from '../contracts/generated/spirit-garden';
import { fightView } from './duel';

type Room = {
  id: string; v: number; size: PracticeSize; teams: [DuelFighter[], DuelFighter[]]; seed: number; field: FieldId;
  moves: ManualMove[]; finish?: boolean; /** 上一条命令之前已经看过的步数。 */ seen: number;
};
export type PracticeIntent = Extract<CommandIntent, { type: `petPractice${string}` }>;
export const isPracticeIntent = (x: CommandIntent): x is PracticeIntent => x.type.startsWith('petPractice');
const stages = ['baby', 'adult', 'ascend'] as const;
const guards = (id: string) => id === 'budong' || defenseScroll(id);

const play = (r: Room): DuelState =>
  manualFight(r.teams[0], r.teams[1], r.seed, r.v, r.moves, !!r.finish, scrollTrial, r.field === 'plain' ? undefined : r.field);

const holding = (s: State, playerId: string) => s.players.find(p => p.id === playerId)?.pets;
const quota = (s: State, playerId: string, now: number) => {
  const { left, cap, next } = practiceState(holding(s, playerId)?.practiceFullAt, now);
  return { left, cap, next: next ?? undefined };
};

const setupOf = (p: PracticePet, petId?: string): PracticeSetup => ({
  kind: p.kind, trial: p.practiceMyth, stage: p.stage, level: p.level, nature: p.nature, petId, moves: p.moves.map(id => ({ id, level: p.skills[id] ?? 1 })),
});

/** 本人能上场的灵宠连同现在的配招。旧配招已经不合规时退回本命招，与网页相同。 */
function ownPets(s: State, a: Account, now: number) {
  const { pets, studio } = petSkillView(s, a);
  const view = petView(s, a, realmLedger(s, now).byPlayer.get(a.playerId), now);
  return [...view.items].sort((x, y) => Number(!!y.carried) - Number(!!x.carried)).flatMap(p => {
    if (!isPetKind(p.kind) || p.stage === 'egg') return [];
    const base = practicePet(p.kind, p.stage, p.level, isNature(p.nature) ? p.nature : 'calm', false), learned = pets[p.id];
    const copy: PracticePet = learned ? { ...base, ...(p.kind === 'zhulong' ? { learned: learned.arts } : {}), skills: { ...learned.skills }, moves: [...learned.carried] } : base;
    return [{ petId: p.id, name: p.name, pet: selectionIssue(copy, studio) ? base : copy }];
  });
}

/** 只认白名单里的字段。烛龙的旧秘术必须能在本人那一只上查到，客户端说了不算。 */
function petOf(s: State, a: Account, x: PracticeSetup): PracticePet {
  if (!isPetKind(x.kind)) fail('没有这种灵宠');
  if (x.stage === 'egg') fail('灵蛋不能演武');
  if (!isNature(x.nature)) fail('没有这种性格');
  if (x.trial && !isMyth(x.kind)) fail('这只灵宠没有山海试用');
  if (x.moves.some(m => !Number.isInteger(m.level) || m.level < 1 || m.level > skillMaxLevel)) fail(`技能等级须在 1 到 ${skillMaxLevel} 之间`);
  return {
    ...practicePet(x.kind as PetKind, x.stage, x.level, x.nature, !!x.trial), ...learnedOf(s, a, x.kind, x.petId),
    moves: x.moves.map(m => m.id as SkillId), skills: Object.fromEntries(x.moves.map(m => [m.id, m.level])),
  };
}
function learnedOf(s: State, a: Account, kind: string, petId?: string): { learned?: ArtId[] } {
  const own = kind === 'zhulong' && petId ? holding(s, a.playerId)?.items.find(p => p.id === petId) : undefined;
  return own?.kind === 'zhulong' ? { learned: [...(own.arts ?? [])] } : {};
}

export function projectPractice(s: State, a: Account, now: number, revision: number, accountScope: string): PracticeHall {
  const own = ownPets(s, a, now);
  const mine = trialOriginals.map((kind, i) => own[i] ? setupOf(own[i].pet, own[i].petId) : setupOf(practicePet(kind, 'ascend', 10)));
  const theirs = (['turtle', 'tiger', 'kun'] as const).map((kind, i) => setupOf(practicePet(kind, mine[i].stage as 'ascend', mine[i].level)));
  const entry = ({ id, label, element }: (typeof petCatalog)[number], trial?: true) => ({ kind: id, label, element, rarity: petRarity[id], trial });
  return checkContract('PracticeHall', {
    accountScope, revision, serverTime: now, ...quota(s, a.playerId, now), minutes: practiceMinutes,
    carry: loadoutSize, artSlots: stages.map(x => artSlots[x]), levelCap: petMaxLevel, moveLevelCap: skillMaxLevel, guardNote: scrollConflict,
    own: own.map(x => ({ petId: x.petId, name: x.name || petCatalog.find(p => p.id === x.pet.kind)!.label, setup: setupOf(x.pet, x.petId) })),
    rivals: petBattleView(s, a, realmLedger(s, now), now).opponents.flatMap(({ name, kind, stage, level }) => isPetKind(kind) && stages.some(x => x === stage) ? [{ name, kind, stage, level }] : []),
    // 谱尼只定向发放，《寻灵》里不列出。
    kinds: [...petCatalog.filter(p => !isExclusivePet(p.id)).map(p => entry(p)), ...petCatalog.filter(p => practiceBeasts.some(b => b.id === p.id) || trialOriginals.some(k => k === p.id)).map(p => entry(p, true))],
    natures: natureIds.map(id => ({ id, name: petNatures[id].name, note: natureEffect(id) })),
    fields: fieldIds.map(id => ({ id, name: fields[id].name, note: fields[id].note })),
    mine, theirs,
  }, 'strict');
}

function traitOf(p: PracticePet) {
  if (isMyth(p.kind) && (p.practiceMyth || isTrialKind(p.kind))) { const t = mythTraits[p.kind]; return `${t.name}：${t.effect}${t.counter}`; }
  if (isXiongshui(p.kind)) return xiongshuiTraits[p.kind];
  if (p.kind === 'feifei') return '寄忧：' + feifeiTrait;
  if (p.kind === 'pearlcat' && p.stage === 'ascend') return pearlTrait;
  if (isCrystalLion(p.kind)) return crystalGuide(p.stage);
  if (p.kind === 'moon') return '月相：' + moonGuide(p.stage, p.moves);
}

export function projectPracticePet(s: State, a: Account, query: { kind: string | null; stage: string | null; trial: boolean; petId?: string }, accountScope: string): PracticeSheet {
  const stage = stages.find(x => x === query.stage);
  if (!query.kind || !isPetKind(query.kind) || !stage) fail('没有这种灵宠');
  if (query.trial && !isMyth(query.kind)) fail('这只灵宠没有山海试用');
  const studio = petSkillView(s, a).studio;
  const p: PracticePet = { ...practicePet(query.kind as PetKind, stage!, 1, 'calm', query.trial), ...learnedOf(s, a, query.kind!, query.petId) };
  const steps = Array.from({ length: skillMaxLevel }, (_, i) => i + 1);
  const ids = practiceOptions(p, studio).map(m => m.id);
  const byLevel = steps.map(level => practiceOptions({ ...p, skills: Object.fromEntries(ids.map(id => [id, level])) }, studio));
  return checkContract('PracticeSheet', {
    accountScope, kind: p.kind, stage: p.stage, trial: p.practiceMyth, trait: traitOf(p),
    hp: Array.from({ length: petMaxLevel }, (_, i) => petMaxHp(p.kind, p.stage, i + 1)),
    speeds: natureIds.map(nature => petSpeedLabel({ kind: p.kind, stage: p.stage, nature }).replace(/^\D+/, '').replace(/\.?0+$/, '')),
    basic: practiceSkills(p).map(x => x.id),
    options: byLevel[0].map((m, i) => {
      const art = isArt(m.id), fixed = m.id === 'pearlWall' || m.id === 'lionWing' || skillEffectId(m.id) === 'rebirth';
      const effects = steps.map(level => {
        const text = byLevel[level - 1][i].effect, note = art || studio?.edits[`${p.kind}/${m.id}`] ? '' : skillLevelNote(level, m.id, m.cd, p.kind);
        return text + (note ? `（${note}）` : '');
      });
      return {
        id: m.id, name: m.name, cd: m.cd, art, guard: guards(m.id) || undefined,
        tag: !art ? undefined : stanceScroll(m.id) ? '三势' : isScroll(m.id) ? '九卷' : '秘术', effects: fixed ? effects.slice(0, 1) : effects,
      };
    }),
  }, 'strict');
}

/** 每人最多一局，只有种子和出招。气血、胜负每次从头重算，和网页、战报用的是同一套引擎。 */
export class PracticeRooms {
  private readonly rooms = new Map<string, Room>();

  dump() { return this.rooms; }
  restore(rooms?: unknown) {
    this.rooms.clear();
    // 规则换版后，没打完的练习接不上，直接作废。
    for (const [id, room] of (rooms as Map<string, Room> | undefined) ?? []) if (room.v === battleRulesVersion) this.rooms.set(id, room);
  }

  /** 开局前先把阵容验完，配招不对时不扣次数。 */
  prepare(s: State, a: Account, intent: Extract<PracticeIntent, { type: 'petPracticeStart' }>, id: string, now: number, random: () => number): Room {
    const size = duelSizes.find(n => n === intent.size);
    if (!size || intent.mine.length !== size || intent.theirs.length !== size) fail('双方需选好相同数量的灵宠');
    if (intent.field !== 'random' && !isFieldId(intent.field)) fail('没有这个场地');
    const teams = [intent.mine, intent.theirs].map(line => line.map(x => petOf(s, a, x))) as PracticeTeams;
    const studio = petSkillView(s, a).studio;
    teams.forEach((line, i) => line.forEach((p, at) => {
      const issue = selectionIssue(p, studio);
      if (issue) fail(`${i ? '对手' : '我方'}第 ${at + 1} 位：${issue}`);
    }));
    const seed = Math.floor(random() * 4294967296) >>> 0;
    return {
      id, v: battleRulesVersion, size: size!, teams: structuredClone(practiceLineups(teams, size!, studio)), seed,
      field: intent.field === 'random' ? pickField(seed, now) : intent.field as FieldId, moves: [], seen: 0,
    };
  }

  open(playerId: string, room: Room) {
    this.rooms.delete(playerId);
    this.rooms.set(playerId, room);
    while (this.rooms.size > 400) this.rooms.delete(this.rooms.keys().next().value!);
  }

  command(playerId: string, intent: Exclude<PracticeIntent, { type: 'petPracticeStart' }>) {
    if (intent.type === 'petPracticeLeave') { this.rooms.delete(playerId); return; }
    const room = this.rooms.get(playerId);
    if (!room || room.id !== intent.practiceId) fail('409: 这一局练习已经结束');
    const st = play(room!);
    if (st.end) fail('409: 这一局练习已经结束');
    if (intent.turn !== st.steps.length) fail('409: 这一手已经过去了');
    const next: Room = { ...room!, seen: st.steps.length };
    if (intent.choice === 'finish') next.finish = true;
    else {
      const move = intent.choice === 'forfeit' ? undefined : manualMoveOf({ type: intent.choice, skill: intent.skill, to: intent.to });
      if (!move) fail('当前不能这样出招');
      next.moves = [...room!.moves, move!];
    }
    try { play(next); } catch (error) { fail(error instanceof Error ? error.message : '当前不能这样出招'); }
    this.rooms.set(playerId, next);
  }

  view(s: State, a: Account, now: number, revision: number, accountScope: string): PracticeState {
    const room = this.rooms.get(a.playerId), st = room && play(room);
    return checkContract('PracticeState', {
      accountScope, revision, serverTime: now, ...quota(s, a.playerId, now),
      room: room && st && {
        duelId: room.id, phase: st.end ? 'over' : 'fighting', size: room.size, rival: '演武对手', picked: true, rivalPicked: true, roster: [],
        ...fightView(st, 0, st.steps.length - room.seen),
        ...(st.end ? { won: st.end.winner === 0, reason: st.end.reason, coins: 0 } : {}),
      },
    }, 'strict');
  }
}
