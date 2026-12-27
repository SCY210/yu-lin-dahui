import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../lib/domain/commands';
import {billForPhoto,canJoinDinner,dinnerBillState,maxBillPhotos,dinnerCounts,dinnerPlaceNames} from '../lib/domain/dinner';
import {emptyState,type Account,type Event} from '../lib/domain/types';
import {projectClubState} from '../lib/club-view';
import {canDeletePhoto} from '../lib/domain/photo-deletion';
import {shrunkSize} from '../lib/client/shrink-photo';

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

async function billed(){
 const f=fixture();await f.save('creator');for(const who of ['creator','member','second'])await f.join(who);
 await f.act('member','dinnerBill',{cents:6000,note:'火锅'});const bill=()=>f.e.dinner!.bills![0],id=bill().id;
 const share=(who:string,cents:number|null)=>f.act(who,'dinnerShare',{billId:id,cents}),paid=(who:string,playerId:string,value=true)=>f.act(who,'dinnerSharePaid',{billId:id,playerId,paid:value});
 return {...f,bill,id,share,paid};
}
test('付钱的人发账单，每个人填自己的金额，显示还差多少和谁没填',async()=>{
 const {e,bill,share}=await billed();assert.equal(bill().playerId,'member-player');
 assert.deepEqual(dinnerBillState(e.dinner!,bill()),{entered:0,left:6000,waiting:['creator-player','member-player','second-player']});
 await share('member',2550);await share('second',1800);await share('second',1950);
 assert.deepEqual(dinnerBillState(e.dinner!,bill()),{entered:4500,left:1500,waiting:['creator-player']});
 await share('creator',2000);assert.equal(dinnerBillState(e.dinner!,bill()).left,-500);await share('creator',null);assert.deepEqual(bill().shares.map(x=>x.playerId),['member-player','second-player']);
});
test('不在接龙名单里不能发账单或填金额；金额必须大于 0；只能填自己的',async()=>{
 const {s,e,act,share,id,bill}=await billed();s.accounts.push({id:'late',playerId:'late-player',email:'',role:'member'});s.players.push({...s.players[0],id:'late-player',ownerId:'late',name:'late'});const before=structuredClone(s);
 await assert.rejects(()=>act('late','dinnerBill',{cents:100}),/403/);await assert.rejects(()=>share('late',100),/403/);await assert.rejects(()=>share('second',0));await assert.rejects(()=>share('second',10.5));await assert.rejects(()=>act('second','dinnerShare',{billId:'x',cents:100}),/已被删除/);
 assert.deepEqual(s,before);await act('second','dinnerShare',{billId:id,cents:100,playerId:'creator-player'});assert.deepEqual(bill().shares.map(x=>x.playerId),['second-player']);assert.equal(e.dinner!.bills!.length,1);
});
test('转账由本人或付钱的人标记；改了金额要重新标记',async()=>{
 const {bill,share,paid}=await billed();await share('member',2000);await share('second',1800);
 await assert.rejects(()=>paid('creator','second-player'),/403/);await assert.rejects(()=>paid('member','member-player'),/不用转给自己/);await assert.rejects(()=>paid('creator','creator-player'),/还没填/);
 await paid('second','second-player');assert.equal(bill().shares[1].paid,true);await paid('member','second-player',false);assert.equal(bill().shares[1].paid,undefined);
 await paid('member','second-player');await share('second',1800);assert.equal(bill().shares[1].paid,true);await share('second',1900);assert.equal(bill().shares[1].paid,undefined);
});
test('只有付钱的人能改账单；删除另外允许活动管理者；有账单时不能删接龙，有记录的人不能退出',async()=>{
 const {e,act,save,share,bill,id}=await billed();await share('second',1800);
 await assert.rejects(()=>act('creator','dinnerBill',{billId:id,cents:1}),/403/);await act('member','dinnerBill',{billId:id,cents:6500,note:'火锅和饮料'});assert.equal(bill().cents,6500);assert.equal(bill().note,'火锅和饮料');assert.equal(bill().shares.length,1);
 await assert.rejects(()=>act('second','dinnerJoin',{joined:false}),/AA 账单/);await assert.rejects(()=>act('member','dinnerJoin',{joined:false}),/AA 账单/);await act('creator','dinnerJoin',{joined:false});
 await assert.rejects(()=>act('creator','dinnerRemove'),/先删除账单/);await save('creator',{places:['面馆']});assert.equal(e.dinner!.bills!.length,1);
 await assert.rejects(()=>act('second','dinnerBillRemove',{billId:id}),/403/);await act('creator','dinnerBillRemove',{billId:id});assert.equal(e.dinner!.bills,undefined);await act('second','dinnerJoin',{joined:false});
});
test('填了金额的人能看到付钱的人的电话，没填的和别人看不到',async()=>{
 const {s,account,share}=await billed();for(const p of s.players)p.profile={phone:'600 000 '+p.name.length+'00'} as never;
 const phone=(who:string,of:string)=>projectClubState(s,account(who),'2026-12',2026,now).players.find(p=>p.id===of)!.profile?.phone;
 assert.equal(phone('second','member-player'),undefined);await share('second',1800);assert.equal(phone('second','member-player'),'600 000 600');assert.equal(phone('second','creator-player'),undefined);assert.equal(phone('member','second-player'),undefined);assert.equal(phone('creator','member-player'),undefined);
 await share('second',null);assert.equal(phone('second','member-player'),undefined);
});

async function photographed(){
 const f=fixture(),{s,e,act,save,join}=f;await save('creator');await join('member');await join('second');await act('member','dinnerBill',{cents:3000,note:''});
 const billId=e.dinner!.bills![0].id;
 const picture=(id:string,ownerId:string)=>s.photos.push({id,key:'media/'+id,kind:'bill',eventId:e.id,matchId:null,playerIds:[],ownerId,caption:'',created:now,type:'image/jpeg',size:9,billId});
 return {...f,billId,picture};
}
test('账单照片：接龙名单里的人能加，满了、没接龙或账单没了都不行',async()=>{
 const {s,e,account,act,billId,picture}=await photographed(),add=(who:string,id=billId)=>billForPhoto(s,account(who),e.id,id);
 assert.equal(add('member').id,billId);assert.equal(add('second').id,billId);
 for(const who of ['creator','admin','disabled'])assert.throws(()=>add(who),/403/);
 assert.throws(()=>add('member','none'),/已被删除/);assert.throws(()=>billForPhoto(s,account('member'),'other-event',billId),/已被删除/);
 for(let i=0;i<maxBillPhotos;i++)picture('p'+i,'second');assert.throws(()=>add('member'),/最多 6 张/);
 e.status='cancelled';assert.throws(()=>add('member'),/已取消/);e.status='ended';await act('member','dinnerBillRemove',{billId});assert.throws(()=>add('member'),/已被删除/);
});
test('账单照片：上传的人、付钱的人和副宗主能删；大家都能看，不给存储位置',async()=>{
 const {s,e,account,picture}=await photographed();picture('receipt','second');const photo=s.photos[0];
 assert.deepEqual(['member','second','admin','creator'].map(who=>canDeletePhoto(s,account(who),photo)),[true,true,true,false]);
 const seen=projectClubState(s,account('creator'),'2026-12',2026,now).photos.find(p=>p.id==='receipt')!;assert.equal(seen.billId,e.dinner!.bills![0].id);assert.equal(seen.canDelete,false);assert.equal('key' in seen,false);
});
test('删账单时照片一起删，别的照片不动',async()=>{
 const {s,act,billId,picture}=await photographed();picture('one','member');picture('two','second');s.photos.push({...s.photos[0],id:'album',key:'media/album',kind:'photo',billId:undefined});
 await act('creator','dinnerBillRemove',{billId});assert.deepEqual(s.photos.map(p=>p.id),['album']);
 assert.deepEqual(s.audits.filter(x=>x.action==='photoDelete').map(x=>x.changes),['one','two'].map(id=>({photoId:id,billId,storageKey:'media/'+id})));
});
test('照片缩小后长小票仍然看得清，小图不放大',()=>{
 assert.deepEqual(shrunkSize(800,600),{width:800,height:600});
 const phone=shrunkSize(4032,3024);assert.ok(phone.width*phone.height<=5_010_000&&phone.width>2500);
 const receipt=shrunkSize(1200,6000);assert.ok(receipt.height<=4096&&receipt.width>800);
});
