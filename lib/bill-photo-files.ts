import {env} from 'cloudflare:workers';
import {raw} from './store';
import {deletePhotoObjects} from './photo-variants';

/** The stored files of a deleted bill's pictures. The rows are already gone, so nobody can open them any more; the
 * operation log keeps the keys, and a repeated request deletes the same files again without harm. */
export async function deleteBillPhotoFiles(payload:unknown){
 const billId=(payload as {billId?:unknown}|null)?.billId;
 if(typeof billId!=='string'||!env.BUCKET)return;
 try{
  const {results}=await raw().prepare("SELECT json_extract(payload,'$.changes.storageKey') AS storageKey FROM audits WHERE json_extract(payload,'$.action')='photoDelete' AND json_extract(payload,'$.changes.billId')=?").bind(billId).all<{storageKey:string|null}>();
  for(const {storageKey} of results)if(storageKey)await deletePhotoObjects(env.BUCKET,storageKey);
 }catch(error){console.error('Bill photo files were not deleted',error instanceof Error?error.message:'')}
}
