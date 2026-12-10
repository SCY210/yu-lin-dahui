/** 灵宠 (docs/PETS.md): companions that hatch from an egg and grow as their owner plays. Shared by the server and the
 * client, so it holds no state logic. The 3D models live in public/lingchong/pets/<id>.js and register the same ids. */
export const petCatalog=[
 {id:'qing',label:'青羽灵雀',name:'小青',element:'风',pool:'draw'},
 {id:'fire',label:'焰尾灵狸',name:'焰团',element:'火',pool:'draw'},
 {id:'water',label:'沧澜灵鲤',name:'小澜',element:'水',pool:'draw'},
 {id:'dragon',label:'金霆灵龙',name:'小霆',element:'雷',pool:'rare'},
 {id:'phoenix',label:'赤霞灵凰',name:'小凰',element:'火',pool:'rare'},
 {id:'qilin',label:'碧玉麒麟',name:'麟宝',element:'土',pool:'rare'},
 {id:'axolotl',label:'樱冠六角',name:'小樱',element:'水',pool:'gift'},
 {id:'duck',label:'密探灵鸭',name:'小谍',element:'水',pool:'gift'},
] as const;
export type PetKind=typeof petCatalog[number]['id'];
export const petKinds=petCatalog.map(p=>p.id) as [PetKind,...PetKind[]];
/** The free egg every member draws once comes from these; rare pets are not given out yet, gift pets only by the owner. */
export const petDrawPool:PetKind[]=petCatalog.filter(p=>p.pool==='draw').map(p=>p.id);
export const petGiftKinds:PetKind[]=petCatalog.filter(p=>p.pool==='gift').map(p=>p.id);
/** 宝阁灵蛋：常见灵宠合计 80%、珍稀灵宠合计 20%，各自均分；可以抽到已有的种类。 */
export const petRareKinds:PetKind[]=petCatalog.filter(p=>p.pool==='rare').map(p=>p.id);
export const petEggOdds:{kind:PetKind;chance:number}[]=[...petDrawPool.map(kind=>({kind,chance:0.8/petDrawPool.length})),...petRareKinds.map(kind=>({kind,chance:0.2/petRareKinds.length}))];
export const petEggPrice=300;
/** 储物戒最多放这么多只（蛋和灵宠都算）。 */
export const petHoldLimit=20;
export const petInfo=(kind:string)=>petCatalog.find(p=>p.id===kind);
export const isPetKind=(kind:unknown):kind is PetKind=>typeof kind==='string'&&petKinds.includes(kind as PetKind);

export type PetStage='egg'|'baby'|'adult'|'ascend';
export const petStageNames:Record<PetStage,string>={egg:'灵蛋',baby:'幼崽',adult:'成年',ascend:'化形'};
/** Counted games in the nest before the egg can hatch; the first warm of each day adds half a game. */
export const petHatchGames=6;
export const petWarmGain=0.5;
/** Growth: games played while carrying the pet and its affinity level. 化形 also takes one 化形丹. */
export const petGrowth={adult:{games:30,level:3},ascend:{games:150,level:8}} as const;
export const petPillPrice=500;
export const petAffinityPerLevel=50;
export const petLevel=(affinity:number)=>Math.floor(affinity/petAffinityPerLevel)+1;
/** Daily affinity from care, per Madrid day: taps (head or belly), stroking, fruit and catching the shuttle. */
export const petCareRules={tap:{gain:1,max:10},stroke:{gain:1,max:20},fruit:{gain:5,max:3},catch:{gain:3,max:8}} as const;
export type PetCareKind=keyof typeof petCareRules;
export const petCareKinds=Object.keys(petCareRules) as [PetCareKind,...PetCareKind[]];
export const petHatchAffinity=5;
export const petNameMax=8;

/** One egg or pet a member holds. Stage moments are stored once reached, so a later score correction never un-hatches. */
export type PetRecord={id:string;kind:PetKind;at:number;source:'draw'|'gift'|'shop';giftedBy?:string;/** 宝阁灵蛋：买的时候付的羽币，宗主收回时照数退还。 */price?:number;requestId?:string;name?:string;
 /** When it went into the hatching nest; games after this count toward hatching. */nestAt?:number;
 /** Madrid days the egg was warmed by hand. */warmDays?:string[];
 hatchedAt?:number;grownAt?:number;ascendedAt?:number;affinity:number;
 /** Today's care counts (Madrid day), clamped to petCareRules. */care?:{day:string}&Partial<Record<PetCareKind,number>>;
 /** 斗法 (lib/domain/pet-battle.ts): 气血 as recorded at `at`; it recovers from there with time and games. */fight?:{hp:number;at:number};
 /** When it was knocked out; it misses the next activity its owner plays, unless a 还魂丹 cured it first. */wounds?:{at:number;cured?:number}[];
 /** When it won: 战意 for the next activity its owner plays. */spirits?:number[];wins?:number;losses?:number;
 /** When it was challenged, for the daily limit. */challenged?:number[]};
/** Who was carried from when: games count for the pet carried when they began. */
export type PetCarry={petId:string;at:number};
/** One 斗法 as fought: the seed and both pets as they went in, enough to fight it again for the replay. Kept by both sides. */
export type PetBattleSide={playerId:string;petId:string;kind:PetKind;stage:'baby'|'adult'|'ascend';level:number;hp:number;max:number;name:string};
export type PetBattleLog={id:string;at:number;v:number;seed:number;attacker:PetBattleSide;defender:PetBattleSide;winner:0|1;knockout:boolean;coins:number};
export type PetHolding={items:PetRecord[];nest?:string;carry?:PetCarry[];pills?:number;claimedAt?:number;
 /** 斗法: when this member set out, for the daily and weekly limits; the latest battles on either side; when they last
  * looked at them; when they took a 还魂丹. */sorties?:number[];battles?:PetBattleLog[];battleSeenAt?:number;revives?:number[]};
