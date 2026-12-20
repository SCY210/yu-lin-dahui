// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/audits.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 操作日志：把领域层的审计记录写成人看得懂的一句话。口径照网页版 lib/audit-log.ts：最近七天，新的在前，每页五十条。
// 原始改动不下发，里面有账号编号。羽林大会的活动、比赛、羽币和宝物记录不归《寻灵》管，不列。
import { petInfo, type PetRecord } from '../../domain/pets';
import { fail, type Audit, type State } from '../../domain/types';
import { checkContract, type AuditEntry, type AuditPage, type AuditRequest } from '../contracts/generated/spirit-garden';

export const auditMs = 7 * 86400000, auditPage = 50;
const jade = '灵玉';
export const wording = (text: string) => text.replaceAll('灵兽币', jade).replaceAll('羽币', jade).replaceAll('球友', '道友');

const account: Record<string, string> = {
  createLoginAccount: '开通账号', resetAccountPassword: '重设密码', rating: '停用与恢复', changeOwnPassword: '改自己的密码', changeUsername: '改登录账号',
  enableAccountLogin: '开通密码登录', role: '身份调整', simulationAccess: '长老设置',
};
const sect: Record<string, string> = {
  petGift: '送灵蛋', petGiftRevoke: '收回灵蛋', petOwnerBoost: '提升灵宠', petBattleBan: '斗法资格', petHealGrant: '随时回血', petReviveAll: '全员回血', petRevivePlayer: '回满气血',
  petBattleReset: '重置次数', petPotionPrice: '道具价格', petBattleLimits: '出征规则', petBattleRewards: '斗法奖罚', petBotRewards: '人机奖罚', petFields: '斗法场地', petSkillDesign: '技能调校',
  treasureGrant: '灵玉增减', treasureGiftPack: '赏赐', treasureLottery: '抽奖', treasureRedPacket: '发红包',
  rewardScheduleCreate: '定时发放', rewardScheduleControl: '定时发放', rewardScheduleSkip: '定时发放', rewardScheduleSent: '定时发放', rewardScheduleFailure: '定时发放',
};
const member: Record<string, string> = {
  treasureRedPacketGrab: '抢红包', petBattle: '斗法', petBotBattle: '人机挑战', petPracticeStart: '演武', petDuelMatch: '约战', petDuelInvite: '约战', petDuelAnswer: '约战', petDuelCancel: '约战',
  petDuelClose: '约战', petDuelSettle: '约战', petSummon: '召唤', petClaim: '领灵蛋', petSupportEggs: '新人扶持', petHatch: '破壳', petNest: '孵化巢', petNestOut: '孵化巢', petQuicken: '催灵火',
  petAscend: '化形', petGrow: '长大', petBreak: '破境', petNature: '性格', petSkillUp: '修炼', petArtLearn: '学秘术', petFeed: '喂养', petPeachFeed: '喂蟠桃', petRename: '改名', petHide: '隐藏灵宠',
  petEggSell: '卖灵蛋', petSoulRelease: '返魂', petEggBuy: '买灵蛋', petFruitBuy: '买灵果', petPeachBuy: '买蟠桃', petPillBuy: '买化形丹', petWisdomBuy: '买悟道丹', petPotionBuy: '买丹药', petPotion: '用丹药', petBuff: '用丹药',
};

type Names = Map<string, string>;
const label = (kind: unknown) => petInfo(String(kind) as PetRecord['kind'])?.label ?? '灵蛋';

/** 一条审计是哪一类、说什么。不归《寻灵》管的返回 undefined。 */
function describe(row: Audit, names: Names, drawn: Set<unknown>): Pick<AuditEntry, 'kind' | 'label' | 'text'> | undefined {
  const kind = Object.hasOwn(account, row.action) ? 'account' : Object.hasOwn(sect, row.action) ? 'sect' : row.action.startsWith('pet') || Object.hasOwn(member, row.action) ? 'member' : undefined;
  if (!kind) return undefined;
  // 俱乐部命令把参数包在 input 里，灵宠命令直接平铺。
  const raw = (row.changes ?? {}) as Record<string, unknown>, c = (row.action === 'rating' && raw.input ? raw.input : raw) as Record<string, unknown>, who = (id: unknown) => names.get(String(id)) ?? '', to = who(c.playerId);
  // 羽林大会留下的羽币、宝物和灵符记录不归《寻灵》管。抽奖会连带记一条赏赐，只留抽奖那条。
  const money = row.action.startsWith('treasureRedPacket') || row.action === 'treasureGrant' || c.coins !== undefined && kind === 'sect';
  if (money && c.currency !== 'pet' || c.productId !== undefined || c.talisman !== undefined || row.action === 'treasureGiftPack' && drawn.has(c.packId)) return undefined;
  const say = (text: string) => ({ kind, label: account[row.action] ?? sect[row.action] ?? member[row.action] ?? '灵宠', text: wording(text) });
  // 没写理由的命令，领域层填的是「命令名 操作」，那是程序里的名字，不给人看。
  const reason = row.reason === `${row.action} 操作` ? '' : row.reason;
  switch (row.action) {
    case 'createLoginAccount': return say(`${reason}：${to}，登录账号 ${c.username}`);
    case 'resetAccountPassword': return say(`重设${to}的登录密码`);
    case 'rating': return say(`${c.enabled ? '恢复' : '停用'}${to}的账号`);
    case 'treasureGrant': return say(`给${to} ${Number(c.amount) > 0 ? '+' : ''}${c.amount} ${jade}：${reason}`);
    case 'petGift': return say(`送${to}一颗${label(c.kind)}蛋`);
    case 'petGiftRevoke': return say(`收回${to}的${label(c.kind)}蛋${c.refund ? `，退还 ${c.refund} ${jade}` : ''}`);
    case 'petBattleBan':
    case 'petHealGrant': return say(`${to}：${reason}`);
    case 'petBattle': return say(`${who(c.attacker)}挑战${who(c.defender)}，${who(c.winner)}胜`);
    case 'petDuelSettle': return say(who(c.winner) ? `约战结束，${who(c.winner)}胜` : '约战结束');
    case 'petSummon': return say(`召唤 ${Array.isArray(c.kinds) ? c.kinds.length : 1} 颗灵蛋，花 ${c.price} ${jade}`);
    case 'petHatch':
    case 'petAscend':
    case 'petBreak':
    case 'petEggSell':
    case 'petSoulRelease': return say(`${reason} · ${label(c.kind)}`);
    default: return say(reason || (member[row.action] ?? sect[row.action] ?? account[row.action] ?? '灵宠操作'));
  }
}

/** 从新到旧，逐条写成话。same 时刻的按写入先后倒排。 */
function* entries(s: State, names: Names): Generator<{ index: number; entry: AuditEntry }> {
  const who = new Map(s.accounts.map(a => [a.id, names.get(a.playerId) ?? '']));
  const drawn = new Set<unknown>(s.audits.filter(r => r.action === 'treasureLottery').map(r => (r.changes as { lotteryId?: string } | undefined)?.lotteryId));
  for (let index = s.audits.length - 1; index >= 0; index--) {
    const row = s.audits[index], said = describe(row, names, drawn);
    if (said) yield { index, entry: { at: row.at, who: who.get(row.actor) || '系统', ...said } };
  }
}

const namesOf = (s: State): Names => new Map(s.players.map(p => [p.id, p.name]));

/** 最近的宗门事务，给宗主工具的资料用。 */
export function sectLog(s: State, limit: number) {
  const out: { at: number; who: string; text: string }[] = [];
  for (const { entry } of entries(s, namesOf(s))) {
    if (entry.kind !== 'sect') continue;
    out.push({ at: entry.at, who: entry.who, text: entry.text });
    if (out.length >= limit) break;
  }
  return out;
}

/** 翻页凭据是「上一页最后一条的位置」。审计只往后追加，所以翻页途中有新记录也不会重复或漏掉。 */
export function projectAudits(s: State, request: AuditRequest, now: number, revision: number, accountScope: string): AuditPage {
  const { kind, cursor } = request;
  if (kind !== undefined && kind !== 'account' && kind !== 'sect' && kind !== 'member') fail('没有这一类日志');
  if (cursor !== undefined && !/^\d{1,9}$/.test(cursor)) fail('日志翻页参数无效，请刷新');
  const before = cursor === undefined ? Infinity : Number(cursor), page: AuditEntry[] = [];
  let last = 0, more = false;
  for (const { index, entry } of entries(s, namesOf(s))) {
    if (index >= before || entry.at > now || entry.at < now - auditMs || kind && entry.kind !== kind) continue;
    if (page.length === auditPage) { more = true; break; }
    page.push(entry);
    last = index;
  }
  return checkContract('AuditPage', { accountScope, revision, serverTime: now, entries: page, ...(more ? { next: String(last) } : {}) }, 'strict');
}
