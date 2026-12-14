import {blockedWordMasker} from './domain/blocked-words';
import {clubOwnerId} from './domain/ownership';
import {emptyState} from './domain/types';
import {RequestError} from './request-body';
import {raw} from './store';

export type StoryFilter='all'|'legacy'|'namefall-1';
export type StoryProgress={startedAt:number|null;finishedAt:number|null;completed:boolean};
export type StoryPayment={at:number;coins:number;source:Exclude<StoryFilter,'all'>|'shared';kind:'old'|'topUp'|'volume'};
export type StoryLogRow={name:string;legacy:StoryProgress|null;volume:StoryProgress|null;payments:StoryPayment[];check:boolean};
export type StoryLogPage={accountId:string;volume:StoryFilter;rows:StoryLogRow[];nextCursor:string|null};

export const storyLogPageSize=12;
const maxTime=8640000000000000;
const legacyOwner=clubOwnerId(emptyState());
const oldKey='story:first-match:reward:v1:',paidKey='story:volume:reward:v1:namefall-1:';
const badQuery=()=>new RequestError('剧情记录翻页参数无效，请重新选择');
function criteria(params:URLSearchParams){
 const volume=params.get('volume')??'all',cursor=params.get('cursor');
 if(volume!=='all'&&volume!=='legacy'&&volume!=='namefall-1')throw badQuery();
 if(params.size>2||[...params.keys()].some(k=>!['volume','cursor'].includes(k)||params.getAll(k).length!==1))throw badQuery();
 if(cursor===null)return {volume,at:maxTime+1,anchor:0} as const;
 if(cursor.length>64)throw badQuery();
 const parts=cursor.split('.');
 if(parts.length!==3||parts[0]!==volume||!/^\d+$/.test(parts[1])||!/^\d+$/.test(parts[2]))throw badQuery();
 const at=Number(parts[1]),anchor=Number(parts[2]);
 if(!Number.isSafeInteger(at)||at>maxTime||!Number.isSafeInteger(anchor)||anchor<1)throw badQuery();
 return {volume,at,anchor} as const;
}

// 只扫描两段正式进度主键。SQL 内判断通关，不传剧情节点、选择、战斗快照或联系方式。
function progress(legacy:boolean){
 const prefix=legacy?'story:first-match:v1:':'story:volume:v1:namefall-1:';
 return `SELECT substr(s.id,${prefix.length+1}) AS player, s.rowid AS anchor, ${legacy?1:0} AS old,
   coalesce(json_extract(s.payload,'$.startedAt'),0) AS firstAt, coalesce(json_extract(s.payload,'$.finishedAt'),0) AS endAt,
   CASE WHEN json_extract(s.payload,'$.node')='done' OR json_extract(s.payload,'$.finishedAt')>0 THEN 1 ELSE 0 END AS complete,
   json_type(s.payload,'$.claimed')='true' AS claimed
  FROM permitted CROSS JOIN settings s
  WHERE s.id>='${prefix}' AND s.id<'${prefix.slice(0,-1)};'
   AND json_extract(s.payload,'$.version')=1 AND json_extract(s.payload,'$.rev')>0`;
}
type Row={
 words:string|null;name:string;anchor:number;recent:number;claimed:number|null;
 oldStart:number|null;oldEnd:number|null;oldDone:number|null;newStart:number|null;newEnd:number|null;newDone:number|null;
 oldPaid:number|null;oldCoins:number|null;paid:number|null;coins:number|null;source:string|null;
 oldCommitted:number;committed:number;oldCopies:number|null;copies:number|null;
};
function query(volume:StoryFilter){
 const entries=volume==='all'?progress(true)+' UNION ALL '+progress(false):progress(volume==='legacy');
 // 在查询记录的同一条语句中核实当前宗主；无权限时连进度段都不展开。两种入口共用一份卷奖。
 // 先按球友合并、用提交索引排最近事件，再仅查当前页的流水。领取时间和金额只认入账行。
 return `WITH permitted AS (
  SELECT json_extract(c.payload,'$.blockedWords') AS words
  FROM accounts a JOIN settings c ON c.id='club' JOIN players p ON p.id=a.player_id
  WHERE a.id=? AND a.id=coalesce(json_extract(c.payload,'$.ownerAccountId'),?)
   AND json_type(c.payload,'$.initialized')='true' AND json_extract(a.payload,'$.id')=a.id
   AND a.role='admin' AND json_extract(a.payload,'$.role')='admin' AND json_extract(a.payload,'$.playerId')=p.id
   AND json_type(p.payload,'$.enabled')='true' AND json_extract(p.payload,'$.id')=p.id
   AND json_extract(p.payload,'$.guestEventId') IS NULL AND json_extract(p.payload,'$.guestFriendId') IS NULL
 ), entries AS (${entries}),
 people AS (
  SELECT player,max(anchor) AS anchor,max(max(firstAt,endAt)) AS changed,max(claimed) AS claimed,
   max(CASE WHEN old=1 THEN firstAt END) AS oldStart,max(CASE WHEN old=1 THEN endAt END) AS oldEnd,
   max(CASE WHEN old=1 THEN complete END) AS oldDone,
   max(CASE WHEN old=0 THEN firstAt END) AS newStart,max(CASE WHEN old=0 THEN endAt END) AS newEnd,
   max(CASE WHEN old=0 THEN complete END) AS newDone
  FROM entries GROUP BY player
 ), dated AS (
  SELECT q.*,o.at IS NOT NULL AS oldCommitted,n.at IS NOT NULL AS committed,
   max(changed,coalesce(o.at,0),coalesce(n.at,0)) AS recent
  FROM people q LEFT JOIN commits o ON o.key='${oldKey}'||player LEFT JOIN commits n ON n.key='${paidKey}'||player
 ), page AS (
  SELECT d.*,json_extract(p.payload,'$.name') AS name FROM dated d JOIN players p ON p.id=d.player
  WHERE (recent,anchor)<(?,?) AND json_extract(p.payload,'$.guestEventId') IS NULL AND json_extract(p.payload,'$.guestFriendId') IS NULL
  ORDER BY recent DESC,anchor DESC LIMIT ?
 ), receipts AS (
  SELECT q.player,t.request_id,count(*) AS copies,max(t.actor) AS actor,
   max(CASE WHEN json_extract(t.payload,'$.kind')='prize' THEN json_extract(t.payload,'$.at') END) AS at,
   max(json_extract(t.payload,'$.delta')) AS coins
  FROM page q CROSS JOIN treasureLedger t
  WHERE t.player_id=q.player AND t.request_id IN ('${oldKey}'||q.player,'${paidKey}'||q.player)
  GROUP BY q.player,t.request_id
 )
 SELECT CASE WHEN row_number() OVER (ORDER BY recent DESC,anchor DESC)=1 THEN a.words END AS words,
  name,anchor,recent,claimed,oldStart,oldEnd,oldDone,newStart,newEnd,newDone,
  oldCommitted,committed,l.copies AS oldCopies,r.copies,l.at AS oldPaid,l.coins AS oldCoins,r.at AS paid,r.coins,
  CASE WHEN json_extract(note.payload,'$.volume')='namefall-1' AND json_extract(note.payload,'$.coins')=r.coins
    THEN json_extract(note.payload,'$.source') END AS source
 FROM permitted a LEFT JOIN page q ON 1
 LEFT JOIN receipts l ON l.player=q.player AND l.request_id='${oldKey}'||q.player
 LEFT JOIN receipts r ON r.player=q.player AND r.request_id='${paidKey}'||q.player
 LEFT JOIN settings note ON note.id='story:volume:account:v1:namefall-1:'||r.actor
 ORDER BY recent DESC,anchor DESC`;
}

const time=(n:number|null)=>n!==null&&Number.isSafeInteger(n)&&n>0&&n<=maxTime?n:null;
const status=(start:number|null,end:number|null,done:number|null)=>done===null?null:{startedAt:time(start),finishedAt:time(end),completed:done===1};
export async function storyLogPage(accountId:string,params:URLSearchParams):Promise<StoryLogPage>{
 const {volume,at,anchor}=criteria(params);
 const {results}=await raw().prepare(query(volume)).bind(accountId,legacyOwner,at,anchor,storyLogPageSize+1).all<Row>();
 if(!results.length)throw new RequestError('只有宗主可以查看剧情参与记录',403);
 const mask=blockedWordMasker(results[0].words?JSON.parse(results[0].words):[]);
 // 未参与时仅有权限行；旧进度没有绝对时间，不能用付款时间冒充开始或通关。
 const items=results.filter(row=>row.anchor!==null).slice(0,storyLogPageSize);
 const rows=items.map((r):StoryLogRow=>{
  const payments:StoryPayment[]=[];
  if(r.oldCopies===1&&r.oldPaid&&time(r.oldPaid)&&r.oldCoins&&Number.isSafeInteger(r.oldCoins)&&r.oldCoins>0)
   payments.push({kind:'old',at:r.oldPaid,coins:r.oldCoins,source:'legacy'});
  if(r.copies===1&&r.paid&&time(r.paid)&&r.coins&&Number.isSafeInteger(r.coins)&&r.coins>0)
   payments.push({kind:payments.length?'topUp':'volume',at:r.paid,coins:r.coins,
    source:r.source==='legacy'||r.source==='namefall-1'?r.source:'shared'});
  return {name:mask(r.name),legacy:status(r.oldStart,r.oldEnd,r.oldDone),volume:status(r.newStart,r.newEnd,r.newDone),payments,
   check:!!r.claimed&&!payments.length||payments.length!==r.oldCommitted+r.committed
    ||(r.oldCopies??0)!==r.oldCommitted||(r.copies??0)!==r.committed};
 });
 const last=items.at(-1),nextCursor=last&&results.length>storyLogPageSize?[volume,last.recent,last.anchor].join('.'):null;
 return {accountId,volume,rows,nextCursor};
}
