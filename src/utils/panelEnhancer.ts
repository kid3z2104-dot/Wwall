export type PrintDpi = 150 | 300;
export type ExportFormat = 'tiff' | 'png';

export interface PanelEnhanceSettings {
  stoneSmoothness: number; // 0..100 — edge-preserving silky honed stone & LED gradient smoothing
  slatLineCrisp: number; // 0..100 — directional vertical walnut slat line pixel-perfect crisping
  sharpen: number; // 0..100 — fine bevel & material micro-texture sharpening
  microContrast: number; // 0..100 — midtone material depth & tonal separation
  denoise: number; // 0..100 — fine noise suppression in shadows & LED wash
  gamutClamp: boolean; // keep RGB inside [6, 247] for clip-free UV printing
  upscaleFactor: 1 | 2 | 3; // canvas output scale multiplier
}

export interface PanelTelemetry {
  minLuma: number;
  maxLuma: number;
  gamutPass: boolean;
  sharpnessIndex: number;
  outputWidthPx: number;
  outputHeightPx: number;
  targetPrintPxW: number;
  targetPrintPxH: number;
}

export const DEFAULT_ENHANCE_SETTINGS: PanelEnhanceSettings = {
  stoneSmoothness: 56,
  slatLineCrisp: 76,
  sharpen: 54,
  microContrast: 32,
  denoise: 24,
  gamutClamp: true,
  upscaleFactor: 2,
};

export interface PanelSliceDef {
  index: number;
  code: string;
  startMm: number;
  endMm: number;
  widthMm: number;
  leftPct: number;
  widthPct: number;
  substrate: string;
}

export function getPrintPanels(wallWidthMm: number): PanelSliceDef[] {
  const safeWidth = Math.max(3400, wallWidthMm);
  const dWidth = safeWidth - 3300;
  return [
    {
      index: 0,
      code: 'Panel A',
      startMm: 0,
      endMm: 900,
      widthMm: 900,
      leftPct: 0,
      widthPct: (900 / safeWidth) * 100,
      substrate: 'Walnut Flutes + Left V-Bevel',
    },
    {
      index: 1,
      code: 'Panel B',
      startMm: 900,
      endMm: 2100,
      widthMm: 1200,
      leftPct: (900 / safeWidth) * 100,
      widthPct: (1200 / safeWidth) * 100,
      substrate: 'Left V-Bevel Stone + Warm LED',
    },
    {
      index: 2,
      code: 'Panel C',
      startMm: 2100,
      endMm: 3300,
      widthMm: 1200,
      leftPct: (2100 / safeWidth) * 100,
      widthPct: (1200 / safeWidth) * 100,
      substrate: 'Center Stone Monolith + Right LED',
    },
    {
      index: 3,
      code: 'Panel D',
      startMm: 3300,
      endMm: safeWidth,
      widthMm: dWidth,
      leftPct: (3300 / safeWidth) * 100,
      widthPct: (dWidth / safeWidth) * 100,
      substrate: 'Right V-Bevel + Walnut Flutes',
    },
  ];
}

export function mmToPixels(mm: number, dpi: PrintDpi): number {
  return Math.round((mm / 25.4) * dpi);
}

/**
 * Loads an image element with CORS support.
 */
export function loadSourceImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

/**
 * Material-aware pixel enhancement pipeline:
 * 1. Edge-preserving bilateral surface smoothing (silky honed stone & smooth warm LED wash)
 * 2. Directional vertical walnut slat line crisping (vertical grain alignment + horizontal edge pop)
 * 3. Unsharp mask micro-texture sharpening + midtone clarity + clip-free UV gamut clamp [6, 247]
 */
export function processPanelImageData(
  sourceData: ImageData,
  settings: PanelEnhanceSettings
): { processed: ImageData; minLuma: number; maxLuma: number; sharpnessIndex: number } {
  const { width, height, data } = sourceData;
  const totalPixels = width * height;
  const out = new Uint8ClampedArray(data.length);
  const work = new Float32Array(totalPixels * 3);

  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    work[j] = data[i];
    work[j + 1] = data[i + 1];
    work[j + 2] = data[i + 2];
  }

  // Step 1: Edge-preserving Bilateral Surface Smoothing (Stone Smoothness + LED Denoise)
  const smoothStrength = Math.min(
    1,
    (settings.stoneSmoothness / 100) * 0.72 + (settings.denoise / 100) * 0.28
  );
  const smoothed = new Float32Array(work.length);

  if (smoothStrength > 0.005) {
    // Range sigma controls how strictly architectural bevel edges & wood slats are preserved
    const rangeThreshold = 14 + (settings.stoneSmoothness / 100) * 16;
    const invTwoSigmaSq = 1 / (2 * rangeThreshold * rangeThreshold);

    for (let y = 0; y < height; y++) {
      const y1 = Math.max(0, y - 1);
      const y2 = Math.min(height - 1, y + 1);
      for (let x = 0; x < width; x++) {
        const x1 = Math.max(0, x - 1);
        const x2 = Math.min(width - 1, x + 1);

        const cIdx = (y * width + x) * 3;
        const cr = work[cIdx];
        const cg = work[cIdx + 1];
        const cb = work[cIdx + 2];

        // 8-neighbor + center bilateral kernel
        const neighbors = [
          (y1 * width + x1) * 3,
          (y1 * width + x) * 3,
          (y1 * width + x2) * 3,
          (y * width + x1) * 3,
          (y * width + x2) * 3,
          (y2 * width + x1) * 3,
          (y2 * width + x) * 3,
          (y2 * width + x2) * 3,
        ];

        let wSum = 1.0;
        let rAcc = cr;
        let gAcc = cg;
        let bAcc = cb;

        for (let n = 0; n < 8; n++) {
          const nIdx = neighbors[n];
          const dr = work[nIdx] - cr;
          const dg = work[nIdx + 1] - cg;
          const db = work[nIdx + 2] - cb;
          const distSq = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
          const spatialW = (n & 1) === 1 ? 0.85 : 0.55;
          const w = spatialW * Math.exp(-distSq * invTwoSigmaSq);
          wSum += w;
          rAcc += work[nIdx] * w;
          gAcc += work[nIdx + 1] * w;
          bAcc += work[nIdx + 2] * w;
        }

        const rBilat = rAcc / wSum;
        const gBilat = gAcc / wSum;
        const bBilat = bAcc / wSum;

        smoothed[cIdx] = cr + (rBilat - cr) * smoothStrength;
        smoothed[cIdx + 1] = cg + (gBilat - cg) * smoothStrength;
        smoothed[cIdx + 2] = cb + (bBilat - cb) * smoothStrength;
      }
    }
  } else {
    smoothed.set(work);
  }

  // Step 2: Directional Walnut Wood Slat Line Crisping (Vertical Line Lock + Horizontal Edge Crisp)
  // Vertical flutes exhibit strong horizontal gradient (left-right) and low vertical gradient (up-down).
  const slatStrength = (settings.slatLineCrisp / 100) * 1.35;
  const slatBuffer = new Float32Array(smoothed.length);

  if (slatStrength > 0.005) {
    for (let y = 0; y < height; y++) {
      const yUp = Math.max(0, y - 1);
      const yDn = Math.min(height - 1, y + 1);
      const yUp2 = Math.max(0, y - 2);
      const yDn2 = Math.min(height - 1, y + 2);

      for (let x = 0; x < width; x++) {
        const xLt = Math.max(0, x - 1);
        const xRt = Math.min(width - 1, x + 1);

        const cIdx = (y * width + x) * 3;
        const lIdx = (y * width + xLt) * 3;
        const rIdx = (y * width + xRt) * 3;
        const uIdx = (yUp * width + x) * 3;
        const dIdx = (yDn * width + x) * 3;
        const u2Idx = (yUp2 * width + x) * 3;
        const d2Idx = (yDn2 * width + x) * 3;

        // Measure directional anisotropy: vertical lines have high gx and low gy
        const cLuma = 0.299 * smoothed[cIdx] + 0.587 * smoothed[cIdx + 1] + 0.114 * smoothed[cIdx + 2];
        const lLuma = 0.299 * smoothed[lIdx] + 0.587 * smoothed[lIdx + 1] + 0.114 * smoothed[lIdx + 2];
        const rLuma = 0.299 * smoothed[rIdx] + 0.587 * smoothed[rIdx + 1] + 0.114 * smoothed[rIdx + 2];
        const uLuma = 0.299 * smoothed[uIdx] + 0.587 * smoothed[uIdx + 1] + 0.114 * smoothed[uIdx + 2];
        const dLuma = 0.299 * smoothed[dIdx] + 0.587 * smoothed[dIdx + 1] + 0.114 * smoothed[dIdx + 2];

        const gx = Math.abs(rLuma - lLuma) + Math.abs(2 * cLuma - lLuma - rLuma) * 0.5;
        const gy = Math.abs(dLuma - uLuma);

        // Warm walnut chroma affinity (R > G > B and darker/midtone timber)
        const isWarmTimber =
          smoothed[cIdx] >= smoothed[cIdx + 1] - 2 &&
          smoothed[cIdx + 1] >= smoothed[cIdx + 2] - 2 &&
          cLuma < 175;

        // Anisotropy weight favors clean vertical architectural lines (slats & vertical panel seams)
        const verticalLineScore = gx > gy * 1.25 + 1.5 ? Math.min(1, (gx - gy) / (gx + 6)) : 0;
        const timberBoost = isWarmTimber ? 1.0 : 0.45;
        const mask = verticalLineScore * timberBoost;

        for (let ch = 0; ch < 3; ch++) {
          const c = smoothed[cIdx + ch];
          // Vertical 5-tap smoothing along the slat column to make vertical lines ruler-straight
          const vertSmooth =
            (smoothed[u2Idx + ch] * 0.15 +
              smoothed[uIdx + ch] * 0.2 +
              c * 0.3 +
              smoothed[dIdx + ch] * 0.2 +
              smoothed[d2Idx + ch] * 0.15);

          // Horizontal high-pass crisping for razor-sharp slat groove & rib separation
          const horizAvg = (smoothed[lIdx + ch] + smoothed[rIdx + ch]) * 0.5;
          const horizEdge = c - horizAvg;

          const base = c + (vertSmooth - c) * mask * 0.55;
          slatBuffer[cIdx + ch] = base + horizEdge * slatStrength * (0.28 + mask * 0.95);
        }
      }
    }
  } else {
    slatBuffer.set(smoothed);
  }

  // Step 3: Global Micro-Texture Unsharp Mask + Midtone Clarity + Clip-Free UV Gamut Clamp
  const sharpAmt = (settings.sharpen / 100) * 1.15;
  const clarityAmt = (settings.microContrast / 100) * 0.3;
  const minClamp = settings.gamutClamp ? 6 : 0;
  const maxClamp = settings.gamutClamp ? 247 : 255;

  let minLuma = 255;
  let maxLuma = 0;
  let edgeEnergySum = 0;

  for (let y = 0; y < height; y++) {
    const yUp = Math.max(0, y - 1);
    const yDn = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xLt = Math.max(0, x - 1);
      const xRt = Math.min(width - 1, x + 1);

      const cIdx = (y * width + x) * 3;
      const uIdx = (yUp * width + x) * 3;
      const dIdx = (yDn * width + x) * 3;
      const lIdx = (y * width + xLt) * 3;
      const rIdx = (y * width + xRt) * 3;
      const outIdx = (y * width + x) * 4;

      let rOut = 0;
      let gOut = 0;
      let bOut = 0;

      for (let ch = 0; ch < 3; ch++) {
        const c = slatBuffer[cIdx + ch];
        const blur =
          (slatBuffer[uIdx + ch] +
            slatBuffer[dIdx + ch] +
            slatBuffer[lIdx + ch] +
            slatBuffer[rIdx + ch]) *
          0.25;

        const detail = c - blur;
        let val = c + detail * sharpAmt;

        // S-curve midtone micro-contrast (protects shadow/highlight roll-off)
        if (clarityAmt > 0.001) {
          const norm = Math.max(0, Math.min(1, val / 255));
          const midWeight = 4 * norm * (1 - norm);
          val += (norm - 0.5) * 255 * clarityAmt * midWeight;
        }

        if (val < minClamp) val = minClamp;
        if (val > maxClamp) val = maxClamp;

        const rounded = Math.round(val);
        out[outIdx + ch] = rounded;
        if (ch === 0) rOut = rounded;
        else if (ch === 1) gOut = rounded;
        else bOut = rounded;
      }

      out[outIdx + 3] = 255;

      const luma = Math.round(0.299 * rOut + 0.587 * gOut + 0.114 * bOut);
      if (luma < minLuma) minLuma = luma;
      if (luma > maxLuma) maxLuma = luma;

      if ((x & 3) === 0 && (y & 3) === 0) {
        const gx = Math.abs(slatBuffer[rIdx] - slatBuffer[lIdx]);
        const gy = Math.abs(slatBuffer[dIdx] - slatBuffer[uIdx]);
        edgeEnergySum += (gx + gy) * (1 + sharpAmt * 0.4 + slatStrength * 0.2);
      }
    }
  }

  const sampledCount = Math.max(1, Math.ceil(width / 4) * Math.ceil(height / 4));
  const sharpnessIndex = Math.min(99.9, Math.round((edgeEnergySum / sampledCount) * 3.8 * 10) / 10);

  return {
    processed: new ImageData(out, width, height),
    minLuma,
    maxLuma,
    sharpnessIndex,
  };
}

/**
 * Encodes an ImageData buffer into a 100% spec-compliant, uncompressed 24-bit RGB Baseline TIFF (.tif)
 * with embedded 300 DPI / 150 DPI physical resolution tags (XResolution, YResolution, ResolutionUnit=Inch).
 * Compatible with Photoshop, Illustrator, Onyx, Caldera, VersaWorks, and industrial UV printers.
 */
export function encodeUncompressedTiff(imageData: ImageData, dpi: PrintDpi): Blob {
  const { width, height, data } = imageData;
  const pixelByteCount = width * height * 3; // 24-bit RGB uncompressed

  const softwareStr = `DEKA Studio Planner ${dpi} DPI UV Print\0`;
  const softwareBytes = new TextEncoder().encode(softwareStr);
  const softwarePaddedLen = softwareBytes.length + (softwareBytes.length % 2);

  // Header (8) + IFD count (2) + 12 entries (144) + next IFD offset (4) = 158 bytes
  const entryCount = 12;
  const ifdOffset = 8;
  const extraDataOffset = ifdOffset + 2 + entryCount * 12 + 4; // 158

  // Extra tag payloads:
  // BitsPerSample: 3 x uint16 = 6 bytes (at extraDataOffset)
  const bitsPerSampleOffset = extraDataOffset;
  // XResolution: 2 x uint32 = 8 bytes (rational: dpi / 1)
  const xResOffset = bitsPerSampleOffset + 6;
  // YResolution: 2 x uint32 = 8 bytes (rational: dpi / 1)
  const yResOffset = xResOffset + 8;
  // Software ASCII string
  const softwareOffset = yResOffset + 8;
  // Pixel strip starts right after software string (word-aligned)
  const pixelDataOffset = softwareOffset + softwarePaddedLen;

  const totalSize = pixelDataOffset + pixelByteCount;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // 1. TIFF Little-Endian Header ('II', magic 42, offset to IFD0 = 8)
  bytes[0] = 0x49; // 'I'
  bytes[1] = 0x49; // 'I'
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdOffset, true);

  // 2. IFD0 Entries (must be strictly sorted by tag ID ascending per TIFF 6.0 spec)
  view.setUint16(ifdOffset, entryCount, true);
  let ptr = ifdOffset + 2;

  function writeEntry(tag: number, type: number, count: number, valueOrOffset: number) {
    view.setUint16(ptr, tag, true);
    view.setUint16(ptr + 2, type, true);
    view.setUint32(ptr + 4, count, true);
    if (type === 3 && count === 1) {
      // SHORT stored left-justified in 4-byte field
      view.setUint16(ptr + 8, valueOrOffset, true);
      view.setUint16(ptr + 10, 0, true);
    } else {
      view.setUint32(ptr + 8, valueOrOffset, true);
    }
    ptr += 12;
  }

  // TIFF Data Types: 2=ASCII, 3=SHORT (uint16), 4=LONG (uint32), 5=RATIONAL (2x uint32)
  writeEntry(256, 4, 1, width); // ImageWidth
  writeEntry(257, 4, 1, height); // ImageLength
  writeEntry(258, 3, 3, bitsPerSampleOffset); // BitsPerSample (8,8,8)
  writeEntry(259, 3, 1, 1); // Compression = 1 (Uncompressed)
  writeEntry(262, 3, 1, 2); // PhotometricInterpretation = 2 (RGB)
  writeEntry(273, 4, 1, pixelDataOffset); // StripOffsets
  writeEntry(277, 3, 1, 3); // SamplesPerPixel = 3 (RGB)
  writeEntry(278, 4, 1, height); // RowsPerStrip = all rows in single strip
  writeEntry(279, 4, 1, pixelByteCount); // StripByteCounts
  writeEntry(282, 5, 1, xResOffset); // XResolution (dpi / 1)
  writeEntry(283, 5, 1, yResOffset); // YResolution (dpi / 1)
  writeEntry(296, 3, 1, 2); // ResolutionUnit = 2 (Inch)

  // Next IFD offset = 0 (end of IFD chain)
  view.setUint32(ptr, 0, true);

  // 3. Extra IFD payloads
  view.setUint16(bitsPerSampleOffset, 8, true);
  view.setUint16(bitsPerSampleOffset + 2, 8, true);
  view.setUint16(bitsPerSampleOffset + 4, 8, true);

  view.setUint32(xResOffset, dpi, true);
  view.setUint32(xResOffset + 4, 1, true);

  view.setUint32(yResOffset, dpi, true);
  view.setUint32(yResOffset + 4, 1, true);

  bytes.set(softwareBytes, softwareOffset);

  // 4. Write RGB pixel data (strip RGBA -> RGB)
  let dst = pixelDataOffset;
  for (let i = 0; i < data.length; i += 4) {
    bytes[dst++] = data[i];
    bytes[dst++] = data[i + 1];
    bytes[dst++] = data[i + 2];
  }

  return new Blob([buffer], { type: 'image/tiff' });
}

/**
 * Injects an exact PNG pHYs chunk with CRC32 checksum into a PNG ArrayBuffer.
 */
function buildCrc32Table(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = buildCrc32Table();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function injectPngDpi(pngBuffer: ArrayBuffer, dpi: PrintDpi): Blob {
  const src = new Uint8Array(pngBuffer);
  const insertOffset = 33;
  if (src.length < insertOffset) {
    return new Blob([src], { type: 'image/png' });
  }

  const ppm = Math.round(dpi / 0.0254);
  const physChunk = new Uint8Array(21);
  const view = new DataView(physChunk.buffer);
  view.setUint32(0, 9, false);
  physChunk[4] = 0x70;
  physChunk[5] = 0x48;
  physChunk[6] = 0x59;
  physChunk[7] = 0x73;
  view.setUint32(8, ppm, false);
  view.setUint32(12, ppm, false);
  physChunk[16] = 1;

  const crcVal = crc32(physChunk.subarray(4, 17));
  view.setUint32(17, crcVal, false);

  const output = new Uint8Array(src.length + physChunk.length);
  output.set(src.subarray(0, insertOffset), 0);
  output.set(physChunk, insertOffset);
  output.set(src.subarray(insertOffset), insertOffset + physChunk.length);

  return new Blob([output], { type: 'image/png' });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Shared seam-locked canvas renderer for either a specific panel or the full continuous wall.
 */
async function renderEnhancedCanvas(params: {
  imageUrl: string;
  leftPct: number;
  widthPct: number;
  settings: PanelEnhanceSettings;
  maxDimensionPx?: number;
}): Promise<{ canvas: HTMLCanvasElement; imageData: ImageData }> {
  const { imageUrl, leftPct, widthPct, settings, maxDimensionPx = 5600 } = params;
  const img = await loadSourceImage(imageUrl);

  const natW = img.naturalWidth;
  const natH = img.naturalHeight;

  const rawSx = Math.round((leftPct / 100) * natW);
  const rawSw = Math.max(1, Math.round((widthPct / 100) * natW));
  const padLeft = Math.min(6, rawSx);
  const padRight = Math.min(6, natW - (rawSx + rawSw));
  const cropX = rawSx - padLeft;
  const cropW = rawSw + padLeft + padRight;

  const maxSide = Math.max(rawSw, natH);
  const effectiveScale = Math.min(settings.upscaleFactor, maxDimensionPx / Math.max(1, maxSide));

  const outPadLeft = Math.round(padLeft * effectiveScale);
  const outWFull = Math.max(1, Math.round(cropW * effectiveScale));
  const outWFinal = Math.max(1, Math.round(rawSw * effectiveScale));
  const outHFinal = Math.max(1, Math.round(natH * effectiveScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = outWFull;
  workCanvas.height = outHFinal;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    throw new Error('2D Canvas context unavailable');
  }

  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(img, cropX, 0, cropW, natH, 0, 0, outWFull, outHFinal);

  const imgData = workCtx.getImageData(0, 0, outWFull, outHFinal);
  const { processed } = processPanelImageData(imgData, settings);
  workCtx.putImageData(processed, 0, 0);

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width = outWFinal;
  finalCanvas.height = outHFinal;
  const finalCtx = finalCanvas.getContext('2d', { willReadFrequently: true });
  if (!finalCtx) {
    throw new Error('Final 2D Canvas context unavailable');
  }
  finalCtx.drawImage(
    workCanvas,
    outPadLeft,
    0,
    outWFinal,
    outHFinal,
    0,
    0,
    outWFinal,
    outHFinal
  );

  const finalImageData = finalCtx.getImageData(0, 0, outWFinal, outHFinal);
  return { canvas: finalCanvas, imageData: finalImageData };
}

/**
 * Exports a single enhanced panel as either an uncompressed 24-bit RGB TIFF (.tif)
 * or lossless PNG (.png) with embedded 300/150 DPI physical print metadata.
 */
export async function exportEnhancedPanelFile(params: {
  imageUrl: string;
  panel: PanelSliceDef;
  projectName: string;
  dpi: PrintDpi;
  settings: PanelEnhanceSettings;
  format: ExportFormat;
}): Promise<{ filename: string; widthPx: number; heightPx: number; sizeMb: string }> {
  const { imageUrl, panel, projectName, dpi, settings, format } = params;
  const { canvas, imageData } = await renderEnhancedCanvas({
    imageUrl,
    leftPct: panel.leftPct,
    widthPct: panel.widthPct,
    settings,
    maxDimensionPx: format === 'tiff' ? 4800 : 6000,
  });

  const safeCode = panel.code.replace(/\s+/g, '_');

  if (format === 'tiff') {
    const tiffBlob = encodeUncompressedTiff(imageData, dpi);
    const filename = `${projectName}_${safeCode}_${dpi}DPI_FullQuality.tif`;
    triggerBlobDownload(tiffBlob, filename);
    return {
      filename,
      widthPx: imageData.width,
      heightPx: imageData.height,
      sizeMb: (tiffBlob.size / (1024 * 1024)).toFixed(1),
    };
  }

  const rawBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))),
      'image/png'
    );
  });
  const arrayBuffer = await rawBlob.arrayBuffer();
  const dpiBlob = injectPngDpi(arrayBuffer, dpi);
  const filename = `${projectName}_${safeCode}_${dpi}DPI_PixelPerfect.png`;
  triggerBlobDownload(dpiBlob, filename);

  return {
    filename,
    widthPx: imageData.width,
    heightPx: imageData.height,
    sizeMb: (dpiBlob.size / (1024 * 1024)).toFixed(1),
  };
}

/**
 * Exports the complete continuous single-bay wall (e.g. 4,200 x 2,500 mm) as a single
 * uncompressed 24-bit RGB TIFF (.tif) with smooth travertine surface + crisp walnut slats + 300 DPI tags.
 */
export async function exportFullWallTiff(params: {
  imageUrl: string;
  projectName: string;
  dpi: PrintDpi;
  settings: PanelEnhanceSettings;
}): Promise<{ filename: string; widthPx: number; heightPx: number; sizeMb: string }> {
  const { imageUrl, projectName, dpi, settings } = params;
  const { imageData } = await renderEnhancedCanvas({
    imageUrl,
    leftPct: 0,
    widthPct: 100,
    settings,
    maxDimensionPx: 4600,
  });

  const tiffBlob = encodeUncompressedTiff(imageData, dpi);
  const filename = `${projectName}_Master_FullWall_${dpi}DPI_Uncompressed.tif`;
  triggerBlobDownload(tiffBlob, filename);

  return {
    filename,
    widthPx: imageData.width,
    heightPx: imageData.height,
    sizeMb: (tiffBlob.size / (1024 * 1024)).toFixed(1),
  };
}

// Backwards-compatible helper alias
export async function exportEnhancedPanelPng(params: {
  imageUrl: string;
  panel: PanelSliceDef;
  projectName: string;
  dpi: PrintDpi;
  settings: PanelEnhanceSettings;
}) {
  return exportEnhancedPanelFile({ ...params, format: 'png' });
}
