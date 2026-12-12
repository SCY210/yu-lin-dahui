import type {Audit,State} from './domain/types';
import {raw} from './store';

/** 审计归档 (2026-12-12, docs/PERFORMANCE_BUDGET.md): every write and read used to carry every audit record ever made, and
 * the 灵宠, 机缘阁 and 灵环 ones (half a kilobyte each, a hundred an hour on a 首领战 day) were what made the stored club grow
 * toward the 32 MiB cap of the incremental snapshot (lib/incremental-store.ts). Records of those actions older than 30 days
 * move to `audits_archive`, a table the club state never loads; the 副宗主 export still includes them (lib/club-read.ts).
 * Nothing reads such a record once it is old: the audit log page shows 7 days, a request sent again is caught by its
 * commit key (lib/club-write.ts), and the history reads only the points records. `petOwnerBoost` stays: the level
 * repair (lib/domain/pet-level-inflation.ts) reads it. */
export const auditArchiveRules={ageMs:30*86400000,batch:300,least:200,overdueMs:60*86400000};
const kept=new Set(['petOwnerBoost']);
export const archivableAction=(action:string)=>!kept.has(action)&&(action.startsWith('pet')||action.startsWith('treasure')||action.startsWith('frame')||action==='talismanBuy'||action==='talismanUse');

/** The records one maintenance pass moves: the oldest, at most `batch`, and only once `least` are due (or one is long
 * overdue), so the club is not saved again for each record that turns 30 days old. */
export function auditsToArchive(audits:readonly Audit[],now:number):string[]{
 const {ageMs,batch,least,overdueMs}=auditArchiveRules,cut=now-ageMs;
 const due=audits.filter(a=>typeof a.at==='number'&&a.at<cut&&typeof a.action==='string'&&archivableAction(a.action));
 if(due.length<least&&!due.some(a=>a.at<now-overdueMs))return [];
 return [...due].sort((x,y)=>x.at-y.at).slice(0,batch).map(a=>a.id);
}
/** Take the due records out of the state; null when there are none. The caller saves with archiveStatement first in
 * the same batch, so a record is copied before save() deletes it, and a losing writer rolls both back. */
export function archiveAudits(s:State,now:number):string[]|null{
 const ids=auditsToArchive(s.audits,now);if(!ids.length)return null;
 const moved=new Set(ids);s.audits=s.audits.filter(a=>!moved.has(a.id));
 return ids;
}
export function archiveStatement(ids:string[]){
 return raw().prepare("INSERT INTO audits_archive(id,at,action,payload) SELECT id,json_extract(payload,'$.at'),json_extract(payload,'$.action'),payload FROM audits WHERE id IN (SELECT value FROM json_each(?)) ON CONFLICT(id) DO NOTHING").bind(JSON.stringify(ids));
}
/** Every archived record, oldest first (the 副宗主 export). */
export async function archivedAudits():Promise<Audit[]>{
 const rows=await raw().prepare('SELECT payload FROM audits_archive ORDER BY at,id').all<{payload:string}>();
 return rows.results.map(row=>JSON.parse(row.payload) as Audit);
}
