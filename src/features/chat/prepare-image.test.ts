import { afterEach, expect, it, vi } from 'vitest';
import { prepareChatImage } from './prepare-image';

afterEach(() => vi.unstubAllGlobals());
const MiB = 1024 * 1024;
const headers = {
  'image/jpeg': Uint8Array.of(0xff, 0xd8, 0xff),
  'image/png': Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  'image/webp': Uint8Array.of(82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80),
  'image/gif': new TextEncoder().encode('GIF89a'),
};
const file = (size = 5 * MiB + 1, type: keyof typeof headers = 'image/jpeg') => {
  const bytes = new Uint8Array(size);
  if (size) bytes.set(headers[type]);
  return new File([bytes], 'original', { type, lastModified: 123 });
};
function canvasFixture(sizes: number[]) {
  const bitmap = { width: 2400, height: 1200, close: vi.fn() };
  const drawImage = vi.fn();
  const toBlob = vi.fn((callback: BlobCallback) =>
    callback(new Blob([new Uint8Array(sizes.shift() ?? 100000)], { type: 'image/webp' })),
  );
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage }), toBlob }),
  });
  return { bitmap, toBlob, drawImage };
}
it('reduces resolution after quality attempts exceed the target budget', async () => {
  const { bitmap, drawImage } = canvasFixture([400000, 350000, 300000, 100000]);
  const result = await prepareChatImage(file(), new AbortController().signal);
  expect(result.size).toBe(100000);
  expect(result.name).toBe('pasted-image.webp');
  expect(drawImage).toHaveBeenLastCalledWith(bitmap, 0, 0, 1500, 750);
  expect(bitmap.close).toHaveBeenCalledOnce();
});
it.each(Object.keys(headers) as (keyof typeof headers)[])(
  'preserves %s originals through 5 MiB without decoding or using canvas',
  async (type) => {
    const decode = vi.fn();
    const createElement = vi.fn();
    vi.stubGlobal('createImageBitmap', decode);
    vi.stubGlobal('document', { createElement });
    for (const size of [1000, 5 * MiB - 1, 5 * MiB]) {
      const original = file(size, type);
      expect(await prepareChatImage(original, new AbortController().signal)).toBe(original);
    }
    expect(decode).not.toHaveBeenCalled();
    expect(createElement).not.toHaveBeenCalled();
  },
);

it.each(['image/jpeg', 'image/heic', ''])('converts HEIC bytes declared as %s', async (type) => {
  const original = new File(
    [Uint8Array.of(0, 0, 0, 24), 'ftypheic', Uint8Array.of(0, 0, 0, 0), 'heicmif1'],
    'original.jpg',
    { type },
  );
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xd9);
  const terminate = vi.fn();
  class DecoderWorker {
    onmessage?: (event: { data: Blob }) => void;
    terminate = terminate;
    postMessage(input: Blob) {
      expect(input).toBe(original);
      this.onmessage?.({ data: new Blob([jpeg], { type: 'image/jpeg' }) });
    }
  }
  vi.stubGlobal('Worker', DecoderWorker);
  const converted = await prepareChatImage(original, new AbortController().signal);
  expect(converted.name).toBe('original.jpg');
  expect(converted.type).toBe('image/jpeg');
  expect(new Uint8Array(await converted.arrayBuffer())).toEqual(jpeg);
  expect(terminate).toHaveBeenCalledOnce();
});
it('validates small files and cancellation before returning the original', async () => {
  const signal = new AbortController().signal;
  await expect(prepareChatImage(file(0), signal)).rejects.toThrow('不能为空');
  await expect(
    prepareChatImage(new File(['svg'], 'image.svg', { type: 'image/svg+xml' }), signal),
  ).rejects.toThrow('仅支持');
  const abort = new AbortController();
  abort.abort();
  await expect(prepareChatImage(file(1000), abort.signal)).rejects.toThrow();
});
it('stops after cancellation during encoding and releases the bitmap', async () => {
  const { bitmap, toBlob } = canvasFixture([]);
  const abort = new AbortController();
  toBlob.mockImplementation((callback) => {
    abort.abort();
    callback(new Blob(['encoded']));
  });
  await expect(prepareChatImage(file(), abort.signal)).rejects.toThrow();
  expect(toBlob).toHaveBeenCalledOnce();
  expect(bitmap.close).toHaveBeenCalledOnce();
});
it('does not decode oversized or animated GIF files', async () => {
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  const gif = new File(['GIF89a', new Uint8Array(5 * MiB)], 'animation.gif', {
    type: 'image/gif',
  });
  expect(await prepareChatImage(gif, new AbortController().signal)).toBe(gif);
  await expect(
    prepareChatImage(file(11 * 1024 * 1024), new AbortController().signal),
  ).rejects.toThrow('10MB');
  expect(decode).not.toHaveBeenCalled();
});
