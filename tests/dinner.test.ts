import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {canJoinDinner,dinnerCounts,dinnerPlaceNames} from '../lib/domain/dinner';
import {emptyState,type Account,type Event} from '../lib/domain/types';
import {projectClubState} from '../lib/club-view';

const now=Date.parse('2026-12-26T18:00:00Z'),hour=3600000;
function fixture(){
 const s=emptyState();
 const e:Event={id:'dinner-event',creatorId:'creator',title:'聚餐验收',start:now-3*hour,end:now-hour,venue:'测试球馆',address:'',capacity:12,signupDeadline:now-3*hour,cancelDeadline:now-3*hour,note:'',status:'ended',courtMode:'interval',ballMode:'interval'};
 s.events.push(e,{...e,id:'other-event',creatorId:'member'});
 for(const id of ['creator','admin','member','second','disabled']){
  const a:Account={id,playerId:id+'-player',email:'',role:id==='admin'?'admin':'member'};
  s.accounts.push(a);s.players.push({id:a.playerId,ownerId:a.id,name:id,initialRating:1000,rating:1000,ratedGames:0,enabled:id!=='disabled',ratingReason:''});
 }
 const account=(id:string)=>s.accounts.find(a=>a.id===id)!;
 const act=(who:string,action:string,p:Record<string,unknown>={},at=now)=>apply(s,account(who),action,{eventId:e.id,...p},at);
 const save=(who:string,p:Record<string,unknown>={})=>act(who,'dinnerSave',{places:['火锅店','烤肉店'],time:now+hour,note:'',...p});
 const join=(who:string,p:Record<string,unknown>={},at=now)=>act(who,'dinnerJoin',{joined:true,...p},at);
 return {s,e,account,act,save,join};
}

test('活动结束后创建者和副宗主可以发起聚餐接龙，也可以先不定地点',async()=>{
 for(const who of ['creator','admin']){const {e,save}=fixture();await save(who,{note:' 走路五分钟 '});assert.equal(e.dinner!.open,true);assert.deepEqual(e.dinner!.places.map(p=>p.name),['火锅店','烤肉店']);assert.equal(e.dinner!.note,'走路五分钟');assert.equal(e.dinner!.time,now+hour)}
 const {e,save,join}=fixture();await save('creator',{places:[]});await join('member');assert.deepEqual(dinnerCounts(e.dinner!),{total:1,places:{}});
});
test('普通道友不能发起、修改、定店、截止或删除别人活动的聚餐接龙',async()=>{
 const {s,e,act,save}=fixture();await assert.rejects(()=>save('member'),/403/);await save('creator');const before=structuredClone(s);
 for(const [action,p] of [['dinnerSave',{places:[],time:now,note:''}],['dinnerPick',{placeId:e.dinner!.places[0].id}],['dinnerOpen',{open:false}],['dinnerRemove',{}]] as const)await assert.rejects(()=>act('member',action,p),/403/);
 assert.deepEqual(s,before);
});
test('没报名活动的道友也能接龙；改人数或改店不重复占位，名次不变',async()=>{
 const {e,save,join,act}=fixture();await save('creator');const [a,b]=e.dinner!.places.map(p=>p.id);
 await join('member',{guests:2,placeId:a},now+1);await join('second',{placeId:b},now+2);await join('member',{guests:1,placeId:b},now+3);
 assert.deepEqual(e.dinner!.entries,[{playerId:'member-player',guests:1,at:now+1,placeId:b},{playerId:'second-player',guests:0,at:now+2,placeId:b}]);
 assert.deepEqual(dinnerCounts(e.dinner!),{total:3,places:{[a]:0,[b]:3}});
 await act('member','dinnerJoin',{joined:false});await act('member','dinnerJoin',{joined:false});assert.deepEqual(e.dinner!.entries.map(x=>x.playerId),['second-player']);
});
test('只能替自己接龙，停用账号、截止后和不存在的店都会拒绝',async()=>{
 const {s,e,save,join,act}=fixture();await assert.rejects(()=>join('member'),/不存在/);await save('creator');
 await join('member',{playerId:'second-player'});assert.deepEqual(e.dinner!.entries.map(x=>x.playerId),['member-player']);
 await assert.rejects(()=>join('disabled'),/403/);await assert.rejects(()=>join('second',{placeId:'x'}),/已被移除/);await assert.rejects(()=>join('second',{guests:10}));await assert.rejects(()=>join('second',{guests:-1}));
 await act('creator','dinnerOpen',{open:false});assert.equal(canJoinDinner(s,s.accounts[2],e),false);
 await assert.rejects(()=>join('second'),/已截止/);await assert.rejects(()=>act('member','dinnerJoin',{joined:false}),/已截止/);
 await act('creator','dinnerOpen',{open:true});await join('second');assert.equal(e.dinner!.entries.length,2);
});
test('定店、改店名单保留；留下的店保住选择，去掉的店清掉选择和已定结果',async()=>{
 const {e,save,join,act}=fixture();await save('creator');const [a,b]=e.dinner!.places.map(p=>p.id);
 await join('member',{placeId:a});await join('second',{placeId:b});await act('creator','dinnerPick',{placeId:a});assert.equal(e.dinner!.selectedId,a);
 await save('creator',{places:['烤肉店','面馆']});
 assert.equal(e.dinner!.places[0].id,b);assert.equal(e.dinner!.selectedId,undefined);assert.equal(e.dinner!.entries[0].placeId,undefined);assert.equal(e.dinner!.entries[1].placeId,b);
 await act('creator','dinnerPick',{placeId:b});await act('creator','dinnerPick',{placeId:null});assert.equal(e.dinner!.selectedId,undefined);await assert.rejects(()=>act('creator','dinnerPick',{placeId:a}),/已被移除/);
 await act('creator','dinnerRemove');assert.equal(e.dinner,undefined);await assert.rejects(()=>act('creator','dinnerRemove'),/不存在/);
});
test('活动取消或删除后不能再动聚餐接龙',async()=>{
 const {s,e,save,join}=fixture();await save('creator');e.status='cancelled';let before=structuredClone(s);
 await assert.rejects(()=>save('creator'),/已取消/);await assert.rejects(()=>join('member'),/已取消/);assert.deepEqual(s,before);
 e.status='ended';e.deletedAt=now;before=structuredClone(s);await assert.rejects(()=>save('creator'),/已删除/);await assert.rejects(()=>join('member'),/已删除/);assert.deepEqual(s,before);
});
test('店名去空行和重复，数量和长度有上限',async()=>{
 assert.deepEqual(dinnerPlaceNames(' A \n\r\na\nB\n'),['A','B']);const {save}=fixture();
 await assert.rejects(()=>save('creator',{places:Array.from({length:9},(_,i)=>'店'+i)}),/最多填 8 家/);await assert.rejects(()=>save('creator',{places:['字'.repeat(101)]}),/100/);
});
test('屏蔽词只在显示时遮住，修改时原样提交不会改掉原店名',async()=>{
 const {s,e,account,save,join}=fixture();s.settings.blockedWords=['坏店'];await save('creator',{places:['坏店'],note:'坏店'});await join('member',{placeId:e.dinner!.places[0].id});const id=e.dinner!.places[0].id;
 const shown=projectClubState(s,account('member'),'2026-12',2026,now).events.find(x=>x.id===e.id)!.dinner!;assert.equal(shown.places[0].name,'**');assert.equal(shown.note,'**');
 assert.deepEqual(shown.entries,[{playerId:'member-player',guests:0,at:now,placeId:id}]);
 await save('creator',{places:['**'],note:'**'});assert.deepEqual(e.dinner!.places,[{id,name:'坏店'}]);assert.equal(e.dinner!.note,'坏店');assert.equal(e.dinner!.entries[0].placeId,id);
});
