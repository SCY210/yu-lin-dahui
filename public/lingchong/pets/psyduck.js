(function () {
  const LP=window.LingPets=window.LingPets||{};
  LP.psyduck={label:'可达鸭',name:'可达鸭',element:'水',voice:{pitch:620,type:'triangle'},egg:{shell:0xf8d373,spot:0xc9a76b,glow:0xffe6aa},
  hatchLine:'可达？……可达！原来你就是主人呀！',
  lines:{head:['可达……脑瓜里又有灵光了','主人，轻一点鸭'],belly:['可达！好痒！','肚子圆圆，不许笑鸭'],wing:['我在认真想刚才那球'],tail:['尾巴可不是球拍'],pet:['可达～好多了','再摸摸就不头痛了'],eat:['可达！还想再来一颗'],catch:['可达？接住了！','念力接球……哎呀！']},
  stageNotes:{baby:'幼年可达鸭：大头短身、宽大的扁嘴、小翅膀垂着，蹼足向前坐稳。',adult:'成年可达鸭：站起的梨形身子、三根黑毛、圆眼大嘴，两只手抱住脑袋发呆。',ascend:'哥达鸭形态：蓝色修长身躯、尖形头冠、红色额宝石，展开带蹼的利爪，长尾向后伸展。'},
    prepare(K,stage){return window.LingPetGLB.prepare(K,'psyduck',stage);},
    build(K,stage){return window.LingPetGLB.build(K,'psyduck',stage);}
  };
})();
