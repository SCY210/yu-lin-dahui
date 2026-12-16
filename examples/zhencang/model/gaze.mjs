/** 局部眼球上的视线。移动虹膜时补偿角膜曲率，眼睑、虹膜、瞳孔和高光分开控制。 */
export function gaze(s,kid,high,horiz,vert,dilate,spark){
 const {cos,sin,hypot}=Math;
 const H=kid?.995:high?.89:.801,roll=(kid?.076:.357)*s,yaw=.479*s;
 const x=kid?.096:.071,y=kid?.064:.043;
 const baseX=-s*(kid?.009-.007*s:.006),baseY=kid?-.002:.002;
 const dx=(kid?.0151:.0097)*horiz,dy=(kid?.0056:.00345)*vert;
 const localX=dx*cos(roll)+dy*sin(roll),localY=dy*cos(roll)-dx*sin(roll);
 const offX=localX,offY=(kid?.78:.51)*localY;
 const v=(a,b,c)=>{
  const u=a*cos(roll)-b*sin(roll);
  return [u*cos(yaw)+c*sin(yaw),a*sin(roll)+b*cos(roll),c*cos(yaw)-u*sin(yaw)]
 };
 const move=v(offX,offY,.00041-.029*((2*baseX+offX)*offX/(x*x)+.81*(2*baseY+offY)*offY/(y*y)));
 const rot=v(-.04698*offY/(y*y),.058*offX/(x*x),0),a=hypot(...rot),w=sin(a*.5)/(a||1);
 const light=v((kid?.0043:.0029)*spark-dx*.29,-dy*.33,.0016);
 return {move:move.map(f=>H*f),q:[...rot.map(f=>f*w),cos(a*.5)],pupil:[dilate,dilate,1],light:light.map(f=>f*H)}
}
