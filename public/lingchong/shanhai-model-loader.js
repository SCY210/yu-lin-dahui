/* 山海、生肖造型按需加载；其它灵宠不会下载这两套资源。 */
(function () {
  'use strict';
  const kinds = new Set(['qinglong','zhuque','zhulong','qiongqi','taowu','taotie','xiezhi','pixiu']);
  const batches=[
    [['lanternmouse'],'lantern-mouse','asc-mouse'],
    [['qingliox','wakingtiger','dewrabbit','raindragon'],'zodiac-batch1','asc-springs'],
    [['incensesnake','emberhorse','cloudsheep','thundermonkey'],'zodiac-batch2','asc-summer'],
    [['dawnrooster','nightdog','springpig'],'zodiac-batch3','asc-winter'],
  ];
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
    if(!zodiacScripts.has(file))zodiacScripts.set(file,script('zodiac/'+file+'.js?v=20261216z1')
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
      for(const id of batch[0])window.LingZodiacVisual.register(id);
    })().catch(error=>{zodiacBatches.delete(batch);throw error}));
    await zodiacBatches.get(batch);
  }
  window.LingShanhaiModel = {
    has: kind => kinds.has(kind) || zodiac.has(kind),
    isZodiac: kind => zodiac.has(kind),
    ensure(kind) {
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
