import {petElementsOf,petInfo,petTrainingMaxLevel,sameElement} from '../domain/pet-catalog';

/** 喂灵蛋按钮为什么用不了（2026-12-15 宗主：没有能喂的蛋时按钮别消失，变灰写原因）。
 * 服务端（lib/domain/pets.ts foodsFor）给出能喂的 foods；一只都没有时，照手机上有的背包和仓库猜原因：
 * 到了培养上限、一颗蛋都没有、蛋都不是同属性、同属性的蛋都不能喂掉（宗主赠予、绑定、正带着、被羁押）。 */
export type FeedFood={id:string;kind:string;stage:string;source?:string;bound?:boolean;carried?:boolean;away?:boolean};
export type FeedHint={sub:string;why:string};
const label=(kind:string)=>petInfo(kind)?.label??'灵宠';
const elementOf=(kind:string)=>petElementsOf(kind).join('、')||'未知';
export function feedHint(pet:{id:string;kind:string;level:number},all:readonly FeedFood[]):FeedHint{
 if(pet.level>=petTrainingMaxLevel)return {sub:'已达上限',why:`已经培养到 Lv.${petTrainingMaxLevel}，喂灵蛋不再加亲密`};
 const others=all.filter(x=>x.id!==pet.id),eggs=others.filter(x=>x.stage==='egg'),twins=others.filter(x=>x.stage!=='egg'&&x.kind===pet.kind);
 const el=elementOf(pet.kind),same=eggs.filter(x=>sameElement(x.kind,pet.kind));
 if(!eggs.length&&!twins.length)return {sub:'没有灵蛋',why:'背包和仓库里没有灵蛋，也没有重复的同种灵宠'};
 if(!same.length&&!twins.length){
  const kinds=[...new Set(eggs.map(x=>x.kind))].map(k=>`${label(k)}（${elementOf(k)}）`).join('、');
  return {sub:petElementsOf(pet.kind).length===1?`无${el}属性蛋`:'无同属性蛋',why:`灵蛋只能喂给同属性的灵宠。${label(pet.kind)}是${el}属性，你的灵蛋：${kinds}，都不是${el}属性`};
 }
 const why=[...same,...twins].map(x=>x.source==='gift'?'宗主赠予的':x.bound||x.source==='support'?'绑定的':x.carried?'正带着的':x.away?'被羁押的':'').filter(Boolean);
 return {sub:'蛋不能喂',why:`能喂的${[...new Set(why)].join('、')||'这些'}灵蛋或灵宠不能喂掉`};
}
