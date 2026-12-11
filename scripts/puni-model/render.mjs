import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
// 只渲染仓库中的本地 3D 资产，不连接生产网站；依赖安装与复现方式见 README.md。
const require=createRequire(resolve('.test-output/render-tools/package.json')),{chromium}=require('playwright');
const previewOnly=process.argv.includes('--preview-only');
const output=resolve(process.argv.find(a=>a.startsWith('--preview-dir='))?.slice(14)??'.test-output/puni-preview');
const root=resolve('public'),html=`<body style="margin:0;background:#080705"><script src="/lingchong/three.min.js"></script><script src="/lingchong/kit.js"></script><script src="/lingchong/glb-pets.js"></script><script src="/lingchong/pets/puni.js"></script><script>
const T=THREE,K=LingPetKit(T),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
r.setPixelRatio(1);document.body.appendChild(r.domElement);
// 使用灵宠园同款中性白光，预览不额外加暖色聚光掩盖实际材质。
const scene=new T.Scene();scene.add(new T.HemisphereLight(0xffffff,0x6f7f86,.5));
const key=new T.DirectionalLight(0xffffff,.62);key.position.set(3,6,5);scene.add(key);
const cam=new T.PerspectiveCamera(32,1,.01,100);let model;
window.renderPet=async(stage,pose,size=768,sharedFrame=false,angle=0,zoom=1,dy=0)=>{
 if(model){scene.remove(model.g);model.g.userData.dispose()}
 await LingPets.puni.prepare(K,stage);model=LingPets.puni.build(K,stage);scene.add(model.g);
 if(pose){model.head.rotation.set(.16,.3,.2);model.wings.forEach(w=>w.rotation.z=w.userData.s*.6);model.tail.rotation.y=.3;model.update(2,.03,{act:'lunge',hop:.2})}
 model.g.rotation.y=angle;model.g.updateMatrixWorld(true);
 // 隐藏的源分件不参与取景，同一比例对照保持完全相同的相机距离。
 const box=K.bounds(model.g),extent=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 const span=sharedFrame?2.50:Math.max(extent.x,extent.y)*1.32/zoom;
 if(sharedFrame)center.set(0,.99,.08);
 center.y+=dy-.09;cam.position.set(center.x,center.y+.07,center.z+span/(2*Math.tan(16*Math.PI/180)));cam.lookAt(center);
 r.setSize(size,size);r.render(scene,cam);return r.domElement.toDataURL('image/webp',.90);
};
window.animatePet=(t,sheenOnly=false)=>{
 if(sheenOnly){model.g.rotation.y=-.16+Math.sin(t*Math.PI/1.8)*.26;model.update(t,.10,{});r.render(scene,cam);return}
 model.head.rotation.set(Math.sin(t*2.7)*.035,Math.sin(t*1.8)*.04,Math.sin(t*1.6)*.025);
 model.wings.forEach(w=>w.rotation.z=w.userData.s*Math.sin(t*2)*.18);model.tail.rotation.y=Math.sin(t*1.4)*.08;
 model.g.rotation.y=-.16+Math.sin(t*Math.PI/1.8)*.13;
 model.update(t,.10,{act:t<1.8?'eat':'cheer',skill:t>2.7?'seal_life':undefined});r.render(scene,cam);
};
window.neutralPet=()=>{
 model.g.traverse(m=>{if(m.isMesh){m.material.vertexColors=false;m.material.color.setHex(0xaaaeb0);m.material.metalness=0;m.material.roughness=.76;m.material.emissiveIntensity=0;m.material.envMap=null;m.material.onBeforeCompile=()=>{};m.material.needsUpdate=true}});
 r.render(scene,cam);return r.domElement.toDataURL('image/webp',.94);
};
</script>`;
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/favicon.ico'){res.statusCode=204;res.end();return}if(u.pathname==='/'){res.setHeader('content-type','text/html');res.end(html);return}const file=resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root+sep)){res.statusCode=403;res.end();return}try{res.setHeader('content-type',file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(readFileSync(file))}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const chrome=process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({headless:true,...(existsSync(chrome)?{executablePath:chrome}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:768,height:768}}),renderErrors=[];p.on('pageerror',e=>{throw e});p.on('console',m=>{if(m.type()==='error')renderErrors.push(m.text())});
 await p.goto('http://127.0.0.1:'+server.address().port);mkdirSync(output,{recursive:true});
 if(process.argv.includes('--study')){
  const size=process.argv.includes('--hd')?1536:768;
  await p.setViewportSize({width:size,height:size});
  for(const [name,angle,zoom,dy] of [['front',0,1,0],['detail',-.51,1.65,.46],['seals',.37,1.77,-.32],['angle',-.36,1,0]]){

   await p.evaluate(args=>renderPet('ascend',false,args[0],false,...args.slice(1)),[size,angle,zoom,dy]);
   await p.screenshot({path:resolve(output,name+'.png')});
   if(name==='front'){await p.evaluate(()=>neutralPet());await p.screenshot({path:resolve(output,'neutral.png')})}
  }
  if(renderErrors.length)throw Error(renderErrors.join(' ').slice(0,2500));
 }else{
 for(const stage of ['baby','adult','ascend']){
  if(!previewOnly){const data=await p.evaluate(stage=>renderPet(stage,false,512),stage);writeFileSync('public/lingchong/icons/puni-'+stage+'.webp',Buffer.from(data.split(',')[1],'base64'))}
  await p.evaluate(stage=>renderPet(stage,false),stage);await p.screenshot({path:resolve(output,stage+'.png')});
  await p.evaluate(stage=>renderPet(stage,true),stage);await p.screenshot({path:resolve(output,stage+'-motion.png')});
  console.log(stage);
 }
 if(renderErrors.length)throw Error('模型渲染失败：'+renderErrors.join('\n').slice(0,2500));
 // 对照图直接截图三个实际 WebGL 画布，不使用概念图或图像生成。
 const comparison=await browser.newPage({viewport:{width:1536,height:620}});
 await comparison.setContent('<body style="margin:0;background:#080705;color:#ead8a4;font-family:Microsoft YaHei,sans-serif"><div style="display:flex" id="row"></div></body>');
 for(const [stage,label]of [['baby','幼崽 · 柔金初醒'],['adult','成长 · 金纹渐显'],['ascend','化形 · 七印圣灵']]){
  await comparison.evaluate(({url,label})=>{
   const panel=document.createElement('div');panel.style='width:512px;text-align:center';
   const iframe=document.createElement('iframe');iframe.style='width:512px;height:512px;border:0';iframe.src=url;panel.appendChild(iframe);
   const caption=document.createElement('div');caption.style='font-size:23px;margin-top:12px;letter-spacing:3px';caption.textContent=label;panel.appendChild(caption);document.getElementById('row').appendChild(panel);
  },{url:'http://127.0.0.1:'+server.address().port,label});
  const frame=comparison.frames().at(-1);await frame.waitForFunction(()=>typeof renderPet==='function');await frame.evaluate(stage=>renderPet(stage,false,512,true),stage);
 }
 await comparison.screenshot({path:resolve(output,'comparison.png')});
 if(process.argv.includes('--source-comparison')){
  const colored=await p.evaluate(()=>renderPet('ascend',false,640)),neutral=await p.evaluate(()=>neutralPet());
  await comparison.setViewportSize({width:1280,height:710});
  await comparison.evaluate(({neutral,colored})=>{document.getElementById('row').replaceChildren();[neutral,colored].forEach((src,i)=>{const panel=document.createElement('div');panel.style='width:640px;text-align:center';const img=document.createElement('img');img.src=src;img.width=640;img.height=640;panel.appendChild(img);const label=document.createElement('div');label.style='font-size:23px;margin-top:12px;letter-spacing:2px';label.textContent=i===0?'PUNI3 原形 · 灰模':'同一原形 · 上色适配';panel.appendChild(label);document.getElementById('row').appendChild(panel)})},{neutral,colored});
  await comparison.waitForFunction(()=>[...document.images].every(x=>x.complete));await comparison.screenshot({path:resolve(output,'source-color.png')});
 }
 if(process.argv.includes('--motion-frames')||process.argv.includes('--sheen-frames')){
  mkdirSync(resolve(output,'motion'),{recursive:true});await p.evaluate(()=>renderPet('ascend',false));
  for(let i=0;i<36;i++){await p.evaluate(({t,sheen})=>animatePet(t,sheen),{t:i/10,sheen:process.argv.includes('--sheen-frames')});await p.screenshot({path:resolve(output,'motion',String(i).padStart(3,'0')+'.png')})}
  console.log('motion');
 }
 }}finally{await browser.close();await new Promise(ok=>server.close(ok))}
