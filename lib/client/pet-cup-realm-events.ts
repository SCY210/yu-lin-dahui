import {realmItems,type RealmAction,type RealmItem} from '../domain/pet-cup-realm';

/** 上古秘境 3D 场景 (public/lingchong/realm.html) 的动画怎么选：自己做了一件事以后，比较前后两次看到的自己和新出现的战报，
 * 决定场景演哪一段（走路、打妖兽、天雷……）。规则和结果都是服务器的，这里只挑动画和字幕。 */
type Step={kind:string;from?:number;to?:number;sneak?:boolean;beast?:string;win?:boolean;ambush?:boolean;text?:string;nodes?:number[];then?:Step};
export type RealmStep=Step;

/** 动作前后的自己：用来判断这一下发生了什么。 */
export type RealmSnap={node:number;lives:number;points:number;ap:number;focus:boolean;decoy:boolean;items:Partial<Record<RealmItem,number>>};
type Log={at:number;text:string;kind?:string;beast?:string;node?:number};
export const logKey=(l:Log)=>l.at+'|'+l.text;
const itemsOf=(s:RealmSnap)=>JSON.stringify(s.items);
/** 服务器确实替这一下记过账了吗（花了行动力、打坐、用掉法宝、换了地方或掉了命）。 */
export const acted=(b:RealmSnap,a:RealmSnap)=>a.ap<b.ap||a.focus!==b.focus||itemsOf(a)!==itemsOf(b)||a.node!==b.node||a.lives!==b.lives;

/** 这一下在场景里怎么演。logs 是这一下新出现的战报。 */
export function realmStep(action:RealmAction,b:RealmSnap,a:RealmSnap,logs:Log[],links:number[]):Step|null{
 const lost=a.lives<b.lives||(b.decoy&&!a.decoy);
 const clash=logs.find(l=>l.kind==='clash'||l.kind==='ambush');
 const fight=(l:Log):Step=>({kind:'fight',win:!lost,ambush:l.kind==='ambush',text:l.text});
 switch(action.type){
  case 'move':case 'sneak':return {kind:'walk',from:b.node,to:a.node,sneak:action.type==='sneak',...(clash?{then:fight(clash)}:{})};
  case 'explore':{
   const l=logs.find(x=>x.kind==='beast'||x.kind==='beastLost'||x.kind==='flee'||x.kind==='inherit');
   if(l&&(l.kind==='beast'||l.kind==='beastLost'))return {kind:'fight',beast:l.beast,win:l.kind==='beast',text:l.text};
   if(l)return {kind:l.kind!,text:l.text};
   const got=(Object.keys(realmItems) as RealmItem[]).find(k=>(a.items[k]??0)>(b.items[k]??0)),points=a.points-b.points;
   return {kind:'find',text:`探索得 ${points} 秘境积分`+(got?`，拾得${realmItems[got].name}`:'')};
  }
  case 'ambush':return {kind:'ambush',text:'伏在暗处，等人路过'};
  case 'meditate':return {kind:'meditate',text:'打坐调息，下一跳行动力多回 1 点'};
  case 'challenge':return clash?fight(clash):null;
  case 'item':switch(action.item){
   case 'teleport':return {kind:'teleport',from:b.node,to:a.node,text:'传送符一闪'};
   case 'hide':return {kind:'hide',text:'隐身符：12 小时内别人看不到你'};
   case 'mirror':return {kind:'mirror',nodes:links,text:'窥天镜照向四周'};
   case 'decoy':return {kind:'decoy',text:'替身木偶护身，下一次输了不掉命'};
   case 'elixir':return {kind:'heal',text:'秘境回春丹：灵宠各回 50% 气血'};
   case 'thunder':return {kind:'thunder',nodes:links,text:logs.find(l=>l.kind==='thunder')?.text??'祭出天雷符'};
  }
 }
 return null;
}

