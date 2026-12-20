// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/packets.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 宗主红包。规则、份额和有效期全部用 lib/domain/red-packets.ts，这里只裁投影。
// 《寻灵》只有灵玉：别的币种的红包既不列出来，也抢不到。
import { redPacketView } from '../../domain/red-packets';
import { fail, type Account, type State } from '../../domain/types';
import { checkContract, type Packet, type PacketBoard } from '../contracts/generated/spirit-garden';

export function packetsOf(s: State, a: Account, now: number): Packet[] {
  const names = new Map(s.players.map(p => [p.id, p.name])), from = new Map((s.settings.redPackets ?? []).map(p => [p.id, p.from]));
  return redPacketView(s, a, now).filter(p => p.currency === 'pet').map(p => ({
    id: p.id, title: p.title, from: names.get(from.get(p.id)!) ?? '宗主', ...(p.message ? { message: p.message } : {}),
    total: p.total, count: p.count, left: p.left, at: p.at, until: p.until, canGrab: p.canGrab,
    ...(p.mine !== undefined ? { mine: p.mine } : {}),
    grabs: p.grabs.map(g => ({ name: names.get(g.playerId) ?? '', jade: g.coins, at: g.at })),
  }));
}

export function projectPackets(s: State, a: Account, now: number, revision: number, accountScope: string): PacketBoard {
  return checkContract('PacketBoard', { accountScope, revision, serverTime: now, packets: packetsOf(s, a, now) }, 'strict');
}

export function assertJadePacket(s: State, id: string) {
  if (!s.settings.redPackets?.some(p => p.id === id && p.currency === 'pet')) fail('404: 红包不存在或已经过期');
}
