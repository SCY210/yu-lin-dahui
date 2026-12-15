import { z } from 'zod';
import type { AppUser } from './auth';
import { acknowledgeAccountNotice, noticeContent } from './domain/notice-gate';
import { friendSignupCreatesGuest } from './domain/friend-signup';
import { reserveDailyCreation } from './rate-limit';
import { replayWithLedger } from './domain/realm-rating';
import { scoreReplayCache, sharedRealmLedger, sharedHistoryValidUntil } from './club-view-shared';
import { usesUnchangedRatings } from './club-write-scope';
import { loadClubStateForWrite } from './club-maintenance';
import { save, committed, raw } from './store';
import { apply, authorized, digest } from './domain/commands';
import { fail } from './domain/types';
import { leaderboard, replayRating } from './domain/ranking';
import { clubReminderStatements } from './reminder-store';
import { petAttackStatements } from './pet-attack-store';
import { canRebaseLineupWrite } from './lineup-write';
import { reconcileAutomaticCoins } from './domain/automatic-coins';
import { seekingDuel } from './pet-duel-seeking';
import { member, petSelfActions } from './domain/pets';
import { manualExpire, petBattleInput } from './domain/pet-battle';
import { manualOpenMs } from './domain/pet-manual-battle';
import { advancePetRaid } from './domain/pet-raid';

/** 笑纳礼物 and the 额外加分 notice only add ids to the member's own read list, so a page loaded before someone else's
 * change may still save them; refusing them as stale made the same 赏赐 pop up again on the next visit. */
const readReceipts=['giftSeen','bonusSeen'];
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
/** What the Worker hands over after checking the sign-in, the rate limits and the body (app/api/club/route.ts). */
type SoulReleaseReceipt={warehouseRefilled?:boolean;refund?:number};
export type ClubWriteBody = { action: string; payload?: unknown; requestId: string; revision?: number; actor?: string };

/** One club write (POST /api/club): apply the action to the latest state and save it, retrying when another write won
 * the revision. Runs in the club's ClubReader (lib/club-reader.ts writeViaClubReader), whose decoded state of the latest
 * revision stays warm, or in the Worker when there is no ClubReader or it failed. Errors are thrown; the caller turns
 * them into the usual error response. `url` is the request's, for the localhost-only setup actions. */
export async function clubWrite(user: AppUser, body: ClubWriteBody, url: string): Promise<Response> {
    const key = user.userId + ':' + body.requestId;
    const rebaseLineup = canRebaseLineupWrite(body.action, body.payload);
    const creationAction=body.action==='friendSignup'&&friendSignupCreatesGuest(body.payload)?'friend':body.action;
    for (let attempt = 0; attempt < 5; attempt++) {
        // 常驻对象里用已经解码、维护好的这一版（只读），复制一份来改，省掉整个宗门的读取和解码
        const { state: s, previous } = await loadClubStateForWrite(body.action,body.payload);
        // 每次尝试持有独立的回放缓存。录分后和推进场地后，分别按实际对局及时间校验可复用段。
        let settlementKey: string | undefined;
        let soulRelease: SoulReleaseReceipt | undefined;
        const replay = body.action === 'score' ? scoreReplayCache() : undefined;
        let a = s.accounts.find(a => a.id === user.userId);
        if (await committed(key))
            return response({ ok: true, duplicate: true });
        if (body.action === 'initialize' || body.action === 'join') {
            if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))
                fail('403: 请联系宗主、副宗主或长老创建账号，网站不开放自行注册');
            const p = z.object({ name: z.string().trim().min(1).max(150), invite: z.string().min(8).max(100) }).parse(body.payload);
            if (a)
                return response({ ok: true });
            if (body.action === 'initialize' && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))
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
            if(body.action==='acknowledgeActivityNotice')acknowledgeAccountNotice(s,a,body.payload,Date.now(),await noticeContent());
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

            if (!rebaseLineup && ![...readReceipts, 'register', 'cancel', 'courtRegister', 'courtCancel', 'friend', 'friendSignup', 'profile', 'shuttleVote', 'pointsModeVote', 'feePaid', 'treasureRedeem', 'treasureRedPacketGrab', 'frameDraw', 'frameSell', 'frameUpgrade', 'frameEquip', 'talismanBuy', 'talismanUse', ...petSelfActions].includes(body.action) && body.revision !== s.revision)
                fail('409: 数据已更新，请刷新后重试');
            // Domain replay keys come from the authenticated write envelope, never a client-selected payload key.
            const payload = ['treasureGrant','treasureGiftPack','treasureLottery','treasureRedPacket','treasureRedPacketGrab','treasureRedeem','frameDraw','frameSell','frameUpgrade','talismanBuy','petClaim','petSupportEggs','petPillBuy','petEggBuy','petBattle','petBotBattle','petRaidHit','petDuelInvite','petPotion','petPotionBuy','petBuff','petWisdomBuy','petSkillUp','petArtLearn','petRope','petWard','petRansom','petQuicken','petFruitBuy','petPeachBuy','petPeachFeed','petNature','petBreak','petFeed','petEggSell','petSoulRelease'].includes(body.action) && body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
                ? { ...body.payload, requestId: body.requestId } : body.payload;
            // 匹配期间不能被揍: the one looking for a duel in the lobby cannot be attacked meanwhile
            if (body.action === 'petBattle' && await seekingDuel(String((payload as {targetId?:unknown}).targetId ?? '')))
                fail('409: 对方正在匹配约战，稍后再来');
            const now = Date.now();
            const playerId = a.playerId;
            const pending = body.action === 'petBattle' ? s.players.find(p=>p.id===playerId)?.pets?.manual : undefined;
            // 房间没有及时结算时，上一场的结果不能因为下一场不符合出战条件而回滚。
            // 与房间使用同一结算键，提交后重新读取并校验本次出征，不消耗新请求的编号。
            if (pending && now >= pending.at + manualOpenMs) {
                authorized(a, body.action);
                petBattleInput.parse(payload);
                advancePetRaid(s, now);
                manualExpire(s, member(s,a,'斗法'), now);
                settlementKey = 'pet-manual:' + pending.id;
            } else {
                // 同一次请求在同一个时间点只读未改动的战绩。重试必须重新获取快照。
                const needsGames = body.action==='petHeal'||body.action==='petBattle'||body.action==='petBotBattle'||body.action==='petRaidHit'||body.action==='petDuelInvite'||body.action==='petDuelAnswer';
                const petLedger = needsGames && Object.isFrozen(previous) ? sharedRealmLedger(previous,now) : undefined;
                const auditStart = s.audits.length;
                const preview = await apply(s, a, body.action, payload, now, replay, petLedger);
                if(body.action==='petSoulRelease')soulRelease=s.audits.slice(auditStart).find(audit=>audit.action==='petSoulRelease')?.changes as SoulReleaseReceipt | undefined;
                if (body.action === 'historyPreview' && preview)
                    return response({ preview: { input: body.payload, leaderboard: leaderboard(preview, z.object({ season: z.string() }).parse(body.payload).season), ratingHistory: replayRating(preview) } });
            }
            }
        }
        try {
            // 这些操作的比赛、修为和账号不变。羽币仍按本次操作后的灵宠、账本和当前时间逐项核对。
            const tick = Date.now();
            const independent = usesUnchangedRatings(body.action);
            const ledger = replay && s.settings.automaticCoins ? replayWithLedger(s, tick, replay).ledger
                : independent && Object.isFrozen(previous) ? sharedRealmLedger(previous, tick) : undefined;
            const adjusted = reconcileAutomaticCoins(s, tick, ledger);
            const checked = !adjusted && ledger && Object.isFrozen(previous)
                ? {from:tick,until:sharedHistoryValidUntil(s,tick)} : undefined;
            if (settlementKey) {
                await save(s, settlementKey, previous, petAttackStatements(s, previous, a!.playerId), [], checked);
                continue;
            }
            const notices = clubReminderStatements(s, previous, a!.id, key, body.action);
            if (body.action === 'petBattle') notices.push(...petAttackStatements(s, previous, a!.playerId));
            await save(s, key, previous, notices, [], checked);
            if(body.action==='petPracticeStart'){
                const fullAt=s.players.find(p=>p.id===a!.playerId)?.pets?.practiceFullAt;
                return response({ok:true,revision:s.revision,practiceFullAt:fullAt,serverNow:Date.now()});
            }
            return response({ ok: true, revision: s.revision, ...(soulRelease?.warehouseRefilled===true?{warehouseRefilled:true}:{}), ...(soulRelease?.refund!==undefined?{soulReleaseCoins:soulRelease.refund}:{}) });
        }
        catch (e) {
            if (String(e).includes('UNIQUE constraint failed: commits') && attempt < 4) {
                // the same request already saved (sent again while the first attempt was still running): answer as a duplicate, not as a conflict
                if (await committed(key))
                    return response({ ok: true, duplicate: true });
                if (!rebaseLineup && !['acknowledgeActivityNotice', ...readReceipts, 'register', 'cancel', 'courtRegister', 'courtCancel', 'join', 'initialize', 'friend', 'friendSignup', 'profile', 'shuttleVote', 'pointsModeVote', 'feePaid', 'treasureRedeem', 'treasureRedPacketGrab', 'frameDraw', 'frameSell', 'frameUpgrade', 'frameEquip', 'talismanBuy', 'talismanUse', ...petSelfActions].includes(body.action))
                    fail('409: 其他副宗主刚刚保存了变更，请刷新重试');
                continue;
            }
            throw e;
        }
    }
    fail('409: 同时操作较多，请稍后重试');
}
