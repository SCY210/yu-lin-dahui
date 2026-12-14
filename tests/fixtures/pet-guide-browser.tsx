import React from 'react';
import {createRoot} from 'react-dom/client';
import {PetHome} from '../../app/pet-home';
import type {ClubData} from '../../lib/contracts/club';

const data={treasureShop:{balance:0,pets:{
 items:[],storage:[],waiting:[],canClaim:true,nest:null,quicken:{name:'催灵火',price:200,held:0},
 eggOdds:[{kind:'qing',chance:1}],warmedToday:false,giftKinds:[],
}}} as unknown as ClubData;
createRoot(document.getElementById('root')!).render(<main className="shell"><h1>灵宠园</h1>
 <PetHome data={data} open={()=>{throw Error('教程不应该打开游戏操作')}} run={async()=>{throw Error('教程不应该改游戏状态')}}/>
 <nav className="bottom-nav"><button type="button">首页</button></nav>
</main>);
