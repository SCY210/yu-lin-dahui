/* 山海、生肖造型按需加载；其它灵宠不会下载这两套资源。 */
(function () {
  'use strict';
  const kinds = new Set(['qinglong','zhuque','zhulong','qiongqi','taowu','taotie','xiezhi','pixiu']);
  const batches=[
    [['lanternmouse'],'lantern-mouse','asc-mouse'],
    [['qingliox','wakingtiger','dewrabbit'],'zodiac-batch1','asc-springs'],
    [['incensesnake'],'zodiac-batch2','asc-summer'],
    [['dawnrooster','nightdog','springpig'],'zodiac-batch3','asc-winter'],
  ];
  const horse='emberhorse';
  const recast=new Map([['raindragon','pets/raindragon'],['cloudsheep','zodiac/cloud-sheep'],['thundermonkey','zodiac/thunder-monkey'],['dawnrooster','zodiac/dawn-rooster']]);
  const growth=new Set(['cloudsheep', 'dawnrooster', 'raindragon', 'thundermonkey']);
  const zodiac = new Map(batches.flatMap(batch=>batch[0].map(kind=>[kind,batch])));
  const zodiacScripts=new Map(), zodiacBatches=new Map(), loaded=new Map();
  let common;
  function script(src) {
    return new Promise((ok, no) => {
      const node = document.createElement('script');
      node.src = src; node.onload = ok; node.onerror = error => { node.remove(); no(error); };
      document.head.appendChild(node);
    });
  }
  function zodiacScript(file){
    if(!zodiacScripts.has(file))zodiacScripts.set(file,script('zodiac/'+file+'.js?v='+(file==='zodiac-kit'?'20261216r3':file==='runtime'?'20261217growth1':'20261216z1'))
      .catch(error=>{zodiacScripts.delete(file);throw error}));
    return zodiacScripts.get(file);
  }
  async function ensureZodiac(kind){
    if(window.LingPets?.[kind])return;
    const batch=zodiac.get(kind);
    if(!zodiacBatches.has(batch))zodiacBatches.set(batch,(async()=>{
      await zodiacScript('zodiac-kit');
      await Promise.all([zodiacScript(batch[1]),zodiacScript('asc-kit'),zodiacScript('runtime')]);
      await zodiacScript(batch[2]);
      for(const id of batch[0])if(id!=='dawnrooster'||!window.LingPets?.dawnrooster)window.LingZodiacVisual.register(id);
    })().catch(error=>{zodiacBatches.delete(batch);throw error}));
    await zodiacBatches.get(batch);
  }
  window.LingShanhaiModel = {
    has: kind => kinds.has(kind) || kind === horse || recast.has(kind) || zodiac.has(kind),
    isZodiac: kind => kind === horse || recast.has(kind) || zodiac.has(kind),
    ensure(kind) {
      // 流焰马单独加载。其余夏组灵宠仍共用原批次，后完成的请求不能覆盖马的注册。
      if (kind === horse) {
        if (window.LingPets?.emberhorse) return Promise.resolve();
        if (!loaded.has(kind)) loaded.set(kind,script('pets/emberhorse.js?v=20261216fire1').then(()=>{
          if (!window.LingPets?.emberhorse) throw Error('流焰马未完成加载');
        }).catch(error=>{loaded.delete(kind);throw error}));
        return loaded.get(kind);
      }
      if (recast.has(kind)) {
        if (loaded.has(kind)) return loaded.get(kind);
        if (window.LingPets?.[kind] && kind!=='dawnrooster') return Promise.resolve();
        if (!loaded.has(kind)) loaded.set(kind,(kind==='raindragon'||kind==='dawnrooster'?Promise.resolve():zodiacScript('zodiac-kit'))
          .then(()=>script(recast.get(kind)+'.js?v='+(growth.has(kind)?'20261217growth1':kind==='cloudsheep'?'20261217fidelity3':'20261217fidelity1')))
          .then(()=>{if(!window.LingPets?.[kind])throw Error('生肖实装未加载：'+kind)})
          .catch(error=>{loaded.delete(kind);if(kind==='dawnrooster')return ensureZodiac(kind);throw error}));
        return loaded.get(kind);
      }
      if (zodiac.has(kind)) return ensureZodiac(kind);
      if (!kinds.has(kind) || window.LingPets?.[kind]) return Promise.resolve();
      if (!loaded.has(kind)) {
        common ??= script('mythic.js?v=20261213myth2').catch(error => { common = undefined; throw error; });
        loaded.set(kind, common.then(() => script('pets/' + kind + '.js?v=20261213plush1'))
          .catch(error => { loaded.delete(kind); throw error; }));
      }
      return loaded.get(kind);
    },
  };
})();
