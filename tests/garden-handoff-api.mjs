// 跨站登录票（docs/GARDEN_SITE.md）：羽林大会和灵宠园站共用一个库，一张一次性票把登录带到另一个站。
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { AsyncLocalStorage } from 'node:async_hooks';
import { sqliteD1 } from './helpers/sqlite-d1.mjs';

mkdirSync('.test-output', { recursive: true });
const database = sqliteD1();
const fixture = globalThis.__gardenHandoffTest = { env: { DB: database.db }, context: new AsyncLocalStorage() };
await build({
  stdin: { contents: `export {POST as authPost} from './app/api/auth/route';
    export {load,save} from './lib/store';export {emptyState} from './lib/domain/types';
    export {makePassword} from './lib/password';export {getAppUser,hashToken} from './lib/auth';`, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', outfile: '.test-output/garden-handoff.mjs',
  plugins: [{ name: 'isolated-garden-handoff', setup(builder) {
    builder.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'env', namespace: 'garden-handoff' }));
    builder.onResolve({ filter: /^next\/headers$/ }, () => ({ path: 'headers', namespace: 'garden-handoff' }));
    builder.onResolve({ filter: /(?:^|\/)chatgpt-auth$/ }, () => ({ path: 'chatgpt', namespace: 'garden-handoff' }));
    builder.onLoad({ filter: /.*/, namespace: 'garden-handoff' }, ({ path }) => ({ loader: 'js', contents:
      path === 'env' ? 'export const env=globalThis.__gardenHandoffTest.env;' :
      path === 'headers' ? 'export async function cookies(){const header=globalThis.__gardenHandoffTest.context.getStore()??"";const snapshot=new Map(header.split(";").filter(Boolean).map(pair=>{const i=pair.indexOf("=");return [pair.slice(0,i).trim(),pair.slice(i+1)]}));return {get:key=>snapshot.has(key)?{value:snapshot.get(key)}:undefined}}\nexport async function headers(){return new Headers()}' :
      'export const getChatGPTUser=async()=>null;' }));
  } }],
});
const api = await import(pathToFileURL(resolve('.test-output/garden-handoff.mjs')).href);
const club = 'https://club.example', garden = 'https://garden.example';
const password = 'fixture-garden-password-123';
function post(origin, body, cookie = '', from = origin) {
  return fixture.context.run(cookie, () => api.authPost(new Request(origin + '/api/auth', { method: 'POST', headers: { origin: from, 'content-type': 'application/json', cookie, 'cf-connecting-ip': '203.0.113.7' }, body: JSON.stringify(body) })));
}
const sessionOf = response => response.headers.getSetCookie().find(value => value.startsWith('yulin_session='))?.split(';')[0];
const whoIs = cookie => fixture.context.run(cookie, () => api.getAppUser());
const sessions = () => Number(database.sql.prepare('SELECT COUNT(*) AS n FROM auth_sessions').get().n);
try {
  const state = api.emptyState(), previous = structuredClone(state);
  state.settings = { ...state.settings, initialized: true, ownerAccountId: 'owner' };
  for (const id of ['owner', 'member']) {
    state.accounts.push({ id, email: '', playerId: `player-${id}`, role: id === 'owner' ? 'admin' : 'member' });
    state.players.push({ id: `player-${id}`, ownerId: id, name: id, initialRating: 1000, rating: 1000, ratedGames: 0, enabled: true, ratingReason: '' });
  }
  const extra = ['owner', 'member'].map(id => { const c = api.makePassword(password); return database.db.prepare('INSERT INTO password_credentials(id,username,salt,hash,created) VALUES(?,?,?,?,?)').bind(id, id, c.salt, c.hash, Date.now()); });
  await api.save(state, 'fixture-seed', previous, extra);

  const login = await post(club, { action: 'login', username: 'member', password });
  assert.equal(login.status, 200); const clubCookie = sessionOf(login);

  // 没配另一个站时不发票。
  assert.equal((await post(club, { action: 'handoff' }, clubCookie)).status, 404);
  fixture.env.YULIN_GARDEN_ORIGIN = garden;
  assert.equal((await post(club, { action: 'handoff' })).status, 401, 'signed-out visitors get no ticket');
  // 别的网站不能替人要票。
  assert.equal((await post(club, { action: 'handoff' }, clubCookie, 'https://evil.example')).status, 403);

  const issued = await post(club, { action: 'handoff' }, clubCookie);
  assert.equal(issued.status, 200); assert.equal(issued.headers.get('Cache-Control'), 'no-store');
  const { ticket } = await issued.json(); assert.match(ticket, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(sessionOf(issued), undefined, 'issuing a ticket does not touch the club login');

  // 灵宠园站兑换：得到自己的十四天登录，属于同一个账号。
  delete fixture.env.YULIN_GARDEN_ORIGIN; fixture.env.YULIN_APP_MODE = 'garden'; fixture.env.YULIN_CLUB_ORIGIN = club;
  const redeemed = await post(garden, { action: 'redeem', ticket });
  assert.equal(redeemed.status, 200, await redeemed.clone().text());
  const gardenCookie = sessionOf(redeemed); assert.ok(gardenCookie); assert.notEqual(gardenCookie, clubCookie);
  assert.match(redeemed.headers.getSetCookie().find(v => v.startsWith('yulin_session=')), /Max-Age=1209600; HttpOnly; SameSite=Lax; Secure/);
  assert.equal((await whoIs(gardenCookie)).userId, 'member');
  assert.equal((await whoIs(clubCookie)).userId, 'member', 'the club login is kept');

  // 一张票只能用一次。
  assert.equal((await post(garden, { action: 'redeem', ticket })).status, 401);
  // 正常的登录凭据不能当票兑换（否则偷到的 cookie 可以换出新的会话）。
  assert.equal((await post(garden, { action: 'redeem', ticket: clubCookie.split('=')[1] })).status, 401);
  assert.equal((await whoIs(clubCookie)).userId, 'member', 'a refused redeem does not consume a real session');
  // 格式不对直接拒绝。
  assert.equal((await post(garden, { action: 'redeem', ticket: 'short' })).status, 400);

  // 过期的票作废。
  const late = await post(garden, { action: 'handoff' }, gardenCookie); assert.equal(late.status, 200, 'the garden site can send people back to the club');
  const { ticket: old } = await late.json();
  database.sql.prepare('UPDATE auth_sessions SET expires=? WHERE id=?').run(Date.now() - 1, await api.hashToken(old));
  assert.equal((await post(club, { action: 'redeem', ticket: old })).status, 401);

  // 改密码（清掉这个人的全部会话）后，没兑换的票也失效。
  const pending = await post(club, { action: 'handoff' }, clubCookie);
  const { ticket: revoked } = await pending.json();
  database.sql.prepare('DELETE FROM auth_sessions WHERE user_id=?').run('member');
  assert.equal((await post(garden, { action: 'redeem', ticket: revoked })).status, 401);
  assert.equal(sessions(), 0);
  console.log('PASS garden handoff: tickets only with a configured partner site and a password session, same-origin only, one use, never from real sessions, expiry and revocation');
} finally {
  database.close(); delete globalThis.__gardenHandoffTest;
}
