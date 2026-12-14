import {splitStoryLine,type StoryPerson} from './pet-story-illustration';

type Page={text:string;speaker?:StoryPerson};
const stop=/[。！？；！？，、：…」”]/u;
function add(out:Page[],text:string,speaker?:StoryPerson){
 const chars=Array.from(text);
 for(let start=0;start<chars.length;){
  const max=Math.min(start+120,chars.length);
  let edge=max;
  if(max<chars.length){
   while(edge>start+55&&!stop.test(chars[edge-1]))edge--;
   if(edge<=start+55)edge=max;
  }
  out.push({text:chars.slice(start,edge).join(''),speaker});
  start=edge;
 }
}
export function storyPages(node:string,lines:readonly string[]){
 const out:Page[]=[];
 for(const [i,text] of lines.entries()){
  const direct=splitStoryLine(node,text,i);
  if(!direct)add(out,text);
  else{
   add(out,direct.before);
   add(out,direct.quote,direct.speaker);
   add(out,direct.after);
  }
 }
 return out;
}

type StoryStorage=Pick<Storage,'getItem'|'setItem'>;
const key=(actor:string,node:string)=>`pet-story-reading:v1:${encodeURIComponent(actor)}:${node}`;
export function storyReadingIndex(storage:StoryStorage|undefined,actor:string|undefined,node:string,final:number,fallback=0){
 if(actor&&storage)try{
  const raw=storage.getItem(key(actor,node));
  if(raw!==null&&/^\d+$/.test(raw))return Math.min(Number(raw),final);
 }catch{/* 浏览器禁用本地存储，游戏照常使用内存 */}
 return Math.max(0,Math.min(fallback,final));
}
export function saveStoryReading(storage:StoryStorage|undefined,actor:string|undefined,node:string,index:number){
 if(actor&&storage)try{storage.setItem(key(actor,node),String(index))}catch{/* 不阻止剧情 */}
}
