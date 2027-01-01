import {getAppUser} from '../../../lib/auth';
import {clubReadVersion,readClubSnapshot} from '../../../lib/store';
import {sharedRealmLedger} from '../../../lib/club-view-shared';
import {yearReport} from '../../../lib/domain/year-report';
import {reportYear} from '../../../lib/year-season';
import {RequestError} from '../../../lib/request-body';
import {writeErrorResponse} from '../../../lib/write-security';

export const dynamic='force-dynamic';
/** 年度总结（docs/YEAR_REPORT.md），只给本人看自己的。打开时才算，不进 /api/club 的轮询 */
export async function GET(){try{
 const user=await getAppUser();if(!user)throw new RequestError('请先登录',401);
 const version=await clubReadVersion(user.userId);
 if(!version.settings.initialized||!version.account)throw new RequestError('加入宗门后才有年度总结',403);
 const state=(await readClubSnapshot()).forRead(),now=Date.now();
 const report=yearReport(state,user.userId,reportYear(now),now,sharedRealmLedger(state,now));
 if(!report)throw new RequestError('没有找到你的球友档案',404);
 return Response.json(report,{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return writeErrorResponse(error)}}
