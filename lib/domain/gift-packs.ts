import {z} from 'zod';
import {bagPets} from './pet-storage';
import {isClubOwner} from './ownership';
import {isGuest} from './guests';
import {appendTreasureLedger} from './treasure-ledger';
import {giftMessageInput} from './bonds';
import {giftNoticeDays,type GiftNotice} from './bond-tiers';
import {fail,type Account,type State,type TreasureOrder} from './types';
import {petBreakItem,petFruitItem,petQuickenItem} from './pet-catalog';
import {battlePotions} from './pet-battle-rules';
import {captureRules,ropeRemoved} from './pet-capture-rules';
import {talismanKinds,talismanName} from './talisman-catalog';
import {holding} from './pets';

/** 灵宠 items a pack can carry (docs/PETS.md): each goes straight into the member's 灵宠 records. */
export const packPetItems={quicken:petQuickenItem.name,fruit:petFruitItem.name,pill:'化形丹',break:petBreakItem.name,heal:battlePotions.heal.name,revive:battlePotions.revive.name,ward:captureRules.ward.name} as const;
type PackPetItem=keyof typeof packPetItems;
const packPetItemIds=Object.keys(packPetItems) as [PackPetItem,...PackPetItem[]];

/** 宗门赏赐 (docs/GIFT_PACKS.md): the owner gives each chosen member the same coins, the same shop product free of
 * charge, or the same number of 催灵火 for their 灵宠 eggs (docs/PETS.md), in one transaction. A pack moves no bond: it carries no giver or receiver, only its own pack fields. */
export const giftPackMaxMembers=200;
const identifier=z.string().min(1).max(100);
export const treasureGiftPackInput=z.object({
 title:z.string().trim().min(1,'请填写赏赐名称').max(30,'赏赐名称最多30字'),
 playerIds:z.array(identifier).min(1,'请至少选择一位球友').max(giftPackMaxMembers,`一个赏赐最多发给 ${giftPackMaxMembers} 位球友`),
 coins:z.number().int().min(1).max(100000).optional(),
 /** 'pet': coins 发灵兽币（2026-12-15 宗主）；不写是羽币。 */
 currency:z.literal('pet').optional(),
 productId:identifier.optional(),
 petItem:z.enum(packPetItemIds).optional(),
 talisman:z.enum(talismanKinds).optional(),
 quantity:z.number().int().min(1).max(99).optional(),
 message:giftMessageInput.optional(),
 requestId:z.string().uuid(),
}).strict().superRefine((c,ctx)=>{
 if([c.coins,c.productId,c.petItem,c.talisman].filter(x=>x!==undefined).length!==1)ctx.addIssue({code:z.ZodIssueCode.custom,path:['coins'],message:'赏赐内容请在羽币、灵兽币、宝物、灵宠道具和灵符中选一种'});
 if(c.currency!==undefined&&c.coins===undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:['currency'],message:'只有羽币或灵兽币赏赐可以选币种'});
 if(c.quantity!==undefined&&c.productId===undefined&&c.petItem===undefined&&c.talisman===undefined)ctx.addIssue({code:z.ZodIssueCode.custom,path:['quantity'],message:'只有宝物赏赐可以设置件数'});
});

/** A member a pack (or a 宗主抽奖, lib/domain/gift-lottery.ts) may go to. */
export function packRecipient(s:State,playerId:string){
 const p=s.players.find(p=>p.id===playerId),account=s.accounts.find(a=>a.playerId===playerId);
 if(!p?.enabled||isGuest(s,playerId)||!account)fail('赏赐名单里有已停用或不是正式球友的人，请刷新后重新选择');
 return {player:p,account};
}

/** One pack: one ledger row (coins) or one free order (product) per member, all keyed by the pack. A retry of the same
 * request changes nothing; a product pack takes its whole quantity from stock at once, or fails whole. */
export function treasureGiftPack(s:State,a:Account,input:unknown,now:number){
 if(!isClubOwner(s,a))fail('403: 只有宗主可以发放赏赐');
 const c=treasureGiftPackInput.parse(input),packId=c.requestId,ids=[...new Set(c.playerIds)];
 const prior=s.treasureLedger.filter(r=>r.packId===packId).length+s.treasureOrders.filter(o=>o.packId===packId).length
  +s.players.filter(p=>p.pets?.quickenGifts?.some(g=>g.packId===packId)||p.packItems?.some(g=>g.packId===packId)).length;
 if(prior)return {packId,count:prior};
 const people=ids.map(id=>packRecipient(s,id)),note=c.message?{message:c.message}:{},pack={packId,packTitle:c.title,packFrom:a.playerId};
 if(c.coins!==undefined){
  for(const {player} of people)appendTreasureLedger(s,{playerId:player.id,delta:c.coins,kind:'grant',reason:`宗门赏赐「${c.title}」`,actor:a.id,at:now,requestId:`pack:${packId}:${player.id}`,...pack,...note,...(c.currency?{currency:c.currency}:{})});
  s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureGiftPack',reason:`宗门赏赐「${c.title}」：每人 ${c.coins} ${c.currency==='pet'?'灵兽币':'羽币'}，共 ${people.length} 人`,changes:{packId,count:people.length,coins:c.coins,...(c.currency?{currency:c.currency}:{})}});
  return {packId,count:people.length};
 }
 if(c.petItem==='quicken'){
  // 催灵火 are no shop product (an order must name one in the database): each member's 灵宠 record keeps the pack, and
  // the eggs panel counts what is left to burn.
  const quantity=c.quantity??1;
  for(const {player} of people){const h=player.pets??={items:[]};(h.quickenGifts??=[]).push({packId,title:c.title,from:a.playerId,quantity,at:now,...note})}
  s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureGiftPack',reason:`宗门赏赐「${c.title}」：每人「${petQuickenItem.name}」× ${quantity}，共 ${people.length} 人`,changes:{packId,count:people.length,petItem:'quicken',quantity}});
  return {packId,count:people.length};
 }
 // 护主符 went with the 缚灵索 (2026-12-13): no longer given
 if(c.petItem==='ward'&&ropeRemoved(now))fail('缚灵索玩法已经取消，不能再发护主符');
 if(c.petItem||c.talisman){
  // 灵果、丹药、护主符、破境丹 and 灵符 go straight into each member's records; the pack is kept for the notice
  const quantity=c.quantity??1,item=c.talisman?talismanName(c.talisman):packPetItems[c.petItem as PackPetItem];
  for(const {player} of people){
   if(c.talisman)for(let i=0;i<quantity;i++)player.talismans=[...(player.talismans??[]),{id:crypto.randomUUID(),kind:c.talisman,at:now,requestId:`pack:${packId}:${player.id}:${i}`}];
   else{
    const h=holding(player);
    switch(c.petItem){
     case 'fruit':h.fruits=(h.fruits??0)+quantity;break;
     case 'pill':h.pills=(h.pills??0)+quantity;break;
     case 'break':h.breaks=(h.breaks??0)+quantity;break;
     case 'heal':case 'revive':{const k=c.petItem;h.potions={...h.potions,[k]:(h.potions?.[k]??0)+quantity};break}
     case 'ward':h.wards=(h.wards??0)+quantity;break;
    }
   }
   (player.packItems??=[]).push({packId,title:c.title,from:a.playerId,item,quantity,at:now,...note});
  }
  s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureGiftPack',reason:`宗门赏赐「${c.title}」：每人「${item}」× ${quantity}，共 ${people.length} 人`,changes:{packId,count:people.length,...(c.talisman?{talisman:c.talisman}:{petItem:c.petItem}),quantity}});
  return {packId,count:people.length};
 }
 const p=s.treasureProducts.find(p=>p.id===c.productId);if(!p)fail('宝物不存在，请刷新后重新选择');
 if(p.kind==='horn')fail('传音玉简不能放进赏赐');
 if(p.kind==='alias')fail('化名符不能放进赏赐');
 const quantity=c.quantity??1,need=quantity*people.length;
 if(p.stock<need)fail(`库存不足：赏赐共需 ${need} 件，「${p.name}」只剩 ${p.stock} 件`);
 const version=(p.version??0)+1;if(!Number.isSafeInteger(version))fail('宝物版本异常，请联系宗主');
 // Free of charge: price and total 0, so a cancelled pack order returns its stock and no coins.
 for(const {player,account} of people){
  const order:TreasureOrder={id:crypto.randomUUID(),playerId:player.id,accountId:account.id,productId:p.id,productName:p.name,kind:p.kind,price:0,quantity,total:0,status:p.kind==='gift'?'fulfilled':'pending',created:now,updated:now,requestId:`pack:${packId}:${player.id}`,...pack,...note};
  s.treasureOrders.push(order);
 }
 p.stock-=need;p.updated=now;p.version=version;
 s.audits.push({id:crypto.randomUUID(),at:now,actor:a.id,action:'treasureGiftPack',reason:`宗门赏赐「${c.title}」：每人「${p.name}」× ${quantity}，共 ${people.length} 人`,changes:{packId,count:people.length,productId:p.id,quantity}});
 return {packId,count:people.length};
}

/** Packs this member received and has not acknowledged yet, shown in the gift popup with the sect as the giver. Their ids
 * start with `pack:` so they share the gift popup's acknowledgement list without meeting a ledger row id. */
export function giftPackNotices(s:Pick<State,'treasureLedger'|'treasureOrders'>&Partial<Pick<State,'players'|'settings'>>,a:Pick<Account,'playerId'|'giftSeen'>,now:number):GiftNotice[]{
 const seen=new Set(a.giftSeen??[]),since=now-giftNoticeDays*86400000,fresh=(id:string,at:number)=>at>=since&&at<=now&&!seen.has('pack:'+id);
 const coins=s.treasureLedger.filter(r=>r.packId&&r.playerId===a.playerId&&fresh(r.id,r.at)).map(r=>({id:'pack:'+r.id,fromPlayerId:r.packFrom??'',pack:r.packTitle??'',coins:r.delta,...(r.currency==='pet'?{petCoins:true as const}:{}),value:r.delta,affinity:0,...(r.message?{message:r.message}:{}),at:r.at}));
 const items=s.treasureOrders.filter(o=>o.packId&&o.playerId===a.playerId&&o.status!=='cancelled'&&fresh(o.id,o.created)).map(o=>({id:'pack:'+o.id,fromPlayerId:o.packFrom??'',pack:o.packTitle??'',coins:0,item:`${o.productName} × ${o.quantity}`,...(o.status==='fulfilled'?{instant:true}:{}),value:0,affinity:0,...(o.message?{message:o.message}:{}),at:o.created}));
 const itemPacks=(s.players?.find(p=>p.id===a.playerId)?.packItems??[]).filter(g=>fresh(g.packId,g.at)).map(g=>({id:'pack:'+g.packId,fromPlayerId:g.from,pack:g.title,coins:0,item:`${g.item} × ${g.quantity}`,instant:true,value:0,affinity:0,...(g.message?{message:g.message}:{}),at:g.at}));
 const quickens=(s.players?.find(p=>p.id===a.playerId)?.pets?.quickenGifts??[]).filter(g=>fresh(g.packId,g.at)).map(g=>({id:'pack:'+g.packId,fromPlayerId:g.from,pack:g.title,coins:0,item:`${petQuickenItem.name} × ${g.quantity}`,instant:true,value:0,affinity:0,...(g.message?{message:g.message}:{}),at:g.at}));
 // 宗主赏赐全员回满 (lib/domain/pet-battle.ts petReviveAll): announced to every member with a pet
 const hasPet=bagPets(s.players?.find(p=>p.id===a.playerId)?.pets).some(x=>x.hatchedAt);
 const revives=hasPet?(s.settings?.petReviveAll??[]).filter(r=>fresh('revive:'+r.id,r.at)).map(r=>({id:'pack:revive:'+r.id,fromPlayerId:r.from,pack:'灵宠全员回满',coins:0,item:'背包灵宠回满气血、解除重伤',instant:true,value:0,affinity:0,at:r.at})):[];
 // 宗主恢复一位球友的灵宠 (petRevivePlayer): only that member is told
 const own=(s.players?.find(p=>p.id===a.playerId)?.pets?.ownerRevives??[]).filter(r=>fresh('revive:'+r.id,r.at)).map(r=>({id:'pack:revive:'+r.id,fromPlayerId:r.from,pack:'灵宠回满',coins:0,item:`你的 ${r.pets} 只灵宠回满气血、解除重伤`,instant:true,value:0,affinity:0,at:r.at}));
 return [...coins,...items,...quickens,...itemPacks,...revives,...own].sort((x,y)=>x.at-y.at||x.id.localeCompare(y.id));
}
