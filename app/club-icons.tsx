/** Small line icons drawn in the same style as lucide (24-unit box, round 2px strokes, currentColor), for things lucide
 * has no icon for. 储物戒: a ring with a gem on top. */
type IconProps={size?:number;className?:string};
const base=(size:number)=>({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'aria-hidden':true});

export function RingIcon({size=20,className}:IconProps){
 return <svg {...base(size)} className={className}><circle cx="12" cy="15" r="6"/><path d="M9.4 6.2 10.8 4h2.4l1.4 2.2L12 9z"/><path d="M9.4 6.2h5.2"/></svg>;
}

