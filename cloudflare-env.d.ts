declare namespace Cloudflare {
  interface Env {
    MIGRATION_EXPORT_TOKEN?: string;
    MIGRATION_EXPORT_EXPIRES_AT?: string;
    YULIN_HOSTING_PROVIDER?: "cloudflare";
    YULIN_RELEASE_CHANNEL?: "private";
    CF_VERSION_METADATA?: {id:string;timestamp:string;tag?:string};
    PROFILE_GENDER_ONLY_PLAYER_IDS?: string;
    /** 《寻灵》能登录的账号（登录名）。不设就是关闭 (lib/xunling/entry.ts)。 */
    XUNLING_USERS?: string;
    /** 《寻灵》里还能操作的账号；不在这里的只能看。 */
    XUNLING_WRITERS?: string;
    /** 游戏页面所在的网址，跨站时才需要。 */
    XUNLING_ORIGINS?: string;
    DB?: D1Database;
    /** 灵宠约战的对战房间 (lib/pet-duel-room.ts). */
    PET_DUEL?: DurableObjectNamespace<import('./lib/pet-duel-room').PetDuelRoom>;
    /** 约战匹配大厅 (lib/pet-duel-lobby.ts). */
    PET_DUEL_LOBBY?: DurableObjectNamespace<import('./lib/pet-duel-lobby').PetDuelLobby>;
    /** 灵园争霸：一桌一个房间，另有名叫 hall 的列表 (lib/lingyuan-room.ts). */
    LINGYUAN?: DurableObjectNamespace<import('./lib/lingyuan-room').LingyuanRoom>;
    /** 宗门读取：全宗门共用一个常驻的读取对象 (lib/club-reader.ts)。 */
    CLUB_READER?: DurableObjectNamespace<import('./lib/club-reader-object').ClubReader>;
    BUCKET?: R2Bucket;
    IMAGES?: ImagesBinding;
    PUSH_VAPID_PUBLIC_KEY?: string;
    PUSH_VAPID_PRIVATE_KEY?: string;
    PUSH_VAPID_SUBJECT?: string;
  }
}
