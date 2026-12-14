'use client';
import {Fragment,useEffect,useRef,useState,type ReactNode} from 'react';
import './pet-guide.css';

const source='/guides/pet-beginner-v56.md';
type Chapter={title:string;lines:string[]};
type Guide={intro:string[];chapters:Chapter[]};
let cached:Guide|undefined;

function parseGuide(content:string):Guide{
 const intro:string[]=[],chapters:Chapter[]=[];
 for(const raw of content.split(/\r?\n/)){
  const line=raw.trim();
  if(line.startsWith('# '))continue; // the panel itself supplies the accessible h2
  if(line.startsWith('## '))chapters.push({title:line.slice(3),lines:[]});
  else (chapters.at(-1)?.lines??intro).push(line);
 }
 if(!chapters.length)throw Error('教程内容暂不可用');
 return {intro,chapters};
}

/** This small reader supports only the Markdown used in our published guide.
 * Everything, including anything resembling HTML or a URL, goes through React as text. */
function inline(text:string){
 return text.split(/(\*\*[^*]+?\*\*|\*[^*]+?\*)/u).map((part,i)=>
  part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:
  part.startsWith('*')&&part.endsWith('*')&&part.length>2?<em key={i}>{part.slice(1,-1)}</em>:part);
}
const cells=(line:string)=>line.replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim());
const tableDivider=(line:string)=>/^\|/.test(line)&&cells(line).every(cell=>/^:?-+:?$/.test(cell));
const listItem=/^(?:([-*])\s+|\d+\.\s+)(.+)$/;
function blocks(lines:string[]):ReactNode[]{
 const out:ReactNode[]=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i],key=i;
  if(!line)continue;
  if(line.startsWith('### ')){out.push(<h4 key={key}>{inline(line.slice(4))}</h4>);continue}
  if(line.startsWith('|')&&tableDivider(lines[i+1]??'')){
   const headings=cells(line),rows:string[][]=[];i++;
   while(lines[i+1]?.startsWith('|'))rows.push(cells(lines[++i]));
   out.push(<div className="pet-guide-table" key={key} tabIndex={0} role="region" aria-label="表格，可以左右滚动">
    <table><thead><tr>{headings.map((item,k)=><th key={k} scope="col">{inline(item)}</th>)}</tr></thead>
     <tbody>{rows.map((row,k)=><tr key={k}>{headings.map((_,j)=><td key={j}>{inline(row[j]??'')}</td>)}</tr>)}</tbody></table>
   </div>);continue;
  }
  const first=listItem.exec(line);
  if(first){
   const items=[first[2]],List=first[1]?'ul':'ol';
   while(i+1<lines.length){
    const next=listItem.exec(lines[i+1]);
    if(!next||Boolean(next[1])!==Boolean(first[1]))break;
    items.push(next[2]);i++;
   }
   out.push(<List key={key}>{items.map((item,j)=><li key={j}>{inline(item)}</li>)}</List>);continue;
  }
  out.push(<p key={key}>{inline(line)}</p>);
 }
 return out;
}

export default function PetGuide(){
 const [guide,setGuide]=useState(cached),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[chapter,setChapter]=useState(0);
 const heading=useRef<HTMLHeadingElement>(null),moveFocus=useRef(false);
 useEffect(()=>{
  if(guide)return
  const controller=new AbortController();
  void (async()=>{
   try{
    const response=await fetch(source,{signal:controller.signal});
    if(!response.ok)throw Error('无法载入');
    const data=parseGuide(await response.text());
    if(!controller.signal.aborted){cached=data;setGuide(data)}
   }catch{if(!controller.signal.aborted)setError(true)}
  })();
  return ()=>controller.abort();
 },[attempt,guide]);
 useEffect(()=>{
  if(moveFocus.current){moveFocus.current=false;heading.current?.focus()}
 },[chapter]);
 const select=(index:number)=>{if(index!==chapter){moveFocus.current=true;setChapter(index)}};
 if(error)return <div role="alert"><p>教程暂时没载入，请稍后重试。</p>
  <button type="button" className="secondary" onClick={()=>{setError(false);setAttempt(n=>n+1)}}>重新加载教程</button></div>;
 if(!guide)return <p role="status">正在加载教程…</p>;
 const current=guide.chapters[chapter];
 return <div className="pet-guide-reader">
  <div className="pet-guide-intro">{blocks(guide.intro)}</div>
  <nav className="pet-guide-nav" aria-label="教程目录">
   <label>章节目录<select value={chapter} onChange={event=>select(Number(event.target.value))}>
    {guide.chapters.map(({title},i)=><option value={i} key={i}>{i+1}. {title}</option>)}
   </select></label>
   <div className="pet-guide-page">
    <button type="button" className="secondary" disabled={chapter===0} onClick={()=>select(chapter-1)}>上一章</button>
    <span>{chapter+1} / {guide.chapters.length}</span>
    <button type="button" className="secondary" disabled={chapter+1===guide.chapters.length} onClick={()=>select(chapter+1)}>下一章</button>
   </div>
  </nav>
  <article className="pet-guide-article" aria-label={current.title}>
   <h3 ref={heading} tabIndex={-1}>{current.title}</h3>
   {blocks(current.lines).map((block,i)=><Fragment key={i}>{block}</Fragment>)}
  </article>
  <div className="pet-guide-page pet-guide-foot">
   <button type="button" className="secondary" disabled={chapter===0} onClick={()=>select(chapter-1)}>上一章</button>
   <button type="button" className="secondary" disabled={chapter+1===guide.chapters.length} onClick={()=>select(chapter+1)}>下一章</button>
  </div>
 </div>;
}
