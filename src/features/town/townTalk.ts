import type { Town } from '@/domain/town';

const lines: Record<string, readonly [string, string]> = {
  arrival: ['码头来了个程序员！', '快去看看镇闻！'],
  lab: ['研究院招到人了！', '听说他会算潮汐。'],
  admin: ['网吧换网管啦！', '下班去打两局？'],
  coffee: ['阿序坐船走啦。', '记得来信呀。'],
  invest: ['阿序要创业了！', '我去送杯咖啡。'],
  fund: ['机房通电啦！', '订单别再填错啦。'],
  open: ['潮汐网络开业啦！', '来杯庆功咖啡？'],
  adopt: ['小花有家啦！', '留点鱼干给它。'],
  detour: ['路口积水啦！', '绕着走，别湿鞋。'],
  dig: ['听说挖到宝箱了？', '还得泡两天呢。'],
  stay: ['向导住下啦！', '明天找她问路。'],
  retain: ['麦麦留下来了！', '去看看育种室吧。'],
  back: ['谁在卖夜宵呀？', '咱们同事开的！'],
};

export function townTalk(town: Town, day: number) {
  const last = town.story.history[0];
  if (!last) return lines.arrival;
  return last.day === day ? lines[last.choice] : undefined;
}
