interface Favorite {
  name: string;
  times: number;
  total: number;
}

export interface Peak {
  date: string;
  points: number;
}

export interface TopMoment {
  title: string;
  likes: number;
  comments: {
    kind: 'first' | 'hot' | 'both';
    author: string;
    content: string;
    likes: number;
  }[];
}

export const personaKeys = [
  'host',
  'echo',
  'night',
  'journal',
  'giver',
  'catcher',
  'popular',
  'farmer',
  'smith',
  'climber',
  'spinner',
  'collector',
  'allround',
  'newcomer',
  'quiet',
] as const;
export type PersonaKey = (typeof personaKeys)[number];
export const islandKinds = ['sponsor', 'tipper', 'early', 'late', 'packets'] as const;
export type IslandKind = (typeof islandKinds)[number];

export interface IslandSummary {
  asOf: string;
  records: Partial<Record<IslandKind, { name: string; metric: string }>>;
}

export interface AnnualReport {
  year: number;
  island: IslandSummary;
  generatedAt: string;
  registeredAt: string;
  persona: { key: PersonaKey; name: string; motto: string; reason: string };
  nickname: string;
  topThief: Favorite | null;
  topOwner: Favorite | null;
  mostLostCrop: Favorite | null;
  mostStolenCrop: Favorite | null;
  chat: {
    messages: number;
    latestSpeechAt: string | null;
    phrase: string | null;
    repetitions: number;
    packetsSent: number;
  };
  moments: number;
  topMoment: TopMoment | null;
  tipsSent: number;
  tipsReceived: number;
  packetsReceived: number;
  packetPoints: number;
  forgeFailures: number | null;
  towerFloor: number;
  equipmentDraws: number;
  sponsorship: number;
  titles: string[];
  earned: Peak | null;
  spent: Peak | null;
}

export interface AnnualReportPort {
  read(signal: AbortSignal): Promise<{ year: number; report: AnnualReport | null }>;
  generate(year: number, signal: AbortSignal): Promise<AnnualReport>;
}
