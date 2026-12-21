/** 灵宠园站（竖屏《寻灵》）自己的名字和图标（2026-12-21 宗主：不要再显示羽林大会的标志）。
 * 页面框架和羽林大会的图标设置是私有发布保护的文件，所以由 Worker 在返回网页时替换（build/sites-worker.ts），
 * 浏览器里切换主题时也不再换回羽林大会的图标（lib/client/theme-brand.ts）。见 docs/GARDEN_SITE.md。 */
export const gardenBrand={
 name:'寻灵',
 description:'羽林大会的灵宠园：孵蛋养灵、斗法、首领战。',
 color:'#2c5a4c',
 background:'#f6f1e4',
 logo:'/brand/garden-v1.svg',
 apple:'/icons/garden-apple-v1.png',
 icon192:'/icons/garden-192-v1.png',
 icon512:'/icons/garden-512-v1.png',
 maskable:'/icons/garden-maskable-v1.png',
} as const;

/** 网页根元素上的标记：浏览器里的脚本据此知道这是灵宠园站。 */
export const gardenSiteAttribute='data-site';
export const gardenSiteValue='garden';

export function gardenManifest(){
 const b=gardenBrand;
 return {
  id:'/',name:b.name,short_name:b.name,description:b.description,lang:'zh-CN',
  start_url:'/',scope:'/',display:'standalone',background_color:b.background,theme_color:b.color,
  icons:[
   {src:b.icon192,sizes:'192x192',type:'image/png',purpose:'any'},
   {src:b.icon512,sizes:'512x512',type:'image/png',purpose:'any'},
   {src:b.maskable,sizes:'512x512',type:'image/png',purpose:'maskable'},
  ],
 };
}

/** 网页头部要换掉的地方：选择器、属性、新值。title 换整段文字。 */
export const gardenHeadRewrites:{selector:string;attribute:string;value:string}[]=[
 {selector:'meta[name="apple-mobile-web-app-title"]',attribute:'content',value:gardenBrand.name},
 {selector:'meta[name="application-name"]',attribute:'content',value:gardenBrand.name},
 {selector:'meta[name="theme-color"]',attribute:'content',value:gardenBrand.color},
 {selector:'link[rel="icon"]',attribute:'href',value:gardenBrand.logo},
 {selector:'link[rel="shortcut icon"]',attribute:'href',value:gardenBrand.logo},
 {selector:'link[rel="apple-touch-icon"]',attribute:'href',value:gardenBrand.apple},
 {selector:'link[rel="manifest"]',attribute:'href',value:'/manifest.webmanifest'},
];
