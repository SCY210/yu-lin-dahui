/** 约场主题只提供外观和文案，设备偏好、可选范围和素材由站点的主题容器管理。 */
export const courtScenes = {
  starflight: {label:'星羽夜航', heading:['星光作伴','今夜开球'], color:'#162747', background:'#0c142b'},
  citrus: {label:'橘子球社', heading:['元气满格','开拍啦！'], color:'#18553e', background:'#fff8e6'},
  coast: {label:'落日海岸', heading:['海风正好','尽兴挥拍'], color:'#102e52', background:'#fff4e4'},
} as const;

export type CourtScene = keyof typeof courtScenes;
export const courtSceneKeys = Object.keys(courtScenes) as CourtScene[];

export function isCourtScene(value:unknown):value is CourtScene {
  return typeof value==='string' && Object.hasOwn(courtScenes,value);
}

const madridHour = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'});

export function courtGreeting(now:number) {
  const hour = Number(madridHour.format(now));
  if(hour<5 || hour>=18)return '晚上好';
  return hour<12?'早上好':'下午好';
}
