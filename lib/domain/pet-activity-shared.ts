// 比分、赛季积分和灵宠的共用常量。约场算战意、携带效果时不必加载整套斗法引擎。
/** Recovery, as a share of the most it can have: each game it is carried for, a 灵果, a 回春丹. `hour` is the old rate by time
 * (4% an hour), kept for 重伤 from before woundShareSince; by time it now comes back at hourShare (宗主可改，默认 1 小时回满). */
export const battleRecovery={hour:0.04,game:0.01,fruit:0.15,heal:0.5} as const;
/** It may set out with at least this share of its 气血. */
export const sortieShare=0.25;
/** 重伤 (docs/PET_BATTLE.md): knocked out and 气血 still below this share of its most. Back at it (by time, games, 灵果 or a
 * 回春丹), 重伤 is over; it is the same line as sortieShare, so a pet out of 重伤 may set out again. */
export const woundShare=0.25;
/** 重伤 from before this moment ended only with the owner's next activity or a 还魂丹; for an activity from here on it ends
 * when 气血 is back at woundShare, as if by time alone (lib/domain/pet-buffs.ts battleMarks). */
export const woundShareSince=Date.parse('2026-12-11T00:00:00+01:00');
/** A 重伤 from before woundShareSince, with no `heals` recorded, ends by time alone this long after the knock-out. */
export const woundHealMs=Math.ceil(woundShare/battleRecovery.hour*3600000);
/** 战意: what winning brings to the next activity. Coins and season points are worked out from the records. */
export const battleSpirit={companion:2,talent:1.5,seasonPoints:1,affinity:5,knockout:10} as const;
