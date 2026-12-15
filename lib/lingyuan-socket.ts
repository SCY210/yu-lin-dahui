/** /api/lingyuan/ws：把灵园争霸一桌的 WebSocket 直接交给那一桌的房间（lib/lingyuan-room.ts）。和约战一样在应用的处理之前
 * 跑，否则响应包装会丢掉连接；票由房间自己核对（/api/lingyuan 发的）。 */
export function lingyuanSocket(request:Request,env:Cloudflare.Env):Response|undefined{
 const url=new URL(request.url);
 if(url.pathname!=='/api/lingyuan/ws')return;
 if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
 const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)return new Response('forbidden',{status:403});
 const room=url.searchParams.get('room')??'';
 if(!/^[0-9a-f-]{36}$/.test(room)||!env.LINGYUAN)return new Response('not found',{status:404});
 return env.LINGYUAN.get(env.LINGYUAN.idFromName(room)).fetch(request) as unknown as Response;
}
