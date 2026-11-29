import {test} from 'node:test';
import assert from 'node:assert/strict';
import {christmasAt} from '../lib/christmas';
import {festivePreviewTime} from '../lib/festive';
import {DEFAULT_THEME,brandTheme} from '../lib/theme-brand';

// docs/CHRISTMAS.md: the decorations run for all of December in Madrid time.
test('the Christmas season is December in Madrid, with Christmas Eve and Christmas Day marked',()=>{
 assert.equal(christmasAt(Date.UTC(2026,10,30,22,30)),null,'23:30 on 30 November in Madrid is still November');
 assert.equal(christmasAt(Date.UTC(2026,10,30,23,30))?.phase,'advent','00:30 on 1 December in Madrid is December');
 assert.deepEqual(christmasAt(Date.UTC(2026,11,6,11)),{phase:'advent',day:6});
 assert.deepEqual(christmasAt(Date.UTC(2026,11,24,11)),{phase:'eve',day:24});
 assert.deepEqual(christmasAt(Date.UTC(2026,11,25,11)),{phase:'day',day:25});
 assert.deepEqual(christmasAt(Date.UTC(2026,11,31,11)),{phase:'after',day:31});
 assert.equal(christmasAt(Date.UTC(2026,11,31,23,30)),null,'00:30 on 1 January in Madrid is over');
});

test('a preview date shows the decorations early',()=>{
 const now=Date.UTC(2026,10,28,12);
 assert.equal(christmasAt(festivePreviewTime('2026-12-24',now)!)?.phase,'eve');
 assert.equal(christmasAt(festivePreviewTime('on',now)!)?.day,1);
 for(const bad of [null,'','yes','2026-12-24T00:00'])assert.equal(festivePreviewTime(bad,now),null);
});

test('水墨江湖 is the default theme; a device that chose the classic one keeps it',()=>{
 assert.equal(DEFAULT_THEME,'wuxia');
 for(const value of [undefined,'','blue','__proto__'])assert.equal(brandTheme(value),'wuxia');
 assert.equal(brandTheme('classic'),'classic');assert.equal(brandTheme('wuxia'),'wuxia');
});
