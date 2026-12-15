/** 在仓库根目录执行 node scripts/chaoling-plush/make.mjs 后，用 node scripts/gzip-pet-models.mjs --check 验证。 */
import {make,pack} from './export.mjs';
for(const stage of ['baby','adult','ascend']){
 const g=make(stage);
 pack(g,'public/lingchong/models/chaoling-'+stage+'-plush1.glb');
}
