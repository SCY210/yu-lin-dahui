import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stillFrameDocument} from '../app/avatar-frame';
import * as tiger from '../app/avatar-frames/zodiac-tiger';
import * as trident from '../app/avatar-frames/abyss-trident';

// 静止头像框画成一张共享的 SVG 图片（app/avatar-frame.tsx），代替每个头像里几千个 SVG 节点。
test('静止头像框图片自带样式、渐变和外壳规则，头像尺寸规则换成图片尺寸（图片是头像的 140%）',()=>{
 const doc=stillFrameDocument('zodiac-tiger',tiger,'back',false);
 assert.match(doc,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100">/);
 assert.ok(doc.includes('<defs>'+tiger.defs+'</defs>'),'gradients and filters travel inside the image');
 assert.ok(doc.includes('<g class="yf-frame yf-zodiac-tiger">'+tiger.back+'</g>'),'the art keeps the .yf-<id> ancestor its rules expect');
 assert.ok(doc.includes('*{animation-play-state:paused!important}'),'a still frame never moves');
 assert.ok(!/@container/.test(doc));
 assert.ok(doc.includes('@media (max-width:56px)')&&doc.includes('@media (max-width:89.6px)'),'40px and 64px avatars become 56px and 89.6px images');
 assert.ok(!stillFrameDocument('zodiac-tiger',tiger,'back',false).includes('wuxia-theme"'));
 assert.match(stillFrameDocument('abyss-trident',trident,'front',true),/viewBox="0 0 100 100" class="wuxia-theme">/,'水墨江湖 picks its square variant inside the image');
 assert.ok(stillFrameDocument('abyss-trident',trident,'front',true).includes(trident.front));
});
