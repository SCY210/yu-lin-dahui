/** 灵宠 (docs/PETS.md): companions that hatch from an egg and grow as their owner plays. Shared by the server and the
 * client, so it holds no state logic. The 3D models live in public/lingchong/pets/<id>.js and register the same ids. */
export const shanhaiBeasts=[
 {id:'qinglong',label:'沧渊青龙',name:'澄霄',element:'水',pool:'shanhai'},
 {id:'zhuque',label:'南明朱雀',name:'昭羽',element:'火',pool:'shanhai'},
 {id:'zhulong',label:'衔晷烛龙',name:'昼夜',element:'水',pool:'shanhai'},
 {id:'qiongqi',label:'逆风穷奇',name:'逆翎',element:'风',pool:'shanhai'},
 {id:'taowu',label:'撼岳梼杌',name:'烈牙',element:'土',pool:'shanhai'},
 {id:'taotie',label:'吞岳饕餮',name:'阿餮',element:'土',pool:'shanhai'},
 {id:'xiezhi',label:'执律獬豸',name:'明断',element:'雷',pool:'shanhai'},
 {id:'pixiu',label:'纳瑞貔貅',name:'元宝',element:'雷',pool:'shanhai'},
] as const;
/** 设计稿（五只新灵宠设计.md）：五只新灵宠，沿用山海八兽的本命机制（lib/domain/pet-myths.ts）。只是原型，未定获取途径。 */
export const designBeasts=[
 {id:'huodou',label:'吞焰祸斗',name:'炭团',element:'火',pool:'gift'},
 {id:'wenyao',label:'夜飞文鳐',name:'汐羽',element:'水',pool:'gift'},
 {id:'feilian',label:'御风飞廉',name:'八风',element:'风',pool:'gift'},
 {id:'dangkang',label:'丰岁当康',name:'满仓',element:'土',pool:'gift'},
 {id:'kui',label:'雷泽夔牛',name:'震鼓',element:'雷',pool:'gift'},
] as const;
export type DesignKind=typeof designBeasts[number]['id'];
export const isDesignKind=(kind:string):kind is DesignKind=>designBeasts.some(p=>p.id===kind);
export type ShanhaiKind=typeof shanhaiBeasts[number]['id'];
export const isShanhaiKind=(kind:string):kind is ShanhaiKind=>shanhaiBeasts.some(p=>p.id===kind);
/** 十二生肖只从宝阁生肖灵蛋获得。保留各动物原型，不使用西方星座或星盘。 */
export const zodiacPets=[
 {id:'lanternmouse',label:'衔灯鼠',name:'灯灯',element:'雷',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'qingliox',label:'青犁牛',name:'青犁',element:'土',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'wakingtiger',label:'醒山虎',name:'山啸',element:'风',pool:'zodiac',chance:.06,tier:'SSR'},
 {id:'dewrabbit',label:'踏露兔',name:'露露',element:'水',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'raindragon',label:'行雨龙',name:'小雨',element:'水',pool:'zodiac',chance:.06,tier:'SSR'},
 {id:'incensesnake',label:'盘香蛇',name:'曲香',element:'火',pool:'zodiac',chance:.06,tier:'SSR'},
 {id:'emberhorse',label:'流焰马',name:'焰驹',element:'火',pool:'zodiac',chance:.06,tier:'SSR'},
 {id:'cloudsheep',label:'织云羊',name:'云团',element:'风',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'thundermonkey',label:'掣雷猴',name:'雷枝',element:'雷',pool:'zodiac',chance:.06,tier:'SSR'},
 {id:'dawnrooster',label:'报晓鸡',name:'晓晓',element:'火',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'nightdog',label:'守夜犬',name:'夜哨',element:'土',pool:'zodiac',chance:.10,tier:'SR'},
 {id:'springpig',label:'福泉猪',name:'福团',element:'水',pool:'zodiac',chance:.10,tier:'SR'},
] as const;
export type ZodiacKind=typeof zodiacPets[number]['id'];
const zodiacKinds:ReadonlySet<string>=new Set(zodiacPets.map(p=>p.id));
export const isZodiacKind=(kind:string):kind is ZodiacKind=>zodiacKinds.has(kind);
export const petCatalog=[
 {id:'qing',label:'青羽灵雀',name:'小青',element:'风',pool:'draw'},
 {id:'fire',label:'焰尾灵狸',name:'焰团',element:'火',pool:'draw'},
 {id:'water',label:'沧澜灵鲤',name:'小澜',element:'水',pool:'draw'},
 {id:'dragon',label:'金霆灵龙',name:'小霆',element:'雷',pool:'rare'},
 {id:'phoenix',label:'赤霞灵凰',name:'小凰',element:'火',pool:'rare'},
 {id:'qilin',label:'碧玉麒麟',name:'麟宝',element:'土',pool:'rare'},
 {id:'tiger',label:'雷纹白虎',name:'小啸',element:'雷',pool:'rare'},
 {id:'turtle',label:'镇岳玄武',name:'小玄',element:'土',pool:'rare'},
 {id:'kun',label:'北冥鲲鹏',name:'小鲲',element:'风',pool:'rare'},
 {id:'axolotl',label:'樱冠六角',name:'小樱',element:'水雷',pool:'gift'},
 {id:'duck',label:'密探灵鸭',name:'小谍',element:'水',pool:'gift'},
 {id:'moon',label:'广寒灵兔',name:'小婵',element:'风',pool:'gift'},
 {id:'fairy',label:'铃茸兽',name:'铃茸兽',element:'风',pool:'gift'},
 {id:'psyduck',label:'墨沼水獭',name:'墨沼水獭',element:'水',pool:'gift'},
 {id:'arceus',label:'五曜碑灵',name:'五曜碑灵',element:'土',pool:'gift'},
 {id:'pikachu',label:'霆针灵猬',name:'霆针灵猬',element:'雷',pool:'gift'},
 {id:'wolf',label:'霜月白狼',name:'小霜',element:'风',pool:'gift'},
 {id:'panda',label:'竹灵熊猫',name:'团团',element:'土',pool:'gift'},
 {id:'leopard',label:'踏雪灵豹',name:'小雪',element:'水',pool:'gift'},
 {id:'baize',label:'昆仑白泽',name:'白泽',element:'火',pool:'gift'},
 {id:'puni',label:'谱尼',name:'谱尼',element:'圣灵',pool:'gift'},
 {id:'fuzhu',label:'霜冕夫诸',name:'寒川',element:'水',pool:'gift'},
 {id:'bifang',label:'焚霄毕方',name:'燎原',element:'火',pool:'gift'},
 {id:'dijiang',label:'蚀日帝江',name:'太初',element:'风',pool:'gift'},
 {id:'feiyue',label:'绯月九尾',name:'绒绒',element:'风火',pool:'gift'},
 ...shanhaiBeasts,
 // 限定赠蛋，不参与任何随机抽取。追加在末尾，保留原名录顺序。
 {id:'starDeer',label:'星穗灵鹿',name:'星穗',element:'土',pool:'gift'},
 {id:'feifei',label:'忘忧朏朏',name:'朏朏',element:'水风',pool:'gift'},
 {id:'chaoling',label:'潮铃水豚',name:'潮铃',element:'水',pool:'gift'},
 {id:'darkfox',label:'玄曜九尾',name:'玄曜',element:'火',pool:'gift'},
 {id:'pearlcat',label:'珍珠灵猫',name:'珠珠',element:'水',pool:'gift'},
 // 凶水八宠（2026-12-15 宗主）：首领战「凶水 · 九婴」的奖励（xiongshuiPetKinds）。
 {id:'fengxi',label:'封豨',name:'石墩',element:'土',pool:'gift'},
 {id:'dafeng',label:'大风',name:'阿飙',element:'风',pool:'gift'},
 {id:'xiushe',label:'修蛇',name:'巴巴',element:'水',pool:'gift'},
 {id:'yayu',label:'猰貐',name:'赤面',element:'火',pool:'gift'},
 {id:'zaochi',label:'凿齿',name:'阿凿',element:'雷',pool:'gift'},
 {id:'jiuying',label:'九婴',name:'九九',element:'水火',pool:'gift'},
 {id:'jinwu',label:'金乌',name:'阳阳',element:'火',pool:'gift'},
 {id:'tiangou',label:'天狗',name:'月饼',element:'风',pool:'gift'},
 {id:'crystallion',label:'晶甲天狮兽',name:'晶晶',element:'土雷',pool:'gift'},
 {id:'roselion',label:'粉晶天狮兽',name:'玫晶',element:'土雷',pool:'gift'},
 // 常见雷、土灵宠（2026-12-15 宗主：50 灵蛋里常见的只有风火水，雷、土灵宠喂不到同属性的蛋、升级难）：进免费领取和宝阁灵蛋的常见池。
 {id:'mink',label:'紫电灵貂',name:'小闪',element:'雷',pool:'draw'},
 {id:'pangolin',label:'岩甲灵鲮',name:'石团',element:'土',pool:'draw'},
 ...designBeasts,
 // 圣诞四宠（2026-12-19 宗主）：首领战「霜鹿劫礼」的新灵宠，Blender 建模；只在活动小铺用雪晶换（pet-raid-xmas.ts xmasShop）。
 {id:'snowpuff',label:'滚雪糯团',name:'糯糯',element:'水',pool:'gift'},
 {id:'pinehog',label:'缀灯松猬',name:'闪闪',element:'雷',pool:'gift'},
 {id:'giftcoon',label:'窃礼灵狸',name:'顺顺',element:'风',pool:'gift'},
 {id:'polardeer',label:'极夜驯鹿',name:'红豆',element:'雪',pool:'gift'},
 ...zodiacPets,
] as const;
export type PetKind=typeof petCatalog[number]['id'];
/** 粉晶款只改造型；土雷、本命和结算共用天狮兽原有规则。 */
export const isCrystalLion=(kind:string):kind is 'crystallion'|'roselion'=>kind==='crystallion'||kind==='roselion';
/** 战斗品级与获得途径分开，调整品级不改变蛋池和亲密曲线。 */
export const petGrades=['白','绿','蓝','紫','红','金','传说'] as const;
export type PetGrade=typeof petGrades[number];
export const petGrade:Record<PetKind,PetGrade>={
 qing:'白',fire:'白',water:'白',mink:'白',pangolin:'白',
 duck:'绿',moon:'绿',axolotl:'绿',
 fairy:'蓝',psyduck:'蓝',pikachu:'蓝',
 wolf:'紫',panda:'紫',leopard:'紫',
 dragon:'红',phoenix:'红',qilin:'红',tiger:'红',turtle:'红',kun:'红',starDeer:'红',chaoling:'红',pearlcat:'红',crystallion:'红',roselion:'红',
 darkfox:'金',feifei:'金',feiyue:'金',baize:'金',fuzhu:'金',bifang:'金',dijiang:'金',
 arceus:'传说',puni:'传说',
 fengxi:'红',dafeng:'红',xiushe:'红',yayu:'红',zaochi:'红',jiuying:'金',jinwu:'金',tiangou:'红',
 qinglong:'金',zhuque:'金',zhulong:'金',qiongqi:'金',taowu:'红',taotie:'金',xiezhi:'红',pixiu:'金',
 huodou:'红',wenyao:'红',feilian:'金',dangkang:'金',kui:'金',
 snowpuff:'红',pinehog:'红',giftcoon:'金',polardeer:'金',
 ...Object.fromEntries(zodiacPets.map(p=>[p.id,'红'])) as Record<ZodiacKind,'红'>,
};
/** 稀有度（2026-12-14 宗主：按稀有度分四级，只代表获取难度，不代表强度）：只用于显示，不进斗法、蛋池和亲密曲线。
 * R 免费领取；SR 宝阁灵蛋、宝可梦灵蛋、昆仑灵蛋里常见的那几种；SSR 山海灵蛋里 5%～9% 的；SP 只能宗主赠予、定向发放，
 * 或在灵蛋里只有 1%～2% 的。斗法里的品级（petGrade）只为旧战报回放保留，界面不再显示。 */
export const petRarities=['R','SR','SSR','SP'] as const;
export type PetRarity=typeof petRarities[number];
export const petRarity:Record<PetKind,PetRarity>={
 qing:'R',fire:'R',water:'R',mink:'R',pangolin:'R',
 dragon:'SR',phoenix:'SR',qilin:'SR',tiger:'SR',turtle:'SR',kun:'SR',fairy:'SR',psyduck:'SR',pikachu:'SR',wolf:'SR',panda:'SR',leopard:'SR',
 qinglong:'SSR',zhuque:'SSR',zhulong:'SSR',qiongqi:'SSR',taowu:'SSR',taotie:'SSR',xiezhi:'SSR',pixiu:'SSR',fuzhu:'SSR',bifang:'SSR',dijiang:'SSR',feiyue:'SSR',
 axolotl:'SP',duck:'SP',moon:'SP',arceus:'SP',baize:'SP',puni:'SP',starDeer:'SP',feifei:'SP',chaoling:'SP',darkfox:'SP',pearlcat:'SP',crystallion:'SP',roselion:'SP',
 fengxi:'SR',dafeng:'SR',xiushe:'SR',yayu:'SR',zaochi:'SR',tiangou:'SR',jiuying:'SP',jinwu:'SP',
 // 五只新灵宠（2026-12-15）：异兽灵蛋里祸斗、文鳐各 41%（SR），飞廉、当康各 8%（SSR），夔牛 2%（SP）。
 huodou:'SR',wenyao:'SR',feilian:'SSR',dangkang:'SSR',kui:'SP',
 // 圣诞四宠（2026-12-19）：照活动小铺的雪晶价分级，越贵越稀有。
 snowpuff:'SR',pinehog:'SR',giftcoon:'SSR',polardeer:'SP',
 ...Object.fromEntries(zodiacPets.map(p=>[p.id,p.tier])) as Record<ZodiacKind,'SR'|'SSR'>,
};
// 返魂使用图鉴稀有度，不用旧斗法品级。最高固定返 150 灵兽币。
const soulCoinsByRarity:Record<PetRarity,number>={R:50,SR:100,SSR:150,SP:150};
export const petSoulCoins=(kind:PetKind)=>soulCoinsByRarity[petRarity[kind]];
export const petRarityNote='稀有度 R、SR、SSR、SP 只代表获取难度，不代表强度。';
/** 允许持有的正式种类。抽取和宗主赠蛋仍由各自的清单约束。 */
export const petKinds=petCatalog.map(p=>p.id) as [PetKind,...PetKind[]];
/** The free egg every member draws once comes from these; rare pets are not given out yet, gift pets only by the owner. */
export const petDrawPool:PetKind[]=petCatalog.filter(p=>p.pool==='draw').map(p=>p.id);
/** 定向发放，不进入任何概率池或普通赠予清单。 */
export const isExclusivePet=(kind:string)=>kind==='puni';
export const petGiftKinds:PetKind[]=petCatalog.filter(p=>p.pool==='gift').map(p=>p.id);
/** 宝阁灵蛋：常见灵宠合计 80%、珍稀灵宠合计 20%，各自均分；可以抽到已有的种类。 */
export const petRareKinds:PetKind[]=petCatalog.filter(p=>p.pool==='rare').map(p=>p.id);
export const petEggOdds:{kind:PetKind;chance:number}[]=[...petDrawPool.map(kind=>({kind,chance:0.7/petDrawPool.length})),...petRareKinds.map(kind=>({kind,chance:0.3/petRareKinds.length}))];
export const petEggPrice=50;
/** 初灵蛋已停售，仅供旧库存和战报兼容；内部编号不变。 */
export const petPokeKinds:PetKind[]=['fairy','psyduck','arceus','pikachu'];
export const legacySpiritEggName='初灵蛋';
export const isLegacySpiritEgg=(kind:string)=>(petPokeKinds as string[]).includes(kind);
export const petPokeRare={kind:'arceus' as PetKind,chance:0.01};
export const petPokeEggOdds:{kind:PetKind;chance:number}[]=petPokeKinds.map(kind=>({kind,chance:kind===petPokeRare.kind?petPokeRare.chance:(1-petPokeRare.chance)/(petPokeKinds.length-1)}));
export const petPokeEggPrice=100;
/** 昆仑四灵（2026-12-11 起按宗主要求）：霜月白狼、竹灵熊猫、踏雪灵豹、昆仑白泽先作首领战的奖励（lib/domain/pet-raid.ts）；
 * 首领战结束以后宝阁才卖昆仑灵蛋。不进免费领取、灵蛋和宝可梦灵蛋。 */
export const petRaidKinds:PetKind[]=['wolf','panda','leopard','baize'];
export const isRaidPet=(kind:string)=>(petRaidKinds as string[]).includes(kind);
/** 凶水八宠（2026-12-15）：和昆仑四灵一样只从首领战「凶水 · 九婴」得到，不进任何灵蛋。 */
export const xiongshuiPetKinds:PetKind[]=['fengxi','dafeng','xiushe','yayu','zaochi','jiuying','jinwu','tiangou'];
export const isXiongshuiPet=(kind:string)=>(xiongshuiPetKinds as string[]).includes(kind);
/** 圣诞四宠（2026-12-19）：只在首领战「霜鹿劫礼」的活动小铺用雪晶换，不进任何灵蛋。 */
export const xmasPetKinds:PetKind[]=['snowpuff','pinehog','giftcoon','polardeer'];
export const isXmasPet=(kind:string)=>(xmasPetKinds as string[]).includes(kind);
/** 宗主可以赠送任何一种灵蛋（2026-12-21 宗主），包括首领战、活动、山海、生肖、谱尼和已停售的初灵蛋；与是否已有同种无关。只有宗主能送，副宗主不行。 */
export const manualGiftKind=(kind:string)=>isPetKind(kind);
/** 昆仑灵蛋（2026-12-11 宗主定）：首领战结束以后（不论打没打赢）宝阁才上架，默认 100 灵兽币一颗，霜月白狼、竹灵熊猫、踏雪灵豹各 33%，昆仑白泽 1%。 */
export const petKunlunRare={kind:'baize' as PetKind,chance:0.01};
export const petKunlunEggOdds:{kind:PetKind;chance:number}[]=petRaidKinds.map(kind=>({kind,chance:kind===petKunlunRare.kind?petKunlunRare.chance:(1-petKunlunRare.chance)/(petRaidKinds.length-1)}));
export const petKunlunEggPrice=100;
/** 独立常驻商店池，不改变原有首领战、赠予和其他灵蛋的获取规则。 */
export const petShanhaiEggPrice=200;
export const petShanhaiEggOdds:{kind:PetKind;chance:number}[]=[
 ...shanhaiBeasts.map(({id:kind})=>({kind,chance:.09})),
 {kind:'dijiang',chance:.07},{kind:'bifang',chance:.07},{kind:'fuzhu',chance:.07},
 {kind:'feiyue',chance:.05},{kind:'baize',chance:.02},
];
/** 凶水灵蛋（2026-12-15 宗主）：和昆仑灵蛋一样，首领战「凶水 · 九婴」打完（打赢、宗主结束或时间到）宝阁立刻上架，
 * 活动进行中不卖（lib/domain/pets.ts xiongshuiEggOpen）。蛋里是凶水八宠：九婴 1.5%、金乌 2%（合计 3.5%；2026-12-15 宗主对调：九婴更强，所以九婴最稀有；守住 SP「灵蛋里只有 1%～2%」），
 * 其余六只各约 16.1%。默认 250 灵兽币一颗（2026-12-15 宗主定）：池子九成多是红品、平均强度低于山海灵蛋（200，八成多金品），
 * 但它是首领战限定、稀有合计 3.5%（昆仑只有 1%），所以比山海略高、远低于两倍。宗主可以在「灵宠道具价格」里改（petPotionPrices.xiongshuiEgg）。 */
export const petXiongshuiRare:readonly {kind:PetKind;chance:number}[]=[{kind:'jiuying',chance:0.015},{kind:'jinwu',chance:0.02}];
export const petXiongshuiEggOdds:{kind:PetKind;chance:number}[]=xiongshuiPetKinds.map(kind=>({kind,chance:petXiongshuiRare.find(x=>x.kind===kind)?.chance??(1-petXiongshuiRare.reduce((n,x)=>n+x.chance,0))/(xiongshuiPetKinds.length-petXiongshuiRare.length)}));
/** 凶水灵蛋一颗的灵兽币（2026-12-15 宗主定 250），宗主还能在灵宠道具价格里改 */
export const petXiongshuiEggPrice=250;
/** 异兽灵蛋（2026-12-15 宗主「做一个放进去吧」「150」）：宝阁常驻，开出五只新灵宠之一。祸斗、文鳐各 41%，飞廉、当康各 8%，夔牛 2%。
 * 强度按设计稿：祸斗、文鳐对标 SR，飞廉、当康对标 SSR，夔牛对标 SP（docs/PET_NEW_BEASTS.md）。宗主仍可以单独赠送，也能在「灵宠道具价格」里改价（petPotionPrices.beastEgg）。 */
export const petBeastEggOdds:{kind:PetKind;chance:number}[]=[{kind:'huodou',chance:.41},{kind:'wenyao',chance:.41},{kind:'feilian',chance:.08},{kind:'dangkang',chance:.08},{kind:'kui',chance:.02}];
export const petBeastEggPrice=150;
export const petZodiacEggPrice=200;
export const petZodiacEggOdds:{kind:PetKind;chance:number}[]=zodiacPets.map(({id:kind,chance})=>({kind,chance}));
export const petEggKinds=['spirit','poke','kunlun','shanhai','xiongshui','beast','zodiac'] as const;
export type PetEggKind=typeof petEggKinds[number];
/** 灵宠和灵蛋各占一格。待领取的首领战奖励不占用格子。 */
export const petBagLimit=6,petStorageLimit=100;
export const petHoldLimit=petBagLimit+petStorageLimit;
export const petInfo=(kind:string)=>petCatalog.find(p=>p.id===kind);
export const isPetKind=(kind:unknown):kind is PetKind=>typeof kind==='string'&&petKinds.includes(kind as PetKind);

export type PetStage='egg'|'baby'|'adult'|'ascend';
export const petStageNames:Record<PetStage,string>={egg:'灵蛋',baby:'幼崽',adult:'成年',ascend:'化形'};
/** Counted games in the nest before the egg can hatch; the first warm of each day adds half a game. */
export const petHatchGames=6;
export const petWarmGain=0.5;
/** Growth: games played while carrying the pet and its affinity level. 化形 also takes one 化形丹. */
export const petGrowth={adult:{games:30,level:3},ascend:{games:150,level:8}} as const;
export const petPillPrice=50;
/** 破境丹: the next stage at once, whatever the games and 亲密 (lib/domain/pets.ts petBreak). */
export const petBreakItem={name:'破境丹',price:150} as const;
/** 催灵火：烧在孵化巢里的蛋上，它马上孵好（docs/PETS.md）。买了当场用。 */
export const petQuickenItem={name:'催灵火',price:200} as const;
/** 灵果 bought with coins (lib/domain/pets.ts petFruitBuy): fed after the day's free ones, each with the same affinity and 气血. */
export const petFruitItem={name:'灵果',price:10,holdLimit:50} as const;
/** 蟠桃（2026-12-11 起按宗主要求）：高品阶灵果，只加亲密，一个顶 12 个灵果，按亲密算比灵果略划算。买来存着，在灵宠面板选几个一次喂。 */
export const petPeachItem={name:'蟠桃',price:100,holdLimit:50,gain:60} as const;
/** 亲密等级（2026-12-10 起按宗主要求越往上越难）：Lv.1 升 Lv.2 要 50 亲密，之后每一级比上一级多要 25。
 * 之前每级都是 50（petAffinityPerLevel）；已有灵宠的亲密由 lib/domain/pet-level-curve.ts 换算一次，等级不变。 */
export const petLevelCurve={first:50,step:25} as const;
export const petAffinityPerLevel=50;
/** 稀有度越高升级越难（2026-12-10 起按宗主要求）：常见 ×0.8、珍稀和稀有 ×1.2、阿尔宙斯和昆仑白泽 ×1.5，乘在 petLevelCurve 上。 */
export const petLevelScale={draw:0.8,rare:1.2,gift:1.2,shanhai:1.2,zodiac:1.2} as const;
export const petKindLevelScale:Partial<Record<string,number>>={arceus:1.5,baize:1.5};
export const levelScaleOf=(kind:string)=>petKindLevelScale[kind]??petLevelScale[petInfo(kind)?.pool??'draw'];
/** 不分稀有度的曲线：从 0 亲密到 `level` 一共要多少（2026-12-10 晚上那一版，换算旧亲密时用）。 */
export const plainAffinityFor=(level:number)=>{const n=Math.max(0,level-1);return n*petLevelCurve.first+petLevelCurve.step*n*(n-1)/2};
/** 这一种灵宠从 0 亲密到 `level` 一共要多少亲密。 */
export const affinityFor=(level:number,kind:string)=>Math.round(plainAffinityFor(level)*levelScaleOf(kind));
/** 战报、已有灵宠和宗主直接设置仍使用百级曲线。 */
export const petMaxLevel=100;
export const petTrainingMaxLevel=25;
export const petTrainingCapMessage=`普通培养上限 Lv.${petTrainingMaxLevel}，更高等级只能由宗主直接提升`;
export const affinityRemaining=(affinity:number,kind:string)=>Math.max(0,affinityFor(petTrainingMaxLevel,kind)-affinity);
/** Only normal gains are capped; this never rewrites existing levels or battle snapshots. */
export function gainPetAffinity(pet:PetRecord,wanted:number){
 const gain=Math.max(0,Math.min(wanted,affinityRemaining(petAffinityOf(pet),pet.kind)));
 if(gain)pet.affinity+=gain;
 return gain;
}
export function petLevel(affinity:number,kind:string){
 let lo=1,hi=petMaxLevel;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(affinityFor(mid,kind)<=affinity)lo=mid;else hi=mid-1}
 return lo;
}
/** 旧版封顶时的溢出亲密留在原记录里，只用建立起点后的新增亲密升级。 */
export const petAffinityOf=(pet:Pick<PetRecord,'affinity'|'levelBaseline'>)=>Math.max(0,pet.affinity-(pet.levelBaseline?.offset??0));
export const petLevelOf=(pet:Pick<PetRecord,'affinity'|'kind'|'levelBaseline'>)=>petLevel(petAffinityOf(pet),pet.kind);
/** 这一级里走了多少（0–1），给亲密进度条用。 */
export const levelProgress=(affinity:number,kind:string)=>{const lv=petLevel(affinity,kind),from=affinityFor(lv,kind);return lv>=petMaxLevel?1:(affinity-from)/(affinityFor(lv+1,kind)-from)};
/** 喂同种灵宠固定增加 300 亲密，与照顾一样沿用递增曲线，不再保底升一级。 */
export const petFeedAffinity=300;
/** 喂同一种的灵蛋亲密翻倍（2026-12-13 宗主）：没破壳的同种灵蛋加 600，其余（别种灵蛋、重复的已破壳灵宠）仍加 300。 */
/** 一只灵宠的属性：双属性（樱冠六角水雷、绯月九尾风火）各算一个，谱尼是圣灵；极夜驯鹿的雪养成按水算，能喂水系灵蛋。 */
export const petElementsOf=(kind:string)=>{const e=petInfo(kind)?.element??'';return e==='圣灵'?['圣灵']:e==='雪'?['雪','水']:[...e]};
/** 灵蛋只能喂给同属性的灵宠（2026-12-13 宗主）：两边有一个属性相同就算，双属性的两边都能喂。 */
export const sameElement=(a:string,b:string)=>{const x=petElementsOf(b);return petElementsOf(a).some(e=>x.includes(e))};
export const feedGainOf=(food:{kind:string;hatched:boolean},pet:{kind:string})=>!food.hatched&&food.kind===pet.kind?petFeedAffinity*2:petFeedAffinity;
export const fedAffinity=(affinity:number,kind:string,gain=petFeedAffinity)=>affinity+Math.max(0,Math.min(gain,affinityRemaining(affinity,kind)));
/** Daily affinity from care, per Madrid day: taps (head or belly), stroking, fruit and catching the shuttle. */
export const petCareRules={tap:{gain:1,max:10},stroke:{gain:1,max:20},fruit:{gain:5,max:3},catch:{gain:3,max:8}} as const;
export type PetCareKind=keyof typeof petCareRules;
export const petCareKinds=Object.keys(petCareRules) as [PetCareKind,...PetCareKind[]];
export const petHatchAffinity=5;
export const petNameMax=8;

/** One egg or pet a member holds. Stage moments are stored once reached, so a later score correction never un-hatches. */
export type PetRecord={id:string;kind:PetKind;
 /** 未标记的在背包。待领取只用于满员时的奖励和旧存档溢出。 */storage?:'stored'|'waiting';
 at:number;source:'draw'|'gift'|'shop'|/** 首领战奖励（lib/domain/pet-raid.ts） */'raid'|/** 扶持计划的绑定基础灵蛋，破壳后仍绑定。 */'support';giftedBy?:string;/** 宝阁灵蛋：买的时候付的灵兽币，宗主收回时照数退还。 */price?:number;/** 灵蛋召唤出的蛋（lib/domain/pets.ts petSummon）：source 是 'shop'，price 是一抽的价格。 */summon?:true;requestId?:string;name?:string;
 /** When it went into the hatching nest; games after this count toward hatching. Unset while it waits in the ring. */nestAt?:number;
 /** Earlier stays in the nest before it was swapped out for another egg: games in these count too. */nestSpans?:[number,number][];
 /** Madrid days the egg was warmed by hand. */warmDays?:string[];
 /** When a 催灵火 was burnt on it: it counts as fully warmed from then on. */quickenedAt?:number;
 hatchedAt?:number;grownAt?:number;ascendedAt?:number;affinity:number;
 /** 百级起点：历史亲密不删；offset 不再参与升级，之后新增的亲密照常累计。只建立一次。 */levelBaseline?:{version:1;at:number;affinity:number;offset:number;/** 修正重复换算放大的亲密（lib/domain/pet-level-inflation.ts）的时间。 */fixedAt?:number};
 /** Today's care counts (Madrid day), clamped to petCareRules. */care?:{day:string}&Partial<Record<PetCareKind,number>>;
 /** 斗法 (lib/domain/pet-battle.ts): 气血 as recorded at `at`; it recovers from there with time and games. */fight?:{hp:number;at:number;/** 待机时固定气血，出库再从该时刻算起。 */paused?:true};
 /** Last settled fight, either side: kept for recovery after a knock-out and old records. */fought?:number;
 /** Ordinary sortie/arranged duel cooldown. Unset means a legacy row; null means only passive defense so far. */lastActiveFight?:number|null;
 /** A non-knockout defense lost health and ended below the separate guard recovery line. */guardRecovery?:true;
 /** 首领战：正在打的那一场到这个时候才结算（lib/domain/pet-raid.ts），之前不能出征、被挑战或约战。 */raidUntil?:number;
 /** 自己出招的斗法（2026-12-13，lib/domain/pet-manual-battle.ts）：两边上场的到打完或这个时候为止都在斗法里。 */battleUntil?:number;
 /** 悟道丹 (lib/domain/pet-skills.ts): each move's level (Lv.1 when missing), the 秘术 it has learnt, and the one a grown pet carries. */
 skills?:Partial<Record<import('./pet-battle-rules').SkillId,number>>;arts?:import('./pet-battle-rules').ArtId[];artOn?:import('./pet-battle-rules').ArtId;/** 携带技能（2026-12-11 起）：普通攻击以外自己选的最多三个，lib/domain/pet-skills.ts petLoadout。 */loadout?:import('./pet-battle-rules').SkillId[];
 /** When it was knocked out (重伤, docs/PET_BATTLE.md). It ends (`cured`) once 气血 is back at 25% or with a 还魂丹; until then `heals` is
  * when time alone gets it there. The owner's activities that start before it ends count it as not carried. */wounds?:{at:number;cured?:number;heals?:number}[];
 /** When it won: 战意 for the next activity its owner plays. */spirits?:number[];wins?:number;losses?:number;
 /** When it was challenged, for the daily limit. */challenged?:number[];
 /** 羁押 (lib/domain/pet-capture.ts): every time it was caught; whether it is away now is worked out from these. */captures?:PetCapture[];
 /** When a 缚灵索 last failed on it (警觉: no rope for a while). */alert?:number;
 /** 亲密已按哪一版曲线换算（lib/domain/pet-level-curve.ts）：2 不分稀有度，3 按稀有度。 */curve?:2|3;
 /** 性格 (lib/domain/pet-natures.ts): set once 洗心丹 has drawn one; before that natureOf picks it from the id. */nature?:import('./pet-natures').NatureId;
 /** 隐藏 (lib/domain/pets.ts petHide): the owner of the club or a 副宗主 keeps it out of everyone else's sight; it counts only while they hold that role. */hidden?:boolean;
 /** 夺灵索 (lib/domain/pet-capture.ts): whom it was taken from, and when; it has been this member's since. */taken?:{from:string;by:string;at:number}[]};
/** One 羁押: who caught it, when, until when (3 days, or sooner when let go, ransomed, rescued or freed by the owner of
 * the club), the owner's affinity level then (the daily chance to slip away) and the captor's pet that caught it. */
export type PetCapture={by:string;at:number;until:number;lv:number;petId:string;battleId:string;how?:'release'|'ransom'|'rescue'|'free';
 /** Rescue attempts, one a day; whether the owner has had their 报仇 boost against the captor yet. */tries?:number[];avenged?:boolean};
/** Who was carried from when: games count for the pet carried when they began. */
export type PetCarry={/** 携带的最后一只入库后，用空串结束上一段陪伴。 */petId:string;at:number;
 /** Carrying a pet caught from another member (羁押): its owner and when it was caught. */from?:string;cap?:number;
 /** Not a change of mind (the carried pet was caught or came back), so it does not use up the day's one change. */free?:boolean};
/** One 斗法 as fought: the seed and both pets as they went in, enough to fight it again for the replay. Kept by both sides. */
export type PetBattleSide={sheet?:import('./pet-design').SkillSheet;playerId:string;petId:string;kind:PetKind;stage:'baby'|'adult'|'ascend';level:number;hp:number;max:number;name:string;/** 开战时的实际防御，旧战报未保存则按原规则推导。 */defense?:number;/** 报仇: damage ×boost. */boost?:number;/** 性格（v18 起）。 */nature?:import('./pet-natures').NatureId;/** 技能等级和带进去的秘术（v7 起）。 */skills?:Partial<Record<import('./pet-battle-rules').SkillId,number>>;arts?:import('./pet-battle-rules').ArtId[];/** 携带技能（v20 起）。 */moves?:import('./pet-battle-rules').SkillId[]};
export type PetBattleLog={id:string;at:number;v:number;seed:number;/** 斗法场地（v72），平地不存 */field?:import('./pet-fields').FieldId;attacker:PetBattleSide;defender:PetBattleSide;winner:0|1;knockout:boolean;coins:number;/** 旧战报保留当日限额标记。 */coinsLimited?:true;/** 开场时不在胜利灵兽币时段。 */outsideWinWindow?:true;/** 斗法输了扣的灵兽币（v19 起），输的一方付 */fine?:number;
 /** A rescue (营救): the caught pet the attacker came for. */rescue?:string;
 /** 团体斗法（2026-12-11 宗主，lib/domain/pet-team-battle.ts）：双方阵容（attacker、defender 是两边打头阵的），打完每只的气血
  * （回血之前），哪几只上过场，全胜另加的灵兽币（算在 coins 里）。没有这一项的是单挑。 */
 team?:{attackers:PetBattleSide[];defenders:PetBattleSide[];ends:[number[],number[]];played:[boolean[],boolean[]];sweep?:number;/** 全胜但奖金未实付；旧战报由 sweep 判断。 */cleanWin?:true;/** 赢的一方上场的都回满了（2026-12-12 起） */healed?:true;
  /** 自己出招（2026-12-13）：出征一方每一招，回放照这些再打一次（manualFight）；守家一方照旧自动。只派 1 只的也记成这样。 */moves?:import('./pet-manual-battle').ManualMove[]};
 /** The 缚灵索 the winner threw after it, and how it went. */rope?:{/** taken: a 夺灵索 made the pet the winner's for good. */result:'caught'|'broke'|'ward'|'taken';chance:number;at:number;/** 团体斗法里捆的是对方哪一只 */petId?:string;/** Which of the three 缚灵索 (lib/domain/pet-capture-rules.ts); none before there were three. */kind?:string}};
export type PetQuickenGift={packId:string;title:string;from:string;quantity:number;at:number;message?:string};
/** 自己出招的斗法打到一半（2026-12-13）：开打时双方的样子和种子，种子不给页面看。 */
export type PetManualBattle={id:string;at:number;/** 旧房间缺少该字段。 */winOpenAtStart?:boolean;targetId:string;attackers:PetBattleSide[];defenders:PetBattleSide[];seed:number;v:number;/** 斗法场地（v72），平地不存 */field?:import('./pet-fields').FieldId;revenge?:true};
export type PetHolding={items:PetRecord[];
 /** 马德里自然周返魂额度，独立于已移除的灵宠。 */soulRelease?:{week:number;used:number};
 /** 马德里当地周；仅保留本人最近一周的山海试炼通关和领奖回执。 */
 weeklyTrial?:{week:number;clearedAt:number;claimedAt?:number;rewardCoins?:number};
 /** 资格和发放回执属于球友本人，不随某一只灵宠转移。 */
 support?:{
  ended?:'veteran'|'graduate';endedAt?:number;
  eggs?:{requestId:string;at:number;count:number};
  care?:{week:number;days:string[];paidAt?:number};
  pendingWisdom?:number;
 };
 /** 灵蛋召唤（lib/domain/pet-summon.ts）：misses 是连续多少抽没出 SSR 或 SP（保底计数），total 是一共抽过几次，
  * log 是最近几次召唤（id 是请求编号；eggs 里 g 标保底），只留最近 summonLogEggs 颗。 */
 summon?:{misses:number;total:number;log:{id:string;at:number;eggs:{k:PetKind;g?:1}[]}[]};
 /** 练习独立于正式出征。没有记录时次数已满。 */practiceFullAt?:number;
 /** 自己出招的斗法，打完结算前（lib/domain/pet-battle.ts petManualSettle）。 */manual?:PetManualBattle;/** 光顾: who looked round this 灵宠园 and when, once a visitor a day, newest last (lib/domain/pets.ts petVisit). */visits?:{by:string;at:number}[];nest?:string;carry?:PetCarry[];pills?:number;/** 伏魔丹、回元丹服下的时段 (lib/domain/pet-battle.ts petBuff)。 */buffs?:{raid?:import('./pet-battle-rules').BuffWindow[];regen?:import('./pet-battle-rules').BuffWindow[]};/** 回春丹 and 还魂丹 bought ahead and kept (lib/domain/pet-battle.ts petPotionBuy). */potions?:{heal?:number;revive?:number;/** 储物戒里的未服用时效丹，服用后才写入 buffs。 */regen?:number;raid?:number;/** 悟道丹 (lib/domain/pet-skills.ts). */wisdom?:number};/** 催灵火 received in 宗门赏赐 (lib/domain/gift-packs.ts), one entry per pack; kept here, not as shop orders, which must name a real 宝阁 product. */quickenGifts?:PetQuickenGift[];/** 宗主恢复这位球友的灵宠 (lib/domain/pet-battle.ts petRevivePlayer), newest last, for the gift popup. */ownerRevives?:{id:string;at:number;from:string;pets:number}[];/** Of those, how many were burnt. */quickensUsed?:number;/** 灵果 bought and not fed yet. */fruits?:number;/** 蟠桃 kept (lib/domain/pets.ts petPeachBuy). */peaches?:number;claimedAt?:number;
 /** 斗法: when this member set out, for the daily and weekly limits; the latest battles on either side; when they last
  * looked at them; when they took a 还魂丹. */sorties?:number[];battles?:PetBattleLog[];battleSeenAt?:number;/** 斗法人机（lib/domain/pet-bots.ts）：三档傀儡的种子、上次「换一批」的时刻，和最近几场人机战报（不进球友之间的战报）。 */bots?:{seeds:number[];refreshedAt?:number};botBattles?:(PetBattleLog&{bot:'easy'|'normal'|'hard'})[];revives?:number[];
 /** 防守阵容（2026-12-12，lib/domain/pet-battle.ts petGuards）：守家的先后，最多 3 只；没有就照带着的那只守家。 */guards?:string[];
 /** 累计（2026-12-11 起，宗主总览用，宗主重置出征次数也不清）：出征（含匹配约战）、被挑战（含营救）、守家输了几次，从 since 开始记。 */
 tally?:{since:number;sorties:number;challenged:number;beaten:number};
 /** 约战 (lib/domain/pet-duel.ts): the latest duels, either side. */duels?:import('./pet-duel-store').PetDuelLog[];
 /** 霜鹿小铺换来的催灵火，和宗门赏赐的一起用（lib/domain/pets.ts quickensHeld）。 */quickensBought?:number;/** 羁押: 护主符 held, and when this member threw a 缚灵索 (weekly limit). */wards?:number;ropes?:number[];
 /** 破境丹 kept for later, from 宗门赏赐 (lib/domain/pets.ts petBreak uses one before buying). */breaks?:number};
