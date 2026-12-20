// 由灵宠仓库 tools/live-store/export.mjs 从 contracts/generated/spirit-garden.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
// 由 contracts/generate.mjs 从 contracts/spirit-garden.contract.json 生成，请勿手改。
import type * as external0 from "../../battle-events";
import type * as external1 from "../../world-sync";
import { checkWith, encodeWith, type Descriptor } from '../runtime';

export const contractName = "spirit-garden";
export const apiVersion = 1;
export const contractRevision = 17;

/** B01 单挑播放事件，按 lib/domain/battle-events 原样转发，不在这里重定义。（B01） */
export type BattleEvents = external0.BattleEvents;
/** B01 投递前独立保留的结算摘要，客户端用它核对播放，不从事件体自行拼出。（B01） */
export type BattleExpectation = Parameters<typeof external0.matchesPlayback>[1];
/** W01 世界快照或增量，按 lib/domain/world-sync 原样转发。（W01） */
export type WorldFrame = external1.Frame;

/** 御灵师的固定身份，服饰和神态单独处理。 */
export const keeperIdValues = ["lingLan", "qingYue"] as const;
export type KeeperId = typeof keeperIdValues[number];
/** 身份。宗主与副宗主分开，宗主专属能力只发给 owner，不能合并成一个管理员值。 */
export const roleValues = ["owner", "deputy", "elder", "member"] as const;
export type Role = typeof roleValues[number];
/** 宗主对道友账号做的事。都带密码，所以走单独的入口，不当成命令 */
export const memberAccountActionValues = ["create", "open", "reset"] as const;
export type MemberAccountAction = typeof memberAccountActionValues[number];
/** 投影里可见的入口开关。服务端每次写入仍按原规则重验，开关只决定界面是否显示。 */
export const capabilityValues = ["pet.hide", "pet.gift", "pet.ownerBoost", "owner.tools", "pet.heal"] as const;
export type Capability = typeof capabilityValues[number];
/** 钱包币种。《寻灵》只有灵玉，服务端不再下发 coin，也不接受用它读账本。 */
export const currencyValues = ["coin", "pet"] as const;
export type Currency = typeof currencyValues[number];
/** lib/domain/pet-catalog.ts PetStage。 */
export const petStageValues = ["egg", "baby", "adult", "ascend"] as const;
export type PetStage = typeof petStageValues[number];
/** 图鉴稀有度，只代表获取难度（lib/domain/pet-catalog.ts petRarities）。 */
export const petRarityValues = ["R", "SR", "SSR", "SP"] as const;
export type PetRarity = typeof petRarityValues[number];
/** 所在格子（lib/domain/pet-storage.ts petSlots）。 */
export const petPlaceValues = ["bag", "stored", "waiting"] as const;
export type PetPlace = typeof petPlaceValues[number];
/** 命令收据状态。 */
export const receiptStatusValues = ["applied", "replayed", "rejected"] as const;
export type ReceiptStatus = typeof receiptStatusValues[number];
/** 按 requestId 查收据。 */
export const lookupStateValues = ["done", "pending", "unknown"] as const;
export type LookupState = typeof lookupStateValues[number];
/** 读取投影的结果。 */
export const readStatusValues = ["snapshot", "unchanged"] as const;
export type ReadStatus = typeof readStatusValues[number];
/** 错误码。httpStatus 是传输层状态，客户端按 code 处理，不解析 message。 */
export const errorCodeValues = ["invalid", "unauthorized", "forbidden", "not_found", "conflict", "request_reused", "rule", "version_unsupported", "rate_limited", "unavailable"] as const;
export type ErrorCode = typeof errorCodeValues[number];
/** 宗主专属能力。副宗主的投影里永远不能出现这些值。 */
export const ownerOnlyCapabilities: readonly Capability[] = ["pet.gift", "pet.ownerBoost", "owner.tools"];
/** 错误码。httpStatus 是传输层状态，客户端按 code 处理，不解析 message。 */
export const errorTable: Readonly<Record<ErrorCode, { httpStatus: number; retryable: boolean }>> = {
  invalid: { httpStatus: 400, retryable: false },
  unauthorized: { httpStatus: 401, retryable: false },
  forbidden: { httpStatus: 403, retryable: false },
  not_found: { httpStatus: 404, retryable: false },
  conflict: { httpStatus: 409, retryable: false },
  request_reused: { httpStatus: 422, retryable: false },
  rule: { httpStatus: 422, retryable: false },
  version_unsupported: { httpStatus: 426, retryable: false },
  rate_limited: { httpStatus: 429, retryable: true },
  unavailable: { httpStatus: 503, retryable: true },
};

/** 启动时读取，不需要登录。 */
export type Bootstrap = {
  /** 契约主版本 */
  apiVersion: number;
  /** 同一主版本内的增补序号 */
  contractRevision: number;
  /** 低于这个增补序号的客户端只给只读能力 */
  minClientRevision: number;
  /** 服务端 UTC 毫秒 */
  serverTime: number;
  /** 当前斗法规则版本（pet-battle-rules battleRulesVersion） */
  rulesVersion: number;
  /** 图鉴与资源目录版本 */
  contentVersion: string;
  /** true 表示这是内存假网关，不能用于正式数据 */
  fake: boolean;
  /** true 表示可以用账号和密码登录 */
  passwordLogin?: boolean;
};
/** 假网关的合成身份。正式 P4 改用授权码与 PKCE，不保留这个入口。 */
export type FakeIdentity = {
  /** 登录用的合成身份键 */
  key: string;
  /** 显示名 */
  label: string;
  /** 身份 */
  role: Role;
};
/** 假网关可选的合成身份列表。 */
export type FakeLoginMenu = {
  /** 全部合成身份 */
  identities: FakeIdentity[];
};
/** 假登录。 */
export type FakeLoginRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** FakeIdentity.key */
  identity: string;
};
/** 账号密码登录。账号由宗主、副宗主或长老开通。日志里不能出现这份正文。 */
export type PasswordLoginRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** 账号，最长 254 */
  username: string;
  /** 密码，最长 128，只在这次请求里出现 */
  password: string;
};
/** 会话过期或重开游戏时换新会话，不再问密码。 */
export type ResumeRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** 上一次拿到的续期凭据 */
  resume: string;
};
/** 密码登录和续期的结果。每次续期都换新凭据，旧凭据再被使用时整次登录作废。 */
export type SignInGrant = {
  /** 会话 */
  session: Session;
  /** 登录用的账号，客户端记下来免得再输 */
  username: string;
  /** 续期凭据，不透明，只存本机 */
  resume: string;
  /** 续期凭据到期时刻，从输入密码那次算起十四天 */
  resumeUntil: number;
};
/** 当前账号的身份投影。 */
export type Identity = {
  /** 球员编号 */
  playerId: string;
  /** 显示名 */
  displayName: string;
  /** 身份 */
  role: Role;
  /** 可见入口；空数组表示没有额外入口 */
  capabilities: Capability[];
};
/** 登录结果。sessionId 只交给传输层，日志里不能出现。 */
export type Session = {
  /** 会话令牌，不透明 */
  sessionId: string;
  /** 缓存分区键，按账号与游戏区分；切号后不同 */
  accountScope: string;
  /** 本客户端第几次登录，切号递增；迟到的旧响应按它丢弃 */
  generation: number;
  /** 会话过期时刻 */
  expiresAt: number;
  /** 身份 */
  identity: Identity;
};
/** 一种钱包的余额。 */
export type WalletBalance = {
  /** 币种 */
  currency: Currency;
  /** 余额，允许半币 */
  balance: number;
};
/** 查询本人指定币种的流水，偏移从零开始 */
export type WalletRequest = {
  /** 币种 */
  currency: Currency;
  /** 已读条数 */
  offset: number;
};
/** 本人流水的展示字段，不带来源账号、备注或订单编号 */
export type WalletEntry = {
  /** 入账时刻 */
  at: number;
  /** 账目类别 */
  kind: string;
  /** 收入为正，支出为负 */
  delta: number;
  /** 无序号的历史账目 */
  legacy: boolean;
};
/** 单一币种全量汇总与一页明细 */
export type WalletPage = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 币种 */
  currency: Currency;
  /** 余额 */
  balance: number;
  /** 累计收入 */
  income: number;
  /** 累计支出的绝对值 */
  expense: number;
  /** 同币种流水条数 */
  total: number;
  /** 本页起点 */
  offset: number;
  /** 新账按序号倒序，旧账按时间倒序 */
  entries: WalletEntry[];
};
/** 使用灵玉购买的灵宠消耗品 */
export type ShopItem = {
  /** 商品类型 */
  id: string;
  /** 显示名 */
  label: string;
  /** 单价 */
  price: number;
  /** 已持有，含奖励 */
  held: number;
  /** 购买入库上限 */
  limit?: number;
  /** 增益生效至 */
  until?: number;
  /** 每次增加的时长 */
  duration?: number;
};
/** 由服务端抽取的灵蛋概率 */
export type EggChance = {
  /** 灵宠类型 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 概率 */
  chance: number;
};
/** 蛋池及当前上架状态 */
export type EggOffer = {
  /** 蛋池编号 */
  egg: string;
  /** 名称 */
  label: string;
  /** 灵玉价格 */
  price: number;
  /** 暂不可购买原因 */
  block?: string;
  /** 各灵宠概率 */
  odds: EggChance[];
};
/** 当前合成账号的灵宠商店，不含实物兑换 */
export type ShopProjection = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 可购买或持有的道具 */
  items: ShopItem[];
  /** 所有蛋池及上架状态 */
  eggs: EggOffer[];
};
/** 购买灵蛋，随机抽取只在服务端执行 */
export type PetEggBuyIntent = {
  /** 蛋池编号 */
  egg: string;
  /** 已确认单价 */
  expectedPrice: number;
};
/** 购买一枚丹药存入储物戒 */
export type PetPotionBuyIntent = {
  /** heal 或 revive */
  kind: string;
  /** 已确认单价 */
  expectedPrice: number;
};
/** 按持有编号给一只灵宠服药 */
export type PetPotionIntent = {
  /** 持有编号 */
  petId: string;
  /** heal 或 revive */
  kind: string;
  /** 只用库存，与单价二选一 */
  useHeld?: boolean;
  /** 立即购买并使用的价格 */
  expectedPrice?: number;
};
/** 购买或服用一枚时效丹药 */
export type PetBuffIntent = {
  /** raid 或 regen */
  kind: string;
  /** 只用库存 */
  useHeld?: boolean;
  /** 已确认单价 */
  expectedPrice?: number;
  /** 购买后仅入库 */
  store?: boolean;
};
/** 储物戒里的消耗品数量。 */
export type Inventory = {
  /** 化形丹 */
  pills: number;
  /** 破境丹 */
  breaks: number;
  /** 催灵火 */
  quickens: number;
  /** 买来存着的灵果 */
  fruits: number;
  /** 蟠桃 */
  peaches: number;
  /** 悟道丹 */
  wisdom: number;
  /** 回春丹 */
  healPotions: number;
  /** 还魂丹 */
  revivePotions: number;
};
/** 气血，按服务端此刻计算。 */
export type Health = {
  /** 当前气血 */
  hp: number;
  /** 上限 */
  max: number;
};
/** 一招的等级。 */
export type SkillLevel = {
  /** 技能编号（pet-battle-rules SkillId） */
  skill: string;
  /** 等级 */
  level: number;
};
/** 一只灵宠或灵蛋。kind 是开放字符串：客户端不认识的种类用通用外观，但不改写编号。 */
export type PetView = {
  /** 持有编号 */
  id: string;
  /** 种类编号（pet-catalog PetKind） */
  kind: string;
  /** 名字 */
  name: string;
  /** 阶段 */
  stage: PetStage;
  /** 稀有度；名录里没有的旧种类不发 */
  rarity?: PetRarity;
  /** 所在格子 */
  place: PetPlace;
  /** 亲密等级 */
  level: number;
  /** 亲密；仓库摘要不发 */
  affinity?: number;
  /** 孵化进度，单位为局 */
  hatch: number;
  /** 在孵化巢里 */
  inNest: boolean;
  /** 正在携带 */
  carried: boolean;
  /** 被羁押在外 */
  away: boolean;
  /** 主人已隐藏 */
  hidden: boolean;
  /** 现在可以孵出 */
  canHatch: boolean;
  /** 现在可以成年 */
  canGrow: boolean;
  /** 现在可以化形 */
  canAscend: boolean;
  /** 破壳以后才有 */
  health?: Health;
  /** 背包里破壳灵宠的技能等级；不发表示未加载 */
  skills?: SkillLevel[];
  /** 携带技能，按顺序 */
  loadout?: string[];
};
/** 格子上限（pet-catalog petBagLimit / petStorageLimit）。 */
export type Limits = {
  /** 背包 */
  bag: number;
  /** 仓库 */
  storage: number;
};
/** 首次选择自己的御灵师。玩家由会话确定，同一选择可原样重发。 */
export type ChooseKeeperRequest = {
  /** 契约主版本 */
  apiVersion: number;
  /** 确认后不可更换 */
  keeperId: KeeperId;
};
/** 本人的玩家投影。只含白名单字段，不含整份 State、种子、管理员设置或他人数据。 */
export type PlayerProjection = {
  /** 契约主版本 */
  apiVersion: number;
  /** 本人档案版本，写入成功才递增；命令的 expectedRevision 对它比较 */
  revision: number;
  /** 与 Session 相同的分区键 */
  accountScope: string;
  /** 投影计算时刻 */
  serverTime: number;
  /** 身份 */
  identity: Identity;
  /** 已经确认的御灵师，未选择时省略 */
  keeperId?: KeeperId;
  /** 两种钱包，按 coin、pet 顺序 */
  wallets: WalletBalance[];
  /** 消耗品 */
  inventory: Inventory;
  /** 背包；空数组表示背包确实为空 */
  bag: PetView[];
  /** 仓库，含灵蛋 */
  storage: PetView[];
  /** 待安置 */
  waiting: PetView[];
  /** 孵化巢里的蛋；空巢不发 */
  nestPetId?: string;
  /** 正在携带的灵宠 */
  carriedPetId?: string;
  /** 防守阵容，按先后（pets.guards） */
  lineup: string[];
  /** 格子上限 */
  limits: Limits;
};
/** 读取本人投影。 */
export type ReadRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** 本地已有的版本；相同则返回 unchanged */
  knownRevision?: number;
};
/** 读取结果。 */
export type ReadResult = {
  /** snapshot 或 unchanged */
  status: ReadStatus;
  /** 服务端当前版本 */
  revision: number;
  /** status 为 snapshot 时附带 */
  projection?: PlayerProjection;
};
/** 一次写入意图。服务端决定执行者、时间、价格、随机数和结果。 */
export type CommandRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** 幂等键。重试、断线后重发都保持同一个 */
  requestId: string;
  /** 发起时看到的投影版本 */
  expectedRevision: number;
  /** 命令 */
  intent: CommandIntent;
};
/** 拒绝原因。 */
export type CommandError = {
  /** 错误码 */
  code: ErrorCode;
  /** 对应的传输层状态 */
  httpStatus: number;
  /** 给玩家看的中文说明 */
  message: string;
  /** 能否自动重试（同一 requestId） */
  retryable: boolean;
  /** rate_limited 时的退避 */
  retryAfterMs?: number;
  /** conflict 时服务端的当前版本 */
  currentRevision?: number;
};
/** 命令收据。applied 与之后同一 requestId 的 replayed 版本号、投影一致。 */
export type CommandReceipt = {
  /** 契约主版本 */
  apiVersion: number;
  /** 对应的请求 */
  requestId: string;
  /** 状态 */
  status: ReceiptStatus;
  /** 执行后（或拒绝时当前）的本人版本 */
  revision: number;
  /** rejected 时附带 */
  error?: CommandError;
  /** applied / replayed 时附带执行后的投影 */
  projection?: PlayerProjection;
  /** 需要播放的表现事件；没有则不发 */
  events?: PresentationEvent[];
  /** 召唤结果，按抽出的顺序；只有 petSummon 会发 */
  draws?: SummonDraw[];
};
/** 按 requestId 查询。限当前身份。 */
export type CommandLookup = {
  /** 请求号 */
  requestId: string;
  /** 状态 */
  state: LookupState;
  /** done 时附带 */
  receipt?: CommandReceipt;
};
/** 给灵宠起名。 */
export type PetRenameIntent = {
  /** 灵宠 */
  petId: string;
  /** 新名字，最多 8 个字，服务端校验 */
  name: string;
};
/** 携带一只破壳灵宠。 */
export type PetCarryIntent = {
  /** 灵宠 */
  petId: string;
};
/** 照顾灵宠，客户端攒几次一起报，服务端按当天上限截断。 */
export type PetCareIntent = {
  /** 灵宠 */
  petId: string;
  /** 点一下 */
  tap?: number;
  /** 抚摸 */
  stroke?: number;
  /** 喂灵果 */
  fruit?: number;
  /** 接羽毛球 */
  catch?: number;
  /** 照料所属的服务端日期，跨日时重新确认 */
  expectedDay?: string;
  /** 只用免费灵果，额度不足时拒绝整条命令 */
  freeFruitOnly?: boolean;
};
/** 把蛋放进孵化巢。 */
export type PetNestIntent = {
  /** 灵蛋 */
  petId: string;
};
/** 孵出巢里的蛋。 */
export type PetHatchIntent = {
  /** 灵蛋 */
  petId: string;
};
/** 背包与仓库一进一出。 */
export type PetStorageSwapIntent = {
  /** 存入仓库的背包灵宠 */
  storeId: string;
  /** 换回背包的仓库灵宠 */
  takeId: string;
};
/** 设置携带技能。 */
export type PetLoadoutIntent = {
  /** 灵宠 */
  petId: string;
  /** 技能编号，按顺序 */
  moves: string[];
};
/** 设置防守阵容，最多 3 只；空数组表示取消。 */
export type PetLineupIntent = {
  /** 按守家先后 */
  petIds: string[];
};
/** 用灵玉买灵果存着。 */
export type PetFruitBuyIntent = {
  /** 数量 */
  quantity: number;
  /** 玩家确认时看到的单价；价格变了返回 conflict */
  expectedPrice: number;
};
/** 宗主赠予灵蛋。副宗主、长老和道友一律 forbidden。 */
export type PetGiftIntent = {
  /** 收礼的球员 */
  playerId: string;
  /** 灵宠种类 */
  kind: string;
};
/** 一场已结算斗法的播放事件。 */
export type BattlePresentation = {
  /** B01 事件体 */
  battle: BattleEvents;
  /** B01 摘要 */
  expected: BattleExpectation;
  /** 初始双方及换宠的出场序号，不含私有档案 */
  casts?: BattleCast[];
  /** 气血为两队的剩余总量，不能解释为出场单宠的气血 */
  teamHealth?: boolean;
  /** 玩法：bot 人机，duel 约战。缺省为出征 */
  mode?: string;
  /** 人机或约战的对手名 */
  rival?: string;
  /** 本人这场得失的灵玉，输了为负 */
  prize?: number;
};
/** 按步骤切换出场灵宠 */
export type BattleCast = {
  /** 出场步骤 */
  seq: number;
  /** 攻方 0 守方 1 */
  side: number;
  /** kind */
  kind: string;
  /** stage */
  stage: string;
};
/** 只读历史回放及被拒编号 */
export type BattleArchive = {
  /** accountScope */
  accountScope: string;
  /** records */
  records: PresentationEvent[];
  /** rejected */
  rejected: string[];
};
/** BattleTarget */
export type BattleTarget = {
  /** playerId */
  playerId: string;
  /** name */
  name: string;
  /** kind */
  kind: string;
  /** stage */
  stage: string;
  /** hp */
  hp: number;
  /** max */
  max: number;
  /** team */
  team: number;
  /** 重伤 */
  wounded?: boolean;
  /** 重伤后休养 */
  recovering?: boolean;
  /** 守家休养 */
  guardRecovering?: boolean;
  /** 已在应战 */
  fighting?: boolean;
};
/** BattlePet */
export type BattlePet = {
  /** id */
  id: string;
  /** hp */
  hp: number;
  /** max */
  max: number;
  /** 下次可出征的时间 */
  resting?: number;
  /** 气血满足主动出征门槛 */
  hpReady?: boolean;
  /** 重伤 */
  wounded?: boolean;
  /** 重伤后休养 */
  recovering?: boolean;
  /** 守家休养 */
  guardRecovering?: boolean;
};
/** TurnOption */
export type TurnOption = {
  /** 技能、换宠、自动或认输 */
  choice: string;
  /** label */
  label: string;
  /** skill */
  skill?: string;
  /** to */
  to?: number;
  /** 给玩家看的短提示，例如克制 */
  note?: string;
};
/** 服务端当前出招选项 */
export type BattleTurn = {
  /** battleId */
  battleId: string;
  /** 防止重复出招的轮次 */
  turn: number;
  /** choices */
  choices: TurnOption[];
  /** allyHp */
  allyHp: number;
  /** rivalHp */
  rivalHp: number;
};
/** 斗法状态与可用对手 */
export type BattleBoard = {
  /** accountScope */
  accountScope: string;
  /** revision */
  revision: number;
  /** serverTime */
  serverTime: number;
  /** left */
  left: number;
  /** cap */
  cap: number;
  /** next */
  next?: number;
  /** block */
  block?: string;
  /** opponents */
  opponents: BattleTarget[];
  /** pets */
  pets: BattlePet[];
  /** manual */
  manual?: BattleTurn;
  /** 人机挑战 */
  bots?: BotPanel;
};
/** 单挑或团体出征 */
export type PetBattleIntent = {
  /** petId */
  petId: string;
  /** targetId */
  targetId: string;
  /** team */
  team?: string[];
  /** manual */
  manual?: boolean;
};
/** 手动斗法的一次选择 */
export type PetTurnIntent = {
  /** battleId */
  battleId: string;
  /** 防止重复出招的轮次 */
  turn: number;
  /** 技能、换宠、自动或认输 */
  choice: string;
  /** skill */
  skill?: string;
  /** to */
  to?: number;
};
/** 图鉴物种及返魂收益 */
export type CatalogSpecies = {
  /** kind */
  kind: string;
  /** label */
  label: string;
  /** element */
  element: string;
  /** rarity */
  rarity: PetRarity;
  /** 返魂灵玉 */
  refund: number;
};
/** 可用招式与可学秘术 */
export type CultivationMove = {
  /** id */
  id: string;
  /** name */
  name: string;
  /** level */
  level: number;
  /** art */
  art: boolean;
  /** known */
  known: boolean;
};
/** 本只灵宠的当日免费余量和可用于恢复气血的灵果数量 */
export type DailyCare = {
  /** 轻触剩余 */
  tapLeft: number;
  /** 抚摸剩余 */
  strokeLeft: number;
  /** 免费灵果剩余 */
  fruitLeft: number;
  /** 普通培养满级后仍有恢复效果的数量 */
  fruitForHealing: number;
};
/** 个人可用培养选项 */
export type CultivationPet = {
  /** id */
  id: string;
  /** foods */
  foods: string[];
  /** moves */
  moves: CultivationMove[];
  /** 卖蛋收益 */
  sellPrice?: number;
  /** 不可返魂原因 */
  releaseBlock?: string;
  /** 下一级所需亲密值 */
  nextAffinity?: number;
  /** 可照料时提供，仓库和在外灵宠不提供 */
  care?: DailyCare;
  /** 性格编号，破壳后才有，对应 natures */
  nature?: string;
  /** 扶持来的绑定灵宠或灵蛋，不能出售、喂掉或当破境材料 */
  bound?: boolean;
};
/** 当前账号的图鉴与培养选项 */
export type CatalogProjection = {
  /** revision */
  revision: number;
  /** accountScope */
  accountScope: string;
  /** species */
  species: CatalogSpecies[];
  /** options */
  options: CultivationPet[];
  /** canClaim */
  canClaim: boolean;
  /** releaseLeft */
  releaseLeft: number;
  /** fruitPrice */
  fruitPrice: number;
  /** peachPrice */
  peachPrice: number;
  /** pillPrice */
  pillPrice: number;
  /** wisdomPrice */
  wisdomPrice: number;
  /** breakPrice */
  breakPrice: number;
  /** quickenPrice */
  quickenPrice: number;
  /** 马德里当地的照料日 */
  careDay?: string;
  /** 普通培养等级上限 */
  trainingCap?: number;
  /** 改名的 Unicode 码点上限 */
  nameLimit?: number;
  /** 全部性格 */
  natures?: NatureInfo[];
  /** 洗心丹的价格 */
  naturePrice?: number;
  /** 新人扶持 */
  support?: SupportPlan;
};
/** PetClaimIntent */
export type PetClaimIntent = {
};
/** PetNestOutIntent */
export type PetNestOutIntent = {
  /** 灵宠编号 */
  petId: string;
};
/** PetWarmIntent */
export type PetWarmIntent = {
  /** 灵宠编号 */
  petId: string;
};
/** PetQuickenIntent */
export type PetQuickenIntent = {
  /** 灵宠编号 */
  petId: string;
  /** 使用库存 */
  useHeld?: boolean;
  /** 玩家确认的单价 */
  expectedPrice?: number;
};
/** PetGrowIntent */
export type PetGrowIntent = {
  /** 灵宠编号 */
  petId: string;
};
/** PetAscendIntent */
export type PetAscendIntent = {
  /** 灵宠编号 */
  petId: string;
};
/** PetFeedIntent */
export type PetFeedIntent = {
  /** 灵宠编号 */
  petId: string;
  /** 消耗的材料编号 */
  foodId: string;
};
/** PetPeachFeedIntent */
export type PetPeachFeedIntent = {
  /** 灵宠编号 */
  petId: string;
  /** 数量 */
  quantity: number;
};
/** PetPeachBuyIntent */
export type PetPeachBuyIntent = {
  /** 数量 */
  quantity: number;
  /** 玩家确认的单价 */
  expectedPrice: number;
};
/** PetPillBuyIntent */
export type PetPillBuyIntent = {
  /** 玩家确认的单价 */
  expectedPrice: number;
};
/** PetBreakIntent */
export type PetBreakIntent = {
  /** 灵宠编号 */
  petId: string;
  /** 使用库存 */
  useHeld?: boolean;
  /** 同种灵蛋 */
  eggId?: string;
  /** 玩家确认的单价 */
  expectedPrice?: number;
};
/** PetHideIntent */
export type PetHideIntent = {
  /** 灵宠编号 */
  petId: string;
  /** hidden */
  hidden: boolean;
};
/** PetSkillUpIntent */
export type PetSkillUpIntent = {
  /** 灵宠编号 */
  petId: string;
  /** skill */
  skill: string;
};
/** PetArtLearnIntent */
export type PetArtLearnIntent = {
  /** 灵宠编号 */
  petId: string;
  /** art */
  art: string;
};
/** PetArtEquipIntent */
export type PetArtEquipIntent = {
  /** 灵宠编号 */
  petId: string;
  /** art */
  art: string;
};
/** PetWisdomBuyIntent */
export type PetWisdomBuyIntent = {
  /** 数量 */
  quantity: number;
  /** 玩家确认的单价 */
  expectedPrice: number;
};
/** PetEggSellIntent */
export type PetEggSellIntent = {
  /** 灵宠编号 */
  petId: string;
};
/** PetSoulReleaseIntent */
export type PetSoulReleaseIntent = {
  /** 灵宠编号 */
  petId: string;
  /** 确认永久返魂 */
  confirm: boolean;
};
/** 一帧世界同步。 */
export type WorldPresentation = {
  /** W01 帧 */
  frame: WorldFrame;
};
/** 派这只灵宠去时傀儡的样子 */
export type BotStat = {
  /** 本人的灵宠 */
  petId: string;
  /** 和出征的灵宠同阶 */
  stage: PetStage;
  /** 傀儡等级 */
  level: number;
  /** 傀儡气血，开打时是满的 */
  hp: number;
};
/** 一档傀儡 */
export type BotFoe = {
  /** 难度 easy、normal、hard */
  tier: string;
  /** 难度名 */
  label: string;
  /** 傀儡名 */
  name: string;
  /** 种类 */
  kind: string;
  /** 赢了得的灵玉 */
  win: number;
  /** 输了扣的灵玉，不够就扣到 0 */
  fine: number;
  /** 按本人每只能上场的灵宠给出 */
  stats: BotStat[];
};
/** 本人的三档傀儡 */
export type BotPanel = {
  /** 这之后才能再换一批 */
  refreshAt?: number;
  /** 三档，由易到难 */
  foes: BotFoe[];
};
/** 约战里的一只灵宠 */
export type DuelPet = {
  /** 名字 */
  name: string;
  /** 种类 */
  kind: string;
  /** 阶段 */
  stage: PetStage;
  /** 等级 */
  level: number;
  /** 现在的气血 */
  hp: number;
  /** 气血上限 */
  max: number;
  /** 只有本人选阵时给出 */
  id?: string;
};
/** 一段命中 */
export type DuelHit = {
  /** 伤害 */
  damage: number;
  /** 会心 */
  crit?: boolean;
  /** 落空 */
  miss?: boolean;
  /** dodge 闪避，accuracy 失手 */
  missReason?: string;
  /** 克制 */
  strong?: boolean;
  /** 被克 */
  weak?: boolean;
  /** 免疫 */
  immune?: boolean;
};
/** 约战里发生的一步，0 总是本人、1 是对手 */
export type DuelBeat = {
  /** 从 0 起的步数 */
  n: number;
  /** 谁的一步 */
  by: number;
  /** skill、passive、switch、replace、skip、burn、forfeit */
  kind: string;
  /** 招式或效果名 */
  name: string;
  /** 招式标识，只用来挑演出；换宠、落空和认输没有 */
  move?: string;
  /** 石碑灵宠换上的五行碑页 */
  plate?: string;
  /** 逐段命中 */
  hits?: DuelHit[];
  /** 回复 */
  heal?: number;
  /** 持续伤害 */
  burn?: number;
  /** 补充说明 */
  note?: string;
  /** 有一方倒下 */
  down?: boolean;
  /** 重生 */
  rise?: boolean;
  /** 没能出招 */
  stunned?: boolean;
  /** 没能出招是因为被骗过或被封住，不是眩晕 */
  foiled?: boolean;
  /** 被魅惑 */
  charmed?: boolean;
  /** 这一步后双方在场的序号 */
  active: number[];
  /** 这一步后双方在场灵宠的气血 */
  hp: number[];
};
/** 一场约战。只给本人该看到的部分，不含随机数和对手的备选名单 */
export type DuelRoom = {
  /** 约战编号 */
  duelId: string;
  /** waiting 等人、picking 选阵、fighting 交手、over 结束 */
  phase: string;
  /** 各派几只 */
  size: number;
  /** 对手名 */
  rival: string;
  /** 对手是系统陪练，只在合成环境出现 */
  spar?: boolean;
  /** 这一步的截止时刻 */
  deadline?: number;
  /** 对手离开后，到这时还不回来就判负 */
  rivalGone?: number;
  /** 本人已经选好 */
  picked: boolean;
  /** 对手已经选好 */
  rivalPicked: boolean;
  /** 选阵时能出战的灵宠 */
  roster: DuelPet[];
  /** 本人的阵容 */
  mine: DuelPet[];
  /** 对手的阵容，开打后才有 */
  theirs: DuelPet[];
  /** 双方在场的序号 */
  active: number[];
  /** 场地名 */
  field?: string;
  /** 场地效果 */
  fieldNote?: string;
  /** 轮到本人 */
  myTurn: boolean;
  /** 防止重复出招的序号 */
  turn: number;
  /** 轮到本人时能做的选择 */
  choices: TurnOption[];
  /** 最近的步骤 */
  beats: DuelBeat[];
  /** 结束后本人是否获胜 */
  won?: boolean;
  /** knockout、limit、forfeit、left */
  reason?: string;
  /** 本人得到的灵玉 */
  coins?: number;
  /** 没打成的原因 */
  note?: string;
};
/** 匹配大厅里某一种只数在等的人数 */
export type DuelQueue = {
  /** 各派几只 */
  size: number;
  /** 人数 */
  count: number;
};
/** 本人正在匹配 */
export type DuelSearch = {
  /** 各派几只 */
  size: number;
  /** 开始时刻 */
  since: number;
  /** 最晚等到这时 */
  until: number;
};
/** 约战大厅和本人的房间 */
export type DuelBoard = {
  /** accountScope */
  accountScope: string;
  /** 本人资料版本 */
  revision: number;
  /** 服务端时刻 */
  serverTime: number;
  /** 剩余出征次数 */
  left: number;
  /** 出征次数上限 */
  cap: number;
  /** 现在不能约战的原因 */
  block?: string;
  /** 能出战的灵宠数 */
  ready: number;
  /** 各只数在等的人数 */
  waiting: DuelQueue[];
  /** 正在匹配 */
  search?: DuelSearch;
  /** 上一次匹配等满了也没配上 */
  expired?: boolean;
  /** 本人的约战 */
  room?: DuelRoom;
};
/** 挑战自己的一档傀儡 */
export type PetBotBattleIntent = {
  /** easy、normal、hard */
  tier: string;
  /** 出征的灵宠 */
  petId: string;
};
/** 三档傀儡换一批 */
export type PetBotRefreshIntent = {
};
/** 开始匹配约战 */
export type PetDuelMatchIntent = {
  /** 各派几只，1 到 3 */
  size: number;
};
/** 不再匹配，或离开已经结束的约战 */
export type PetDuelLeaveIntent = {
};
/** 约战选阵，排在最前的先上场 */
export type PetDuelPickIntent = {
  /** 约战编号 */
  duelId: string;
  /** 按出场顺序 */
  pets: string[];
};
/** 约战的一手 */
export type PetDuelMoveIntent = {
  /** 约战编号 */
  duelId: string;
  /** 房间给出的序号 */
  turn: number;
  /** skill、switch 或 forfeit */
  choice: string;
  /** 招式 */
  skill?: string;
  /** 换上的序号 */
  to?: number;
};
/** 卡池里的一只灵宠 */
export type SummonPet = {
  /** 灵宠类型 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 属性 */
  element: string;
};
/** 一档稀有度。先抽档，再在档内均分 */
export type SummonRate = {
  /** 稀有度 */
  rarity: PetRarity;
  /** 这一档的基础概率，不含保底 */
  chance: number;
  /** 这一档的全部灵宠 */
  pets: SummonPet[];
};
/** 灵蛋召唤：全部灵宠同在一个卡池 */
export type SummonPool = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 召唤一次的灵玉 */
  price: number;
  /** 连抽一次抽几只，价格按次数相乘；连抽至少出一只 SR 以上 */
  batch: number;
  /** 仓库还能放几颗蛋 */
  room: number;
  /** 连续这么多次里必出一只 SSR 以上 */
  pity: number;
  /** 最多再抽几次必出 SSR 以上 */
  left: number;
  /** 由低到高四档 */
  rates: SummonRate[];
};
/** 召唤出的一颗灵蛋 */
export type SummonDraw = {
  /** 入仓后的编号 */
  petId: string;
  /** 灵宠类型 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 属性 */
  element: string;
  /** 稀有度 */
  rarity: PetRarity;
  /** 此前手里没有这一种 */
  fresh: boolean;
};
/** 演武里带的一招 */
export type PracticeMove = {
  /** 招式 */
  id: string;
  /** 技能等级，1 到 5 */
  level: number;
};
/** 演武的一只灵宠和配招，只在演武里生效 */
export type PracticeSetup = {
  /** 种类 */
  kind: string;
  /** 用山海试用的新招 */
  trial?: boolean;
  /** 形态，不含蛋 */
  stage: PetStage;
  /** 等级 */
  level: number;
  /** 性格 */
  nature: string;
  /** 复制自本人哪一只。烛龙据此沿用改系前学会的秘术 */
  petId?: string;
  /** 携带的招式，普攻在最前 */
  moves: PracticeMove[];
};
/** 可以复制进演武的本人灵宠 */
export type PracticeOwn = {
  /** 编号 */
  petId: string;
  /** 名字 */
  name: string;
  /** 当前配招 */
  setup: PracticeSetup;
};
/** 球友守家的灵宠，只给种类、形态和等级 */
export type PracticeRival = {
  /** 球友名 */
  name: string;
  /** 种类 */
  kind: string;
  /** 形态 */
  stage: PetStage;
  /** 等级 */
  level: number;
};
/** 演武能试用的一种灵宠 */
export type PracticeKind = {
  /** 种类 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 五行 */
  element: string;
  /** 稀有度 */
  rarity: PetRarity;
  /** 山海试用 */
  trial?: boolean;
};
/** 场地或性格的一项 */
export type PracticeChoice = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 效果 */
  note: string;
};
/** 演武场的配置资料和默认阵容 */
export type PracticeHall = {
  /** 本人分区 */
  accountScope: string;
  /** 本人资料版本 */
  revision: number;
  /** 服务端时刻 */
  serverTime: number;
  /** 剩余练习次数 */
  left: number;
  /** 次数上限 */
  cap: number;
  /** 恢复下一次的时刻 */
  next?: number;
  /** 每隔几分钟恢复一次 */
  minutes: number;
  /** 最多带几招 */
  carry: number;
  /** 幼崽、成年、化形各能带几本秘术 */
  artSlots: number[];
  /** 等级上限 */
  levelCap: number;
  /** 技能等级上限 */
  moveLevelCap: number;
  /** 只能带一本的秘术说明 */
  guardNote: string;
  /** 本人的灵宠 */
  own: PracticeOwn[];
  /** 可以模拟的守家灵宠 */
  rivals: PracticeRival[];
  /** 图鉴和山海试用 */
  kinds: PracticeKind[];
  /** 性格 */
  natures: PracticeChoice[];
  /** 场地 */
  fields: PracticeChoice[];
  /** 我方默认三只 */
  mine: PracticeSetup[];
  /** 对手默认三只 */
  theirs: PracticeSetup[];
};
/** 一只灵宠能带的一招 */
export type PracticeOption = {
  /** 招式 */
  id: string;
  /** 招式名 */
  name: string;
  /** 冷却 */
  cd: number;
  /** 占秘术格 */
  art: boolean;
  /** 这类秘术只能带一本 */
  guard?: boolean;
  /** 秘术、九卷或三势 */
  tag?: string;
  /** 各技能等级的效果。只有一条表示固定，不分等级 */
  effects: string[];
};
/** 选中一只灵宠后的详细资料 */
export type PracticeSheet = {
  /** 本人分区 */
  accountScope: string;
  /** 种类 */
  kind: string;
  /** 形态 */
  stage: PetStage;
  /** 山海试用 */
  trial?: boolean;
  /** 特性说明 */
  trait?: string;
  /** 一级起各等级的气血 */
  hp: number[];
  /** 和性格列表一一对应的速度 */
  speeds: string[];
  /** 重置配招时带的本命招 */
  basic: string[];
  /** 能带的招式 */
  options: PracticeOption[];
};
/** 练习次数和正在打的一局 */
export type PracticeState = {
  /** 本人分区 */
  accountScope: string;
  /** 本人资料版本 */
  revision: number;
  /** 服务端时刻 */
  serverTime: number;
  /** 剩余练习次数 */
  left: number;
  /** 次数上限 */
  cap: number;
  /** 恢复下一次的时刻 */
  next?: number;
  /** 正在打或刚打完的一局。没有时限，coins 总是 0 */
  room?: DuelRoom;
};
/** 演武开局，用掉一次练习次数 */
export type PetPracticeStartIntent = {
  /** 各派几只，1 到 3 */
  size: number;
  /** 我方，按上场顺序 */
  mine: PracticeSetup[];
  /** 对手 */
  theirs: PracticeSetup[];
  /** 场地编号，random 为随机 */
  field: string;
};
/** 演武的一手 */
export type PetPracticeMoveIntent = {
  /** 这一局的编号 */
  practiceId: string;
  /** 房间给出的序号 */
  turn: number;
  /** skill、switch、auto 自动一手、finish 直接打完 */
  choice: string;
  /** 招式 */
  skill?: string;
  /** 换上的序号 */
  to?: number;
};
/** 离开演武，不计胜负 */
export type PetPracticeLeaveIntent = {
};
/** 灵蛋召唤，抽取只在服务端执行 */
export type PetSummonIntent = {
  /** 1 或 SummonPool.batch */
  count: number;
  /** 已确认的总价 */
  expectedPrice: number;
};
/** 别人来挑战本人灵宠的一场战报 */
export type NewsItem = {
  /** 战报编号，可在 BattleArchive 里找到回放 */
  id: string;
  /** 发生的时刻 */
  at: number;
  /** 守住了 */
  won: boolean;
  /** 一句话说明 */
  text: string;
  /** 上次看过之后才发生的 */
  fresh: boolean;
};
/** 一条公告。看没看过由客户端按编号记在本机 */
export type Notice = {
  /** 同一场活动的同一阶段编号不变 */
  id: string;
  /** 标题 */
  title: string;
  /** 正文 */
  text: string;
  /** 可以直接去的页面，取值 battle、duel、summon、care、shop、bag、packets。不认识的当作没有 */
  page?: string;
  /** 截止时刻 */
  until?: number;
};
/** 来讯：战报、公告和入口上的提醒 */
export type NewsBoard = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 未读战报数 */
  unseen: number;
  /** 最近的战报，新的在前，含看过的 */
  news: NewsItem[];
  /** 现在有效的公告，新的在前 */
  notices: Notice[];
  /** 还没做完的斗法，取值 manual、duel */
  resume?: string;
  /** 可以领取第一颗灵蛋 */
  canClaim: boolean;
  /** 主动打过斗法或人机 */
  fought: boolean;
  /** 现在能抢的红包个数，没有就不发 */
  packets?: number;
  /** 现在能领的扶持灵蛋，没有就不发 */
  supportEggs?: number;
};
/** 玩法手册的一章 */
export type GuideChapter = {
  /** 一个字的印章 */
  seal: string;
  /** 标题 */
  title: string;
  /** 一句话要点 */
  lead: string;
  /** 逐条说明 */
  lines: string[];
};
/** 玩法手册，和账号无关 */
export type GuideBook = {
  /** 按上手顺序 */
  chapters: GuideChapter[];
};
/** 战报都看过了 */
export type PetBattleSeenIntent = {
};
/** 抢到红包的一位道友 */
export type PacketGrab = {
  /** 道友名 */
  name: string;
  /** 抢到的灵玉 */
  jade: number;
  /** 抢到的时刻 */
  at: number;
};
/** 一个宗主红包。没拆开的份额不下发 */
export type Packet = {
  /** 红包编号 */
  id: string;
  /** 名称 */
  title: string;
  /** 发红包的人 */
  from: string;
  /** 附言 */
  message?: string;
  /** 灵玉总数 */
  total: number;
  /** 总份数 */
  count: number;
  /** 还剩几份 */
  left: number;
  /** 发出的时刻 */
  at: number;
  /** 到这时还没抢的作废 */
  until: number;
  /** 本人现在能抢 */
  canGrab: boolean;
  /** 本人抢到的灵玉 */
  mine?: number;
  /** 谁抢到了多少，先抢的在前 */
  grabs: PacketGrab[];
};
/** 最近三天的红包 */
export type PacketBoard = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 新的在前 */
  packets: Packet[];
};
/** 一位可以去看灵宠的道友。藏起来的灵宠不算在内 */
export type Neighbor = {
  /** 道友编号 */
  playerId: string;
  /** 道友名 */
  name: string;
  /** 背包里看得到几只 */
  count: number;
  /** 看得到的里面最高几级，没有为 0 */
  best: number;
  /** 做头像的灵宠种类，先取随身的 */
  kind?: string;
  /** 做头像的灵宠形态 */
  stage?: PetStage;
};
/** 宗门里的其他道友 */
export type NeighborList = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 等级高的在前 */
  neighbors: Neighbor[];
};
/** 看哪位道友 */
export type NeighborRequest = {
  /** 道友编号 */
  playerId: string;
};
/** 道友背包里的一只灵宠。不带持有编号、招式和培养进度 */
export type NeighborPet = {
  /** 种类 */
  kind: string;
  /** 名字 */
  name: string;
  /** 形态 */
  stage: PetStage;
  /** 品级 */
  rarity?: string;
  /** 亲密等级 */
  level: number;
  /** 气血 */
  hp: number;
  /** 气血上限 */
  max: number;
  /** 胜场 */
  wins: number;
  /** 负场 */
  losses: number;
  /** 正随身携带 */
  carried: boolean;
  /** 重伤 */
  wounded: boolean;
  /** 羁押在外 */
  away: boolean;
  /** 性格名 */
  nature?: string;
};
/** 一位道友背包里看得到的灵宠。仓库和灵蛋不下发。读一次会给宗主留一条光顾记录，每天一条 */
export type NeighborBag = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 道友编号 */
  playerId: string;
  /** 道友名 */
  name: string;
  /** 随身的在前，再按等级 */
  pets: NeighborPet[];
};
/** 一只破壳的灵宠 */
export type OwnerPet = {
  /** 持有编号 */
  petId: string;
  /** 名字 */
  name: string;
  /** 种类 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 形态 */
  stage: PetStage;
  /** 亲密等级 */
  level: number;
};
/** 一颗没破壳的灵蛋 */
export type OwnerEgg = {
  /** 持有编号 */
  petId: string;
  /** 种类 */
  kind: string;
  /** 图鉴名 */
  label: string;
  /** 来历，如召唤、宗主赠予 */
  from: string;
  /** 收回时退还的灵玉 */
  refund: number;
};
/** 一位正式道友。只发给宗主 */
export type OwnerMember = {
  /** 道友编号 */
  playerId: string;
  /** 名字 */
  name: string;
  /** 身份 */
  role: Role;
  /** 灵玉余额 */
  jade: number;
  /** 破壳的灵宠 */
  pets: OwnerPet[];
  /** 没破壳的灵蛋 */
  eggs: OwnerEgg[];
  /** 没满血的只数，只算背包里的 */
  hurt: number;
  /** 重伤的只数 */
  wounded: number;
  /** 斗法资格已暂停 */
  banned: boolean;
  /** 有随时回血 */
  heal: boolean;
};
/** 可以赠送的一种 */
export type OwnerOption = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 稀有度，只有灵蛋有 */
  rarity?: PetRarity;
};
/** 宗主能改的一个数 */
export type OwnerNumber = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 单位 */
  unit: string;
  /** 现在的值 */
  value: number;
  /** 最小 */
  least: number;
  /** 最大 */
  most: number;
};
/** 改成的一个数 */
export type OwnerValue = {
  /** 编号 */
  id: string;
  /** 新的值 */
  value: number;
};
/** 每周同一马德里时间开放的一段 */
export type OwnerWindow = {
  /** 周一为 1，周日为 7 */
  days: number[];
  /** 开始，如 20:00 */
  start: string;
  /** 结束，不含，可以是 24:00 */
  end: string;
};
/** 一块斗法场地 */
export type OwnerField = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** plain、element、special 或 rare */
  tier: string;
  /** 效果 */
  note: string;
  /** 现在的出现权重 */
  weight: number;
  /** 默认权重 */
  usual: number;
};
/** 一条定时发放 */
export type OwnerPlan = {
  /** 计划编号 */
  id: string;
  /** gift 或 packet */
  kind: string;
  /** 名称 */
  title: string;
  /** 发什么、发给几位 */
  details: string;
  /** 什么时候发 */
  when: string;
  /** active、paused、cancelled 或 finished */
  status: string;
  /** 下一次 */
  next?: number;
  /** 已发几次 */
  sent: number;
  /** 最近一次的结果 */
  last?: string;
  /** 能暂停和恢复。取消总是可以 */
  canControl: boolean;
};
/** 一次抽奖 */
export type OwnerDraw = {
  /** 抽奖编号 */
  id: string;
  /** 时刻 */
  at: number;
  /** 名称 */
  title: string;
  /** 奖品 */
  prize: string;
  /** 抽中的人 */
  winner: string;
  /** 参加的人 */
  names: string[];
};
/** 一条宗门事务记录 */
export type OwnerLog = {
  /** 时刻 */
  at: number;
  /** 经手人 */
  who: string;
  /** 做了什么 */
  text: string;
};
/** 宗主工具的全部资料。只有宗主能读，副宗主读会得到 forbidden */
export type OwnerDesk = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 正式道友，含宗主本人 */
  members: OwnerMember[];
  /** 可以赠送的灵蛋 */
  kinds: OwnerOption[];
  /** 可以赏赐的道具 */
  goods: OwnerOption[];
  /** 亲密最高几级 */
  levelMost: number;
  /** 现在能抢红包的人数，也是最多能分的份数 */
  takers: number;
  /** 一个红包最多多少灵玉 */
  packetMax: number;
  /** 道具价格 */
  prices: OwnerNumber[];
  /** 出征、冷却和回血 */
  limits: OwnerNumber[];
  /** 斗法奖罚 */
  rewards: OwnerNumber[];
  /** 人机奖罚 */
  bots: OwnerNumber[];
  /** 赢了给灵玉的时段，空的表示不给 */
  windows: OwnerWindow[];
  /** 现在正在时段内 */
  windowOpen: boolean;
  /** 场地关着，每场都是平地 */
  fieldsOff: boolean;
  /** 全部场地 */
  fields: OwnerField[];
  /** 固定着的场地 */
  fixedField?: string;
  /** 固定到什么时候 */
  fixedUntil?: number;
  /** 定时发放，新的在前 */
  plans: OwnerPlan[];
  /** 最近的抽奖，新的在前 */
  draws: OwnerDraw[];
  /** 最近的宗门事务，新的在前 */
  log: OwnerLog[];
};
/** 一位道友的账号情况。不含密码和任何登录凭据 */
export type MemberAccount = {
  /** 道友编号 */
  playerId: string;
  /** 道友名 */
  name: string;
  /** 身份 */
  role: Role;
  /** 登录账号，没有表示还没开通密码登录 */
  username?: string;
  /** 假为已停用 */
  enabled: boolean;
  /** 宗主本人，不能在这里停用或重设密码 */
  self: boolean;
};
/** 宗主看的道友账号。只有宗主能读，副宗主和长老读会得到 forbidden */
export type MemberDesk = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 正式道友，含停用的 */
  members: MemberAccount[];
};
/** 宗主开通账号或重设密码。日志和收据里不能出现这份正文 */
export type MemberAccountRequest = {
  /** 客户端契约主版本 */
  apiVersion: number;
  /** UUID。同一份内容重发用同一个，改了内容要换新的 */
  requestId: string;
  /** 做哪件事 */
  action: MemberAccountAction;
  /** open 和 reset 时是哪位道友 */
  playerId?: string;
  /** create 时的道友名 */
  name?: string;
  /** create 和 open 时的登录账号 */
  username?: string;
  /** 新密码，12 到 128 位，只在这次请求里出现 */
  password: string;
};
/** 开通或重设办成了。不回传密码 */
export type MemberAccountResult = {
  /** 对应的请求 */
  requestId: string;
  /** 真表示这次请求早就办好了，没有再办一遍 */
  replayed: boolean;
  /** 哪位道友 */
  playerId: string;
  /** 办完后的账号名单 */
  desk: MemberDesk;
};
/** 宗主停用或恢复一位道友的账号。停用后马上退出所有设备，存档保留 */
export type MemberAccessIntent = {
  /** 道友编号 */
  playerId: string;
  /** 真为恢复 */
  enabled: boolean;
};
/** 翻操作日志 */
export type AuditRequest = {
  /** 只看一类，取值 account、sect、member，没给的看全部 */
  kind?: string;
  /** 上一页给的 next，不透明 */
  cursor?: string;
};
/** 一条操作日志 */
export type AuditEntry = {
  /** 时刻 */
  at: number;
  /** 经手人，规则自动办的是系统 */
  who: string;
  /** account 账号，sect 宗门事务，member 道友日常 */
  kind: string;
  /** 做的是哪种事 */
  label: string;
  /** 具体内容 */
  text: string;
};
/** 最近七天的操作日志，新的在前，每页五十条。只有宗主能读 */
export type AuditPage = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 这一页 */
  entries: AuditEntry[];
  /** 更早一页的 cursor，没有表示到头了 */
  next?: string;
};
/** 全宗斗法里的一方 */
export type ClanSide = {
  /** 道友名 */
  name: string;
  /** 头阵灵宠的种类 */
  kind: string;
  /** 头阵灵宠的形态 */
  stage: string;
  /** 头阵灵宠自己的名字，没起过就不给 */
  pet?: string;
};
/** 道友之间的一场斗法 */
export type ClanFight = {
  /** 战报编号，拿它取回放 */
  id: string;
  /** 时刻 */
  at: number;
  /** duel 约战，没给的是出征 */
  mode?: string;
  /** 每边几只 */
  size: number;
  /** 挑战的一方，约战时是先进房间的 */
  attacker: ClanSide;
  /** 应战的一方 */
  defender: ClanSide;
  /** 0 是 attacker 胜，1 是 defender 胜 */
  winner: number;
  /** 打倒了对面，不是按气血判的 */
  knockout: boolean;
  /** 还能回放 */
  replay: boolean;
};
/** 谁看了谁的灵宠。同一位道友每天只记一次 */
export type ClanVisit = {
  /** 那天第一次去看的时刻 */
  at: number;
  /** 去看的道友 */
  by: string;
  /** 被看的道友 */
  to: string;
};
/** 累计战绩，重置次数不影响 */
export type ClanTotal = {
  /** 从什么时候开始数 */
  since: number;
  /** 出征次数 */
  sorties: number;
  /** 被挑战次数 */
  challenged: number;
  /** 其中守家输的次数 */
  beaten: number;
};
/** 一位道友的斗法次数和胜负 */
export type ClanMember = {
  /** 道友编号 */
  playerId: string;
  /** 道友名 */
  name: string;
  /** 今天出征 */
  sortiesToday: number;
  /** 本周出征 */
  sortiesWeek: number;
  /** 今天被挑战 */
  challengedToday: number;
  /** 本周被挑战 */
  challengedWeek: number;
  /** 现有灵宠的总胜场 */
  wins: number;
  /** 现有灵宠的总负场 */
  losses: number;
  /** 累计，没记过就不给 */
  total?: ClanTotal;
};
/** 全宗斗法、战绩和谁看过谁，只有宗主能读 */
export type ClanWatch = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 服务端时钟 */
  serverTime: number;
  /** 最近六十场，新的在前 */
  fights: ClanFight[];
  /** 最近六十条，新的在前 */
  visits: ClanVisit[];
  /** 被挑战多的在前 */
  members: ClanMember[];
};
/** 要哪一场的回放 */
export type ClanReplayRequest = {
  /** ClanFight 里的编号 */
  id: string;
};
/** 全宗斗法里一场的回放，只有宗主能读 */
export type ClanReplay = {
  /** 本人分区 */
  accountScope: string;
  /** 播放事件，不带对手名和得失 */
  report: PresentationEvent;
};
/** 定时发放的安排。固定时刻用 firstAt，每日随机只用于红包 */
export type RewardPlan = {
  /** 第一次的时刻，整分钟 */
  firstAt?: number;
  /** 每隔几小时再发 */
  everyHours?: number;
  /** 一共发几次 */
  times?: number;
  /** 随机红包的重复日，周一为 1 */
  days?: number[];
  /** 每天随机几次 */
  perDay?: number;
  /** 当日从第几分钟起 */
  start?: number;
  /** 当日到第几分钟止 */
  end?: number;
};
/** 宗主收回一颗没破壳的灵蛋 */
export type PetGiftRevokeIntent = {
  /** 道友编号 */
  playerId: string;
  /** 蛋的编号 */
  petId: string;
};
/** 宗主直接提升一只灵宠，只升不降 */
export type PetOwnerBoostIntent = {
  /** 道友编号 */
  playerId: string;
  /** 持有编号 */
  petId: string;
  /** 升到成年或化形 */
  stage?: PetStage;
  /** 亲密升到几级 */
  level?: number;
};
/** 暂停或恢复斗法资格 */
export type PetBattleBanIntent = {
  /** 道友编号 */
  playerId: string;
  /** 真为暂停 */
  banned: boolean;
};
/** 赐予或收回随时回血 */
export type PetHealGrantIntent = {
  /** 道友编号 */
  playerId: string;
  /** 真为赐予 */
  granted: boolean;
};
/** 全员灵宠回满气血、解除重伤 */
export type PetReviveAllIntent = {
};
/** 一位道友的灵宠回满气血、解除重伤 */
export type PetRevivePlayerIntent = {
  /** 道友编号 */
  playerId: string;
};
/** 重置出征和被挑战的次数 */
export type PetBattleResetIntent = {
  /** 缺省为全体 */
  playerIds?: string[];
};
/** 改道具价格 */
export type PetPotionPriceIntent = {
  /** 改动的几项，没给的不变 */
  values: OwnerValue[];
};
/** 改出征次数、冷却和回血 */
export type PetBattleLimitsIntent = {
  /** 改动的几项，没给的不变 */
  values: OwnerValue[];
};
/** 改斗法奖罚 */
export type PetBattleRewardsIntent = {
  /** 改动的几项，没给的不变 */
  values: OwnerValue[];
};
/** 改人机奖罚 */
export type PetBotRewardsIntent = {
  /** 改动的几项，没给的不变 */
  values: OwnerValue[];
};
/** 改赢了给灵玉的时段 */
export type PetWinWindowsIntent = {
  /** 全部时段 */
  windows: OwnerWindow[];
};
/** 改斗法场地 */
export type PetFieldsIntent = {
  /** 开着场地 */
  enabled: boolean;
  /** 出现权重，没给的用默认 */
  weights: OwnerValue[];
  /** 固定成哪一块 */
  fixed?: string;
  /** 固定几小时 */
  hours?: number;
};
/** 给一位道友加减灵玉 */
export type JadeGrantIntent = {
  /** 道友编号 */
  playerId: string;
  /** 正数为加，负数为减 */
  amount: number;
  /** 事由，对方看得到 */
  reason: string;
};
/** 宗门赏赐，选中的每人一份 */
export type RewardGiftIntent = {
  /** 名称 */
  title: string;
  /** 发给谁 */
  playerIds: string[];
  /** 每人多少灵玉，与道具二选一 */
  jade?: number;
  /** 每人什么道具 */
  item?: string;
  /** 道具几件 */
  quantity?: number;
  /** 附言 */
  message?: string;
  /** 定时发 */
  plan?: RewardPlan;
};
/** 抽奖，选中的人里随机一位得奖 */
export type RewardLotteryIntent = {
  /** 名称 */
  title: string;
  /** 发给谁 */
  playerIds: string[];
  /** 每人多少灵玉，与道具二选一 */
  jade?: number;
  /** 每人什么道具 */
  item?: string;
  /** 道具几件 */
  quantity?: number;
  /** 附言 */
  message?: string;
};
/** 宗主发灵玉红包 */
export type RedPacketSendIntent = {
  /** 名称 */
  title?: string;
  /** 灵玉总数 */
  total: number;
  /** 分几份 */
  count: number;
  /** 附言 */
  message?: string;
  /** 定时发 */
  plan?: RewardPlan;
};
/** 暂停、恢复或取消定时发放 */
export type RewardPlanControlIntent = {
  /** 计划编号 */
  id: string;
  /** pause、resume 或 cancel */
  operation: string;
};
/** 抢红包 */
export type RedPacketGrabIntent = {
  /** 红包编号 */
  packetId: string;
};
/** 用宗主赐予的随时回血把一只灵宠回满 */
export type PetHealIntent = {
  /** 持有编号 */
  petId: string;
};
/** 一种性格。洗心丹按 weight 抽，抽的时候去掉现在这一种 */
export type NatureInfo = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** common、rare、legend */
  tier: string;
  /** 斗法和约战里的增减 */
  note: string;
  /** 抽中的份数 */
  weight: number;
};
/** 新人扶持。没有参加或已经结束就不发 */
export type SupportPlan = {
  /** 还在扶持中 */
  active: boolean;
  /** 够毕业条件的灵宠，数到 goal 为止 */
  trained: number;
  /** 要几只 */
  goal: number;
  /** 毕业要的亲密等级 */
  level: number;
  /** 现在能领几颗绑定灵蛋，0 表示没有 */
  eggs: number;
  /** 已经领过几颗 */
  granted: number;
  /** 本周照料了几天 */
  days: number;
  /** 一周要照料几天 */
  daysNeed: number;
  /** 今天已经照料过 */
  today: boolean;
  /** 本周的奖励已经发了 */
  paid: boolean;
  /** 放不下、等着发的悟道丹 */
  pending: number;
  /** 每周给几颗悟道丹 */
  pills: number;
};
/** 吃一颗洗心丹，换一种性格 */
export type PetNatureIntent = {
  /** 持有编号 */
  petId: string;
  /** 看到的价格 */
  expectedPrice: number;
};
/** 领取扶持的绑定灵蛋，一次领齐 */
export type PetSupportEggsIntent = {
};
/** 一条招式规则。没给的数沿用原招，满级值没给就和初始值一样 */
export type SkillDesign = {
  /** 改写整招效果，false 只调数值 */
  replace: boolean;
  /** 初始倍率 */
  power?: number;
  /** 满级倍率 */
  power5?: number;
  /** 初始回复百分比 */
  heal?: number;
  /** 满级回复百分比 */
  heal5?: number;
  /** 伤害吸血百分比 */
  drain?: number;
  /** 基础会心百分比 */
  crit?: number;
  /** 追加一击的倍率 */
  bonus?: number;
  /** 冷却回合 */
  cool?: number;
  /** 攻击段数 */
  hits?: number;
  /** 无视防御 */
  pierce?: boolean;
  /** 附加状态编号 */
  status?: string;
  /** 状态持续回合 */
  turns?: number;
  /** 触发条件编号 */
  trigger?: string;
  /** 触发的气血门槛百分比 */
  threshold?: number;
  /** 触发几率百分比 */
  chance?: number;
};
/** 能调校的一招 */
export type StudioMove = {
  /** 招式编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 原招说明 */
  effect: string;
  /** 原冷却，99 是被动 */
  cool: number;
  /** 普通攻击，不能有冷却 */
  basic: boolean;
  /** 被动涅槃，只能改复活气血 */
  passive: boolean;
  /** 原初始倍率 */
  power?: number;
  /** 原满级倍率 */
  power5?: number;
  /** 原初始回复百分比 */
  heal?: number;
  /** 原满级回复百分比 */
  heal5?: number;
  /** 已经调校成这样 */
  design?: SkillDesign;
  /** 调校后的说明，一级和五级 */
  words?: string[];
};
/** 一种灵宠的本命招式 */
export type StudioPet = {
  /** 种类 */
  kind: string;
  /** 名字 */
  name: string;
  /** 五行 */
  element: string;
  /** 稀有度 */
  rarity?: PetRarity;
  /** 招式 */
  moves: StudioMove[];
};
/** 一门自制秘术 */
export type StudioArt = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 可学五行 */
  element: string;
  /** 开放学习与携带 */
  active: boolean;
  /** 规则 */
  design: SkillDesign;
  /** 说明，一级和五级 */
  words: string[];
};
/** 附加状态或触发条件里的一项 */
export type StudioChoice = {
  /** 编号 */
  id: string;
  /** 名字 */
  name: string;
  /** 还要填的一格：turns 或 threshold */
  needs?: string;
  /** 只有这种灵宠的本命招能选 */
  only?: string;
};
/** 自制秘术的起手样子 */
export type StudioTemplate = {
  /** 名字 */
  name: string;
  /** 规则 */
  design: SkillDesign;
};
/** 白泽图与观微 */
export type AtlasDesign = {
  /** 化形开场几层，0 到 2 */
  opening: number;
  /** 每层减伤百分比，最多 40 */
  ward: number;
  /** 满图增伤百分比，最多 200 */
  burst: number;
  /** 满图忽略防御百分比 */
  pierce: number;
  /** 观微回血百分比 */
  immuneHeal: number;
  /** 整招被免疫时触发观微 */
  observe: boolean;
};
/** 樱冠六角的透明 */
export type SkinDesign = {
  /** 触发血线百分比，0 是停用 */
  threshold: number;
  /** 透明时每回合回复百分比 */
  heal: number;
};
/** 技能调校的全部资料。只有宗主能读 */
export type SkillStudio = {
  /** 本人分区 */
  accountScope: string;
  /** 本人版本 */
  revision: number;
  /** 调校的版本，保存时带回，对不上要重读 */
  studio: number;
  /** 各种灵宠的本命招式 */
  pets: StudioPet[];
  /** 通用秘术 */
  arts: StudioMove[];
  /** 自制秘术 */
  made: StudioArt[];
  /** 最多几门 */
  madeMost: number;
  /** 白泽图与观微现在的设置 */
  atlas: AtlasDesign;
  /** 白泽图改过 */
  atlasChanged: boolean;
  /** 透明现在的设置 */
  skin: SkinDesign;
  /** 透明改过 */
  skinChanged: boolean;
  /** 附加状态 */
  statuses: StudioChoice[];
  /** 触发条件 */
  triggers: StudioChoice[];
  /** 自制秘术可选的五行 */
  elements: string[];
  /** 自制秘术的模板 */
  templates: StudioTemplate[];
};
/** 调校一招，或恢复原招。design 和 restore 二选一 */
export type SkillEditIntent = {
  /** 种类，通用秘术是 art */
  kind: string;
  /** 招式编号 */
  skill: string;
  /** 看到的调校版本 */
  studio: number;
  /** 新规则 */
  design?: SkillDesign;
  /** 恢复原招 */
  restore?: boolean;
};
/** 制作或修改一门自制秘术 */
export type SkillCraftIntent = {
  /** 改已有的才给 */
  id?: string;
  /** 名字，2 到 14 字 */
  name: string;
  /** 可学五行 */
  element: string;
  /** 开放学习与携带 */
  active: boolean;
  /** 看到的调校版本 */
  studio: number;
  /** 规则 */
  design: SkillDesign;
};
/** 改白泽图与观微，或恢复。values 和 restore 二选一 */
export type SkillAtlasIntent = {
  /** 看到的调校版本 */
  studio: number;
  /** 新设置 */
  values?: AtlasDesign;
  /** 恢复原设置 */
  restore?: boolean;
};
/** 改樱冠六角的透明，或恢复。values 和 restore 二选一 */
export type SkillSkinIntent = {
  /** 看到的调校版本 */
  studio: number;
  /** 新设置 */
  values?: SkinDesign;
  /** 恢复原设置 */
  restore?: boolean;
};

/** 命令白名单。action 是原 TS 领域命令名；requestIdField 表示服务端把信封的 requestId 填进领域命令的哪个字段。 */
export type CommandIntent =
  | ({ type: "petRename" } & PetRenameIntent)
  | ({ type: "petCarry" } & PetCarryIntent)
  | ({ type: "petCare" } & PetCareIntent)
  | ({ type: "petNest" } & PetNestIntent)
  | ({ type: "petHatch" } & PetHatchIntent)
  | ({ type: "petStorageSwap" } & PetStorageSwapIntent)
  | ({ type: "petLoadout" } & PetLoadoutIntent)
  | ({ type: "petLineup" } & PetLineupIntent)
  | ({ type: "petEggBuy" } & PetEggBuyIntent)
  | ({ type: "petPotionBuy" } & PetPotionBuyIntent)
  | ({ type: "petPotion" } & PetPotionIntent)
  | ({ type: "petBuff" } & PetBuffIntent)
  | ({ type: "petFruitBuy" } & PetFruitBuyIntent)
  | ({ type: "petGift" } & PetGiftIntent)
  | ({ type: "petClaim" } & PetClaimIntent)
  | ({ type: "petNestOut" } & PetNestOutIntent)
  | ({ type: "petWarm" } & PetWarmIntent)
  | ({ type: "petQuicken" } & PetQuickenIntent)
  | ({ type: "petGrow" } & PetGrowIntent)
  | ({ type: "petAscend" } & PetAscendIntent)
  | ({ type: "petFeed" } & PetFeedIntent)
  | ({ type: "petPeachFeed" } & PetPeachFeedIntent)
  | ({ type: "petPeachBuy" } & PetPeachBuyIntent)
  | ({ type: "petPillBuy" } & PetPillBuyIntent)
  | ({ type: "petBreak" } & PetBreakIntent)
  | ({ type: "petHide" } & PetHideIntent)
  | ({ type: "petSkillUp" } & PetSkillUpIntent)
  | ({ type: "petArtLearn" } & PetArtLearnIntent)
  | ({ type: "petArtEquip" } & PetArtEquipIntent)
  | ({ type: "petWisdomBuy" } & PetWisdomBuyIntent)
  | ({ type: "petEggSell" } & PetEggSellIntent)
  | ({ type: "petSoulRelease" } & PetSoulReleaseIntent)
  | ({ type: "petBattle" } & PetBattleIntent)
  | ({ type: "petTurn" } & PetTurnIntent)
  | ({ type: "petBotBattle" } & PetBotBattleIntent)
  | ({ type: "petBotRefresh" } & PetBotRefreshIntent)
  | ({ type: "petDuelMatch" } & PetDuelMatchIntent)
  | ({ type: "petDuelLeave" } & PetDuelLeaveIntent)
  | ({ type: "petDuelPick" } & PetDuelPickIntent)
  | ({ type: "petDuelMove" } & PetDuelMoveIntent)
  | ({ type: "petSummon" } & PetSummonIntent)
  | ({ type: "petBattleSeen" } & PetBattleSeenIntent)
  | ({ type: "petPracticeStart" } & PetPracticeStartIntent)
  | ({ type: "petPracticeMove" } & PetPracticeMoveIntent)
  | ({ type: "petPracticeLeave" } & PetPracticeLeaveIntent)
  | ({ type: "petGiftRevoke" } & PetGiftRevokeIntent)
  | ({ type: "petOwnerBoost" } & PetOwnerBoostIntent)
  | ({ type: "petBattleBan" } & PetBattleBanIntent)
  | ({ type: "petHealGrant" } & PetHealGrantIntent)
  | ({ type: "petReviveAll" } & PetReviveAllIntent)
  | ({ type: "petRevivePlayer" } & PetRevivePlayerIntent)
  | ({ type: "petBattleReset" } & PetBattleResetIntent)
  | ({ type: "petPotionPrice" } & PetPotionPriceIntent)
  | ({ type: "petBattleLimits" } & PetBattleLimitsIntent)
  | ({ type: "petBattleRewards" } & PetBattleRewardsIntent)
  | ({ type: "petBotRewards" } & PetBotRewardsIntent)
  | ({ type: "petWinWindows" } & PetWinWindowsIntent)
  | ({ type: "petFields" } & PetFieldsIntent)
  | ({ type: "memberAccess" } & MemberAccessIntent)
  | ({ type: "jadeGrant" } & JadeGrantIntent)
  | ({ type: "rewardGift" } & RewardGiftIntent)
  | ({ type: "rewardLottery" } & RewardLotteryIntent)
  | ({ type: "redPacketSend" } & RedPacketSendIntent)
  | ({ type: "rewardPlanControl" } & RewardPlanControlIntent)
  | ({ type: "redPacketGrab" } & RedPacketGrabIntent)
  | ({ type: "petHeal" } & PetHealIntent)
  | ({ type: "petNature" } & PetNatureIntent)
  | ({ type: "petSupportEggs" } & PetSupportEggsIntent)
  | ({ type: "skillEdit" } & SkillEditIntent)
  | ({ type: "skillCraft" } & SkillCraftIntent)
  | ({ type: "skillAtlas" } & SkillAtlasIntent)
  | ({ type: "skillSkin" } & SkillSkinIntent);
/** 表现事件。只播放，不改资产；未知 kind 跳过并回退文字。 */
export type PresentationEvent =
  | ({ kind: "battle" } & BattlePresentation)
  | ({ kind: "world" } & WorldPresentation);
/** 命令白名单到原 TS 领域命令的映射。 */
export const commandRoutes = {
  petRename: { action: "petRename", ownerOnly: false, requestIdField: undefined },
  petCarry: { action: "petCarry", ownerOnly: false, requestIdField: undefined },
  petCare: { action: "petCare", ownerOnly: false, requestIdField: undefined },
  petNest: { action: "petNest", ownerOnly: false, requestIdField: undefined },
  petHatch: { action: "petHatch", ownerOnly: false, requestIdField: undefined },
  petStorageSwap: { action: "petStorage", ownerOnly: false, requestIdField: undefined },
  petLoadout: { action: "petLoadout", ownerOnly: false, requestIdField: undefined },
  petLineup: { action: "petGuards", ownerOnly: false, requestIdField: undefined },
  petEggBuy: { action: "petEggBuy", ownerOnly: false, requestIdField: "requestId" },
  petPotionBuy: { action: "petPotionBuy", ownerOnly: false, requestIdField: "requestId" },
  petPotion: { action: "petPotion", ownerOnly: false, requestIdField: "requestId" },
  petBuff: { action: "petBuff", ownerOnly: false, requestIdField: "requestId" },
  petFruitBuy: { action: "petFruitBuy", ownerOnly: false, requestIdField: "requestId" },
  petGift: { action: "petGift", ownerOnly: true, requestIdField: undefined },
  petClaim: { action: "petClaim", ownerOnly: false, requestIdField: "requestId" },
  petNestOut: { action: "petNestOut", ownerOnly: false, requestIdField: undefined },
  petWarm: { action: "petWarm", ownerOnly: false, requestIdField: undefined },
  petQuicken: { action: "petQuicken", ownerOnly: false, requestIdField: "requestId" },
  petGrow: { action: "petGrow", ownerOnly: false, requestIdField: undefined },
  petAscend: { action: "petAscend", ownerOnly: false, requestIdField: undefined },
  petFeed: { action: "petFeed", ownerOnly: false, requestIdField: "requestId" },
  petPeachFeed: { action: "petPeachFeed", ownerOnly: false, requestIdField: "requestId" },
  petPeachBuy: { action: "petPeachBuy", ownerOnly: false, requestIdField: "requestId" },
  petPillBuy: { action: "petPillBuy", ownerOnly: false, requestIdField: "requestId" },
  petBreak: { action: "petBreak", ownerOnly: false, requestIdField: "requestId" },
  petHide: { action: "petHide", ownerOnly: false, requestIdField: undefined },
  petSkillUp: { action: "petSkillUp", ownerOnly: false, requestIdField: "requestId" },
  petArtLearn: { action: "petArtLearn", ownerOnly: false, requestIdField: "requestId" },
  petArtEquip: { action: "petArtEquip", ownerOnly: false, requestIdField: undefined },
  petWisdomBuy: { action: "petWisdomBuy", ownerOnly: false, requestIdField: "requestId" },
  petEggSell: { action: "petEggSell", ownerOnly: false, requestIdField: "requestId" },
  petSoulRelease: { action: "petSoulRelease", ownerOnly: false, requestIdField: "requestId" },
  petBattle: { action: "petBattle", ownerOnly: false, requestIdField: "requestId" },
  petTurn: { action: "petBattle", ownerOnly: false, requestIdField: undefined },
  petBotBattle: { action: "petBotBattle", ownerOnly: false, requestIdField: "requestId" },
  petBotRefresh: { action: "petBotRefresh", ownerOnly: false, requestIdField: undefined },
  petDuelMatch: { action: "petDuelInvite", ownerOnly: false, requestIdField: undefined },
  petDuelLeave: { action: "petDuelCancel", ownerOnly: false, requestIdField: undefined },
  petDuelPick: { action: "petDuelAnswer", ownerOnly: false, requestIdField: undefined },
  petDuelMove: { action: "petDuelAnswer", ownerOnly: false, requestIdField: undefined },
  petSummon: { action: "petEggBuy", ownerOnly: false, requestIdField: undefined },
  petBattleSeen: { action: "petBattleSeen", ownerOnly: false, requestIdField: undefined },
  petPracticeStart: { action: "petPracticeStart", ownerOnly: false, requestIdField: undefined },
  petPracticeMove: { action: "petPracticeStart", ownerOnly: false, requestIdField: undefined },
  petPracticeLeave: { action: "petPracticeStart", ownerOnly: false, requestIdField: undefined },
  petGiftRevoke: { action: "petGiftRevoke", ownerOnly: true, requestIdField: undefined },
  petOwnerBoost: { action: "petOwnerBoost", ownerOnly: true, requestIdField: undefined },
  petBattleBan: { action: "petBattleBan", ownerOnly: true, requestIdField: undefined },
  petHealGrant: { action: "petHealGrant", ownerOnly: true, requestIdField: undefined },
  petReviveAll: { action: "petReviveAll", ownerOnly: true, requestIdField: undefined },
  petRevivePlayer: { action: "petRevivePlayer", ownerOnly: true, requestIdField: undefined },
  petBattleReset: { action: "petBattleReset", ownerOnly: true, requestIdField: undefined },
  petPotionPrice: { action: "petPotionPrice", ownerOnly: true, requestIdField: undefined },
  petBattleLimits: { action: "petBattleLimits", ownerOnly: true, requestIdField: undefined },
  petBattleRewards: { action: "petBattleRewards", ownerOnly: true, requestIdField: undefined },
  petBotRewards: { action: "petBotRewards", ownerOnly: true, requestIdField: undefined },
  petWinWindows: { action: "petBattleRewards", ownerOnly: true, requestIdField: undefined },
  petFields: { action: "petFields", ownerOnly: true, requestIdField: undefined },
  memberAccess: { action: "rating", ownerOnly: true, requestIdField: undefined },
  jadeGrant: { action: "treasureGrant", ownerOnly: true, requestIdField: "requestId" },
  rewardGift: { action: "treasureGiftPack", ownerOnly: true, requestIdField: "requestId" },
  rewardLottery: { action: "treasureLottery", ownerOnly: true, requestIdField: "requestId" },
  redPacketSend: { action: "treasureRedPacket", ownerOnly: true, requestIdField: "requestId" },
  rewardPlanControl: { action: "treasureScheduleControl", ownerOnly: true, requestIdField: undefined },
  redPacketGrab: { action: "treasureRedPacketGrab", ownerOnly: false, requestIdField: "requestId" },
  petHeal: { action: "petHeal", ownerOnly: false, requestIdField: undefined },
  petNature: { action: "petNature", ownerOnly: false, requestIdField: "requestId" },
  petSupportEggs: { action: "petSupportEggs", ownerOnly: false, requestIdField: "requestId" },
  skillEdit: { action: "petSkillDesign", ownerOnly: true, requestIdField: undefined },
  skillCraft: { action: "petSkillDesign", ownerOnly: true, requestIdField: undefined },
  skillAtlas: { action: "petSkillDesign", ownerOnly: true, requestIdField: undefined },
  skillSkin: { action: "petSkillDesign", ownerOnly: true, requestIdField: undefined },
} as const satisfies Record<CommandIntent['type'], { action: string; ownerOnly: boolean; requestIdField: string | undefined }>;

/** 按名字取类型，用于 checkContract / encodeContract。 */
export type ContractTypes = {
  Bootstrap: Bootstrap;
  FakeIdentity: FakeIdentity;
  FakeLoginMenu: FakeLoginMenu;
  FakeLoginRequest: FakeLoginRequest;
  PasswordLoginRequest: PasswordLoginRequest;
  ResumeRequest: ResumeRequest;
  SignInGrant: SignInGrant;
  Identity: Identity;
  Session: Session;
  WalletBalance: WalletBalance;
  WalletRequest: WalletRequest;
  WalletEntry: WalletEntry;
  WalletPage: WalletPage;
  ShopItem: ShopItem;
  EggChance: EggChance;
  EggOffer: EggOffer;
  ShopProjection: ShopProjection;
  Inventory: Inventory;
  Health: Health;
  SkillLevel: SkillLevel;
  PetView: PetView;
  Limits: Limits;
  ChooseKeeperRequest: ChooseKeeperRequest;
  PlayerProjection: PlayerProjection;
  ReadRequest: ReadRequest;
  ReadResult: ReadResult;
  CommandRequest: CommandRequest;
  CommandError: CommandError;
  CommandReceipt: CommandReceipt;
  CommandLookup: CommandLookup;
  BattleCast: BattleCast;
  BattleArchive: BattleArchive;
  BattleTarget: BattleTarget;
  BattlePet: BattlePet;
  TurnOption: TurnOption;
  BattleTurn: BattleTurn;
  BattleBoard: BattleBoard;
  CatalogSpecies: CatalogSpecies;
  CultivationMove: CultivationMove;
  DailyCare: DailyCare;
  CultivationPet: CultivationPet;
  CatalogProjection: CatalogProjection;
  BotStat: BotStat;
  BotFoe: BotFoe;
  BotPanel: BotPanel;
  DuelPet: DuelPet;
  DuelHit: DuelHit;
  DuelBeat: DuelBeat;
  DuelRoom: DuelRoom;
  DuelQueue: DuelQueue;
  DuelSearch: DuelSearch;
  DuelBoard: DuelBoard;
  SummonPet: SummonPet;
  SummonRate: SummonRate;
  SummonPool: SummonPool;
  SummonDraw: SummonDraw;
  PracticeMove: PracticeMove;
  PracticeSetup: PracticeSetup;
  PracticeOwn: PracticeOwn;
  PracticeRival: PracticeRival;
  PracticeKind: PracticeKind;
  PracticeChoice: PracticeChoice;
  PracticeHall: PracticeHall;
  PracticeOption: PracticeOption;
  PracticeSheet: PracticeSheet;
  PracticeState: PracticeState;
  NewsItem: NewsItem;
  Notice: Notice;
  NewsBoard: NewsBoard;
  GuideChapter: GuideChapter;
  GuideBook: GuideBook;
  PacketGrab: PacketGrab;
  Packet: Packet;
  PacketBoard: PacketBoard;
  Neighbor: Neighbor;
  NeighborList: NeighborList;
  NeighborRequest: NeighborRequest;
  NeighborPet: NeighborPet;
  NeighborBag: NeighborBag;
  OwnerPet: OwnerPet;
  OwnerEgg: OwnerEgg;
  OwnerMember: OwnerMember;
  OwnerOption: OwnerOption;
  OwnerNumber: OwnerNumber;
  OwnerValue: OwnerValue;
  OwnerWindow: OwnerWindow;
  OwnerField: OwnerField;
  OwnerPlan: OwnerPlan;
  OwnerDraw: OwnerDraw;
  OwnerLog: OwnerLog;
  OwnerDesk: OwnerDesk;
  MemberAccount: MemberAccount;
  MemberDesk: MemberDesk;
  MemberAccountRequest: MemberAccountRequest;
  MemberAccountResult: MemberAccountResult;
  AuditRequest: AuditRequest;
  AuditEntry: AuditEntry;
  AuditPage: AuditPage;
  ClanSide: ClanSide;
  ClanFight: ClanFight;
  ClanVisit: ClanVisit;
  ClanTotal: ClanTotal;
  ClanMember: ClanMember;
  ClanWatch: ClanWatch;
  ClanReplayRequest: ClanReplayRequest;
  ClanReplay: ClanReplay;
  RewardPlan: RewardPlan;
  NatureInfo: NatureInfo;
  SupportPlan: SupportPlan;
  SkillDesign: SkillDesign;
  StudioMove: StudioMove;
  StudioPet: StudioPet;
  StudioArt: StudioArt;
  StudioChoice: StudioChoice;
  StudioTemplate: StudioTemplate;
  AtlasDesign: AtlasDesign;
  SkinDesign: SkinDesign;
  SkillStudio: SkillStudio;
  CommandIntent: CommandIntent;
  PresentationEvent: PresentationEvent;
};

const descriptors: Record<string, Descriptor> = {
  KeeperId: { kind: 'enum', values: ["lingLan", "qingYue"] },
  Role: { kind: 'enum', values: ["owner", "deputy", "elder", "member"] },
  MemberAccountAction: { kind: 'enum', values: ["create", "open", "reset"] },
  Capability: { kind: 'enum', values: ["pet.hide", "pet.gift", "pet.ownerBoost", "owner.tools", "pet.heal"] },
  Currency: { kind: 'enum', values: ["coin", "pet"] },
  PetStage: { kind: 'enum', values: ["egg", "baby", "adult", "ascend"] },
  PetRarity: { kind: 'enum', values: ["R", "SR", "SSR", "SP"] },
  PetPlace: { kind: 'enum', values: ["bag", "stored", "waiting"] },
  ReceiptStatus: { kind: 'enum', values: ["applied", "replayed", "rejected"] },
  LookupState: { kind: 'enum', values: ["done", "pending", "unknown"] },
  ReadStatus: { kind: 'enum', values: ["snapshot", "unchanged"] },
  ErrorCode: { kind: 'enum', values: ["invalid", "unauthorized", "forbidden", "not_found", "conflict", "request_reused", "rule", "version_unsupported", "rate_limited", "unavailable"] },
  BattleEvents: { kind: 'external' },
  BattleExpectation: { kind: 'external' },
  WorldFrame: { kind: 'external' },
  Bootstrap: { kind: 'object', fields: [["apiVersion", "int", false], ["contractRevision", "int", false], ["minClientRevision", "int", false], ["serverTime", "ms", false], ["rulesVersion", "int", false], ["contentVersion", "string", false], ["fake", "bool", false], ["passwordLogin", "bool", true]] },
  FakeIdentity: { kind: 'object', fields: [["key", "string", false], ["label", "string", false], ["role", "Role", false]] },
  FakeLoginMenu: { kind: 'object', fields: [["identities", "FakeIdentity[]", false]] },
  FakeLoginRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["identity", "string", false]] },
  PasswordLoginRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["username", "string", false], ["password", "string", false]] },
  ResumeRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["resume", "string", false]] },
  SignInGrant: { kind: 'object', fields: [["session", "Session", false], ["username", "string", false], ["resume", "string", false], ["resumeUntil", "ms", false]] },
  Identity: { kind: 'object', fields: [["playerId", "string", false], ["displayName", "string", false], ["role", "Role", false], ["capabilities", "Capability[]", false]] },
  Session: { kind: 'object', fields: [["sessionId", "string", false], ["accountScope", "string", false], ["generation", "int", false], ["expiresAt", "ms", false], ["identity", "Identity", false]] },
  WalletBalance: { kind: 'object', fields: [["currency", "Currency", false], ["balance", "half", false]] },
  WalletRequest: { kind: 'object', fields: [["currency", "Currency", false], ["offset", "int", false]] },
  WalletEntry: { kind: 'object', fields: [["at", "ms", false], ["kind", "string", false], ["delta", "half", false], ["legacy", "bool", false]] },
  WalletPage: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["currency", "Currency", false], ["balance", "half", false], ["income", "half", false], ["expense", "half", false], ["total", "int", false], ["offset", "int", false], ["entries", "WalletEntry[]", false]] },
  ShopItem: { kind: 'object', fields: [["id", "string", false], ["label", "string", false], ["price", "int", false], ["held", "int", false], ["limit", "int", true], ["until", "ms", true], ["duration", "ms", true]] },
  EggChance: { kind: 'object', fields: [["kind", "string", false], ["label", "string", false], ["chance", "number", false]] },
  EggOffer: { kind: 'object', fields: [["egg", "string", false], ["label", "string", false], ["price", "int", false], ["block", "string", true], ["odds", "EggChance[]", false]] },
  ShopProjection: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["items", "ShopItem[]", false], ["eggs", "EggOffer[]", false]] },
  PetEggBuyIntent: { kind: 'object', fields: [["egg", "string", false], ["expectedPrice", "int", false]] },
  PetPotionBuyIntent: { kind: 'object', fields: [["kind", "string", false], ["expectedPrice", "int", false]] },
  PetPotionIntent: { kind: 'object', fields: [["petId", "string", false], ["kind", "string", false], ["useHeld", "bool", true], ["expectedPrice", "int", true]] },
  PetBuffIntent: { kind: 'object', fields: [["kind", "string", false], ["useHeld", "bool", true], ["expectedPrice", "int", true], ["store", "bool", true]] },
  Inventory: { kind: 'object', fields: [["pills", "int", false], ["breaks", "int", false], ["quickens", "int", false], ["fruits", "int", false], ["peaches", "int", false], ["wisdom", "int", false], ["healPotions", "int", false], ["revivePotions", "int", false]] },
  Health: { kind: 'object', fields: [["hp", "number", false], ["max", "number", false]] },
  SkillLevel: { kind: 'object', fields: [["skill", "string", false], ["level", "int", false]] },
  PetView: { kind: 'object', fields: [["id", "string", false], ["kind", "string", false], ["name", "string", false], ["stage", "PetStage", false], ["rarity", "PetRarity", true], ["place", "PetPlace", false], ["level", "int", false], ["affinity", "int", true], ["hatch", "half", false], ["inNest", "bool", false], ["carried", "bool", false], ["away", "bool", false], ["hidden", "bool", false], ["canHatch", "bool", false], ["canGrow", "bool", false], ["canAscend", "bool", false], ["health", "Health", true], ["skills", "SkillLevel[]", true], ["loadout", "string[]", true]] },
  Limits: { kind: 'object', fields: [["bag", "int", false], ["storage", "int", false]] },
  ChooseKeeperRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["keeperId", "KeeperId", false]] },
  PlayerProjection: { kind: 'object', fields: [["apiVersion", "int", false], ["revision", "int", false], ["accountScope", "string", false], ["serverTime", "ms", false], ["identity", "Identity", false], ["keeperId", "KeeperId", true], ["wallets", "WalletBalance[]", false], ["inventory", "Inventory", false], ["bag", "PetView[]", false], ["storage", "PetView[]", false], ["waiting", "PetView[]", false], ["nestPetId", "string", true], ["carriedPetId", "string", true], ["lineup", "string[]", false], ["limits", "Limits", false]] },
  ReadRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["knownRevision", "int", true]] },
  ReadResult: { kind: 'object', fields: [["status", "ReadStatus", false], ["revision", "int", false], ["projection", "PlayerProjection", true]] },
  CommandRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["requestId", "uuid", false], ["expectedRevision", "int", false], ["intent", "CommandIntent", false]] },
  CommandError: { kind: 'object', fields: [["code", "ErrorCode", false], ["httpStatus", "int", false], ["message", "string", false], ["retryable", "bool", false], ["retryAfterMs", "int", true], ["currentRevision", "int", true]] },
  CommandReceipt: { kind: 'object', fields: [["apiVersion", "int", false], ["requestId", "uuid", false], ["status", "ReceiptStatus", false], ["revision", "int", false], ["error", "CommandError", true], ["projection", "PlayerProjection", true], ["events", "PresentationEvent[]", true], ["draws", "SummonDraw[]", true]] },
  CommandLookup: { kind: 'object', fields: [["requestId", "uuid", false], ["state", "LookupState", false], ["receipt", "CommandReceipt", true]] },
  PetRenameIntent: { kind: 'object', fields: [["petId", "string", false], ["name", "string", false]] },
  PetCarryIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetCareIntent: { kind: 'object', fields: [["petId", "string", false], ["tap", "int", true], ["stroke", "int", true], ["fruit", "int", true], ["catch", "int", true], ["expectedDay", "string", true], ["freeFruitOnly", "bool", true]] },
  PetNestIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetHatchIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetStorageSwapIntent: { kind: 'object', fields: [["storeId", "string", false], ["takeId", "string", false]] },
  PetLoadoutIntent: { kind: 'object', fields: [["petId", "string", false], ["moves", "string[]", false]] },
  PetLineupIntent: { kind: 'object', fields: [["petIds", "string[]", false]] },
  PetFruitBuyIntent: { kind: 'object', fields: [["quantity", "int", false], ["expectedPrice", "int", false]] },
  PetGiftIntent: { kind: 'object', fields: [["playerId", "string", false], ["kind", "string", false]] },
  BattlePresentation: { kind: 'object', fields: [["battle", "BattleEvents", false], ["expected", "BattleExpectation", false], ["casts", "BattleCast[]", true], ["teamHealth", "bool", true], ["mode", "string", true], ["rival", "string", true], ["prize", "int", true]] },
  BattleCast: { kind: 'object', fields: [["seq", "int", false], ["side", "int", false], ["kind", "string", false], ["stage", "string", false]] },
  BattleArchive: { kind: 'object', fields: [["accountScope", "string", false], ["records", "PresentationEvent[]", false], ["rejected", "string[]", false]] },
  BattleTarget: { kind: 'object', fields: [["playerId", "string", false], ["name", "string", false], ["kind", "string", false], ["stage", "string", false], ["hp", "int", false], ["max", "int", false], ["team", "int", false], ["wounded", "bool", true], ["recovering", "bool", true], ["guardRecovering", "bool", true], ["fighting", "bool", true]] },
  BattlePet: { kind: 'object', fields: [["id", "string", false], ["hp", "int", false], ["max", "int", false], ["resting", "ms", true], ["hpReady", "bool", true], ["wounded", "bool", true], ["recovering", "bool", true], ["guardRecovering", "bool", true]] },
  TurnOption: { kind: 'object', fields: [["choice", "string", false], ["label", "string", false], ["skill", "string", true], ["to", "int", true], ["note", "string", true]] },
  BattleTurn: { kind: 'object', fields: [["battleId", "string", false], ["turn", "int", false], ["choices", "TurnOption[]", false], ["allyHp", "int", false], ["rivalHp", "int", false]] },
  BattleBoard: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["left", "int", false], ["cap", "int", false], ["next", "ms", true], ["block", "string", true], ["opponents", "BattleTarget[]", false], ["pets", "BattlePet[]", false], ["manual", "BattleTurn", true], ["bots", "BotPanel", true]] },
  PetBattleIntent: { kind: 'object', fields: [["petId", "string", false], ["targetId", "string", false], ["team", "string[]", true], ["manual", "bool", true]] },
  PetTurnIntent: { kind: 'object', fields: [["battleId", "string", false], ["turn", "int", false], ["choice", "string", false], ["skill", "string", true], ["to", "int", true]] },
  CatalogSpecies: { kind: 'object', fields: [["kind", "string", false], ["label", "string", false], ["element", "string", false], ["rarity", "PetRarity", false], ["refund", "int", false]] },
  CultivationMove: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["level", "int", false], ["art", "bool", false], ["known", "bool", false]] },
  DailyCare: { kind: 'object', fields: [["tapLeft", "int", false], ["strokeLeft", "int", false], ["fruitLeft", "int", false], ["fruitForHealing", "int", false]] },
  CultivationPet: { kind: 'object', fields: [["id", "string", false], ["foods", "string[]", false], ["moves", "CultivationMove[]", false], ["sellPrice", "half", true], ["releaseBlock", "string", true], ["nextAffinity", "int", true], ["care", "DailyCare", true], ["nature", "string", true], ["bound", "bool", true]] },
  CatalogProjection: { kind: 'object', fields: [["revision", "int", false], ["accountScope", "string", false], ["species", "CatalogSpecies[]", false], ["options", "CultivationPet[]", false], ["canClaim", "bool", false], ["releaseLeft", "int", false], ["fruitPrice", "int", false], ["peachPrice", "int", false], ["pillPrice", "int", false], ["wisdomPrice", "int", false], ["breakPrice", "int", false], ["quickenPrice", "int", false], ["careDay", "string", true], ["trainingCap", "int", true], ["nameLimit", "int", true], ["natures", "NatureInfo[]", true], ["naturePrice", "int", true], ["support", "SupportPlan", true]] },
  PetClaimIntent: { kind: 'object', fields: [] },
  PetNestOutIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetWarmIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetQuickenIntent: { kind: 'object', fields: [["petId", "string", false], ["useHeld", "bool", true], ["expectedPrice", "int", true]] },
  PetGrowIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetAscendIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetFeedIntent: { kind: 'object', fields: [["petId", "string", false], ["foodId", "string", false]] },
  PetPeachFeedIntent: { kind: 'object', fields: [["petId", "string", false], ["quantity", "int", false]] },
  PetPeachBuyIntent: { kind: 'object', fields: [["quantity", "int", false], ["expectedPrice", "int", false]] },
  PetPillBuyIntent: { kind: 'object', fields: [["expectedPrice", "int", false]] },
  PetBreakIntent: { kind: 'object', fields: [["petId", "string", false], ["useHeld", "bool", true], ["eggId", "string", true], ["expectedPrice", "int", true]] },
  PetHideIntent: { kind: 'object', fields: [["petId", "string", false], ["hidden", "bool", false]] },
  PetSkillUpIntent: { kind: 'object', fields: [["petId", "string", false], ["skill", "string", false]] },
  PetArtLearnIntent: { kind: 'object', fields: [["petId", "string", false], ["art", "string", false]] },
  PetArtEquipIntent: { kind: 'object', fields: [["petId", "string", false], ["art", "string", false]] },
  PetWisdomBuyIntent: { kind: 'object', fields: [["quantity", "int", false], ["expectedPrice", "int", false]] },
  PetEggSellIntent: { kind: 'object', fields: [["petId", "string", false]] },
  PetSoulReleaseIntent: { kind: 'object', fields: [["petId", "string", false], ["confirm", "bool", false]] },
  WorldPresentation: { kind: 'object', fields: [["frame", "WorldFrame", false]] },
  BotStat: { kind: 'object', fields: [["petId", "string", false], ["stage", "PetStage", false], ["level", "int", false], ["hp", "int", false]] },
  BotFoe: { kind: 'object', fields: [["tier", "string", false], ["label", "string", false], ["name", "string", false], ["kind", "string", false], ["win", "int", false], ["fine", "int", false], ["stats", "BotStat[]", false]] },
  BotPanel: { kind: 'object', fields: [["refreshAt", "ms", true], ["foes", "BotFoe[]", false]] },
  DuelPet: { kind: 'object', fields: [["name", "string", false], ["kind", "string", false], ["stage", "PetStage", false], ["level", "int", false], ["hp", "int", false], ["max", "int", false], ["id", "string", true]] },
  DuelHit: { kind: 'object', fields: [["damage", "int", false], ["crit", "bool", true], ["miss", "bool", true], ["missReason", "string", true], ["strong", "bool", true], ["weak", "bool", true], ["immune", "bool", true]] },
  DuelBeat: { kind: 'object', fields: [["n", "int", false], ["by", "int", false], ["kind", "string", false], ["name", "string", false], ["move", "string", true], ["plate", "string", true], ["hits", "DuelHit[]", true], ["heal", "int", true], ["burn", "int", true], ["note", "string", true], ["down", "bool", true], ["rise", "bool", true], ["stunned", "bool", true], ["foiled", "bool", true], ["charmed", "bool", true], ["active", "int[]", false], ["hp", "int[]", false]] },
  DuelRoom: { kind: 'object', fields: [["duelId", "string", false], ["phase", "string", false], ["size", "int", false], ["rival", "string", false], ["spar", "bool", true], ["deadline", "ms", true], ["rivalGone", "ms", true], ["picked", "bool", false], ["rivalPicked", "bool", false], ["roster", "DuelPet[]", false], ["mine", "DuelPet[]", false], ["theirs", "DuelPet[]", false], ["active", "int[]", false], ["field", "string", true], ["fieldNote", "string", true], ["myTurn", "bool", false], ["turn", "int", false], ["choices", "TurnOption[]", false], ["beats", "DuelBeat[]", false], ["won", "bool", true], ["reason", "string", true], ["coins", "int", true], ["note", "string", true]] },
  DuelQueue: { kind: 'object', fields: [["size", "int", false], ["count", "int", false]] },
  DuelSearch: { kind: 'object', fields: [["size", "int", false], ["since", "ms", false], ["until", "ms", false]] },
  DuelBoard: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["left", "int", false], ["cap", "int", false], ["block", "string", true], ["ready", "int", false], ["waiting", "DuelQueue[]", false], ["search", "DuelSearch", true], ["expired", "bool", true], ["room", "DuelRoom", true]] },
  PetBotBattleIntent: { kind: 'object', fields: [["tier", "string", false], ["petId", "string", false]] },
  PetBotRefreshIntent: { kind: 'object', fields: [] },
  PetDuelMatchIntent: { kind: 'object', fields: [["size", "int", false]] },
  PetDuelLeaveIntent: { kind: 'object', fields: [] },
  PetDuelPickIntent: { kind: 'object', fields: [["duelId", "string", false], ["pets", "string[]", false]] },
  PetDuelMoveIntent: { kind: 'object', fields: [["duelId", "string", false], ["turn", "int", false], ["choice", "string", false], ["skill", "string", true], ["to", "int", true]] },
  SummonPet: { kind: 'object', fields: [["kind", "string", false], ["label", "string", false], ["element", "string", false]] },
  SummonRate: { kind: 'object', fields: [["rarity", "PetRarity", false], ["chance", "number", false], ["pets", "SummonPet[]", false]] },
  SummonPool: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["price", "int", false], ["batch", "int", false], ["room", "int", false], ["pity", "int", false], ["left", "int", false], ["rates", "SummonRate[]", false]] },
  SummonDraw: { kind: 'object', fields: [["petId", "string", false], ["kind", "string", false], ["label", "string", false], ["element", "string", false], ["rarity", "PetRarity", false], ["fresh", "bool", false]] },
  PracticeMove: { kind: 'object', fields: [["id", "string", false], ["level", "int", false]] },
  PracticeSetup: { kind: 'object', fields: [["kind", "string", false], ["trial", "bool", true], ["stage", "PetStage", false], ["level", "int", false], ["nature", "string", false], ["petId", "string", true], ["moves", "PracticeMove[]", false]] },
  PracticeOwn: { kind: 'object', fields: [["petId", "string", false], ["name", "string", false], ["setup", "PracticeSetup", false]] },
  PracticeRival: { kind: 'object', fields: [["name", "string", false], ["kind", "string", false], ["stage", "PetStage", false], ["level", "int", false]] },
  PracticeKind: { kind: 'object', fields: [["kind", "string", false], ["label", "string", false], ["element", "string", false], ["rarity", "PetRarity", false], ["trial", "bool", true]] },
  PracticeChoice: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["note", "string", false]] },
  PracticeHall: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["left", "int", false], ["cap", "int", false], ["next", "ms", true], ["minutes", "int", false], ["carry", "int", false], ["artSlots", "int[]", false], ["levelCap", "int", false], ["moveLevelCap", "int", false], ["guardNote", "string", false], ["own", "PracticeOwn[]", false], ["rivals", "PracticeRival[]", false], ["kinds", "PracticeKind[]", false], ["natures", "PracticeChoice[]", false], ["fields", "PracticeChoice[]", false], ["mine", "PracticeSetup[]", false], ["theirs", "PracticeSetup[]", false]] },
  PracticeOption: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["cd", "int", false], ["art", "bool", false], ["guard", "bool", true], ["tag", "string", true], ["effects", "string[]", false]] },
  PracticeSheet: { kind: 'object', fields: [["accountScope", "string", false], ["kind", "string", false], ["stage", "PetStage", false], ["trial", "bool", true], ["trait", "string", true], ["hp", "int[]", false], ["speeds", "string[]", false], ["basic", "string[]", false], ["options", "PracticeOption[]", false]] },
  PracticeState: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["left", "int", false], ["cap", "int", false], ["next", "ms", true], ["room", "DuelRoom", true]] },
  PetPracticeStartIntent: { kind: 'object', fields: [["size", "int", false], ["mine", "PracticeSetup[]", false], ["theirs", "PracticeSetup[]", false], ["field", "string", false]] },
  PetPracticeMoveIntent: { kind: 'object', fields: [["practiceId", "string", false], ["turn", "int", false], ["choice", "string", false], ["skill", "string", true], ["to", "int", true]] },
  PetPracticeLeaveIntent: { kind: 'object', fields: [] },
  PetSummonIntent: { kind: 'object', fields: [["count", "int", false], ["expectedPrice", "int", false]] },
  NewsItem: { kind: 'object', fields: [["id", "string", false], ["at", "ms", false], ["won", "bool", false], ["text", "string", false], ["fresh", "bool", false]] },
  Notice: { kind: 'object', fields: [["id", "string", false], ["title", "string", false], ["text", "string", false], ["page", "string", true], ["until", "ms", true]] },
  NewsBoard: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["unseen", "int", false], ["news", "NewsItem[]", false], ["notices", "Notice[]", false], ["resume", "string", true], ["canClaim", "bool", false], ["fought", "bool", false], ["packets", "int", true], ["supportEggs", "int", true]] },
  GuideChapter: { kind: 'object', fields: [["seal", "string", false], ["title", "string", false], ["lead", "string", false], ["lines", "string[]", false]] },
  GuideBook: { kind: 'object', fields: [["chapters", "GuideChapter[]", false]] },
  PetBattleSeenIntent: { kind: 'object', fields: [] },
  PacketGrab: { kind: 'object', fields: [["name", "string", false], ["jade", "int", false], ["at", "ms", false]] },
  Packet: { kind: 'object', fields: [["id", "uuid", false], ["title", "string", false], ["from", "string", false], ["message", "string", true], ["total", "int", false], ["count", "int", false], ["left", "int", false], ["at", "ms", false], ["until", "ms", false], ["canGrab", "bool", false], ["mine", "int", true], ["grabs", "PacketGrab[]", false]] },
  PacketBoard: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["packets", "Packet[]", false]] },
  Neighbor: { kind: 'object', fields: [["playerId", "string", false], ["name", "string", false], ["count", "int", false], ["best", "int", false], ["kind", "string", true], ["stage", "PetStage", true]] },
  NeighborList: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["neighbors", "Neighbor[]", false]] },
  NeighborRequest: { kind: 'object', fields: [["playerId", "string", false]] },
  NeighborPet: { kind: 'object', fields: [["kind", "string", false], ["name", "string", false], ["stage", "PetStage", false], ["rarity", "string", true], ["level", "int", false], ["hp", "number", false], ["max", "number", false], ["wins", "int", false], ["losses", "int", false], ["carried", "bool", false], ["wounded", "bool", false], ["away", "bool", false], ["nature", "string", true]] },
  NeighborBag: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["playerId", "string", false], ["name", "string", false], ["pets", "NeighborPet[]", false]] },
  OwnerPet: { kind: 'object', fields: [["petId", "string", false], ["name", "string", false], ["kind", "string", false], ["label", "string", false], ["stage", "PetStage", false], ["level", "int", false]] },
  OwnerEgg: { kind: 'object', fields: [["petId", "string", false], ["kind", "string", false], ["label", "string", false], ["from", "string", false], ["refund", "int", false]] },
  OwnerMember: { kind: 'object', fields: [["playerId", "string", false], ["name", "string", false], ["role", "Role", false], ["jade", "half", false], ["pets", "OwnerPet[]", false], ["eggs", "OwnerEgg[]", false], ["hurt", "int", false], ["wounded", "int", false], ["banned", "bool", false], ["heal", "bool", false]] },
  OwnerOption: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["rarity", "PetRarity", true]] },
  OwnerNumber: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["unit", "string", false], ["value", "int", false], ["least", "int", false], ["most", "int", false]] },
  OwnerValue: { kind: 'object', fields: [["id", "string", false], ["value", "int", false]] },
  OwnerWindow: { kind: 'object', fields: [["days", "int[]", false], ["start", "string", false], ["end", "string", false]] },
  OwnerField: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["tier", "string", false], ["note", "string", false], ["weight", "int", false], ["usual", "int", false]] },
  OwnerPlan: { kind: 'object', fields: [["id", "uuid", false], ["kind", "string", false], ["title", "string", false], ["details", "string", false], ["when", "string", false], ["status", "string", false], ["next", "ms", true], ["sent", "int", false], ["last", "string", true], ["canControl", "bool", false]] },
  OwnerDraw: { kind: 'object', fields: [["id", "uuid", false], ["at", "ms", false], ["title", "string", false], ["prize", "string", false], ["winner", "string", false], ["names", "string[]", false]] },
  OwnerLog: { kind: 'object', fields: [["at", "ms", false], ["who", "string", false], ["text", "string", false]] },
  OwnerDesk: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["members", "OwnerMember[]", false], ["kinds", "OwnerOption[]", false], ["goods", "OwnerOption[]", false], ["levelMost", "int", false], ["takers", "int", false], ["packetMax", "int", false], ["prices", "OwnerNumber[]", false], ["limits", "OwnerNumber[]", false], ["rewards", "OwnerNumber[]", false], ["bots", "OwnerNumber[]", false], ["windows", "OwnerWindow[]", false], ["windowOpen", "bool", false], ["fieldsOff", "bool", false], ["fields", "OwnerField[]", false], ["fixedField", "string", true], ["fixedUntil", "ms", true], ["plans", "OwnerPlan[]", false], ["draws", "OwnerDraw[]", false], ["log", "OwnerLog[]", false]] },
  MemberAccount: { kind: 'object', fields: [["playerId", "string", false], ["name", "string", false], ["role", "Role", false], ["username", "string", true], ["enabled", "bool", false], ["self", "bool", false]] },
  MemberDesk: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["members", "MemberAccount[]", false]] },
  MemberAccountRequest: { kind: 'object', fields: [["apiVersion", "int", false], ["requestId", "string", false], ["action", "MemberAccountAction", false], ["playerId", "string", true], ["name", "string", true], ["username", "string", true], ["password", "string", false]] },
  MemberAccountResult: { kind: 'object', fields: [["requestId", "string", false], ["replayed", "bool", false], ["playerId", "string", false], ["desk", "MemberDesk", false]] },
  MemberAccessIntent: { kind: 'object', fields: [["playerId", "string", false], ["enabled", "bool", false]] },
  AuditRequest: { kind: 'object', fields: [["kind", "string", true], ["cursor", "string", true]] },
  AuditEntry: { kind: 'object', fields: [["at", "ms", false], ["who", "string", false], ["kind", "string", false], ["label", "string", false], ["text", "string", false]] },
  AuditPage: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["entries", "AuditEntry[]", false], ["next", "string", true]] },
  ClanSide: { kind: 'object', fields: [["name", "string", false], ["kind", "string", false], ["stage", "string", false], ["pet", "string", true]] },
  ClanFight: { kind: 'object', fields: [["id", "string", false], ["at", "ms", false], ["mode", "string", true], ["size", "int", false], ["attacker", "ClanSide", false], ["defender", "ClanSide", false], ["winner", "int", false], ["knockout", "bool", false], ["replay", "bool", false]] },
  ClanVisit: { kind: 'object', fields: [["at", "ms", false], ["by", "string", false], ["to", "string", false]] },
  ClanTotal: { kind: 'object', fields: [["since", "ms", false], ["sorties", "int", false], ["challenged", "int", false], ["beaten", "int", false]] },
  ClanMember: { kind: 'object', fields: [["playerId", "string", false], ["name", "string", false], ["sortiesToday", "int", false], ["sortiesWeek", "int", false], ["challengedToday", "int", false], ["challengedWeek", "int", false], ["wins", "int", false], ["losses", "int", false], ["total", "ClanTotal", true]] },
  ClanWatch: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["serverTime", "ms", false], ["fights", "ClanFight[]", false], ["visits", "ClanVisit[]", false], ["members", "ClanMember[]", false]] },
  ClanReplayRequest: { kind: 'object', fields: [["id", "string", false]] },
  ClanReplay: { kind: 'object', fields: [["accountScope", "string", false], ["report", "PresentationEvent", false]] },
  RewardPlan: { kind: 'object', fields: [["firstAt", "ms", true], ["everyHours", "int", true], ["times", "int", true], ["days", "int[]", true], ["perDay", "int", true], ["start", "int", true], ["end", "int", true]] },
  PetGiftRevokeIntent: { kind: 'object', fields: [["playerId", "string", false], ["petId", "string", false]] },
  PetOwnerBoostIntent: { kind: 'object', fields: [["playerId", "string", false], ["petId", "string", false], ["stage", "PetStage", true], ["level", "int", true]] },
  PetBattleBanIntent: { kind: 'object', fields: [["playerId", "string", false], ["banned", "bool", false]] },
  PetHealGrantIntent: { kind: 'object', fields: [["playerId", "string", false], ["granted", "bool", false]] },
  PetReviveAllIntent: { kind: 'object', fields: [] },
  PetRevivePlayerIntent: { kind: 'object', fields: [["playerId", "string", false]] },
  PetBattleResetIntent: { kind: 'object', fields: [["playerIds", "string[]", true]] },
  PetPotionPriceIntent: { kind: 'object', fields: [["values", "OwnerValue[]", false]] },
  PetBattleLimitsIntent: { kind: 'object', fields: [["values", "OwnerValue[]", false]] },
  PetBattleRewardsIntent: { kind: 'object', fields: [["values", "OwnerValue[]", false]] },
  PetBotRewardsIntent: { kind: 'object', fields: [["values", "OwnerValue[]", false]] },
  PetWinWindowsIntent: { kind: 'object', fields: [["windows", "OwnerWindow[]", false]] },
  PetFieldsIntent: { kind: 'object', fields: [["enabled", "bool", false], ["weights", "OwnerValue[]", false], ["fixed", "string", true], ["hours", "int", true]] },
  JadeGrantIntent: { kind: 'object', fields: [["playerId", "string", false], ["amount", "int", false], ["reason", "string", false]] },
  RewardGiftIntent: { kind: 'object', fields: [["title", "string", false], ["playerIds", "string[]", false], ["jade", "int", true], ["item", "string", true], ["quantity", "int", true], ["message", "string", true], ["plan", "RewardPlan", true]] },
  RewardLotteryIntent: { kind: 'object', fields: [["title", "string", false], ["playerIds", "string[]", false], ["jade", "int", true], ["item", "string", true], ["quantity", "int", true], ["message", "string", true]] },
  RedPacketSendIntent: { kind: 'object', fields: [["title", "string", true], ["total", "int", false], ["count", "int", false], ["message", "string", true], ["plan", "RewardPlan", true]] },
  RewardPlanControlIntent: { kind: 'object', fields: [["id", "uuid", false], ["operation", "string", false]] },
  RedPacketGrabIntent: { kind: 'object', fields: [["packetId", "uuid", false]] },
  PetHealIntent: { kind: 'object', fields: [["petId", "string", false]] },
  NatureInfo: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["tier", "string", false], ["note", "string", false], ["weight", "int", false]] },
  SupportPlan: { kind: 'object', fields: [["active", "bool", false], ["trained", "int", false], ["goal", "int", false], ["level", "int", false], ["eggs", "int", false], ["granted", "int", false], ["days", "int", false], ["daysNeed", "int", false], ["today", "bool", false], ["paid", "bool", false], ["pending", "int", false], ["pills", "int", false]] },
  PetNatureIntent: { kind: 'object', fields: [["petId", "string", false], ["expectedPrice", "int", false]] },
  PetSupportEggsIntent: { kind: 'object', fields: [] },
  SkillDesign: { kind: 'object', fields: [["replace", "bool", false], ["power", "number", true], ["power5", "number", true], ["heal", "number", true], ["heal5", "number", true], ["drain", "number", true], ["crit", "number", true], ["bonus", "number", true], ["cool", "int", true], ["hits", "int", true], ["pierce", "bool", true], ["status", "string", true], ["turns", "int", true], ["trigger", "string", true], ["threshold", "number", true], ["chance", "number", true]] },
  StudioMove: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["effect", "string", false], ["cool", "int", false], ["basic", "bool", false], ["passive", "bool", false], ["power", "number", true], ["power5", "number", true], ["heal", "number", true], ["heal5", "number", true], ["design", "SkillDesign", true], ["words", "string[]", true]] },
  StudioPet: { kind: 'object', fields: [["kind", "string", false], ["name", "string", false], ["element", "string", false], ["rarity", "PetRarity", true], ["moves", "StudioMove[]", false]] },
  StudioArt: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["element", "string", false], ["active", "bool", false], ["design", "SkillDesign", false], ["words", "string[]", false]] },
  StudioChoice: { kind: 'object', fields: [["id", "string", false], ["name", "string", false], ["needs", "string", true], ["only", "string", true]] },
  StudioTemplate: { kind: 'object', fields: [["name", "string", false], ["design", "SkillDesign", false]] },
  AtlasDesign: { kind: 'object', fields: [["opening", "int", false], ["ward", "number", false], ["burst", "number", false], ["pierce", "number", false], ["immuneHeal", "number", false], ["observe", "bool", false]] },
  SkinDesign: { kind: 'object', fields: [["threshold", "number", false], ["heal", "number", false]] },
  SkillStudio: { kind: 'object', fields: [["accountScope", "string", false], ["revision", "int", false], ["studio", "int", false], ["pets", "StudioPet[]", false], ["arts", "StudioMove[]", false], ["made", "StudioArt[]", false], ["madeMost", "int", false], ["atlas", "AtlasDesign", false], ["atlasChanged", "bool", false], ["skin", "SkinDesign", false], ["skinChanged", "bool", false], ["statuses", "StudioChoice[]", false], ["triggers", "StudioChoice[]", false], ["elements", "string[]", false], ["templates", "StudioTemplate[]", false]] },
  SkillEditIntent: { kind: 'object', fields: [["kind", "string", false], ["skill", "string", false], ["studio", "int", false], ["design", "SkillDesign", true], ["restore", "bool", true]] },
  SkillCraftIntent: { kind: 'object', fields: [["id", "string", true], ["name", "string", false], ["element", "string", false], ["active", "bool", false], ["studio", "int", false], ["design", "SkillDesign", false]] },
  SkillAtlasIntent: { kind: 'object', fields: [["studio", "int", false], ["values", "AtlasDesign", true], ["restore", "bool", true]] },
  SkillSkinIntent: { kind: 'object', fields: [["studio", "int", false], ["values", "SkinDesign", true], ["restore", "bool", true]] },
  CommandIntent: { kind: 'union', tag: "type", variants: { petRename: "PetRenameIntent", petCarry: "PetCarryIntent", petCare: "PetCareIntent", petNest: "PetNestIntent", petHatch: "PetHatchIntent", petStorageSwap: "PetStorageSwapIntent", petLoadout: "PetLoadoutIntent", petLineup: "PetLineupIntent", petEggBuy: "PetEggBuyIntent", petPotionBuy: "PetPotionBuyIntent", petPotion: "PetPotionIntent", petBuff: "PetBuffIntent", petFruitBuy: "PetFruitBuyIntent", petGift: "PetGiftIntent", petClaim: "PetClaimIntent", petNestOut: "PetNestOutIntent", petWarm: "PetWarmIntent", petQuicken: "PetQuickenIntent", petGrow: "PetGrowIntent", petAscend: "PetAscendIntent", petFeed: "PetFeedIntent", petPeachFeed: "PetPeachFeedIntent", petPeachBuy: "PetPeachBuyIntent", petPillBuy: "PetPillBuyIntent", petBreak: "PetBreakIntent", petHide: "PetHideIntent", petSkillUp: "PetSkillUpIntent", petArtLearn: "PetArtLearnIntent", petArtEquip: "PetArtEquipIntent", petWisdomBuy: "PetWisdomBuyIntent", petEggSell: "PetEggSellIntent", petSoulRelease: "PetSoulReleaseIntent", petBattle: "PetBattleIntent", petTurn: "PetTurnIntent", petBotBattle: "PetBotBattleIntent", petBotRefresh: "PetBotRefreshIntent", petDuelMatch: "PetDuelMatchIntent", petDuelLeave: "PetDuelLeaveIntent", petDuelPick: "PetDuelPickIntent", petDuelMove: "PetDuelMoveIntent", petSummon: "PetSummonIntent", petBattleSeen: "PetBattleSeenIntent", petPracticeStart: "PetPracticeStartIntent", petPracticeMove: "PetPracticeMoveIntent", petPracticeLeave: "PetPracticeLeaveIntent", petGiftRevoke: "PetGiftRevokeIntent", petOwnerBoost: "PetOwnerBoostIntent", petBattleBan: "PetBattleBanIntent", petHealGrant: "PetHealGrantIntent", petReviveAll: "PetReviveAllIntent", petRevivePlayer: "PetRevivePlayerIntent", petBattleReset: "PetBattleResetIntent", petPotionPrice: "PetPotionPriceIntent", petBattleLimits: "PetBattleLimitsIntent", petBattleRewards: "PetBattleRewardsIntent", petBotRewards: "PetBotRewardsIntent", petWinWindows: "PetWinWindowsIntent", petFields: "PetFieldsIntent", memberAccess: "MemberAccessIntent", jadeGrant: "JadeGrantIntent", rewardGift: "RewardGiftIntent", rewardLottery: "RewardLotteryIntent", redPacketSend: "RedPacketSendIntent", rewardPlanControl: "RewardPlanControlIntent", redPacketGrab: "RedPacketGrabIntent", petHeal: "PetHealIntent", petNature: "PetNatureIntent", petSupportEggs: "PetSupportEggsIntent", skillEdit: "SkillEditIntent", skillCraft: "SkillCraftIntent", skillAtlas: "SkillAtlasIntent", skillSkin: "SkillSkinIntent" } },
  PresentationEvent: { kind: 'union', tag: "kind", variants: { battle: "BattlePresentation", world: "WorldPresentation" } },
};

/** 校验并拷贝一份白名单对象。strict 拒绝未知字段、未知枚举与分支（服务端出口用）；tolerant 丢弃未知字段、保留未知枚举字符串（客户端读同一主版本的新增内容用）。 */
export function checkContract<K extends keyof ContractTypes>(name: K, value: unknown, mode: 'strict' | 'tolerant' = 'strict'): ContractTypes[K] {
  return checkWith(descriptors, name, value, mode) as ContractTypes[K];
}
/** 按定义的字段顺序输出规范对象，省略未设置的可选字段。JSON.stringify 的结果即双端金样字节。 */
export function encodeContract<K extends keyof ContractTypes>(name: K, value: ContractTypes[K]): unknown {
  return encodeWith(descriptors, name, value);
}
