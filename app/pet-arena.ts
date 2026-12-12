import {petInfo} from '../lib/domain/pet-catalog';

/** 五行 → the letter the arena page (public/lingchong/arena.html) reads for a pet's move effects. */
const elementCode:Record<string,string>={'火':'f','水':'w','雷':'t','风':'a','土':'e','圣':'h'};
const codeOf=(kind:string)=>elementCode[petInfo(kind)?.element?.[0]??'']??'h';

/** The 3D arena for two pets, each with its stage and 五行 (2026-12-13: the move effects are drawn in its colour). */
export function arenaSrc(a:{kind:string;stage:string},b:{kind:string;stage:string}){
 return `/lingchong/arena.html?a=${a.kind}&as=${a.stage}&b=${b.kind}&bs=${b.stage}&ea=${codeOf(a.kind)}&eb=${codeOf(b.kind)}`;
}
/** What the arena needs to know about a step's hits: 会心 (a bigger hit and the camera shakes) and how many landed. */
export function hitFacts(hits:readonly {crit?:boolean;miss?:boolean;immune?:boolean}[]|undefined){
 const all=hits??[],landed=all.filter(h=>!h.miss&&!h.immune).length;
 return {crit:all.some(h=>h.crit),n:landed||all.length};
}
