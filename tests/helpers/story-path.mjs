/** 按所见线索做可重复的主线和支线验收；不跳关或伪造结果。 */
const choices={'last-light':'leave','gate-puzzle':'dot','score-museum':'unfinished',sign:'witness','cold-table':'line',
 'court-first':'stop','court-cross':'carry','court-resume':'record',chronology:'early',authority:'copy','tide-fork':'listen',order:'listen',
 'consent-desk':'ready','bridge-side':'main',evidence:'unfinished','public-clock':'fresh','final-side':'gate',
 'letter-return':'trace','map-place':'west','map-name':'blank'};
export function storyChoice(v,branch='open',extras=false){
 const seen=part=>v.clues.some(x=>x.includes(part));
 switch(v.node){
  case 'banks':return !seen('两个「负」')?'left':!seen('回声报的是')?'sound':'leave';
  case 'contradict':return !seen('甲档只计')?'a':!seen('外廊与渡口')?'b':!seen('第三步在闸')&&!seen('第三步在水闸')?'c':'check';
  case 'book':return !seen('旧羽印是')?'debt':!seen('断弦是后来')?'forge':'door';
  case 'desk':return !seen('同一案；证人栏')?'fold':!seen('双方判负使')?'bell':'sign';
  case 'ebb-echoes':return !seen('两种颜色是')?'sleeve':!seen('第三种脚步从廊')?'step':'order';
  case 'consent-desk':return branch==='sealed'&&!seen('抄手同意公开')?'cousin':branch==='sealed'&&!seen('有密封查阅栏')?'seal':'ready';
  case 'fork':return branch;
  case 'map-room':return !seen('北岸晚钟前')?'north':!seen('东岸晚钟前')?'east':!seen('西岸是唯一')?'west':'answer';
  default:return (extras?{'last-light':'drum','bridge-side':'below','stitch-question':'right','final-side':'invitation','spare-question':'all'}[v.node]:undefined)??choices[v.node];
 }
}
