/** 落羽潭。把开局的战斗数字和携带技能冻结下来，客户端和服务端按同样的操作序列推演。
 * 只有过波时的奇遇、结算时的掉落由服务端抽取。预览招式、等待和回放都不抽签。 */
import {lion} from './pet-crystallion';
import {initialTarnExchange,offers,permanent} from './tarn-exchange';
import {fiveRewards,initialTarnRewards,rewardPreview,type TarnRewards} from './tarn-rewards';
import {beat,deepBoss,deepZones,shutMirror,starZone,strikeBonus} from './tarn-depths';
export const cost=10,rest=15*60000;
export const zones=[
 {name:'浅潭',hp:1.20,damage:1.35,hint:'单宠可入，先学会回羽'},
 {name:'深潭',hp:1.45,damage:1.57,hint:'带上两枚羽印，留意甲壳'},
 {name:'月渊',hp:1.64,damage:1.82,hint:'首领限 9 回合，先养成两枚高阶羽印'},
 ...deepZones
];
export const monsters=[
 {id:'lamp',name:'引灯灵',hp:96,light:'灯火',heavy:'坠星灯',hits:[9,24],pattern:'01010',tip:'红光预告重击。回羽可以免伤反击。'},
 {id:'crab',name:'青岩螯',hp:110,light:'横钳',heavy:'碎岩撞',hits:[14,30],pattern:'10010',tip:'甲壳减伤一半。回羽破甲后就能全力进攻。'},
 {id:'wyrm',name:'吞月螭',hp:194,light:'涌浪',heavy:'吞月',hits:[17,38],pattern:'010010',tip:'吞月命中会清空羽势。满势出招也能拦下重击。'},
 {id:'blood',name:'蚀月螭',hp:228,light:'血潮',heavy:'蚀月',hits:[17,38],pattern:'011001',tip:'回羽蓄满羽势，下一招打断第二次重击，额外反击。'}
];
export const tides=[['月明','伤害招式多造成 4 点伤害'],['潮生','回羽成功回复 3 点气血'],['流萤','落羽多造成 10 点伤害']];
export const moonTurns=9,moonResonance=[0,6,48,72],moonHp=[800,860];
export const undertow=[6,9,12,...deepZones.map(z=>z.tideHeal)];
export const bossLimit=(r:Pick<Run,'zone'|'wave'>)=>r.zone>=2&&r.wave===2?moonTurns:80;
export function foeOf(r:Run){
 const base=monsters[r.mob],boss=deepBoss(r);
 if(!boss)return base;
 return {...base,name:r.mob===3?base.name:boss.foe,tip:boss.hint};
}
export const gifts:Record<string,string[]>={
 tide:['引潮','后续敌人伤害 +25%，两次引潮出现隐藏首领。'],
 spring:['灵泉','立即回复 40 点气血'],dew:['甘露','气血上限 +20，立即回复 25 点气血'],wall:['玉壁','之后每次受伤减少 5 点'],
 blade:['追风','伤害招式多造成 7 点伤害'],blaze:['烈焰','落羽额外造成 18 点伤害'],
 echo:['回响','回羽反击伤害 +10，并回复 5 点气血'],full:['满月','立即补满羽势，之后落羽伤害 +8']
};
export const seals=[
 {name:'穿云',what:'招式直伤',v:[2,4,6]}, {name:'惊雷',what:'落羽伤害',v:[6,11,16]},
 {name:'听泉',what:'回羽回血',v:[4,7,10]}, {name:'流火',what:'回羽反击',v:[4,7,10]},
 {name:'磐石',what:'气血上限',v:[12,22,32]}, {name:'追星',what:'初始羽势',v:[1,2,3]}
];
export const shop=offers();
export type Move={
 id:string;name:string;lv:number;cd:number;power:number;heal:number;effect:string;status?:string
};
export type Companion={
 kind:string;name:string;stage:string;level:number;hp:number;atk:number;def:number;
 moves:Move[];basic:Move;crit:number;speed:number
};
export type Team={lead:Companion;ally?:Companion};
export type Journey={
 bonus:number;day:number;week:number;wins:number[];counts:number[];equipped:number[];miss:number;
 owned:string[];aura:string;used:Record<string,number>;coins:number;readyAt:number
};
export type Run={
 /** 开局时服务端锁定，旧存档沿用初版数值。 */
 rewards?:TarnRewards;
 team:Team;zone:number;tide:number;wave:number;mob:number;spent:number;turn:number;styles:number[];resonance:number;
 phase:'fight'|'choice'|'lost'|'won'|'quit';picks:string[];boosts:string[];risks:number;
 max:number;hp:number;atk:number;enemy:number;enemyMax:number;armor:boolean;energy:number;marks:number[];
 allyReady:boolean;cool:Record<string,number>;parried:boolean;guard:number;burn:number;weak:number;
 mark:number;charge:boolean;burst:boolean;latest:string
};
export type Result={
 win:boolean;quit:boolean;zone:number;wave:number;risks:number;turns:number;at:number;
 base:number;bonus:number;risk:number;extra:number;gain:number;drops:number[];luna:boolean;first:boolean
};
export type State=Journey&{
 balance:number;lead:string;ally:string;zone:number;team?:Team;run:Run|null;last:Result|null;log:Result[]
};
const {min,max,round}=Math;
export function fresh():State{
 return {balance:0,coins:0,lead:'',ally:'',zone:0,day:0,week:-1,bonus:3,readyAt:0,
  wins:zones.map(()=>0),counts:[0,0,0,0,0,0],equipped:[],miss:0,owned:[],aura:'',used:{},run:null,last:null,log:[]};
}
let formatter:Intl.DateTimeFormat|undefined;
export function calendar(at=Date.now()){
 formatter??=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'numeric',day:'numeric'});
 const [d,m,y]=formatter.format(at).split('/').map(Number);
 const day=Math.floor(Date.UTC(y,m-1,d)/86400000);
 return {day,week:Math.floor((day+3)/7),tide:day%3};
}
export function refresh<T extends Journey>(s:T,at=Date.now()):T{
 const {day,week}=calendar(at);
 if(s.day&&s.day<day)s.bonus=min(9,s.bonus+3*(day-s.day));
 s.day=max(s.day,day);
 if(s.week<week){s.week=week;s.used={}}
 return s;
}
export const total=(s:Journey)=>s.wins.reduce((a,b)=>a+b,0);
export const rank=(n:number)=>n>=15?3:n>=5?2:n>=1?1:0;
// 旧档只有三项胜场。只在生成展示数据或开新局时补零，已入潭的旧局仍可原样结算。
const allWins=(s:Journey)=>s.wins.length===3?[...s.wins,0,0]:s.wins;
export const unlocked=(s:Journey,z:number)=>Number.isInteger(z)&&!!zones[z]&&(z===0||s.wins[z-1]>0);
export const noBasic=(p:Companion)=>!p.moves.some(m=>m.id===p.basic.id);
/** 固定的敌人档位。攻防和气血的收益逐渐递减，低阶单宠也能靠回羽站稳。 */
export function strength(p:Companion,zone=0){
 const atk=round(12+12*p.atk/(p.atk+300)+4*p.crit+4*p.speed);
 const hp=round(82+65*p.hp/(p.hp+135)+35*p.def/(p.def+140));
 // 深潭的水镜固定折算攻血，保留技能差异。与账号、战绩、已打次数无关。
 if(zone===1)return {atk:round((atk+18)/2),hp:max(134,round((hp+132)/2))};
 return {atk,hp};
}
export function openWave(r:Run){
 r.mob=r.wave===2&&r.risks===2?3:r.wave;
 r.phase='fight';r.picks=[];r.armor=r.mob===1;r.turn=1;r.parried=false;
 const fixed=deepBoss(r)?.boss??(r.zone===2&&r.wave===2?moonHp:undefined);
 r.enemy=r.enemyMax=fixed?fixed[Number(r.mob===3)]:
  round(monsters[r.mob].hp*zones[r.zone].hp*(1+r.styles[r.wave]*(r.zone===1?.16:.07)));
 r.energy=min(3,r.energy+(r.team.lead.kind==='qing'?1:0));
 r.weak=r.burn=r.guard=r.mark=0;r.charge=false;r.latest='';
}
export function start(s:Journey,team:Team,zone:number,tide:number,rng:()=>number=Math.random):Run{
 const marks=seals.map((v,i)=>s.equipped.includes(i)?v.v[rank(s.counts[i])-1]||0:0);
 const b=strength(team.lead,zone),hp=b.hp+marks[4];
 const styles=[0,1,2].map(()=>Math.floor(rng()*3)-1);
 const resonance=s.equipped.reduce((sum,id)=>sum+moonResonance[rank(s.counts[id])],0);
 const r:Run={team,zone,tide,styles,resonance,wave:0,mob:0,spent:0,turn:1,phase:'fight',boosts:[],picks:[],risks:0,marks,
  hp,max:hp,atk:b.atk,enemy:0,enemyMax:0,armor:false,energy:marks[5],allyReady:!!team.ally,cool:{},
  parried:false,guard:0,burn:0,weak:0,mark:0,charge:false,burst:false,latest:''};
 openWave(r);return r;
}
export function begin(s:State,tide:number|undefined,at:number,rng:()=>number=Math.random,rewards:TarnRewards=initialTarnRewards){
 if(s.run||!s.team||s.balance<cost||s.readyAt>at||!unlocked(s,s.zone))return false;
 s.run=start(s,s.team,s.zone,tide??calendar(at).tide,rng);
 s.wins=allWins(s);s.run.rewards=structuredClone(fiveRewards(rewards));
 delete s.team;s.balance-=cost;
 return true;
}
export function intent(r:Run){
 const m=monsters[r.mob],boss=deepBoss(r),pattern=boss?.pattern??m.pattern;
 const heavy=pattern[(r.turn-1)%pattern.length]==='1';
 const hit=m.hits[heavy?1:0]*(1+r.styles[r.wave]*(r.zone===1?.14:-.095))*zones[r.zone].damage*(1+.25*r.risks);
 const dmg=round(hit*(r.weak>0?.8:1)*(r.guard>0?.5:1));
 const floor=r.zone===1?round(hit*.85):1;
 const damage=max(floor,dmg-(r.team.lead.kind==='turtle'?4:0)-(r.boosts.includes('wall')?5:0));
 const name=boss?boss.moves[beat(r)]:heavy?m.heavy:m.light;
 return {heavy,damage,floor,name,drain:heavy&&r.wave===2};
}
export function available(r:Run){
 const p=r.team.lead,ready=p.moves.filter(m=>m.effect!=='rebirth'&&!r.cool[m.id]);
 return ready.length?ready:[p.basic];
}
export function assist(p:Companion){
 const moves=p.moves.filter(m=>m.effect!=='rebirth');
 const score=(m:Move)=>m.power+6*m.heal;
 return moves.reduce((x,y)=>score(y)>score(x)?y:x,moves[0]??p.basic);
}
/** 同一招的多段伤害合并一次，每次行动只蓄势一次。没有可用主动招才临时补本能普攻。 */
export function action(r:Run,k:string){
 if(r.phase!=='fight')return null;
 const en=intent(r),has=(g:string)=>r.boosts.includes(g);
 const parry=k==='parry',aid=k==='aid',own=!parry&&!aid;
 const pet=aid?r.team.ally:r.team.lead;
 if(!pet||aid&&!r.allyReady||parry&&(!en.heavy||r.parried))return null;
 const move=aid?assist(pet):own?available(r).find(m=>m.id===k):undefined;
 if(!move&&!parry)return null;
 const charged=own&&r.energy===3,instinct=own&&!pet.moves.some(m=>m.id===k);
 let damage=0,heal=0,gain=0,block=false,crack=false,guard=0,weak=0,mark=0,burn=0;
 const name=parry?'回羽':instinct?'本能普攻':(aid?'协战 · ':'')+move!.name;
 const fx=move?.effect??'';
 if(parry){
  block=crack=true;damage=26+(pet.kind==='qilin'?12:0)+r.marks[3]+(has('echo')?10:0);
  gain=r.mob===3?3:2;
  heal=r.marks[2]+(r.tide===1?3:0)+(has('echo')?5:0)+(r.risks?undertow[r.zone]:0);
 }else if(move){
  const base=aid?strength(pet).atk:r.atk;
  const power=move.power*(fx==='tailwind'?1.72:1)*(fx==='tide'&&r.mark?1.5:1);
  damage=round(base*(aid?1.1:1)*(power>1?1+(power-1)/(1+(power-1)*(r.zone===1?1.04:.64)):power));
  if(own){
   gain=1;if(charged)block=en.heavy;
   if(damage>0)damage=damage*(r.charge?2:1)+(r.burst?12:0)+r.marks[0]+(r.tide===0?4:0)+(has('blade')?7:0);
  }
  if(pet.kind==='feiyue'&&(fx==='soar'||fx==='lull'))mark=2;
  if(['spark','sanmei','coil'].includes(fx)||['burn','poison'].includes(move.status??''))burn=3;
  if(['jade','mountain','lull','cry'].includes(fx)||move.status==='weak')weak=3;
  if(['breeze','shell','veil','bliss','budong','soar','xuanbing','xdSleigh','crouch','lurk','scale'].includes(fx)
   ||['guard','dodge','armor','ice','stun','charm'].includes(move.status??''))guard=fx==='bliss'?2:1;
  const share=min(.4,move.heal);
  heal=round(r.max*share/(1+3*share));
  if(fx==='basic'&&pet.kind==='feiyue'&&r.mark)heal+=Math.ceil(damage*.5);
  if(r.zone===1)heal=round(heal*.5);
  if(aid){
   if(pet.kind==='turtle')block=crack=true;
   if(pet.kind==='qing')gain=3;
   if(pet.kind==='water')heal+=8;
   if(pet.kind==='qilin')heal+=10;
   if(pet.kind==='feiyue')gain=1;
   if(pet.kind==='fire')damage+=12;
  }
  if(charged){
   damage+=24+r.marks[1]+(r.tide===2?10:0)+(has('blaze')?18:0)+(has('full')?8:0);
   if(r.zone>=2&&r.wave===2)damage+=r.resonance+strikeBonus(r);
   if(r.zone<starZone&&r.parried&&en.heavy&&r.mob===3)damage+=min(40,round(.12*r.enemyMax));
  }
 }
 if((r.armor&&!crack)||(shutMirror(r)&&!parry))damage=Math.floor(damage/2);
 const dot=burn||r.burn?6:0;
 // 落羽潭只处理本拍折光，不点亮斗法的晶核，不与既有护体叠加。
 const incoming=block||damage+dot>=r.enemy?0:max(en.floor,round(en.damage*(guard&&!r.guard?.5:fx==='lionWing'&&!r.guard?1-lion.wall:1)*(weak&&!r.weak?.8:1)));
 return {k,own,aid,charged,move,instinct,name,damage,dot,heal,gain,block,crack,incoming,guard,weak,mark,burn,fx};
}
export function suggest(r:Run){
 const en=intent(r),ready=available(r).map(m=>action(r,m.id)!),aid=action(r,'aid');
 const kill=ready.filter(a=>a.damage+a.dot>=r.enemy).sort((a,b)=>a.move!.cd-b.move!.cd);
 if(kill.length)return kill[0].k;
 if(en.heavy&&!r.parried)return 'parry';
 // 不让协战抢走截浪、破镜，或在第一拍羽势为零时漏掉蓄势。
 const boss=deepBoss(r),timed=boss&&((beat(r)===boss.release&&r.energy===3)||(!en.heavy&&!r.energy));
 if(!timed&&aid&&((aid.crack&&r.armor)||(aid.damage>=r.enemy&&r.wave===2)||
   (aid.heal&&r.max-r.hp>=aid.heal&&r.hp<r.max*.65)||
   (r.wave===2&&((aid.block&&en.heavy&&r.energy<3)||(aid.gain>1&&!r.energy)))))return 'aid';
 const value=(a:typeof ready[number])=>a.damage+a.dot+min(r.max-r.hp,a.heal)*.82-a.incoming*.9+
    (a.mark&&!r.mark?9:0)+(a.weak&&!r.weak?4:0)+(a.fx==='ember'?14:0)+(!a.move?.cd?1:0);
 ready.sort((a,b)=>value(b)-value(a));
 if(aid&&r.hp<=ready[0].incoming&&r.hp+aid.heal>aid.incoming)return 'aid';
 if(!timed&&aid&&r.wave===2&&value(aid)>value(ready[0])+12&&!en.heavy)return 'aid';
 return ready[0].k;
}
export function advance(r:Run,k:string,rng:()=>number){
 const a=action(r,k);
 if(!a)return false;
 const en=intent(r),lost=min(r.enemy,a.damage+a.dot),heal=min(r.max-r.hp,a.heal);
 const bonus=a.charged?strikeBonus(r):0;
 r.spent++;r.hp+=heal;r.enemy-=lost;r.energy=min(3,r.energy+a.gain-(a.charged?3:0));
 if(a.aid)r.allyReady=false;
 for(const id of Object.keys(r.cool))r.cool[id]=max(0,r.cool[id]-1);
 if(a.own&&a.move?.cd)r.cool[k]=max(0,a.move.cd-1);
 if(a.own&&a.damage){r.burst=false;r.charge=false}
 if(a.fx==='ember'||a.move?.status==='charge')r.charge=true;
 if(k==='parry'&&r.team.lead.kind==='feiyue')r.burst=true;
 if(a.crack)r.armor=false;
 r.guard=max(0,max(r.guard,a.guard)-1);
 r.weak=max(0,max(r.weak,a.weak)-1);
 r.mark=a.mark||max(0,r.mark-1);r.burn=max(0,max(r.burn,a.burn)-1);
 if(en.drain&&a.incoming)r.energy=0;
 r.hp=max(0,r.hp-a.incoming);r.parried=k==='parry';r.turn++;
 if(r.hp<=0||r.enemy>0&&r.turn>bossLimit(r))r.phase='lost';
 else if(r.enemy<=0){
  if(r.wave===2)r.phase='won';
  else{
   r.phase='choice';
   const sample=(list:string[])=>{const pool=list.filter(g=>!r.boosts.includes(g));return pool[Math.floor(rng()*pool.length)]};
   r.picks=[sample(['spring','dew','wall']),sample(['blade','blaze','echo','full']),'tide'];
  }
 }
 const label=bonus?(r.zone===starZone?'截浪':'破镜')+' · '+a.name:a.charged?'落羽 · '+a.name:a.block&&en.heavy?(k==='parry'?'回羽反击':'截断重击'):a.name;
 r.latest=label+(lost?' −'+lost:'')+(heal?' · 回血 +'+heal:'')+(a.incoming?' · 受伤 −'+a.incoming:'')+(en.drain&&a.incoming?' · 羽势清空':'');
 return true;
}
export function choose(r:Run,id:string){
 if(r.phase!=='choice'||!r.picks.includes(id))return false;
 r.boosts.push(id);
 if(id==='tide')r.risks++;
 if(id==='spring')r.hp=min(r.max,r.hp+40);
 if(id==='dew'){r.max+=20;r.hp=min(r.max,r.hp+25)}
 if(id==='full')r.energy=3;
 r.wave++;openWave(r);return true;
}
export function recommend(r:Run){
 return r.hp<r.max*.78||r.picks[0]==='wall'?r.picks[0]:r.picks[1];
}
export function finish(s:State,rng:()=>number,at:number){
 const r=s.run;
 if(!r||!['won','lost','quit'].includes(r.phase))return null;
 const win=r.phase==='won',rewards=r.rewards??initialTarnRewards,drops:number[]=[];
 const preview=rewardPreview(rewards,r.zone,s.bonus>0,r.risks);
 const result:Result={win,quit:r.phase==='quit',zone:r.zone,wave:r.wave,risks:r.risks,turns:r.spent,at,
  first:win&&!s.wins[r.zone],base:win?preview.base:0,bonus:win?preview.bonus:0,risk:win?preview.risk:0,
  drops,extra:0,gain:0,luna:false};
 s.readyAt=at+rest;
 if(win){
  if(r.zone>=starZone)s.wins=allWins(s);
  s.wins[r.zone]++;
  if(result.bonus)s.bonus--;
  const n=preview.marks+Number(rng()<preview.chance/100);
  for(let j=0;j<n;j++){
   const missing=s.counts.map((v,i)=>!v?i:-1).filter(i=>i>=0);
   const id=missing.length&&s.miss>=3?missing[Math.floor(rng()*missing.length)]:Math.floor(rng()*6);
   const prev=s.counts[id];
   if(prev>=15)result.extra+=rewards.overflow;else s.counts[id]++;
   s.miss=prev&&missing.length?min(3,s.miss+1):0;
   if(!prev&&s.equipped.length<2)s.equipped.push(id);
   drops.push(id);
  }
  result.gain=result.base+result.bonus+result.risk+result.extra;s.coins+=result.gain;
  if(!s.owned.includes('luna')&&(total(s)>=rewards.lunaPity||rng()<rewards.lunaChance/100)){result.luna=true;s.owned.push('luna');s.aura='luna'}
 }
 s.last=result;s.log.unshift(result);s.log=s.log.slice(0,12);s.run=null;
 return result;
}
export type RosterPet=Companion&{id:string};
export type Profile=Journey&{log:Result[];lead:string;ally:string;zone:number};
export type Selection={equipped:number[];aura:string};
export type MenuCommand=({type:'wear'}&Selection)|{type:'buy';id:string;item:string;price:number;week:number;exchangeRevision?:number};
export function profile(s:State):Profile{
 const {bonus,day,week,counts,equipped,miss,owned,aura,used,coins,readyAt,log,lead,ally,zone}=s,wins=allWins(s);
 return {bonus,day,week,wins,counts,equipped,miss,owned,aura,used,coins,readyAt,log,lead,ally,zone};
}
export function wear(s:State,input:Selection){
 const {equipped,aura}=input;
 if(s.run||equipped.length>2||new Set(equipped).size!==equipped.length||
  equipped.some(i=>!Number.isInteger(i)||!seals[i]||!(s.counts[i]>0))||aura&&!s.owned.includes(aura))return false;
 s.equipped=equipped.slice();s.aura=aura;return true;
}
export function buy(s:State,input:Extract<MenuCommand,{type:'buy'}>,exchange=initialTarnExchange){
 const item=exchange.items.find(x=>x.id===input.item);
 if(!item||s.run||(input.exchangeRevision??0)!==exchange.revision||s.coins<item.price||item.price!==input.price||input.week!==s.week)return false;
 if(!permanent(item.id)){
  if((s.used[item.id]??0)>=item.limit)return false;
  s.used[item.id]=(s.used[item.id]??0)+1;
 }else{
  if(s.owned.includes(item.id))return false;
  s.owned.push(item.id);s.aura=item.id;
 }
 s.coins-=item.price;return true;
}
