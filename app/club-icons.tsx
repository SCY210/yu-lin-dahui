/** Small line icons drawn in the same style as lucide (24-unit box, round 2px strokes, currentColor), for things lucide
 * has no icon for. 储物戒: a ring with a gem on top. 灵兽园: a paw print under a little spirit wisp, inside a seal circle. */
type IconProps={size?:number;className?:string};
const base=(size:number)=>({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'aria-hidden':true});

export function RingIcon({size=20,className}:IconProps){
 return <svg {...base(size)} className={className}><circle cx="12" cy="15" r="6"/><path d="M9.4 6.2 10.8 4h2.4l1.4 2.2L12 9z"/><path d="M9.4 6.2h5.2"/></svg>;
}

export function PetParkLogo({size=22,className}:IconProps){
 return <svg {...base(size)} className={className}>
  <circle cx="12" cy="12" r="10.2"/>
  <path d="M12 17.6c-2.3 0-3.9-1-3.9-2.5 0-1.6 1.7-3.4 3.9-3.4s3.9 1.8 3.9 3.4c0 1.5-1.6 2.5-3.9 2.5z" fill="currentColor" stroke="none"/>
  <circle cx="7.6" cy="10.6" r="1.25" fill="currentColor" stroke="none"/><circle cx="10.2" cy="8.3" r="1.25" fill="currentColor" stroke="none"/>
  <circle cx="13.8" cy="8.3" r="1.25" fill="currentColor" stroke="none"/><circle cx="16.4" cy="10.6" r="1.25" fill="currentColor" stroke="none"/>
  <path d="M11 5.2c.4-.9 1.6-1.2 2.3-.5" strokeWidth={1.4}/>
 </svg>;
}
