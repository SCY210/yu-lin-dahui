'use client';
import FrameBackpack,{FrameBackpackEntry} from '../../app/frame-backpack';
import type {Form} from '../../app/form-fields';
import type {ClubData} from '../../lib/contracts/club';
import type {AvatarFrameId} from '../../lib/domain/avatar-frame-catalog';

/** 虚构本地夹具：只给储物戒需要的字段，不访问线上数据。ring 是法宝（礼物、玉简、兑换品）。owned 按给出的顺序写入，获得时间由测试指定。 */
export default function FrameBackpackPreview({view='panel',owned=[],worn,busy=false,ring=[],onOpen,onOpenShop}:{view?:'panel'|'entry';owned?:{id:AvatarFrameId;at:number}[];worn?:AvatarFrameId;busy?:boolean;ring?:unknown[];onOpen?:(form:Form)=>void;onOpenShop?:()=>void}){
 const data={me:{playerId:'fixture-player'},players:[{id:'fixture-player',name:'虚构道友',avatarFrames:owned.map((f,i)=>({...f,requestId:'fixture-'+i})),avatarFrame:worn}],treasureShop:{balance:1000,frameBox:{price:150},ring}} as unknown as ClubData;
 const open=(title:string,action:string,values:Record<string,unknown>,fields:Form['fields'],convert?:Form['convert'],description?:string)=>onOpen?.({title,action,values,fields,convert,description});
 return <main className="shell">{view==='entry'?<FrameBackpackEntry data={data} open={open} busy={busy} onOpenShop={onOpenShop??(()=>{})}/>:<FrameBackpack data={data} open={open} busy={busy} onOpenShop={onOpenShop}/>}</main>;
}
