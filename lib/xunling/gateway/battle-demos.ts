// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/battle-demos.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 羽林大会只接真库，不带合成演示战报。
import type { PetBattleLog } from '../../domain/pet-catalog';

type Reference = { stepCount: number; stepsSha256: string; winner: number; hp?: number[]; rounds?: number; reason?: string };
export type DemoRow = { id: string; rulesVersion: number; log: PetBattleLog; expect: Reference };
export const demoRows: DemoRow[] = [];
