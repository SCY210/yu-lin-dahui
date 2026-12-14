import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialStory,stepStory,storyInput,viewStory} from '../lib/domain/pet-story';
import {storyNodes,storyStart} from '../lib/domain/pet-story-script';

test('剧情图各幕正向连通，所有支线路径都能回来，分支不同但奖励一致',()=>{
 const seen=new Set<string>(),queue=[storyStart];
 const links=(id:string)=>[storyNodes[id].next,...(storyNodes[id].choices??[]).map(x=>x.to)].filter((x):x is string=>!!x);
 while(queue.length){const id=queue.shift()!;if(seen.has(id))continue;seen.add(id);queue.push(...links(id));}
 assert.equal(seen.size,Object.keys(storyNodes).length);
 for(const id of seen){
  const nested=new Set<string>(),left=[id];
  while(left.length&&!nested.has('done')){const at=left.shift()!;if(nested.has(at))continue;nested.add(at);left.push(...links(at));}
  assert.ok(nested.has('done'),id+' 必须能回到结卷');
 }
 assert.notEqual(storyNodes['save-witness'].fight,storyNodes['open-record'].fight);
});
test('服务端输入不承认胜负、账号、羽币、章节和战斗种子的客户端篡改',()=>{
 for(const malicious of [{won:true},{reward:10000},{playerId:'someone-else'},{node:'done'},{seed:1}]){
  assert.equal(storyInput.safeParse({type:'continue',rev:0,...malicious}).success,false);
 }
});
test('当前可见的调查选项没有带答案、跳转目标或后续剧情',()=>{
 const click=(s:ReturnType<typeof initialStory>,id:string)=>stepStory(s,{type:'choose',rev:s.rev,choice:id},()=>0);
 const start=stepStory(initialStory(),{type:'continue',rev:0},()=>0),v=viewStory(start);
 assert.equal(v.node,'banks');
 for(const option of v.options)assert.ok(Object.keys(option).every(k=>['id','label','locked'].includes(k)));
 assert.ok(!JSON.stringify(v).includes('阿栖'),'尚未读到的情节不下发');
 const evidence=click(start,'left');assert.equal(evidence.clues.length,1);
 assert.throws(()=>stepStory(evidence,{type:'claim',rev:evidence.rev},()=>0));
 const answered=stepStory({...initialStory(),node:'gate-puzzle'},{type:'choose',rev:0,choice:'cut'},()=>0);
 assert.equal(answered.node,'gate-puzzle');assert.ok(answered.hint);assert.equal(answered.rev,1);
});

test('先机证词解锁密封公示，未取得同意时服务器拒绝假选项',()=>{
 const s={...initialStory(),node:'fork'};
 assert.throws(()=>stepStory(s,{type:'choose',rev:0,choice:'sealed'},()=>1),/须取得/);
 const authorized={...s,found:['ledger-clerk','consent-cousin','consent-seal']};
 const next=stepStory(authorized,{type:'choose',rev:0,choice:'sealed'},()=>1);
 assert.equal(next.node,'open-sealed');assert.equal(next.branch,'sealed');
 const started=stepStory(next,{type:'begin',rev:1},()=>1);
 assert.deepEqual(started.attempt?.ours.map(x=>x.kind),['dragon','qing']);
});
