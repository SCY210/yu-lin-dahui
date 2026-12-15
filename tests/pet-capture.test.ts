import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {autoCarry,carriedOwnPet,companionGames,heldBy,petCarry,petCare,type PetKind,type PetRecord} from '../lib/domain/pets';
import {carriedAt,petCarriers} from '../lib/domain/pet-buffs';
import {activeCapture,captureEnd,captureRules,ropeOf} from '../lib/domain/pet-capture-rules';
import {petCaptureFree,petCaptureSwitch,petRansom,petRelease,petRope,petWard} from '../lib/domain/pet-capture';
import {fight,petMaxHp} from '../lib/domain/pet-battle-rules';
import {winnerHp,guardOf,isWounded,petBattle,petBattleView,petHp,hpRate} from '../lib/domain/pet-battle';
import {realmLedger} from '../lib/domain/realm-rating';
import {petHoldLimit,type PetBattleLog} from '../lib/domain/pet-catalog';

const t0=Date.parse('2026-10-05T08:00:00Z'),hour=3600000,day=24*hour,min=60000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C','D']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 // everyone first played two months ago, so nobody is a newcomer
 play(s,t0-60*day,['A','B'],['C','D']);
 for(const id of ['A','B','C','D'])treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:id,amount:2000,reason:'测试',requestId:crypto.randomUUID()},t0-day);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,stage:'baby'|'adult'|'ascend'='baby',extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,...(stage!=='baby'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{}),...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);if(!p.pets.carry?.length)p.pets.carry=[{petId:pet.id,at:t0-20*day}];
 return pet;
}
function play(s:State,at:number,a:string[],b:string[]){
 const id='m'+s.matches.length,eventId='event-'+id;
 s.events.push({id:eventId,start:at,end:at+2*hour,status:'ended'} as State['events'][number]);
 s.matches.push({id,eventId,roundId:'round-'+id,courtId:'court',a,b,status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 return eventId;
}
/** A battle `by` started and won by knocking `target`'s pet out, kept by both sides as petBattle keeps it. */
function knockedOut(s:State,by:string,mine:PetRecord,target:string,theirs:PetRecord,at=t0):PetBattleLog{
 const side=(playerId:string,pet:PetRecord)=>({playerId,petId:pet.id,kind:pet.kind,stage:'baby' as const,level:1,hp:60,max:60,name:''});
 const log:PetBattleLog={id:crypto.randomUUID(),at,v:1,seed:1,attacker:side(by,mine),defender:side(target,theirs),winner:0,knockout:true,coins:10};
 for(const id of [by,target]){const h=player(s,id).pets!;h.battles=[structuredClone(log),...(h.battles??[])]}
 theirs.wounds=[{at}];theirs.fight={hp:0,at};
 return log;
}
const rope=(s:State,by:string,log:PetBattleLog,now=t0+min,roll=0,kind:'vine'|'rope'|'immortal'|'soul'='immortal')=>petRope(s,acct(s,by),{battleId:log.id,kind,expectedPrice:ropeOf(kind).price,requestId:crypto.randomUUID()},now,()=>roll)!;

test('a 夺灵索 for 250 羽币 takes the pet for good one time in a thousand: out of the ring of its owner and into the ring of the thrower',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water','adult',{affinity:500,name:'小蓝'}),other=give(s,'B','fire');
 s.players[1].pets!.carry=[{petId:theirs.id,at:t0-day}];
 const before=petCoinBalance(s,'A'),log=knockedOut(s,'A',mine,'B',theirs);
 const r=rope(s,'A',log,t0+min,0.0009,'soul');
 assert.deepEqual([r.result,r.chance,r.kind],['taken',0.001,'soul']);
 assert.equal(petCoinBalance(s,'A'),before-250);
 const A=s.players[0].pets!,B=s.players[1].pets!;
 assert.ok(A.items.includes(theirs),'in the ring of the thrower');assert.ok(!B.items.includes(theirs),'gone from the ring of its owner');
 assert.equal(theirs.name,undefined,'its old name stays with the old owner');assert.equal(theirs.affinity,500);assert.equal(theirs.grownAt!==undefined,true,'stage kept');
 assert.equal(activeCapture(theirs,t0+10*day),undefined,'not a 3-day hold: it never goes back');
 assert.deepEqual(theirs.taken?.map(x=>[x.from,x.by]),[['B','A']]);
 assert.equal(B.carry!.at(-1)!.petId,other.id,'the old owner carries another one');
 assert.equal(A.battles?.find(b=>b.id===log.id)?.rope?.result,'taken');assert.equal(B.battles?.find(b=>b.id===log.id)?.rope?.result,'taken','the record of the owner says so');
 // just over 0.1% breaks like any other rope; a full ring cannot take one
 const s2=fixture(),m2=give(s2,'A','dragon'),t2=give(s2,'B','water');
 assert.equal(rope(s2,'A',knockedOut(s2,'A',m2,'B',t2),t0+min,0.001,'soul').result,'broke');assert.ok(s2.players[1].pets!.items.includes(t2));
 const s3=fixture(),m3=give(s3,'A','dragon'),t3=give(s3,'B','water');
 for(let i=1;i<petHoldLimit;i++)give(s3,'A','qing','baby',{id:'full-'+i});
 assert.equal(s3.players[0].pets!.items.length,petHoldLimit);
 assert.throws(()=>rope(s3,'A',knockedOut(s3,'A',m3,'B',t3),t0+min,0,'soul'),/灵宠背包和仓库已经放满/);
 assert.equal(petCoinBalance(s3,'A'),2000,'nothing paid');
});

test('three 缚灵索: 1% for 10, 10% for 30 and 30% for 100 羽币, the same chance against any pet, 3 days either way',()=>{
 assert.deepEqual(captureRules.ropes.map(r=>[r.id,r.chance,r.price]),[['vine',0.01,10],['rope',0.1,30],['immortal',0.3,100],['soul',0.001,250]]);
 assert.equal(captureRules.days,3);
 assert.equal(ropeOf(undefined).id,'rope','a request from before the three kinds means the plain 缚灵索');
 for(const [kind,chance,price] of [['vine',0.01,10],['rope',0.1,30],['immortal',0.3,100]] as const){
  const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water','ascend',{affinity:2000}),before=petCoinBalance(s,'A');
  const log=knockedOut(s,'A',mine,'B',theirs);
  assert.throws(()=>petRope(s,acct(s,'A'),{battleId:log.id,kind,expectedPrice:price+1,requestId:crypto.randomUUID()},t0+min,()=>0),/价格已更新/);
  // just under the chance catches, just over breaks: the owner's affinity and the pet's stage change nothing
  const r=rope(s,'A',log,t0+min,chance-0.0001,kind);
  assert.deepEqual([r.result,r.chance,r.kind],['caught',chance,kind]);
  assert.equal(petCoinBalance(s,'A'),before-price);
  assert.equal(theirs.captures!.at(-1)!.until-theirs.captures!.at(-1)!.at,3*day,'3 days');
  const s2=fixture(),m2=give(s2,'A','dragon'),t2=give(s2,'B','water');
  assert.equal(rope(s2,'A',knockedOut(s2,'A',m2,'B',t2),t0+min,chance,kind).result,'broke');
 }
});

test('a 缚灵索 after a knock-out catches the pet for 3 days: its owner loses it, the captor may carry it',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water'),other=give(s,'B','fire');
 const log=knockedOut(s,'A',mine,'B',theirs);
 const r=rope(s,'A',log);
 assert.equal(r.result,'caught');assert.equal(petCoinBalance(s,'A'),1900);
 assert.ok(activeCapture(theirs,t0+min));
 assert.equal(player(s,'B').pets!.battles![0].rope?.result,'caught','the owner sees it in their record too');
 // the owner now has their other pet with them, and that switch does not use up the day's change
 assert.equal(carriedOwnPet(player(s,'B').pets,t0+min)?.id,other.id);
 assert.throws(()=>petCare(s,acct(s,'B'),{petId:theirs.id,tap:1},t0+min),/羁押/);
 assert.throws(()=>petCarry(s,acct(s,'B'),{petId:theirs.id},t0+min),/羁押/);
 // the captor carries it: activities in those 3 days count for the captor, not the owner
 petCarry(s,acct(s,'A'),{petId:theirs.id},t0+2*min);
 assert.deepEqual(heldBy(s,'A',t0+hour).map(x=>x.pet.id),[theirs.id]);
 const carriers=petCarriers(s.players);
 assert.equal(carriedAt(carriers.get('A'),t0+day)?.pet.id,theirs.id);
 assert.equal(carriedAt(carriers.get('B'),t0+day)?.pet.id,other.id);
 // it does not grow with the captor's games, nor with its owner's while away
 const away=play(s,t0+day,['A','B'],['C','D']);void away;
 const games=realmLedger(s,t0+2*day).byPlayer.get('B')??[];
 assert.equal(companionGames(theirs,player(s,'B').pets!.carry,games),0);
 // 3 days on it is home, and the captor carries nothing until they pick again (which is no change of mind)
 const back=captureEnd(theirs,theirs.captures![0]).at;
 assert.ok(back<=t0+min+3*day);
 assert.equal(activeCapture(theirs,back),undefined);
 assert.equal(carriedAt(petCarriers(s.players).get('A'),back+1),undefined);
 petCarry(s,acct(s,'A'),{petId:mine.id},back+1);
 assert.equal(carriedOwnPet(player(s,'A').pets,back+1)?.id,mine.id);
});

test('a failed rope leaves the pet on guard, a 护主符 blocks one, and the limits hold',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water');
 const log=knockedOut(s,'A',mine,'B',theirs);
 assert.throws(()=>rope(s,'A',log,t0+11*min),/超过 10 分钟/);
 assert.throws(()=>rope(s,'B',log),/自己发起/);
 assert.equal(rope(s,'A',log,t0+min,0.99).result,'broke');
 assert.ok(theirs.alert);
 assert.throws(()=>rope(s,'A',log),/已经甩过/);
 // another member a day later: still on guard, then the weekly rope limit
 const c=give(s,'C','fire'),log2=knockedOut(s,'C',c,'B',theirs,t0+hour);
 assert.throws(()=>rope(s,'C',log2,t0+hour+min),/警觉/);
 const log3=knockedOut(s,'A',mine,'B',theirs,t0+2*day);
 assert.throws(()=>rope(s,'A',log3,t0+2*day+min),/每周只能用 1 次/);
 // 护主符
 const s2=fixture(),m2=give(s2,'A','dragon'),t2=give(s2,'B','water');
 petWard(s2,acct(s2,'B'),{expectedPrice:120,requestId:crypto.randomUUID()},t0-hour);
 assert.throws(()=>petWard(s2,acct(s2,'B'),{expectedPrice:120,requestId:crypto.randomUUID()},t0-hour),/最多带 1 张/);
 assert.equal(rope(s2,'A',knockedOut(s2,'A',m2,'B',t2)).result,'ward');
 assert.equal(player(s2,'B').pets!.wards,0);assert.equal(activeCapture(t2,t0+hour),undefined);
 // a battle that was not a knock-out, a gift pet, a newcomer, and the owner's switch
 const s3=fixture(),m3=give(s3,'A','dragon'),gift=give(s3,'B','axolotl',undefined,{source:'gift'});
 assert.throws(()=>rope(s3,'A',knockedOut(s3,'A',m3,'B',gift)),/赠予/);
 const s4=fixture(),m4=give(s4,'A','dragon'),fresh=give(s4,'D','water');s4.matches=[];play(s4,t0-5*day,['D','B'],['C','A']);
 assert.throws(()=>rope(s4,'A',knockedOut(s4,'A',m4,'D',fresh)),/新人保护/);
 const s5=fixture(),m5=give(s5,'A','dragon'),t5=give(s5,'B','water');
 assert.throws(()=>petCaptureSwitch(s5,acct(s5,'B'),{enabled:false},t0),/只有宗主/);
 petCaptureSwitch(s5,acct(s5,'A'),{enabled:false},t0);
 assert.throws(()=>rope(s5,'A',knockedOut(s5,'A',m5,'B',t5)),/已关闭/);
});

test('one held at a time, once a week a pet; 赎灵, letting it go and the owner of the club bring it home',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),b=give(s,'B','water'),c=give(s,'C','fire');
 rope(s,'A',knockedOut(s,'A',mine,'B',b));
 assert.throws(()=>rope(s,'A',knockedOut(s,'A',mine,'C',c,t0+day),t0+day+min),/座下已经押着/);
 petRansom(s,acct(s,'B'),{petId:b.id,expectedPrice:150,requestId:crypto.randomUUID()},t0+hour);
 assert.equal(activeCapture(b,t0+hour),undefined);assert.equal(petCoinBalance(s,'B'),1850);assert.equal(petCoinBalance(s,'A'),1900,'the ransom goes to the club, not the captor');
 assert.throws(()=>petRansom(s,acct(s,'B'),{petId:b.id,expectedPrice:150,requestId:crypto.randomUUID()},t0+hour),/没有被羁押/);
 const D=give(s,'D','qing');
 assert.throws(()=>rope(s,'D',knockedOut(s,'D',D,'B',b,t0+2*hour),t0+2*hour+min),/本周已经被羁押过/);
 // the captor lets one go; the owner of the club frees another
 const s2=fixture(),m2=give(s2,'A','dragon'),b2=give(s2,'B','water'),c2=give(s2,'C','fire'),d2=give(s2,'D','qing');
 rope(s2,'A',knockedOut(s2,'A',m2,'B',b2));
 assert.throws(()=>petRelease(s2,acct(s2,'C'),{petId:b2.id},t0+hour),/座下没有/);
 petRelease(s2,acct(s2,'A'),{petId:b2.id},t0+hour);
 assert.equal(b2.captures![0].how,'release');
 rope(s2,'C',knockedOut(s2,'C',c2,'D',d2,t0+day),t0+day+min);
 assert.throws(()=>petCaptureFree(s2,acct(s2,'B'),{petId:d2.id},t0+day+hour),/只有宗主/);
 petCaptureFree(s2,acct(s2,'A'),{petId:d2.id},t0+day+hour);
 assert.equal(activeCapture(d2,t0+day+hour),undefined);
});

test('自动携带: carrying a caught pet, the captor is still challenged with their own best pet; once it goes home they carry that one from then on',()=>{
 const s=fixture(),low=give(s,'A','dragon',undefined,{affinity:10}),high=give(s,'A','qilin',undefined,{affinity:90}),b=give(s,'B','water');
 rope(s,'A',knockedOut(s,'A',low,'B',b));
 petCarry(s,acct(s,'A'),{petId:b.id},t0+min);
 assert.equal(carriedOwnPet(player(s,'A').pets,t0+2*min),undefined,'a caught pet is not their own');
 assert.equal(guardOf(s,player(s,'A'),[],t0+2*min)?.pet.id,high.id,'not out of reach while carrying it: the most 亲密 defends');
 assert.equal(autoCarry(s,t0+2*min),false,'nothing to fix while it is still held');
 petRelease(s,acct(s,'A'),{petId:b.id},t0+5*min);
 assert.equal(guardOf(s,player(s,'A'),[],t0+6*min)?.pet.id,high.id);
 assert.equal(autoCarry(s,t0+hour),true);assert.equal(autoCarry(s,t0+hour),false,'once');
 const last=player(s,'A').pets!.carry!.at(-1)!;
 assert.deepEqual([last.petId,last.at,last.from],[high.id,t0+5*min,undefined],'from the moment it went home');
 assert.equal(carriedOwnPet(player(s,'A').pets,t0+hour)?.id,high.id);
 assert.equal(s.audits.at(-1)!.action,'petAutoCarry');
 // never picked one at all: the most 亲密 counts as carried, and the record follows
 const c=player(s,'C');c.pets={items:[{id:'c1',kind:'fire',at:t0-day,source:'draw',affinity:5,hatchedAt:t0-day},{id:'c2',kind:'qing',at:t0-day,source:'draw',affinity:50,hatchedAt:t0-day},{id:'c3',kind:'water',at:t0-day,source:'draw',affinity:99}]};
 assert.equal(carriedOwnPet(c.pets,t0+hour)?.id,'c2','an egg is not carried');
 assert.equal(autoCarry(s,t0+hour),true);assert.equal(c.pets.carry!.at(-1)!.petId,'c2');
});

test('a pet slips home on its own on a day mark when its owner is fond enough of it',()=>{
 const sure={id:'x',captures:[]},cap={by:'A',at:t0,until:t0+3*day,lv:25,petId:'p',battleId:'b'};
 assert.deepEqual(captureEnd(sure,cap),{at:t0+day,how:'escape'},'Lv.25 × 4% always slips away on the first day');
 assert.deepEqual(captureEnd(sure,{...cap,lv:0}),{at:t0+3*day,how:'expire'});
 assert.deepEqual(captureEnd(sure,{...cap,lv:25,until:t0+hour,how:'release'}),{at:t0+hour,how:'release'},'let go before the first try');
});

test('营救: the owner fights the captor\'s pet once a day outside the limits; a win brings it home and hurts that pet',()=>{
 const s=fixture(),guard=give(s,'A','water'),b=give(s,'B','fire'),champ=give(s,'B','qilin','ascend',{affinity:500});
 rope(s,'A',knockedOut(s,'A',guard,'B',b));
 guard.fight={hp:1,at:t0+min};guard.wounds=[];
 player(s,'B').pets!.sorties=[t0];// B has set out today already: a rescue does not count
 const open=structuredClone(s);
 open.settings.petBattleRewards={knockout:10,affinity:5,fine:5,winWindows:[{days:[1,2,3,4,5,6,7],start:'00:00',end:'24:00'}]};
 const input={targetId:'A',petId:champ.id,rescue:b.id,requestId:crypto.randomUUID()};
 const log=petBattle(s,acct(s,'B'),input,t0+hour,()=>0.3),paid=petBattle(open,acct(open,'B'),input,t0+hour,()=>0.3);
 assert.deepEqual([log.winner,log.knockout,log.seed],[paid.winner,paid.knockout,paid.seed]);
 assert.equal(log.coins,0);assert.equal(log.outsideWinWindow,true);assert.ok(paid.coins>0);
 assert.equal(log.fine,undefined);assert.equal(paid.fine,undefined);
 assert.equal(log.rescue,b.id);assert.equal(log.defender.petId,guard.id);
 assert.equal(log.attacker.boost,captureRules.revenge.boost,'报仇: the first fight against the captor hits harder');
 const r=fight(log.attacker,log.defender,log.seed,log.v,{field:log.field}),kept=r.hp.map((h:number,i:number)=>i===r.winner?winnerHp(i as 0|1,[log.attacker.hp,log.defender.hp][i],h,[log.attacker.max,log.defender.max][i]):h);assert.equal(r.winner,log.winner,'the boost is in the record, so the replay fights the same');
 assert.equal(champ.fight!.hp,kept[0]);if(log.winner===1)assert.equal(guard.fight!.hp,kept[1]);
 if(log.winner===0){
  assert.equal(activeCapture(b,t0+hour),undefined);assert.equal(b.captures![0].how,'rescue');
  assert.ok(guard.wounds?.length,'the captor\'s pet is left 重伤');
 }
 assert.equal(player(s,'B').pets!.sorties!.length,1);
 assert.throws(()=>petBattle(s,acct(s,'B'),{targetId:'A',petId:champ.id,rescue:b.id,requestId:crypto.randomUUID()},t0+2*hour),log.winner===0?/没有被这位球友羁押/:/今天已经营救过/);
 assert.throws(()=>petBattle(s,acct(s,'C'),{targetId:'A',petId:'C-x',rescue:b.id,requestId:crypto.randomUUID()},t0+2*hour),/没有这只灵宠/);
});

test('a rescue that wins sends it home; the away pet cannot set out, and a caught pet does not defend',()=>{
 const s=fixture(),guard=give(s,'A','water'),b=give(s,'B','fire'),champ=give(s,'B','qilin','ascend',{affinity:2000});
 rope(s,'A',knockedOut(s,'A',guard,'B',b));
 assert.throws(()=>petBattle(s,acct(s,'B'),{targetId:'C',petId:b.id,requestId:crypto.randomUUID()},t0+hour),/羁押/);
 // try seeds until the champion wins (it nearly always does against a 1-气血 guard)
 guard.fight={hp:1,at:t0+hour};
 const log=petBattle(s,acct(s,'B'),{targetId:'A',petId:champ.id,rescue:b.id,requestId:crypto.randomUUID()},t0+hour,()=>0.1);
 assert.equal(log.winner,0);assert.equal(activeCapture(b,t0+hour),undefined);
 assert.ok(isWounded(guard,petHp(guard,player(s,'A').pets,[],t0+hour,hpRate(s))),'its 气血 is left below 25%');
 // A carries a caught pet: it does not fight, so A's own pet with the most 亲密 defends (自动携带, 2026-12-11)
 const s2=fixture(),g2=give(s2,'A','water'),b2=give(s2,'B','fire');give(s2,'C','qing');
 rope(s2,'A',knockedOut(s2,'A',g2,'B',b2));petCarry(s2,acct(s2,'A'),{petId:b2.id},t0+2*min);
 const v=petBattleView(s2,acct(s2,'C'),realmLedger(s2,t0+hour),t0+hour);
 assert.equal(v.opponents.find(o=>o.playerId==='A')?.kind,'water');assert.ok(!v.opponents.some(o=>o.playerId==='B'),'B has nothing at home to carry');
 assert.equal(petBattle(s2,acct(s2,'C'),{targetId:'A',petId:'C-qing',requestId:crypto.randomUUID()},t0+hour).defender.petId,g2.id);
 assert.throws(()=>petBattle(s2,acct(s2,'C'),{targetId:'B',petId:'C-qing',requestId:crypto.randomUUID()},t0+hour),/没有携带/);
});

test('the views: the rope offer after a knock-out, the pet held, the pet away, and the owner\'s list; commands run through apply',()=>{
 const s=fixture(),mine=give(s,'A','dragon'),theirs=give(s,'B','water');
 const log=knockedOut(s,'A',mine,'B',theirs),ledger=realmLedger(s,t0);
 const before=petBattleView(s,acct(s,'A'),ledger,t0+min);
 assert.deepEqual(before.battles[0].ropeOffer?.kinds.map(k=>k.id),['vine','rope','immortal','soul']);assert.equal(before.battles[0].ropeOffer?.block,null);
 assert.equal(petBattleView(s,acct(s,'B'),ledger,t0+min).battles[0].ropeOffer,null,'only the winner who started it may throw');
 assert.equal(petBattleView(s,acct(s,'A'),ledger,t0+11*min).battles[0].ropeOffer,null);
 apply(s,acct(s,'A'),'petRope',{battleId:log.id,expectedPrice:30,requestId:crypto.randomUUID()},t0+min);
 const a=petBattleView(s,acct(s,'A'),ledger,t0+hour),b=petBattleView(s,acct(s,'B'),ledger,t0+hour);
 if(activeCapture(theirs,t0+hour)){
  assert.deepEqual(a.capture.held.map(x=>[x.petId,x.ownerName]),[[theirs.id,'B']]);
  assert.equal(b.capture.away[theirs.id].byName,'A');assert.equal(b.capture.away[theirs.id].guard?.kind,'dragon');
  assert.equal(a.capture.all?.length,1,'the owner of the club sees every pet held');
 }else assert.equal(player(s,'A').pets!.battles![0].rope?.result,'broke');
 assert.equal(b.capture.all,null);
 assert.equal(b.unseen,1,'the rope counts as news for the owner');
 assert.equal(petMaxHp('water','baby',1)>0,true);
});
