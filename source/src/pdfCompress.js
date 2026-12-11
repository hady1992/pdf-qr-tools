// Compresses a PDF by downsampling and re-encoding the images inside it.
// Text, vectors and fonts are left untouched, so text stays searchable.
import { PDFDocument, PDFName, PDFRawStream, PDFArray, PDFRef, PDFNumber, PDFBool } from "pdf-lib";
import { unzlibSync } from "fflate";
import { undoPngPredictor, targetSize } from "./imageUtils.js";

export const COMPRESSION_LEVELS = {
  light: { dpi: 200, quality: 0.82 },
  medium: { dpi: 150, quality: 0.72 },
  strong: { dpi: 100, quality: 0.6 },
};

const MIN_IMAGE_BYTES = 16 * 1024;

const name = (dict, key) => { const v = dict.get(PDFName.of(key)); return v instanceof PDFName ? v.decodeText() : undefined; };

function resolve(context, value) {
  return value instanceof PDFRef ? context.lookup(value) : value;
}

function filters(context, dict) {
  const value = resolve(context, dict.get(PDFName.of("Filter")));
  if (!value) return [];
  if (value instanceof PDFName) return [value.decodeText()];
  if (value instanceof PDFArray) return value.asArray().map((item) => resolve(context, item)?.decodeText?.());
  return ["?"];
}

function components(context, dict) {
  const space = resolve(context, dict.get(PDFName.of("ColorSpace")));
  if (space instanceof PDFName) return { DeviceRGB: 3, DeviceGray: 1 }[space.decodeText()] || 0;
  if (space instanceof PDFArray && resolve(context, space.get(0))?.decodeText?.() === "ICCBased") {
    const profile = resolve(context, space.get(1));
    const n = profile?.dict?.get(PDFName.of("N"));
    return n instanceof PDFNumber && [1, 3].includes(n.asNumber()) ? n.asNumber() : 0;
  }
  return 0;
}

function number(context, dict, key, fallback) {
  const v = resolve(context, dict.get(PDFName.of(key)));
  return v instanceof PDFNumber ? v.asNumber() : fallback;
}

function makeCanvas(width, height) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  return canvas;
}

async function encodeJpeg(canvas, quality) {
  const blob = canvas.convertToBlob
    ? await canvas.convertToBlob({ type: "image/jpeg", quality })
    : await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("encodeFailed");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Decodes an image stream into something drawable, or null when the format is not handled. */
async function decode(context, stream, filterList, comps, width, height) {
  if (filterList.length === 1 && filterList[0] === "DCTDecode") {
    return createImageBitmap(new Blob([stream.contents], { type: "image/jpeg" }));
  }
  if (filterList.length === 1 && filterList[0] === "FlateDecode") {
    let raw = unzlibSync(stream.contents);
    const parms = resolve(context, stream.dict.get(PDFName.of("DecodeParms")));
    const predictor = parms?.get ? number(context, parms, "Predictor", 1) : 1;
    if (predictor >= 10) raw = undoPngPredictor(raw, number(context, parms, "Columns", width), number(context, parms, "Colors", comps));
    else if (predictor !== 1) return null;
    if (raw.length < width * height * comps) return null;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0, j = 0; i < width * height; i++, j += comps) {
      rgba[i * 4] = raw[j];
      rgba[i * 4 + 1] = raw[comps === 3 ? j + 1 : j];
      rgba[i * 4 + 2] = raw[comps === 3 ? j + 2 : j];
      rgba[i * 4 + 3] = 255;
    }
    return createImageBitmap(new ImageData(rgba, width, height));
  }
  return null;
}

/**
 * @param {Uint8Array} bytes
 * @param {"light"|"medium"|"strong"} level
 * @param {{ onProgress?: (done: number, total: number) => void }} [options]
 * @returns {Promise<{ bytes: Uint8Array, imagesTotal: number, imagesChanged: number, gained: boolean }>}
 */
export async function compressPdf(bytes, level = "medium", { onProgress } = {}) {
  const { dpi, quality } = COMPRESSION_LEVELS[level] || COMPRESSION_LEVELS.medium;
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const context = doc.context;
  const maxInches = Math.max(...doc.getPages().map((page) => Math.max(page.getWidth(), page.getHeight()) / 72), 1);

  // Soft masks and stencil masks hold transparency; leave them alone.
  const masks = new Set();
  const images = [];
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || name(object.dict, "Subtype") !== "Image") continue;
    images.push([ref, object]);
    for (const key of ["SMask", "Mask"]) {
      const mask = object.dict.get(PDFName.of(key));
      if (mask instanceof PDFRef) masks.add(mask.toString());
    }
  }

  let changed = 0;
  for (let index = 0; index < images.length; index++) {
    onProgress?.(index + 1, images.length);
    await new Promise((resolve) => setTimeout(resolve, 0)); // keep the page responsive
    const [ref, stream] = images[index];
    try {
      if (masks.has(ref.toString()) || stream.contents.length < MIN_IMAGE_BYTES) continue;
      const dict = stream.dict;
      if (dict.get(PDFName.of("ImageMask")) === PDFBool.True || dict.get(PDFName.of("Decode"))) continue;
      if (number(context, dict, "BitsPerComponent", 8) !== 8) continue;
      const comps = components(context, dict);
      if (!comps) continue;
      const width = number(context, dict, "Width", 0);
      const height = number(context, dict, "Height", 0);
      if (!width || !height) continue;
      const bitmap = await decode(context, stream, filters(context, dict), comps, width, height);
      if (!bitmap) continue;
      const size = targetSize(width, height, maxInches, dpi);
      const canvas = makeCanvas(size.width, size.height);
      const g = canvas.getContext("2d");
      g.imageSmoothingQuality = "high";
      g.drawImage(bitmap, 0, 0, size.width, size.height);
      bitmap.close?.();
      const jpeg = await encodeJpeg(canvas, quality);
      canvas.width = canvas.height = 1;
      if (jpeg.length >= stream.contents.length * 0.95) continue;

      const next = context.obj({});
      for (const [key, value] of dict.entries()) {
        if (["Filter", "DecodeParms", "Length", "Width", "Height", "ColorSpace", "BitsPerComponent"].includes(key.decodeText())) continue;
        next.set(key, value);
      }
      next.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
      next.set(PDFName.of("Width"), PDFNumber.of(size.width));
      next.set(PDFName.of("Height"), PDFNumber.of(size.height));
      next.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
      next.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
      context.assign(ref, PDFRawStream.of(next, jpeg));
      changed++;
    } catch (error) {
      console.warn("Image left unchanged", ref.toString(), error);
    }
  }

  const output = new Uint8Array(await doc.save({ useObjectStreams: true, updateFieldAppearances: false }));
  const gained = output.length < bytes.length;
  return { bytes: gained ? output : bytes, imagesTotal: images.length, imagesChanged: changed, gained };
}
