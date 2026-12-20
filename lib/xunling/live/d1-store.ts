// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-live/d1-store.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 《寻灵》网关接羽林大会库的存储层。读用原站的 loadClubState（带原站的维护），
// 写用原站的 save：同一个 commits.revision 唯一约束挡住并发覆盖，网页版和《寻灵》谁后存谁重来。
// 回执、御灵师和保底跟那次保存放在同一个批次里。这里不另写规则。
import type { KeeperId } from '../contracts/generated/spirit-garden';
import { loadClubState } from '../../club-maintenance';
import { reconcileAutomaticCoins } from '../../domain/automatic-coins';
import { raw, save } from '../../store';
import { StoreDuplicate, StoreRaced, type GardenCommit, type GardenStore, type Pulled, type StoredReceipt } from '../gateway/store';

type Options = {
  /** 只给演练用：保存之前停一下，好让「网页版」在这时插进一笔。 */
  beforeCommit?: (change: GardenCommit) => Promise<void>;
};

const head = () => raw().prepare('SELECT COALESCE(MAX(revision),0) AS revision FROM commits');

export function d1Store(options: Options = {}): GardenStore {
  return {
    async pull(known) {
      const first = await head().first<{ revision: number }>();
      if (known !== undefined && first?.revision === known) return undefined;
      for (let attempt = 0; attempt < 4; attempt++) {
        // 版本表和宗门状态不在同一次读取里：先读版本，再读状态，两边编号对得上才算数。
        // 对不上说明中间有人存了一版（也可能是这次读取顺带做的维护），再来一次。
        const [top, versions, players] = await raw().batch<Record<string, unknown>>([
          head(),
          raw().prepare('SELECT player_id,revision FROM xunling_versions'),
          raw().prepare('SELECT player_id,keeper,dry FROM xunling_players'),
        ]);
        const revision = Number(top.results[0].revision);
        const state = await loadClubState({ incremental: true });
        if (state.revision !== revision) continue;
        const fresh: Pulled = { state, revisions: new Map(), keepers: new Map(), dry: new Map() };
        for (const row of versions.results) fresh.revisions.set(String(row.player_id), Math.max(1, Number(row.revision)));
        for (const row of players.results) {
          if (row.keeper) fresh.keepers.set(String(row.player_id), String(row.keeper) as KeeperId);
          if (Number(row.dry)) fresh.dry.set(String(row.player_id), Number(row.dry));
        }
        return fresh;
      }
      throw new StoreRaced('宗门数据一直在变，没有读到稳定的一版');
    },

    async commit(change) {
      await options.beforeCommit?.(change);
      const { state, previous, key, receipt, keeper, dry } = change;
      // 网页版每次保存前都按当时的状态核对一遍自动发放的羽币，这里照做，免得两边算出来的账不一样。
      reconcileAutomaticCoins(state, Date.now());
      const db = raw(), extra: D1PreparedStatement[] = [];
      if (receipt) extra.push(db.prepare('INSERT INTO xunling_receipts(key,fingerprint,receipt,at) VALUES(?,?,?,?)').bind(key, receipt.fingerprint, JSON.stringify(receipt.receipt), Date.now()));
      if (keeper) extra.push(db.prepare('INSERT INTO xunling_players(player_id,keeper) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET keeper=excluded.keeper WHERE keeper IS NULL').bind(...keeper));
      if (dry) extra.push(db.prepare('INSERT INTO xunling_players(player_id,dry) VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET dry=excluded.dry').bind(...dry));
      try {
        await save(state, key, previous, extra);
      } catch (error) {
        const text = String(error);
        if (text.includes('commits.key') || text.includes('xunling_receipts.key')) throw new StoreDuplicate(text);
        if (text.includes('UNIQUE constraint failed: commits')) throw new StoreRaced(text);
        throw error;
      }
    },

    async receipt(key): Promise<StoredReceipt | undefined> {
      const row = await raw().prepare('SELECT fingerprint,receipt FROM xunling_receipts WHERE key=?').bind(key).first<{ fingerprint: string; receipt: string }>();
      return row ? { fingerprint: row.fingerprint, receipt: JSON.parse(row.receipt) } : undefined;
    },
  };
}
