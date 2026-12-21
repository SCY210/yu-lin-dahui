// 共享页面始终使用同一组展示组件。站点可以更换外观，但普通球友仍需看到原样的首页内容。
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const source=readFileSync('app/club-app.tsx','utf8');
for(const component of ['ClubHeaderTheme','ClubWelcome','EventCardDecoration']){
 assert.equal(source.match(new RegExp('<'+component+'\\b','g'))?.length,1,component);
}
// 首页欢迎区在最上面，首页不再列「近期球局」（2026-12-14 宗主：活动卡片不该出现在首页）。
assert.match(source,/\{page==='home'&&<>\s*<ClubWelcome\b[\s\S]*?className="heading home-heading"[\s\S]*?<\/ClubWelcome>[\s\S]*?<HomeToday\b/);
assert.doesNotMatch(source,/renderUpcoming|<\/HomeToday>/);
assert.match(source,/<ClubSectionButton\b[\s\S]*?<ClubHeaderTheme\s*\/>/);
// 顶栏只在首页和灵宠园；灵宠园有自己的名字和标志；顶栏随页面滚走，不吸顶（2026-12-14 宗主）。
assert.match(source,/\{\(page==='home'\|\|page==='pets'\)&&<header\b/);
// 「切到灵宠园」在顶栏第二行宗主徽章旁边，不在底栏；灵宠园的「切回约场」在第一行；首页名字不再收小截断（2026-12-15 宗主）。
// 灵宠园站（docs/GARDEN_SITE.md）没有约场，那里不放「切回约场」。
assert.match(source,/\{data\.me&&garden&&(?:!gardenSite&&)?<ClubSectionButton\b/);assert.match(source,/<\/div>\{data\.me&&!garden&&<ClubSectionButton\b[^>]*\/>\}\{admin&&<span className="badge">/);
assert.match(source,/\['ranking','排名',Trophy\],\['me','我的',User\]\]/);assert.doesNotMatch(source,/GardenNavButton/);
assert.match(source,/\{garden\?<GardenLogo\/>:<BrandLogo\/>\}/);assert.match(source,/\{(?:gardenSite\?'寻灵':)?garden\?'灵宠园':/);
const sections=readFileSync('app/club-sections.css','utf8'),headerRule=sections.match(/\.club-header\{([^}]*)\}/)[1];
assert.doesNotMatch(sections,/^\s*(body main\.shell\.app-compact )?\.club-header \.brand\{(font-size|white-space)/m);
assert.doesNotMatch(headerRule,/sticky|fixed/);assert.doesNotMatch(readFileSync('app/pet-portals.css','utf8')+readFileSync('app/pet-skills.css','utf8'),/--club-switch-height/);
assert.ok(readFileSync('public/brand/garden-v1.svg','utf8').startsWith('<svg'));
assert.match(source,/<PointsMatchBadge\b[^>]*\/><\/div><EventCardDecoration\s*\/><\/button>/);
mkdirSync('.test-output',{recursive:true});
const outfile=resolve('.test-output/club-presentation-ui.mjs');
await build({entryPoints:['app/club-presentation.tsx'],bundle:true,format:'esm',platform:'node',jsx:'automatic',outfile,
 banner:{js:"import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);"},
 alias:{'@':resolve('.')},external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'}});
const {ClubWelcome,ClubHeaderTheme,EventCardDecoration}=await import(pathToFileURL(outfile).href);
const element=React.createElement;
const greeting=element('h1',{},'今日开局');
assert.equal(renderToStaticMarkup(element(ClubWelcome,{name:'球友',openProfile:()=>{}},greeting)),renderToStaticMarkup(greeting));
assert.equal(renderToStaticMarkup(element(EventCardDecoration)),'');
const toolbar=renderToStaticMarkup(element(ClubHeaderTheme));
assert.match(toolbar,/visual-theme-picker is-compact/);
assert.match(toolbar,/切换主题/);
assert.match(toolbar,/清雅原版/);assert.match(toolbar,/水墨江湖/);
console.log('PASS 共享页面外观：导航与主题切换并存、首页标题原样渲染、活动卡片保留原按钮结构');
