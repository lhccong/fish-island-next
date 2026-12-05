import { useCallback, useEffect, useRef, useState } from 'react';

export type ImageRecovery = (url: string, signal: AbortSignal) => Promise<Blob | null>;

export function useImageRecovery(
  url: string,
  recover: ImageRecovery | undefined,
  onFailure: () => void,
) {
  const request = useRef<AbortController | null>(null);
  const objectUrl = useRef<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const clear = useCallback(() => {
    request.current?.abort();
    request.current = null;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
  }, []);
  useEffect(() => clear, [clear]);

  return {
    src: previewUrl ?? url,
    reset() {
      clear();
      setPreviewUrl(null);
    },
    async onError() {
      if (!recover || objectUrl.current) {
        onFailure();
        return;
      }
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      try {
        const blob = await recover(url, controller.signal);
        if (controller.signal.aborted) return;
        if (!blob) {
          onFailure();
          return;
        }
        objectUrl.current = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl.current);
      } catch {
        if (!controller.signal.aborted) onFailure();
      } finally {
        if (request.current === controller) request.current = null;
      }
    },
  };
}
