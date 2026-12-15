import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import type {PetKind,PetRecord} from '../lib/domain/pets';
import {petBattle} from '../lib/domain/pet-battle';
import {duelRoster} from '../lib/domain/pet-duel';
import {carriedMoves,equippedArts,fightLearning,loadoutChoices,wisdomHoldLimit,wisdomPill} from '../lib/domain/pet-skills';
import {battleRulesVersion,freeLoadoutSince,usableMoves,loadoutSince,pickLoadout,artsFor,artEffect,artPower,artTierSince,damaging,petSkills,skillsAt,fight,movesOf,petMaxHp,skillDamageFactor,wisdomCost} from '../lib/domain/pet-battle-rules';
import {startDuel,applyDuelMove,readySkills} from '../lib/domain/pet-duel-rules';

const t0=Date.parse('2026-10-05T08:00:00Z'),day=86400000;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B']){s.players.push({id,name:'阿'+id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 treasureGrant(s,s.accounts[0],{currency:'pet',playerId:'B',amount:5000,reason:'fictional',requestId:crypto.randomUUID()},t0);
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
function give(s:State,id:string,kind:PetKind,stage:'baby'|'adult'|'ascend'){
 const pet:PetRecord={id:id+'-'+kind+'-'+stage,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,...(stage!=='baby'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{})};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);return pet;
}
const run=async(s:State,id:string,action:string,payload:Record<string,unknown>)=>apply(s,acct(s,id),action,payload,t0);
const uuid=()=>crypto.randomUUID();

test('御势与明王可分别学，默认与手选都只带一本；未上阵的九卷不启用新时序',async()=>{
 const s=fixture(),q=give(s,'B','qilin','ascend');
 q.arts=['budong','scrollHold','scrollSand','pojun'];q.skills={budong:2,scrollHold:4,scrollSand:5,pojun:3};
 assert.deepEqual(equippedArts(q,'ascend'),['budong','pojun']);
 for(const moves of [['budong','scrollHold'],['budong','scrollSand'],['scrollHold','scrollSand']]){
  await assert.rejects(run(s,'B','petLoadout',{petId:q.id,moves}),/只能选一本/);
  assert.equal(q.loadout,undefined);
 }
 await run(s,'B','petLoadout',{petId:q.id,moves:['butt','bliss','scrollHold','pojun']});
 assert.deepEqual(carriedMoves(q,'ascend'),['butt','bliss','scrollHold','pojun']);
 q.arts=['scrollHold','scrollSand','pojun'];
 await run(s,'B','petLoadout',{petId:q.id,moves:['butt','jade','quake','bliss']});
 const f={kind:q.kind,petId:q.id,name:'麒麟',level:25,hp:255,max:255,stage:'ascend' as const,...fightLearning(q,'ascend')};
 const duel=startDuel([{playerId:'A',pets:[f]},{playerId:'B',pets:[{...f,petId:'镜像'}]}],9);
 assert.equal(duel.books,undefined);
 assert.ok(!readySkills(duel,0).some(m=>m.id==='scrollHold'));
});

test('携带四技能 (v20): at most four moves, 普通攻击 always; 换技能 picks the other three; older battles keep all',async()=>{
 const s=fixture(),fox=give(s,'B','fire','ascend');fox.arts=['sanmei','pojun'];fox.skills={sanmei:1,pojun:1};
 const ids=(v:number)=>movesOf({kind:'fire',stage:'ascend',...fightLearning(fox,'ascend')},v).map(m=>m.id);
 assert.deepEqual(ids(loadoutSince-1),['basic','spark','foxfire','ember','sanmei','pojun'],'before v20: all six');
 assert.deepEqual(ids(loadoutSince),['basic','spark','foxfire','ember'],'not chosen: the first four');
 assert.deepEqual(loadoutChoices(fox,'ascend').map(c=>c.id),['basic','spark','foxfire','ember','sanmei','pojun'],'v25: 普通攻击 can be chosen or left out');
 await run(s,'B','petLoadout',{petId:fox.id,moves:['pojun','foxfire','sanmei']});
 assert.deepEqual(carriedMoves(fox,'ascend'),['basic','foxfire','sanmei','pojun'],'普通攻击 first, then in order');
 await assert.rejects(run(s,'B','petLoadout',{petId:fox.id,moves:['basic','spark','foxfire','ember','sanmei']}),/Too big|至多|<=4|4/);
 await assert.rejects(run(s,'B','petLoadout',{petId:fox.id,moves:['xuanbing']}),/还没学会/);
 await assert.rejects(run(s,'B','petLoadout',{petId:fox.id,moves:['spark','spark']}),/只能带一次/);
 await assert.rejects(run(s,'A','petLoadout',{petId:fox.id,moves:['spark']}),/./,'only its own keeper');
 // a fight never stands with nothing ready: 普通攻击 is always there
 for(let seed=1;seed<40;seed++){const m=petMaxHp('fire','ascend',20);fight({kind:'fire',stage:'ascend',level:20,hp:m,max:m,...fightLearning(fox,'ascend')},{kind:'qilin',stage:'ascend',level:20,hp:m,max:m},seed)}
 // a chosen one it no longer has is skipped and the next fills in
 assert.deepEqual(pickLoadout([{id:'a'},{id:'b'},{id:'c'},{id:'d'},{id:'e'}],['e','x']).map(m=>m.id),['a','b','c','e']);
 assert.deepEqual(pickLoadout([{id:'a'},{id:'b'},{id:'c'},{id:'d'},{id:'e'}],['e','x'],24).map(m=>m.id),['a','b','c','e'],'v24 the same');
 // grown: one 秘术, chosen here as well
 const kit=give(s,'B','fire','adult');kit.arts=['sanmei','pojun'];kit.artOn='sanmei';
 await assert.rejects(run(s,'B','petLoadout',{petId:kit.id,moves:['spark','sanmei','pojun']}),/成年最多带 1 个秘术/);
 await run(s,'B','petLoadout',{petId:kit.id,moves:['spark','pojun']});assert.equal(kit.artOn,'pojun');
 assert.deepEqual(carriedMoves(kit,'adult'),['basic','spark','foxfire','pojun'],'two chosen, the third filled in');
 await run(s,'B','petArtEquip',{petId:kit.id,art:'sanmei'});assert.deepEqual(kit.loadout,['spark','sanmei'],'换秘术 swaps it in the chosen ones too');
 const egg=give(s,'B','qing','baby');delete egg.hatchedAt;
 await assert.rejects(run(s,'B','petLoadout',{petId:egg.id,moves:['gust']}),/灵蛋/);
});

test('悟道丹: bought like the other pills (price checked, kept up to the limit, one charge per request), only bought',async()=>{
 const s=fixture(),before=petCoinBalance(s,'B'),requestId=uuid();
 await assert.rejects(run(s,'B','petWisdomBuy',{quantity:3,expectedPrice:wisdomPill.price+1,requestId:uuid()}),/价格已更新/);
 await run(s,'B','petWisdomBuy',{quantity:3,expectedPrice:wisdomPill.price,requestId});
 await run(s,'B','petWisdomBuy',{quantity:3,expectedPrice:wisdomPill.price,requestId});
 assert.equal(player(s,'B').pets!.potions!.wisdom,3,'a resent request buys nothing more');
 assert.equal(petCoinBalance(s,'B'),before-3*wisdomPill.price);
 await await run(s,'B','petWisdomBuy',{quantity:20,expectedPrice:wisdomPill.price,requestId:uuid()});await await run(s,'B','petWisdomBuy',{quantity:20,expectedPrice:wisdomPill.price,requestId:uuid()});
 await assert.rejects(run(s,'B','petWisdomBuy',{quantity:20,expectedPrice:wisdomPill.price,requestId:uuid()}),new RegExp(`最多存 ${wisdomHoldLimit} 颗`));
 // the owner sets the price like the other pills'
 await run(s,'A','petPotionPrice',{heal:20,revive:40,wisdom:25});
 await assert.rejects(run(s,'B','petWisdomBuy',{quantity:1,expectedPrice:wisdomPill.price,requestId:uuid()}),/价格已更新|最多存/);
 await assert.rejects(run(s,'B','petPotionPrice',{heal:20,revive:40,wisdom:1}),/只有宗主/);
});

test('修炼: its own moves to Lv.5 (1+2+3+4 悟道丹), 秘术 of its element or 破军 once grown (3, then 2+3+4+5), one carried when grown, both once ascended',async()=>{
 const s=fixture(),baby=give(s,'B','fire','baby'),fox=give(s,'B','fire','adult');
 player(s,'B').pets!.potions={wisdom:60};
 const held=()=>player(s,'B').pets!.potions!.wisdom;
 await assert.rejects(run(s,'B','petSkillUp',{petId:baby.id,skill:'foxfire',requestId:uuid()}),/还没有这个技能/,'a baby has two moves');
 await assert.rejects(run(s,'B','petArtLearn',{petId:baby.id,art:'sanmei',requestId:uuid()}),/成年以后/);
 for(let lv=1;lv<5;lv++){const r=uuid();await run(s,'B','petSkillUp',{petId:fox.id,skill:'foxfire',requestId:r});await run(s,'B','petSkillUp',{petId:fox.id,skill:'foxfire',requestId:r})}
 assert.equal(fox.skills!.foxfire,5);assert.equal(held(),60-10,'1+2+3+4, each request once');
 await assert.rejects(run(s,'B','petSkillUp',{petId:fox.id,skill:'foxfire',requestId:uuid()}),/满级/);
 await assert.rejects(run(s,'B','petSkillUp',{petId:fox.id,skill:'rebirth',requestId:uuid()}),/没有这个技能|涅槃/);
 assert.deepEqual(artsFor('fire'),['sanmei','pojun','scrollMountain','scrollAsh','scrollHold','scrollWave','scrollBell','stanceUnbind','stanceCorrode']);
 await assert.rejects(run(s,'B','petArtLearn',{petId:fox.id,art:'xuanbing',requestId:uuid()}),/自己五行/);
 await run(s,'B','petArtLearn',{petId:fox.id,art:'sanmei',requestId:uuid()});assert.equal(held(),47);assert.equal(fox.artOn,'sanmei');assert.equal(fox.skills!.sanmei,1);
 await assert.rejects(run(s,'B','petArtLearn',{petId:fox.id,art:'sanmei',requestId:uuid()}),/已经学会/);
 await run(s,'B','petArtLearn',{petId:fox.id,art:'pojun',requestId:uuid()});
 for(let lv=1;lv<5;lv++)await run(s,'B','petSkillUp',{petId:fox.id,skill:'pojun',requestId:uuid()});
 assert.equal(held(),47-3-14);assert.equal(fox.skills!.pojun,5);
 player(s,'B').pets!.potions!.wisdom=1;
 await assert.rejects(run(s,'B','petSkillUp',{petId:fox.id,skill:'sanmei',requestId:uuid()}),/不够：要 2 颗，储物戒里有 1 颗/);
 assert.deepEqual(equippedArts(fox,'adult'),['sanmei'],'grown: the one chosen');
 await run(s,'B','petArtEquip',{petId:fox.id,art:'pojun'});assert.deepEqual(equippedArts(fox,'adult'),['pojun']);
 assert.deepEqual(equippedArts(fox,'ascend'),['sanmei','pojun'],'ascended: both');
 await assert.rejects(run(s,'B','petArtEquip',{petId:fox.id,art:'shenlei'}),/还没学会/);
 // what goes into a fight: levels and the 秘术 carried, for the auto battle and the duel alike
 give(s,'A','water','adult');
 const log=petBattle(s,acct(s,'B'),{targetId:'A',petId:fox.id,requestId:uuid()},t0,()=>0.4);
 assert.equal(log.v,battleRulesVersion);assert.equal(log.attacker.skills!.foxfire,5);assert.deepEqual(log.attacker.arts,['pojun']);
 assert.deepEqual(fight(log.attacker,log.defender,log.seed,log.v).winner,log.winner,'the replay fights the same');
 const roster=duelRoster(s,player(s,'B'),t0+day).find(f=>f.petId===fox.id)!;assert.deepEqual(roster.arts,['pojun']);assert.equal(roster.skills!.pojun,5);
});

test('技能等级在战斗里：伤害、冷却和秘术；v6 及以前的战报完全不受影响',()=>{
 const max=petMaxHp('fire','adult',30),base={kind:'fire' as const,stage:'adult' as const,level:30,hp:max,max};
 const top={...base,skills:{basic:5,spark:5,foxfire:5,pojun:5,sanmei:5},arts:['sanmei' as const]};
 assert.deepEqual(movesOf(top,6).map(m=>m.id),['basic','spark','foxfire'],'v6: no 秘术, no levels');
 const v7=movesOf(top,7);assert.deepEqual(v7.map(m=>m.id),['basic','spark','foxfire','sanmei']);
 assert.equal(v7.find(m=>m.id==='foxfire')!.cd,2,'Lv.5 cools down one move faster');assert.equal(v7.find(m=>m.id==='sanmei')!.effect,artEffect('sanmei',5,7));
 assert.deepEqual(movesOf({...top,arts:['sanmei','pojun']},7).filter(m=>m.id==='pojun'||m.id==='sanmei').map(m=>m.id),['sanmei'],'grown: one 秘术 at most');
 assert.deepEqual(movesOf({...top,arts:['xuanbing']},7).map(m=>m.id),['basic','spark','foxfire'],'a 秘术 of another element does nothing');
 for(let seed=1;seed<=50;seed++)assert.deepEqual(fight(top,base,seed,6),fight(base,base,seed,6),'old rules ignore what was learnt');
 let used=0,wins=0;for(let seed=1;seed<=300;seed++){const r=fight(top,base,seed,7);if(r.steps.some(x=>x.move==='sanmei'))used++;if(r.winner===0)wins++}
 assert.ok(used>200,'the 秘术 gets used');assert.ok(wins>200,`fully trained wins most (${wins}/300)`);
 assert.equal(skillDamageFactor(5,21),1.12);assert.equal(Math.round(skillDamageFactor(5,22,'fire')*100)/100,1.22,'v22: by kind');assert.equal(wisdomCost.up(1)+wisdomCost.up(2)+wisdomCost.up(3)+wisdomCost.up(4),10);
 // the duel offers the 秘术 too
 const st=startDuel([{playerId:'A',pets:[{...top,petId:'a',name:''}]},{playerId:'B',pets:[{...base,petId:'b',name:''}]}],7);
 const who=st.turn;if(who===1)applyDuelMove(st,1,{type:'skill',skill:'basic'});
 assert.ok(readySkills(st,0).some(m=>m.id==='sanmei'));applyDuelMove(st,0,{type:'skill',skill:'sanmei'});
 assert.equal(st.steps.at(-1)!.move,'sanmei');assert.equal(st.sides[0].pets[0].cd.sanmei,3,'cools down');
});

test('秘术高一档（第 24 版）：Lv.1 就不比自己最强的招弱，修满更强；按种类系数 0.8～1.25，赤霞灵凰削到 0.6；旧战报照原数值',()=>{
 assert.equal(artTierSince,24);
 // 取当时可用的招式，不能把 v45 才出现的万象天诛计入 v24。
 const best=Math.max(...(Object.keys(petSkills) as PetKind[]).flatMap(kind=>skillsAt(kind,'ascend',24).map(s=>damaging[s.id]??0)));
 assert.equal(best,1.9);
 for(const kind of ['fire','duck','tiger','qilin'] as const){
  const f=(lv:number)=>artPower('pojun',lv,24,kind).mult!;
  assert.ok(f(1)>=best-0.1,`${kind} 破军 Lv.1 ×${f(1)} against the best own move ×${best}`);assert.ok(f(5)>f(1)+0.4);
 }
 assert.deepEqual(artPower('pojun',1,24,'phoenix'),{mult:1.38,crit:0.25},'赤霞灵凰 weakened (宗主: it rises again)');assert.deepEqual(artPower('pojun',5,24,'duck'),{mult:3.63,crit:0.45});
 assert.equal(artPower('pojun',3,24,'tiger').mult,2.6,'a kind not listed: ×1');
 // before v24 nothing changes, whatever the kind
 assert.deepEqual(artPower('pojun',1,23,'duck'),{mult:1,crit:0.18});assert.deepEqual(artPower('sanmei',5,23,'fire'),{mult:1.8});
 assert.equal(artEffect('pojun',1,24,'phoenix'),'伤害 ×1.38，会心几率 25%');
 const max=petMaxHp('phoenix','ascend',20),base={kind:'phoenix' as const,stage:'ascend' as const,level:20,hp:max,max};
 const art={...base,skills:{pojun:1},arts:['pojun' as const],moves:['pojun'] as const};
 for(let seed=1;seed<=40;seed++)assert.deepEqual(fight({...art,moves:[...art.moves]},base,seed,23).winner,fight({...art,moves:[...art.moves]},base,seed,23).winner);
 let wins=0;for(let seed=1;seed<=300;seed++)if(fight({...art,moves:[...art.moves]},base,seed,24).winner===0)wins++;
 let old=0;for(let seed=1;seed<=300;seed++)if(fight({...art,moves:[...art.moves]},base,seed,23).winner===0)old++;
 assert.ok(wins>old+20,`a Lv.1 秘术 now helps (${wins} against ${old} of 300)`);
});

test('普攻也能换掉 (v25): four chosen without 普通攻击; with all four cooling down it still hits with its 普通攻击',async()=>{
 const s=fixture(),fox=give(s,'B','fire','ascend');fox.arts=['sanmei','pojun'];fox.skills={sanmei:1,pojun:1};
 await run(s,'B','petLoadout',{petId:fox.id,moves:['pojun','foxfire','sanmei','ember']});
 assert.deepEqual(carriedMoves(fox,'ascend'),['foxfire','ember','sanmei','pojun'],'no 普通攻击');
 const f={kind:'fire' as const,stage:'ascend' as const,...fightLearning(fox,'ascend')};
 assert.deepEqual(movesOf(f,freeLoadoutSince-1).map(m=>m.id),['basic','foxfire','ember','sanmei'],'v24: 普通攻击 always, the first three chosen in order');
 const allCooling=Object.fromEntries(movesOf(f).map(m=>[m.id,2]));
 assert.deepEqual(usableMoves(f,allCooling,freeLoadoutSince).map(m=>m.id),['basic'],'all cooling: 普通攻击 by instinct');
 assert.deepEqual(usableMoves(f,{},freeLoadoutSince).map(m=>m.id),['foxfire','ember','sanmei','pojun']);
 for(let seed=1;seed<40;seed++){const m=petMaxHp('fire','ascend',20);const r=fight({...f,level:20,hp:m,max:m},{kind:'qilin',stage:'ascend',level:20,hp:m,max:m},seed);assert.ok(r.steps.length>0)}
 // three chosen, as before v25: 普通攻击 fills the fourth place, the same as it was
 await run(s,'B','petLoadout',{petId:fox.id,moves:['pojun','foxfire','sanmei']});
 assert.deepEqual(carriedMoves(fox,'ascend'),['basic','foxfire','sanmei','pojun']);
});
