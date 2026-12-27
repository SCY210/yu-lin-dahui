const accepted=new Set(['image/jpeg','image/png','image/webp']),maxBytes=5*1024*1024;
const maxPixels=5_000_000,maxSide=4096;

/** The drawn size: a total-pixel limit instead of a small edge limit keeps long receipts readable. */
export function shrunkSize(width:number,height:number){
 const scale=Math.min(1,Math.sqrt(maxPixels/(width*height)),maxSide/Math.max(width,height));
 return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}

/** Redraws a phone photo smaller before upload. The new file also leaves out where and when it was taken. */
export async function shrinkPhoto(file:File):Promise<File>{
 let bitmap:ImageBitmap|undefined;
 try{
  bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
  const {width,height}=shrunkSize(bitmap.width,bitmap.height),canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d')!;
  context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(bitmap,0,0,width,height);
  const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/jpeg',.85));
  canvas.width=canvas.height=0;
  if(blob&&blob.size<=maxBytes)return new File([blob],'photo.jpg',{type:'image/jpeg'});
 }catch{/* fall through to the original */}finally{bitmap?.close()}
 if(accepted.has(file.type)&&file.size>0&&file.size<=maxBytes)return file;
 throw new Error('这张照片打不开或太大，换一张试试');
}
