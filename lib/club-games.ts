import {createGameReads} from './club-services/games';
import {clubReadVersion} from './store';
import {loadClubState} from './club-maintenance';

export const gameReads=createGameReads({
 async hasMember(userId){
  const version=await clubReadVersion(userId);
  return version.settings.initialized&&!!version.account;
 },
 // 目前所有游戏查询仍读取同一份经维护的快照，不为各模块分别整读数据库。
 snapshot:()=>loadClubState({incremental:true,shared:true}),
});
