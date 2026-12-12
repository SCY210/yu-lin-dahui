import { archivedAudits } from './audit-archive';
import {env} from 'cloudflare:workers';
import type {AppUser} from './auth';
import {canManageAccount,canManageMembers} from './domain/member-managers';
import {accountNoticeView,noticeContent,type NoticeContent} from './domain/notice-gate';
import {privateEventState} from './domain/event-privacy';
import {isClubOwner} from './domain/ownership';
import {canChangeOwnUsername} from './username-policy';
import type {ClubData} from './contracts/club';
import {loadClubState} from './club-maintenance';
import {projectClubState} from './club-view';
import {raw,clubReadVersion} from './store';
import {createClubReadCache,clubViewValidUntil} from './club-read-cache';
import {clubPartsHeader,clubReadBody} from './club-parts';
import {month,fail} from './domain/types';

/** The signed-in member's club read (GET /api/club), split from the route so the one ClubReader Durable Object
 * (lib/club-reader.ts) can answer the full read with its warm caches; the route checks the sign-in and answers 304s
 * itself. Both build the same response. */
const response=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
// Keyed to the deployed build: a release never answers 304 for a view an older build rendered.
const readCache=createClubReadCache(()=>env.CF_VERSION_METADATA?.id??'');
export type ClubReadContext={url:URL;period:string;year:number;content:NoticeContent;noticeScope:{version:NoticeContent['version'];contentHash:NoticeContent['contentHash']};activityId:string|undefined;identity:{userId:string;method:AppUser['method'];username:AppUser['username'];activityId:string|undefined}};
/** The month, year and activity asked for; throws on an invalid one. */
export async function clubReadContext(req:Request,user:AppUser):Promise<ClubReadContext>{
 const url = new URL(req.url), period = url.searchParams.get('month') ?? month(Date.now());
 if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))
     fail('月份无效');
 const year = Number(url.searchParams.get('year') ?? period.slice(0, 4));
 if (!Number.isInteger(year) || year < 2000 || year > 2100)
     fail('年份无效');
 const content=await noticeContent(),noticeScope={version:content.version,contentHash:content.contentHash};
 const activityId=url.searchParams.get('activity')??undefined;
 if(activityId!==undefined&&(!activityId.trim()||activityId.length>200))fail('活动无效');
 const identity = { userId: user.userId, method: user.method, username: user.username, activityId };
 return {url,period,year,content,noticeScope,activityId,identity};
}
/** 304 when the client's validator still holds; null when a full read is needed. */
export async function clubNotModified(req:Request,user:AppUser,{url,period,year,noticeScope,identity}:ClubReadContext):Promise<Response|null>{
 // Authentication precedes every conditional read. Exports always get fresh full data.
 if (url.searchParams.get('export') !== '1' && !url.searchParams.has('noticeExport') && req.headers.has('If-None-Match')) {
     const version = await clubReadVersion(user.userId);
     const matched=readCache.match(req.headers.get('If-None-Match'), {...version,noticeScope}, identity, period, year, Date.now());
     if (matched) {
         return new Response(null, { status: 304, headers: { 'Cache-Control': 'no-store', 'ETag': matched } });
     }
 }
 return null;
}
/** Exports (?export=1, ?noticeExport) read everything fresh; the club route keeps them in the Worker. */
export const isClubExport=(url:URL)=>url.searchParams.get('export')==='1'||url.searchParams.has('noticeExport');
/** The full read: the maintained state, the member's projection and the login names they may see. */
export async function clubFullRead(req:Request,user:AppUser,{url,period,year,content,noticeScope,identity,activityId}:ClubReadContext):Promise<Response>{
 // Ordinary reads may share one maintained, read-only state per revision with this isolate's other requests.
 const s = await loadClubState({incremental:url.searchParams.get('export')!=='1'&&!url.searchParams.has('noticeExport'),shared:true});
 if (!s.settings.initialized)
     return response({ setup: true, user: { name: user.displayName, email: user.email } });
 const a = s.accounts.find(a => a.id === user.userId);
 if (!a) {
     if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
         return response({ error: '请联系宗主、副宗主或长老创建登录账号' }, 403);
     return response({ join: true, user: { name: user.displayName } });
 }
 const accountNotice=accountNoticeView(s,a,content);
 if(url.searchParams.has('noticeExport')){
     const all=url.searchParams.get('noticeExport')==='all';
     if(all&&!isClubOwner(s,a))return response({error:'403: 仅宗主可以导出全部确认记录'},403);
     return new Response(JSON.stringify({exportedAt:Date.now(),currentVersion:content.version,contentHash:content.contentHash,receipts:all?s.accountNoticeReceipts:accountNotice.receipts},null,2),{headers:{'Content-Type':'application/json','Content-Disposition':'attachment; filename="activity-notice-receipts.json"','Cache-Control':'no-store'}});
 }
 if (url.searchParams.get('export') === '1') {
     if (a.role !== 'admin')
         return response({ error: '403: 仅副宗主可以导出' }, 403);
     // archived audit records (lib/audit-archive.ts) are part of the full export, oldest first
     return new Response(JSON.stringify(privateEventState({ ...s, audits: [...await archivedAudits(), ...s.audits] }, a), null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="club-export.json"', 'Cache-Control': 'no-store' } });
 }
 // Administrators see every login name; a tester those of the accounts they may manage, and their own.
 const credentials = canManageMembers(a) ?
     (await raw().prepare('SELECT id AS accountId,username,username_changed_at AS usernameChangedAt FROM password_credentials').all<{
         accountId: string;
         username: string;
         usernameChangedAt: number | null;
     }>()).results :
     [await raw().prepare('SELECT id AS accountId,username,username_changed_at AS usernameChangedAt FROM password_credentials WHERE id=?').bind(a.id).first<{
             accountId: string;
             username: string;
             usernameChangedAt: number | null;
         }>()].filter((c): c is {
         accountId: string;
         username: string;
         usernameChangedAt: number | null;
     } => c !== null);
 const ownCredential = credentials.find(c => c.accountId === a.id) ?? null, ownUsername = ownCredential?.username ?? null, owner = isClubOwner(s, a), now = Date.now();
 // A deleted, merged or newly private activity returns a fresh full view so navigation can recover safely.
 const scopedActivity=activityId&&s.events.some(e=>e.id===activityId&&e.deletedAt===undefined&&(a.role==='admin'||e.status!=='draft'||e.creatorId===a.id))?activityId:undefined;
 const token = readCache.remember({ noticeScope, revision: s.revision, settings: s.settings, account: a, profileRestrictions:s.profileRestrictions }, identity, period, year, clubViewValidUntil(s, a, now), now);
 const data: ClubData = { ...projectClubState(s, a, period, year, now, { revision: s.revision, consumeState:true, activityId:scopedActivity }), accountNotice, loginAccounts: a.role === 'admin' ? credentials : canManageMembers(a) ? credentials.filter(c => c.accountId === a.id || s.accounts.some(x => x.id === c.accountId && canManageAccount(s, a, x))) : [], auth: { method: user.method, username: ownUsername, passwordEnabled: !!ownCredential, isOwner: owner, canChangeUsername: canChangeOwnUsername(owner, ownCredential), usernameChangedAt: ownCredential?.usernameChangedAt ?? null } };
 // Serialized part by part: shared parts reuse their JSON. With X-Club-Parts only the parts the client lacks are sent (lib/club-parts.ts).
 return new Response(clubReadBody(data, req.headers.get(clubPartsHeader)), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(token ? { 'ETag': token } : {}) } });
}
