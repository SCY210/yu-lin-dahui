import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync('public/lingchong/'+file,'utf8');
const dual=['axolotl','tiger','dragon','duck','turtle','phoenix','baize','kun','qilin','fuzhu','bifang','dijiang','feiyue'];
const classic=['qing','fire','water','moon','wolf','panda','leopard'];
const version=read('stage.html').match(/kit\.js\?v=(\w+)/)[1];
for(const page of ['stage','desk','arena','garden','raid']){
  const html=read(page+'.html');
  assert.ok(html.includes('styles.js?v='+version)&&html.includes('LingStyle.resolve'),page);
}
const currentScript={src:'https://example.test/lingchong/styles.js?v='+version};
const scripts=[], store=new Map();
const drawing={fillRect(){},createRadialGradient:()=>({addColorStop(){}}),beginPath(){},arc(){},fill(){},stroke(){}};
const window={}, ctx=vm.createContext({window,URL,
  localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  document:{currentScript,head:{appendChild:s=>scripts.push(s)},createElement:()=>({getContext:()=>drawing})}
});
const run=file=>vm.runInContext(read(file),ctx,{filename:file});
for(const f of ['three.min.js','kit.js','styles.js'])run(f);
const K=window.LingPetKit(ctx.THREE), style=window.LingStyle;
const original={build(){throw Error('误用写实模型')}};
for(const kind of dual)assert.equal(style.resolve(kind,original),original);
style.select(true);
for(const kind of ['fairy','arceus','pikachu','psyduck','puni']){
  assert.equal(style.has(kind),false);
  assert.equal(style.resolve(kind,original),original);
}
const tiger=style.resolve('tiger',original);
const failed=tiger.prepare();
scripts.pop().onerror();
await assert.rejects(failed);
for(const kind of [...classic,...dual]){
  const hasReal=dual.includes(kind);
  assert.equal(style.has(kind),hasReal);
  if(!hasReal)run('pets/'+kind+'.js');
  const model=style.resolve(kind,hasReal?original:window.LingPets[kind]);
  if(hasReal){
    const first=model.prepare(),second=model.prepare();
    assert.equal(scripts.length,1);
    const script=scripts.pop();
    assert.equal(script.src,'chibi/'+kind+'.js?v='+version);
    run('chibi/'+kind+'.js');
    script.onload();
    await Promise.all([first,second]);
  }
  for(const stage of ['baby','adult','ascend']){
    const b=model.build(K,stage);
    assert.ok(b.g.userData.chibi&&b.mouth.parent&&b.top.parent&&b.jaw.parent&&b.hand.parent,kind);
    if(kind!=='dijiang')assert.equal(b.eyes.length,2,kind);
    for(const t of [0,.45,1.3]){
      b.update?.(t,.016,{hop:0,walkSpeed:.8,act:'eat',sleep:false,pet:true});
      b.g.updateMatrixWorld(true);
      assert.ok(b.mouth.matrixWorld.elements.every(Number.isFinite),kind);
    }
    let meshes=0,triangles=0,shaded=0;
    b.g.traverse(o=>{
      if(!o.isMesh)return;
      meshes++;
      const {position,grain}=o.geometry.attributes;
      triangles+=(o.geometry.index?.count??position.count)/3;
      assert.ok(o.matrixWorld.elements.every(Number.isFinite)&&position.array.every(Number.isFinite),kind+' '+stage);
      if(grain){shaded++;assert.equal(grain.count,position.count)}
    });
    assert.ok(shaded>0&&meshes<190&&triangles<38000,kind+' '+stage+' '+meshes+' / '+triangles);
    const icon=readFileSync('public/lingchong/icons/'+(hasReal?'chibi-':'')+kind+'-'+stage+'.webp');
    assert.equal(icon.toString('ascii',8,12),'WEBP');
    assert.ok(icon.length>1000);
  }
}
run('styles.js');
assert.ok(window.LingStyle.chibi);
window.LingStyle.select(false);
assert.equal(window.LingStyle.resolve('tiger',original),original);
console.log('通过：20 只灵宠、60 种 Q 版造型与图标、13 种双造型切换、加载重试及排除名单');
