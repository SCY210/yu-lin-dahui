/* Shared by the server rules (avatar-frames.ts) and the avatar on the page; no dependencies, so the client stays light. */
/** 头像框盲盒 come in separate boxes (常驻、十二生肖、十二星座). One draw from a box costs that box's price and gives a
 * random frame from that box the member does not own yet, so a full box takes exactly as many draws as it has frames.
 * A new frame is worn at once; owned frames can be switched or taken off. A box with no frames yet is not on sale. */
export const frameBoxes=[
 {id:'classic',name:'常驻盲盒',price:250},
 {id:'zodiac',name:'十二生肖盲盒',price:250},
 {id:'star',name:'十二星座盲盒',price:250},
] as const;
export type FrameBoxId=typeof frameBoxes[number]['id'];
export const avatarFrames=[
 {id:'ink-feather',box:'classic',name:'墨羽流云',note:'乌木鎏金框，五片描金墨羽螺旋飘转，水墨云气缓旋。'},
 {id:'bamboo-wind',box:'classic',name:'竹林听风',note:'翠玉框缠金丝竹节，墨竹随风起伏，落叶与萤光飞过。'},
 {id:'vermilion-phoenix',box:'classic',name:'朱雀涅槃',note:'赤金火纹框镶红宝石，朱雀展翅，长翎环抱，烈焰升腾。'},
 {id:'cinnabar-seal',box:'classic',name:'金石朱印',note:'鎏金回纹框托玉玺、垂玉璧，「羽林」玉印定时落下。'},
 {id:'moon-mountain',box:'classic',name:'山月听潮',note:'月光石框，满月高悬，繁星流星，江水发光、仙鹤掠月。'},
 {id:'sea-trident',box:'classic',name:'海神三叉戟',note:'金色神器框，三叉戟电光闪耀，金羽双翼扇动，海浪翻涌。'},
] as const satisfies readonly {id:string;box:FrameBoxId;name:string;note:string}[];
export type AvatarFrameId=typeof avatarFrames[number]['id'];
export type AvatarFrame=typeof avatarFrames[number];
/** The 常驻 box price, kept for older clients that read treasureShop.frameBox. */
export const frameBoxPrice=frameBoxes[0].price;
/** A drawn frame the member does not want can be sold back for this many 羽币; it leaves the collection and can be drawn again. */
export const frameSellPrice=50;
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]];
export function isAvatarFrame(id:unknown):id is AvatarFrameId{return typeof id==='string'&&(frameIds as string[]).includes(id)}
export function frameName(id:string){return avatarFrames.find(f=>f.id===id)?.name??'头像框'}
export function framesInBox(box:FrameBoxId):AvatarFrame[]{return avatarFrames.filter(f=>f.box===box)}
/** Boxes on sale: those with at least one frame, in shelf order. */
export function openFrameBoxes(){return frameBoxes.filter(b=>framesInBox(b.id).length>0)}
/** The worn frame shown on a member's avatar; an unknown or unowned id shows nothing. */
export function wornFrame(p:{avatarFrame?:string;avatarFrames?:{id:string}[]}|undefined):AvatarFrameId|undefined{
 const id=p?.avatarFrame;return isAvatarFrame(id)&&(p?.avatarFrames??[]).some(f=>f.id===id)?id:undefined;
}
