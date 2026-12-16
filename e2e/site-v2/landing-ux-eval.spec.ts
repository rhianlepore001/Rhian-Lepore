import { test, expect } from '@playwright/test';

const contrastRatio = (fg: string, bg: string) => {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const parse = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
  const lum = (color: string) => {
    const [r, g, b] = parse(color);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const l1 = lum(fg);
  const l2 = lum(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

test.describe('Evals UI/UX da Landing AgendiX ("A Bancada Viva")', () => {
  test('Eval 1 & 2: Halo 50ms no Cofre, ritmo escuro/claro e pílula persistente ao rolar', async ({ page }) => {
    for (const niche of ['barber', 'beauty'] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(niche === 'beauty' ? '/#/landing?tipo=beauty' : '/#/landing');
      await expect(page.locator('#landing-title')).toBeVisible();
      await expect(page.locator('.landing-finale')).toBeAttached();
      await page.getByRole('group', { name: 'Seu tipo de negócio' }).getByRole('button', { name: niche === 'beauty' ? 'Salão de beleza' : 'Barbearia', exact: true }).click();
      await expect(page.locator('.landing:not(#landing-shell)')).toHaveAttribute('data-niche', niche);

      const surfaces = await page.evaluate(() => ({
        heroBg: getComputedStyle(document.querySelector('.landing-hero')!).backgroundColor,
        productBg: getComputedStyle(document.querySelector('#produto')!).backgroundColor,
        presencaBg: getComputedStyle(document.querySelector('#presenca')!).backgroundColor,
        demoBg: getComputedStyle(document.querySelector('#demonstracao')!).backgroundColor,
        storyBg: getComputedStyle(document.querySelector('#historia')!).backgroundColor,
        finaleBg: getComputedStyle(document.querySelector('.landing-finale')!).backgroundColor,
        navScrolledAtTop: document.querySelector('.landing-nav')?.getAttribute('data-scrolled'),
      }));

      const expectedDark = niche === 'beauty' ? 'rgb(23, 19, 42)' : 'rgb(18, 16, 14)';
      const expectedWarmSurface = niche === 'beauty' ? 'rgb(246, 244, 251)' : 'rgb(246, 244, 239)';
      expect(surfaces.heroBg).toBe(expectedDark);
      expect(surfaces.productBg).toBe(expectedWarmSurface);
      expect(surfaces.presencaBg).toBe(expectedDark);
      expect(surfaces.demoBg).toBe('rgb(255, 255, 255)');
      expect(surfaces.storyBg).toBe(expectedWarmSurface);
      expect(surfaces.finaleBg).toBe(expectedDark);
      expect(surfaces.navScrolledAtTop).toBe('false');

      await page.evaluate(() => window.scrollTo(0, 720));
      await expect(page.locator('.landing-nav')).toHaveAttribute('data-scrolled', 'true');
      await expect.poll(() => page.locator('.landing-nav-niche').evaluate(el => Number.parseFloat(getComputedStyle(el).opacity))).toBeGreaterThan(0.9);
    }
  });

  test('Eval 3: Matriz WCAG AA/AAA computada entre textos e superfícies', async ({ page }) => {
    for (const niche of ['barber', 'beauty'] as const) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(niche === 'beauty' ? '/#/landing?tipo=beauty' : '/#/landing');
      await expect(page.locator('#landing-title')).toBeVisible();
      await expect(page.locator('.landing-finale')).toBeAttached();
      await page.getByRole('group', { name: 'Seu tipo de negócio' }).getByRole('button', { name: niche === 'beauty' ? 'Salão de beleza' : 'Barbearia', exact: true }).click();
      await expect(page.locator('.landing:not(#landing-shell)')).toHaveAttribute('data-niche', niche);

      const pairs = await page.evaluate(() => {
        const resolveBg = (el: HTMLElement | null) => {
          let cur = el;
          while (cur) {
            const bg = getComputedStyle(cur).backgroundColor;
            if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
            cur = cur.parentElement;
          }
          return 'rgb(255, 255, 255)';
        };
        const sample = (selector: string) => {
          const el = document.querySelector<HTMLElement>(selector)!;
          return { selector, fg: getComputedStyle(el).color, bg: resolveBg(el) };
        };
        return [
          sample('#landing-title'),
          sample('.landing-hero .landing-offer-line'),
          sample('.landing-hero .landing-hero-sub'),
          sample('.landing-hero a.landing-button'),
          sample('#landing-product-title'),
          sample('#hora .agx-chair-net'),
          sample('#landing-presenca-title'),
          sample('#landing-demo-title'),
          sample('.landing-story-quote p'),
          sample('#landing-close-title'),
          sample('.landing-close a.landing-button'),
        ];
      });

      for (const pair of pairs) {
        const ratio = contrastRatio(pair.fg, pair.bg);
        expect(ratio, `Contraste ${niche} ${pair.selector} (${pair.fg} em ${pair.bg})`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test('Eval 4: Higiene de animações 60fps (zero keyframes de layout + respeito a reduced-motion)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/landing');
    await expect(page.locator('#landing-title')).toBeVisible();

    const layoutKeyframeHits = await page.evaluate(() => {
      const hits: string[] = [];
      for (const sheet of document.styleSheets) {
        let rules: CSSRule[] = [];
        try {
          rules = [...sheet.cssRules];
        } catch {
          continue;
        }
        for (const rule of rules) {
          if (rule.type === CSSRule.KEYFRAMES_RULE) {
            const kf = rule as CSSKeyframesRule;
            if (!/^(agx-|lp-pr-)/i.test(kf.name)) continue;
            for (const step of kf.cssRules) {
              const styleText = (step as CSSKeyframeRule).style.cssText;
              if (/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(styleText)) {
                hits.push(`${kf.name}: ${styleText}`);
              }
            }
          }
        }
      }
      return hits;
    });
    expect(layoutKeyframeHits).toEqual([]);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/landing');
    const reducedAnimations = await page.evaluate(() => {
      const selectors = ['.agx-reveal', '.landing-toast', '.landing-pulse-card', '.agx-live-dot', '.agx-chair-seg-fill'];
      return selectors.map(sel => {
        const el = document.querySelector(sel);
        return el ? getComputedStyle(el).animationName : 'missing';
      });
    });
    for (const anim of reducedAnimations) {
      expect(anim === 'none' || anim === 'missing' || anim === '').toBe(true);
    }
  });

  test('Eval 5: Interatividade viva do Bento Grid, Presença e sincronismo de universos', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#/landing');

    // Hora de cadeira interativa (Barber)
    const chair = page.locator('#hora');
    await chair.scrollIntoViewIfNeeded();
    await expect(chair.locator('.agx-chair-price')).toHaveText('R$ 85,00');
    await chair.getByRole('button', { name: 'Selagem capilar' }).click();
    await expect(chair.locator('.agx-chair-price')).toHaveText('R$ 140,00');
    await expect(chair.locator('.agx-chair-net')).toHaveText('R$ 28,67 / hora');

    // Fila digital interativa no card #fila
    const fila = page.locator('#fila');
    await expect(fila.locator('.agx-queue-mini li').first()).toContainText('Caio Martins');
    await fila.getByRole('button', { name: 'Chamar próximo' }).click();
    await expect(fila.locator('.agx-queue-mini li').first()).toContainText('Leonardo Dias');

    // Financeiro <-> Comissões no card #gestao
    const gestao = page.locator('#gestao');
    await gestao.getByRole('button', { name: 'Comissões' }).click();
    await expect(gestao).toContainText('R$ 1.440,00');
    await gestao.getByRole('button', { name: 'Financeiro' }).click();
    await expect(gestao).toContainText('R$ 2.595,00');

    // Troca para Salão de beleza sincroniza Hero, Bento, Presença e História
    const heroSelector = page.locator('.landing-hero').getByRole('group', { name: 'Seu tipo de negócio' });
    await heroSelector.getByRole('button', { name: 'Salão de beleza' }).click();
    await expect(page.locator('#landing-title')).toContainText('do seu salão.');
    await expect(chair).toContainText('Hora de atendimento');
    await chair.getByRole('button', { name: 'Mechas e luzes' }).click();
    await expect(chair.locator('.agx-chair-price')).toHaveText('R$ 340,00');
    await expect(page.locator('#historia .landing-story-frame img')).toHaveAttribute('src', '/landing/agenda-beauty-1280.webp');
  });

  test('Eval 6: Touch targets >= 40px e zero overflow horizontal em 10 larguras (320px a 1920px)', async ({ page }) => {
    const widths = [320, 360, 375, 390, 412, 768, 1024, 1280, 1440, 1920];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/#/landing');
      await expect(page.locator('#landing-title')).toBeVisible();
      await expect(page.locator('.landing-finale')).toBeAttached();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `Overflow horizontal em ${width}px`).toBeLessThanOrEqual(1);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/landing');
    const heroCtaBox = await page.locator('.landing-hero a.landing-button').boundingBox();
    expect(heroCtaBox?.height).toBeGreaterThanOrEqual(44);
    expect(heroCtaBox?.width).toBeGreaterThanOrEqual(200);
  });
});

for (const width of [360, 390, 1440]) {
  test(`o vídeo do Site Presença só toca a pedido e acompanha o segmento em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 360 ? 740 : width === 390 ? 844 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests: string[] = [];
    page.on('request', request => {
      if (/demo-site-.*\.mp4|phone-.*-site\.webp/.test(request.url())) requests.push(request.url());
    });
    await page.goto('/');
    await expect(page.locator('#presenca')).toBeAttached();
    await page.getByRole('button', { name: 'Recusar', exact: true }).click();
    expect(requests).toEqual([]);
    const video = page.locator('#site video');
    for (const niche of ['barber', 'beauty']) {
      if (niche === 'beauty') {
        await page.locator('.landing-hero').getByRole('button', { name: 'Salão de beleza' }).click();
      }
      await page.getByRole('button', { name: /Ver vídeo do Site Presença/ }).click();
      await expect(page.locator('#site')).toBeFocused();
      await expect(video).toHaveAttribute('poster', `/landing/phone-${niche}-site.webp`);
      await expect(video).toHaveAttribute('src', `/landing/demo-site-${niche}.mp4`);
      await expect(video).toHaveJSProperty('paused', true);
      await expect(video).toHaveJSProperty('controls', true);
      await expect(video).toHaveJSProperty('playsInline', true);
      expect(requests.some(url => url.endsWith(`demo-site-${niche}.mp4`))).toBe(false);
      await video.focus();
      await page.keyboard.press('Space');
      await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeGreaterThan(0.1);
      await page.keyboard.press('Space');
      await expect(video).toHaveJSProperty('paused', true);
      await expect(video).toHaveJSProperty('duration', 12);
    }
  });
}

test('o menu móvel fecha quando a navegação por teclado sai do cabeçalho', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await expect(page.locator('#presenca')).toBeAttached();
  const trigger = page.locator('.landing-menu');
  await trigger.click();
  await expect(page.locator('#landing-navigation button').first()).toBeFocused();
  await trigger.focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.landing-hero button').first()).toBeFocused();
  await expect(page.locator('.landing-demo-fullscreen')).toBeHidden();
});
