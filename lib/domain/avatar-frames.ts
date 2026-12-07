import {z} from 'zod';
import {isGuest} from './guests';
import {parseDomainCommand} from './command-contract';
import {appendTreasureLedger,treasureBalance} from './treasure-ledger';
import {fail,type Account,type State} from './types';
import type {AvatarFrameId} from './avatar-frame-catalog';

import {avatarFrames,frameBoxPrice,isAvatarFrame} from './avatar-frame-catalog';
export {avatarFrames,frameBoxPrice,frameName,isAvatarFrame,wornFrame,type AvatarFrameId} from './avatar-frame-catalog';
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]];
export const frameDrawInput=z.object({expectedPrice:z.number().int().min(1).max(1000000),requestId:z.string().uuid()}).strict();
export const frameEquipInput=z.object({frameId:z.enum(frameIds).nullable()}).strict();
const schemas={frameDraw:frameDrawInput,frameEquip:frameEquipInput};
export const frameActions=Object.keys(schemas);
export function isFrameAction(action:string){return frameActions.includes(action)}

function memberPlayer(s:State,a:Account){
 const p=s.players.find(p=>p.id===a.playerId);
 if(!p?.enabled||isGuest(s,p.id))fail('只有已启用的正式球友可以抽头像框');
 return p;
}
export function ownedFrames(p:{avatarFrames?:{id:string}[]}|undefined){return (p?.avatarFrames??[]).map(f=>f.id).filter(isAvatarFrame)}
/** Uniform pick that does not lean on Math.random; `random` is injectable for tests. */
function pick<T>(items:readonly T[],random:()=>number){return items[Math.min(items.length-1,Math.floor(random()*items.length))]}
function secureRandom(){const value=new Uint32Array(1);crypto.getRandomValues(value);return value[0]/2**32}

export function frameDraw(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom){
 const c=frameDrawInput.parse(input),p=memberPlayer(s,a);
 const prior=s.treasureLedger.find(r=>r.actor===a.id&&r.requestId===c.requestId);
 if(prior){if(prior.playerId!==p.id||prior.kind!=='redeem'||prior.delta!==-frameBoxPrice)fail('此请求编号已经用于其他操作');return p.avatarFrames?.find(f=>f.requestId===c.requestId)?.id}
 if(c.expectedPrice!==frameBoxPrice)fail('409: 盲盒价格已更新，请刷新后重新确认');
 const owned=new Set(ownedFrames(p)),left=avatarFrames.filter(f=>!owned.has(f.id));
 if(!left.length)fail('六款头像框你已全部集齐');
 if(treasureBalance(s,p.id)<frameBoxPrice)fail('羽币余额不足');
 const frame=pick(left,random);
 appendTreasureLedger(s,{playerId:p.id,delta:-frameBoxPrice,kind:'redeem',reason:`头像框盲盒：抽中「${frame.name}」`,actor:a.id,at:now,requestId:c.requestId});
 p.avatarFrames=[...(p.avatarFrames??[]),{id:frame.id,at:now,requestId:c.requestId}];p.avatarFrame=frame.id;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'frameDraw',reason:'抽头像框盲盒',changes:{playerId:p.id,frameId:frame.id,price:frameBoxPrice}});
 return frame.id;
}
export function frameEquip(s:State,a:Account,input:unknown){
 const c=frameEquipInput.parse(input),p=memberPlayer(s,a);
 if(c.frameId===null){delete p.avatarFrame;return}
 if(!ownedFrames(p).includes(c.frameId))fail('还没有抽到这款头像框');
 p.avatarFrame=c.frameId;
}
export function applyFrames(s:State,a:Account,action:string,input:unknown,now:number){
 const parsed=parseDomainCommand(schemas,action,input);if(!parsed)return false;
 if(parsed.action==='frameDraw')frameDraw(s,a,parsed.payload,now);else frameEquip(s,a,parsed.payload);
 return true;
}
