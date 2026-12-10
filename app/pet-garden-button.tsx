'use client';
import {lazy,useState} from 'react';
import Deferred from './deferred';
import type {CardContext} from './match-card';
const PetGardenDialog=lazy(()=>import('./pet-garden'));

/** 光顾灵宠园 from a member's profile; the dialog and its 3D stage load only when opened. */
export default function PetGardenButton({playerId,name,ctx}:{playerId:string;name:string;ctx:Pick<CardContext,'data'|'open'|'busy'>&Partial<Pick<CardContext,'send'>>}){
 const [open,setOpen]=useState(false);
 return <><button type="button" className="ghost pp-garden" aria-haspopup="dialog" aria-label={'光顾'+name+'的灵宠园'} onClick={()=>setOpen(true)}>光顾灵宠园</button>
  {open&&<Deferred><PetGardenDialog key={playerId} playerId={playerId} ctx={{...ctx,visit:ctx.send&&(id=>ctx.send!('petVisit',{playerId:id}))}} onClose={()=>setOpen(false)}/></Deferred>}</>;
}
