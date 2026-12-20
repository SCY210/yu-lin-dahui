// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/gateway.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 内存假网关。命令交给原 TS 领域入口 apply 执行，网关只管会话、幂等收据、版本比较和投影裁剪。
// 不接网络、账号服务或 D1；所有数据来自 GatewaySeed。
import { battleBoard, advanceManual, type PendingBattle } from './battle';
import { battleArchive, botPresentation, presentation } from './battle-replay';
import { DuelHall, isDuelIntent, type DuelOptions } from './duel';
import { ZodError } from 'zod';
import { apply } from '../../domain/commands';
import { DomainError, type Account, type State } from '../../domain/types';
import { battleRulesVersion } from '../../domain/pet-battle-rules';
import {
  apiVersion, checkContract, commandRoutes, contractRevision, encodeContract,
  type KeeperId,
  type Bootstrap, type CommandError, type CommandIntent, type CommandLookup, type CommandReceipt, type CommandRequest,
  type DuelBoard, type ErrorCode, type FakeLoginMenu, type AuditRequest, type ClanReplayRequest, type MemberAccountRequest, type MemberAccountResult, type NeighborBag, type NeighborRequest, type ReadResult, type Session, type SignInGrant,
} from '../contracts/generated/spirit-garden';
import { ContractError } from '../contracts/runtime';
import { identityOf, projectPlayer, roleOf } from './projection';
import { freeFruitLeft, prepareHatch, projectCatalog } from './cultivation';
import { petDay, petVisit } from '../../domain/pets';
import { groupLedger, projectShop, projectWallet } from './economy';
import { projectSummon, summon } from './summon';
import { guideBook, projectNews } from './news';
import { assertJadePacket, projectPackets } from './packets';
import { ownerPayload, projectOwnerDesk, seededReward } from './owner';
import { assertPetBattleEligible } from '../../domain/pet-battle-ban';
import { settleRewardSchedule } from '../../domain/reward-schedules';
import { projectStudio } from './studio';
import { changeMember, projectMembers, setAccess } from './members';
import { projectAudits } from './audits';
import { clanReplay, projectClan } from './clan';
import { settlePetSupport } from '../../domain/pet-support';
import { projectNeighborBag, projectNeighbors } from './visit';
import { PracticeRooms, isPracticeIntent, projectPractice, projectPracticePet } from './practice';
import { GatewayError, commandError } from './errors';
import { SignInDesk, testLogins, type SignInDump, type TestLogin } from './signin';
import type { GatewaySeed } from './seed';
import { StoreDuplicate, StoreRaced, liveCommands, type GardenStore, type Pulled } from './store';

export { GatewayError, commandError };

type SessionRecord = { session: Session; accountId: string; deviceId: string; revoked?: 'replaced' | 'logout'; used?: boolean };
type Stored = { fingerprint: string; receipt: CommandReceipt };

export type GatewayOptions = {
  /** 服务端时钟。默认从 seed.now 起，每次调用前进 1 秒，保证可复现。 */
  clock?: () => number;
  /** 会话有效期，毫秒。 */
  sessionMs?: number;
  /** 约战的陪练与随机数。 */
  duel?: DuelOptions;
  /** 召唤和演武种子用的随机数，0 到 1。默认 Math.random，测试和金样给固定序列。 */
  random?: () => number;
  /** 会话编号。默认按序号，方便复现；能从外网访问时必须换成猜不到的。 */
  sessionId?: () => string;
  /** 能用密码登录的账号。默认给每个合成身份配一个；传空数组就没有密码入口。 */
  logins?: TestLogin[];
  /** 续期凭据。默认随机，金样给固定序列。 */
  resumeToken?: () => string;
  /** 存储层。不给就全在内存里；给了就每次读写前跟上库里的最新一版，写入和回执存进库（lib/gateway-live）。 */
  store?: GardenStore;
};

/** 网关的可存内容。收据不存：重发时版本已变，会得到冲突而不是再执行一次。 */
export type GatewayDump = {
  v: 1; state: State; revisions: Map<string, number>; sessions: Map<string, SessionRecord>;
  devices: Map<string, { generation: number; sessionId?: string }>; manual: Map<string, PendingBattle>; hall: unknown;
  /** 每人连续没出 SSR 以上的召唤次数。旧存档没有这一项。 */
  dry?: Map<string, number>;
  /** 以玩家为单位永久选定。旧存档没有这一项，不能从设备偏好推断。 */
  keepers?: Map<string, KeeperId>;
  /** 没打完的演武。旧存档没有这一项。 */
  practice?: unknown;
  /** 没过期的登录。旧存档没有这一项。 */
  signin?: SignInDump;
};

const sessionLimit = 60 * 60 * 1000;
/** 最多同时保留的会话和收据，只防止长期运行时无限增长。 */
const kept = 400;
const trim = (map: Map<string, unknown>) => { while (map.size > kept) map.delete(map.keys().next().value!); };
const scopeOf = (accountId: string) => `spirit-garden:${accountId}`;

export class FakeGateway {
  private state: State;
  private readonly identities;
  private readonly clock: () => number;
  private readonly sessionMs: number;
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly devices = new Map<string, { generation: number; sessionId?: string }>();
  private readonly receipts = new Map<string, Stored>();
  private readonly pending = new Set<string>();
  private readonly revisions = new Map<string, number>();
  /** 办过的开通和重设，只记办的是什么，不记密码。 */
  private readonly memberWork = new Map<string, { what: string; accountId: string }>();
  private readonly hall: DuelHall;
  private readonly practice = new PracticeRooms();
  private readonly dry = new Map<string, number>();
  private readonly keepers = new Map<string, KeeperId>();
  private readonly random: () => number;
  /** 只有测试和金样给。红包份额和抽奖平时用领域层自己的安全随机数。 */
  private readonly fixedRandom?: () => number;
  private readonly manualMoves = new Map<string, PendingBattle>();
  private queue: Promise<unknown> = Promise.resolve();
  private sessionCounter = 0;
  private readonly sessionId: () => string;
  private readonly desk: SignInDesk;
  private readonly store?: GardenStore;
  /** 内存里这一版对应的库版本。 */
  private loaded?: number;
  /** 登录、退出、写入和约战结算各加一。存盘的一方用它判断有没有新东西要存。 */
  writes = 0;
  /** 只用于测试与诊断：apply 真正执行了几次。重试命中收据时不增加。 */
  executed = 0;

  constructor(seed: GatewaySeed, options: GatewayOptions = {}) {
    this.state = structuredClone(seed.state);
    this.identities = seed.identities.map(x => ({ ...x }));
    let t = seed.now;
    this.clock = options.clock ?? (() => (t += 1000));
    this.sessionMs = options.sessionMs ?? sessionLimit;
    this.hall = new DuelHall(options.duel);
    this.random = options.random ?? Math.random;
    this.fixedRandom = options.random;
    this.sessionId = options.sessionId ?? (() => `fake-session-${++this.sessionCounter}`);
    this.desk = new SignInDesk(options.logins ?? testLogins(seed.identities), options.resumeToken ?? (() => crypto.randomUUID() + crypto.randomUUID()), id => this.logout(id), id => !!this.sessions.get(id)?.used);
    for (const p of this.state.players) this.revisions.set(p.id, 1);
    this.store = options.store;
    this.startSupport(seed.now);
  }

  /** 接的是真库。 */
  get live() { return !!this.store; }

  /** 接真库时，读写之前先跟上库里的最新一版。和写入排同一条队，免得读到一半换掉正在写的存档。 */
  sync(): Promise<void> {
    return this.enqueue(() => this.pullLatest());
  }

  private async pullLatest() {
    if (!this.store) return;
    const fresh = await this.store.pull(this.loaded);
    if (fresh) this.adopt(fresh);
  }

  private adopt(fresh: Pulled) {
    this.state = fresh.state;
    this.loaded = fresh.state.revision;
    for (const [from, to] of [[fresh.revisions, this.revisions], [fresh.keepers, this.keepers], [fresh.dry, this.dry]] as [Map<string, unknown>, Map<string, unknown>][]) {
      to.clear();
      for (const [k, v] of from) to.set(k, v);
    }
  }

  /** 原站由定时维护开启新人扶持：老阵容已经练成的排除在外，其余人从这时起算。接真库时由原站自己的维护来做。 */
  private startSupport(now?: number) {
    if (this.store) return;
    if (this.state.settings.petSupportStartedAt === undefined) settlePetSupport(this.state, now ?? this.clock());
  }

  dump(): GatewayDump {
    return structuredClone({
      v: 1 as const, state: this.state, revisions: this.revisions, sessions: this.sessions, devices: this.devices, manual: this.manualMoves, hall: this.hall.dump(), dry: this.dry, practice: this.practice.dump(), signin: this.desk.dump(),
      keepers: this.keepers,
    });
  }

  /** 接着上次存下的内容继续。 */
  restore(dump: GatewayDump) {
    const d = structuredClone(dump);
    this.state = d.state;
    for (const [from, to] of [[d.revisions, this.revisions], [d.sessions, this.sessions], [d.devices, this.devices], [d.manual, this.manualMoves], [d.dry ?? new Map(), this.dry], [d.keepers ?? new Map(), this.keepers]] as [Map<string, unknown>, Map<string, unknown>][]) {
      to.clear();
      for (const [k, v] of from) to.set(k, v);
    }
    this.hall.restore(d.hall);
    this.practice.restore(d.practice);
    this.desk.restore(d.signin);
    this.startSupport();
  }

  /** 只读副本，供测试核对；调用方改动它不会影响网关。 */
  snapshot(): State { return structuredClone(this.state); }

  bootstrap(): Bootstrap {
    return checkContract('Bootstrap', {
      apiVersion, contractRevision, minClientRevision: 1, serverTime: this.clock(), rulesVersion: battleRulesVersion,
      contentVersion: this.store ? 'live-1' : 'synthetic-1', fake: !this.store, ...(this.desk.open ? { passwordLogin: true } : {}),
    }, 'strict');
  }

  loginMenu(): FakeLoginMenu {
    return checkContract('FakeLoginMenu', {
      identities: this.identities.map(x => ({ key: x.key, label: x.label, role: roleOf(this.state, this.account(x.accountId)) })),
    }, 'strict');
  }

  /** 假登录。同一台设备再次登录（切号）时，旧会话立刻失效，代次加一。 */
  login(body: unknown, deviceId = 'device-0'): Session {
    const req = this.parse('FakeLoginRequest', body);
    this.version(req.apiVersion);
    const id = this.identities.find(x => x.key === req.identity);
    if (!id) throw new GatewayError(commandError('unauthorized', '没有这个合成身份'));
    return this.admit(id.accountId, deviceId);
  }

  /** 接真库时由外层核对过账号密码之后调用，直接给这个账号开会话。不接真库时不能用。 */
  enter(accountId: string, deviceId: string): Session {
    if (!this.store) throw new GatewayError(commandError('forbidden', '只有接真库时才能这样登录'));
    return this.admit(accountId, deviceId);
  }

  /** 账号密码登录。和假登录共用会话规则，另外发一张十四天的续期凭据。 */
  signIn(body: unknown, deviceId = 'device-0'): SignInGrant {
    const req = this.parse('PasswordLoginRequest', body);
    this.version(req.apiVersion);
    if (!req.username.trim() || !req.password || req.username.length > 254 || req.password.length > 128) {
      throw new GatewayError(commandError('invalid', '请输入账号和密码'));
    }
    const login = this.desk.check(req.username, req.password, this.clock());
    const session = this.admit(login.accountId, deviceId);
    return checkContract('SignInGrant', { session, ...this.desk.grant(login, session.sessionId, this.clock()) }, 'strict');
  }

  /** 用续期凭据换新会话。会话过期或重开游戏时用，不再问密码。 */
  resume(body: unknown, deviceId = 'device-0'): SignInGrant {
    const req = this.parse('ResumeRequest', body);
    this.version(req.apiVersion);
    const chain = this.desk.find(req.resume, this.clock());
    const old = this.sessions.get(chain.sessionId);
    if (old && !old.revoked) old.revoked = 'replaced';
    const session = this.admit(chain.accountId, deviceId, chain.sessionId);
    return checkContract('SignInGrant', { session, ...this.desk.renew(chain, req.resume, session.sessionId) }, 'strict');
  }

  /** 开一个新会话。同一台设备原来的会话立刻失效；keep 是正在续期的那一次，它的凭据留着。 */
  private admit(accountId: string, deviceId: string, keep?: string): Session {
    const account = this.account(accountId);
    const player = this.state.players.find(p => p.id === account.playerId);
    if (!player?.enabled) throw new GatewayError(commandError('forbidden', '账号已停用'));
    const device = this.devices.get(deviceId) ?? { generation: 0 };
    if (device.sessionId) {
      const old = this.sessions.get(device.sessionId);
      if (old) old.revoked = 'replaced';
      if (device.sessionId !== keep) this.desk.drop(device.sessionId);
    }
    const now = this.clock();
    const session: Session = {
      sessionId: this.sessionId(), accountScope: scopeOf(account.id), generation: device.generation + 1,
      expiresAt: now + this.sessionMs, identity: identityOf(this.state, account),
    };
    this.devices.set(deviceId, { generation: session.generation, sessionId: session.sessionId });
    this.sessions.set(session.sessionId, { session, accountId: account.id, deviceId });
    trim(this.sessions);
    trim(this.devices);
    this.writes++;
    return checkContract('Session', session, 'strict');
  }

  logout(sessionId: string) {
    const record = this.sessions.get(sessionId);
    if (!record) return;
    record.revoked = 'logout';
    this.desk.drop(sessionId);
    this.writes++;
  }

  read(sessionId: string, body: unknown): ReadResult {
    const req = this.parse('ReadRequest', body);
    this.version(req.apiVersion);
    const { account, session } = this.authorize(sessionId);
    const revision = this.revisionOf(account.playerId);
    if (req.knownRevision === revision) return checkContract('ReadResult', { status: 'unchanged', revision }, 'strict');
    const projection = projectPlayer(this.state, account, this.clock(), revision, session.accountScope, this.keepers.get(account.playerId));
    return checkContract('ReadResult', { status: 'snapshot', revision, projection }, 'strict');
  }

  /** 和其他写操作共用队列。两个设备同时确认时只有第一个选择生效。 */
  chooseKeeper(sessionId: string, body: unknown) {
    return this.enqueue(async () => {
      for (let attempt = 0; ; attempt++) {
        await this.pullLatest();
        const { account, session } = this.authorize(sessionId);
        const request = this.parse('ChooseKeeperRequest', body);
        this.version(request.apiVersion);
        const id = account.playerId;
        const chosen = this.keepers.get(id);
        if (chosen && chosen !== request.keeperId) {
          throw new GatewayError(commandError('conflict', '该账号已选定御灵师，无法更换', { currentRevision: this.revisionOf(id) }));
        }
        const revision = chosen ? this.revisionOf(id) : this.store ? this.state.revision + 1 : this.revisionOf(id) + 1;
        const result = projectPlayer(this.state, account, this.clock(), revision, session.accountScope, request.keeperId);
        if (!chosen && this.store) {
          // 一个人只能选一次：编号按人定，另一台设备抢先选了就会撞上，重读后按它的结果回答。
          try { await this.store.commit({ state: this.state, previous: this.state, key: `xunling-keeper:${id}`, keeper: [id, request.keeperId] }); } catch (error) {
            if (error instanceof StoreDuplicate || (error instanceof StoreRaced && attempt < 4)) { this.loaded = undefined; continue; }
            throw this.busy(error);
          }
          this.loaded = this.state.revision;
        }
        if (!chosen) {
          this.keepers.set(id, request.keeperId);
          this.revisions.set(id, revision);
          this.writes++;
        }
        return result;
      }
    });
  }

  /** 连着几次都被别人抢先。 */
  private busy(error: unknown) {
    return error instanceof StoreRaced ? new GatewayError(commandError('unavailable', '同时操作的人较多，请稍后再试')) : error;
  }

  catalog(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return projectCatalog(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  wallet(sessionId: string, body: unknown) {
    const { account, session } = this.authorize(sessionId);
    const request = this.parse('WalletRequest', body);
    if (request.currency !== 'pet') throw new GatewayError(commandError('invalid', '《寻灵》只有灵玉'));
    if (request.offset < 0) throw new GatewayError(commandError('invalid', '起始条数不能为负'));
    return projectWallet(this.state, account.playerId, this.revisionOf(account.playerId), session.accountScope, request);
  }

  shop(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return projectShop(this.state, account.playerId, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  summonPool(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return projectSummon(this.state, account.playerId, this.dry.get(account.playerId) ?? 0, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  board(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return battleBoard(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope, this.manualMoves.get(account.playerId));
  }

  archive(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return battleArchive(session.accountScope, account.playerId, this.state.players.find(p => p.id === account.playerId)?.pets, !this.store);
  }

  /** 来讯。只读，不算约战在场。 */
  news(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    const now = this.clock();
    this.settleRewards(now);
    return projectNews(this.state, account, now, this.revisionOf(account.playerId), session.accountScope, this.hall.engaged(account.playerId));
  }

  guide() { return guideBook(); }

  packets(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    const now = this.clock();
    this.settleRewards(now);
    return projectPackets(this.state, account, now, this.revisionOf(account.playerId), session.accountScope);
  }

  /** 宗门里的其他道友，各带几只灵宠。只读。 */
  neighbors(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return projectNeighbors(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  /** 看一位道友的背包。顺带记一条光顾，每人每天一条，只有宗主读得到；所以和写入排同一条队。双方版本都不动。 */
  neighborBag(sessionId: string, body: unknown): Promise<NeighborBag> {
    return this.enqueue(() => {
      const { account, session } = this.authorize(sessionId);
      const { playerId } = this.parse('NeighborRequest', body) as NeighborRequest, now = this.clock();
      try {
        const bag = projectNeighborBag(this.state, account, playerId, now, this.revisionOf(account.playerId), session.accountScope);
        // 接真库的只读阶段不记光顾，开放写入后再记。
        if (!this.store) {
          const last = () => this.state.players.find(p => p.id === playerId)?.pets?.visits?.at(-1), before = last();
          petVisit(this.state, account, { playerId }, now);
          if (last() !== before) this.writes++;
        }
        return bag;
      } catch (error) {
        if (error instanceof DomainError) throw new GatewayError(commandError('not_found', '没有这位道友'));
        throw error;
      }
    });
  }

  /** 宗主工具的资料。副宗主和其他人一律 forbidden，不返回任何内容。 */
  ownerDesk(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    if (roleOf(this.state, account) !== 'owner') throw new GatewayError(commandError('forbidden', '只有宗主可以打开宗主工具'));
    const now = this.clock();
    this.settleRewards(now);
    return projectOwnerDesk(this.state, account, now, this.revisionOf(account.playerId), session.accountScope);
  }

  /** 技能调校的资料。和宗主工具一样只认宗主，副宗主也是 forbidden。 */
  studio(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    if (roleOf(this.state, account) !== 'owner') throw new GatewayError(commandError('forbidden', '只有宗主可以调校技能'));
    return projectStudio(this.state, this.revisionOf(account.playerId), session.accountScope);
  }

  private ownerOnly(sessionId: string, words: string) {
    const found = this.authorize(sessionId);
    if (roleOf(this.state, found.account) !== 'owner') throw new GatewayError(commandError('forbidden', words));
    return found;
  }

  /** 道友账号的名单。只认宗主，副宗主和长老也是 forbidden。 */
  members(sessionId: string) {
    const { account, session } = this.ownerOnly(sessionId, '只有宗主可以管理道友的账号');
    return projectMembers(this.state, account, this.desk, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  /** 最近七天的操作日志。只认宗主。 */
  audits(sessionId: string, body: unknown) {
    const { account, session } = this.ownerOnly(sessionId, '只有宗主可以看操作日志');
    const request = this.parse('AuditRequest', body) as AuditRequest, now = this.clock();
    try { return projectAudits(this.state, request, now, this.revisionOf(account.playerId), session.accountScope); } catch (error) {
      if (error instanceof DomainError) throw new GatewayError(commandError('invalid', error.message));
      throw error;
    }
  }

  /** 全宗斗法、战绩和谁看过谁。只认宗主，副宗主和长老也是 forbidden。 */
  clan(sessionId: string) {
    const { account, session } = this.ownerOnly(sessionId, '只有宗主可以看全宗记录');
    return projectClan(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  /** 全宗斗法里一场的回放。 */
  clanReplay(sessionId: string, body: unknown) {
    const { session } = this.ownerOnly(sessionId, '只有宗主可以看全宗记录');
    const { id } = this.parse('ClanReplayRequest', body) as ClanReplayRequest;
    try { return clanReplay(this.state, id, session.accountScope); } catch (error) {
      if (error instanceof DomainError) throw new GatewayError(commandError('not_found', error.message));
      throw error;
    }
  }

  /** 开通账号和重设密码。正文带密码，所以不走命令：命令的正文会留在收据指纹里，参数会进审计。 */
  changeMember(sessionId: string, body: unknown): Promise<MemberAccountResult> {
    return this.enqueue(() => {
      const { account } = this.ownerOnly(sessionId, '只有宗主可以管理道友的账号');
      if (this.store) throw new GatewayError(commandError('unavailable', '开通账号和重设密码请先用网页版'));
      const request = this.parse('MemberAccountRequest', body) as MemberAccountRequest;
      this.version(request.apiVersion);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request.requestId)) throw new GatewayError(commandError('invalid', 'requestId 应为 UUID'));
      const key = `${account.id}|${request.requestId}`, what = JSON.stringify([request.action, request.playerId, request.name, request.username]);
      const done = this.memberWork.get(key);
      if (done && (done.what !== what || !this.desk.fits(done.accountId, request.password))) throw new GatewayError(commandError('request_reused', '这个请求编号已经办过另一件事，请重新填写'));
      let target = done?.accountId;
      if (target === undefined) {
        try { target = changeMember(this.state, account, this.desk, request, this.clock()).id; } catch (error) {
          throw new GatewayError(this.mapError(error, this.revisionOf(account.playerId)));
        }
        this.signOutAll(target);
        this.memberWork.set(key, { what, accountId: target });
        trim(this.memberWork);
        this.writes++;
      }
      return checkContract('MemberAccountResult', { requestId: request.requestId, replayed: !!done, playerId: this.account(target).playerId, desk: this.members(sessionId) }, 'strict');
    });
  }

  /** 这个账号在所有设备上退出，记住的登录也作废。 */
  private signOutAll(accountId: string) {
    this.desk.dropAccount(accountId);
    for (const record of this.sessions.values()) if (record.accountId === accountId && !record.revoked) record.revoked = 'logout';
  }

  /** 到点的定时赏赐和红包在有人读写时补发。正有命令在执行时不动，免得换掉它手里的存档。 */
  private settleRewards(now: number) {
    if (this.store || this.pending.size || !this.state.settings.rewardScheduleNext || this.state.settings.rewardScheduleNext > now) return;
    const before = this.fingerprints();
    for (let i = 0; i < 40; i++) {
      const next = settleRewardSchedule(this.state, now);
      if (!next) break;
      this.state = next.state;
      this.writes++;
    }
    for (const [id, text] of this.fingerprints()) if (before.get(id) !== text) this.revisions.set(id, this.revisionOf(id) + 1);
  }

  /** 约战大厅与房间。读一次就算在场一次，到期的回合、离场和结算在这里补上，所以和写入排同一条队。 */
  duel(sessionId: string): Promise<DuelBoard> {
    return this.enqueue(() => {
      const { account, session } = this.authorize(sessionId);
      if (this.store) throw new GatewayError(commandError('unavailable', '约战还没接上真实数据，请先用网页版'));
      const now = this.clock();
      this.advanceDuels(now);
      this.hall.touch(account.playerId, now);
      this.advanceDuels(now);
      return this.hall.view(this.state, account, now, this.revisionOf(account.playerId), session.accountScope);
    });
  }

  practiceHall(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return projectPractice(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  practicePet(sessionId: string, query: Parameters<typeof projectPracticePet>[2]) {
    const { account, session } = this.authorize(sessionId);
    try { return projectPracticePet(this.state, account, query, session.accountScope); } catch (error) {
      if (error instanceof DomainError) throw new GatewayError(commandError('invalid', error.message));
      throw error;
    }
  }

  practiceRoom(sessionId: string) {
    const { account, session } = this.authorize(sessionId);
    return this.practice.view(this.state, account, this.clock(), this.revisionOf(account.playerId), session.accountScope);
  }

  private advanceDuels(now: number) {
    for (const id of this.hall.tick(this.state, now)) { this.revisions.set(id, this.revisionOf(id) + 1); this.writes++; }
  }

  lookup(sessionId: string, requestId: string): CommandLookup {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) {
      throw new GatewayError(commandError('invalid', 'requestId 应为 UUID'));
    }
    const { session } = this.authorize(sessionId);
    const key = `${session.accountScope}|${requestId}`;
    if (this.pending.has(key)) return { requestId, state: 'pending' };
    const stored = this.receipts.get(key);
    return checkContract('CommandLookup', stored ? { requestId, state: 'done', receipt: stored.receipt } : { requestId, state: 'unknown' }, 'strict');
  }

  /** 接真库时查回执：回执存在库里，另一台机器办的也查得到。 */
  async lookupLive(sessionId: string, requestId: string): Promise<CommandLookup> {
    if (!this.store) return this.lookup(sessionId, requestId);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) {
      throw new GatewayError(commandError('invalid', 'requestId 应为 UUID'));
    }
    const { session } = this.authorize(sessionId);
    const key = `${session.accountScope}|${requestId}`;
    if (this.pending.has(key)) return { requestId, state: 'pending' };
    const stored = await this.store.receipt(this.storeKey(key));
    return checkContract('CommandLookup', stored ? { requestId, state: 'done', receipt: stored.receipt } : { requestId, state: 'unknown' }, 'strict');
  }

  private storeKey(key: string) { return 'xunling:' + key; }

  /** 串行执行，避免 apply 内部的 await 让两条写入交错。 */
  send(sessionId: string, body: unknown): Promise<CommandReceipt> {
    return this.enqueue(() => this.store ? this.executeLive(sessionId, body) : this.execute(sessionId, body));
  }

  /** 先跟上库里的最新一版再执行；存的时候被别人抢先，就重读再来，最多五次。 */
  private async executeLive(sessionId: string, body: unknown): Promise<CommandReceipt> {
    for (let attempt = 0; ; attempt++) {
      await this.pullLatest();
      try { return await this.execute(sessionId, body); } catch (error) {
        // 另一台机器先办完了同一个请求：再来一次就会在库里找到它的回执，按重发回答。
        if ((error instanceof StoreDuplicate || error instanceof StoreRaced) && attempt < 4) { this.loaded = undefined; continue; }
        throw this.busy(error);
      }
    }
  }

  private enqueue<T>(work: () => T | Promise<T>): Promise<T> {
    const run = this.queue.then(work);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async execute(sessionId: string, body: unknown): Promise<CommandReceipt> {
    const req = this.parse('CommandRequest', body);
    this.version(req.apiVersion);
    const { account, session } = this.authorize(sessionId);
    const key = `${session.accountScope}|${req.requestId}`;
    const fingerprint = JSON.stringify(encodeContract('CommandIntent', req.intent));
    const stored = this.store ? await this.store.receipt(this.storeKey(key)) : this.receipts.get(key);
    // 先认收据再比版本：响应丢失后带旧 expectedRevision 重发，仍拿到第一次的结果。
    if (stored) {
      if (stored.fingerprint !== fingerprint) {
        return this.reject(req, account, commandError('request_reused', '这个请求编号已经用于另一条命令'));
      }
      return checkContract('CommandReceipt', { ...stored.receipt, status: 'replayed' }, 'strict');
    }
    if (!this.store && this.hall.active) this.advanceDuels(this.clock());
    this.startSupport();
    this.settleRewards(this.clock());
    const current = this.revisionOf(account.playerId);
    if (req.expectedRevision !== current) {
      return this.reject(req, account, commandError('conflict', '数据已更新，请刷新后重新确认', { currentRevision: current }));
    }
    const route = commandRoutes[req.intent.type];
    if (route.ownerOnly && roleOf(this.state, account) !== 'owner') {
      return this.reject(req, account, commandError('forbidden', '只有宗主可以执行此操作'));
    }
    if (this.store && (!liveCommands.has(req.intent.type) || (req.intent.type === 'petBattle' && req.intent.manual === true))) {
      return this.reject(req, account, commandError('unavailable', '这一项还没接上真实数据，请先用网页版'));
    }
    const now = this.clock();
    const intent = req.intent;
    if (intent.type === 'petBreak') {
      // 不让含糊的请求按处理顺序选中一颗可能不想消耗的蛋。
      const sources = Number(intent.useHeld === true) + Number(intent.eggId !== undefined) + Number(intent.expectedPrice !== undefined);
      if (sources !== 1) return this.reject(req, account, commandError('invalid', '破境请选择一种材料或付款方式'));
    }
    if (intent.type === 'petCare') {
      const day = petDay(now);
      if (intent.expectedDay !== undefined && intent.expectedDay !== day) {
        return this.reject(req, account, commandError('conflict', '照料日期已更新，请确认今日余量', {currentRevision: current}));
      }
      if (intent.freeFruitOnly && intent.fruit) {
        const owner = this.state.players.find(p => p.id === account.playerId);
        const care = owner?.pets?.items.find(p => p.id === intent.petId)?.care;
        const left = freeFruitLeft(care?.day === day ? care.fruit ?? 0 : 0);
        if (intent.fruit > left) {
          return this.reject(req, account, commandError('conflict', '免费灵果不足，请重新确认', {currentRevision: current}));
        }
      }
    }
    let payload: unknown;
    try {
      if (intent.type === 'redPacketGrab') assertJadePacket(this.state, intent.packetId);
      payload = ownerPayload(this.state, intent, req.requestId) ?? this.payload(intent, route.requestIdField, req.requestId);
    } catch (error) {
      return this.reject(req, account, this.mapError(error, current));
    }
    const before = this.fingerprints();
    const backup = structuredClone(this.state);
    const previous = this.manualMoves.get(account.playerId);
    this.pending.add(key);
    try {
      if (intent.type === 'petHatch') prepareHatch(this.state, account, intent.petId, now);
      this.executed++;
      let events, drawn: ReturnType<typeof summon> | undefined;
      if (intent.type === 'petBattle' && previous) {
        return this.reject(req, account, commandError('conflict', '请先继续当前手动斗法', {currentRevision:current}));
      }
      if (intent.type === 'petBattle' && this.hall.seeking(intent.targetId)) {
        return this.reject(req, account, commandError('conflict', '对方正在匹配约战，稍后再来', {currentRevision:current}));
      }
      if (isPracticeIntent(intent)) {
        if (intent.type === 'petPracticeStart') {
          const room = this.practice.prepare(this.state, account, intent, req.requestId, now, this.random);
          await apply(this.state, account, route.action, {}, now);
          this.practice.open(account.playerId, room);
        } else this.practice.command(account.playerId, intent);
      } else if (isDuelIntent(intent)) {
        // 被暂停斗法资格的人也不能约战，和出征、人机一致。
        if (intent.type === 'petDuelMatch') assertPetBattleEligible(this.state, account.playerId);
        this.hall.command(this.state, account, intent, now);
        this.hall.tick(this.state, now);
      } else if (intent.type === 'petSummon') {
        drawn = summon(this.state, account, intent, this.dry.get(account.playerId) ?? 0, now, req.requestId, this.random);
      } else if (intent.type === 'memberAccess') {
        const target = await setAccess(this.state, account, intent, now);
        if (!intent.enabled) this.signOutAll(target.id);
      } else if (seededReward(this.state, account, intent, payload, now, this.fixedRandom)) {
        // 已经用固定随机数做完
      } else if (intent.type !== 'petTurn') {
        await apply(this.state, account, route.action, payload, now);
      }
      if (intent.type === 'petBattle' || intent.type === 'petTurn') {
        const battleId = intent.type === 'petTurn' ? intent.battleId : req.requestId;
        const next = advanceManual(this.state, account.playerId, now, previous, intent.type === 'petTurn' ? intent : undefined);
        if (next) this.manualMoves.set(account.playerId, next);
        else {
          this.manualMoves.delete(account.playerId);
          const log = this.state.players.find(p => p.id === account.playerId)?.pets?.battles?.find(b => b.id === battleId);
          if (!log || log.attacker.playerId !== account.playerId) throw new Error('未找到本人的结算战报');
          events = [presentation(log)];
        }
      }
      if (intent.type === 'petBotBattle') {
        const log = this.state.players.find(p => p.id === account.playerId)?.pets?.botBattles?.find(b => b.id === req.requestId);
        if (!log) throw new Error('未找到这场人机的战报');
        events = [botPresentation(log)];
      }
      const changed = [...this.fingerprints()].filter(([id,text])=>before.get(id)!==text);
      // 接真库时每人的版本就是最后一次改到他的那一版宗门编号，由库里的触发器记，网页版改的也算。
      const next = this.store ? this.state.revision + 1 : undefined;
      const revision = changed.some(([id])=>id===account.playerId) ? next ?? current + 1 : current;
      const receipt = checkContract('CommandReceipt', {
        apiVersion, requestId: req.requestId, status: 'applied', revision,
        projection: projectPlayer(this.state, account, this.clock(), revision, session.accountScope, this.keepers.get(account.playerId)),
        ...(events ? { events } : {}),
        ...(drawn ? { draws: drawn.draws } : {}),
      }, 'strict');
      if (this.store) {
        await this.store.commit({
          state: this.state, previous: backup, key: this.storeKey(key), receipt: { fingerprint, receipt: structuredClone(receipt) },
          ...(drawn ? { dry: [account.playerId, drawn.dry] as [string, number] } : {}),
        });
        this.loaded = this.state.revision;
      }
      if (drawn) this.dry.set(account.playerId, drawn.dry);
      for (const [id] of changed) this.revisions.set(id, next ?? this.revisionOf(id) + 1);
      this.receipts.set(key, { fingerprint, receipt: structuredClone(receipt) });
      trim(this.receipts);
      this.writes++;
      return receipt;
    } catch (error) {
      this.state = backup;
      if (previous) this.manualMoves.set(account.playerId, previous);
      else this.manualMoves.delete(account.playerId);
      if (error instanceof StoreRaced || error instanceof StoreDuplicate) throw error;
      return this.reject(req, account, this.mapError(error, current));
    } finally {
      this.pending.delete(key);
    }
  }

  private reject(req: CommandRequest, account: Account, error: CommandError): CommandReceipt {
    return checkContract('CommandReceipt', {
      apiVersion, requestId: req.requestId, status: 'rejected', revision: this.revisionOf(account.playerId), error,
    }, 'strict');
  }

  private payload(intent: CommandIntent, requestIdField: string | undefined, requestId: string) {
    // 照料日和免费额度仅用于网关写入前核验。领域层仍使用原来的严格入参。
    if (intent.type === 'petCare') {
      const {type, expectedDay, freeFruitOnly, ...care} = intent;
      return care;
    }
    // 领域层只接受 manual: true 或缺省，协议布尔值 false 同样表示自动。
    if (intent.type === 'petBattle' && intent.manual === false) {
      const {type,manual,...auto} = intent;
      return {...auto,requestId};
    }
    const { type: _type, ...rest } = intent;
    return requestIdField ? { ...rest, [requestIdField]: requestId } : rest;
  }

  private mapError(error: unknown, currentRevision: number): CommandError {
    if (error instanceof ZodError) return commandError('invalid', error.issues.map(i => i.message).join('；') || '参数不合法');
    if (error instanceof DomainError) {
      const m = /^(\d{3}):\s*(.*)$/.exec(error.message);
      const text = m ? m[2] : error.message;
      if (m?.[1] === '403') return commandError('forbidden', text);
      if (m?.[1] === '409') return commandError('conflict', text, { currentRevision });
      if (m?.[1] === '401') return commandError('unauthorized', text);
      if (m?.[1] === '404') return commandError('not_found', text);
      return commandError('rule', text);
    }
    return commandError('rule', error instanceof Error ? error.message : '命令执行失败');
  }

  /** 每名球员的私有档案指纹：档案本身、本人的账本行，以及宗主给的随时回血和斗法资格。只在写入后比较，不随时间推移变化。 */
  private fingerprints() {
    const out = new Map<string, string>();
    const grouped = groupLedger(this.state.treasureLedger);
    const heal = new Set(this.state.settings.petHealGrants?.map(x => x.playerId)), banned = new Set(this.state.settings.petBattleBans);
    for (const p of this.state.players) {
      const rows = grouped.get(p.id) ?? [];
      // 接真库时只看库里触发器看得到的：本人档案和本人的账本。
      out.set(p.id, JSON.stringify(this.store ? [p, rows] : [p, rows, this.manualMoves.get(p.id)?.moves.length, heal.has(p.id), banned.has(p.id)]));
    }
    return out;
  }

  private revisionOf(playerId: string) { return this.revisions.get(playerId) ?? 1; }

  private account(accountId: string): Account {
    const a = this.state.accounts.find(x => x.id === accountId);
    if (!a) throw new GatewayError(commandError('unauthorized', '账号不存在'));
    return a;
  }

  private authorize(sessionId: string) {
    const record = this.sessions.get(sessionId);
    if (!record || record.revoked) {
      throw new GatewayError(commandError('unauthorized', record?.revoked === 'replaced' ? '已切换到其他账号，请重新登录' : '请先登录'));
    }
    const now = this.clock();
    if (now >= record.session.expiresAt) throw new GatewayError(commandError('unauthorized', '会话已过期'));
    record.used = true;
    const account = this.account(record.accountId);
    this.hall.present(account.playerId, now);
    return { account, session: record.session };
  }

  private parse<K extends 'FakeLoginRequest' | 'PasswordLoginRequest' | 'ResumeRequest' | 'ReadRequest' | 'CommandRequest' | 'WalletRequest' | 'NeighborRequest' | 'AuditRequest' | 'ClanReplayRequest' | 'MemberAccountRequest' | 'ChooseKeeperRequest'>(name: K, body: unknown) {
    try {
      return checkContract(name, body, 'strict');
    } catch (error) {
      if (error instanceof ContractError) throw new GatewayError(commandError('invalid', error.message));
      throw error;
    }
  }

  private version(v: number) {
    if (v !== apiVersion) throw new GatewayError(commandError('version_unsupported', `客户端契约 v${v} 与服务端 v${apiVersion} 不兼容`));
  }
}
