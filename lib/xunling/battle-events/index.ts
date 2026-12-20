// 由灵宠仓库 tools/live-store/export.mjs 从 lib/domain/battle-events/index.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import type { BattleHit, BattleResult, BattleStep } from '../../domain/pet-battle-rules';

export type PlaybackStep = BattleStep & { seq: number };
export type BattleEvents = {
  v: 1;
  battleId: string;
  rulesVersion: number;
  steps: PlaybackStep[];
  result: Omit<BattleResult, 'steps'>;
};

// 只复制已知的公开展示字段。保留数值 0、false 和历史版本缺省值的区别。
const hitFields = ['clearStart', 'crit', 'miss', 'missReason', 'strong', 'weak',
  'seal', 'immune', 'plateGuard', 'charm'] as const;
const stepFields = ['plate', 'passive', 'heal', 'clearHeal', 'burn', 'field', 'note',
  'down', 'rise', 'stunned', 'charmed', 'foiled', 'clear'] as const;

function copyFields<T>(from: T, to: T, fields: readonly (keyof T)[]) {
  for (const key of fields) if (from[key] !== undefined) to[key] = from[key];
}

function copyHit(hit: BattleHit): BattleHit {
  if (!Number.isFinite(hit.damage) || hit.damage < 0 ||
      (hit.missReason !== undefined && (!hit.miss || (hit.missReason !== 'accuracy' && hit.missReason !== 'dodge')))) {
    throw new Error('单挑击次数据无效');
  }
  const out = { damage: hit.damage };
  copyFields<BattleHit>(hit, out, hitFields);
  return out;
}

function copyHp(hp: BattleStep['hp']): BattleStep['hp'] {
  if (hp.length !== 2 || !Number.isFinite(hp[0]) || !Number.isFinite(hp[1]) || hp[0] < 0 || hp[1] < 0) {
    throw new Error('单挑气血无效');
  }
  return [hp[0], hp[1]];
}

function copyStep(step: BattleStep, index: number): PlaybackStep {
  const { round, by, move, name } = step;
  if (!Number.isSafeInteger(round) || round < 0 || (by !== 0 && by !== 1)) {
    throw new Error('单挑步骤无效');
  }
  const out: PlaybackStep = { seq: index + 1, round, by, move, name, hp: copyHp(step.hp) };
  copyFields<BattleStep>(step, out, stepFields);
  if (step.hits) out.hits = step.hits.map(copyHit);
  return out;
}

/** 输入为已结算的单挑。一次遍历保留原始出招顺序，不调用引擎或推算伤害。 */
export function battleEvents(battleId: string, rulesVersion: number, battle: BattleResult): BattleEvents {
  if (!battleId.trim() || !Number.isSafeInteger(rulesVersion) || rulesVersion < 1) {
    throw new Error('缺少战斗编号或规则版本');
  }
  const { steps, winner, rounds, knockout } = battle;
  const hp = copyHp(battle.hp);
  const last = steps.at(-1);
  if (!last || last.round !== rounds || last.hp[0] !== hp[0] || last.hp[1] !== hp[1]) {
    throw new Error('单挑末步与结算不一致');
  }
  if ((winner !== 0 && winner !== 1) || hp[winner] === 0 || knockout !== (hp[0] === 0 || hp[1] === 0) ||
      (knockout && hp[1 - winner] !== 0)) {
    throw new Error('单挑胜负与倒地状态不一致');
  }
  return {
    v: 1, battleId, rulesVersion,
    steps: Array.from(steps, copyStep),
    result: { winner, rounds, knockout, hp },
  };
}

/** 对已解码的事件核对投递完整性。expected 来自发送前的战报，不写入 v1 载荷。 */
export function matchesPlayback(events: BattleEvents, expected: {
  battleId: string; rulesVersion: number; stepCount: number; result: BattleEvents['result'];
}): boolean {
  const { steps, result } = events;
  if (events.v !== 1 || events.battleId !== expected.battleId || events.rulesVersion !== expected.rulesVersion ||
      !steps.length || steps.length !== expected.stepCount) return false;
  for (let i = 0; i < steps.length; i++) {
    if (steps[i]?.seq !== i + 1) return false;
  }
  const last = steps[steps.length - 1];
  return result.winner === expected.result.winner && result.knockout === expected.result.knockout &&
    result.rounds === expected.result.rounds && last.round === result.rounds &&
    result.hp[0] === expected.result.hp[0] && result.hp[1] === expected.result.hp[1] &&
    last.hp[0] === result.hp[0] && last.hp[1] === result.hp[1];
}
