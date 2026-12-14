import assert from 'node:assert/strict';
import test from 'node:test';
import {splitStoryLine,storyShot} from '../app/pet-story-illustration';
import {storyNodes} from '../lib/domain/pet-story-script';

test('剧情插画只用当前地点和确切在场人物，不加载后面的场景或角色',()=>{
 assert.deepEqual(storyShot({chapter:1,node:'shore'}),{scene:'shore',place:'落羽潭 · 苇岸',cast:[]});
 assert.deepEqual(storyShot({chapter:3,node:'desk'}).cast,['ruan']);
 assert.equal(storyShot({node:'court-first',chapter:3}).scene,'court');
 assert.equal(storyShot({chapter:6,node:'final-shore'}).scene,'dawn');
 assert.deepEqual(storyShot({chapter:6,node:'final-shore'}).cast,['ruan','cen','wen','qi']);
});

test('原文字句保留：直接对白有名签，纸上引文不被误读成说话',()=>{
 const line=storyNodes['archive-gate'].lines[0],parts=splitStoryLine('archive-gate',line,0);
 assert.ok(parts);
 assert.equal(parts.speaker,'cen');
 assert.equal(parts.quote,'「它沉在哪一侧？」');
 assert.equal(parts.before+parts.quote+parts.after,line);
 assert.match(parts.after,/「羽债，不得兑换」/);
 assert.equal(splitStoryLine('forge',storyNodes.forge.lines[0],0),null);
 assert.equal(splitStoryLine('bridge',storyNodes.bridge.lines[1],1)?.speaker,'wen');
 assert.equal(splitStoryLine('paid-cost-w',storyNodes['paid-cost-w'].lines[1],1)?.speaker,'qi');
});
