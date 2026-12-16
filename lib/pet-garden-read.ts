import type {AppUser} from './auth';
import {gameReads} from './club-games';

// 无绑定或服务不可用时，由已校验登录的路由在本地调用同一个查询。
export function gardenRead(req:Request,user:AppUser){
 return gameReads.garden(user.userId,new URL(req.url).searchParams.get('playerId'));
}
