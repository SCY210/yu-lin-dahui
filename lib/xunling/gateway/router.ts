// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/router.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// /api/v1 的入口表。本机回环服务（http.ts）和测试服 Worker（test-server）共用，不依赖 Node 或 Workers 的请求类型。
import { apiVersion } from '../contracts/generated/spirit-garden';
import { FakeGateway, GatewayError, commandError } from './gateway';

export const bodyLimit = 64 * 1024;
export type Ask = { authorization?: string; device?: string; body: () => Promise<unknown> };

/** 把正文解析成 JSON。空正文是 undefined，过大或不是 JSON 都拒绝。 */
export function parseBody(bytes: Uint8Array): unknown {
  if (bytes.byteLength > bodyLimit) throw new GatewayError(commandError('invalid', '请求体过大'));
  if (!bytes.byteLength) return undefined;
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new GatewayError(commandError('invalid', '请求体不是 JSON')); }
}

export const asError = (error: unknown) => error instanceof GatewayError ? error.error : commandError('unavailable', '假网关内部错误');

const deviceOf = (req: Ask) => req.device ? req.device.slice(0, 80) : 'device-0';

export async function route(g: FakeGateway, method: string, url: URL, req: Ask): Promise<unknown> {
  const path = url.pathname, bearer = req.authorization?.startsWith('Bearer ') ? req.authorization.slice(7) : '';
  if (method === 'GET' && path === '/api/v1/bootstrap') return g.bootstrap();
  // 接真库时登录、续期和退出由外层用真实账号处理；任选身份的假登录一律没有。
  if (g.live && (path.startsWith('/api/v1/fake/') || ['/api/v1/login', '/api/v1/resume', '/api/v1/logout'].includes(path))) {
    throw new GatewayError(commandError('not_found', `没有这个入口：${method} ${path}`));
  }
  // 接真库时先跟上库里的最新一版，网页版刚改的这里马上看得到。
  if (g.live) await g.sync();
  if (method === 'GET' && path === '/api/v1/fake/identities') return g.loginMenu();
  if (method === 'POST' && path === '/api/v1/fake/login') {
    return g.login(await req.body(), deviceOf(req));
  }
  if (method === 'POST' && path === '/api/v1/login') return g.signIn(await req.body(), deviceOf(req));
  if (method === 'POST' && path === '/api/v1/resume') return g.resume(await req.body(), deviceOf(req));
  if (method === 'POST' && path === '/api/v1/logout') { g.logout(bearer); return {}; }
  if (method === 'POST' && path === '/api/v1/keeper') return g.chooseKeeper(bearer, await req.body());
  if (method === 'GET' && path === '/api/v1/catalog') return g.catalog(bearer);
  if (method === 'GET' && path === '/api/v1/wallet') {
    const offset = url.searchParams.get('offset') ?? '0';
    return g.wallet(bearer, { currency:url.searchParams.get('currency'), offset:/^\d+$/.test(offset) ? Number(offset) : null });
  }
  if (method === 'GET' && path === '/api/v1/shop') return g.shop(bearer);
  if (method === 'GET' && path === '/api/v1/summon') return g.summonPool(bearer);
  if (method === 'GET' && path === '/api/v1/board') return g.board(bearer);
  if (method === 'GET' && path === '/api/v1/archive') return g.archive(bearer);
  if (method === 'GET' && path === '/api/v1/news') return g.news(bearer);
  if (method === 'GET' && path === '/api/v1/guide') return g.guide();
  if (method === 'GET' && path === '/api/v1/packets') return g.packets(bearer);
  if (method === 'GET' && path === '/api/v1/neighbors') return g.neighbors(bearer);
  if (method === 'GET' && path === '/api/v1/neighbors/bag') return g.neighborBag(bearer, { playerId: url.searchParams.get('playerId') });
  if (method === 'GET' && path === '/api/v1/owner') return g.ownerDesk(bearer);
  if (method === 'GET' && path === '/api/v1/owner/studio') return g.studio(bearer);
  if (method === 'GET' && path === '/api/v1/owner/members') return g.members(bearer);
  if (method === 'POST' && path === '/api/v1/owner/members') return g.changeMember(bearer, await req.body());
  if (method === 'GET' && path === '/api/v1/owner/audits') {
    const q = url.searchParams;
    return g.audits(bearer, { kind: q.get('kind') ?? undefined, cursor: q.get('cursor') ?? undefined });
  }
  if (method === 'GET' && path === '/api/v1/owner/clan') return g.clan(bearer);
  if (method === 'GET' && path === '/api/v1/owner/clan/replay') return g.clanReplay(bearer, { id: url.searchParams.get('id') });
  if (method === 'GET' && path === '/api/v1/duel') return g.duel(bearer);
  if (method === 'GET' && path === '/api/v1/practice') return g.practiceHall(bearer);
  if (method === 'GET' && path === '/api/v1/practice/room') return g.practiceRoom(bearer);
  if (method === 'GET' && path === '/api/v1/practice/pet') {
    const q = url.searchParams;
    return g.practicePet(bearer, { kind: q.get('kind'), stage: q.get('stage'), trial: q.get('trial') === '1', petId: q.get('petId') ?? undefined });
  }
  if (method === 'GET' && path === '/api/v1/me') {
    const known = url.searchParams.get('knownRevision');
    const v = Number(url.searchParams.get('apiVersion') ?? apiVersion);
    return g.read(bearer, known === null ? { apiVersion: v } : { apiVersion: v, knownRevision: Number(known) });
  }
  if (method === 'POST' && path === '/api/v1/commands') return g.send(bearer, await req.body());
  const lookup = /^\/api\/v1\/commands\/([^/]+)$/.exec(path);
  if (method === 'GET' && lookup) return g.lookupLive(bearer, decodeURIComponent(lookup[1]));
  throw new GatewayError(commandError('not_found', `没有这个入口：${method} ${path}`));
}
