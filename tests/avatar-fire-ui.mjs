import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React,{act} from 'react';
import {create} from 'react-test-renderer';

await build({entryPoints:['app/avatar.tsx'],outfile:'.test-output/avatar-fire-ui.mjs',bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react/*'],loader:{'.css':'empty'}});
const {Avatar}=await import(pathToFileURL(resolve('.test-output/avatar-fire-ui.mjs')).href);
const old=Object.fromEntries(['document','IntersectionObserver','IS_REACT_ACT_ENVIRONMENT'].map(key=>[key,globalThis[key]]));
const listeners=new Set(),observed=new Set();let notify,renderer;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.document={hidden:false,addEventListener:(event,fn)=>{assert.equal(event,'visibilitychange');listeners.add(fn)},removeEventListener:(_event,fn)=>listeners.delete(fn)};
globalThis.IntersectionObserver=class{constructor(callback,options){if(options?.rootMargin)this.portrait=callback;else notify=callback}observe(element){if(this.portrait)this.portrait([{target:element,isIntersecting:true}]);else observed.add(element)}unobserve(element){observed.delete(element)}};
const props={p:{name:'Fictional player',avatarId:'fixture-avatar',winningStreak:{singles:0,doubles:2}},size:'ranking-avatar'};
try{
 await act(async()=>{renderer=create(React.createElement(Avatar,props),{createNodeMock:()=>({})})});
 const shell=()=>renderer.root.findByType('span');assert.ok(shell().props.className.includes('avatar avatar-fire-shell ranking-avatar'));assert.match(shell().props.title,/灵气护体.*双打 2 连胜/);assert.equal(shell().props['data-tier'],1);
 assert.equal(renderer.root.findByProps({className:'avatar-fire-art'}).props['aria-hidden'],'true');assert.equal(renderer.root.findAllByType('circle').filter(c=>c.props.className==='af-runes').length,0,'the bagua array only appears from six wins');
 const seal=renderer.root.findByProps({className:'avatar-fire-seal'});assert.equal(seal.type,'span');assert.equal(renderer.root.findAllByType('small').length+renderer.root.findAllByType('b').length,0,'page rules for b and small cannot restyle the seal');assert.equal(seal.props['aria-hidden'],'true');assert.deepEqual(seal.children.flatMap(c=>typeof c==='string'||typeof c==='number'?[String(c)]:c.children),['2','连胜']);
 assert.equal(shell().props['data-moving'],'false');assert.equal(observed.size,1);
 await act(async()=>notify([...observed].map(target=>({target,isIntersecting:true}))));assert.equal(shell().props['data-moving'],'true');
 await act(async()=>{document.hidden=true;for(const fn of listeners)fn()});assert.equal(shell().props['data-moving'],'false');
 await act(async()=>{document.hidden=false;for(const fn of listeners)fn()});assert.equal(shell().props['data-moving'],'true');
 await act(async()=>notify([...observed].map(target=>({target,isIntersecting:false}))));assert.equal(shell().props['data-moving'],'false');
 assert.equal(renderer.root.findByType('img').props.src,'/api/photos/fixture-avatar?size=avatar');
 await act(async()=>renderer.root.findByType('img').props.onError());assert.equal(renderer.root.findByType('img').props.src,'/default-avatar.svg','Broken uploaded images keep the normal fallback and fire');
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,avatarId:'new-fixture-avatar',winningStreak:{singles:0,doubles:0}}})));assert.equal(renderer.root.findAllByType('svg').length,0);assert.equal(renderer.root.findByType('img').props.className,'avatar ranking-avatar');assert.equal(observed.size,0);assert.equal(listeners.size,0);
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:2,doubles:0}}})));assert.match(shell().props.title,/单打 2 连胜/);
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:4,doubles:1}}})));assert.match(shell().props.title,/^剑意凌空 · 单打 4 连胜$/);assert.equal(shell().props['data-tier'],2);assert.equal(renderer.root.findAll(n=>n.props.className==='af-sword-blade').length,3,'three flying swords');assert.match(JSON.stringify(renderer.root.findByProps({className:'avatar-fire-seal'}).children.map(c=>typeof c==='object'?c.children:c)),/连斩/);
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:3,doubles:7}}})));assert.match(shell().props.title,/^八卦天阵 · 单打 3 连胜 · 双打 7 连胜$/);assert.equal(shell().props['data-tier'],3);assert.match(JSON.stringify(renderer.root.findByProps({className:'avatar-fire-seal'}).children.map(c=>typeof c==='object'?c.children:c)),/连霸/);assert.equal(renderer.root.findAllByType('circle').filter(c=>c.props.className==='af-runes').length,1);
 const sealText=()=>renderer.root.findByProps({className:'avatar-fire-seal'}).children.map(c=>typeof c==='object'?c.children.join(''):String(c)).join('');
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:0,doubles:0},losingStreak:{singles:0,doubles:4}}})));
 assert.equal(shell().props['data-mood'],'loss');assert.equal(shell().props['data-tier'],2);assert.match(shell().props.title,/^风雨交加 · 双打 4 连败$/);assert.equal(sealText(),'4连跪');
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:0,doubles:0},losingStreak:{singles:7,doubles:2}}})));
 assert.equal(shell().props['data-tier'],3);assert.equal(sealText(),'渡劫·7');assert.equal(renderer.root.findAll(n=>n.props.className==='al-bolt').length,1,'tribulation lightning');
 await act(async()=>renderer.update(React.createElement(Avatar,{...props,p:{...props.p,winningStreak:{singles:2,doubles:0},losingStreak:{singles:0,doubles:5}}})));
 assert.equal(shell().props['data-mood'],undefined,'a winning streak in either format takes precedence');assert.match(shell().props.title,/^灵气护体/);
 const css=await import('node:fs').then(fs=>fs.readFileSync('app/avatar-fire.css','utf8').replace(/\r\n/g,'\n'));assert.ok(!/font:[^;}]*var\(--af-seal-font\)/.test(css),'the seal font family must not sit in a shorthand, where a fallback keyword drops the whole declaration');assert.ok(css.includes('@container (max-width:34px){.avatar-fire-seal{display:none!important}}'),'tiny avatars hide the seal');assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/animation:none!important/);assert.match(css,/pointer-events:none/);
 // Older iOS Safari (no container queries before 16, no color-mix before 16.2, no inset before 14.5): the seal keeps a fixed
 // size and shows only on larger avatars, the bagua octagon never turns opaque over the photo, and CJK fonts come first.
 assert.ok(!css.includes('color-mix'),'no color-mix in streak art');assert.match(css,/font-size:9px!important;font-size:clamp\(8px,22cqw,13px\)!important/);
 assert.match(css,/@supports not \(container-type:inline-size\)\{\n \.avatar-fire-seal\{display:none!important\}\n \.avatar-fire-shell\.ranking-avatar \.avatar-fire-seal/);
 assert.match(css,/--af-seal-font:'PingFang SC'/);assert.match(css,/\.avatar-fire-art\{position:absolute;top:-20%;left:-20%;inset:-20%/);
 // Losing seals keep a lasting effect of their own instead of the winning seal's passing glint.
 assert.match(css,/\[data-mood=loss\] \.avatar-fire-seal::after\{[^}]*animation:al-seal-rain [^;}]*infinite/,'rain keeps falling across a losing seal');
 for(const [tier,name] of [['',"al-seal-droop"],["\\[data-tier='2'\\]","al-seal-sway"],["\\[data-tier='3'\\]","al-seal-crackle"]])assert.match(css,new RegExp('\\[data-mood=loss\\]'+tier+' \\.avatar-fire-seal>\\.af-seal-word\\{[^}]*animation:'+name+' [^;}]*infinite'),name);
 assert.match(css,/@keyframes al-seal-struck\{0%,68%/,'the tribulation seal flares in step with the strike (al-strike, 3.8s)');
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.avatar-fire-shell\[data-mood=loss\] \.avatar-fire-seal::after,\.avatar-fire-shell\[data-mood=loss\] \.avatar-fire-seal>\.af-seal-word\{animation:none!important\}/,'reduced motion stops the seal effects');
 // A worn 灵环 shows together with a winning or losing sign: the framed photo sits inside the sign, under its seal.
 {const framed={name:'Fictional player',avatarId:'fixture-avatar',avatarFrame:'ink-feather',avatarFrames:[{id:'ink-feather'}]};let view;
  for(const [streak,mood] of [[{winningStreak:{singles:0,doubles:4}},undefined],[{losingStreak:{singles:3,doubles:0}},'loss']]){
   await act(async()=>{view=create(React.createElement(Avatar,{p:{...framed,...streak},size:'pp-avatar',frame:true}),{createNodeMock:()=>({})})});
   const outer=view.root.findAll(n=>n.type==='span'&&n.props.className?.includes('avatar-fire-shell'))[0];assert.ok(outer,'the sign stays');assert.equal(outer.props['data-mood'],mood);
   const frame=outer.findAll(n=>n.type==='span'&&n.props.className?.includes('yf-frame'))[0];assert.ok(frame,'the worn frame stays too');assert.match(frame.props.className,/yf-ink-feather af-framed/);
   assert.equal(frame.findAllByType('img').length,1,'the photo sits inside the frame');assert.ok(outer.findByProps({className:'avatar-fire-seal'}),'the seal stays on top');
   await act(async()=>view.unmount());
  }
  // Lists (no frame prop) show the worn frame too, drawn still; frame:false leaves it off.
  for(const p of [{...framed,winningStreak:{singles:0,doubles:4}},framed]){
   await act(async()=>{view=create(React.createElement(Avatar,{p,size:'ranking-avatar'}),{createNodeMock:()=>({})})});
   const still=view.root.findAll(n=>n.type==='span'&&n.props.className?.includes('yf-frame'))[0];assert.ok(still,'lists show the worn frame');
   assert.match(still.props.className,/yf-ink-feather/);assert.equal(still.props['data-moving'],'false','list frames never animate');await act(async()=>view.unmount());
  }
  await act(async()=>{view=create(React.createElement(Avatar,{p:framed,size:'ranking-avatar',frame:false}),{createNodeMock:()=>({})})});
  assert.equal(view.root.findAll(n=>n.type==='span'&&n.props.className?.includes('yf-frame')).length,0,'frame:false leaves it off');await act(async()=>view.unmount());
  assert.match(css,/span\.avatar-fire-shell>span\.avatar\.yf-frame\.af-framed\{width:100%;height:100%/);}
 console.log('PASS on-fire avatar: worn frame shown together with winning and losing signs, lasting losing-seal text effects per tier, two-win threshold, three cultivation tiers with their own seal words, singles/doubles tooltip, unchanged dimensions/fallback, decorative SVG, pause offscreen/background, reduced motion and removal/observer cleanup on loss');
}finally{if(renderer)await act(async()=>renderer.unmount());assert.equal(observed.size,0);assert.equal(listeners.size,0);for(const [key,value]of Object.entries(old))globalThis[key]=value}
