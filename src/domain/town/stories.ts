import { encounters } from './encounters';
import { business } from './business';
import { coastal } from './coastal';
export const projects = {
  company: { name: '潮汐网络', gain: 8 },
  ordering: { name: '订货站', gain: 2 },
  institute: { name: '潮汐研究院', gain: 4 },
  club: { name: '海岛电竞社', gain: 3 },
  beans: { name: '咖啡豆长约', gain: 1 },
  kitten: { name: '仓库猫小花', gain: 1 },
  soup: { name: '海盐面包盅', gain: 2 },
  museum: { name: '船票小展', gain: 1 },
  diner: { name: '深夜食堂', gain: 3 },
  guide: { name: '定居向导', gain: 2 },
  milkRun: { name: '鲜奶专线', gain: 2 },
  freight: { name: '建材航线', gain: 2 },
  fair: { name: '周末夜市', gain: 3 },
  seed: { name: '育种室', gain: 2 },
  book: { name: '种植手册', gain: 1 },
} as const;
export type Project = keyof typeof projects;
export type Choice = {
  key: string;
  label: string;
  amount: number;
  result: string;
  project?: Project;
  next?: string;
  days?: number;
};
export type Story = {
  category: string;
  sprite: string;
  title: string;
  text: string;
  choices: Choice[];
};
export const stories: Readonly<Record<string, Story>> = {
  ...encounters,
  ...business,
  ...coastal,
  coder: {
    category: '抉择',
    sprite: 'visitor',
    title: '失业的程序员',
    text: '背着旧电脑的阿序下了船。“我做过日活百万的项目！工资好商量，每天得有三杯咖啡。”他摊开一张画满箭头的餐巾纸。',
    choices: [
      {
        key: 'lab',
        label: '招募他进入研究院',
        amount: -80,
        result: '阿序领了研究院的钥匙，要把潮汐表变成一台机器。',
        next: 'tide',
        days: 5,
      },
      {
        key: 'invest',
        label: '资助他创办科技公司',
        amount: -100,
        result: '第一笔启动金换来一台二手服务器。他约好一周后带样机来。',
        next: 'demo',
        days: 7,
      },
      {
        key: 'admin',
        label: '安排他去网吧当管理员',
        amount: -40,
        result: '他把网吧的旧电脑都修好了，还给孩子们留出一排座位。',
        next: 'league',
        days: 3,
      },
      {
        key: 'coffee',
        label: '请他喝杯咖啡，送他离开',
        amount: 0,
        result: '你把保温杯里最后一杯给了他。他在船上挥了好久的手。',
        next: 'letter',
        days: 10,
      },
    ],
  },
  demo: {
    category: '回信',
    sprite: 'visitor',
    title: '三杯咖啡和一台样机',
    text: '阿序终于演示了他的点单网站。{pet}踩了一下键盘，码头就收到了八十份鱼干订单。要租下机房，把它做成全岛都能用的生意吗？',
    choices: [
      {
        key: 'fund',
        label: '续投两周机房费',
        amount: -1800,
        result: '阿序把机房的第一把钥匙交给你。开业那天，他想请全镇喝咖啡。',
        next: 'launch',
        days: 14,
      },
      {
        key: 'local',
        label: '把样机留给镇上的店铺',
        amount: 0,
        result: '店主们接过源码，合力维护小镇订货站。',
        project: 'ordering',
      },
    ],
  },
  launch: {
    category: '回信',
    sprite: 'visitor',
    title: '小镇第一家互联网公司',
    text: '熬过两周试运营，第一笔跨海订单到账了！阿序把“潮汐网络”的招牌靠在码头边。“我们说好了，你来决定它的去向。”',
    choices: [
      {
        key: 'open',
        label: '为潮汐网络揭牌',
        amount: 0,
        result: '小镇第一家互联网公司开业了。每一笔跨海订单都为小镇分红。',
        project: 'company',
      },
      {
        key: 'sell',
        label: '接受邻镇收购',
        amount: 3600,
        result: '团队搬到海峡对岸。阿序寄回了装着三颗咖啡豆的信封。',
      },
    ],
  },
  tide: {
    category: '回信',
    sprite: 'visitor',
    title: '会预报潮汐的钟',
    text: '研究院里传来三声钟响。阿序用渔民的旧日记训练了潮汐预测器，船长们排队来试用。',
    choices: [
      {
        key: 'keep',
        label: '留在研究院长期观测',
        amount: 0,
        result: '港口有了准时的潮汐日报。船长们按月订阅。',
        project: 'institute',
      },
      {
        key: 'license',
        label: '转让潮汐钟专利',
        amount: 960,
        result: '邻镇买下专利，钟声从对岸传了回来。',
      },
    ],
  },
  league: {
    category: '回信',
    sprite: 'visitor',
    title: '网吧的第一场决赛',
    text: '网管阿序把十台旧电脑连成了局域网。决赛入场券卖空了，站在窗外的观众更多。',
    choices: [
      {
        key: 'club',
        label: '成立海岛电竞社',
        amount: 0,
        result: '每逢周末，小镇网吧都会亮灯到深夜。',
        project: 'club',
      },
      {
        key: 'tickets',
        label: '只办这场表演赛',
        amount: 540,
        result: '孩子们捧走了奖杯，票款交给了镇里。',
      },
    ],
  },
  letter: {
    category: '回信',
    sprite: 'visitor',
    title: '从海那边寄来的咖啡',
    text: '阿序在新工作地找到了烘焙师。“上次你请我，这次轮到我了。”包裹里还夹着一张供应合同。',
    choices: [
      {
        key: 'import',
        label: '签下咖啡豆长约',
        amount: 0,
        result: '第一船咖啡豆抵达了码头。',
        project: 'beans',
      },
      {
        key: 'share',
        label: '分给镇民尝尝',
        amount: 120,
        result: '大家凑了些钱，还把空袋子改成了猫窝。',
      },
    ],
  },
};
