/** Row lists of a club state shared between requests (lib/club-view-shared.ts). Such a list never changes, so it is
 * indexed once and every request reuses the index; any other list is scanned exactly as before. Results are the same
 * rows in the same order as Array#filter and Array#find.
 * Shared lists are marked rather than frozen: V8 runs filter, some and find several times slower on frozen arrays, and
 * the read path scans these lists constantly. Their rows are frozen, and tests freeze the lists too (strict mode). */
const shared=new WeakSet<object>();
const groups=new WeakMap<object,Map<PropertyKey,Map<string,unknown[]>>>();
const firsts=new WeakMap<object,Map<string,unknown>>();
export function markSharedRows(rows:readonly unknown[]){shared.add(rows)}
export const isSharedRows=(rows:readonly unknown[])=>shared.has(rows)||Object.isFrozen(rows);

/** `rows.filter(row=>row[key]===value)`; a fresh array the caller may change. */
export function rowsWhere<T,K extends keyof T>(rows:readonly T[],key:K,value:T[K]&string):T[]{
 if(!isSharedRows(rows))return rows.filter(row=>row[key]===value);
 let byKey=groups.get(rows);if(!byKey){byKey=new Map();groups.set(rows,byKey)}
 let index=byKey.get(key) as Map<string,T[]>|undefined;
 if(!index){
  index=new Map();
  for(const row of rows){const v=row[key];if(typeof v!=='string')continue;const list=index.get(v);if(list)list.push(row);else index.set(v,[row])}
  byKey.set(key,index as Map<string,unknown[]>);
 }
 return index.get(value)?.slice()??[];
}

/** `rows.find(row=>row.id===id)`. */
export function findById<T extends {id:string}>(rows:readonly T[],id:string|undefined):T|undefined{
 if(!isSharedRows(rows))return rows.find(row=>row.id===id);
 if(typeof id!=='string')return undefined;
 let index=firsts.get(rows) as Map<string,T>|undefined;
 if(!index){index=new Map();for(const row of rows)if(typeof row.id==='string'&&!index.has(row.id))index.set(row.id,row);firsts.set(rows,index)}
 return index.get(id);
}

/** 同一组比赛还须保持相同次序。只读行只在增量快照确实没有替换它时才保持引用。 */
export function sameFrozenRows<T extends object>(before:readonly T[],after:readonly T[]){
 return before.length===after.length&&after.every((row,i)=>row===before[i]&&Object.isFrozen(row));
}
