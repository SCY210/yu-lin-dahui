(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.pikachu = {
    label:'皮卡丘', name:'皮卡丘', element:'雷', voice:{pitch:1560,type:'sine'},
    egg:{shell:0xffdc62,spot:0x9e6641,glow:0xffe9a1},
    hatchLine:'一对小耳朵钻出蛋壳，皮丘举着爪子向你问好。',
    lines:{
      head:['皮卡！耳朵轻轻抖了两下。'],belly:['它笑着把两只小爪搭在你手上。'],
      wing:['小爪碰了碰你，脸颊蹦出一星电光。'],tail:['闪电形的尾巴摇了摇。'],
      pet:['它蹭了蹭你的手心。'],eat:['它抱住灵果，小口小口吃了起来。'],catch:['它尾巴一扬，飞快接住了球。']
    },
    stageNotes:{baby:'皮丘形态，宽大的尖耳、黑色颈纹和小巧尾巴。',adult:'皮卡丘形态，红脸颊、长耳朵和闪电形尾巴。',ascend:'雷丘形态，卷耳、奶油色肚皮和金色闪电长尾。'},
    prepare(K,stage){return window.LingPetGLB.prepare(K,'pikachu',stage);},
    build(K,stage){return window.LingPetGLB.build(K,'pikachu',stage);}
  };
})();
