import {createHash} from 'node:crypto';
import {isSharedValue} from './club-view-shared';
import {clubPartsField,clubPartsHeader,clubPartsVersion,clubPartTokenLength,clubPartToken} from './contracts/club-parts';

/** Delta club reads (lib/contracts/club-parts.ts, docs/PERFORMANCE_BUDGET.md). Every top-level key of a club view is a
 * part; a large part is cut into pieces (segments of rows or keys) with stable, content-defined boundaries, and every
 * piece has a hash of its path and JSON. A client that sends the hashes of the pieces it holds gets only the others.
 *
 * A piece is left out only when the client claims its current hash, computed from this viewer's own view. Claimed
 * hashes therefore never reveal or skip anything the viewer could not read in full: a client claiming a hash it does
 * not hold just lacks that piece, notices it (it checks every piece against the full hash) and reads again in full.
 * The pieces of a value that never changes (deep-frozen by deepFreeze, lib/club-view-shared.ts) are cut, serialized and
 * hashed once, by identity: the parts shared by every request of a revision cost one serialization in total. */
export {clubPartsHeader};

type Segment={inner:string;count:number;hash?:string};
type Piece=
 |{kind:'leaf';path:string;size:number;json:string;hash?:string;shape?:string}
 |{kind:'a'|'o';path:string;size:number;segments:Segment[];shape?:string}
 |{kind:'k';path:string;size:number;children:[string,Piece][];shape?:string};

/** A value smaller than this stays one piece; larger arrays and objects are cut into pieces of about `target`. */
const minSplit=24*1024,target=12*1024,maxSegments=64,maxDepth=2,keyedLimit=16;
const pieces=new WeakMap<object,Map<string,Piece>>(),rowJson=new WeakMap<object,string>();

/** 96 bits of SHA-256 over the piece's path, kind and JSON, as 16 URL-safe base64 characters. */
function digest(path:string,kind:string,text:string){
 return createHash('sha256').update(path+'\u0000'+kind).update(text).digest('base64').slice(0,16).replaceAll('+','-').replaceAll('/','_');
}
/** FNV-1a: picks segment boundaries from row keys, so they move only where rows change. */
function fnv(text:string){let h=0x811c9dc5;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)}return h>>>0}
function leaf(path:string,json:string):Piece{return {kind:'leaf',path,size:json.length,json}}
/** JSON of a list item, as inside JSON.stringify of the list. A shared row of a fresh list keeps its JSON. */
function itemJson(item:unknown,cache:boolean){
 if(cache&&isSharedValue(item)&&!Array.isArray(item)){let json=rowJson.get(item);if(json===undefined){json=JSON.stringify(item);rowJson.set(item,json)}return json}
 return JSON.stringify(item)??'null';
}
/** What keeps a row with its neighbours: its activity, else its player, else its id, else its content. */
function rowKey(item:unknown,json:string){
 if(item&&typeof item==='object'&&!Array.isArray(item)){const row=item as Record<string,unknown>;for(const key of ['eventId','playerId','id'])if(typeof row[key]==='string')return key+':'+row[key]}
 return json;
}
/** Cuts after a run of equal keys whose hash falls on the mask. The mask (a power of two) aims at `target` bytes a
 * segment; it depends only on the average run size, so it changes rarely as the club grows. */
function segments(items:string[],keys:string[],size:number):Segment[]{
 const ends:number[]=[];
 for(let i=0;i<items.length;i++)if(i+1===items.length||keys[i+1]!==keys[i])ends.push(i+1);
 let mask=2**Math.min(10,Math.max(0,Math.round(Math.log2(target*ends.length/size))));
 while(ends.length/mask>maxSegments)mask*=2;
 const result:Segment[]=[];let start=0;
 for(const end of ends)if(end===items.length||(fnv(keys[end-1])&(mask-1))===0){result.push({inner:items.slice(start,end).join(','),count:end-start});start=end}
 return result;
}
function pieceOf(value:unknown,path:string,depth:number):Piece|undefined{
 const shared=isSharedValue(value);
 if(shared){const hit=pieces.get(value)?.get(path);if(hit)return hit}
 const piece=cut(value,path,depth,shared);
 if(shared&&piece){let byPath=pieces.get(value);if(!byPath)pieces.set(value,byPath=new Map());byPath.set(path,piece)}
 return piece;
}
function cut(value:unknown,path:string,depth:number,shared:boolean):Piece|undefined{
 if(value===null||typeof value!=='object'||depth>maxDepth||typeof (value as {toJSON?:unknown}).toJSON==='function'){const json=JSON.stringify(value);return json===undefined?undefined:leaf(path,json)}
 if(Array.isArray(value)){
  // 已结算的费用预览会跨版本复用，只序列化变动的活动。
  const cacheRows=!shared||path==='drafts';
  const items=value.map(item=>itemJson(item,cacheRows)),size=items.reduce((sum,item)=>sum+item.length+1,1);
  if(size<minSplit||items.length<2)return leaf(path,'['+items.join(',')+']');
  return {kind:'a',path,size,segments:segments(items,items.map((json,i)=>rowKey(value[i],json)),size)};
 }
 const record=value as Record<string,unknown>,keys=Object.keys(record);
 if(keys.length<=keyedLimit){
  const children:[string,Piece][]=[];let size=1;
  for(const key of keys){const child=pieceOf(record[key],path+'/'+key,depth+1);if(child){children.push([key,child]);size+=key.length+3+child.size}}
  if(size<minSplit)return leaf(path,'{'+children.map(([key,child])=>JSON.stringify(key)+':'+whole(child)).join(',')+'}');
  return {kind:'k',path,size,children};
 }
 const items:string[]=[],names:string[]=[];
 for(const key of keys){const json=JSON.stringify(record[key]);if(json!==undefined){items.push(JSON.stringify(key)+':'+json);names.push(key)}}
 const size=items.reduce((sum,item)=>sum+item.length+1,1);
 if(size<minSplit||items.length<2)return leaf(path,'{'+items.join(',')+'}');
 return {kind:'o',path,size,segments:segments(items,names,size)};
}
/** Exactly JSON.stringify of the value the piece was cut from. */
function whole(piece:Piece):string{
 if(piece.kind==='leaf')return piece.json;
 if(piece.kind==='k')return '{'+piece.children.map(([key,child])=>JSON.stringify(key)+':'+whole(child)).join(',')+'}';
 const inner=piece.segments.map(s=>s.inner).join(',');
 return piece.kind==='a'?'['+inner+']':'{'+inner+'}';
}
const segmentHash=(piece:Piece&{segments:Segment[]},s:Segment)=>s.hash??=digest(piece.path,piece.kind,s.inner);
function shape(piece:Piece):string{
 if(piece.shape!==undefined)return piece.shape;
 if(piece.kind==='leaf')return piece.shape='"'+(piece.hash??=digest(piece.path,'leaf',piece.json))+'"';
 if(piece.kind==='k')return piece.shape='{"k":{'+piece.children.map(([key,child])=>JSON.stringify(key)+':'+shape(child)).join(',')+'}}';
 return piece.shape='{"'+piece.kind+'":['+piece.segments.map(s=>'["'+segmentHash(piece,s)+'",'+s.count+']').join(',')+']}';
}
/** What the client lacks of a piece, in the response form (lib/contracts/club-parts.ts); undefined when it holds all. */
function lacking(piece:Piece,held:Set<string>):string|undefined{
 shape(piece);
 if(piece.kind==='leaf')return held.has(clubPartToken(piece.hash!))?undefined:piece.json;
 if(piece.kind==='k'){
  const sent=piece.children.flatMap(([key,child])=>{const body=lacking(child,held);return body===undefined?[]:[JSON.stringify(key)+':'+body]});
  return sent.length?'{'+sent.join(',')+'}':undefined;
 }
 const [open,close]=piece.kind==='a'?['[',']']:['{','}'];
 const sent=piece.segments.map(s=>held.has(clubPartToken(segmentHash(piece,s)))?'0':open+s.inner+close);
 return sent.some(item=>item!=='0')?'['+sent.join(',')+']':undefined;
}

/** The pieces a request claims to hold, or null when it does not use this protocol version (it gets a full response).
 * A malformed or oversized list holds nothing. */
export function heldClubParts(header:string|null):Set<string>|null{
 const value=header?.trim();
 if(!value?.startsWith(clubPartsVersion+':'))return null;
 const tokens=value.slice(clubPartsVersion.length+1),held=new Set<string>();
 if(tokens.length>8192||tokens.length%clubPartTokenLength||!/^[A-Za-z0-9_-]*$/.test(tokens))return held;
 for(let i=0;i<tokens.length;i+=clubPartTokenLength)held.add(tokens.slice(i,i+clubPartTokenLength));
 return held;
}

/** The body of a club read. Without the header: exactly JSON.stringify(view); shared parts reuse their JSON. With it:
 * what the client lacks of each part, then `$parts` with the shape of every part in order. */
export function clubReadBody(view:object,header:string|null){
 const held=heldClubParts(header),fields:string[]=[],shapes:string[]=[];
 for(const [key,value] of Object.entries(view)){
  const name=JSON.stringify(key);
  if(!held){
   const json=isSharedValue(value)?whole(pieceOf(value,key,0)!):JSON.stringify(value);
   if(json!==undefined)fields.push(name+':'+json);
   continue;
  }
  const piece=pieceOf(value,key,0);
  if(!piece)continue;
  shapes.push(name+':'+shape(piece));
  const body=lacking(piece,held);
  if(body!==undefined)fields.push(name+':'+body);
 }
 if(held)fields.push(JSON.stringify(clubPartsField)+':{'+shapes.join(',')+'}');
 return '{'+fields.join(',')+'}';
}
