import type { Story } from './stories';

export const encounters: Record<string, Story> = {
  stray: {
    category: '日常',
    sprite: 'cat',
    title: '仓库里多了一双眼睛',
    text: '夜班员工偷偷在仓库里养了一只流浪猫。{pet}叼着自己的小碗，往旁边挪了一点。',
    choices: [
      {
        key: 'adopt',
        label: '给小花搭个窝',
        amount: -60,
        result: '小花留下了。从此{pet}在街上多了个玩伴。',
        project: 'kitten',
      },
      {
        key: 'home',
        label: '送到码头的领养站',
        amount: 0,
        result: '船长带走了小花，承诺寄回近照。',
        next: 'photo',
        days: 3,
      },
    ],
  },
  photo: {
    category: '回信',
    sprite: 'cat',
    title: '见习船猫',
    text: '照片上，小花正端坐在船头。船长说它守住了整船的鱼干，想付一笔谢礼。',
    choices: [
      { key: 'gift', label: '收下护航谢礼', amount: 150, result: '船长把谢礼放在了猫碗里。' },
      { key: 'treat', label: '换成鱼干给小花', amount: 0, result: '船猫的厨房多了一大罐鱼干。' },
    ],
  },
  recipe: {
    category: '日常',
    sprite: 'bakery',
    title: '今日新菜，海盐面包盅',
    text: '面包工坊的小餐厅把浓汤装进面包里。试吃的客人连碗都吃掉了，厨师想正式写进菜单。',
    choices: [
      {
        key: 'menu',
        label: '印一批新菜单',
        amount: -90,
        result: '海盐面包盅成了招牌菜。',
        project: 'soup',
      },
      {
        key: 'sample',
        label: '先办一桌试吃会',
        amount: 80,
        result: '客人们留下了餐费和一摞改良建议。',
      },
    ],
  },
  merchant: {
    category: '日常',
    sprite: 'market',
    title: '雾里来的神秘商人',
    text: '一个裹着斗篷的商人推来一口木箱。箱子里有海浪声，他却坚持说装的是明天。',
    choices: [
      {
        key: 'buy',
        label: '买下会唱歌的木箱',
        amount: -75,
        result: '木箱暂时打不开。商人说，等两次涨潮。',
        next: 'box',
        days: 2,
      },
      {
        key: 'stall',
        label: '租给他一个临时摊位',
        amount: 55,
        result: '商人付清摊租，趁退潮离开了。',
      },
    ],
  },
  box: {
    category: '回信',
    sprite: 'market',
    title: '木箱里的海',
    text: '搭扣自己弹开了。箱底是一台能把海风录进贝壳的机器，游客争着戴上耳机。',
    choices: [
      {
        key: 'record',
        label: '录一批海声贝壳',
        amount: 280,
        result: '最后一枚贝壳里录进了{pet}的呼噜声。',
      },
      { key: 'return', label: '把贝壳送回海滩', amount: 0, result: '退潮时，整片海滩在轻声哼唱。' },
    ],
  },
  map: {
    category: '日常',
    sprite: 'cat',
    title: '林子里的藏宝图',
    text: '{pet}从林子里钻出来，尾巴上粘着半张藏宝图。红叉旁边画着一只和它一模一样的爪印。',
    choices: [
      {
        key: 'dig',
        label: '和宠物去寻宝',
        amount: -45,
        result: '挖到一只锈住的铁盒，先泡两天。',
        next: 'treasure',
        days: 2,
      },
      {
        key: 'trade',
        label: '把图卖给探险家',
        amount: 70,
        result: '探险家留下了定金，{pet}又钻进了林子。',
      },
    ],
  },
  treasure: {
    category: '回信',
    sprite: 'cat',
    title: '一盒旧船票',
    text: '铁盒里装满了手绘船票。收藏家想买断它们，{pet}却一直按着画有猫爪的那张。',
    choices: [
      {
        key: 'exhibit',
        label: '布置船票小展',
        amount: 0,
        result: '猫爪船票被挂在展厅正中。',
        project: 'museum',
      },
      {
        key: 'sell',
        label: '留下猫爪票，卖掉其余的',
        amount: 420,
        result: '收藏家付清了款，{pet}抱着那张票睡着了。',
      },
    ],
  },
  partners: {
    category: '日常',
    sprite: 'person1',
    title: '两份辞呈，一张计划书',
    text: '两名员工想在下班后合伙开夜宵铺。他们把计划书压在辞呈上，希望还能保留白天的工作。',
    choices: [
      {
        key: 'back',
        label: '借给他们一辆餐车',
        amount: -260,
        result: '辞呈被撕掉了。两人正在排练吆喝声。',
        next: 'supper',
        days: 4,
      },
      {
        key: 'test',
        label: '先摆一晚摊',
        amount: 85,
        result: '试卖的炒面很受欢迎，他们把分成送来了。',
      },
    ],
  },
  supper: {
    category: '回信',
    sprite: 'person1',
    title: '夜宵铺亮灯了',
    text: '餐车前排起长队。两位合伙人把第一碗面端给你，问要不要把这摊生意做下去。',
    choices: [
      {
        key: 'join',
        label: '入股深夜食堂',
        amount: 0,
        result: '夜班员工终于能吃上热饭了。',
        project: 'diner',
      },
      {
        key: 'cash',
        label: '收回餐车和分红',
        amount: 490,
        result: '两个人攒够了本钱，买下了自己的餐车。',
      },
    ],
  },
  settle: {
    category: '日常',
    sprite: 'inn',
    title: '只买了单程票的游客',
    text: '海风旅店的常客把回程票退了。她想在这里定居，替走错路的游客画地图。',
    choices: [
      {
        key: 'stay',
        label: '帮她安家',
        amount: -120,
        result: '新镇民住进了小镇。街上常能见到她为游客指路。',
        project: 'guide',
      },
      {
        key: 'visit',
        label: '请她当一天向导',
        amount: 75,
        result: '她带着游客走遍小镇，分了一份导览费给你。',
      },
    ],
  },
};
