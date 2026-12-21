export type ClubPage = 'home'|'events'|'ranking'|'pets'|'me'|'social'|'admin'|'reminders'|'simulation'|'treasure'|'achievements'|'money';
export type EventTab = 'overview'|'signup'|'rounds'|'fees'|'social';
export type SocialTab = 'players'|'network'|'challenges'|'funny';
/** What an activity tab brings into view (docs/JUMP_TO_MATCH.md): a match or round on the rounds tab, or one section on
 * another tab: the viewer's own transfers (fees), their court card (signup, a booking when a reminder names it) or the
 * MVP vote (social). Opening a score form is a separate one-shot request (lib/client/score-intent.ts), never part of
 * the URL or history. */
export type FocusSection = 'pay'|'mine'|'awards';
export type RouteFocus = {matchId?:string; roundId?:string; section?:FocusSection; bookingId?:string};
export type ClubRoute = {page:ClubPage; eventId:string; tab:EventTab; playerId:string; socialTab:SocialTab; focus?:RouteFocus};
export const homeRoute:ClubRoute = {page:'home',eventId:'',tab:'overview',playerId:'',socialTab:'players'};
const pages = new Set(['home','events','ranking','pets','me','social','admin','reminders','simulation','treasure','achievements','money']);
const eventTabs = new Set(['overview','signup','rounds','fees','social']);
const socialTabs = new Set(['players','network','challenges','funny']);
const safeId = (value:unknown)=>typeof value==='string'&&value.length<=150?value:'';

const tabSections:Partial<Record<EventTab,FocusSection>> = {fees:'pay',signup:'mine',overview:'mine',social:'awards'};
function normalizeFocus(value:unknown,tab:EventTab):RouteFocus|undefined {
 if(!value||typeof value!=='object')return;
 const v=value as Record<string,unknown>;
 if(tab==='rounds'){
  const matchId=safeId(v.matchId),roundId=safeId(v.roundId);
  if(!matchId&&!roundId)return;
  return {...(matchId?{matchId}:{}),...(roundId?{roundId}:{})};
 }
 const section=tabSections[tab];
 if(!section||v.section!==section)return;
 const bookingId=section==='mine'?safeId(v.bookingId):'';
 return {section,...(bookingId?{bookingId}:{})};
}
export function normalizeRoute(value:Partial<Record<keyof ClubRoute,unknown>>):ClubRoute {
 const page:ClubPage = typeof value.page==='string'&&pages.has(value.page)?value.page as ClubPage:'home';
 const tab=page==='events'&&typeof value.tab==='string'&&eventTabs.has(value.tab)?value.tab as EventTab:'overview',focus=page==='events'?normalizeFocus(value.focus,tab):undefined;
 return {...(focus?{focus}:{}),page,eventId:page==='events'?safeId(value.eventId):'',tab:page==='events'&&typeof value.tab==='string'&&eventTabs.has(value.tab)?value.tab as EventTab:'overview',playerId:page==='social'?safeId(value.playerId):'',socialTab:page==='social'&&typeof value.socialTab==='string'&&socialTabs.has(value.socialTab)?value.socialTab as SocialTab:'players'};
}
export function readClubRoute(href:string):ClubRoute {
 const q = new URL(href).searchParams;
 return normalizeRoute({page:(q.get('page')||(q.has('event')?'events':'home')) as ClubPage,eventId:q.get('event')??'',tab:(q.get('tab')==='matches'?'rounds':q.get('tab')) as EventTab,playerId:q.get('player')??'',socialTab:q.get('social') as SocialTab,focus:{matchId:q.get('match')??'',roundId:q.get('round')??'',section:q.get('goto')??'',bookingId:q.get('booking')??''}});
}
export function clubRouteUrl(href:string,route:ClubRoute):string {
 const url = new URL(href);
 for(const key of ['page','event','tab','player','social','match','round','goto','booking'])url.searchParams.delete(key);
 if(route.page!=='home')url.searchParams.set('page',route.page);
 if(route.eventId){url.searchParams.set('event',route.eventId);if(route.tab!=='overview')url.searchParams.set('tab',route.tab)}
 if(route.page==='social'){if(route.playerId)url.searchParams.set('player',route.playerId);else if(route.socialTab!=='players')url.searchParams.set('social',route.socialTab)}
 if(route.focus?.matchId)url.searchParams.set('match',route.focus.matchId);
 if(route.focus?.roundId)url.searchParams.set('round',route.focus.roundId);
 if(route.focus?.section)url.searchParams.set('goto',route.focus.section);
 if(route.focus?.bookingId)url.searchParams.set('booking',route.focus.bookingId);
 return url.pathname+url.search+url.hash;
}
export const sameRoute = (a:ClubRoute,b:ClubRoute)=>JSON.stringify(a)===JSON.stringify(b);
export type RankingSelection={period:string;year:number;rankingPeriod:'quarterly'|'annual';format?:'singles'};
export type ProfileSource={route:ClubRoute;scrollY:number;ranking?:RankingSelection};
type Frame = {route:ClubRoute;dialog:string|null;scrollY:number;profileSource?:ProfileSource;ranking?:RankingSelection};
type Marker = {session:string;owner:string;index:number;route:ClubRoute;dialog:string|null;scrollY?:number;profileSource?:ProfileSource;ranking?:RankingSelection};
export type NavigationPort = {href:()=>string; state:()=>unknown; push:(state:unknown,url:string)=>void; replace:(state:unknown,url:string)=>void; go:(delta:number)=>void; scrollY:()=>number; scrollTo:(y:number)=>void};
const objectOf=(value:unknown):Record<string,unknown>|undefined=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:undefined;
const markerOf = (state:unknown):Marker|undefined => {
 const marker=objectOf(objectOf(state)?.__yulinNavigation),route=objectOf(marker?.route);
 if(!marker||!route||typeof marker.session!=='string'||typeof marker.owner!=='string'||typeof marker.index!=='number'||!Number.isSafeInteger(marker.index)||marker.index<0)return;
 const source=sourceOf(marker.profileSource),ranking=rankingOf(marker.ranking);
 return {session:marker.session,owner:marker.owner,index:marker.index,route:normalizeRoute(route),dialog:typeof marker.dialog==='string'&&marker.dialog.length<=150?marker.dialog:null,scrollY:safeScroll(marker.scrollY),...(source?{profileSource:source}:{}),...(ranking?{ranking}:{})};
};
const safeScroll=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(2000000,value)):0;
const rankingOf=(value:unknown):RankingSelection|undefined=>{
 const v=objectOf(value);if(!v)return;
 if(typeof v.period!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(v.period)||typeof v.year!=='number'||!Number.isInteger(v.year)||v.year<2000||v.year>2100||typeof v.rankingPeriod!=='string'||!['quarterly','monthly','annual'].includes(v.rankingPeriod))return;
 return {period:v.period,year:v.year,rankingPeriod:v.rankingPeriod==='annual'?'annual':'quarterly',...(v.format==='singles'?{format:'singles' as const}:{})};

};
const sourceOf=(value:unknown):ProfileSource|undefined=>{
 const v=objectOf(value),sourceRoute=objectOf(v?.route);if(!v||!sourceRoute||typeof sourceRoute.page!=='string'||!pages.has(sourceRoute.page))return;
 const route=normalizeRoute(sourceRoute);if(route.page==='social'&&route.playerId)return;
 const ranking=rankingOf(v.ranking);return {route,scrollY:safeScroll(v.scrollY),...(ranking?{ranking}:{})};
};

// 设备偏好只按稳定账号编号隔离，不存昵称、账号名、活动路径或存档。禁用存储时仍能切换。
type SectionStore=Pick<Storage,'getItem'|'setItem'>;
const sectionKey=(owner:string)=>'yulin-start-section:'+owner;
function deviceSections(){try{return typeof localStorage==='undefined'?null:localStorage}catch{return null}}

/** Only route IDs and opaque dialog IDs enter browser history. Form data stays in components. */
/** club：普通羽林大会；garden：灵宠园站，没有约场首页，首页一律落到灵宠园；
 * away：羽林大会，但灵宠园搬到了另一个站——不再按「上次停在灵宠园」把人直接带进灵宠园（docs/GARDEN_SITE.md）。 */
export type NavigationMode='club'|'garden'|'away';
export class ClubNavigation {
 private frames:Frame[]=[];
 private index=0;
 private dialogClosers=new Map<string,()=>boolean|void>();
 private listeners=new Set<(route:ClubRoute)=>void>();
 private moving=false;
 /** Which way the last route change went, for the page transition (docs/GESTURES.md). */
 direction:'forward'|'back'='forward';
 /** Whether Back stays inside the app: a dialog to close or an earlier page to return to. */
 get canGoBack(){return this.index>0}
 private afterMove:(()=>void)|null=null;
 private generation=0;
 private session:string;
 constructor(private port:NavigationPort,private owner:string,private initialSession:string,private sectionStore:SectionStore|null=deviceSections(),private mode:NavigationMode='club'){
  this.session=initialSession;
  const previous=markerOf(port.state()),url=new URL(port.href());
  const foreign=!!previous&&previous.owner!==owner;
  let route=foreign?homeRoute:readClubRoute(url.href);
  // 只在第一次进入无参数根地址时读取；通知、分享、活动、费用和登录回跳始终按原链接。
  // 上一账号的旧历史只可回到本账号自己的起始页，绝不继承之前的活动编号或表单。
  if(owner&&(foreign||url.pathname==='/'&&!url.search&&!url.hash)){
   try{if(mode==='club'&&sectionStore?.getItem(sectionKey(owner))==='pets')route=normalizeRoute({page:'pets'})}catch{/* 隐私模式默认约场 */}
  }
  route=this.fit(route);
  const own=previous?.owner===owner,source=own&&route.page==='social'&&route.playerId?sourceOf(previous?.profileSource):undefined,ranking=own?rankingOf(previous?.ranking):undefined;
  this.frames=[{route,dialog:null,scrollY:safeScroll(port.scrollY()),...(source?{profileSource:source}:{}),...(ranking?{ranking}:{})}];
  this.write(false);
 }
 get route(){return this.frames[this.index].route}
 /** 灵宠园站没有约场首页。 */
 private fit(route:ClubRoute){return this.mode==='garden'&&route.page==='home'?normalizeRoute({page:'pets'}):route}
 /** 只有主动点击切换按钮才改偏好。系统返回、活动、宝阁、重新登录都不写入。宝阁属于约场。 */
 switchSection(){
  if(this.moving||this.frames[this.index].dialog)return;
  const leaving=this.route.page==='pets';
  try{if(this.owner)this.sectionStore?.setItem(sectionKey(this.owner),leaving?'court':'pets')}catch{/* 无存储时本次仍可正常切换 */}
  if(!leaving){this.navigate({page:'pets'});return}
  const court=this.courtSource;
  if(court)this.backTo(court);else this.navigate(homeRoute);
 }
 /** 两个分区共用一个栈：不把表单、球局数据或账号标识放进分享链接。 */
 get previousPage(){
  for(let i=this.index-1;i>=0;i--)if(!this.frames[i].dialog)return this.frames[i].route.page;
 }
 get courtSource(){
  for(let i=this.index-1;i>=0;i--){
   const frame=this.frames[i],page=frame.route.page;
   if(!frame.dialog&&page!=='pets'&&page!=='simulation')return frame.route;
  }
 }
 get profileSource(){return this.frames[this.index].profileSource}
 get rankingSelection(){const frame=this.frames[this.index];return frame.ranking??frame.profileSource?.ranking}
 updateRankingSelection(value:RankingSelection){
  const selection=rankingOf(value),frame=this.frames[this.index];
  if(!selection||frame.route.page!=='ranking')return;
  frame.ranking=selection;this.write(false);
 }
 get profileBackLabel(){const source=this.profileSource?.route;if(!source)return '返回球友列表';if(source.page==='events')return source.tab==='signup'?'返回接龙':'返回活动';if(source.page==='ranking')return '返回榜单';if(source.page==='me')return '返回我的';if(source.page==='achievements')return '返回我的成就';if(source.page==='home')return '返回首页';if(source.page==='admin')return '返回宗门事务';return source.socialTab==='network'?'返回关系图':source.socialTab==='challenges'?'返回复仇局':source.socialTab==='funny'?'返回趣味榜':'返回球友列表'}
 subscribe(listener:(route:ClubRoute)=>void){this.listeners.add(listener);listener(this.route);return()=>{this.listeners.delete(listener)}}
 private emit(){for(const listener of this.listeners)listener(this.route)}
 private write(push:boolean){
  const frame=this.frames[this.index],existing=this.port.state();
  const state={...(existing&&typeof existing==='object'?existing:{}),__yulinNavigation:{session:this.session,owner:this.owner,index:this.index,route:frame.route,dialog:frame.dialog,...(frame.scrollY?{scrollY:frame.scrollY}:{}),...(frame.profileSource?{profileSource:frame.profileSource}:{}),...(frame.ranking?{ranking:frame.ranking}:{})}};
  this.port[push?'push':'replace'](state,clubRouteUrl(this.port.href(),frame.route));
 }
 private rememberScroll(){this.frames[this.index].scrollY=safeScroll(this.port.scrollY())}
 private push(frame:Frame){this.direction='forward';this.rememberScroll();this.write(false);this.frames=this.frames.slice(0,this.index+1);this.frames.push(frame);this.index++;this.write(true);this.emit()}
 openPlayer(playerId:string,selection?:RankingSelection){
  if(this.moving){this.afterMove=()=>this.openPlayer(playerId,selection);return}
  const id=safeId(playerId);if(!id)return;
  const current=this.frames[this.index];if(current.route.page==='social'&&current.route.playerId===id)return;
  const ranking=rankingOf(selection);
  if(current.route.page==='ranking'&&ranking)current.ranking=ranking;
  const source=current.route.page==='social'&&current.route.playerId?current.profileSource:{route:current.route,scrollY:safeScroll(this.port.scrollY()),...(current.route.page==='ranking'&&current.ranking?{ranking:current.ranking}:{})};
  this.closeCurrentDialog();this.push({route:normalizeRoute({page:'social',playerId:id}),dialog:null,scrollY:0,...(source?{profileSource:source}:{})});this.port.scrollTo(0);
 }
 returnFromProfile(){
  if(this.moving){this.afterMove=()=>this.returnFromProfile();return}
  const source=this.profileSource;
  if(!source){this.backTo({page:'social'});return}
  for(let i=this.index-1;i>=0;i--)if(!this.frames[i].dialog&&sameRoute(this.frames[i].route,source.route)){
   this.frames[i].scrollY=source.scrollY;if(source.ranking)this.frames[i].ranking=source.ranking;this.move(i-this.index);return;
  }
  this.closeCurrentDialog();this.frames[this.index]={route:source.route,dialog:null,scrollY:source.scrollY,...(source.ranking?{ranking:source.ranking}:{})};this.write(false);this.emit();this.port.scrollTo(source.scrollY);
 }
 navigate(value:Partial<ClubRoute>){
  if(this.moving){this.afterMove=()=>this.navigate(value);return}
  const route=this.fit(normalizeRoute({...homeRoute,...value}));
  if(sameRoute(route,this.route))return;
  this.closeCurrentDialog();
  this.push({route,dialog:null,scrollY:0});this.port.scrollTo(0);
 }
 /** The page has brought its focus into view: forget it so a refresh, back or forward does not scroll there again,
  * without moving the page. */
 clearFocus(){
  const frame=this.frames[this.index];if(!frame.route.focus)return;
  const route={...frame.route};delete route.focus;frame.route=route;this.write(false);this.emit();
 }
 replaceRoute(value:Partial<ClubRoute>){
  if(this.moving){this.afterMove=()=>this.replaceRoute(value);return}
  this.direction='forward';this.closeCurrentDialog();this.frames[this.index]={route:this.fit(normalizeRoute({...homeRoute,...value})),dialog:null,scrollY:0};this.write(false);this.emit();this.port.scrollTo(0);
 }
 backTo(value:Partial<ClubRoute>){
  if(this.moving){this.afterMove=()=>this.backTo(value);return}
  const route=this.fit(normalizeRoute({...homeRoute,...value}));
  for(let i=this.index-1;i>=0;i--)if(!this.frames[i].dialog&&sameRoute(this.frames[i].route,route)){this.move(i-this.index);return}
  // Directly opened details have no list entry to return to. Replace them with their list.
  this.replaceRoute(route);this.direction='back';
 }
 private closeCurrentDialog(){
  const frame=this.frames[this.index];
  if(!frame.dialog)return;
  const close=this.dialogClosers.get(frame.dialog);this.dialogClosers.delete(frame.dialog);frame.dialog=null;this.write(false);close?.();
 }
 private move(delta:number){this.moving=true;this.port.go(delta)}
 openDialog(id:string,close:()=>boolean|void){
  this.dialogClosers.set(id,close);
  const show=()=>{if(this.dialogClosers.has(id))this.push({...this.frames[this.index],route:this.route,dialog:id,scrollY:this.port.scrollY()})};
  if(this.moving)this.afterMove=show;else show();
 }
 dismissDialog(id:string){
  if(!this.dialogClosers.delete(id))return;
  if(!this.moving&&this.frames[this.index].dialog===id)this.move(-1);
 }
 pop(state:unknown){
  this.rememberScroll();
  const previousIndex=this.index,previous=this.frames[this.index],marker=markerOf(state);
  const ownTarget=marker?.session===this.session&&marker.owner===this.owner&&Number.isInteger(marker.index)&&marker.index>=0&&this.frames[marker.index]&&sameRoute(this.frames[marker.index].route,normalizeRoute(marker.route));
  if(ownTarget&&previous.dialog&&previous.dialog!==this.frames[marker!.index].dialog){
   const close=this.dialogClosers.get(previous.dialog);
   const wasMoving=this.moving;this.moving=true;let accepted:boolean|void;
   try{accepted=close?.()}finally{this.moving=wasMoving}
   if(accepted===false){this.move(previousIndex-marker!.index);return}
   this.dialogClosers.delete(previous.dialog);
  }
  if(marker?.session===this.session&&marker.owner===this.owner&&Number.isInteger(marker.index)&&marker.index>=0&&this.frames[marker.index]&&sameRoute(this.frames[marker.index].route,normalizeRoute(marker.route)))this.index=marker.index;
  else {
   const route=marker&&marker.owner!==this.owner?homeRoute:readClubRoute(this.port.href());
   // Old browser entries can carry index 0 from before a reload. A new generation avoids collisions.
   this.session=this.initialSession+':'+(++this.generation);
   const own=marker?.owner===this.owner,source=own&&route.page==='social'&&route.playerId?sourceOf(marker?.profileSource):undefined,ranking=own?rankingOf(marker?.ranking):undefined;
   this.frames=[{route,dialog:null,scrollY:own?safeScroll(marker?.scrollY):0,...(source?{profileSource:source}:{}),...(ranking?{ranking}:{})}];this.index=0;this.write(false);
  }
  this.direction=this.index<previousIndex?'back':'forward';
  if(previous.dialog&&previous.dialog!==this.frames[this.index].dialog){const close=this.dialogClosers.get(previous.dialog);this.dialogClosers.delete(previous.dialog);close?.()}
  const current=this.frames[this.index];
  // Closed dialogs are transient: forward navigation must never resurrect old form values.
  if(current.dialog&&!this.dialogClosers.has(current.dialog)){current.dialog=null;this.write(false)}
  // Closing a dialog returns to the same page, which the dialog never scrolled: leave it where it is, even when the
  // page moved while the dialog opened (a jump to a match scrolls smoothly).
  const closedDialog=!!previous.dialog&&!current.dialog&&sameRoute(previous.route,current.route);
  this.emit();if(!closedDialog)this.port.scrollTo(current.scrollY);
  this.moving=false;const next=this.afterMove;this.afterMove=null;next?.();
 }
 reset(){this.closeCurrentDialog();this.frames=[{route:homeRoute,dialog:null,scrollY:0}];this.index=0;this.write(false);this.emit()}
}
