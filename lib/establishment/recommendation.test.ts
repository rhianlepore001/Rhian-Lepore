import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { contrastRatio, defaultConfig, type SiteData } from './model';
import {
  analyzeBusinessPositioning,
  analyzeSiteImages,
  buildSiteRecommendation,
  extractDominantToneFromSamples,
  oklchToHex,
  rgbToOklch,
  type ImagePaletteSignal,
  type PixelSample,
} from './recommendation';

beforeEach(() => { vi.stubEnv('VITE_SUPABASE_URL', 'https://lcqwrngscsziysyfhpfj.supabase.co'); });
afterEach(() => { vi.unstubAllEnvs(); });

function solidSample(
  rgba: [number, number, number, number],
  width: number,
  height: number,
  source: PixelSample['source'],
  weight = 1,
  focus?: { x: number; y: number },
): PixelSample {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    pixels[i * 4] = rgba[0];
    pixels[i * 4 + 1] = rgba[1];
    pixels[i * 4 + 2] = rgba[2];
    pixels[i * 4 + 3] = rgba[3];
  }
  return { pixels, width, height, weight, source, ...(focus ? { focus } : {}) };
}

function makeSite(overrides: Partial<SiteData> = {}): SiteData {
  return {
    id: 'site-1',
    slug: 'casa-exemplo',
    name: 'Barbearia Exemplo',
    kind: 'barber',
    region: 'BR',
    demo: false,
    address: 'Rua das Flores, 100 — Pinheiros, São Paulo',
    hours: [],
    services: [
      { id: 's1', name: 'Corte', includes: [], duration: 30, price: 45 },
      { id: 's2', name: 'Barba', includes: [], duration: 30, price: 35 },
    ],
    team: [],
    gallery: [],
    reviews: [],
    reviewCount: 0,
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('OKLCH color converters', () => {
  it('converts achromatic extremes accurately', () => {
    const black = rgbToOklch(0, 0, 0);
    expect(black.l).toBeCloseTo(0, 4);
    expect(black.c).toBeCloseTo(0, 4);

    const white = rgbToOklch(255, 255, 255);
    expect(white.l).toBeCloseTo(1, 4);
    expect(white.c).toBeCloseTo(0, 4);
  });

  it('places primary red, green and blue in the expected hue ranges', () => {
    const red = rgbToOklch(200, 30, 35);
    expect(red.h >= 348 || red.h < 34).toBe(true);

    const green = rgbToOklch(45, 130, 85);
    expect(green.h).toBeGreaterThanOrEqual(98);
    expect(green.h).toBeLessThan(185);

    const blue = rgbToOklch(30, 75, 175);
    expect(blue.h).toBeGreaterThanOrEqual(185);
    expect(blue.h).toBeLessThan(275);
  });

  it('clamps out-of-gamut chroma smoothly into valid hex strings', () => {
    const vividGreen = oklchToHex(0.7, 0.5, 145);
    const vividRed = oklchToHex(0.55, 0.45, 22);
    const brightWhite = oklchToHex(1.2, 0.2, 50);
    const pureBlack = oklchToHex(-0.1, 0.2, 50);

    expect(vividGreen).toMatch(/^#[0-9A-F]{6}$/);
    expect(vividRed).toMatch(/^#[0-9A-F]{6}$/);
    expect(brightWhite).toBe('#FFFFFF');
    expect(pureBlack).toBe('#000000');

    const backRed = rgbToOklch(
      parseInt(vividRed.slice(1, 3), 16),
      parseInt(vividRed.slice(3, 5), 16),
      parseInt(vividRed.slice(5, 7), 16),
    );
    expect(backRed.h >= 348 || backRed.h < 40).toBe(true);
  });
});

describe('extractDominantToneFromSamples', () => {
  it('returns null for empty samples or fully transparent pixels', () => {
    expect(extractDominantToneFromSamples([])).toBeNull();
    expect(extractDominantToneFromSamples([solidSample([200, 20, 20, 0], 4, 4, 'logo')])).toBeNull();
  });

  it('ignores transparent pixels and identifies crimson red as dominant tone', () => {
    const pixels = new Uint8ClampedArray(4 * 4);
    pixels.set([0, 0, 255, 0, 185, 28, 28, 255, 185, 28, 28, 255, 0, 255, 0, 100]);
    const signal = extractDominantToneFromSamples([
      { pixels, width: 2, height: 2, weight: 2, source: 'logo' },
    ]);
    expect(signal).not.toBeNull();
    expect(signal!.hasChromaticColor).toBe(true);
    expect(signal!.colorFamilyLabel).toBe('vermelho carmim');
    expect(signal!.primarySource).toBe('logo');
  });

  it('dampens skin/beige tones so brand accent colors remain dominant', () => {
    const skinCover = solidSample([205, 165, 132, 255], 8, 8, 'cover', 1);
    const navyLogo = solidSample([28, 60, 145, 255], 4, 4, 'logo', 1);
    const signal = extractDominantToneFromSamples([skinCover, navyLogo]);
    expect(signal).not.toBeNull();
    expect(signal!.hasChromaticColor).toBe(true);
    expect(signal!.colorFamilyLabel).toBe('azul profundo');
    expect(signal!.primarySource).toBe('logo');
  });

  it('applies focusBoost on cover photos near the chosen focus point', () => {
    const width = 10;
    const height = 10;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        if (x < 5) {
          pixels.set([175, 35, 40, 255], idx);
        } else {
          pixels.set([35, 120, 90, 255], idx);
        }
      }
    }
    const leftFocus = extractDominantToneFromSamples([
      { pixels, width, height, weight: 1, source: 'cover', focus: { x: 15, y: 50 } },
    ]);
    expect(leftFocus!.colorFamilyLabel).toBe('vermelho carmim');
  });

  it('handles circular hue wrapping around 0/360 degrees cleanly', () => {
    const wrapA = solidSample([190, 25, 60, 255], 4, 4, 'logo', 1);
    const wrapB = solidSample([195, 35, 25, 255], 4, 4, 'cover', 1);
    const signal = extractDominantToneFromSamples([wrapA, wrapB]);
    expect(signal).not.toBeNull();
    expect(signal!.hasChromaticColor).toBe(true);
    expect(signal!.colorFamilyLabel).toBe('vermelho carmim');
  });

  it('detects monochrome palettes and computes darkRatio from cover and gallery', () => {
    const darkCover = solidSample([14, 14, 16, 255], 6, 6, 'cover', 2);
    const ivoryLogo = solidSample([251, 247, 240, 255], 4, 4, 'logo', 3);
    const signal = extractDominantToneFromSamples([darkCover, ivoryLogo]);
    expect(signal).toEqual({
      dominantHue: 35,
      meanChroma: 0,
      darkRatio: 1,
      meanLuminance: expect.any(Number),
      hasChromaticColor: false,
      primarySource: 'logo',
      colorFamilyLabel: 'preto e marfim',
    });
    expect(signal!.meanLuminance).toBeLessThan(0.05);
  });
});

describe('analyzeSiteImages', () => {
  it('ignores unsafe URLs and handles abort and network errors without throwing', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const unsafe = await analyzeSiteImages([
      { url: 'https://evil.example.com/logo.png', weight: 2, source: 'logo' },
      { url: 'javascript:alert(1)', weight: 1, source: 'cover' },
    ]);
    expect(unsafe).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    const controller = new AbortController();
    controller.abort();
    const aborted = await analyzeSiteImages(
      [{ url: '/demo/abort-test.svg', weight: 1, source: 'logo' }],
      controller.signal,
    );
    expect(aborted).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRejectedValueOnce(new Error('Network offline'));
    const failed = await analyzeSiteImages([
      { url: '/demo/network-fail-test.svg', weight: 1, source: 'logo' },
    ]);
    expect(failed).toBeNull();
  });

  it('extracts chromatic colors from SVG XML, ignoring black/white when chroma exists, and caches by URL', async () => {
    const svgXml = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
        <rect width="24" height="24" fill="#FFFFFF" />
        <path d="M0 0h10v10H0z" fill="#000000" />
        <circle cx="12" cy="12" r="8" fill="#B91C1C" stroke="#DC2626" />
        <path d="M2 2h4v4H2z" style="stop-color: rgb(185, 28, 28); fill: #991B1B" />
      </svg>
    `;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'image/svg+xml' }),
      blob: async () => new Blob([svgXml], { type: 'image/svg+xml' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const url = 'https://lcqwrngscsziysyfhpfj.supabase.co/storage/v1/object/public/logos/test-cache-red/brand.svg';
    const first = await analyzeSiteImages([{ url, weight: 3, source: 'logo' }]);
    expect(first).not.toBeNull();
    expect(first!.hasChromaticColor).toBe(true);
    expect(first!.colorFamilyLabel).toBe('vermelho carmim');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await analyzeSiteImages([{ url, weight: 3, source: 'logo' }]);
    expect(second).not.toBeNull();
    expect(second!.colorFamilyLabel).toBe('vermelho carmim');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('analyzeBusinessPositioning', () => {
  it('classifies urban barber, classic premium barber, atelier salon and botanical studio', () => {
    const urbanBarber = makeSite({
      name: 'Fade Street Barber',
      services: [
        { id: '1', name: 'Degradê navalhado', includes: [], duration: 30, price: 40 },
        { id: '2', name: 'Corte rápido express', includes: [], duration: 25, price: 35 },
      ],
    });
    expect(analyzeBusinessPositioning(urbanBarber, defaultConfig(urbanBarber))).toMatchObject({
      profile: 'urban_modern',
      tier: 'accessible',
    });

    const classicBarber = makeSite({
      name: 'Barbearia Clássica Dom Henrique',
      services: [
        { id: '1', name: 'Corte tradicional na tesoura', includes: [], duration: 50, price: 95 },
        { id: '2', name: 'Barboterapia com toalha quente e navalha', includes: [], duration: 45, price: 80 },
      ],
    });
    expect(analyzeBusinessPositioning(classicBarber, defaultConfig(classicBarber))).toMatchObject({
      profile: 'editorial_classic',
      tier: 'premium',
    });

    const atelierBeauty = makeSite({
      kind: 'beauty',
      name: 'Maison Lumière Atelier',
      services: [
        { id: '1', name: 'Mechas e iluminação', includes: [], duration: 150, price: 380 },
        { id: '2', name: 'Corte com visagismo', includes: [], duration: 60, price: 150 },
      ],
    });
    expect(analyzeBusinessPositioning(atelierBeauty, defaultConfig(atelierBeauty))).toMatchObject({
      profile: 'atelier_elegant',
      tier: 'premium',
    });

    const botanicalStudio = makeSite({
      kind: 'studio',
      name: 'Sálvia Espaço Botânico',
      services: [
        { id: '1', name: 'Terapia capilar natural com óleos essenciais e argila', includes: [], duration: 60, price: 130 },
      ],
    });
    expect(analyzeBusinessPositioning(botanicalStudio, defaultConfig(botanicalStudio))).toMatchObject({
      profile: 'botanical_soft',
      tier: 'premium',
      hintHue: 148,
      hintLabel: 'verde sálvia',
    });
  });

  it('adjusts price tier threshold for PT region and detects color hints without false positives', () => {
    const ptPremium = makeSite({
      region: 'PT',
      kind: 'beauty',
      name: 'Atelier Lisboa',
      services: [{ id: '1', name: 'Corte', includes: [], duration: 45, price: 28 }],
    });
    expect(analyzeBusinessPositioning(ptPremium, defaultConfig(ptPremium)).tier).toBe('premium');

    const rubyBarber = makeSite({ name: 'Barbearia Rubi', kind: 'barber' });
    expect(analyzeBusinessPositioning(rubyBarber, defaultConfig(rubyBarber))).toMatchObject({
      hintHue: 22,
      hintLabel: 'vermelho carmim',
    });

    const falsePositiveCheck = makeSite({
      name: 'Barbearia do Bairro',
      services: [{ id: '1', name: 'Corte na tesoura', includes: [], duration: 30, price: 45 }],
    });
    const configWithSimilarWords = {
      ...defaultConfig(falsePositiveCheck),
      about: 'Cuidado verdadeiro, tesouro do bairro com equipe cuidadosa e cheirosa.',
    };
    expect(analyzeBusinessPositioning(falsePositiveCheck, configWithSimilarWords).hintHue).toBeUndefined();
  });
});

describe('buildSiteRecommendation', () => {
  function assertWcagContrast(result: ReturnType<typeof buildSiteRecommendation>) {
    for (const variant of [result.primary, result.alternate]) {
      const { background, textColor, buttonColor, buttonTextColor } = variant.patch;
      expect(textColor).toBeTruthy();
      expect(buttonColor).toBeTruthy();
      expect(buttonTextColor).toBeTruthy();
      expect(contrastRatio(background, textColor!)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(background, buttonColor!)).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(buttonColor!, buttonTextColor!)).toBeGreaterThanOrEqual(4.5);
    }
  }

  function assertPlainPortugueseCopy(result: ReturnType<typeof buildSiteRecommendation>) {
    const combined = [
      result.reason,
      result.toneLabel,
      result.primary.label,
      result.primary.styleLabel,
      result.primary.fontLabel,
      result.alternate.label,
      result.alternate.styleLabel,
      result.alternate.fontLabel,
    ].join(' ');
    expect(combined).not.toMatch(/\b(?:oklch|wcag|hex|rgb|luminance|chroma|hue|pixel|preset)\b/i);
  }

  it('builds dark-primary and light-alternate crimson recommendations from a dark red image signal', () => {
    const data = makeSite({ name: 'Barbearia Rubi' });
    const signal: ImagePaletteSignal = {
      dominantHue: 22,
      meanChroma: 0.16,
      darkRatio: 0.78,
      meanLuminance: 0.11,
      hasChromaticColor: true,
      primarySource: 'logo',
      colorFamilyLabel: 'vermelho carmim',
    };

    const rec = buildSiteRecommendation(data, defaultConfig(data), signal);
    expect(rec.basedOnImages).toBe(true);
    expect(rec.primary.patch.style).toBe('dark');
    expect(rec.alternate.patch.style).toBe('light');
    expect(rec.toneLabel).toContain('vermelho carmim');
    expect(rec.reason).toContain('vermelho carmim');
    const hex = rec.primary.patch.buttonColor!;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(g + 60);
    expect(r).toBeGreaterThan(b + 60);
    expect(rec.primary.patch.buttonTextColor).toBe('#FFFFFF');
    assertWcagContrast(rec);
    assertPlainPortugueseCopy(rec);
  });

  it('uses monochrome palette when image has no chromatic color and no text hue hint', () => {
    const data = makeSite({ name: 'Barbearia Urbana' });
    const monoSignal: ImagePaletteSignal = {
      dominantHue: 35,
      meanChroma: 0,
      darkRatio: 0.72,
      meanLuminance: 0.12,
      hasChromaticColor: false,
      primarySource: 'cover',
      colorFamilyLabel: 'preto e marfim',
    };

    const rec = buildSiteRecommendation(data, defaultConfig(data), monoSignal);
    expect(rec.primary.patch.style).toBe('dark');
    expect(rec.primary.patch).toMatchObject({
      background: '#09090B',
      textColor: '#F4F4F5',
      buttonColor: '#A68A64',
      buttonTextColor: '#000000',
    });
    expect(rec.alternate.patch).toMatchObject({
      style: 'light',
      background: '#FBF7F0',
      textColor: '#1C1714',
      buttonColor: '#1C1714',
      buttonTextColor: '#FFFFFF',
    });
    assertWcagContrast(rec);
    assertPlainPortugueseCopy(rec);
  });

  it('maps intermediate darkRatio using positioning and switches salon preset to urban on dark variants', () => {
    const atelierBeauty = makeSite({
      kind: 'beauty',
      name: 'Atelier Aurora',
      services: [{ id: '1', name: 'Mechas e coloração', includes: [], duration: 120, price: 320 }],
    });
    const midSignal: ImagePaletteSignal = {
      dominantHue: 325,
      meanChroma: 0.11,
      darkRatio: 0.48,
      meanLuminance: 0.35,
      hasChromaticColor: true,
      primarySource: 'cover',
      colorFamilyLabel: 'ameixa e rosé',
    };

    const rec = buildSiteRecommendation(atelierBeauty, defaultConfig(atelierBeauty), midSignal);
    expect(rec.primary.patch.style).toBe('light');
    expect(rec.primary.patch.preset).toBe('salon');
    expect(rec.primary.patch.fontPairing).toBe('elegant');
    expect(rec.alternate.patch.style).toBe('dark');
    expect(rec.alternate.patch.preset).toBe('urban');
    expect(rec.alternate.patch.fontPairing).toBe('elegant');
    assertWcagContrast(rec);
  });

  it('works cleanly without images across kinds and guarantees WCAG AA for all hue families', () => {
    const scenarios: Array<{ data: SiteData; expectedStyle: 'dark' | 'light' }> = [
      { data: makeSite({ kind: 'barber', name: 'Navalha Urban' }), expectedStyle: 'dark' },
      {
        data: makeSite({
          kind: 'barber',
          name: 'Barbearia Clássica Ouro',
          services: [{ id: '1', name: 'Corte tradicional e barboterapia', includes: [], duration: 60, price: 110 }],
        }),
        expectedStyle: 'light',
      },
      { data: makeSite({ kind: 'beauty', name: 'Studio Azul Safira' }), expectedStyle: 'light' },
      { data: makeSite({ kind: 'studio', name: 'Botânica Sálvia Spa' }), expectedStyle: 'light' },
    ];

    for (const { data, expectedStyle } of scenarios) {
      const rec = buildSiteRecommendation(data, defaultConfig(data), null);
      expect(rec.basedOnImages).toBe(false);
      expect(rec.primary.patch.style).toBe(expectedStyle);
      assertWcagContrast(rec);
      assertPlainPortugueseCopy(rec);
    }
  });

  it('guarantees WCAG AA contrast across the entire 360-degree hue wheel', () => {
    const data = makeSite({ kind: 'barber', name: 'Corte Fino' });
    const cfg = defaultConfig(data);
    for (let hue = 0; hue < 360; hue += 15) {
      const signal: ImagePaletteSignal = {
        dominantHue: hue,
        meanChroma: 0.14,
        darkRatio: hue % 30 === 0 ? 0.8 : 0.2,
        meanLuminance: hue % 30 === 0 ? 0.1 : 0.8,
        hasChromaticColor: true,
        primarySource: 'logo',
        colorFamilyLabel: 'dourado e âmbar',
      };
      const rec = buildSiteRecommendation(data, cfg, signal);
      assertWcagContrast(rec);
      assertPlainPortugueseCopy(rec);
    }
  });
});

