// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/store.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 网关的存储层。默认没有：数据都在网关自己的内存里（假网关、测试服、私密预览）。
// 接真库时由 lib/gateway-live 提供一份实现，网关只管协议，数据从库里读、往库里存。
import type { CommandReceipt, KeeperId } from '../contracts/generated/spirit-garden';
import type { State } from '../../domain/types';

/** 库里最新的一版：宗门状态，加上《寻灵》自己记的每人版本、御灵师和召唤保底。 */
export type Pulled = { state: State; revisions: Map<string, number>; keepers: Map<string, KeeperId>; dry: Map<string, number> };
export type StoredReceipt = { fingerprint: string; receipt: CommandReceipt };

/** 一次保存。state 与 previous 的差别、回执、御灵师和保底放在同一个事务里，要么都存上，要么都不存。 */
export type GardenCommit = {
  state: State; previous: State;
  /** 同时用作原站 commits 表的编号和回执的编号。 */
  key: string;
  receipt?: StoredReceipt;
  keeper?: [playerId: string, keeper: KeeperId];
  dry?: [playerId: string, count: number];
};

/** 别人先存了一版。网关重读后再试一次。 */
export class StoreRaced extends Error {}
/** 同一个请求已经存过（另一台机器先办完了）。网关取回那份回执。 */
export class StoreDuplicate extends Error {}

export interface GardenStore {
  /** 库里的版本比 known 新才返回；known 不给就一定返回。 */
  pull(known: number | undefined): Promise<Pulled | undefined>;
  /** 成功后 state.revision 加一。被抢先抛 StoreRaced，重复抛 StoreDuplicate。 */
  commit(change: GardenCommit): Promise<void>;
  receipt(key: string): Promise<StoredReceipt | undefined>;
}

/**
 * 接真库后首期开放的命令。约战、演武、手动出招的房间还在网关内存里，
 * 宗主工具和账号管理排在最后，这些先继续用网页版。
 */
export const liveCommands = new Set<string>([
  'petRename', 'petCarry', 'petCare', 'petNest', 'petHatch', 'petStorageSwap', 'petLoadout', 'petLineup',
  'petEggBuy', 'petPotionBuy', 'petPotion', 'petBuff', 'petFruitBuy', 'petClaim', 'petNestOut', 'petWarm', 'petQuicken',
  'petGrow', 'petAscend', 'petFeed', 'petPeachFeed', 'petPeachBuy', 'petPillBuy', 'petBreak', 'petHide',
  'petSkillUp', 'petArtLearn', 'petArtEquip', 'petWisdomBuy', 'petEggSell', 'petSoulRelease',
  'petBattle', 'petBotBattle', 'petBotRefresh', 'petSummon', 'petBattleSeen', 'petHeal', 'petNature', 'petSupportEggs',
]);
