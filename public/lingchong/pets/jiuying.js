/* 九婴 · 三阶造型各自加载。两只灵宠同场复用同一个关节和材质模块。 */
(function () {
  'use strict';
  const LP=window.LingPets=window.LingPets||{};
  const host=typeof document==='object'?document:null;
  const src=host?.currentScript?.src;
  const compact=host?.querySelector?.('script[src*="shanhai.js"]')?.dataset?.compact==='true'
    ||!!host?.querySelector?.('script[src*="tarn-stage.js"]');
  async function prepare(K,stage,light=compact){
    if(!window.LingRegalia){
      if(!window.LingRegaliaTask)window.LingRegaliaTask=new Promise((ok,no)=>{
        const script=host.createElement('script');
        script.src=src?new URL('../regalia.js?v=20261216sun1',src).href:'/lingchong/regalia.js?v=20261216sun1';
        script.onload=()=>window.LingRegalia?ok():no(new Error('造型未就绪'));
        script.onerror=()=>{script.remove();no(new Error('造型未加载'));};
        host.head.appendChild(script);
      }).finally(()=>{delete window.LingRegaliaTask;});
      await window.LingRegaliaTask;
    }
    await window.LingRegalia.prepare(K,'jiuying',stage,light);
  }
  const COUNT={baby:3,adult:6,ascend:9};
  const elements=stage=>Array.from({length:COUNT[stage]||0},(_,i)=>i%2?'火':'水');
  LP.jiuying = {
    label: '九婴', name: '九婴', element: '水火',
    voice: { pitch: 980, type: 'triangle' },
    egg: { shell: 0x3b2a5e, spot: 0x4fb4ff, glow: 0xff7a4a },
    hatchLine: '哇——哇——蛋里先传出三声啼哭，三个小脑袋一齐探了出来。',
    lines: {
      head: ['左边那个是我，右边那个也是我', '摸哪个头？都要摸！', '水头凉凉，火头暖暖'],
      belly: ['肚子只有一个，大家抢着吃', '咯咯咯好痒', '盘起来最舒服'],
      wing: ['小鳍一扇一扇', '左鳍是水，右鳍是火'],
      tail: ['尾巴卷卷，别拽', '尾鳍一半冰一半火'],
      pet: ['呜……好舒服', '每个头都要轮到哦'],
      eat: ['啊呜！我先吃！', '让火头先尝尝烫不烫', '嗝～嗝～嗝～'],
      catch: ['三个头一起接，稳！', '接住啦！'],
      win: ['九首齐鸣！', '主人好厉害！'],
      night: ['Zzz…（几个头靠在一起睡着了）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的盘身上探出三个小脑袋，两蓝一红，哭声像婴儿。',
      adult: '成年 · 盘身生出六颈，水首张着鳍耳，火首扬着焰鬃，交替排开。',
      ascend: '化形 · 九首如扇展开，身后一轮金环，嵌着水火九珠。'
    },
    headCount: stage => COUNT[stage] || 0,
    headElements: elements,
    prepare,
    build(K,stage,options){return window.LingRegalia.build(K,'jiuying',stage,{compact,...options});}
  };
})();
