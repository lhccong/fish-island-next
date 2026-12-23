export interface FortuneSave {
  day: string;
  index: number;
}

export interface FortuneStorage {
  load(): FortuneSave | null;
  save(value: FortuneSave): void;
}
