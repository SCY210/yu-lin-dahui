import test from 'node:test';
import assert from 'node:assert/strict';
import {judge,permissionTouches,ownerApproved} from '../scripts/permission-guard-rules.mjs';

const patch=(...lines:string[])=>['@@ -1,2 +1,2 @@',...lines].join('\n');
test('权限守卫: a change to who may do what needs the owner approving the latest commit',()=>{
 const perm={filename:'lib/domain/pets.ts',patch:patch("- if(!isClubOwner(s,a))fail('403')","+ if(!hasOwnerPermissions(s,a))fail('403')")};
 const plain={filename:'lib/domain/pet-battle-rules.ts',patch:patch('-export const x=1;','+export const x=2;')};
 assert.deepEqual(permissionTouches([plain]),[],'a rule change that is not about permissions passes');
 assert.equal(permissionTouches([perm]).length,1);
 assert.equal(permissionTouches([{filename:'app/x.tsx',patch:patch("+ if(a.role==='admin')show()")}]).length,1,'the admin role');
 assert.equal(permissionTouches([{filename:'app/x.tsx',patch:patch("+ if('admin'===me?.role)show()")}]).length,1);
 for(const filename of ['AGENTS.md','lib/domain/ownership.ts','.github/workflows/quality.yml','.github/CODEOWNERS','scripts/permission-guard.mjs','scripts/permission-guard-rules.mjs','docs/OWNER_ADMIN_PERMISSIONS.md'])
  assert.equal(permissionTouches([{filename,patch:patch('+ x')}]).length,1,filename);
 assert.equal(permissionTouches([{filename:'lib/a.ts',previous_filename:'lib/domain/ownership.ts',patch:''}]).length,1,'moving a guarded file away');
 assert.equal(permissionTouches([{filename:'lib/big.ts'}]).length,1,'a diff too big to read is not let through');
 assert.equal(permissionTouches([{filename:'public/x.webp'}]).length,0,'binary files are not permissions');
 const head='abc',owner=(state:string,commit_id=head)=>({user:{login:'SCY210'},state,commit_id});
 assert.equal(judge({author:'zehang0228',headSha:head,files:[plain],reviews:[]}).ok,true);
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[]}).ok,false);
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[owner('CHANGES_REQUESTED')]}).ok,false);
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[owner('APPROVED','old')]}).ok,false,'an approval of an older commit does not count');
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[owner('APPROVED'),owner('CHANGES_REQUESTED')]}).ok,false,'the latest decision counts');
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[owner('CHANGES_REQUESTED','old'),owner('APPROVED'),{user:{login:'SCY210'},state:'COMMENTED',commit_id:head}]}).ok,true);
 assert.equal(judge({author:'zehang0228',headSha:head,files:[perm],reviews:[{user:{login:'zehang0228'},state:'APPROVED',commit_id:head}]}).ok,false,'only the owner approves');
 assert.equal(judge({author:'SCY210',headSha:head,files:[perm],reviews:[]}).ok,true,'the owner’s own pull request');
 assert.equal(ownerApproved([],head),false);
});
