// 权限守卫的运行入口：读 PR 的改动和审核，按 scripts/permission-guard-rules.mjs 判断（见那里的说明）。
import {judge} from './permission-guard-rules.mjs';

async function api(path,token){
 const out=[];
 for(let page=1;page<=30;page++){
  const r=await fetch(`https://api.github.com${path}${path.includes('?')?'&':'?'}per_page=100&page=${page}`,{headers:{Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
  if(!r.ok)throw new Error(`GitHub API ${r.status} ${path}`);
  const batch=await r.json();out.push(...batch);if(batch.length<100)break;
 }
 return out;
}
async function main(){
 const {GITHUB_TOKEN:token,GITHUB_REPOSITORY:repo,PR_NUMBER:pr,HEAD_SHA:headSha,PR_AUTHOR:author}=process.env;
 if(!token||!repo||!pr||!headSha||!author)throw new Error('permission guard: missing GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER, HEAD_SHA or PR_AUTHOR');
 const [files,reviews]=await Promise.all([api(`/repos/${repo}/pulls/${pr}/files`,token),api(`/repos/${repo}/pulls/${pr}/reviews`,token)]);
 const v=judge({author,headSha,files,reviews});
 for(const t of v.touches)console.log(`- ${t.file}：${t.why}${t.line?`\n    ${t.line}`:''}`);
 if(!v.ok){console.error(`FAIL 权限守卫：${v.reason}。批准后在这个检查上点 Re-run。`);process.exit(1)}
 console.log(`PASS 权限守卫：${v.reason}。`);
}
await main();
