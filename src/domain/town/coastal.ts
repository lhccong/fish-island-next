import type { Story } from './stories';

export const coastal: Record<string, Story> = {
  boat: {
    category: '日常',
    sprite: 'visitor',
    title: '末班船还没开',
    text: '一个提着行李的旅人想在码头等日落。船长愿意再等一会儿，船上的旅客却已经饿了。',
    choices: [
      {
        key: 'picnic',
        label: '送一篮野餐给旅客',
        amount: -25,
        result: '大家坐在船头，分完了最后一块面包。',
        next: 'postcard',
        days: 2,
      },
      {
        key: 'sail',
        label: '帮船长按时发船',
        amount: 45,
        result: '旅人赶上了船，船长付了搬运行李的工钱。',
      },
    ],
  },
  postcard: {
    category: '回信',
    sprite: 'visitor',
    title: '一张海上明信片',
    text: '晚霞映在船舷上，背面是那天分面包的旅客们写给你的感谢信。他们还寄来一筐橙子。',
    choices: [
      { key: 'juice', label: '做成橙汁出售', amount: 130, result: '码头满是橙皮的香气。' },
      { key: 'give', label: '分给来往的旅客', amount: 0, result: '下一班船带走了这份礼物。' },
    ],
  },
  companyOrder: {
    category: '经营',
    sprite: 'visitor',
    title: '潮汐网络的海外订单',
    text: '阿序带来了海外版的第一笔订单。办公室的咖啡机又坏了，他还记得你当年投资的那台服务器。',
    choices: [
      {
        key: 'share',
        label: '领取本季特别分红',
        amount: 520,
        result: '阿序把旧服务器挂在了公司的荣誉墙上。',
      },
      {
        key: 'brew',
        label: '给团队换咖啡机',
        amount: -100,
        result: '新机器一响，三个杯子一起接满了咖啡。阿序说马上就能交付下一版。',
        next: 'upgrade',
        days: 5,
      },
    ],
  },
  upgrade: {
    category: '回信',
    sprite: 'visitor',
    title: '三杯咖啡后的新版本',
    text: '新咖啡机旁多了一台打印机，正在吐出新版本的订单。阿序把第一个海外用户的感谢信贴在了墙上。',
    choices: [
      { key: 'bonus', label: '收取版本分红', amount: 860, result: '这一版的代号叫“三杯”。' },
      {
        key: 'give',
        label: '把奖金分给团队',
        amount: 0,
        result: '每个程序员都领到了一只刻着名字的咖啡杯。',
      },
    ],
  },
};
