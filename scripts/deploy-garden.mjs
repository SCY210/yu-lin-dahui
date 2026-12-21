// 只由受控的私有发布流程在发布羽林大会之后调用（docs/GARDEN_SITE.md）。共享检出没有 .private，这里会直接停下。
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {assertCurrentMain} from '../.private/current-main.mjs';
import {assertClubUntouched,gardenDeployEnv,gardenWorkerConfig} from './lib/garden-config.mjs';
import {activeVersionIds} from './lib/release-channel.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const sha=process.env.YULIN_SHARED_MAIN_SHA;
const env=gardenDeployEnv(process.env);
const wrangler=(args,capture)=>{
 const result=spawnSync(process.execPath,['--import',pathToFileURL(path.join(root,'scripts','sites-env.mjs')).href,path.join(root,'node_modules','wrangler','bin','wrangler.js'),...args],{cwd:root,windowsHide:true,env,stdio:capture?'pipe':'inherit',encoding:'utf8'});
 if(result.error||result.status!==0)throw new Error('Garden site deployment stopped: wrangler '+args[0]);
 return result.stdout;
};
const clubVersions=name=>activeVersionIds(JSON.parse(wrangler(['deployments','list','--name',name,'--config',path.join(root,'wrangler.cloudflare.json'),'--json'],true)));
let site,before;
try{
 if(!/^[0-9a-f]{40}$/.test(sha??''))throw new Error('Missing shared release revision.');
 site=JSON.parse(readFileSync(path.join(root,'config','garden-site.json'),'utf8'));
 const built=JSON.parse(readFileSync(path.join(root,'dist','server','wrangler.json'),'utf8'));
 const config=gardenWorkerConfig(built,site);
 // 放在同一目录，程序包和静态文件的相对路径不变。
 const file=path.join(root,'dist','server','wrangler.garden.json');
 writeFileSync(file,JSON.stringify(config,null,2)+'\n');
 assertCurrentMain(root,sha);
 before=clubVersions(site.borrowFrom);
 try{wrangler(['deploy','--config',file,'--name',site.name,'--message','garden site; shared:'+sha])}
 finally{
  const after=clubVersions(site.borrowFrom);
  try{assertClubUntouched(before,after)}
  catch(error){
   if(before.length===1)wrangler(['rollback',before[0],'--name',site.borrowFrom,'--config',path.join(root,'wrangler.cloudflare.json'),'-m','garden deployment landed on the club; restored','-y']);
   wrangler(['triggers','deploy','--config',path.join(root,'wrangler.cloudflare.json'),'--name',site.borrowFrom]);
   throw error;
  }
 }
 // 新开的 workers.dev 地址要几秒才生效。
 let ok=false;
 for(let i=0;i<12&&!ok;i++){
  if(i)await new Promise(r=>setTimeout(r,5000));
  try{
   const home=await fetch(site.origin,{redirect:'error'}),api=await fetch(site.origin+'/api/club',{redirect:'error'});
   ok=home.status===200&&api.status===401&&(await home.text()).includes('garden-welcome');
  }catch{/* 再试 */}
 }
 if(!ok)throw new Error('Garden site availability/authentication check failed.');
 console.log('VERIFIED_GARDEN_SITE '+JSON.stringify({name:site.name,url:site.origin,sharedMainSha:sha}));
}catch(error){console.error(error instanceof Error?error.message:'Garden site deployment failed.');process.exitCode=1}
