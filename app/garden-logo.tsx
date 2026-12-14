/** 灵宠园的标志（2026-12-14 宗主）：进了灵宠园顶上换成灵蛋和爪印，节日装饰照样挂在 .brand-logo 上。 */
export default function GardenLogo(){
 // 小图标，和 brand-logo.tsx 一样用普通 img（SVG 不需要 next/image 再压缩）。
 return <span className="brand-logo garden-logo" aria-hidden="true">
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img src="/brand/garden-v1.svg" width={48} height={48} alt=""/>
 </span>;
}
