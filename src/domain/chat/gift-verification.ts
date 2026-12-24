export interface GiftPuzzle {
  id: string;
  background: string;
  piece: string;
}

export interface GiftVerificationPort {
  puzzle(signal: AbortSignal): Promise<GiftPuzzle>;
  verify(id: string, x: number, signal: AbortSignal): Promise<void>;
}

export class GiftVerificationRequired extends Error {
  readonly port: GiftVerificationPort;
  constructor(port: GiftVerificationPort) {
    super('请先完成滑块验证');
    this.port = port;
  }
}
