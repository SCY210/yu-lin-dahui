import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyNeutral,historyKeyOf,rememberHistoryKey,forgetHistoryKey} from '../lib/history-key';

// 历史版本 (lib/history-key.ts): only what a 首领战 save touches is neutral; anything else, or anything unclear, is a history change.
const j=(x:unknown)=>JSON.stringify(x);
test('空灵宠园只有初次访问记录时保留历史版本，领宠、携带和球友字段变化仍失效',()=>{
 const player={id:'p',name:'甲'},visits=[{by:'q',at:10}],empty={items:[],visits};
 const same=(pets:unknown)=>historyNeutral('players',j(player),j({...player,pets}));
 assert.equal(same(empty),true);
 assert.equal(same({...empty,items:[{id:'p1',kind:'fire'}]}),false);
 assert.equal(same({...empty,carry:[{petId:'p1',at:9}]}),false);
 assert.equal(same({items:[],visits:null}),false);
 assert.equal(historyNeutral('players',j(player),j({...player,name:'乙',pets:empty})),false);
});
test('历史版本：只有首领战本身、灵宠出手标记和气血、非礼物的羽币、首领战审计不算改了历史',()=>{
 const settings={name:'俱乐部',initialized:true,rules:{a:1},petRaid:{id:'r',stage:0}};
 assert.equal(historyNeutral('settings',j(settings),j({...settings,petRaid:{id:'r',stage:1}})),true);
 assert.equal(historyNeutral('settings',j(settings),j({...settings,rules:{a:2}})),false,'any other setting');
 assert.equal(historyNeutral('settings',undefined,j(settings)),false);
 const pet={id:'x',kind:'fire',at:1,carry:undefined,wounds:[{at:1,heals:2}]};
 const player={id:'p',name:'甲',rating:1000,pets:{items:[pet],carry:[{petId:'x',at:1}]}};
 const busy={...player,pets:{...player.pets,items:[{...pet,raidUntil:9,fight:{hp:3,max:9,at:5}}]}};
 assert.equal(historyNeutral('players',j(player),j(busy)),true,'raidUntil and fight only');
 assert.equal(historyNeutral('players',j(busy),j({...busy,pets:{...busy.pets,items:[{...busy.pets.items[0],wounds:[...pet.wounds,{at:3,heals:4}]}]}})),false,'a wound feeds the season points');
 assert.equal(historyNeutral('players',j(player),j({...player,pets:{...player.pets,carry:[{petId:'x',at:2}]}})),false,'carrying');
 assert.equal(historyNeutral('players',j(player),j({...player,rating:1001})),false);
 assert.equal(historyNeutral('players',j(player),j({...player,pets:{...player.pets,items:[pet,{id:'egg',kind:'qilin',at:3}]}})),false,'a new pet (a prize egg)');
 // 2026-12-12: pet fields the history never reads are neutral; what pet-buffs reads is not
 const withPet=(extra:object,holding:object={})=>j({...player,pets:{...player.pets,...holding,items:[{...pet,...extra}]}});
 for(const [extra,holding] of [[{care:{fed:3}},{}],[{skills:['a'],loadout:['a'],arts:['b'],nature:'brave',name:'小火'},{}],[{wins:3,losses:1,challenged:[1]},{}],
  [{},{guards:['x'],visits:[{by:'q',at:4}],battles:[{id:'b'}],duels:[{id:'d'}],buffs:[{kind:'atk'}],potions:2}],[{captures:[{by:'q',at:1,until:9,lv:1,tries:2}]},{}]] as [object,object][])
  assert.equal(historyNeutral('players',withPet('captures' in extra?{captures:[{by:'q',at:1,until:9,lv:1}]}:{}),withPet(extra,holding)),true,JSON.stringify([extra,holding]));
 for(const [extra,holding] of [[{kind:'water'}],[{hatchedAt:5}],[{grownAt:5}],[{ascendedAt:5}],[{spirits:[5]}],[{wounds:[{at:1,heals:2,cured:3}]}],
  [{captures:[{by:'q',at:1,until:9,lv:1}]}],[{},{carry:[{petId:'x',at:1,from:'q',cap:1}]}]] as [object,object?][])
  assert.equal(historyNeutral('players',withPet({}),withPet(extra,holding)),false,JSON.stringify([extra,holding]));
 assert.equal(historyNeutral('players',withPet({},{tally:1}),j({...player,name:'乙',pets:{...player.pets,tally:2}})),false,'fields outside pets stay strict');
 assert.equal(historyNeutral('players',j(player),j({...player,pets:{items:[{...pet,captures:[{by:'q',at:1,until:9,lv:1}]}],carry:player.pets.carry}})),false);
 assert.equal(historyNeutral('treasureLedger',undefined,j({id:'l',playerId:'p',delta:-5,kind:'redeem',reason:'首领战出手'})),true);
 assert.equal(historyNeutral('treasureLedger',undefined,j({id:'l',playerId:'p',delta:-5,giftTo:'q'})),false,'gifts feed the bonds');
 assert.equal(historyNeutral('treasureLedger',j({id:'l'}),j({id:'l',delta:1})),false,'a changed record');
 assert.equal(historyNeutral('audits',undefined,j({id:'a',action:'petRaidHit'})),true);
 assert.equal(historyNeutral('audits',undefined,j({id:'a',action:'notificationPoints'})),false);
 for(const action of ['petBattle','petFeed','petGuards','petDuel'])assert.equal(historyNeutral('audits',undefined,j({id:'a',action})),true,action);
 for(const action of ['grantPoints','pointsLate','pointsPresence','talismanUse'])assert.equal(historyNeutral('audits',undefined,j({id:'a',action})),false,action);
 for(const action of ['register','cancel','courtRegister','courtCancel']){
  assert.equal(historyNeutral('audits',undefined,j({id:'s',action})),true);
  assert.equal(historyNeutral('audits',j({id:'s',action:'grantPoints'}),j({id:'s',action})),false);
 }
 assert.equal(historyNeutral('registrations',undefined,j({id:'r',eventId:'e'})),true);
 assert.equal(historyNeutral('registrations',j({id:'r'}),null),false);
 assert.equal(historyNeutral('registrations',undefined,'bad'),false);
 assert.equal(historyNeutral('matches',undefined,j({id:'m'})),false,'every other table');
 assert.equal(historyNeutral('players',j(player),null),false,'a deletion');
 assert.equal(historyNeutral('players',j(player),'{not json'),false);
 const state={};rememberHistoryKey(state,'f1');assert.equal(historyKeyOf(state),'f1');forgetHistoryKey(state);assert.equal(historyKeyOf(state),undefined);
});
