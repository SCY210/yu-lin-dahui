import type {AppUser} from './auth';
import {gameReads} from './club-games';

export function raidRead(user:AppUser){
 return gameReads.raid(user.userId);
}
