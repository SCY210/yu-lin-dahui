import { getAppUser } from '../lib/auth';
import { currentSite } from '../lib/site-mode-server';
import AuthPanel from './auth-panel';
import ClubApp from './club-entry';
import BrandLogo from './brand-logo';
import GardenLogo from './garden-logo';
import SiteHandoffGate from './site-handoff-gate';
export const dynamic = 'force-dynamic';
export default async function Page(){
 const [user,site]=await Promise.all([getAppUser(),currentSite()]);
 const garden=site.mode==='garden';
 return <SiteHandoffGate title={garden?'寻灵':undefined} garden={garden}>{user ? <ClubApp site={site}/> : <main className={'welcome'+(garden?' garden-welcome':'')}><div className="brand-lockup">{garden?<GardenLogo/>:<BrandLogo/>}<div className="brand">{garden?<>寻灵<span>灵宠园 · 养灵斗法</span></>:<>羽林大会<span>以球会友 · 一拍一境</span></>}</div></div><AuthPanel garden={garden}/></main>}</SiteHandoffGate>;
}
