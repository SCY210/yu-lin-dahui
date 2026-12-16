import {env} from 'cloudflare:workers';
import {clubStorage} from './club-d1';
import {createClubReads} from './club-services/views';
export {isClubExport} from './club-services/protocol';
export {clubReadContext,type ClubReadContext} from './club-services/views';

// 发布换版后不能沿用旧页面标记。普通读取和 Worker 端的 304 校验使用同一版本来源。
export const {clubFullRead,clubNotModified}=createClubReads(clubStorage,()=>env.CF_VERSION_METADATA?.id??'');
