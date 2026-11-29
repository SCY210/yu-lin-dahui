/** Shared by the festive seasons (docs/CHRISTMAS.md, docs/SPRING_FESTIVAL.md): the day in Madrid and the preview date.
 * Decoration only, nothing is stored. */
const madrid=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'numeric',day:'numeric'});

/** The calendar day at `now` in Madrid. */
export function madridDate(now:number){
 const parts=madrid.formatToParts(new Date(now)),get=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
 return {year:get('year'),month:get('month'),day:get('day')};
}

/** Whole days from one calendar day to another. */
export function daysBetween(a:{year:number;month:number;day:number},b:{year:number;month:number;day:number}){
 return Math.round((Date.UTC(b.year,b.month-1,b.day)-Date.UTC(a.year,a.month-1,a.day))/86400000);
}

/** The time a preview asks for: `?festive=2027-02-06` (or the older `?xmas=`) shows that day at noon in Madrid, `on`
 * shows 1 December of this year, anything else none. Lets the organisers look at the decorations ahead of time. */
export function festivePreviewTime(value:string|null|undefined,now:number):number|null{
 if(!value)return null;
 if(value==='on')return Date.UTC(new Date(now).getUTCFullYear(),11,1,11);
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 return m?Date.UTC(+m[1],+m[2]-1,+m[3],11):null;
}
