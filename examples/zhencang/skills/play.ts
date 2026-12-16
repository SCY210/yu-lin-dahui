import {fight,skillsAt,petMaxHp,petDefense,choose,seededRandom,skillDamageFactor,battleRulesVersion,elementsOf,petStats,artsFor,petArts,artEffect} from '../../../lib/domain/pet-battle-rules';
import {startDuel,duelWaitingFor,applyDuelMove,readySkills} from '../../../lib/domain/pet-duel-rules';
import {petCatalog,petInfo,isExclusivePet} from '../../../lib/domain/pet-catalog';
import {kit,config,getOrder} from './design';
const $=id=>document.getElementById(id);
const stages=['baby','adult','ascend'],me='zhencang',names=['幼崽','成年','化形'];
const foes=petCatalog.filter(p=>!isExclusivePet(p.id)&&p.id!==me);
let room,roll,history=[],seed=7211;
const stage=()=>stages[+$('tier').value],lv=()=>Math.min(5,+$('skill').value),books=()=>stage()==='ascend'?Math.max(0,+$('skill').value-5):0;
const active=i=>room.sides[i].pets[0];
function fighter(kind){
 const s=stage(),level=s==='baby'?5:20,max=petMaxHp(kind,s,level);
 const base=skillsAt(kind,s).filter(m=>m.id!=='rebirth').map(m=>m.id);
 const f={kind,stage:s,level,hp:max,max,petId:kind,name:petInfo(kind).label,defense:petDefense(kind,s,level),skills:Object.fromEntries(skillsAt(kind,s).map(m=>[m.id,lv()]))};
 if(books()){
  const spec=artsFor(kind).find(k=>['shenlei','wanjian','sanmei','xuanbing','budong'].includes(k));
  f.arts=kind===me&&books()===1?['pojun']:['pojun',spec].filter(Boolean);
  f.moves=[...base.slice(-(4-f.arts.length)),...f.arts];
  for(const a of f.arts)f.skills[a]=5
 }
 return f
}
function computer(){
 for(let n=0;duelWaitingFor(room)===1&&n<10;n++){
  const skill=choose(active(1),active(0),roll,battleRulesVersion).id;
  applyDuelMove(room,1,{type:'skill',skill})
 }
}
function begin(){
 for(const e of $('skill').options)e.disabled=Number(e.value)>5&&stage()!=='ascend';
 if(stage()!=='ascend'&&+$('skill').value>5)$('skill').value='5';
 history=[];roll=seededRandom((seed^0x85ebca6b)>>>0);
 room=startDuel([{playerId:'A',pets:[fighter(me)]},{playerId:'B',pets:[fighter($('foe').value)]}],seed);
 computer();draw()
}
function cast(id){
 if(room.end||!readySkills(room,0).some(m=>m.id===id))return;
 history.push(id);applyDuelMove(room,0,{type:'skill',skill:id});computer();draw()
}
function replay(orders){begin();for(const id of orders)cast(id)}
function draw(){
 const tier=+$('tier').value,actor=active(0),enemy=active(1),p=actor.zt||{},n=(p.r?3:0)+(p.w?3:0),tone=p.last;
 const art=$('img'+tier); $('image').hidden=!art; if(art)$('image').src=art.src;
 $('intro').textContent=names[tier]+' · 亲密 Lv.'+actor.f.level+'　风 / 雷';
 $('index').textContent='第 '+(room.sides[0].moves+1)+' 手';
 $('seed').textContent='局号 '+seed;
 $('undo').disabled=!history.length;
 const full=room.end;
 $('end').textContent=full?(full.winner===0?'震苍胜':'震苍负'):'';
 for(const [i,t] of [actor,enemy].entries()){
  $('hp'+i).textContent=t.hp+' / '+t.f.max;$('bar'+i).style.width=t.hp*100/t.f.max+'%';
  $('who'+i).textContent=i===0?'震苍':t.f.name;
 }
 $('elem').textContent=$('foe').value==='arceus'?(enemy.plate||'全系'):elementsOf(enemy.f.kind).join(' / ');
 $('guard').textContent=tier===2?'王域护体　'+(config.charges-(p.hits||0))+' / 3':'化形解锁王域护体';
 $('passive').textContent=tier===2?'前三段有效直击减伤 25%，秘术直击改为 60%。连击逐段扣除。':'普攻可收印。幼崽先用长风入律，再用叩云爪回气。';
 $('seals').innerHTML=Array.from({length:6},(_,i)=>{
  const w=i%2===0;return '<span class="'+(w?'cyan':'amber')+((w?p.w:p.r)?' on':'')+'">'+(w?'风':'雷')+'</span>'
 }).join('');
 const el=tone==='风'?'回岚 · 吸取实际伤害的 25%':'震岳 · 无视 40% 防御';
 $('mark').textContent=n+' / 6';
 $('command').textContent=n?el:'风雷六印';
 $('command').className=tone==='风'?'cyan':tone==='雷'?'amber':'';
 $('explain').textContent=n?'收印时消耗所有亮印，倍率增加 '+(n*.2/3).toFixed(2)+'。'+(tone==='风'?'回血不超过自身气血上限的 10%。':'护体和闪避仍生效。'):'风招、雷招各点亮同色三印。最后亮起的一色决定收印效果。';
 const ready=readySkills(room,0),moves=ready.map(x=>x.id);
 const chosen=actor.f.moves||kit.map(x=>x.id);
 $('moves').innerHTML='';
 for(const [i,m] of kit.entries()){
  if(!chosen.includes(m.id)&&!moves.includes(m.id))continue;
  const x=getOrder(p,m.id),e=x.element||'无',cd=actor.cd[m.id]||0,btn=document.createElement('button');
  btn.dataset.move=m.id;btn.disabled=!!full||!moves.includes(m.id);btn.className='move '+(e==='风'?'wind':e==='雷'?'bolt':'');
  let desc=i===1?'点亮三枚风印':i===2?'点亮三枚雷印':n?(tone==='风'?'收印回血':'收印破防'):i===0?'普攻 · 收印':'空印可提前出手';
  if(i===3&&tone)desc='收印 · '+(tone==='风'?'回岚':'震岳');
  btn.innerHTML='<small>'+(e==='无'?'无属性':e+'系')+'　'+(tier<i-1?names[i-1]+'解锁':cd?'还等 '+cd+' 手':m.cd?'冷却 '+m.cd:'无冷却')+'</small><b>'+m.name+'<em>×'+Number((x.amount*skillDamageFactor(lv(),battleRulesVersion,me)).toFixed(3))+'</em></b><span>'+desc+'</span>';
  btn.onclick=()=>cast(m.id);$('moves').append(btn)
 }
 for(const id of actor.f.arts||[]){
  const m=petArts[id],cd=actor.cd[id]||0,btn=document.createElement('button');
  btn.dataset.move=id;btn.disabled=!!full||!moves.includes(id);btn.className='move';
  btn.innerHTML='<small>'+m.element+'秘术　'+(cd?'还等 '+cd+' 手':'冷却 '+m.cd)+'</small><b>'+m.name+'</b><span>不点印，不收印</span>';
  btn.onclick=()=>cast(id);$('moves').append(btn)
 }
 if(books())$('passive').textContent+=' 对手携带'+enemy.f.arts.map(id=>petArts[id].name).join('、')+'。';
 if(books()===2&&!n)$('explain').textContent='此配招换下了长风入律，只能点亮三枚雷印。万剑归宗不点印。';
 const events=room.steps.map(s=>{
  const dmg=s.hits?.reduce((a,b)=>a+b.damage,0)||s.burn||0;
  const desc=s.stunned?'无法出招':dmg?'−'+dmg:s.hits?.some(h=>h.miss)?'落空':s.hits?.some(h=>h.immune)?'免疫':'';
  return '<li><span>'+(s.by?enemy.f.name:'震苍')+'</span><div>'+s.name+' <small>'+(s.note||'')+'</small></div><b>'+desc+(s.heal?' <i>+'+s.heal+'</i>':'')+'</b></li>'
 });
 $('log').innerHTML=events.reverse().join('')||'<li>震苍先手，选择一招开始。</li>';
 $('log').scrollTop=0;
 $('fast1').disabled=$('fast2').disabled=tier!==2||books()===2;
 $('index').textContent=full?'对局结束':'第 '+(room.sides[0].moves+1)+' 手';
}
for(const p of foes){
 const o=document.createElement('option');o.value=p.id;o.textContent=p.label;$('foe').append(o)
}
$('foe').value='jiuying';
for(const e of ['tier','skill','foe'])$(e).onchange=begin;
$('reset').onclick=begin;$('new').onclick=()=>{seed=(seed*1664525+1013904223)>>>0;begin()};
$('undo').onclick=()=>replay(history.slice(0,-1));
$('fast1').onclick=()=>replay(['zWind','zBolt','zOrder']);
$('fast2').onclick=()=>replay(['zBolt','zWind','zOrder']);
$('auto').onclick=()=>{
 if(room.end)begin();
 for(let n=0;n<60&&!room.end;n++)cast(choose(active(0),active(1),roll,battleRulesVersion).id)
};
begin();
