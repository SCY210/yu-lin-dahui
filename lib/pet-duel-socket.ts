/** /api/pet-duel/ws: hand a duel's WebSocket straight to its room (lib/pet-duel-room.ts). This runs before the app's
 * handler, whose response wrapping would drop the socket; the room checks the ticket from /api/pet-duel. */
export function petDuelSocket(request:Request,env:Cloudflare.Env):Response|undefined{
 const url=new URL(request.url);if(url.pathname!=='/api/pet-duel/ws')return;
 if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
 const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)return new Response('forbidden',{status:403});
 const duel=url.searchParams.get('duel')??'';if(!duel||duel.length>80||!env.PET_DUEL)return new Response('not found',{status:404});
 return env.PET_DUEL.get(env.PET_DUEL.idFromName(duel)).fetch(request) as unknown as Response;
}
