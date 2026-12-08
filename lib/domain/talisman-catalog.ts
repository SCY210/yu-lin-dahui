/** 灵符 (docs/TALISMANS.md): skill cards bought with 羽币 and used before play. They change only the 季度积分, never
 * 修为, grouping or 羽币. Shared by the server and the client, so it holds no state logic. */
export const talismanCatalog=[
 {id:'double',name:'聚灵符',price:200,hours:2,effect:'用后 2 小时内开打的计分小局，赢下的积分翻倍（含强弱加成和连胜加分）；输球照常扣分。'},
 {id:'shield',name:'金钟符',price:60,effect:'用后下一个输掉的计分小局不扣积分。'},
 {id:'streak',name:'续脉符',price:120,effect:'用后在 2 连胜及以上时输掉一局，连胜不断，下一局赢了接着按连胜算；这一局照常扣分。'},
 {id:'proxy',name:'替死符',price:100,effect:'用后接下的下一张悬赏令若未完成，不扣悬赏罚分。'},
] as const;
export type TalismanKind=typeof talismanCatalog[number]['id'];
export const talismanKinds=talismanCatalog.map(t=>t.id) as [TalismanKind,...TalismanKind[]];
/** How many of each kind one member may use in a ranking quarter, unless the owner sets another number. */
export const defaultTalismanUsesPerQuarter=3;
export const doubleTalismanHours=2;
export function talismanName(kind:string){return talismanCatalog.find(t=>t.id===kind)?.name??'灵符'}
export function isTalismanKind(kind:unknown):kind is TalismanKind{return typeof kind==='string'&&talismanKinds.includes(kind as TalismanKind)}
/** One talisman a member holds; `usedAt` is set once it is used. */
export type TalismanRecord={id:string;kind:TalismanKind;at:number;requestId:string;usedAt?:number};
export type TalismanSettings={prices:Record<TalismanKind,number>;perQuarter:number};
export type ActiveTalisman={kind:TalismanKind;usedAt:number;/** 聚灵符 only: when its window closes. */until?:number};
