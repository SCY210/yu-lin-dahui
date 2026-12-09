'use client';
import FrameBox from '../../app/frame-box';
import type {Form} from '../../app/form-fields';
import type {ClubData} from '../../lib/contracts/club';
import type {AvatarFrameId,FrameDrawRecord} from '../../lib/domain/avatar-frame-catalog';

/** 虚构本地夹具：只给头像框盲盒需要的字段，不访问线上数据。收藏、佩戴和余额由测试直接改 props 模拟服务端结果。 */
export default function FrameBoxPreview({owned=[],worn,balance=1000,busy=false,draws,luck,onOpen}:{owned?:AvatarFrameId[];worn?:AvatarFrameId;balance?:number;busy?:boolean;draws?:FrameDrawRecord[];luck?:Record<string,number>;onOpen?:(form:Form)=>void}){
 const data={me:{playerId:'fixture-player'},players:[{id:'fixture-player',name:'虚构道友',avatarFrames:owned.map((id,i)=>({id,at:i,requestId:'fixture-'+i})),avatarFrame:worn}],treasureShop:{balance,frameBox:{price:150},...(draws?{frameDraws:draws}:{}),...(luck?{frameLuck:luck}:{})}} as unknown as ClubData;
 const open=(title:string,action:string,values:Record<string,unknown>,fields:Form['fields'],convert?:Form['convert'],description?:string)=>onOpen?.({title,action,values,fields,convert,description});
 return <main className="shell"><FrameBox data={data} open={open} busy={busy}/></main>;
}
