import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=(file:string)=>readFileSync(new URL('../app/'+file,import.meta.url),'utf8');

// 线上用的是私有版本的 app/layout.tsx（docs/PRIVATE_RELEASES.md），只挂在公共 layout 上的样式和组件不会上线。
test('水墨特效样式和点按灵气挂在主题容器上，线上的私有 layout 也能带上',()=>{
 const theme=source('visual-theme.tsx');
 assert.match(theme,/import '\.\/xiuxian-fx\.css'/);
 assert.match(theme,/import SpiritTouch from '\.\/spirit-touch'/);
 assert.match(theme,/<SpiritTouch\/><ChristmasLayer\/><SpringLayer\/><FestivalLayers\/>\{children\}/);
});

// docs/CHRISTMAS.md：圣诞季装饰同样挂在主题容器上，样式由组件自己引入。
test('圣诞季的下雪和 html.xmas 类挂在主题容器上，线上也能带上',()=>{
 assert.match(source('visual-theme.tsx'),/import \{ChristmasLayer\} from '\.\/christmas'/);
 assert.match(source('christmas.tsx'),/import '\.\/christmas\.css'/);
 assert.match(source('club-app.tsx'),/<ChristmasHero\/><SpringHero\/><FestivalHeroes\/><\/div>/,'the hero decorations sit inside the home heading');
 assert.match(source('visual-theme.tsx'),/import \{SpringLayer\} from '\.\/spring-festival'/);
 assert.match(source('spring-festival.tsx'),/import '\.\/spring-festival\.css'/);
 assert.match(source('visual-theme.tsx'),/import \{FestivalLayers\} from '\.\/festivals'/);
 assert.match(source('festivals.tsx'),/import '\.\/festivals\.css'/);
});

test('点按灵气被挂了两份时只有一份响应',()=>{
 const touch=source('spirit-touch.tsx');
 assert.match(touch,/if\(mounted\+\+\)return/);
});
