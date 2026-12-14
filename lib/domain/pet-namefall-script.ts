/** 《失名夜》正式第一卷。服务端只把当前一幕投影给玩家，不能让客户端自己报节点。 */
export const namefallVolume='namefall-1' as const;
export const namefallStart='shore';
export const namefallFinish='done';
export const namefallChapters=['水往上流','谁住我家','夜船不靠岸','石碑背后的人','灯分两路','叫我一声'] as const;
export type NamefallPlace='namefall-shore'|'namefall-passage'|'namefall-stele'|'namefall-dawn';
export type NamefallSpeaker='wen'|'shadow'|'bird';
export type NamefallFight='stele'|'knots'|'ferry'|'surge'|'escort'|'final';
type Beat={text:string;speaker?:NamefallSpeaker};
export type NamefallChoice={id:string;label:string;to:string};
export type NamefallNode={
 chapter:number;title:string;place:NamefallPlace;aim:string;lines:Beat[];
 next?:string;choices?:NamefallChoice[];fight?:NamefallFight
};
const n=(text:string):Beat=>({text});
const w=(text:string):Beat=>({speaker:'wen',text});
const b=(text:string):Beat=>({speaker:'bird',text});
const s=(text:string):Beat=>({speaker:'shadow',text});
const go=(id:string,label:string,to:string):NamefallChoice=>({id,label,to});
const placeByChapter={1:'namefall-shore',2:'namefall-dawn',3:'namefall-passage',4:'namefall-stele',5:'namefall-passage',6:'namefall-shore'} as const;
const scene=(chapter:keyof typeof placeByChapter,title:string,aim:string,lines:Beat[],end:Pick<NamefallNode,'next'|'choices'|'fight'>={},place:NamefallPlace=placeByChapter[chapter]):NamefallNode=>
 ({chapter,title,place,aim,lines,...end});
export const namefallNodes:Readonly<Record<string,NamefallNode>>={
 shore:scene(1,'鱼在屋顶扑腾','接住提灯，救回青雀。',[
  n('落羽潭的水升到了天上。一个女人从空出来的潭底爬上来，一手抓着石阶，一手举着灯。你伸手拉她，她却先问：'),
  w('「我知道这盏灯怎么点，却忘了自己叫什么。你认识我也先别说。下面那东西听过一次，就能学我的声音。」'),
  n('跟你一起巡潭的青雀想提醒她，刚喊了第一个音，石缝里就有人替它应了一声。青雀脚上一紧，连扑两下也没飞起来，被拖进潭底。'),
  w('「接灯！青雀认这点光。沿石阶下去，别跟着裂缝里的声音走。」')],{next:'descent'}),
 descent:scene(1,'青雀被缠住了','选一种办法把青雀拉进灯光里。',[
  n('你照见青雀的脚环了。一道影子缠着它，正学它主人的声音。每念一个音，脚环上的名字就少一笔。'),
  s('「谁肯答应我，我就能借他的名字上岸。你也能听见我了，对吧？」'),
  b('「我才不答应！我……我叫雀雀大人！」'),
  w('「用青绳拉它最稳。你也能拿脚边那根像鹿角的树枝卡住裂缝，让下面的影子先松手。」')],{choices:[go('rope','抛青绳，先把青雀拉到灯边','rope'),go('wedge','拿鹿角枝卡住裂缝，再伸手救青雀','wedge') ]},'namefall-passage'),
 rope:scene(1,'它抓住了绳子','等青雀站稳，一起打退追上来的碑影。',[
  n('青雀顺绳飞回你肩上，抖了你一脸水。脚上的影子松开了，却转头扑向你的灯。'),b('「水里那位，我不姓大人。你也别这么叫我！」')],{next:'fight-stele'},'namefall-stele'),
 wedge:scene(1,'裂缝里少了一块','让青雀站稳，赶走已经松动的碑影。',[
  n('树枝咔哒一声卡进石缝。青雀抢先钻出来，一边翅膀沾了水；追出来的影子也被树枝扯掉了一块。'),w('「先救回它的名字。影子剩下的那截还在动！」')],{next:'fight-stele'},'namefall-stele'),
 'fight-stele':scene(1,'别让它念完','用青雀的风招打散土系影子。',[
  n('裂碑影堵住石阶。它正在念青雀刚被抹去的名字；在它念完之前，把它从石缝上打下来。')],{fight:'stele',next:'back-from-stele'},'namefall-stele'),
 'back-from-stele':scene(1,'她叫回了青雀','把带着声音的光送还给提灯人。',[
  n('影子散成几粒会说话的光。你用灯罩接住第一粒，带着青雀爬回岸上。青雀把头钻进提灯人的袖口，咬住她的手指。'),
  w('「雀仔！别咬……对，我以前就是这么叫你的。我叫闻铃。」'),
  n('她记起来了，可潭水还没有落回去。对岸多出四枚微亮的蹄印，下一枚竟踩在半空。闻铃提灯跟上你。')],{next:'forest'}),
 forest:scene(2,'门牌都写着我家','跟蹄印进树林，找留下脚印的灵鹿。',[
  n('你跟着蹄印到了林边。三间小屋挤在一起，门牌都写「我家」。屋主明明看着自己的门，却一开口就把隔壁那个人的名字叫了出来。'),
  b('「大概大家都姓我。」'),
  w('「名字串了，东西还认得人。你看，中间那位看见门边的茶壶就伸手。这壶有个碎口，她顺手转到里面。」')],{next:'door'}),
 door:scene(2,'认人不一定靠名字','帮提着空茶盘的人找到自己的屋。',[
  n('提茶盘的女人站在两扇门中间。右侧的人大声报了一个名字，她没回头；左边茶壶一磕桌角，她立刻伸手接住。')],{choices:[go('pot','拿有缺口的茶壶给她，让她自己带路','doors-return'),go('ask','先请两边住户安静，让她说说平日怎么倒茶','doors-return')]}),
 'doors-return':scene(2,'在门前把声音还给她','找出谁在林边也被缠住了。',[
  n('她把茶壶摆回左屋，转开碎口。灯里有一点光跳进她嘴里，这次叫对了自己。她不急着写门牌，先告诉你：几步外有只鹿，脚印亮着，尾巴却被石影拖着。')],{next:'deer'}),
 deer:scene(2,'尾巴上有个活结','借焰尾灵狸烧断纠住灵鹿的绳。',[
  n('星穗灵鹿站在倒伏的树根上。它每往前走一步，那条缠尾巴的绳就收紧一点。它抬脚示意你看：照亮蹄印，才能看见绳子系在哪里。跟来的焰尾灵狸把火收在尾尖，只等你指明那条绳。')],{fight:'knots',next:'ferry-bank'}),
 'ferry-bank':scene(3,'夜船载的是谁','请灵鹿带路，去接水洞下被困的人。',[
  n('灵鹿蹬掉松开的绳结，沿着悬空的水线跃了过去。林边出现一艘小船，三个人挤在船头，谁都说不全自己的名字。'),
  w('「先接人上岸。等安全了，再问他们愿意怎么称呼自己。」'),
  n('船尾有只水怪，把每个名字重复一遍就往船底压一下。借来看水路的灵龙抖开鬃毛，等你指向船尾。')],{next:'fight-ferry'}),
 'fight-ferry':scene(3,'先护住船头','用灵龙的雷招击退水怪，让旅客走上岸。',[
  n('船头离岸只差一步。把水怪引到船尾去，别让它再压低船身。')],{fight:'ferry',next:'traveller'}),
 traveller:scene(3,'有人自己交出了名字','跟还记得旧渡口的人去找石碑背面。',[
  n('三个人都上岸了。一位老人忽然认出灯架，说几十年前也是同样的灯领他过水。他还记得那个撑船的人：旧水倒灌时，撑船人自己把名字交给石碑，才让船没有翻。'),
  w('「他救过人。可这些年我们只叫他‘撑船的’，竟从来没人能说出他叫什么。」')],{next:'stone-back'}),
 'stone-back':scene(4,'石碑后面还有一人','对照亮与暗的两块石面，听清原来发生的事。',[
  n('灵鹿用蹄子拨开泥。裂碑背面有一个灯底的圆印；没裂的那一块，和它正好能拼回一处。闻铃把灯压低，亮处是今天，暗处映着那次翻船。'),
  n('岸上的人一个个走掉，只有撑船人留在水口。他把自己的名字说给石碑，让倒灌的水停住。船过了，水也停了；岸上的人却再也想不起该怎么谢他。')],{next:'echo'}),
 echo:scene(4,'原来是你在叫','听听碑影真正要什么，但不要拿活人的名字换。',[
  s('「是我撑的船。我在这里叫了这么多年。你们只要借给我一个活人的名字，我就能回去，让你们听见那些再也没回来的声音。」'),
  w('「我愿意听，也愿意叫你。但名字得你自己说，不能拿别人的来填。你抓住的人得先上岸。」'),
  n('它不回答。水面一下抬高，几位还困在回声里的人朝灯伸手；另一边，石闸被潮水推得快合了。你只来得及先去一处。')],{next:'fork'}),
 fork:scene(5,'你先救哪一边','决定先带人离开，还是替大家争取更多时间。',[
  w('「你带人走，我就去拉闸；你留下挡水，我让灵鹿领他们先上岸。别觉得你只能留下其中一边。」')],{choices:[
  go('people','先接困住的人，让灵鹿带路','escort-open'),
  go('gate','先挡住倒潮，让闻铃领人过闸','surge-open')
 ]}),
 'escort-open':scene(5,'跟着脚印，别跟着喊声','借灵凰照路、青雀断后，让被困的人跟上。',[
  n('你弯腰抬起第一个伸手的人。岸上的影子学你喊「在这里」，诱人走进水里。灵鹿踏出三枚亮印，借来的灵凰照亮石阶，青雀回头挡住追声的雾。')],{fight:'escort',next:'shore-path'}),
 'shore-path':scene(5,'带他们认出岸边','把人交给闻铃，再跟她一起回裂碑。',[
  n('最后一个人踩上真石头时，闻铃从暗处拨亮了灯。石闸没有完全关死，她用灯柄撑出一条缝。你们隔着潮水看见碑影还攥着剩下的声音。')],{next:'before-final'}),
 'surge-open':scene(5,'没人替你挡这一波','借镇岳玄武守住暗闸，让闻铃先带人走。',[
  n('你用肩抵住闸，把石阶让给惊慌的人。闻铃在上方每走一步，就扬一次灯。水怪撞向闸缝，镇岳玄武从脚底升起来托住你。')],{fight:'surge',next:'gate-path'}),
 'gate-path':scene(5,'灯还在另一边','确认人都上岸，再和闻铃回裂碑。',[
  n('浪落下去时，你头顶的石阶重新露了出来。闻铃在对岸高举灯，每有一个人过岸就朝你挥一下。最后她自己也过来了，灯没有灭。')],{next:'before-final'}),
 'before-final':scene(6,'喊你的不是妖','挡住最后一次倒潮，让岸上的人自己开口。',[
  s('「你们谁也不会记得我。灯一灭，我又只剩一个声音。」'),
  w('「你把那些名字还了，不一定马上想起自己的。但我们可以先问你，今晚愿意别人怎么叫你。」'),
  n('石缝里的潮头没有停，你看见灯光下还有几个声音被拽着。青雀、灵凰都回来了；它们会替岸上的人挡住最后一浪。')],{next:'last-fight'},'namefall-stele'),
 'last-fight':scene(6,'把最后几声抢回来','让青雀破土、灵凰压住乱风，把灯守住。',[
  n('一道土影抓住石阶，后面一股风又扑向灯。先让青雀吹开土影，换到风影时再借灵凰。')],{fight:'final',next:'return-shore'},'namefall-stele'),
 'return-shore':scene(6,'他终于有一盏灯','把最后一盏灯留给愿意回应的人。',[
  n('几粒光各自找到肯应声的人。有人叫回旧名字，有人选了一个新的，没有谁被赶去潭底顶替别人。'),
  s('「那……今晚先叫我渡人吧。有人要过水，我听得见。」'),
  n('潭水缓缓落回岸线。闻铃把第二盏灯放在旧渡口，朝他喊了一声「渡人」。他隔水应了。这一次，不是另一个人在替他说话。'),
  b('「那我还是叫大人？」'),
  w('「先帮大人把灯油拎回来。」'),
  n('天亮后，灵鹿带走一小片裂碑。你站在岸边，看到它的脚印没有进林，而是一路踏向更远的山。')],{next:namefallFinish},'namefall-dawn'),
 done:scene(6,'失名夜 · 第一卷完','倒潮停了，被偷的名字都已送回。',[
  n('这一夜已经结束。青雀回了家，闻铃守着旧渡口的两盏灯。等下一卷有了新消息，再去追灵鹿的脚印。')],{},'namefall-dawn')
};
