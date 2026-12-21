import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { secureResponse } from "../lib/security-headers";
import { cancelUnreadWriteBody } from "../lib/write-security";
import { flushPushOutbox } from "../lib/push-outbox";
import { requestMetric, workerException } from "../lib/observability";
import { hostingRequest } from "../lib/hosting-request";
import { gardenHeadRewrites, gardenManifest, gardenSiteAttribute, gardenSiteValue, gardenBrand } from "../lib/garden-brand";
import { operatorExport } from "../lib/operator-export";
import {legacySiteRedirect} from '../lib/legacy-redirect';
import {runCoinRewardSweep} from '../lib/coin-reward-sweep';
import {runFeeReminderSweep} from '../lib/fee-reminder-sweep';
import {runBountyReminderSweep} from '../lib/bounty-reminder-sweep';
import {loadClubState} from '../lib/club-maintenance';
import {hasDueRewardSchedule,executeRewardSchedules,sweepViaClubReader} from '../lib/reward-schedule-sweep';
import {petDuelSocket} from '../lib/pet-duel-socket';
export {PetDuelRoom} from '../lib/pet-duel-room';
export {PetDuelLobby} from '../lib/pet-duel-lobby';
export {LingyuanRoom} from '../lib/lingyuan-room';
import {lingyuanSocket} from '../lib/lingyuan-socket';
export {ClubReader} from '../lib/club-reader-object';

export default {
  async scheduled(controller:ScheduledController,env:Cloudflare.Env,ctx:ExecutionContext){
    // 灵宠园站不跑定时任务：发奖、提醒和灵宠结算只由羽林大会跑一份（docs/GARDEN_SITE.md）。
    if(!env.DB||env.YULIN_HOSTING_PROVIDER!=='cloudflare'||env.YULIN_RELEASE_CHANNEL!=='private'||(env as {YULIN_APP_MODE?:string}).YULIN_APP_MODE==='garden')return;
    // Each job runs even if another fails; reminders queued here are delivered without waiting for a visit. Coins and
    // fee reminders run on the hourly trigger; bounty notices on every ten-minute tick (wrangler.cloudflare.json).
    const db=env.DB,now=Date.now(),hourly=controller.cron==='0 * * * *';
    const rewards=async()=>{if(await hasDueRewardSchedule(db,now)){
      if(env.CLUB_READER)await sweepViaClubReader(env.CLUB_READER);
      else await executeRewardSchedules(now);
    }};
    const jobs=await Promise.allSettled([rewards(),...(hourly?[runCoinRewardSweep({db:env.DB,now,settle:loadClubState}),runFeeReminderSweep({db:env.DB,now})]:[]),runBountyReminderSweep({db:env.DB,now})]);
    for(const job of jobs)if(job.status==='rejected')console.warn('Scheduled job deferred');
    ctx.waitUntil(flushPushOutbox(env).catch(()=>{console.warn('Push delivery deferred')}));
  },
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    // Uncaught throws only show up as scriptThrewException in analytics; record which stage failed (never the message).
    const stage = { name: 'redirect' };
    try {
      return await serve(request, env, ctx, stage);
    } catch (error) {
      console.error(JSON.stringify(workerException(request, stage.name, error)));
      throw error;
    }
  },
};

async function serve(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>, stage: { name: string }) {
    const moved=legacySiteRedirect(request,(env as Cloudflare.Env&{CLUB_REDIRECT_ORIGIN?:string}).CLUB_REDIRECT_ORIGIN);
    if(moved)return moved;
    stage.name = 'hosting';
    request = hostingRequest(request, env.YULIN_HOSTING_PROVIDER);
    // 灵宠园站用自己的名字和图标（docs/GARDEN_SITE.md）。
    const gardenSite = (env as {YULIN_APP_MODE?:string}).YULIN_APP_MODE === 'garden';
    if (gardenSite && new URL(request.url).pathname === '/manifest.webmanifest')
      return secureResponse(new Response(JSON.stringify(gardenManifest()), {headers: {'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache'}}), request);
    stage.name = 'duel';
    const duel = petDuelSocket(request, env);
    if (duel) return duel;
    const lingyuan = lingyuanSocket(request, env);
    if (lingyuan) return lingyuan;
    stage.name = 'export';
    const exported = await operatorExport(request, env);
    if (exported) return exported;
    const started = performance.now();
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    stage.name = 'handler';
    const response = await runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
    stage.name = 'respond';
    const cancellation = cancelUnreadWriteBody(request);
    if (cancellation) ctx.waitUntil(cancellation);
    if (response.ok && ['/api/club','/api/notifications'].includes(new URL(request.url).pathname)) {
      ctx.waitUntil(flushPushOutbox(env).catch(() => { console.warn('Push delivery deferred'); }));
    }
    const secured = secureResponse(gardenSite ? gardenPage(response) : response, request);
    if (new URL(request.url).pathname.startsWith('/api/')) {
      const requestId = response.headers.get('X-Request-ID') ?? crypto.randomUUID();
      secured.headers.set('X-Request-ID', requestId);
      console.log(JSON.stringify(requestMetric(request, response.status, performance.now() - started, requestId)));
    }
    return secured;
}

/** 灵宠园站的网页：头部换成寻灵的名字和图标，根元素加上站点标记。只改 HTML，别的原样返回。 */
function gardenPage(response: Response) {
    if (!(response.headers.get('content-type') ?? '').includes('text/html') || typeof HTMLRewriter === 'undefined') return response;
    let rewriter = new HTMLRewriter()
      .on('html', { element(element) { element.setAttribute(gardenSiteAttribute, gardenSiteValue); } })
      .on('title', { element(element) { element.setInnerContent(gardenBrand.name); } });
    for (const {selector, attribute, value} of gardenHeadRewrites)
      rewriter = rewriter.on(selector, { element(element) { element.setAttribute(attribute, value); } });
    return rewriter.transform(response);
}
