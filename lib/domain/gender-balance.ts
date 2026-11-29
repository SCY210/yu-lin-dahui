import type {State} from './types';

/** A woman is protected when both men of the opposing pair are at least this much stronger (修为 / grouping rating). */
export const genderGapPoints=150;
/** Two women may face two men only when both women are at least two realms (300 points) above both men. */
export const womenPairGapPoints=2*genderGapPoints;
/** A mixed pair may face two women only when its man is at most this much above the average of the three women. */
export const mixedManGapPoints=50;

/** Only players who declared themselves female are protected; everyone else (male, other, undisclosed or unset)
 * counts as a man for this rule, as the club owner decided. Friends brought to one activity have no profile; they
 * give their gender when they are signed up (`guestGender`). */
export function isFemale(s:Pick<State,'players'>,id:string){const p=s.players.find(p=>p.id===id);return (p?.profile?.gender??p?.guestGender)==='female'}

/** In doubles, two teams with the same number of women have the same category. */
export function doublesTypeMismatch(a:string[],b:string[],female:(id:string)=>boolean){
 if(a.length!==2||b.length!==2)return 0;
 return Number(a.filter(female).length!==b.filter(female).length);
}

/** Doubles line-ups to avoid, counted per woman so the optimiser can prefer splits with none:
 * - a pair of men facing a pair of women, unless both women are at least `womenPairGapPoints` above both men;
 * - a pair of men facing a team with a woman whose rating is at least `genderGapPoints` below both of them;
 * - a mixed pair facing a pair of women when its man is more than `mixedManGapPoints` above the average of the three
 *   women (requested by the club in November 2026; counted once).
 * Two men and two women can therefore always be split into two mixed pairs instead. Strong women against weaker
 * men in mixed pairs are fine. Singles and incomplete teams never count. */
export function genderMismatches(s:Pick<State,'players'>,a:string[],b:string[],rating:(id:string)=>number){
 if(a.length!==2||b.length!==2)return 0;
 const against=(men:string[],other:string[])=>{
  if(men.some(id=>isFemale(s,id)))return 0;
  if(other.every(id=>isFemale(s,id)))return other.every(w=>men.every(m=>rating(w)-rating(m)>=womenPairGapPoints))?0:other.length;
  return other.filter(id=>isFemale(s,id)&&men.every(m=>rating(m)-rating(id)>=genderGapPoints)).length;
 };
 const mixedAgainstWomen=(mixed:string[],women:string[])=>{
  const man=mixed.filter(id=>!isFemale(s,id));
  if(man.length!==1||!women.every(id=>isFemale(s,id)))return 0;
  const average=[...mixed.filter(id=>isFemale(s,id)),...women].reduce((sum,id)=>sum+rating(id),0)/3;
  return rating(man[0])-average>mixedManGapPoints?1:0;
 };
 return against(a,b)+against(b,a)+mixedAgainstWomen(a,b)+mixedAgainstWomen(b,a);
}

/** One-court planned schedules (docs/MATCH_GROUPING.md, 一片场的预排): the only gender rule there is that a pair of men
 * never faces a pair of women, unless both women are at least `womenPairGapPoints` above both men. The club asked for
 * this on 2026-11-29: with few players the other protections kept the same pairs together all evening. */
export function menPairVsWomenPair(s:Pick<State,'players'>,a:string[],b:string[],rating:(id:string)=>number){
 if(a.length!==2||b.length!==2)return 0;
 const women=(team:string[])=>team.every(id=>isFemale(s,id)),men=(team:string[])=>team.every(id=>!isFemale(s,id));
 const clash=(m:string[],w:string[])=>men(m)&&women(w)&&!w.every(x=>m.every(y=>rating(x)-rating(y)>=womenPairGapPoints));
 return clash(a,b)||clash(b,a)?1:0;
}
