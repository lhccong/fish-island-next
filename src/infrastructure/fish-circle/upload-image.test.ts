import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFishCircleClient } from './index';

const signal = () => new AbortController().signal;
const token = () => ({ name: 'test-session', value: 'synthetic-value' });

afterEach(() => vi.unstubAllGlobals());

function respond(data: string) {
  const fetcher = vi.fn<(url: string, options: { body: FormData }) => Promise<Response>>(async () =>
    Response.json({ code: 0, data }),
  );
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

describe('fish circle image uploads', () => {
  it('uses the detected format and preserves supported image bytes', async () => {
    const fetcher = respond('https://example.com/image.png');
    const bytes = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    const file = new File([bytes], 'image.jpg', { type: 'image/jpeg' });
    const client = createFishCircleClient('', token, vi.fn());
    await client.upload(file, signal());
    const uploaded = fetcher.mock.calls[0]![1].body.get('file') as File;
    expect(uploaded.name).toBe('image.png');
    expect(uploaded.type).toBe('image/png');
    expect(new Uint8Array(await uploaded.arrayBuffer())).toEqual(bytes);
  });

  it('uploads only the converted JPEG and stops the worker on failure or cancellation', async () => {
    const fetcher = respond('https://example.com/image.jpg');
    const file = new File(
      [Uint8Array.of(0, 0, 0, 24), 'ftypmif1', Uint8Array.of(0, 0, 0, 0), 'mif1heic'],
      'image.jpeg',
      { type: 'image/jpeg' },
    );
    const jpeg = new Blob([Uint8Array.of(0xff, 0xd8, 0xff, 0xd9)], { type: 'image/jpeg' });
    const terminate = vi.fn();
    let response: Blob | null = jpeg;
    const controller = new AbortController();
    let shouldAbort = false;
    class DecoderWorker {
      onmessage?: (event: { data: Blob | null }) => void;
      terminate = terminate;
      postMessage(input: File) {
        expect(input).toBe(file);
        if (shouldAbort) controller.abort();
        else this.onmessage?.({ data: response });
      }
    }
    vi.stubGlobal('Worker', DecoderWorker);
    const client = createFishCircleClient('', token, vi.fn());

    await client.upload(file, signal());
    expect(fetcher.mock.calls[0]![0]).toBe('/api/file/minio/upload?biz=user_post');
    const uploaded = fetcher.mock.calls[0]![1].body.get('file') as File;
    expect(uploaded.name).toBe('image.jpg');
    expect(uploaded.type).toBe('image/jpeg');
    expect(await uploaded.arrayBuffer()).toEqual(await jpeg.arrayBuffer());

    response = null;
    await expect(client.upload(file, signal())).rejects.toThrow('无法转换 HEIC 图片');

    shouldAbort = true;
    await expect(client.upload(file, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(terminate).toHaveBeenCalledTimes(3);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
