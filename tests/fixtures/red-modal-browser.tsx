import {createRoot} from 'react-dom/client';
import ClubEntry from '../../app/club-entry';
import {fixtureData} from './treasure-shop-preview';
import type {ClubData} from '../../lib/contracts/club';
const data=fixtureData('member');
Object.assign(data.me,{giftNotices:[],bonuses:[],bonusNotices:[]});
const now=Date.now();
const mine=data.players.find(p=>p.id===data.me.playerId)!;
Object.assign(mine,{profile:{gender:'male',phone:'+34600000000'}});
const battle=data.treasureShop.pets.battle;
Object.assign(battle,{unseen:1,battles:[{side:1,winner:0,id:'test-defense',at:now,knockout:false,defender:{name:'虚构宠',kind:'water'},attacker:{name:'虚构敌',kind:'fire'},attackerName:'虚构访客'}]});
const packet={id:'fixture-packet',title:'虚构红包',total:8,count:1,grabs:[],left:1,at:now,until:now+600000,open:true,canGrab:true};
let arrive=!location.search.includes('late'),seen=0;
Object.assign(window,{mockRedArrive:()=>{arrive=true;window.dispatchEvent(new Event('yulin:club-stale'));document.dispatchEvent(new Event('visibilitychange'));},mockRedSeen:()=>seen});
const send=window.fetch;
window.fetch=async (input,init)=>{
 const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.origin);
 if(url.pathname!=='/api/club')return send(input,init);
 if(init?.method==='POST'){
  const req=JSON.parse(String(init.body));
  if(req.action==='petBattleSeen'){seen++;battle.unseen=0;}
  return Response.json({ok:true});
 }
 return Response.json({...data,redPackets:arrive?[packet]:[]} as unknown as ClubData);
};
createRoot(document.getElementById('root')!).render(<ClubEntry/>);
