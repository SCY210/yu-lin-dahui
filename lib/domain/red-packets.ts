import {z} from 'zod';
import {clubOwnerPlayerId,isClubOwner} from './ownership';
import {guestIds} from './guests';
import {redPacketRules,redPacketHiddenAt} from './red-packet-clock';
export {redPacketRules} from './red-packet-clock';
import {appendTreasureLedger} from './treasure-ledger';
import {giftMessageInput} from './bonds';
import {fail,type Account,type State} from './types';

/** 宗主红包 (宗主 2026-12-12, docs/GIFT_PACKS.md): the owner puts some 羽币 into a packet cut into a few shares; every
 * other member may open it once and gets the next share, until the shares run out or a day has passed. The shares are
 * cut at random when the packet is sent (拼手气: each at least 1 羽币), so the order of opening only decides who gets
 * which. Like a 宗门赏赐 the coins are the club's, not taken from the owner's own purse; a share nobody opened in time is
 * simply never paid. Only the 宗主, not 副宗主, may send one. */
export type RedPacketGrab={playerId:string;coins:number;at:number};
/** currency 'pet': 灵兽币红包（2026-12-15 宗主），抢到的进灵兽币；不写就是羽币。 */
export type RedPacket={id:string;at:number;from:string;title:string;total:number;count:number;until:number;shares:number[];grabs:RedPacketGrab[];message?:string;currency?:'pet'};
const unit=(p:{currency?:'pet'})=>p.currency==='pet'?'灵兽币':'羽币';
export const redPacketSendInput=z.object({
 title:z.string().trim().max(20,'红包名称最多20字').optional(),
 currency:z.literal('pet').optional(),
 total:z.number().int().min(1,'红包至少 1 羽币').max(redPacketRules.maxTotal,`一个红包最多 ${redPacketRules.maxTotal} 羽币`),
 count:z.number().int().min(1,'红包至少分 1 份').max(redPacketRules.maxCount,`一个红包最多分 ${redPacketRules.maxCount} 份`),
 message:giftMessageInput.optional(),
 requestId:z.string().uuid(),
}).strict().superRefine((c,ctx)=>{if(c.count>c.total)ctx.addIssue({code:z.ZodIssueCode.custom,path:['count'],message:'每份至少 1 羽币：份数不能多于羽币数'})});
export const redPacketGrabInput=z.object({packetId:z.string().uuid(),requestId:z.string().uuid()}).strict();
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32;

/** Members who may open a packet: enabled, not a guest, with an account, and not the one who sent it. */
export function redPacketTakers(s:State,from:string){
 const accounts=new Set(s.accounts.map(a=>a.playerId)),guests=guestIds(s);
 return s.players.filter(p=>p.enabled&&p.id!==from&&accounts.has(p.id)&&!guests.has(p.id));
}

/** 拼手气 (二倍均值): each share is a whole number from 1 up to twice the fair share of what is left, the last takes the
 * rest, so every share is at least 1 and they add up to the total; then they are shuffled. */
export function cutRedPacket(total:number,count:number,random:()=>number=secureRandom){
 const shares:number[]=[];let left=total;
 for(let n=count;n>1;n--){
  const most=Math.max(1,Math.min(left-(n-1),Math.floor(left/n*2)-1));
  const share=1+Math.min(most-1,Math.floor(random()*most));
  shares.push(share);left-=share;
 }
 shares.push(left);
 for(let i=shares.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[shares[i],shares[j]]=[shares[j],shares[i]]}
 return shares;
}

export function redPacketSend(s:State,a:Account,input:unknown,now:number,random:()=>number=secureRandom):RedPacket{
 if(!isClubOwner(s,a))fail('403: 只有宗主可以发红包');
 const c=redPacketSendInput.parse(input),id=c.requestId;
 const prior=(s.settings.redPackets??[]).find(p=>p.id===id);if(prior)return prior;
 const takers=redPacketTakers(s,a.playerId).length;
 if(!takers)fail('还没有可以抢红包的正式球友');
 if(c.count>takers)fail(`现在只有 ${takers} 位球友可以抢，红包最多分 ${takers} 份`);
 const title=c.title||'宗主红包';
 const packet:RedPacket={id,at:now,from:a.playerId,title,total:c.total,count:c.count,until:now+redPacketRules.hours*3600000,shares:cutRedPacket(c.total,c.count,random),grabs:[],...(c.message?{message:c.message}:{}),...(c.currency?{currency:c.currency}:{})};
 s.settings.redPackets=[...(s.settings.redPackets??[]),packet].slice(-redPacketRules.keep);
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureRedPacket',reason:`宗主红包「${title}」：${c.total} ${unit(c)}分 ${c.count} 份`,changes:{packetId:id,total:c.total,count:c.count,...(c.currency?{currency:c.currency}:{})}});
 return packet;
}

/** Opens a packet: the next share goes into the member's purse as one 羽币 record. Opening it again answers with the
 * share already taken; a packet that ran out or expired gives nothing. */
export function redPacketGrab(s:State,a:Account,input:unknown,now:number){
 const c=redPacketGrabInput.parse(input),packet=(s.settings.redPackets??[]).find(p=>p.id===c.packetId);
 if(!packet)fail('红包不存在或已经过期');
 const mine=packet.grabs.find(g=>g.playerId===a.playerId);if(mine)return mine;
 if(packet.from===a.playerId)fail('不能抢自己发的红包');
 if(!redPacketTakers(s,packet.from).some(p=>p.id===a.playerId))fail('只有正式球友可以抢红包');
 if(now>=packet.until)fail('红包已经过期');
 if(packet.grabs.length>=packet.shares.length)fail('红包已经被抢完了');
 const grab:RedPacketGrab={playerId:a.playerId,coins:packet.shares[packet.grabs.length],at:now};
 appendTreasureLedger(s,{playerId:a.playerId,delta:grab.coins,kind:'grant',reason:`抢到宗主红包「${packet.title}」`,actor:a.id,at:now,requestId:`redpacket:${packet.id}:${a.playerId}`,...(packet.currency?{currency:packet.currency}:{})});
 s.settings.redPackets=(s.settings.redPackets??[]).map(p=>p.id===packet.id?{...p,grabs:[...p.grabs,grab]}:p);
 return grab;
}

/** What a member sees: the packets of the last few days, newest first, without the shares nobody has opened. Who
 * opened what is public, like a group red packet. */
export function redPacketView(s:State,a:Account,now:number){
 const packets=s.settings.redPackets?.filter(p=>now<redPacketHiddenAt(p)).reverse().slice(0,10);
 if(!packets?.length)return [];
 const owner=clubOwnerPlayerId(s),me=a.playerId;
 const can=packets.some(p=>now<p.until&&p.grabs.length<p.shares.length)&&redPacketTakers(s,owner??'').some(p=>p.id===me);
 return packets.map(p=>{
  const mine=p.grabs.find(g=>g.playerId===me),left=p.shares.length-p.grabs.length,open=left>0&&now<p.until;
  return {id:p.id,at:p.at,title:p.title,total:p.total,count:p.count,until:p.until,left,open,grabs:p.grabs,...(p.message?{message:p.message}:{}),...(p.currency?{currency:p.currency}:{}),
   ...(mine?{mine:mine.coins}:{}),canGrab:open&&!mine&&can&&p.from!==me};
 });
}
