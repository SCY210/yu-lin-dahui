// 只用于可信进程或服务绑定。浏览器的身份头、Cookie 和请求类型不直接转发。
export type ClubReadKind='club'|'raid'|'garden';
export const userHeader='X-Club-Reader-User',kindHeader='X-Club-Reader-Kind';
export const writerHeader='X-Club-Writer',duelHeader='X-Club-Duel-Entry';
export const duelEntryKind='duel-entry',rewardSweepKind='reward-schedule-sweep',warmKind='warm';
export type Transport=(request:Request)=>Promise<Response>;
export type ReaderTargets={club:Transport;games:Transport};

// 导出由已验证登录的外层路由处理，内部读取服务不提供导出。
export const isClubExport=(url:URL)=>url.searchParams.get('export')==='1'||url.searchParams.has('noticeExport');
