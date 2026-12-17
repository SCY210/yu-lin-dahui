const fs=require('node:fs'),path=require('node:path');
const esbuild=require('esbuild');
const rewrite={name:'仅在内存中接入应龙和风雷犼',setup(ctx){
 ctx.onResolve({filter:/^local-hou$/},()=>({path:path.join(__dirname,'design.ts')}));
 ctx.onLoad({filter:/pet-(catalog|duel-rules|battle-rules)\.ts$/},({path:file})=>{
  let txt=fs.readFileSync(file,'utf8');
  function change(from,to){if(!txt.includes(from))throw Error(file+' '+from);txt=txt.replace(from,to)}
  if(file.endsWith('pet-catalog.ts')){
   change("{id:'roselion'", "{id:'xuanxiao',label:'沧海应龙',name:'玄霄',element:'水风',pool:'gift'},{id:'zhencang',label:'风雷犼',name:'震苍',element:'风雷',pool:'gift'},{id:'roselion'");
   change("roselion:'红'","xuanxiao:'红',zhencang:'红',roselion:'红'");change("roselion:'SP'","xuanxiao:'SP',zhencang:'SP',roselion:'SP'");
  }else{
   txt="import {zCast,zChoose,kit,config,water,tide,yChoose,yCast,oceanWard,catchArt} from 'local-hou';\n"+txt;
   if(file.endsWith('battle-rules.ts')){
    change('roselion:lionStatLean,','roselion:lionStatLean,zhencang:config.lean,xuanxiao:tide.lean,');
    change('roselion:lionAttackStages,','roselion:lionAttackStages,zhencang:config.factor,xuanxiao:tide.factor,');
    change('roselion:lionLearnScale,','roselion:lionLearnScale,zhencang:.90,xuanxiao:.90,');
    change('roselion:lionSkills,','roselion:lionSkills,zhencang:kit,xuanxiao:water,');
    change('...zodiacPower,...xiongshuiPower','...Object.fromEntries([...kit,...water].map(x=>[x.id,x.p])),...zodiacPower,...xiongshuiPower');
    change("Math.round(maxHp(stage,level)*hpLean(kind)*edgeOf(kind))","Math.round(maxHp(stage,level)*hpLean(kind)*edgeOf(kind)*(kind==='zhencang'&&stage==='ascend'?config.vital:kind==='xuanxiao'&&stage==='ascend'?tide.vital:1))");
    change("if(ward)dmg*=1-ward;",`let z=0;
 if(foe.f.kind==='zhencang'&&foe.f.stage==='ascend'&&!echo&&opts.move&&!opts.claw){
  const marks=foe.zt??(foe.zt={});
  if((marks.hits||0)<config.charges){marks.hits=(marks.hits||0)+1;z=isArt(opts.move)?config.wardArt:config.ward;}
 }
 if(foe.f.kind==='xuanxiao'&&!echo&&opts.move&&!opts.claw)z=oceanWard(foe,isArt(opts.move));
 if(z||ward)dmg*=1-Math.max(z,ward);`);
    change("if(id==='basic'||id==='pearlCounter'", "if(f.kind==='xuanxiao')return id==='yTap'?undefined:id==='yWing'?'风':'水';if(f.kind==='zhencang')return id==='zClaw'?undefined:id==='zWind'?'风':'雷'; if(id==='basic'||id==='pearlCounter'");
    change('const e=moveElement(me.f,id,v);',"if(me.f.kind==='zhencang'&&id==='zOrder'&&me.zt?.last)return [me.zt.last]; const e=moveElement(me.f,id,v);");
    change('const ready=usableMoves(me.f,me.cd,v);',"const ready=usableMoves(me.f,me.cd,v);if(me.f.kind==='xuanxiao')return yChoose(me,foe,ready);if(me.f.kind==='zhencang')return zChoose(me,foe,ready,e=>strikeSteps(me,foe,e==='风'?'zWind':'zBolt',v));");
   }
   change("if(art){const strength=designedPower(rule,lv,art.mult);","if(art&&catchArt(me,foe,effect,hits,step)){}else if(art){const strength=designedPower(rule,lv,art.mult);");
   change('else if(me.worry&&isFeifeiMove(effect))castFeifei', "else if(me.f.kind==='xuanxiao'&&water.some(k=>k.id===effect))yCast(me,foe,effect,skillDamageFactor(lv,v,me.f.kind),hits,strike,step); else if(me.f.kind==='zhencang'&&kit.some(k=>k.id===effect))zCast(me,foe,effect,skillDamageFactor(lv,v,me.f.kind),hits,strike,step); else if(me.worry&&isFeifeiMove(effect))castFeifei");
  }
  return {contents:txt,loader:'ts'}
 })
}};
const name=process.argv[2]||'proof';
if(!['proof','rank','rivals','play'].includes(name))throw Error('请选择 proof、rank、rivals 或 play');
const out=path.resolve(__dirname,'../../../.test-output/xuanxiao');
fs.mkdirSync(out,{recursive:true});
const browser=name==='play';
esbuild.build({
 entryPoints:[path.join(__dirname,name+'.ts')],
 bundle:true,platform:browser?'browser':'node',format:browser?'iife':'cjs',
 minify:browser,write:false,plugins:[rewrite]
}).then(({outputFiles})=>{
 const source=outputFiles[0].text;
 const file=path.join(out,name+(browser?'.html':'.cjs'));
 if(browser){
  const page=fs.readFileSync(path.join(__dirname,'offline.html.in'),'utf8');
  fs.writeFileSync(file,page.replace('/*CODE*/',()=>source.replaceAll('</script','<\\/script')));
 }else fs.writeFileSync(file,source);
 console.log('已生成',file);
}).catch(error=>{console.error(error);process.exitCode=1});
