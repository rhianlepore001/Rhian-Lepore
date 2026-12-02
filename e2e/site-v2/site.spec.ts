import { test, expect, type Page } from '@playwright/test';
import { loadEnv } from 'vite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const artifactsDir = process.env.SITE_V2_ARTIFACTS_DIR || '/tmp/site-v2-artifacts';

async function prepareLandingCapture(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.fonts.ready);
  for (const image of await page.locator('.landing img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveJSProperty('complete', true);
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function isolate(page: Page, requireNoExternal = true) {
  const forbidden: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const configured = process.env.VITE_SUPABASE_URL || loadEnv('development', process.cwd(), 'VITE_').VITE_SUPABASE_URL;
  const configuredHost = configured ? new URL(configured).host : '';
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (/supabase\.(co|in|com|net|invalid)$/.test(url.hostname) || (configuredHost && url.host === configuredHost) || /facebook\.com|facebook\.net|whatsapp\.com|wa\.me/.test(url.hostname)) {
      forbidden.push(`${url.hostname}${url.pathname}`);
      return route.abort();
    }
    return route.continue();
  });
  await page.routeWebSocket(/supabase\.(co|in|com|net|invalid)/, socket => {
    const url = new URL(socket.url());
    forbidden.push(`websocket:${url.host}${url.pathname}`);
    socket.close();
  });
  return () => { if (requireNoExternal) expect(forbidden, 'A demo não pode chamar integrações externas').toEqual([]); expect(errors, 'Erros de runtime').toEqual([]); };
}

for (const width of [1280, 1440]) {
  test(`o hero usa a mesma coluna da seção seguinte em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/landing');
    await expect(page.locator('#landing-demo-title')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    const box = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const h1 = rect('h1');
      const h2 = rect('#landing-demo-title');
      const hero = rect('.landing-hero-layout');
      const phone = rect('.landing-hero .landing-phone');
      const controls = rect('.landing-demo-controls');
      const preview = rect('.landing-demo-preview');
      const frame = rect('.landing-demo-frame');
      const intro = rect('.landing-demo-intro');
      const conversion = rect('.landing-demo-conversion');
      const heroSection = rect('.landing-hero');
      const phoneBg = getComputedStyle(document.querySelector('.landing-hero')!).backgroundColor;
      const behind = document.elementFromPoint(phone.left + phone.width / 2, Math.min(phone.bottom - 8, heroSection.bottom - 8));
      return {
        h1: h1.left, h2: h2.left, heroLeft: hero.left, heroRight: hero.right,
        phoneRight: phone.right, phoneWidth: phone.width, phoneHeight: phone.height,
        controlsTop: controls.top, previewTop: preview.top,
        frameHeight: frame.height, frameWidth: frame.width, frameTop: frame.top,
        textHeight: conversion.bottom - intro.top,
        emptyBelowText: Math.max(0, frame.bottom - conversion.bottom),
        width: window.innerWidth, height: window.innerHeight,
        phoneBg, behindPhone: behind?.closest('.landing-hero-atmosphere, .landing-phone, .landing-hero')?.className ?? '',
      };
    });
    expect(Math.abs(box.h1 - box.h2)).toBeLessThanOrEqual(2);
    expect(box.h1).toBeGreaterThan(8);
    expect(box.heroLeft).toBeGreaterThan(8);
    expect(box.heroRight).toBeLessThan(box.width - 8);
    expect(box.phoneRight).toBeLessThan(box.width - 8);
    expect(box.behindPhone).not.toContain('landing-hero-atmosphere');
    if (width === 1440) expect(box.phoneHeight).toBeGreaterThanOrEqual(648);
    expect(box.frameHeight, `demo ${width}`).toBeGreaterThanOrEqual(760);
    expect(box.frameHeight, `demo ${width}`).toBeLessThanOrEqual(820);
    expect(box.frameWidth, `demo ${width}`).toBeGreaterThanOrEqual(370);
    expect(Math.abs(box.frameTop - box.previewTop), `demo ${width}`).toBeLessThanOrEqual(2);
    expect(box.emptyBelowText, `vazio ${width}`).toBeLessThanOrEqual(box.textHeight + 1);
  });
}

test('a demonstração desktop volta ao telemóvel real e o 390 mantém a proporção', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agendix:marketing-consent:v1', JSON.stringify({ version: 1, choice: 'accepted', savedAt: Date.now() })));
  const measure = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#/landing');
    await expect(page.locator('#landing-demo-title')).toBeVisible();
    await expect(page.locator('.cookie-banner-compact button', { hasText: 'Aceitar' })).toHaveCount(0);
    return page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const frame = box('.landing-demo-frame');
      const intro = box('.landing-demo-intro');
      const conversion = box('.landing-demo-conversion');
      const ratio = getComputedStyle(document.querySelector('.landing-demo-frame')!).aspectRatio;
      return {
        width: frame.width,
        height: frame.height,
        ratio,
        textHeight: conversion.bottom - intro.top,
        emptyBelowText: Math.max(0, frame.bottom - conversion.bottom),
        topDelta: Math.abs(frame.top - intro.top),
      };
    });
  };
  for (const [width, height] of [[1440, 900], [1920, 1080]] as const) {
    const box = await measure(width, height);
    expect(box.height, `${width}`).toBeGreaterThanOrEqual(760);
    expect(box.height, `${width}`).toBeLessThanOrEqual(820);
    expect(box.width, `${width}`).toBeGreaterThanOrEqual(370);
    expect(box.ratio.replace(/\s/g, '')).toBe('390/794');
    expect(box.topDelta, `${width}`).toBeLessThanOrEqual(8);
    expect(box.emptyBelowText, `${width}`).toBeLessThanOrEqual(box.textHeight + 1);
  }
  const phone = await measure(390, 844);
  expect(phone.height / phone.width).toBeGreaterThan(1.9);
  expect(phone.height / phone.width).toBeLessThan(2.15);
  expect(phone.ratio.replace(/\s/g, '')).toBe('390/794');
});

test('convidado na raiz e em /#/ monta a landing sem o app', async ({ page }) => {
  for (const url of ['/', '/#/']) {
    const scripts: string[] = [];
    const fonts: string[] = [];
    const onRequest = (request: { url: () => string; resourceType: () => string }) => {
      const address = request.url();
      if (request.resourceType() === 'script') scripts.push(address);
      if (/fonts\.(googleapis|gstatic)\.com/.test(address)) fonts.push(address);
    };
    page.on('request', onRequest);
    await page.goto(url);
    await expect(page).toHaveURL(/#\/landing$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    expect(scripts.some(address => /mountApp|\/App[\.\-]/.test(address)), url).toBe(false);
    expect(scripts.some(address => /lucide-react\.js|icons\/index\.js/.test(address)), url).toBe(false);
    expect(fonts, url).toEqual([]);
    await expect(page.locator('#agendix-app-fonts')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveAttribute('data-app', '');
    page.off('request', onRequest);
  }
});

test('sessão salva na raiz continua abrindo o app', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.addInitScript(() => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).replace(/=/g, '');
    const payload = btoa(JSON.stringify({ sub: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', exp: 4102444800 })).replace(/=/g, '');
    localStorage.setItem('sb-offline-auth-token', JSON.stringify({
      access_token: `${header}.${payload}.signature`,
      refresh_token: 'refresh-token',
      expires_at: 4102444800,
      expires_in: 3600,
      token_type: 'bearer',
      user: { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'dono@example.com', app_metadata: {}, user_metadata: {}, created_at: '2020-01-01T00:00:00.000Z' },
    }));
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.documentElement.hasAttribute('data-app'))).toBe(true);
  expect(scripts.some(address => /mountApp|\/App[\.\-]/.test(address))).toBe(true);
  await expect(page).not.toHaveURL(/#\/landing/);
  await expect(page.locator('#landing-shell')).toBeHidden();
});

for (const width of [1440, 390]) {
  test(`entrada pública abre a landing e permite acessar o login ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page).toHaveURL(/#\/landing$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    await page.getByRole('link', { name: 'Entrar', exact: true }).click();
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByTestId('category-barber')).toBeVisible();
    await expect(page.getByTestId('category-beauty')).toBeVisible();
    await page.getByTestId('category-barber').click();
    await expect(page.getByLabel('E-mail', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    await expect(page.getByRole('link', { name: 'AgendiX, início' })).toHaveAttribute('href', '/#/landing');
  });
  test(`demo isolada ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    const verify = await isolate(page);
    await page.goto('/#/demo/barber/agenda');
    await expect(page.getByText('Simulação', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'barber');
    await expect(page.getByRole('heading', { name: /Agenda/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Pedro Souza —/ }).first()).toBeVisible();
    const selectedDay = page.getByTestId('agenda-day-selected');
    await expect(selectedDay).toHaveCSS('background-color', 'rgb(107, 80, 16)');
    if (width === 390) {
      await expect(page.getByTestId('agenda-grid-root')).toBeVisible();
      for (const control of [page.getByRole('button', { name: 'Histórico', exact: true }), page.getByTestId('agenda-public-link'), page.getByRole('button', { name: 'Todos os agendamentos', exact: true }), page.locator('#btn-new-appointment')]) {
        const box = await control.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
        expect(box?.width).toBeGreaterThanOrEqual(44);
      }
      // Garante que o botão de alternância de tema e o link Salão não se sobrepõem no mobile
      const toggleBox = await page.getByRole('button', { name: /Alternar para tema/i }).boundingBox();
      const salonBox = await page.locator('.demo-niches').getByRole('link', { name: 'Salão', exact: true }).boundingBox();
      expect(toggleBox).toBeTruthy();
      expect(salonBox).toBeTruthy();
      if (toggleBox && salonBox) {
        const overlaps = !(toggleBox.x + toggleBox.width <= salonBox.x || salonBox.x + salonBox.width <= toggleBox.x || toggleBox.y + toggleBox.height <= salonBox.y || salonBox.y + salonBox.height <= toggleBox.y);
        expect(overlaps, 'Botão Claro/Escuro não pode cobrir o link Salão').toBe(false);
      }
    }
    // Aceite de solicitação online sem erro
    await page.getByTestId('agenda-online-requests-toggle').click();
    const acceptButton = page.getByRole('button', { name: 'Aceitar' }).first();
    await expect(acceptButton).toBeVisible();
    await acceptButton.click();
    await expect(page.getByText(/Erro ao aceitar/i)).toHaveCount(0);
    await page.keyboard.press('Escape');

    // Alterna para tema escuro e preserva ao trocar de nicho
    await page.getByRole('button', { name: 'Alternar para tema escuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');

    await page.getByRole('button', { name: /Novo Agendamento/i }).first().click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.getByTestId('agenda-choice-new-appointment').click();
    await expect(page.getByRole('dialog').first()).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/#/demo/barber/financeiro');
    await expect(page.getByRole('heading', { name: /Financeiro/i }).first()).toBeVisible();
    await expect(page.getByText('Lucro', { exact: true })).toBeVisible();
    if (width === 1440) {
      await page.getByRole('button', { name: 'Performance da equipe', exact: true }).click();
      await expect(page).toHaveURL(/#\/demo\/barber\/financeiro\/performance/);
    } else await page.goto('/#/demo/barber/financeiro/performance');
    await expect(page.getByText('Resultados por hora', { exact: true })).toBeVisible();
    await expect(page.getByText('Não foi possível carregar os resultados.', { exact: true })).toHaveCount(0);
    await page.locator('.demo-niches').getByRole('link', { name: 'Salão', exact: true }).click();
    await expect(page.getByText('Studio Aurora', { exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'beauty');
    await expect(page).toHaveURL(/#\/demo\/beauty\/financeiro\/performance/);
    await expect(page.getByText('Resultados por hora', { exact: true })).toBeVisible();
    await page.goto('/#/demo/beauty/agenda');
    await expect(page.getByRole('button', { name: /Beatriz Souza —/ }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Crie sua conta grátis' })).toHaveAttribute('href', '/#/register?type=beauty');
    verify();
  });
  test(`landing e capturas ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    await expect(page.getByRole('link', { name: 'Entrar', exact: true })).toHaveAttribute('href', '/#/login');
    await expect(page.getByRole('link', { name: 'Crie sua conta grátis', exact: true }).first()).toHaveAttribute('href', '/#/register');
    if (width === 390) {
      await page.getByRole('button', { name: 'Abrir menu' }).click();
      await expect(page.getByRole('link', { name: 'Criar conta para salão' })).toHaveAttribute('href', '/#/register?type=beauty');
      await page.getByRole('button', { name: 'Fechar menu' }).click();
    } else {
      const business = page.getByRole('group', { name: 'Seu tipo de negócio' });
      await business.getByRole('button', { name: 'Salão de beleza', exact: true }).click();
      await expect(page.locator('.landing-hero .landing-button')).toHaveAttribute('href', '/#/register?type=beauty');
      await business.getByRole('button', { name: 'Barbearia', exact: true }).click();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await prepareLandingCapture(page);
    mkdirSync(path.join(artifactsDir, 'landing-shots'), { recursive: true });
    await page.screenshot({ path: path.join(artifactsDir, `landing-shots/landing-${width}.png`), fullPage: true });
    const resultsLink = page.locator('#produto').getByRole('link', { name: /^Resultados por hora/ });
    const resultsTitle = page.getByRole('heading', { name: 'Resultados por hora', level: 1 });
    await resultsLink.click();
    await expect(page).toHaveURL('/#/demo/barber/resultados-por-hora');
    await expect(resultsTitle).toBeInViewport();
    await page.locator('.demo-niches').getByRole('link', { name: 'Salão', exact: true }).click();
    await expect(page).toHaveURL('/#/demo/beauty/resultados-por-hora');
    await expect(resultsTitle).toBeInViewport();
    await page.getByRole('link', { name: 'Voltar ao site do AgendiX' }).click();
    await resultsLink.click();
    await expect(resultsTitle).toBeInViewport();
  });
}

for (const width of [320, 390, 768, 1440]) {
  test(`landing acessível por teclado e sem overflow em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const runtimeErrors: string[] = [];
    page.on('pageerror', error => runtimeErrors.push(error.message));
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.locator('.landing-hero .landing-button').first()).toBeInViewport();
    await expect(page.locator('.landing-hero .landing-phone')).toBeInViewport();
    await expect(page.locator('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-barber-booking.webp');
    const siteVideo = page.locator('#produto video').first();
    await expect(siteVideo).toHaveAttribute('poster', /\/landing\/phone-barber-site\.webp$/);
    await expect(siteVideo).not.toHaveAttribute('autoplay');
    expect(await siteVideo.evaluate(node => node.getAttribute('src'))).toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('meta[name="viewport"]').getAttribute('content')).not.toContain('user-scalable=no');

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#landing-main')).toBeFocused();
    expect(new URL(page.url()).hash).not.toBe('#landing-main');

    const menu = page.getByRole('button', { name: 'Abrir menu' });
    if (await menu.isVisible()) {
      const box = await menu.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(48);
      expect(box?.height).toBeGreaterThanOrEqual(48);
      expect(box && box.x + box.width).toBeLessThanOrEqual(width);
      await menu.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: 'Fechar menu' })).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
      await expect(menu).toBeFocused();
    }

    const question = page.locator('.landing-faq summary').first();
    await question.scrollIntoViewIfNeeded();
    await question.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.landing-faq details').first()).toHaveAttribute('open', '');
    const focusStyle = await question.evaluate(element => getComputedStyle(element).outlineStyle);
    expect(focusStyle).not.toBe('none');
    await page.keyboard.press('Enter');
    await expect(page.locator('.landing-faq details').first()).not.toHaveAttribute('open');
    if (width <= 959) {
      const business = page.getByRole('group', { name: 'Seu tipo de negócio' });
      const views = page.getByRole('group', { name: 'Tela da demonstração' });
      await business.getByRole('button', { name: 'Salão de beleza', exact: true }).click();
      await views.getByRole('button', { name: 'Financeiro', exact: true }).click();
      const explore = page.getByRole('link', { name: 'Explorar a simulação', exact: true });
      await expect(explore).toBeVisible();
      await expect(explore).toHaveAttribute('href', '/#/demo/beauty/financeiro');
      await expect(page.locator('.landing-demo-embed-action')).toBeHidden();
      await expect(page.locator('.landing-demo-frame iframe')).toHaveCount(0);
      await explore.click();
      await expect(page).toHaveURL(/#\/demo\/beauty\/financeiro$/);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'beauty');
      await expect(page.getByText('Lucro', { exact: true })).toBeVisible();
      await page.getByRole('link', { name: 'Voltar ao site do AgendiX' }).click();
      await expect(page.locator('#demonstracao')).toBeFocused();
      await expect(business.getByRole('button', { name: 'Salão de beleza', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(views.getByRole('button', { name: 'Financeiro', exact: true })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.landing-hero .landing-button')).toHaveAttribute('href', '/#/register?type=beauty');
    }
    expect(runtimeErrors).toEqual([]);
  });
}

for (const width of [360, 412]) {
  test(`landing sem rolagem horizontal em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.locator('#gestao').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: 'Ver tela de Financeiro' }).click();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.getByRole('button', { name: 'Ver tela de Comissões' }).click();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.locator('#clientes').scrollIntoViewIfNeeded();
    expect(await overflow()).toBeLessThanOrEqual(1);
    await page.getByRole('group', { name: 'Seu tipo de negócio' }).getByRole('button', { name: 'Salão de beleza', exact: true }).click();
    expect(await overflow()).toBeLessThanOrEqual(1);
  });
}

test('explora a demonstração embutida mantendo segmento e tarefa sem integrações externas', async ({ page }) => {
  const verify = await isolate(page);
  await page.goto('/#/landing');
  const business = page.getByRole('group', { name: 'Seu tipo de negócio' });
  const views = page.getByRole('group', { name: 'Tela da demonstração' });
  await business.getByRole('button', { name: 'Salão de beleza', exact: true }).click();
  await views.getByRole('button', { name: 'Financeiro', exact: true }).click();
  await expect(page.locator('.landing-demo-frame iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Explorar a simulação', exact: true }).click();
  const iframe = page.locator('.landing-demo-frame iframe');
  await expect(iframe).toHaveAttribute('src', '/demo-preview#/demo/beauty/financeiro');
  const frame = page.frameLocator('.landing-demo-frame iframe');
  await expect(frame.getByRole('heading', { name: 'Financeiro', exact: true })).toBeVisible();
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'beauty');
  await expect(frame.locator('html')).toHaveAttribute('data-mode', 'light');
  await expect(frame.locator('.demo-content, main').first()).toBeVisible();
  expect(await iframe.evaluate(element => element.clientWidth)).toBeLessThanOrEqual(390);
  await expect(frame.getByText('Lucro', { exact: true })).toBeVisible();
  await views.getByRole('button', { name: 'Agendamento online', exact: true }).click();
  await expect(iframe).toHaveAttribute('src', '/demo-preview#/demo/beauty/book/simulacao');
  await expect(frame.getByText('Escolha seus serviços', { exact: true })).toBeVisible();
  await expect(frame.getByRole('heading', { name: 'Studio Aurora', exact: true })).toBeVisible();
  const nailsFilter = frame.getByRole('button', { name: /^Unhas$/i });
  await nailsFilter.click();
  await expect(nailsFilter).toHaveAttribute('aria-pressed', 'true');
  await expect(nailsFilter).toHaveCSS('color', 'rgb(255, 255, 255)');
  const manicure = frame.getByRole('button', { name: /Manicure/i });
  await expect(manicure).toBeVisible();
  await expect(frame.getByText('Corte feminino', { exact: true })).toHaveCount(0);
  await manicure.press('Space');
  await expect(manicure).toHaveAttribute('aria-pressed', 'true');
  await frame.getByRole('button', { name: /Continuar/ }).first().press('Enter');
  await expect(frame.getByRole('heading', { name: 'Escolha o profissional' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir em tela cheia', exact: true })).toHaveAttribute('href', '/#/demo/beauty/book/simulacao');
  await business.getByRole('button', { name: 'Barbearia', exact: true }).click();
  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'barber');
  await expect(frame.locator('html')).toHaveAttribute('data-mode', 'light');
  await frame.getByText('Corte masculino', { exact: true }).click();
  await frame.getByRole('button', { name: /Continuar/ }).first().click();
  await expect(frame.getByRole('heading', { name: 'Escolha o profissional' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar a simulação' }).click();
  await expect(iframe).toHaveCount(0);
  await expect(page.locator('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-barber-booking.webp');
  verify();
});

test('a rota incorporada abre apenas a simulação', async ({ page }) => {
  const verify = await isolate(page);
  await page.goto('/demo-preview#/login');
  await expect(page).toHaveURL(/\/demo-preview#\/demo\/barber\/agenda$/);
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible();
  await expect(page.locator('.demo-header')).toHaveCount(0);
  await expect(page.getByTestId('category-barber')).toHaveCount(0);
  verify();
});

test('preserva o callback de recuperação inválida antes de montar o router', async ({ page }) => {
  const verify = await isolate(page, false);
  await page.goto('/?fluxo=nova-senha#error=access_denied&error_code=otp_expired&type=recovery');
  await expect(page).toHaveURL(/#\/update-password/);
  await expect(page.getByText('Este link expirou', { exact: true })).toBeVisible();
  verify();
});

test('usa o tema claro padrão no agendamento da demo sem alterar o modo salvo', async ({ page }) => {
  const verify = await isolate(page);
  await page.addInitScript(() => localStorage.setItem('agendix_color_mode', 'dark'));
  await page.goto('/#/demo/barber/book/simulacao');
  await expect(page.getByText('Escolha seus serviços', { exact: true })).toBeVisible();
  await expect(page.locator('#booking-root h1')).toHaveCSS('color', 'rgb(26, 22, 16)');
  await expect(page.getByText('Corte masculino', { exact: true })).toBeVisible();
  await expect(page.locator('#booking-root img[src*="/landing/agenda-"]')).toHaveCount(0);
  await page.getByText('Corte masculino', { exact: true }).first().click();
  await expect(page.getByRole('button', { name: /Continuar/ }).first()).toBeEnabled();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'barber');
  await expect(page.getByRole('button', { name: 'Ativar modo claro' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('agendix_color_mode'))).toBe('dark');
  verify();
  await page.getByRole('link', { name: /AgendiX/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('agendix_color_mode'))).toBe('dark');
});


test('a landing bare cabe na tela, mostra o celular com cookies e não rola para o lado', async ({ page }) => {
  const widths = [320, 360, 390, 768, 1024, 1280, 1440, 1920];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `rolagem lateral em ${width}px`).toBeLessThanOrEqual(1);
  }

  const folds = [
    { width: 320, height: 568, min: 0.3 },
    { width: 320, height: 640, min: 0.3 },
    { width: 360, height: 740, min: 0.4 },
    { width: 390, height: 844, min: 0.4 },
  ];
  for (const fold of folds) {
    await page.setViewportSize({ width: fold.width, height: fold.height });
    await page.goto('/#/landing');
    await expect(page.getByRole('region', { name: 'Cookies e privacidade' })).toBeVisible();
    const ratio = await page.evaluate(() => {
      const phone = document.querySelector('.landing-hero .landing-phone')!.getBoundingClientRect();
      const banner = document.querySelector('[aria-label="Preferências de cookies"]')!.getBoundingClientRect();
      const visibleTop = Math.max(phone.top, 0);
      const visibleBottom = Math.min(phone.bottom, banner.top, window.innerHeight);
      return (visibleBottom - visibleTop) / phone.height;
    });
    expect(ratio, `celular visível em ${fold.width}x${fold.height}`).toBeGreaterThanOrEqual(fold.min);
    await expect(page.locator('.landing-hero .landing-button').first()).toBeInViewport();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/landing');
  const mobileText = await page.evaluate(() => {
    const img = document.querySelector('.landing-hero .landing-phone img') as HTMLImageElement;
    const capture = Number(img.dataset.captureWidth || 330);
    const shown = img.getBoundingClientRect().width;
    return { shown, capture, renderedScale: shown / capture };
  });
  expect(mobileText.shown).toBeGreaterThanOrEqual(292);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/landing');
  const desktopPhone = await page.evaluate(() => {
    const phone = document.querySelector('.landing-hero .landing-phone')!.getBoundingClientRect();
    const visibleTop = Math.max(phone.top, 0);
    const visibleBottom = Math.min(phone.bottom, window.innerHeight);
    return { visible: visibleBottom - visibleTop, height: phone.height };
  });
  expect(desktopPhone.visible).toBeGreaterThanOrEqual(648);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#/landing');
  const motion = await page.evaluate(() => {
    const node = document.querySelector('.agx-reveal, .agx-ios-push-in, .landing-phone');
    if (!node) return 'missing';
    return getComputedStyle(node).animationName;
  });
  expect(motion === 'none' || motion === 'missing' || motion === '').toBe(true);
});

test('o convite da landing tem contraste, fundo claro e capítulos inteiros', async ({ page }) => {
  const fontRequests: string[] = [];
  page.on('request', request => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) fontRequests.push(request.url());
  });

  const contrastOf = (foreground: string, background: string) => {
    const channel = (value: number) => {
      const ratio = value / 255;
      return ratio <= 0.04045 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
    };
    const parts = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
    const luminance = (color: string) => {
      const [red, green, blue] = parts(color);
      return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
    };
    const lighter = Math.max(luminance(foreground), luminance(background));
    const darker = Math.min(luminance(foreground), luminance(background));
    return (lighter + 0.05) / (darker + 0.05);
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/landing', { waitUntil: 'domcontentloaded' });
  const firstFrame = await page.evaluate(() => {
    const image = document.getElementById('landing-lcp') as HTMLImageElement | null;
    const shell = document.getElementById('landing-shell');
    return {
      surface: document.documentElement.dataset.surface ?? '',
      html: getComputedStyle(document.documentElement).backgroundColor,
      body: getComputedStyle(document.body).backgroundColor,
      title: shell?.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      image: image?.getAttribute('src') ?? '',
      imageHeight: image ? Math.round(image.getBoundingClientRect().height) : 0,
    };
  });
  expect(firstFrame.surface).toBe('marketing');
  expect(firstFrame.html).toBe('rgb(255, 255, 255)');
  expect(firstFrame.body).toBe('rgb(255, 255, 255)');
  expect(firstFrame.title).toContain('Faça a sua barbearia crescer.');
    expect(firstFrame.image).toContain('phone-barber-dashboard-lcp.webp');
  expect(firstFrame.imageHeight).toBeGreaterThan(40);

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Faça a sua barbearia crescer.');
  expect(fontRequests, 'a landing não pede Google Fonts').toEqual([]);
  const lcpAfter = await page.locator('#landing-lcp').evaluate(node => {
    const style = getComputedStyle(node);
    return { display: style.display, height: Math.round(node.getBoundingClientRect().height) };
  });
  expect(lcpAfter.display).not.toBe('none');
  expect(lcpAfter.height).toBeGreaterThan(40);

  const readButtons = () => page.locator('a.landing-button').evaluateAll(nodes => nodes.map(node => {
    const view = node as HTMLElement;
    let background = getComputedStyle(view).backgroundColor;
    let current: HTMLElement | null = view;
    while (current && (background === 'rgba(0, 0, 0, 0)' || background === 'transparent')) {
      current = current.parentElement;
      background = current ? getComputedStyle(current).backgroundColor : background;
    }
    return { text: (view.textContent ?? '').replace(/\s+/g, ' ').trim(), color: getComputedStyle(view).color, background };
  }));

  for (const viewport of [{ width: 390, height: 844, minHeading: 24 }, { width: 1440, height: 900, minHeading: 28 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/#/landing');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const buttons = await readButtons();
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    for (const button of buttons) {
      expect(contrastOf(button.color, button.background), `${button.text} em ${viewport.width}`).toBeGreaterThanOrEqual(7);
    }
    const heading = await page.locator('#landing-close-title').evaluate(node => parseFloat(getComputedStyle(node).fontSize));
    expect(heading, `H2 do fecho em ${viewport.width}`).toBeGreaterThanOrEqual(viewport.minHeading);
    await page.locator('.landing-hero a.landing-button').evaluate(node => {
      (node as HTMLElement).focus({ focusVisible: true } as FocusOptions);
    });
    const focus = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement as HTMLElement);
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth), color: style.color, background: style.backgroundColor };
    });
    expect(focus.style).not.toBe('none');
    expect(focus.width).toBeGreaterThanOrEqual(2);
    expect(contrastOf(focus.color, focus.background), `foco em ${viewport.width}`).toBeGreaterThanOrEqual(7);
  }

  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#/landing');
    const chapters = page.locator('.lp-pr-chapters');
    await chapters.scrollIntoViewIfNeeded();
    const labels = await chapters.locator('.lp-pr-chapter-btn').evaluateAll(nodes => nodes.map(node => {
      const label = node.querySelector('.lp-pr-chapter-label') as HTMLElement;
      const button = node.getBoundingClientRect();
      const box = label.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(label).lineHeight) || 18;
      return {
        text: label.textContent?.trim() ?? '',
        lines: box.height / line,
        cut: label.scrollWidth > label.clientWidth + 1 || (node as HTMLElement).scrollWidth > (node as HTMLElement).clientWidth + 1,
        offscreen: button.left < -1 || button.right > window.innerWidth + 1,
      };
    }));
    expect(labels.map(item => item.text)).toEqual(['Capa e oferta', 'Serviços', 'Antes e depois', 'Google e WhatsApp']);
    for (const label of labels) {
      expect(label.lines, `${label.text} em ${width}`).toBeLessThanOrEqual(2.05);
      expect(label.cut, `${label.text} cortado em ${width}`).toBe(false);
      expect(label.offscreen, `${label.text} fora da tela em ${width}`).toBe(false);
    }
  }
});

test('a demo abre o histórico da fila e a ficha do cliente dentro da simulação', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const verify = await isolate(page);

  await page.goto('/#/demo/beauty/fila');
  await page.getByRole('button', { name: 'Histórico', exact: true }).click();
  await expect(page).toHaveURL(/#\/demo\/beauty\/fila\/historico$/);
  await expect(page.getByRole('heading', { name: 'Histórico da fila' })).toBeVisible();

  await page.goto('/#/demo/barber/clientes');
  const profile = page.getByRole('heading', { name: 'Pedro Souza', exact: true });
  await profile.click();
  await expect(page).toHaveURL(/#\/demo\/barber\/clientes\/[^/]+$/);
  await expect(page.getByRole('heading', { name: 'Pedro Souza', exact: true })).toBeVisible();

  await page.locator('.demo-niches').getByRole('link', { name: 'Salão' }).click();
  await expect(page).toHaveURL(/#\/demo\/beauty\/clientes$/);
  await expect(page.getByRole('heading', { name: 'Beatriz Souza', exact: true })).toBeVisible();
  verify();
});

test('a dobra estática não baixa o app e não desloca o hero', async ({ page }) => {
  test.setTimeout(90_000);
  const scripts: string[] = [];
  const fonts: string[] = [];
  page.on('request', request => {
    const url = request.url();
    if (request.resourceType() === 'script') scripts.push(url);
    if (/fonts\.(googleapis|gstatic)\.com/.test(url)) fonts.push(url);
  });
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/index.tsx*', async route => {
    await gate;
    await route.continue();
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/landing', { waitUntil: 'commit' });
  await page.waitForSelector('#landing-title');
  await page.evaluate(() => document.fonts.ready);
  const before = await page.evaluate(() => {
    const box = (selector: string) => {
      const node = document.querySelector(selector);
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
    };
    const status = document.querySelector('[role="status"]');
    const statusBox = status ? (status as HTMLElement).getBoundingClientRect() : null;
    return {
      title: document.querySelector('#landing-shell h1')?.textContent?.replace(/\s+/g, ' ').trim(),
      lede: document.body.innerText.includes('Agenda online no seu site. O cliente marca pelo link.'),
      cta: document.querySelector('#landing-shell .landing-hero a.landing-button')?.textContent?.includes('Crie sua conta grátis'),
      image: (document.getElementById('landing-lcp') as HTMLImageElement | null)?.getAttribute('src'),
      html: getComputedStyle(document.documentElement).backgroundColor,
      loading: statusBox ? statusBox.width > 20 && statusBox.height > 20 : false,
      h1: box('#landing-title'),
      ctaBox: box('#landing-shell .landing-hero a.landing-button'),
      phone: box('#landing-shell .landing-phone'),
    };
  });
  expect(before.title).toContain('Faça a sua barbearia crescer.');
  expect(before.lede).toBe(true);
  expect(before.cta).toBe(true);
  expect(before.image).toContain('phone-barber-dashboard-lcp.webp');
  expect(before.html).toBe('rgb(255, 255, 255)');
  expect(before.loading).toBe(false);
  expect(before.h1 && before.ctaBox && before.phone).toBeTruthy();
  release();
  await expect(page.getByRole('heading', { name: 'Seu site, com o agendamento incluído.' })).toBeVisible();
  const after = await page.evaluate(() => {
    const box = (selector: string) => {
      const node = document.querySelector(selector)!;
      const rect = node.getBoundingClientRect();
      return { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
    };
    return { h1: box('#landing-title'), ctaBox: box('#landing-shell .landing-hero a.landing-button'), phone: box('#landing-shell .landing-phone') };
  });
  for (const key of ['h1', 'ctaBox', 'phone'] as const) {
    expect(Math.abs(after[key].x - before[key].x), key).toBeLessThanOrEqual(1);
    expect(Math.abs(after[key].y - before[key].y), key).toBeLessThanOrEqual(1);
    expect(Math.abs(after[key].w - before[key].w), key).toBeLessThanOrEqual(2);
    expect(Math.abs(after[key].h - before[key].h), key).toBeLessThanOrEqual(1);
  }
  expect(scripts.some(url => /\/App\.tsx|\/pages\/(?:Login|Dashboard|Agenda)\.tsx|mountApp/.test(url))).toBe(false);
  expect(scripts.some(url => /mountLanding|\/pages\/Landing\.tsx/.test(url))).toBe(true);
  expect(fonts).toEqual([]);
});

test('a landing fecha hierarquia, duas linhas, tema, seta e honestidade', async ({ page }) => {
  const lineCount = async (width: number, height: number, niche: 'barber' | 'beauty') => {
    await page.setViewportSize({ width, height });
    await page.goto(niche === 'beauty' ? '/#/landing?tipo=beauty' : '/#/landing');
    await expect(page.locator('#landing-title')).toBeVisible();
    return page.locator('#landing-title').evaluate(node => {
      const spans = [...node.querySelectorAll('span')];
      return {
        lines: spans.reduce((sum, span) => sum + span.getClientRects().length, 0),
        overflow: spans.some(span => span.scrollWidth - span.clientWidth > 1),
      };
    });
  };
  for (const niche of ['barber', 'beauty'] as const) {
    for (const [width, height] of [[320, 640], [360, 740], [390, 844], [768, 1024], [1440, 900], [1920, 1080]] as const) {
      const measured = await lineCount(width, height, niche);
      expect(measured.lines, `${niche} ${width}`).toBeLessThanOrEqual(2);
      expect(measured.overflow, `${niche} ${width}`).toBe(false);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/landing');
  const type = await page.evaluate(() => ({
    offer: getComputedStyle(document.querySelector('#landing-product-title')!).fontSize,
    presenca: getComputedStyle(document.querySelector('#landing-presenca-title')!).fontSize,
    deck: document.querySelector('.lp-pr-deck')?.textContent,
  }));
  expect(type.presenca).toBe(type.offer);
  expect(type.deck).toBe('Capa, serviços, antes e depois, Google.');

  await page.setViewportSize({ width: 1440, height: 900 });
  const desktopType = await page.evaluate(() => getComputedStyle(document.querySelector('#landing-presenca-title')!).fontSize);
  expect(Number.parseFloat(desktopType)).toBeGreaterThanOrEqual(38);
  expect(Number.parseFloat(desktopType)).toBeLessThanOrEqual(42);

  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#/landing');
    const arrow = await page.locator('a', { hasText: 'Suporte no' }).evaluate(node => {
      const keep = node.querySelector('.landing-keep')!;
      return { rects: keep.getClientRects().length, text: keep.textContent ?? '' };
    });
    expect(arrow.rects, `seta em ${width}`).toBe(1);
    expect(arrow.text).toContain('WhatsApp');
  }

  const proof = await page.evaluate(() => {
    const root = document.querySelector('#landing-shell')!.cloneNode(true) as HTMLElement;
    root.querySelectorAll('.lp-site-canvas, img, video, iframe, .landing-phone').forEach(node => node.remove());
    return root.textContent ?? '';
  });
  expect(proof).not.toMatch(/4,9|214|avaliações/);
  expect(proof).toContain('Dados fictícios');
  expect(proof).toContain('Imagens de ambiente geradas. Telas reais do AgendiX, com dados fictícios.');

  const particles = await page.evaluate(() => {
    const found: string[] = [];
    for (const sheet of document.styleSheets) {
      let rules: CSSRule[] = [];
      try { rules = [...sheet.cssRules]; } catch { continue; }
      for (const rule of rules) if (/floatParticles/.test(rule.cssText)) found.push(rule.cssText.slice(0, 40));
    }
    return found;
  });
  expect(particles).toEqual([]);

  const bootPaint = (style: string) => /#fff(?:fff)?|rgb\(255,\s*255,\s*255\)|#202833|rgb\(32,\s*40,\s*51\)/i.test(style);
  await page.getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/#\/login/);
  await expect.poll(() => page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))).toBe('#121212');
  expect(bootPaint(await page.evaluate(() => document.documentElement.getAttribute('style') || ''))).toBe(false);

  await page.goto('/#/landing');
  await expect(page.locator('#landing-title')).toBeVisible();
  await page.evaluate(() => { window.location.hash = '#/demo/barber/book/simulacao'; });
  await expect.poll(() => page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))).toBe('#121212');
  expect(bootPaint(await page.evaluate(() => document.documentElement.getAttribute('style') || ''))).toBe(false);

  await page.goto('/#/login');
  await expect.poll(() => page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'))).toBe('#121212');
  expect(bootPaint(await page.evaluate(() => document.documentElement.getAttribute('style') || ''))).toBe(false);
});

test('a landing cabe no celular, com o aparelho da Presença inteiro e centrado', async ({ page }) => {
  test.setTimeout(120000);
  const overflow = () => page.evaluate(() => {
    const vw = window.innerWidth;
    const shell = new Set<Element>([document.documentElement, document.body, document.querySelector('.landing')].filter((node): node is Element => Boolean(node)));
    const offenders: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      if (rect.right <= vw + 1 && rect.left >= -1) continue;
      let clipped = false;
      for (let node = el.parentElement; node; node = node.parentElement) {
        if (shell.has(node)) continue;
        const parent = getComputedStyle(node);
        const axis = parent.overflowX;
        if (axis !== 'auto' && axis !== 'scroll' && axis !== 'hidden' && axis !== 'clip') continue;
        const host = node.getBoundingClientRect();
        const hostFits = host.left >= -1 && host.right <= vw + 1;
        const sticksOut = rect.right > host.right + 1 || rect.left < host.left - 1;
        if (hostFits && sticksOut) {
          clipped = true;
          break;
        }
      }
      if (clipped) continue;
      const cls = typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
      const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
      offenders.push(`${el.tagName}${el.id ? `#${el.id}` : ''}${cls} left=${Math.round(rect.left)} right=${Math.round(rect.right)} ${text}`);
      if (offenders.length >= 8) break;
    }
    return offenders;
  });

  const frame = () => page.evaluate(() => {
    const phone = document.querySelector('#site .landing-step-phone');
    const copy = [...document.querySelectorAll('#site p')].find(node => node.textContent?.includes('Serviços, preços'));
    if (!phone || !copy) return null;
    const phoneRect = phone.getBoundingClientRect();
    const copyRect = copy.getBoundingClientRect();
    return {
      left: phoneRect.left,
      right: phoneRect.right,
      center: phoneRect.left + phoneRect.width / 2,
      width: phoneRect.width,
      copyLeft: copyRect.left,
      copyRight: copyRect.right,
      vw: window.innerWidth,
    };
  });

  for (const width of [320, 360, 375, 390, 412, 430]) {
    await page.setViewportSize({ width, height: 900 });
    for (const niche of ['barber', 'beauty'] as const) {
      await page.goto(niche === 'beauty' ? '/#/landing?tipo=beauty' : '/#/landing', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { name: 'Seu site, com o agendamento incluído.' })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const label = `${niche} ${width}`;
      expect(await overflow(), label).toEqual([]);
      const settled = await frame();
      expect(settled, label).not.toBeNull();
      expect(settled!.left, label).toBeGreaterThanOrEqual(-1);
      expect(settled!.right, label).toBeLessThanOrEqual(width + 1);
      expect(settled!.copyLeft, label).toBeGreaterThanOrEqual(-1);
      expect(settled!.copyRight, label).toBeLessThanOrEqual(width + 1);
      expect(Math.abs(settled!.center - width / 2), label).toBeLessThanOrEqual(8);
      expect(settled!.width, label).toBeGreaterThan(240);

      await page.locator('#site').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        const nodes = [
          ...[...document.querySelectorAll('#site .landing-step-phone')].map(node => ({ node, kind: 'phone' as const })),
          ...[...document.querySelectorAll('.lp-pr-device')].map(node => ({ node, kind: 'stage' as const })),
        ];
        const samples: Array<{ kind: 'phone' | 'stage'; left: number; right: number; center: number; vw: number }> = [];
        const until = performance.now() + 700;
        const tick = () => {
          const vw = window.innerWidth;
          for (const item of nodes) {
            const rect = item.node.getBoundingClientRect();
            if (rect.width < 1) continue;
            samples.push({ kind: item.kind, left: rect.left, right: rect.right, center: rect.left + rect.width / 2, vw });
          }
          if (performance.now() < until) requestAnimationFrame(tick);
          else (window as unknown as { __frameSamples?: typeof samples }).__frameSamples = samples;
        };
        requestAnimationFrame(tick);
      });
      const next = niche === 'barber' ? 'Salão de beleza' : 'Barbearia';
      await page.getByRole('group', { name: 'Seu tipo de negócio' }).getByRole('button', { name: next, exact: true }).click();
      await page.waitForTimeout(760);
      const during = await page.evaluate(() => (window as unknown as { __frameSamples?: Array<{ kind: 'phone' | 'stage'; left: number; right: number; center: number; vw: number }> }).__frameSamples ?? []);
      const phones = during.filter(sample => sample.kind === 'phone');
      expect(phones.length, label).toBeGreaterThan(0);
      for (const sample of during) {
        expect(sample.left, `${label} ${sample.kind}`).toBeGreaterThanOrEqual(-1);
        expect(sample.right, `${label} ${sample.kind}`).toBeLessThanOrEqual(sample.vw + 1);
      }
      for (const sample of phones) {
        expect(Math.abs(sample.center - width / 2), `${label} centro ${Math.round(sample.center)}`).toBeLessThanOrEqual(8);
      }
      expect(await overflow(), `${label} depois`).toEqual([]);
    }
  }
});
