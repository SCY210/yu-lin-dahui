import {applyParticipation} from './participation-commands';
import {applyBookingCancellation} from './booking-cancel';
import {applyBookingClaim} from './booking-claims';
import {applyFriendSignup} from './friend-signup';
import {activityAcknowledgementInput} from './activity-acknowledgement';
import {applyTreasure,isTreasureAction} from './treasure-shop';
import {applyFrames,isFrameAction} from './avatar-frames';
import {applyTalismans,isTalismanAction} from './talismans';
import {applyPets,isPetAction} from './pets';
import {applyPetBattle,fruitHeal} from './pet-battle';
import {applyPetDuel} from './pet-duel';
import {advancePetRaid,applyPetRaid} from './pet-raid';
import {advancePetCup,applyPetCup} from './pet-cup';
import {applyPetSkills} from './pet-skills';
import {applyBond,isBondAction} from './bonds';
import {applyPairingOdds} from './pairing-odds';
import {applyApartPairs} from './apart-pairs';
import {applyBounty} from './bounties';
import {applyDuels,duelActions} from './duels';
import {recordCancellation} from './cancellations';
import {clearFilledPointsWaiting} from './points-attendance';
import {applyPointsSession} from './points-session-commands';
import {applyTournament,arrangeFixtures,advanceAfterGroups} from './tournament-commands';
import {newTournament,assertTournamentScore,matchRule,categoryFits,categoryName} from './tournament';
/** The automatic title, naming a competition's category (10月31日 · 混双比赛). */
const autoTitle=(e:Event)=>automaticEventTitle(e.start,eventFormat(e),e.tournament?categoryName(e.tournament,eventFormat(e)==='singles'):undefined);
import {automaticEventTitle,eventFormat,isPractice,teamSize} from './match-format';
import {editReason} from './edit-reason';
import { parseDomainCommand } from './command-contract';
import {assertFullProfileEditable} from './profile-permissions';
import { markRanked } from './all-ranked';
import {canEnableEventRanking,eventRankingEnabled,changeEventRanking} from './event-ranking';
import { applyLivePlay, finishLiveMatch } from './live-play';
import {advanceScheduledCourts,reconcileScoredRound} from './scheduled-courts';
import {applyScheduling} from './scheduling-commands';
import {applyLiveLineup} from './live-lineup';
import {applyNoShow} from './no-show';
import {applyBonusSeen} from './bonus-notices';
import {scoreConflict,scoreGames} from './score-conflict';
import {applyGuestLevel} from './guest-commands';
import {applyGuestFriends} from './guest-friends';
import {isGuest} from './guests';
import { initialSignupDeadline, signupClosed, signupCloseHours, eventStatusAt } from './event-lifecycle';
import { blockedWordsInput, normalizeBlockedWords, restoreMaskedEdits } from './blocked-words';
import { assertPlayerMutable, assertAccountMutable, clubOwnerId, isClubOwner } from './ownership';
import { z } from 'zod';
import { pointGrantInput } from './point-grants';
import { upgradeActivitySignups } from './event-merge';
import { applyCourtSignup } from './court-commands';
import { applyExtraPlaces, isCourt } from './extra-places';
import {duplicateSignupMessage,hasSignupOverlap} from './signup-conflicts';
import { bookingRows, bookingOccupancy, promoteEvent, promoteLegacy } from './booking-signups';
import { bookingParts, continuesCourt, retimeBooking, setBookingParts, setPartAdvancer, syncBookingClaims } from './booking-advancers';
import { fail, month, type State, type Account, type Event } from './types';
import { propose, validateRound, readyIds } from './grouping';
import { usesAutomaticAttendance, archiveDefaultAttendance } from './attendance';
import { cancellationDeadline, cancellationNeedsApproval } from './cancellation';
import { calculateSettlement, calculateSettlementPreview } from './money';
import { sameSettlement } from './settlement-state';
import { replayWithLedger, type RealmReplayCache, type RealmLedger } from './realm-rating';
import { validScore, replayRating, applyRatingReplay } from './ranking';
import { eventGamePoints, eventScoreRules } from './game-points';
import { applySocial, memberSocialActions } from './social-commands';
import { applyShuttles } from './shuttles';
import {applyDinner} from './dinner';
import { applyFeePayments, feeContact, unpaidBills } from './fee-payments';
import { applyPointsPlan, defaultPointsMinutes } from './points-plan';
import { defaultRoundMinutes } from './points-window';
import { applyPointsChoice } from './points-choice';
import { applyLockedPairs } from './locked-pair-commands';
import { fixedPartnerTeams, proposeFixed } from './fixed-partners';
import { decorateMatch } from './play';
import {canEnterUnstartedScore,scoreEntryStart} from './score-entry';
import {isPlannedLineup,pendingMatchLineup,swapRoundPlayers} from './round-lineup';
import { findVenue } from '../venues';
import { authorizeEventAction, isEventAction, canManageEvent } from './permissions';
import { businessTimestamp as time } from './timestamp';
import { canManageMembers } from './member-managers';
import { duplicateGuestSignup } from './guest-names';
const id = () => crypto.randomUUID();
const text = z.string().trim().min(1).max(150), pid = z.string().min(1).max(100), cents = z.number().int().min(0).max(100000000), reason = editReason, mode = z.enum(['equal', 'duration', 'interval']);
const rulesSchema = z.object({ win: z.number().int().min(0).max(100), loss: z.number().int().min(-100).max(100), minimum: z.number().int().min(0).max(500), cap: z.number().int().min(0).max(500), target: z.number().int().min(1).max(100), ceiling: z.number().int().min(1).max(150), lead: z.number().int().min(1).max(10), k: z.number().min(1).max(128), algorithm: z.literal('doubles-elo-v1') });
export async function digest(v: string) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))).map(x => x.toString(16).padStart(2, '0')).join(''); }
/** Testers manage recorded friends with administrators (docs/TESTER_MEMBER_MANAGEMENT.md). */
const guestFriendActions = ['guestFriendMerge', 'guestFriendEdit', 'guestFriendHide'];
export function authorized(a: Account, action: string) { if (!['bonusSeen', 'guestLevel', 'guestGender', 'noShow', 'noShowArrived', 'register', 'cancel', 'courtRegister', 'courtCancel', 'courtMoveQueue', 'friend', 'friendSignup', 'event', 'shuttleVote', 'dinnerJoin', 'dinnerBill', 'dinnerBillRemove', 'dinnerShare', 'dinnerSharePaid', 'pointsModeVote', 'feePaid', 'feeTransferPaid', 'feePayeeRemove', 'bountyRespond', 'bountySettings', ...duelActions, ...memberSocialActions].includes(action) && !isTreasureAction(action) && !isFrameAction(action) && !isTalismanAction(action) && !isPetAction(action) && !isBondAction(action) && !isEventAction(action) && !(guestFriendActions.includes(action) && canManageMembers(a)) && a.role !== 'admin')
    fail('403: 仅副宗主可以执行此操作'); }
const schemas = {
    grantPoints: pointGrantInput,
    profile: z.object({ name: text, playerId: pid.optional() }), friend: z.object({ name: text }),
    event: z.object({ ranked:z.boolean().optional(), tournament:z.boolean().optional(), /** A competition's category (lib/domain/tournament.ts); open singles has none. */category:z.enum(['mens-singles','mens-doubles','mixed-doubles']).optional(), title: text.optional(), matchFormat:z.enum(['singles','doubles','practice']).default('doubles'), gamePoints:z.union([z.literal(15),z.literal(21)]).optional(), start: time, end: time, venue: text, address: z.string().max(300), capacity: z.number().int().min(1).max(500), practiceShuttleCents:cents.optional(), practiceBallCount:z.number().int().min(0).max(10000).optional(), signupDeadline: time.optional(), cancelDeadline: time, note: z.string().max(2000), status: z.enum(['draft', 'open']), bookings: z.array(z.object({ name: text, start: time, end: time, pricing: z.enum(['hourly', 'total']), cents, signupCapacity: z.number().int().min(1).max(500).optional(), advancedBy: pid.optional(), handovers: z.array(z.object({ at: time, advancedBy: pid.optional() })).min(1).max(20).optional() })).min(1).max(20), /** 预先接龙 (docs/court-signup.md): who each court row signs up for its time once the activity exists. */presign: z.array(z.object({ name: text, start: time, end: time, playerIds: z.array(pid).min(1).max(30) })).max(20).optional(), practiceBallBy: pid.optional() }),
    eventStatus: z.object({ eventId: pid, status: z.enum(['draft', 'open', 'locked', 'live', 'ended', 'cancelled']) }),
    deleteEvent: z.object({ eventId: pid, reason }), restoreEvent: z.object({ eventId: pid, reason }),
    eventRanking: z.object({eventId:pid,ranked:z.boolean(),expectedRanked:z.boolean()}),
    eventEdit: z.object({ eventId: pid, title: text.optional(), /** Go back to the automatic name (date and type). */autoTitle: z.boolean().optional(), gamePoints:z.union([z.literal(15),z.literal(21)]).optional(), matchFormat:z.enum(['singles','doubles','practice']).optional(), practiceShuttleCents:cents.optional(), venue: text, address: z.string().max(300), capacity: z.number().int().min(1).max(500), signupDeadline: time.optional(), cancelDeadline: time, note: z.string().max(2000), reason }),
    booking: z.object({ eventId: pid, name: text, start: time, end: time, pricing: z.enum(['hourly', 'total']), cents, signupCapacity: z.number().int().min(1).max(500).optional(), venue: text.optional(), address: z.string().max(300).optional(), advancedBy: pid.optional(), handovers: z.array(z.object({ at: time, advancedBy: pid.optional() })).max(20).optional(), reason }), bookingEdit: z.object({ bookingId: pid, name: text, start: time, end: time, pricing: z.enum(['hourly', 'total']), cents, signupCapacity: z.number().int().min(1).max(500).optional(), venue: text.optional(), address: z.string().max(300).optional(), advancedBy: pid.optional(), handovers: z.array(z.object({ at: time, advancedBy: pid.optional() })).max(20).optional(), reason }),
    register: z.object({ ...activityAcknowledgementInput, eventId: pid, playerId: pid, arrival: time, departure: time, note: z.string().max(500) }), cancel: z.object({ eventId: pid, playerId: pid, reason }),
    moveQueue: z.object({ eventId: pid, playerId: pid, beforePlayerId: pid, reason }),
    attendance: z.object({ eventId: pid, playerId: pid, at: time, state: z.enum(['ready', 'paused', 'left']) }),
    attendanceEdit: z.object({ attendanceId: pid, start: time, end: time.nullable(), reason }),
    generate: z.object({ eventId: pid, usePointsWindow: z.boolean().optional(), at: time, duration: z.number().int().min(5).max(90), seed: z.number().int().min(1).max(2147483647) }),
    swap: z.object({ roundId: pid, p1: pid, p2: pid, expectedLineup:z.array(z.object({id:pid,a:z.array(pid).min(1).max(2),b:z.array(pid).min(1).max(2)})).max(500).optional() }), moveCourt: z.object({ matchId: pid, courtId: pid }), lock: z.object({ matchId: pid, locked: z.boolean() }), publish: z.object({ roundId: pid }), start: z.object({ roundId: pid, at: time, monthly: z.boolean(), elo: z.boolean(), friendly: z.boolean().optional() }), cancelRound: z.object({ roundId: pid, reason }),
    score: z.object({ matchId: pid, expectedA:z.array(pid).min(1).max(2).optional(), expectedB:z.array(pid).min(1).max(2).optional(), expectedGames:scoreGames.max(3).optional(), a: z.number().int().min(0).max(150), b: z.number().int().min(0).max(150), end: time.optional(), reason, games: z.array(z.object({ a: z.number().int().min(0).max(150), b: z.number().int().min(0).max(150) })).min(1).max(3).optional() }), void: z.object({ matchId: pid, reason, status: z.enum(['cancelled', 'forfeit']) }), restoreMatch: z.object({ matchId: pid, reason, a: z.number().int().min(0).max(150).optional(), b: z.number().int().min(0).max(150).optional() }), matchScoring: z.object({ matchId: pid, monthly: z.boolean(), elo: z.boolean(), reason }),
    cost: z.object({ eventId: pid, type: z.enum(['ball', 'other']), name: text, pricing: z.enum(['tube', 'unit', 'total']), cents, tubeCount: z.number().int().min(1).max(100).default(1), used: z.number().int().min(0).max(10000), start: time.nullable(), end: time.nullable(), bearer: z.enum(['members', 'subsidy']), advancedBy: pid.optional(), reason }),
    feeAdvance: z.object({ eventId: pid, itemId: pid, advancedBy: pid, at: time.optional(), reason }),
    costOverride: z.object({ costId: pid, reason, segments: z.array(z.object({ start: time, end: time, cents })).min(1).max(100) }),
    bookingBearer: z.object({ bookingId: pid, bearer: z.enum(['members', 'subsidy']), reason }), deleteCost: z.object({ costId: pid, reason }), modes: z.object({ eventId: pid, courtMode: mode, ballMode: mode, reason }),
    exemption: z.object({ eventId: pid, playerId: pid, type: z.enum(['court', 'ball']), mode: z.enum(['none', 'redistribute', 'subsidy']), reason }),
    // Either a member collects for everyone, or none: everyone pays the advancers directly (docs/FEE_PAGE.md).
    feeRecipient: z.union([z.object({ eventId: pid, playerId: pid, name: z.string().trim().min(1).max(80).optional(), phone: z.string().trim().min(5).max(40).regex(/^\+?[\d ()-]+$/, '电话号码只可包含数字、区号及常用分隔符').refine(v => v.replace(/\D/g, '').length >= 5 && v.replace(/\D/g, '').length <= 20, '请检查电话号码'), reason }), z.object({ eventId: pid, none: z.literal(true), reason })]),
    notifyFees: z.object({ eventId: pid, settlementId: pid, reason }),
    feePayeeRemove: z.object({ payeeId: pid, reason }),
    settle: z.object({ eventId: pid, confirmed: z.boolean(), reason }),
    settleRevoke: z.object({ eventId: pid, settlementId: pid, reason }),
    feeUpdateIgnore: z.object({ eventId: pid, settlementId: pid, fingerprint: z.string().regex(/^[0-9a-f]{16}$/).nullable(), reason }),
    blockedWords: blockedWordsInput,
    settings: z.object({ name: text, invite: z.string().max(100).refine(v => v === '' || v.length >= 8, '邀请码至少8位，或留空保留'), rules: rulesSchema }), rating: z.object({ playerId: pid, value: z.number().min(0).max(4000).optional(), enabled: z.boolean(), reason }), role: z.object({ accountId: pid, role: z.enum(['admin', 'member']), reason }), simulationAccess: z.object({ accountId: pid, enabled: z.boolean(), reason }).strict(),
    historyPreview: z.object({ season: z.string().regex(/^\d{4}-\d{2}$/), rules: rulesSchema }), historyRules: z.object({ season: z.string().regex(/^\d{4}-\d{2}$/), rules: rulesSchema, reason }),
};
export async function apply(s: State, a: Account, action: string, input: unknown, now: number, scoreCache?: RealmReplayCache, petLedger?: RealmLedger) {
    if(action==='bookingClaim'){applyBookingClaim(s,a,action,input,now);return null;}
    authorized(a, action);
    input = restoreMaskedEdits(s, a, action, input);
    if(applyBookingCancellation(s,a,action,input,now))return null;
    if(applyTreasure(s,a,action,input,now)) return null;
    if(applyFrames(s,a,action,input,now)) return null;
    if(applyTalismans(s,a,action,input,now)) return null;
    // 首领战: what the clock has decided (a go ended, a boss fell) counts before any pet action sees the pets
    if(action.startsWith('pet')){advancePetRaid(s,now);advancePetCup(s,now)}
    if(action==='petCare'){fruitHeal(s,a,(input as {petId?:unknown}|null)?.petId,now,()=>applyPets(s,a,action,input,now));return null}
    if(applyPets(s,a,action,input,now)) return null;
    if(applyPetBattle(s,a,action,input,now,petLedger)) return null;
    if(applyPetDuel(s,a,action,input,now,petLedger)) return null;
    if(applyPetRaid(s,a,action,input,now,petLedger)) return null;
    if(applyPetCup(s,a,action,input,now)) return null;
    if(applyPetSkills(s,a,action,input,now)) return null;
    if(applyBond(s,a,action,input)) return null;
    if(applyPairingOdds(s,a,action,input,now)) return null;
    if(applyApartPairs(s,a,action,input,now)) return null;
    if(applyLockedPairs(s,a,action,input,now)) return null;
    if(applyBounty(s,a,action,input,now)) return null;
    if(applyDuels(s,a,action,input,now)) return null;
    if(applyParticipation(s,a,action,input,now)) return null;
    if(await applyPointsSession(s,a,action,input,now,apply)) return null;
    if (await applyTournament(s, a, action, input, now)) return null;
    if (await applyScheduling(s, a, action, input, now))
        return null;
    if (await applyLiveLineup(s, a, action, input, now))
        return null;
    if (await applyNoShow(s, a, action, input, now))
        return null;
    if (await applyBonusSeen(s, a, action, input))
        return null;
    if (await applyGuestLevel(s, a, action, input, now))
        return null;
    if (await applyGuestFriends(s, a, action, input, now))
        return null;
    if (await applyLivePlay(s, a, action, input, now))
        return null;
    if (await applyFriendSignup(s, a, action, input, now))
        return null;
    if (await applyExtraPlaces(s, a, action, input, now))
        return null;
    if (await applyCourtSignup(s, a, action, input, now))
        return null;
    if (await applyPointsChoice(s, a, action, input, now))
        return null;
    if (await applyPointsPlan(s, a, action, input, now,apply))
        return null;
    if(applyDinner(s,a,action,input,now)) return null;
    if (await applyShuttles(s, a, action, input, now))
        return null;
    if (await applyFeePayments(s, a, action, input, now))
        return null;
    if (await applySocial(s, a, action, input, now))
        return null;
    const command = parseDomainCommand(schemas, action, input);
    if (!command)
        fail('未知操作');
    const p: Record<string, unknown> = command.payload;
    authorizeEventAction(s, a, action, p);
    if (command.action === 'settings' || command.action === 'historyRules' || command.action === 'historyPreview')
        command.payload.rules.minimum = 0;
    if (command.action === 'event' || command.action === 'eventEdit' || command.action === 'booking' || command.action === 'bookingEdit') {
        const venue = command.payload.venue ? findVenue(command.payload.venue) : undefined;
        if (venue) {
            command.payload.venue = venue.name;
            command.payload.address = venue.address;
        }
    }
    const before = ['score', 'void', 'restoreMatch', 'matchScoring', 'historyRules', 'rating', 'attendanceEdit'].includes(action) ? { matches: structuredClone(s.matches.filter(m => m.id === p.matchId)), attendance: structuredClone(s.attendance.filter(a => a.id === p.attendanceId)), seasons: structuredClone(s.seasons.filter(x => x.id === p.season)), players: structuredClone(s.players.filter(x => x.id === p.playerId)) } : undefined;
    const event = (e: string) => s.events.find(x => x.id === e && x.deletedAt === undefined) ?? fail('活动不存在或已删除');
    const player = (p: string) => s.players.find(x => x.id === p) ?? fail('参赛者不存在');
    const own = (p: string) => { if (a.role !== 'admin' && player(p).ownerId !== a.id)
        fail('403: 只能管理自己及自己代报的朋友'); };
    const reg = (e: string, p: string) => s.registrations.find(r => r.eventId === e && r.playerId === p) ?? fail('未找到报名');
    const round = (r: string) => s.rounds.find(x => x.id === r) ?? fail('轮次不存在');
    switch (command.action) {
        case 'grantPoints': {
            const p = command.payload;
            if(isGuest(s,p.playerId))fail('临时来宾不累计积分或修为');
            if (!isClubOwner(s, a))
                fail('403: 只有宗主可以调整积分或修为');
            if (!player(p.playerId).enabled)
                fail('该球友已停用，不能调整积分或修为');
            break;
        }
        case 'profile': {
            const p = command.payload;
            const target = p.playerId ?? a.playerId;
            assertPlayerMutable(s, a, target);
            assertFullProfileEditable(s,target,a);
            player(target).name = p.name;
            break;
        }
        case 'friend': fail('不再创建朋友档案，请在活动中添加临时来宾');
        case 'event': {
            const p = command.payload;
            if (p.end <= p.start || p.cancelDeadline > p.end)
                fail('请检查活动起止时间');
            for (const b of p.bookings)
                checkBooking(p, b);
            for (const b of p.bookings) {
                // A court nobody has claimed yet is saved without a booker (待认领, docs/BOOKING_CLAIMS.md).
                if (b.advancedBy !== undefined)
                    assertAdvancer(s, b.advancedBy, '请为每个场地时段选择约场的球友');
                assertHandovers(s, b);
            }
            if ((p.practiceBallCount ?? 0) > 0)
                assertAdvancer(s, p.practiceBallBy, '请选择练球用球是谁的');
            if(p.ranked===true&&!canEnableEventRanking(s,a))fail('403: 只有宗主、副宗主和长老可以创建积分赛');
            if(p.ranked===true&&p.matchFormat==='practice')fail('练球活动不能开启积分赛');
            if(p.tournament&&p.matchFormat==='practice')fail('比赛只能选择单打或双打');
            if(p.matchFormat==='practice'&&!p.note.trim())fail('请填写本次具体练习内容');
            const { bookings, presign, practiceShuttleCents, practiceBallCount, practiceBallBy, tournament, category, ...details } = p;
            const e: Event = { ...details, title:details.title??automaticEventTitle(p.start,p.matchFormat),automaticTitle:!details.title, signupDeadline: initialSignupDeadline(p.start, now), cancelDeadline: cancellationDeadline(p), id: id(), creatorId: a.id, ranked:p.matchFormat!=='practice'&&(p.ranked??canEnableEventRanking(s,a)), attendanceMode: 'automatic', courtMode: 'interval', ballMode: 'interval' };
            if(e.gamePoints!==15||tournament||isPractice(e))delete e.gamePoints;
            if(isPractice(e))e.practiceShuttleCents=practiceShuttleCents??200;
            else e.pointsPlan = { start: e.start, end: e.start + defaultPointsMinutes(e) * 60000, roundMinutes: defaultRoundMinutes(e) };
            if(tournament){e.tournament=newTournament();if(category){if(!categoryFits(category,p.matchFormat==='singles'))fail('项目与单打 / 双打不一致');e.tournament.category=category}if(e.automaticTitle)e.title=autoTitle(e);delete e.pointsPlan}
            // New activities record who advanced every court slot and expense (docs/FEE_ADVANCES.md).
            e.feeAdvances = true;
            s.events.push(e);
            if(isPractice(e)&&(practiceBallCount??0)>0)s.costs.push({id:id(),eventId:e.id,type:'ball',name:'练球用球',pricing:'unit',cents:e.practiceShuttleCents!,tubeCount:1,used:practiceBallCount!,start:null,end:null,bearer:'members',advancedBy:practiceBallBy});
            for (const b of bookings)
                s.bookings.push(tidyParts({ ...b, signupCapacity: b.signupCapacity ?? e.capacity, id: id(), eventId: e.id }));
            // 预先接龙 (docs/court-signup.md): the creator signs these players up for each court row's own time, in order, as
            // ordinary signups by the organiser (past the limit they wait); the activity is created only if all of them fit the rules.
            if (presign?.length && tournament)
                fail('比赛用整场报名，不能按场地预先接龙');
            for (const row of presign ?? []) {
                const b = s.bookings.find(x => x.eventId === e.id && x.name.trim() === row.name.trim() && x.start <= row.start && x.end >= row.end) ?? fail('预先接龙的场地时段不存在：' + row.name);
                for (const playerId of [...new Set(row.playerIds)]) {
                    try { await applyCourtSignup(s, a, 'courtRegister', { bookingId: b.id, playerId, arrival: row.start, departure: row.end, note: '' }, now, { crossCourt: false }); }
                    catch (error) { fail('预先接龙 · ' + (s.players.find(x => x.id === playerId)?.name ?? '道友') + '：' + (error instanceof Error ? error.message.replace(/^\d{3}: /, '') : '无法接龙')); }
                }
            }
            // With every row placed, anyone over a court's limit may still fit another court of the same venue (候补跨场地递补).
            if (presign?.length)
                promoteEvent(s, e, now);
            break;
        }
        case 'eventStatus': {
            const p = command.payload;
            const e = event(p.eventId);
            if (p.status === 'cancelled' && s.matches.some(m => m.eventId === e.id && m.status === 'playing'))
                fail('请先结束或作废进行中的比赛');
            if (p.status === 'cancelled' && e.status !== 'cancelled')
                for (const r of s.registrations.filter(r => r.eventId === e.id && r.status === 'confirmed'))
                    archiveDefaultAttendance(s, e, r.playerId, now);
            e.status = p.status;
            break;
        }
        case 'deleteEvent': {
            const p = command.payload;
            const e = s.events.find(e => e.id === p.eventId)!;
            if (e.deletedAt !== undefined)
                return null;
            if (s.matches.some(m => m.eventId === e.id && m.status === 'playing'))
                fail('请先结束或作废正在进行的比赛，再删除活动');
            e.deletedAt = now;
            e.deletedBy = a.id;
            break;
        }
        case 'restoreEvent': {
            const p = command.payload;
            const e = s.events.find(e => e.id === p.eventId)!;
            if (e.deletedAt === undefined)
                return null;
            if (e.mergedInto)
                upgradeActivitySignups(s, e);
            delete e.deletedAt;
            delete e.deletedBy;
            break;
        }
        case 'eventRanking': {
            const p=command.payload;changeEventRanking(s,a,event(p.eventId),p.ranked,p.expectedRanked,now);break;
        }
        case 'eventEdit': {
            const p = command.payload;
            const e = event(p.eventId), titleBefore = e.title;
            if(e.tournament&&p.matchFormat&&p.matchFormat!==eventFormat(e))fail('赛事类型创建后不能修改');
            if((p.matchFormat??eventFormat(e))==='practice'&&!p.note.trim())fail('请填写本次具体练习内容');
            if (p.capacity < s.registrations.filter(r => r.eventId === e.id && r.status === 'confirmed' && !r.bookingSignups).length)
                fail('上限不能低于当前正式人数，请先调整报名名单');
            if(p.matchFormat&&p.matchFormat!==eventFormat(e)){if(s.matches.some(m=>m.eventId===e.id&&m.status!=='cancelled'))fail('已有分组或比赛，不能更改活动类型');e.matchFormat=p.matchFormat;e.automaticTitle=true;e.pointsChoice=undefined;e.livePlay=undefined;e.pointsPlan=undefined;e.playMode='balanced';e.identityMode='off';}
            if(isPractice(e))e.practiceShuttleCents=p.practiceShuttleCents??e.practiceShuttleCents??200;
            if(p.gamePoints!==undefined&&p.gamePoints!==eventGamePoints(e)){
                if(e.tournament)fail('比赛的分制请在赛制设置里调整');
                if(s.matches.some(m=>m.eventId===e.id&&m.status==='complete'))fail('已有比分，不能更改分制');
                const before=defaultRoundMinutes(e);
                if(p.gamePoints===15)e.gamePoints=15;else delete e.gamePoints;
                // A round length nobody has planned or changed follows the new game length.
                if(e.pointsPlan&&!e.pointsPlan.generatedAt&&e.pointsPlan.roundMinutes===before)e.pointsPlan.roundMinutes=defaultRoundMinutes(e);
            }
            if(isPractice(e))delete e.gamePoints;
            // A new name is kept from now on; autoTitle goes back to the name made from the date and type (活动管理, docs/EVENT_MANAGE.md).
            const renamed = !p.autoTitle && p.title !== undefined && p.title !== titleBefore;
            if (p.autoTitle) e.automaticTitle = true; else if (renamed) e.automaticTitle = false;
            Object.assign(e, { title: renamed ? p.title : e.automaticTitle ? autoTitle(e) : e.title, venue: p.venue, address: p.address, capacity: p.capacity, cancelDeadline: cancellationDeadline(e), note: p.note });
            promote(s, e, now);
            break;
        }
        case 'booking': {
            const p = command.payload;
            const e = event(p.eventId);
            if (p.end <= p.start)
                fail('结束必须晚于开始');
            if (s.bookings.filter(b => b.eventId === e.id).length >= 100)
                fail('每次活动最多100个场地时段');
            if (p.advancedBy !== undefined)
                assertAdvancer(s, p.advancedBy, '请选择这个场地时段是谁约的');
            assertHandovers(s, p);
            if (s.bookings.some(b => b.eventId === e.id && b.name === p.name && (b.venue ?? e.venue) === (p.venue ?? e.venue) && b.start < p.end && b.end > p.start))
                fail('同一场地预约时段不能重叠');
            // The same court right before or after an existing slot extends it, so it keeps one sign-up list; the new part's
            // booker becomes a handover; a part nobody has claimed yet is a handover without a booker.
            const earlier = s.bookings.find(b => b.eventId === e.id && continuesCourt(b, p, e.venue));
            const later = s.bookings.find(b => b.eventId === e.id && continuesCourt(p, b, e.venue));
            const joined = earlier ?? later;
            if (joined) {
                const parts = earlier ? [...bookingParts(joined), ...bookingParts(p)] : [...bookingParts(p), ...bookingParts(joined)];
                joined.start = Math.min(joined.start, p.start);
                joined.end = Math.max(joined.end, p.end);
                setBookingParts(joined, parts);
                syncBookingClaims(joined);
            }
            else
                s.bookings.push(tidyParts({ ...p, signupCapacity: p.signupCapacity ?? e.capacity, id: id() }));
            const previousStart=e.start;
            e.start = Math.min(e.start, p.start);
            if(e.start!==previousStart)e.signupDeadline=Math.min(Number.isFinite(e.signupDeadline)?e.signupDeadline:Infinity,initialSignupDeadline(e.start,now));
            e.end = Math.max(e.end, p.end);
            e.cancelDeadline = cancellationDeadline(e);
            if(e.automaticTitle)e.title=autoTitle(e);
            // A new court takes waiting signups of the same venue whose time it holds (候补跨场地递补).
            promoteEvent(s, e, now);
            break;
        }
        case 'bookingEdit': {
            const p = command.payload;
            const b = s.bookings.find(x => x.id === p.bookingId && isCourt(x)) ?? fail(s.bookings.some(x => x.id === p.bookingId) ? '加位请用加位设置修改' : '场地预约不存在');
            const e = event(b.eventId);
            if (p.end <= p.start)
                fail('结束必须晚于开始');
            if (p.advancedBy !== undefined)
                assertAdvancer(s, p.advancedBy, '请选择这个场地时段是谁约的');
            // The edit form sends every part: an empty first part is 待认领 again. Without parts the booker stays.
            if (p.advancedBy)
                b.advancedBy = p.advancedBy;
            else if (p.handovers)
                delete b.advancedBy;
            const slots = bookingRows(s, b.id);
            if ((p.signupCapacity ?? b.signupCapacity ?? e.capacity) < bookingOccupancy(slots,b.start,b.end).peak)
                fail('上限不能低于同一时段的正式人数');
            if (slots.some(x => x.arrival < p.start || x.departure > p.end))
                fail('已有报名时间超出新时段，请先调整报名');
            if (s.bookings.some(x => x.id !== b.id && x.eventId === e.id && x.name === p.name && (x.venue ?? e.venue) === (p.venue ?? b.venue ?? e.venue) && x.start < p.end && x.end > p.start))
                fail('同一场地预约时段不能重叠');
            if (s.matches.some(m => m.courtId === b.id && ['published', 'playing'].includes(m.status) && ((m.start ?? s.rounds.find(r => r.id === m.roundId)!.start) < p.start || (m.start ?? s.rounds.find(r => r.id === m.roundId)!.start) + s.rounds.find(r => r.id === m.roundId)!.duration * 60000 > p.end)))
                fail('调整时段与已发布或进行中的比赛冲突');
            if (p.handovers) {
                assertHandovers(s, p);
                Object.assign(b, { start: p.start, end: p.end });
                if (p.handovers.length)
                    b.handovers = p.handovers;
                else
                    delete b.handovers;
                tidyParts(b);
            }
            else
                retimeBooking(b, p.start, p.end);
            Object.assign(b, { name: p.name, pricing: p.pricing, cents: p.cents, ...(p.venue !== undefined ? { venue: p.venue, address: p.address ?? '' } : {}), ...(p.signupCapacity !== undefined ? { signupCapacity: p.signupCapacity } : {}) });
            syncBookingClaims(b);
            const previousStart=e.start;
            e.start = Math.min(e.start, p.start);
            if(e.start!==previousStart)e.signupDeadline=Math.min(Number.isFinite(e.signupDeadline)?e.signupDeadline:Infinity,initialSignupDeadline(e.start,now));
            e.end = Math.max(e.end, p.end);
            e.cancelDeadline = cancellationDeadline(e);
            if(e.automaticTitle)e.title=autoTitle(e);
            promoteEvent(s, e, now);
            break;
        }
        case 'register': {
            const p = command.payload;
            const e = event(p.eventId), manager = canManageEvent(a, e);
            if(player(p.playerId).guestEventId&&player(p.playerId).guestEventId!==e.id)fail('临时来宾只能参加原活动');
            if (!manager)
                own(p.playerId);
            if (!player(p.playerId).enabled)
                fail('道友已停用');
            if (!manager && e.status !== 'open')
                fail('当前活动未开放报名');
            if (!manager && now >= e.end)
                fail('活动时段已结束');
            if (['ended', 'cancelled'].includes(eventStatusAt(e,now)))
                fail('活动已结束');
            if (p.arrival < e.start || p.departure > e.end || p.departure <= p.arrival)
                fail('参加时间应在活动时间内');
            const old = s.registrations.find(r => r.eventId === e.id && r.playerId === p.playerId);
            if (!manager && (!old || old.status === 'cancelled') && signupClosed(e, now))
                fail('报名已截止（活动开始前 ' + signupCloseHours + ' 小时），请联系活动创建者');
            if(e.tournament&&e.tournament.phase!=='setup'&&!manager&&(!old||old.status==='cancelled'))fail('比赛已抽签，报名已截止');
            if (old?.bookingSignups)
                fail('请在对应的场地时段修改接龙');
            if (hasSignupOverlap(s,e.id,player(p.playerId),p.arrival,p.departure,p.playerId))
                fail(duplicateSignupMessage);
            if (old && old.status !== 'cancelled') {
                old.arrival = p.arrival;
                old.departure = p.departure;
                old.note = p.note;
            }
            else {
                const r = { eventId:p.eventId,playerId:p.playerId,arrival:p.arrival,departure:p.departure,note:p.note,noticeAcknowledgements:old?.noticeAcknowledgements, id: old?.id ?? id(), sequence: Math.max(0, ...s.registrations.filter(r => r.eventId === e.id).map(r => r.sequence)) + 1, status: 'waitlist' as const, registeredAt: now, joinedAsWaitlist: s.registrations.filter(r => r.eventId === e.id && r.status === 'confirmed' && !r.bookingSignups).length >= e.capacity, cancelRequested: false, courtExempt: { mode: 'none' as const, reason: '' }, ballExempt: { mode: 'none' as const, reason: '' } };
                if (old)
                    s.registrations.splice(s.registrations.indexOf(old), 1, r);
                else
                    s.registrations.push(r);
                promote(s, e, now);
            }
            break;
        }
        case 'cancel': {
            const p = command.payload;
            // A tester cancelling a friend's duplicate signup from 临时来宾 acts as an organiser for it (docs/TESTER_MEMBER_MANAGEMENT.md).
            const e = event(p.eventId), manager = canManageEvent(a, e) || (canManageMembers(a) && duplicateGuestSignup(s, e.id, p.playerId));
            if(player(p.playerId).guestEventId&&player(p.playerId).guestEventId!==e.id)fail('临时来宾只能参加原活动');
            if (!manager)
                own(p.playerId);
            const r = reg(e.id, p.playerId);
            // A drawn player leaving would break the draw; the organisers record a walkover instead.
            if(e.tournament&&e.tournament.phase!=='setup'&&e.tournament.teams.some(team=>team.players.includes(p.playerId))&&!manager)fail('已抽签进入对阵，退赛请联系组织者');
            if (r.bookingSignups)
                fail('请在对应的场地时段取消接龙');
            if (r.status === 'cancelled')
                return;
            if (cancellationNeedsApproval(e, now, manager)) {
                r.cancelRequested = true;
            }
            else {
                if (s.matches.some(m => m.status === 'playing' && m.eventId === e.id && [...m.a, ...m.b].includes(p.playerId)))
                    fail('道友正在比赛，请先完成比赛');
                archiveDefaultAttendance(s, e, p.playerId, now);
                r.status = 'cancelled';
                r.cancelRequested = false;
                recordCancellation(s, r, a, now, p.reason);
                for (const at of s.attendance.filter(x => x.eventId === e.id && x.playerId === p.playerId && x.end === null)) {
                    at.end = Math.max(at.start, Math.min(now, e.end));
                    at.state = 'left';
                }
                promote(s, e, now);
            }
            break;
        }
        case 'moveQueue': {
            const p = command.payload;
            const e = event(p.eventId);
            const r = reg(e.id, p.playerId), before = reg(e.id, p.beforePlayerId);
            if (r.status !== 'waitlist' || before.status !== 'waitlist')
                fail('仅支持调整候补顺序');
            const queue = s.registrations.filter(r => r.eventId === e.id && r.status === 'waitlist').sort((a, b) => a.sequence - b.sequence).filter(x => x !== r);
            queue.splice(queue.indexOf(before), 0, r);
            const start = Math.max(0, ...s.registrations.filter(x => x.eventId === e.id && x.status !== 'waitlist').map(x => x.sequence)) + 1;
            queue.forEach((r, i) => r.sequence = start + i);
            break;
        }
        case 'attendance': {
            const p = command.payload;
            const e = event(p.eventId);
            if (usesAutomaticAttendance(e))
                fail('本活动按正式报名时间默认参加，无需更新出勤状态');
            if (reg(e.id, p.playerId).status !== 'confirmed')
                fail('只有正式道友可以签到');
            if (p.at < e.start - 3600000 || p.at > e.end)
                fail('出勤时间应在活动时段内');
            const active = s.attendance.find(x => x.eventId === e.id && x.playerId === p.playerId && x.end === null);
            if (p.state === 'left') {
                if (!active)
                    fail('道友尚未签到');
                if (p.at <= active.start)
                    fail('签退必须晚于签到');
                if (s.matches.some(m => m.status === 'playing' && [...m.a, ...m.b].includes(p.playerId)))
                    fail('请先结束该道友正在进行的比赛');
                active.end = p.at;
                active.state = 'left';
            }
            else if (active)
                active.state = p.state;
            else {
                if (s.attendance.some(x => x.eventId === e.id && x.playerId === p.playerId && (x.end ?? e.end) > p.at))
                    fail('出勤时段不能重叠');
                s.attendance.push({ id: id(), eventId: e.id, playerId: p.playerId, start: p.at, end: null, state: p.state });
            }
            break;
        }
        case 'attendanceEdit': {
            const p = command.payload;
            const at = s.attendance.find(x => x.id === p.attendanceId) ?? fail('出勤不存在');
            const e = event(at.eventId);
            if (usesAutomaticAttendance(e))
                fail('本活动按正式报名时间默认参加，请修改接龙参加时间');
            if (p.start < e.start - 3600000 || (p.end ?? e.end) > e.end || (p.end ?? e.end) <= p.start)
                fail('出勤时段无效');
            if (s.attendance.some(x => x.id !== at.id && x.eventId === e.id && x.playerId === at.playerId && x.start < (p.end ?? e.end) && (x.end ?? e.end) > p.start))
                fail('出勤时段重叠');
            at.start = p.start;
            at.end = p.end;
            if (p.end !== null)
                at.state = 'left';
            break;
        }
        case 'generate': {
            const p = command.payload;
            const e = event(p.eventId);
            if(e.schedulingMode==='round'&&s.matches.some(m=>m.eventId===e.id&&m.status==='playing'))fail('请先录完当前轮全部对局，再生成下一轮');
            if (e.livePlay?.enabled)
                fail('本活动使用实时排场，请在比赛页面开始或恢复排场');
            if (p.usePointsWindow && !e.pointsPlan)
                e.pointsPlan = { start: e.start, end: e.start + defaultPointsMinutes(e) * 60000, roundMinutes: defaultRoundMinutes(e) };
            if (['cancelled', 'ended', 'draft'].includes(e.status))
                fail('请先开放或开始活动');
            if (s.rounds.some(r => r.eventId === e.id && r.pointsSlot !== undefined && ['draft', 'published', 'playing'].includes(r.status)))
                fail('已有预排积分赛，请按赛程完成或取消预排轮次，再逐轮生成');
            const old = s.rounds.find(x => x.eventId === e.id && x.status === 'draft');
            const eligible = readyIds(s, e.id, p.at, p.duration);
            if (old) {
                s.matches = s.matches.filter(m => m.roundId !== old.id);
                s.rounds = s.rounds.filter(r => r.id !== old.id);
            }
            const copy = structuredClone(s), fixed = e.pointsChoice?.selectedMode === 'fixed';
            const teams = fixed ? (e.pointsChoice?.teams ?? fixedPartnerTeams(copy, e)) : undefined;
            const courts = teams ? proposeFixed(copy, e, p.at, p.duration, p.seed, teams).courts : propose(copy, e, p.at, p.duration, p.seed).courts;
            if (fixed) e.pointsChoice!.teams = teams;
            const playing = courts.flatMap(m => [...m.a, ...m.b]);
            const r = { id: old?.id ?? id(), eventId: e.id, start: p.at, duration: p.duration, status: 'draft' as const, eligible, rest: eligible.filter(id => !playing.includes(id)), seed: p.seed };
            s.rounds.push(r);
            for (const m of courts)
                s.matches.push({ ...m, id: id(), eventId: e.id, roundId: r.id, status: 'draft', start: null, end: null, scoreA: null, scoreB: null, monthly: true, elo: true, locked: false, enteredBy: null, games: [] });
            for (const m of s.matches.filter(m => m.roundId === r.id))
                decorateMatch(s, e, m);
            e.schedulingMode='round';
            break;
        }
        case 'swap': {
            const p = command.payload;
            const r = round(p.roundId);
            swapRoundPlayers(s,r,p.p1,p.p2,now,p.expectedLineup);
            break;
        }
        case 'lock': {
            fail('分组锁定功能已取消，未录分的预排对局可直接换人');
        }
        case 'moveCourt': {
            const p = command.payload;
            const m = s.matches.find(x => x.id === p.matchId) ?? fail('比赛不存在');
            const r = round(m.roundId);
            if (r.status !== 'draft')
                fail('仅可修改草稿场地');
            m.courtId = p.courtId;
            validateRound(s, m.eventId, r.start, r.duration, s.matches.filter(x => x.roundId === r.id));
            break;
        }
        case 'publish': {
            const p = command.payload;
            const r = round(p.roundId);
            if (r.status !== 'draft')
                fail('轮次已发布');
            const ms = s.matches.filter(m => m.roundId === r.id && m.status !== 'cancelled');
            validateRound(s, r.eventId, r.start, r.duration, ms);
            r.status = 'published';
            ms.forEach(m => m.status = 'published');
            break;
        }
        case 'start': {
            const p = command.payload;
            const r = round(p.roundId);
            if (r.status !== 'published')
                fail('请先发布本轮');
            const e = event(r.eventId);
            if (['draft', 'ended', 'cancelled'].includes(e.status))
                fail('本活动尚未开放或已经结束，请先确认活动状态');
            if (r.pointsSlot !== undefined && s.rounds.some(other => other.eventId === e.id && other.pointsSlot !== undefined && other.pointsSlot < (r.pointsSlot ?? 0) && ['draft', 'published', 'playing'].includes(other.status)))
                fail('请按预排顺序开赛，先结束或取消前面的轮次');
            if (r.pointsSlot !== undefined && s.matches.some(m => m.eventId === e.id && m.status === 'playing'))
                fail('请先录入当前轮全部比赛的结果，再开始下一轮');
            // A published round can already contain early-entered results. Start
            // only its untouched pending courts; completed/forfeit facts and
            // their players' later availability must never be revalidated/reset.
            const ms = s.matches.filter(m => m.roundId === r.id && m.status === 'published' && pendingMatchLineup(m));
            if (!ms.length)
                fail('本轮没有待开赛的已发布对局');
            validateRound(s, r.eventId, p.at, r.duration, ms);
            r.start = p.at;
            r.status = 'playing';
            const season = month(p.at);
            if (!s.seasons.some(x => x.id === season))
                s.seasons.push({ id: season, rules: { ...s.settings.rules }, version: 1 });
            ms.forEach(m => { m.start = p.at; m.status = 'playing'; markRanked(m,e); });
            clearFilledPointsWaiting(s,e);
            break;
        }
        case 'cancelRound': {
            const p = command.payload;
            const r = round(p.roundId);
            if (!['draft', 'published'].includes(r.status))
                fail('只能取消尚未开始的轮次');
            const matches = s.matches.filter(m => m.roundId === r.id);
            matches.filter(pendingMatchLineup).forEach(m => m.status = 'cancelled');
            r.status = matches.some(m => ['complete', 'forfeit'].includes(m.status)) ? 'complete' : 'cancelled';
            break;
        }
        case 'score': {
            const p = command.payload;
            const m = s.matches.find(x => x.id === p.matchId) ?? fail('比赛不存在');
            const unstarted=canEnterUnstartedScore(m,s),matchEvent=event(m.eventId),r=round(m.roundId);
            if((p.expectedA&&JSON.stringify(p.expectedA)!==JSON.stringify(m.a))||(p.expectedB&&JSON.stringify(p.expectedB)!==JSON.stringify(m.b)))fail('409: 本局人员已更新，请重新打开录分并核对参赛者');
            if(p.expectedGames&&scoreConflict(s,m,p.expectedGames,p.games ?? [{ a: p.a, b: p.b }])==='same')return null;
            if (!unstarted && (!['playing', 'complete'].includes(m.status) || m.start === null))
                fail('请先确认发布分组，再录入比分');
            const firstCompletion = m.status !== 'complete',planned=isPlannedLineup(matchEvent,r)&&!r.live&&!matchEvent.tournament;
            let start=scoreEntryStart(m,s);
            if(planned&&firstCompletion)start=Math.max(matchEvent.start,Math.min(start,matchEvent.end-1,p.end===undefined&&now>=matchEvent.start?Math.max(matchEvent.start,now-1):Infinity));
            if(unstarted){
                if(!planned)validateRound(s,m.eventId,start,0,[m]);
                else {
                    const ids=[...m.a,...m.b],size=teamSize(matchEvent);
                    if(m.a.length!==size||m.b.length!==size||new Set(ids).size!==ids.length||ids.some(id=>!s.players.some(player=>player.id===id)))fail('已发布的分组不完整，请核对参赛人员');
                    if(ids.some(id=>matchEvent.matchingStopped?.includes(id)))fail('分组包含已选择不再上场的球友，请调整阵容或恢复排场');
                }
            }
            const rules = eventScoreRules(s.seasons.find(x => x.id === month(start))?.rules ?? s.settings.rules, matchEvent);
            const games = p.games ?? [{ a: p.a, b: p.b }];
            if (round(m.roundId).live && games.length !== 1)
                fail('实时排场按一局结束，请每局录入一次比分');
            if (m.playMode === 'koc' && games.length > 1)
                fail('个人轮转采用一局制，每局结束后重新排搭档');
            if (!matchRule(matchEvent.tournament, m.id) && games.some(g => !validScore(g.a, g.b, rules)))
                fail('终局比分不符合目标分、领先分与封顶规则');
            if (games.length > 1) {
                let aw = 0, bw = 0;
                for (let i = 0; i < games.length; i++) {
                    if (aw === 2 || bw === 2)
                        fail('比赛已分胜负，不能继续添加局');
                    if (games[i].a > games[i].b) aw++; else bw++;
                }
                if (Math.max(aw, bw) !== 2)
                    fail('三局两胜须有一方赢两局');
            }
            assertTournamentScore(s,event(m.eventId),m,games.length>1?games.filter(g=>g.a>g.b).length:games[0].a,games.length>1?games.filter(g=>g.b>g.a).length:games[0].b,false,games);
            // Explicit live play can continue after the booking ends. Record its
            // real clock time without extending the activity's fee interval.
            const scoreEndLimit=r.live?Math.max(now,start+1):matchEvent.end;
            if (p.end === undefined || (matchEvent.livePlay?.enabled && firstCompletion))
                p.end = m.end ?? Math.min(scoreEndLimit, Math.max(now, start + 1));
            if (p.end <= start || p.end > scoreEndLimit)
                fail(r.live?'结束时间必须晚于开赛且不能晚于当前时间':'结束时间必须晚于开赛且在活动时间内');
            if(unstarted||planned&&firstCompletion&&m.start!==start){
                m.start=start;
                if(!s.seasons.some(season=>season.id===month(start)))s.seasons.push({id:month(start),rules:{...rules},version:1});
            }
            if(firstCompletion&&now<start)m.earlyScoreAt=now;
            m.games = games;
            m.scoreA = games.length > 1 ? games.filter(g => g.a > g.b).length : games[0].a;
            m.scoreB = games.length > 1 ? games.filter(g => g.b > g.a).length : games[0].b;
            m.end = p.end;
            m.status = 'complete';
            m.enteredBy = a.id;
            markRanked(m,matchEvent);
            reconcileScoredRound(s,r,now);
            if (scoreCache?.prefix) applyRatingReplay(s, now, replayWithLedger(s, now, scoreCache).live);
            else replayRating(s, now);
            if (firstCompletion && !unstarted && m.earlyScoreAt===undefined)
                finishLiveMatch(s, matchEvent, m, now);
            if(firstCompletion&&m.earlyScoreAt===undefined)advanceScheduledCourts(s,matchEvent,now,true);
            // A competition puts its next fixtures on the freed court straight away (lib/domain/tournament-commands.ts).
            if(firstCompletion&&matchEvent.tournament?.autoArrange){advanceAfterGroups(s,matchEvent,now);arrangeFixtures(s,matchEvent,now)}
            break;
        }
        case 'matchScoring': {
            const p = command.payload;
            const m = s.matches.find(x => x.id === p.matchId) ?? fail('比赛不存在');
            if (!['playing', 'complete'].includes(m.status))
                fail('只可修正已开赛对局的计分方式');
            const enabled=eventRankingEnabled(event(m.eventId));
            if(p.monthly!==enabled)fail((enabled?'':'403: ')+'不能单独改变对局计分，请由宗主或副宗主在活动开打前设置积分赛');
            markRanked(m,event(m.eventId));
            replayRating(s, now);
            break;
        }
        case 'void': {
            const p = command.payload;
            const m = s.matches.find(x => x.id === p.matchId) ?? fail('比赛不存在');
            assertTournamentScore(s,event(m.eventId),m,0,0,true);
            const wasPlaying = m.status === 'playing';
            m.status = p.status;
            if(wasPlaying)m.end=now;
            const r = round(m.roundId);
            reconcileScoredRound(s,r,now);
            replayRating(s, now);
            if (wasPlaying)
                finishLiveMatch(s, event(m.eventId), m, now);
            if(wasPlaying)advanceScheduledCourts(s,event(m.eventId),now,true);
            break;
        }
        // 恢复误作废的比赛：只把已开打、所在轮次未取消的作废对局改回已完成。比分沿用作废前的记录；作废前没录分或记错了，
        // 就用这次填的比分（一局）。和作废一样整体重放修为与积分，不再推进场地或排下一局。
        case 'restoreMatch': {
            const p = command.payload;
            const m = s.matches.find(x => x.id === p.matchId) ?? fail('比赛不存在');
            const matchEvent = event(m.eventId), r = round(m.roundId);
            if (m.status !== 'cancelled') fail('只有已作废的比赛可以恢复');
            if (matchEvent.tournament) fail('赛事对局请在赛事里处理');
            if (m.start === null) fail('这局还没开打，不能恢复为已完成');
            if (m.noShow?.length) fail('缺席判负撤销后的对局不能直接恢复，请重新确认到场');
            if (r.status === 'cancelled') fail('这局所在的轮次已取消，不能单独恢复');
            if ((p.a === undefined) !== (p.b === undefined)) fail('请同时填写两队比分');
            if (p.a === undefined && (m.scoreA === null || m.scoreB === null)) fail('这局作废前没有比分，请填上比分再恢复');
            if (p.a !== undefined && p.b !== undefined && !(m.games.length > 1 && p.a === m.scoreA && p.b === m.scoreB)) {
                const rules = eventScoreRules(s.seasons.find(x => x.id === month(m.start!))?.rules ?? s.settings.rules, matchEvent);
                if (!validScore(p.a, p.b, rules)) fail('终局比分不符合目标分、领先分与封顶规则');
                m.games = [{ a: p.a, b: p.b }];
                m.scoreA = p.a;
                m.scoreB = p.b;
            }
            if (m.end === null || m.end <= m.start) m.end = Math.min(matchEvent.end, m.start + 1);
            m.status = 'complete';
            markRanked(m, matchEvent);
            reconcileScoredRound(s, r, now);
            replayRating(s, now);
            break;
        }
        case 'cost': {
            const p = command.payload;
            const e = event(p.eventId);
            if ((p.start === null) !== (p.end === null))
                fail('耗球开始与结束时间必须同时填写');
            if (p.start !== null && p.end !== null && (p.start < e.start || p.end > e.end || p.end <= p.start))
                fail('费用时段无效');
            if (p.type === 'ball' && p.pricing !== 'unit')
                fail('耗球请按单颗价格和消耗颗数录入；如仍看到按筒计价，请刷新页面后重试');
            if (e.feeAdvances || p.advancedBy)
                assertAdvancer(s, p.advancedBy, p.type === 'ball' ? '请选择这些球是谁的' : '请选择这笔费用是谁付的');
            s.costs.push({ ...p, ...(p.type === 'ball' ? {tubeCount: 1} : {}), id: id() });
            break;
        }
        case 'costOverride': {
            const p = command.payload;
            const c = s.costs.find(c => c.id === p.costId) ?? fail('费用不存在');
            if (c.type !== 'ball')
                fail('仅支持球费时段修正');
            const e = event(c.eventId);
            const sorted = [...p.segments].sort((a, b) => a.start - b.start);
            for (let i = 0; i < sorted.length; i++) {
                const x = sorted[i];
                if (x.end <= x.start || x.start < e.start || x.end > e.end || (i > 0 && x.start < sorted[i - 1].end))
                    fail('球费时段不能无效或重叠');
            }
            c.overrides = sorted;
            calculateSettlement(s, e, now);
            break;
        }
        case 'feeAdvance': {
            // Fill in or correct who advanced a court slot or expense, also on an activity created before this was required.
            const p = command.payload;
            const item = s.bookings.find(b => b.id === p.itemId && b.eventId === p.eventId) ?? s.costs.find(c => c.id === p.itemId && c.eventId === p.eventId) ?? fail('场地时段或费用项目不存在');
            assertAdvancer(s, p.advancedBy, '请选择一位有账号的球友');
            // A court booked in turn names the part by its start.
            if (p.at !== undefined && 'handovers' in item && item.handovers?.length) {
                if (!setPartAdvancer(item, p.at, p.advancedBy))
                    fail('这个约场时段不存在');
            }
            else
                item.advancedBy = p.advancedBy;
            const booking=s.bookings.find(b=>b.id===item.id&&b.eventId===p.eventId);
            if(booking)syncBookingClaims(booking);
            break;
        }
        case 'bookingBearer': {
            const p = command.payload;
            const b = s.bookings.find(x => x.id === p.bookingId && isCourt(x)) ?? fail('场地预约不存在');
            b.bearer = p.bearer;
            break;
        }
        case 'deleteCost': {
            const p = command.payload;
            s.costs = s.costs.filter(c => c.id !== p.costId);
            break;
        }
        case 'modes': {
            const p = command.payload;
            const e = event(p.eventId);
            e.courtMode = p.courtMode;
            e.ballMode = p.ballMode;
            break;
        }
        case 'exemption': {
            const p = command.payload;
            const r = reg(p.eventId, p.playerId);
            r[p.type === 'court' ? 'courtExempt' : 'ballExempt'] = { mode: p.mode, reason: p.reason };
            break;
        }
        case 'feeRecipient': {
            const p = command.payload;
            if ('none' in p) { delete event(p.eventId).feeRecipient; break; }
            // The recipient is a member, so the transfers they pass on appear on their home page (docs/FEE_ADVANCES.md).
            const recipient = s.players.find(x => x.id === p.playerId && x.enabled && s.accounts.some(a => a.playerId === x.id)) ?? fail('请从有账号的球友中选择收款人');
            event(p.eventId).feeRecipient = { name: recipient.name, phone: p.phone, playerId: recipient.id };
            // Every recipient used becomes a saved payee (matched by phone digits), newest first, at most 20.
            const digits = (phone: string) => phone.replace(/\D/g, ''), saved = s.settings.feePayees ?? [], known = saved.find(x => digits(x.phone) === digits(p.phone));
            s.settings.feePayees = [{ id: known?.id ?? id(), name: recipient.name, phone: p.phone, playerId: recipient.id, createdBy: known?.createdBy ?? a.id, usedAt: now }, ...saved.filter(x => x !== known)].slice(0, 20);
            break;
        }
        case 'feePayeeRemove': {
            const p = command.payload;
            const payee = (s.settings.feePayees ?? []).find(x => x.id === p.payeeId) ?? fail('常用收款人不存在');
            if (a.role !== 'admin' && payee.createdBy !== a.id)
                fail('403: 只有添加者或副宗主可以删除常用收款人');
            s.settings.feePayees = (s.settings.feePayees ?? []).filter(x => x.id !== payee.id);
            break;
        }
        case 'notifyFees': {
            const p = command.payload;
            const e = event(p.eventId), latest = s.settlements.filter(x => x.eventId === e.id && x.confirmed).sort((a, b) => b.version - a.version)[0];
            if (!latest)
                fail('请先确认费用分摊，再提醒未付款的球友');
            if (latest.id !== p.settlementId)
                fail('409: 分摊版本已更新，请刷新后再通知');
            // "Remind unpaid": only bills not yet marked paid, and at most once every six hours per version.
            if (!unpaidBills(s, latest).some(b => feeContact(s, b.playerId)))
                fail('所有球友都已标记付款，无需提醒');
            const lastReminder = s.audits.filter(x => x.action === 'notifyFees' && (x.changes as { settlementId?: string } | undefined)?.settlementId === latest.id).at(-1);
            if (lastReminder && now - lastReminder.at < 6 * 3600000)
                fail('6 小时内已提醒过，请稍后再提醒');
            break;
        }
        case 'settle': {
            const p = command.payload;
            const e = event(p.eventId);
            if (p.confirmed && !e.tournament && now < e.end && (usesAutomaticAttendance(e) || s.attendance.some(x => x.eventId === e.id && x.end === null)))
                fail('请等待活动结束，再确认正式分摊');
            const result = p.confirmed ? calculateSettlement(s, e, now) : calculateSettlementPreview(s, e, now);
            if (p.confirmed && result.unallocated)
                fail('仍有待分配费用，请通过费用承担设置指定群补贴或核对参加时间');
            if (p.confirmed && e.feeAdvances && !e.tournament && !result.transfers)
                fail('还有待认领的约场时段或没填垫付人的费用，请先认领或填写，再确认分摊');
            const latest = s.settlements.filter(x => x.eventId === e.id && x.confirmed).sort((a, b) => b.version - a.version)[0];
            if (p.confirmed && latest && sameSettlement(result, latest))
                return null;
            s.settlements.push({ ...result, id: id(), created: now, version: Math.max(0, ...s.settlements.filter(x => x.eventId === e.id).map(x => x.version)) + 1, confirmed: p.confirmed, reason: p.reason });
            if (p.confirmed) delete e.feeUpdateIgnored;
            break;
        }
        case 'settleRevoke': {
            // Withdraw the latest confirmed version: it stays stored, unconfirmed, and the version before it (if any) is
            // current again. Paid marks belong to the activity and stay (docs/FEE_CONFIRMATION.md).
            const p = command.payload, e = event(p.eventId);
            const latest = s.settlements.filter(x => x.eventId === e.id && x.confirmed).sort((a, b) => b.version - a.version)[0];
            if (!latest || latest.id !== p.settlementId) fail('409: 费用版本已更新，请刷新后再撤回');
            Object.assign(latest, { confirmed: false, revokedAt: now, revokedBy: a.id });
            delete e.feeUpdateIgnored;
            break;
        }
        case 'feeUpdateIgnore': {
            // Keep the current confirmed version for this exact changed preview; null shows the update again.
            const p = command.payload, e = event(p.eventId);
            const latest = s.settlements.filter(x => x.eventId === e.id && x.confirmed).sort((a, b) => b.version - a.version)[0];
            if (!latest || latest.id !== p.settlementId) fail('409: 费用版本已更新，请刷新后再操作');
            if (p.fingerprint) e.feeUpdateIgnored = { settlementId: latest.id, fingerprint: p.fingerprint, at: now, by: a.id };
            else delete e.feeUpdateIgnored;
            break;
        }
        case 'blockedWords': {
            const p = command.payload;
            s.settings.blockedWords = normalizeBlockedWords(p.words);
            break;
        }
        case 'settings': {
            const p = command.payload;
            if (p.rules.ceiling < p.rules.target || p.rules.lead > p.rules.target)
                fail('比赛规则无效');
            s.settings.name = p.name;
            if (p.invite)
                s.settings.inviteHash = await digest(p.invite);
            s.settings.rules = p.rules;
            break;
        }
        case 'rating': {
            const p = command.payload;
            assertPlayerMutable(s, a, p.playerId);
            const pl = player(p.playerId);
            if (p.value !== undefined)
                pl.initialRating = p.value;
            pl.ratingReason = p.reason;
            pl.enabled = p.enabled;
            replayRating(s, now);
            break;
        }
        case 'simulationAccess': {
            const p = command.payload;
            if (!isClubOwner(s, a)) fail('403: 只有宗主可以调整长老权限');
            const target = s.accounts.find(account => account.id === p.accountId) ?? fail('账号不存在');
            if (target.id === clubOwnerId(s)) fail('宗主已具备模拟权限，无需设置长老');
            if (target.role !== 'member') fail('长老权限仅用于普通道友，副宗主已具备模拟权限');
            if (p.enabled) target.simulationTester = true; else delete target.simulationTester;
            break;
        }
        case 'role': {
            const p = command.payload;
            if (clubOwnerId(s) && !isClubOwner(s, a))
                fail('403: 只有宗主可以调整账号权限');
            const acc = s.accounts.find(x => x.id === p.accountId) ?? fail('账号不存在');
            assertAccountMutable(s, a, acc.id);
            if (acc.id === clubOwnerId(s))
                fail('403: 宗主拥有固定最高权限，不能降级');
            if (acc.role === 'admin' && p.role === 'member' && s.accounts.filter(x => x.role === 'admin').length === 1)
                fail('至少保留一位副宗主');
            acc.role = p.role;
            break;
        }
        case 'historyRules': {
            const p = command.payload;
            if (p.rules.ceiling < p.rules.target)
                fail('比赛规则无效');
            const season = s.seasons.find(x => x.id === p.season) ?? fail('赛季不存在');
            season.rules = p.rules;
            season.version = (season.version ?? 1) + 1;
            replayRating(s, now);
            break;
        }
        case 'historyPreview': {
            const p = command.payload;
            const copy = structuredClone(s);
            const season = copy.seasons.find(x => x.id === p.season) ?? fail('赛季不存在');
            season.rules = p.rules;
            replayRating(copy, now);
            return copy;
            break;
        }
    }
    s.audits.push({ id: id(), at: now, actor: a.id, action, reason: action === 'blockedWords' ? '更新屏蔽词' : typeof p.reason === 'string' ? p.reason : `${action} 操作`, changes: action === 'settings' ? { name: p.name, rules: p.rules } : before ? { before, input: p } : p });
    // A 修为 grant changes the stored grouping strength at once.
    if (action === 'grantPoints' && p.rating)
        replayRating(s, now);
    return null;
}
/** An advancer is an enabled member with an account: they receive the transfers that repay them. */
/** A court booked in turn: each handover is inside the slot, in time order, to a member (docs/FEE_ADVANCES.md). */
/** Neighbouring parts with the same booker, or both still 待认领, become one part. */
function tidyParts<T extends Parameters<typeof bookingParts>[0]>(b: T): T {
    setBookingParts(b, bookingParts(b));
    return b;
}
function assertHandovers(s: State, b: { start: number; end: number; handovers?: { at: number; advancedBy?: string }[] }) {
    if ((b.handovers ?? []).some((h, i, list) => h.at <= (i ? list[i - 1].at : b.start) || h.at >= b.end))
        fail('约场交接时间必须在场地时段内');
    for (const h of b.handovers ?? [])
        if (h.advancedBy !== undefined)
            assertAdvancer(s, h.advancedBy, '请为每一段选择约场的球友');
}
function assertAdvancer(s: State, playerId: string | undefined, message: string) {
    if (!playerId || !s.players.some(p => p.id === playerId && p.enabled && s.accounts.some(a => a.playerId === p.id)))
        fail(message);
}
function checkBooking(e: {
    start: number;
    end: number;
}, b: {
    start: number;
    end: number;
}) { if (b.start < e.start || b.end > e.end || b.end <= b.start)
    fail('场地预约必须在活动时间内且结束晚于开始'); }
export function promote(s: State, e: Event, now = Date.now()) { promoteLegacy(s, e, now); }
