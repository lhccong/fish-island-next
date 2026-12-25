// 限制十步撤销的内存和 PNG 大小，兼容原来的 900 × 600 画纸。
const maxPixels = 700_000;
function dimensions(width: number, height: number, scale: number) {
  const factor = Math.min(
    scale,
    2048 / Math.max(width, height),
    Math.sqrt(maxPixels / (width * height)),
  );
  // 取整后的像素数也须在上限内，否则重新读取 PNG 时会再缩放一次。
  const rows = Math.max(1, Math.round(height * factor));
  return {
    width: Math.max(1, Math.min(Math.round(width * factor), Math.floor(maxPixels / rows))),
    height: rows,
  };
}

export function paperSize(rect: DOMRect) {
  return dimensions(rect.width, rect.height, 600 / rect.height);
}

export function loadPaper(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const { width, height } = dimensions(image.naturalWidth, image.naturalHeight, 1);
  context.canvas.width = width;
  context.canvas.height = height;
  context.drawImage(image, 0, 0, width, height);
}

// 仅在改变比例后再次落笔时调整位图，平时由 object-fit 等比显示原作。
export function fitPaper(
  context: CanvasRenderingContext2D,
  rect: DOMRect,
  original: HTMLCanvasElement,
) {
  const { canvas } = context;
  const { width, height } = paperSize(rect);
  if (canvas.width === width && canvas.height === height) return;
  const scale = Math.min(width / original.width, height / original.height);
  const w = original.width * scale;
  const h = original.height * scale;
  canvas.width = width;
  canvas.height = height;
  context.drawImage(original, (width - w) / 2, (height - h) / 2, w, h);
}
