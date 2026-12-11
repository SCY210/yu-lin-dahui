import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
// 只渲染仓库中的本地 3D 资产，不连接生产网站；依赖安装与复现方式见 README.md。
const require=createRequire(resolve('.test-output/render-tools/package.json')),{chromium}=require('playwright');
const previewOnly=process.argv.includes('--preview-only');
const output=resolve(process.argv.find(a=>a.startsWith('--preview-dir='))?.slice(14)??'.test-output/puni-preview');
const root=resolve('public'),html=`<body style="margin:0;background:#13130e"><script src="/lingchong/three.min.js"></script><script src="/lingchong/kit.js"></script><script src="/lingchong/glb-pets.js"></script><script src="/lingchong/pets/puni.js"></script><script>
const T=THREE,K=LingPetKit(T),r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
r.setPixelRatio(1);document.body.appendChild(r.domElement);
const scene=new T.Scene();scene.add(new T.HemisphereLight(0xfffaf0,0x697b87,1.05));
const key=new T.DirectionalLight(0xfff0cc,.85);key.position.set(-3,4,5);scene.add(key);
const fill=new T.DirectionalLight(0xe4f6ff,.5);fill.position.set(3,1,-2);scene.add(fill);
const cam=new T.PerspectiveCamera(32,1,.01,100);let model;
window.renderPet=async(stage,pose,size=768,sharedFrame=false,angle=-.16)=>{
 if(model){scene.remove(model.g);model.g.userData.dispose()}
 await LingPets.puni.prepare(K,stage);model=LingPets.puni.build(K,stage);scene.add(model.g);
 if(pose){model.head.rotation.set(.16,.3,.2);model.wings.forEach(w=>w.rotation.z=w.userData.s*.6);model.tail.rotation.y=.3;model.update(2,.03,{act:'lunge',hop:.2})}
 model.g.rotation.y=angle;model.g.updateMatrixWorld(true);
 // 隐藏的源分件不参与取景，同一比例对照保持完全相同的相机距离。
 const box=K.bounds(model.g),extent=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
 const span=sharedFrame?2.16:Math.max(extent.x,extent.y)*1.24;
 if(sharedFrame)center.set(0,.91,.08);
 cam.position.set(center.x,center.y+.07,center.z+span/(2*Math.tan(16*Math.PI/180)));cam.lookAt(center);
 r.setSize(size,size);r.render(scene,cam);return r.domElement.toDataURL('image/webp',.90);
};
</script>`;
const server=createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.setHeader('content-type','text/html');res.end(html);return}const file=resolve(root,'.'+decodeURIComponent(u.pathname));if(!file.startsWith(root+sep)){res.statusCode=403;res.end();return}try{res.setHeader('content-type',file.endsWith('.js')?'text/javascript':'application/octet-stream');res.end(readFileSync(file))}catch{res.statusCode=404;res.end()}});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const chrome=process.env.CHROME_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({headless:true,...(existsSync(chrome)?{executablePath:chrome}:{}),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:768,height:768}});p.on('pageerror',e=>{throw e});
 await p.goto('http://127.0.0.1:'+server.address().port);mkdirSync(output,{recursive:true});
 for(const stage of ['baby','adult','ascend']){
  if(!previewOnly){const data=await p.evaluate(stage=>renderPet(stage,false,512),stage);writeFileSync('public/lingchong/icons/puni-'+stage+'.webp',Buffer.from(data.split(',')[1],'base64'))}
  await p.evaluate(stage=>renderPet(stage,false),stage);await p.screenshot({path:resolve(output,stage+'.png')});
  await p.evaluate(stage=>renderPet(stage,true),stage);await p.screenshot({path:resolve(output,stage+'-motion.png')});
  console.log(stage);
 }
 // 对照图直接截图三个实际 WebGL 画布，不使用概念图或图像生成。
 const comparison=await browser.newPage({viewport:{width:1536,height:620}});
 await comparison.setContent('<body style="margin:0;background:#13130e;color:#ead8a4;font-family:Microsoft YaHei,sans-serif"><div style="display:flex" id="row"></div></body>');
 for(const [stage,label]of [['baby','幼崽 · 六翼抱芽'],['adult','成长 · 展翼垂叶'],['ascend','化形 · 七印圣灵']]){
  await comparison.evaluate(({url,label})=>{
   const panel=document.createElement('div');panel.style='width:512px;text-align:center';
   const iframe=document.createElement('iframe');iframe.style='width:512px;height:512px;border:0';iframe.src=url;panel.appendChild(iframe);
   const caption=document.createElement('div');caption.style='font-size:23px;margin-top:12px;letter-spacing:3px';caption.textContent=label;panel.appendChild(caption);document.getElementById('row').appendChild(panel);
  },{url:'http://127.0.0.1:'+server.address().port,label});
  const frame=comparison.frames().at(-1);await frame.waitForFunction(()=>typeof renderPet==='function');await frame.evaluate(stage=>renderPet(stage,false,512,true),stage);
 }
 await comparison.screenshot({path:resolve(output,'comparison.png')});
}finally{await browser.close();await new Promise(ok=>server.close(ok))}
