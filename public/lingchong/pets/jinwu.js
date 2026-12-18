/* 金乌 · 三阶造型各自加载。两只灵宠同场复用同一个关节和材质模块。 */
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
    await window.LingRegalia.prepare(K,'jinwu',stage,light);
  }

  LP.jinwu = {
    label: '金乌', name: '金乌', element: '火',
    voice: { pitch: 1180, type: 'triangle' },
    egg: { shell: 0x231c2c, spot: 0xffc23d, glow: 0xffd56a },
    hatchLine: '呀——！一颗小太阳从蛋里滚出来，原来是驮着日轮的小乌鸦。',
    lines: {
      head: ['呀！', '别把我当乌鸦，我是金乌', '头顶的金羽要摸顺'],
      belly: ['肚子暖得像晒过太阳', '咯咯，别戳', '三只脚站得最稳'],
      wing: ['翅膀一扇，满场金光', '扑扑！热身完毕'],
      tail: ['尾羽尖尖是金的', '别拽，会烫手'],
      pet: ['呀……好舒服', '主人比日头还暖'],
      eat: ['啄！好甜', '嗝～冒了一点金光'],
      catch: ['接住啦！三脚稳稳的', '这球亮得像太阳'],
      win: ['金乌当空！', '主人好厉害！'],
      night: ['Zzz…（日轮暗成一枚小月亮）']
    },
    stageNotes: {
      baby: '幼崽 · 圆滚滚的小黑乌，三只小金脚，脑后跟着一颗小日头。',
      adult: '成年 · 玄羽镶金，三足立定，背后日轮放出十二道金芒。',
      ascend: '化形 · 双翼高举，日轮外燃起一圈火羽，金冠羽迎风扬起。'
    },
    prepare,
    build(K,stage,options){return window.LingRegalia.build(K,'jinwu',stage,{compact,...options});}
  };
})();
