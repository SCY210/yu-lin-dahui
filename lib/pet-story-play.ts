import {firstStoryVolume,payStoryVolume,storyMembership as membership,storyRewardStatus,volumeReward} from './pet-story-volume-rewards';
import {initialStory,stampStory,stepStory,storyInput,viewStory,type StoryState} from './domain/pet-story';
import {storyNodes} from './domain/pet-story-script';
import {raw} from './store';
import {RequestError} from './request-body';

const mismatch=()=>new RequestError('剧情进度已变化，请同步后继续',409);
async function current(userId:string){
 const row=await raw().prepare(`SELECT p.id AS player,
  (SELECT payload FROM settings WHERE id='story:first-match:v1:'||p.id) AS payload ${membership}`)
  .bind(userId).first<{player:string;payload:string|null}>();
 if(!row)throw new RequestError('仅已启用的正式球友可以进入剧情',403);
 const state=row.payload===null?initialStory():JSON.parse(row.payload) as StoryState;
 if(state.version!==1||!Object.hasOwn(storyNodes,state.node))throw new RequestError('剧情存档版本不匹配',409);
 return {...row,state,key:'story:first-match:v1:'+row.player};
}
async function receipt(userId:string,row:Awaited<ReturnType<typeof current>>){
 const status=await storyRewardStatus(userId,row.player);
 const base=viewStory(row.state);
 return {...base,claimed:base.claimed||(base.done&&status.paid),reward:volumeReward(firstStoryVolume),claimRemaining:status.legacyView.remaining,
  alreadyPaid:status.paid,legacyConflict:status.legacyView.conflict};
}
export async function storyRead(userId:string){return receipt(userId,await current(userId))}
export async function storyWrite(userId:string,input:unknown){
 const parsed=storyInput.safeParse(input);
 if(!parsed.success)throw new RequestError('剧情指令无效',400);
 const cmd=parsed.data,row=await current(userId);
 if(cmd.type==='claim'&&row.state.node==='done'&&row.payload!==null){
  // The legacy UI can still claim, but it shares the volume's receipt and cannot stack with Namefall.
  if(!row.state.claimed&&cmd.rev!==row.state.rev)throw mismatch();
  const next={...row.state,claimed:true as const,rev:row.state.rev+(row.state.claimed?0:1)};
  await payStoryVolume(userId,row.player,firstStoryVolume,{key:row.key,payload:row.payload,next});
  return storyRead(userId);
 }
 let state:StoryState;
 try{state=stampStory(row.state,stepStory(row.state,cmd,()=>crypto.getRandomValues(new Uint32Array(1))[0]),Date.now())}
 catch(e){throw new RequestError(e instanceof Error?e.message:'剧情操作失败',409)}
 const encoded=JSON.stringify(state);
 if(cmd.type!=='claim'){
  const updated=await raw().prepare(`INSERT INTO settings(id,payload)
   SELECT ?,? WHERE (SELECT payload FROM settings WHERE id=?) IS ?
    AND EXISTS(SELECT 1 ${membership} AND p.id=?)
   ON CONFLICT(id) DO UPDATE SET payload=excluded.payload RETURNING id`).bind(row.key,encoded,row.key,row.payload,userId,row.player).first();
  if(!updated)throw mismatch();
  return receipt(userId,{...row,state});
 }
 throw mismatch();
}
