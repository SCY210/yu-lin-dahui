import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {apply} from '../lib/domain/commands';
import {automaticEventTitle} from '../lib/domain/match-format';
import {emptyState,type Account,type Event} from '../lib/domain/types';
import {fullStretches,rangeCuts,signupRangeSpec,signupStep,snapRange,snappedTimes,SIGNUP_STEP} from '../app/signup-range-model';
import {friendSignupForm} from '../app/friend-signup-form';

// 活动管理 (docs/EVENT_MANAGE.md) and the 2-hour signup slider (docs/court-signup.md). Fictional data only.
const hour=3600000,start=Date.parse('2030-12-03T19:00:00Z');
function fixture(){
 const s=emptyState(),creator:Account={id:'creator',playerId:'p0',email:'',role:'member'};s.accounts.push(creator);
 const e:Event={id:'event',creatorId:creator.id,title:automaticEventTitle(start,'doubles'),automaticTitle:true,start,end:start+4*hour,venue:'Fixture hall',address:'',capacity:4,signupDeadline:start,cancelDeadline:start,note:'',status:'open',attendanceMode:'automatic',courtMode:'interval',ballMode:'interval'};
 s.events.push(e);
 for(let i=0;i<5;i++)s.players.push({id:'p'+i,ownerId:'creator',name:'Fictional '+i,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});
 s.bookings.push({id:'court',eventId:e.id,name:'1号场',start,end:start+4*hour,pricing:'total',cents:2000,signupCapacity:2});
 const edit=(extra:Record<string,unknown>)=>apply(s,creator,'eventEdit',{eventId:e.id,venue:e.venue,address:'',capacity:e.capacity,cancelDeadline:e.cancelDeadline,note:'',reason:'编辑活动信息',...extra},start-2*86400000);
 return {s,e,creator,edit};
}

test('活动管理可以改活动名称，留空回到按日期和类型自动命名',async()=>{
 const {e,edit}=fixture(),auto=e.title;
 await edit({title:auto});assert.equal(e.title,auto);assert.equal(e.automaticTitle,true,'unchanged name stays automatic');
 await edit({title:'Fictional winter evening'});assert.equal(e.title,'Fictional winter evening');assert.equal(e.automaticTitle,false);
 await edit({venue:'Other fixture hall'});assert.equal(e.title,'Fictional winter evening','a chosen name stays on later edits');
 await edit({autoTitle:true});assert.equal(e.automaticTitle,true);assert.equal(e.title,auto);
 // Changing the type still names the activity after the new type, as before.
 await edit({title:'Fictional again'});await edit({matchFormat:'singles'});assert.equal(e.title,automaticEventTitle(start,'singles'));
});

test('接龙时间条从场地开始每 2 小时一档，场地结束总是一档',()=>{
 assert.deepEqual(rangeCuts({start,end:start+5*hour,step:SIGNUP_STEP}),[start,start+2*hour,start+4*hour,start+5*hour]);
 assert.deepEqual(rangeCuts({start,end:start+2*hour,step:SIGNUP_STEP}),[start,start+2*hour]);
 const spec={start,end:start+4*hour,step:SIGNUP_STEP};
 assert.deepEqual(snapRange(spec),[0,2],'nothing chosen means the whole court');
 assert.deepEqual(snapRange(spec,start+hour/2,start+2.5*hour),[0,1],'half hours go to the nearest stop');
 assert.deepEqual(snapRange(spec,start+3.5*hour,start+4*hour),[1,2],'at least one stop apart');
 assert.deepEqual(snappedTimes(spec,start+2*hour),{arrival:start+2*hour,departure:start+4*hour});
});

test('时间条把已满的时段标出来，修改自己的接龙时不算自己',()=>{
 assert.deepEqual(fullStretches([{start:start+2*hour,end:start+4*hour}],start,start+4*hour),[{start,end:start+2*hour}]);
 assert.deepEqual(fullStretches([],start,start+hour),[{start,end:start+hour}]);
 const {s,e}=fixture();
 for(const id of ['p0','p1'])s.registrations.push({id:'reg-'+id,eventId:e.id,playerId:id,sequence:Number(id.slice(1)),status:'confirmed',arrival:start,departure:start+2*hour,note:'',cancelRequested:false,courtExempt:{mode:'none',reason:''},ballExempt:{mode:'none',reason:''},bookingSignups:[{bookingId:'court',status:'confirmed',arrival:start,departure:start+2*hour,note:'',sequence:Number(id.slice(1))}]} as never);
 const b=s.bookings[0] as never;
 assert.deepEqual(signupRangeSpec(e,s as never,b).full,[{start,end:start+2*hour}]);
 assert.deepEqual(signupRangeSpec(e,s as never,b,'p0').full,[],'p0 editing their own signup is not blocked by it');
});

test('代朋友接龙用时间条：没动就是整段，动过按所选时间，换了场地回到整段',()=>{
 const {s,e}=fixture();
 s.bookings.push({id:'later',eventId:e.id,name:'2号场',start:start+2*hour,end:start+4*hour,pricing:'total',cents:1000});
 const data={me:{id:'creator',playerId:'p0',role:'member' as const,email:''},players:s.players,bookings:s.bookings,registrations:s.registrations} as never;
 const form=friendSignupForm(e,data,start-86400000,s.bookings[0] as never)!;
 const field=form.fields.find(f=>f.key==='arrival')!;
 assert.equal(field.type,'signup-range');assert.equal(field.endKey,'departure');
 assert.equal(field.range!(form.values)!.step,2*hour);
 const whole=form.convert!({...form.values,mode:'new',name:'Fictional guest',gender:'female'});assert.equal(whole.arrival,start);assert.equal(whole.departure,start+4*hour);
 const part=form.convert!({...form.values,mode:'new',name:'Fictional guest',gender:'female',arrival:start+2*hour,departure:start+4*hour});assert.equal(part.arrival,start+2*hour);
 const moved=friendSignupForm(e,data,start-86400000)!;
 const other=moved.convert!({...moved.values,bookingId:'later',mode:'new',name:'Fictional guest 2',gender:'male',arrival:start,departure:start+2*hour});
 assert.equal(other.arrival,start+2*hour,'times from another court fall back to the whole chosen court');assert.equal(other.departure,start+4*hour);
});

test('管理是弹窗：加场地、加位都在里面，接龙页不再单独放按钮',()=>{
 const view=readFileSync('app/event-view.tsx','utf8'),signup=readFileSync('app/event-court-signup.tsx','utf8'),manage=readFileSync('app/event-manage.tsx','utf8');
 assert.match(view,/<EventManage e=\{e\}/);assert.doesNotMatch(view,/<Disclosure label="管理"/);
 assert.doesNotMatch(signup,/ev-add-row|添加场地 \/ 时段|开启加位/);
 for(const label of ['添加场地 / 时段','开启加位','编辑活动信息','删除活动','活动状态','EventRankingToggle'])assert.ok(manage.includes(label),label);
 assert.match(signup,/type:'signup-range'/);assert.doesNotMatch(signup,/halfTimed\('arrival'/);
});

test('宗主和副宗主的接龙时间条每 1 小时一档，活动创建者和其他道友仍是 2 小时',()=>{
 const {s,e}=fixture(),b=s.bookings[0] as never;
 const as=(me:Record<string,unknown>)=>({...s,me:{id:'x',playerId:'p1',email:'',...me}}) as never;
 assert.equal(signupStep({role:'admin',isOwner:false}),hour,'副宗主');
 assert.equal(signupStep({role:'member',isOwner:true}),hour,'宗主');
 assert.equal(signupStep({role:'member',isOwner:false}),2*hour,'道友和活动创建者');
 assert.equal(signupStep(),2*hour);
 const spec=signupRangeSpec(e,as({role:'admin',isOwner:false}),b);
 assert.equal(spec.step,hour);
 assert.deepEqual(rangeCuts(spec),[0,1,2,3,4].map(h=>start+h*hour));
 assert.deepEqual(snappedTimes(spec,start+hour,start+3*hour),{arrival:start+hour,departure:start+3*hour},'odd hours stay');
 assert.equal(signupRangeSpec(e,as({role:'member',isOwner:true}),b).step,hour);
 assert.equal(signupRangeSpec(e,as({role:'member',isOwner:false}),b).step,2*hour);
 // 代朋友接龙 follows the same step.
 const data=(role:'admin'|'member')=>({me:{id:'creator',playerId:'p0',role,email:'',isOwner:false},players:s.players,bookings:s.bookings,registrations:s.registrations}) as never;
 for(const [role,step] of [['admin',hour],['member',2*hour]] as const){
  const form=friendSignupForm(e,data(role),start-86400000,s.bookings[0] as never)!;
  assert.equal(form.fields.find(f=>f.key==='arrival')!.range!(form.values)!.step,step);
  assert.match(form.description!,new RegExp('按 '+step/hour+' 小时调整'));
 }
});

test('时间条两端的把手露在外面的半边也能拖',()=>{
 const css=readFileSync(new URL('../app/booking-claims.css',import.meta.url),'utf8');
 assert.match(css,/\.claim-range-track::after\{content:"";position:absolute;inset:0 -14px\}/,'the track reaches past both ends by at least half a grip (14px wide)');
 assert.match(css,/\.claim-range-grip\{[^}]*width:14px;[^}]*pointer-events:none/);
});
