import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=f=>readFileSync('public/lingchong/'+f,'utf8');
const window={},ctx=vm.createContext({window});
for(const f of ['three.min.js','spirit-fx.js'])vm.runInContext(read(f),ctx,{filename:f});
const T=ctx.THREE??window.THREE,art=window.LingSkillArt;
const names={
    feifei:'ffStep ffVeil ffEase ffDream',
    darkfox:'darkClaw moonPursuit cinderStar ninefoldMirror',
    dijiang:'djTap djPair djTrio djDrum',
    bifang:'bfBeak bfWarn bfCinder bfSky',
    fuzhu:'fzMark fzFord fzReturn fzFlood',
    qinglong:'qlRipple qlRise qlReef qlSea',
    zhuque:'zqSpark zqSend zqCall zqSky',
    zhulong:'zlHour zlDay zlNight zlEclipse',
    qiongqi:'qqBite qqSnarl qqWing qqHunt',
    taowu:'twFang twRush twStand twLast',
    taotie:'ttSnap ttBite ttMeal ttFeast',
    xiezhi:'xzTap xzAsk xzMirror xzJudge',
    pixiu:'pxCoin pxStore pxHeal pxVault',
  qilin:'butt jade quake bliss',tiger:'swipe rend crouch storm',dragon:'claw scale roar thunder',duck:'peck lurk ambush feint',
  turtle:'slam shell coil mountain',phoenix:'basic plume cry rebirth',baize:'basic plume cry rebirth reveal siphon edict',kun:'flap soar swallow nine'
};
const at=new T.Vector3(-1.45,.82,.16),other=new T.Vector3(1.45,.67,0);
const build=(kind,move,o={})=>art.create(T,kind,move,o.reverse?other:at,o.reverse?at:other,o);
for(const page of ['arena.html','raid.html']){
  const html=read(page);
  assert.ok(html.includes('spirit-fx.js?v='+html.match(/kit\.js\?v=(\w+)/)[1]));
  new vm.Script(html.split('<script>').at(-1).split('</script>')[0]);
}
// 首领战同时有首领、护法和多只灵宠。群攻须按目标标注，不能让没被打中的灵宠做受击动作。
{
  const boss={},escort={},pet={},events=[];
  const model={boss,E:[escort],overFoe:p=>p===boss?'首领':'护法',overPet:()=>'灵宠',kick:()=>{},
    play:(_,action)=>events.push(action),float:(where,text)=>events.push(where+' '+text),
    chestOfPet:p=>p,flash:()=>events.push('受击光效')};
  const fn=read('raid.html').match(/  function showHit\([\s\S]*?\n  \}/)[0];
  const showHit=vm.runInNewContext('('+fn+')',model);
  const miss={damage:0,miss:true,missReason:'accuracy'},dodge={...miss,missReason:'dodge'};
  showHit(pet,boss,miss);
  showHit(pet,escort,dodge);
  showHit(boss,pet,miss,true);
  showHit(boss,pet,dodge,true);
  showHit(boss,pet,{damage:0,immune:true},true);
  showHit(boss,pet,{damage:12},true);
  assert.deepEqual(events,['灵宠 失手','dodge','护法 闪避','灵宠 首领失手','dodge','灵宠 闪避','灵宠 透明免伤','hurt','受击光效','灵宠 -12']);
}
for(const [kind,moves] of Object.entries(names))for(const move of moves.split(' ')){
  assert.ok(art.native(kind,move));
  for(const opts of [{n:3,tricked:true,heal:true,book:'break'},{miss:true,reverse:true},{scale:1.6}]){
    const fx=build(kind,move,opts);
    if(!fx){assert.ok(opts.miss);continue;}
    const {mesh,duration}=fx;
    assert.ok(mesh.userData.recycle&&duration>0&&duration<1.6);
    assert.ok(mesh.geometry.index.count<5000);
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    for(const t of [0,duration*.5,duration]){fx.step(t);assert.equal(mesh.material.uniforms.elapsed.value,t);}
    mesh.userData.recycle();
  }
}
// 这些灵宠与七灵共用招式编号，必须继续走自己的特效。
for(const [kind,move] of [['wolf','nine'],['leopard','storm'],['feiyue','cry'],['panda','coil'],['duck','laser'],['dragon','shenlei']])
  assert.equal(build(kind,move),null);
const count=(...args)=>build(...args).mesh.geometry.index.count;
for(const [kind,move,flag] of [['baize','edict',{book:'break'}],['baize','siphon',{heal:true}],['baize','plume',{book:'break'}],['duck','feint',{tricked:true}],['kun','swallow',{heal:true}],['tiger','storm',{n:3}]]){
  assert.ok(count(kind,move,flag)>count(kind,move));
  assert.equal(count(kind,move,{miss:true,...flag}),count(kind,move,{miss:true}));
}
// 白虎三段爪击只在命中时留下爪痕。复用几何时也要核对命中位置。
const storm=outcomes=>build('tiger','storm',{n:3,outcomes});
const partial=storm(['dodge','hit','hit']),geo=partial.mesh.geometry;
assert.equal(geo.index.count,count('tiger','storm',{n:2}));
partial.mesh.userData.recycle();
const shifted=storm(['hit','accuracy','hit']);
assert.notEqual(shifted.mesh.geometry,geo);
shifted.mesh.userData.recycle();
const againPartial=storm(['accuracy','hit','hit']);
assert.equal(againPartial.mesh.geometry,geo);
againPartial.mesh.userData.recycle();
// 同时施放不能串用时间值，退场后反方向出招复用旧几何。
const first=build('kun','nine'),second=build('kun','nine');
assert.notEqual(first.mesh,second.mesh);
first.step(.3);second.step(.1);
assert.equal(first.mesh.material.uniforms.elapsed.value,.3);
first.mesh.userData.recycle();
const again=build('kun','nine',{reverse:true,scale:1.6});
assert.equal(again.mesh.geometry,first.mesh.geometry);
assert.equal(again.mesh.material.uniforms.elapsed.value,0);
assert.equal(again.mesh.material.uniforms.direction.value,-1);
assert.equal(again.mesh.material.uniforms.size.value,1.6);
assert.equal(again.mesh.material.uniforms.startAt.value.x,other.x);
again.mesh.userData.recycle();second.mesh.userData.recycle();
art.clear();
assert.ok(count('qilin','bliss',{heal:true})>count('qilin','bliss'));
assert.equal(build('arceus','jade'),null);
assert.ok(count('zhuque','zqSky',{n:2})>count('zhuque','zqSky',{n:1}));
console.log(Object.keys(names).length+' 种灵宠、'+Object.values(names).join(' ').split(' ').length+' 个本命招式的轨迹、状态分支、左右站位及同名技能隔离通过');

// Moon art is opt-in from the duel/replay projection, not the standalone raid.
for(const move of ['basic','lull','mend','fullmoon']){
  assert.equal(build('moon',move),null);
  const normal=build('moon',move,{moon:true,outcomes:['hit']});
  const reduced=build('moon',move,{moon:true,reduced:true,outcomes:['hit']});
  assert.equal(normal.quiet,true);
  assert.equal(normal.guard,move==='mend');
  assert.ok(normal.mesh.geometry.index.count<=60*6);
  assert.ok(reduced.duration<=normal.duration);
  assert.equal(reduced.land,normal.land);
}
const moonArt=(move,opts)=>build('moon',move,{moon:true,...opts});
assert.ok(moonArt('lull',{weak:true,outcomes:['dodge']}).mesh.geometry.index.count>
  moonArt('lull',{weak:false,outcomes:['dodge']}).mesh.geometry.index.count);
const ward=moonArt('mend',{heal:true});
assert.ok(ward.mesh.geometry.index.count>moonArt('mend',{heal:false}).mesh.geometry.index.count);
const pos=ward.mesh.geometry.attributes.position.array;
assert.ok(pos.every((coord,i)=>i%3!==1||coord<0),'Moonward never rises into the eyes');
const full=opts=>moonArt('fullmoon',opts).mesh.geometry.attributes.anchor.array;
assert.ok(full({outcomes:['hit']}).some((v,i)=>i%2===0&&v===1));
assert.ok(full({outcomes:['accuracy']}).every((v,i)=>i%2!==0||v<1));

// 玄曜主动和被动都能命中，但主动要先展开镜阵。无命中段时仅开阵，不能借用前一击的轨迹。
const invoke=(move,opts={})=>build('darkfox',move,opts);
const reach=effect=>effect.mesh.geometry.attributes.anchor.array.some((v,i)=>i%2===0&&v===1);
const same=invoke('ninefoldMirror',{outcomes:['hit']});
assert.equal(same.guard,true);assert.equal(same.quiet,true);assert.equal(reach(same),true);
same.mesh.userData.recycle();
const counter=invoke('ninefoldMirror',{counter:true,outcomes:['hit']});
assert.ok(counter.land>0&&counter.land<same.land&&reach(counter));counter.mesh.userData.recycle();
assert.equal(reach(invoke('ninefoldMirror',{strike:false,outcomes:['hit']})),false);
assert.equal(reach(invoke('ninefoldMirror',{outcomes:['accuracy']})),false);
assert.equal(reach(invoke('ninefoldMirror',{counter:true,outcomes:['dodge']})),false);
for(const move of ['darkClaw','moonPursuit','cinderStar']){
  const ok=invoke(move,{outcomes:['hit']});
  assert.equal(ok.near,move!=='cinderStar');
  assert.ok(reach(ok));
  const {land,duration}=ok;ok.mesh.userData.recycle();
  for(const outcome of ['accuracy','dodge','immune']){
    const failed=invoke(move,{outcomes:[outcome]});
    assert.equal(reach(failed),false);
    failed.mesh.userData.recycle();
  }
  const short=invoke(move,{outcomes:['hit'],reduced:true});
  assert.equal(short.land,land);assert.ok(short.duration<=duration);
  assert.equal(build('feiyue',move),null);
  short.mesh.userData.recycle();
}
art.clear();
