/** Delta club reads, shared by the read route (lib/club-parts.ts) and the client (lib/client/club-parts.ts).
 *
 * Request header `X-Club-Parts: 1:<tokens>`: the protocol version, then the first five characters of the hash of every
 * piece the client holds, concatenated (none on a first read).
 *
 * Response: `$parts` maps every top-level key, in response order, to the shape of its value:
 * - a hash (16 URL-safe base64 characters, 96 bits): the value is one piece;
 * - `{a:[[hash,rows],...]}`: an array cut into segments of consecutive rows;
 * - `{o:[[hash,keys],...]}`: an object cut into segments of consecutive keys;
 * - `{k:{key:shape,...}}`: an object whose keys each have their own shape.
 * Next to it the response carries what the client lacks, in the same form as a full response: a value whose pieces are
 * all held is left out, an `a`/`o` value lists its segments with `0` for each one held, a `k` value lists only the keys
 * that lack something. */
export const clubPartsHeader='X-Club-Parts';
// 客户端明确要求时，写入成功的响应体可以是同一次调用生成的分块视图，小回执放在响应头。
// 只有同时收到回执头才按合并响应处理，旧版和回退路径仍返回普通写入结果。
export const clubRefreshHeader='X-Club-Refresh';
export const clubReceiptHeader='X-Club-Receipt';
export const clubPartsVersion='1';
export const clubPartsField='$parts';
export const clubPartTokenLength=5;
export type ClubPartShape=string|{a:[string,number][]}|{o:[string,number][]}|{k:{[key:string]:ClubPartShape}};
export const isClubPartHash=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{16}$/.test(value);
export const clubPartToken=(hash:string)=>hash.slice(0,clubPartTokenLength);
