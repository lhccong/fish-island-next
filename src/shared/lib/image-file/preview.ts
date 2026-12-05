import { convertHeicToJpeg, detectImageType, imageFileSizeLimit } from './format';

export async function fetchHeicPreview(url: string, signal: AbortSignal): Promise<Blob | null> {
  const wait = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: wait,
  });
  if (!response.ok || !response.body) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    if (Number(response.headers.get('Content-Length')) > imageFileSizeLimit) return null;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > imageFileSizeLimit) return null;
      chunks.push(new Uint8Array(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const file = new Blob(chunks);
  return (await detectImageType(file)) === 'image/heic' ? convertHeicToJpeg(file, signal) : null;
}
