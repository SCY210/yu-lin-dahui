import {env} from 'cloudflare:workers';
import {headers} from 'next/headers';
import {siteInfoFrom,type SiteInfo} from './site-mode';

type SiteEnv={YULIN_APP_MODE?:string;YULIN_GARDEN_ORIGIN?:string;YULIN_CLUB_ORIGIN?:string};

export function siteEnv():SiteEnv{return env as unknown as SiteEnv}
export const gardenSite=()=>siteEnv().YULIN_APP_MODE==='garden';

/** 页面用：本站是哪种入口、另一个站在哪里。 */
export async function currentSite():Promise<SiteInfo>{
 const h=await headers(),host=h.get('host');
 const proto=h.get('x-forwarded-proto')??(host?.startsWith('127.0.0.1')||host?.startsWith('localhost')?'http':'https');
 return siteInfoFrom(siteEnv(),host?proto+'://'+host:undefined);
}
