// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/signin.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 账号密码登录与续期。口径照羽林大会的登录入口：账号由宗主、副宗主或长老开通，十四天有效，十五分钟内最多试八次。
// 只认合成账号：预置的密码是公开的测试值，真实账号、密码摘要和正式站会话都不经过这里。
// 宗主在《寻灵》里开通或重设的密码只存加盐摘要，存盘里也没有原文。
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { SeedIdentity } from './seed';
import { commandError, GatewayError } from './errors';

export type TestLogin = { username: string; password: string; accountId: string };
type Secret = { username: string; accountId: string; salt: string; hash: string };
type Chain = { accountId: string; username: string; until: number; current: string; sessionId: string; last?: string };
type Tries = { count: number; since: number };
export type SignInDump = { chains: Map<string, Chain>; tries: Map<string, Tries>; secrets?: Map<string, Secret> };

export const resumeMs = 14 * 86400000;
const tryLimit = 8, tryMs = 15 * 60000;

/** 合成账号的登录名就是身份键，例如 owner。密码统一是这个公开的测试值。 */
export const testPassword = 'xunling-test-2026';
export const testLogins = (identities: SeedIdentity[]): TestLogin[] =>
  identities.map(x => ({ username: x.key, password: testPassword, accountId: x.accountId }));

const key = (username: string) => username.normalize('NFKC').trim().toLowerCase();
const digest = (password: string, salt: string) => scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
const denied = () => new GatewayError(commandError('unauthorized', '账号或密码不正确'));
const expired = () => new GatewayError(commandError('unauthorized', '登录已过期，请重新输入密码'));

/** 续期凭据按一次登录串成一条链：每次续期换新，旧的再被拿来用就整条作废。 */
export class SignInDesk {
  private readonly logins: Map<string, TestLogin>;
  /** 宗主开通或重设过的，盖过预置的那份。键是账号编号。 */
  private readonly secrets = new Map<string, Secret>();
  private readonly chains = new Map<string, Chain>();
  private readonly tries = new Map<string, Tries>();

  constructor(logins: TestLogin[], private readonly token: () => string, private readonly revoke: (sessionId: string) => void,
    private readonly used: (sessionId: string) => boolean) {
    this.logins = new Map(logins.map(x => [key(x.username), x]));
  }

  get open() { return this.logins.size > 0; }

  /** 这个账号的登录名。没开通返回 undefined。 */
  nameOf(accountId: string) {
    const set = this.secrets.get(accountId);
    if (set) return set.username;
    for (const x of this.logins.values()) if (x.accountId === accountId) return x.username;
    return undefined;
  }

  private owner(id: string): Secret | TestLogin | undefined {
    for (const x of this.secrets.values()) if (key(x.username) === id) return x;
    return this.logins.get(id);
  }

  taken(username: string) { return !!this.owner(key(username)); }

  private matches(login: Secret | TestLogin, password: string) {
    const set = this.secrets.get(login.accountId);
    return set ? timingSafeEqual(digest(password, set.salt), Buffer.from(set.hash, 'hex')) : 'password' in login && login.password === password;
  }

  /** 这个账号现在用的是不是这个密码。只用来认出同一次请求的重发。 */
  fits(accountId: string, password: string) {
    const name = this.nameOf(accountId), login = name === undefined ? undefined : this.owner(key(name));
    return !!login && this.matches(login, password);
  }

  /** 开通或重设。原来记住的登录全部作废，锁住的次数也清掉。 */
  put(accountId: string, username: string, password: string) {
    const salt = randomBytes(32).toString('hex');
    this.secrets.set(accountId, { accountId, username, salt, hash: digest(password, salt).toString('hex') });
    this.tries.delete(key(username));
    this.dropAccount(accountId);
  }

  dropAccount(accountId: string) {
    for (const [id, c] of this.chains) if (c.accountId === accountId) this.chains.delete(id);
  }

  check(username: string, password: string, now: number): { username: string; accountId: string } {
    const id = key(username), old = this.tries.get(id);
    const tries = old && now < old.since + tryMs ? old : { count: 0, since: now };
    if (tries.count >= tryLimit) {
      throw new GatewayError(commandError('rate_limited', `尝试次数较多，请 ${Math.ceil((tries.since + tryMs - now) / 60000)} 分钟后再试`, { retryAfterMs: tries.since + tryMs - now }));
    }
    this.tries.set(id, { count: tries.count + 1, since: tries.since });
    while (this.tries.size > 400) this.tries.delete(this.tries.keys().next().value!);
    const login = this.owner(id);
    if (!login || !this.matches(login, password)) throw denied();
    this.tries.delete(id);
    return { username: login.username, accountId: login.accountId };
  }

  grant(login: { accountId: string; username: string }, sessionId: string, now: number) {
    for (const [id, c] of this.chains) if (c.until <= now) this.chains.delete(id);
    const chain: Chain = { accountId: login.accountId, username: login.username, until: now + resumeMs, current: this.token(), sessionId };
    this.chains.set(this.token(), chain);
    while (this.chains.size > 400) this.chains.delete(this.chains.keys().next().value!);
    return { username: chain.username, resume: chain.current, resumeUntil: chain.until };
  }

  /**
   * 找到凭据所在的链。换新的响应可能丢在路上，所以新会话还没用过时，刚换下的旧凭据可以再换一次。
   * 新会话已经用过，旧凭据还冒出来，说明有两个人拿着同一条链，整条作废。
   */
  find(resume: string, now: number): Chain {
    for (const [id, c] of this.chains) {
      const old = c.last === resume;
      if (c.current !== resume && !old) continue;
      if (now >= c.until || old && this.used(c.sessionId)) { this.chains.delete(id); this.revoke(c.sessionId); throw expired(); }
      return c;
    }
    throw expired();
  }

  renew(chain: Chain, resume: string, sessionId: string) {
    chain.last = resume;
    chain.current = this.token();
    chain.sessionId = sessionId;
    return { username: chain.username, resume: chain.current, resumeUntil: chain.until };
  }

  /** 退出或同一台设备换了账号：这次登录的续期凭据一起作废。 */
  drop(sessionId: string) {
    for (const [id, c] of this.chains) if (c.sessionId === sessionId) this.chains.delete(id);
  }

  dump(): SignInDump { return { chains: this.chains, tries: this.tries, secrets: this.secrets }; }
  restore(d?: SignInDump) {
    this.chains.clear();
    this.tries.clear();
    this.secrets.clear();
    for (const [k, v] of d?.secrets ?? []) this.secrets.set(k, v);
    for (const [k, v] of d?.chains ?? []) this.chains.set(k, v);
    for (const [k, v] of d?.tries ?? []) this.tries.set(k, v);
  }
}
