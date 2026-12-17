import {skillsAt,petMaxHp,petDefense,choose,seededRandom,skillDamageFactor,battleRulesVersion,elementsOf,artsFor,petArts,movesOf} from '../../../lib/domain/pet-battle-rules';
import {startDuel,duelWaitingFor,applyDuelMove,readySkills} from '../../../lib/domain/pet-duel-rules';
import {petCatalog,petInfo,isExclusivePet} from '../../../lib/domain/pet-catalog';
import {kit,config,getOrder,tide,water} from './design';
const $=id=>document.getElementById(id);
const X='xuanxiao',Z='zhencang',stages=['baby','adult','ascend'],names=['幼崽','成年','化形'];
const title=k=>k===X?'玄霄':k===Z?'震苍':petInfo(k)?.label||k;
const tier=()=>+$('tier').value,stage=()=>stages[tier()],lv=()=>Math.min(5,+$('skill').value),books=()=>tier()===2?Math.max(0,+$('skill').value-5):0;
let me=X,seed=7211,room,roll,history=[];
const active=i=>room.sides[i].pets[0],ready=i=>readySkills(room,i);
function fighter(kind){
 const s=stage(),level=tier()?20:5,max=petMaxHp(kind,s,level);
 const base=skillsAt(kind,s).filter(m=>m.id!=='rebirth').map(m=>m.id);
 const f={kind,stage:s,level,hp:max,max,petId:kind,name:title(kind),defense:petDefense(kind,s,level),skills:Object.fromEntries(base.map(id=>[id,lv()]))};
 if(books()){
  const spec=artsFor(kind).find(k=>['shenlei','wanjian','sanmei','xuanbing','budong'].includes(k));
  f.arts=books()===1?['pojun']:['pojun',spec].filter(Boolean);
  f.moves=[...base.slice(-(4-f.arts.length)),...f.arts];
  for(const a of f.arts)f.skills[a]=5
 }
 return f;
}
function computer(){
 for(let n=0;duelWaitingFor(room)===1&&n<60;n++){
  const skill=choose(active(1),active(0),roll,battleRulesVersion).id;
  applyDuelMove(room,1,{type:'skill',skill})
 }
}
function begin(){
 for(const e of $('skill').options)e.disabled=Number(e.value)>5&&tier()!==2;
 if(tier()!==2&&+$('skill').value>5)$('skill').value='5';
 $('oathMode').disabled=tier()!==2||![X,Z].includes($('foe').value);
 tide.gate=$('oathMode').disabled?0:+$('oathMode').value;
 history=[];roll=seededRandom((seed^0x85ebca6b)>>>0);
 room=startDuel([{playerId:'A',pets:[fighter(me)]},{playerId:'B',pets:[fighter($('foe').value)]}],seed);
 computer();draw()
}
function cast(id,paint=true){
 if(room.end||duelWaitingFor(room)!==0||!ready(0).some(m=>m.id===id))return false;
 history.push(id);applyDuelMove(room,0,{type:'skill',skill:id});computer();if(paint)draw();return true
}
function replay(orders){begin();for(const id of orders)cast(id,false);draw()}
function setupCard(i){
 $('card'+i).innerHTML='<div class="picture"><div class="symbol" id="symbol'+i+'"></div><img id="image'+i+'" alt=""><div class="tag">'+(i?'对手':'我方')+'</div><div class="ele" id="elem'+i+'"></div></div><div class="stats"><div class="row"><strong class="name" id="who'+i+'"></strong><span class="hp" id="hp'+i+'"></span></div><div class="meter"><div id="bar'+i+'"></div></div><div class="row"><div class="charges" id="dots'+i+'" aria-hidden="true"></div><span class="power" id="charge'+i+'"></span></div><p class="trait" id="trait'+i+'"></p></div>'
}
function drawCard(i){
 const p=active(i),k=p.f.kind,dragon=k===X,beast=k===Z;
 const pic=$('image'+i),sprite=pictures[k]?.[tier()];
 $('card'+i).classList.toggle('lion',!dragon);
 pic.hidden=!sprite;if(sprite&&pic.getAttribute('src')!==sprite)pic.src=sprite;
 $('symbol'+i).textContent=sprite?'':title(k)[0];
 $('who'+i).textContent=title(k);$('hp'+i).textContent=Math.max(0,p.hp)+' / '+p.f.max;
 $('bar'+i).style.width=Math.max(0,p.hp*100/p.f.max)+'%';
 $('elem'+i).textContent=k==='arceus'?(p.plate||'全系'):elementsOf(k).join(' / ');
 const q=p.yt||{},z=p.zt||{},n=dragon?(q.n||0):(z.w?3:0)+(z.r?3:0);
 const total=dragon?8:beast?6:0;
 $('dots'+i).innerHTML=Array.from({length:total},(_,j)=>{
  const wind=j<3,on=dragon?n>j:wind?z.w:z.r;
  return '<i class="'+(wind?'wind':'bolt')+(on?' on':'')+'"></i>'
 }).join('');
 $('charge'+i).textContent=dragon?'潮珠 '+n+' / 8':beast?'风雷印 '+n+' / 6':'亲密 '+p.f.level+' 级';
 let trait=tier()===2?(dragon?'潮轮减伤余 '+(2-(q.absorbed||0))+' 段':beast?'王域护体余 '+(3-(z.hits||0))+' 段':'对手由系统出招'):names[tier()]+' · 化形后解锁被动';
 if(dragon&&q.veil)trait+=' · 回澜护体';
 if(beast&&n)trait+=z.last==='风'?' · 收印回气':' · 收印破防';
 $('trait'+i).textContent=trait
}
function drawMove(m,all){
 const p=active(0),n=p.yt?.n||0,z=p.zt||{},own=(me===X?water:kit).find(a=>a.id===m.id),book=petArts[m.id];
 const btn=document.createElement('button');btn.className='move'+(book?' art':'');
 const cd=p.cd[m.id]||0;
 btn.dataset.move=m.id;
 btn.disabled=!!room.end||!all.includes(m.id);
 let power='',element='',desc=m.effect||'';
 if(own){
  let base=own.p;
  if(me===X){
   element=m.id==='yTap'?'普攻':m.id==='yWing'?'风系':'水系';
   if(m.id==='yTap'){desc=n>=3?'命中收三珠，倍率提高':'命中积一珠';if(n>=3)base+=.32}
   if(m.id==='yRain')desc='积三珠，最多八珠';
   if(m.id==='yWing')desc=n<2?'可出招，满两珠才回血护体':'耗两珠，回气 10%，下一击减伤 38%';
   if(m.id==='ySea'){base+=n*tide.per;desc=n===8?'收八珠，无视 33% 防御':'收回 '+n+' 珠，满八珠时破防'}
  }else{
   const o=getOrder(z,m.id);base=o.amount;element=o.element?o.element+'系':'普攻';
   if(o.cash)desc=o.n?(o.tone==='雷'?'收印，无视 40% 防御':'收印，吸取 25% 伤害回血'):'可空印出招';
   else desc=m.effect
  }
  power='×'+Number((base*skillDamageFactor(lv(),battleRulesVersion,me)).toFixed(3))
 }else if(book)element=(book.element||'')+'秘术';
 btn.innerHTML='<small>'+element+'　'+(cd&&btn.disabled?'还等 '+cd+' 手':m.cd?'冷却 '+m.cd:'无冷却')+'</small><b><i>'+power+'</i>'+m.name+'</b><span>'+desc+'</span>';
 btn.onclick=()=>cast(m.id);$('moves').append(btn)
}
function draw(){
 const p=active(0),e=active(1),full=room.end;
 const rival=[X,Z].includes(e.f.kind),sea=me===X?p:e,marks=sea.yt||{},seals=(me===X?e:p).zt||{};
 drawCard(0);drawCard(1);
 $('seed').textContent='规则 v'+battleRulesVersion+'　局号 '+seed;
 $('undo').disabled=!history.length;$('hint').disabled=!!full;
 $('auto').textContent=full?'同局自动重放':'自动打完';
 $('end').textContent=full?title(active(full.winner).f.kind)+'胜':'';
 $('turn').textContent=full?'此局已定':title(me)+'出招';
 $('index').textContent=names[tier()]+' · '+(full?'共 '+history.length+' 手':'第 '+(room.sides[0].moves+1)+' 手');
 $('oath').textContent=tide.gate?(marks.locks?'誓约已应':'断堤之誓'):rival&&tier()===2?'誓约关闭':'本命切磋';
 $('info').textContent=tide.gate?(marks.locks?'本局已截雷一次，下一击可正常结算。':'已收 '+3*(marks.count||0)+' / 6 印。累计六印或先用进攻秘术，玄霄将封住这一击。'):rival&&tier()===2?'本局关闭宿敌被动，双方常规护体仍生效。':tier()===2?'专属截雷只对化形震苍生效。':'只有双方同时化形，誓约才会发动。';
 const now=ready(0),avail=now.map(m=>m.id);
 const choices=movesOf(p.f);
 $('moves').replaceChildren();
 for(const m of [...choices,...now.filter(a=>!choices.some(b=>a.id===b.id))])drawMove(m,avail);
 const legend=me===X?'先积潮珠，留好回血和满潮破防的时机。':'先点亮风印或雷印。收印效果由最后点亮的颜色决定。';
 $('guide').textContent=(books()?'对手秘术　'+e.f.arts?.map(k=>petArts[k].name).join('、')+'。':'')+(full?'可退一手尝试其他选择，或换一局。':legend);
 const events=room.steps.map(s=>{
  const dmg=s.hits?.reduce((a,b)=>a+b.damage,0)||s.burn||0;
  const desc=s.stunned?'停手':dmg?'−'+dmg:s.hits?.some(h=>h.miss)?'落空':s.hits?.some(h=>h.immune)?'免疫':'';
  return '<li class="'+(s.by?'away ':'')+(s.note?.includes('断堤之誓')?'awake':'')+'"><span>'+title(active(s.by).f.kind)+'</span><div>'+(s.name||'状态')+'<small>'+(s.note||'')+'</small></div><b>'+desc+(s.heal?' <i>+'+s.heal+'</i>':'')+'</b></li>'
 });
 $('log').innerHTML=events.reverse().join('')||'<li style="display:block">我方先手，请选择一招。</li>';$('log').scrollTop=0
}
function switchSide(k){
 me=k;
 $('lion').setAttribute('aria-pressed',String(k===Z));$('dragon').setAttribute('aria-pressed',String(k===X));
 const other=k===Z?X:Z;
 $('foe').replaceChildren();
 for(const id of [other,...petCatalog.filter(p=>![X,Z].includes(p.id)&&!isExclusivePet(p.id)).map(p=>p.id)]){
  const o=document.createElement('option');o.value=id;o.textContent=title(id);$('foe').append(o)
 }
 $('foe').value=other;begin()
}
for(const k of ['tier','skill','foe','oathMode'])$(k).onchange=begin;
$('reset').onclick=begin;$('new').onclick=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;begin()};
$('undo').onclick=()=>replay(history.slice(0,-1));
$('dragon').onclick=()=>switchSide(X);$('lion').onclick=()=>switchSide(Z);
$('swap').onclick=()=>switchSide(me===X?Z:X);
function demo(early){
 $('tier').value=2;$('skill').value=1;$('oathMode').value=1;seed=7211;switchSide(Z);
 replay(early?['zWind','zOrder']:['zWind','zBolt','zOrder']);
 $('guide').textContent=early?'三印抢攻。第一次收三印能打出伤害，第二次收满累计六印时才触发誓约。':'六印齐收。风印加雷印达到六枚，玄霄截雷。可以退一手重选。'
}
$('example').onclick=()=>demo(false);$('early').onclick=()=>demo(true);
$('hint').onclick=()=>cast(choose(active(0),active(1),seededRandom((seed+history.length)>>>0),battleRulesVersion).id);
$('auto').onclick=()=>{
 if(room.end)begin();
 for(let n=0;n<150&&!room.end;n++){
  const id=choose(active(0),active(1),seededRandom((seed+history.length)>>>0),battleRulesVersion).id;
  if(!cast(id,false))throw Error('当前招式不在可用列表中')
 }
 draw()
};
setupCard(0);setupCard(1);switchSide(X);
