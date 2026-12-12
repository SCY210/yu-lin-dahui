import { canManageAccount, canManageMembers } from '../../../lib/domain/member-managers';
import {acknowledgeAccountNotice,accountNoticeView,noticeContent} from '../../../lib/domain/notice-gate';
import {friendSignupCreatesGuest} from '../../../lib/domain/friend-signup';
import { privateEventState } from '../../../lib/domain/event-privacy';
import { assertWriteRequest, releaseRejectedWriteBody, writeErrorResponse } from '../../../lib/write-security';
import { cleanExpiredRateLimits, consumeRateLimit, reserveDailyCreation, trustedClientIP } from '../../../lib/rate-limit';
import { isClubOwner } from '../../../lib/domain/ownership';
import { canChangeOwnUsername } from '../../../lib/username-policy';
import { readJsonBody } from '../../../lib/request-body';
import type { ClubData } from '../../../lib/contracts/club';
import { loadClubState } from '../../../lib/club-maintenance';
import { projectClubState } from '../../../lib/club-view';
import { getAppUser } from '../../../lib/auth';
import { save, committed, raw, clubReadVersion } from '../../../lib/store';
import { createClubReadCache, clubViewValidUntil } from '../../../lib/club-read-cache';
import { clubPartsHeader, clubReadBody } from '../../../lib/club-parts';
import { apply, digest } from '../../../lib/domain/commands';
import { month, fail } from '../../../lib/domain/types';
import { leaderboard, replayRating } from '../../../lib/domain/ranking';
import { z } from 'zod';
import { env } from 'cloudflare:workers';
import { clubReminderStatements } from '../../../lib/reminder-store';
import { canRebaseLineupWrite } from '../../../lib/lineup-write';
import {reconcileAutomaticCoins} from '../../../lib/domain/automatic-coins';
import {petSelfActions} from '../../../lib/domain/pets';
/** 笑纳礼物 and the 额外加分 notice only add ids to the member's own read list, so a page loaded before someone else's
 * change may still save them; refusing them as stale made the same 赏赐 pop up again on the next visit. */
const readReceipts=['giftSeen','bonusSeen'];
import {seekingDuel} from '../../../lib/pet-duel-seeking';
export const dynamic = 'force-dynamic';
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function error(e: unknown) { return writeErrorResponse(e); }
// Keyed to the deployed build: a release never answers 304 for a view an older build rendered.
const readCache = createClubReadCache(() => env.CF_VERSION_METADATA?.id ?? '');
export async function GET(req: Request) {
    try {
        const user = await getAppUser();
        if (!user)
            return response({ error: '请先登录羽林大会' }, 401);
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
        // Authentication precedes every conditional read. Exports always get fresh full data.
        if (url.searchParams.get('export') !== '1' && !url.searchParams.has('noticeExport') && req.headers.has('If-None-Match')) {
            const version = await clubReadVersion(user.userId);
            const matched=readCache.match(req.headers.get('If-None-Match'), {...version,noticeScope}, identity, period, year, Date.now());
            if (matched) {
                return new Response(null, { status: 304, headers: { 'Cache-Control': 'no-store', 'ETag': matched } });
            }
        }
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
            return new Response(JSON.stringify(privateEventState(s, a), null, 2), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="club-export.json"', 'Cache-Control': 'no-store' } });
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
    catch (e) {
        return error(e);
    }
    finally {
        await releaseRejectedWriteBody(req);
    }
}
export async function POST(req: Request) {
    try {
        assertWriteRequest(req);
        const ip = trustedClientIP(req);
        await cleanExpiredRateLimits();
        await consumeRateLimit('club-ip:' + ip, 600, 5 * 60000, { message: '当前网络操作较多，请稍后重试' });
        const user = await getAppUser();
        if (!user)
            return response({ error: '请先登录' }, 401);
        await consumeRateLimit('club-actor:' + user.userId, 120, 5 * 60000, { message: '操作较频繁，请稍后再试' });
        const body = z.object({ action: z.string().max(40), payload: z.unknown(), requestId: z.string().uuid(), revision: z.number().int().nonnegative().optional(), actor: z.string().min(1).max(200).optional() }).parse(await readJsonBody(req));
        // requestId is only unique per account: a write resent after the browser switched accounts must not run as the new account.
        if (body.actor !== undefined && body.actor !== user.userId)
            return response({ error: '登录账号已切换，本次操作未保存。请确认当前账号后再操作', actorMismatch: true }, 409);
        const key = user.userId + ':' + body.requestId;
        const rebaseLineup = canRebaseLineupWrite(body.action, body.payload);
        const creationAction=body.action==='friendSignup'&&friendSignupCreatesGuest(body.payload)?'friend':body.action;
        for (let attempt = 0; attempt < 5; attempt++) {
            const s = await loadClubState();
            const previous = structuredClone(s);
            let a = s.accounts.find(a => a.id === user.userId);
            if (await committed(key))
                return response({ ok: true, duplicate: true });
            if (body.action === 'initialize' || body.action === 'join') {
                if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(req.url).hostname))
                    fail('403: 请联系宗主、副宗主或长老创建账号，网站不开放自行注册');
                const p = z.object({ name: z.string().trim().min(1).max(150), invite: z.string().min(8).max(100) }).parse(body.payload);
                if (a)
                    return response({ ok: true });
                if (body.action === 'initialize' && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(req.url).hostname))
                    fail('403: 请联系现有副宗主开通群组');
                if (body.action === 'initialize' && s.settings.initialized)
                    fail('群组已初始化');
                if (body.action === 'join' && (!s.settings.initialized || await digest(p.invite) !== s.settings.inviteHash))
                    fail('邀请码无效');
                const playerId = crypto.randomUUID();
                a = { id: user.userId, email: user.email, role: body.action === 'initialize' ? 'admin' : 'member', playerId };
                s.accounts.push(a);
                s.players.push({ id: playerId, ownerId: a.id, name: p.name, initialRating: 1000, rating: 1000, ratedGames: 0, enabled: true, ratingReason: '新道友默认初值' });
                if (body.action === 'initialize') {
                    s.settings.initialized = true;
                    s.settings.ownerAccountId = a.id;
                    s.settings.inviteHash = await digest(p.invite);
                }
                s.audits.push({ id: crypto.randomUUID(), at: Date.now(), actor: a.id, action: body.action, reason: 'ChatGPT 已验证身份' });
            }
            else {
                if (!a)
                    return response({ error: '403: 请先加入群组' }, 403);
                // The entry notice no longer blocks any action. An app installed before its removal may still
                // send its confirmation; it is stored as before so that click never fails.
                const content=await noticeContent();
                if(body.action==='acknowledgeActivityNotice')acknowledgeAccountNotice(s,a,body.payload,Date.now(),content);
                else {
        if (creationAction === 'friend' || creationAction === 'event') {
            const account = await raw().prepare('SELECT role FROM accounts WHERE id=?').bind(user.userId).first<{
                role: string;
            }>();
            if (!account)
                return response({ error: '请先加入群组' }, 403);
            if (await committed(key))
                return response({ ok: true, duplicate: true });
            await reserveDailyCreation(user.userId, body.requestId, creationAction, account.role === 'admin');
        }

                if (!rebaseLineup && ![...readReceipts, 'register', 'cancel', 'courtRegister', 'courtCancel', 'friend', 'friendSignup', 'profile', 'shuttleVote', 'pointsModeVote', 'feePaid', 'treasureRedeem', 'frameDraw', 'frameSell', 'frameUpgrade', 'frameEquip', 'talismanBuy', 'talismanUse', ...petSelfActions].includes(body.action) && body.revision !== s.revision)
                    fail('409: 数据已更新，请刷新后重试');
                // Domain replay keys come from the authenticated write envelope, never a client-selected payload key.
                const payload = ['treasureGrant','treasureGiftPack','treasureRedeem','frameDraw','frameSell','frameUpgrade','talismanBuy','petClaim','petPillBuy','petEggBuy','petBattle','petRaidHit','petDuelInvite','petPotion','petPotionBuy','petBuff','petWisdomBuy','petSkillUp','petArtLearn','petRope','petWard','petRansom','petQuicken','petFruitBuy','petPeachBuy','petPeachFeed','petNature','petBreak','petFeed','petEggSell'].includes(body.action) && body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
                    ? { ...body.payload, requestId: body.requestId } : body.payload;
                // 匹配期间不能被揍: the one looking for a duel in the lobby cannot be attacked meanwhile
                if (body.action === 'petBattle' && await seekingDuel(String((payload as {targetId?:unknown}).targetId ?? '')))
                    fail('409: 对方正在匹配约战，稍后再来');
                const preview = await apply(s, a, body.action, payload, Date.now());
                if (body.action === 'historyPreview' && preview)
                    return response({ preview: { input: body.payload, leaderboard: leaderboard(preview, z.object({ season: z.string() }).parse(body.payload).season), ratingHistory: replayRating(preview) } });
                }
            }
            try {
                reconcileAutomaticCoins(s,Date.now());
                await save(s, key, previous, clubReminderStatements(s, previous, a!.id, key, body.action));
                return response({ ok: true, revision: s.revision });
            }
            catch (e) {
                if (String(e).includes('UNIQUE constraint failed: commits') && attempt < 4) {
                    if (!rebaseLineup && !['acknowledgeActivityNotice', ...readReceipts, 'register', 'cancel', 'courtRegister', 'courtCancel', 'join', 'initialize', 'friend', 'friendSignup', 'profile', 'shuttleVote', 'pointsModeVote', 'feePaid', 'treasureRedeem', 'frameDraw', 'frameSell', 'frameUpgrade', 'frameEquip', 'talismanBuy', 'talismanUse', ...petSelfActions].includes(body.action))
                        fail('409: 其他副宗主刚刚保存了变更，请刷新重试');
                    continue;
                }
                throw e;
            }
        }
        fail('409: 同时操作较多，请稍后重试');
    }
    catch (e) {
        return error(e);
    }
    finally {
        await releaseRejectedWriteBody(req);
    }
}
