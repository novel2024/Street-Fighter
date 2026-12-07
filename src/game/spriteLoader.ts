import { FIGHTER_LIST, FIGHTERS } from './data';
import { FighterId } from './types';

export type SpritePoseKey = 'idle' | 'punch' | 'kick' | 'special';

export interface ProcessedSpritePose {
  canvas: HTMLCanvasElement;
  whiteCanvas: HTMLCanvasElement;
  ghostCanvas: HTMLCanvasElement;
  shadowCanvas: HTMLCanvasElement;
  shadowInkCanvas: HTMLCanvasElement;
  width: number;
  height: number;
  anchorRatioX: number; // horizontal pivot anchored near torso/supporting foot
}

export type FighterSpritePack = Record<SpritePoseKey, ProcessedSpritePose>;

const spriteCache: Partial<Record<FighterId, FighterSpritePack>> = {};
const loadingSpriteSet = new Set<FighterId>();

const portraitUrlCache: Partial<Record<FighterId, string>> = {};
const portraitListeners = new Map<FighterId, Set<(url: string) => void>>();
const loadingPortraitSheets = new Set<string>();

function createSilhouetteCanvas(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Converts a fighter sprite pose into an authentic backlit Chinese carved donkey-hide shadow puppet:
 * - Crisp lacquer-black outer silhouette border (2px)
 * - Internal carved stencil contour lines detected from luminance gradients
 * - Translucent mineral pigment dyes (cinnabar red, ochre gold, mineral jade, indigo, warm parchment)
 *   so the warm oil-lamp mulberry screen shines organically through the leather cutout!
 */
function createShadowPuppetCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d', { willReadFrequently: true });
  if (!octx || w <= 0 || h <= 0) return out;

  octx.drawImage(source, 0, 0);
  const img = octx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;

  const total = w * h;
  const lum = new Float32Array(total);
  const opaque = new Uint8Array(total);

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    if (src[o + 3] > 42) {
      opaque[i] = 1;
      lum[i] = src[o] * 0.299 + src[o + 1] * 0.587 + src[o + 2] * 0.114;
    }
  }

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      if (!opaque[idx]) continue;

      const o = idx * 4;
      const r = src[o];
      const g = src[o + 1];
      const b = src[o + 2];
      const a = src[o + 3];
      const l = lum[idx];

      // 1. Detect outer silhouette rim (within 2px of transparent space) -> thick carved black border
      let isOuterEdge = x <= 1 || x >= w - 2 || y <= 1 || y >= h - 2;
      if (!isOuterEdge) {
        isOuterEdge =
          !opaque[idx - 1] ||
          !opaque[idx + 1] ||
          !opaque[idx - w] ||
          !opaque[idx + w] ||
          !opaque[idx - 2] ||
          !opaque[idx + 2] ||
          !opaque[idx - w * 2] ||
          !opaque[idx + w * 2];
      }

      if (isOuterEdge) {
        dst[o] = 22;
        dst[o + 1] = 10;
        dst[o + 2] = 6;
        dst[o + 3] = Math.min(255, Math.round(a * 1.05));
        continue;
      }

      // 2. Detect internal high-contrast edges -> carved black leather stencil lines
      const gx = Math.abs(lum[idx + 1] - lum[idx - 1]);
      const gy = Math.abs(lum[idx + w] - lum[idx - w]);
      const grad = gx + gy;

      if (grad > 68 || l < 42) {
        // Deep lacquered donkey-hide ink linework
        dst[o] = 26;
        dst[o + 1] = 12;
        dst[o + 2] = 7;
        dst[o + 3] = Math.min(250, a);
        continue;
      }

      // 3. Map original sprite hue & brightness into traditional backlit mineral shadow-puppet dyes
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Subtle hollowed filigree light-pinholes inside medium-dark costume bands
      const filigree =
        l >= 42 && l < 96 && (x + y) % 11 === 0 && (x - y + 990) % 11 === 0;
      if (filigree) {
        dst[o] = 242;
        dst[o + 1] = 196;
        dst[o + 2] = 112;
        dst[o + 3] = 155;
        continue;
      }

      let tr: number;
      let tg: number;
      let tb: number;
      let alphaScale = 0.88;

      if (sat < 0.22) {
        // White/silver/gray gis & garments -> warm oiled translucent parchment amber!
        const t = Math.min(1, l / 245);
        tr = 112 + t * 134;
        tg = 64 + t * 116;
        tb = 28 + t * 54;
        alphaScale = 0.82 + (1 - t) * 0.14;
      } else if (r >= g && r >= b) {
        if (g > b + 28 && l > 145) {
          // Warm yellow / gold / bright skin -> glowing saffron-ochre leather!
          tr = 232;
          tg = 158;
          tb = 52;
          alphaScale = 0.84;
        } else if (r > g + 36) {
          // Red / crimson / orange -> vibrant backlit cinnabar vermilion!
          tr = 204;
          tg = 42;
          tb = 26;
          alphaScale = 0.87;
        } else {
          // Warm tan / skin tones -> translucent amber-caramel donkey hide
          tr = 212;
          tg = 126;
          tb = 60;
          alphaScale = 0.85;
        }
      } else if (g >= r && g >= b) {
        // Green -> translucent mineral emerald/jade pigment
        tr = 38;
        tg = 132;
        tb = 86;
        alphaScale = 0.88;
      } else {
        // Blue / purple -> deep translucent indigo-cobalt leather dye
        tr = 46;
        tg = 78;
        tb = 148;
        alphaScale = 0.9;
      }

      // Modulate dye brightness gently by original shading so muscles & folds remain readable
      const shade = 0.54 + (l / 255) * 0.62;
      dst[o] = Math.min(255, Math.round(tr * shade));
      dst[o + 1] = Math.min(255, Math.round(tg * shade));
      dst[o + 2] = Math.min(255, Math.round(tb * shade));
      dst[o + 3] = Math.round(a * alphaScale);
    }
  }

  octx.putImageData(img, 0, 0);
  return out;
}

function isStrongMagenta(r: number, g: number, b: number): boolean {
  return r > 175 && b > 175 && g < Math.min(r, b) - 65;
}

function isBorderMagenta(r: number, g: number, b: number): boolean {
  return r > 135 && b > 135 && g < Math.min(r, b) - 42;
}

function chromaKeyRegion(
  wctx: CanvasRenderingContext2D,
  qw: number,
  qh: number
): Uint8ClampedArray {
  const imgData = wctx.getImageData(0, 0, qw, qh);
  const data = imgData.data;
  const total = qw * qh;
  const cleared = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueue = (idx: number) => {
    if (cleared[idx]) return;
    cleared[idx] = 1;
    queue[tail++] = idx;
  };

  // Seed flood-fill from all 4 outer edges of the region
  for (let x = 0; x < qw; x++) {
    const topIdx = x;
    const botIdx = (qh - 1) * qw + x;
    if (isBorderMagenta(data[topIdx * 4], data[topIdx * 4 + 1], data[topIdx * 4 + 2])) {
      enqueue(topIdx);
    }
    if (isBorderMagenta(data[botIdx * 4], data[botIdx * 4 + 1], data[botIdx * 4 + 2])) {
      enqueue(botIdx);
    }
  }
  for (let y = 0; y < qh; y++) {
    const leftIdx = y * qw;
    const rightIdx = y * qw + (qw - 1);
    if (isBorderMagenta(data[leftIdx * 4], data[leftIdx * 4 + 1], data[leftIdx * 4 + 2])) {
      enqueue(leftIdx);
    }
    if (isBorderMagenta(data[rightIdx * 4], data[rightIdx * 4 + 1], data[rightIdx * 4 + 2])) {
      enqueue(rightIdx);
    }
  }

  // Also seed interior enclosed magenta pockets (between arms, legs, headband tails, flames)
  for (let i = 0; i < total; i++) {
    if (cleared[i]) continue;
    const o = i * 4;
    if (isStrongMagenta(data[o], data[o + 1], data[o + 2])) {
      enqueue(i);
    }
  }

  // BFS expansion into adjacent soft-compressed magenta boundary pixels
  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;

    const x = idx % qw;
    const y = (idx - x) / qw;

    if (x > 0) {
      const n = idx - 1;
      if (!cleared[n] && isBorderMagenta(data[n * 4], data[n * 4 + 1], data[n * 4 + 2])) {
        enqueue(n);
      }
    }
    if (x < qw - 1) {
      const n = idx + 1;
      if (!cleared[n] && isBorderMagenta(data[n * 4], data[n * 4 + 1], data[n * 4 + 2])) {
        enqueue(n);
      }
    }
    if (y > 0) {
      const n = idx - qw;
      if (!cleared[n] && isBorderMagenta(data[n * 4], data[n * 4 + 1], data[n * 4 + 2])) {
        enqueue(n);
      }
    }
    if (y < qh - 1) {
      const n = idx + qw;
      if (!cleared[n] && isBorderMagenta(data[n * 4], data[n * 4 + 1], data[n * 4 + 2])) {
        enqueue(n);
      }
    }
  }

  // Edge despill pass: eliminate faint pink JPEG compression halos along silhouettes
  for (let y = 1; y < qh - 1; y++) {
    for (let x = 1; x < qw - 1; x++) {
      const idx = y * qw + x;
      if (cleared[idx]) continue;

      const touchesTransparent =
        cleared[idx - 1] ||
        cleared[idx + 1] ||
        cleared[idx - qw] ||
        cleared[idx + qw] ||
        cleared[idx - qw - 1] ||
        cleared[idx - qw + 1] ||
        cleared[idx + qw - 1] ||
        cleared[idx + qw + 1];

      if (!touchesTransparent) continue;

      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];

      if (r > g + 30 && b > g + 26) {
        if (r > 125 && b > 125 && g < 105) {
          data[o + 3] = 0;
        } else {
          data[o] = Math.min(r, g + 14);
          data[o + 2] = Math.min(b, g + 14);
          data[o + 3] = Math.min(data[o + 3], 215);
        }
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);
  return data;
}

function cropPoseFromKeyedCanvas(
  work: HTMLCanvasElement,
  data: Uint8ClampedArray,
  qw: number,
  qh: number,
  rangeMinX: number,
  rangeMaxX: number,
  anchorRatioX: number,
  ghostColor: string
): ProcessedSpritePose {
  let minX = rangeMaxX;
  let minY = qh;
  let maxX = rangeMinX;
  let maxY = 0;

  for (let y = 0; y < qh; y++) {
    const rowBase = y * qw;
    for (let x = rangeMinX; x <= rangeMaxX; x++) {
      const alpha = data[(rowBase + x) * 4 + 3];
      if (alpha > 45) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return {
      canvas: work,
      whiteCanvas: work,
      ghostCanvas: work,
      shadowCanvas: work,
      shadowInkCanvas: work,
      width: qw,
      height: qh,
      anchorRatioX,
    };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const cropped = document.createElement('canvas');
  cropped.width = cropW;
  cropped.height = cropH;
  const cctx = cropped.getContext('2d');
  if (cctx) {
    cctx.drawImage(work, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  }

  return {
    canvas: cropped,
    whiteCanvas: createSilhouetteCanvas(cropped, '#FFFFFF'),
    ghostCanvas: createSilhouetteCanvas(cropped, ghostColor),
    shadowCanvas: createShadowPuppetCanvas(cropped),
    shadowInkCanvas: createSilhouetteCanvas(cropped, '#200E07'),
    width: cropW,
    height: cropH,
    anchorRatioX,
  };
}

function extractQuadrantPose(
  img: HTMLImageElement,
  col: 0 | 1,
  row: 0 | 1,
  anchorRatioX: number,
  ghostColor: string
): ProcessedSpritePose {
  const halfW = Math.floor(img.naturalWidth / 2);
  const halfH = Math.floor(img.naturalHeight / 2);

  // Inset safely away from center dividers (e.g. thin dividing lines) & outer edges
  const outerInset = 4;
  const innerInset = 12;
  const sx = col === 0 ? outerInset : halfW + innerInset;
  const sy = row === 0 ? outerInset : halfH + innerInset;
  const ex = col === 0 ? halfW - innerInset : img.naturalWidth - outerInset;
  const ey = row === 0 ? halfH - innerInset : img.naturalHeight - outerInset;
  const qw = Math.max(16, ex - sx);
  const qh = Math.max(16, ey - sy);

  const work = document.createElement('canvas');
  work.width = qw;
  work.height = qh;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) {
    return {
      canvas: work,
      whiteCanvas: work,
      ghostCanvas: work,
      shadowCanvas: work,
      shadowInkCanvas: work,
      width: qw,
      height: qh,
      anchorRatioX,
    };
  }

  wctx.drawImage(img, sx, sy, qw, qh, 0, 0, qw, qh);
  const data = chromaKeyRegion(wctx, qw, qh);
  return cropPoseFromKeyedCanvas(work, data, qw, qh, 0, qw - 1, anchorRatioX, ghostColor);
}

interface PixelComponent {
  id: number;
  pixelCount: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  sumX: number;
  sumY: number;
  samples: number[]; // interleaved [x0, y0, x1, y1, ...] up to 64 points
}

function minSampleDistSq(a: number[], b: number[]): number {
  let best = Infinity;
  for (let i = 0; i < a.length; i += 2) {
    const ax = a[i];
    const ay = a[i + 1];
    for (let j = 0; j < b.length; j += 2) {
      const dx = ax - b[j];
      const dy = ay - b[j + 1];
      const d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
  }
  return best;
}

/**
 * Extracts 4 full-body poses from one horizontal row of a 4x2 (16:9) dual-fighter sprite sheet.
 * Uses true 2D 8-connected component segmentation so extended limbs that overlap horizontally
 * with a neighboring pose (e.g. Dhalsim's high stretch kick above his Yoga Flame back leg)
 * are NEVER sliced off or detached from their body.
 */
function extractRowFourPoses(
  img: HTMLImageElement,
  rowIndex: 0 | 1,
  ghostColor: string
): FighterSpritePack {
  const fullW = img.naturalWidth;
  const fullH = img.naturalHeight;

  // Locate cleanest horizontal magenta split band between Row 0 and Row 1 (44%..56% height)
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = fullW;
  probeCanvas.height = fullH;
  const pctx = probeCanvas.getContext('2d', { willReadFrequently: true });
  let splitY = Math.floor(fullH / 2);
  if (pctx) {
    pctx.drawImage(img, 0, 0);
    const bandStart = Math.floor(fullH * 0.44);
    const bandEnd = Math.floor(fullH * 0.56);
    const bandH = Math.max(1, bandEnd - bandStart);
    const bandData = pctx.getImageData(0, bandStart, fullW, bandH).data;
    let bestMagentaCount = -1;
    for (let y = 0; y < bandH; y++) {
      let count = 0;
      const rowOff = y * fullW * 4;
      for (let x = 0; x < fullW; x += 2) {
        const o = rowOff + x * 4;
        if (isBorderMagenta(bandData[o], bandData[o + 1], bandData[o + 2])) {
          count++;
        }
      }
      if (count > bestMagentaCount) {
        bestMagentaCount = count;
        splitY = bandStart + y;
      }
    }
  }

  const sy = rowIndex === 0 ? 4 : splitY + 2;
  const ey = rowIndex === 0 ? splitY - 2 : fullH - 4;
  const sw = Math.max(32, fullW - 8);
  const sh = Math.max(32, ey - sy);

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) {
    const empty: ProcessedSpritePose = {
      canvas: work,
      whiteCanvas: work,
      ghostCanvas: work,
      shadowCanvas: work,
      shadowInkCanvas: work,
      width: sw,
      height: sh,
      anchorRatioX: 0.5,
    };
    return { idle: empty, punch: empty, kick: empty, special: empty };
  }

  wctx.drawImage(img, 4, sy, sw, sh, 0, 0, sw, sh);
  const data = chromaKeyRegion(wctx, sw, sh);

  // 2D 8-connected component labeling on opaque pixels
  const total = sw * sh;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const components: PixelComponent[] = [];
  let nextLabel = 1;

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (labels[startIdx] !== 0 || data[startIdx * 4 + 3] <= 45) continue;

    const label = nextLabel++;
    let head = 0;
    let tail = 0;
    labels[startIdx] = label;
    queue[tail++] = startIdx;

    let count = 0;
    let minX = sw;
    let minY = sh;
    let maxX = 0;
    let maxY = 0;
    let sumX = 0;
    let sumY = 0;
    const rawCoords: number[] = [];

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % sw;
      const y = (idx - x) / sw;
      count++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (count % 13 === 1) {
        rawCoords.push(x, y);
      }

      const yMin = y > 0 ? y - 1 : 0;
      const yMax = y < sh - 1 ? y + 1 : sh - 1;
      const xMin = x > 0 ? x - 1 : 0;
      const xMax = x < sw - 1 ? x + 1 : sw - 1;
      for (let ny = yMin; ny <= yMax; ny++) {
        const rowOff = ny * sw;
        for (let nx = xMin; nx <= xMax; nx++) {
          const nIdx = rowOff + nx;
          if (labels[nIdx] === 0 && data[nIdx * 4 + 3] > 45) {
            labels[nIdx] = label;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    if (count < 16) continue; // Ignore tiny stray compression speckles

    // Downsample representative points to at most 64 evenly distributed coords for fast 2D distance checks
    const maxSamples = 64;
    const numPts = rawCoords.length / 2;
    const stride = Math.max(1, Math.floor(numPts / maxSamples));
    const samples: number[] = [];
    for (let i = 0; i < numPts && samples.length < maxSamples * 2; i += stride) {
      samples.push(rawCoords[i * 2], rawCoords[i * 2 + 1]);
    }
    if (samples.length === 0) {
      samples.push(Math.round(sumX / count), Math.round(sumY / count));
    }

    components.push({
      id: label,
      pixelCount: count,
      minX,
      minY,
      maxX,
      maxY,
      sumX,
      sumY,
      samples,
    });
  }

  // Happy path: >= 4 components found -> take 4 largest fighter bodies & attach satellite VFX/limbs by true 2D distance
  if (components.length >= 4) {
    const bySize = [...components].sort((a, b) => b.pixelCount - a.pixelCount);
    const bodies = bySize.slice(0, 4).sort((a, b) => a.sumX / a.pixelCount - b.sumX / b.pixelCount);
    const extras = bySize.slice(4);

    // Map each component ID to pose slot 0..3 (or -1 if discarded)
    const compToPose = new Int8Array(nextLabel).fill(-1);
    const poseBounds = bodies.map((b, poseIdx) => {
      compToPose[b.id] = poseIdx;
      return {
        minX: b.minX,
        minY: b.minY,
        maxX: b.maxX,
        maxY: b.maxY,
      };
    });

    for (const extra of extras) {
      let bestPose = 0;
      let bestDistSq = Infinity;
      for (let p = 0; p < 4; p++) {
        const d2 = minSampleDistSq(extra.samples, bodies[p].samples);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestPose = p;
        }
      }
      compToPose[extra.id] = bestPose;
      const pb = poseBounds[bestPose];
      if (extra.minX < pb.minX) pb.minX = extra.minX;
      if (extra.minY < pb.minY) pb.minY = extra.minY;
      if (extra.maxX > pb.maxX) pb.maxX = extra.maxX;
      if (extra.maxY > pb.maxY) pb.maxY = extra.maxY;
    }

    const defaultAnchors = [0.5, 0.36, 0.35, 0.46];
    const buildIsolatedPose = (poseIdx: number): ProcessedSpritePose => {
      const b = poseBounds[poseIdx];
      const cropW = Math.max(1, b.maxX - b.minX + 1);
      const cropH = Math.max(1, b.maxY - b.minY + 1);
      const outCanvas = document.createElement('canvas');
      outCanvas.width = cropW;
      outCanvas.height = cropH;
      const octx = outCanvas.getContext('2d');
      if (!octx) {
        return {
          canvas: outCanvas,
          whiteCanvas: outCanvas,
          ghostCanvas: outCanvas,
          shadowCanvas: outCanvas,
          shadowInkCanvas: outCanvas,
          width: cropW,
          height: cropH,
          anchorRatioX: defaultAnchors[poseIdx],
        };
      }

      const outImg = octx.createImageData(cropW, cropH);
      const dst = outImg.data;
      const footBandStart = Math.floor(cropH * 0.78);
      let footSumX = 0;
      let footCount = 0;

      for (let cy = 0; cy < cropH; cy++) {
        const srcRow = (b.minY + cy) * sw;
        const dstRow = cy * cropW;
        for (let cx = 0; cx < cropW; cx++) {
          const srcIdx = srcRow + (b.minX + cx);
          const lbl = labels[srcIdx];
          if (lbl > 0 && compToPose[lbl] === poseIdx) {
            const so = srcIdx * 4;
            const dOff = (dstRow + cx) * 4;
            dst[dOff] = data[so];
            dst[dOff + 1] = data[so + 1];
            dst[dOff + 2] = data[so + 2];
            dst[dOff + 3] = data[so + 3];
            if (cy >= footBandStart && data[so + 3] > 80) {
              footSumX += cx;
              footCount++;
            }
          }
        }
      }
      octx.putImageData(outImg, 0, 0);

      // Anchor horizontally at the fighter's planted feet so long-reach punches/kicks/flames stay grounded!
      const rawAnchor =
        footCount > 20 ? footSumX / footCount / cropW : defaultAnchors[poseIdx];
      const anchorRatioX = Math.max(0.2, Math.min(0.62, rawAnchor));

      return {
        canvas: outCanvas,
        whiteCanvas: createSilhouetteCanvas(outCanvas, '#FFFFFF'),
        ghostCanvas: createSilhouetteCanvas(outCanvas, ghostColor),
        shadowCanvas: createShadowPuppetCanvas(outCanvas),
        shadowInkCanvas: createSilhouetteCanvas(outCanvas, '#200E07'),
        width: cropW,
        height: cropH,
        anchorRatioX,
      };
    };

    return {
      idle: buildIsolatedPose(0),
      punch: buildIsolatedPose(1),
      kick: buildIsolatedPose(2),
      special: buildIsolatedPose(3),
    };
  }

  // Fallback to even quarter slices only if fewer than 4 disjoint 2D bodies were present
  const quarter = Math.floor(sw / 4);
  const ranges = [
    { start: 0, end: quarter - 1 },
    { start: quarter, end: quarter * 2 - 1 },
    { start: quarter * 2, end: quarter * 3 - 1 },
    { start: quarter * 3, end: sw - 1 },
  ];

  return {
    idle: cropPoseFromKeyedCanvas(work, data, sw, sh, ranges[0].start, ranges[0].end, 0.5, ghostColor),
    punch: cropPoseFromKeyedCanvas(work, data, sw, sh, ranges[1].start, ranges[1].end, 0.36, ghostColor),
    kick: cropPoseFromKeyedCanvas(work, data, sw, sh, ranges[2].start, ranges[2].end, 0.35, ghostColor),
    special: cropPoseFromKeyedCanvas(work, data, sw, sh, ranges[3].start, ranges[3].end, 0.48, ghostColor),
  };
}

export function ensureFighterSpritesLoaded(fighterId: FighterId): void {
  if (spriteCache[fighterId] || loadingSpriteSet.has(fighterId)) return;
  if (typeof window === 'undefined') return;

  const cfg = FIGHTERS[fighterId];
  loadingSpriteSet.add(fighterId);

  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    try {
      const ghostColor = cfg.palette.energyPrimary;
      if (cfg.spriteLayout === '2x2') {
        spriteCache[fighterId] = {
          idle: extractQuadrantPose(img, 0, 0, 0.5, ghostColor),
          punch: extractQuadrantPose(img, 1, 0, 0.38, ghostColor),
          kick: extractQuadrantPose(img, 0, 1, 0.34, ghostColor),
          special: extractQuadrantPose(img, 1, 1, 0.48, ghostColor),
        };
      } else {
        const rowIndex: 0 | 1 = cfg.spriteLayout === '4x2_top' ? 0 : 1;
        spriteCache[fighterId] = extractRowFourPoses(img, rowIndex, ghostColor);
      }
    } catch {
      // Fallback to procedural silhouette if canvas processing fails
    } finally {
      loadingSpriteSet.delete(fighterId);
    }
  };
  img.onerror = () => {
    loadingSpriteSet.delete(fighterId);
  };
  img.src = cfg.spriteSheetUrl;
}

export function getFighterSpritePack(fighterId: FighterId): FighterSpritePack | null {
  if (!spriteCache[fighterId] && !loadingSpriteSet.has(fighterId)) {
    ensureFighterSpritesLoaded(fighterId);
  }
  return spriteCache[fighterId] ?? null;
}

/**
 * Slices 2x2 portrait grids into standalone clean dataURLs (trimming center seams)
 * so FighterPortrait renders seamlessly in any container aspect ratio.
 */
export function getResolvedPortraitUrl(fighterId: FighterId): string | null {
  const cfg = FIGHTERS[fighterId];
  if (!cfg.portraitGrid) return cfg.portraitUrl;
  return portraitUrlCache[fighterId] ?? null;
}

export function subscribeFighterPortrait(
  fighterId: FighterId,
  cb: (url: string) => void
): () => void {
  const cfg = FIGHTERS[fighterId];
  if (!cfg.portraitGrid) {
    cb(cfg.portraitUrl);
    return () => {};
  }
  const existing = portraitUrlCache[fighterId];
  if (existing) {
    cb(existing);
    return () => {};
  }

  let set = portraitListeners.get(fighterId);
  if (!set) {
    set = new Set();
    portraitListeners.set(fighterId, set);
  }
  set.add(cb);

  ensurePortraitSheetSliced(cfg.portraitUrl);

  return () => {
    portraitListeners.get(fighterId)?.delete(cb);
  };
}

function ensurePortraitSheetSliced(sheetUrl: string): void {
  if (typeof window === 'undefined' || loadingPortraitSheets.has(sheetUrl)) return;
  loadingPortraitSheets.add(sheetUrl);

  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.onload = () => {
    try {
      const halfW = Math.floor(img.naturalWidth / 2);
      const halfH = Math.floor(img.naturalHeight / 2);
      const innerTrim = Math.max(8, Math.round(img.naturalWidth * 0.012));

      for (const fighter of FIGHTER_LIST) {
        if (fighter.portraitUrl !== sheetUrl || !fighter.portraitGrid) continue;
        const { col, row } = fighter.portraitGrid;
        const sx = col === 0 ? 0 : halfW + innerTrim;
        const sy = row === 0 ? 0 : halfH + innerTrim;
        const sw = halfW - innerTrim;
        const sh = halfH - innerTrim;

        const c = document.createElement('canvas');
        c.width = sw;
        c.height = sh;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
          const dataUrl = c.toDataURL('image/jpeg', 0.92);
          portraitUrlCache[fighter.id] = dataUrl;
          portraitListeners.get(fighter.id)?.forEach((fn) => fn(dataUrl));
        }
      }
    } catch {
      // ignore
    } finally {
      loadingPortraitSheets.delete(sheetUrl);
    }
  };
  img.onerror = () => {
    loadingPortraitSheets.delete(sheetUrl);
  };
  img.src = sheetUrl;
}

export function preloadAllFighterSprites(): void {
  const portraitSheets = new Set<string>();
  FIGHTER_LIST.forEach((f) => {
    ensureFighterSpritesLoaded(f.id);
    if (f.portraitGrid) {
      portraitSheets.add(f.portraitUrl);
    }
  });
  portraitSheets.forEach((url) => ensurePortraitSheetSliced(url));
}
