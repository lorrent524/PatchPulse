/* PatchPulse 0.8 — offline candidate events for Simplified Chinese.
 * The review is the evidence. The English fields only use the controlled phrases
 * below. No arbitrary excerpt, account name or guessed reproduction step is copied.
 * All public offsets index Array.from(original), never UTF-16 or normalized text.
 */
(function install(factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.PPEvents08 = api;
})(function makeAnalyzer() {
  'use strict';

  // Topic nouns are context, not a complaint. Independent symptoms are listed
  // separately so an action ("open the map") never implies a defect in the map.
  const subjects = {
    localization: /翻译|译文|译名|译本|汉化|机翻|简中|繁中|简体中文|繁体中文|中文|官中|中翻|本地化|字幕|翻错|翻对|错译|漏译|误译|乱码|译错/,
    controller: /手柄|摇杆|摇棍|扳机键|陀螺仪|十字键|键鼠|键盘|鼠标|按键|改键|键位|输入法|控制器|震动|xbox|dualsense|joy-?con|gamepad/,
    stability: /闪退|崩溃|崩了|黑屏|白屏|卡死|死机|报错|启动|进不去|无响应|crash/,
    performance: /帧|优化|卡顿|性能|流畅度|流畅性|卡成|fps|掉速|内存|显存/,
    save: /存档(?!点|站|处)|存盘|存读档|存檔|读档|坏档|丢档|掉档|云存|进度|档位/,
    network: /联网|联机|匹配|服务器|网络|断网|连接|离线|掉线|延迟|联不上|联不进|掉房|房主|房间|wifi|wi-fi|ping/,
    balance: /伤害|数值|惩罚|难度|平衡|小怪|攻击力|血量|掉落|判定|削弱|加强|战斗|跑图|跑尸|无敌帧|体力消耗/,
    ui: /菜单|界面|地图|背包|面板|字[号体]|按钮|图标|分辨率|提示框|ui|hud|小字|设置|对话框|进度条/,
    content: /过场|剧情|动画|教程|内容|主线|支线|任务|关卡|dlc|引导|对白|台词|角色|关底|结局|对话|存档点|复活点/,
    other: /游戏|程序|客户端|问题|故障|bug|毛病|商店|音效|音量|音乐/
  };
  const labels = {
    localization: 'Chinese localization quality', controller: 'Controller operation',
    stability: 'Game stability', performance: 'Game performance', save: 'Save integrity',
    network: 'Network connectivity', balance: 'Gameplay balance', ui: 'Interface behavior',
    content: 'Game content', other: 'Unspecified game issue'
  };
  // Stronger, more descriptive senses come first within a family.
  // Pairs of synonymous symptoms share the same family key.
  const symptoms = [
    ['stability', 'crash', /退回桌面|弹回桌面|跳回?桌面|回到桌面|跳出到桌面/, 'Crash to desktop'],
    ['stability', 'crash', /闪退|崩溃|崩了|崩掉|(?<=就|老|总|又|会|频繁)崩(?:$|[啊吧呀])|crash|程序.{0,3}异常退出|游戏.{0,5}(?:自动退出|直接退了)/, 'Game crash'],
    ['stability', 'black', /黑屏|屏幕.{0,5}全?黑了|画面.{0,4}(?:黑了|一片黑)/, 'Black screen'],
    ['stability', 'white', /白屏|花屏|画面撕裂|画面花了/, 'Visual display corruption'],
    ['stability', 'freeze', /卡死|死机|卡住不动|画面.{0,4}(?:定格|冻住|卡住)|未响应|无响应|没响应|挂起不动/, 'Game freeze'],
    ['stability', 'loading', /无限(?:加载|读条|转圈)|加载.{0,5}(?:卡住|卡在|转圈|不动|进不去|没完)|卡在.{0,5}(?:加载|读条|进度条)|读条.{0,4}(?:卡住|卡死|不动|没完)/, 'Loading does not complete'],
    ['stability', 'launch', /(?:进|登|上)不去|进不来|进不了|打?不开(?:游戏|客户端)|(?:无法|没法|不能)(?:再)?(?:启动|开游戏|打开游戏|进入游戏|进游戏)|启动(?:不了|失败|不起来)|开不了游戏|游戏.{0,4}(?:打不开|开不起来|起不来)/, 'Cannot enter the game'],
    ['stability', 'error', /报错|错误代码|弹出错误|报了个错|报致命错误/, 'Game error message'],

    ['save', 'loss', /吞档|丢档|删档|掉档|清档|没档了|档没了|档丢了|档(?:给|被)?吞了|把.{0,6}档.{0,4}(?:吞|抹|删)|丢(?:了|失)?(?:我的?)?存档|(?:存档(?!点)|存盘|进度(?!条)|云档|老档|旧档|记录).{0,9}(?:被吞|吞了|人间蒸发|没了|不见|消失|丢|清空|归零|删了|删掉|抹掉|没掉|清零|没保存|白打)/, 'Save data or progress lost'],
    ['save', 'rollback', /回档|回滚|(?:进度|存档).{0,8}(?:倒退|退回|回到|回退)/, 'Saved progress rolled back'],
    ['save', 'corrupt', /坏档|炸档|存档.{0,7}(?:坏了|损坏|损毁|坏掉|破损|损毁)|档坏了/, 'Corrupted save data'],
    ['save', 'sync', /(?:云存档|云同步|存档同步).{0,6}(?:冲突|失败|覆盖|同步不了|不同步|同步不上)/, 'Cloud save synchronization failure'],
    ['save', 'read', /读档.{0,4}(?:失败|报错|读不出)|(?:读不出|载入不了|无法读取|不能读|无法载入|读不了).{0,6}(?:档|进度)|存档.{0,5}(?:读不出|读不了|加载不了)/, 'Cannot load a save'],
    ['save', 'write', /存不[了上进]|(?:没法|无法|不能)(?:保存(?:进度)?|存档)|存档失败|没(?:有)?自动存|不自动存|自动存档.{0,6}(?:失效|没用|不工作|失败)/, 'Cannot save progress'],

    ['performance', 'frames', /一秒[一二三四五六七八九1-9]帧|掉帧|降帧|丢帧|跌帧|爆帧|帧数?.{0,4}(?:掉|低|跌|降|跳水|腰斩|暴跌|砍半|不稳|掉到)|低帧|fps.{0,7}(?:掉|低|不稳|跌|降)|帧率.{0,5}(?:波动|不稳定)/, 'Frame rate drops'],
    ['performance', 'stutter', /卡顿|一卡一卡|卡得|卡的要命|卡到|卡成|很卡|太卡|好卡|真卡|就卡(?:了|$)|不流畅|卡一下|卡几秒|卡半天|一顿一顿|掉成ppt|像幻灯片/, 'Stuttering or choppy gameplay'],
    ['performance', 'memory', /(?:显存|内存).{0,5}(?:泄漏|漏了|爆了|爆满|占满|越.{0,3}越高)|爆显存|爆内存/, 'Excessive memory use'],
    ['performance', 'delay', /(?:读条|加载|读图).{0,4}(?:太慢|很慢|太久|半天|好久|很久|等很久)/, 'Long loading times'],

    ['controller', 'drift', /漂移|飘移|摇杆.{0,4}(?:自己动|乱动|偏移|回不了中)/, 'Analog stick drift'],
    ['controller', 'binding', /(?:无法|没法|不能|不让|不支持)(?:自定义)?(?:改键|改按键|改键位|重绑|改绑)|改不了键|改键.{0,5}(?:失效|没用)|键位冲突|按键冲突/, 'Control remapping or binding conflict'],
    ['controller', 'bindReset', /(?:键位|改键|按键|键位设置).{0,10}(?:重置|还原|回默认|变回默认|不保存|没保存)|(?:回|变回|恢复)(?:了)?默认(?:按键|键位)/, 'Custom bindings revert to defaults'],
    ['controller', 'input', /吞(?:了)?(?:键|输入|指令|按键)|按不出|搓不出|(?:输入|按键|操作|指令).{0,7}(?:被吃|吃了|丢失|没反应|无效|延迟|失灵|不灵|失效|不响应|不听使唤)|方向.{0,4}(?:误判|乱跳|不对)|(?:跳跃|冲刺|交互|攻击).{0,5}(?:按不出来|没反应|按不出|失灵)/, 'Input not registered correctly'],
    ['controller', 'detect', /识别不了|识别不到|不识别|检测不到|(?:没法|无法)识别|不认手柄|认不出手柄|连不上手柄/, 'Controller not detected', /手柄|摇杆|键盘|鼠标|控制器|xbox|gamepad/],
    ['controller', 'rumble', /(?:震动|振动).{0,4}(?:没了|失效|不停|异常|没有|不对)|不震动|没有震动/, 'Controller vibration issue'],

    ['network', 'match', /匹配.{0,6}(?:不到|不上|太慢|失败|超时|没[有人]|半天|太久)|排不到人|匹配不进/, 'Matchmaking failure or delay'],
    ['network', 'lag', /高延迟|丢包|延迟.{0,5}(?:高|爆|飙|大|严重)|ping.{0,4}(?:高|飙|爆|跳)|网络波动/, 'Network latency or packet loss'],
    ['network', 'connect', /连接失败|连接超时|(?:连|登|联)不上|登录失败|服务器.{0,5}(?:炸|崩|挂|瘫|满了)|无法联机|不能联机|连不了机/, 'Connection failure'],

    ['ui', 'size', /(?:字(?!幕)|字号|字体|文字|ui|图标).{0,6}(?:太小|小得|看不清|好小|很小|小到|糊了)|(?:看不清|读不清).{0,5}(?:字|ui|字幕)/, 'Interface text or icons are hard to read'],
    ['ui', 'layout', /(?:文本|字[体幕]?|按钮|对话框|ui|贴图|图标|菜单|界面|提示框).{0,6}(?:溢出|超出|挤在|出框|缺失|重叠|遮住|挡住|被挡|错位|截断|截掉|变形|消失|不显示)/, 'Interface text or elements are clipped or misplaced'],
    ['ui', 'interaction', /点不了|点不动|按钮没反应|关不掉|打不开|关不上|无法打开|无法关闭/, 'Interface control does not work', /背包|菜单|面板|按钮|地图|界面|设置|窗口|ui/],
    ['content', 'skip', /(?:跳不过|不能跳|不能快进|跳不了|没法跳|无法跳|不让跳|不可跳|不支持跳)/, 'Cutscene or dialogue cannot be skipped', /对白|过场|剧情|对话|台词|演出|动画|片头|片尾|教程|cg/],
    ['content', 'progress', /卡关|软锁|卡任务|坏档点|(?:任务|主线|剧情|流程).{0,8}(?:卡住|触发不了|不触发|卡了|无法继续|完不成|交不了|没法继续)|(?:无法|没法|不能)推进|无法通关/, 'Progression blocked'],
    ['content', 'length', /内容.{0,5}(?:太少|太短|不足|很少|贫乏)|流程.{0,4}(?:短|太长)|重复度.{0,4}高/, 'Content length or repetition'],
    ['balance', 'retry', /跑图.{0,6}(?:远|久|太累|折磨)|跑尸.{0,6}(?:远|久|折磨|分钟)|(?:复活|长椅|存档点|复活点).{0,10}(?:太远|太少|太稀|太长|跑半天)|回去.{0,4}太远/, 'Long return route after a failed attempt'],
    ['balance', 'damage', /伤害.{0,6}(?:过高|太高|太离谱|太低|高得|爆炸)|一[击刀下]秒|一[刀下]两血|两血伤害|血太厚|刮痧/, 'Combat damage or enemy durability'],
    ['balance', 'difficulty', /为难而难|为了难而难|太难了|难度.{0,5}(?:不合理|太高|太低|过高|过低|陡|离谱|失衡)|数值.{0,4}(?:不合理|失衡|崩了|超模)|判定.{0,6}(?:不对|有问题|离谱|不合理|太大|奇怪)|平衡性.{0,3}(?:差|烂)/, 'Difficulty or combat balance'],
    ['other', 'payment', /重复扣款|扣了两次|扣了两遍|扣钱.{0,5}没到|付了钱.{0,5}没/, 'Purchase or billing problem'],
    ['other', 'audio', /没声音|没有声音|声音.{0,4}(?:丢了|没了|断了|消失|忽大忽小)|爆音|破音|音画不同步|音效丢失/, 'Audio playback problem']
  ];

  const language = [
    ['encoding', /乱码|全是方块|一堆方块|变成方块|一排问号|口口口/, 'Garbled Chinese text'],
    ['meaning', /左右.{0,5}(?:反|倒)|左(?:转|边|侧|方)?.{0,6}右(?:转|边|侧|方)?.{0,5}(?:反|翻对|译对)|(?:左|右)转?.{0,6}(?:写成|译成|翻成|变成|说成)(?:了)?[左右]/, 'Left and right reversed in Chinese directions'],
    ['meaning', /(?:出发地|起点|始发站).{0,4}(?:目的地|终点|终点站).{0,8}(?:反|颠倒)|(?:目的地|终点).{0,4}(?:出发地|起点).{0,6}反/, 'Origin and destination reversed in the text'],
    ['meaning', /错译|误译|翻错|译错|弄反|写反|意思.{0,5}(?:反|不对|变了|错)|翻反|译反|把.{1,14}(?:翻成|译成|写成|翻译成)|乱加戏|擅自加戏|过度翻译|(?:翻译|译文|字幕|中文).{0,6}(?:搞反|错了|错误|有误|不准|对不上原文)/, 'Incorrect Chinese translation'],
    ['name', /译名.{0,5}(?:乱|怪|不一|不同|不对|难听|错|改来改去)|(?:人名|术语|叫法|地名|名字).{0,6}(?:不一致|不统一|译错|翻错|乱翻|前后不一)/, 'Incorrect or inconsistent translated terms'],
    ['missing', /漏译|漏翻|未翻译|没翻译|没有翻译|没翻[啊了过]?|翻漏|没汉化|(?:没有|没|无|不支持|缺少)(?:简体)?(?:中文|简中|字幕|汉化)|(?:简中|中文|字幕|汉化).{0,5}(?:没了|缺失|丢了|没有(?!问题|毛病|错)|不见了)|(?:切成|切回|变成|跳成|冒出|全是|还是|夹着|又是)英文/, 'Missing Chinese localization or untranslated text'],
    ['tone', /(?:人设|角色|口吻|语气|文风).{0,8}(?:不符|不对|不搭|出戏|崩了|突兀|奇怪|怪)|玩梗过度|滥用梗|乱玩梗|夹带私货/, 'Chinese dialogue tone or characterization'],
    ['read', /生硬|拗口|不通顺|不自然|语序.{0,5}(?:乱|怪)|机翻|机器翻译|不知所云|看不懂|读不懂|难懂|读不通|看得难受|看不明白|不知.{0,3}在说什么|翻译腔|看不下去|晦涩/, 'Unnatural or hard-to-follow Chinese wording']
  ];

  // A location, patch date, object or platform alone is not a trigger.
  const actions = [
    [/拉(?:响|动|一下|了)?(?:火车)?汽笛|鸣笛/, 'Pulling the whistle'],
    [/上(?:了)?(?:列|火)?车|登(?:上)?列车/, 'Boarding the train'],
    [/进(?:入)?(?:车)?站|到站|进站台/, 'Entering the station'],
    [/出站|离开车站/, 'Leaving the station'],
    [/(?:打开|点开|开启|切到|按出|调出|开)(?:了下?|小)?地图.{0,6}(?:返回|退[出回]|关闭)/, 'Returning from the map'],
    [/(?:打开|点开|开启|切到|按出|调出|开)(?:了下?|小)?地图/, 'Opening the map'],
    [/(?:关掉|退出|关闭|关)(?:小)?地图/, 'Closing the map'],
    [/(?:打开|点开|进入|按下|开)(?:了)?(?:背包|物品栏|道具栏)/, 'Opening the inventory'],
    [/(?:打开|点开|进入|开)(?:了)?(?:菜单|设置)/, 'Opening the menu or settings'],
    [/(?:打开|点开|进入|开)(?:了)?(?:图鉴|日志|任务栏)/, 'Opening the journal'],
    [/开(?:宝)?箱|打开(?:宝)?箱/, 'Opening a chest'],
    [/alt\+?tab|切出(?:去)?再切回|切回游戏|切屏|切换窗口/, 'Switching applications'],
    [/(?:进入|切换到|切成|切到|开)(?:了)?全屏/, 'Switching to full screen'],
    [/(?:加入|进|进了|进入)(?:朋友的?|好友的?|队友的?|新)?房间/, 'Entering a room'],
    [/进(?:了|入)?(?:主)?城|回城/, 'Entering town'],
    [/传送|快速旅行/, 'Fast travel'],
    [/过图|切(?:换)?(?:地图|场景)|换图/, 'Changing areas'],
    [/(?:进入|进去|进了|进到|刚进|一进)(?:第[一二三四五六七八九十\d]+[关章]|关卡)|第[一二三四五六七八九十\d]+[关章].{0,3}进去/, 'Entering a level'],
    [/打[完死](?:了)?(?:boss|首领)|击败(?:了)?(?:boss|首领)/, 'Defeating a boss'],
    [/开打|进入战斗|打(?:boss|首领)/, 'Entering combat'],
    [/跳过.{0,4}(?:过场|剧情|动画)|跳剧情/, 'Skipping a cutscene'],
    [/读(?:取)?(?:旧|老|存)?档|载入(?:存档|进度)|加载存档/, 'Loading a save'],
    [/自动存档|自动保存/, 'Autosaving'],
    [/(?:手动|点|按|选择)(?:保存|存档)|存档(?:时|后|就)/, 'Saving progress'],
    [/重启|重开游戏|重新(?:启动|开游戏|进游戏|打开游戏|进入游戏)|再进游戏|下次打开/, 'Restarting the game'],
    [/(?:点|按)(?:了|下)?(?:开始游戏|启动|游玩)|(?:进|打开|启动|开)游戏(?:后|时|就)|一(?:进|打开|启动)游戏|游戏一启动/, 'Launching the game'],
    [/(?:断开|关掉|关闭|拔掉)(?:wifi|网络|网线)|断网|离线(?:时|后|玩|启动|模式下)/, 'Playing offline'],
    [/(?:拔掉|拔出)(?:手柄|控制器)|拔插手柄/, 'Unplugging the controller'],
    [/(?:插上|插入|接上|连上|接入)(?:了)?(?:手柄|控制器)/, 'Connecting a controller'],
    [/复活|重生/, 'Respawning'],
    [/(?:按(?:下|了)?|点|使用|一)冲刺|冲刺(?:时|后|就)/, 'Dashing'],
    [/二段跳|连跳/, 'Double jumping'],
    [/(?:按(?:下|了)?|点|一)跳(?:跃)?|跳跃(?:时|后|就)/, 'Jumping'],
    [/下劈|下砸/, 'Performing a downward attack'],
    [/蓄力/, 'Charging an attack'],
    [/(?:按(?:下|了)?|点|一)攻击|攻击(?:时|后|就|的时)/, 'Attacking'],
    [/(?:点|按|选择)(?:下|了)?继续(?:游戏)?/, 'Selecting Continue'],
    [/(?:进入|进|播放|看)过场(?:动画)?/, 'Playing a cutscene'],
    [/(?:跳过|跳完|结束)教程/, 'Finishing or skipping the tutorial']
  ];

  const requested = [
    ['content', /跳过|跳剧情|跳动画|快进/, 'Option to skip cutscenes or dialogue'],
    ['content', /再战|重打|重玩|挑战打过的/, 'Option to replay completed encounters'],
    ['controller', /改键|重绑|改绑|自定义按键/, 'Custom control bindings'],
    ['controller', /手柄|控制器/, 'Controller support'],
    ['ui', /排序|整理背包/, 'Inventory sorting controls'],
    ['ui', /字号|调大字|字体/, 'Adjustable text size'],
    ['balance', /长椅|复活点|存档点/, 'Additional checkpoints'],
    ['network', /离线|单机模式/, 'Offline play'],
    ['save', /自动存档|自动保存/, 'Automatic saving'],
    ['localization', /重翻|重译|重做翻译|重新翻译/, 'Revision of the Chinese translation'],
    ['localization', /中文|简中|汉化/, 'Chinese language support'],
    ['ui', /按钮|屏蔽|开关/, 'Additional interface control']
  ];

  // The cue types are intentionally independent. A report, a denial and a
  // completed repair can all be present for one symptom in different clauses.
  const aspect = {
    denial: /从(?:来|始至终)?(?:都|就|也)?(?:没有?|未|不曾)|从没|从未|^(?:并)?不是(?!没|不|未|因为|说没)|压根(?:儿)?(?:就)?没|没(?:有)?(?:遇到|碰到|经历|见|感觉到|发现|出现|发生)(?:过)?|不存在|并(?:无|没有?|不)|没有(?:任何)?(?:问题|毛病)|没(?:问题|毛病|事)(?!了)|毫无问题|没这(?:个)?(?:问题|毛病)|未(?:遇到|出现|发生)|不觉得|没(?:有)?觉得|并不认为/,
    repair: /(?:修|改|搞|调|弄|补|做|治|翻|译)(?:得|的)?(?:好(?!评|像|看|听|棒|用|玩|顺|难|差|怪|烂)|完(?!美)|对|正常|妥)|修复|修掉|已经修了|修正|解决|根治|治愈|恢复(?:了正常|正常|了)|搞定|改善|好转|消失了|不见了|顺畅(?:多)?了|流畅(?:多)?了|不如以前.{0,4}(?:卡|差)|没(?:有)?以前那么|(?:问题|毛病|故障)(?:是|已经)?好了|(?:也|倒|都|全|终于|已经)好了|(?:这次|现在|已经|终于)正常|通顺(?:多)?了|好多了|正常了|能(?:够)?(?:看懂|读懂|用|玩|进去)了|没事了|没问题了|(?:终于|总算|现在|已经|这次|这版|目前|如今|后来|上周|昨天|这回|全都|都|全|完全|彻底)(?:也|都|又|才|是|还)?(?:好(?:了|多了)|正常|能看懂|看懂了?|很顺|很流畅|没问题)|^(?:好了|正常了|没事了|问题没了)$/,
    unrepaired: /(?:没有?|并未|未|不能|不算|哪有|哪里|谈不上|压根不|根本不|还不|不是|没法|无法)(?:真(?:的|正)?|能|把它|被|完全|彻底|给|得到|有|算|怎么|解决掉|能把|好好|成功|实质性){0,4}(?:修|改|翻对|译对|治|解决|好转|改善|恢复|好(?:了|起来)|搞定|正常)|(?:修|改|治|解决)(?:了个寂寞|不(?:了|好|掉|完)|个屁|了也没用)|(?:修复|修好|解决).{0,3}(?:失败|无效)|没(?:有)?(?:被)?(?:彻底)?根治|没救|毫无改善|一点(?:也|都)?没变|没(?:有)?任何改善/,
    reappeared: /复发|重现|卷土重来|死灰复燃|回来了|又来了|老毛病又|老问题又|(?:再次|重新|又一次|再一次|又开始|又在|又给我|又突然|又莫名|又莫名其妙)|又(?!(?:好|快|能|可以|正常|修|稳|变好|流畅|不|没))(?=.{0,8}(?:了|断|掉|崩|卡|闪退|没了|黑屏|出错|丢|出问题|出现|挂|坏|失灵|炸))/,
    ongoing: /依然|仍然?|照样|还是|一直|照旧|照常|经常|老是|总是|还(?:在|会|有|没|不|是|得|要)|天天|每次|频繁|时不时|动不动|依旧|照掉|照崩|照卡|照断|一如既往/,
    past: /曾(?:经)?|当初|当时|以前|之前|先前|起初|起先|最初|原先|早先|一开始|原来|(?:首发|旧|老|上(?:一|个)?)(?:版本?|补丁)|更新前|前几版|上周|去年|前阵子|过去(?:的|会)|那时/,
    now: /现在|如今|目前|这(?:一|个)?(?:版本?|次|回)|最新(?:版|补丁)|今天|刚才|刚刚|至今|到现在|更新(?:以|之)?后|补丁(?:以|之)?后|改完后|后来|结果|实际(?:上)?|实测/,
    vague: /出(?:了)?问题|有(?:些|点)?问题|有毛病|有bug|不对劲|有点怪|奇怪|怪怪的|太差|很差|差劲|稀烂|很烂|烂透|真烂|糟糕|离谱|垃圾|一塌糊涂|拉胯|不行|不太行|不好|难受|太糟|不喜欢|差评|恶心|没反应|没响应|有异常|失灵|失效|坏了|不能用|用不了|没法用|不好用|不工作|难用|不正常|有点问题/,
    speaker: /听说|据说|据称|传闻|传言|听人说|有人|别人|人家|大伙都说|听朋友|评论区|评论里|热评|群里|网上说|(?:官方|开发者|开发组|厂商|作者|客服|补丁说明|补丁日志|公告|更新日志|日志|新闻|帖子|攻略|帖子里|论坛).{0,6}(?:说|写|称|报|提到|显示|承诺|提及|反馈|表示|修复了)|(?:我(?:的)?|有个|一个)?(?:网友|同学|同事|主播|队友|室友|朋友|好友|舍友|群友|群主|我哥|我弟|他|她|他们|别的玩家)(?:手柄|那|有|的|在|也|那边|的|用|说|称|都|反馈|表示|遇到|反映|告诉|抱怨|玩|会|一|总|讲|更新|进)/,
    self: /我(?:这(?:里|边|台|儿|次)|试|看|这|自己|本人|却|反而|倒|实际|现在|还是|也|就|没|遇到|碰到|用|刚|一|的(?:游戏|手柄|电脑|存档|客户端))|本人|亲测|实测|自己试/,
    conditional: /如果|假如|假设|要是|要不是|倘若|万一|假使|以为|还以为|本以为|是不是|有没有|会不会|好(?:了)?没$|是否|不确定|不知道|不知道是不|没试过|可能会|据我猜|也许|貌似|听起来|担心|害怕|怕它|怕又|说不准|没准|暂时没/,
    ask: /希望|建议|拜托|请求|求(?:你|个|救|修|改|加|重|出|给|优化|汉化|求)|能否|可否|能不能|可不可以|能不[能]?给|请(?:给|加|补|修|改|把|优化|支持|增加)|想要|最好(?:加|能|把)|什么时候(?:能|才|可以)|麻烦(?:你|修|改|看)|想让|期待(?:加入|支持|增加)|能加|加个|给个|得修|快修|赶紧修/,
    irony: /才(?:有)?怪|个鬼|个锤子|个屁|个寂寞|个毛|个头|就怪了|信你个|骗谁|才不信|并没有[啊吧]?$|呵呵.{0,3}才/,
    contrast: /^(?:可是|不过|但是|但|然而|可我|反而|却|实际|其实|结果|偏偏|而是|倒是|只是)/
  };

  function splitReview(chars) {
    const pieces = [];
    let left = 0, quoteDepth = 0, sinceQuote = false, before = '';
    function cut(right, delimiter) {
      let a = left, b = right;
      while (a < b && /\s/u.test(chars[a])) a++;
      while (a < b && /\s/u.test(chars[b - 1])) b--;
      if (a < b) {
        const raw = chars.slice(a, b).join('');
        const value = raw.normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200f\ufeff]+/gu, '');
        if (value) pieces.push({start: a, end: b, value, before, after: delimiter,
                                quoted: sinceQuote || /^[“「『"]/.test(value)});
        before = delimiter;
      } else if (delimiter && !/[,，、]/.test(delimiter)) before = delimiter;
      sinceQuote = quoteDepth > 0;
      left = right;
    }
    const join = /(?:但(?:是)?|不过|然而|反而|而是|结果|可是|却|只是|因为|现在|如今|今天|后来|而且|并且|同时|另外|接着|实际上|事实上|至今|更新(?:之|以)?后|补丁(?:之|以)?后|这(?:一|个)?版本?|这次|上周|昨天|(?:我这边|我这里|我自己|亲测|实测))/y;
    const raw = chars.join('');
    for (let i = 0, pos = 0; i < chars.length; pos += chars[i++].length) {
      const c = chars[i];
      if (/[。！？!?；;，,、：:\n\r…]/.test(c) || (c === '.' && !/\d/.test(chars[i+1] || ''))) {
        cut(i, c);
        left = i + 1;
        continue;
      }
      if (!quoteDepth && i > left) {
        join.lastIndex = pos;
        if ((join.test(raw) && chars[i - 1] !== '不' && chars[i - 1] !== '虽' &&
             !(c === '但' && chars[i-1] === '非') && !/[在到]/.test(chars[i-1])) ||
            i - left >= 240) cut(i, '');
      }
      if (/[“「『]/.test(c)) quoteDepth++;
      else if (/[”」』]/.test(c)) quoteDepth = Math.max(0, quoteDepth - 1);
      else if (c === '"') quoteDepth = quoteDepth ? 0 : 1;
    }
    cut(chars.length, '');
    return pieces;
  }

  function findTopic(s, fallback) {
    // When several objects occur, the affected one generally follows the action.
    let index = -1, topic = fallback;
    for (const [t, pattern] of Object.entries(subjects)) {
      if (t === 'other') continue;
      const at = s.search(pattern);
      if (at > index) { index = at; topic = t; }
    }
    return topic || (subjects.other.test(s) ? 'other' : '');
  }

  function action(s) {
    const pair = actions.find(([pattern]) => pattern.test(s));
    return pair ? pair[1] : '';
  }

  function detect(s, topic, context, previous) {
    const results = [];
    function add(t, key, match, issue, generic = false) {
      if (results.some(x => x.topic === t && x.key === key)) return;
      results.push({topic: t, key, at: match ? match.index : 0, word: match ? match[0] : '', issue, generic});
    }
    const localized = subjects.localization.test(s) || (context === 'localization' && !/剧情|攻略|说明书|评价/.test(s)) ||
      /把.{1,14}(?:翻成|译成|翻译成)|译.{0,3}不通|写反|出发地.{0,6}目的地|左转.{0,8}右转/.test(s);
    if (localized && !/(?:的是|的只是|的其实是)(?:攻略|帖子|评论|社区|玩家|我自己)/.test(s)) {
      for (const [key, pattern, title] of language) {
        const match = pattern.exec(s);
        if (!match) continue;
        if (key === 'missing' && /没有(?:中文|简中|翻译|字幕)(?:问题|错误)|没有翻译(?:错|问题|出错)|没翻错|没有(?:以前|那么|之前|再|旧版|太大|明显|任何)/.test(s)) continue;
        let issue = title;
        if (key === 'encoding' && /字幕/.test(s)) issue = 'Garbled Chinese subtitles';
        if (key === 'read' && /对白|对话|台词/.test(s)) issue = 'Chinese dialogue is hard to follow';
        add('localization', key, match, issue);
      }
    }
    const disconnect = /掉线|断线|断连|断联|断开连接|连接中断|断掉|失去连接|断了|掉了线|掉连接|(?:老是?|还在|总是?|经常|时不时|还是|就|天天|动不动|又|再也没|不再)断(?:$|啊|呀|过)/g;
    for (const disconnected of s.matchAll(disconnect)) {
          if (/声音断了|折断了|中断了|断了腿|打断了/.test(s)) continue;
      const owner = s.slice(0, disconnected.index).split(/和|跟|以及|同时|还有/).at(-1);
      const t = subjects.controller.test(owner) || (context === 'controller' && !/网|服务器|匹配|联机/.test(owner))
        ? 'controller' : 'network';
      if (/掉线|断线|断连|断联|断开连接|连接中断|掉了线/.test(disconnected[0]) || ['controller','network'].includes(context) || subjects.controller.test(s) || subjects.network.test(s)) {
        add(t, 'link', disconnected, t === 'controller' ? 'Controller disconnects' : 'Network disconnection');
      }
    }
    for (const [t, key, pattern, title, requires] of symptoms) {
      const match = pattern.exec(s);
      if (!match || (requires && !requires.test(s) && t !== context)) continue;
      // "I had a meltdown", "the economy collapsed" and game terms aren't crashes.
      if (key === 'crash' && /心态|心情|精神|笑|服务器|人设|数值|剧情|经济|我(?:人|都)?崩/.test(s) && !/闪退|游戏崩|程序崩|crash/.test(s)) continue;
      if (key === 'launch' && /进不去(?:房间|背包|菜单|地图|副本)|(?:站|门|房间|地图|菜单|背包|服务器)进不去/.test(s)) continue;
      if (key === 'delay' && /延迟/.test(s) && t === 'network' && subjects.controller.test(s)) continue;
      if (key === 'freeze' && /(?:按键|手柄|按钮|输入|鼠标|键盘).{0,6}(?:没|无)响应/.test(s)) continue;
      if (key === 'interaction' && /游戏打不开|打不开游戏/.test(s)) continue;
      if (key === 'connect' && results.some(x => x.key === 'detect')) continue;
      if (key === 'write' && /无法保存(?:设置|键位)|不能保存(?:设置|键位)/.test(s)) continue;
      if (key === 'loss' && /进度条|剧情|回忆/.test(match[0])) continue;
      if (key === 'error' && results.some(x => x.key === 'read')) continue;
      if (key === 'skip' && /跳不过(?:去|平台|坑|障碍)/.test(s)) continue;
      let issue = title;
      if (key === 'launch' && /离线|断网/.test(s)) issue = 'Cannot launch the game offline';
      if (key === 'frames' && /帧数低|帧率低|低帧|一秒/.test(s)) issue = 'Low frame rate';
      if (key === 'loss' && /存档|丢档|档没|档丢/.test(s)) issue = 'Save file lost';
      add(t, key, match, issue);
    }
    if (!results.length && previous && /(?:回|变回|恢复)(?:了)?默认/.test(s) && previous.topic === 'controller') {
      add('controller','bindReset',null,'Custom bindings revert to defaults');
    }
    if (!results.length && topic === 'controller' && /没(?:有)?反应|失灵|不灵|按不动|没响应|无响应|没用|不响应/.test(s)) {
      add(topic, 'input', null, 'Controller input not registered');
    }
    if (!results.length && aspect.ask.test(s)) {
      const request = requested.find(([,pattern]) => pattern.test(s));
      if (request) add(request[0], 'feature', null, request[2]);
    }
    if (!results.length && localized && /说好的.{0,6}(?:中文|汉化|简中|翻译)呢$/.test(s)) {
      add('localization', 'missing', null, 'Availability of promised Chinese localization');
    }
    // A generic target is allowed only with an explicit negative or repair cue.
    // Avoid inventing an issue for praise, bare product names or unrelated words.
    if (!results.length && topic &&
        (aspect.vague.test(s) || aspect.unrepaired.test(s) || aspect.reappeared.test(s) ||
         aspect.ask.test(s) || aspect.repair.test(s) || /才怪|才有怪|个鬼|^并没有$|修好了吗|修复了吗|好了没有|还在|照旧|没再|没变|还是会|还是有|依然会|仍然会|没(?:有)?遇到|没(?:有)?碰到|又犯了|不再|再也没/.test(s))) {
      add(topic, 'general', null, labels[topic], true);
    }
    return results.sort((a,b) => a.at - b.at);
  }

  // Distinguish "didn't crash" from "didn't fix the crash". A bare denial
  // has no implied previous defect. Past experience alone is not current.
  function classify(s, hit, frame) {
    const {prior, reported, hypothetical, question, asking} = frame;
    const prefix = s.slice(0, hit.at);
    const denied = /(?:没(?:有)?|不(?:会)?|无|未(?:曾)?|不曾|避免|别|禁止)(?:再|出现过?|遇[到见]过?|发生过?|碰到过?|什么|明显|过|任何|怎么|过一次|过类似|严重的)?$/.test(prefix) ||
      aspect.denial.test(s) || /(?:手柄|按键|网络|游戏)(?:都)?(?:没|无)(?:有)?(?:任何)?(?:问题|异常)/.test(s);
    const notFixed = aspect.unrepaired.test(s);
    const fixed = (aspect.repair.test(s) ||
      (/问题|毛病|闪退|卡顿|断连|掉线|掉帧|黑屏/.test(s) && /(?:终于|已经|总算|问题|毛病)没(?:有)?了|(?:闪退|掉帧|黑屏|断连)没了/.test(s)) ||
      (hit.topic === 'save' && /回来了|找回来|恢复了/.test(s))) && !/如果|想要|希望/.test(s) && !/(?:存档|档|进度|图标|文字|声音|字幕|按钮|记录|道具|按键).{0,4}(?:消失了|不见了)/.test(s);
    const stopped = /(?:不会|不再|再也不|没再)(?:掉|丢|断|卡|崩|闪|黑|进不去)|不再|再也没|再也不|再没|没再|未再|没有再|不会再|不复存在/.test(s) ||
      (denied && (prior || aspect.now.test(s) || /终于|总算|了$/.test(s)) && !/从来|从没|从未/.test(s)) ||
      (prior && /现在没|现在不|这次没|暂时没|没遇|没再|没事了|正常了|很顺|很流畅|看懂了/.test(s));
    const repeated = (aspect.reappeared.test(s) || /又没了|又不见了/.test(s)) && !/又.{0,5}又|又不(?:是|会)/.test(s);
    const current = aspect.ongoing.test(s) || /这次|刚|现在|今天|亲测|实测/.test(s);
    function state(status, reason) { return {status, reason}; }
    if (/不用担心|不必担心|无需担心|别怕|不怕|不用怕|没必要担心/.test(s) ||
        /^(?:没说|我没说|不要说|别说是|不代表|不等于)/.test(s)) return null;
    if (/没(?:有)?人说|并非|没说过/.test(s)) return null;
    if (prior && prior.status === 'reported' && denied && !notFixed) return null;
    if (reported) return state('reported', '复述他人或公告，未确认本人遭遇');
    if (aspect.irony.test(s) && (fixed || stopped || prior || hit.generic)) {
      return state('current', '反讽否定了修复或好转');
    }
    if (asking && !notFixed && (!aspect.ongoing.test(s) || hit.key === 'feature')) {
      return state('request', '表达希望、建议或功能诉求');
    }
    if (question && !/^(?:为什么|为啥|怎么又|怎么还|咋又|凭什么)/.test(s) && !notFixed) {
      return state('unclear', '询问状态，不能视为故障已发生或已修复');
    }
    if (hypothetical && !(prior && stopped && /暂时没/.test(s))) {
      return state('unclear', '假设、担忧或不确定的描述');
    }
    if (notFixed) return state('current', '明确否定修复或改善');
    if ((stopped || fixed) && !/(?:修复|修好|解决)(?:了)?(?:以后|之后|后).{0,6}(?:依然|仍然|还是|又)/.test(s)) {
      return state('resolved', stopped ? '明确表示不再出现或目前未再遇到' : '明确表示修复、恢复或好转');
    }
    if (denied || /(?:一点|并|完全|根本|也|倒是)?没(?:有)?(?:出现|碰到|遇到|发生|问题|事|毛病)|从不|不曾/.test(s)) return null;
    if (aspect.past.test(s) && !aspect.now.test(s) && !/一直.{0,8}到现在/.test(s)) {
      return state('unclear', '仅说明过去遇到，当前状态未知');
    }
    if (repeated || (prior && prior.status === 'resolved' && current && !hit.generic)) {
      return state('recurring', '出现再次发生的线索');
    }
    if (hit.generic && !aspect.vague.test(s) && !aspect.ongoing.test(s)) return null;
    return state('current', hit.generic ? '明确负面评价，细节仍需核对' : '直接描述问题，未见否定或修复');
  }

  function analyze(text) {
    if (typeof text !== 'string' || !text.trim()) return [];
    const chars = Array.from(text);
    const pieces = splitReview(chars);
    const events = [], latest = new Map();
    let previous = null;
    for (let i = 0; i < pieces.length; i++) {
      const row = pieces[i], s = row.value;
      const hard = /[。.!！?？;；\n\r]/.test(row.before);
      const reset = /[\n\r]/.test(row.before) || /^(?:因为|所以|我看|反正我|事实上)/.test(s) || aspect.contrast.test(s) || aspect.self.test(s);
      const last = previous && previous.events.at(-1);
      const own = findTopic(s, '');
      const adjacent = previous && row.start - previous.end < 8;
      const inherits = adjacent && (!hard || aspect.irony.test(s) || aspect.now.test(s) || aspect.reappeared.test(s) ||
        aspect.repair.test(s) || aspect.unrepaired.test(s) || aspect.ongoing.test(s) ||
        /^(?:修|好|这|那|已经|再|没|不|暂时|终于|总算|其实|又|刚|但|然而)/.test(s));
      const context = inherits ? previous.topic : '';
      const intent = aspect.ask.test(s) || (inherits && !hard && !reset && previous.asking && !last && !/(?:就|每次|经常|老是|一直|动不动)/.test(s));
      const reported = aspect.speaker.test(s) || (row.quoted && !/[”」』"].{2,}/.test(s)) ||
        (inherits && !hard && !reset && previous.reported && !/倒是|我试/.test(s));
      const hypothetical = aspect.conditional.test(s) || (inherits && !hard && !reset && previous.hypothetical && !last && !aspect.now.test(s));
      const question = /[?？]/.test(row.after) || /[吗嘛]$|好了没$/.test(s);
      const concrete = action(s);
      let topic = own || context;
      if (context === 'localization' && /看懂|读懂|通顺/.test(s)) topic = context;
      if (!own && !context && adjacent && previous.topic && /^(?:仍然会|还是会|还是有)/.test(s)) topic = previous.topic;
      if (topic === 'other' && context && /问题|毛病|bug|故障/.test(s)) topic = context;
      if (!topic && /(?:老毛病|老问题|游戏坏了)/.test(s)) topic = 'other';
      const hits = detect(s, topic, context, last);
      const unit = {value: s, end: row.end, start: row.start, topic, events: [], reported, asking: intent,
                    hypothetical, action: concrete};
      // A detached follow-up ("opening the map is when it happens") can
      // clarify the trigger. Do not copy a trigger from an unrelated sentence.
      if (!hits.length && adjacent && last && concrete && !last.trigger && !reported && !hypothetical &&
          /最明显|的?时候|就(?:会|这样)|才(?:会|出现)|必现|可复现|就能复现/.test(s)) {
        last.trigger = concrete;
        last.end = row.end;
        unit.events.push(last);
        unit.topic = last.topic;
      }
      const refer = inherits && !hard && !reset && !last && !/没(?:有)?人说/.test(previous.value) &&
        (previous.action || previous.reported || previous.asking || previous.hypothetical ||
         (previous.topic && previous.topic !== 'other' && !own));
      // For adjacent symptoms, isolate local negation and share only explicit
      // plural aspect, e.g. "both crashes and stalls have been fixed".
      const coordinated = hits.length > 1 && /(?:和|跟|以及|还有|也没|或)/.test(s);
      const all = (coordinated && (aspect.denial.test(s) || /^(?:没|无)|不再|没有再|再也没|没再|再也不|没.{0,6}也没/.test(s))) ||
        /(?:全都|都|一起|全部|一并|统统|均).{0,6}(?:修|好|解决|消失|正常|没|不再|还有|还在|复发)/.test(s);
      if (all && inherits && !own && last && hits.length <= 1 && (!hits.length || hits[0].generic)) {
        hits.length = 0;
        for (const e of previous.events) hits.push({topic: e.topic, key: e.key, issue: e.issue, at: 0, word: '', generic: true});
      }
      for (let j = 0; j < hits.length; j++) {
        const hit = hits[j];
        const related = latest.get(hit.topic);
        const prior = related && i - related.index <= 3 &&
          (related.key === hit.key || related.generic || hit.generic) ? related : null;
        const lo = j ? hits[j-1].at + hits[j-1].word.length : 0;
        const hi = j+1 < hits.length ? hits[j+1].at : s.length;
        const local = hits.length === 1 || all ? s : s.slice(lo, hi);
        const clue = {...hit, at: hit.at - (all ? 0 : lo)};
        const frame = {
          prior, reported, hypothetical, question,
          asking: intent && !(aspect.ongoing.test(s) && hit.key !== 'feature') &&
            !(prior && prior.status === 'current' && hit.generic)
        };
        let status = classify(local, clue, frame);
        if (!status) continue;
        if (status.status === 'reported' && prior && ['current','recurring','resolved'].includes(prior.status)) continue;
        if (status.status === 'unclear' && prior && prior.status !== 'unclear') continue;
        const trigger = (hits.length === 1 ? concrete : action(local)) ||
          (refer && previous.action) || '';
        // Keep independently reproducible transitions apart. Reappearance after
        // repair is one timeline even when the new symptom has another trigger.
        const newScene = prior && trigger && prior.trigger && trigger !== prior.trigger &&
          !['reported','unclear'].includes(prior.status) && status.status !== 'recurring';
        const usePrior = prior && !newScene && !(status.status === 'request' && prior.status !== 'request');
        const start = refer ? previous.start : row.start;
        if (usePrior) {
          // A follow-up changes one candidate in place, not a second ticket.
          // Preserve specific evidence across generic "it's fixed now" clauses.
          if (!hit.generic && (prior.generic || hit.issue.length > prior.issue.length)) {
            prior.issue = hit.issue;
            prior.key = hit.key;
            prior.generic = false;
          }
          if (prior.status === 'recurring' && status.status === 'current') {
            status = {status: prior.status, reason: prior.reason};
          }
          if (trigger) prior.trigger = trigger;
          else if (prior.status === 'reported' && status.status !== 'reported') prior.trigger = '';
          Object.assign(prior, status, {end: row.end, index: i});
          if (!unit.events.includes(prior)) unit.events.push(prior);
        } else {
          const e = {topic: hit.topic, key: hit.key, issue: hit.issue, generic: hit.generic,
                     start, end: row.end, trigger, index: i, ...status};
          events.push(e);
          unit.events.push(e);
          latest.set(hit.topic, e);
        }
        unit.topic = hit.topic;
      }
      if (row.before === '、' && last && unit.events.length) {
        unit.events.unshift(...previous.events.slice(-12).filter(e => !unit.events.includes(e)));
        if (all && unit.events.at(-1).status === 'resolved') {
          for (const e of unit.events) Object.assign(e, {end: row.end, status: 'resolved', reason: '并列问题一并说明已修复'});
        }
      }
      previous = unit;
    }
    const seen = new Set(), result = [];
    for (const {topic, status, start, end, issue, trigger, reason} of events) {
      const identity = [topic, status, issue, trigger].join('|');
      if (seen.has(identity)) continue;
      seen.add(identity);
      result.push({topic, status, start, end, quote: chars.slice(start, end).join(''), issue, trigger, reason});
    }
    return result;
  }

  return Object.freeze({analyze});
});
