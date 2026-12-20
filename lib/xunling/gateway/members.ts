// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/members.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 道友账号：开通、重设密码。规则照羽林大会的账号入口（app/api/auth/route.ts），但《寻灵》里只有宗主能用，副宗主和长老仍在网页版办。
// 密码只在这次请求里出现：审计、收据、资料和日志都不带，存下来的是加盐摘要。
import { assertAccountManageable } from '../../domain/member-managers';
import { apply } from '../../domain/commands';
import { clubOwnerPlayerId, isClubOwner } from '../../domain/ownership';
import { fail, type Account, type Player, type State } from '../../domain/types';
import { checkContract, type MemberAccessIntent, type MemberAccountRequest, type MemberDesk } from '../contracts/generated/spirit-garden';
import { roleOf } from './projection';
import type { SignInDesk } from './signin';

const nameMost = 20, passwordLeast = 12, passwordMost = 128;
const usernameShape = /^[A-Za-z0-9\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]{2,32}$/;

export function projectMembers(s: State, a: Account, door: SignInDesk, now: number, revision: number, accountScope: string): MemberDesk {
  const players = new Map(s.players.map(p => [p.id, p]));
  const members = s.accounts.flatMap(x => {
    const p = players.get(x.playerId), username = door.nameOf(x.id);
    if (!p || p.guestEventId) return [];
    return [{ playerId: p.id, name: p.name, role: roleOf(s, x), ...(username !== undefined ? { username } : {}), enabled: p.enabled, self: x.id === a.id }];
  }).sort((x, y) => Number(y.role === 'owner') - Number(x.role === 'owner') || Number(y.enabled) - Number(x.enabled) || x.name.localeCompare(y.name, 'zh-CN'));
  return checkContract('MemberDesk', { accountScope, revision, serverTime: now, members }, 'strict');
}

/** 停用或恢复。共用规则允许副宗主这么做（网页版如此），《寻灵》里只认宗主，所以这里再核一次。返回办的是哪位道友。 */
export async function setAccess(s: State, a: Account, { playerId, enabled }: MemberAccessIntent, now: number): Promise<Account> {
  if (!isClubOwner(s, a)) fail('403: 只有宗主可以管理道友的账号');
  if (playerId === clubOwnerPlayerId(s)) fail('不能停用宗主自己的账号');
  const target = s.accounts.find(x => x.playerId === playerId) ?? fail('404: 没有这位道友');
  await apply(s, a, 'rating', { playerId, enabled, reason: enabled ? '宗主恢复账号' : '宗主停用账号' }, now);
  return target;
}

/** 先全部核对完再动手，中途失败不会留下半个账号。返回办的是哪位道友。 */
export function changeMember(s: State, a: Account, door: SignInDesk, r: MemberAccountRequest, now: number): Account {
  if (!isClubOwner(s, a)) fail('403: 只有宗主可以管理道友的账号');
  if (!door.open) fail('这里没有开放密码登录');
  const { action, password } = r;
  if (password.length < passwordLeast || password.length > passwordMost) fail(`密码要 ${passwordLeast} 到 ${passwordMost} 位`);
  const audit = (name: string, reason: string, changes: unknown) => s.audits.push({ id: crypto.randomUUID(), at: now, actor: a.id, action: name, reason, changes });
  const existing = action === 'create' ? undefined : s.accounts.find(x => x.playerId === r.playerId) ?? fail('404: 没有这位道友');
  if (action === 'create' && r.playerId !== undefined || action !== 'create' && r.name !== undefined || action === 'reset' && r.username !== undefined) fail('填的内容和要做的事对不上，请刷新后再试');
  if (existing) {
    if (existing.id === a.id) fail('自己的密码不在这里改');
    assertAccountManageable(s, a, existing.id);
  }
  if (action === 'reset') {
    const username = door.nameOf(existing!.id) ?? fail('这位道友还没有开通登录');
    door.put(existing!.id, username, password);
    audit('resetAccountPassword', '宗主重设登录密码', { accountId: existing!.id, playerId: existing!.playerId });
    return existing!;
  }
  const username = r.username?.trim() ?? '';
  if (!usernameShape.test(username)) fail('登录账号要 2 到 32 位，只能用中文、英文字母和数字');
  if (existing && door.nameOf(existing.id) !== undefined) fail('409: 这位道友已经开通过，请用重设密码');
  if (door.taken(username)) fail('409: 这个登录账号已经有人用了');
  let account = existing;
  if (!account) {
    const name = r.name?.trim() ?? '';
    if (!name || name.length > nameMost) fail(`道友名要 1 到 ${nameMost} 个字`);
    const playerId = crypto.randomUUID();
    account = { id: 'account:' + crypto.randomUUID(), email: '', role: 'member', playerId };
    const player: Player = { id: playerId, ownerId: account.id, name, initialRating: 1000, rating: 1000, ratedGames: 0, enabled: true, ratingReason: '宗主开通账号' };
    s.accounts.push(account);
    s.players.push(player);
  }
  door.put(account.id, username, password);
  audit('createLoginAccount', existing ? '补开登录账号' : '新开道友账号', { accountId: account.id, playerId: account.playerId, username: door.nameOf(account.id) });
  return account;
}
