// 权限守卫（2026-12-11 宗主：宗主和副宗主的权限不能统一，别人不能乱加这种规则）。
// A pull request that changes who may do what — the owner checks, the admin role, the account protection, the project
// rules in AGENTS.md or the repository's own workflows and rulesets — passes only with an approval from the owner
// (SCY210) on its latest commit. Run by .github/workflows/permission-guard.yml from the base branch (pull_request_target),
// so a pull request cannot change the guard that judges it; it reads the pull request through the API and never runs it.
export const repoOwnerLogin='SCY210';
/** Files whose whole content is about permissions or about how changes get in. */
export const guardedPaths=[
 /^lib\/domain\/(ownership|permissions|member-managers|simulation-access|profile-permissions)\.ts$/,
 /^AGENTS\.md$/,/^\.github\//,/^scripts\/permission-guard(-rules)?\.mjs$/,/^docs\/OWNER_ADMIN_PERMISSIONS\.md$/,
];
/** A changed line that decides who may do something: the owner, the admin role or the account protection. */
export const guardedCode=/\b(isClubOwner|hasOwnerPermissions|clubOwnerId|clubOwnerPlayerId|canModifyAccount|assertAccountMutable|ownerAccountId|isOwner)\b|\brole\s*[!=]==?\s*['"`](admin|member)['"`]|['"`](admin|member)['"`]\s*[!=]==?\s*[\w.?]*\brole\b/;
const textFile=/\.(ts|tsx|mjs|cjs|js|json|md|ya?ml|sql|html)$/;

/** What in these changed files (as the API lists them) touches permissions: empty when nothing does. */
export function permissionTouches(files){
 const out=[];
 for(const f of files){
  const names=[f.filename,f.previous_filename].filter(Boolean);
  if(names.some(n=>guardedPaths.some(r=>r.test(n)))){out.push({file:f.filename,why:'受保护的权限或流程文件'});continue}
  if(f.patch===undefined){if(textFile.test(f.filename))out.push({file:f.filename,why:'改动太大，无法逐行检查'});continue}
  const hit=f.patch.split('\n').find(l=>/^[+-]/.test(l)&&!/^(\+\+\+|---) /.test(l)&&guardedCode.test(l));
  if(hit)out.push({file:f.filename,why:'改动了权限判断',line:hit.slice(0,200)});
 }
 return out;
}
/** Whether the owner's latest decision on the pull request is an approval of exactly this commit. */
export function ownerApproved(reviews,headSha,owner=repoOwnerLogin){
 const last=reviews.filter(r=>r.user?.login===owner&&r.state!=='COMMENTED'&&r.state!=='PENDING').at(-1);
 return !!last&&last.state==='APPROVED'&&last.commit_id===headSha;
}
/** The verdict: ok, or why not. */
export function judge({author,headSha,files,reviews,owner=repoOwnerLogin}){
 const touches=permissionTouches(files);
 if(!touches.length)return {ok:true,touches,reason:'没有改动权限'};
 if(author===owner)return {ok:true,touches,reason:'宗主本人提交'};
 if(ownerApproved(reviews,headSha,owner))return {ok:true,touches,reason:'宗主已批准最新提交'};
 return {ok:false,touches,reason:`改动权限需要宗主（${owner}）批准最新提交`};
}

