import { expect, test, type Page } from '@playwright/test';

const demos = [
  {
    slug: 'demo-corte-fino',
    book: 'Agendar corte masculino',
    serviceId: 'd0000000-0000-4000-8001-000000000020',
  },
  {
    slug: 'demo-studio-aurora',
    book: 'Agendar corte feminino',
    serviceId: 'd0000000-0000-4000-8002-000000000020',
  },
] as const;

async function assertNoHorizontalOverflow(page: Page) {
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const offenders = await page.evaluate(() => {
    const limit = window.innerWidth + 1;
    const bad: string[] = [];
    for (const node of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1 || rect.right <= limit) continue;
      let clipped = false;
      let parent = node.parentElement;
      while (parent) {
        const parentStyle = getComputedStyle(parent);
        const parentRect = parent.getBoundingClientRect();
        const clips = ['hidden', 'clip', 'auto', 'scroll'].includes(parentStyle.overflowX);
        if (clips && parentRect.right <= limit && parentRect.left >= -1) {
          clipped = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (!clipped) {
        const name = typeof node.className === 'string' ? node.className : '';
        bad.push(`${node.tagName}.${name.split(' ')[0]} right=${Math.round(rect.right)}`);
      }
      if (bad.length >= 6) break;
    }
    return bad;
  });
  expect(offenders, offenders.join('\n')).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.route('**/*.supabase.co/**', route => route.abort());
});

for (const demo of demos) {
  for (const width of [320, 390, 1440]) {
    test(`${demo.slug} em ${width}px: carrosséis, lightbox e agendamento do serviço`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/#/site/${demo.slug}`);
      await expect(page.locator('.establishment h1')).toBeVisible();
      await assertNoHorizontalOverflow(page);

      const shot = page.locator('.es-section-services .es-service-shot').first();
      await expect(shot).toBeVisible();
      expect((await shot.boundingBox())!.height).toBeGreaterThanOrEqual(160);

      const serviceCarousel = page.locator('.es-section-services [aria-roledescription="carrossel"]');
      await expect(serviceCarousel).toBeVisible();
      await expect(page.locator('.es-section-services [aria-roledescription="slide"]').first()).toHaveAttribute('aria-label', /1 de /);

      if (width === 1440) {
        const teamCard = page.locator('#team article').first();
        expect((await teamCard.boundingBox())!.width).toBeLessThanOrEqual(280);
        await expect(page.locator('.es-sticky')).toBeHidden();
      }

      if (width === 390) {
        const teamCard = page.locator('#team article').first();
        expect((await teamCard.boundingBox())!.height).toBeLessThanOrEqual(380);
        const gallery = page.locator('#gallery');
        expect((await gallery.boundingBox())!.height).toBeLessThanOrEqual(844);
        const tallestPhoto = await page.locator('#gallery .es-photo').evaluateAll(nodes =>
          Math.max(...nodes.map(node => node.getBoundingClientRect().height)),
        );
        expect(tallestPhoto).toBeLessThanOrEqual(260);
        await expect(page.locator('.es-sticky')).toBeVisible();
        const sticky = await page.locator('.es-sticky .es-button').boundingBox();
        expect(sticky!.height).toBeGreaterThanOrEqual(44);
        expect(await page.locator('.es-section-reviews').evaluate(el => getComputedStyle(el).paddingBottom)).toBe('69px');
        const more = page.locator('.es-section-services .es-service-more').first();
        expect((await more.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        if (demo.slug === 'demo-corte-fino') {
          await expect(page.getByRole('img', { name: 'Barba', exact: true })).toHaveAttribute('src', /galeria-05\.webp$/);
          await expect(page.locator('#team article').filter({ hasText: 'André Lima' }).locator('img')).toHaveAttribute('src', /servico-barba\.webp$/);
        }
      }

      if (width >= 768) {
        expect(await page.locator('.es-section-reviews').evaluate(el => getComputedStyle(el).paddingBottom)).not.toBe('69px');
      }

      await expect(page.locator('.es-header .es-brand-logo')).toHaveAttribute('src', /\.svg$/);
      await expect(page.locator('.es-review-seal')).toHaveCount(3);
      await expect(page.locator('.es-review-seal').first()).toHaveText('Depoimento fictício');
      await expect(page.locator('#gallery')).toContainText('Fotos ilustrativas');

      const reviews = page.locator('.es-section-reviews [aria-roledescription="carrossel"]');
      await reviews.focus();
      await page.keyboard.press('ArrowRight');
      if (width < 900) {
        await expect(page.locator('.es-section-reviews [aria-roledescription="slide"]').nth(1)).toHaveAttribute('data-active', 'true');
      }

      await page.getByRole('button', { name: demo.book }).click();
      await expect(page.locator('iframe[title="Agendamento do estabelecimento"]')).toHaveAttribute('src', new RegExp(`rebook=${demo.serviceId}`));
      await page.getByRole('button', { name: 'Fechar agendamento' }).click();
      await expect(page.locator('dialog.es-lightbox')).toHaveCount(1);

      const trigger = page.locator('.es-gallery-trigger').first();
      await trigger.click();
      const lightbox = page.locator('dialog.es-lightbox');
      await expect(lightbox).toBeVisible();
      await expect(lightbox).toContainText('1 /');
      await assertNoHorizontalOverflow(page);
      await page.getByRole('button', { name: 'Próxima foto' }).click();
      await expect(lightbox).toContainText('2 /');
      await page.keyboard.press('Escape');
      await expect(lightbox).toBeHidden();
      await expect(trigger).toBeFocused();
      await assertNoHorizontalOverflow(page);
    });
  }
}

for (const slug of ['demo-corte-fino', 'demo-studio-aurora']) {
  test(`${slug} em 1920px não cria rolagem horizontal`, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`/#/site/${slug}`);
    await expect(page.locator('.establishment h1')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test(`${slug} com movimento reduzido mantém rolagem e pontinhos`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/#/site/${slug}`);
    await expect(page.locator('.establishment h1')).toBeVisible();

    const carousel = page.locator('.es-section-reviews .es-carousel');
    await expect(carousel).toHaveAttribute('data-motion', 'native');
    await expect(page.locator('.es-carousel-track')).toHaveCount(0);
    const scroller = page.locator('.es-section-reviews .es-carousel-native');
    await expect(scroller).toHaveCSS('scroll-snap-type', /x/);

    await page.getByRole('tab', { name: 'Avaliação 2 de 3' }).click();
    await expect(page.getByRole('tab', { name: 'Avaliação 2 de 3' })).toHaveAttribute('aria-selected', 'true');
    expect(await scroller.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
    await assertNoHorizontalOverflow(page);
  });
}
