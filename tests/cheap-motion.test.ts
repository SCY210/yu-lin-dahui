import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';

// 一直循环的动画只许动 transform 和 opacity，由显卡直接处理。动颜色、阴影、背景位置、滤镜或描边的话，
// 手机每一帧都要重画，一屏几处就会占满一个核心（docs/PERFORMANCE_BUDGET.md「装饰动画」）。
const cheap=new Set(['transform','opacity','translate','scale','rotate','visibility','animation-timing-function']);
/** 只在少数时候出现，或者面积很小、换写法会改变样子的。新增前先量一遍。 */
const allowed=new Set(['app/app-loading.css al-swing','app/avatar-fire.css al-seal-crackle','app/avatar-fire.css al-seal-struck','app/bond.css bond-shimmer','app/bounty-effects.css fx-strike','app/christmas.css xmas-lights','app/realm-badge.css rb-draw','app/tournament-bracket.css draw-pulse']);
test('循环动画不让手机每一帧重画',()=>{
 const found:string[]=[];
 for(const name of readdirSync('app').filter(file=>file.endsWith('.css'))){
  const css=readFileSync('app/'+name,'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  for(const [,key,body] of css.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)/g)){
   if(!new RegExp('animation[^;}]*\\b'+key+'\\b[^;}]*infinite').test(css))continue;
   const costly=[...body.matchAll(/[{;]\s*([\w-]+)\s*:/g)].map(m=>m[1]).filter(property=>!cheap.has(property));
   if(costly.length)found.push('app/'+name+' '+key);
  }
 }
 assert.deepEqual(found.filter(item=>!allowed.has(item)),[]);
});
test('徽章、连胜头像和奖牌里会动的部件各占一层，不在同一张 svg 里面转',()=>{
 for(const file of ['app/realm-badge.tsx','app/avatar.tsx'])assert.ok(!/<(g|path|circle|line|ellipse|rect)[^>]*className="(rb-o|rb-orbit|rb-breathe|rb-pl|af-swords|af-bagua|al-vortex|af-beam)/.test(readFileSync(file,'utf8')),file);
 assert.match(readFileSync('app/ranking-podium.tsx','utf8'),/<\/svg><span className="rp-medal-face"><i className="rp-medal-shine"\/>/);
});
