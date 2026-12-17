import {natureOf,type NatureId} from './pet-natures';
import {isGuest} from './guests';
import {carriedOwnPet,countedGames,hatchProgress,heldBy,isHiddenPet,petStage} from './pets';
import {petInfo,petLevelOf} from './pet-catalog';
import {activeCapture,captureEnd} from './pet-capture-rules';
import {hpRate,isWounded,petHp} from './pet-battle';
import type {RealmLedger} from './realm-rating';
import {fail,type Account,type State} from './types';

/** 光顾灵宠园 (docs/PETS.md): what any member sees when looking round another member's 灵宠园: every pet with its name,
 * stage, 气血 and record, which one is carried, which are away in 羁押 and the pets held there; and every egg with its
 * kind and how far it has hatched, the one in the nest first. Nothing here changes a record; playing with a visited pet
 * gives no affinity and an egg cannot be warmed (public/lingchong/stage.html visitor mode). */
const formal=(s:State,id:string)=>{const p=s.players.find(x=>x.id===id);return p?.enabled&&!isGuest(s,p.id)&&s.accounts.some(x=>x.playerId===p.id)?p:undefined};
export function petGardenView(s:State,a:Account,playerId:string,ledger:RealmLedger,now:number){
 if(!formal(s,a.playerId))fail('403: 只有已启用的正式球友可以光顾灵宠园');
 const p=formal(s,playerId);if(!p)fail('这位球友没有灵宠园');
 const h=p.pets,games=countedGames(s,ledger.byPlayer.get(p.id)),carried=carriedOwnPet(h,now)?.id,names=new Map(s.players.map(x=>[x.id,x.name]));
 // 隐藏: pets the owner of the club or a 副宗主 keeps out of sight are not shown to anyone else
 const shown=(h?.items??[]).filter(x=>p.id===a.playerId||!isHiddenPet(s,p.id,x)),hatched=shown.filter(x=>x.hatchedAt);
 const pets=hatched.map(pet=>{const cap=activeCapture(pet,now),hp=petHp(pet,h,games,now,hpRate(s));
  return {id:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',stage:petStage(pet),level:petLevelOf(pet),hp:hp.hp,max:hp.max,wins:pet.wins??0,losses:pet.losses??0,
   carried:pet.id===carried,wounded:isWounded(pet,hp),away:cap?{byId:cap.by,byName:names.get(cap.by)??'',left:captureEnd(pet,cap).at-now}:null,hatch:0,inNest:false,nature:natureOf(pet) as NatureId|undefined}})
  .sort((x,y)=>Number(y.carried)-Number(x.carried)||y.level-x.level);
 const eggs=shown.filter(x=>!x.hatchedAt).map(pet=>({id:pet.id,kind:pet.kind,name:'',stage:petStage(pet),level:1,hp:0,max:0,wins:0,losses:0,carried:false,wounded:false,away:null,
  hatch:hatchProgress(pet,games,now),inNest:h?.nest===pet.id,nature:undefined as NatureId|undefined})).sort((x,y)=>Number(y.inNest)-Number(x.inNest));
 const held=heldBy(s,p.id,now).map(({owner,pet,cap})=>({petId:pet.id,kind:pet.kind,name:pet.name??petInfo(pet.kind)?.name??'',stage:petStage(pet),ownerId:owner.id,ownerName:owner.name,left:captureEnd(pet,cap).at-now}));
 return {playerId:p.id,name:p.name,self:p.id===a.playerId,pets:[...pets,...eggs],eggs:eggs.length,held};
}
export type PetGardenView=ReturnType<typeof petGardenView>;
