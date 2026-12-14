import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {PetBattleSection,PetOwnerTools} from '../../app/pet-battle';
import {Forms,type Form} from '../../app/ui';
import {fixtureData} from './treasure-shop-preview';
function Preview(){
 const [data,setData]=useState(()=>fixtureData(location.search?'member':'owner')),[form,setForm]=useState<Form|null>(null);
 const save=async(action:string,payload:{coins:number})=>{
  if(action!=='petWeeklyReward')throw Error('Unsupported synthetic action');
  setData(old=>{const next=structuredClone(old),pets=next.treasureShop.pets;pets.weeklyRewardCoins=payload.coins;if(pets.weeklyTrial&&!pets.weeklyTrial.cleared)pets.weeklyTrial.rewardCoins=payload.coins;return next});
  setForm(null);
 };
 const open:Parameters<typeof PetOwnerTools>[0]['open']=(title,action,values,fields,convert,description)=>setForm({title,action,values,fields,convert,description});
 return <main className="shell"><PetOwnerTools data={data} busy={false} open={open}/><PetBattleSection data={data} busy={false} open={open} run={async()=>{throw Error('No actual game state')}}/><Forms form={form} setForm={setForm} danger={null} setDanger={()=>{}} busy={false} action={save}/></main>;
}
createRoot(document.getElementById('root')!).render(<Preview/>);
