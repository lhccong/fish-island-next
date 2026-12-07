export interface ChatImageOcrPort {
  recognize(url: string, signal: AbortSignal): Promise<string>;
}
