import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type State} from '../lib/domain/types';
import {battleRulesVersion,fight,petMaxHp,type FightStage} from '../lib/domain/pet-battle-rules';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {teamFight} from '../lib/domain/pet-team-battle';
import {manualFight} from '../lib/domain/pet-manual-battle';
import {practiceFighter,practicePet} from '../lib/client/pet-practice';
import {fieldAt,fieldIds,fieldLean,fieldSince,fieldStrike,fieldTick,fieldTune,fields,pickField,type FieldId} from '../lib/domain/pet-fields';
import {fieldView,petFields} from '../lib/domain/pet-field-settings';
import type {PetKind} from '../lib/domain/pets';

const now=Date.parse('2026-12-15T08:00:00Z');
const make=(kind:PetKind,stage:FightStage='ascend',level=20)=>{const max=petMaxHp(kind,stage,level);return {kind,stage,level,hp:max,max}};
const team=(kinds:PetKind[])=>kinds.map((k,i)=>practiceFighter(practicePet(k,'ascend',20,'calm',false),'t-'+i));

test('斗法场地从第 72 版起才有，旧版本和不认识的场地都是平地',()=>{
 assert.equal(fieldSince,72);
 assert.ok(battleRulesVersion>=fieldSince);
 assert.equal(fieldAt('lava',fieldSince-1),'plain');
 assert.equal(fieldAt('lava',fieldSince),'lava');
 assert.equal(fieldAt('nope' as FieldId,fieldSince),'plain');
 assert.equal(fieldAt(undefined,fieldSince),'plain');
});

test('抽场地：同一个种子结果一样；关掉是平地；固定到期前是那一块，到期后恢复随机',()=>{
 for(let seed=0;seed<200;seed++)assert.equal(pickField(seed,now),pickField(seed,now));
 assert.equal(pickField(123,now,{off:true}),'plain');
 assert.equal(pickField(123,now,{fixed:{field:'moonlit',until:now+1000}}),'moonlit');
 const after=new Set(Array.from({length:200},(_,i)=>pickField(i*7919,now,{fixed:{field:'moonlit',until:now-1}})));
 assert.ok(after.size>5,'到期后恢复随机');
 const only=new Set(Array.from({length:300},(_,i)=>pickField(i,now,{weights:Object.fromEntries(fieldIds.map(id=>[id,id==='mist'?5:0]))})));
 assert.deepEqual([...only],['mist']);
 assert.equal(pickField(1,now,{weights:Object.fromEntries(fieldIds.map(id=>[id,0]))}),'plain');
});

test('抽场地的几率和默认权重相符，相邻种子也抽得开',()=>{
 const n=21600,count:Record<string,number>={},total=fieldIds.reduce((x,id)=>x+fields[id].weight,0);
 for(let seed=0;seed<n;seed++){const f=pickField(seed,now);count[f]=(count[f]??0)+1}
 for(const id of fieldIds){
  const want=fields[id].weight/total,got=(count[id]??0)/n;
  assert.ok(Math.abs(got-want)<0.012,`${fields[id].name} ${got.toFixed(3)} vs ${want.toFixed(3)}`);
 }
});

test('平地第 72 版和第 71 版逐场一样；第 71 版带场地也按平地打',()=>{
 const kinds:PetKind[]=['fire','water','pikachu','turtle','tiger','fairy','panda','kun'];
 for(const a of kinds)for(const b of kinds){if(a===b)continue;
  for(const seed of [1,77,4242]){
   const old=fight(make(a),make(b),seed,fieldSince-1);
   assert.deepEqual(fight(make(a),make(b),seed,fieldSince,{field:'plain'}),old);
   assert.deepEqual(fight(make(a),make(b),seed,fieldSince-1,{field:'lava'}),old);
  }
 }
});

test('熔岩炎狱：非火系灵宠回合结束被灼伤，火系不会；场地步骤带着场地名',()=>{
 const r=fight(make('water'),make('fire'),99,fieldSince,{field:'lava'});
 const burns=r.steps.filter(s=>s.field==='lava');
 assert.ok(burns.length>0);
 for(const s of burns){assert.equal(s.name,'熔岩灼身');assert.equal(s.by,1,'灼伤的是水系（0 号），所以记成 1 号造成');assert.ok(s.round<=fieldTune.tickRounds)}
 const again=fight(make('water'),make('fire'),99,fieldSince,{field:'lava'});
 assert.deepEqual(again,r,'同一种子、同一场地回放完全一样');
});

test('环境效果：前 10 回合才有，天雷最多 4 次，天劫第 10 回合起越来越狠',()=>{
 assert.ok(fieldTick('lava',['水'],3,100,false)?.damage===1);
 assert.equal(fieldTick('lava',['火'],3,100,false),undefined);
 assert.equal(fieldTick('lava',['水'],fieldTune.tickRounds+1,100,false),undefined);
 assert.equal(fieldTick('tide',['水'],2,200,false)?.heal,2);
 assert.equal(fieldTick('thunder',['火'],3,100,false)?.damage,3);
 assert.equal(fieldTick('thunder',['雷'],3,100,false),undefined);
 assert.equal(fieldTick('thunder',['火'],4,100,false),undefined);
 assert.equal(fieldTick('thunder',['火'],fieldTune.thunderEvery*(fieldTune.thunderStrikes+1),100,false),undefined);
 assert.equal(fieldTick('moonlit',['火'],2,100,true)?.heal,2);
 assert.equal(fieldTick('moonlit',['火'],2,100,false),undefined);
 assert.equal(fieldTick('tribulation',['火'],9,100,false),undefined);
 assert.equal(fieldTick('tribulation',['火'],10,100,false)?.damage,2);
 assert.equal(fieldTick('tribulation',['火'],11,100,false)?.damage,4);
 assert.equal(fieldTick('plain',['火'],3,100,false),undefined);
});

test('五行场地只看招式属性；得利和吃亏只看灵宠自己的属性',()=>{
 assert.equal(fieldStrike('lava',['火'],['水']),fieldTune.boost);
 assert.equal(fieldStrike('lava',['水'],['火']),fieldTune.nerf);
 assert.equal(fieldStrike('lava',[],['火']),1);
 assert.equal(fieldStrike('battlefield',[],['火']),fieldTune.battleDamage);
 assert.equal(fieldStrike('earth',[],['土']),fieldTune.earthWard);
 assert.equal(fieldLean('lava',['火']),'good');
 assert.equal(fieldLean('lava',['水']),'bad');
 assert.equal(fieldLean('lava',['雷']),undefined);
 assert.equal(fieldLean('plain',['火']),undefined);
});

test('约战：开局记下场地并照场地打；首领战和平地不记',()=>{
 const sides=(a:PetKind[],b:PetKind[])=>[{playerId:'a',pets:team(a)},{playerId:'b',pets:team(b)}] as Parameters<typeof startDuel>[0];
 assert.equal(startDuel(sides(['water'],['fire']),5,battleRulesVersion,{field:'thunder'}).field,'thunder');
 assert.equal(startDuel(sides(['water'],['fire']),5,battleRulesVersion,{field:'plain'}).field,undefined);
 assert.equal(startDuel(sides(['water'],['fire']),5,battleRulesVersion,{raid:true,field:'thunder'}).field,undefined);
 assert.equal(startDuel(sides(['water'],['fire']),5,fieldSince-1,{field:'thunder'}).field,undefined);
 // 打到天雷：雷池每 3 回合劈一次非雷系
 const st=startDuel(sides(['water'],['fire']),5,battleRulesVersion,{field:'thunder'});
 for(let i=0;i<20&&!st.end;i++)applyDuelMove(st,st.replace??st.turn,{type:'skill',skill:'basic'});
 assert.ok(st.steps.some(s=>s.field==='thunder'&&s.kind==='burn'&&s.name==='九霄天雷'));
});

test('团体斗法和自己出招带着场地回放，结果和当时一样',()=>{
 const a=team(['water','pikachu']),b=team(['fire','turtle']);
 const first=teamFight(a,b,31,battleRulesVersion,'tide'),again=teamFight(a,b,31,battleRulesVersion,'tide');
 assert.deepEqual(again,first);
 assert.equal(first.field,'tide');
 assert.equal(teamFight(a,b,31,battleRulesVersion).field,undefined);
 const m1=manualFight(a,b,31,battleRulesVersion,[{type:'auto'}],true,undefined,'leyline'),m2=manualFight(a,b,31,battleRulesVersion,[{type:'auto'}],true,undefined,'leyline');
 assert.deepEqual(m2,m1);
 assert.equal(m1.field,'leyline');
});

function club(){
 const s:State=emptyState();
 for(const id of ['A','B','C'])s.accounts.push({id,email:'',role:id==='C'?'member':'admin',playerId:id});
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;

test('斗法场地设置：只有宗主能改，副宗主和球友都不行；每次都记入事务记录',()=>{
 const s=club();
 assert.throws(()=>petFields(s,acct(s,'B'),{enabled:false},now),/只有宗主/);
 assert.throws(()=>petFields(s,acct(s,'C'),{enabled:false},now),/只有宗主/);
 petFields(s,acct(s,'A'),{enabled:false},now);
 assert.equal(s.settings.petFields?.off,true);
 assert.equal(pickField(9,now,s.settings.petFields),'plain');
 assert.equal(s.audits.at(-1)?.action,'petFields');
 petFields(s,acct(s,'A'),{enabled:true,fixed:{field:'chaos',hours:2}},now);
 assert.equal(fieldView(s,now).fixed?.field,'chaos');
 assert.equal(pickField(9,now+hourMs,s.settings.petFields),'chaos');
 assert.equal(fieldView(s,now+3*hourMs).fixed,null,'两小时后不再固定');
 petFields(s,acct(s,'A'),{enabled:true,weights:{lava:30,plain:0}},now);
 assert.deepEqual(s.settings.petFields,{weights:{lava:30,plain:0}});
 assert.equal(fieldView(s,now).weights.lava,30);
 assert.equal(fieldView(s,now).weights.tide,fields.tide.weight);
 assert.throws(()=>petFields(s,acct(s,'A'),{enabled:true,weights:Object.fromEntries(fieldIds.map(id=>[id,0]))},now),/至少要有一块/);
 assert.throws(()=>petFields(s,acct(s,'A'),{enabled:true,fixed:{field:'nope',hours:2}},now));
 assert.throws(()=>petFields(s,acct(s,'A'),{enabled:true,fixed:{field:'lava',hours:100}},now));
 petFields(s,acct(s,'A'),{enabled:true},now);
 assert.equal(s.settings.petFields,undefined,'恢复默认就不留设置');
 assert.equal(s.audits.filter(x=>x.action==='petFields').length,4);
});
const hourMs=3600_000;
