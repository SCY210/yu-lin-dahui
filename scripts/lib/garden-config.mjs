// 灵宠园站（竖屏《寻灵》）的 Worker 配置由羽林大会刚打好的那份推出来（docs/GARDEN_SITE.md）：
// 同一个程序包和静态文件、同一个库；常驻对象全部借用羽林大会的（script_name），自己不建、不迁移；
// 不跑定时任务；多一个 YULIN_APP_MODE=garden。这里只做纯计算，发布在 scripts/deploy-garden.mjs。

const origin=value=>{
 const url=new URL(value);
 if(url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw new Error('Garden site origins must be plain https origins.');
 return url.origin;
};

export function validateGardenSite(site){
 if(!site||typeof site!=='object')throw new Error('Garden site configuration is missing.');
 if(!/^[a-z0-9-]{3,63}$/.test(site.name??''))throw new Error('Garden site needs a Worker name.');
 if(!/^[a-z0-9-]{3,63}$/.test(site.borrowFrom??'')||site.borrowFrom===site.name)throw new Error('Garden site must borrow from the club Worker.');
 origin(site.origin);
 if(site.vars?.YULIN_APP_MODE!=='garden')throw new Error('Garden site must set YULIN_APP_MODE=garden.');
 if(site.vars?.YULIN_CLUB_ORIGIN!==undefined)origin(site.vars.YULIN_CLUB_ORIGIN);
 for(const key of Object.keys(site.vars??{}))if(!['YULIN_APP_MODE','YULIN_CLUB_ORIGIN'].includes(key))throw new Error('Unexpected garden variable: '+key);
 return site;
}

export function gardenWorkerConfig(built,site){
 validateGardenSite(site);
 if(built?.name!==site.borrowFrom)throw new Error('Build the club Worker first; the garden site reuses that exact build.');
 if(built.vars?.YULIN_RELEASE_CHANNEL!=='private')throw new Error('The garden site is only published from the controlled private build.');
 if(built.vars?.YULIN_GARDEN_ORIGIN!==undefined&&origin(built.vars.YULIN_GARDEN_ORIGIN)!==origin(site.origin))throw new Error('The club points at a different garden site.');
 const config=structuredClone(built);
 config.name=site.name;
 if('topLevelName' in config)config.topLevelName=site.name;
 config.workers_dev=true;
 // 定时任务只在羽林大会跑一份。
 config.triggers={crons:[]};
 // 常驻对象（宗门读写、斗法房间、大厅、灵缘）用羽林大会那一份，不在本站另建。
 config.durable_objects={bindings:(built.durable_objects?.bindings??[]).map(binding=>({name:binding.name,class_name:binding.class_name,script_name:site.borrowFrom}))};
 config.migrations=[];
 const vars={...built.vars};delete vars.YULIN_GARDEN_ORIGIN;
 config.vars={...vars,...site.vars};
 return config;
}

/**
 * 云端构建（Workers Builds）会设 WRANGLER_CI_OVERRIDE_NAME 等变量，把任何一次发布都强行改到它所连接的
 * 羽林大会 Worker 上。2026-12-21 第一次发布灵宠园站时就因此把羽林大会换成了灵宠园站（已回滚）。
 * 发布灵宠园站前把这些变量全部去掉。
 */
export function gardenDeployEnv(env){
 const clean={...env,CI:'1'};
 for(const key of Object.keys(clean))if(/^WRANGLER_CI_/i.test(key))delete clean[key];
 return clean;
}

/** 发布灵宠园站前后羽林大会正在服务的版本必须一模一样，否则说明发布落错了地方。 */
export function assertClubUntouched(before,after){
 const a=[...before].sort().join(','),b=[...after].sort().join(',');
 if(!a||a!==b)throw new Error('The garden deployment changed the club Worker; rolling the club back.');
}
