import {petGrade,petInfo,type PetKind,type PetGrade} from './pet-catalog';

/** 演武场名录。不要合入 petCatalog 或 petKinds，它们同时是发放和服务端指令的白名单。 */
export const practiceBeasts=[
 {id:'qinglong',label:'沧渊青龙',name:'澄霄',element:'水',pool:'practice'},
 {id:'zhuque',label:'南明朱雀',name:'昭羽',element:'火',pool:'practice'},
 {id:'zhulong',label:'衔晷烛龙',name:'昼夜',element:'火',pool:'practice'},
 {id:'qiongqi',label:'逆风穷奇',name:'逆翎',element:'风',pool:'practice'},
 {id:'taowu',label:'撼岳梼杌',name:'烈牙',element:'土',pool:'practice'},
 {id:'taotie',label:'吞岳饕餮',name:'阿餮',element:'土',pool:'practice'},
 {id:'xiezhi',label:'执律獬豸',name:'明断',element:'雷',pool:'practice'},
 {id:'pixiu',label:'纳瑞貔貅',name:'元宝',element:'雷',pool:'practice'},
] as const;
export type TrialKind=typeof practiceBeasts[number]['id'];
export type BattleKind=PetKind|TrialKind;
export const isTrialKind=(kind:string):kind is TrialKind=>practiceBeasts.some(p=>p.id===kind);
export const battleInfo=(kind:string)=>petInfo(kind)??practiceBeasts.find(p=>p.id===kind);
export const battleGrade:Record<BattleKind,PetGrade>={
 ...petGrade,
 qinglong:'金',zhuque:'金',zhulong:'金',qiongqi:'金',taowu:'红',taotie:'金',xiezhi:'红',pixiu:'金',
};
