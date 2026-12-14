import {appendTreasureLedger} from './domain/treasure-ledger';
import {initialStory,stepStory,storyInput,viewStory,type StoryState} from './domain/pet-story';
import {storyCoins,storyNodes} from './domain/pet-story-script';
import {raw,save,committed,loadWithRestore} from './store';
import {membership as clubMember} from './tarn-session';
import {RequestError} from './request-body';

const membership=clubMember+" AND json_extract(p.payload,'$.guestEventId') IS NULL AND json_extract(p.payload,'$.guestFriendId') IS NULL";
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
export async function storyRead(userId:string){return viewStory((await current(userId)).state)}
export async function storyWrite(userId:string,input:unknown){
 const parsed=storyInput.safeParse(input);
 if(!parsed.success)throw new RequestError('剧情指令无效',400);
 const cmd=parsed.data,row=await current(userId);
 if(cmd.type==='claim'&&row.state.claimed)return viewStory(row.state);
 let state:StoryState;
 try{state=stepStory(row.state,cmd,()=>crypto.getRandomValues(new Uint32Array(1))[0])}
 catch(e){throw new RequestError(e instanceof Error?e.message:'剧情操作失败',409)}
 const encoded=JSON.stringify(state);
 if(cmd.type!=='claim'){
  const updated=await raw().prepare(`INSERT INTO settings(id,payload)
   SELECT ?,? WHERE (SELECT payload FROM settings WHERE id=?) IS ?
    AND EXISTS(SELECT 1 ${membership} AND p.id=?)
   ON CONFLICT(id) DO UPDATE SET payload=excluded.payload RETURNING id`).bind(row.key,encoded,row.key,row.payload,userId,row.player).first();
  if(!updated)throw mismatch();
  return viewStory(state);
 }
 // 存档和羽币流水在同一个乐观事务；球友账号重绑、重复点或并发都不能多给。
 const request='story:first-match:reward:v1:'+row.player;
 if(await committed(request))return storyRead(userId);
 const {state:previous}=await loadWithRestore({incremental:true});
 const next={...previous,treasureLedger:[...previous.treasureLedger]};
 appendTreasureLedger(next,{playerId:row.player,delta:storyCoins,kind:'prize',reason:'《没写完的第一场》剧情结卷',actor:userId,at:Date.now(),requestId:request});
 const claim=raw().prepare(`INSERT INTO settings(id,payload) VALUES(?,CASE WHEN
  (SELECT payload FROM settings WHERE id=?) IS ? AND EXISTS(SELECT 1 ${membership} AND p.id=?)
  THEN ? ELSE NULL END) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload`)
  .bind(row.key,row.key,row.payload,userId,row.player,encoded);
 try{await save(next,request,previous,[claim])}
 catch(error){
  if(!/UNIQUE constraint failed: commits\.|NOT NULL constraint failed: settings.payload/i.test(String(error)))throw error;
  if(await committed(request))return storyRead(userId);
  throw mismatch();
 }
 return viewStory(state);
}
