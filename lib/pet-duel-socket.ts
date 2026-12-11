/** /api/pet-duel/ws and /api/pet-duel/match-ws: hand a duel's WebSocket straight to its room (lib/pet-duel-room.ts), or a
 * search for an opponent to the club's lobby (lib/pet-duel-lobby.ts). This runs before the app's handler, whose response
 * wrapping would drop the socket; the room and the lobby check the ticket from /api/pet-duel and /api/pet-duel/match. */
export function petDuelSocket(request:Request,env:Cloudflare.Env):Response|undefined{
 const url=new URL(request.url),room=url.pathname==='/api/pet-duel/ws',lobby=url.pathname==='/api/pet-duel/match-ws';
 if(!room&&!lobby)return;
 if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('expected websocket',{status:426});
 const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)return new Response('forbidden',{status:403});
 if(lobby){if(!env.PET_DUEL_LOBBY)return new Response('not found',{status:404});return env.PET_DUEL_LOBBY.get(env.PET_DUEL_LOBBY.idFromName('lobby')).fetch(request) as unknown as Response}
 const duel=url.searchParams.get('duel')??'';if(!duel||duel.length>80||!env.PET_DUEL)return new Response('not found',{status:404});
 return env.PET_DUEL.get(env.PET_DUEL.idFromName(duel)).fetch(request) as unknown as Response;
}
