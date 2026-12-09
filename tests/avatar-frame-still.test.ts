import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classicOnly,stillFrameDocument} from '../app/avatar-frame';
import {frameAlwaysClassic} from '../lib/domain/avatar-frame-catalog';
import * as tiger from '../app/avatar-frames/zodiac-tiger';
import * as trident from '../app/avatar-frames/abyss-trident';

// 静止头像框画成一张共享的 SVG 图片（app/avatar-frame.tsx），代替每个头像里几千个 SVG 节点。
test('静止头像框图片自带样式、渐变和外壳规则，头像尺寸规则换成图片尺寸（图片是头像的 252%，四周留出超出画面的部分）',()=>{
 const doc=stillFrameDocument('zodiac-tiger',tiger,'back',false);
 assert.match(doc,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="-40 -40 180 180">/);
 assert.ok(doc.includes('<svg width="100" height="100" viewBox="0 0 100 100" overflow="visible"><g class="yf-frame'),'the drawing keeps its own 100-unit viewport and shows past it');
 assert.ok(doc.includes('<defs>'+tiger.defs+'</defs>'),'gradients and filters travel inside the image');
 assert.ok(doc.includes('<g class="yf-frame yf-zodiac-tiger">'+tiger.back+'</g>'),'the art keeps the .yf-<id> ancestor its rules expect');
 assert.ok(doc.includes('*{animation-play-state:paused!important}'),'a still frame never moves');
 assert.ok(doc.includes('.yf-art{overflow:visible}'),'the art reaches past its own viewport, as in the animated frame (沧溟神戟 wings were cut)');
 assert.ok(!/@container/.test(doc));
 assert.ok(doc.includes('@media (max-width:100.8px)')&&doc.includes('@media (max-width:161.28px)'),'40px and 64px avatars become 100.8px and 161.28px images');
 assert.ok(!stillFrameDocument('zodiac-tiger',tiger,'back',false).includes('wuxia-theme"'));
 assert.match(stillFrameDocument('abyss-trident',trident,'front',true),/viewBox="-40 -40 180 180" class="wuxia-theme">/,'水墨江湖 picks its square variant inside the image');
 assert.ok(stillFrameDocument('abyss-trident',trident,'front',true).includes(trident.front));
});

// 2026-12-09 宗主决定：沧溟神戟在水墨江湖下也用清雅原版（亮蓝、圆形）。
test('只用清雅原版的头像框：水墨配色规则失效，方形版不显示，圆形版一直显示',()=>{
 assert.equal(frameAlwaysClassic('abyss-trident'),true);
 assert.equal(frameAlwaysClassic('sea-trident'),false,'other frames keep their 水墨江湖 version');
 const art=classicOnly(trident);
 assert.ok(trident.css.includes('.wuxia-theme .yf-abyss-trident'),'the source art does have 水墨 rules');
 assert.ok(!art.css.includes('.wuxia-theme'),'none of them can match any more');
 assert.ok(!/class="yf-(round|square)"/.test(art.back+art.front),'no theme-switched shape groups remain');
 assert.ok(art.front.includes('class="yf-square-off"')&&art.front.includes('class="yf-round-always"'));
 assert.equal(art.defs,trident.defs);
});
