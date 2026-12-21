// 同一份代码跑两个网站（docs/GARDEN_SITE.md）：
// - 羽林大会（默认）：约场和灵宠园都在；配了 YULIN_GARDEN_ORIGIN 后，点灵宠园改为带着登录跳到灵宠园站。
// - 灵宠园站（YULIN_APP_MODE=garden，竖屏《寻灵》）：一打开就是灵宠园，不显示约场导航；YULIN_CLUB_ORIGIN 是回羽林大会的地址。
// 两个站共用同一个库、同一个宗门读写对象和斗法房间，只是入口不同。
export type SiteMode='club'|'garden';
export type SiteInfo={mode:SiteMode;gardenOrigin?:string;clubOrigin?:string};

/** 只接受干净的 https 源（本机测试允许 http://127.0.0.1 和 localhost），其他一律当作没配。 */
export function cleanOrigin(value:unknown):string|undefined{
 if(typeof value!=='string'||!value)return;
 try{
  const url=new URL(value);
  const local=url.protocol==='http:'&&(url.hostname==='127.0.0.1'||url.hostname==='localhost');
  if(url.protocol!=='https:'&&!local)return;
  if(url.username||url.password||url.pathname!=='/'||url.search||url.hash)return;
  return url.origin;
 }catch{return}
}

export function siteInfoFrom(env:{YULIN_APP_MODE?:unknown;YULIN_GARDEN_ORIGIN?:unknown;YULIN_CLUB_ORIGIN?:unknown}|undefined,selfOrigin?:string):SiteInfo{
 const mode:SiteMode=env?.YULIN_APP_MODE==='garden'?'garden':'club';
 const self=selfOrigin?cleanOrigin(selfOrigin):undefined;
 const other=cleanOrigin(mode==='garden'?env?.YULIN_CLUB_ORIGIN:env?.YULIN_GARDEN_ORIGIN);
 // 指向自己等于没配，免得来回跳。
 if(!other||other===self)return {mode};
 return mode==='garden'?{mode,clubOrigin:other}:{mode,gardenOrigin:other};
}
