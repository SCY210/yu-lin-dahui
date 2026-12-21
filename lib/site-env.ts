import {env} from 'cloudflare:workers';

/** 站点模式的三个变量（docs/GARDEN_SITE.md）。单独放一个文件：登录接口只要它，不要引入 next/headers。 */
export type SiteEnv={YULIN_APP_MODE?:string;YULIN_GARDEN_ORIGIN?:string;YULIN_CLUB_ORIGIN?:string};
export function siteEnv():SiteEnv{return env as unknown as SiteEnv}
