'use client';
import {handoffUrl,ticketFromHash} from '../site-handoff';
import {readActionResponse} from './api-response';

const post=(body:Record<string,unknown>)=>fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin'});

/** 带着登录去另一个站。拿不到票（没登录密码账号、网络问题）就直接打开对方首页，由对方让人登录。 */
export async function goToSite(origin:string,search=''){
 let target=origin+'/'+search;
 try{
  const r=await post({action:'handoff'});
  if(r.ok){const {ticket}=await r.json() as {ticket?:string};if(ticket)target=handoffUrl(origin,ticket,search)}
 }catch{/* 退回到普通跳转 */}
 location.assign(target);
}

/**
 * 落地页取票：先把票从地址栏抹掉，再换成本站的登录。返回 true 表示已换好、需要刷新页面。
 * 票无效时什么都不做，页面照常显示（没登录就是登录框）。
 */
export async function redeemHandoff():Promise<boolean>{
 const ticket=ticketFromHash(location.hash);
 if(!ticket)return false;
 history.replaceState(history.state,'',location.pathname+location.search);
 try{await readActionResponse(await post({action:'redeem',ticket}));return true}
 catch{return false}
}
