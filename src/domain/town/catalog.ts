import type { Voyage } from './archipelago';
import type { Simulation, Policy } from './simulation';
import type { Project } from './development';
import type { Facing, OrientedPoint } from './facing';
import type { Chronicle } from './events';
import type { Fishing, FishingCommand } from './fishing';
import type { Fence } from './fences';
import type { Point, Decor } from './land';
export const plans = {
  farm: {
    name: '风车农场',
    sector: '田园',
    cost: 100,
    rate: 12,
    partner: 'bakery',
    solo: '黄金麦田',
    cluster: '有机庄园',
  },
  bakery: {
    name: '面包工坊',
    sector: '田园',
    cost: 140,
    rate: 16,
    partner: 'farm',
    solo: '手作烘焙坊',
    cluster: '麦香工坊',
  },
  cafe: {
    name: '海盐咖啡',
    sector: '商业',
    cost: 120,
    rate: 14,
    partner: 'market',
    solo: '精品咖啡馆',
    cluster: '街角咖啡厅',
  },
  market: {
    name: '贝壳集市',
    sector: '商业',
    cost: 160,
    rate: 18,
    partner: 'cafe',
    solo: '海岛百货',
    cluster: '露天夜市',
  },
  inn: {
    name: '海风旅店',
    sector: '度假',
    cost: 180,
    rate: 20,
    partner: 'garden',
    solo: '海景酒店',
    cluster: '花园民宿',
  },
  garden: {
    name: '花语庭院',
    sector: '度假',
    cost: 80,
    rate: 10,
    partner: 'inn',
    solo: '玫瑰花园',
    cluster: '婚礼花园',
  },
  mill: {
    name: '木工作坊',
    sector: '工业',
    cost: 120,
    rate: 14,
    partner: 'factory',
    solo: '雕刻工坊',
    cluster: '家具工场',
  },
  factory: {
    name: '机械工厂',
    sector: '工业',
    cost: 200,
    rate: 22,
    partner: 'mill',
    solo: '精密工厂',
    cluster: '自动化车间',
  },
} as const;
export type Kind = keyof typeof plans;
export const kinds = Object.keys(plans) as Kind[];
export const people = [
  { name: '麦麦', sector: '田园', job: '农艺师' },
  { name: '小满', sector: '商业', job: '店长' },
  { name: '阿浪', sector: '度假', job: '向导' },
  { name: '栗子', sector: '工业', job: '工程师' },
] as const;
export const trainingCost = (level: number) => 180 * level ** 2;
export const recruitCost = 360;
export const upgradeCost = 900;
export const maxLevel = 30;
export const maxBuildingLevel = 100;
export const maxVault = 9;
export const ledgerLimit = 10;
export const petJobs = { roam: '自由散步', greet: '招揽客人', help: '陪伴员工' } as const;
export type PetJob = keyof typeof petJobs;
export type Site = OrientedPoint & {
  level: number;
  kind: Kind;
  branch: 'solo' | 'cluster' | null;
  worker: number | null;
};
export type Town = {
  simulation: Simulation;
  fishing: Fishing;
  salePoints?: number;
  story: Chronicle;
  clockOffset?: number;
  legacyRoads?: boolean;
  name: string;
  coins: number;
  slots: number;
  permits: Partial<Record<Kind, number>>;
  petLevel: number;
  harbor: number;
  vault: number;
  elapsed: number;
  ledger: { label: string; amount: number; at: number }[];
  pending: number;
  updated: number;
  version: number;
  scenery: Decor[];
  roads: Point[];
  fences: Fence[];
  sites: (Site | null)[];
  levels: number[];
  pet: PetJob;
};
export type Command =
  | Voyage
  | Project
  | { type: 'policy'; policy: Policy }
  | { type: 'pricing'; hold: boolean }
  | { type: 'dividend' }
  | FishingCommand
  | { type: 'resolveEvent'; id: string; day: number; choice: string }
  | { type: 'roads'; roads: Point[] }
  | { type: 'fences'; fences: Fence[] }
  | { type: 'landscape'; index: number | null; item: Decor | null }
  | { type: 'collect' | 'harbor' | 'vault' | 'trainPet' }
  | { type: 'improve' | 'rotate'; plot: number }
  | { type: 'rename'; name: string }
  | { type: 'pet'; job: PetJob }
  | { type: 'train' | 'hire'; worker: number }
  | { type: 'assign'; worker: number; plot: number | null }
  | { type: 'build'; at: Point; kind: Kind; facing?: Facing }
  | { type: 'move'; plot: number; to: Point | number; facing?: Facing }
  | { type: 'arrange'; positions: Point[]; added: Point[]; replaceRoads?: true }
  | { type: 'upgrade'; plot: number; branch: 'solo' | 'cluster' }
  | { type: 'remove'; plot: number };
export type TownFriend = { id: string; name: string; avatar: string; townName: string };
export type VisitedTown = Pick<Town, 'scenery' | 'roads' | 'fences'> & {
  townName: string;
  sites: (OrientedPoint & { kind: Kind })[];
};
export interface TownVisits {
  friends(page: number, signal: AbortSignal): Promise<{ items: TownFriend[]; hasMore: boolean }>;
  visit(id: string, signal: AbortSignal): Promise<VisitedTown>;
}
export class TownSessionExpired extends Error {}

export interface TownService {
  visits?: TownVisits;
  load(signal?: AbortSignal): Promise<Town>;
  submit(version: number, command: Command): Promise<Town>;
}
