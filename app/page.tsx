import { getAppUser } from '../lib/auth';
import { currentSite } from '../lib/site-mode-server';
import AuthPanel from './auth-panel';
import ClubApp from './club-entry';
import BrandLogo from './brand-logo';
import SiteHandoffGate from './site-handoff-gate';
export const dynamic = 'force-dynamic';
export default async function Page(){
 const [user,site]=await Promise.all([getAppUser(),currentSite()]);
 // 灵宠园（竖屏《寻灵》）已从羽林大会拆出，在私有仓库 xunling-web（2026-12-21）；这里只有约场。
 return <SiteHandoffGate>{user ? <ClubApp site={site}/> : <main className="welcome"><div className="brand-lockup"><BrandLogo/><div className="brand">羽林大会<span>以球会友 · 一拍一境</span></div></div><AuthPanel/></main>}</SiteHandoffGate>;
}
