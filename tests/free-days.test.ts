import assert from 'node:assert/strict';
import {test} from 'node:test';
import {addDays,allHours,freeCount,freeDays,freeDue,freeNow,freeHabits,freeMonths,freeSummary,freeWeeks,hourRanges,hoursOf,hoursText,keptDays,lastDay,nudgedToday,nudgeStands,putHours,renewedDays,usualHours,weekdayOf,type FreeDaysView,type FreeRow} from '../lib/domain/free-days';
import {freeEventMarks,freeEventTime,freeMembers} from '../lib/client/free-days-events';
import {between,dates,habit} from '../app/free-days-text';
import {newEventForm} from '../app/event-create-form';
import {normalizeRoute} from '../lib/client/club-navigation';
import {madridEpoch} from '../lib/time-planning';

const today='2026-12-31',row=(playerId:string,days:FreeRow['days'],until=lastDay(today)):FreeRow=>({playerId,days,until,at:0});

test('往后 30 天跨年，日历按月份分段，从周一排起',()=>{
 const days=freeDays(today);assert.equal(days.length,30);assert.equal(days[1],'2027-01-01');assert.equal(lastDay(today),'2027-01-29');
 const months=freeMonths(today);assert.deepEqual(months.map(m=>m.month),[12,1]);assert.deepEqual(months[0].days,[null,null,null,today]);assert.deepEqual(months[1].days.slice(0,5),[null,null,null,null,'2027-01-01']);assert.deepEqual(months.flatMap(m=>m.days).filter(Boolean),days);
 for(let n=0;n<400;n++){const from=addDays(today,n);for(const {month,days} of freeMonths(from))days.forEach((day,i)=>{if(day){assert.equal(weekdayOf(day),i%7);assert.equal(Number(day.slice(5,7)),month)}})}
 assert.deepEqual(freeMonths('2027-01-31').map(m=>m.month),[1,2,3]);assert.deepEqual(freeMonths('2027-04-01').map(m=>m.month),[4]);
});
test('总结按周分开，日子写短一点',()=>{
 const weeks=freeWeeks(today);assert.deepEqual(weeks[0],[today,'2027-01-01','2027-01-02','2027-01-03']);assert.equal(weeks[1].length,7);assert.deepEqual(weeks.flat(),freeDays(today));
 assert.equal(between(today,'2027-01-03'),'12月31日–1月3日');assert.equal(between('2027-01-04','2027-01-10'),'1月4日–10日');assert.equal(between(today,today),'12月31日');
 assert.equal(dates([today,'2027-01-02','2027-01-05','2027-01-06','2027-01-07','2027-01-10','2027-01-11']),'12月31日、1月2日、5日–7日、10日、11日');
});
test('一个人的时间合成几句：每周固定的写星期几，其他写日期',()=>{
 const eve=hoursOf(19,22),noon=hoursOf(15,18),all=freeDays(today),on=(...w:number[])=>all.filter(d=>w.includes(weekdayOf(d)));
 let days=putHours(putHours({},on(3,4),eve),['2027-01-02','2027-01-09'],noon);assert.deepEqual(freeHabits(row('a',days),today).map(habit),['每周四、五 19–22 点','1月2日、9日 15–18 点']);
 days=putHours(days,['2027-01-14'],noon);assert.deepEqual(freeHabits(row('a',days),today).map(habit),['每周五 19–22 点','12月31日、1月7日、21日、28日 19–22 点','1月2日、9日、14日 15–18 点'],'有一周不一样就不写「每周」');
 assert.deepEqual(freeHabits(row('a',{[today]:eve},addDays(today,3)),today).map(habit),['12月31日 19–22 点'],'只填到几天后的不算每周');assert.deepEqual(freeHabits(row('a',{}),today),[]);
});
test('钟点合并成段，中间断开的分开写',()=>{
 assert.deepEqual(hourRanges(hoursOf(10,13)|hoursOf(19,23)),[[10,13],[19,23]]);assert.equal(hoursText(hoursOf(10,13)|hoursOf(19,23)),'10–13、19–23');assert.equal(hoursText(hoursOf(10,23)),'10–23');assert.equal(hoursText(0),'');
});
test('点日子：没填就填，时间不同就换，一样就取消；整列先补齐再取消',()=>{
 const eve=hoursOf(19,22),noon=hoursOf(15,18),sat=freeDays(today).filter(d=>weekdayOf(d)===5);
 let days=putHours({},[sat[0]],eve);assert.equal(days[sat[0]],eve);
 days=putHours(days,[sat[0]],noon);assert.equal(days[sat[0]],noon);
 days=putHours(days,sat,noon);assert.equal(freeCount(days,today),sat.length);assert.equal(usualHours({...days,[today]:eve}),noon);
 assert.deepEqual(putHours(days,sat,noon),{});assert.deepEqual(putHours(days,sat,0),{});
});
test('总结找至少连着 2 小时、人最多的一段；人数一样取长的',()=>{
 const day=addDays(today,2),ids=['a','b','c','d','e'];
 const sum=freeSummary([row('a',{[day]:hoursOf(15,20)}),row('b',{[day]:hoursOf(15,20)}),row('c',{[day]:hoursOf(16,21)}),row('d',{[day]:hoursOf(14,19)}),row('e',{[day]:hoursOf(18,19)})],ids,today);
 assert.deepEqual(sum.top.map(d=>d.day),[day]);assert.deepEqual(sum.top[0].best,{from:16,to:19,players:['a','b','c','d']});
 assert.deepEqual(sum.missing,[]);
 const pair=freeSummary([row('a',{[day]:hoursOf(19,22),[today]:hoursOf(10,12)}),row('b',{[day]:hoursOf(20,23)})],['a','b'],today);assert.deepEqual(pair.top.map(d=>[d.day,d.best]),[[day,{from:20,to:22,players:['a','b']}]],'填的人少时，两个人也列出来');
});
test('过期和不在名单里的不算，今天已经过去的钟点不算',()=>{
 const four=['a','b','c','d'],rows=[...four.map(id=>row(id,{[today]:hoursOf(10,13)|hoursOf(19,22)})),row('old',{[today]:hoursOf(19,22)},addDays(today,-1)),row('gone',{[today]:hoursOf(19,22)})];
 const members=[...four,'old','never'],at=(hour:number)=>freeSummary(rows,members,today,hour).days[0].best;
 assert.deepEqual(at(9),{from:10,to:13,players:four});assert.deepEqual(at(12),{from:19,to:22,players:four});assert.deepEqual(at(19),{from:20,to:22,players:four});assert.equal(at(20),undefined);assert.equal(at(23),undefined);
 assert.deepEqual(freeSummary(rows,members,today).missing,['old','never']);
});
test('今天按马德里算，夏令时也对',()=>{
 assert.deepEqual(freeNow(Date.parse('2026-12-31T23:30:00Z')),{today:'2027-01-01',hour:0});assert.deepEqual(freeNow(Date.parse('2027-07-01T17:05:00Z')),{today:'2027-07-01',hour:19});
});
test('存之前去掉过去和 30 天以外的日子，钟点不对就整份不收',()=>{
 const eve=hoursOf(19,22);
 assert.deepEqual(keptDays({[addDays(today,-1)]:eve,[today]:eve,[lastDay(today)]:eve,[addDays(today,30)]:eve,'2027-01-32':eve},today),{[today]:eve,[lastDay(today)]:eve});
 for(const bad of [0,-1,1.5,allHours+1,NaN])assert.equal(keptDays({[today]:bad},today),undefined);
});
test('续填：新出来的日子照上一周同一天填好，隔很久也接得上',()=>{
 const eve=hoursOf(19,22),noon=hoursOf(15,18),saved=putHours(putHours({},freeDays(today).filter(d=>weekdayOf(d)===3),eve),freeDays(today).filter(d=>weekdayOf(d)===5).slice(0,-1),noon),mine=row('a',saved);
 const later=addDays(today,24),next=renewedDays(mine,later),thursdays=freeDays(later).filter(d=>weekdayOf(d)===3);
 assert.ok(thursdays.length>=4&&thursdays.every(d=>next[d]===eve));assert.ok(freeDays(later).filter(d=>weekdayOf(d)===5).every(d=>!next[d]),'最后一个周六没空，后面也不替他填');
 const month=addDays(today,90);assert.equal(freeCount(renewedDays(mine,month),month),freeDays(month).filter(d=>weekdayOf(d)===3).length);
 assert.deepEqual(renewedDays(mine,today),saved);assert.deepEqual(renewedDays(undefined,today),{});
});
test('提醒只弹给没填或快到期的人，看过、过了 7 天、自己发的都不弹',()=>{
 const now=Date.parse('2026-12-31T12:00:00Z'),view=(extra:Partial<FreeDaysView>={}):FreeDaysView=>({accountId:'a',playerId:'pa',nudge:{at:now-1000,by:'pb'},...extra});
 assert.equal(nudgeStands(view(),0,now),true);assert.equal(nudgeStands(view(),now-1000,now),false);assert.equal(nudgeStands(view({nudge:undefined}),0,now),false);assert.equal(nudgeStands(view({nudge:{at:now-1000,by:'pa'}}),0,now),false);
 assert.equal(nudgeStands(view(),0,now+8*86400000),false);assert.equal(nudgeStands(view({mine:row('pa',{})}),0,now),false,'填过「都没空」也算填了');assert.equal(nudgeStands(view({mine:row('pa',{},addDays(today,6))}),0,now),true);
 assert.equal(freeDue(row('pa',{},addDays(today,7)),today),false);assert.equal(nudgedToday(view(),today),true);assert.equal(nudgedToday(view(),addDays(today,1)),false);
});
test('总结里的人：停用的、来宾不算，性别取档案里的，带上头像',()=>{
 const player=(id:string,extra={})=>({id,name:id,enabled:true,...extra});
 assert.deepEqual(freeMembers([player('b',{profile:{gender:'female'},avatarId:'face'}),player('a',{profile:{gender:'male'}}),player('off',{enabled:false}),player('guest',{guestEventId:'e'}),player('friend',{guest:true}),player('c')]),[{id:'a',name:'a',gender:'male',avatarId:undefined},{id:'b',name:'b',gender:'female',avatarId:'face'},{id:'c',name:'c',gender:undefined,avatarId:undefined}]);
});
test('活动标记和创建活动先填好的时间',()=>{
 const start=madridEpoch('2027-01-02T15:00'),event=(id:string,extra={})=>({id,start,end:start+3*3600000,status:'open' as const,...extra});
 assert.deepEqual(freeEventMarks([event('a'),event('b'),event('c',{status:'cancelled'}),event('d',{deletedAt:1}),event('e',{status:'draft'})],[{eventId:'a',playerId:'me',status:'confirmed'},{eventId:'b',playerId:'me',status:'cancelled'}],'me'),
  [{id:'a',day:'2027-01-02',time:'15:00–18:00',joined:true},{id:'b',day:'2027-01-02',time:'15:00–18:00',joined:false}]);
 assert.deepEqual(freeEventTime('2027-01-02',15,18),{start,end:start+3*3600000});assert.equal(freeEventTime('2027-01-02',15,22).end,start+4*3600000);
 const form=newEventForm(Date.now(),false,false,[],freeEventTime('2027-07-03',17,20));assert.equal(form.values.start,'2027-07-03T17:00');assert.equal(form.values.end,'2027-07-03T20:00');assert.equal(form.values.courts[0].start,'2027-07-03T17:00');assert.equal(form.values.cancelDeadline,'2027-07-02T17:00');
 assert.equal(normalizeRoute({page:'free'}).page,'free');assert.equal(normalizeRoute({page:'freeall',eventId:'x'}).eventId,'');
});
