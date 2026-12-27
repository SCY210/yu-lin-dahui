'use client';
import {useEffect,useRef,useState} from 'react';
import {ImagePlus} from 'lucide-react';
import {toast} from 'sonner';
import {maxBillPhotos} from '../lib/domain/dinner';
import {shrinkPhoto} from '../lib/client/shrink-photo';
import {photoUrl} from '../lib/photo-url';
import ImageRightsConfirmation from './image-rights-confirmation';
import PhotoDeleteButton from './photo-delete-button';
import type {SchedulingContext} from './event-scheduling';

type Chosen={requestId:string;file:File;url:string};

/** One upload. Someone else saving at the same moment asks for another try; the same request id never stores twice. */
async function send(chosen:Chosen,eventId:string,billId:string){
 for(let attempt=0;;attempt++){
  const form=new FormData();
  form.set('file',chosen.file);form.set('kind','bill');form.set('eventId',eventId);form.set('billId',billId);
  form.set('rightsConfirmed','true');form.set('requestId',chosen.requestId);
  const response=await fetch('/api/photos',{method:'POST',body:form});
  if(response.ok)return;
  const result=await response.json().catch(()=>null) as {error?:string}|null;
  if(response.status!==409||attempt>=3)throw new Error(result?.error??'上传未完成，请重试');
  await new Promise(done=>setTimeout(done,300*(attempt+1)));
 }
}

/** 小票等照片 on an AA bill (docs/DINNER_RELAY.md). */
export default function BillPhotos({eventId,billId,canAdd,ctx}:{eventId:string;billId:string;canAdd:boolean;ctx:SchedulingContext}){
 const [chosen,setChosen]=useState<Chosen[]>([]),[rights,setRights]=useState(false),[working,setWorking]=useState(false),[error,setError]=useState('');
 const urls=useRef(new Set<string>());
 useEffect(()=>{const open=urls.current;return()=>{for(const url of open)URL.revokeObjectURL(url)}},[]);
 const photos=ctx.data.photos.filter(photo=>photo.kind==='bill'&&photo.billId===billId).sort((a,b)=>a.created-b.created);
 const room=maxBillPhotos-photos.length,adding=canAdd&&!!ctx.refresh;
 const drop=(items:Chosen[])=>{for(const {url} of items){URL.revokeObjectURL(url);urls.current.delete(url)}};
 function clear(){drop(chosen);setChosen([]);setRights(false);setError('')}
 async function choose(files:File[]){
  if(!files.length)return;
  setWorking(true);setError(files.length>room?`一份账单最多 ${maxBillPhotos} 张照片，多出的没有选上。`:'');
  const ready:Chosen[]=[];
  // One at a time: several large phone photos decoded together can run a phone out of memory.
  for(const file of files.slice(0,room))try{
   const small=await shrinkPhoto(file),url=URL.createObjectURL(small);
   urls.current.add(url);ready.push({requestId:crypto.randomUUID(),file:small,url});
  }catch(problem){setError(problem instanceof Error?problem.message:'这张照片打不开，换一张试试')}
  setChosen(ready);setRights(false);setWorking(false);
 }
 async function upload(){
  if(!rights||working)return;
  setWorking(true);setError('');
  let left=chosen;
  try{
   while(left.length){await send(left[0],eventId,billId);drop(left.slice(0,1));left=left.slice(1);setChosen(left)}
   setRights(false);toast.success('照片已加到账单');
  }catch(problem){setError(problem instanceof Error?problem.message:'上传未完成，请重试')}
  try{await ctx.refresh?.()}catch{toast.info('请刷新页面查看照片')}
  setWorking(false);
 }
 if(!photos.length&&!adding)return null;
 return <div className="bill-photos">
  {photos.length>0&&<div className="bill-photo-grid">{photos.map((photo,i)=><figure key={photo.id}>
   {/* eslint-disable-next-line @next/next/no-img-element -- Private optimized previews must send the browser's session cookies. */}
   <a href={photoUrl(photo.id)} target="_blank" rel="noreferrer" aria-label={`看第 ${i+1} 张账单照片的原图（新窗口）`}><img src={photoUrl(photo.id,'preview')} alt={`账单照片 ${i+1}`} loading="lazy"/></a>
   {!ctx.readOnly&&<PhotoDeleteButton photo={photo} ctx={ctx} label="删除"/>}
  </figure>)}</div>}
  {adding&&!chosen.length&&room>0&&<label className={'bill-photo-add'+(working?' is-busy':'')}><ImagePlus size={16} aria-hidden="true"/>{working?'正在处理…':photos.length?'再加照片':'加小票照片'}
   <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={working} onChange={event=>{const files=[...event.target.files??[]];event.target.value='';void choose(files)}}/></label>}
  {chosen.length>0&&<div className="bill-photo-send">
   {/* eslint-disable-next-line @next/next/no-img-element -- A preview of the file on this phone. */}
   <div className="bill-photo-grid">{chosen.map((item,i)=><figure key={item.requestId}><img src={item.url} alt={`准备上传的照片 ${i+1}`}/></figure>)}</div>
   <p className="hint">小票上有银行卡号就先遮住，群里的人都能看到。</p>
   <ImageRightsConfirmation checked={rights} onChange={setRights} disabled={working}/>
   <div className="dinner-bill-actions"><button type="button" className="primary" disabled={!rights||working} onClick={()=>void upload()}>{working?'上传中…':`上传 ${chosen.length} 张`}</button><button type="button" className="ghost" disabled={working} onClick={clear}>不传了</button></div>
  </div>}
  {error&&<p className="error" role="alert">{error}</p>}
 </div>;
}
