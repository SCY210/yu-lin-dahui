import assert from 'node:assert/strict';
import test from 'node:test';
import {namefallStart,namefallFinish,namefallNodes,namefallChapters} from '../lib/domain/pet-namefall-script';

test('无球新第一卷有六章，所有旧路方向最终合流且通过五次借宠战才结卷',()=>{
 const reached=new Set<string>(),endings:string[][]=[];
 function walk(id:string,visited:string[],fights:string[]){
  assert.ok(!visited.includes(id),'剧情不应出现无法离开的循环');
  const node=namefallNodes[id];assert.ok(node,'没有目标幕：'+id);reached.add(id);
  assert.ok(node.chapter>0&&node.chapter<=namefallChapters.length);
  assert.ok(node.lines.length>0&&node.aim);
  assert.ok(node.lines.every(l=>Array.from(l.text).length<=120),id);
  if(id===namefallFinish){assert.equal(visited.at(-1),'return-shore');endings.push(fights);return}
  const targets=node.choices?.map(c=>c.to)??(node.next?[node.next]:[]);
  assert.ok(targets.length,id);
  for(const target of targets)walk(target,[...visited,id],node.fight?[...fights,node.fight]:fights);
 }
 walk(namefallStart,[],[]);
 assert.equal(reached.size,Object.keys(namefallNodes).length);
 assert.ok(endings.length>1&&endings.every(path=>path.length===5&&path.at(-1)==='final'));
 assert.deepEqual(new Set(endings.map(path=>path[3])),new Set(['escort','surge']));
 assert.doesNotMatch(Object.values(namefallNodes).flatMap(n=>n.lines).map(l=>l.text).join(''),/羽毛球|比分|记分|球场|裁判|查账|一比一/);
});
