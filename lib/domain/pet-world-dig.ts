import {digLevels,type DigLevel} from './pet-world';

/** 古洞挖宝的格子 (docs/PET_WORLD.md 第 6 节)：扫雷的规矩，全在手机上算，结算只报分数、用时和哪种洞。
 * 塌方是雷；数字是周围八格里塌方的处数；第一下挖的那格和它周围一圈一定没有塌方，所以第一下会挖开一片。 */
export type DigCell={trap:boolean;gem:boolean;open:boolean;flag:boolean;near:number};
export type DigSize={cols:number;rows:number};

/** 第 i 格周围的格子（最多八个） */
export function digAround(i:number,{cols,rows}:DigSize):number[]{
 const x=i%cols,y=Math.floor(i/cols),out:number[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if((dx||dy)&&nx>=0&&ny>=0&&nx<cols&&ny<rows)out.push(ny*cols+nx)}
 return out;
}
/** 第一下挖了 first 之后才埋塌方和宝物：first 和它周围不埋塌方；宝物埋在没有塌方的格子下。
 * 第一下要挖开一片，但不能一下就挖完：摆几次，第一下挖开的格数落在 digFirstOpen 的范围里就用这一盘，都不在就用最接近的 */
export const digFirstOpen=(level:DigLevel):[number,number]=>{const n=digLevels[level].cols*digLevels[level].rows;return [Math.round(n*.16),Math.round(n*.36)]};
export function digDeal(level:DigLevel,first:number,random:()=>number):DigCell[]{
 const [low,high]=digFirstOpen(level);let best:DigCell[]|null=null,off=Infinity;
 for(let n=0;n<40&&off>0;n++){
  const cells=digDealOnce(level,first,random),opened=digOpen(cells,[first],digLevels[level]).cells.filter(c=>c.open).length,miss=opened<low?low-opened:opened>high?opened-high:0;
  if(miss<off){off=miss;best=cells}
 }
 return best!;
}
function digDealOnce(level:DigLevel,first:number,random:()=>number):DigCell[]{
 const info=digLevels[level],n=info.cols*info.rows,cells:DigCell[]=Array.from({length:n},()=>({trap:false,gem:false,open:false,flag:false,near:0}));
 const shuffle=(list:number[])=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list};
 const keep=new Set([first,...digAround(first,info)]);
 shuffle(cells.map((_,i)=>i).filter(i=>!keep.has(i))).slice(0,info.traps).forEach(i=>{cells[i].trap=true});
 shuffle(cells.map((_,i)=>i).filter(i=>!cells[i].trap)).slice(0,info.gems).forEach(i=>{cells[i].gem=true});
 cells.forEach((c,i)=>{c.near=digAround(i,info).filter(k=>cells[k].trap).length});
 return cells;
}
/** 挖开 list 里的格子：是 0 的连着挖开一片（插了旗的不动）。hit 是挖到的塌方，没挖到是 -1 */
export function digOpen(cells:DigCell[],list:number[],size:DigSize):{cells:DigCell[];hit:number}{
 const next=cells.map(c=>({...c})),todo=[...list];let hit=-1;
 while(todo.length){
  const i=todo.pop()!,c=next[i];
  if(c.open||c.flag)continue;
  c.open=true;
  if(c.trap){if(hit<0)hit=i;continue}
  if(c.near===0)todo.push(...digAround(i,size));
 }
 return {cells:next,hit};
}
/** 点一个已经挖开的数字：周围插的旗够数了，就把剩下的都挖开。旗不够数就什么也不做 (null) */
export function digChord(cells:DigCell[],i:number,size:DigSize):{cells:DigCell[];hit:number}|null{
 const c=cells[i],around=digAround(i,size);
 if(!c.open||c.trap||!c.near||around.filter(k=>cells[k].flag).length!==c.near)return null;
 const rest=around.filter(k=>!cells[k].open&&!cells[k].flag);
 return rest.length?digOpen(cells,rest,size):null;
}
export const digFlag=(cells:DigCell[],i:number)=>cells[i].open?cells:cells.map((c,k)=>k===i?{...c,flag:!c.flag}:c);
/** 现在的局面：挖到几块宝、插了几面旗、还有几格安全的没挖 */
export const digCount=(cells:DigCell[])=>({gems:cells.filter(c=>c.open&&c.gem).length,flags:cells.filter(c=>c.flag&&!c.open).length,left:cells.filter(c=>!c.trap&&!c.open).length});
/** 这一局的分数：挖到的宝物，全部清完再加 bonus */
export const digScore=(level:DigLevel,cells:DigCell[])=>{const n=digCount(cells);return n.gems+(n.left===0?digLevels[level].bonus:0)};
