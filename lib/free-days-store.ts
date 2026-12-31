import {z} from 'zod';
import {freeNow,keptDays,lastDay,type FreeDaysView,type FreeRow} from './domain/free-days';
import {parseStoredObject} from './persistence-payload';
import {RequestError} from './request-body';
import {raw} from './store';

// 意向时间表的存取（docs/FREE_DAYS.md）。每人一行，存在 settings 表里，不进宗门状态：改了不涨版本号，别人的页面不用重读。
const rowPrefix='free:v1:',rowEnd='free:v1;',nudgeKey='free:nudge:v1';
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const command=z.discriminatedUnion('type',[
 z.object({type:z.literal('save'),days:z.record(day,z.number().int()).refine(days=>Object.keys(days).length<=62)}).strict(),
 z.object({type:z.literal('nudge')}).strict(),
]);
/** 已启用的正式道友；停用的账号和临时来宾读不到也写不了 */
const membership=`FROM accounts a JOIN players p ON p.id=json_extract(a.payload,'$.playerId')
 JOIN settings c ON c.id='club' WHERE a.id=? AND json_type(p.payload,'$.enabled')='true'
 AND json_extract(p.payload,'$.guestEventId') IS NULL AND json_type(c.payload,'$.initialized')='true'`;
const rowOf=(playerId:string,payload:string):FreeRow=>({...parseStoredObject(payload,'free-days') as Omit<FreeRow,'playerId'>,playerId});

export async function readFreeDays(userId:string):Promise<FreeDaysView>{
 const me=await raw().prepare(`SELECT p.id AS player,json_extract(a.payload,'$.role') AS role,
  (SELECT payload FROM settings WHERE id='${rowPrefix}'||p.id) AS mine,(SELECT payload FROM settings WHERE id='${nudgeKey}') AS nudge ${membership}`)
  .bind(userId).first<{player:string;role:string;mine:string|null;nudge:string|null}>();
 if(!me)throw new RequestError('仅已启用的正式道友可以使用意向时间表',403);
 const view:FreeDaysView={accountId:userId,playerId:me.player,...(me.mine?{mine:rowOf(me.player,me.mine)}:{}),...(me.nudge?{nudge:parseStoredObject(me.nudge,'free-days') as FreeDaysView['nudge']}:{})};
 if(me.role!=='admin')return view;
 const rows=await raw().prepare('SELECT id,payload FROM settings WHERE id>=? AND id<?').bind(rowPrefix,rowEnd).all<{id:string;payload:string}>();
 return {...view,rows:rows.results.map(row=>rowOf(row.id.slice(rowPrefix.length),row.payload))};
}
export async function writeFreeDays(userId:string,input:unknown,now=Date.now()):Promise<FreeDaysView>{
 const parsed=command.safeParse(input);
 if(!parsed.success)throw new RequestError('提交的时间无效，请刷新后再试',400);
 const {today}=freeNow(now);
 if(parsed.data.type==='save'){
  const days=keptDays(parsed.data.days,today);
  if(!days)throw new RequestError('提交的时间无效，请刷新后再试',400);
  // 只写本人那一行；后存的为准
  const saved=await raw().prepare(`INSERT INTO settings(id,payload) SELECT '${rowPrefix}'||p.id,? ${membership}
   ON CONFLICT(id) DO UPDATE SET payload=excluded.payload RETURNING id`).bind(JSON.stringify({days,until:lastDay(today),at:now}),userId).first();
  if(!saved)throw new RequestError('仅已启用的正式道友可以使用意向时间表',403);
 }else{
  // 一天只算一次提醒，两位管理员同时点也一样
  const view=await readFreeDays(userId);
  if(!view.rows)throw new RequestError('仅宗主或副宗主可以提醒大家填写',403);
  if(!view.nudge||freeNow(view.nudge.at).today!==today)await raw().prepare(`INSERT INTO settings(id,payload) SELECT '${nudgeKey}',? ${membership} AND json_extract(a.payload,'$.role')='admin'
   ON CONFLICT(id) DO UPDATE SET payload=excluded.payload WHERE json_extract(settings.payload,'$.at')=?`).bind(JSON.stringify({at:now,by:view.playerId}),userId,view.nudge?.at??0).run();
 }
 return readFreeDays(userId);
}
