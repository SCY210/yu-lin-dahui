import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyNeutral,historyKeyOf,rememberHistoryKey,forgetHistoryKey} from '../lib/history-key';

// 历史版本 (lib/history-key.ts): only what a 首领战 save touches is neutral; anything else, or anything unclear, is a history change.
const j=(x:unknown)=>JSON.stringify(x);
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
 assert.equal(historyNeutral('treasureLedger',undefined,j({id:'l',playerId:'p',delta:-5,kind:'redeem',reason:'首领战出手'})),true);
 assert.equal(historyNeutral('treasureLedger',undefined,j({id:'l',playerId:'p',delta:-5,giftTo:'q'})),false,'gifts feed the bonds');
 assert.equal(historyNeutral('treasureLedger',j({id:'l'}),j({id:'l',delta:1})),false,'a changed record');
 assert.equal(historyNeutral('audits',undefined,j({id:'a',action:'petRaidHit'})),true);
 assert.equal(historyNeutral('audits',undefined,j({id:'a',action:'notificationPoints'})),false);
 assert.equal(historyNeutral('matches',undefined,j({id:'m'})),false,'every other table');
 assert.equal(historyNeutral('players',j(player),null),false,'a deletion');
 assert.equal(historyNeutral('players',j(player),'{not json'),false);
 const state={};rememberHistoryKey(state,'f1');assert.equal(historyKeyOf(state),'f1');forgetHistoryKey(state);assert.equal(historyKeyOf(state),undefined);
});
