'use client';
import {useMemo} from 'react';
import type {DuelState} from '../lib/domain/pet-duel-rules';
import {duelStepText} from '../lib/client/pet-duel';
import './pet-fight.css';

/** 对战记录（宗主 2026-12-16）：打的时候只看战斗画面，记录收起来；打完或回放结束后点「查看对战记录」再看整场每一步。 */
export function LogToggle({open,toggle}:{open:boolean;toggle:()=>void}){
 return <button type="button" className="ghost pd-log-toggle" aria-expanded={open} onClick={toggle}>{open?'收起对战记录':'查看对战记录'}</button>;
}
/** 整场每一步，按出手先后排；自己这边的在左侧标出。 */
export function DuelLog({st,you,names}:{st:DuelState;you:0|1;names:[string,string]}){
 const pets=useMemo(()=>[st.sides[0].pets.map(p=>({name:p.name,kind:p.f.kind})),st.sides[1].pets.map(p=>({name:p.name,kind:p.f.kind}))] as [{name:string;kind:string}[],{name:string;kind:string}[]],[st]);
 return <ol className="pd-log" aria-label="对战记录">{st.steps.map(x=><li key={x.n} className={x.by===you?'mine':undefined}>{duelStepText(x,you,names,pets)}</li>)}</ol>;
}
