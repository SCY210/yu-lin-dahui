import {after} from 'next/server';
import { getAppUser } from '../lib/auth';
import {warmClubReader} from '../lib/club-reader';
import {earlyReadScript} from '../lib/client/early-read';
import AuthPanel from './auth-panel';
import ClubApp from './club-entry';
import BrandLogo from './brand-logo';
export const dynamic = 'force-dynamic';
export default async function Page(){
 const user=await getAppUser();
 // 网页还在下载时先叫醒读取服务，不耽误这次响应。
 if(user)after(warmClubReader(user));
 // 灵宠园（竖屏《寻灵》）已从羽林大会拆出，在私有仓库 xunling-web（2026-12-21）；这里只有约场。
 return user ? <><script dangerouslySetInnerHTML={{__html:earlyReadScript()}}/><ClubApp/></> : <main className="welcome"><div className="brand-lockup"><BrandLogo/><div className="brand">羽林大会<span>以球会友 · 一拍一境</span></div></div><AuthPanel/></main>;
}
