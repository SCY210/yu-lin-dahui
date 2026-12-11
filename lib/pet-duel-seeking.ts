import {env} from 'cloudflare:workers';

/** 匹配期间不能被揍 (2026-12-11, 宗主): whether a member is waiting in the duel lobby (lib/pet-duel-lobby.ts) right now.
 * 出征 asks before it lets anyone attack them. No lobby, or no answer, counts as not waiting: 出征 is never stuck on it. */
export async function seekingDuel(playerId:string){
 const ns=(env as Cloudflare.Env).PET_DUEL_LOBBY;if(!ns||!playerId)return false;
 try{
  const r=await ns.get(ns.idFromName('lobby')).fetch('https://pet-duel-lobby/seeking',{method:'POST',body:JSON.stringify({playerId})});
  return r.ok&&(await r.json() as {seeking?:boolean}).seeking===true;
 }catch{return false}
}
