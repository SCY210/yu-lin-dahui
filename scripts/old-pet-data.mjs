// 删掉羽林大会里的旧灵宠资料（docs/PET_FREEZE.md「旧灵宠资料已删除」）。
// 只生成 SQL，不连数据库：node scripts/old-pet-data.mjs <库的导出.json> <输出.sql>
// 导出.json 是 {revision, tables:{表名:[整行]}}。线上版本号和导出时不一样的话，第一句就会失败，整份文件不生效。
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

/** 只归灵宠的设置。petCoinSplitAt 留着：它记的是羽币什么时候分的账。 */
export const petSettings=['petPotionPrices','petReviveAll','petBattleLimits','petLaunchGifts','petDuels','petRaid','petCup','petCupHall','petDeputyGift','feiyueDeputyGift','hostRaidTeam','petBattleRewards','petStudio','petSupportStartedAt','petBattleBans','petHealGrants','petDungeonHours','petWorld','lingxu','lingyuan','tarnExchange','tarnRewards'];
export const petTables=['pet_attack_inbox','pet_daily_dungeon','pet_lingxu','pet_lingyuan','pet_world'];
const text=v=>"'"+String(v).replaceAll("'","''")+"'";
export function removalSql({revision,now,bonuses}){
 const json=JSON.stringify(bonuses);if(json.length>90_000)throw new Error('加成记录超过一条语句的上限');
 const action="json_extract(payload,'$.action')";
 return [
  // 版本号唯一：导出以后只要有人写过，这一句就失败
  `INSERT INTO commits(revision,key,at) VALUES(${revision+1},${text('remove-old-pet-data:'+now)},${now})`,
  `UPDATE settings SET payload=json_set(json_remove(payload,${petSettings.map(k=>`'$.${k}'`).join(',')}),'$.oldBonuses',json(${text(json)})) WHERE id='club'`,
  `UPDATE settings SET payload=json_set(payload,'$.redPackets',(SELECT json_group_array(json(value)) FROM (SELECT value FROM json_each(settings.payload,'$.redPackets') WHERE json_extract(value,'$.currency') IS NOT 'pet' ORDER BY key))) WHERE id='club' AND json_type(payload,'$.redPackets')='array'`,
  "DELETE FROM settings WHERE id LIKE 'tarn:%' OR id LIKE 'story:%'",
  "UPDATE players SET payload=json_remove(payload,'$.pets','$.packItems') WHERE json_type(payload,'$.pets') IS NOT NULL OR json_type(payload,'$.packItems') IS NOT NULL",
  "DELETE FROM treasureLedger WHERE json_extract(payload,'$.currency')='pet'",
  `DELETE FROM audits WHERE ${action} LIKE 'pet%' OR ${action} LIKE 'migratePet%' OR ${action} LIKE 'fixPet%'`,
  "DELETE FROM audits_archive WHERE action LIKE 'pet%'",
  ...petTables.map(t=>`DELETE FROM ${t}`),
  'DELETE FROM club_changes WHERE seq<=(SELECT COALESCE(MAX(seq),0)-4096 FROM club_changes)',
 ];
}
const rows=(tables,name)=>(tables[name]??[]).map(r=>JSON.parse(r.payload));
export async function bonusesFrom(tables,now){
 const out=await build({stdin:{contents:"export {oldBonusesFrom} from './lib/domain/old-bonuses'",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'esm',platform:'node',write:false,logLevel:'error'});
 const {oldBonusesFrom}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].contents).toString('base64'));
 return oldBonusesFrom({players:rows(tables,'players'),events:rows(tables,'events'),matches:rows(tables,'matches')},now);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [input,output]=process.argv.slice(2),{revision,tables}=JSON.parse(readFileSync(input,'utf8')),now=Date.now();
 if(rows(tables,'settings').some(x=>x.oldBonuses))throw new Error('已经删过了');
 const bonuses=await bonusesFrom(tables,now);
 writeFileSync(output,removalSql({revision,now,bonuses}).join(';\n')+';\n');
 console.log(JSON.stringify({版本:revision,有搭档加成的对局:Object.keys(bonuses.bonds).length,有积分加成的活动:Object.keys(bonuses.points).length,记录字数:JSON.stringify(bonuses).length}));
}
