(function () {
  const pets = window.LingPets = window.LingPets || {};
  pets.arceus = {
    label:'阿尔宙斯', name:'阿尔宙斯', element:'土', voice:{pitch:485,type:'sine'},
    egg:{shell:0xf2eee6,spot:0xbda249,glow:0xffe6a3},
    hatchLine:'金轮轻鸣，阿尔宙斯已在你身前落蹄。',
    lines:{
      head:['它低下头，额前的金纹泛起微光。'],belly:['腰间的金轮随呼吸轻轻起伏。'],
      wing:['它抬起前蹄，稳稳地接住了你的手。'],tail:['长尾扫过，带起一阵清风。'],
      pet:['它靠近半步，静静陪在你身边。'],eat:['它俯首接过灵果。'],catch:['它轻踏一步，接住了来球。']
    },
    stageNotes:{baby:'幼态阿尔宙斯，头部较大，颈腿短些。',adult:'成年阿尔宙斯，四蹄稳立，腰间金轮舒展。',ascend:'化形阿尔宙斯，颈部昂起，抬起前蹄，仍保留原形。'},
    prepare(K,stage){return window.LingPetGLB.prepare(K,'arceus',stage);},
    build(K,stage){return window.LingPetGLB.build(K,'arceus',stage);}
  };
})();
