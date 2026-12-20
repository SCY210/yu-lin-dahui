// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/battle-replay.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import { createHash } from 'node:crypto';
import { battleEvents, matchesPlayback } from '../battle-events';
import { fight, battleRulesVersion, replayableFrom, type BattleResult, type BattleStep } from '../../domain/pet-battle-rules';
import { manualFight } from '../../domain/pet-manual-battle';
import { teamFight, teamPlayed } from '../../domain/pet-team-battle';
import type { PetBattleLog } from '../../domain/pet-catalog';
import type { PetBotLog } from '../../domain/pet-bots';
import type { DuelStep } from '../../domain/pet-duel-rules';
import type { PetDuelLog } from '../../domain/pet-duel-store';
import type { Player } from '../../domain/types';
import { checkContract, type BattleCast, type PresentationEvent } from '../contracts/generated/spirit-garden';
import { demoRows, type DemoRow } from './battle-demos';

type Reference = { stepCount: number; stepsSha256: string; winner: number; hp?: number[]; rounds?: number; reason?: string };
type BattleReport = Extract<PresentationEvent,{kind:'battle'}>;
type Lineup = readonly {kind:string;stage:string}[];
type Row = DemoRow;
const equal = (a: unknown,b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function verifySteps(steps: unknown[], reference?: Reference) {
  if (reference && (reference.stepCount !== steps.length ||
      createHash('sha256').update(JSON.stringify(steps)).digest('hex') !== reference.stepsSha256))
    throw new Error('旧战报步骤与原摘要不一致');
}

const sum = (hp: number[]) => hp.reduce((n,x)=>n+x,0);

/** 多只对多只的步骤压成 B01 的两个气血槽，表示各队剩余总气血。保留真实击次，换宠序号另随表现事件发送。
 * me 是看战报的一方，总是放在 0 的位置。 */
function flatten(steps: DuelStep[], teams: [Lineup,Lineup], casts: BattleCast[], me: 0|1 = 0): BattleStep[] {
  const seat = (side: 0|1) => (side === me ? 0 : 1) as 0|1, active = [0,0];
  return steps.map((s,i): BattleStep => {
    for (const side of [0,1] as const) {
      if (active[side] === s.active[side]) continue;
      active[side] = s.active[side];
      const {kind,stage} = teams[side][s.active[side]];
      casts.push({ seq:i+1,side:seat(side),kind,stage });
    }
    const { hp, kind, n, by, move, name, pet, to, shift, clear, active: _, ...effects } = s;
    const label = kind === 'replace' || kind === 'switch' ? '换宠' : kind === 'forfeit' ? '认输' : name ?? kind;
    return { ...effects, ...(clear === undefined ? {} : { clear:seat(clear) }), round:n, by:seat(by), move:move ?? kind as BattleStep['move'], name:label,
      ...(kind === 'passive' ? { passive:true } : {}), hp:[sum(hp[me]),sum(hp[1-me])] };
  });
}

function replay(log: PetBattleLog, casts: BattleCast[], ref?: Reference): BattleResult {
  const { team, seed, v, field } = log;
  if (v < replayableFrom || v > battleRulesVersion) throw new Error('不支持的战报版本');
  if (!team) {
    const result = fight(log.attacker,log.defender,seed,v,field ? { field } : undefined);
    verifySteps(result.steps,ref);
    if (ref && (!equal(ref.hp,result.hp) || ref.rounds !== result.rounds)) throw new Error('旧战报终态不符');
    return result;
  }
  const st = team.moves ? manualFight(team.attackers,team.defenders,seed,v,team.moves,true,undefined,field)
    : teamFight(team.attackers,team.defenders,seed,v,field);
  verifySteps(st.steps,ref);
  const ends = st.sides.map(side=>side.pets.map(p=>p.hp));
  if (!st.end || !equal(team.ends,ends) || !equal(team.played,[teamPlayed(st,0),teamPlayed(st,1)]) ||
      (ref && ref.reason !== st.end.reason)) throw new Error('团战终态不符');

  const steps = flatten(st.steps,[team.attackers,team.defenders],casts);
  return { winner:st.end.winner, knockout:st.end.reason==='knockout', rounds:steps.at(-1)!.round,
    steps, hp:[sum(ends[0]),sum(ends[1])] };
}

export function presentation(log: PetBattleLog, reference?: Reference): PresentationEvent {
  const casts = [log.attacker,log.defender].map(({kind,stage},side)=>({seq:0,side,kind,stage}));
  const r = replay(log,casts,reference);
  const expected = { battleId:log.id,rulesVersion:log.v,stepCount:reference?.stepCount ?? r.steps.length,
    result:{winner:log.winner,knockout:log.knockout,rounds:r.rounds,hp:[...r.hp] as [number,number]} };
  const battle = battleEvents(log.id,log.v,r);
  if (!matchesPlayback(battle,expected) || (reference && reference.winner !== log.winner))
    throw new Error('战报与结算摘要不符');
  return {kind:'battle',battle,expected,casts,...(log.team ? {teamHealth:true} : {})};
}

/** 人机战报：本人总是攻方。 */
export const botPresentation = (log: PetBotLog): PresentationEvent =>
  ({ ...presentation(log) as BattleReport, mode:'bot', rival:log.defender.name, prize:log.coins-(log.fine ?? 0) });

/** 约战战报：房间里已经结算，步骤原样存着，按看的人这一侧排。 */
export function duelPresentation(log: PetDuelLog, playerId: string): PresentationEvent {
  const me = log.players.indexOf(playerId) as 0|1, them = (1-me) as 0|1;
  if (log.players[me] !== playerId) throw new Error('不是本人的约战');
  const casts = ([me,them] as const).map((side,seat): BattleCast => ({seq:0,side:seat,kind:log.pets[side][0].kind,stage:log.pets[side][0].stage}));
  const steps = flatten(log.steps,log.pets,casts,me);
  const hp: [number,number] = [sum(log.pets[me].map(p=>p.end)),sum(log.pets[them].map(p=>p.end))];
  const result = { winner:(log.winner === me ? 0 : 1) as 0|1, knockout:log.reason === 'knockout', rounds:steps.at(-1)!.round, hp };
  const battle = battleEvents(log.id,battleRulesVersion,{...result,steps});
  return {kind:'battle',battle,expected:{battleId:log.id,rulesVersion:battleRulesVersion,stepCount:steps.length,result},casts,
    ...(log.size > 1 ? {teamHealth:true} : {}),mode:'duel',rival:log.names[them],prize:log.winner === me ? log.coins : 0};
}

// R01 共 23 条，含一条故意改坏的反例。额外固定一个 v3 种子，不修改原夹具。
const rows: Row[] = demoRows;
const extra: PetBattleLog | undefined = rows[0] && { ...rows[0].log, id:'r05-single-v3', v:3, seed:1003, winner:0, knockout:true };
let examples: {records:PresentationEvent[]; rejected:string[]} | undefined;
/** demos：拼上合成演示战报。接真库时不拼。 */
export function battleArchive(accountScope:string, playerId:string, pets?:Player['pets'], demos = true) {
  if (!examples) {
    const records:PresentationEvent[] = [], rejected:string[] = [];
    for (const row of rows) {
      try {
        if (row.id !== row.log.id || row.rulesVersion !== row.log.v) throw new Error('索引不符');
        records.push(presentation(row.log,row.expect));
      } catch { rejected.push(row.id); }
    }
    if (extra) records.push(presentation(extra));
    examples = {records,rejected};
  }
  // 自己刚打的排在最前，演示战报跟在后面。
  const records:PresentationEvent[] = [], rejected = demos ? [...examples.rejected] : [];
  // 合成演示战报共用。运行时新产生的战报只从当前玩家自己的列表读取。
  const own = [
    ...(pets?.battles ?? []).map(log=>({log,show:()=>presentation(log)})),
    ...(pets?.botBattles ?? []).map(log=>({log,show:()=>botPresentation(log)})),
    ...(pets?.duels ?? []).map(log=>({log,show:()=>duelPresentation(log,playerId)})),
  ].sort((a,b)=>b.log.at-a.log.at);
  for (const {log,show} of own) {
    try { records.push(show()); } catch { rejected.push(log.id); }
  }
  return checkContract('BattleArchive',{accountScope,records:[...records,...(demos ? examples.records : [])],rejected},'strict');
}
