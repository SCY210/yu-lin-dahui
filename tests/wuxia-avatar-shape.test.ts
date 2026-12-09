import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';

// 水墨江湖里头像是方角，戴头像框的头像外壳也是方的；某处单独把头像写成圆形而主题没跟上，
// 同一列表里就会方圆混杂（例如对局列表里没戴框的人是圆的）。
test('水墨江湖下，单独写成圆形的头像都有方角覆盖',()=>{
 const css=readdirSync('app').filter(f=>f.endsWith('.css')).map(f=>readFileSync('app/'+f,'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g,'');
 const rules=[...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map(m=>({selectors:m[1].split(',').map(s=>s.trim()),body:m[2]}));
 const round=new Set<string>(),squared=new Set<string>();
 for(const {selectors,body} of rules){
  const radius=body.match(/border-radius:([^;}]+)/)?.[1]?.trim();
  if(!radius)continue;
  for(const s of selectors){
   if(s.startsWith('.wuxia-theme ')){if(!/50%|999/.test(radius))squared.add(s.slice('.wuxia-theme '.length));continue}
   if(/avatar|portrait/.test(s)&&/50%|999/.test(radius)&&!/:|theme|^span\.avatar\.yf-frame$|^\.avatar$/.test(s))round.add(s);
  }
 }
 assert.ok(round.size>=5,'the scan still finds the round avatar rules');
 const missing=[...round].filter(s=>!squared.has(s));
 assert.deepEqual(missing,[],'add these to the 水墨江湖 square-corner rule in app/wuxia-theme.css');
});
