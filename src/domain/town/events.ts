import type { Town, Command, Kind } from './catalog';
import type { Point } from './land';
import { projects, stories, type Project } from './stories';

type Mail = { id: string; day: number };
type Decision = Mail & { choice: string };
export type Chronicle = {
  history: Decision[];
  queue: Mail[];
  projects: Project[];
  flood: Point | null;
};
export const newChronicle = (): Chronicle => ({
  history: [],
  queue: [],
  projects: [],
  flood: null,
});
export const townDay = (now: number) => Math.floor((now + 28800000) / 86400000);
export const projectIncome = (story: Chronicle) =>
  story.projects.reduce((total, key) => total + projects[key].gain, 0);

function validMail(mail: Mail) {
  return (
    mail &&
    typeof mail.id === 'string' &&
    Object.hasOwn(stories, mail.id) &&
    Number.isSafeInteger(mail.day) &&
    mail.day >= 0 &&
    mail.day < 100000000
  );
}
export function validChronicle(story: Chronicle) {
  if (
    !story ||
    !Array.isArray(story.history) ||
    !Array.isArray(story.queue) ||
    !Array.isArray(story.projects)
  )
    return false;
  const { history, queue, projects: owned, flood } = story;
  return (
    history.length <= 30 &&
    history.every(
      (item, i) =>
        validMail(item) &&
        (!i || item.day < history[i - 1]!.day) &&
        stories[item.id]!.choices.some((c) => c.key === item.choice),
    ) &&
    queue.length <= 14 &&
    queue.every(
      (mail, i) =>
        validMail(mail) &&
        stories[mail.id]!.category === '回信' &&
        (!i || mail.day >= queue[i - 1]!.day),
    ) &&
    new Set(queue.map((m) => m.id)).size === queue.length &&
    owned.every((key) => typeof key === 'string' && Object.hasOwn(projects, key)) &&
    new Set(owned).size === owned.length &&
    (flood === null ||
      (history[0]?.choice === 'detour' &&
        !!flood &&
        Number.isInteger(flood.x) &&
        Number.isInteger(flood.y)))
  );
}

// Scheduled mail stays until answered, even if its original building is gone.
function candidates(t: Town) {
  const { projects: owned, queue } = t.story;
  const kinds = new Set(t.sites.map((s) => s?.kind));
  const has = (k: Kind) => kinds.has(k);
  const active = t.sites.filter((s) => s?.worker != null);
  const pool: string[] = [];
  function add(id: string, eligible = true) {
    if (
      eligible &&
      !stories[id]!.choices.some(
        (c) => (c.project && owned.includes(c.project)) || queue.some((m) => m.id === c.next),
      )
    )
      pool.push(id);
  }
  add('stray', active.length > 0);
  add('recipe', has('bakery'));
  add('merchant');
  add(
    'map',
    t.scenery.some((d) => ['pine', 'oak', 'maple'].includes(d.kind)) && !owned.includes('museum'),
  );
  add('partners', active.length >= 2 && !owned.includes('diner'));
  add('settle', has('inn'));
  add('milk', (has('cafe') || has('bakery')) && !owned.includes('milkRun'));
  add('lumber', (has('mill') || has('factory')) && !owned.includes('freight'));
  add('storm', t.roads.length >= 3);
  add('viral', has('market') && has('cafe') && !owned.includes('fair'));
  add('offer', t.levels[0]! >= 2 && active.some((s) => s?.worker === 0) && !owned.includes('book'));
  add('boat');
  add('companyOrder', owned.includes('company'));
  return pool;
}

export function todayEvent(t: Town, day: number): string | null {
  const { history, queue } = t.story;
  if (history[0] && history[0].day >= day) return null;
  if (queue[0] && queue[0].day <= day) return queue[0].id;
  if (!t.sites.some(Boolean)) return null;
  if (!history.length) return 'coder';
  const pool = candidates(t);
  const recent = history.slice(0, 4).map((h) => h.id);
  // Prefer a fresh encounter, shortening the cooldown in small towns.
  let available = pool.filter((id) => !recent.includes(id));
  while (!available.length && recent.length) {
    recent.pop();
    available = pool.filter((id) => !recent.includes(id));
  }
  const seed = day * 7919 + t.petLevel * 31 + t.harbor * 17 + t.sites.length * 13 + t.roads.length;
  return available[seed % available.length] ?? null;
}

export function decide(
  t: Town,
  cmd: Extract<Command, { type: 'resolveEvent' }>,
  post: (amount: number, label: string) => void,
) {
  const { id, day, choice } = cmd;
  const event =
    day === townDay(t.updated) && todayEvent(t, day) === id && Object.hasOwn(stories, id)
      ? stories[id]
      : null;
  const action = event?.choices.find((c) => c.key === choice);
  if (!event || !action) throw new Error('镇闻已更新，请重新读取。');
  const story = t.story;
  const queue = story.queue.filter((m) => m.id !== id);
  if (action.next && action.days) queue.push({ id: action.next, day: day + action.days });
  if (action.amount) post(action.amount, '镇闻·' + event.title);
  t.story = {
    history: [{ id, day, choice }, ...story.history].slice(0, 30),
    queue: queue.sort((a, b) => a.day - b.day),
    projects: action.project ? [...story.projects, action.project] : story.projects,
    flood: choice === 'detour' ? t.roads[Math.floor(t.roads.length / 2)]! : null,
  };
}

export function floodedRoad(story: Chronicle, day: number) {
  return story.history[0]?.day === day ? story.flood : null;
}
