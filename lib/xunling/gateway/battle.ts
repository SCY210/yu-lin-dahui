// 由灵宠仓库 tools/live-store/export.mjs 从 lib/gateway-fake/battle.ts（3b8c91a，有未提交改动）导出。不要在这里改，改灵宠仓库再导一次。
import type { Account, State } from '../../domain/types';
import { fail } from '../../domain/types';
import { petBattleView, petManualSettle } from '../../domain/pet-battle';
import { petMaxHp, sortieShare } from '../../domain/pet-battle-rules';
import { botLevel, botLook, botTierInfo, botTiers } from '../../domain/pet-bots';
import { petLevelOf } from '../../domain/pet-catalog';
import { fightStage } from '../../domain/pet-health';
import { manualFight, manualMoveOf, manualOpenMs, type ManualMove } from '../../domain/pet-manual-battle';
import { readySkills } from '../../domain/pet-duel-rules';
import { realmLedger } from '../../domain/realm-rating';
import type { PetManualBattle } from '../../domain/pet-catalog';
import { checkContract, type BattleTurn, type BotPanel, type PetTurnIntent, type TurnOption } from '../contracts/generated/spirit-garden';

export type PendingBattle = { id:string; moves:ManualMove[] };

function play(m:PetManualBattle,moves:ManualMove[]) {
  return manualFight(m.attackers,m.defenders,m.seed,m.v,moves,false,undefined,m.field);
}

function turnOf(m:PetManualBattle,moves:ManualMove[]): BattleTurn | undefined {
  const st = play(m,moves);
  if (st.end) return;
  const [a,b] = st.sides;
  const choices:TurnOption[] = [];
  if (st.replace !== 0) for (const skill of readySkills(st,0)) {
    choices.push({choice:'skill',skill:skill.id,label:skill.name});
  }
  a.pets.forEach((p,to)=>{
    if (p.hp>0 && to!==a.active) choices.push({choice:'switch',to,label:'换上 '+p.name});
  });
  choices.push({choice:'auto',label:'托管一招'},{choice:'forfeit',label:'认输'});
  return {battleId:m.id,turn:moves.length+1,choices,allyHp:a.pets[a.active].hp,rivalHp:b.pets[b.active].hp};
}

/** 三档傀儡。种类看种子，品阶和等级跟着出征的那只，和结算时生成的是同一只。 */
function botPanel(s:State, playerId:string, bots:NonNullable<ReturnType<typeof petBattleView>['bots']>, petIds:string[]): BotPanel {
  const items = s.players.find(p=>p.id===playerId)?.pets?.items ?? [];
  return {
    refreshAt: bots.refreshAt ?? undefined,
    foes: botTiers.map((tier,i)=>{
      const {kind,name} = botLook(bots.seeds[i],tier);
      return {tier,label:botTierInfo[tier].name,name,kind,win:bots.rewards.win[i],fine:bots.rewards.fine[i],stats:petIds.flatMap(petId=>{
        const pet = items.find(p=>p.id===petId), stage = pet && fightStage(pet);
        if (!pet || !stage) return [];
        const level = botLevel(tier,petLevelOf(pet));
        return [{petId,stage,level,hp:petMaxHp(kind,stage,level)}];
      })};
    }),
  };
}

export function battleBoard(s:State, a:Account, now:number, revision:number, accountScope:string, pending?:PendingBattle) {
  const view = petBattleView(s,a,realmLedger(s,now),now);
  const m = s.players.find(p=>p.id===a.playerId)?.pets?.manual;
  return checkContract('BattleBoard',{
    revision,accountScope,serverTime:now,left:view.sorties.left,cap:view.sorties.cap,
    next:view.sorties.next ?? undefined,block:view.block ?? undefined,
    opponents:view.opponents.map(({playerId,name,kind,stage,hp,max,team,wounded,recovering,guardRecovering,fighting})=>
      ({playerId,name,kind,stage,hp,max,team,wounded,recovering,guardRecovering,fighting})),
    pets:Object.entries(view.pets).map(([id,{hp,max,resting,wounded,recovering,guardRecovering}])=>
      ({id,hp,max,resting,hpReady:hp>=max*sortieShare,wounded,recovering,guardRecovering})),
    bots:view.bots ? botPanel(s,a.playerId,view.bots,Object.keys(view.pets)) : undefined,
    manual:m ? turnOf(m,pending?.id===m.id ? pending.moves : []) : undefined,
  },'strict');
}

export function advanceManual(s:State, playerId:string, now:number, pending?:PendingBattle, input?:PetTurnIntent) {
  const m=s.players.find(p=>p.id===playerId)?.pets?.manual;
  if (!m) {
    if (input) fail('409: 这场斗法已结束');
    return;
  }
  const moves = pending?.id === m.id ? [...pending.moves] : [];
  const expired = now>=m.at+manualOpenMs;
  if (input) {
    if (input.battleId !== m.id || input.turn !== moves.length+1) fail('409: 斗法或回合不匹配');
    if (!expired) {
      const current = turnOf(m,moves);
      const option = current?.choices.find(c=>c.choice===input.choice && c.to===input.to && c.skill===input.skill);
      const move = option && manualMoveOf({...option,type:option.choice});
      if (!move) fail('当前不能这样出招');
      moves.push(move);
    }
  }
  // 先按原引擎验证整条输入。只在已结束或达到原有上限时调用一次结算。
  if (!expired && !play(m,moves).end) return {id:m.id,moves};
  if (!petManualSettle(s,playerId,m.id,moves,now)) fail('无法结算这场斗法');
}
