// 《寻灵》的入口：/api/xunling/v1/*。读写的就是羽林大会这一个库，和网页版是同一份灵宠和灵兽币。
//
// 默认关闭。只有所有者在 Cloudflare 里设了名单，名单上的人才进得来（名单不进仓库）：
//   XUNLING_USERS    能登录、能看的账号（登录名，逗号或空格隔开）
//   XUNLING_WRITERS  其中还能操作的账号；不在这里的只能看
//   XUNLING_ORIGINS  游戏页面所在的网址（跨站时才需要），逗号隔开
//
// 登录用羽林大会原来的账号和密码，试登次数和网页版共用。登录凭据只存摘要，跟当时的密码绑定：
// 重设或修改密码后，《寻灵》里的登录自动失效；网页版退出不影响《寻灵》，反过来也一样。
import { apiVersion, checkContract, type Session } from './contracts/generated/spirit-garden';
import { ContractError } from './contracts/runtime';
import { FakeGateway, GatewayError, commandError } from './gateway/gateway';
import { asError, bodyLimit, parseBody, route } from './gateway/router';
import { d1Store } from './live/d1-store';
import { hashToken } from '../auth';
import { checkPassword, normalizeUsername, sessionToken } from '../password';
import { RateLimitError, cleanExpiredRateLimits, consumeRateLimit, loginRateKey, rateLimitId, trustedClientIP } from '../rate-limit';
import { raw } from '../store';
import { findLoginCredential } from '../username-lookup';

type XunlingEnv = { XUNLING_USERS?: string; XUNLING_WRITERS?: string; XUNLING_ORIGINS?: string };

const prefix = '/api/xunling/v1/';
const sessionMs = 12 * 3600_000, resumeMs = 14 * 86400_000;
/** 会话里记的密码指纹：密码摘要的前 32 位。密码一变就对不上。 */
const fingerprint = (hash: string) => hash.slice(0, 32);
const list = (value?: string) => new Set((value ?? '').split(/[\s,，]+/).map(x => x.trim()).filter(Boolean).map(normalizeUsername));
/** 会写入的入口。名单上只能看的人用不了。 */
const writes = new Set(['/api/v1/commands', '/api/v1/keeper', '/api/v1/owner/members']);

let shared: Promise<FakeGateway> | undefined;
/** 这个 Worker 实例里的网关。每次请求前都会先跟上库里的最新一版，所以多个实例之间不用互相通知。 */
function gateway() {
  shared ??= (async () => {
    const store = d1Store(), first = (await store.pull(undefined))!;
    return new FakeGateway({ state: first.state, identities: [], now: Date.now() }, {
      store, clock: Date.now, logins: [], sessionId: () => crypto.randomUUID(), sessionMs: 30 * 86400_000,
    });
  })().catch(error => { shared = undefined; throw error; });
  return shared;
}
/** 外面的登录凭据 → 这个实例里网关的会话。实例重启后重新开一个即可。 */
const inner = new Map<string, string>();
function enter(g: FakeGateway, accountId: string): Session {
  const session = g.enter(accountId, 'xunling:' + accountId);
  inner.set(accountId, session.sessionId);
  return session;
}

function cors(request: Request, env: XunlingEnv, headers: Headers) {
  const origin = request.headers.get('origin');
  if (!origin || !new Set((env.XUNLING_ORIGINS ?? '').split(/[\s,]+/).filter(Boolean)).has(origin)) return;
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers', 'authorization, content-type, x-device-id');
  headers.set('Access-Control-Allow-Methods', 'GET, POST');
  headers.set('Access-Control-Max-Age', '600');
  headers.append('Vary', 'Origin');
}
const fail = (code: Parameters<typeof commandError>[0], message: string) => new GatewayError(commandError(code, message));
function parse<K extends 'PasswordLoginRequest' | 'ResumeRequest'>(name: K, body: unknown) {
  try { return checkContract(name, body, 'strict'); } catch (error) {
    if (error instanceof ContractError) throw fail('invalid', error.message);
    throw error;
  }
}

export async function xunlingApi(request: Request, env: XunlingEnv): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(prefix)) return undefined;
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  cors(request, env, headers);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  try {
    const body = await answer(request, url, env);
    return new Response(JSON.stringify(body), { headers });
  } catch (error) {
    const e = error instanceof RateLimitError ? commandError('rate_limited', error.message)
      : error instanceof GatewayError ? asError(error) : commandError('unavailable', '服务器出错了，请稍后再试');
    if (!(error instanceof GatewayError) && !(error instanceof RateLimitError)) console.warn('xunling', error instanceof Error ? error.name : 'unknown');
    return new Response(JSON.stringify(e), { status: e.httpStatus, headers });
  }
}

async function answer(request: Request, url: URL, env: XunlingEnv): Promise<unknown> {
  const path = '/api/v1/' + url.pathname.slice(prefix.length), users = list(env.XUNLING_USERS);
  if (!['GET', 'POST'].includes(request.method)) throw fail('not_found', '没有这个入口');
  if (Number(request.headers.get('content-length') ?? 0) > bodyLimit) throw fail('invalid', '请求体过大');
  const read = async () => parseBody(new Uint8Array(await request.arrayBuffer()));
  if (!users.size) throw fail('unavailable', '《寻灵》还没开放');
  const g = await gateway();
  if (request.method === 'GET' && path === '/api/v1/bootstrap') return { ...g.bootstrap(), passwordLogin: true };
  if (request.method === 'POST' && path === '/api/v1/login') return login(request, g, parse('PasswordLoginRequest', await read()), users);
  if (request.method === 'POST' && path === '/api/v1/resume') return resume(g, parse('ResumeRequest', await read()), users);

  const bearer = request.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!bearer) throw fail('unauthorized', '请先登录');
  const id = await hashToken(bearer);
  if (request.method === 'POST' && path === '/api/v1/logout') {
    await raw().prepare("DELETE FROM xunling_sessions WHERE chain=(SELECT chain FROM xunling_sessions WHERE id=? AND kind='session')").bind(id).run();
    return {};
  }
  const who = await raw().prepare(`SELECT s.account_id AS accountId, c.username FROM xunling_sessions s
    JOIN password_credentials c ON c.id=s.account_id JOIN accounts a ON a.id=s.account_id JOIN players p ON p.id=a.player_id
    WHERE s.id=? AND s.kind='session' AND s.expires>? AND s.credential=substr(c.hash,1,32) AND json_extract(p.payload,'$.enabled')=1`)
    .bind(id, Date.now()).first<{ accountId: string; username: string }>();
  if (!who) throw fail('unauthorized', '登录已过期，请重新登录');
  const name = normalizeUsername(who.username);
  if (!users.has(name)) throw fail('forbidden', '你的账号还没开通《寻灵》');
  if (request.method === 'POST' && writes.has(path)) {
    if (!list(env.XUNLING_WRITERS).has(name)) throw fail('forbidden', '现在只能看，还不能操作');
    // 和网页版共用每人的操作次数。
    await consumeRateLimit('club-actor:' + who.accountId, 120, 5 * 60000, { message: '操作较频繁，请稍后再试' });
  }
  const ask = (sid: string) => route(g, request.method, new URL(path + url.search, url.origin), { authorization: 'Bearer ' + sid, body: read });
  const sid = inner.get(who.accountId) ?? enter(g, who.accountId).sessionId;
  try { return await ask(sid); } catch (error) {
    // 这个实例里的会话过期或被换掉了：重新开一个再试一次。
    if (error instanceof GatewayError && error.error.code === 'unauthorized') return ask(enter(g, who.accountId).sessionId);
    throw error;
  }
}

/** 照网页版的登录：同样的试登限制、同样的密码校验，失败时不透露账号是否存在。 */
async function login(request: Request, g: FakeGateway, req: { apiVersion: number; username: string; password: string }, users: Set<string>) {
  if (req.apiVersion !== apiVersion) throw fail('version_unsupported', `客户端契约 v${req.apiVersion} 与服务端 v${apiVersion} 不兼容`);
  if (!req.username.trim() || !req.password || req.username.length > 254 || req.password.length > 128) throw fail('invalid', '请输入账号和密码');
  const ip = trustedClientIP(request);
  await cleanExpiredRateLimits();
  await consumeRateLimit('auth-ip:' + ip, 120, 15 * 60000, { message: '登录请求较多，请稍后再试' });
  const rateKey = loginRateKey(normalizeUsername(req.username), ip), pairId = await rateLimitId(rateKey);
  await consumeRateLimit(rateKey, 8, 15 * 60000, { message: '当前网络尝试次数较多，请15分钟后重试' });
  const c = await findLoginCredential(req.username);
  const valid = checkPassword(req.password, c?.salt ?? 'dummy-salt-for-timing-v1', c?.hash ?? '00'.repeat(64));
  if (!c || !valid) throw fail('unauthorized', '账号或密码不正确');
  if (!users.has(normalizeUsername(c.username))) throw fail('forbidden', '你的账号还没开通《寻灵》');
  await g.sync();
  const session = enter(g, c.id), now = Date.now(), chain = crypto.randomUUID();
  const token = sessionToken(), resumeToken = sessionToken(), resumeUntil = now + resumeMs;
  // 同一时刻有人重设了密码，就不能按旧密码发登录凭据。
  const put = (key: string, kind: string, expires: number) => raw().prepare(`INSERT INTO xunling_sessions(id,account_id,kind,credential,chain,expires,created)
    SELECT ?,?,?,?,?,?,? FROM password_credentials WHERE id=? AND salt=? AND hash=?`).bind(key, c.id, kind, fingerprint(c.hash), chain, expires, now, c.id, c.salt, c.hash);
  const saved = await raw().batch([
    put(await hashToken(token), 'session', now + sessionMs), put(await hashToken(resumeToken), 'resume', resumeUntil),
    raw().prepare('DELETE FROM auth_rate_limits WHERE id=?').bind(pairId),
    raw().prepare('DELETE FROM xunling_sessions WHERE expires<=?').bind(now),
  ]);
  if (!saved[0].meta.changes || !saved[1].meta.changes) throw fail('unauthorized', '账号或密码已更新，请重新登录');
  return checkContract('SignInGrant', { session: { ...session, sessionId: token, expiresAt: now + sessionMs }, username: c.username, resume: resumeToken, resumeUntil }, 'strict');
}

/** 用续期凭据换新的会话和续期凭据，不再问密码。旧的续期凭据用过就作废；到期时间仍从输入密码那次算起。 */
async function resume(g: FakeGateway, req: { apiVersion: number; resume: string }, users: Set<string>) {
  if (req.apiVersion !== apiVersion) throw fail('version_unsupported', `客户端契约 v${req.apiVersion} 与服务端 v${apiVersion} 不兼容`);
  if (!/^[A-Za-z0-9_-]{43}$/.test(req.resume)) throw fail('unauthorized', '请重新输入密码');
  const old = await hashToken(req.resume), now = Date.now();
  const row = await raw().prepare(`SELECT s.account_id AS accountId, s.chain, s.expires, c.username, c.hash FROM xunling_sessions s
    JOIN password_credentials c ON c.id=s.account_id WHERE s.id=? AND s.kind='resume' AND s.expires>? AND s.credential=substr(c.hash,1,32)`)
    .bind(old, now).first<{ accountId: string; chain: string; expires: number; username: string; hash: string }>();
  if (!row) throw fail('unauthorized', '请重新输入密码');
  if (!users.has(normalizeUsername(row.username))) throw fail('forbidden', '你的账号还没开通《寻灵》');
  // 两台设备拿同一张续期凭据同时来换，只有先到的换得到。
  const taken = await raw().prepare("DELETE FROM xunling_sessions WHERE id=? AND kind='resume'").bind(old).run();
  if (!taken.meta.changes) throw fail('unauthorized', '请重新输入密码');
  await g.sync();
  const session = enter(g, row.accountId), token = sessionToken(), resumeToken = sessionToken();
  const put = (key: string, kind: string, expires: number) => raw().prepare('INSERT INTO xunling_sessions(id,account_id,kind,credential,chain,expires,created) VALUES(?,?,?,?,?,?,?)')
    .bind(key, row.accountId, kind, fingerprint(row.hash), row.chain, expires, now);
  await raw().batch([
    raw().prepare("DELETE FROM xunling_sessions WHERE chain=? AND kind='session'").bind(row.chain),
    put(await hashToken(token), 'session', Math.min(now + sessionMs, row.expires)), put(await hashToken(resumeToken), 'resume', row.expires),
  ]);
  return checkContract('SignInGrant', { session: { ...session, sessionId: token, expiresAt: Math.min(now + sessionMs, row.expires) }, username: row.username, resume: resumeToken, resumeUntil: row.expires }, 'strict');
}
