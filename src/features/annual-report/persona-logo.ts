import type { PersonaKey } from '@/domain/annual-report';

export const paints = {
  ink: '--color-report-hull',
  white: '--color-report-fish-belly',
  aqua: '--color-report-fish-lagoon',
  blue: '--color-report-fish-blue',
  mint: '--color-report-fish-mint',
  coral: '--color-report-fish-coral',
  rose: '--color-report-fish-rose',
  iris: '--color-report-fish-iris',
  gold: '--color-report-fish-gold',
} as const;

type Paint = keyof typeof paints;
type Shape = { d: string; fill: Paint | 'none'; stroke: number };

// A 160 × 140 illustration shared by the inline SVG and the exported PNG.
function path(d: string, fill: Shape['fill'], stroke = 4): Shape {
  return { d, fill, stroke };
}
const line = (d: string, stroke = 3) => path(d, 'none', stroke);
function dot(x: number, y: number, r: number, fill: Paint, stroke = 0) {
  const arc = `a${r} ${r} 0 1 0`;
  return path(`M${x - r} ${y}${arc} ${2 * r} 0${arc} ${-2 * r} 0Z`, fill, stroke);
}
function star(x: number, y: number, r: number) {
  const k = r * 0.25;
  return path(
    `M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`,
    'gold',
    2.6,
  );
}

const eye = (x: number) => [dot(x, 74, 5.5, 'ink'), dot(x - 1.5, 72, 1.7, 'white')];
const eyes = [...eye(50), ...eye(84)];
const smile = line('M61 82Q67 91 73 82', 3.8);
const laugh = path('M59 81Q67 84 75 81C74 96 60 96 59 81Z', 'coral', 3);
const happy = [line('M44 75Q50 64 56 75M78 75Q84 64 90 75', 4), laugh];
const wink = [...eye(50), line('M89 69L79 74L89 77', 4), smile];
const sleepy = [line('M44 73Q50 81 56 73M78 73Q84 81 90 73', 4), smile];
const sparkles = [star(20, 48, 9), star(130, 29, 7)];
const crown = [
  path('M47 39L38 13L59 23L70 6L81 23L102 13L93 39Q70 34 47 39Z', 'gold'),
  path('M65 26L70 20L75 26L70 32Z', 'coral', 2),
];
const heart = path(
  'M68 132C61 125 41 116 45 103Q51 88 68 100Q84 88 91 103C95 116 76 126 68 132Z',
  'coral',
);
const cap = [
  path('M32 52Q40 8 79 20Q100 27 101 45L56 48Z', 'blue'),
  path('M76 45Q34 41 16 57Q36 64 76 45Z', 'gold'),
  dot(61, 19, 4, 'gold', 3),
];

interface Fish {
  color: Paint;
  hideDorsalFin?: boolean;
  face?: Shape[];
  hat?: Shape[];
  item: Shape[];
}

const fish: Record<PersonaKey, Fish> = {
  host: {
    color: 'aqua',
    face: wink,
    hat: [
      path('M39 46L50 6L74 34Z', 'coral'),
      line('M47 22L60 20M42 35L69 30'),
      dot(50, 8, 6, 'gold', 3),
      star(121, 27, 10),
    ],
    item: [
      path('M50 108L66 111L60 132L49 130Z', 'gold'),
      path('M23 87L59 100L74 98L77 113L59 116L30 126Z', 'white'),
      path('M23 87Q10 107 30 126Q42 112 23 87Z', 'coral'),
      path('M57 99L62 116L76 113L73 96Z', 'gold', 3),
      line('M10 91L5 86M9 104L3 105M13 117L8 123', 4),
    ],
  },
  echo: {
    color: 'iris',
    face: [...eyes, dot(67, 85, 5, 'coral', 3)],
    hat: [line('M19 52Q8 42 19 32M10 59Q-5 42 10 25', 3.5), star(122, 27, 9)],
    item: [
      path('M81 110L102 100L98 113L105 126L81 119Z', 'iris'),
      path('M90 114C90 90 45 87 41 112C37 138 90 139 90 114Z', 'white'),
      dot(53, 110, 3, 'ink'),
      dot(68, 110, 3, 'ink'),
      dot(60, 117, 3, 'coral', 2),
      line('M31 106Q25 113 31 120M23 100Q11 114 23 126'),
    ],
  },
  night: {
    color: 'iris',
    hideDorsalFin: true,
    face: sleepy,
    hat: [
      path('M29 64C24 0 124-5 117 72L108 69C109 13 37 17 38 61Z', 'blue'),
      path('M35 57Q18 57 20 74Q21 87 32 86Z', 'gold'),
      path('M103 58Q124 52 124 75Q124 94 103 88Z', 'gold'),
      line('M110 67V80'),
      star(20, 38, 10),
    ],
    item: [
      path('M46 116L42 132L52 134L61 116Z', 'ink'),
      dot(58, 107, 15, 'aqua', 4),
      line('M45 103L67 117M54 96L71 106'),
      path('M13 106V89L23 86V92L13 95', 'ink', 3),
      dot(9, 106, 5, 'ink'),
    ],
  },
  journal: {
    color: 'mint',
    hideDorsalFin: true,
    hat: [
      path('M34 48Q16 26 51 20Q86 7 101 32Q106 41 97 43Q63 33 34 48Z', 'coral'),
      line('M56 19L51 10', 5),
    ],
    item: [
      path('M41 101Q51 95 68 103Q84 95 96 101V132Q81 128 68 134Q55 128 41 132Z', 'white'),
      line('M68 103V133M49 109L60 111M49 117L60 119', 2.7),
      path('M73 120L76 109L98 83L107 91L85 116Z', 'gold', 3),
    ],
  },
  giver: {
    color: 'coral',
    face: happy,
    hat: sparkles,
    item: [
      path('M43 107H92V133H43Z', 'coral'),
      path('M67 102C33 100 57 76 67 102C78 76 102 100 67 102Z', 'gold', 3),
      path('M39 101H96V112H39Z', 'gold', 3),
      path('M62 101H74V133H62Z', 'white', 3),
    ],
  },
  catcher: {
    color: 'gold',
    face: wink,
    hat: [...cap, dot(124, 26, 10, 'gold', 3), line('M124 22V30')],
    item: [
      path('M41 97L85 89L92 126L48 134Z', 'coral'),
      line('M42 99L67 110L85 91'),
      dot(66, 108, 8, 'gold', 3),
    ],
  },
  popular: {
    color: 'rose',
    hideDorsalFin: true,
    face: happy,
    hat: crown,
    item: [heart, line('M52 106Q53 102 58 102', 2.5), star(19, 53, 9), star(123, 31, 7)],
  },
  farmer: {
    color: 'mint',
    face: wink,
    hat: [
      path('M29 42Q59-6 99 35Z', 'gold'),
      path('M15 54Q53 18 115 40Q100 47 15 54Z', 'gold'),
      line('M52 33L58 21M66 32L66 22M80 32L75 22', 2.5),
    ],
    item: [
      path('M80 103C68 86 78 76 85 92C97 72 106 93 90 99Q115 102 84 111Z', 'mint', 3),
      path('M38 132Q45 111 65 98C79 88 96 110 78 120Q60 130 38 132Z', 'coral'),
      line('M57 105L63 111M70 122L67 117'),
    ],
  },
  smith: {
    color: 'blue',
    hat: [
      star(16, 38, 8),
      path('M28 55Q62 34 108 49L104 37Q60 21 28 43Z', 'coral'),
      line('M106 41L123 23M108 42L127 42', 6),
    ],
    item: [
      path('M34 101L42 92L79 124L71 134Z', 'gold'),
      path('M10 109L41 78L57 94L26 125Z', 'blue'),
      line('M20 99L36 115M32 87L48 103'),
      star(10, 81, 8),
    ],
  },
  climber: {
    color: 'blue',
    hat: [
      ...sparkles,
      path('M28 49Q33 10 65 14Q96 14 102 47L69 41Z', 'coral'),
      path('M25 42Q57 31 106 39L107 51Q59 44 25 55Z', 'white', 3),
      dot(64, 12, 8, 'white', 3),
    ],
    item: [
      path('M24 132L59 90L77 111L89 102L114 132Z', 'aqua'),
      path('M42 111L59 90L77 111L65 107L58 116L51 108Z', 'white', 3),
    ],
  },
  spinner: {
    color: 'iris',
    face: wink,
    hat: sparkles,
    item: [
      dot(67, 113, 22, 'gold', 4),
      path('M67 91A22 22 0 0 1 89 113H45A22 22 0 0 0 67 135Z', 'coral', 2.5),
      dot(67, 113, 6, 'white', 3),
      path('M59 91H75L67 102Z', 'white', 3),
    ],
  },
  collector: {
    color: 'aqua',
    hat: [...cap, star(62, 34, 9)],
    item: [
      path('M41 103L68 88L86 119L59 134Z', 'iris'),
      path('M57 94L89 98L85 135L53 131Z', 'gold'),
      star(71, 114, 13),
    ],
  },
  allround: {
    color: 'gold',
    hideDorsalFin: true,
    face: happy,
    hat: crown,
    item: [
      path('M47 99H33Q31 118 54 115M88 99H103Q105 118 82 115', 'gold'),
      path('M46 95H90Q89 117 73 122V127H82V134H54V127H63V122Q47 117 46 95Z', 'gold'),
      star(68, 107, 8),
    ],
  },
  newcomer: {
    color: 'mint',
    hat: [
      path('M66 38Q33 43 33 13Q61 9 66 38Q72 6 104 10Q101 38 66 38Z', 'mint'),
      line('M50 26L66 38L87 22'),
      star(23, 44, 8),
    ],
    item: [
      path('M41 118H98L84 134H53Z', 'blue'),
      path('M65 117V90L43 117Z', 'white', 3),
      path('M70 93V117H90Z', 'coral', 3),
    ],
  },
  quiet: {
    color: 'blue',
    face: sleepy,
    hat: [dot(32, 36, 7, 'white', 3), dot(18, 18, 4, 'aqua', 2.5)],
    item: [
      path('M57 132L36 112Q32 99 47 100Q52 87 65 95Q77 85 86 100Q105 100 96 114L77 132Z', 'rose'),
      line('M47 100L60 121M65 96L67 120M86 100L74 121'),
      dot(67, 125, 9, 'white', 3),
    ],
  },
};

export function personaLogo(key: PersonaKey): Shape[] {
  const { color, face, hat = [], item, hideDorsalFin } = fish[key];
  return [
    path('M111 74Q126 52 153 50Q158 65 144 80Q158 92 154 107Q127 109 110 88Z', color),
    line('M131 74L140 67M131 87L141 93', 3),
    ...(hideDorsalFin ? [] : [path('M65 48Q77 13 103 25L98 51Z', color)]),
    path('M25 84C25 23 116 16 127 75C136 132 25 141 25 84Z', color, 4.5),
    path('M28 84C29 56 55 48 80 56C98 62 97 89 122 88C111 123 28 133 28 84Z', 'white', 0),
    line('M99 52L104 57M107 63L109 67', 3),
    dot(40, 85, 5, 'rose'),
    dot(95, 85, 5, 'rose'),
    ...(face ?? [...eyes, smile]),
    ...hat,
    ...item,
    path('M101 97Q87 94 81 106Q83 117 99 111Q111 105 101 97Z', color, 3.5),
  ];
}
