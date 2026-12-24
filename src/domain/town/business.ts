import type { Story } from './stories';

export const business: Record<string, Story> = {
  milk: {
    category: '经营',
    sprite: 'cafe',
    title: '鲜奶又涨价了',
    text: '供货单上的奶价被改了三次。店主想和牧场直接签约，也可以把今天的甜品换成清爽的果茶。',
    choices: [
      {
        key: 'supply',
        label: '预付牧场直供金',
        amount: -240,
        result: '牧场记下了小镇的订单，等第一批鲜奶送到。',
        next: 'dairy',
        days: 3,
      },
      { key: 'tea', label: '临时改卖果茶', amount: 40, result: '果茶卖完了，省下一笔进货费。' },
    ],
  },
  dairy: {
    category: '回信',
    sprite: 'farm',
    title: '第一车鲜奶',
    text: '牧场赶早送来了鲜奶，还附上了一罐奶油。附近几家小店也想搭这趟车。',
    choices: [
      {
        key: 'line',
        label: '开通鲜奶专线',
        amount: 0,
        result: '各店合摊运费，专线每天清晨发车。',
        project: 'milkRun',
      },
      { key: 'batch', label: '转卖这批鲜奶', amount: 460, result: '鲜奶在日出前就卖光了。' },
    ],
  },
  lumber: {
    category: '经营',
    sprite: 'mill',
    title: '邻镇急购建材',
    text: '邻镇要赶在雨季前修好栈桥。工坊的备料够装一船，包下运输还能拿到尾款。',
    choices: [
      {
        key: 'ship',
        label: '垫付运费，送货上门',
        amount: -140,
        result: '满载建材的货船赶着潮水出发了。',
        next: 'bridge',
        days: 3,
      },
      {
        key: 'pickup',
        label: '让对方来提货',
        amount: 160,
        result: '对方在码头点清货款，自己把货装上了船。',
      },
    ],
  },
  bridge: {
    category: '回信',
    sprite: 'mill',
    title: '栈桥通航',
    text: '邻镇寄来通航邀请。桥头那块木牌上，刻着小镇的名字。',
    choices: [
      {
        key: 'route',
        label: '用尾款换长期运输权',
        amount: 0,
        result: '两镇间有了固定的货运航线。',
        project: 'freight',
      },
      {
        key: 'pay',
        label: '结清建材尾款',
        amount: 630,
        result: '船长带回了货款和一截剪彩的红绸。',
      },
    ],
  },
  storm: {
    category: '经营',
    sprite: 'visitor',
    title: '暴雨淹了路口',
    text: '暴雨灌满了路面的低洼处。巡路员举着一块绕行牌，等你决定要不要马上抽水。',
    choices: [
      {
        key: 'drain',
        label: '立即抽水通车',
        amount: -60,
        result: '积水排空了。巡路员说，捞上来一只雨靴。',
        next: 'boot',
        days: 1,
      },
      {
        key: 'detour',
        label: '封闭一格道路至午夜',
        amount: 0,
        result: '行人避开积水，午夜过后恢复通行。',
      },
    ],
  },
  boot: {
    category: '回信',
    sprite: 'person0',
    title: '雨靴的主人',
    text: '雨靴是渔民丢的，里面藏着一只戒指。他要把今天的渔获分给抽水队。',
    choices: [
      {
        key: 'fish',
        label: '把渔获送去集市',
        amount: 220,
        result: '队员们分好了鱼，余下的换成了金币。',
      },
      { key: 'meal', label: '请全镇喝鱼汤', amount: 0, result: '镇民们在路口支起一口大锅。' },
    ],
  },
  viral: {
    category: '经营',
    sprite: 'market',
    title: '商业街突然走红',
    text: '一张街角的照片引来成群游客。店门口挤满了拍照的人，商家们想合办一次夜市。',
    choices: [
      {
        key: 'night',
        label: '搭灯棚办夜市',
        amount: -320,
        result: '第一串灯亮了，摊主们约好散场后一起对账。',
        next: 'festival',
        days: 2,
      },
      {
        key: 'day',
        label: '只接待白天的游客',
        amount: 180,
        result: '店铺按时打烊，街角又安静下来。',
      },
    ],
  },
  festival: {
    category: '回信',
    sprite: 'market',
    title: '灯棚下的最后一单',
    text: '夜市散场了，最后一位客人买走了灯笼。商家们想把这里变成每周的固定集市。',
    choices: [
      {
        key: 'regular',
        label: '留住周末夜市',
        amount: 0,
        result: '每周都有摊主回来点灯。',
        project: 'fair',
      },
      {
        key: 'rent',
        label: '结算两晚摊租',
        amount: 900,
        result: '摊主结清租金，把灯串收进了仓库。',
      },
    ],
  },
  offer: {
    category: '经营',
    sprite: 'person0',
    title: '麦麦收到高薪邀请',
    text: '邻镇开出双倍薪水请麦麦去教种植。她把信放在桌上，说自己更想要一间育种室。',
    choices: [
      {
        key: 'retain',
        label: '为麦麦建育种室',
        amount: -360,
        result: '麦麦留了下来，开始选育耐海风的种子。',
        project: 'seed',
      },
      {
        key: 'teach',
        label: '支持她下班后去授课',
        amount: 0,
        result: '麦麦接下了周末的课，答应寄回第一笔课酬。',
        next: 'lesson',
        days: 4,
      },
    ],
  },
  lesson: {
    category: '回信',
    sprite: 'person0',
    title: '麦麦的第一堂课',
    text: '学生们带着盆栽来听课。麦麦捎回了课酬和一本写满问题的练习册。',
    choices: [
      {
        key: 'fee',
        label: '收下授课分成',
        amount: 260,
        result: '麦麦给练习册上的每一株幼苗画了笑脸。',
      },
      {
        key: 'book',
        label: '把教案印成书',
        amount: 0,
        result: '第一本小镇种植手册出版了。',
        project: 'book',
      },
    ],
  },
};
