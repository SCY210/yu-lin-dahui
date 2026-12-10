(function () {
  const LP=window.LingPets=window.LingPets||{};
  LP.fairy={label:'皮皮',name:'皮皮',element:'风',voice:{pitch:2000,type:'sine'},egg:{shell:0xffc7d8,spot:0xb9849a,glow:0xffdfec},
    hatchLine:'皮～皮！月亮把我送到你身边啦！',
    lines:{head:['皮皮～','卷卷毛要轻轻摸哦'],belly:['软乎乎，暖乎乎！','嘻～好痒呀'],wing:['小翅膀也想飞到月亮上'],tail:['尾巴卷卷，机缘满满'],pet:['皮～最喜欢你啦','今晚一起看月亮吧'],eat:['啊呜～甜甜的月亮味'],catch:['皮皮接住啦！','这一球送到月亮上！']},
    stageNotes:{baby:'皮宝宝形态：星形小身子、宽大的褐色耳朵、短手短脚，没有翅膀。',adult:'皮皮形态：粉色圆肚子、尖尖的褐色耳端、额前卷毛、小翅膀和卷尾巴。',ascend:'皮可西形态：身形长高、耳朵向两侧伸长，展开三尖翅膀，四肢和卷尾更舒展。'},
    prepare(K,stage){return window.LingPetGLB.prepare(K,'fairy',stage);},
    build(K,stage){return window.LingPetGLB.build(K,'fairy',stage);}
  };
})();
