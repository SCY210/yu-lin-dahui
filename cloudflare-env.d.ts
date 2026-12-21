declare namespace Cloudflare {
  interface Env {
    MIGRATION_EXPORT_TOKEN?: string;
    MIGRATION_EXPORT_EXPIRES_AT?: string;
    YULIN_HOSTING_PROVIDER?: "cloudflare";
    YULIN_RELEASE_CHANNEL?: "private";
    /** 灵宠园站（竖屏《寻灵》）设为 garden；不设就是羽林大会（docs/GARDEN_SITE.md）。 */
    YULIN_APP_MODE?: "garden";
    /** 羽林大会上配：灵宠园站的地址，点灵宠园带着登录跳过去。 */
    YULIN_GARDEN_ORIGIN?: string;
    /** 灵宠园站上配：回羽林大会的地址。 */
    YULIN_CLUB_ORIGIN?: string;
    CF_VERSION_METADATA?: {id:string;timestamp:string;tag?:string};
    PROFILE_GENDER_ONLY_PLAYER_IDS?: string;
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
