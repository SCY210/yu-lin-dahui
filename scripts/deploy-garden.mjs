// 只由受控的私有发布流程在发布羽林大会之后调用（docs/GARDEN_SITE.md）。共享检出没有 .private，这里会直接停下。
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {assertCurrentMain} from '../.private/current-main.mjs';
import {gardenWorkerConfig} from './lib/garden-config.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=process.env.YULIN_SHARED_MAIN_SHA;
try{
 if(!/^[0-9a-f]{40}$/.test(sha??''))throw new Error('Missing shared release revision.');
 const site=JSON.parse(readFileSync(path.join(root,'config','garden-site.json'),'utf8'));
 const built=JSON.parse(readFileSync(path.join(root,'dist','server','wrangler.json'),'utf8'));
 const config=gardenWorkerConfig(built,site);
 // 放在同一目录，程序包和静态文件的相对路径不变。
 const file=path.join(root,'dist','server','wrangler.garden.json');
 writeFileSync(file,JSON.stringify(config,null,2)+'\n');
 assertCurrentMain(root,sha);
 const wrangler=path.join(root,'node_modules','wrangler','bin','wrangler.js');
 const result=spawnSync(process.execPath,['--import',pathToFileURL(path.join(root,'scripts','sites-env.mjs')).href,wrangler,'deploy','--config',file,'--message','garden site; shared:'+sha],{cwd:root,stdio:'inherit',windowsHide:true,env:{...process.env,CI:'1'}});
 if(result.error||result.status!==0)throw new Error('Garden site deployment stopped.');
 // 新开的 workers.dev 地址要几秒才生效。
 let ok=false;
 for(let i=0;i<12&&!ok;i++){
  if(i)await new Promise(r=>setTimeout(r,5000));
  try{
   const home=await fetch(site.origin,{redirect:'error'}),api=await fetch(site.origin+'/api/club',{redirect:'error'});
   ok=home.status===200&&api.status===401;
  }catch{/* 再试 */}
 }
 if(!ok)throw new Error('Garden site availability/authentication check failed.');
 console.log('VERIFIED_GARDEN_SITE '+JSON.stringify({name:site.name,url:site.origin,sharedMainSha:sha}));
}catch(error){console.error(error instanceof Error?error.message:'Garden site deployment failed.');process.exitCode=1}
