import {isGuest} from './guests';
import {carriedOwnPet,countedGames,heldBy,petStage} from './pets';
import {petInfo,petLevel} from './pet-catalog';
import {activeCapture,captureEnd} from './pet-capture-rules';
import {isWounded,petHp} from './pet-battle';
import type {RealmLedger} from './realm-rating';
import {fail,type Account,type State} from './types';

/** 光顾灵宠园 (docs/PETS.md): what any member sees when looking round another member's 灵宠园: every hatched pet with
 * its name, stage, 气血 and record, which one is carried, which are away in 羁押 and the pets held there. Eggs are only
 * counted. Nothing here changes a record; playing with a visited pet gives no affinity (public/lingchong/stage.html). */
const formal=(s:State,id:string)=>{const p=s.players.find(x=>x.id===id);return p?.enabled&&!isGuest(s,p.id)&&s.accounts.some(x=>x.playerId===p.id)?p:undefined};
export function petGardenView(s:State,a:Account,playerId:string,ledger:RealmLedger,now:number){
 if(!formal(s,a.playerId))fail('403: 只有已启用的正式球友可以光顾灵宠园');
 const p=formal(s,playerId);if(!p)fail('这位球友没有灵宠园');
 const h=p.pets,games=countedGames(s,ledger.byPlayer.get(p.id)),carried=carriedOwnPet(h,now)?.id,names=new Map(s.players.map(x=>[x.id,x.name]));
 const hatched=(h?.items??[]).filter(x=>x.hatchedAt);
 const pets=hatched.map(pet=>{const cap=activeCapture(pet,now),hp=petHp(pet,h,games,now);
  return {id:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',stage:petStage(pet),level:petLevel(pet.affinity),hp:hp.hp,max:hp.max,wins:pet.wins??0,losses:pet.losses??0,
   carried:pet.id===carried,wounded:isWounded(s,p.id,pet,now),away:cap?{byId:cap.by,byName:names.get(cap.by)??'',left:captureEnd(pet,cap).at-now}:null}})
  .sort((x,y)=>Number(y.carried)-Number(x.carried)||y.level-x.level);
 const held=heldBy(s,p.id,now).map(({owner,pet,cap})=>({petId:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',stage:petStage(pet),ownerId:owner.id,ownerName:owner.name,left:captureEnd(pet,cap).at-now}));
 return {playerId:p.id,name:p.name,self:p.id===a.playerId,pets,eggs:(h?.items.length??0)-hatched.length,held};
}
export type PetGardenView=ReturnType<typeof petGardenView>;
