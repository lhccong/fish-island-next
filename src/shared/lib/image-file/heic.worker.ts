import { heicTo } from 'heic-to/next';

self.addEventListener('message', async ({ data }: MessageEvent<Blob>) => {
  try {
    const jpeg = await heicTo({ blob: data, type: 'image/jpeg', quality: 0.9 });
    self.postMessage(jpeg);
  } catch {
    self.postMessage(null);
  }
});
