import assert from 'node:assert/strict';
import test from 'node:test';
import {saveStoryReading,storyPages,storyReadingIndex} from '../app/pet-story-reader';
import {storyNodes} from '../lib/domain/pet-story-script';

test('拆页保留各幕每一个字符并可识别已有说话人',()=>{
 for(const [id,node] of Object.entries(storyNodes)){
  const pages=storyPages(id,node.lines);
  assert.equal(pages.map(p=>p.text).join(''),node.lines.join(''),id);
  assert.ok(pages.every(p=>Array.from(p.text).length<=120),id);
 }
 const opening=storyPages('shore',storyNodes.shore.lines);
 assert.ok(opening.some(p=>p.speaker==='wen'&&p.text.includes('发球前')));
 assert.ok(opening.some(p=>!p.speaker&&p.text.includes('岑衡'))===false);
});

test('浏览位置按账号和场景隔离，没有账号不保存，旧档受限于当前页数',()=>{
 const map=new Map<string,string>(),storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}};
 saveStoryReading(storage,'甲','shore',3);
 saveStoryReading(storage,undefined,'shore',4);
 assert.equal(map.size,1);
 assert.equal(storyReadingIndex(storage,'甲','shore',4),3);
 assert.equal(storyReadingIndex(storage,'乙','shore',4),0);
 assert.equal(storyReadingIndex(storage,'甲','banks',4),0);
 assert.equal(storyReadingIndex(storage,'甲','shore',2),2);
 assert.equal(storyReadingIndex(storage,'first','shore',4,4),4);
 assert.equal(storyReadingIndex(undefined,'甲','shore',4),0);
});
