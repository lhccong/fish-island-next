import { distance, type Point } from '@/domain/town';
import type { streets } from './paths';

const greetings = [
  ['下班钓鱼去？', '老码头见！'],
  ['猫又溜走啦？', '在晒太阳呢。'],
  ['来杯冰咖啡？', '少冰，谢谢！'],
  ['今天忙吗？', '嘘，在摸鱼。'],
  ['闻到面包香没？', '给我留一个！'],
  ['要去赶海吗？', '我去拿小桶！'],
] as const;
const thoughts = [
  ['麦子快熟啦。', '好想躺进草堆…', '明天得早起浇水。', '咦，稻草人动了？', '口袋里还有种子！'],
  ['新品叫海盐拿铁？', '偷喝一口…', '今天生意真好！', '谁把鱼干卖光啦？', '要不要提前打烊？'],
  ['海风真舒服。', '那朵云像条鱼！', '等会儿去看日落。', '潮水要退了。', '听，海鸥在叫。'],
  ['扳手放哪了？', '歇一小会儿。', '风车转得真快！', '想造一艘小船。', '好像少了颗螺丝。'],
] as const;
function walker(worker: number, line: Point[], i: number, paired: boolean) {
  const offsets = [0];
  for (let j = 1; j < line.length; j++)
    offsets.push(offsets[j - 1]! + distance(line[j - 1]!, line[j]!));
  const length = offsets.at(-1)!;
  const speed = 17 + ((worker * 7) % 9);
  let progress = paired ? Math.max(0, length / 2 - speed * (i < 2 ? 2.4 : 5.5)) : 0;
  let segment = 1;
  function position() {
    if (!length) return line[0]!;
    const offset = length - Math.abs(length - progress);
    // Follow the current segment in either direction instead of rescanning a long route.
    while (segment < line.length - 1 && offsets[segment]! < offset) segment++;
    while (segment > 1 && offsets[segment - 1]! > offset) segment--;
    const a = line[segment - 1]!,
      b = line[segment]!;
    const t = (offset - offsets[segment - 1]!) / (offsets[segment]! - offsets[segment - 1]!);
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  }
  return {
    worker,
    position,
    move(dt: number) {
      if (length) progress = (progress + dt * speed) % (length * 2);
    },
    rest: 5 + i * 4,
    ready: 0,
    turn: 0,
  };
}

export function streetLife(paths: ReturnType<typeof streets>, news?: readonly string[]) {
  const staff = paths
    .flatMap(({ worker, points }) => (worker === null ? [] : [{ worker, points }]))
    .sort((a, b) => a.worker - b.worker);
  const walkers = staff.map(({ worker, points }, i) =>
    walker(
      worker,
      points,
      i,
      staff.some((other) => other.worker !== worker && other.points[0] === points.at(-1)),
    ),
  );
  let time = 0,
    turn = 0,
    quiet = 0;
  type Walker = (typeof walkers)[number];
  let chat: { first: Walker; second?: Walker; start: number; lines: readonly string[] } | undefined;
  let heard = false;
  function begin(first: Walker, second?: Walker) {
    const personal = thoughts[first.worker]!;
    const lines =
      news && !heard
        ? news
        : second
          ? greetings[turn++ % greetings.length]!
          : [personal[first.turn++ % personal.length]!];
    heard = true;
    chat = { first, start: time, lines, ...(second ? { second } : {}) };
    for (const w of [first, second]) {
      if (!w) continue;
      if (second) w.ready = time + 14;
      w.rest = time + (second ? 9 : 16) + w.worker * 2 + ((turn + w.turn * 5) % 6);
    }
  }
  return (dt: number, still = false) => {
    time += dt;
    if (chat && time - chat.start >= (chat.second ? 4.4 : 2.6)) {
      chat = undefined;
      quiet = time + 1.5;
    }
    if (!still)
      for (const w of walkers) {
        if (w !== chat?.first && w !== chat?.second) w.move(dt);
      }
    if (!chat && time >= quiet) {
      for (const a of walkers) {
        if (time < a.ready) continue;
        const b = walkers.find(
          (b) => b !== a && time >= b.ready && distance(a.position(), b.position()) < 30,
        );
        if (b) {
          begin(a, b);
          break;
        }
      }
      const idle = walkers.find((w) => time >= w.rest);
      if (!chat && idle) begin(idle);
    }
    const reply = chat?.second && time - chat.start >= 2.2;
    const speaker = reply ? chat?.second : chat?.first;
    return walkers.map((w) => ({
      worker: w.worker,
      ...w.position(),
      paused: w === chat?.first || w === chat?.second,
      text: speaker === w ? chat?.lines[reply ? 1 : 0] : undefined,
    }));
  };
}
