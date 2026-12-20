// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/duel.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 约战大厅与对战房间的内存版。规则、结算和时限全部调用 lib/domain，流程按正式站的房间：
// 匹配 → 两边到齐 → 20 秒选阵 → 每手 20 秒轮流出招 → 结算一次。
// 没有长连接：客户端定时来读就算在场，到期的事在下一次读写时补上。
import { randomUUID } from 'node:crypto';
import { closePetDuel, duelMatchBlock, duelRoster, petDuelMatch, settlePetDuel } from '../../domain/pet-duel';
import { duelsOf, liveDuel } from '../../domain/pet-duel-store';
import {
  applyDuelMove, duelBattleElement, duelSizes, duelTurnMs, duelWaitingFor, forfeitDuel, readySkills, startDuel, timeoutMove,
  type DuelFighter, type DuelMove, type DuelSize, type DuelState, type DuelStep,
} from '../../domain/pet-duel-rules';
import { battleRulesVersion, choose } from '../../domain/pet-battle-rules';
import { petBattleView } from '../../domain/pet-battle';
import { fields, pickField } from '../../domain/pet-fields';
import { realmLedger } from '../../domain/realm-rating';
import { fail, type Account, type State } from '../../domain/types';
import { checkContract, type CommandIntent, type DuelBeat, type DuelBoard, type DuelPet, type DuelRoom, type TurnOption } from '../contracts/generated/spirit-garden';

export type DuelOptions = {
  /** 合成环境才有的陪练：等这么久还没人，就让一个没在线的合成身份自动应战。不设就只等真人。 */
  sparAfterMs?: number;
  random?: () => number;
};
type Side = 0 | 1;
type Phase = 'waiting' | 'picking' | 'fighting' | 'over';
type Seeker = { playerId: string; size: DuelSize; since: number; seen: number };
type Room = {
  id: string; size: DuelSize; players: [string, string]; names: [string, string]; created: number; phase: Phase;
  /** 最近一次来读的时刻。没来过是 0。 */
  seen: [number, number]; spar?: Side; closed: [boolean, boolean]; deadline?: number; actedAt: number;
  rosters?: [DuelFighter[], DuelFighter[]]; picks: [string[] | undefined, string[] | undefined];
  duel?: DuelState; note?: string; coins: number; overAt?: number;
};
export type DuelIntent = Extract<CommandIntent, { type: `petDuel${string}` }>;
export const isDuelIntent = (x: CommandIntent): x is DuelIntent => x.type.startsWith('petDuel');

export const matchWaitMs = 3 * 60000, roomOpenMs = 5 * 60000;
/** 匹配时停止读取这么久，就当已经不等了。 */
const seekLapseMs = 15000;
/** 结束的房间留给双方看结果的时间。 */
const overKeepMs = 10 * 60000;
const sparMoveMs = 1600, beatsKept = 24;
const other = (side: Side) => (1 - side) as Side;

export class DuelHall {
  private seekers: Seeker[] = [];
  private rooms: Room[] = [];
  private readonly expired = new Set<string>();
  private readonly random: () => number;
  /** 每个人最近一次露面，陪练只从不在线的身份里挑。 */
  private readonly online = new Map<string, number>();

  constructor(private readonly options: DuelOptions = {}) { this.random = options.random ?? Math.random; }

  dump() { return { seekers: this.seekers, rooms: this.rooms, expired: this.expired, online: this.online }; }
  restore(d: unknown) {
    const { seekers, rooms, expired, online } = d as ReturnType<DuelHall['dump']>;
    this.seekers = seekers;
    this.rooms = rooms;
    this.expired.clear();
    for (const id of expired) this.expired.add(id);
    this.online.clear();
    for (const [id, at] of online) this.online.set(id, at);
  }

  present(playerId: string, now: number) { this.online.set(playerId, now); }
  /** 有人在等或有约战没了结时，每次写入前都要先把到期的事补上。 */
  get active() { return this.seekers.length > 0 || this.rooms.some(r => r.phase !== 'over'); }
  seeking(playerId: string) { return this.seekers.some(x => x.playerId === playerId); }

  /** 正在一场没打完的约战里。 */
  engaged(playerId: string) { const room = this.roomOf(playerId); return !!room && room.phase !== 'over'; }

  private roomOf(playerId: string) {
    return this.rooms.findLast(r => r.players.includes(playerId) && !r.closed[r.players.indexOf(playerId)]);
  }

  /** 本人来读：记为在场。 */
  touch(playerId: string, now: number) {
    const seeker = this.seekers.find(x => x.playerId === playerId);
    if (seeker) seeker.seen = now;
    const room = this.roomOf(playerId);
    // 已经超时的离场先由 tick 判，不能靠晚到的一次读取补回来。
    if (room) room.seen[room.players.indexOf(playerId)] = now;
  }

  /** 把到期的事补上。返回结算后资料有变化的球友。 */
  tick(s: State, now: number): string[] {
    const changed: string[] = [];
    this.match(s, now);
    for (const room of this.rooms) if (room.phase !== 'over') changed.push(...this.step(s, room, now));
    this.rooms = this.rooms.filter(r => r.overAt === undefined || now < r.overAt + overKeepMs && !r.closed.every(Boolean));
    return changed;
  }

  private match(s: State, now: number) {
    this.seekers = this.seekers.filter(x => {
      if (now < x.since + matchWaitMs && now < x.seen + seekLapseMs) return true;
      if (now >= x.since + matchWaitMs) this.expired.add(x.playerId);
      return false;
    });
    for (const size of duelSizes) for (;;) {
      const [a, b] = this.seekers.filter(x => x.size === size);
      if (!a) break;
      const spar = !b && now >= a.since + this.sparDelay(a, now) ? this.sparFor(s, a, now) : undefined;
      const to = b?.playerId ?? spar;
      if (!to) break;
      // 等的时候情况可能变了：不再合格的退出，另一位继续等。
      const stale = [a.playerId, to].filter(id => duelMatchBlock(s, s.players.find(p => p.id === id), size, now));
      if (stale.length) { this.seekers = this.seekers.filter(x => !stale.includes(x.playerId)); continue; }
      const id = randomUUID();
      petDuelMatch(s, a.playerId, to, size, id, now);
      const name = (player: string) => s.players.find(p => p.id === player)?.name ?? '';
      this.rooms.push({
        id, size, players: [a.playerId, to], names: [name(a.playerId), name(to)], created: now, phase: 'waiting',
        seen: [0, 0], closed: [false, !!spar], picks: [undefined, undefined], coins: 0, actedAt: now, ...(spar ? { spar: 1 as const } : {}),
      });
      this.seekers = this.seekers.filter(x => x.playerId !== a.playerId && x.playerId !== to);
    }
  }

  /** 还有别的真人在线时多等一会儿，别让陪练抢了他们的对手。 */
  private sparDelay(a: Seeker, now: number) {
    const after = this.options.sparAfterMs ?? Infinity;
    return [...this.online].some(([id, at]) => id !== a.playerId && now < at + 60000) ? Math.max(after, 60000) : after;
  }

  private sparFor(s: State, a: Seeker, now: number) {
    return s.players.find(p => p.id !== a.playerId && !this.seeking(p.id) && now >= (this.online.get(p.id) ?? -Infinity) + 60000 &&
      !duelMatchBlock(s, p, a.size, now))?.id;
  }

  private close(s: State, room: Room, now: number, note: string) {
    closePetDuel(s, room.id, now, note);
    Object.assign(room, { phase: 'over', deadline: undefined, overAt: now, note });
  }

  private step(s: State, room: Room, now: number): string[] {
    const live = duelsOf(s).find(d => d.id === room.id);
    if (!live || live.status !== 'accepted' || !liveDuel(live, now)) { this.close(s, room, now, '约战已经过期'); return []; }
    if (room.phase === 'waiting') {
      if ([0, 1].every(i => room.seen[i] > 0 || room.spar === i)) {
        const roster = (id: string) => duelRoster(s, s.players.find(p => p.id === id)!, now);
        room.rosters = structuredClone([roster(room.players[0]), roster(room.players[1])]);
        if (room.rosters.some(r => r.length < room.size)) { this.close(s, room, now, '有一方能出战的灵宠不够了，约战取消'); return []; }
        room.phase = 'picking';
        room.deadline = now + duelTurnMs;
      } else if (now >= room.created + roomOpenMs) { this.close(s, room, now, '约战没有开始，已关闭'); return []; }
    }
    if (room.phase === 'picking') {
      const due = now >= room.deadline!;
      for (const i of [0, 1] as const) if (due || room.spar === i) room.picks[i] ??= room.rosters![i].slice(0, room.size).map(p => p.petId);
      if (room.picks[0] && room.picks[1]) this.fight(s, room, now);
    }
    if (room.phase !== 'fighting') return [];
    const st = room.duel!;
    for (const i of [0, 1] as const) if (!st.end && room.spar !== i && now >= room.seen[i] + duelTurnMs) forfeitDuel(st, i, 'left');
    const who = duelWaitingFor(st);
    if (who !== undefined && now >= room.deadline!) { applyDuelMove(st, who, timeoutMove(st, who)); this.after(room, now); }
    else if (who !== undefined && who === room.spar && now >= room.actedAt + sparMoveMs) { applyDuelMove(st, who, this.sparMove(st, who)); this.after(room, now); }
    if (!st.end) return [];
    const log = settlePetDuel(s, room.id, st, now);
    Object.assign(room, { phase: 'over', deadline: undefined, overAt: now, coins: log?.coins ?? 0 });
    return log ? [...room.players] : [];
  }

  private after(room: Room, now: number) { room.actedAt = now; room.deadline = now + duelTurnMs; }

  private fight(s: State, room: Room, now: number) {
    const team = (i: Side) => ({ playerId: room.players[i], pets: room.picks[i]!.map(id => room.rosters![i].find(p => p.petId === id)!) });
    const seed = Math.floor(this.random() * 4294967296) >>> 0, field = pickField(seed, now, s.settings.petFields);
    room.duel = startDuel([team(0), team(1)], seed, battleRulesVersion, field === 'plain' ? undefined : { field });
    room.phase = 'fighting';
    this.after(room, now);
  }

  private sparMove(st: DuelState, i: Side): DuelMove {
    const me = st.sides[i], foe = st.sides[other(i)];
    if (st.replace === i) return { type: 'switch', to: me.pets.findIndex(p => p.hp > 0) };
    return { type: 'skill', skill: choose(me.pets[me.active], foe.pets[foe.active], this.random, st.bv).id };
  }

  command(s: State, a: Account, intent: DuelIntent, now: number) {
    const playerId = a.playerId, room = this.roomOf(playerId);
    if (intent.type === 'petDuelMatch') {
      const size = intent.size as DuelSize;
      const why = duelMatchBlock(s, s.players.find(p => p.id === playerId), size, now);
      if (why) fail(why);
      // 上一场的结果不用留着挡新的匹配。
      if (room) room.closed[room.players.indexOf(playerId)] = true;
      this.expired.delete(playerId);
      const prior = this.seekers.find(x => x.playerId === playerId);
      if (prior?.size === size) prior.seen = now;
      else this.seekers = [...this.seekers.filter(x => x !== prior), { playerId, size, since: now, seen: now }];
      return;
    }
    if (intent.type === 'petDuelLeave') {
      this.seekers = this.seekers.filter(x => x.playerId !== playerId);
      this.expired.delete(playerId);
      if (!room) return;
      if (room.phase !== 'over') fail('409: 约战还没结束，要离开请先认输');
      room.closed[room.players.indexOf(playerId)] = true;
      return;
    }
    if (!room || room.id !== intent.duelId) fail('409: 这场约战已经结束');
    const side = room.players.indexOf(playerId) as Side;
    if (intent.type === 'petDuelPick') {
      if (room.phase !== 'picking') fail('409: 现在不能选阵');
      const mine = room.rosters![side], ids = intent.pets;
      if (ids.length !== room.size || new Set(ids).size !== ids.length || !ids.every(id => mine.some(p => p.petId === id))) fail(`要选 ${room.size} 只不同的灵宠`);
      room.picks[side] = [...ids];
      return;
    }
    if (room.phase !== 'fighting' || !room.duel) fail('409: 这场约战已经结束');
    if (intent.choice !== 'forfeit' && intent.turn !== room.duel.steps.length) fail('409: 这一手已经过去了');
    // 不合规的选择可能改到一半才被引擎拒绝，所以先在副本上走。
    const st = structuredClone(room.duel);
    if (intent.choice === 'forfeit') forfeitDuel(st, side, 'forfeit');
    else {
      const move: DuelMove | undefined = intent.choice === 'skill' && intent.skill ? { type: 'skill', skill: intent.skill as never }
        : intent.choice === 'switch' && Number.isInteger(intent.to) ? { type: 'switch', to: intent.to! } : undefined;
      if (!move) fail('当前不能这样出招');
      try { applyDuelMove(st, side, move); } catch (error) { fail(error instanceof Error ? error.message : '当前不能这样出招'); }
    }
    room.duel = st;
    this.after(room, now);
  }

  view(s: State, a: Account, now: number, revision: number, accountScope: string): DuelBoard {
    const player = s.players.find(p => p.id === a.playerId), battle = petBattleView(s, a, realmLedger(s, now), now);
    const search = this.seekers.find(x => x.playerId === a.playerId), room = this.roomOf(a.playerId);
    const busy = room && room.phase !== 'over';
    return checkContract('DuelBoard', {
      accountScope, revision, serverTime: now, left: battle.sorties.left, cap: battle.sorties.cap,
      block: busy ? undefined : duelMatchBlock(s, player, 1, now),
      ready: battle.duel.roster,
      waiting: duelSizes.map(size => ({ size, count: this.seekers.filter(x => x.size === size).length })),
      search: search && { size: search.size, since: search.since, until: search.since + matchWaitMs },
      expired: this.expired.has(a.playerId) || undefined,
      room: room && roomView(room, room.players.indexOf(a.playerId) as Side, now),
    }, 'strict');
  }
}

const petView = (f: DuelFighter, hp = f.hp, id = false): DuelPet =>
  ({ name: f.name, kind: f.kind, stage: f.stage, level: f.level, hp, max: f.max, ...(id ? { id: f.petId } : {}) });

/** 从本人一侧看：0 总是自己。 */
function beatView(step: DuelStep, me: Side): DuelBeat {
  const them = other(me), flag = (x: unknown) => x ? true : undefined;
  return {
    n: step.n, by: step.by === me ? 0 : 1, kind: step.kind,
    name: step.name ?? (step.kind === 'forfeit' ? '认输' : step.kind === 'skip' ? '落空' : ''),
    move: step.move, plate: step.plate,
    hits: step.hits?.map(h => ({ damage: h.damage, crit: flag(h.crit), miss: flag(h.miss), missReason: h.missReason, strong: flag(h.strong), weak: flag(h.weak), immune: flag(h.immune) })),
    heal: ((step.heal ?? 0) + (step.clearHeal ?? 0)) || undefined, burn: step.burn || undefined, note: step.note, down: flag(step.down), rise: flag(step.rise),
    stunned: flag(step.stunned || step.foiled), foiled: flag(step.foiled), charmed: flag(step.charmed),
    active: [step.active[me], step.active[them]], hp: [step.hp[me][step.active[me]], step.hp[them][step.active[them]]],
  };
}

function choicesOf(st: DuelState, me: Side): TurnOption[] {
  if (duelWaitingFor(st) !== me) return [];
  const mine = st.sides[me], theirs = st.sides[other(me)], out: TurnOption[] = [];
  if (st.replace !== me) for (const skill of readySkills(st, me)) {
    const edge = duelBattleElement(mine.pets[mine.active], theirs.pets[theirs.active], st.bv, { id: skill.id }, st.field);
    out.push({ choice: 'skill', skill: skill.id, label: skill.name, ...(edge === 1 ? {} : { note: edge > 1 ? '克制' : '被克' }) });
  }
  mine.pets.forEach((p, to) => { if (p.hp > 0 && to !== mine.active) out.push({ choice: 'switch', to, label: (st.replace === me ? '派 ' : '换上 ') + p.name }); });
  return out;
}

/** 场上的样子，约战和演武共用。fresh 是本人还没看过的步数，一次打完时要全给。 */
export function fightView(st: DuelState, me: Side, fresh = 0) {
  const team = (i: Side) => st.sides[i].pets.map(p => petView(p.f as DuelFighter, p.hp)), field = st.field && fields[st.field];
  return {
    mine: team(me), theirs: team(other(me)), active: [st.sides[me].active, st.sides[other(me)].active],
    ...(field ? { field: field.name, fieldNote: field.note } : {}),
    myTurn: !st.end && duelWaitingFor(st) === me, turn: st.steps.length, choices: st.end ? [] : choicesOf(st, me),
    beats: st.steps.slice(-Math.max(beatsKept, fresh)).map(step => beatView(step, me)),
  };
}

function roomView(room: Room, me: Side, now: number): DuelRoom {
  const them = other(me), st = room.duel, gone = room.seen[them] + duelTurnMs;
  const fighting = room.phase === 'fighting' && st && !st.end;
  return {
    duelId: room.id, phase: room.phase, size: room.size, rival: room.names[them], spar: room.spar === them || undefined, deadline: room.deadline,
    // 正常读取每秒都有，停了几秒才提示，免得一次慢请求就闪。
    rivalGone: fighting && room.spar !== them && now >= room.seen[them] + 5000 ? gone : undefined,
    picked: !!room.picks[me], rivalPicked: !!room.picks[them],
    roster: room.phase === 'picking' ? room.rosters![me].map(f => petView(f, f.hp, true)) : [],
    ...(st ? fightView(st, me) : {
      mine: (room.picks[me] ?? []).flatMap(id => { const f = room.rosters?.[me].find(p => p.petId === id); return f ? [petView(f)] : []; }),
      theirs: [], active: [], myTurn: false, turn: 0, choices: [], beats: [],
    }),
    ...(st?.end && room.phase === 'over' ? { won: st.end.winner === me, reason: st.end.reason, coins: st.end.winner === me ? room.coins : 0 } : {}),
    note: room.note,
  };
}
