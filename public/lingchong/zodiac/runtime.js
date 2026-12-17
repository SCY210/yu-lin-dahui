/* 十二辰造型接入。只改表现；幼崽、化形直接使用已完成的网格。 */
(function(w){
'use strict';
const figures={
 lanternmouse:['lanternMouse',0xb99c75,0x29716c,0xf5c17a,1.08,1.14,1.19],
 qingliox:['qingliOx',0x91bbb0,0x548875,0xc0dcb5,1.15,1.12,1.15],
 wakingtiger:['wakingTiger',0xd1a664,0x836044,0xf2bb68,1.08,1.16,1.18],
 dewrabbit:['dewRabbit',0xd1e4ec,0x688db5,0xa5d4eb,1.03,1.16,1.12],
 raindragon:['rainDragon',0x75b9bc,0x3e7d86,0xa8e4ed,1.07,1.14,1.19],
 incensesnake:['incenseSnake',0xcc8274,0x7d4239,0xed9b63,1.08,1.15,1.15],
 emberhorse:['emberHorse',0xc18a6b,0x823e3f,0xee985a,1.04,1.19,1.16],
 cloudsheep:['cloudSheep',0xd4cce1,0x998ba6,0xe9d2b8,1.15,1.12,1.13],
 thundermonkey:['thunderMonkey',0xc3a17e,0x6a8bab,0xa6cde2,1.08,1.16,1.15],
 dawnrooster:['dawnRooster',0xd8ad68,0xa5613e,0xf9cb74,1.03,1.18,1.15],
 nightdog:['nightDog',0x8e9eb3,0x445470,0xb6c4df,1.10,1.16,1.17],
 springpig:['springPig',0xd4a39c,0xa96a72,0xf3c2a3,1.14,1.13,1.17],
};
// 每个物种按需加载一个新模型包；失败时仍能显示原造型。
const replacements=Object.freeze({"qingliox":{"file":"qingli-ox-ascend.js","version":"20261217growth1"},"incensesnake":{"file":"incense-snake-ascend.js","version":"20261217growth1"},"dewrabbit":{"file":"dew-rabbit-ascend.js","version":"20261217growth1"},"lanternmouse":{"file":"lantern-mouse-adult.js","version":"20261217growth1"},"nightdog":{"file":"night-dog-ascend.js","version":"20261217growth1"},"wakingtiger":{"file":"waking-tiger-ascend.js","version":"20261217growth1"},"springpig":{"file":"spring-pig-ascend.js","version":"20261217growth1"}});
const loads=new Map();
const replacementBase=typeof document!=='undefined' && document.currentScript?.src ? new URL('.',document.currentScript.src) : null;
function register(kind){
 if(!Object.hasOwn(figures,kind))throw Error('未知生肖造型：'+kind);
 const [base,shell,spot,glow,sx,sy,sz]=figures[kind];
 const source=w.LingPets?.[base],appearance=w.ZodiacAscended?.[base];
 if(!source||!appearance)throw Error('生肖造型尚未加载：'+kind);
 const replacement=replacements[kind];
 const supports=stage=>!!replacement && (replacement.stage?stage===replacement.stage:['baby','adult','ascend'].includes(stage));
 const active=stage=>supports(stage) && typeof w.LingZodiacRecast?.[kind]==='function';
 const prepareReplacement=async(K,stage)=>{
  if(!supports(stage)||!replacementBase)return;
  if(!active(stage)){
   if(!loads.has(kind)){
    const task=new Promise((ok,no)=>{
     const node=document.createElement('script');
     node.src=new URL(replacement.file+'?v='+(replacement.version||'20261217fidelity1'),replacementBase);
     const stop=setTimeout(()=>fail(new Error('新造型加载超时')),8000);
     const fail=error=>{clearTimeout(stop);node.onload=node.onerror=null;node.remove();no(error);};
     node.onload=()=>{
      if(!active(stage)){fail(new Error('新造型未注册'));return;}
      clearTimeout(stop);node.onload=node.onerror=null;ok();
     };
     node.onerror=()=>fail(new Error('新造型加载失败'));
     document.head.appendChild(node);
    }).catch(()=>{loads.delete(kind);});
    loads.set(kind,task);
   }
   await loads.get(kind);
  }
  if(active(stage))try{await w.LingZodiacRecast[kind].prepare?.(K,stage);}catch(e){notReady.add(stage);return;}
  notReady.delete(stage);
 };
 const notReady=new Set();
 const replacedForms=new Set();
 const notes={
  lanternmouse:{adult:'银蓝长鬃沿背扬起，弯尾高悬六角灯。',ascend:'肩背生出金缘雷绡，六角灯随尾尖晃动。'},
  dewrabbit:{adult:'双耳舒展开来，水绡沿着肩背向后飘。'},
  incensesnake:{adult:'颈扇渐宽，鳞间长出一对如意金卷。'},
 };
 const note=(stage,fallback)=>replacedForms.has(stage)?(notes[kind]?.[stage]||fallback):fallback;
 w.LingPets[kind]={
  ...source, egg:{shell,spot,glow},
  ...(replacement?{prepare:prepareReplacement}:{}),
  stageNotes:{
   ...source.stageNotes,
   get adult(){return note('adult',replacedForms.has('adult')?'成年长出独立体态和轮廓。':'沿用幼崽的轮廓，长开身形与四肢。');},
   get ascend(){return note('ascend',source.stageNotes?.ascend);},
  },
  build(K,stage,options={}){
   if(!['baby','adult','ascend'].includes(stage))throw Error('未知生肖形态');
   let model, replaced=false;
   if(active(stage)&&!notReady.has(stage))try{model=w.LingZodiacRecast[kind](K,stage,options);replaced=!!model;}catch(e){/* use shipped model */}
   if(!model)model=source.build(K,stage==='adult'?'baby':stage,options);
   if(replaced)replacedForms.add(stage);else replacedForms.delete(stage);
   const {g,head}=model;
   if(stage==='adult'&&!replaced){
    // 同源成年：四肢和身体拉长，头占比收紧。逐轴缩放不移动各脚的着地点。
    g.scale.x*=sx;g.scale.y*=sy;g.scale.z*=sz;head.scale.multiplyScalar(.94);
    model.modelHeight*=sy;model.centerY*=sy;model.frameY*=sy;g.updateMatrixWorld(true);
   }
   const run=model.update,act=model.bookMotion,release=g.userData.dispose;
   let released=false;
   g.userData.dispose=()=>{
    if(released)return;released=true;
    // 舞台会后来挂上球拍和受惊提示，不属于网格材质图集。
    const geo=new Set(),mats=new Set();
    for(const node of [model.racket,model.stars])node?.traverse(o=>{
     if(o.isMesh){geo.add(o.geometry);for(const mat of [].concat(o.material))if(mat!==K.outlineMat)mats.add(mat);}
    });
    geo.forEach(o=>o.dispose());mats.forEach(o=>o.dispose());release?.();
   };
   model.update=(now,dt,state={})=>{
    if(model.bookBusy||state.act==='lunge'){
     run(now,dt,{...state,prototype:model.bookBusy||state.prototype,act:state.act==='lunge'?'cast':state.act});
    }else run(now,dt,state);
   };
   model.bookMotion=action=>act(base==='lanternMouse'&&!replaced?({look:'sniff',signature:'stand'}[action]||action):action);
   g.userData.zodiacForm=stage;g.userData.zodiacKind=kind;
   return model;
  },
 };
}
w.LingZodiacVisual={register,revision:'20261217growth1'};
})(window);
