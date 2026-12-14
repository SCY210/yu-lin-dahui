export type OpeningChoice='rope'|'wedge';
type Beat={speaker?:'wen';text:string};
export type OpeningScene={place:'namefall-shore'|'namefall-passage'|'namefall-stele'|'namefall-dawn';title:string;beats:Beat[]};
export const openingScenes={
 fall:{place:'namefall-shore',title:'潭水流进了天上',beats:[
  {text:'你先听见鱼在屋顶扑腾。再抬头，落羽潭已经升到半空，水里倒挂着整条岸。一个女人从空出的潭底爬上来，提灯对着你的脸，上下照了两遍。'},
  {speaker:'wen',text:'「你认识我吧？先别把我的名字说出来。下面那东西，听见一次，就能学会一次。」'},
  {text:'一团青羽从她背后的提篮里飞出，对着水洞叫：「闻——」第二个音还没落，洞里先应了声。青雀像被看不见的手拎住脚，直直坠了进去。'},
  {speaker:'wen',text:'「那笨鸟记住了我的姓，忘了我说不能叫！接灯，给它照条回来的路。」'},
 ]},
 descend:{place:'namefall-passage',title:'水下的第二个音',beats:[
  {text:'灯照到一块从中断开的石碑。裂缝里有个拖水的东西，正用女人的嗓子唤青雀。它念一个音，青雀的脚环就抹掉一笔。那鸟一急，竟把自己叫成了「雀雀大人」。裂缝里笑了一声：「再有一个活人应我，我就能出去。别让我再对空岸说话。」'},
  {speaker:'wen',text:'「别跟着它念。绳子能把鸟拉出来；你脚边那截像鹿角的枯枝，也许能撑开裂缝。你选，我拉紧灯绳。」'},
 ]},
 battle:{place:'namefall-stele',title:'抢回下一个名字',beats:[]},
 shoreWin:{place:'namefall-stele',title:'没有被叫到的人',beats:[
  {text:'碑影最后吐出来的不是声音，是一小撮光。它们想往青雀身上落，你用灯罩把其中一团接住。光碰在铁壁上，变出女人那只沾满湿泥的手，接着又缩回去。'},
  {speaker:'wen',text:'「它偷走的是别人叫我时的声音。连我的灯都忘了，它在等谁来提。」'},
  {text:'青雀把头钻进她袖口，咬住她的手指不放。她疼得一缩，下意识骂了声「雀仔」。青雀立刻抬头，终于像是知道有人在叫它。'},
 ]},
 end:{place:'namefall-dawn',title:'一盏只认名字的灯',beats:[
  {text:'你把灯里的光捂到她掌上。她张了两次嘴，第三次才出声：「闻铃。」青雀学她叫了声「铃」，然后十分得意地补了一声「大人」。'},
  {text:'水没有落回去。对岸多出四枚微亮的蹄印，踩在空中，离地一掌。它们通向另一块没有裂痕的石面；那上面压着一枚陌生的石板印，和潭底那块合起来，恰好少了一角。'},
  {speaker:'wen',text:'「那边有人比我们先下过潭。给灯留点油；下一次听见我叫你，先看看我提没提灯。」'},
 ]},
} satisfies Record<string,OpeningScene>;
export type OpeningSceneId=keyof typeof openingScenes;
export const openingPaths={
 rope:{label:'抛青绳，先把青雀拖回灯边',effect:'青雀带着完整气血出战；碑影仍是完整的。',after:'青雀抓绳跳进你的灯圈，扑扇两下就站稳了。没有一起上来的，还有它脚环上那道快被抹完的字。'},
 wedge:{label:'横进鹿角枝，撑开要合上的裂缝',effect:'青雀气血略少；裂碑影更容易打散。',after:'鹿角枝啪一声弯成了弓。青雀一边羽毛吸饱了水，碑影也被撑开一道口子。下一声，已经从那条裂口传出来。'},
} as const;
export const openingTurns=8;
