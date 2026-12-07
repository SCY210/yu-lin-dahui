/* Shared by the server rules (avatar-frames.ts) and the avatar on the page; no dependencies, so the client stays light. */
/** 头像框盲盒: one draw costs frameBoxPrice 羽币 and gives a random animated avatar frame the member does not own
 * yet, so a full set takes exactly six draws. A new frame is worn at once; owned frames can be switched or taken off. */
export const avatarFrames=[
 {id:'ink-feather',name:'墨羽流云',note:'乌木鎏金框，五片描金墨羽螺旋飘转，水墨云气缓旋。'},
 {id:'bamboo-wind',name:'竹林听风',note:'翠玉框缠金丝竹节，墨竹随风起伏，落叶与萤光飞过。'},
 {id:'vermilion-phoenix',name:'朱雀涅槃',note:'赤金火纹框镶红宝石，朱雀展翅，长翎环抱，烈焰升腾。'},
 {id:'cinnabar-seal',name:'金石朱印',note:'鎏金回纹框托玉玺、垂玉璧，「羽林」玉印定时落下。'},
 {id:'moon-mountain',name:'山月听潮',note:'月光石框，满月高悬，繁星流星，江水发光、仙鹤掠月。'},
 {id:'sea-trident',name:'海神三叉戟',note:'金色神器框，三叉戟电光闪耀，金羽双翼扇动，海浪翻涌。'},
] as const;
export type AvatarFrameId=typeof avatarFrames[number]['id'];
export const frameBoxPrice=250;
const frameIds=avatarFrames.map(f=>f.id) as [AvatarFrameId,...AvatarFrameId[]];
export function isAvatarFrame(id:unknown):id is AvatarFrameId{return typeof id==='string'&&(frameIds as string[]).includes(id)}
export function frameName(id:string){return avatarFrames.find(f=>f.id===id)?.name??'头像框'}
/** The worn frame shown on a member's avatar; an unknown or unowned id shows nothing. */
export function wornFrame(p:{avatarFrame?:string;avatarFrames?:{id:string}[]}|undefined):AvatarFrameId|undefined{
 const id=p?.avatarFrame;return isAvatarFrame(id)&&(p?.avatarFrames??[]).some(f=>f.id===id)?id:undefined;
}
