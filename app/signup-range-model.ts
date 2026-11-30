import type {Event} from '../lib/domain/types';
import type {ClubData} from '../lib/contracts/club';
import {bookingCapacity,bookingOpenings,bookingRows} from '../lib/domain/booking-signups';
import type {RangeSpec} from './form-fields';

type Data=Pick<ClubData,'registrations'>;
type Court=ClubData['bookings'][number];
const hour=3600000;
/** 接龙时间条按 2 小时调整，从场地开始时间算起；场地结束时间总是可选（docs/court-signup.md）。 */
export const SIGNUP_STEP=2*hour;

/** The times one end of the slider can stop at: the court's start, every step after it, and the court's end. */
export function rangeCuts(spec:Pick<RangeSpec,'start'|'end'|'step'>){
 const cuts=[spec.start];for(let t=spec.start+spec.step;t<spec.end;t+=spec.step)cuts.push(t);cuts.push(spec.end);return cuts;
}
/** A signup on the slider: each end at its nearest stop, at least one stop apart. Missing or outside times mean the
 * whole court. */
export function snapRange(spec:RangeSpec,arrival?:number|string|null,departure?:number|string|null):[number,number]{
 const cuts=rangeCuts(spec),last=cuts.length-1,near=(t:number)=>cuts.reduce((best,c,i)=>Math.abs(c-t)<Math.abs(cuts[best]-t)?i:best,0);
 const a0=typeof arrival==='number'&&arrival>=spec.start&&arrival<spec.end?near(arrival):0;
 const z0=typeof departure==='number'&&departure>spec.start&&departure<=spec.end?near(departure):last;
 const a=Math.min(a0,last-1);return [a,Math.max(z0,a+1)];
}
/** The stretches of a court with no place left: everything between the openings. */
export function fullStretches(openings:{start:number;end:number}[],start:number,end:number){
 const out:{start:number;end:number}[]=[];let t=start;
 for(const o of [...openings].sort((x,y)=>x.start-y.start)){if(o.start>t)out.push({start:t,end:o.start});t=Math.max(t,o.end)}
 if(t<end)out.push({start:t,end});
 return out;
}
/** The slider for signing up on one court: full stretches leave out the player's own signup, which an edit replaces. */
export function signupRangeSpec(e:Event,data:Data,b:Court,playerId?:string):RangeSpec{
 const rows=bookingRows(data as never,b.id).filter(r=>r.playerId!==playerId);
 return {start:b.start,end:b.end,step:SIGNUP_STEP,full:fullStretches(bookingOpenings(rows,b.start,b.end,bookingCapacity(b as never,e)),b.start,b.end)};
}
/** The signup times a slider shows for a saved or default value. */
export function snappedTimes(spec:RangeSpec,arrival?:number,departure?:number){
 const cuts=rangeCuts(spec),[a,z]=snapRange(spec,arrival,departure);return {arrival:cuts[a],departure:cuts[z]};
}
