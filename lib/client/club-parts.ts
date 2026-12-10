import {clubPartsField,clubPartsHeader,clubPartsVersion,clubPartToken,isClubPartHash,type ClubPartShape} from '../contracts/club-parts';

export {clubPartsHeader};
type View=Record<string,unknown>;
type Shapes=Record<string,ClubPartShape>;
/** A view the client holds with the shapes (`$parts`) of the response it was completed from. */
export type HeldClubParts={data:View;shapes:Shapes};
const isObject=(value:unknown):value is View=>!!value&&typeof value==='object'&&!Array.isArray(value);
const own=(value:object,key:string)=>Object.prototype.hasOwnProperty.call(value,key);
const isCount=(value:unknown):value is number=>Number.isSafeInteger(value)&&(value as number)>0;
const missing=Symbol('missing');

function validShape(shape:unknown,depth:number):shape is ClubPartShape{
 if(isClubPartHash(shape))return true;
 if(!isObject(shape)||depth>3)return false;
 const kinds=Object.keys(shape);
 if(kinds.length!==1)return false;
 const list=shape[kinds[0]];
 if(kinds[0]==='a'||kinds[0]==='o')return Array.isArray(list)&&list.length>0&&list.every(item=>Array.isArray(item)&&item.length===2&&isClubPartHash(item[0])&&isCount(item[1]));
 return kinds[0]==='k'&&isObject(list)&&Object.entries(list).every(([key,child])=>key!=='__proto__'&&validShape(child,depth+1));
}
function hashes(shape:ClubPartShape,out:string[]){
 if(typeof shape==='string')out.push(shape);
 else if('k' in shape)for(const child of Object.values(shape.k))hashes(child,out);
 else for(const [hash] of 'a' in shape?shape.a:shape.o)out.push(hash);
}

/** The X-Club-Parts request value: the protocol version, then the token of every piece held (none on a first read). */
export function clubPartsRequest(held:HeldClubParts|null){
 const all:string[]=[];
 for(const shape of Object.values(held?.shapes??{}))hashes(shape,all);
 const tokens=[...new Set(all.map(clubPartToken))].join('');
 return clubPartsVersion+':'+(tokens.length<=8192?tokens:'');
}

/** Every piece of a held value by hash: a whole value, the rows of an array segment or the keys of an object segment.
 * Segments whose counts do not add up to the value held are left out. */
type Held=Map<string,{value:unknown}|{rows:unknown[]}|{entries:[string,unknown][]}>;
function collect(shape:ClubPartShape,value:unknown,out:Held){
 if(typeof shape==='string'){out.set(shape,{value});return}
 if('k' in shape){if(isObject(value))for(const [key,child] of Object.entries(shape.k))if(own(value,key))collect(child,value[key],out);return}
 const list='a' in shape?shape.a:shape.o,entries='a' in shape?(Array.isArray(value)?value:null):(isObject(value)?Object.entries(value):null);
 if(!entries||list.reduce((sum,[,count])=>sum+count,0)!==entries.length)return;
 let at=0;
 for(const [hash,count] of list){const slice=entries.slice(at,at+count);at+=count;out.set(hash,'a' in shape?{rows:slice}:{entries:slice as [string,unknown][]})}
}
const sameShape=(a:ClubPartShape,b:ClubPartShape)=>a===b||typeof a!=='string'&&typeof b!=='string'&&JSON.stringify(a)===JSON.stringify(b);
/** One value from what was sent of it (`sent`: whether the response carries it) and the pieces held. */
function build(shape:ClubPartShape,sent:boolean,body:unknown,old:{shape:ClubPartShape;value:unknown}|null,held:()=>Held):unknown{
 if(!sent&&old&&sameShape(old.shape,shape))return old.value;
 if(typeof shape==='string'){
  if(sent)return body;
  const piece=held().get(shape);
  return piece&&'value' in piece?piece.value:missing;
 }
 if('k' in shape){
  if(sent&&!isObject(body))return missing;
  if(sent&&Object.keys(body as View).some(key=>!own(shape.k,key)))return missing;
  const result:View={},previous=old&&typeof old.shape!=='string'&&'k' in old.shape&&isObject(old.value)?{shapes:old.shape.k,value:old.value}:null;
  for(const [key,child] of Object.entries(shape.k)){
   const childSent=sent&&own(body as View,key);
   const value=build(child,childSent,childSent?(body as View)[key]:undefined,previous&&own(previous.shapes,key)&&own(previous.value,key)?{shape:previous.shapes[key],value:previous.value[key]}:null,held);
   if(value===missing)return missing;
   result[key]=value;
  }
  return result;
 }
 const array='a' in shape,list=array?shape.a:shape.o;
 if(sent&&(!Array.isArray(body)||body.length!==list.length))return missing;
 const rows:unknown[]=[],record:View={};
 for(const [i,[hash,count]] of list.entries()){
  const item=sent?(body as unknown[])[i]:0;
  if(item===0){
   const piece=held().get(hash);
   if(array){if(!piece||!('rows' in piece)||piece.rows.length!==count)return missing;for(const row of piece.rows)rows.push(row)}
   else{if(!piece||!('entries' in piece)||piece.entries.length!==count)return missing;for(const [key,value] of piece.entries)record[key]=value}
  }else if(array){if(!Array.isArray(item)||item.length!==count)return missing;for(const row of item)rows.push(row)}
  else{if(!isObject(item)||Object.keys(item).length!==count||own(item,'__proto__'))return missing;for(const [key,value] of Object.entries(item))record[key]=value}
 }
 return array?rows:record;
}

/** A read response as the full view it stands for. A response without `$parts` is already complete (a server that does
 * not answer in parts, or a setup or join response): shapes are null. A response in parts is completed into a NEW
 * object in the server's order from what was sent and the pieces `held`: parts sent are taken as received, unchanged
 * ones keep their held object, keys missing from `$parts` are dropped. Null when it cannot be completed exactly (a piece
 * left out that is not held under that very hash, or a malformed response): the caller then reads again in full. */
export function mergeClubParts(body:unknown,held:HeldClubParts|null):{data:unknown;shapes:Shapes|null}|null{
 if(!isObject(body)||!own(body,clubPartsField))return {data:body,shapes:null};
 const list=body[clubPartsField];
 if(!isObject(list))return null;
 for(const key of Object.keys(body))if(key!==clubPartsField&&!own(list,key))return null;
 const data:View={},shapes:Shapes={};
 for(const [key,shape] of Object.entries(list)){
  if(key===clubPartsField||key==='__proto__'||!validShape(shape,0))return null;
  const old=held&&own(held.shapes,key)&&own(held.data,key)?{shape:held.shapes[key],value:held.data[key]}:null;
  let pieces:Held|null=null;
  const value=build(shape,own(body,key),body[key],old,()=>{if(!pieces){pieces=new Map();if(old)collect(old.shape,old.value,pieces)}return pieces});
  if(value===missing)return null;
  data[key]=value;shapes[key]=shape;
 }
 return {data,shapes};
}
