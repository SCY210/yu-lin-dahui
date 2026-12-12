import { assertWriteRequest, releaseRejectedWriteBody, writeErrorResponse } from '../../../lib/write-security';
import { cleanExpiredRateLimits, consumeRateLimit, trustedClientIP } from '../../../lib/rate-limit';
import { readJsonBody } from '../../../lib/request-body';
import { getAppUser } from '../../../lib/auth';
import { clubReadContext, clubNotModified, clubFullRead, isClubExport } from '../../../lib/club-read';
import { readViaClubReader, writeViaClubReader } from '../../../lib/club-reader';
import { clubWrite } from '../../../lib/club-write';
import { z } from 'zod';
export const dynamic = 'force-dynamic';
const response = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function error(e: unknown) { return writeErrorResponse(e); }
export async function GET(req: Request) {
    try {
        const user = await getAppUser();
        if (!user)
            return response({ error: '请先登录羽林大会' }, 401);
        const context = await clubReadContext(req, user);
        const unchanged = await clubNotModified(req, user, context);
        if (unchanged)
            return unchanged;
        // The full read goes to the club's one warm ClubReader (lib/club-reader.ts); exports, and any read it cannot take, stay here.
        if (!isClubExport(context.url)) {
            const read = await readViaClubReader('club', req, user);
            if (read)
                return read;
        }
        return await clubFullRead(req, user, context);
    }
    catch (e) {
        return error(e);
    }
    finally {
        await releaseRejectedWriteBody(req);
    }
}
export async function POST(req: Request) {
    try {
        assertWriteRequest(req);
        const ip = trustedClientIP(req);
        await cleanExpiredRateLimits();
        await consumeRateLimit('club-ip:' + ip, 600, 5 * 60000, { message: '当前网络操作较多，请稍后重试' });
        const user = await getAppUser();
        if (!user)
            return response({ error: '请先登录' }, 401);
        await consumeRateLimit('club-actor:' + user.userId, 120, 5 * 60000, { message: '操作较频繁，请稍后再试' });
        const body = z.object({ action: z.string().max(40), payload: z.unknown(), requestId: z.string().uuid(), revision: z.number().int().nonnegative().optional(), actor: z.string().min(1).max(200).optional() }).parse(await readJsonBody(req));
        // requestId is only unique per account: a write resent after the browser switched accounts must not run as the new account.
        if (body.actor !== undefined && body.actor !== user.userId)
            return response({ error: '登录账号已切换，本次操作未保存。请确认当前账号后再操作', actorMismatch: true }, 409);
        // 写入转交（2026-12-12）：登录、限流和请求体检查留在 Worker；保存交给常驻的 ClubReader（宗门数据一直是解码好的），失败时 Worker 自己写
        return (await writeViaClubReader(user, body, req.url)) ?? await clubWrite(user, body, req.url);
    }
    catch (e) {
        return error(e);
    }
    finally {
        await releaseRejectedWriteBody(req);
    }
}
