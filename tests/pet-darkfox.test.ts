import assert from 'node:assert/strict';
import {stanceSince} from '../lib/domain/pet-stances';
import test from 'node:test';
import {arenaSrc} from '../app/pet-arena';
import {practiceFighter,practiceOptions,practicePet,selectionIssue} from '../lib/client/pet-practice';
import {battleRulesVersion as v,artsFor,fight,mirrorReturn,moveElement,roundsAt,side,skillsAt,type FightStage,type SkillId} from '../lib/domain/pet-battle-rules';
import {isPetKind,isShanhaiKind,manualGiftKind,shanhaiBeasts,petCatalog,petDrawPool,petEggOdds,petGiftKinds,petInfo,petKinds,petKunlunEggOdds,petPokeEggOdds,petRareKinds,petShanhaiEggOdds,type PetKind} from '../lib/domain/pet-catalog';
import {darkFoxSince,darkFoxGiftSince,darkHint,interceptMirror,mirrorStatus} from '../lib/domain/pet-darkfox';
import {applyDuelMove,duelBattleElement,duelMovesAt,readySkills,startDuel,type DuelFighter,type DuelState} from '../lib/domain/pet-duel-rules';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {scrollTrial} from '../lib/domain/pet-practice-books';
import {bossFighter,raidFight} from '../lib/domain/pet-raid-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {giftablePets,petGift,petGiftInput} from '../lib/domain/pets';
import {emptyState} from '../lib/domain/types';

const kind='darkfox';
const pet=(id:PetKind=kind,stage:FightStage='ascend')=>practiceFighter(practicePet(id,stage,25,'calm',false),id);
const long=(id:PetKind=kind)=>({...pet(id),max:2000,hp:2000});
const match=(a:DuelFighter[]=[long()],b:DuelFighter[]=[long('dragon')],seed=31)=>
 startDuel([{playerId:'甲',pets:a},{playerId:'乙',pets:b}],seed,v);
const playMove=(st:DuelState,i:0|1,skill:SkillId)=>applyDuelMove(st,i,{type:'skill',skill});

test('玄曜九尾仅宗主可赠予，可自赠及重复送蛋，不进入任何概率池',()=>{
 assert.equal(petCatalog.filter(p=>p.id===kind).length,1);
 assert.deepEqual(petInfo(kind),{id:kind,label:'玄曜九尾',name:'玄曜',element:'火',pool:'gift'});
 assert.ok(isPetKind(kind)&&petKinds.includes(kind));
 assert.ok(!isShanhaiKind(kind));
 assert.deepEqual(shanhaiBeasts.map(s=>s.id),['qinglong','zhuque','zhulong','qiongqi','taowu','taotie','xiezhi','pixiu']);
 assert.ok(manualGiftKind(kind)&&giftablePets().includes(kind)&&petGiftKinds.includes(kind));
 assert.ok(!petDrawPool.includes(kind)&&!petRareKinds.includes(kind));
 for(const pool of [petEggOdds,petPokeEggOdds,petShanhaiEggOdds,petKunlunEggOdds])assert.ok(!pool.some(p=>p.kind===kind));
 const s=emptyState();
 for(const id of ['甲','乙']){
  s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});
  s.accounts.push({id,email:'',role:id==='甲'?'admin':'member',playerId:id});
 }
 s.settings.ownerAccountId='甲';
 const before=structuredClone(s);
 for(const playerId of ['甲','乙']){
  assert.ok(petGiftInput.safeParse({playerId,kind}).success);
  assert.throws(()=>petGift(s,s.accounts[1],{playerId,kind},1),/只有宗主/);
 }
 assert.deepEqual(s,before);
 for(const playerId of ['甲','乙']){
  const first=petGift(s,s.accounts[0],{playerId,kind},1),second=petGift(s,s.accounts[0],{playerId,kind},2);
  assert.notEqual(first.id,second.id);
  assert.deepEqual([first.kind,first.source,first.giftedBy,first.hatchedAt],[kind,'gift','甲',undefined]);
 }
 for(const prior of ['feiyue','feifei','chaoling'] as const){
  assert.ok(isPetKind(prior)&&manualGiftKind(prior));
  assert.equal(petGift(s,s.accounts[0],{playerId:'乙',kind:prior},1).kind,prior);
 }
});

test('图鉴三阶只解锁 2/3/4 招；火系本命、无属性普攻、正式秘术和试用温和克制',()=>{
 const names=['夜爪','逐月','烬星','九尾折影'];
 for(const [stage,length] of [['baby',2],['adult',3],['ascend',4]] as const){
  const copy=practicePet(kind,stage,1);
  assert.equal(selectionIssue(copy),'');
  assert.deepEqual(skillsAt(kind,stage).map(s=>s.name),names.slice(0,length));
  const options=practiceOptions(copy);
  assert.deepEqual(options.slice(0,length).map(s=>s.name),names.slice(0,length));
  assert.equal(options.length,length+(stage==='baby'?0:artsFor(kind).length));
 }
 assert.deepEqual(artsFor(kind),['sanmei','pojun','scrollMountain','scrollAsh','scrollHold','scrollWave','scrollBell','stanceUnbind','stanceCorrode']);
 const fox=pet(),me=side(fox,v),kun=side(pet('kun'),v),water=side(pet('water'),v);
 assert.match(arenaSrc(fox,pet('kun'),v),/a=darkfox&as=ascend.*ea=f&eb=a/);
 assert.equal(darkFoxGiftSince,60);assert.ok(v>=darkFoxGiftSince);
 const teams:[{playerId:string;pets:DuelFighter[]},{playerId:string;pets:DuelFighter[]}]=[
  {playerId:'甲',pets:[{...fox,petId:'practice-0-0',name:'演武试用'}]},{playerId:'乙',pets:[pet('kun'),pet('water')]}];
 const trial=startDuel(teams,31,v,{scrolls:scrollTrial}),formal=startDuel(teams,31,v);
 const preview=trial.sides[0].pets[0],actual=formal.sides[0].pets[0];
 assert.equal(moveElement(fox,'darkClaw',v),undefined);
 assert.equal(duelBattleElement(me,kun,v,{id:'darkClaw'}),1);
 for(const id of ['moonPursuit','cinderStar','ninefoldMirror'] as const){
  assert.equal(moveElement(fox,id,v),'火');assert.equal(duelBattleElement(me,kun,v,{id}),1.3);
  assert.equal(duelBattleElement(actual,water,v,{id}),.77);
  assert.equal(duelBattleElement(preview,kun,v,{id}),1.1);
  assert.equal(duelBattleElement(preview,water,v,{id}),.91);
  assert.equal(duelBattleElement(me,kun,darkFoxSince,{id}),1.1);
  assert.equal(duelBattleElement(me,water,darkFoxSince,{id}),.91);
  assert.equal(duelBattleElement(JSON.parse(JSON.stringify(preview)),kun,v,{id}),1.3);
 }
 assert.equal(duelBattleElement(side(pet('phoenix'),v),kun,v,{id:'plume'}),1.3);
 assert.equal(match([fox],[pet('feiyue')]).turn,1,'快的绯月先动，不抢先手');
 assert.equal(match([fox],[pet('turtle')]).turn,0);
 assert.equal(side(fox,darkFoxSince-1).mirror,undefined);
 assert.equal(side(fox,v,{raid:true}).mirror,undefined);
 assert.equal(side({...fox,sheet:{ninefoldMirror:{replace:true,power:1}}},v).mirror,undefined);
 for(const stage of ['baby','adult'] as const)assert.equal(side(pet(kind,stage),v).mirror,undefined);
});

test('实战：先读对手实际打中的招，首段减半，仅折返一次，战报中的血量和出手顺序一致',()=>{
 const st=match(),me=st.sides[0].pets[0],foe=st.sides[1].pets[0];
 assert.match(darkHint(me,foe,'ninefoldMirror'),/尚无来招/);
 playMove(st,0,'darkClaw');playMove(st,1,'claw');
 assert.equal(me.mirror?.last?.id,'claw');
 const cast=playMove(st,0,'ninefoldMirror');
 assert.match(cast[0].note!,/映下「龙爪」/);assert.match(mirrorStatus(me),/龙爪.*2/);
 assert.match(darkHint(foe,me,'claw'),/已映下/);
 const copy=structuredClone(st);
 delete copy.sides[0].pets[0].mirror;
 const before=foe.hp,hp=me.hp,plain=playMove(copy,1,'claw')[0].hits![0].damage;
 const sequence=playMove(st,1,'claw');
 assert.equal(sequence.length,2);assert.equal(sequence[0].hits![0].damage,Math.ceil(plain/2));
 assert.match(sequence[0].note!,/挡下/);assert.equal(sequence[1].kind,'passive');
 assert.equal(sequence[1].by,0);assert.equal(sequence[1].name,'九尾折影·折返');
 assert.equal(sequence[1].hits![0].damage,Math.floor(plain/2));
 assert.equal(me.hp,hp-Math.ceil(plain/2));assert.equal(foe.hp,before-Math.floor(plain/2));
 assert.deepEqual(sequence[1].hp,[[me.hp],[foe.hp]]);assert.equal(st.turn,0);
 assert.equal(st.sides[0].moves,2);assert.equal(mirrorStatus(me),'');
 playMove(st,0,'darkClaw');assert.equal(playMove(st,1,'claw').length,1);
});

test('对方两手内可改招骗过镜影，跳过也计时，烬星碎影会用掉折返机会',()=>{
 const prep=()=>{
  const st=match();playMove(st,0,'darkClaw');playMove(st,1,'claw');playMove(st,0,'ninefoldMirror');return st;
 };
 const wait=prep(),me=wait.sides[0].pets[0];
 playMove(wait,1,'scale');assert.equal(me.mirror?.last?.id,'claw');assert.equal(me.mirror?.mark?.turns,1);
 playMove(wait,0,'darkClaw');assert.equal(playMove(wait,1,'claw').at(-1)?.kind,'passive');
 const skip=prep();
 skip.sides[1].pets[0].stunned=true;assert.equal(playMove(skip,1,'claw')[0].kind,'skip');
 playMove(skip,0,'darkClaw');playMove(skip,1,'scale');assert.equal(skip.sides[0].pets[0].mirror?.mark,undefined);
 const burn=prep();playMove(burn,1,'scale');
 const normal=structuredClone(burn);delete normal.sides[0].pets[0].mirror;
 const base=playMove(normal,0,'cinderStar')[0],empowered=playMove(burn,0,'cinderStar')[0];
 assert.match(empowered.note!,/碎影/);assert.ok(base.hits![0].damage>0);
 assert.ok(Math.abs(empowered.hits![0].damage-base.hits![0].damage*1.3)<=1);
 assert.equal(playMove(burn,1,'claw').length,1);
 const first=match();assert.match(playMove(first,0,'ninefoldMirror')[0].note!,/尚无/);
 assert.equal(first.sides[0].pets[0].mirror?.mark,undefined);
});

test('只减第一次有效命中；破障、护体不叠加，折返不穿透明、不超上限、不递归',()=>{
 const fox=side(long(),v),other=side({...long(),max:100,hp:100},v);
 const mark={id:'storm' as const,name:'雷霆虎魄',turns:2};
 fox.mirror={mark:{...mark}};other.mirror={mark:{...mark}};
 const strike=(breakWard=false)=>interceptMirror(fox,101,{move:'storm',breakWard});
 assert.equal(strike(true),101);fox.guard=1;assert.equal(strike(),101);fox.guard=0;
 assert.equal(strike(),51);assert.equal(strike(),101);assert.equal(strike(),101);
 assert.equal(mirrorReturn(fox,other,v)?.hits[0].damage,8);assert.equal(other.hp,92);
 assert.equal(mirrorReturn(other,fox,v),undefined);
 other.clear=1;fox.mirror.saved=80;assert.equal(mirrorReturn(fox,other,v)?.hits[0].damage,0);
 assert.equal(other.hp,92);fox.hp=0;fox.mirror.saved=80;assert.equal(mirrorReturn(fox,other,v),undefined);
});

test('换宠清影，折返致倒能正常换下只，未携带折影不能触发',()=>{
 const st=match([long(),long('tiger')],[long('dragon'),long('qing')]);
 playMove(st,0,'darkClaw');playMove(st,1,'claw');playMove(st,0,'ninefoldMirror');
 const copy=structuredClone(st);
 applyDuelMove(st,1,{type:'switch',to:1});assert.deepEqual(st.sides[0].pets[0].mirror,{});
 copy.sides[1].pets[0].hp=1;const echo=playMove(copy,1,'claw').at(-1);
 assert.ok(echo?.down&&echo.kind==='passive');assert.equal(copy.replace,1);
 applyDuelMove(copy,1,{type:'switch',to:1});assert.equal(copy.turn,0);
 assert.deepEqual(copy.sides[0].pets[0].mirror,{});
 const f=practicePet(kind,'ascend',25);f.moves=['darkClaw','moonPursuit','sanmei','pojun'];
 assert.equal(side(practiceFighter(f,'foo'),v).mirror,undefined);
});

test('领悟两本秘术、演武试招、手动与托管、团体、首领可回放；双方高气血时按回合上限结算',()=>{
 const f=practicePet(kind,'ascend',25);
 f.moves=['cinderStar','ninefoldMirror','sanmei','pojun'];assert.equal(selectionIssue(f),'');
 f.moves[2]='xuanbing';assert.notEqual(selectionIssue(f),'');
 f.moves=['cinderStar','ninefoldMirror','scrollWave','scrollHold'];assert.equal(selectionIssue(f),'');
 const dual=practiceFighter(f,'dark'),fox=pet(),other=pet('dragon');
 const round=()=>manualFight([dual],[other],31,v,[{type:'skill',skill:'scrollWave'}],true,scrollTrial);
 assert.ok(round().end);assert.deepEqual(round(),round());
 const historical=manualFight([dual],[other],31,darkFoxSince,[{type:'skill',skill:'scrollWave'}],true,scrollTrial);
 // 第 67 版起三势会改变同一局的走向；旧版演武只和三势之前的正式规则逐步一致。
 const beforeStances=manualFight([dual],[other],31,stanceSince-1,[{type:'skill',skill:'scrollWave'}],true,scrollTrial);
 assert.equal(historical.bv,darkFoxSince);assert.deepEqual(historical.steps,beforeStances.steps);
 assert.throws(()=>manualFight([dual],[other],31,darkFoxSince,[{type:'skill',skill:'scrollWave'}],true));
 assert.ok(manualFight([dual],[other],31,v,[{type:'skill',skill:'scrollWave'}],true).end);
 assert.ok(readySkills(match([dual],[other]),0).some(m=>m.id==='scrollWave'));
 for(const seed of [1,13,31,42]){
  const a=fight(fox,other,seed);assert.deepEqual(a,fight(fox,other,seed));assert.ok(a.rounds<=roundsAt(v));
  const play=()=>manualFight([fox],[other],seed,v,[{type:'skill',skill:'darkClaw'}],true);
  assert.ok(play().end);assert.deepEqual(play(),play());
  const team=()=>teamFight([fox,other,pet('phoenix')],[other,fox,pet('tiger')],seed);
  assert.ok(team().end);assert.deepEqual(team(),team());
 }
 const boss=bossFighter({kind:'baize',name:'首领',level:25,hp:1e4,max:1e4,boost:1,guard:1});
 const raid=()=>raidFight([fox],{...boss,aoe:2},31);
 assert.deepEqual(raid(),raid());assert.ok(!raid().steps.some(s=>s.name==='九尾折影·折返'));
 const safe={...long(),hp:1e7,max:1e7},limit=manualFight([safe],[{...safe,petId:'next'}],42,v,[],true);
 assert.equal(limit.end?.reason,'limit');assert.ok(limit.sides.every(s=>s.moves===duelMovesAt(v)));
});
