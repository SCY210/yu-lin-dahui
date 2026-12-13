/** 月羽小筑与入潭掉落分开保存。编号决定发放方式，名称和物品种类不接受客户端传值。 */
export const exchangeIds=['fruit','heal','learn','peach','revive','break','firefly','sun'] as const;
export type ExchangeId=typeof exchangeIds[number];
export type ExchangeItem={id:ExchangeId;price:number;limit:number};
export type TarnExchange={revision:number;items:ExchangeItem[]};
export const exchangeLimits={price:9999,weekly:99};
export const exchangeGoods={
 fruit:{name:'灵果',price:8,limit:1},
 heal:{name:'回春丹',price:16,limit:1},
 learn:{name:'悟道丹',price:24,limit:2},
 peach:{name:'蟠桃',price:80,limit:1},
 revive:{name:'还魂丹',price:32,limit:1},
 break:{name:'破境丹',price:120,limit:1},
 firefly:{name:'碧潭流萤',price:180,limit:0},
 sun:{name:'赤霞照水',price:360,limit:0}
} as const;
export const permanent=(id:ExchangeId)=>exchangeGoods[id].limit===0;
export function suggestedOffer(id:ExchangeId):ExchangeItem{
 const {price,limit}=exchangeGoods[id];
 return {id,price,limit};
}
export const initialTarnExchange:TarnExchange={
 revision:0,items:(['fruit','heal','learn','firefly','sun'] as const).map(suggestedOffer)
};
export function offers(exchange=initialTarnExchange){
 return exchange.items.map(item=>({...item,name:exchangeGoods[item.id].name}));
}
