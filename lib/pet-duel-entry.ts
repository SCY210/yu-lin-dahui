import type {AppUser} from './auth';
import type {DuelEntry,DuelInput} from './club-services/games';
import {gameReads} from './club-games';
import {duelViaClubReader} from './club-reader';

// 房间在资格校验完成后才签票。旧对象或传输失败时只重做资格检查。
export async function duelEntry(user:AppUser,input:DuelInput):Promise<DuelEntry|Response>{
 return await duelViaClubReader(user.userId,input)??await gameReads.duel(user.userId,input);
}
