/* 山海灵兽按需加载；其它灵宠不会下载这套造型。 */
(function () {
  'use strict';
  const kinds = new Set(['qinglong','zhuque','zhulong','qiongqi','taowu','taotie','xiezhi','pixiu']);
  const loaded = new Map();
  let common;
  function script(src) {
    return new Promise((ok, no) => {
      const node = document.createElement('script');
      node.src = src; node.onload = ok; node.onerror = no;
      document.head.appendChild(node);
    });
  }
  window.LingShanhaiModel = {
    has: kind => kinds.has(kind),
    ensure(kind) {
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
