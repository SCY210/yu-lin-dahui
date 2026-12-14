/** 后两境共用旧三波存档。招式节拍由回合和上一手判断，重连无需额外的状态或随机数。 */
import type {Run} from './tarn';

export const starZone=3,mirrorZone=4;
export const deepZones=[
 {name:'星瀑',hp:1.75,damage:1.94,hint:'星雨后连来两次重击。回羽挡初浪，紧接落羽截住第二浪。',foe:'叠星螭',
  boss:[1030,1140],pattern:'011',release:2,bonus:64,title:'叠浪',beats:['蓄势','回羽挡浪','落羽截浪'],moves:['星雨','初浪','叠浪'],tideHeal:13},
 {name:'归墟',hp:1.82,damage:2.06,hint:'首领开场就重击。合镜时直伤减半，回羽震开潮镜，下一招用落羽破镜。',foe:'照虚螭',
  boss:[1060,1165],pattern:'100',release:1,bonus:88,title:'潮镜',beats:['回羽开镜','落羽破镜','蓄势'],moves:['震潮','回澜','镜潮'],tideHeal:14}
] as const;
export const zoneNames=['浅潭','深潭','月渊',...deepZones.map(z=>z.name)];
export const deepZone=(zone:number):typeof deepZones[number]|undefined=>deepZones[zone-starZone];
export const deepBoss=(r:Pick<Run,'zone'|'wave'>)=>r.wave===2?deepZone(r.zone):undefined;
export const beat=(r:Pick<Run,'turn'>)=>(r.turn-1)%3;
export const shutMirror=(r:Run)=>r.zone===mirrorZone&&r.wave===2&&!strikeBonus(r);
export const hiddenCounter=40;
export function strikeBonus(r:Run){
 const boss=deepBoss(r);
 return boss&&r.parried&&beat(r)===boss.release?boss.bonus+(r.mob===3?hiddenCounter:0):0;
}
