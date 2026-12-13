'use client';
import Deferred from './deferred';
import Disclosure from './disclosure';
import RealmProgress from './realm-progress';
import RealmHistoryButton from './realm-history-button';
import RealmBadge, {PlacementBadge} from './realm-badge';
import {Avatar} from './avatar';
import {lazy,type ComponentProps} from 'react';
import {Activity, Flame, Pencil, Trophy, UserRound} from 'lucide-react';
import {choice, number, text} from './ui';
const AvatarEditor=lazy(()=>import('./avatar-editor'));
import FeatureGuide from './feature-guide';
import {avatarFrames,frameBoxes,frameName,isAvatarFrame,wornFrame} from '../lib/domain/avatar-frame-catalog';
import {manualGiftKind,petInfo,petKinds} from '../lib/domain/pet-catalog';
const RacketGallery=lazy(()=>import('./racket-gallery'));
import './player-profile.css';
const AchievementCollection=lazy(()=>import('./achievement-collection'));
const BondCard=lazy(()=>import('./bond-card'));
import {tensionRange,tensionLabel} from '../lib/domain/tension';
import {genderOptions,genderLabels,needsGender,needsPhone,type ProfileGender} from '../lib/player-profile-options';
import AliasNote from './alias-note';
import {CarriedPetMark} from './pet-mark';
import PetGardenButton from './pet-garden-button';

/** Form value for 调整灵环「不换下，只添加」; sent to the server as from ''. */
const addOnly = 'add-only';
const defaults = {gender:'undisclosed',years:0, hand:'right', preference:'doubles', style:'', motto:'', equipment:'', racket:'', strings:''};
const hands:Record<string,string> = {right:'右手', left:'左手', both:'双手'};
const preferences:Record<string,string> = {doubles:'双打', singles:'单打', mixed:'混双', all:'都可以'};
const optional = (key:string, label:string) => ({...text(key, label), optional:true});

function ProfileAvatar({p}:Pick<ComponentProps<typeof Avatar>,'p'>) {return <Avatar p={p} size="pp-avatar" eager frame/>;}

function Fact({label, value, warn}: {label:string; value:unknown; warn?:string}) {
  const filled = value !== null && value !== undefined && String(value).trim() !== '';
  return <div className="pp-fact"><dt>{label}</dt><dd className={warn ? 'pp-needs' : filled ? '' : 'pp-unfilled'}>{filled ? String(value) : '尚未填写'}{warn ? ' · ' + warn : ''}</dd></div>;
}

export default function PlayerProfile({p, stats, ctx}:any) {
  if (!p) return null;
  const profile = {...defaults, ...p.profile};
  const isOwn = p.id === ctx.data.me.playerId;
  const canEdit = isOwn || (ctx.admin && (!p.protectedOwner || ctx.data.me.isOwner));
  const genderOnly=p.profileEditMode==='gender-only';
  // 宗主调整灵环: swap one of the member's frames for another (or add one) and put it on. No coins move (frameSwap).
  // 「不换下，只添加」needs a non-empty option value: the form's required select treats '' as unanswered and blocks saving.
  const ownedFrames:string[]=(p.avatarFrames??[]).map((f:{id:string})=>f.id).filter(isAvatarFrame);
  const swapFrame=()=>{const from=wornFrame(p)??ownedFrames[0]??addOnly;ctx.open('调整灵环','frameSwap',{playerId:p.id,from,to:avatarFrames.find(f=>f.id!==from&&!ownedFrames.includes(f.id))?.id??avatarFrames[0].id},[
    choice('from','换下',[[addOnly,'不换下，只添加'],...ownedFrames.map(id=>[id,frameName(id)+(id===wornFrame(p)?'（佩戴中）':'')])]),
    choice('to','换成',avatarFrames.map(f=>[f.id,f.name+' · '+(frameBoxes.find(b=>b.id===f.box)?.name??'')+(ownedFrames.includes(f.id)?'（已有）':'')]))],
   (v:Record<string,unknown>)=>({playerId:p.id,from:!v.from||v.from===addOnly?'':v.from,to:v.to}),`把${p.name}的灵环换成另一款并为其戴上，不扣也不退羽币，会记入宗门事务记录。`)};
  // 宗主可以再次赠送同种灵蛋，不显示球友的私有持有量。
  const verifiedOwner=ctx.data.me.isOwner===true;
  const giftSelf=verifiedOwner&&isOwn&&p.enabled!==false&&!p.guest&&!p.guestEventId&&!p.guestFriendId;
  // 自己的档案即使尚未刷新赠予清单，宗主也能打开选蛋；服务端仍负责资格和容量。
  const giftable:string[]=giftSelf?petKinds.filter(manualGiftKind):p.giftablePets??[];
  const giftTitle=giftSelf?'给自己赠蛋':'赠予灵蛋';
  const giftPet=()=>ctx.open(giftTitle,'petGift',{playerId:p.id,kind:giftSelf?'':giftable[0]},[
   choice('kind','灵宠',[...(giftSelf?[['','请选择灵宠'] as [string,string]]:[]),...giftable.map(k=>[k,petInfo(k)?.label??k] as [string,string])])],
   (v:Record<string,unknown>)=>{const kind=String(v.kind??'');if(!giftable.includes(kind))throw new Error('请选择可赠予的灵宠');return {playerId:p.id,kind}},
   giftSelf?'给自己的仓库放一颗灵蛋。已有同种也可以再送，每次确认送一颗。孵化巢空着就开始孵；不扣羽币，会记入宗门事务记录。':`送${p.name}一颗灵蛋，收进对方的储物戒；孵化巢空着就直接放进去。对方已有同种灵宠或灵蛋也可以再送，每次确认送一颗。收到后对方不能再免费领灵蛋；宗主赠予的灵宠不会被缚灵索羁押。不扣羽币，会记入宗门事务记录。`);
  // 收回灵蛋: any egg that has not hatched (lib/domain/pets.ts petGiftRevoke).
  const revocable:{id:string;kind:string;source:string}[]=p.revocablePets??[];
  const eggFrom:Record<string,string>={draw:'免费领的',gift:'宗主赠予',shop:'宝阁买的'};
  const revokePet=()=>ctx.open('收回灵蛋','petGiftRevoke',{playerId:p.id,petId:revocable[0]?.id},[choice('petId','灵蛋',revocable.map(x=>[x.id,`${petInfo(x.kind)?.label??x.kind} · ${eggFrom[x.source]??''}${revocable.filter(y=>y.kind===x.kind).length>1?` · 第 ${revocable.filter(y=>y.kind===x.kind).indexOf(x)+1} 颗`:''}`]))],(v:Record<string,unknown>)=>({playerId:p.id,petId:v.petId}),`收回${p.name}一颗还没破壳的灵蛋。宝阁买的会退还羽币；免费领的收回后不能再领。会记入宗门事务记录。`);
  const rules = ctx.data.settings.rules;
  const state = stats ?? {};
  const range=tensionRange(p.profile);
  const unparsedLegacy=!range&&p.profile?.tension&&!('tensionMin' in p.profile||'tensionMax' in p.profile);
  const edit = () => genderOnly?ctx.open('修改性别','profileGender',{playerId:p.id,gender:p.profile?.gender??'undisclosed'},[{...choice('gender','性别（可不透露）',genderOptions.map(([value,label])=>[value,label])),highlight:needsGender(p.profile?.gender)}]):ctx.open('球友档案', 'profileDetails', {playerId:p.id, ...defaults, ...p.profile,tensionMin:range?.min??'',tensionMax:range?.max??''}, [
    {...choice('gender', '性别（可不透露）', genderOptions.map(([value,label])=>[value,label])),highlight:needsGender(p.profile?.gender)},
    {key:'phone',label:'电话号码（分摊转账用，仅宗主、副宗主和与你互相转账的道友可见）',type:'tel',optional:!isOwn,highlight:isOwn&&needsPhone(p.profile?.phone)},
    {...number('years', '球龄（年）'),min:0,max:80,step:'any'},
    choice('hand', '惯用手', [['right','右手'], ['left','左手'], ['both','双手']]),
    choice('preference', '参赛偏好', [['doubles','双打'], ['singles','单打'], ['mixed','混双'], ['all','都可以']]),
    optional('motto', (isOwn ? '我的口号' : '这位球友的口号')+'（最多80字）'),
    optional('style', (isOwn ? '我的打法' : '这位球友的打法')+'（最多300字）'),
    optional('racket', '战拍品牌 / 型号（最多120字）'),
    optional('strings', '拍线品牌 / 型号（最多120字）'),
    {...number('tensionMin','穿线磅数范围 · 最低（磅）'),optional:true,step:'any',min:1,max:80},
    {...number('tensionMax','穿线磅数范围 · 最高（磅）'),optional:true,step:'any',min:1,max:80},
    optional('equipment', '其他装备与备注（最多500字）'),
  ], (v:Record<string,unknown>)=>{const dropped=['grip','shoes','tension','tensionMin','tensionMax','phone'],fields=Object.fromEntries(Object.entries(v).filter(([key])=>!dropped.includes(key))),{tensionMin,tensionMax}=v,trimmed=String(v.phone??'').trim(),rest=trimmed?{...fields,phone:trimmed}:fields;if(unparsedLegacy&&tensionMin===''&&tensionMax==='')return rest;return {...rest,tensionMin:tensionMin===''?null:Number(tensionMin),tensionMax:tensionMax===''?null:Number(tensionMax)}}, '填写最低和最高磅数，如24–28磅；两项同时留空可不填写。其他已登录群友可以查看档案；电话号码只有宗主、副宗主和与你互相转账的道友能看到。');

  return <section className="pp-card" aria-label={p.name+'的球友档案'}>
    <header className="pp-header">
      <ProfileAvatar p={p}/>
      <div className="pp-identity">
        <p className="pp-eyebrow"><span className="pp-perspective">{isOwn ? '我的档案' : p.name+'的档案'}</span></p>
        <h2>{p.name}<AliasNote p={p}/><CarriedPetMark p={p}/></h2>
        {/* 光顾灵宠园 (app/pet-garden.tsx): every member's garden can be visited, eggs and all */}
        {!isOwn&&!p.guest&&!p.guestEventId&&p.enabled!==false&&<PetGardenButton playerId={p.id} name={p.name} ctx={ctx}/>}
        <div className="pp-badges">
          <RealmHistoryButton playerId={p.id} accountId={ctx.data.me.id} name={p.name}>{state.provisional || state.realmScore?.placement ? <PlacementBadge className="pp-tier" games={state.realmScore?.ratedGames} total={state.realmScore?.placementGames} /> : state.tier ? <RealmBadge className="pp-tier" realm={state.tier} stage={state.realmScore?.stage} /> : <span className="pp-tier">暂无境界</span>}</RealmHistoryButton>
          <span className="pp-state">{state.form || '样本不足'}{state.formValue != null ? ` · ${state.formValue}/100` : ''}</span>
        </div>
        <RealmProgress value={state.realmScore}/>
        {profile.motto&&<p className="pp-motto-preview">{profile.motto}</p>}
      </div>
      {canEdit && <div className="pp-header-actions"><Deferred><AvatarEditor ctx={ctx} playerId={p.id} className="pp-edit"/></Deferred>
        <button type="button" className="pp-edit" onClick={edit}><Pencil size={16} aria-hidden="true"/>{genderOnly?'修改性别':'编辑档案'}</button>
        {ctx.admin && canEdit && !genderOnly && <button type="button" className="pp-rename" onClick={()=>ctx.open('修改球友姓名', 'profile', {playerId:p.id, name:p.trueName??p.name}, [text('name', '球友姓名')])}>修改姓名</button>}
        {ctx.data.me.isOwner && !p.guestEventId && !p.guestFriendId && <button type="button" className="pp-rename" onClick={swapFrame}>调整灵环</button>}
        {verifiedOwner && giftable.length>0 && <button type="button" className="pp-rename" onClick={giftPet}>{giftTitle}</button>}
        {ctx.data.me.isOwner && revocable.length>0 && <button type="button" className="pp-rename" onClick={revokePet}>收回灵蛋</button>}
      </div>}
    </header>

    <Disclosure label="个人资料与打法" defaultOpen><section className="pp-section" aria-label="个人信息">
      <h3 className="pp-section-title"><UserRound size={18} aria-hidden="true"/>认识一下</h3>
      <dl className="pp-facts pp-personal-facts">
        <Fact label="性别" value={genderLabels[(p.profile?.gender??'undisclosed') as ProfileGender]} warn={needsGender(p.profile?.gender)?'排场需要，请填写男或女':undefined}/>
        {(isOwn||ctx.admin)&&<Fact label="电话" value={p.profile?.phone||null} warn={isOwn&&needsPhone(p.profile?.phone)?'分摊转账需要，请填写':undefined}/>}
        <Fact label="球龄" value={p.profile?.years != null ? `${p.profile.years}年` : null}/>
        <Fact label="惯用手" value={hands[p.profile?.hand]}/>
        <Fact label="参赛偏好" value={preferences[p.profile?.preference]}/>
      </dl>
      <p className="hint">球龄仅作档案展示。性别不影响修为，只在分组时用来避免两位修为高很多的男生对上女生；不填或不愿透露按男生计算。</p>
      <div className="pp-style"><span>{isOwn ? '我的口号' : '这位球友的口号'}</span><p className={profile.motto ? '' : 'pp-unfilled'}>{profile.motto || '尚未填写'}</p></div>
      <div className="pp-style"><span>{isOwn ? '我的打法' : '这位球友的打法'}</span><p className={profile.style ? '' : 'pp-unfilled'}>{profile.style || '尚未填写'}</p></div>
    </section></Disclosure>

    <Disclosure label="战拍与装备" defaultOpen><section className="pp-section" aria-label="装备信息">
      <div className="pp-section-heading"><h3 className="pp-section-title">{isOwn ? '我的战拍' : '这位球友的战拍'}</h3><span className="pp-section-note">球拍 · 拍线 · 磅数范围</span></div>
      <dl className="pp-facts pp-equipment-facts">
        <Fact label="战拍品牌 / 型号" value={profile.racket}/>
        <Fact label="拍线品牌 / 型号" value={profile.strings}/>
        <Fact label="穿线磅数范围" value={tensionLabel(p.profile)}/>
      </dl>
      <div className="pp-equipment-note"><span>其他装备与备注</span><p className={profile.equipment ? '' : 'pp-unfilled'}>{profile.equipment || '尚未填写'}</p></div>
      <Deferred><RacketGallery ctx={ctx} playerId={p.id}/></Deferred>
    </section></Disclosure>

    {!isOwn&&!p.guestEventId&&!p.guestFriendId&&ctx.data.bonds&&<Disclosure label="道缘" defaultOpen><Deferred><BondCard p={p} ctx={ctx}/></Deferred></Disclosure>}

    <Disclosure label="比赛统计"><section className="pp-section" aria-label="比赛统计">
      <div className="pp-section-heading"><h3 className="pp-section-title">球场记录</h3><div className="pp-guide-actions"><FeatureGuide rules={rules} topic="rating" label="境界说明"/><FeatureGuide rules={rules} topic="state" label="状态说明"/></div></div>
      <div className="pp-stats">
        <section className="pp-stat"><Trophy size={18} aria-hidden="true"/><span>累计小局</span><strong>{state.games ?? 0}<small>局</small></strong><p>{state.wins ?? 0}胜 · {state.losses ?? 0}负</p></section>
        <section className="pp-stat"><Activity size={18} aria-hidden="true"/><span>最近 {state.formGames ?? 0} 局状态</span><strong>{state.formValue == null ? '—' : `${state.formValue}%`}</strong><p>胜率形成状态值；少于5局显示样本不足</p></section>
        <section className="pp-stat"><Flame size={18} aria-hidden="true"/><span>最长连胜 / 连败</span><strong>{state.maxWins ?? 0} / {state.maxLosses ?? 0}</strong><p>来自有效完整比赛</p></section>
      </div>
    </section></Disclosure>

    <Disclosure label={'仙箓 · 已点亮 '+(ctx.data.achievements?.[p.id]?.unlockedCount??0)}><Deferred><AchievementCollection summary={ctx.data.achievements?.[p.id]} players={ctx.data.players} own={isOwn}/></Deferred></Disclosure>
  </section>;
}
