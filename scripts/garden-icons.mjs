// 灵宠园站（竖屏《寻灵》）的应用图标，由 public/brand/garden-v1.svg 生成（docs/GARDEN_SITE.md）。
// 用法：node scripts/garden-icons.mjs
import sharp from 'sharp';
import {readFileSync} from 'node:fs';

const svg=readFileSync('public/brand/garden-v1.svg');
const plain=(size,file)=>sharp(svg,{density:Math.ceil(72*size/96)}).resize(size,size).png({compressionLevel:9}).toFile(file);
await plain(192,'public/icons/garden-192-v1.png');
await plain(512,'public/icons/garden-512-v1.png');
// 苹果主屏图标不要透明圆角：系统自己切圆角。
await sharp({create:{width:180,height:180,channels:4,background:'#2c5a4c'}}).composite([{input:await sharp(svg,{density:180}).resize(180,180).png().toBuffer()}]).png({compressionLevel:9}).toFile('public/icons/garden-apple-v1.png');
// 可裁切图标：灵蛋缩到安全区（中间 80%）里，四周铺满底色。
const inner=await sharp(svg,{density:480}).resize(410,410).png().toBuffer();
await sharp({create:{width:512,height:512,channels:4,background:'#2c5a4c'}}).composite([{input:inner,left:51,top:51}]).png({compressionLevel:9}).toFile('public/icons/garden-maskable-v1.png');
console.log('garden icons written');
