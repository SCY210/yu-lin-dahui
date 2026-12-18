import type {State} from './types';

/** 初灵蛋停止新增发放；保留已有库存及旧回执，不补发旧批次。 */
export const grantPetLaunchGifts:(state:State,now:number)=>false=()=>false;
