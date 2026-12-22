import type { Brush } from './tools';

// 每格 60 × 36 个采样点，与屏幕尺寸及设备像素比无关。
const width = 60,
  height = 36;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function surface(canvas: HTMLCanvasElement, mark: string) {
  const ctx = canvas.getContext('2d');
  const mask = new Uint8Array(width * height);
  let removed = 0;
  if (ctx) {
    ctx.globalCompositeOperation = 'source-over';
    const silver = ctx.createLinearGradient(0, 0, 240, 100);
    ['#98aabe', '#dbe4ef', '#b9c7d6', '#edf3f7', '#a5b5ca'].forEach((color, i) =>
      silver.addColorStop(i / 4, color),
    );
    ctx.fillStyle = silver;
    ctx.fillRect(0, 0, 240, 144);
    ctx.fillStyle = '#ffffff42';
    for (let y = 0; y < 144; y += 8)
      for (let x = y % 16; x < 240; x += 16) ctx.fillRect(x, y, 3, 3);
    ctx.fillStyle = '#64758c9c';
    ctx.fill(new Path2D('M79 72Q104 40 138 68L158 55V89L138 76Q104 104 79 72Z'));
    ctx.fillStyle = '#eef5ff';
    ctx.beginPath();
    ctx.arc(98, 69, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  function erase(x: number, y: number) {
    const offset = y * width + x;
    if (mask[offset]) return;
    mask[offset] = 1;
    removed++;
    ctx?.clearRect(x * 4, y * 4, 4, 4);
  }
  for (let i = 0; i < mask.length; i++) {
    if (mark === '*' || alphabet.indexOf(mark[Math.floor(i / 6)] ?? 'A') & (1 << (i % 6)))
      erase(i % width, Math.floor(i / width));
  }
  return {
    get progress() {
      return removed / mask.length;
    },
    encode() {
      if (!removed) return '';
      if (removed === mask.length) return '*';
      let result = '';
      for (let i = 0; i < mask.length; i += 6) {
        let code = 0;
        for (let j = 0; j < 6; j++) code |= mask[i + j]! << j;
        result += alphabet[code];
      }
      return result;
    },
    rub(x: number, y: number, radius: number, brush: Brush) {
      if (removed === mask.length) return;
      const cx = x * width,
        cy = y * height;
      const rx = radius * brush.width;
      const ry = radius * brush.height;
      if (cx < -rx || cx > width + rx || cy < -ry || cy > height + ry) return;
      for (let row = Math.max(0, Math.ceil(cy - ry)); row <= Math.min(height - 1, cy + ry); row++) {
        // 中间直边加两端圆弧，硬币为圆，工牌近似平直的长边。
        const arc = Math.sqrt(Math.max(0, 1 - ((row - cy) / ry) ** 2));
        const range = rx * (brush.edge + (1 - brush.edge) * arc);
        for (
          let col = Math.max(0, Math.ceil(cx - range));
          col <= Math.min(width - 1, cx + range);
          col++
        )
          erase(col, row);
      }
      if (removed >= mask.length * 0.65) {
        mask.fill(1);
        removed = mask.length;
        ctx?.clearRect(0, 0, 240, 144);
      }
    },
  };
}
