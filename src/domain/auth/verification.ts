export interface VerificationPuzzle {
  id: string;
  background: string;
  piece: string;
}

export interface VerificationPort {
  puzzle(signal: AbortSignal): Promise<VerificationPuzzle>;
  verify(id: string, x: number, signal: AbortSignal): Promise<void>;
}

export class VerificationCancelled extends Error {
  constructor() {
    super('请先完成滑块验证');
  }
}
