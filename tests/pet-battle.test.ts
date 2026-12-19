import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyState,type Match,type State} from '../lib/domain/types';
import {apply} from '../lib/domain/commands';
import {petCoinBalance,treasureGrant} from '../lib/domain/treasure-shop';
import {affinityFor,petAffinityOf,petLevelOf,petStage,type PetKind,type PetRecord} from '../lib/domain/pets';
import {battleMarks,markOf} from '../lib/domain/pet-buffs';
import {battleRulesVersion,side,skillEffectId,movesOf,skillDamageFactor,skillHealFactor,moveHealShare,skillLevelNote,levelShare,defenseScale,fineOf,levelGap,rewardShare,guardRecovering,guardRecoveryLine,power,winnerHalfHp,winnerHpAt,winnerHealSince,winnerMaxSince,roundsAt,elementOf,elementsOf,elementSteps,elementFactor,artsFor,heals,supportEffects,carrySkillLevels,rebirthShare,petDefense,battleRestMs,edgeOf,petStats,winShare,fight,hpNow,petMaxHp,petSkills,seededRandom,skillsAt,woundHealAt,woundHealMs,woundShareSince,powerOf,type FightStage} from '../lib/domain/pet-battle-rules';
import {winnerHp,isWounded,recovering,recordPetFight,limitsOf,hpRate,sortieState,petBattle,petBattleReset,petBattleLimits,petBattleRewards,rewardsOf,petBattleView,petHp,petPotion,petPotionBuy,petPotionPrice,petReviveAll,petRevivePlayer} from '../lib/domain/pet-battle';
import {giftPackNotices} from '../lib/domain/gift-packs';
import {applyDuelMove,startDuel} from '../lib/domain/pet-duel-rules';
import {realmLedger} from '../lib/domain/realm-rating';

const t0=Date.parse('2026-10-05T08:00:00Z'),hour=3600000,day=24*hour;
function fixture(){
 const s=emptyState();
 for(const id of ['A','B','C','D']){s.players.push({id,name:id,ownerId:id,initialRating:1000,rating:1000,ratedGames:0,enabled:true,ratingReason:''});s.accounts.push({id,email:'',role:id==='A'?'admin':'member',playerId:id})}
 s.settings.ownerAccountId='A';
 return s;
}
const acct=(s:State,id:string)=>s.accounts.find(a=>a.id===id)!;
const player=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
/** A hatched pet, carried from the start. */
function give(s:State,id:string,kind:PetKind,stage:'baby'|'adult'|'ascend'='baby',extra:Partial<PetRecord>={}){
 const pet:PetRecord={id:id+'-'+kind,kind,at:t0-30*day,source:'draw',affinity:0,hatchedAt:t0-20*day,...(stage!=='baby'?{grownAt:t0-10*day}:{}),...(stage==='ascend'?{ascendedAt:t0-5*day}:{}),...extra};
 const p=player(s,id);p.pets=p.pets??{items:[]};p.pets.items.push(pet);p.pets.carry=[...(p.pets.carry??[]),{petId:pet.id,at:t0-20*day}];
 return pet;
}
const uuid=()=>crypto.randomUUID();
/** One finished match in its own activity for these players, at `at`. */
function play(s:State,at:number,a:string[],b:string[]){
 const id='m'+s.matches.length,eventId='event-'+id;
 s.events.push({id:eventId,start:at,end:at+2*hour,status:'ended'} as State['events'][number]);
 s.matches.push({id,eventId,roundId:'round-'+id,courtId:'court',a,b,status:'complete',start:at,end:at+20*60000,scoreA:21,scoreB:10,games:[{a:21,b:10}],monthly:true,elo:true,locked:false,enteredBy:'A'} as Match);
 return eventId;
}

test('a fight is the same every time from the same seed, and ends with a winner within 12 rounds',()=>{
 const a={kind:'fire' as const,stage:'adult' as const,level:3,hp:100,max:petMaxHp('fire','adult',3)},b={kind:'qilin' as const,stage:'adult' as const,level:3,hp:80,max:petMaxHp('qilin','adult',3)};
 const one=fight(a,b,12345),two=fight(a,b,12345);
 assert.deepEqual(one,two);
 assert.ok(one.rounds>=1&&one.rounds<=12);
 assert.ok(one.hp.every(n=>n>=0));
 assert.ok(one.steps.length>0);
 if(one.knockout)assert.equal(one.hp[1-one.winner],0,'the loser of a knock-out has nothing left');
 assert.notDeepEqual(fight(a,b,1).steps,fight(a,b,2).steps,'another seed fights differently');
 const r=seededRandom(7);assert.ok(r()>=0&&r()<1);
 assert.equal(skillsAt('duck','baby').length,2);assert.equal(skillsAt('duck','ascend').length,4);
 assert.ok(Object.values(petSkills).every(list=>list.length===4));
});

test('雷纹白虎、镇岳玄武、北冥鲲鹏: 雷霆虎魄 hits three times, 玄蛇缠 poisons, 鲸吞 heals by half what it dealt, 玄甲 and 九万里 go first',()=>{
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',5);return {kind,stage:'ascend' as const,level:5,hp:max,max}};
 const steps=[] as ReturnType<typeof fight>['steps'],sides:[PetKind,PetKind][]=[['tiger','turtle'],['turtle','kun'],['kun','tiger']];
 for(const [a,b] of sides)for(let seed=1;seed<=60;seed++){const r=fight(side(a),side(b),seed);steps.push(...r.steps.map(x=>({...x,name:x.name+'|'+(x.by?b:a)})))}
 const by=(id:string)=>steps.filter(x=>x.move===id);
 assert.ok(by('storm').some(x=>x.hits?.length===3),'three hits while the other still stands');
 assert.ok(by('storm').every(x=>!x.hits||x.hits.length<=3));
 const poison=steps.filter(x=>x.move==='coil'&&x.burn);
 assert.ok(poison.length>0&&poison.every(x=>x.name.startsWith('中毒|')),'poison ticks are named 中毒, not 灼烧');
 const swallow=by('swallow').filter(x=>x.heal);
 assert.ok(swallow.length>0&&swallow.every(x=>x.heal!<=Math.round(x.hits!.reduce((n,h)=>n+h.damage,0)/2)),'鲸吞 heals at most half what it dealt');
 assert.deepEqual(petSkills.tiger.map(x=>x.name),['虎扑','裂空爪','虎踞','雷霆虎魄']);
 assert.deepEqual(skillsAt('tiger','ascend',7).map(x=>x.name),['虎扑','裂空爪','虎啸','雷霆虎魄'],'older battles keep the moves they had');
 assert.deepEqual(skillsAt('turtle','baby').map(x=>x.id),['slam','shell']);
 assert.deepEqual(skillsAt('kun','ascend').map(x=>x.id),['flap','soar','swallow','nine']);
});

test('技能更丰富 (v10): every kind has a move that heals, guards or dodges; the new ones work in 斗法 and 约战; old battles and trained levels keep',()=>{
 const support=new Set<string>([...Object.keys(heals),...Object.keys(supportEffects),'heart','veil','shell','jade','mountain','soar','lurk','rebirth','swallow','siphon','ffEase','tideShake','ninefoldMirror','fxMane','dfFurl','zcShield','xsSwallow','yyDevour','tgStar','xdGift']);
 // 凶水（v70）：九婴靠水火既济减伤和断首，金乌靠悬日灼烤，四招都打伤害（2026-12-15 宗主定的设计）
 for(const [kind,list] of Object.entries(petSkills))if(kind!=='jiuying'&&kind!=='jinwu')assert.ok(list.some(x=>support.has(skillEffectId(x.id))),kind+' has a move that is not only an attack');
 assert.deepEqual(skillsAt('qing','ascend').map(x=>x.name),['啄击','疾风','清风护羽','顺风']);
 assert.deepEqual(skillsAt('fire','ascend').map(x=>x.name),['抓挠','火星','狐火','浴火']);
 assert.deepEqual(skillsAt('dragon','baby').map(x=>x.name),['龙爪','龙鳞']);
 assert.deepEqual(skillsAt('qing','ascend',7).map(x=>x.id),['basic','gust','spin','tailwind']);
 assert.deepEqual(skillsAt('fire','ascend',7).map(x=>x.id),['basic','spark','foxfire','kindle']);
 assert.deepEqual(skillsAt('dragon','ascend',7).map(x=>x.id),['claw','flash','roar','thunder']);
 // a level trained on the move that went carries to the one in its place
 assert.deepEqual(carrySkillLevels('tiger',{howl:3,rend:2}),{howl:3,rend:2,crouch:3});
 assert.deepEqual(carrySkillLevels('tiger',{howl:2,crouch:4}),{howl:2,crouch:4});
 assert.deepEqual(carrySkillLevels('water',{veil:2}),{veil:2});
 // in 斗法: each new move shows up, heals or guards as it says
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend' as const,level:20,hp:max,max}};
 const steps=[] as ReturnType<typeof fight>['steps'];
 for(const [a,b] of [['qing','fire'],['dragon','tiger'],['tiger','qing'],['fire','dragon']] as [PetKind,PetKind][])for(let seed=1;seed<=40;seed++)steps.push(...fight(side(a),side(b),seed).steps);
 const by=(id:string)=>steps.filter(x=>x.move===id);
 for(const id of ['breeze','ember','scale','crouch'])assert.ok(by(id).length>0,id+' gets used');
 assert.ok(by('breeze').some(x=>x.heal)&&by('breeze').every(x=>!x.hits),'清风护羽 heals, hits nothing');
 assert.ok(by('scale').some(x=>x.heal)&&by('scale').every(x=>x.note==='防御上升'));
 assert.ok(by('ember').some(x=>x.heal)&&by('crouch').every(x=>!x.heal&&x.note?.includes('减伤 20% 一回合，下次出招首个命中段 ×1.5')));
 // a v7 battle replays as it was: none of the new moves
 const old=fight(side('tiger'),side('dragon'),5,7);assert.ok(old.steps.every(x=>!['breeze','ember','scale','crouch'].includes(x.move)));
 assert.deepEqual(old,fight(side('tiger'),side('dragon'),5,7));
 // 涅槃 rises with 40% from v10, 30% before
 assert.equal(rebirthShare(10),0.4);assert.equal(rebirthShare(9),0.3);
 // 约战：白虎独有的一回合护体和下次出招首段蓄力，不能再挂旧减半和通用蓄力。
 const pet=(kind:PetKind,id:string)=>({...side(kind),petId:id,name:'',defense:petDefense(kind,'ascend',20)});
 const st=startDuel([{playerId:'A',pets:[pet('tiger','t')]},{playerId:'B',pets:[pet('qing','q')]}],3);
 if(st.turn===1)applyDuelMove(st,1,{type:'skill',skill:'basic'});
 applyDuelMove(st,0,{type:'skill',skill:'crouch'});
 const t=st.sides[0].pets[0];assert.equal(st.steps.at(-1)!.move,'crouch');assert.equal(t.tiger,'guard');assert.equal(t.guard,0);assert.equal(t.charged,false);
 applyDuelMove(st,1,{type:'skill',skill:'breeze'});assert.equal(st.steps.at(-1)!.note,'清风护体');
});

test('同系不克 (v14): 雷 no longer counters the 水雷 樱冠六角; v13 battles as before',()=>{
 for(const k of ['dragon','tiger','pikachu'] as PetKind[]){assert.equal(elementOf(k),'雷');assert.equal(elementSteps(k,'axolotl'),0,k);assert.equal(elementFactor(k,'axolotl'),1);assert.equal(elementSteps(k,'axolotl',13),1,'v13: '+k);}
 assert.equal(elementSteps('axolotl','dragon'),0,'both ways even');
 assert.equal(elementSteps('qilin','axolotl'),1,'土 still beats its 雷 side');assert.equal(elementSteps('water','axolotl'),-1,'its 雷 side still beats 水');
 assert.equal(elementSteps('dragon','water'),1,'雷 still beats a pure 水');assert.equal(elementSteps('dragon','dragon'),0);
});

test('樱冠六角水雷双系 (v11): 克制 with either element, both elements weigh on the defence, 秘术 of both; older battles as before',()=>{
 assert.equal(elementOf('axolotl'),'水雷');assert.deepEqual(elementsOf('axolotl'),['水','雷']);assert.deepEqual(elementsOf('axolotl',10),['水']);
 // attacking: 水 beats 火, 雷 beats 水; against 雷 it strikes with 雷 (no 克制) rather than 水 (被克)
 assert.equal(elementSteps('axolotl','fire'),1);assert.equal(elementSteps('axolotl','water'),1);assert.equal(elementSteps('axolotl','dragon'),0);
 assert.equal(elementSteps('axolotl','dragon',10),-1,'v10: only 水, which 雷 beats');
 // defending: 雷 beats its 水, 土 beats its 雷; 火 and 水 are each held off by one of them
 assert.equal(elementSteps('dragon','axolotl',13),1);assert.equal(elementSteps('qilin','axolotl'),1);assert.equal(elementSteps('fire','axolotl'),-1);assert.equal(elementSteps('water','axolotl'),-1);assert.equal(elementSteps('qing','axolotl'),0);
 assert.equal(elementSteps('qilin','axolotl',10),0,'v10: 土 against 水, nothing');
 assert.equal(elementFactor('axolotl','fire'),1.1);assert.equal(elementFactor('fire','axolotl'),0.91);assert.equal(elementFactor('fire','water'),0.91);
 assert.deepEqual(artsFor('axolotl'),['xuanbing','shenlei','pojun','scrollMountain','scrollRift','scrollHold','scrollJade','scrollWave','scrollBell','stanceCut','stanceBolt','stanceUnbind','stanceMirror'],'水 and 雷 秘术 both');
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend' as const,level:20,hp:max,max}};
 const old=fight(side('axolotl'),side('dragon'),9,10);assert.deepEqual(old,fight(side('axolotl'),side('dragon'),9,10));
 assert.ok(old.steps.filter(x=>x.by===0&&x.hits).some(x=>x.hits!.some(h=>h.weak)),'v10: 水 is still 被克 by 雷');
 assert.ok(fight(side('axolotl'),side('dragon'),9,47).steps.every(x=>x.by!==0||!x.hits?.some(h=>h.weak)),'v11–v49: it strikes with 雷 instead');
 // v52 起按招式的属性：雷招打雷龙不被克，水招被克（tests/pet-move-elements.test.ts）
});

test('樱冠六角残血开局 (v17): below half from the start, clear at once: no harm in rounds 1 and 2, 10% back in each',()=>{
 const max=petMaxHp('axolotl','adult',20),tg=petMaxHp('tiger','adult',20);let landed=0;
 for(let seed=1;seed<=30;seed++){
  const r=fight({kind:'axolotl',stage:'adult',level:20,hp:Math.floor(max*0.4),max},{kind:'tiger',stage:'adult',level:20,hp:tg,max:tg},seed);
  assert.equal(r.steps[0].clear,0,'shown on the first step');
  for(const x of r.steps.filter(x=>x.round<=2&&x.by===1))assert.ok(!x.hits||x.hits.every(h=>h.immune&&h.damage===0),'no harm in rounds 1 and 2');
  const heals=r.steps.filter(x=>x.clearHeal);assert.ok(heals.length>=1&&heals.length<=2&&heals.every(x=>x.round<=2&&x.by===0));
  assert.equal(r.steps.filter(x=>x.clear!==undefined).length,1,'once a fight');
  const old=fight({kind:'axolotl',stage:'adult',level:20,hp:Math.floor(max*0.4),max},{kind:'tiger',stage:'adult',level:20,hp:tg,max:tg},seed,16);
  if(old.steps.filter(x=>x.by===1&&x.round===1).some(x=>x.hits?.some(h=>!h.miss&&h.damage>0)))landed++;
 }
 assert.ok(landed>15,'v16: round 1 hits still land');
 const baby=petMaxHp('axolotl','baby',20),tb=petMaxHp('tiger','baby',20);
 assert.ok(!fight({kind:'axolotl',stage:'baby',level:20,hp:Math.floor(baby*0.4),max:baby},{kind:'tiger',stage:'baby',level:20,hp:tb,max:tb},1).steps.some(x=>x.clear!==undefined),'not a baby');
});

test('调平衡 (v16): 防御减伤按 Lv.20 换算，同等级对打的胜率不随等级变；攻击重调，旧战报照旧',()=>{
 assert.equal(defenseScale(20,16),1);assert.ok(defenseScale(60,16)<1&&defenseScale(1,16)>1);assert.equal(defenseScale(60,15),1,'v15 and before: as it was');
 assert.deepEqual(['baby','adult','ascend'].map(x=>powerOf('fairy',x as FightStage,15)),power.fairy,'v15: 皮皮 as it was');
 assert.ok(powerOf('fairy','adult')<power.fairy[1]&&powerOf('kun','adult')>power.kun[1],'皮皮 down, 鲲鹏 up');
 // same pair, same seeds: a level changes 攻击、防御 and 气血 alike, so the fight goes the same way at Lv.1 and Lv.80
 const at=(kind:PetKind,level:number)=>{const max=petMaxHp(kind,'adult',level);return {kind,stage:'adult' as const,level,hp:max,max}};
 const wins=(level:number)=>{let w=0;for(let seed=1;seed<=120;seed++)if(fight(at('fairy',level),at('tiger',level),seed).winner===0)w++;return w};
 assert.ok(Math.abs(wins(1)-wins(80))<=14,`${wins(1)} vs ${wins(80)}`);
});

test('密探灵鸭加强 (v13): it hits harder from v13 on; older battles replay with the old attack',()=>{
 assert.deepEqual(['baby','adult','ascend'].map(x=>powerOf('duck',x as FightStage,15)),[1.07,1.16,1.27],'v13 to v15');
 assert.deepEqual(['baby','adult','ascend'].map(x=>powerOf('duck',x as FightStage,12)),[0.97,1.015,1.005],'v12 and before: as it was');
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend' as const,level:20,hp:max,max}};
 const old=fight(side('duck'),side('qilin'),5,12);assert.deepEqual(old,fight(side('duck'),side('qilin'),5,12),'v12 replays the same');
 const hit=(r:ReturnType<typeof fight>)=>r.steps.find(x=>x.by===0&&x.hits?.some(h=>!h.miss&&h.damage>0))!.hits!.find(h=>!h.miss)!.damage;
 assert.ok(hit(fight(side('duck'),side('qilin'),5))>hit(old),'v13: its first hit lands harder');
});

test('广寒灵兔: 清辉 weakens the other side, 月华 heals and guards, 满月 goes first',()=>{
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',5);return {kind,stage:'ascend' as const,level:5,hp:max,max}};
 assert.deepEqual(skillsAt('moon','ascend').map(x=>x.name),['软拍','清辉','月华','满月']);
 assert.deepEqual(skillsAt('axolotl','ascend').map(x=>x.name),['泡泡弹','爱心光波','霹雷','樱花激光'],'樱冠六角 from rules v8');
 assert.deepEqual(skillsAt('axolotl','ascend',7).map(x=>x.name),['拍打','泡泡','再生','樱潮'],'older battles replay with its old moves');
 // v67 历史回放：结算整招后仍存活且低于半血才透明。
 for(let seed=1;seed<40;seed++){
  const ax=petMaxHp('axolotl','adult',5),tg=petMaxHp('tiger','adult',5),r=fight({kind:'axolotl',stage:'adult',level:5,hp:ax,max:ax},{kind:'tiger',stage:'adult',level:5,hp:tg,max:tg},seed,67);
  const marks=r.steps.filter(x=>x.clear!==undefined);assert.ok(marks.length<=1);
  if(marks.length){assert.equal(marks[0].clear,0);assert.ok(marks[0].hp[0]>0&&marks[0].hp[0]<ax*0.5)}
  const baby=petMaxHp('axolotl','baby',5),tb=petMaxHp('tiger','baby',5);
  assert.ok(!fight({kind:'axolotl',stage:'baby',level:5,hp:baby,max:baby},{kind:'tiger',stage:'baby',level:5,hp:tb,max:tb},seed).steps.some(x=>x.clear!==undefined));
  assert.ok(!fight({kind:'axolotl',stage:'adult',level:5,hp:ax,max:ax},{kind:'tiger',stage:'adult',level:5,hp:tg,max:tg},seed,8).steps.some(x=>x.clear!==undefined));
 }
 // v12: while clear it takes no harm for the rest of that round and two more, and gets 10% back in each of those two
 let seen=0;
 for(let seed=1;seed<80;seed++){
  const ax=petMaxHp('axolotl','adult',5),tg=petMaxHp('tiger','adult',5),r=fight({kind:'axolotl',stage:'adult',level:5,hp:ax,max:ax},{kind:'tiger',stage:'adult',level:5,hp:tg,max:tg},seed);
  const k=r.steps.findIndex(x=>x.clear!==undefined);if(k<0)continue;seen++;
  const at=r.steps[k].round,during=r.steps.slice(k+1).filter(x=>x.round<=at+2);
  for(const x of during){if(x.by===1)assert.ok(!x.hits||x.hits.every(h=>h.immune&&h.damage===0),'no harm while clear');assert.ok(!(x.burn&&x.by===1),'no 灼烧 either')}
  const heals=r.steps.filter(x=>x.clearHeal);assert.ok(heals.length<=2);
  for(const x of heals){assert.ok(x.round>at&&x.round<=at+2&&x.by===0);assert.ok(x.clearHeal!<=Math.round(ax*0.1))}
  assert.ok(r.steps.filter(x=>x.by===1&&x.round>at+2).every(x=>!x.hits?.some(h=>h.immune)),'then it can be hurt again');
  assert.ok(!fight({kind:'axolotl',stage:'adult',level:5,hp:ax,max:ax},{kind:'tiger',stage:'adult',level:5,hp:tg,max:tg},seed,11).steps.some(x=>x.clearHeal||x.hits?.some(h=>h.immune)),'v11: only halved');
 }
 assert.ok(seen>5);
 const steps=[] as ReturnType<typeof fight>['steps'];
 for(let seed=1;seed<=80;seed++)steps.push(...fight(side('moon'),side('qilin'),seed).steps.filter(x=>x.by===0));
 assert.ok(steps.some(x=>x.move==='lull'&&x.note==='对方攻击下降'));
 assert.ok(steps.some(x=>x.move==='mend'&&x.heal!==undefined&&x.note==='月华护体'));
 assert.ok(steps.some(x=>x.move==='fullmoon'&&x.hits?.length===1));
});

test('气血 comes back by time at the pace the owner sets (by default full in an hour) and 1% a game it was carried for, never past the most',()=>{
 assert.equal(hpNow(undefined,100,t0,0,1),100);
 assert.equal(hpNow({hp:0,at:t0},100,t0+hour/2,0,1),50,'full in an hour: half in half an hour');
 assert.equal(hpNow({hp:0,at:t0},100,t0+hour/2,5,1),55);
 assert.equal(hpNow({hp:90,at:t0},100,t0+hour,0,1),100);
 assert.equal(hpNow({hp:0,at:t0},100,t0+10*hour,0,0.04),40,'the old pace, 4% an hour');
 const s=fixture(),pet=give(s,'B','water');pet.fight={hp:10,at:t0};
 assert.equal(hpRate(s),1,'the default: full in 60 minutes, whatever its stage');
 play(s,t0+hour,['B','C'],['A','D']);
 const games=realmLedger(s,t0+2*hour).byPlayer.get('B')??[];
 const max=petMaxHp('water','baby',1);
 assert.equal(petHp(pet,player(s,'B').pets,games,t0+2*hour,0.04).hp,Math.floor(10+max*(0.08+0.01)));
 assert.equal(petHp(pet,player(s,'B').pets,games,t0+2*hour,hpRate(s)).hp,max);
 s.settings.petBattleLimits={fullMinutes:240};assert.equal(hpRate(s),0.25,'the owner made it four hours');
 assert.equal(petHp(pet,player(s,'B').pets,[],t0+hour,hpRate(s)).hp,Math.floor(10+max*0.25));
});

test('出征次数: up to 5 held, each one used comes back 10 minutes later; more on record than it holds runs into no debt',()=>{
 const L={sortieCap:5,sortieEvery:10},m=60000,five=[t0,t0+m,t0+2*m,t0+3*m,t0+4*m];
 assert.deepEqual(sortieState(L,[],t0),{left:5,cap:5,next:null});
 assert.deepEqual(sortieState(L,[t0],t0),{left:4,cap:5,next:t0+10*m});
 assert.deepEqual(sortieState(L,five,t0+4*m),{left:0,cap:5,next:t0+10*m},'all five used in five minutes');
 assert.deepEqual(sortieState(L,five,t0+10*m),{left:1,cap:5,next:t0+20*m});
 assert.deepEqual(sortieState(L,five,t0+50*m),{left:5,cap:5,next:null},'all back 50 minutes on');
 assert.equal(sortieState(L,Array(9).fill(t0),t0+10*m).left,1);
 assert.equal(sortieState({sortieCap:2,sortieEvery:30},[t0],t0+29*m).left,1,'the owner may change both');
});

test('回合上限：规则 v15 起 50 回合，之前 12 回合；旧战报照旧回放',()=>{
 assert.equal(roundsAt(15),50);assert.equal(roundsAt(14),12);
 const side=(kind:PetKind)=>{const max=petMaxHp(kind,'ascend',20);return {kind,stage:'ascend' as const,level:20,hp:max,max}};
 let longer=0;
 for(let seed=1;seed<=60;seed++){const now=fight(side('turtle'),side('moon'),seed),old=fight(side('turtle'),side('moon'),seed,14);
  assert.ok(now.rounds<=50&&old.rounds<=12);if(now.rounds>12)longer++;if(now.rounds<50)assert.ok(now.knockout)}
 assert.ok(longer>0,'some fights go past the old 12');
});

test('赢了回血: 赢的一方回复上限 50% 的气血，不超过上限；守家赢了不低于开打前（之前的战报按当时的规则）',()=>{
 assert.equal(winnerHp(0,80,30,100),80);assert.equal(winnerHp(0,100,20,100),70);assert.equal(winnerHp(0,90,70,100),100,'up to full');
 assert.equal(winnerHp(0,31,1,61),32,'rounded');assert.equal(winnerHp(1,90,20,100),90,'守家: no lower than it started');assert.equal(winnerHp(1,60,20,100),70);
 assert.equal(winnerHp(0,50,100,100),100,'never takes 气血 away');
 assert.equal(winnerHalfHp(1,80,30),80);assert.equal(winnerHalfHp(0,80,30),55);assert.equal(winnerHalfHp(0,80,31),56,'the first rule, rounded');
 assert.equal(winnerHpAt(winnerHealSince-1,0,80,30,100),30,'before 赢了回血: nothing');assert.equal(winnerHpAt(winnerHealSince,0,80,30,100),55);assert.equal(winnerHpAt(winnerMaxSince,0,80,30,100),80);
 // in a real battle: whoever wins, the stored 气血 follows the rule; the loser keeps what the fight left
 const seen=new Set<number>();
 // 保留原来的 24 场，另交换同品阶的龙、虎，避免守方能否获胜取决于某一版虎踞强度。
 for(let k=0;k<24;k++)for(const reverse of k%2?[false]:[false,true]){
  const s=fixture(),mine=give(s,'A',reverse?'tiger':'dragon','adult'),theirs=give(s,'B',reverse?'dragon':k%2?'water':'tiger','adult');
  mine.fight={hp:Math.round(petMaxHp(mine.kind,'adult',5)*0.8),at:t0-1};theirs.fight={hp:Math.round(petMaxHp(theirs.kind,'adult',5)*0.7),at:t0-1};
  const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0,()=>k/24),r=fight(log.attacker,log.defender,log.seed,log.v,{field:log.field});
  const won=log.winner===0?mine:theirs,lost=log.winner===0?theirs:mine,start=[log.attacker.hp,log.defender.hp][log.winner];
  const max=[log.attacker.max,log.defender.max][log.winner],left=r.hp[log.winner],back=Math.min(max,left+Math.round(max/2));
  if(log.winner===1)assert.equal(won.fight!.hp,Math.max(start,back),'守家赢了：回复上限一半，不低于开打前');
  else assert.equal(won.fight!.hp,back,'出征赢了：回复上限一半');
  assert.equal(lost.fight!.hp,r.hp[1-log.winner]);seen.add(log.winner);
 }
 assert.equal(seen.size,2,'both sides win some');
});

test('斗法: both pets keep what is left, the battle is kept by both sides, and the limits hold',()=>{
 const s=fixture(),mine=give(s,'A','dragon','adult'),theirs=give(s,'B','water','adult');give(s,'C','fire','baby');
 const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0,()=>0.5);
 assert.equal(mine.fight?.hp,log.winner===0||!log.knockout?mine.fight?.hp:0);
 const r=fight(log.attacker,log.defender,log.seed,log.v,{field:log.field});assert.equal(r.winner,log.winner,'the stored seed fights the same battle again');
 assert.deepEqual([mine.fight?.hp,theirs.fight?.hp],r.hp.map((h:number,i:number)=>i===r.winner?winnerHp(i as 0|1,[log.attacker.hp,log.defender.hp][i],h,[log.attacker.max,log.defender.max][i]):h),'the winner gets 气血 back, the loser keeps what is left');
 assert.equal(player(s,'A').pets?.battles?.[0].id,log.id);assert.equal(player(s,'B').pets?.battles?.[0].id,log.id);
 const winner=log.winner===0?mine:theirs;assert.equal(winner.wins,1);assert.equal(winner.affinity,5);assert.equal(winner.spirits?.length,1);
 assert.equal(petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:log.id},t0+1),log,'the same request returns the same battle');
 player(s,'A').pets!.sorties=Array(5).fill(t0+hour-60000);
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0+hour),/出征次数用完了，约 9 分钟后回来 1 次/);
 assert.throws(()=>petBattle(s,acct(s,'D'),{targetId:'A',petId:'x',requestId:uuid()},t0),/没有这只灵宠/);
 // any stage may fight any stage: an adult a baby, a baby an adult
 const s2=fixture(),big=give(s2,'A','qing','adult');give(s2,'B','fire','baby');give(s2,'C','qilin','adult');const small=give(s2,'D','duck','baby');
 assert.equal(petBattle(s2,acct(s2,'A'),{targetId:'B',petId:big.id,requestId:uuid()},t0)?.defender.stage,'baby');
 petBattle(s2,acct(s2,'D'),{targetId:'C',petId:small.id,requestId:uuid()},t0);
 assert.throws(()=>petBattle(s2,acct(s2,'A'),{targetId:'A',petId:big.id,requestId:uuid()},t0),/不能挑战自己/);
});

test('sorties run out and come back, a pet is challenged twice a day at most, and an activity on does not stop a battle',()=>{
 const s=fixture(),mine=give(s,'A','qilin','ascend',{affinity:500});give(s,'B','qilin','ascend');give(s,'C','qilin','ascend');give(s,'D','qilin','ascend');
 player(s,'A').pets!.sorties=Array(5).fill(t0-60000);
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0),/出征次数用完了/);
 assert.equal(petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0+9*60000).attacker.petId,mine.id,'one came back 10 minutes after it was used');
 assert.deepEqual(sortieState(limitsOf(s),player(s,'A').pets!.sorties,t0+9*60000),{left:0,cap:5,next:t0+19*60000},'and is used again');
 const s2=fixture();give(s2,'A','fire');give(s2,'C','fire');give(s2,'D','fire');const b2=give(s2,'B','fire');
 for(const id of ['A','C']){petBattle(s2,acct(s2,id),{targetId:'B',petId:id+'-fire',requestId:uuid()},t0);b2.fight=undefined;b2.fought=undefined;b2.wounds=[]}
 assert.ok(petBattle(s2,acct(s2,'D'),{targetId:'B',petId:'D-fire',requestId:uuid()},t0).id,'a third challenge the same day goes ahead (2026-12-13: no daily limit)');
 const s3=fixture();const a3=give(s3,'A','fire');give(s3,'B','water');
 s3.events.push({id:'live',start:t0-hour,end:t0+hour,status:'open'} as State['events'][number]);
 s3.registrations.push({id:'r',eventId:'live',playerId:'B',status:'confirmed'} as State['registrations'][number]);
 s3.registrations.push({id:'r2',eventId:'live',playerId:'A',status:'confirmed'} as State['registrations'][number]);
 // 2026-12-11 宗主：活动进行中也能斗法
 assert.ok(petBattle(s3,acct(s3,'A'),{targetId:'B',petId:a3.id,requestId:uuid()},t0).id,'both signed up to the activity on now: still fights');
 assert.equal(petBattleView(s3,acct(s3,'A'),realmLedger(s3,t0),t0).busy,false);
});

test('a pet needs a quarter of its 气血 to set out, and a knocked-out one is 重伤 until its 气血 is back at 25%',()=>{
 const s=fixture(),mine=give(s,'A','fire'),theirs=give(s,'B','water'),max=petMaxHp('water','baby',1),ko=t0-hour;
 s.settings.petBattleLimits={fullMinutes:25*60};const rate=hpRate(s);// the old pace, 4% an hour, as the owner may set it
 mine.fight={hp:5,at:t0};
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0),/气血不到 25%/);
 mine.fight=undefined;theirs.wounds=[{at:ko,heals:woundHealAt(0,max,ko,rate)}];theirs.fight={hp:0,at:ko};
 const hpAt=(t:number)=>petHp(theirs,player(s,'B').pets,[],t,rate);
 assert.ok(isWounded(theirs,hpAt(t0)));
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0),/重伤未愈/);
 // by time alone (4% an hour) it takes about 6½ hours; it does not need to be full
 const heals=theirs.wounds[0].heals!;assert.ok(heals>ko+6*hour&&heals<ko+7*hour);
 assert.ok(isWounded(theirs,hpAt(heals-60000)),'still below 25%');
 assert.ok(!isWounded(theirs,hpAt(heals)),'back at 25%, far from full');
 assert.ok(hpAt(heals).hp<max/2);
 // an activity B starts before then counts it as not carried
 const eventId=play(s,t0+hour,['B','C'],['A','D']);
 assert.equal(markOf(battleMarks(s.players,s.matches),'B',eventId,theirs.id).wounded,true,'it sat that activity out');
 const s2=fixture(),late=give(s2,'B','water');late.wounds=[{at:ko,heals:woundHealAt(0,max,ko,rate)}];late.fight={hp:0,at:ko};
 const later=play(s2,ko+7*hour,['B','C'],['A','D']);
 assert.equal(markOf(battleMarks(s2.players,s2.matches),'B',later,late.id).wounded,false,'healed before the next activity: it counts as carried');
});

test('an older 重伤 with no heal time keeps the old rule for past activities and ends by time for new ones',()=>{
 const old=(at:number,next:number)=>{const s=fixture(),pet=give(s,'B','water');pet.wounds=[{at}];const e=play(s,next,['B','C'],['A','D']);return markOf(battleMarks(s.players,s.matches),'B',e,pet.id).wounded};
 assert.equal(old(woundShareSince-10*hour,woundShareSince-hour),true,'before the change: it sat that activity out, as it did');
 assert.equal(old(woundShareSince-10*hour,woundShareSince+hour),false,'from the change: long healed by time');
 assert.equal(old(woundShareSince,woundShareSince+woundHealMs-hour),true,'still below 25% when that activity started');
});

test('灵果 or a 回春丹 that brings 气血 back to 25% ends 重伤 at once',async()=>{
 const s=fixture(),pet=give(s,'A','fire'),max=petMaxHp('fire','baby',1),hpAt=(t:number)=>petHp(pet,player(s,'A').pets,[],t,hpRate(s));
 pet.fight={hp:0,at:t0};pet.wounds=[{at:t0,heals:woundHealAt(0,max,t0,hpRate(s))}];
 await apply(s,acct(s,'A'),'petCare',{petId:pet.id,fruit:1},t0+1);
 assert.ok(isWounded(pet,hpAt(t0+1)),'one 灵果 (15%) is not enough');
 assert.equal(pet.wounds[0].cured,undefined);assert.equal(pet.wounds[0].heals,woundHealAt(pet.fight.hp,max,t0+1,hpRate(s)),'time from there');
 await apply(s,acct(s,'A'),'petCare',{petId:pet.id,fruit:1},t0+2);
 assert.ok(!isWounded(pet,hpAt(t0+2)));assert.equal(pet.wounds[0].cured,t0+2,'a second one lifts it');
 const eventId=play(s,t0+hour,['A','B'],['C','D']);
 assert.equal(markOf(battleMarks(s.players,s.matches),'A',eventId,pet.id).wounded,false,'over before the next activity');
});

test('回春丹 brings half back, 还魂丹 heals 重伤 any number of times; both cost coins',()=>{
 const s=fixture(),pet=give(s,'A','phoenix');
 treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'A',amount:1000,reason:'测试',requestId:uuid()},t0);
 const max=petMaxHp('phoenix','baby',1);
 assert.throws(()=>petPotion(s,acct(s,'A'),{petId:pet.id,kind:'heal',expectedPrice:20,requestId:uuid()},t0),/气血是满的/);
 pet.fight={hp:0,at:t0};pet.wounds=[{at:t0}];
 petPotion(s,acct(s,'A'),{petId:pet.id,kind:'heal',expectedPrice:20,requestId:uuid()},t0);
 assert.equal(pet.fight.hp,Math.round(max*0.5));assert.equal(petCoinBalance(s,'A'),980);
 assert.equal(pet.wounds[0].cured,t0,'half its 气血 is over 25%: no longer 重伤');pet.wounds=[{at:t0}];
 assert.throws(()=>petPotion(s,acct(s,'A'),{petId:pet.id,kind:'revive',expectedPrice:300,requestId:uuid()},t0),/价格已更新/);
 petPotion(s,acct(s,'A'),{petId:pet.id,kind:'revive',expectedPrice:40,requestId:uuid()},t0);
 assert.equal(pet.fight.hp,max);assert.ok(!isWounded(pet,{hp:pet.fight.hp,max}));assert.equal(petCoinBalance(s,'A'),940);
 pet.fight={hp:1,at:t0+day};pet.wounds=[{at:t0+day}];
 petPotion(s,acct(s,'A'),{petId:pet.id,kind:'revive',expectedPrice:40,requestId:uuid()},t0+day);
 assert.deepEqual([pet.fight.hp,isWounded(pet,{hp:pet.fight.hp,max}),petCoinBalance(s,'A')],[max,false,900],'a second 还魂丹 the same week works');
 // bought ahead and kept: any time, at full 气血 too, one charge per request; a kept one is taken without coins
 pet.fight={hp:max,at:t0};const buyId=uuid();
 petPotionBuy(s,acct(s,'A'),{kind:'heal',expectedPrice:20,requestId:buyId},t0);petPotionBuy(s,acct(s,'A'),{kind:'heal',expectedPrice:20,requestId:buyId},t0);
 assert.deepEqual([s.players.find(p=>p.id==='A')!.pets!.potions?.heal,petCoinBalance(s,'A')],[1,880]);
 assert.throws(()=>petPotion(s,acct(s,'A'),{petId:pet.id,kind:'revive',useHeld:true,requestId:uuid()},t0+8*day),/没有存着的还魂丹/);
 pet.fight={hp:0,at:t0+day};const useId=uuid();
 petPotion(s,acct(s,'A'),{petId:pet.id,kind:'heal',useHeld:true,requestId:useId},t0+day);petPotion(s,acct(s,'A'),{petId:pet.id,kind:'heal',useHeld:true,requestId:useId},t0+day);
 assert.deepEqual([pet.fight.hp,s.players.find(p=>p.id==='A')!.pets!.potions?.heal,petCoinBalance(s,'A')],[Math.round(max*0.5),0,880],'one kept pill, used once, no coins');
 s.players.find(p=>p.id==='A')!.pets!.potions={heal:20};
 assert.throws(()=>petPotionBuy(s,acct(s,'A'),{kind:'heal',expectedPrice:20,requestId:uuid()},t0),/最多存 20 颗/);
 assert.equal(petBattleView(s,acct(s,'A'),realmLedger(s,t0+day),t0+day).potionsHeld.heal,20);
 // a cured knock-out does not keep it from its next activity
 const eventId=play(s,t0+day,['A','B'],['C','D']);
 assert.equal(markOf(battleMarks(s.players,s.matches),'A',eventId,pet.id).wounded,false);
});

test('战意 counts in the next activity the winner plays, and only there',()=>{
 const s=fixture(),pet=give(s,'A','fire',undefined,{spirits:[t0]});
 const before=play(s,t0-day,['A','B'],['C','D']),next=play(s,t0+day,['A','B'],['C','D']),after=play(s,t0+2*day,['A','B'],['C','D']);
 const marks=battleMarks(s.players,s.matches);
 assert.deepEqual([before,next,after].map(e=>markOf(marks,'A',e,pet.id).spirit),[false,true,false]);
});

test('the battle view shows each pet, the opponents and the unseen battles, and the command runs through apply',()=>{
 const s=fixture(),mine=give(s,'A','qing');give(s,'B','duck');give(s,'C','qilin','adult');
 const id=uuid();apply(s,acct(s,'A'),'petBattle',{targetId:'B',petId:mine.id,requestId:id},t0);
 const ledger=realmLedger(s,t0);
 const a=petBattleView(s,acct(s,'A'),ledger,t0),b=petBattleView(s,acct(s,'B'),ledger,t0);
 assert.equal(a.battles[0].id,id);assert.equal(a.battles[0].side,0);assert.equal(a.unseen,0);
 assert.equal(b.battles[0].side,1);assert.equal(b.unseen,1);assert.equal(b.seenAt,0);
 assert.deepEqual(a.opponents.map(o=>o.playerId),['C','B'],'higher stages first');
 assert.equal(a.sortiesToday,1);assert.deepEqual(a.sorties,{left:4,cap:5,next:t0+10*60000});assert.equal(a.block,null,'four more to go');
 apply(s,acct(s,'B'),'petBattleSeen',{},t0+1);
 assert.equal(petBattleView(s,acct(s,'B'),ledger,t0+1).unseen,0);assert.equal(petBattleView(s,acct(s,'B'),ledger,t0+1).seenAt,t0+1,'the news popup knows what was looked at');
});

test('the owner sets the potion prices and heals the pets of every member at once, announced as a 宗门赏赐',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),pb=give(s,'B','fire'),pc=give(s,'C','qilin');
 treasureGrant(s,owner,{currency:'pet',playerId:'B',amount:1000,reason:'测试',requestId:uuid()},t0);
 assert.throws(()=>petPotionPrice(s,b,{heal:1,revive:1},t0),/只有宗主/);
 petPotionPrice(s,owner,{heal:60,revive:250},t0);
 assert.deepEqual([petBattleView(s,b,realmLedger(s,t0),t0).potions.heal.price,petBattleView(s,b,realmLedger(s,t0),t0).owner],[60,false]);
 assert.equal(petBattleView(s,owner,realmLedger(s,t0),t0).owner,true);
 assert.throws(()=>petPotionBuy(s,b,{kind:'heal',expectedPrice:20,requestId:uuid()},t0),/价格已更新/,'an old confirmation is refused');
 petPotionBuy(s,b,{kind:'revive',expectedPrice:250,requestId:uuid()},t0);assert.equal(petCoinBalance(s,'B'),750);
 // both knocked out; one 还魂丹 already taken this week
 pb.fight={hp:0,at:t0};pb.wounds=[{at:t0}];pc.fight={hp:3,at:t0};s.players.find(p=>p.id==='B')!.pets!.revives=[t0];
 assert.throws(()=>petReviveAll(s,b,{},t0+1),/只有宗主/);
 assert.deepEqual(petReviveAll(s,owner,{},t0+1),{pets:2,cured:1});
 assert.equal(pb.fight.hp,petMaxHp('fire','baby',1));assert.ok(!isWounded(pb,{hp:pb.fight.hp,max:petMaxHp('fire','baby',1)}));
 assert.equal(pc.fight!.hp,petMaxHp('qilin','baby',1));
 assert.equal(s.players.find(p=>p.id==='B')!.pets!.revives!.length,1,'no weekly 还魂丹 is used');
 assert.equal(petCoinBalance(s,'B'),750,'no coins move');
 assert.deepEqual(giftPackNotices(s,b,t0+2).map(n=>[n.pack,n.item]),[['灵宠全员回满','背包灵宠回满气血、解除重伤']]);
 assert.deepEqual(giftPackNotices(s,acct(s,'D'),t0+2),[],'a member with no pet is not told');
});

test('the owner sets the sortie count, how soon one comes back, the time to full 气血 and how often one pet may be challenged',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),mine=give(s,'B','fire'),pc=give(s,'C','qing'),pd=give(s,'D','water');
 // after each fight every pet is back on its feet, so only the limits stop the next one
 const rest=()=>{for(const x of [mine,pc,pd]){x.fight=undefined;x.fought=undefined;x.lastActiveFight=undefined;x.guardRecovery=undefined;x.wounds=[]}};
 assert.deepEqual(limitsOf(s),{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,restMinutes:1,rounds:12},'the defaults');
 s.settings.petBattleLimits={perDay:1,perWeek:3,challengedPerDay:2};
 assert.deepEqual(limitsOf(s),{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:2,restMinutes:1,rounds:12},'the old day and week limits are no longer read');
 const set={sortieCap:2,sortieEvery:30,fullMinutes:120,challengedPerDay:1};
 assert.throws(()=>petBattleLimits(s,b,set,t0),/只有宗主/);
 assert.throws(()=>petBattleLimits(s,owner,{...set,sortieCap:0},t0));
 assert.throws(()=>petBattleLimits(s,owner,{...set,fullMinutes:0},t0));
 assert.doesNotThrow(()=>petBattleLimits(structuredClone(s),owner,{...set,fullMinutes:1},t0),'2026-12-16 宗主：回血最快 1 分钟回满');
 assert.throws(()=>petBattleLimits(s,owner,{perDay:2,perWeek:10,challengedPerDay:1},t0),'an older page with the old fields is refused');
 await apply(s,owner,'petBattleLimits',set,t0);
 assert.deepEqual(petBattleView(s,b,realmLedger(s,t0),t0).limits,{...set,restMinutes:1,rounds:12},'an older page leaves 喘口气 as it was');
 assert.equal(hpRate(s),0.5,'full in two hours now');
 assert.ok(s.audits.some(x=>x.action==='petBattleLimits'&&x.reason.includes('最多攒 2 次出征')));
 petBattle(s,b,{targetId:'C',petId:mine.id,requestId:uuid()},t0,()=>0.5);rest();
 assert.equal(petBattleView(s,acct(s,'D'),realmLedger(s,t0+1),t0+1).opponents.find(o=>o.playerId==='C')?.team,1,'the old 每天被挑战次数 setting no longer stops C defending (2026-12-13)');
 petBattle(s,b,{targetId:'D',petId:mine.id,requestId:uuid()},t0+2,()=>0.5);rest();
 assert.throws(()=>petBattle(s,b,{targetId:'D',petId:mine.id,requestId:uuid()},t0+3),/出征次数用完了，约 30 分钟后回来 1 次/);
});

test('蟠桃: bought and kept, fed a few at a time for 60 亲密 each; 灵果 fed a few at a time, free ones first',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),pet=give(s,'B','fire'),h=()=>player(s,'B').pets!;
 treasureGrant(s,owner,{currency:'pet',playerId:'B',amount:1000,reason:'测试',requestId:uuid()},t0);
 const buy=uuid();
 await apply(s,b,'petPeachBuy',{quantity:3,expectedPrice:100,requestId:buy},t0);await apply(s,b,'petPeachBuy',{quantity:3,expectedPrice:100,requestId:buy},t0);
 assert.equal(h().peaches,3,'the same request buys once');assert.equal(petCoinBalance(s,'B'),700);
 await assert.rejects(apply(s,b,'petPeachBuy',{quantity:1,expectedPrice:80,requestId:uuid()},t0),/价格已更新/);
 const feed=uuid();
 await apply(s,b,'petPeachFeed',{petId:pet.id,quantity:2,requestId:feed},t0+1);await apply(s,b,'petPeachFeed',{petId:pet.id,quantity:2,requestId:feed},t0+1);
 assert.equal(pet.affinity,120,'2 × 60, once');assert.equal(h().peaches,1);
 await assert.rejects(apply(s,b,'petPeachFeed',{petId:pet.id,quantity:2,requestId:uuid()},t0+2),/只有 1 个蟠桃/);
 // the owner sets its price with the others
 petPotionPrice(s,owner,{heal:20,revive:40,peach:150},t0+3);
 await assert.rejects(apply(s,b,'petPeachBuy',{quantity:1,expectedPrice:100,requestId:uuid()},t0+4),/价格已更新/);
 // 灵果 a few at a time: today's 3 free ones first, then the bought ones
 h().fruits=4;const before=pet.affinity;
 await apply(s,b,'petCare',{petId:pet.id,fruit:5},t0+5);
 assert.equal(pet.affinity-before,25);assert.equal(h().fruits,2,'3 free and 2 bought');
});

test('宗主提升球友灵宠: only the owner, only up, stage and 亲密 level to the start of that level, full 气血',async()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),pet=give(s,'B','fire');
 pet.fight={hp:1,at:t0};pet.wounds=[{at:t0}];
 assert.deepEqual(petBattleView(s,owner,realmLedger(s,t0),t0).boostTargets.map(t=>[t.playerId,t.petId,t.stage,t.level]),[['B','B-fire','baby',1]]);
 assert.deepEqual(petBattleView(s,b,realmLedger(s,t0),t0).boostTargets,[],'members do not see the list');
 await assert.rejects(apply(s,b,'petOwnerBoost',{playerId:'B',petId:pet.id,level:5},t0),/只有宗主/);
 await apply(s,owner,'petOwnerBoost',{playerId:'B',petId:pet.id,stage:'ascend',level:20},t0+1);
 assert.equal(petStage(pet),'ascend');assert.equal(petLevelOf(pet),20);assert.equal(petAffinityOf(pet),affinityFor(20,'fire'));
 assert.equal(pet.fight,undefined,'full 气血 again');assert.ok(pet.wounds!.every(w=>w.cured!==undefined),'重伤 is over');
 assert.equal(s.audits.at(-1)!.action,'petOwnerBoost');assert.match(s.audits.at(-1)!.reason,/品阶幼崽→化形，亲密 Lv\.1→Lv\.20/);
 await assert.rejects(apply(s,owner,'petOwnerBoost',{playerId:'B',petId:pet.id,stage:'adult'},t0+2),/只能提升：它现在已经是化形/);
 await assert.rejects(apply(s,owner,'petOwnerBoost',{playerId:'B',petId:pet.id,level:10},t0+2),/只能提升：它现在已经 Lv\.20/);
 await assert.rejects(apply(s,owner,'petOwnerBoost',{playerId:'B',petId:pet.id,level:20},t0+2),/已经是这个品阶和等级/);
 await assert.rejects(apply(s,owner,'petOwnerBoost',{playerId:'B',petId:pet.id},t0+2),/要选提升到哪一阶/);
 // a pet with a 百级 baseline: the level counts from its offset, the stored 亲密 keeps the old part
 const old=give(s,'C','axolotl','adult',{affinity:9000,levelBaseline:{version:1,at:t0,affinity:9000,offset:8000}});
 await apply(s,owner,'petOwnerBoost',{playerId:'C',petId:old.id,level:30},t0+3);
 assert.equal(petLevelOf(old),30);assert.equal(old.affinity,affinityFor(30,'axolotl')+8000);assert.equal(petStage(old),'adult','stage left as it was');
 const egg=give(s,'D','qing');delete egg.hatchedAt;
 await assert.rejects(apply(s,owner,'petOwnerBoost',{playerId:'D',petId:egg.id,level:3},t0+4),/孵出来/);
});

test('the owner restores one member pets only, and only that member is told',()=>{
 const s=fixture(),owner=acct(s,'A'),b=acct(s,'B'),c=acct(s,'C'),pb=give(s,'B','fire'),pc=give(s,'C','qilin');
 pb.fight={hp:0,at:t0};pb.wounds=[{at:t0}];pc.fight={hp:3,at:t0};s.players.find(p=>p.id==='B')!.pets!.revives=[t0];
 assert.deepEqual(petBattleView(s,owner,realmLedger(s,t0),t0).reviveTargets.map(t=>[t.playerId,t.pets,t.hurt,t.wounded]),[['B',1,1,1],['C',1,1,0]],'hurt first');
 assert.deepEqual(petBattleView(s,b,realmLedger(s,t0),t0).reviveTargets,[],'members do not see the list');
 assert.throws(()=>petRevivePlayer(s,b,{playerId:'B'},t0+1),/只有宗主/);
 assert.throws(()=>petRevivePlayer(s,owner,{playerId:'D'},t0+1),/还没有破壳的灵宠/);
 assert.throws(()=>petRevivePlayer(s,owner,{playerId:'nobody'},t0+1),/找不到/);
 assert.deepEqual(petRevivePlayer(s,owner,{playerId:'B'},t0+1),{pets:1,cured:1});
 assert.equal(pb.fight.hp,petMaxHp('fire','baby',1));assert.ok(!isWounded(pb,{hp:pb.fight.hp,max:petMaxHp('fire','baby',1)}));
 assert.equal(pc.fight!.hp,3,'another member pet is untouched');
 assert.deepEqual(s.players.find(p=>p.id==='B')!.pets!.revives,[t0],'no weekly 还魂丹 is used');
 assert.equal(s.audits.at(-1)!.action,'petRevivePlayer');
 assert.deepEqual(giftPackNotices(s,b,t0+2).map(n=>[n.pack,n.item]),[['灵宠回满','你的 1 只灵宠回满气血、解除重伤']]);
 assert.deepEqual(giftPackNotices(s,c,t0+2),[],'only that member is told');
});


test('阿尔宙斯与皮卡丘四招随阶段解锁，双方斗法可重放且不改变原宠物参数',()=>{
 assert.deepEqual(skillsAt('arceus','baby',47).map(m=>m.name),['撞击','宇宙力量']);
 assert.deepEqual(skillsAt('arceus','baby').map(m=>m.name),['撞击','万象石板']);
 assert.deepEqual(skillsAt('pikachu','ascend').map(m=>m.name),['撞击','电磁护盾','十万伏特','打雷']);
 assert.deepEqual(skillsAt('pikachu','ascend',7).map(m=>m.name),['撞击','电光一闪','十万伏特','打雷']);
 for(const stage of ['baby','adult','ascend'] as const){
  const side=(kind:PetKind)=>{const max=petMaxHp(kind,stage,5);return {kind,stage,level:5,max,hp:max}};
  const a=side('arceus'),b=side('pikachu'),result=fight(a,b,2035);
  // 旧阵容仍在十二回合内结束；唤醒占一招，新局按第 15 版以来的实际回合上限判断。
  assert.ok(fight(a,b,2035,47).rounds<=12);
  assert.deepEqual(result,fight(a,b,2035));assert.ok(result.rounds>0&&result.rounds<=roundsAt(battleRulesVersion));
  assert.equal(result.knockout,true);assert.ok(result.hp.every(n=>Number.isFinite(n)&&n>=0));
 }
});

test('守家: when the carried pet is 重伤 the next fit one stands in, the most 亲密 first; with none fit it cannot be challenged',()=>{
 const s=fixture(),now=t0;
 const mine=give(s,'A','qilin','adult',{affinity:200});
 const qing=give(s,'B','qing','baby',{affinity:100}),water=give(s,'B','water','baby',{affinity:300}),fire=give(s,'B','fire','baby',{affinity:50});
 const ledger=()=>realmLedger(s,now),hurt=(p:PetRecord)=>{p.fight={hp:0,at:now};p.wounds=[{at:now,heals:now+day}]};
 const seen=()=>petBattleView(s,acct(s,'A'),ledger(),now)!.opponents.find(o=>o.playerId==='B')!;
 assert.equal(seen().kind,'fire');assert.ok(!('standIn' in seen()),'the carried one defends while fit');
 hurt(fire);
 assert.deepEqual([seen().kind,seen().standIn,seen().wounded],['water',true,false],'the most 亲密 of the rest stands in');
 const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},now,()=>0.5);
 assert.equal(log.defender.petId,water.id,'and it is the one fought');
 hurt(water);assert.equal(seen().kind,'qing','then the next');
 hurt(qing);assert.deepEqual([seen().kind,seen().wounded],['fire',true],'none fit: the carried one, 重伤');
 assert.equal(player(s,'B').pets!.carry!.at(-1)!.petId,fire.id,'what they carry is unchanged');
});

test('v19: 等级压制, less for beating a lower level (rewards and 赢了回血), and the loser pays',()=>{
 assert.equal(levelGap(20,17,18),1,'v18 and older: no 等级压制');
 assert.ok(Math.abs(levelGap(20,17,19)-1.015**3)<1e-12);assert.ok(Math.abs(levelGap(17,20,19)-1.015**-3)<1e-12);
 assert.equal(levelGap(80,1,19),1.015**20,'counted up to 20 levels');
 const r=(stage:'baby'|'adult'|'ascend',level:number)=>({stage,level});
 assert.deepEqual([rewardShare(r('ascend',20),r('ascend',20),19),rewardShare(r('ascend',20),r('ascend',15),19),rewardShare(r('ascend',20),r('ascend',10),19),rewardShare(r('ascend',20),r('adult',15),19)],[1,0.5,0,0.25]);
 assert.equal(rewardShare(r('ascend',15),r('ascend',20),19),1,'beating a higher one brings all of it');
 assert.equal(rewardShare(r('ascend',20),r('ascend',15),18),1,'older battles as they were');
 assert.deepEqual([fineOf(r('ascend',15),r('ascend',20),19),fineOf(r('ascend',20),r('ascend',15),19),fineOf(r('ascend',20),r('ascend',4),19),fineOf(r('ascend',20),r('ascend',20),18)],[5,3,0,0]);
 assert.deepEqual([winnerHp(0,100,10,100),winnerHp(0,100,10,100,0.5),winnerHp(0,100,10,100,0),winnerHp(1,80,10,100,0)],[60,35,10,80]);
 // a Lv.20 化形 beating a Lv.1 幼崽: no 击倒羽币, 亲密, 战意 or 回血, and the loser pays nothing
 const s=fixture(),big=give(s,'A','qilin','ascend',{affinity:affinityFor(20,'qilin')}),small=give(s,'B','fire','baby');
 treasureGrant(s,acct(s,'A'),{currency:'pet',playerId:'B',amount:100,reason:'测试',requestId:uuid()},t0);
 const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:big.id,requestId:uuid()},t0,()=>0.5);
 assert.deepEqual([log.winner,log.coins,log.fine,big.affinity,big.spirits,petCoinBalance(s,'B'),small.losses],[0,0,undefined,affinityFor(20,'qilin'),undefined,100,1]);
 assert.equal(big.fight!.hp,fight(log.attacker,log.defender,log.seed,log.v,{field:log.field}).hp[0],'no 气血 back: what the fight left');
 // only the side that set out pays, when it loses (2026-12-11 宗主): 5 at the same stage and level, or what it has
 const s2=fixture(),weak=give(s2,'C','fire','adult'),strong=give(s2,'D','qilin','adult'),grant=(id:string,amount:number)=>treasureGrant(s2,acct(s2,'A'),{currency:'pet',playerId:id,amount,reason:'测试',requestId:uuid()},t0);
 grant('C',3);grant('D',100);
 const l2=petBattle(s2,acct(s2,'C'),{targetId:'D',petId:weak.id,requestId:uuid()},t0,()=>0.5);
 assert.deepEqual([l2.winner,l2.fine,petCoinBalance(s2,'C'),petCoinBalance(s2,'D')],[1,3,0,100+l2.coins],'it had only 3');
 assert.equal(strong.spirits?.length,1,'a fair win still brings 战意');
 grant('C',50);
 const l3=petBattle(s2,acct(s2,'D'),{targetId:'C',petId:strong.id,requestId:uuid()},t0+hour,()=>0.5);
 assert.deepEqual([l3.winner,l3.fine,petCoinBalance(s2,'C')],[0,undefined,50],'losing at home costs nothing');
});

test('重伤后休养: a knocked-out pet may not be challenged until its 气血 is back at 50%; a fight of its own ends that',()=>{
 const s=fixture(),mine=give(s,'A','qilin','adult'),fire=give(s,'B','fire'),max=petMaxHp('fire','baby',1),rate=hpRate(s),line=Math.ceil(max/2);
 fire.fight={hp:0,at:t0};fire.fought=t0;fire.wounds=[{at:t0,heals:woundHealAt(0,max,t0,rate)}];
 const hpAt=(t:number)=>petHp(fire,player(s,'B').pets,[],t,rate),when=(hp:number)=>t0+Math.ceil(hp/(max*rate)*3600000);
 const seen=(t:number)=>petBattleView(s,acct(s,'A'),realmLedger(s,t),t)!.opponents.find(o=>o.playerId==='B')!;
 const quarter=when(Math.ceil(max/4)),half=when(line);
 assert.ok(!isWounded(fire,hpAt(quarter)),'out of 重伤 at 25%');
 assert.ok(recovering(fire,hpAt(quarter))&&hpAt(quarter).hp<line);
 assert.equal(seen(quarter).recovering,true);
 assert.equal(petBattleView(s,acct(s,'B'),realmLedger(s,quarter),quarter)!.pets[fire.id].recovering,true,'its owner sees it too');
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},quarter),/刚被打倒，气血回到 50% 之前不能挑战/);
 assert.ok(!recovering(fire,hpAt(half))&&!('recovering' in seen(half)),'back at 50%: fair game again');
 assert.ok(petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},half,()=>0.5).id);
 // a fit pet of theirs stands in meanwhile, as for 重伤
 const s2=fixture(),a2=give(s2,'A','qilin','adult'),w2=give(s2,'B','water','baby',{affinity:1}),f2=give(s2,'B','fire');
 f2.fight={hp:0,at:t0};f2.fought=t0;f2.wounds=[{at:t0,heals:woundHealAt(0,max,t0,rate)}];
 const sub=petBattleView(s2,acct(s2,'A'),realmLedger(s2,quarter),quarter)!.opponents.find(o=>o.playerId==='B')!;
 assert.deepEqual([sub.kind,sub.standIn],['water',true]);
 assert.equal(petBattle(s2,acct(s2,'A'),{targetId:'B',petId:a2.id,requestId:uuid()},quarter,()=>0.5).defender.petId,w2.id);
 // it may set out itself once out of 重伤: only being challenged waits for 50%
 const s3=fixture(),f3=give(s3,'B','fire'),c3=give(s3,'C','qing');c3.fight={hp:1,at:quarter};
 f3.fight={hp:0,at:t0};f3.fought=t0;f3.wounds=[{at:t0,heals:woundHealAt(0,max,t0,rate)}];
 assert.ok(petBattle(s3,acct(s3,'B'),{targetId:'C',petId:f3.id,requestId:uuid()},quarter,()=>0.5).id);
 // and a fight of its own after the knock-out ends 重伤后休养, even under 50%
 assert.ok(!recovering({...f3,wounds:[{at:t0}],fought:quarter},{hp:line-1,max}));
 assert.ok(recovering({...f3,wounds:[{at:t0}],fought:t0},{hp:line-1,max}));
});

test('宗主重置出征和防守次数: one member or everyone, at once; others cannot',()=>{
 const s=fixture(),now=t0,owner=acct(s,'A');
 const mine=give(s,'B','qilin','adult'),theirs=give(s,'C','fire','baby'),dd=give(s,'D','water','baby');
 const L=limitsOf(s);player(s,'B').pets!.sorties=Array(L.sortieCap).fill(now-60000);theirs.challenged=Array(L.challengedPerDay).fill(now-hour);
 player(s,'D').pets!.sorties=[now-hour];dd.challenged=[now-hour];
 assert.throws(()=>petBattle(s,acct(s,'B'),{targetId:'C',petId:mine.id,requestId:uuid()},now),/出征/);
 assert.throws(()=>petBattleReset(s,acct(s,'B'),{},now),/只有宗主/);
 petBattleReset(s,owner,{playerId:'B'},now);
 assert.equal(player(s,'B').pets!.sorties,undefined);assert.equal(player(s,'D').pets!.sorties!.length,1,'only that member');
 assert.equal(petBattleView(s,acct(s,'B'),realmLedger(s,now),now).opponents.find(o=>o.playerId==='C')?.tired,false,'C 被挑战多少次都能守（2026-12-13）');
 petBattleReset(s,owner,{},now);
 assert.equal(theirs.challenged,undefined);assert.equal(dd.challenged,undefined);assert.equal(player(s,'D').pets!.sorties,undefined);
 petBattle(s,acct(s,'B'),{targetId:'C',petId:mine.id,requestId:uuid()},now,()=>0.5);
 assert.deepEqual(s.audits.filter(x=>x.action==='petBattleReset').map(x=>x.reason),['宗主重置B的出征和防守次数','宗主重置全体球友的出征和防守次数']);
 // several at once (勾选): only those ticked; someone unknown stops it
 petBattleReset(s,owner,{playerIds:['B','D']},now);
 assert.equal(player(s,'B').pets!.sorties,undefined);assert.ok((theirs as {challenged?:number[]}).challenged?.length,'C was not ticked');
 assert.match(s.audits.at(-1)!.reason!,/宗主重置B、D的出征和防守次数/);assert.deepEqual((s.audits.at(-1)!.changes as {playerIds:string[]}).playerIds,['B','D']);
 assert.throws(()=>petBattleReset(s,owner,{playerIds:['B','nobody']},now),/找不到这位球友/);
});

test('阿尔宙斯 is stronger from battle rules v3 (攻击 and 气血 ×1.3 instead of ×1.18); a v2 battle still replays as it was fought',()=>{
 assert.equal(edgeOf('arceus'),1.3);assert.equal(edgeOf('arceus',2),1.18);assert.equal(edgeOf('pikachu'),1.18);
 for(const stage of ['baby','adult','ascend'] as const){
  assert.ok(petMaxHp('arceus',stage,5)>petMaxHp('pikachu',stage,5)*1.05,stage);
  assert.ok(petStats('arceus',stage,5).atk>Math.round(petStats('arceus',stage,5).atk/1.3*1.18),stage);
 }
 const a={kind:'arceus' as const,stage:'adult' as const,level:5,max:140,hp:140},b={kind:'qilin' as const,stage:'adult' as const,level:5,max:140,hp:140};
 assert.notDeepEqual(fight(a,b,7,2).hp,fight(a,b,7).hp,'the v2 numbers are kept for old replays');
 assert.deepEqual(fight(a,b,7,2),fight(a,b,7,2));
});

test('以大欺小: beating a lower stage brings half the coins and 亲密, two stages lower a third; the lower one winning gets it all',()=>{
 assert.deepEqual([winShare('ascend','baby'),winShare('adult','baby'),winShare('ascend','adult'),winShare('baby','ascend'),winShare('adult','adult')],[1/3,1/2,1/2,1,1]);
 let checked=0;
 for(let i=1;i<200&&checked<1;i++){
  const s=fixture(),mine=give(s,'A','qilin','ascend'),theirs=give(s,'B','fire','baby');
  s.settings.petBattleRewards={knockout:10,affinity:5,fine:5,winWindows:[{days:[1,2,3,4,5,6,7],start:'00:00',end:'24:00'}]};
  const log=petBattle(s,acct(s,'A'),{targetId:'B',petId:mine.id,requestId:uuid()},t0,()=>i/200);
  if(log.winner!==0||!log.knockout)continue;
  assert.equal(log.coins,3,'10 coins → a third');assert.equal(mine.affinity,2,'5 亲密 → a third');
  assert.equal(petCoinBalance(s,'A'),3);assert.equal(theirs.affinity,0);checked++;
 }
 assert.equal(checked,1,'a knockout win was found');
});

test('喘口气: only active sorties refresh it; the pet can still defend at once and the owner can change the wait',async()=>{
 const s=fixture(),a=give(s,'A','fire'),b=give(s,'B','water'),c=give(s,'C','qing');
 petBattle(s,acct(s,'A'),{targetId:'B',petId:a.id,requestId:uuid()},t0,()=>0.5);
 for(const x of [a,b]){x.fight=undefined;x.wounds=[]}
 const seen=petBattleView(s,acct(s,'C'),realmLedger(s,t0+30000),t0+30000).opponents;
 assert.equal(seen.find(o=>o.playerId==='A')?.fighting,undefined,'the one A sent defends at once');assert.equal(seen.find(o=>o.playerId==='B')?.fighting,undefined);
 assert.equal(petBattleView(s,acct(s,'B'),realmLedger(s,t0+30000),t0+30000).pets[b.id].resting,undefined,'its passive defense did not create an active cooldown');
 assert.equal(petBattleView(s,acct(s,'A'),realmLedger(s,t0+30000),t0+30000).pets[a.id].resting,t0+battleRestMs,'active combat still has cooldown');
 assert.ok(petBattle(s,acct(s,'C'),{targetId:'B',petId:'C-qing',requestId:uuid()},t0+30000,()=>0.5).id,'B\'s pet, just in a fight, is challenged again');
 for(const x of [a,b,c]){x.fight=undefined;x.wounds=[]}
 assert.equal(battleRestMs,60000,'a minute by default');
 // the owner sets 5 minutes: from now on, for every pet
 await apply(s,acct(s,'A'),'petBattleLimits',{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:5,restMinutes:5},t0+battleRestMs);
 const later=t0+battleRestMs+3*60000;for(const x of [a,b])x.fight=undefined;
 assert.throws(()=>petBattle(s,acct(s,'A'),{targetId:'C',petId:a.id,requestId:uuid()},t0+battleRestMs+60000),/喘口气/,'A fought at t0: rests until t0+5 minutes now');
 assert.ok(s.audits.some(x=>x.action==='petBattleLimits'&&x.reason.includes('喘口气 5 分钟')));
 // 0: no wait at all
 await apply(s,acct(s,'A'),'petBattleLimits',{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:5,restMinutes:0},later);
 for(const x of [a,b])x.fight=undefined;
 assert.ok(petBattle(s,acct(s,'A'),{targetId:'B',petId:a.id,requestId:uuid()},later,()=>0.5).id,'right after a fight');
 assert.throws(()=>petBattleLimits(s,acct(s,'A'),{sortieCap:5,sortieEvery:10,fullMinutes:60,challengedPerDay:5,restMinutes:121},later));
});

test('密探灵鸭: v4 ×1.14; from v5 潜伏 and 声东击西 work only sometimes, ×1.22 to make up; older battles replay as they were',()=>{
 assert.deepEqual([edgeOf('duck',3),edgeOf('duck',4),edgeOf('duck',5),edgeOf('moon',5),edgeOf('arceus',5)],[1.18,1.14,1.22,1.18,1.3]);
 const duck={kind:'duck' as const,stage:'ascend' as const,level:10,hp:300,max:300},tiger={kind:'tiger' as const,stage:'ascend' as const,level:10,hp:300,max:300};
 // after 潜伏, the other side's next attack: always a miss before v5, now and then a hit from v5
 const after=(v:number)=>{const out:boolean[]=[];for(let seed=1;seed<400;seed++){const st=fight(duck,tiger,seed,v).steps;
  st.forEach((x,i)=>{if(x.by===0&&x.move==='lurk'&&!x.stunned&&!x.foiled){const next=st.slice(i+1).find(y=>y.by===1&&y.hits?.length);if(next)out.push(!!next.hits![0].miss)}})}return out};
 const v4=after(4),v5=after(5);
 assert.ok(v4.length>50&&v4.every(Boolean),'v4: 潜伏 always dodges');
 const rate=v5.filter(Boolean).length/v5.length;assert.ok(rate>0.5&&rate<0.75,`v5: about 60% plus the usual 7% miss, got ${rate}`);
 assert.deepEqual(fight(duck,tiger,42,4),fight(duck,tiger,42,4),'the same seed, the same battle');
});

test('昆仑四灵各有四招，白泽在第 44 版化形时会瑞兽重生',()=>{
 for(const kind of ['wolf','panda','leopard','baize'] as const){assert.equal(petSkills[kind].length,4);assert.ok(powerOf(kind,'ascend')>0)}
 assert.equal(edgeOf('baize'),1.22);assert.equal(edgeOf('wolf'),edgeOf('tiger'));
 const notes=new Set<string>();
 for(let seed=1;seed<200&&![...notes].some(n=>n.startsWith('瑞兽重生'));seed++){const m=petMaxHp('baize','ascend',20),d=petMaxHp('dragon','ascend',20);
  for(const st of fight({kind:'baize',stage:'ascend',level:20,hp:Math.round(m*0.2),max:m},{kind:'dragon',stage:'ascend',level:20,hp:d,max:d},seed,44).steps)if(st.note)notes.add(st.note)}
 assert.ok([...notes].some(n=>n.startsWith('瑞兽重生')),'白泽化形第一次倒下时会复活');
});

test('绯月九尾随阶段解锁四招，风火双系，战报可以复现',()=>{
 const names=['拂尾','踏花无痕','回眸一笑','九尾焚月'];
 assert.deepEqual(elementsOf('feiyue'),['风','火']);
 for(const [stage,count] of [['baby',2],['adult',3],['ascend',4]] as const){
  assert.deepEqual(skillsAt('feiyue',stage).map(s=>s.name),names.slice(0,count));
  const fighter=(kind:'feiyue'|'dragon')=>{const max=petMaxHp(kind,stage,20);return {kind,stage,level:20,hp:max,max}};
  const a=fighter('feiyue'),b=fighter('dragon'),report=fight(a,b,1009);
  assert.deepEqual(report,fight(a,b,1009,battleRulesVersion));
  assert.ok(report.steps.some(s=>s.by===0&&names.includes(s.name)));
 }
});

// 2026-12-11 宗主：三大护法和珍稀灵宠差不多，白泽比珍稀的强一点。v28（2026-12-12 宗主）：三大护法和珍稀、赠予灵宠同一档，
// 白泽比能买到的灵宠（灵蛋、宝可梦灵蛋、昆仑灵蛋）都略强，只比阿尔宙斯弱：对同档平均约 59%（它们各约五成，鲲鹏、皮皮最高约 55%）。
// v29（2026-12-12 宗主：白泽太弱了，加点机制）：白泽有了洞悉万物等三项机制，和阿尔宙斯同一档，对同档约 63%。
// v32（2026-12-12 宗主：去掉越级，技能倍数和数值提升）：白泽比阿尔宙斯强，对同档成年约 76%、化形约 81%。
test('品级启用前的同档斗法（v33，白泽 v39 调高，九尾 v41 狐媚）：三大护法约五成，白泽和九尾比阿尔宙斯强',()=>{
 const tier=['dragon','phoenix','qilin','tiger','turtle','kun','axolotl','moon','fairy','psyduck','pikachu','wolf','panda','leopard'] as const;
 type K=typeof tier[number]|'baize'|'arceus'|'feiyue';
 const rate=(a:K,stage:'baby'|'adult'|'ascend')=>{let w=0,c=0;
  for(const level of [5,20,30])for(const b of tier){if(b===a)continue;for(let i=0;i<40;i++){const ma=petMaxHp(a,stage,level),mb=petMaxHp(b,stage,level),flip=i%2===1,seed=(i*7919+level*104729+13)>>>0;
   const r=flip?fight({kind:b,stage,level,hp:mb,max:mb},{kind:a,stage,level,hp:ma,max:ma},seed,41):fight({kind:a,stage,level,hp:ma,max:ma},{kind:b,stage,level,hp:mb,max:mb},seed,41);
   if((r.winner===0)!==flip)w++;c++}}
  return w/c};
 for(const stage of ['baby','adult','ascend'] as const){
  for(const k of ['wolf','panda','leopard'] as const){const r=rate(k,stage);assert.ok(r>0.44&&r<0.57,`${k} ${stage}: ${r}`)}
  // v39（2026-12-13 宗主：白泽技能倍率太低）：约 70% → 80%～83%；v40 知万物 ×1.2：成年约 87%、化形约 92%（幼体没有知万物，约 80%）
  const r=rate('baize',stage),a=rate('arceus',stage);assert.ok(r>0.74&&r<0.96,`baize ${stage}: ${r}`);
  assert.ok(r>a+0.03,`arceus ${stage}: ${a} vs ${r}`);
  // v41（2026-12-13 宗主：九尾也要和白泽一个档次）：狐媚以后约 80%/87%/92%，和白泽差不多
  const fox=rate('feiyue',stage);assert.ok(Math.abs(fox-r)<0.05,`feiyue ${stage}: ${fox} vs baize ${r}`);
 }
});

// 首领战里的首领和护法照 v27 的攻击出手：调昆仑四灵当灵宠的强弱，不改首领战的难度
test('v28 只改灵宠：首领战的首领（petId boss）攻击照 v27',()=>{
 for(const kind of ['wolf','panda','leopard','baize'] as const){
  const f={kind,stage:'ascend' as const,level:100,hp:1000,max:1000};
  assert.equal(side({...f,petId:'boss'} as typeof f,28).atk,side(f,27).atk,kind);
  assert.notEqual(side(f,28).atk,side(f,27).atk,kind+' as a pet');
 }
});

test('等级压制从相差 10 级才开始 (v21): under 10 levels all of it; from 10 one tenth off a level; v19–v20 as before',()=>{
 assert.equal(levelShare(20,20,21),1);assert.equal(levelShare(14,5,21),1,'9 levels: all of it');assert.equal(levelShare(15,5,21),0.9);
 assert.equal(Math.round(levelShare(20,5,21)*10)/10,0.4);assert.equal(levelShare(25,5,21),0);assert.equal(levelShare(5,20,21),1,'a lower one beating a higher one: all of it');
 assert.equal(Math.round(levelShare(14,5,20)*10)/10,0.1,'v20: a tenth a level');
 assert.equal(rewardShare({stage:'ascend',level:20},{stage:'adult',level:15},21),0.5,'a stage higher: half, the 5 levels take nothing');
 assert.equal(rewardShare({stage:'adult',level:8},{stage:'adult',level:1},21),1);
 assert.equal(fineOf({stage:'adult',level:8},{stage:'adult',level:1},21),5,'losing to one 7 levels higher costs the full 5');
});

test('技能每一级都有差距 (v22): kind-tuned growth, guard moves heal a little, no Lv.5 cooldown jump; v21 as before',()=>{
 assert.equal(Math.round((skillDamageFactor(5,22,'fire')-1)*100),22);assert.equal(Math.round((skillDamageFactor(5,21,'fire')-1)*100),12);
 assert.equal(Math.round((skillHealFactor(3,22,'water')-1)*1000),55);assert.equal(Math.round((skillHealFactor(3,21,'water')-1)*100),12);
 assert.equal(moveHealShare('veil',1,22,'water'),undefined,'Lv.1 guard: no heal');assert.ok(Math.abs(moveHealShare('veil',3,22,'water')!-0.015*0.55*2)<1e-9);
 assert.equal(moveHealShare('veil',5,21,'water'),undefined,'v21: a guard move does not heal');assert.equal(moveHealShare('foxfire',5,22,'fire'),undefined);
 const fox=(v:number)=>movesOf({kind:'fire',stage:'ascend',skills:{foxfire:5}},v).find(s=>s.id==='foxfire')!.cd;
 assert.equal(fox(21),2);assert.equal(fox(22),3);
 assert.match(skillLevelNote(3,'veil',3,'water'),/另回复 2% 气血/);assert.ok(!skillLevelNote(5,'foxfire',3,'fire').includes('冷却'));
});

test('宗主改斗法奖励：击倒羽币、赢了亲密、出征输了扣的羽币，从下一场起；只有宗主；以大欺小照旧打折',async()=>{
 const s=fixture(),owner=acct(s,'A');
 assert.deepEqual(rewardsOf(s),{knockout:10,affinity:5,fine:5,winWindows:[]},'the defaults');
 assert.throws(()=>petBattleRewards(s,acct(s,'B'),{knockout:20,affinity:8,fine:2},t0),/只有宗主/);
 assert.throws(()=>petBattleRewards(s,owner,{knockout:-1,affinity:8,fine:2},t0));
 assert.throws(()=>petBattleRewards(s,owner,{knockout:20,affinity:101,fine:2},t0));
 const winWindows=[{days:[1,2,3,4,5,6,7],start:'00:00',end:'24:00'}];
 await apply(s,owner,'petBattleRewards',{knockout:20,affinity:8,fine:2,winWindows},t0);
 assert.deepEqual(rewardsOf(s),{knockout:20,affinity:8,fine:2,winWindows});
 assert.ok(s.audits.some(x=>x.action==='petBattleRewards'&&x.reason.includes('击倒对方得 20 灵兽币')));
 assert.deepEqual(petBattleView(s,acct(s,'B'),realmLedger(s,t0),t0).rewards,{knockout:20,affinity:8,fine:2,winWindows});
 // the same fight as the 'only the side that set out pays' one: the weak one sets out and loses
 const weak=give(s,'C','fire','adult'),strong=give(s,'D','qilin','adult');
 treasureGrant(s,owner,{currency:'pet',playerId:'C',amount:50,reason:'测试',requestId:uuid()},t0);
 const aff=strong.affinity,log=petBattle(s,acct(s,'C'),{targetId:'D',petId:weak.id,requestId:uuid()},t0,()=>0.5);
 assert.equal(log.winner,1);assert.equal(log.fine,2,'2 now, not 5');assert.equal(petCoinBalance(s,'C'),48);
 assert.equal(strong.affinity-aff,8,'亲密 +8 now');assert.equal(log.coins,log.knockout?20:0,'a knockout brings 20 now');
 // 以大欺小 still takes its share off
 assert.equal(fineOf({stage:'ascend',level:1},{stage:'baby',level:1},battleRulesVersion,20),Math.round(20*rewardShare({stage:'ascend',level:1},{stage:'baby',level:1},battleRulesVersion)));
});

test('斗法结算只加到普通培养 Lv.25，不改战报中的开战等级或回放种子',()=>{
 const s=fixture(),cap=affinityFor(25,'fire'),from=cap-1;
 const a=give(s,'B','fire','adult',{affinity:from}),b=give(s,'C','fire','adult',{affinity:from});
 petBattle(s,acct(s,'B'),{targetId:'C',petId:a.id,requestId:uuid()},t0,()=>0.5);
 const log=player(s,'B').pets!.battles![0],pets=[a,b];
 assert.equal(pets[log.winner].affinity,cap);
 assert.equal(pets[1-log.winner].affinity,from);
 assert.deepEqual([log.attacker.level,log.defender.level],[24,24]);
 assert.equal(fight(log.attacker,log.defender,log.seed,log.v).winner,log.winner);
});

test('守家休养 requires a real, non-knockout loss of health below 40%; legacy cooldown and 50% are never confused',()=>{
 const s=fixture(),p=player(s,'A'),x=give(s,'A','fire','adult'),old=t0-40000;
 x.fought=old;
 assert.equal(recordPetFight(x,{hp:10,max:100},10,t0,1,'guard'),false,'a low, undamaged winner gets no new guard protection');
 assert.equal(x.lastActiveFight,old,'first guard preserves a legacy attack that could still be cooling down');
 assert.equal(x.fought,t0);
 assert.equal(recordPetFight(x,{hp:75,max:100},40,t0+40000,1,'guard'),false,'exactly 40% is eligible');
 assert.equal(recordPetFight(x,{hp:75,max:100},10,t0+80000,1,'guard'),true);
 assert.equal(x.lastActiveFight,old,'several passive fights do not move the ordinary clock');
 assert.equal(guardRecovering(x,{hp:39,max:100}),true);
 assert.equal(guardRecovering(x,{hp:guardRecoveryLine(100),max:100}),false);
 assert.equal(recovering(x,{hp:39,max:100}),false);
 assert.equal(recordPetFight(x,{hp:25,max:100},26,t0+90000,1,'active'),false);
 assert.equal(x.guardRecovery,undefined);assert.equal(x.lastActiveFight,t0+90000);
 assert.equal(recordPetFight(x,{hp:70,max:100},0,t0+90001,1,'guard',true),false);
 x.wounds=[{at:t0+90001}];
 assert.equal(x.guardRecovery,undefined);
 assert.equal(recovering(x,{hp:40,max:100}),true);
 assert.equal(recovering(x,{hp:50,max:100}),false);
 assert.equal(p.pets!.items[0],x);
});
