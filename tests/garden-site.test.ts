import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanOrigin,siteInfoFrom} from '../lib/site-mode';
import {existsSync} from 'node:fs';
import {gardenBrand,gardenHeadRewrites,gardenManifest} from '../lib/garden-brand';
import {handoffUrl,ticketFromHash} from '../lib/site-handoff';
import {ClubNavigation,type NavigationMode,type NavigationPort} from '../lib/client/club-navigation';
import {assertClubUntouched,gardenDeployEnv,gardenWorkerConfig,validateGardenSite} from '../scripts/lib/garden-config.mjs';

const club='https://yu-lin-dahui.example',garden='https://xunling-shu.example';

test('site origins accept only plain https origins (http only on this machine)',()=>{
 assert.equal(cleanOrigin(garden+'/'),garden);
 assert.equal(cleanOrigin('http://127.0.0.1:8801'),'http://127.0.0.1:8801');
 for(const bad of ['http://evil.example','https://u:p@x.example','https://x.example/path','https://x.example/?q=1','javascript:alert(1)','',42,undefined])assert.equal(cleanOrigin(bad),undefined,String(bad));
});

test('the club only links to the garden site, the garden site only back to the club, and never to itself',()=>{
 assert.deepEqual(siteInfoFrom({}),{mode:'club'});
 assert.deepEqual(siteInfoFrom({YULIN_GARDEN_ORIGIN:garden}),{mode:'club',gardenOrigin:garden});
 assert.deepEqual(siteInfoFrom({YULIN_APP_MODE:'garden',YULIN_CLUB_ORIGIN:club,YULIN_GARDEN_ORIGIN:'https://other.example'}),{mode:'garden',clubOrigin:club});
 assert.deepEqual(siteInfoFrom({YULIN_GARDEN_ORIGIN:garden},garden),{mode:'club'},'pointing at itself is ignored');
 assert.deepEqual(siteInfoFrom({YULIN_APP_MODE:'other',YULIN_GARDEN_ORIGIN:'http://evil.example'}),{mode:'club'});
});

test('a handoff ticket rides after # and only a well-formed ticket is read back',()=>{
 const ticket='a'.repeat(43);
 const url=new URL(handoffUrl(garden,ticket));
 assert.equal(url.origin,garden);assert.equal(url.search,'');assert.equal(ticketFromHash(url.hash),ticket);
 assert.equal(new URL(handoffUrl(garden,ticket,'?page=pets')).search,'?page=pets');
 for(const hash of ['','#','#handoff=short','#handoff='+'a'.repeat(42)+'!','#other='+ticket])assert.equal(ticketFromHash(hash),null,hash);
});

function browser(href:string,mode:NavigationMode,remembered:string|null=null){
 const entries=[{href,state:null as unknown}];let index=0;
 const port:NavigationPort={href:()=>entries[index].href,state:()=>entries[index].state,push:(state,url)=>{entries.splice(index+1);entries.push({state,href:new URL(url,entries[index].href).href});index++},replace:(state,url)=>{entries[index]={state,href:new URL(url,entries[index].href).href}},go:()=>{},scrollY:()=>0,scrollTo:()=>{}};
 const store={getItem:()=>remembered,setItem:()=>{}};
 return {navigation:new ClubNavigation(port,'member-A','session-one',store,mode),get href(){return entries[index].href}};
}

test('the garden site has no court home page: the root, home links and back-to-home all land on the garden',()=>{
 const b=browser(garden+'/','garden');
 assert.equal(b.navigation.route.page,'pets');
 b.navigation.navigate({page:'treasure'});assert.equal(b.navigation.route.page,'treasure');
 b.navigation.navigate({page:'home'});assert.equal(b.navigation.route.page,'pets');
 b.navigation.replaceRoute({page:'home'});assert.equal(b.navigation.route.page,'pets');
 assert.equal(browser(garden+'/?page=home','garden').navigation.route.page,'pets');
});

test('once the garden moved away, the club no longer opens on the garden from the remembered choice',()=>{
 assert.equal(browser(club+'/','club','pets').navigation.route.page,'pets','unchanged while the garden lives in the club');
 assert.equal(browser(club+'/','away','pets').navigation.route.page,'home');
 assert.equal(browser(club+'/?page=pets','away').navigation.route.page,'pets','an explicit garden link is still recognised so the app can forward it');
});

const built={name:'yu-lin-dahui',topLevelName:'yu-lin-dahui',main:'index.js',assets:{directory:'../client'},vars:{YULIN_HOSTING_PROVIDER:'cloudflare',YULIN_RELEASE_CHANNEL:'private',YULIN_GARDEN_ORIGIN:garden},
 triggers:{crons:['0 * * * *']},migrations:[{tag:'pet-duel-v1',new_sqlite_classes:['PetDuelRoom']}],
 durable_objects:{bindings:[{name:'PET_DUEL',class_name:'PetDuelRoom'},{name:'CLUB_READER',class_name:'ClubReader'}]},
 d1_databases:[{binding:'DB',database_name:'site-creator-d1',database_id:'db-id'}]};
const site={name:'xunling-shu',borrowFrom:'yu-lin-dahui',origin:garden,vars:{YULIN_APP_MODE:'garden',YULIN_CLUB_ORIGIN:club}};

test('the garden Worker reuses the club build, borrows every durable object and runs no schedule',()=>{
 const config=gardenWorkerConfig(built,site);
 assert.equal(config.name,'xunling-shu');assert.equal(config.topLevelName,'xunling-shu');assert.equal(config.workers_dev,true);
 assert.deepEqual(config.triggers,{crons:[]});assert.deepEqual(config.migrations,[]);
 assert.deepEqual(config.durable_objects.bindings,[{name:'PET_DUEL',class_name:'PetDuelRoom',script_name:'yu-lin-dahui'},{name:'CLUB_READER',class_name:'ClubReader',script_name:'yu-lin-dahui'}]);
 assert.deepEqual(config.vars,{YULIN_HOSTING_PROVIDER:'cloudflare',YULIN_RELEASE_CHANNEL:'private',YULIN_APP_MODE:'garden',YULIN_CLUB_ORIGIN:club});
 assert.deepEqual(config.d1_databases,built.d1_databases,'same database');
 assert.equal(config.main,'index.js');assert.deepEqual(config.assets,built.assets,'same bundle and static files');
 assert.equal(built.name,'yu-lin-dahui','the club configuration is not modified');
});

test('the garden Worker refuses shared builds, other Workers and unexpected settings',()=>{
 assert.throws(()=>gardenWorkerConfig({...built,vars:{YULIN_HOSTING_PROVIDER:'cloudflare'}},site),/private build/);
 assert.throws(()=>gardenWorkerConfig({...built,name:'other'},site),/club Worker first/);
 assert.throws(()=>gardenWorkerConfig({...built,vars:{...built.vars,YULIN_GARDEN_ORIGIN:'https://elsewhere.example'}},site),/different garden/);
 assert.throws(()=>validateGardenSite({...site,borrowFrom:'xunling-shu'}),/borrow/);
 assert.throws(()=>validateGardenSite({...site,vars:{...site.vars,MIGRATION_EXPORT_TOKEN:'x'}}),/Unexpected/);
 assert.throws(()=>validateGardenSite({...site,origin:'http://xunling.example'}),/https/);
 assert.throws(()=>validateGardenSite({...site,vars:{YULIN_CLUB_ORIGIN:club}}),/garden/);
});

test('the cloud build cannot redirect the garden deployment onto the club Worker',()=>{
 const env=gardenDeployEnv({WRANGLER_CI_OVERRIDE_NAME:'yu-lin-dahui',WRANGLER_CI_MATCH_TAG:'x',wrangler_ci_generate_preview_alias:'true',CLOUDFLARE_ACCOUNT_ID:'acct',PATH:'p'});
 assert.equal(Object.keys(env).some(key=>/^wrangler_ci_/i.test(key)),false);
 assert.equal(env.CLOUDFLARE_ACCOUNT_ID,'acct');assert.equal(env.PATH,'p');assert.equal(env.CI,'1');
 assert.doesNotThrow(()=>assertClubUntouched(['v1'],['v1']));
 assert.throws(()=>assertClubUntouched(['v1'],['v2']),/changed the club/);
 assert.throws(()=>assertClubUntouched([],[]),/changed the club/,'an unknown club state is never treated as safe');
});

test('the garden site carries its own name and icons, never the club brand',()=>{
 const manifest=gardenManifest();
 assert.equal(manifest.name,'寻灵');assert.equal(manifest.short_name,'寻灵');
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'));
 for(const file of [gardenBrand.logo,gardenBrand.apple,gardenBrand.icon192,gardenBrand.icon512,gardenBrand.maskable])assert.ok(existsSync('public'+file),file);
 for(const rule of gardenHeadRewrites)assert.doesNotMatch(rule.value,/羽林|shuttle|classic|wuxia/,rule.selector);
 assert.ok(gardenHeadRewrites.some(rule=>rule.selector==='link[rel="apple-touch-icon"]'));
});
