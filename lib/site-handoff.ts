import {z} from 'zod';

/** 跨站登录票一分钟内有效，只能用一次（docs/GARDEN_SITE.md）。 */
export const handoffTicketMs=60_000;
export const handoffTicket=z.string().regex(/^[A-Za-z0-9_-]{43}$/);
/** 票放在网址的 # 后面：不会发给服务器、不进访问日志，也不随 Referer 带走；落地后马上从地址栏抹掉。 */
export const handoffKey='handoff';

export function handoffUrl(origin:string,ticket:string,search=''){
 return origin+'/'+search+'#'+handoffKey+'='+ticket;
}

/** 从地址的 # 部分取出票；没有或格式不对返回 null。 */
export function ticketFromHash(hash:string):string|null{
 const value=new URLSearchParams(hash.replace(/^#/,'')).get(handoffKey);
 return value&&handoffTicket.safeParse(value).success?value:null;
}
