import {fmt} from './form-fields';
import './alias-note.css';

/** 化名符 (lib/domain/alias.ts): the real name, small, next to a name in force, so nobody is fooled for long. */
export default function AliasNote({p,className=''}:{p?:{trueName?:string;aliasEnd?:number}|null;className?:string}){
 if(!p?.trueName)return null;
 return <small className={('alias-note '+className).trim()} title={p.aliasEnd?'化名至 '+fmt(p.aliasEnd):undefined}>原名 {p.trueName}</small>;
}
