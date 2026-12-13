import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {getAppUser} from '../../../lib/auth';
import {raw,notificationMember} from '../../../lib/store';
import {readJsonBody,RequestError} from '../../../lib/request-body';
import {assertWriteRequest,releaseRejectedWriteBody,writeErrorResponse} from '../../../lib/write-security';
import {consumeRateLimit,trustedClientIP} from '../../../lib/rate-limit';
import {pushEndpoint,pushSubscriptionInput,testPushMessage} from '../../../lib/push-contract';
import {pushConfiguration,sendWebPush,verifySubscriptionKeys} from '../../../lib/push-crypto';
import {pushSubscriptionId,removePushSubscription} from '../../../lib/push-subscriptions';
import {reminderPreferences} from '../../../lib/reminder-contract';
import {reminderCenter,reminderUnread} from '../../../lib/reminder-store';
import {notificationPointsPolicy} from '../../../lib/domain/notification-points';
import {changeNotificationEnrollment,notificationIncentiveFor} from '../../../lib/notification-enrollment';
import {newNotificationDeviceToken,notificationDeviceCookie,notificationDeviceFor,notificationDeviceStatement} from '../../../lib/notification-device';
import {notificationDeviceIsPhone} from '../../../lib/notification-device-policy';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const accountId=z.string().min(1).max(150);
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('preferences'),accountId,preferences:reminderPreferences}).strict(),
 z.object({action:z.literal('read'),accountId,id:z.string().min(1).max(600).optional()}).strict(),
 z.object({action:z.literal('subscribe'),accountId,subscription:pushSubscriptionInput,pointsPolicy:z.literal(notificationPointsPolicy).optional()}).strict(),
 z.object({action:z.literal('status'),accountId,endpoint:pushEndpoint,permission:z.enum(['granted','default','denied']).optional()}).strict(),
 z.object({action:z.literal('permission'),accountId,permission:z.enum(['granted','default','denied']),endpoint:pushEndpoint.optional()}).strict(),
 z.object({action:z.enum(['unsubscribe','test']),accountId,endpoint:pushEndpoint}).strict(),
]);
async function member(){
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const result=await notificationMember(user.userId);
 if(!result)throw new RequestError('仅群组道友可以使用活动提醒',403);
 if(!result.enabled)throw new RequestError('账号当前不可开启通知',403);
 return result.account;
}
export async function GET(req?:Request){try{
 const account=await member();
 await consumeRateLimit('reminder-read:'+account.id,60,60000);
 if(req&&new URL(req.url).searchParams.get('unread')==='1'){
  return reply({accountId:account.id,unread:await reminderUnread(account.id)});
 }
 const config=pushConfiguration(env);
 // 仅发现推送配置时，不读取积分、偏好和通知列表。账号、启用状态与限流检查保持一致。
 if(req&&new URL(req.url).searchParams.get('setup')==='1')
  return reply({accountId:account.id,configured:!!config,publicKey:config?.publicKey??null});
 return reply({accountId:account.id,configured:!!config,publicKey:config?.publicKey??null,incentive:{...await notificationIncentiveFor(account),eligibleOnDevice:!!req&&notificationDeviceIsPhone(req.headers)},...await reminderCenter(account.id)})}catch(e){return writeErrorResponse(e)}}
export async function POST(req:Request){try{
 assertWriteRequest(req);const account=await member();await consumeRateLimit('push-ip:'+trustedClientIP(req),90,5*60000);await consumeRateLimit('push-account:'+account.id,45,5*60000);
 const p=input.parse(await readJsonBody(req,8192));if(p.accountId!==account.id)throw new RequestError('登录账号已更新，请刷新后操作',409);
 const db=raw(),phoneEligible=notificationDeviceIsPhone(req.headers);
 if(p.action==='preferences'){await db.prepare('INSERT INTO reminder_settings(account_id,payload) VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET payload=excluded.payload').bind(account.id,JSON.stringify(p.preferences)).run();return reply({ok:true,preferences:p.preferences})}
 if(p.action==='read'){if(p.id)await db.prepare('UPDATE reminder_inbox SET read_at=? WHERE id=? AND account_id=? AND read_at IS NULL').bind(Date.now(),p.id,account.id).run();else await db.prepare('UPDATE reminder_inbox SET read_at=? WHERE account_id=? AND read_at IS NULL').bind(Date.now(),account.id).run();return reply({ok:true})}
 if(p.action==='permission'){
  if(!phoneEligible||p.permission==='granted')return reply({ok:true,pointsDelta:0});
  const device=await notificationDeviceFor(req,account.id,p.endpoint);
  if(!device)return reply({ok:true,enabled:false,pointsDelta:0});
  return reply(await changeNotificationEnrollment(account.id,device.id,null,false,{receiptId:device.receiptId,source:'system-permission',phoneEligible}));
 }
 const endpoint=p.action==='subscribe'?p.subscription.endpoint:p.endpoint,id=await pushSubscriptionId(endpoint);
 // 查询订阅归属不需要把端点和密钥取回。只有发送测试通知才需要完整订阅。
 const existing=await db.prepare(p.action==='test'
  ?'SELECT account_id AS accountId,payload FROM push_subscriptions WHERE id=?'
  :'SELECT account_id AS accountId FROM push_subscriptions WHERE id=?').bind(id).first<{accountId:string;payload?:string}>();
 if(p.action==='status'){
  const response=reply({enabled:existing?.accountId===account.id,resetDevice:!!existing&&existing.accountId!==account.id});
  if(existing?.accountId!==account.id||p.permission!=='granted')return response;
  const known=await notificationDeviceFor(req,account.id);
  if(known?.id!==id||known.phoneEligible!==phoneEligible){
   const token=newNotificationDeviceToken();await notificationDeviceStatement(account.id,id,await pushSubscriptionId(token),phoneEligible).run();response.headers.append('Set-Cookie',notificationDeviceCookie(token,req));
  }
  return response;
 }
 if(p.action==='unsubscribe'){return reply(await changeNotificationEnrollment(account.id,id,null,false,{phoneEligible}))}
 const config=pushConfiguration(env);if(!config)throw new RequestError('通知服务暂不可用，请稍后再试',503);
 if(p.action==='subscribe'){
  if(existing&&existing.accountId!==account.id)throw new RequestError('此设备需要重新连接通知，请关闭后再开启',409);
  if(p.subscription.expirationTime!=null&&p.subscription.expirationTime<=Date.now())throw new RequestError('通知订阅已过期，请重新开启',400);
  try{await verifySubscriptionKeys(p.subscription)}catch{throw new RequestError('通知加密信息无效，请重新开启',400)}
  let verified=false;
  if(phoneEligible&&p.pointsPolicy&&(await notificationIncentiveFor(account)).status!=='earned'){
   const accepted=await sendWebPush(p.subscription,{...testPushMessage,body:'仅手机通知参与积分。首次开启奖励10分；关闭任意手机通知扣30分，重新开启并验证成功加10分，不退还扣掉的30分。每次关闭与重新开启配对结算，重复请求不重复加扣。系统关闭在下次进入检测后结算。'},config);
   if(accepted<200||accepted>=300)throw new RequestError('通知连接验证失败，未发放积分，请稍后重试',503);
   verified=true;
  }
  const token=newNotificationDeviceToken(),result=await changeNotificationEnrollment(account.id,id,p.subscription,!!p.pointsPolicy,{receiptId:await pushSubscriptionId(token),verified,phoneEligible}),response=reply(result);response.headers.append('Set-Cookie',notificationDeviceCookie(token,req));return response;
 }
 if(!existing?.payload||existing.accountId!==account.id)throw new RequestError('请先在这台设备开启活动提醒',409);
 await consumeRateLimit('push-test:'+account.id,3,60000,{message:'测试通知发送较频繁，请一分钟后重试'});
 const status=await sendWebPush(pushSubscriptionInput.parse(JSON.parse(existing.payload)),testPushMessage,config);
 if(status===404||status===410){await removePushSubscription(account.id,endpoint);throw new RequestError('通知连接已失效，请重新开启',409)}
 if(status<200||status>=300)throw new RequestError('测试通知暂时发送失败，请稍后再试',503);
 return reply({ok:true,accepted:true});
}catch(e){return writeErrorResponse(e)}finally{await releaseRejectedWriteBody(req)}}
