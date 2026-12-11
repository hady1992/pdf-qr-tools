import test from "node:test";
import assert from "node:assert/strict";
import { unzlibSync, zlibSync } from "fflate";
import { jpegOrientation, undoPngPredictor, targetSize } from "../src/imageUtils.js";

// Minimal JPEG header with an EXIF APP1 segment carrying one orientation tag.
function jpegWithOrientation(value, little = true) {
  const u16 = (n) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const u32 = (n) => (little ? [n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24] : [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
  const tiff = [...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(value), 0, 0, ...u32(0)];
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = app1.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...app1, 0xff, 0xda, 0, 2]);
}

test("reads EXIF orientation in both byte orders, defaults to 1", () => {
  for (const v of [1, 3, 6, 8]) {
    assert.equal(jpegOrientation(jpegWithOrientation(v, true)), v);
    assert.equal(jpegOrientation(jpegWithOrientation(v, false)), v);
  }
  assert.equal(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2])), 1);
  assert.equal(jpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 1);
  assert.equal(jpegOrientation(jpegWithOrientation(6).slice(0, 20)), 1); // truncated
});

test("undoes every PNG predictor type", () => {
  const columns = 3, colors = 3, rows = 5;
  const pixels = Uint8Array.from({ length: columns * colors * rows }, (_, i) => (i * 37 + 11) & 255);
  const rowBytes = columns * colors;
  const encoded = [];
  for (let y = 0; y < rows; y++) {
    const type = y % 5; encoded.push(type);
    for (let x = 0; x < rowBytes; x++) {
      const v = pixels[y * rowBytes + x];
      const left = x >= colors ? pixels[y * rowBytes + x - colors] : 0;
      const up = y > 0 ? pixels[(y - 1) * rowBytes + x] : 0;
      const ul = y > 0 && x >= colors ? pixels[(y - 1) * rowBytes + x - colors] : 0;
      const p = left + up - ul, pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - ul);
      const pred = [0, left, up, (left + up) >> 1, pa <= pb && pa <= pc ? left : pb <= pc ? up : ul][type];
      encoded.push((v - pred) & 255);
    }
  }
  assert.deepEqual(undoPngPredictor(unzlibSync(zlibSync(Uint8Array.from(encoded))), columns, colors), pixels);
});

test("target size caps resolution at the requested DPI and never upscales", () => {
  assert.deepEqual(targetSize(2480, 3508, 11.69, 150), { width: 1240, height: 1754, scale: 1754 / 3508 });
  assert.equal(targetSize(800, 600, 11.69, 200).scale, 1);
});
