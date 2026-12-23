import { deflateSync } from 'node:zlib';
import type { StoredStroke } from '@drawduel/shared';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = (CRC_TABLE[(c ^ (buffer[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lengthBuf, typeBuf, data, crcBuf]);
}

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length !== 6) return [17, 24, 39];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [Number.isNaN(r) ? 17 : r, Number.isNaN(g) ? 24 : g, Number.isNaN(b) ? 39 : b];
}

function blendPixel(
  rgb: Buffer,
  width: number,
  height: number,
  x: number,
  y: number,
  color: [number, number, number],
  alpha: number,
): void {
  if (x < 0 || x >= width || y < 0 || y >= height) return;
  const idx = (y * width + x) * 3;
  if (alpha >= 0.99) {
    rgb[idx] = color[0];
    rgb[idx + 1] = color[1];
    rgb[idx + 2] = color[2];
    return;
  }
  rgb[idx] = Math.round((rgb[idx] ?? 255) * (1 - alpha) + color[0] * alpha);
  rgb[idx + 1] = Math.round((rgb[idx + 1] ?? 255) * (1 - alpha) + color[1] * alpha);
  rgb[idx + 2] = Math.round((rgb[idx + 2] ?? 255) * (1 - alpha) + color[2] * alpha);
}

function drawDisc(
  rgb: Buffer,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  color: [number, number, number],
  alpha: number,
): void {
  const rSq = radius * radius;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= rSq) {
        blendPixel(rgb, width, height, x, y, color, alpha);
      }
    }
  }
}

function drawSegment(
  rgb: Buffer,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  color: [number, number, number],
  alpha: number,
): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let s = 0; s <= steps; s += 1) {
    const t = s / steps;
    drawDisc(rgb, width, height, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, color, alpha);
  }
}

export function renderStrokesToPngBuffer(
  strokes: StoredStroke[],
  width = 400,
  height = 300,
): Buffer {
  const rgb = Buffer.alloc(width * height * 3, 255);
  const scaleFactor = Math.max(0.5, width / 800);

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const isEraser = stroke.tool === 'eraser';
    const color: [number, number, number] = isEraser
      ? [255, 255, 255]
      : parseHexColor(stroke.color);
    const alpha = isEraser ? 1 : Math.min(1, Math.max(0.05, stroke.opacity ?? 1));
    const radius = Math.max(1, (stroke.brushSize * scaleFactor) / 2);

    const pStart = stroke.points[0]!;
    const pEnd = stroke.points[stroke.points.length - 1]!;
    const x0 = pStart.x * width;
    const y0 = pStart.y * height;
    const x1 = pEnd.x * width;
    const y1 = pEnd.y * height;

    if (stroke.tool === 'line') {
      drawSegment(rgb, width, height, x0, y0, x1, y1, radius, color, alpha);
      continue;
    }

    if (stroke.tool === 'rectangle') {
      drawSegment(rgb, width, height, x0, y0, x1, y0, radius, color, alpha);
      drawSegment(rgb, width, height, x1, y0, x1, y1, radius, color, alpha);
      drawSegment(rgb, width, height, x1, y1, x0, y1, radius, color, alpha);
      drawSegment(rgb, width, height, x0, y1, x0, y0, radius, color, alpha);
      continue;
    }

    if (stroke.tool === 'circle') {
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const rx = Math.abs(x1 - x0) / 2;
      const ry = Math.abs(y1 - y0) / 2;
      const steps = Math.max(24, Math.ceil(Math.max(rx, ry) * 2));
      for (let i = 0; i < steps; i += 1) {
        const a0 = (i / steps) * Math.PI * 2;
        const a1 = ((i + 1) / steps) * Math.PI * 2;
        drawSegment(
          rgb,
          width,
          height,
          cx + Math.cos(a0) * rx,
          cy + Math.sin(a0) * ry,
          cx + Math.cos(a1) * rx,
          cy + Math.sin(a1) * ry,
          radius,
          color,
          alpha,
        );
      }
      continue;
    }

    if (stroke.tool === 'arrow') {
      drawSegment(rgb, width, height, x0, y0, x1, y1, radius, color, alpha);
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const headLen = Math.max(10, radius * 4);
      const a1 = angle - Math.PI / 6;
      const a2 = angle + Math.PI / 6;
      drawSegment(
        rgb,
        width,
        height,
        x1,
        y1,
        x1 - headLen * Math.cos(a1),
        y1 - headLen * Math.sin(a1),
        radius,
        color,
        alpha,
      );
      drawSegment(
        rgb,
        width,
        height,
        x1,
        y1,
        x1 - headLen * Math.cos(a2),
        y1 - headLen * Math.sin(a2),
        radius,
        color,
        alpha,
      );
      continue;
    }

    if (stroke.points.length === 1) {
      drawDisc(rgb, width, height, x0, y0, radius, color, alpha);
      continue;
    }

    for (let i = 1; i < stroke.points.length; i += 1) {
      const a = stroke.points[i - 1]!;
      const b = stroke.points[i]!;
      drawSegment(
        rgb,
        width,
        height,
        a.x * width,
        a.y * height,
        b.x * width,
        b.y * height,
        radius,
        color,
        alpha,
      );
    }
  }

  const stride = width * 3;
  const rawScanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    rawScanlines[rowStart] = 0;
    rgb.copy(rawScanlines, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(rawScanlines);

  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}
