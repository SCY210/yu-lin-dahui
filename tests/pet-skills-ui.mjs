import assert from 'node:assert/strict';
import {build} from 'esbuild';import {mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import React,{act} from 'react';import renderer from 'react-test-renderer';

// 技能与秘术 (app/pet-skills.tsx): levels and the next level's cost in 悟道丹, locked moves, 秘术 to learn (grown only),
// which one is carried, and buying 悟道丹 in the 商店; each button opens the confirmation for the right action.
mkdirSync('.test-output',{recursive:true});
await build({stdin:{contents:"export {PetSkillPanel,WisdomCard} from './app/pet-skills.tsx'; export {default as Studio} from './app/pet-studio';",resolveDir:resolve('.'),loader:'ts'},outfile:'.test-output/pet-skills-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react-dom','react-test-renderer'],loader:{'.css':'empty'},logLevel:'warning'});
const {PetSkillPanel,WisdomCard,Studio}=await import(pathToFileURL(resolve('.test-output/pet-skills-ui.mjs')).href);
const prior=globalThis.IS_REACT_ACT_ENVIRONMENT;globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):n?.children?.map(text).join('')??'';
let ui;const opened=[];const open=(title,action,payload,fields,map,note)=>opened.push({title,action,payload,fields,map,mapped:map(payload),note});
const buttons=()=>ui.root.findAllByType('button'),button=s=>buttons().find(b=>text(b).includes(s)),page=()=>text(ui.toJSON());
const skill=id=>ui.root.findByProps({'data-skill':id});
const spend=id=>skill(id).findByProps({className:'pk-spend'});
const effect=id=>text(skill(id).findByProps({className:'pk-effect'}));
const cooling=id=>text(skill(id).findByProps({className:'pk-cool'}));
const learning=(held,pets)=>({wisdom:{name:'悟道丹',price:30,held,limit:60},owner:false,pets});
try{
 const fox={id:'f1',kind:'fire',stage:'adult'};
 await act(()=>{ui=renderer.create(React.createElement(PetSkillPanel,{pet:fox,learning:learning(5,{f1:{skills:{foxfire:5,spark:2,sanmei:2},arts:['sanmei'],artOn:'sanmei',equipped:['sanmei']}}),open,busy:false}))});
 assert.ok(page().includes('储物戒里有 5 颗悟道丹'));
 assert.ok(page().includes('狐火 Lv.5')&&page().includes('伤害 +22%')&&page().includes('已满级'),page());assert.ok(page().includes('每级伤害和回复 +5.5%'),'the growth of this kind is said (v22)');
 assert.ok(page().includes('火星 Lv.2'));assert.ok(text(skill('ember')).includes('浴火火系冷却 4化形解锁回复 10% 气血，下一击 ×2'),'a locked move shows what it does and when it opens');assert.ok(page().includes('浴火')&&page().includes('化形解锁'),'locked moves greyed with the stage that opens them');
 assert.equal(spend('spark').props['aria-label'],'修炼火星到 Lv.3，需 2 颗悟道丹');
 assert.equal(skill('ember').findAllByType('button').length,0);
 assert.equal(skill('foxfire').findAllByType('button').length,0);
 assert.equal(cooling('basic'),'无冷却');
 await act(()=>spend('spark').props.onClick());
 assert.deepEqual(opened.at(-1).mapped,{petId:'f1',skill:'spark'});assert.equal(opened.at(-1).action,'petSkillUp');assert.match(opened.at(-1).note,/用 2 颗悟道丹，把火星从 Lv.2 修炼到 Lv.3/);
 assert.ok(page().includes('三昧真火 Lv.2')&&text(skill('sanmei')).includes('已带'));
 await act(()=>spend('pojun').props.onClick());assert.deepEqual(opened.at(-1).mapped,{petId:'f1',art:'pojun'});assert.equal(opened.at(-1).action,'petArtLearn');
 assert.ok(!page().includes('玄冰封'),'只列本系和通用秘术');
 assert.ok(page().includes('烬痕火系')&&cooling('scrollAsh')==='冷却 4'&&page().includes('共 17 颗悟道丹'));
 assert.ok(page().includes('不动明王、揽岳、流沙阵、漱玉、反震甲、镜花水月只能选一本'));
 assert.ok(page().includes('刚克巧，巧克守，守克刚'),'三势说明');
 assert.equal(spend('sanmei').props.disabled,false);
 assert.equal(spend('sanmei').props['aria-label'],'修炼三昧真火到 Lv.3，需 3 颗悟道丹');
 const jump=async name=>{
  const b=button(name);await act(()=>b.props.onClick());
  assert.equal(b.props['aria-pressed'],true);
  assert.equal(ui.root.findByProps({id:b.props['aria-controls']}).props.hidden,false);
  assert.equal(buttons().filter(x=>x.props['aria-pressed']===true).length,1);
 };
 await jump('常规秘术');await jump('九卷秘术');await jump('本命招式');
 assert.equal(opened.length,2,'分组切换不发指令');
 // learnt both: a grown pet switches which one it carries; too few pills: the buttons say so
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:learning(1,{f1:{skills:{sanmei:2,pojun:1},arts:['sanmei','pojun'],artOn:'sanmei',equipped:['sanmei']}}),open,busy:false})));
 await act(()=>button('换成这个').props.onClick());assert.deepEqual(opened.at(-1).mapped,{petId:'f1',art:'pojun'});assert.equal(opened.at(-1).action,'petArtEquip');
 assert.ok(spend('sanmei').props.disabled);
 assert.equal(spend('sanmei').props['aria-label'],'修炼三昧真火到 Lv.3，需 3 颗悟道丹，有 1 颗');
 assert.match(text(spend('sanmei')),/还差 2 颗/);
 assert.match(page(),/斗法结算 · 以大欺小.*不看招式等级.*胜利灵兽币折扣.*每高满 3 级.*30 个百分点.*3–5 级 70%.*6–8 级 40%.*9–11 级 10%.*12 级及以上为 0/);
 // 携带技能: four at most; from v25 换技能 picks all four, 普通攻击 among them (or not)
 const choices=[{id:'basic',name:'抓挠'},{id:'spark',name:'火星'},{id:'foxfire',name:'狐火'},{id:'ember',name:'浴火'},{id:'sanmei',name:'三昧真火'},{id:'pojun',name:'破军'}];
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{...fox,stage:'ascend'},learning:learning(1,{f1:{skills:{},arts:['sanmei','pojun'],artOn:'sanmei',equipped:['sanmei'],carried:['basic','foxfire','ember','sanmei'],choices}}),open,busy:false})));
 assert.ok(page().includes('携带技能 4/4'));
 assert.deepEqual(ui.root.findByProps({className:'pk-slots'}).findAllByType('b').map(text),['抓挠','狐火','浴火','三昧真火']);
 assert.ok(text(skill('pojun')).includes('已学')&&!skill('pojun').props['data-carried'],'a 秘术 left out says so');
 await act(()=>button('换技能').props.onClick());
 assert.equal(opened.at(-1).action,'petLoadout');assert.deepEqual(opened.at(-1).mapped,{petId:'f1',moves:['basic','foxfire','ember','sanmei']});
 assert.deepEqual(opened.at(-1).fields[0].options.map(o=>o[1]),['抓挠','火星','狐火','浴火','三昧真火（秘术）','破军（秘术）']);
 assert.match(opened.at(-1).note,/最多带 4 个技能/);assert.match(opened.at(-1).note,/普通攻击也可以换掉/);
 const map=opened.at(-1).map;
 assert.throws(()=>map({moves:[]}),/至少选一个/);
 assert.throws(()=>map({moves:choices.slice(0,5).map(c=>c.id)}),/最多选 4 个/);
 assert.throws(()=>map({moves:['basic','scrollHold','scrollSand']}),/只能选一本/);
 assert.throws(()=>map({moves:['pojun','scrollHold','scrollWave']}),/最多带 2 个秘术/);
 assert.deepEqual(map({petId:'f1',moves:['foxfire','ember','sanmei','scrollWave']}),{petId:'f1',moves:['foxfire','ember','sanmei','scrollWave']});
 const zl={id:'zl',kind:'zhulong',stage:'ascend'};
 const renderZl=arts=>act(()=>ui.update(React.createElement(PetSkillPanel,{pet:zl,learning:learning(9,{zl:{skills:{sanmei:3},arts}}),open,busy:false})));
 await renderZl([]);
 assert.ok(!page().includes('三昧真火'));
 assert.match(page(),/移晷 Lv.1无属性.*启明 Lv.1水系.*闭晦 Lv.1水系.*日月同辉 Lv.1水系/);
 assert.match(page(),/水系和通用的可以学.*玄冰封水系/);
 await act(()=>spend('xuanbing').props.onClick());assert.deepEqual(opened.at(-1).mapped,{petId:'zl',art:'xuanbing'});
 await renderZl(['sanmei']);assert.match(page(),/三昧真火 Lv.3火系刚势冷却 4已学.*改系前已学 · 可继续使用.*玄冰封水系/);
 // 白虎的技能面板和学习确认都要显示第 35 版实际倍率。
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'t',kind:'tiger',stage:'adult'},learning:learning(9,{t:{skills:{},arts:[],artOn:null,equipped:[]}}),open,busy:false})));
 assert.ok(page().includes('减伤 20% 一回合，与护体、御势取高。下次出招首个命中段 ×1.5'));
 assert.ok(!page().includes('两回合受伤减半，下一击 ×1.6'));
 assert.ok(page().includes('伤害 ×1.7，无视防御')&&page().includes('伤害 ×2.38，无视防御'));
 await act(()=>spend('shenlei').props.onClick());
 assert.equal(opened.at(-1).mapped.art,'shenlei');
 assert.match(opened.at(-1).note,/×1\.7，无视防御.*×2\.38，无视防御/);
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'cat',kind:'pearlcat',stage:'ascend'},
  learning:learning(9,{cat:{skills:{pearlTwins:2},arts:[]}}),open,busy:false})));
 assert.match(page(),/珠影回爪 · 机制说明.*40%.*×0\.60.*不占出手/);
 assert.match(effect('pearlWall'),/直击伤害减少 35%/);
 assert.match(effect('pearlTwins'),/每次伤害 ×0\.75/);
 assert.match(effect('pearlTide'),/伤害 ×1\.55.*改为 ×1\.90/);
 assert.equal(skill('pearlWall').findAllByProps({className:'pk-spend'}).length,0);
 assert.ok(spend('pearlTwins'));assert.ok(spend('pearlTide'));
 assert.match(page(),/逆潮珠和醒珠 · 已激活.*超过你气血上限的 45%.*醒珠：/);
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'cat',kind:'pearlcat',stage:'ascend'},
  learning:learning(9,{cat:{skills:{},arts:['pojun'],carried:['basic','pearlTwins','pojun','pearlTide']}}),open,busy:false})));
 assert.match(page(),/珠影回爪 · 机制说明.*40%.*逆潮珠和醒珠 · 未激活/);
 // 月相按实际携带的三招和宗主调校显示，幼崽或未配齐时不作生效承诺。
 const rabbit=(stage,carried,studio)=>act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'rabbit',kind:'moon',stage},
  learning:{...learning(9,{rabbit:{skills:{},arts:[],carried}}),studio},open,busy:false})));
 await rabbit('baby');assert.match(page(),/化形后，同时携带清辉/);
 await rabbit('ascend');assert.match(page(),/月相 · 机制说明.*清辉印.*月华印.*×1\.85/);
 await rabbit('ascend',['basic','lull','mend','pojun']);assert.match(page(),/未激活。需同时携带清辉/);
 await rabbit('ascend',undefined,{revision:2,edits:{'moon/fullmoon':{replace:false,power:2}},arts:{}});
 assert.match(page(),/满月倍率已调校/);assert.ok(!page().includes('×1.85'));
 // 万象石板的转系不改变可学秘术；阶段和配招影响本场的破障。
 for(const [stage,burst,guard] of [['baby','1.3',13],['adult','1.32',18],['ascend','1.5',25]]){
  await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'a',kind:'arceus',stage},learning:learning(9,{a:{skills:{jade:3},arts:[]}}),open,busy:false})));
  const guide=text(ui.root.findByProps({'aria-label':'五方创世碑'}));
  assert.ok(guide.includes('首次命中伤害 ×'+burst)&&guide.includes('减伤 '+guard+'%'),guide);
  assert.ok(page().includes('万象石板 Lv.3')&&!page().includes('宇宙力量'));
  if(stage!=='baby')assert.ok(page().includes('土系和通用的可以学'));
 }
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'a',kind:'arceus',stage:'ascend'},learning:learning(9,{a:{skills:{},arts:['pojun'],carried:['butt','bliss','quake','pojun']}}),open,busy:false})));
 assert.ok(page().includes('也不要求携带万象石板'));
 // 化形白泽的旧被动位换成可修炼的主动大招。
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'b',kind:'baize',stage:'ascend'},learning:learning(9,{b:{skills:{reveal:5,siphon:4,edict:2},arts:[]}}),open,busy:false})));
 for(const name of ['照骨 Lv.5','归元印 Lv.4','万象天诛 Lv.2','伤害 +40%','观微','减少 15%','伤害提高 35%','60%'])assert.ok(page().includes(name),name);
 assert.ok(!page().includes('瑞兽不灭')&&!page().includes('昆仑神火'));
 await act(()=>spend('edict').props.onClick());
 assert.equal(opened.at(-1).mapped.skill,'edict');
 // 修炼只比较当前等级和下一级，攻击按每段基础倍率，守招不能借用下一击或会心倍率。
 const training=async(kind,id,{level=1,edits={},arts=[],stage='ascend'}={})=>{
  await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'demo',kind,stage},
   learning:{...learning(10,{demo:{skills:{[id]:level},arts}}),studio:{revision:1,arts:{},edits}},open,busy:false})));
  await act(()=>spend(id).props.onClick());
  const dialog=opened.at(-1);
  assert.equal(dialog.action,'petSkillUp');assert.deepEqual(dialog.mapped,{petId:'demo',skill:id});
  return dialog.note;
 };
 assert.match(await training('pearlcat','basic'),/基础伤害 ×1\.00 → ×1\.04/);
 assert.match(await training('pearlcat','pearlTwins'),/连击 2 次，每击 ×0\.75 → ×0\.78/);
 assert.match(await training('pearlcat','pearlTide'),/基础伤害 ×1\.55 → ×1\.61，自身气血不高于一半时 ×1\.90 → ×1\.98/);
 const customTide=await training('pearlcat','pearlTide',{edits:{'pearlcat/pearlTide':{replace:false,power:1.5}}});
 assert.match(customTide,/×1\.50（不变）/);assert.doesNotMatch(customTide,/一半|1\.65|1\.90/);
 const quake=await training('qilin','quake');
 assert.match(quake,/基础伤害 ×1\.50 → ×1\.54.*用 1 颗悟道丹.*地鸣从 Lv\.1 修炼到 Lv\.2/);
 assert.doesNotMatch(quake,/伤害 \+|000000/);
 assert.match(await training('qilin','quake',{level:2}),/×1\.54 → ×1\.58/);
 assert.match(await training('qilin','bliss'),/回复气血上限的 15% → 15\.375%/);
 assert.match(await training('qilin','jade'),/额外回复气血上限的 0% → 0\.75%/);
 assert.doesNotMatch(await training('tiger','crouch'),/伤害|×/);
 assert.match(await training('tiger','storm'),/连击 3 次，每击 ×0\.60 → ×0\.62/);
 assert.match(await training('duck','ambush'),/上一招落空时，伤害 ×1\.80 → ×1\.89，否则仍为 ×1/);
 assert.match(await training('qilin','quake',{edits:{'qilin/quake':{replace:false,power:1.2,power5:1.21}}}),/×1\.2 → ×1\.2025/);
 assert.match(await training('qilin','quake',{edits:{'qilin/quake':{replace:false,power:1.9}}}),/×1\.90（不变）/);
 assert.match(await training('qilin','bliss',{edits:{'qilin/bliss':{replace:false,heal:0}}}),/本级效果不变/);
 const replaced=await training('duck','ambush',{edits:{'duck/ambush':{replace:true,power:.4,power5:.8,hits:2,trigger:'hit',chance:80,bonus:.6,heal:10,heal5:14}}});
 assert.match(replaced,/连击 2 次，每击 ×0\.40 → ×0\.50.*命中时.*80% 几率追加一击 ×0\.6.*11%/);
 assert.doesNotMatch(replaced,/落空|1\.80/);
 assert.match(await training('qilin','pojun',{arts:['pojun']}),/×1\.84 → ×1\.96，会心几率 25% → 30%.*用 2 颗悟道丹/);
 assert.match(await training('dijiang','wanjian',{arts:['wanjian'],edits:{'art/wanjian':{replace:false,power:.45,power5:1.25}}}),/连击 4 次，每击 ×0\.45 → ×0\.65/);
 assert.match(await training('turtle','budong',{arts:['budong'],stage:'adult'}),/回复气血上限的 18% → 21%/);
 assert.match(await training('qilin','scrollWave',{arts:['scrollWave']}),/×0\.88 → ×0\.98.*回响一次 ×1\.34/);
 assert.match(await training('dijiang','scrollGoose',{arts:['scrollGoose']}),/连击 2 次，每击 ×0\.72 → ×0\.80.*任一击.*回响/);
 assert.match(await training('fire','scrollAsh',{arts:['scrollAsh']}),/×2\.63 → ×2\.88.*上一招确实回了血.*×3\.63/);
 // 宗主调校不是在原招前拼一段更新日志：普通成员看到当前值，确认修炼时看到下一级。
 const adjusted=async(kind,edits,stage='ascend',skills={})=>act(()=>ui.update(React.createElement(PetSkillPanel,{
  pet:{id:'demo',kind,stage},learning:{...learning(10,{demo:{skills,arts:[]}}),studio:{revision:1,arts:{},edits}},open,busy:false})));
 await adjusted('dijiang',{'dijiang/soar':{replace:false,power:1},'dijiang/swallow':{replace:false,power:1.5,cool:2},
  'dijiang/nine':{replace:false,power:1.8,power5:2.4,heal:5,heal5:15,cool:3},'art/wanjian':{replace:false,power:.45,power5:1.25}});
 assert.match(text(skill('soar')),/回风舞 Lv.1风系/);assert.equal(effect('soar'),'伤害 ×1，躲开对方下一次攻击');
 assert.match(text(skill('swallow')),/和鸣 Lv.1风系/);assert.equal(effect('swallow'),'伤害 ×1.5，回复造成伤害一半的气血');assert.equal(cooling('swallow'),'冷却 2');
 assert.match(text(skill('nine')),/天山鼓震 Lv.1风系/);assert.equal(effect('nine'),'伤害 ×1.8，回复气血上限的 5%');assert.equal(cooling('nine'),'冷却 3');
 assert.doesNotMatch(page(),/原招说明|数值以调整为准|宗主调整 ·|抢先出手|伤害 ×(?:0\.6|1\.3|1\.7)(?!\d)/);
 const row=ui.root.findAllByType('li').find(n=>text(n).startsWith('天山鼓震'));
 await act(()=>row.findByType('button').props.onClick());
 assert.equal(opened.at(-1).mapped.skill,'nine');assert.match(opened.at(-1).note,/基础伤害 ×1\.80 → ×1\.95，回复气血上限的 5% → 7\.5%，冷却 3/);
 await act(()=>spend('wanjian').props.onClick());
 assert.match(opened.at(-1).note,/Lv.1：连击 4 次，每次伤害 ×0.45；修炼到 Lv.5：连击 4 次，每次伤害 ×1.25/);
 await adjusted('arceus',{'arceus/jade':{replace:false,power:1.35}});
 assert.match(page(),/召唤石碑攻击一次，伤害 ×1.35/);assert.doesNotMatch(page(),/×0.85/);
 await adjusted('baize',{'baize/siphon':{replace:false,drain:0}});
 assert.doesNotMatch(page(),/归元印吸血|损失气血的 60%/);
 await adjusted('fuzhu',{'fuzhu/veil':{replace:false,cool:1}},'adult');assert.doesNotMatch(page(),/霜镜/);
 await adjusted('fuzhu',{'fuzhu/veil':{replace:false,cool:1}});assert.match(page(),/霜镜/);
 // 宗主调校和制作器经统一确认框提交，名称、概率和血线均是战斗可执行的数值。
 const panel=async(tab,studio)=>act(()=>ui.update(React.createElement(Studio,{key:tab,tab,studio,open,busy:false,close:()=>{}})));
 const label=prefix=>ui.root.findAllByType('label').find(n=>text(n).startsWith(prefix));
 const input=async(prefix,value)=>act(()=>label(prefix).findByType('input').props.onChange({target:{value:String(value),valueAsNumber:value}}));
 const select=async(prefix,value)=>act(()=>label(prefix).findByType('select').props.onChange({target:{value}}));
 const submit=async()=>act(()=>ui.root.findByType('form').props.onSubmit({preventDefault(){}}));
 await panel('native',{revision:2,edits:{},arts:{}});
 await input('初始倍率',2.45);await input('满级倍率',3.3);await submit();
 assert.equal(opened.at(-1).action,'petSkillDesign');
 assert.deepEqual(opened.at(-1).mapped,{type:'edit',kind:'baize',skill:'edict',revision:2,rule:{replace:false,power:2.45,power5:3.3}});
 await select('招式','passive');await input('观微回血',36);await submit();
 assert.equal(opened.at(-1).mapped.values.immuneHeal,36);
 await panel('new');
 await input('秘术名称','落霞印');await select('可学五行','火');await select('触发条件','low');await input('气血门槛',45);await input('触发概率',85);await input('追加一击',.7);
 await submit();
 const made=opened.at(-1).mapped;
 assert.equal(made.type,'create');assert.equal(made.rule.chance,85);assert.equal(made.rule.threshold,45);assert.equal(made.rule.bonus,.7);
 const custom='art_'+'a'.repeat(32);
 const studio={revision:1,arts:{[custom]:{...made.rule,active:true,name:made.name,element:made.element}},edits:{}};
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:{...learning(10,{f1:{skills:{},arts:[]}}),studio},open,busy:false})));
 assert.ok(page().includes('落霞印 · 自制')&&page().includes('追加一击 ×0.7')&&page().includes('85%'));
 await act(()=>spend(custom).props.onClick());
 assert.equal(opened.at(-1).mapped.art,custom);
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:{...learning(10,{f1:{skills:{},arts:[]}}),studio:{...studio,arts:{[custom]:{...studio.arts[custom],active:false}}}},open,busy:false})));
 assert.ok(!page().includes('落霞印'),'停用秘术不可学习');
 // 各只只列本系及通用的卷，不靠固定展示列表绕过权限。普通/宗主同一确认流程。
 const seen=new Set();
 for(const [kind,specific] of [['fire','scrollAsh'],['tiger','scrollRift'],['turtle','scrollSand'],['zhulong','scrollJade'],['dijiang','scrollGoose']]){
  for(const owner of [true,false]){
   const cfg={...learning(7,{x:{arts:[],skills:{}}}),owner};
   const props={pet:{id:'x',kind,stage:'adult'},learning:cfg,open,busy:false};
   await act(()=>ui.update(React.createElement(PetSkillPanel,props)));
   await jump('九卷秘术');
   const ids=ui.root.findAllByProps({'data-scroll':'nine'}).map(n=>n.props['data-skill']);
   assert.deepEqual(ids.sort(),['scrollMountain','scrollHold','scrollWave','scrollBell',specific].sort());
   for(const id of ids)seen.add(id);
   assert.match(text(skill(specific)),/可学/);assert.equal(spend(specific).props.disabled,false);
   await act(()=>spend(specific).props.onClick());assert.deepEqual(opened.at(-1).mapped,{petId:'x',art:specific});
   await act(()=>ui.update(React.createElement(PetSkillPanel,{...props,busy:true})));
   assert.equal(spend(specific).props.disabled,true);
  }
 }
 assert.equal(seen.size,9);
 // 三势秘术单独一组（v67），按本系列出。
 await jump('三势秘术');
 assert.deepEqual(ui.root.findAllByProps({'data-scroll':'stance'}).map(n=>n.props['data-skill']).sort(),['stancePierce','stanceUnbind','stanceBreath'].sort(),'帝江是风系');
 assert.match(text(skill('stanceBreath')),/风系守势冷却 4/);assert.match(text(skill('stancePierce')),/风系巧势冷却 4/);
 await adjusted('turtle',{'turtle/coil':{replace:false,cool:0}},'adult');assert.equal(cooling('coil'),'无冷却');
 assert.match(effect('coil'),/中毒 3 回合/);assert.doesNotMatch(effect('coil'),/冷却/);
 // a baby: two moves, no 秘术 yet
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'b',kind:'water',stage:'baby'},learning:learning(9,{b:{skills:{},arts:[],artOn:null,equipped:[]}}),open,busy:false})));
 assert.ok(page().includes('成年以后才能学'));assert.ok(!button('学习'));
 // 谱尼魂印单列为被动，没有修炼或携带按钮；普通主动招式与秘术仍可升级。
 await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:{id:'p',kind:'puni',stage:'ascend'},learning:learning(20,{p:{skills:{},arts:[],equipped:[],carried:['basic','roar','regen','thunder'],choices:[]}}),open,busy:false})));
 const souls=ui.root.findByProps({'aria-label':'七道被动魂印'});assert.equal(souls.findAllByType('li').length,7);assert.equal(souls.findAllByType('button').length,0);assert.ok(text(souls).includes('不占四个主动技能位'));assert.ok(page().includes('圣灵魔闪光 Lv.1'));
 await act(()=>ui.unmount());
 // the 商店 card: buy several at once at the price shown
 const data={treasureShop:{balance:0,petBalance:100,pets:{battle:{learning:learning(58,{})}}}};
 await act(()=>{ui=renderer.create(React.createElement(WisdomCard,{data,open,busy:false}))});
 assert.ok(page().includes('持有 58 颗'));await act(()=>button('买下').props.onClick());
 assert.equal(opened.at(-1).action,'petWisdomBuy');assert.equal(opened.at(-1).fields[0].max,2,'room for two more');assert.deepEqual(opened.at(-1).mapped,{quantity:2,expectedPrice:30});
 await act(()=>ui.update(React.createElement(WisdomCard,{data:{treasureShop:{balance:0,petBalance:100,pets:{battle:{learning:learning(60,{})}}}},open,busy:false})));assert.ok(button('最多存 60 颗').props.disabled);
 await act(()=>ui.unmount());
 // 悟道丹也可以在技能页面买到（2026-12-16 用户）：「修炼与五行」那一行的「买」，同一个购买；点它不展开那一栏
 {const fox={id:'f1',kind:'fire',stage:'adult'},mine={f1:{skills:{foxfire:5},arts:[],artOn:null,equipped:[]}};
  await act(()=>{ui=renderer.create(React.createElement(PetSkillPanel,{pet:fox,learning:learning(2,mine),open,busy:false,balance:100}))});
  const buy=()=>ui.root.findByProps({className:'pk-buy'});assert.equal(text(buy()),'买');
  let stopped=0;await act(()=>buy().props.onClick({preventDefault(){stopped++},stopPropagation(){stopped++}}));assert.equal(stopped,2,'不展开「修炼与五行」');
  assert.equal(opened.at(-1).action,'petWisdomBuy');assert.equal(opened.at(-1).fields[0].max,3,'按囊中灵兽币：100 只够 3 颗');assert.deepEqual(opened.at(-1).mapped,{quantity:3,expectedPrice:30});
  assert.ok(page().includes('上面点「买」，或在商店里买'));
  await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:learning(2,mine),open,busy:false,balance:10})));assert.equal(text(buy()),'灵兽币不够');assert.ok(buy().props.disabled);
  await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:learning(60,mine),open,busy:false,balance:100})));assert.equal(text(buy()),'已存满');assert.ok(buy().props.disabled);
  // 没给余额（别处用的技能面板）就不显示
  await act(()=>ui.update(React.createElement(PetSkillPanel,{pet:fox,learning:learning(2,mine),open,busy:false})));assert.equal(ui.root.findAllByProps({className:'pk-buy'}).length,0);
  await act(()=>ui.unmount());}
 console.log('PASS pet skills ui: levels and costs, locked moves, 秘术 to learn and carry, too few pills, babies, buying 悟道丹 in the shop and on the skill page');
}finally{globalThis.IS_REACT_ACT_ENVIRONMENT=prior}
