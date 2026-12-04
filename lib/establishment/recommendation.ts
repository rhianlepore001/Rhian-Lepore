import {
  accessibleButton,
  SITE_FONT_PAIRINGS,
  safeImageUrl,
  siteSurface,
  type SiteConfig,
  type SiteData,
  type SiteFontPairing,
  type SitePreset,
  type SiteStyle,
} from './model.js';

export interface ImageSourceInput {
  url: string;
  weight: number;
  source: 'logo' | 'cover' | 'gallery';
  focus?: { x: number; y: number };
}

export interface PixelSample {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  weight: number;
  source: 'logo' | 'cover' | 'gallery';
  focus?: { x: number; y: number };
}

export interface ImagePaletteSignal {
  dominantHue: number;
  meanChroma: number;
  darkRatio: number;
  meanLuminance: number;
  hasChromaticColor: boolean;
  primarySource: 'logo' | 'cover' | 'gallery';
  colorFamilyLabel: string;
}

export type BusinessStyleProfile =
  | 'editorial_classic'
  | 'atelier_elegant'
  | 'botanical_soft'
  | 'urban_modern';

export interface PositioningSignal {
  profile: BusinessStyleProfile;
  tier: 'premium' | 'accessible';
  hintHue?: number;
  hintLabel?: string;
}

export type SiteThemePatch = Pick<
  SiteConfig,
  | 'preset'
  | 'style'
  | 'background'
  | 'accent'
  | 'fontPairing'
  | 'textColor'
  | 'buttonColor'
  | 'buttonTextColor'
>;

export interface SiteThemeSuggestion {
  label: string;
  styleLabel: string;
  fontLabel: string;
  patch: SiteThemePatch;
}

export interface SiteRecommendationResult {
  primary: SiteThemeSuggestion;
  alternate: SiteThemeSuggestion;
  reason: string;
  toneLabel: string;
  basedOnImages: boolean;
}

interface CachedSample {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
}

const MAX_CACHE_ENTRIES = 50;
const imageSampleCache = new Map<string, CachedSample>();

function srgbToLinear(channel255: number): number {
  const v = Math.min(1, Math.max(0, channel255 / 255));
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(channel: number): number {
  const v = Math.min(1, Math.max(0, channel));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * (v ** (1 / 2.4)) - 0.055;
}

function normalizeHue(hue: number): number {
  const wrapped = ((hue % 360) + 360) % 360;
  return wrapped >= 360 ? 0 : wrapped;
}

export function rgbToOklch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  const L = 0.2104542553 * lRoot + 0.7936177850 * mRoot - 0.0040720468 * sRoot;
  const a = 1.9779984951 * lRoot - 2.4285922050 * mRoot + 0.4505937099 * sRoot;
  const okB = 0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.8086757660 * sRoot;

  const C = Math.hypot(a, okB);
  const h = C < 1e-7 ? 0 : normalizeHue((Math.atan2(okB, a) * 180) / Math.PI);
  return { l: Math.min(1, Math.max(0, L)), c: C, h };
}

function oklchToLinearRgb(L: number, C: number, H: number): [number, number, number] {
  const rad = (H * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);

  const lRoot = L + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = L - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = lRoot * lRoot * lRoot;
  const m = mRoot * mRoot * mRoot;
  const s = sRoot * sRoot * sRoot;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

function inGamut([r, g, b]: [number, number, number]): boolean {
  const eps = 1e-5;
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
}

export function oklchToHex(l: number, c: number, h: number): string {
  const L = Math.min(1, Math.max(0, Number.isFinite(l) ? l : 0));
  const targetC = Math.max(0, Number.isFinite(c) ? c : 0);
  const H = normalizeHue(Number.isFinite(h) ? h : 0);

  let rgb = oklchToLinearRgb(L, targetC, H);
  if (!inGamut(rgb)) {
    let low = 0;
    let high = targetC;
    for (let step = 0; step < 20; step += 1) {
      const mid = (low + high) * 0.5;
      if (inGamut(oklchToLinearRgb(L, mid, H))) {
        low = mid;
      } else {
        high = mid;
      }
    }
    rgb = oklchToLinearRgb(L, low, H);
  }

  return (
    '#' +
    rgb
      .map(channel =>
        Math.min(255, Math.max(0, Math.round(linearToSrgb(channel) * 255)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  );
}

function colorFamilyLabelForHue(hue: number): string {
  const h = normalizeHue(hue);
  if (h >= 348 || h < 34) return 'vermelho carmim';
  if (h >= 34 && h < 56) return 'terracota e cobre';
  if (h >= 56 && h < 98) return 'dourado e âmbar';
  if (h >= 98 && h < 185) return 'verde sálvia';
  if (h >= 185 && h < 275) return 'azul profundo';
  return 'ameixa e rosé';
}

function angularDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function extractDominantToneFromSamples(samples: PixelSample[]): ImagePaletteSignal | null {
  if (!samples.length) return null;

  const validSamples: Array<{ sample: PixelSample; pixelCount: number; validCount: number }> = [];
  let hasEnvironmentSource = false;

  for (const sample of samples) {
    if (!sample || sample.width <= 0 || sample.height <= 0 || sample.weight <= 0) continue;
    const pixelCount = Math.min(sample.width * sample.height, Math.floor(sample.pixels.length / 4));
    if (pixelCount <= 0) continue;

    let validCount = 0;
    for (let i = 0; i < pixelCount; i += 1) {
      if (sample.pixels[i * 4 + 3] >= 128) validCount += 1;
    }
    if (validCount === 0) continue;

    validSamples.push({ sample, pixelCount, validCount });
    if (sample.source === 'cover' || sample.source === 'gallery') {
      hasEnvironmentSource = true;
    }
  }

  if (!validSamples.length) return null;

  let envDarkWeight = 0;
  let envLumWeight = 0;
  let envTotalWeight = 0;

  const bins = new Float64Array(36);
  const sinBins = new Float64Array(360);
  const cosBins = new Float64Array(360);
  const wBins = new Float64Array(360);
  const cBins = new Float64Array(360);
  const sourceBins: Record<PixelSample['source'], Float64Array> = {
    logo: new Float64Array(360),
    cover: new Float64Array(360),
    gallery: new Float64Array(360),
  };
  const allSourceWeight: Record<PixelSample['source'], number> = {
    logo: 0,
    cover: 0,
    gallery: 0,
  };

  let totalSampleWeight = 0;
  let chromaticAreaWeight = 0;
  let totalBinWeight = 0;

  for (const { sample, pixelCount, validCount } of validSamples) {
    const baseWeight = sample.weight / validCount;
    const includeInEnvironment = !hasEnvironmentSource || sample.source === 'cover' || sample.source === 'gallery';
    totalSampleWeight += sample.weight;
    allSourceWeight[sample.source] += sample.weight;

    for (let i = 0; i < pixelCount; i += 1) {
      const offset = i * 4;
      if (sample.pixels[offset + 3] < 128) continue;

      const r = sample.pixels[offset];
      const g = sample.pixels[offset + 1];
      const b = sample.pixels[offset + 2];

      if (includeInEnvironment) {
        const relLum =
          0.2126 * srgbToLinear(r) +
          0.7152 * srgbToLinear(g) +
          0.0722 * srgbToLinear(b);
        if (relLum < 0.18) envDarkWeight += baseWeight;
        envLumWeight += relLum * baseWeight;
        envTotalWeight += baseWeight;
      }

      const { l, c, h } = rgbToOklch(r, g, b);
      if (l < 0.13 || l > 0.93 || c < 0.036) continue;

      const skinDampen = h >= 38 && h <= 76 && c < 0.102 && l >= 0.40 && l <= 0.84 ? 0.2 : 1.0;

      let focusBoost = 1.0;
      if (sample.source === 'cover' && sample.focus) {
        const px = i % sample.width;
        const py = Math.floor(i / sample.width);
        const nx = ((px + 0.5) / sample.width) * 100;
        const ny = ((py + 0.5) / sample.height) * 100;
        const dist = Math.hypot((nx - sample.focus.x) / 100, (ny - sample.focus.y) / 100);
        focusBoost = 1 + 0.4 * Math.max(0, 1 - dist / 0.75);
      }

      const pixelWeight = baseWeight * focusBoost * skinDampen * (0.6 + c * 4.5);
      const bin = Math.floor(h / 10) % 36;
      const deg = Math.floor(h) % 360;
      const rad = (h * Math.PI) / 180;

      bins[bin] += pixelWeight;
      sinBins[deg] += Math.sin(rad) * pixelWeight;
      cosBins[deg] += Math.cos(rad) * pixelWeight;
      wBins[deg] += pixelWeight;
      cBins[deg] += c * pixelWeight;
      sourceBins[sample.source][deg] += pixelWeight;

      chromaticAreaWeight += baseWeight;
      totalBinWeight += pixelWeight;
    }
  }

  const darkRatio = envTotalWeight > 0 ? envDarkWeight / envTotalWeight : 0.5;
  const meanLuminance = envTotalWeight > 0 ? envLumWeight / envTotalWeight : 0.5;

  const pickBestSource = (weights: Record<PixelSample['source'], number>): PixelSample['source'] => {
    const order: Array<PixelSample['source']> = ['logo', 'cover', 'gallery'];
    let best: PixelSample['source'] = 'cover';
    let bestVal = -1;
    for (const key of order) {
      if (weights[key] > bestVal) {
        bestVal = weights[key];
        best = key;
      }
    }
    return best;
  };

  if (totalBinWeight <= 1e-6 || chromaticAreaWeight < totalSampleWeight * 0.01) {
    return {
      dominantHue: 35,
      meanChroma: 0,
      darkRatio,
      meanLuminance,
      hasChromaticColor: false,
      primarySource: pickBestSource(allSourceWeight),
      colorFamilyLabel: 'preto e marfim',
    };
  }

  let peakBin = 0;
  let peakScore = -1;
  for (let i = 0; i < 36; i += 1) {
    const score = bins[(i + 35) % 36] * 0.25 + bins[i] * 0.5 + bins[(i + 1) % 36] * 0.25;
    if (score > peakScore) {
      peakScore = score;
      peakBin = i;
    }
  }

  const peakCenter = peakBin * 10 + 5;
  let sinSum = 0;
  let cosSum = 0;
  let wSum = 0;
  let cSum = 0;
  const sourcePeakWeights: Record<PixelSample['source'], number> = {
    logo: 0,
    cover: 0,
    gallery: 0,
  };

  for (let deg = 0; deg < 360; deg += 1) {
    if (wBins[deg] <= 0) continue;
    if (angularDistance(deg + 0.5, peakCenter) <= 25) {
      sinSum += sinBins[deg];
      cosSum += cosBins[deg];
      wSum += wBins[deg];
      cSum += cBins[deg];
      sourcePeakWeights.logo += sourceBins.logo[deg];
      sourcePeakWeights.cover += sourceBins.cover[deg];
      sourcePeakWeights.gallery += sourceBins.gallery[deg];
    }
  }

  const dominantHue = wSum > 0 ? normalizeHue((Math.atan2(sinSum, cosSum) * 180) / Math.PI) : peakCenter;
  const meanChroma = wSum > 0 ? cSum / wSum : 0;

  return {
    dominantHue,
    meanChroma,
    darkRatio,
    meanLuminance,
    hasChromaticColor: true,
    primarySource: pickBestSource(sourcePeakWeights),
    colorFamilyLabel: colorFamilyLabelForHue(dominantHue),
  };
}

function getCachedSample(url: string): CachedSample | undefined {
  const hit = imageSampleCache.get(url);
  if (!hit) return undefined;
  imageSampleCache.delete(url);
  imageSampleCache.set(url, hit);
  return hit;
}

function setCachedSample(url: string, sample: CachedSample): void {
  if (imageSampleCache.has(url)) {
    imageSampleCache.delete(url);
  } else if (imageSampleCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageSampleCache.keys().next().value;
    if (oldestKey !== undefined) imageSampleCache.delete(oldestKey);
  }
  imageSampleCache.set(url, sample);
}

function parseColorToken(token: string): [number, number, number] | null {
  const raw = token.trim().toLowerCase();
  if (!raw || raw === 'none' || raw === 'transparent' || raw === 'currentcolor' || raw === 'inherit' || raw.startsWith('url(')) {
    return null;
  }

  const hex6 = raw.match(/^#([0-9a-f]{6})$/i);
  if (hex6) {
    const hex = hex6[1];
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  const hex3 = raw.match(/^#([0-9a-f]{3})$/i);
  if (hex3) {
    const hex = hex3[1];
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }

  const rgbMatch = raw.match(/^rgba?\(\s*([^)]+)\s*\)$/i);
  if (rgbMatch) {
    const body = rgbMatch[1].replace(/\//g, ' ');
    const parts = body.split(/[\s,]+/).filter(Boolean);
    if (parts.length >= 3) {
      const r = Number(parts[0]);
      const g = Number(parts[1]);
      const b = Number(parts[2]);
      const a = parts[3] !== undefined ? Number(parts[3]) : 1;
      if (
        Number.isFinite(r) &&
        Number.isFinite(g) &&
        Number.isFinite(b) &&
        Number.isFinite(a) &&
        a >= 0.5
      ) {
        return [
          Math.min(255, Math.max(0, Math.round(r))),
          Math.min(255, Math.max(0, Math.round(g))),
          Math.min(255, Math.max(0, Math.round(b))),
        ];
      }
    }
  }

  return null;
}

function extractSampleFromSvgText(svgText: string): CachedSample | null {
  const rawColors: Array<[number, number, number]> = [];
  const attrRe = /\b(?:fill|stroke|stop-color)\s*=\s*["']([^"']+)["']/gi;
  const styleRe = /(?:^|[;{,\s])(?:fill|stroke|stop-color)\s*:\s*([^;"'}\r\n]+)/gi;

  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(svgText)) !== null) {
    const parsed = parseColorToken(match[1]);
    if (parsed) rawColors.push(parsed);
  }
  while ((match = styleRe.exec(svgText)) !== null) {
    const parsed = parseColorToken(match[1]);
    if (parsed) rawColors.push(parsed);
  }

  if (!rawColors.length) return null;

  const chromatic = rawColors.filter(([r, g, b]) => {
    const { l, c } = rgbToOklch(r, g, b);
    return l >= 0.10 && l <= 0.94 && c >= 0.03;
  });

  const chosen = chromatic.length ? chromatic : rawColors;
  const pixels = new Uint8ClampedArray(chosen.length * 4);
  for (let i = 0; i < chosen.length; i += 1) {
    const [r, g, b] = chosen[i];
    pixels[i * 4] = r;
    pixels[i * 4 + 1] = g;
    pixels[i * 4 + 2] = b;
    pixels[i * 4 + 3] = 255;
  }
  return { pixels, width: chosen.length, height: 1 };
}

function readPixelsFromCanvas(source: CanvasImageSource, width: number, height: number): CachedSample | null {
  const maxDim = 64;
  const scale = Math.min(1, maxDim / Math.max(1, width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(targetW, targetH);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(source, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      return { pixels: new Uint8ClampedArray(imageData.data), width: targetW, height: targetH };
    }
  }

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(source, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      return { pixels: new Uint8ClampedArray(imageData.data), width: targetW, height: targetH };
    }
  }

  return null;
}

async function decodeRasterBlob(blob: Blob): Promise<CachedSample | null> {
  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      try {
        return readPixelsFromCanvas(bitmap, bitmap.width || 64, bitmap.height || 64);
      } finally {
        bitmap.close?.();
      }
    }

    if (
      typeof Image !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function' &&
      typeof URL.revokeObjectURL === 'function'
    ) {
      const objectUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const element = new Image();
          element.onload = () => resolve(element);
          element.onerror = () => reject(new Error('Image decode failed'));
          element.src = objectUrl;
        });
        return readPixelsFromCanvas(
          img,
          img.naturalWidth || img.width || 64,
          img.naturalHeight || img.height || 64,
        );
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  if (typeof blob.arrayBuffer === 'function') {
    const buffer = await blob.arrayBuffer();
    return new TextDecoder().decode(buffer);
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
      reader.readAsText(blob);
    });
  }
  return new Response(blob).text();
}

async function loadImageSample(url: string, signal?: AbortSignal): Promise<CachedSample | null> {
  const cached = getCachedSample(url);
  if (cached) return cached;
  if (signal?.aborted || typeof fetch !== 'function') return null;

  try {
    const response = await fetch(url, { mode: 'cors', signal });
    if (!response || !response.ok || signal?.aborted) return null;

    const urlClean = url.split('?')[0].toLowerCase();
    const contentType = response.headers?.get?.('content-type')?.toLowerCase() ?? '';
    const isSvgHint = urlClean.endsWith('.svg') || contentType.includes('svg');

    if (isSvgHint && typeof response.text === 'function') {
      const svgText = await response.text();
      if (signal?.aborted) return null;
      const svgSample = extractSampleFromSvgText(svgText);
      if (svgSample) {
        setCachedSample(url, svgSample);
        return svgSample;
      }
      return null;
    }

    if (typeof response.blob === 'function') {
      const blob = await response.blob();
      if (signal?.aborted) return null;
      const isSvg = isSvgHint || (blob.type || '').toLowerCase().includes('svg');
      if (isSvg) {
        const svgText = await readBlobAsText(blob);
        const svgSample = extractSampleFromSvgText(svgText);
        if (svgSample) {
          setCachedSample(url, svgSample);
          return svgSample;
        }
      }
      const rasterSample = await decodeRasterBlob(blob);
      if (rasterSample) {
        setCachedSample(url, rasterSample);
        return rasterSample;
      }
      return null;
    }
  } catch {
    return null;
  }

  return null;
}

export async function analyzeSiteImages(
  sources: ImageSourceInput[],
  signal?: AbortSignal,
): Promise<ImagePaletteSignal | null> {
  if (!sources.length || signal?.aborted) return null;

  const validEntries = sources
    .map(item => {
      const safeUrl = safeImageUrl(item.url);
      return safeUrl ? { ...item, url: safeUrl } : null;
    })
    .filter((item): item is ImageSourceInput => Boolean(item));

  if (!validEntries.length) return null;

  const loaded = await Promise.all(
    validEntries.map(async entry => {
      const sample = await loadImageSample(entry.url, signal);
      if (!sample) return null;
      const pixelSample: PixelSample = {
        pixels: sample.pixels,
        width: sample.width,
        height: sample.height,
        weight: entry.weight,
        source: entry.source,
        ...(entry.focus ? { focus: entry.focus } : {}),
      };
      return pixelSample;
    }),
  );

  if (signal?.aborted) return null;

  const samples = loaded.filter((item): item is PixelSample => item !== null);
  return extractDominantToneFromSamples(samples);
}

function normalizeForMatch(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const HUE_HINTS: Array<{ regex: RegExp; hue: number; label: string }> = [
  { regex: /\b(?:vermelh[a-z]*|rubi|carmim|vinho|borgonha|bordo|cereja)\b/, hue: 22, label: 'vermelho carmim' },
  { regex: /\b(?:terracota|cobre|ferrugem)\b/, hue: 45, label: 'terracota e cobre' },
  { regex: /\b(?:ouro|gold(?:en)?|dourad[a-z]*|ambar)\b/, hue: 72, label: 'dourado e âmbar' },
  { regex: /\b(?:verdes?|botanic[a-z]*|salvia|esmeralda|oliva)\b/, hue: 148, label: 'verde sálvia' },
  { regex: /\b(?:azu(?:l|is)|marinh[ao]s?|navy|safira|indigo)\b/, hue: 245, label: 'azul profundo' },
  { regex: /\b(?:rosas?|rose|ameixa|lavanda|lilas|orquideas?|magenta)\b/, hue: 325, label: 'ameixa e rosé' },
];

function countMatches(text: string, terms: RegExp[]): number {
  let score = 0;
  for (const term of terms) {
    if (term.test(text)) score += 1;
  }
  return score;
}

export function analyzeBusinessPositioning(data: SiteData, config: SiteConfig): PositioningSignal {
  const scale = data.region === 'PT' ? 0.22 : 1;
  const prices = data.services.map(s => s.price).filter(p => Number.isFinite(p) && p >= 0);
  const durations = data.services.map(s => s.duration).filter(d => Number.isFinite(d) && d > 0);
  const medianPrice = median(prices);
  const medianDuration = median(durations);

  const primaryText = normalizeForMatch([data.name, config.headline].join(' '));
  const secondaryText = normalizeForMatch(
    [
      config.about,
      ...config.differences,
      ...data.services.flatMap(s => [
        s.name,
        s.category ?? '',
        s.description ?? '',
        config.serviceDetails?.[s.id]?.description ?? '',
      ]),
      ...data.team.map(t => t.bio ?? ''),
      ...Object.values(config.teamDetails ?? {}).map(t => t.bio ?? ''),
    ].join(' '),
  );
  const fullText = `${primaryText} ${secondaryText}`.trim();

  let hintHue: number | undefined;
  let hintLabel: string | undefined;
  for (const hint of HUE_HINTS) {
    if (hint.regex.test(primaryText)) {
      hintHue = hint.hue;
      hintLabel = hint.label;
      break;
    }
  }
  if (hintHue === undefined) {
    for (const hint of HUE_HINTS) {
      if (hint.regex.test(secondaryText)) {
        hintHue = hint.hue;
        hintLabel = hint.label;
        break;
      }
    }
  }

  const premiumTerms = [
    /\batelier\b/, /\bmaison\b/, /\bconceito\b/, /\bconcept\b/, /\bvisagism[a-z]*\b/,
    /\bterapia\b/, /\bbotanic[a-z]*\b/, /\britual\b/, /\bexclusiv[a-z]*\b/, /\bassina[a-z]*\b/,
    /\bsignature\b/, /\bpremium\b/, /\bluxo\b/, /\bclassic[ao]\b/, /\btradicional\b/,
    /\bbarboterapia\b/, /\balfaiataria\b/, /\bmechas\b/, /\bbalayage\b/, /\bheritage\b/,
    /\bsobrancelh[a-z]*\b/, /\bspa\b/, /\bclube?\b/,
  ];
  const accessibleTerms = [
    /\bexpress\b/, /\brapido\b/, /\bbairro\b/, /\bpopular\b/, /\beconomico\b/,
    /\bpromocao\b/, /\bdia a dia\b/, /\bsimples\b/, /\bsem fila\b/,
  ];

  const premiumHits = countMatches(fullText, premiumTerms);
  const accessibleHits = countMatches(fullText, accessibleTerms);

  let tier: PositioningSignal['tier'];
  if (accessibleHits > premiumHits && medianPrice < 65 * scale) {
    tier = 'accessible';
  } else if (data.kind === 'barber') {
    tier = medianPrice >= 65 * scale || medianDuration >= 45 || premiumHits > accessibleHits ? 'premium' : 'accessible';
  } else {
    tier = medianPrice >= 95 * scale || medianDuration >= 55 || premiumHits > accessibleHits ? 'premium' : 'accessible';
  }

  const editorialTerms = [
    /\bclassic[ao]s?\b/, /\btradicional\b/, /\bnavalha\b/, /\btoalha quente\b/,
    /\bbarboterapia\b/, /\bold school\b/, /\bvintage\b/, /\bheritage\b/,
    /\bcavalheir[ao]s?\b/, /\bgentleman\b/, /\bsob medida\b/, /\balfaiataria\b/,
    /\bexecutivo\b/, /\bretro\b/, /\btesoura\b/,
  ];
  const atelierTerms = [
    /\batelier\b/, /\bmaison\b/, /\bmechas\b/, /\bbalayage\b/, /\biluminacao\b/,
    /\bvisagism[a-z]*\b/, /\bmake\b/, /\bmaquiagem\b/, /\bnoivas?\b/, /\bestetica\b/,
    /\bcilios\b/, /\bsobrancelh[a-z]*\b/, /\bluxo\b/, /\belegante\b/, /\bsofisticad[ao]\b/,
    /\bloiro\b/, /\bboutique\b/, /\bcoloracao\b/,
  ];
  const botanicalTerms = [
    /\bbotanic[a-z]*\b/, /\borganic[ao]\b/, /\bnatural\b/, /\bterapia capilar\b/,
    /\bspa\b/, /\bargila\b/, /\boleos?\b/, /\bessencia[a-z]*\b/, /\bvegano\b/,
    /\bsalvia\b/, /\blavanda\b/, /\bbem[- ]estar\b/, /\britual\b/, /\bholistic[ao]\b/,
    /\bsuave\b/, /\bcachos?\b/, /\bcachead[ao]s?\b/,
  ];
  const urbanTerms = [
    /\bdegrade\b/, /\bfade\b/, /\bfreestyle\b/, /\bnavalhado\b/, /\burban[ao]\b/,
    /\bstreet\b/, /\bmodern[ao]\b/, /\bexpress\b/, /\brapido\b/, /\btattoo\b/,
    /\btatuagem\b/, /\bpigmentacao\b/, /\bamericano\b/, /\bbairro\b/, /\brock\b/,
  ];

  const scores: Record<BusinessStyleProfile, number> = {
    editorial_classic: countMatches(fullText, editorialTerms) + (primaryText.match(/\bclassic[ao]|tradicional|heritage\b/) ? 2 : 0),
    atelier_elegant: countMatches(fullText, atelierTerms) + (primaryText.match(/\batelier|maison|boutique\b/) ? 2 : 0),
    botanical_soft: countMatches(fullText, botanicalTerms) + (primaryText.match(/\bbotanic|spa|natural\b/) ? 2 : 0),
    urban_modern: countMatches(fullText, urbanTerms) + (primaryText.match(/\burban|fade|express\b/) ? 2 : 0),
  };

  let profile: BusinessStyleProfile;
  const maxScore = Math.max(...Object.values(scores));

  if (maxScore === 0) {
    if (data.kind === 'beauty') {
      profile = 'atelier_elegant';
    } else if (data.kind === 'studio') {
      profile = tier === 'premium' ? 'atelier_elegant' : 'botanical_soft';
    } else {
      profile = 'urban_modern';
    }
  } else {
    const order: BusinessStyleProfile[] =
      data.kind === 'barber'
        ? ['urban_modern', 'editorial_classic', 'atelier_elegant', 'botanical_soft']
        : ['atelier_elegant', 'botanical_soft', 'editorial_classic', 'urban_modern'];
    profile = order[0];
    let best = -1;
    for (const candidate of order) {
      if (scores[candidate] > best) {
        best = scores[candidate];
        profile = candidate;
      }
    }
  }

  return {
    profile,
    tier,
    ...(hintHue !== undefined ? { hintHue, hintLabel } : {}),
  };
}

function resolveFontLabel(fontPairing: SiteFontPairing): string {
  return SITE_FONT_PAIRINGS.find(item => item.id === fontPairing)?.label ?? 'Moderna';
}

function profileDefaults(profile: BusinessStyleProfile, kind: SiteData['kind']): {
  preset: SitePreset;
  fontPairing: SiteFontPairing;
  fallbackHue: number;
  fallbackFamilyLabel: string;
} {
  switch (profile) {
    case 'editorial_classic':
      return {
        preset: 'editorial',
        fontPairing: kind === 'barber' ? 'classic' : 'editorial',
        fallbackHue: 38,
        fallbackFamilyLabel: 'terracota e cobre',
      };
    case 'atelier_elegant':
      return {
        preset: 'salon',
        fontPairing: 'elegant',
        fallbackHue: 325,
        fallbackFamilyLabel: 'ameixa e rosé',
      };
    case 'botanical_soft':
      return {
        preset: 'salon',
        fontPairing: 'soft',
        fallbackHue: 148,
        fallbackFamilyLabel: 'verde sálvia',
      };
    case 'urban_modern':
      return {
        preset: 'urban',
        fontPairing: 'modern',
        fallbackHue: 40,
        fallbackFamilyLabel: 'terracota e cobre',
      };
  }
}

export function buildSiteRecommendation(
  data: SiteData,
  config: SiteConfig,
  imageSignal?: ImagePaletteSignal | null,
): SiteRecommendationResult {
  const positioning = analyzeBusinessPositioning(data, config);
  const defaults = profileDefaults(positioning.profile, data.kind);

  let primaryStyle: SiteStyle;
  if (imageSignal) {
    if (imageSignal.darkRatio > 0.58) {
      primaryStyle = 'dark';
    } else if (imageSignal.darkRatio < 0.35) {
      primaryStyle = 'light';
    } else if (data.kind === 'barber') {
      primaryStyle = 'dark';
    } else if (
      data.kind === 'beauty' ||
      positioning.profile === 'editorial_classic' ||
      positioning.profile === 'botanical_soft' ||
      positioning.profile === 'atelier_elegant'
    ) {
      primaryStyle = 'light';
    } else {
      primaryStyle = 'dark';
    }
  } else if (data.kind === 'barber') {
    if (positioning.profile === 'urban_modern') {
      primaryStyle = 'dark';
    } else if (positioning.profile === 'editorial_classic' && positioning.tier === 'premium') {
      primaryStyle = 'light';
    } else {
      primaryStyle = 'dark';
    }
  } else if (data.kind === 'beauty') {
    primaryStyle = 'light';
  } else {
    primaryStyle = positioning.profile === 'urban_modern' ? 'dark' : 'light';
  }

  const alternateStyle: SiteStyle = primaryStyle === 'dark' ? 'light' : 'dark';

  const explicitMonochrome = Boolean(
    imageSignal && !imageSignal.hasChromaticColor && positioning.hintHue === undefined,
  );

  const hue = imageSignal?.hasChromaticColor
    ? imageSignal.dominantHue
    : positioning.hintHue ?? defaults.fallbackHue;

  const familyLabel = explicitMonochrome
    ? 'preto e marfim'
    : imageSignal?.hasChromaticColor
      ? imageSignal.colorFamilyLabel
      : positioning.hintLabel ?? defaults.fallbackFamilyLabel;

  const buildSuggestion = (style: SiteStyle, isPrimary: boolean): SiteThemeSuggestion => {
    const fontPairing = defaults.fontPairing;
    const preset: SitePreset = style === 'dark' ? 'urban' : defaults.preset;
    const styleLabel = style === 'dark' ? 'Fundo escuro' : 'Fundo claro';
    const fontLabel = resolveFontLabel(fontPairing);
    const label = isPrimary
      ? 'Sugestão principal'
      : `Alternativa em ${style === 'dark' ? 'fundo escuro' : 'fundo claro'}`;

    if (explicitMonochrome) {
      const background = style === 'dark' ? '#09090B' : '#FBF7F0';
      const textColor = style === 'dark' ? '#F4F4F5' : '#1C1714';
      const buttonColor = style === 'dark' ? '#A68A64' : '#1C1714';
      const buttonTextColor = style === 'dark' ? '#000000' : '#FFFFFF';

      return {
        label,
        styleLabel,
        fontLabel,
        patch: {
          preset,
          style,
          background,
          accent: buttonColor,
          fontPairing,
          textColor,
          buttonColor,
          buttonTextColor,
        },
      };
    }

    const bg = style === 'light' ? oklchToHex(0.978, 0.008, hue) : oklchToHex(0.155, 0.018, hue);
    const rawInk = style === 'light' ? oklchToHex(0.21, 0.025, hue) : oklchToHex(0.955, 0.008, hue);
    const safeSurf = siteSurface(bg, style, rawInk);
    const rawBtn = style === 'light' ? oklchToHex(0.43, 0.145, hue) : oklchToHex(0.54, 0.185, hue);
    const safeBtn = accessibleButton(rawBtn, style, safeSurf.background, '#FFFFFF');

    return {
      label,
      styleLabel,
      fontLabel,
      patch: {
        preset,
        style,
        background: safeSurf.background,
        accent: safeBtn.background,
        fontPairing,
        textColor: safeSurf.ink,
        buttonColor: safeBtn.background,
        buttonTextColor: safeBtn.foreground,
      },
    };
  };

  const basedOnImages = Boolean(imageSignal);
  let reason: string;
  if (imageSignal) {
    if (imageSignal.hasChromaticColor) {
      reason = `Baseado nos tons de ${familyLabel} das suas imagens e no estilo do seu espaço.`;
    } else if (positioning.hintLabel) {
      reason = `Baseado nas suas imagens e nos tons de ${positioning.hintLabel} descritos no seu espaço.`;
    } else {
      reason = 'Baseado no visual neutro das suas imagens e no perfil dos seus serviços.';
    }
  } else if (positioning.hintLabel) {
    reason = `Baseado nos tons de ${positioning.hintLabel} e no perfil dos serviços da sua casa.`;
  } else {
    reason = 'Baseado no perfil dos serviços e textos de apresentação da sua casa.';
  }

  return {
    primary: buildSuggestion(primaryStyle, true),
    alternate: buildSuggestion(alternateStyle, false),
    reason,
    toneLabel: `Visual em tom ${familyLabel}`,
    basedOnImages,
  };
}
