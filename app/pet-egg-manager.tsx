'use client';
import {useMemo,useState} from 'react';
import {ArrowDownLeft,Gift} from 'lucide-react';
import type {ClubData} from '../lib/contracts/club';
import {isPetKind,manualGiftKind,petInfo,petKinds,type PetRecord} from '../lib/domain/pet-catalog';
import type {CardContext} from './match-card';
import {PetMark} from './pet-mark';
import './pet-egg-manager.css';

type Props={data:ClubData;open:CardContext['open'];busy:boolean};
type Player=ClubData['players'][number];
type Egg=NonNullable<Player['revocablePets']>[number];
const origin:Record<PetRecord['source'],string>={
 draw:'免费领取',gift:'宗主赠予',shop:'宝阁购买',raid:'首领战奖励',support:'扶持计划',
};
const labels=new Intl.Collator('zh-Hans-CN-u-co-pinyin',{numeric:true});
const species=(kind:string)=>petInfo(kind)?.label??kind;

// 只读宗主已有的投影。可收回名单与赠送资格分开：停用的正式球友仍可能有未破壳的蛋。
function recipients({players,me,accounts,loginAccounts}:Pick<ClubData,'players'|'me'|'accounts'|'loginAccounts'>){
 const usernames=new Map((loginAccounts??[]).map(a=>[a.accountId,a.username]));
 const byPlayer=new Map((accounts??[]).map(a=>[a.playerId,usernames.get(a.id)]));
 const members=(players??[]).flatMap(p=>{
  const self=me.playerId===p.id;
  const enabled=p.enabled!==false&&!p.guest&&!p.guestEventId&&!p.guestFriendId;
  // 与原入口一致：本人不需要等待赠予清单，其他人只取服务端允许的种类。
  const gifts=enabled?(self?petKinds:p.giftablePets??[]).filter(k=>isPetKind(k)&&manualGiftKind(k)):[];
  const eggs=p.revocablePets??[];
  if(!gifts.length&&!eggs.length)return [];
  const login=byPlayer.get(p.id);
  const title=[p.name,self?'自己':'',p.trueName&&p.name!==p.trueName?'原名 '+p.trueName:'',login?'@'+login:'',p.enabled===false?'已停用':''].filter(Boolean).join(' · ');
  return [{id:p.id,title,self,gifts,eggs}];
 }).sort((a,b)=>Number(b.self)-Number(a.self)||labels.compare(a.title,b.title)||a.id.localeCompare(b.id));
 // 没有登录名的同名球友也不能出现两个相同的候选项。
 const counts=new Map<string,number>();
 for(const m of members)counts.set(m.title,(counts.get(m.title)??0)+1);
 return members.map((m,i)=>(counts.get(m.title)??0)>1?{...m,title:m.title+' · 名册第 '+(i+1)+' 位'}:m);
}

const refundNote=(egg:Egg)=>egg.source==='shop'?'按购买时实付金额退还灵兽币。':egg.source==='draw'?'免费领取的蛋收回后不能再领。':'不退灵兽币。';

function eggOptions(eggs:Egg[]){
 const totals=new Map<string,number>(),seen=new Map<string,number>();
 for(const e of eggs)totals.set(e.kind,(totals.get(e.kind)??0)+1);
 return eggs.map(e=>{
  const n=(seen.get(e.kind)??0)+1;
  seen.set(e.kind,n);
  const order=(totals.get(e.kind)??0)>1?' · 第 '+n+' 颗':'';
  return {...e,label:species(e.kind)+' · '+(origin[e.source]??'其他来源')+order};
 });
}

type Row={id:string;title:string;kind?:string;note?:string};
// 在工具内完成选择，不再叠加一层弹窗。搜索全名单，列表分段绘制，切换球友不继承上一人的蛋。
function Picker({name,placeholder,items,value,change,busy}:{name:string;placeholder:string;items:Row[];value:string;change:(id:string)=>void;busy:boolean}){
 const [query,search]=useState(''),[limit,setLimit]=useState(24);
 const current=items.find(r=>r.id===value);
 const needle=query.trim().toLocaleLowerCase();
 const found=needle?items.filter(r=>r.title.toLocaleLowerCase().includes(needle)):items;
 const pick=(id:string)=>{search('');setLimit(24);change(id)};
 if(current)return <button type="button" className="egg-chosen" disabled={busy} onClick={()=>pick('')} aria-label={'重新选择'+name+'，当前：'+current.title}>
  {current.kind&&<PetMark kind={current.kind} stage="baby" size="entry"/>}
  <b>{current.title}{current.note&&<small>{current.note}</small>}</b><span>更换</span>
 </button>;
 return <div className="egg-pick" role="group" aria-label={'选择'+name}>
  <input type="search" aria-label={'搜索'+name} value={query} placeholder={placeholder} autoComplete="off" disabled={busy}
   onChange={e=>{search(e.target.value);setLimit(24)}}/>
  {found.length?<div key={needle} className="egg-list">
   {found.slice(0,limit).map(r=><button type="button" key={r.id} disabled={busy} onClick={()=>pick(r.id)}>{r.title}</button>)}
   {found.length>limit&&<button type="button" className="egg-more" disabled={busy} onClick={()=>setLimit(n=>n+24)}>更多选项（还剩 {found.length-limit}）</button>}
  </div>:<p role="status">没有匹配项，换个关键词试试。</p>}
 </div>;
}

export default function EggManager({data,open,busy}:Props){
 const {players,me,accounts,loginAccounts}=data;
 const members=useMemo(()=>recipients({players,me,accounts,loginAccounts}),[players,me,accounts,loginAccounts]);
 const [id,select]=useState('');
 const selected=members.find(m=>m.id===id);
 return <section className="egg-desk" aria-label="灵蛋管理">
  {members.length>0&&<Picker name="球友" placeholder="搜索姓名、原名或账号" items={members} value={id} change={select} busy={busy}/>}
  {selected?<EggChoice key={selected.id} member={selected} open={open} busy={busy}/>:
   <p role="status">{!members.length?'暂无可管理的球友':id?'名单已更新，请重新选择球友。':'先选一位球友，也可以选自己。'}</p>}
 </section>;
}

type ChoiceProps=Pick<Props,'busy'|'open'>&{member:ReturnType<typeof recipients>[number]};
function EggChoice({member,open,busy}:ChoiceProps){
 const {id:playerId,title,self,gifts,eggs}=member;
 const [revoke,setRevoke]=useState(!gifts.length),[choice,setChoice]=useState('');
 const options=useMemo(()=>eggOptions(eggs),[eggs]);
 const egg=options.find(e=>e.id===choice),gift=gifts.find(k=>k===choice);
 const kind=revoke?egg?.kind:gift;
 const setMode=(next:boolean)=>{if(next!==revoke){setRevoke(next);setChoice('')}};
 const confirm=()=>{
  if(busy)return;
  // 先点选，再按所见的球友和这颗蛋确认。重试走公共表单的请求键，绝不按种类替换已消失的蛋。
  if(revoke&&egg){
   const petId=egg.id;
   const note=refundNote(egg);
   open('确认收回灵蛋','petGiftRevoke',{playerId,petId},[],()=>({playerId,petId}),
    '从「'+title+'」收回 1 颗未破壳的「'+egg.label+'」。'+note+'此操作会记入宗门事务记录。');
  }else if(!revoke&&gift){
   open('确认赠予灵蛋','petGift',{playerId,kind:gift},[],()=>({playerId,kind:gift}),
    '给「'+title+'」赠送 1 颗「'+species(gift)+'」灵蛋。已有同种也可以再送。收到赠蛋后不能再免费领蛋。不扣灵兽币，会记入宗门事务记录。');
  }
 };
 return <>
  <div className="egg-modes" role="group" aria-label="灵蛋操作">
   <button type="button" disabled={busy||!gifts.length} aria-pressed={!revoke} onClick={()=>setMode(false)}><Gift size={16} aria-hidden="true"/>赠送</button>
   <button type="button" disabled={busy} aria-pressed={revoke} onClick={()=>setMode(true)}><ArrowDownLeft size={17} aria-hidden="true"/>回收</button>
  </div>
  {revoke&&!options.length?<p role="status">这位球友没有可收回的未破壳灵蛋。</p>:!revoke&&!gifts.length?
   <p role="status">这位球友目前不能收蛋。</p>:<>
   <Picker key={revoke?'take':'give'} name={revoke?'要收回的灵蛋':'要赠予的灵蛋'} busy={busy} value={choice} change={setChoice}
    placeholder={revoke?'搜索种类、来源或序号':'搜索灵宠名称'}
    items={revoke?options.map(e=>({id:e.id,title:e.label,kind:e.kind,note:refundNote(e)})):gifts.map(k=>({id:k,title:species(k),kind:k,note:'赠送 1 颗 · 不扣灵兽币'}))}/>
   {!kind&&<p role="status">{revoke?'只可收回未破壳的蛋，宝阁购买的按实付退还灵兽币。':'一次赠送一颗，同种可重复赠送，不扣灵兽币。'}</p>}
   <button className={'egg-accept'+(revoke?' is-revoke':'')} type="button" disabled={busy||!kind} aria-haspopup="dialog" onClick={confirm}>
    {revoke?'收回灵蛋':self?'给自己赠蛋':'赠予灵蛋'}
   </button>
  </>}
 </>;
}
