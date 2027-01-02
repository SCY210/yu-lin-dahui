import {env} from 'cloudflare:workers';
import type {AppUser} from './auth';
import type {ClubWriteBody} from './club-write';
import type {DuelInput} from './club-services/games';
import {createReaderClient} from './club-services/client';
import type {ClubReadKind,Transport} from './club-services/protocol';

type ReaderBinding=NonNullable<Cloudflare.Env['CLUB_READER']>;

// 当前两个服务沿用同一常驻对象和快照。替换 games 只影响游戏读取，写入与奖励始终同路。
function client(ns:ReaderBinding){
 const send:Transport=async request=>ns.get(ns.idFromName('club')).fetch(request);
 return createReaderClient({club:send,games:send});
}

async function viaReader<T>(call:(reader:ReturnType<typeof client>)=>Promise<T>):Promise<T|null>{
 const ns=(env as Cloudflare.Env).CLUB_READER;
 // 灵宠园站借用羽林大会的读写对象，自己绝不直接写库，免得出现第二个写入方（docs/GARDEN_SITE.md）。
 const borrowed=(env as {YULIN_APP_MODE?:string}).YULIN_APP_MODE==='garden';
 if(!ns){if(borrowed)throw new Error('Club reader binding missing on garden site');return null}
 try{return await call(client(ns))}
 catch(error){
  if(borrowed)throw error;
  console.warn('Club reader unavailable; handling request in Worker');return null;
 }
}

export function readViaClubReader(kind:ClubReadKind,req:Request,user:AppUser){
 return viaReader(c=>c.read(kind,req,user));
}
export function writeViaClubReader(user:AppUser,body:ClubWriteBody,req:Request){
 // 回退时复用原账号和请求编号，已经提交的写入只返回重复回执。
 return viaReader(c=>c.write(user,body,req));
}
export function duelViaClubReader(userId:string,input:DuelInput){
 return viaReader(c=>c.duel(userId,input));
}
/** 有人打开网页时先叫醒常驻对象，等页面来要资料时多半已经读好（docs/PERFORMANCE_BUDGET.md）。 */
export async function warmClubReader(user:AppUser){
 const ns=(env as Cloudflare.Env).CLUB_READER;
 if(ns)try{await client(ns).warm(user)}catch{/* 随后的正常读取照旧 */}
}
export function sweepViaClubReader(ns:ReaderBinding){
 return client(ns).sweep();
}
