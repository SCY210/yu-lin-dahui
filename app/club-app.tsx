'use client';
import {SimulationEntry} from './simulation-entry';
import {canManageRankedEvent} from '../lib/domain/event-ranking';
import {eventFormat,formatLabel} from '../lib/domain/match-format';
import Disclosure from './disclosure';
import ErrorDialog from './error-dialog';
import {PastTournaments} from './tournament-results';
import Image from 'next/image';
import {genderOptions,needsGender,needsPhone} from '../lib/player-profile-options';
import type {ClubData} from '../lib/contracts/club';
type PlayerView=ClubData['players'][number];
type RankRow=ClubData['quarterlyLeaderboard'][number];
type SocialStatView=ClubData['social']['stats'][number];
type AttendanceView=ClubData['attendance'][number];
type MatchView=ClubData['matches'][number];
type AccountView=ClubData['accounts'][number];
type PreviewRow=Pick<RankRow,'playerId'|'name'|'points'>&{rating:number};

import {MyAchievements,MySettings} from './me-panels';
import MyFeeList from './my-fee-list';
import ReminderButton from './reminder-button';
import HomeUnpaid from './home-unpaid';
import HomeFeesOwed from './home-fees-owed';
import MoneyPage from './money-page';
import {requestMatchScore} from '../lib/client/score-intent';
import HomeArrival from './home-arrival';
import {HomeBounties} from './bounty-card';
import BountyOffer from './bounty-offer';
import BountyHonorBanner from './bounty-honor-banner';
import HornBanner from './horn-banner';
const RaidBanner=lazy(()=>import('./raid-banner'));
import {raidIntroSeen} from '../lib/client/raid-intro-seen';
import {askPetTab,showRaid} from '../lib/client/pet-tab';
const TalismanCast=lazy(()=>import('./talisman-cast'));
import BountySettingsPanel from './bounty-settings';
import {pendingBountyOffers} from '../lib/client/bounties';
import HomeToday from './home-today';
import BondBoard from './bond-board';
import {unpaidFeesFor} from '../lib/client/my-fees';
import {feeMembers} from '../lib/domain/fee-transfers';
import {groupEvents} from '../lib/client/home-today';
import PullToRefresh from './pull-to-refresh';
import './mobile-sections.css';
import AppLoading from './app-loading';
import ProfileImagePreload from './profile-image-preload';
import './compact-interface.css';
import {eventCapacitySummary} from '../lib/client/event-capacity';
import EventStatusBadge from './event-status-badge';
import PointsMatchBadge from './points-match-badge';
import './event-card-capacity.css';
import './notification-header.css';
import {newEventForm} from './event-create-form';
import {useVisualTheme} from './visual-theme';
import {ClubHeaderTheme,ClubWelcome,EventCardDecoration} from './club-presentation';
import {EyeCareSync,EyeCareToggle} from './eye-care';
import {ChristmasHero} from './christmas';
import {SpringHero} from './spring-festival';
import {FestivalHeroes} from './festivals';
import {clubRefreshHeader,clubReceiptHeader} from '../lib/contracts/club-parts';
import {isClubResponse} from '../lib/client/club-response';
import {createClubRefresh,createPendingRead,syncFailureVisible,worldRefreshFloor} from '../lib/client/club-refresh';
import {requestedActivity,scopePending,validResponseScope,clubRefreshVersion,homeRefreshVersion} from '../lib/client/club-scope';
import {fastLineupRefresh,liveLineupFormChanged,readBelowRevision} from '../lib/client/lineup-sync';
import {fetchReadWithRetry,fetchWithWakeRetry} from '../lib/client/wake-recovery';
import {clubPartsHeader,clubPartsRequest,mergeClubParts,type HeldClubParts} from '../lib/client/club-parts';
import {clearClubCache,createClubCacheWriter,readClubCache} from '../lib/client/club-cache';
import {listenForSessionChanges,notifySessionChange} from '../lib/client/session-sync';
import {flushSync} from 'react-dom';
import {Activity,lazy,useEffect,useLayoutEffect,useState,useCallback,useRef,useSyncExternalStore} from 'react';
import {duelRoomNow,openDuelRoom,resumeDuelRoom,restorableDuelRoom,subscribeDuelRoom,suspendDuelRoom} from '../lib/client/pet-room-state';
import {Home,CalendarDays,Trophy,User,Plus,Clock,Users,Settings,Download} from 'lucide-react';
import {Toaster,toast} from 'sonner';
import {month,type Event} from '../lib/domain/types';
import {fmt,hm,dt,epoch,halfTimed,text,number,choice,why,labels,type Field,type Form} from './form-fields';
const AdminSimulation=lazy(()=>import('./admin-simulation'));
const EventView=lazy(()=>import('./event-view'));
import MatchCard from './match-card';
const SocialHub=lazy(()=>import('./social-hub'));
const RankingView=lazy(()=>import('./ranking-view'));
const BindAccount=lazy(()=>import('./bind-account'));
const Forms=lazy(()=>import('./forms-dialog'));
const ChangePassword=lazy(()=>import('./change-password'));
const ChangeUsername=lazy(()=>import('./change-username'));
const OwnerOffice=lazy(()=>import('./owner-office'));
const TreasureShop=lazy(()=>import('./treasure-shop'));
import ClubSectionButton,{SiteSwitchButton} from './club-sections';
import type {SiteInfo} from '../lib/site-mode';
import {goToSite} from '../lib/client/site-handoff';
import {TreasureIcon} from './treasure-entry';
import BonusPopup from './bonus-popup';
const GiftPopup=lazy(()=>import('./gift-popup'));
import RedPacketPopup,{useRedPacketPopup} from './red-packet';
import {useOtherInteractiveDialog} from './automatic-modal';
import {tourSeen} from '../lib/client/feature-tour';
import {prepareTreasureForm,formWriteRequestId} from '../lib/client/treasure-write';
import {registerClubWebMcp} from '../lib/client/club-webmcp';
const AccountManager=lazy(()=>import('./account-manager'));
// 天机战帖 announcement and the four's call to court (docs/DUELS.md); loaded once a duel game has started.
const DuelAlert=lazy(()=>import('./duel-alert'));
const PetNewsPopup=lazy(()=>import('./pet-news-popup'));
const TourPopup=lazy(()=>import('./new-feature-tour'));
const RaidIntroPopup=lazy(()=>import('./raid-intro'));
const PetDuelRoomDialog=lazy(()=>import('./pet-duel-room'));
const GuestManager=lazy(()=>import('./guest-manager'));
const BlockedWordsManager=lazy(()=>import('./blocked-words-manager'));
const PairingOddsPanel=lazy(()=>import('./pairing-odds-panel'));
const ApartPairsPanel=lazy(()=>import('./apart-pairs-panel'));
import FeatureGuide from './feature-guide';
const AvatarEditor=lazy(()=>import('./avatar-editor'));
import {Avatar} from './avatar';
import BrandLogo from './brand-logo';
import GardenLogo from './garden-logo';
import MyRealmCard from './my-realm-card';
import {ClubNavigationContext,useClubNavigation} from '../lib/client/club-navigation-react';
import EdgeBackSwipe from './swipe-gestures';
import {usePageTransition} from '../lib/client/page-transition';
import {type ClubPage,type EventTab,type RouteFocus,type SocialTab} from '../lib/client/club-navigation';
import Deferred from './deferred';
import {FrameBackpackEntry} from './frame-backpack';
const PetHome=lazy(()=>import('./pet-home').then(m=>({default:m.PetHome})));
const DeskPet=lazy(()=>import('./desk-pet'));
import {CarriedPetMark} from './pet-mark';
import InstallApp from './install-app';
import {disconnectPushForLogout} from '../lib/client/push-notifications';
const NotificationPrompt=lazy(()=>import('./notification-prompt'));
const GenderPrompt=lazy(()=>import('./gender-prompt'));
const PhonePrompt=lazy(()=>import('./phone-prompt'));
const NotificationSettings=lazy(()=>import('./notification-settings'));
import {achievementCatalog,achievementRanks} from '../lib/achievement-catalog';
import AchievementCollection from './achievement-collection';
import {canManageMembers} from '../lib/domain/member-managers';
import {startedDuels} from '../lib/client/duels';
import AliasNote from './alias-note';
const ScoreReminder=lazy(()=>import('./score-reminder'));
const empty=(t:string)=><div className="empty"><CalendarDays size={30}/><p>{t}</p></div>;
type DeletedEvent=ClubData['deletedEvents'][number];
/** What the club API returns for a write: an error, an account switch, a preview, or saved data. */
type ActionResponse={error?:string;actorMismatch?:boolean;preview?:unknown;[key:string]:unknown};
const auditActions:Record<string,string>={bookingClaim:'认领 / 纠正约场时段',pairingOdds:'临时排场概率',apartPairs:'不同场名单',eventRanking:'设置活动积分赛',enableRoleRankedEvents:'启用积分赛管理权限',pointsNext:'添加下一场积分赛',guestLevel:'修改来宾水平',guestGender:'修改来宾性别',feeAdvance:'设置场地或费用的垫付人',feeTransferPaid:'标记费用转账',friendSignup:'添加朋友并接龙',noShow:'缺席判负',noShowArrived:'缺席后确认到场',pointsStart:'开始积分赛',pointsPlay:'开始比赛',pointsLate:'迟到扣分与换人',pointsPresence:'确认到场或撤销误标',pointsReplace:'迟到后重新补排',tournamentDraw:'赛事抽签分组',tournamentStart:'赛事开赛',tournamentKnockout:'生成淘汰赛',tournamentReopen:'返回小组赛',schedulingMode:'切换排场方式',liveLineup:'调整本局上场人员',profileGender:'修改性别',profilePhone:'填写电话号码',notifyFees:'提醒未付款的球友',feePaid:'标记或撤销已付款',feePayeeRemove:'删除常用收款人',feeRecipient:'设置收款人和电话',liveStart:'开始实时排场',livePause:'暂停或恢复实时排场',livePreference:'调整轮休意愿',liveReady:'轮休后准备上场',repairEventDate:'修正活动日期',enableAllRanked:'统一所有对局计入积分',matchScoring:'修正对局计分方式',repairPlannedScoring:'修复预排积分赛计分',enableSignedRanking:'启用输赢加减分',enableEloRealms:'启用修为境界',grantPoints:'手动调整积分 / 修为',blockedWords:'更新屏蔽词',mergeEvents:'合并活动与场地接龙',initialize:'初始化群组',join:'加入群组',profile:'修改球友姓名',profileDetails:'修改球员档案',friend:'创建代报球友',event:'创建活动',eventStatus:'修改活动状态',deleteEvent:'删除活动',restoreEvent:'恢复活动',eventEdit:'编辑活动',booking:'新增场地预约',bookingEdit:'调整场地预约',bookingCancel:'取消场地',courtRegister:'场地接龙',courtCancel:'取消场地接龙',courtMoveQueue:'调整场地候补',register:'活动报名',cancel:'取消报名',moveQueue:'调整候补顺序',attendance:'历史参加记录',attendanceEdit:'修正历史参加记录',generate:'生成分组',swap:'交换球友',moveCourt:'调整比赛场地',lock:'锁定分组',publish:'发布分组',start:'开始比赛',cancelRound:'取消轮次',score:'录入比赛结果',void:'作废比赛',restoreMatch:'恢复作废比赛',cost:'记录费用',costOverride:'修正球费时段',bookingBearer:'调整场地费用承担',deleteCost:'移除费用',modes:'调整分摊模式',exemption:'调整费用豁免',settle:'保存费用分摊',settings:'编辑群组规则',rating:'调整初始实力',demo:'历史测试操作',role:'调整账号权限',simulationAccess:'调整长老权限',historyRules:'重算历史规则',challenge:'发起复仇',challengeRespond:'回应复仇',challengeMatch:'安排复仇局',tagVote:'打法标签投票',awardVote:'球友评选投票',playSettings:'调整活动玩法',handicap:'确认让分',createAccount:'开通道友账号',resetPassword:'重置道友密码',changeOwnPassword:'修改本人密码',changeUsername:'修改登录账号',changeLoginUsername:'修改登录账号',bind:'绑定账号登录',photoUpload:'上传照片',defaultAttendance:'启用默认参加',protectClubOwner:'启用宗主最高权限保护',createTrialAccounts:'开通试用账号'};
Object.assign(auditActions,{petSoulRelease:'仓库灵宠返魂',treasureProduct:'编辑宝阁宝物',treasureGrant:'调整羽币',treasureGiftPack:'发放宗门赏赐',treasureLottery:'宗主抽奖',treasureRedPacket:'宗主发红包',treasureRedeem:'兑换宝阁宝物',treasureOrder:'处理宝阁兑换',treasureHornUse:'使用传音玉简',frameDraw:'抽机缘匣',frameSell:'出售灵环',frameSwap:'调整球友灵环',frameUpgrade:'升级灵环',talismanBuy:'购买灵符',talismanUse:'使用灵符',talismanSettings:'调整灵符',treasureStreakReward:'调整连续到场奖励',bountySettings:'调整悬赏令',bountyRespond:'回应悬赏令'});
export default function ClubApp({site}:{site?:SiteInfo}={}){
 const wuxia=useVisualTheme();
 // 灵宠园站（竖屏《寻灵》）只有灵宠园；羽林大会配了灵宠园站地址后，灵宠园改到那边打开（docs/GARDEN_SITE.md）。
 const gardenSite=site?.mode==='garden',gardenAway=!gardenSite&&site?.gardenOrigin?site.gardenOrigin:undefined;
 const [binding,setBinding]=useState(false),[changingPassword,setChangingPassword]=useState(false),[changingUsername,setChangingUsername]=useState(false),[genderAsked,setGenderAsked]=useState(false),[phoneAsked,setPhoneAsked]=useState(false);
 const [rankingPeriod,setRankingPeriod]=useState('quarterly'),[rankingFormat,setRankingFormat]=useState<'all'|'singles'>('all');
 const [year,setYear]=useState(Number(month(Date.now()).slice(0,4))),[data,setData]=useState<any>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[period,setPeriod]=useState(month(Date.now())),[form,setForm]=useState<Form|null>(null),[danger,setDanger]=useState<any>(null),[preview,setPreview]=useState<any>(null);
 const {route,navigation}=useClubNavigation(data?.me?.id??data?.user?.id,gardenSite?'garden':gardenAway?'away':'club');
 const leavingForGarden=useRef(false),leaveForGarden=gardenAway?()=>void goToSite(gardenAway):undefined;
 useEffect(()=>{
  if(!gardenAway||route.page!=='pets'||!navigation||leavingForGarden.current)return;
  // 留下约场首页，从灵宠园站按返回能回到这里；再带着登录去灵宠园站。
  leavingForGarden.current=true;navigation.replaceRoute({page:'home'});void goToSite(gardenAway);
 },[gardenAway,route.page,navigation]);
 const {page,eventId,tab,playerId:profilePlayerId,socialTab}=route;
 // 宝阁属于约场（2026-12-14 宗主：商店回到羽毛球那边），灵宠园只有灵宠页。
 const garden=page==='pets';
 // 排名 builds thousands of elements (rows, realm badges, the podium's moving frames). After the first visit it stays
 // mounted but hidden (React Activity: no effects, display:none), so coming back shows it at once instead of building it again.
 const [rankingKept,setRankingKept]=useState(false);
 if(page==='ranking'&&!rankingKept)setRankingKept(true);
 const activityScope=requestedActivity(page,eventId);
 const setPage=(value:string)=>navigation?.navigate({page:value as ClubPage});
 const setTab=(value:string)=>navigation?.navigate({...route,tab:value as EventTab});
 usePageTransition(route,navigation);
 const setSocialTab=(value:string)=>navigation?.navigate({page:'social',socialTab:value as SocialTab});
 useEffect(()=>{const selection=navigation?.rankingSelection;if(selection){setPeriod(selection.period);setYear(selection.year);setRankingPeriod(selection.rankingPeriod);setRankingFormat(selection.format==='singles'?'singles':'all')}},[navigation,route]);
 const [deferredBonuses,setDeferredBonuses]=useState<{accountId:string;ids:string[]}>({accountId:'',ids:[]});
 const visitBonuses=(data?.me?.bonusNotices??[]).filter((n:{id:string})=>deferredBonuses.accountId!==data?.me?.id||!deferredBonuses.ids.includes(n.id));
 const [deferredGifts,setDeferredGifts]=useState<{accountId:string;ids:string[]}>({accountId:'',ids:[]});
 const waitingGifts=(data?.me?.giftNotices??[]).filter((n:{id:string})=>deferredGifts.accountId!==data?.me?.id||!deferredGifts.ids.includes(n.id));
 // 约场仍接收 MVP、活动悬赏与录分提醒；礼物只在游戏区展示和确认。
 const visitGifts=garden?waitingGifts:[];
 // A bounty offer pops up once per visit (docs/BOUNTIES.md); closing it leaves the offer on the home and activity pages.
 const [laterBounties,setLaterBounties]=useState<string[]>([]);
 const popupBounty=data?.me&&data.settings?.bounty?pendingBountyOffers(data,Date.now()).find(o=>!laterBounties.includes(o.eventId+'|'+o.playerId)):undefined;
 const refreshSequence=useRef(0),dataSnapshot=useRef<any>(null),actionInFlight=useRef(false),sessionInvalidated=useRef(false),pageActive=useRef(false);dataSnapshot.current=sessionInvalidated.current?null:data;
 useEffect(()=>{pageActive.current=true;return()=>{pageActive.current=false}},[]);
 const readValidator=useRef<{etag:string;period:string;year:number;scope:string}|null>(null);
 // The part shapes and hashes (lib/client/club-parts.ts) of the very view held, with its month, year and scope.
 const heldParts=useRef<HeldClubParts&{period:string;year:number;scope:string}|null>(null);
 // The view last read on this device (lib/client/club-cache.ts): the first read after opening the app asks only for the
 // parts changed since. It is never shown by itself, only used to complete what the server answers.
 const [diskRead]=useState(()=>typeof window==='undefined'?null:readClubCache()),diskReadUsed=useRef(false),[cacheWriter]=useState(()=>createClubCacheWriter());
 const readKey=JSON.stringify([activityScope,period,year]),currentReadKey=useRef(readKey);currentReadKey.current=readKey;
 const minimumReadRevision=useRef(0),lineupFormSnapshot=useRef<Form|null>(null);
 useLayoutEffect(()=>{lineupFormSnapshot.current=form},[form]);
 const failedRefreshes=useRef(0),lastSynced=useRef(Date.now());
 const loadView=useCallback(async(options?:{full?:boolean;manual?:boolean;saved?:Response})=>{
  if(sessionInvalidated.current||readKey!==currentReadKey.current)return;
  const request=++refreshSequence.current,snapshot=dataSnapshot.current,requestScope=options?.full?'':activityScope;
  const validator=readValidator.current?.period===period&&readValidator.current.year===year&&readValidator.current.scope===requestScope&&snapshot?.me?readValidator.current:null;
  const kept=heldParts.current;let held:HeldClubParts|null=kept&&kept.data===snapshot&&kept.period===period&&kept.year===year&&kept.scope===requestScope&&snapshot?.me?kept:null;
  try{
   if(!held&&!snapshot&&diskRead&&!diskReadUsed.current){
    diskReadUsed.current=true;const disk=await diskRead;
    if(sessionInvalidated.current||readKey!==currentReadKey.current)return;
    if(disk&&disk.period===period&&disk.year===year&&disk.scope===requestScope)held=disk;
   }
   // Ask only for the parts that changed; when the answer cannot be completed exactly from the view held, read once more
   // in full without the header.
   for(let parts=true;;parts=false){
   const saved=parts?options?.saved:undefined;
   const r=saved??await fetchReadWithRetry('/api/club?month='+period+'&year='+year+(requestScope?'&activity='+encodeURIComponent(requestScope):''),{cache:'no-store',headers:parts?{...(validator?{'If-None-Match':validator.etag}:{}),[clubPartsHeader]:clubPartsRequest(held)}:{}});
   if(sessionInvalidated.current||readKey!==currentReadKey.current)return;
   if(request===refreshSequence.current&&[401,403].includes(r.status)){
    readValidator.current=null;heldParts.current=null;cacheWriter.reset();void clearClubCache();minimumReadRevision.current=0;dataSnapshot.current=null;setData(null);setForm(null);setDanger(null);setPreview(null);setBinding(false);setChangingPassword(false);setChangingUsername(false);
   }
   if(r.status===304){
    if(!parts||!validator||!snapshot)throw new Error('资料缓存已更新，请重新加载');
    if(request===refreshSequence.current){failedRefreshes.current=0;lastSynced.current=Date.now();setError('')}
    return snapshot;
   }
   const body:unknown=await r.json().catch(()=>{if(saved)return null;throw new Error('服务暂时无法响应，请稍后重试')});
   if(sessionInvalidated.current||readKey!==currentReadKey.current)return;
   if(!r.ok)throw new Error((body as {error?:string}|null)?.error||'暂时无法同步数据');
   const merged=mergeClubParts(body,parts?held:null),d:typeof dataSnapshot.current=merged?.data;
   // A part left out that this view does not hold, or parts completed for another account or scope.
   const heldView=held?.data as {me?:{id?:string};activityScope?:string}|undefined;
   // 附带视图和普通读取复用相同的合并、权限范围、版本及阵容检查。不可用时只重读，不重发写入。
   if(saved&&(!merged?.shapes||!isClubResponse(d)||!snapshot?.me||d?.me?.id!==snapshot.me.id||
    d.period!==period||d.rankingYear!==year||!validResponseScope(d,requestScope)||readBelowRevision(d,minimumReadRevision.current)))continue;
   if(parts&&(!merged||held&&merged.shapes&&(d?.me?.id!==heldView?.me?.id||(d?.activityScope??'')!==(heldView?.activityScope??''))))continue;
   if(!merged||!isClubResponse(d))throw new Error('服务返回的资料暂不可用，请稍后重试');
   if(!validResponseScope(d,requestScope))throw new Error('活动资料已切换，请重新加载');
   if(request===refreshSequence.current){
    if(readBelowRevision(d,minimumReadRevision.current)){readValidator.current=null;setError('资料仍在同步，请稍候');return dataSnapshot.current}
    if(typeof d.revision==='number')minimumReadRevision.current=Math.max(minimumReadRevision.current,d.revision);
    const shownForm=lineupFormSnapshot.current;
    if(!actionInFlight.current&&d.me?.id===dataSnapshot.current?.me?.id&&shownForm&&liveLineupFormChanged(shownForm,d)){
     lineupFormSnapshot.current=null;setForm((current:Form|null)=>current===shownForm?null:current);
     toast.info('阵容已更新，已同步最新阵容，请重新选择。');
    }
    if(dataSnapshot.current?.me?.id&&dataSnapshot.current.me.id!==d.me?.id){setForm(null);setDanger(null);setPreview(null);setBinding(false);setChangingPassword(false);setChangingUsername(false)}
    if(dataSnapshot.current?.me?.id&&d.me?.id&&dataSnapshot.current.me.id===d.me.id){const old=dataSnapshot.current.achievements?.[d.me.playerId],next=d.achievements?.[d.me.playerId];if(old&&next){const fresh=achievementCatalog.filter(a=>typeof old.progress[a.id]?.level==='number'&&next.progress[a.id]?.level>old.progress[a.id].level);if(fresh.length)toast.success('仙箓晋品：'+fresh.map(a=>a.name+' · '+(achievementRanks[next.progress[a.id].level-1]?.name??'Lv.'+next.progress[a.id].level)).join('、'))}}
    const etag=r.headers.get('ETag');readValidator.current=etag&&d.me?{etag,period,year,scope:requestScope}:null;
    heldParts.current=merged.shapes&&d.me?{data:d,shapes:merged.shapes,period,year,scope:requestScope}:null;
    if(merged.shapes&&d.me?.id)cacheWriter.save({data:d,shapes:merged.shapes,period,year,scope:requestScope,accountId:d.me.id,savedAt:Date.now()});
    dataSnapshot.current=d;setData(d);failedRefreshes.current=0;lastSynced.current=Date.now();setError('');
   }
   return d;
   }
  }catch(e){if(request===refreshSequence.current){
   readValidator.current=null;failedRefreshes.current++;
   // A single slow poll stays quiet; the banner appears when the trouble persists, with nothing to show yet, or on a manual refresh.
   if(syncFailureVisible({manual:options?.manual,hasData:!!dataSnapshot.current,failures:failedRefreshes.current,lastSyncedAt:lastSynced.current}))setError((e as Error).message);
  }}
  finally{if(request===refreshSequence.current)setLoading(false)}
 },[period,year,activityScope,readKey,diskRead,cacheWriter]);
 const [reads]=useState(()=>createPendingRead<Awaited<ReturnType<typeof loadView>>>());
 useLayoutEffect(()=>{
  refreshSequence.current++;readValidator.current=null;reads.reset();
 },[activityScope,period,year,reads]);
 const refresh=useCallback((options?:{full?:boolean;manual?:boolean;automatic?:boolean;saved?:Response})=>{
  if(sessionInvalidated.current||readKey!==currentReadKey.current)return Promise.resolve(undefined);
  const key=JSON.stringify([readKey,!!options?.full,dataSnapshot.current?.me?.id,minimumReadRevision.current]);
  return reads.run(key,!!options?.automatic&&!options.manual&&!options.full,()=>loadView(options));
 },[loadView,readKey,reads]);
 // 首领的气血由手机按时间自己算（raidProject），不用勤问：自己那一场在打 10 秒一刷，只有别人在打 15 秒一刷，好让新出手的人很快算进来
 const raid=page==='pets'?data?.treasureShop?.pets?.battle?.raid?.raid:undefined;
 // a live raid is followed on its own (app/pet-raid.tsx useFreshRaid); the whole view then every 30–60 seconds
 const raidPoll=raid?.live?.length?30000:0;
 const liveRefreshing=(page==='events'&&tab==='rounds'&&(!data||scopePending(data,activityScope)))||fastLineupRefresh(page,eventId,tab,data);
 useEffect(()=>{if(page==='simulation')return;
  const poll=createClubRefresh({
   automaticFloor:page==='pets'&&!liveRefreshing&&!raidPoll?worldRefreshFloor:undefined,
   refresh:urgent=>refresh({automatic:!urgent}),
   available:()=>!document.hidden&&navigator.onLine,
   schedule:(callback,delay)=>setTimeout(callback,delay),
   cancel:timer=>clearTimeout(timer as ReturnType<typeof setTimeout>),
  },{
   base:liveRefreshing?3000:raidPoll||15000,
   maximum:liveRefreshing?3000:activityScope?15000:60000,
   version:page==='home'?homeRefreshVersion:clubRefreshVersion,
  });
  const wake=()=>poll.wake(),wakeSoon=()=>poll.wakeSoon(),immediate=['offline','yulin:push-changed','yulin:club-stale'],spread=['online','focus','pageshow'];document.addEventListener('visibilitychange',wakeSoon);for(const name of immediate)window.addEventListener(name,wake);for(const name of spread)window.addEventListener(name,wakeSoon);return()=>{poll.stop();document.removeEventListener('visibilitychange',wakeSoon);for(const name of immediate)window.removeEventListener(name,wake);for(const name of spread)window.removeEventListener(name,wakeSoon)}},[refresh,liveRefreshing,raidPoll,page,activityScope]);
 // The screens a member opens next (活动详情、排名、道友、表单、记分) are separate downloads. Fetch them once the phone is idle,
 // so the first tap shows the screen at once instead of 「正在加载…」. Skipped on data saver or 2G; a failed fetch is ignored and
 // the screen still loads on demand.
 const signedIn=!!data?.me;
 useEffect(()=>{
  if(!signedIn)return;
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  if(connection?.saveData||/2g/.test(connection?.effectiveType??''))return;
  const warm=()=>{for(const load of [()=>import('./event-view'),()=>import('./ranking-view'),()=>import('./social-hub'),()=>import('./forms-dialog'),()=>import('./score-dialog')])load().catch(()=>{})};
  if(typeof requestIdleCallback==='function'){const handle=requestIdleCallback(warm,{timeout:5000});return()=>cancelIdleCallback(handle)}
  const timer=setTimeout(warm,2500);return()=>clearTimeout(timer);
 },[signedIn]);
 useEffect(()=>{
  const invalidate=(sessionChanged=true)=>{
   if(sessionInvalidated.current)return;sessionInvalidated.current=true;reads.reset();if(sessionChanged){cacheWriter.stop();void clearClubCache()}readValidator.current=null;heldParts.current=null;refreshSequence.current++;dataSnapshot.current=null;
   flushSync(()=>{setData(null);setForm(null);setDanger(null);setPreview(null);setBinding(false);setChangingPassword(false);setChangingUsername(false);setBusy(false);setError('');setLoading(true)});
   location.replace('/');
  };
  const sync=listenForSessionChanges(()=>invalidate()),restore=(event:PageTransitionEvent)=>{if(event.persisted)invalidate(false)};
  window.addEventListener('pageshow',restore);
  return()=>{sync.stop();window.removeEventListener('pageshow',restore)};
 },[cacheWriter,reads]);
 async function action(action:string,payload:Record<string,unknown>,close=true,quiet=false){
  if(sessionInvalidated.current)throw new Error('登录状态已更新，请重新登录');
  if(actionInFlight.current)throw new Error('正在保存，请稍候');
  actionInFlight.current=true;const submittedForm=form,submittedOwner=dataSnapshot.current?.me?.id;setBusy(true);
  try{
   const sameAccount=()=>pageActive.current&&!sessionInvalidated.current&&!!submittedOwner&&dataSnapshot.current?.me?.id===submittedOwner;
   const base=heldParts.current,sequence=refreshSequence.current;
   const headers:Record<string,string>={'Content-Type':'application/json'};
   if(submittedOwner&&base&&base.data===dataSnapshot.current&&base.period===period&&base.year===year&&base.scope===activityScope){
    headers[clubRefreshHeader]=new URLSearchParams({month:period,year:String(year),...(activityScope?{activity:activityScope}:{})}).toString();
    headers[clubPartsHeader]=clubPartsRequest(base);
   }
   const r=await fetchWithWakeRetry('/api/club',{method:'POST',headers,body:JSON.stringify({action,payload,requestId:formWriteRequestId(submittedForm,action),revision:dataSnapshot.current?.revision,actor:submittedOwner})},{canRetry:sameAccount});
   const receipt=r.ok&&headers[clubRefreshHeader]?r.headers?.get(clubReceiptHeader):null;
   const d:ActionResponse=receipt?JSON.parse(decodeURIComponent(receipt)):await (r.json() as Promise<ActionResponse>).catch(()=>({error:'服务暂时无法响应，请稍后重试'}));
   if(d.actorMismatch){await refresh();throw new Error(d.error)}
   if(r.status===409){
    readValidator.current=null;await refresh();
    if(action==='petPracticeStart')throw new Error(d.error||'练习次数已更新，请再试一次');
    if(['liveLineup','swap','liveSwap'].includes(action)){
     setForm((current:Form|null)=>current===submittedForm?null:current);
     throw new Error(d.error||'阵容已更新，已同步最新阵容，请重新选择。');
    }
    throw new Error((action.startsWith('treasure')||['register','courtRegister','friendSignup','score'].includes(action))?(d.error||'资料已更新，请重新确认'):'资料刚刚有更新，已自动刷新，请确认后再操作一次');
   }
   if(!r.ok)throw new Error(d.error);
   if(submittedOwner!==dataSnapshot.current?.me?.id)return d;
   if(d.preview){setPreview(d.preview);setForm((current:Form|null)=>current===submittedForm?null:current);toast.success('已生成重算预览，尚未保存');return d}
   if(typeof d.revision==='number')minimumReadRevision.current=Math.max(minimumReadRevision.current,d.revision);
   readValidator.current=null;
   // 提交期间有别的刷新或页面切换时，不让旧响应盖掉新数据。
   const useSaved=receipt&&sequence===refreshSequence.current&&base===heldParts.current&&readKey===currentReadKey.current;
   if(receipt&&!useSaved)void r.body?.cancel().catch(()=>{});
   await refresh(useSaved?{saved:r}:undefined);
   if(submittedOwner!==dataSnapshot.current?.me?.id)return d;
   if(action==='deleteEvent'&&navigation?.route.page==='events'&&navigation.route.eventId===payload.eventId)navigation.replaceRoute({page:'events'});
   if(close)setForm((current:Form|null)=>current===submittedForm?null:current);
   if(!quiet)toast.success(action==='petSoulRelease'?(d.duplicate?'返魂请求已处理，不会重复返还':(typeof d.soulReleaseCoins==='number'?`返魂完成，已返还 ${d.soulReleaseCoins} 灵兽币`:'返魂完成')+(d.warehouseRefilled===true?'，待安置的奖励已补入仓库':'')):action==='petGift'?'已赠予 1 颗灵蛋':action==='petGiftRevoke'?'已收回 1 颗灵蛋':action==='friendSignup'?'朋友已加入场地接龙，满员时自动候补':action==='notifyFees'?'已提醒还没标记付款的球友':action==='feeTransferPaid'?(payload.paid?'已标记转账':'已撤销转账标记'):action==='feeAdvance'?'已更新垫付人':action==='feePaid'?(payload.paid?'已标记为已付款':'已撤销付款标记'):action==='settle'?(payload.confirmed?'分摊已确认，球友可以查看每人金额':'分摊草稿已保存'):action==='deleteEvent'?'活动已删除，可在已删除活动中恢复':action==='restoreEvent'?'活动已恢复':'已保存');
   return d;
  }catch(e){toast.error((e as Error).message);throw e}
  finally{actionInFlight.current=false;setBusy(false)}
 }
 const live=useRef<any>({});live.current={data,refresh,action};
 function usernameChanged(){setChangingUsername(false);navigation?.reset();location.replace('/')}
 async function signOut(){navigation?.reset();try{const pushEndpoint=await disconnectPushForLogout();const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout',...(pushEndpoint?{pushEndpoint}:{})})});if(!response.ok)throw new Error('退出登录未完成，请重试');cacheWriter.stop();await clearClubCache();notifySessionChange();location.replace('/')}catch(e){toast.error(e instanceof Error?e.message:'退出登录未完成，请重试')}}
 const send=(a:string,p:any)=>{void action(a,p).catch(()=>{})};
 const admin=data?.me?.role==='admin',name=(id:string)=>data?.players?.find((p:ClubData['players'][number])=>p.id===id)?.name??'未知道友';
 // A 化名符 name never goes into an edit form: renaming starts from the stored name (lib/domain/alias.ts).
 const trueName=(id:string)=>{const p=data?.players?.find((p:ClubData['players'][number])=>p.id===id);return p?.trueName??p?.name??'未知道友'};
 const myGender:string|undefined=data?.players?.find((p:PlayerView)=>p.id===data?.me?.playerId)?.profile?.gender;
 const myPhone:string|undefined=data?.players?.find((p:PlayerView)=>p.id===data?.me?.playerId)?.profile?.phone;
 const petRun=(a:string,payload:Record<string,unknown>)=>action(a,payload,false,true);
 // 不在约场挂载游戏房间或连接 WebSocket。进入游戏区才尝试续战。
 const openRoom=useSyncExternalStore(subscribeDuelRoom,duelRoomNow,()=>null);
 const refreshBattles=async()=>{
  const fresh=await refresh();
  return fresh?.me?.id===data?.me?.id?fresh?.treasureShop?.pets?.battle?.battles:undefined;
 };
 const duelDone=useCallback(()=>{void refresh()},[refresh]);
 // 首领战的横幅和活动介绍：去灵宠园的斗法，把首领战卷到眼前（lib/client/pet-tab.ts）
 const openRaid=useCallback(()=>{askPetTab('battle');navigation?.navigate({page:'pets'});showRaid()},[navigation]);
 // the room this tab had open comes back after a reload (a new version of the site while matching), while that duel is on
 const liveDuel=data?.treasureShop?.pets?.battle?.duel?.current;
 // 自己出招的斗法打到一半（2026-12-13）也在约战房间里打：重新打开页面时照样回到房间
 const manualId=data?.treasureShop?.pets?.battle?.manual?.id,liveDuelId=liveDuel?.status==='accepted'?liveDuel.id:manualId?'battle:'+manualId:undefined;
 const duelPlayer=data?.me?.playerId,canResume=garden&&!!duelPlayer&&!scopePending(data,activityScope);
 const duelRoom=canResume?(openRoom??restorableDuelRoom(liveDuelId)):null;
 useEffect(()=>{if(!garden||!duelPlayer)suspendDuelRoom()},[garden,duelPlayer,openRoom]);
 useEffect(()=>{if(canResume)resumeDuelRoom(liveDuelId)},[canResume,duelPlayer,liveDuelId]);
 const open=(title:string,a:string,v:Record<string,unknown>,fields:Field[],convert?:Form['convert'],description?:string)=>setForm(prepareTreasureForm({title,action:a,values:v,fields,convert,description}));
 live.current.open=open;
 // 未改动球员和榜单选择时，保留档案回调，避免后台排名的每一行都收到新属性。
 const formatSelection=useCallback((format=rankingFormat)=>format==='singles'?{format:'singles' as const}:{},[rankingFormat]);
 const profilePlayers:PlayerView[]|undefined=data?.players,ownPlayerId:string|undefined=data?.me?.playerId;
 const openProfile=useCallback((id=ownPlayerId)=>{
  const target=profilePlayers?.find(p=>p.id===id);
  if(target?.guest||target?.guestEventId)return;
  return id?navigation?.openPlayer(id,{period,year,rankingPeriod:rankingPeriod==='annual'?'annual':'quarterly',...formatSelection()}):navigation?.navigate({page:'social'});
 },[ownPlayerId,profilePlayers,navigation,period,year,rankingPeriod,formatSelection]);
 const selectRankingQuarter=(value:string)=>{setPeriod(value);navigation?.updateRankingSelection({period:value,year,rankingPeriod:rankingPeriod==='annual'?'annual':'quarterly',...formatSelection()})};
 const selectRankingYear=(value:number)=>{setYear(value);navigation?.updateRankingSelection({period,year:value,rankingPeriod:rankingPeriod==='annual'?'annual':'quarterly',...formatSelection()})};
 const selectRankingPeriod=(value:string)=>{const cycle=value==='annual'?'annual':'quarterly';setRankingPeriod(cycle);navigation?.updateRankingSelection({period,year,rankingPeriod:cycle,...formatSelection()})};
 const selectRankingFormat=(value:string)=>{const format=value==='singles'?'singles':'all';setRankingFormat(format);navigation?.updateRankingSelection({period,year,rankingPeriod:rankingPeriod==='annual'?'annual':'quarterly',...formatSelection(format)})};
 // A focus brings a match or a section of the tab into view (docs/JUMP_TO_MATCH.md).
 const openEvent=(id:string,t='overview',focus?:RouteFocus)=>navigation?.navigate({page:'events',eventId:id,tab:(t==='matches'?'rounds':t) as EventTab,...(focus?{focus}:{})});
 /** The activity's rounds at one match, with its score form when asked (docs/JUMP_TO_MATCH.md). */
 const openMatch=(eventId:string,matchId:string,score=false)=>{if(score)requestMatchScore(matchId);navigation?.navigate({page:'events',eventId,tab:'rounds',focus:{matchId}})};
 useEffect(()=>{
  if(!navigation||!data?.me||scopePending(data,activityScope))return;
  if(route.page==='events'&&route.eventId&&data.mergedEventTargets?.[route.eventId])navigation.replaceRoute({...route,eventId:data.mergedEventTargets[route.eventId]});
  else if(route.page==='events'&&route.eventId&&!data.events.some((e:any)=>e.id===route.eventId))navigation.replaceRoute({page:'events'});
  else if(route.page==='social'&&route.playerId&&!data.players.some((p:PlayerView)=>p.id===route.playerId&&!p.guestEventId&&!p.guest))navigation.replaceRoute({page:'social'});
  else if((route.page==='admin'&&!canManageMembers(data.me))||(route.page==='simulation'&&!data.permissions.canUseSimulation))navigation.replaceRoute({page:'me'});
 },[navigation,data,route,activityScope]);
 useEffect(()=>registerClubWebMcp({current:()=>live.current.data,refresh:()=>live.current.refresh({full:true}),openSignup:(event,booking,me)=>{
  live.current.open('接龙确认 · '+event.title,'courtRegister',{bookingId:booking.id,playerId:me.playerId,arrival:dt(booking.start),departure:dt(booking.end),note:''},[halfTimed('arrival','参加开始'),halfTimed('departure','参加结束'),text('note','备注')],(values:Record<string,unknown>)=>({...values,arrival:epoch(String(values.arrival)),departure:epoch(String(values.departure))}),'确认参加场地与时段后提交接龙；满员时自动候补。');
 }}),[]);
 const regs=(ev:any)=>data.registrations.filter((r:any)=>r.eventId===ev.id&&r.status!=='cancelled').sort((a:any,b:any)=>a.sequence-b.sequence);
 const eventCard=(ev:ClubData['events'][number])=>{const capacity=eventCapacitySummary(ev,data.bookings,data.registrations);return <button className="event-card" key={ev.id} onClick={()=>openEvent(ev.id)}><div className="date-box"><b>{fmt(ev.start,{day:'2-digit'}).replace(/\D/g,'')}</b><span>{fmt(ev.start,{month:'numeric'})}</span><small>{fmt(ev.start,{weekday:'short'})}</small></div><div className="event-info"><div className="row"><h3>{ev.title}</h3><EventStatusBadge e={ev} capacity={capacity}/></div><p><span>{formatLabel(eventFormat(ev))}</span> · <span className="event-card-time"><Clock size={15}/>{hm(ev.start)}–{hm(ev.end)}</span> · <span className="event-card-venue">{ev.venue}</span></p><div className="row event-capacity-row"><span className="event-capacity-count" aria-label={(capacity.scoped?'高峰人数':'已报名')+capacity.occupied+'，上限'+capacity.capacity+(capacity.slots>1?'个名额':'人')} title={capacity.people+'位球友，各场高峰合计'+capacity.occupied+'人'}><Users size={15}/>{capacity.scoped?'高峰 ':''}<strong>{capacity.occupied} / {capacity.capacity}</strong>{capacity.slots>1?'名额':'人'}<span className="event-capacity-slots">· {capacity.slots}时段</span></span><span className="muted">我：{labels[regs(ev).find((r:ClubData['registrations'][number])=>r.playerId===data.me.playerId)?.status]??'尚未报名'}</span></div>{eventFormat(ev)==='practice'&&<small className="prewrap">{ev.note}</small>}{capacity.courts.length>1&&<small>{capacity.courts.length} 个场地时段 · 点开查看接龙</small>}<PointsMatchBadge e={ev}/></div><EventCardDecoration/></button>};
 function newEvent(tournament=false){const form=newEventForm(Date.now(),tournament,canManageRankedEvent(data.me),feeMembers(data.players));open(form.title,form.action,form.values,form.fields,form.convert,form.description)}
 const otherDialog=useOtherInteractiveDialog();
 const automaticBlocked=busy||!!duelRoom||visitGifts.length>0||visitBonuses.length>0||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername||(!gardenSite&&needsGender(myGender)&&!genderAsked)||(!gardenSite&&needsPhone(myPhone)&&!phoneAsked);
 // 沿用俱乐部快照与红包过期时钟；约场区不弹、不认领、不记已读，不加请求。
 const redPopup=useRedPacketPopup(data?.me?.playerId&&page!=='simulation'?data.redPackets:undefined,!garden||automaticBlocked||!!otherDialog);
 const redModal=garden&&redPopup.modal;
 const pets=data?.treasureShop?.pets,battle=pets?.battle,raidNotice=battle?.raid?.raid;
 // 资格改变时丢弃旧计数、旧卡片和仍在等待的请求，复用正常的提醒加载流程。
 const reminderScope=JSON.stringify([data?.me?.id,!!battle?.banReason]);
 // 灵宠大赛的教程（2026-12-15）：宗主开了一届、还没结束时才弹
 const cupOn=!!battle?.cup?.cup&&battle.cup.cup.phase!=='done'&&battle.cup.cup.phase!=='stopped';
 const needsTour=!!(data?.me?.playerId&&battle?.duel&&battle.learning&&cupOn&&!tourSeen(data.me.id));
 const needsRaid=!!(data?.me?.playerId&&raidNotice?.on&&!raidIntroSeen(raidNotice.id,data.me.id));
 const gameNotice=!!(waitingGifts.length||redPopup.waiting?.length||battle?.unseen||liveDuelId||liveDuel&&!liveDuel.mine||needsRaid||pets?.weeklyTrial?.cleared&&!pets.weeklyTrial.claimed);
 const courtDuel=!!data?.me&&page!=='simulation'&&startedDuels(data,Date.now()).length>0;
 const introductionBlocked=automaticBlocked||otherDialog==='manual'||redModal||courtDuel||(battle?.unseen??0)>0;
 if(scopePending(data,activityScope))return error?<main className="shell"><p className="error">{error}</p><button className="primary" onClick={()=>void refresh()}>重新加载</button><button className="ghost" onClick={()=>setPage('events')}>返回活动</button></main>:<AppLoading garden={gardenSite}/>;
 const viewedRules=data?.seasons?.find((s:any)=>s.id===period)?.rules??data?.settings?.rules;
 const context={data,refresh,admin,name,open,send,action,setDanger,busy,openEvent,openProfile,regs};
 // Member accounts and recorded friends: on the admin page, and for testers on a page of their own (docs/TESTER_MEMBER_MANAGEMENT.md).
 const memberPanels=<><Disclosure label="道友账号管理"><Deferred><AccountManager data={data} refresh={refresh} onEditName={(account:AccountView)=>open('修改名字','profile',{playerId:account.playerId,name:trueName(account.playerId)},[text('name','名字')])} onSelfUsernameChanged={usernameChanged}/></Deferred></Disclosure><Disclosure label="临时来宾管理"><Deferred><GuestManager ctx={context}/></Deferred></Disclosure></>;
 if(loading||data?.me&&!navigation)return <AppLoading garden={gardenSite}/>;
 if(!data)return <main className="shell"><h1>暂时无法连接群组</h1><p className="error">{error}</p><button className="primary" onClick={()=>refresh()}>重新加载</button><a className="ghost" href="/">重新登录</a></main>;
 return <ClubNavigationContext.Provider key={data?.me?.id??data?.user?.id??'loading'} value={navigation}><ErrorDialog/><EyeCareSync/><main className={'shell app-compact'+(garden?' club-garden':'')}><Toaster richColors position="top-center"/><PullToRefresh from={garden?'.club-header':undefined}/><EdgeBackSwipe canGoBack={()=>!!navigation?.canGoBack} onBack={()=>history.back()}/>{(page==='home'||page==='pets')&&<header className={'topbar'+(data.me?' club-header':'')}>
  <div className="brand-lockup">{garden?<GardenLogo/>:<BrandLogo/>}<button className="brand" aria-label={gardenSite?'寻灵首页':garden?'灵宠园首页':'约场首页'}
   onClick={()=>setPage(garden?'pets':'home')}>
   {/* 灵宠园顶上有自己的名字和标志（2026-12-14 宗主）。 */}
   {gardenSite?'寻灵':garden?'灵宠园':data.settings?.name??'羽林大会'}<span>{gardenSite?'灵宠园 · 养灵斗法':garden?(data.settings?.name??'羽林大会')+' · 养灵斗法':wuxia?'以羽为剑 · 会友江湖':'以球会友 · 一拍一境'}</span>
  </button></div>
  <div className="actions reminder-top-actions"><div className="top-icon-row">
   {data.me&&garden&&!gardenSite&&<ClubSectionButton navigation={navigation} garden={garden} notice={gameNotice}/>}
   {data.me&&gardenSite&&<SiteSwitchButton onSignOut={()=>void signOut()}/>}
   <ClubHeaderTheme/><EyeCareToggle/>
   {page==='home'&&data.me&&<TreasureIcon balance={data.treasureShop?.balance??0} active={false} onOpen={()=>setPage('treasure')}/>}
   {page==='home'&&<ReminderButton key={reminderScope} accountId={data.me?.id} refreshKey={page} onOpen={()=>setPage('reminders')}/>}
  </div>{data.me&&!garden&&<ClubSectionButton navigation={navigation} garden={false} notice={gameNotice} away={leaveForGarden}/>}{admin&&<span className="badge">{data.me.isOwner?'宗主 · 最高权限':'副宗主'}</span>}{!admin&&data.me?.simulationTester&&<span className="badge">长老</span>}</div>
 </header>}
 {data.me&&page!=='simulation'&&<HornBanner horns={data.hornBroadcasts} name={name} onOpen={()=>setPage('treasure')}/>}{data.me?.playerId&&garden&&raidNotice&&<Deferred><RaidBanner raid={battle.raid} name={name} onOpen={openRaid}/></Deferred>}{data.me&&garden&&<Deferred><TalismanCast items={data.treasureShop?.talismans?.items}/></Deferred>}{data.me&&page!=='simulation'&&<BountyHonorBanner honors={data.bountyHonors} name={name} onOpen={id=>openEvent(id,'overview')}/>}
 {courtDuel&&<Deferred><DuelAlert data={data} blocked={!!duelRoom||redModal||busy||!!popupBounty||visitBonuses.length>0||visitGifts.length>0||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername} onOpenMatch={(id:string,matchId:string)=>openMatch(id,matchId)}/></Deferred>}{data.me&&page!=='simulation'&&<Deferred><ScoreReminder key={data.me.id} ctx={context} onOpenMatch={(id,matchId)=>openMatch(id,matchId,true)} hideBar={page==='home'} blocked={!!duelRoom||redModal||busy||visitBonuses.length>0||visitGifts.length>0||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername}/>{popupBounty&&!visitBonuses.length&&!busy&&!error&&!form&&!danger&&!preview&&!binding&&!changingPassword&&!changingUsername&&<BountyOffer offer={popupBounty} title={data.events.find((e:Event)=>e.id===popupBounty.eventId)?.title??''} busy={busy} onLater={()=>setLaterBounties(l=>[...l,popupBounty.eventId+'|'+popupBounty.playerId])} onRespond={accept=>{setLaterBounties(l=>[...l,popupBounty.eventId+'|'+popupBounty.playerId]);void action('bountyRespond',{eventId:popupBounty.eventId,playerId:popupBounty.playerId,accept},false).catch(()=>{})}}/>}<BonusPopup notices={visitBonuses} busy={busy} blocked={busy||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername} onDismiss={ids=>setDeferredBonuses(current=>({accountId:data.me.id,ids:[...(current.accountId===data.me.id?current.ids:[]),...ids]}))} acknowledge={ids=>action('bonusSeen',{ids},false)}/>{garden&&visitGifts.length>0&&<GiftPopup notices={visitGifts} name={name} busy={busy} blocked={!!duelRoom||!!otherDialog||!!redPopup.opening||!!redPopup.result||busy||visitBonuses.length>0||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername} onDismiss={ids=>setDeferredGifts(current=>({accountId:data.me.id,ids:[...(current.accountId===data.me.id?current.ids:[]),...ids]}))} acknowledge={ids=>action('giftSeen',{ids},false)}/>}</Deferred>}{data.me?.playerId&&garden&&(data.redPackets?.length??0)>0&&<Deferred><RedPacketPopup key={data.me.id} popup={redPopup} name={name} busy={busy} grab={id=>action('treasureRedPacketGrab',{packetId:id},false,true)}/></Deferred>}
 {data.me?.playerId&&page!=='simulation'&&!gardenSite&&<Deferred><GenderPrompt key={data.me.id} gender={myGender} blocked={busy||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername||visitBonuses.length>0||visitGifts.length>0} onClose={()=>setGenderAsked(true)} onFill={()=>open('填写性别','profileGender',{playerId:data.me.playerId,gender:myGender??'undisclosed'},[{...choice('gender','性别（排场男女搭配要用）',genderOptions.map(([value,label])=>[value,label])),highlight:true}])}/></Deferred>}
 {data.me?.playerId&&page!=='simulation'&&!gardenSite&&<Deferred><PhonePrompt key={data.me.id} phone={myPhone} blocked={busy||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername||visitBonuses.length>0||visitGifts.length>0||(!gardenSite&&needsGender(myGender)&&!genderAsked)} onClose={()=>setPhoneAsked(true)} onFill={()=>open('填写电话号码','profilePhone',{playerId:data.me.playerId,phone:myPhone??''},[{key:'phone',label:'电话号码（分摊转账用，仅宗主、副宗主和与你互相转账的道友可见）',type:'tel',highlight:true}],(v:{playerId:string;phone:string})=>({playerId:v.playerId,phone:String(v.phone??'').trim()}))}/></Deferred>}
 {data.me&&page!=='simulation'&&!gardenSite&&<Deferred><NotificationPrompt key={data.me.id} accountId={data.me.id} blocked={!!duelRoom||redModal||busy||!!popupBounty||!!error||!!form||!!danger||!!preview||binding||changingPassword||changingUsername||visitBonuses.length>0||visitGifts.length>0||(!gardenSite&&needsGender(myGender)&&!genderAsked)||(!gardenSite&&needsPhone(myPhone)&&!phoneAsked)}/></Deferred>}
 {garden&&data.me?.playerId&&duelRoom&&<Deferred><PetDuelRoomDialog key={duelRoom} duelId={duelRoom} onClose={()=>openDuelRoom(null)} onDone={duelDone}/></Deferred>}
 {garden&&data.me?.playerId&&(battle?.unseen??0)>0&&<Deferred><PetNewsPopup key={data.me.id} battle={battle} busy={busy} blocked={automaticBlocked||!!otherDialog||redModal||courtDuel} seen={()=>petRun('petBattleSeen',{})} onOpen={page==='pets'?undefined:()=>setPage('pets')}/></Deferred>}
 {garden&&needsTour&&<Deferred><TourPopup key={'tour-'+data.me.id} accountId={data.me.id} wisdom={battle.learning.wisdom} fields={battle.fields} blocked={introductionBlocked} onOpen={()=>{askPetTab('cup');if(page!=='pets')setPage('pets')}}/></Deferred>}
 {garden&&needsRaid&&<Deferred><RaidIntroPopup key={'raid-'+raidNotice.id} raid={raidNotice} accountId={data.me.id} blocked={introductionBlocked||needsTour} onOpen={openRaid}/></Deferred>}
 {error&&<p className="connection-note" role="status">暂时无法同步，正在显示上次数据。网络恢复后会自动更新。<button type="button" className="connection-refresh" onClick={()=>void refresh({manual:true})}>立即刷新</button></p>}
 {(data.setup||data.join)?<section className="card onboarding"><p className="eyebrow">相聚羽林 · 共赴球场</p><h1>{data.setup?'建立你的羽林大会':'加入羽毛球群'}</h1><p>{data.setup?'私有预览只对网站所有者开放。初始化后，这个已验证账号成为首位副宗主。':'输入群邀请码加入，邀请码不会授予副宗主权限。'}</p><p className="muted">原账号身份已验证</p><button className="primary" onClick={()=>open(data.setup?'初始化宗门':'加入群组',data.setup?'initialize':'join',{name:data.user.name==='Seedy'?'本地测试副宗主':'',invite:''},[text('name','我的昵称'),text('invite',data.setup?'设置至少8位群邀请码':'群邀请码')])}>{data.setup?'初始化群组':'输入邀请码加入'}</button><button onClick={signOut} className="ghost">退出登录</button></section>:<>
 {page==='home'&&<>
  <ClubWelcome name={name(data.me.playerId)} openProfile={()=>openProfile('')}>
   <div className="heading home-heading"><div><p className="eyebrow">{wuxia?'今日 · 赴约':'今日开局'}</p><h1>{wuxia?<><span className="wuxia-greeting-name">{name(data.me.playerId)}，</span><span className="wuxia-greeting-line">今日论剑。</span></>:<>{name(data.me.playerId)}，球场见。</>}</h1></div><Image unoptimized className="home-shuttle" src="/shuttlecock.webp" width={512} height={470} alt="" aria-hidden="true"/><div className="actions"><button className="secondary" onClick={()=>openProfile('')}>球友圈</button></div><ChristmasHero/><SpringHero/><FestivalHeroes/></div>
  </ClubWelcome>
  <HomeBounties data={data} busy={busy} onOpen={id=>openEvent(id,'overview')} respond={(o,accept)=>void action('bountyRespond',{eventId:o.eventId,playerId:o.playerId,accept},false).catch(()=>{})}/><HomeArrival events={data.events} players={data.players} me={data.me} now={Date.now()} busy={busy} onOpen={id=>openEvent(id,'rounds')} onArrive={(name,payload)=>void action(name,payload,false).catch(()=>{})}/><HomeUnpaid settlements={data.settlements} payments={data.payments} players={data.players} me={data.me} events={data.events} busy={busy} onOpen={id=>openEvent(id,'fees',{section:'pay'})} onMarkPaid={bills=>void (async()=>{for(const bill of bills)await action('feePaid',{...bill,paid:true,reason:'标记已付款'},false)})().catch(()=>{})} onMarkTransfers={list=>void (async()=>{for(const t of list)await action('feeTransferPaid',{...t,paid:true,reason:'标记已转账'},false)})().catch(()=>{})} onOpenAll={()=>setPage('money')}/><HomeFeesOwed settlements={data.settlements} payments={data.payments??[]} players={data.players} me={data.me} admin={admin||!!data.me.isOwner} now={Date.now()} events={data.events} busy={busy} onOpen={id=>openEvent(id,'fees',{section:'pay'})} onMarkTransfers={list=>void (async()=>{for(const t of list)await action('feeTransferPaid',{...t,paid:true,reason:'标记已收到转账'},false)})().catch(()=>{})} onOpenAll={()=>setPage('money')}/>
  
  <HomeToday data={data} onScore={(id,matchId)=>openMatch(id,matchId,true)} hasUnpaid={unpaidFeesFor(data.settlements,data.payments??[],data.players,data.me,new Set(data.events.map((e:Event)=>e.id))).length>0} onOpen={(id,tab,section)=>openEvent(id,tab,section?{section}:undefined)} onBrowse={()=>setPage('events')}/>
  <p className="hint">时间统一使用马德里时区。活动费用页查看每人分摊金额。</p>
 </>}
 {page==='events'&&(!eventId||!data.events.find((e:Event)=>e.id===eventId))&&<><div className="heading"><div className="decorated-title"><div><h1>活动</h1><FeatureGuide topic="activities" label="活动说明"/></div><Image unoptimized className="racket-art" src="/crossed-rackets.webp" width={360} height={329} alt="" aria-hidden="true"/></div><div className="heading-actions"><button className="primary" onClick={()=>newEvent()}><Plus size={18}/> 创建活动</button><button className="secondary" onClick={()=>newEvent(true)}><Plus size={18}/> 创建比赛</button></div></div>{(()=>{const g=groupEvents<ClubData['events'][number]>(data,Date.now()),group=(title:string,list:typeof g.mine,hint:string)=><section className="event-group" key={title}><div className="section-title"><h2>{title}</h2><span className="badge">{list.length}</span></div>{list.length?list.map(eventCard):<p className="hint">{hint}</p>}</section>;return <>{group('我已报名',g.mine,'还没有报名的活动。')}{group('可以报名',g.open,'暂时没有开放报名的活动。')}{g.other.length>0&&group('其他活动',g.other,'')}<PastTournaments events={data.events} onOpen={id=>openEvent(id,'rounds')}/>{g.past.length>0&&<Disclosure label={'历史活动 · '+g.past.length}>{()=>g.past.map(eventCard)}</Disclosure>}</>})()}{!data.events.length&&empty('暂无活动')}{data.deletedEvents?.length>0&&<details className="card event-trash"><summary>已删除活动 · {data.deletedEvents.length}</summary><p className="hint">误删后可恢复活动及原来的接龙、比赛和费用记录。</p>{data.deletedEvents.slice().sort((a:DeletedEvent,b:DeletedEvent)=>(b.deletedAt??0)-(a.deletedAt??0)).map((e:DeletedEvent)=><div className="row small-line" key={e.id}><div className="grow"><strong>{e.title}{e.mergedInto?' · 合并前备份':''}</strong><small>{fmt(e.start)}</small></div><button type="button" className="secondary" onClick={()=>setDanger({action:'restoreEvent',payload:{eventId:e.id},title:'恢复活动「'+e.title+'」',description:e.mergedInto?'恢复合并前的活动备份；已合并活动保留，恢复后会重新出现两个活动。':'恢复后活动将重新出现在列表中，原来的接龙、比赛和费用记录保持不变。',reason:e.mergedInto?'恢复合并前备份':'恢复误删活动'})}>恢复活动</button></div>)}</details>}<SimulationEntry role={data.me.role} simulationTester={data.me.simulationTester} onOpen={()=>setPage('simulation')}/></>}
 {page==='events'&&eventId&&data.events.find((e:any)=>e.id===eventId)&&<Deferred><EventView e={data.events.find((e:any)=>e.id===eventId)} ctx={context} tab={tab} setTab={setTab} back={()=>navigation?.backTo({page:'events'})}/></Deferred>}
 {page==='simulation'&&data.permissions.canUseSimulation&&<Deferred><AdminSimulation key={data.me.id} accountId={data.me.id} back={()=>setPage('events')}/></Deferred>}
 {(page==='ranking'||rankingKept)&&<Activity mode={page==='ranking'?'visible':'hidden'}><Deferred><RankingView data={data} period={period} setPeriod={selectRankingQuarter} rankingPeriod={rankingPeriod} setRankingPeriod={selectRankingPeriod} rankingFormat={rankingFormat} setRankingFormat={selectRankingFormat} year={year} setYear={selectRankingYear} onProfile={openProfile}/></Deferred></Activity>}
 {page==='reminders'&&<><div className="heading"><div><p className="eyebrow">活动助手</p><h1>我的提醒</h1></div><button className="ghost" onClick={()=>setPage('home')}>返回首页</button></div><Deferred><NotificationSettings key={reminderScope} accountId={data.me.id}
  battles={data.treasureShop?.pets?.battle?.battles} name={name}
  refreshBattles={refreshBattles} practice={{data,run:petRun,busy}}
  onOpen={(id,tab,focus)=>!data.events.some((e:Event)=>e.id===id)?setPage('events'):openEvent(id,tab,focus)}/></Deferred></>}
 {page==='me'&&<><section className="profile me-profile"><Avatar p={data.players.find((p:PlayerView)=>p.id===data.me.playerId)} size="large" eager frame/><div><h1>{name(data.me.playerId)}<AliasNote p={data.players.find((p:PlayerView)=>p.id===data.me.playerId)}/><CarriedPetMark p={data.players.find((p:PlayerView)=>p.id===data.me.playerId)}/></h1><p>{data.auth?.username?'账号：'+data.auth.username:'原账号身份已验证'}</p></div><div className="me-profile-actions"><Deferred><AvatarEditor ctx={context}/></Deferred>{data.players.find((p:PlayerView)=>p.id===data.me.playerId)?.profileEditMode==='gender-only'?<button className="ghost" onClick={()=>open('修改性别','profileGender',{playerId:data.me.playerId,gender:data.players.find((p:PlayerView)=>p.id===data.me.playerId)?.profile?.gender??'undisclosed'},[choice('gender','性别（可不透露）',genderOptions.map(([value,label])=>[value,label]))])}>修改性别</button>:admin?<button className="ghost" onClick={()=>open('修改昵称','profile',{playerId:data.me.playerId,name:name(data.me.playerId)},[text('name','昵称')])}>修改名字</button>:<button className="ghost" onClick={()=>openProfile()}>编辑档案</button>}<button className="ghost" onClick={()=>openProfile()}>我的档案</button><FeatureGuide topic="ranking" rules={viewedRules} iconOnly/></div></section><div className="stats me-stats"><MyRealmCard stats={data.social?.stats?.find((p:SocialStatView)=>p.playerId===data.me.playerId)} playerId={data.me.playerId} accountId={data.me.id}/><section className="card"><span>双打季度积分</span><strong>{(data.quarterlyLeaderboard??[]).find((r:RankRow)=>r.playerId===data.me.playerId)?.points??'—'}</strong><small>{(data.quarterlyLeaderboard??[]).find((r:RankRow)=>r.playerId===data.me.playerId)?.total??0} 场比赛</small></section><section className="card"><span>参加活动</span><strong>{new Set(data.attendance.filter((a:AttendanceView)=>a.playerId===data.me.playerId&&a.start<=Date.now()).map((a:AttendanceView)=>a.eventId)).size}</strong><small title="按默认参加与历史记录统计">场活动</small></section></div><Deferred><FrameBackpackEntry data={data} open={open} busy={busy} onOpenShop={()=>setPage('treasure')}/></Deferred><MyAchievements unlocked={data.achievements?.[data.me.playerId]?.unlockedCount??0} stages={data.achievements?.[data.me.playerId]?.totalLevels??0} totalStages={achievementCatalog.length*achievementRanks.length} onOpen={()=>setPage('achievements')}/><MyFeeList key={data.me.id} settlements={data.settlements} payments={data.payments} playerId={data.me.playerId} eventName={id=>data.events.find((e:Event)=>e.id===id)?.title??'活动费用'} onOpen={id=>openEvent(id,'fees',{section:'pay'})}/><Disclosure label="最近比赛">{data.matches.filter((m:MatchView)=>m.status==='complete'&&[...m.a,...m.b].includes(data.me.playerId)).slice().reverse().slice(0,8).map((m:MatchView)=><section key={m.id}><button className="ghost" onClick={()=>openEvent(m.eventId,'rounds')}>{data.events.find((e:Event)=>e.id===m.eventId)?.title} · 查看分组 / 比赛</button><MatchCard m={m} ctx={{...context,admin:false,readOnly:true}}/></section>)}</Disclosure>{data.bonds&&<BondBoard rows={data.bonds.rows} pairs={data.bonds.pairs} gifts={data.bonds.gifts} players={data.players} meId={data.me.playerId} onProfile={id=>openProfile(id)}/>}<MySettings key={data.me.id} extra={<>{!admin&&canManageMembers(data.me)&&<button className="secondary" onClick={()=>setPage('admin')}><Settings size={17}/> 道友与来宾管理</button>}{admin&&<><button className="secondary" onClick={()=>setPage('admin')}><Settings size={17}/> 宗门事务</button><a href="/api/club?export=1" className="ghost"><Download size={17}/> 导出数据</a></>}<button className="ghost me-sign-out" onClick={signOut}>退出登录</button></>} account={<> {data.auth?.passwordEnabled&&<section className="card my-login-account"><div className="row"><div><h3>我的登录账号</h3><span className="account-key">{data.auth.username}</span><p className="muted">{data.me.isOwner?'宗主可随时修改自己的登录账号。':data.auth.canChangeUsername?'每个道友可自主修改登录账号一次。':'已使用自主修改机会，需要再次修改请联系宗主。'}</p></div>{data.auth.canChangeUsername&&<button className="secondary" onClick={()=>setChangingUsername(true)}>修改账号</button>}</div></section>}{data.auth?.passwordEnabled&&<section className="card"><div className="row"><div><h3>登录密码</h3><p className="muted">验证当前密码后，设置自己的新密码。</p></div><button className="secondary" onClick={()=>setChangingPassword(true)}>修改密码</button></div></section>}{!data.auth?.passwordEnabled&&<section className="card"><h3>开通账号登录</h3><p className="muted">设置自己的账号和密码，保留当前权限与全部记录。</p><button className="primary" onClick={()=>setBinding(true)}>设置账号和密码</button></section>} </>} notifications={<> <section className="card"><h3>手机 App</h3><InstallApp/></section><Deferred><NotificationSettings key={reminderScope} accountId={data.me.id}
  battles={data.treasureShop?.pets?.battle?.battles} name={name}
  refreshBattles={refreshBattles} practice={{data,run:petRun,busy}}
  onOpen={(id,tab,focus)=>!data.events.some((e:Event)=>e.id===id)?setPage('events'):openEvent(id,tab,focus)}/></Deferred> </>}/></>}

 {page==='achievements'&&data.me&&<><button type="button" className="secondary" onClick={()=>navigation?.backTo({page:'me'})}>返回我的</button><AchievementCollection summary={data.achievements?.[data.me.playerId]} players={data.players} own/></>}
 {page==='money'&&data.me&&<MoneyPage back={()=>navigation?.backTo({page:'home'})} pay={{settlements:data.settlements,payments:data.payments,players:data.players,me:data.me,events:data.events,busy:busy,onOpen:id=>openEvent(id,'fees',{section:'pay'}),onMarkPaid:bills=>void (async()=>{for(const bill of bills)await action('feePaid',{...bill,paid:true,reason:'标记已付款'},false)})().catch(()=>{}),onMarkTransfers:list=>void (async()=>{for(const t of list)await action('feeTransferPaid',{...t,paid:true,reason:'标记已转账'},false)})().catch(()=>{})}} owed={{settlements:data.settlements,payments:data.payments??[],players:data.players,me:data.me,admin:admin||!!data.me.isOwner,now:Date.now(),events:data.events,busy:busy,onOpen:id=>openEvent(id,'fees',{section:'pay'}),onMarkTransfers:list=>void (async()=>{for(const t of list)await action('feeTransferPaid',{...t,paid:true,reason:'标记已收到转账'},false)})().catch(()=>{})}}/>}
 {page==='pets'&&<><h1 className="sr-only">灵宠园</h1><Deferred><PetHome data={data} open={open} run={petRun} busy={busy}
  shopManagement={data.me.isOwner&&<TreasureShop managementOnly data={data} open={open} busy={busy} name={name}/>}/></Deferred></>}
 {page==='treasure'&&<>{navigation?.previousPage==='me'?<button type="button" className="secondary" onClick={()=>navigation.backTo({page:'me'})}>返回我的</button>:<button type="button" className="ghost" onClick={()=>navigation?.previousPage==='home'?navigation.backTo({page:'home'}):setPage('home')}>返回首页</button>}<Deferred><TreasureShop data={data} open={open} busy={busy} name={name}/></Deferred></>}
 {page==='social'&&<><ProfileImagePreload player={data.players.find((player:PlayerView)=>player.id===profilePlayerId)}/><Deferred><SocialHub ctx={context} year={year} setYear={setYear} initialPlayerId={profilePlayerId} activeTab={socialTab} onTabChange={setSocialTab} onPlayerSelect={openProfile} onBackToPlayers={()=>navigation?.returnFromProfile()} backLabel={navigation?.profileBackLabel??'返回球友列表'}/></Deferred></>}
 {page==='admin'&&!admin&&canManageMembers(data.me)&&<><h1>道友与来宾管理</h1><p className="hint">长老可以开通和管理普通道友的账号，以及管理临时来宾；副宗主和长老的账号由宗主或副宗主管理。</p>{memberPanels}</>}
 {page==='admin'&&admin&&<Deferred><OwnerOffice data={data} open={open} busy={busy} labels={auditActions}
  members={<>
   <Disclosure label="屏蔽词管理"><Deferred><BlockedWordsManager ctx={context}/></Deferred></Disclosure>
   {memberPanels}
   <Disclosure label="球友修为与参赛状态"><section className="card"><h3>参赛者与修为</h3>{data.players.filter((p:PlayerView)=>!p.guestEventId&&!p.guest).map((p:PlayerView)=><div className="signup-line" key={p.id}><div className="grow"><strong>{p.name}</strong><p>修为 {Math.round(p.rating??1000)} · {p.ratedGames} 局 · {p.enabled?'启用':'停用'}</p></div>{(!p.protectedOwner||data.me.isOwner)&&<button className="ghost" onClick={()=>open('调整参赛状态','rating',{playerId:p.id,enabled:p.enabled,reason:''},[{key:'enabled',label:'启用参赛者',type:'checkbox'},why])}>调整</button>}{p.protectedOwner&&!data.me.isOwner&&<span className="badge">宗主档案受保护</span>}</div>)}</section></Disclosure>
   <Disclosure label="账号权限"><section className="card"><h3>账号权限</h3>{data.accounts.map((a:AccountView)=><div className="row small-line" key={a.id}><span>{name(a.playerId)} · {a.isOwner?'宗主 · 最高权限':a.role==='admin'?'副宗主':a.simulationTester?'长老':'道友'}</span>{data.permissions.canManageRoles&&!a.isOwner&&a.role==='member'&&<button className="ghost" disabled={busy} onClick={()=>open(a.simulationTester?'取消长老权限':'授予长老权限','simulationAccess',{accountId:a.id,enabled:!a.simulationTester,reason:''},[why],undefined,'长老可使用模拟球局，并可创建、开启和排场自己活动的积分赛；不授予副宗主权限。')}>{a.simulationTester?'取消长老':'设为长老'}</button>}{data.permissions.canManageRoles&&!a.isOwner?<button className="ghost" onClick={()=>open('调整账号角色','role',{accountId:a.id,role:a.role,reason:''},[choice('role','角色',[['member','普通道友'],['admin','副宗主']]),why])}>调整</button>:<span className="hint">{a.isOwner?'固定最高权限':'仅宗主可调整'}</span>}</div>)}</section></Disclosure>
  </>} rules={<>
   <Disclosure label="悬赏令设置"><BountySettingsPanel settings={data.settings.bounty} open={open} busy={busy}/></Disclosure>
   <Disclosure label="临时排场概率"><Deferred><PairingOddsPanel ctx={context}/></Deferred></Disclosure>
   <Disclosure label="不同场名单"><Deferred><ApartPairsPanel ctx={context}/></Deferred></Disclosure>
   <Disclosure label="群组与默认计分规则"><section className="card"><h3>群名与赛季规则</h3><p className="hint">已绑定月份须先预览，再显式重算。默认规则用于新的自然月。季度与年度积分为赛季积分（每局赢 3、输扣 1，另有强弱加成），旧的每胜 / 每负积分和月度计分上限已停用，历史记录保留不变。</p><button className="primary" onClick={()=>open('群组与默认规则','settings',{name:data.settings.name,invite:'',...data.settings.rules},[text('name','群名'),...ruleFields()],v=>{const {name,invite,...rules}=v;return {name,invite,rules}})}>编辑群组设置</button></section></Disclosure>
   <Disclosure label="历史赛季重算"><section className="card"><h3>历史赛季规则重算</h3><button className="secondary" onClick={()=>historyForm()}>生成重算预览</button>{preview&&<><p className="warning">以下为预览，尚未保存。</p>{preview.leaderboard.map((r:PreviewRow)=><div className="row" key={r.playerId}><span>{r.name}</span><span>{r.points} 积分 · 修为 {Math.round(r.rating)}</span></div>)}<button className="primary" onClick={()=>historyForm(true)}>确认保存新规则并重算</button></>}</section></Disclosure>
  </>}/></Deferred>}
 {page==='treasure'&&<Deferred><DeskPet data={data} page={page} onOpen={()=>setPage('pets')} run={petRun}/></Deferred>}
 {!garden&&!gardenSite&&<nav className="bottom-nav" aria-label="约场导航">{([['home','首页',Home],['events','活动',CalendarDays],['ranking','排名',Trophy],['me','我的',User]] as [ClubPage,string,typeof Home][]).map(([v,l,I])=><button key={v} className={page===v||(v==='me'&&page==='achievements')||(v==='home'&&page==='money')?'active':''} onClick={()=>setPage(v)}><I size={22}/><span>{l}</span></button>)}</nav>}</>}
 {(form||danger)&&<Deferred><Forms {...{form,setForm,busy,action,danger,setDanger}}/></Deferred>}{changingUsername&&<Deferred><ChangeUsername open={changingUsername} onOpenChange={setChangingUsername} currentUsername={data.auth?.username??''} isOwner={!!data.me?.isOwner} passwordEnabled={!!data.auth?.passwordEnabled} onChanged={()=>{toast.success('账号已修改，请使用新账号重新登录');usernameChanged()}}/></Deferred>}{changingPassword&&<Deferred><ChangePassword open={changingPassword} onOpenChange={setChangingPassword} onChanged={()=>{setChangingPassword(false);navigation?.reset();location.replace('/')}}/></Deferred>}{binding&&<Deferred><BindAccount onOpenChange={setBinding} onBound={()=>{setBinding(false);void refresh()}}/></Deferred>}</main></ClubNavigationContext.Provider>;
 // Since elo-v1, ranking points are 修为 changes: the stored win/loss/cap values are kept but no longer edited or used.
 function ruleFields(){return [number('target','目标分'),number('lead','领先分'),number('ceiling','封顶分')]}
 function historyForm(confirm=false){const season=data.seasons.find((x:any)=>x.id===period)??data.seasons[0];if(!season){toast.error('尚未建立有效比赛赛季');return}open(confirm?'确认历史规则重算':'历史规则重算预览',confirm?'historyRules':'historyPreview',{season:confirm?preview.input.season:season.id,...(confirm?preview.input.rules:season.rules),reason:''},confirm?[why]:[choice('season','赛季',data.seasons.map((x:any)=>[x.id,x.id])),...ruleFields()],v=>{const {season,reason,...rules}=v;return confirm?{season,reason,rules}:{season,rules}})}
}


