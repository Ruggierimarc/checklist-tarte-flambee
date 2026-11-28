import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function insideRoundedRect(x, y, size, radius) {
  const cx = Math.max(radius, Math.min(size - radius, x));
  const cy = Math.max(radius, Math.min(size - radius, y));
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function createIcon(size, output) {
  const pixels = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const flame = [[283, 61], [286, 124], [252, 164], [252, 200], [282, 248], [282, 207], [318, 176], [336, 140], [386, 205], [420, 278], [414, 350], [380, 421], [316, 466], [238, 474], [164, 444], [112, 382], [92, 314], [109, 239], [154, 171], [214, 104], [211, 170], [228, 207], [255, 232], [249, 176], [270, 126]].map(([x, y]) => [x * scale, y * scale]);
  const inner = [[256, 246], [222, 288], [190, 333], [186, 371], [204, 413], [245, 438], [286, 431], [318, 397], [326, 365], [315, 324], [278, 266], [278, 315], [244, 343], [250, 306]].map(([x, y]) => [x * scale, y * scale]);
  const radius = 112 * scale;
  const checkWidth = 28 * scale;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const offset = (y * size + x) * 4;
      let color = [0, 0, 0, 0];
      if (insideRoundedRect(x + 0.5, y + 0.5, size, radius)) color = [159, 53, 31, 255];
      if (insidePolygon(x, y, flame)) color = [248, 195, 106, 255];
      if (insidePolygon(x, y, inner)) color = [255, 248, 235, 255];
      const checkA = distanceToSegment(x, y, 191 * scale, 356 * scale, 233 * scale, 397 * scale);
      const checkB = distanceToSegment(x, y, 233 * scale, 397 * scale, 324 * scale, 292 * scale);
      if (Math.min(checkA, checkB) <= checkWidth / 2) color = [50, 118, 84, 255];
      pixels.set(color, offset);
    }
  }

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const rawOffset = y * (size * 4 + 1);
    raw[rawOffset] = 0;
    pixels.copy(raw, rawOffset + 1, y * size * 4, (y + 1) * size * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  writeFileSync(output, png);
}

createIcon(192, new URL("../assets/icon-192.png", import.meta.url));
createIcon(512, new URL("../assets/icon-512.png", import.meta.url));
