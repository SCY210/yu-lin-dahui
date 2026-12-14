import {z} from 'zod';
import {firstStoryVolume,payStoryVolume,storyMembership as membership,storyRewardStatus,volumeReward} from './pet-story-volume-rewards';
import {initialStory,stampStory,stepStory,storyInput,viewStory,type StoryState} from './domain/pet-story';
import type {StoryNode} from './domain/pet-story-script';
import {namefallNodes,namefallStart} from './domain/pet-namefall-script';
import {raw} from './store';
import {RequestError} from './request-body';

const encounters={stele:'wax',knots:'drum',ferry:'mirage',surge:'hound',escort:'expose',final:'knot'} as const;
/** Register only published, server-validated graphs. An unknown volume is never payable. */
const volume={...firstStoryVolume,start:namefallStart};
const inputSchema=z.union([storyInput,z.object({type:z.literal('claimLegacy'),rev:z.number().int().nonnegative().safe()}).strict(),z.object({type:z.literal('restart'),rev:z.number().int().nonnegative().safe()}).strict()]);
export type NamefallInput=z.infer<typeof inputSchema>;
const graph:Record<string,StoryNode>=Object.fromEntries(Object.entries(namefallNodes).map(([id,node])=>[id,{
 chapter:node.chapter,title:node.title,lines:node.lines.map(line=>line.text),next:node.next,choices:node.choices,
 ...(node.fight?{fight:encounters[node.fight]}:{})
}]));
const mismatch=()=>new RequestError('剧情进度已变化，请同步后继续',409);
async function current(userId:string){
 const keyPrefix='story:volume:v1:'+volume.id+':';
 const row=await raw().prepare(`SELECT p.id AS player,
  (SELECT payload FROM settings WHERE id=?||p.id) AS payload ${membership}`)
  .bind(keyPrefix,userId).first<{player:string;payload:string|null}>();
 if(!row)throw new RequestError('仅已启用的正式球友可以进入剧情',403);
 const state=row.payload===null?initialStory(volume.start):JSON.parse(row.payload) as StoryState;
 if(state.version!==1||!Object.hasOwn(graph,state.node))throw new RequestError('剧情存档版本不匹配',409);
 return {...row,state,key:keyPrefix+row.player};
}
async function view(userId:string,row:Awaited<ReturnType<typeof current>>){
 const s=row.state,node=namefallNodes[s.node];
 const status=await storyRewardStatus(userId,row.player,volume);
 const base=viewStory(s,graph,volumeReward(volume));
 return {...base,volume:volume.ordinal,volumeId:volume.id,place:node.place,aim:node.aim,dialogue:node.lines,startedAt:s.startedAt??null,finishedAt:s.finishedAt??null,claimed:base.claimed||status.paid,legacy:status.legacyView};
}
export async function namefallRead(userId:string){return view(userId,await current(userId))}
export async function namefallWrite(userId:string,input:unknown){
 const parsed=inputSchema.safeParse(input);
 if(!parsed.success)throw new RequestError('剧情指令无效',400);
 const cmd=parsed.data,row=await current(userId);
 if(cmd.type==='claim'||cmd.type==='claimLegacy'){
  const status=await storyRewardStatus(userId,row.player,volume);
  if(status.paid)return view(userId,row);
  if(cmd.rev!==row.state.rev)throw mismatch();
  if(cmd.type==='claimLegacy'){
   const key='story:first-match:v1:'+row.player;
   const saved=await raw().prepare('SELECT payload FROM settings WHERE id=?').bind(key).first<{payload:string}>();
   const old=saved?.payload?JSON.parse(saved.payload) as StoryState:null;
   if(old?.version!==1||old.node!=='done'||!saved)throw new RequestError('请先正式通关，试阅不算',409);
   await payStoryVolume(userId,row.player,volume,{key,payload:saved.payload,next:{...old,claimed:true,rev:old.rev+(old.claimed?0:1)}});
  }else{
   if(row.state.node!=='done'||row.payload===null)throw new RequestError('请先正式通关，试阅不算',409);
   await payStoryVolume(userId,row.player,volume,{key:row.key,payload:row.payload,next:{...row.state,claimed:true,rev:row.state.rev+1}});
  }
  return namefallRead(userId);
 }
 let state:StoryState;
 try{
  if(cmd.type==='restart'){
   if(cmd.rev!==row.state.rev||row.state.node!=='done'||!(await storyRewardStatus(userId,row.player,volume)).paid)throw mismatch();
   state={...initialStory(volume.start),rev:row.state.rev+1,startedAt:row.state.startedAt,finishedAt:row.state.finishedAt};
  }else state=stampStory(row.state,stepStory(row.state,cmd,()=>crypto.getRandomValues(new Uint32Array(1))[0],graph),Date.now());
 }
 catch(e){throw new RequestError(e instanceof Error?e.message:'剧情操作失败',409)}
 const updated=await raw().prepare(`INSERT INTO settings(id,payload)
  SELECT ?,? WHERE (SELECT payload FROM settings WHERE id=?) IS ?
   AND EXISTS(SELECT 1 ${membership} AND p.id=?)
  ON CONFLICT(id) DO UPDATE SET payload=excluded.payload RETURNING id`).bind(row.key,JSON.stringify(state),row.key,row.payload,userId,row.player).first();
 if(!updated)throw mismatch();
 return view(userId,{...row,state});
}
export type NamefallView=Awaited<ReturnType<typeof view>>;
