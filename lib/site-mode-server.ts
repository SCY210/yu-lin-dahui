import {headers} from 'next/headers';
import {siteInfoFrom,type SiteInfo} from './site-mode';
import {siteEnv} from './site-env';

/** 页面用：本站是哪种入口、另一个站在哪里（docs/GARDEN_SITE.md）。 */
export async function currentSite():Promise<SiteInfo>{
 const h=await headers(),host=h.get('host');
 const proto=h.get('x-forwarded-proto')??(host?.startsWith('127.0.0.1')||host?.startsWith('localhost')?'http':'https');
 return siteInfoFrom(siteEnv(),host?proto+'://'+host:undefined);
}
