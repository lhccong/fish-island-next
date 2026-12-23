export interface ZhouyiSave {
  index: number;
}

export interface ZhouyiStorage {
  load(): ZhouyiSave | null;
  save(value: ZhouyiSave): void;
}
