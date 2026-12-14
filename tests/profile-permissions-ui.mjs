import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import React from 'react';
import renderer,{act} from 'react-test-renderer';

mkdirSync('.test-output',{recursive:true});
await build({entryPoints:['app/player-profile.tsx'],bundle:true,platform:'node',format:'esm',jsx:'automatic',external:['react','react/*','react-dom','react-dom/*','lucide-react'],loader:{'.css':'empty'},banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},outfile:'.test-output/profile-policy-ui.mjs',plugins:[{name:'dialog-shells',setup(builder){
 builder.onResolve({filter:/components\/ui\/(?:alert-)?dialog$/},()=>({path:'dialogs',namespace:'profile-ui'}));
 builder.onLoad({filter:/.*/,namespace:'profile-ui'},()=>({loader:'js',contents:`import React from 'react';const Shell=({children})=>React.createElement('section',null,children);export const Dialog=({open,children})=>open?children:null;export const DialogClose=Shell,DialogContent=Shell,DialogHeader=Shell,DialogTitle=Shell,DialogDescription=Shell,AlertDialog=Dialog,AlertDialogContent=Shell,AlertDialogHeader=Shell,AlertDialogTitle=Shell,AlertDialogDescription=Shell,AlertDialogFooter=Shell,AlertDialogCancel=Shell,AlertDialogAction=Shell;`}));
}}]});
const {default:PlayerProfile}=await import(pathToFileURL(resolve('.test-output/profile-policy-ui.mjs')).href);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const player={id:'fixture-player',name:'Fictional member',ownerId:'fixture-account',profileEditMode:'gender-only',profile:{gender:'undisclosed',years:5,hand:'left',preference:'mixed',style:'existing style',racket:'existing racket'}};
const calls=[],ctx={admin:false,busy:false,name:()=>player.name,refresh:async()=>{},open:(...args)=>calls.push(args),data:{me:{id:'fixture-account',playerId:player.id,role:'member'},players:[player],matches:[],attendance:[],events:[],photos:[{id:'racket',kind:'racket',playerIds:[player.id],caption:'Existing racket photo',created:1,canDelete:false}],settings:{rules:{target:21,lead:2,ceiling:30,k:32}},achievements:{}}};
const text=node=>typeof node==='string'?node:(node?.children??[]).map(text).join('');
let ui;
try{
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:player,ctx}));});
 const buttons=()=>ui.root.findAllByType('button');
 assert.ok(!buttons().some(button=>/更换头像|修改姓名|编辑档案|调整灵环/.test(text(button))));
 const edit=buttons().find(button=>text(button)==='修改性别');assert.ok(edit);
 await act(()=>edit.props.onClick());assert.equal(calls[0][1],'profileGender');assert.deepEqual(calls[0][2],{playerId:player.id,gender:'undisclosed'});assert.deepEqual(calls[0][3].map(field=>field.key),['gender']);
 const equipment=ui.root.findAllByType('details').find(details=>text(details.findAllByType('summary')[0])==='战拍与装备');
 await act(async()=>{equipment.props.onToggle({currentTarget:{open:true}});});
 assert.equal(ui.root.findAllByType('input').filter(input=>input.props.type==='file').length,0);
 assert.ok(!buttons().some(button=>/上传照片|删除战拍|更换头像/.test(text(button))));
 assert.ok(ui.root.findAllByType('img').some(image=>image.props.src==='/api/photos/racket?size=preview'));
 await act(()=>ui.unmount());calls.length=0;
 const ownerPlayer={...player,profileEditMode:'full',giftablePets:['duck','feiyue','starDeer','feifei','chaoling','darkfox'],revocablePets:[{id:'one',kind:'feiyue',source:'gift'},{id:'two',kind:'feiyue',source:'gift'}],avatarFrames:[{id:'xmas-a'}],avatarFrame:'xmas-a'},ownerContext={...ctx,admin:true,data:{...ctx.data,me:{id:'verified-owner',playerId:'owner-player',role:'admin',isOwner:true},players:[ownerPlayer],photos:ctx.data.photos.map(photo=>({...photo,canDelete:true}))}};
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:ownerPlayer,ctx:ownerContext}));});
 assert.ok(buttons().some(button=>text(button)==='更换头像'));assert.ok(buttons().some(button=>text(button)==='修改姓名'));
 // Private stock is not shown in the gift form. Both gift-only choices remain even with identical revocable eggs.
 for(let i=0;i<2;i++){
  await act(()=>buttons().find(button=>text(button)==='赠予灵蛋').props.onClick());
  const form=calls.at(-1);assert.equal(form[1],'petGift');assert.equal(form[3][0].options[1][0],'feiyue');
  assert.deepEqual(form[3][0].options[2],['starDeer','星穗灵鹿']);
  assert.deepEqual(form[3][0].options[3],['feifei','忘忧朏朏']);
  assert.deepEqual(form[4]({kind:'feifei',playerId:'owner-player'}),{playerId:player.id,kind:'feifei'});
  assert.deepEqual(form[4]({kind:'starDeer',playerId:'owner-player'}),{playerId:player.id,kind:'starDeer'});
  assert.deepEqual(form[3][0].options[4],['chaoling','潮铃水豚']);
  assert.deepEqual(form[4]({kind:'chaoling',playerId:'owner-player'}),{playerId:player.id,kind:'chaoling'});
  assert.deepEqual(form[3][0].options[5],['darkfox','玄曜九尾']);
  assert.deepEqual(form[4]({kind:'darkfox',playerId:'owner-player'}),{playerId:player.id,kind:'darkfox'});
  assert.match(form[5],/已有同种灵宠或灵蛋也可以再送，每次确认送一颗/);
  assert.deepEqual(form[4]({kind:'feiyue',extra:6}),{playerId:player.id,kind:'feiyue'});
 }
 calls.length=0;
 await act(()=>buttons().find(button=>text(button)==='收回灵蛋').props.onClick());
 assert.equal(calls[0][1],'petGiftRevoke');assert.deepEqual(calls[0][3][0].options.map(x=>x[0]),['one','two']);
 assert.match(calls[0][3][0].options[1][1],/第 2 颗/);
 calls.length=0;
 // 宗主调整灵环: the worn frame is offered first, the payload stays strict and the dialog says no coins move.
 await act(()=>buttons().find(button=>text(button)==='调整灵环').props.onClick());
 assert.equal(calls[0][1],'frameSwap');assert.equal(calls[0][2].from,'xmas-a');assert.notEqual(calls[0][2].to,'xmas-a');
 assert.deepEqual(calls[0][3].map(field=>field.key),['from','to']);assert.equal(calls[0][3][1].options.length,37);
 // 「不换下，只添加」must not use '': the required select would treat it as unanswered and refuse to save.
 assert.deepEqual(calls[0][3][0].options[0],['add-only','不换下，只添加']);assert.ok(calls[0][3].every(field=>field.options.every(([value])=>value!=='')),'every frame option has a non-empty value');
 assert.deepEqual(calls[0][4]({from:'xmas-a',to:'ink-feather',extra:1}),{playerId:player.id,from:'xmas-a',to:'ink-feather'});
 assert.deepEqual(calls[0][4]({from:'add-only',to:'ink-feather'}),{playerId:player.id,from:'',to:'ink-feather'});assert.match(calls[0][5],/不扣也不退羽币/);calls.length=0;
 await act(()=>ui.unmount());
 // A member without any frame: the dialog opens on 「不换下，只添加」 and the payload adds the frame.
 const bare={...ownerPlayer,avatarFrames:[],avatarFrame:undefined};
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:bare,ctx:{...ownerContext,data:{...ownerContext.data,players:[bare]}}}));});
 await act(()=>buttons().find(button=>text(button)==='调整灵环').props.onClick());
 assert.equal(calls[0][2].from,'add-only');assert.deepEqual(calls[0][3][0].options,[['add-only','不换下，只添加']]);
 assert.deepEqual(calls[0][4](calls[0][2]),{playerId:player.id,from:'',to:calls[0][2].to});calls.length=0;
 await act(()=>ui.unmount());
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:ownerPlayer,ctx:ownerContext}));});
 await act(()=>buttons().find(button=>text(button)==='编辑档案').props.onClick());assert.equal(calls[0][1],'profileDetails');assert.ok(calls[0][3].some(field=>field.key==='racket'));assert.ok(calls[0][3].some(field=>field.key==='years'));
 const ownerEquipment=ui.root.findAllByType('details').find(details=>text(details.findAllByType('summary')[0])==='战拍与装备');await act(async()=>{ownerEquipment.props.onToggle({currentTarget:{open:true}});});
 assert.ok(ui.root.findAllByType('input').some(input=>input.props.type==='file'));assert.ok(buttons().some(button=>button.props['aria-label']?.includes('删除战拍')));
 await act(()=>ui.unmount());
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:ownerPlayer,ctx:{...ownerContext,data:{...ownerContext.data,bonds:{rows:[]}}}}));});
 assert.deepEqual(ui.root.findAll(node=>node.type==='details'&&String(node.props.className).includes('app-disclosure')).map(node=>text(node.findAllByType('summary')[0])).slice(0,4),['个人资料与打法','战拍与装备','道缘','比赛统计'],'道缘 comes right after the two fixed sections');
 await act(()=>ui.unmount());calls.length=0;
 const own={...player,id:'owner-player',protectedOwner:true,enabled:true,giftablePets:undefined};
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:own,ctx:ownerContext}));});
 const selfGift=buttons().find(button=>text(button)==='给自己赠蛋');assert.ok(selfGift,'宗主自己的档案不等赠予清单也有入口');
 await act(()=>selfGift.props.onClick());
 {const f=calls.pop();assert.equal(f[1],'petGift');assert.equal(f[2].kind,'');
  const kinds=f[3][0].options.map(x=>x[0]);assert.ok(kinds.includes('feiyue')&&kinds.includes('dijiang'));
  assert.ok(kinds.includes('feifei'));assert.deepEqual(f[4]({kind:'feifei'}),{kind:'feifei',playerId:'owner-player'});
  assert.ok(kinds.includes('starDeer'));assert.deepEqual(f[4]({kind:'starDeer'}),{kind:'starDeer',playerId:'owner-player'});
  assert.equal(kinds.filter(x=>x==='chaoling').length,1);assert.deepEqual(f[4]({kind:'chaoling'}),{kind:'chaoling',playerId:'owner-player'});
  assert.equal(kinds.filter(x=>x==='darkfox').length,1);assert.deepEqual(f[4]({kind:'darkfox'}),{kind:'darkfox',playerId:'owner-player'});
  assert.ok(['baize','wolf','puni','qinglong'].every(x=>!kinds.includes(x)));
  assert.throws(()=>f[4]({kind:'baize'}),/请选择/);
  assert.deepEqual(f[4]({kind:'feiyue',playerId:'another-player'}),{kind:'feiyue',playerId:'owner-player'});
 }
 await act(()=>ui.unmount());
 await act(async()=>{ui=renderer.create(React.createElement(PlayerProfile,{p:{...player,giftablePets:['feiyue']},ctx}));});
 assert.ok(buttons().every(button=>!/给自己赠蛋|赠予灵蛋/.test(text(button))),'普通成员没有赠蛋入口');
 console.log('PASS profile controls: gender-only dialog contains one field, avatar/rename/upload/delete controls absent, existing racket photo remains visible; verified owner gets full profile, rename, avatar, frame swap and racket controls; 道缘 follows 个人资料与打法 and 战拍与装备.');
}finally{if(ui)await act(()=>ui.unmount());delete globalThis.IS_REACT_ACT_ENVIRONMENT}
