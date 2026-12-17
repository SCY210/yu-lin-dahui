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
/** 打球和灵宠从这一刻起分开（2026-12-18 00:00 马德里时间，宗主决定：灵宠园要拆成独立站点）。
 * 这一刻以后开始的活动和小局，不再给陪伴羽币、天赋奖励、战意加成、道缘加成，不再回气血，也不再算孵蛋和陪伴局数。
 * 奖励、榜单和道缘都是从整段历史重算的，所以这里只按时间截断，不删任何规则：这一刻以前开始的活动和小局照原样算，
 * 已经发出的羽币、积分和道缘一分不动（lib/domain/automatic-coins.ts 会把少掉的权益记成 automatic_correction 扣回，
 * 所以绝不能直接删掉旧规则）。上线必须早于这一刻之后的第一场活动结束，否则要把这个时间往后挪。 */
export const petPlayCutoff=Date.UTC(2026,11,17,23,0,0);
/** 分开以后的成长（docs/PETS.md）：灵蛋在孵化巢里每满一天算 1 局孵化进度；灵宠每随行（携带）满一天算 2 局陪伴。 */
export const petNestDayGames=1;
export const petCarryDayGames=2;
/** 这些时段里、petPlayCutoff 以后一共满了几天（各段时间加在一起再取整天），以及还在计时的话下一次满一天是什么时候。 */
export function petDaysSince(spans:readonly (readonly [number,number])[],now:number){
 let ms=0,open=false;
 for(const [from,to] of spans){const a=Math.max(from,petPlayCutoff),b=Math.min(to,now);if(b>a)ms+=b-a;if(to>now&&from<=now)open=true}
 const days=Math.floor(ms/86400000);
 return {days,next:open?Math.max(now,petPlayCutoff)+(days+1)*86400000-ms:Infinity};
}
