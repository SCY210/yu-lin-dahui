import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {yearReport} from '../lib/domain/year-report';
import {reportSeason,reportYear} from '../lib/year-season';
import {dateText,hoursText,pairText,yearPages} from '../app/year-report-text';
import {emptyState,type Match} from '../lib/domain/types';

// 年度总结（docs/YEAR_REPORT.md）：全是编的道友。
const now=Date.parse('2027-01-01T12:00:00Z'),start=Date.parse('2026-11-02T18:00:00Z'),week=7*86400000;
type Game=[a:string[],b:string[],scoreA:number,scoreB:number];
function fixture(list:Game[],at=(i:number)=>start+Math.floor(i/8)*week+i%8*1200000){
 const s=emptyState();Object.assign(s.settings,{initialized:true,ownerAccountId:'a-me'});
 const people=['me','good','bad','foe','prey','x','y','idle'];
 s.accounts=people.map(id=>({id:'a-'+id,email:'',role:'member' as const,playerId:id}));
 s.players=people.map(id=>({id,name:'甲'+id,ownerId:'a-'+id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''}));
 s.players.push({id:'guest',name:'来宾',ownerId:'a-x',initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:'',guestEventId:'e'});
 s.events.push({id:'e',creatorId:'a-me',title:'虚构活动',start,end:start+3*3600000,status:'ended',matchFormat:'doubles',ranked:true,venue:'虚构球馆'} as never);
 s.matches=list.map(([a,b,scoreA,scoreB],i)=>({id:'m'+String(i).padStart(3,'0'),eventId:'e',roundId:'r',courtId:'c',a,b,status:'complete',start:at(i),end:at(i)+600000,scoreA,scoreB,monthly:true,elo:true,locked:false,enteredBy:'a-me',games:[{a:scoreA,b:scoreB}]} as unknown as Match));
 return s;
}
const times=(n:number,game:Game)=>Array.from({length:n},()=>game);

test('最佳搭档、最坑搭档、克星和手下败将按一起打的胜率算',()=>{
 const s=fixture([...times(8,[['me','good'],['prey','x'],21,10]),...times(2,[['me','good'],['foe','y'],15,21]),...times(8,[['me','bad'],['foe','y'],12,21]),...times(2,[['me','bad'],['prey','x'],21,19]),
  // 只搭过两局、全赢，不能因为一两局就当最佳搭档
  ...times(2,[['me','y'],['prey','x'],21,3])]);
 const r=yearReport(s,'a-me',2026,now)!;
 assert.equal(r.games,22);assert.equal(r.wins,12);assert.equal(r.results.length,22);assert.equal([...r.results].filter(x=>x==='1').length,12);
 assert.deepEqual(r.best,{playerId:'good',games:10,wins:8});assert.deepEqual(r.worst,{playerId:'bad',games:10,wins:2});
 assert.deepEqual(r.nemesis,{playerId:'foe',games:10,wins:0});assert.deepEqual(r.prey,{playerId:'prey',games:12,wins:12});
 assert.deepEqual(r.streak&&r.streak.length,8);assert.equal(r.days.length,3);assert.equal(r.busy!.games,8);assert.equal(r.minutes,220);
 assert.deepEqual([r.tight!.mine,r.tight!.theirs],[21,19]);assert.deepEqual([r.sweet!.mine,r.sweet!.theirs],[21,3]);assert.deepEqual([r.rough!.mine,r.rough!.theirs],[12,21]);
 assert.equal(r.first!.venue,'虚构球馆');assert.ok(r.realm!.line.includes(r.realm!.high));assert.equal(r.realm!.line.at(-1),r.realm!.to);
 const pages=yearPages(r);assert.equal(pages[0],'cover');assert.equal(pages.at(-1),'poster');for(const p of ['best','worst','foes','three'] as const)assert.ok(pages.includes(p),p);
});
test('没有人胜率不到一半时，不硬挑坑搭档和克星',()=>{
 const s=fixture([...times(8,[['me','good'],['prey','foe'],21,10]),...times(8,[['me','bad'],['prey','foe'],21,18]),...times(6,[['me','x'],['prey','foe'],21,18]),...times(2,[['me','x'],['prey','foe'],18,21])]);
 const r=yearReport(s,'a-me',2026,now)!;
 assert.equal(r.worst,undefined);assert.equal(r.steady,3);assert.equal(r.nemesis,undefined);assert.ok(yearPages(r).includes('worst'));
});
test('来宾不算搭档和对手；别的年份和没打完的局不算',()=>{
 const s=fixture([...times(9,[['me','guest'],['x','y'],21,10]),[['me','good'],['x','y'],21,10]]);
 s.matches.at(-1)!.start=Date.parse('2025-12-30T18:00:00Z');s.matches.at(-1)!.end=Date.parse('2025-12-30T18:10:00Z');
 s.matches.push({...s.matches[0],id:'open',status:'active',end:null,scoreA:null,scoreB:null,games:undefined} as unknown as Match);
 const r=yearReport(s,'a-me',2026,now)!;
 assert.equal(r.games,9);assert.equal(r.best,undefined);assert.equal(r.usual,undefined);assert.equal(r.partners,0);assert.equal(r.rival!.games,9);
});
test('没上过场的人只有封面、年度字和分享图，不认识的账号没有总结',()=>{
 const s=fixture(times(3,[['me','good'],['x','y'],21,10]));const r=yearReport(s,'a-idle',2026,now)!;
 assert.equal(r.games,0);assert.equal(r.word.char,'待');assert.deepEqual(yearPages(r),['cover','word','poster']);
 assert.equal(yearReport(s,'nobody',2026,now),null);
 const few=yearReport(s,'a-me',2026,now)!;assert.equal(few.best,undefined);assert.ok(!yearPages(few).includes('best')&&!yearPages(few).includes('worst'));
});
test('算的是过完的那一年，横幅只在一月；按马德里时间',()=>{
 assert.equal(reportYear(now),2026);assert.ok(reportSeason(now));
 assert.equal(reportYear(Date.parse('2026-12-31T22:59:00Z')),2025);assert.equal(reportYear(Date.parse('2026-12-31T23:00:00Z')),2026);
 assert.ok(!reportSeason(Date.parse('2027-02-01T12:00:00Z')));assert.equal(reportYear(Date.parse('2027-12-31T12:00:00Z')),2026);
});
test('文字里的数字和插图都在',()=>{
 assert.equal(pairText({playerId:'a',games:9,wins:0},'搭'),'搭 9 局，一局没赢');assert.equal(pairText({playerId:'a',games:9,wins:9},'交手'),'交手 9 局，全赢');assert.equal(pairText({playerId:'a',games:9,wins:5},'搭'),'搭 9 局，赢 5 局');
 assert.equal(hoursText(82),' 82 分钟');assert.equal(hoursText(3060),'约 51 小时');assert.equal(dateText(start,true),'11 月 2 日 星期一');
 for(const f of ['shuttle','pair','hole','duel','sky1','sky2','sky3','sky4','card'])assert.ok(existsSync(`public/year/${f}.webp`),f);assert.ok(existsSync('public/year/year.woff2'));
});
