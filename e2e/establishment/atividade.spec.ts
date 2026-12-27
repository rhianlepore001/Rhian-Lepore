import { expect, test, type Page } from '@playwright/test';
import { owner, profile, beautyProfile, config, json, mockPublic } from './presenceFixtures';

const shots = 'artifacts/visual-critique/atividade';
const empty = {
  action: 'booking',
  total: 0,
  linked: 0,
  bookings: 0,
  completed: 0,
  links: {},
  declared: {},
  first: 0,
  returning: 0,
  conflicts: 0,
  paid: 0,
  revenue: null,
  review_configured: false,
};
const full = {
  ...empty,
  total: 8,
  linked: 3,
  bookings: 3,
  completed: 2,
  links: { google: 2, site: 1 },
  paid: 2,
  revenue: 120,
  first: 2,
  returning: 3,
  declared: { passing: 1 },
};
async function local(page: Page) {
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
  );
}
async function shot(page: Page, path: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: shots + '/' + path + '.png', animations: 'disabled' });
}
for (const theme of [profile, beautyProfile]) {
  for (const mode of ['light', 'dark']) {
    test(`atividade do dono • ${theme.user_type} ${mode}`, async ({ page }, info) => {
      const dir = info.project.name + '-' + theme.user_type + '-' + mode + '/';
      await local(page);
      await page.addInitScript((m) => localStorage.setItem('agendix_color_mode', m), mode);
      await mockPublic(page, true, true, theme);
      let state = 'rascunho';
      const periods: number[] = [];
      let coreCalls = 0;
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              document.body.dataset.lastCopy = text;
            },
          },
        }),
      );
      const draft = { ...config, primaryAction: 'booking' };
      await page.route('**/rest/v1/establishment_sites*', (route) =>
        json(route, {
          company_id: owner,
          draft_config: draft,
          published_config: state === 'rascunho' ? null : draft,
          published: state !== 'rascunho',
          presence_enabled: true,
        }),
      );
      await page.route('**/presence_results*', (route) => {
        coreCalls++;
        if (state === 'falha-core') return json(route, {}, 503);
        return json(
          route,
          state === 'presencial'
            ? { ...full, action: 'visit' }
            : ['completo', 'erro', 'atraso'].includes(state)
              ? full
              : empty,
        );
      });
      await page.route('**/presence_traffic*', (route) => {
        const days = route.request().postDataJSON().p_days;
        periods.push(days);
        if (state === 'erro') return json(route, {}, 503);
        const views = state === 'zero' ? 0 : state === 'parcial' ? 2 : days === 7 ? 4 : 14;
        const asOf = Date.now() - (state === 'atraso' ? 3600000 : 0);
        return json(route, {
          views,
          booking: views > 2 ? 2 : 0,
          whatsapp: views ? 1 : 0,
          directions: views > 2 ? 1 : 0,
          sources: { google: views ? views - 1 : 0, instagram: 0, qr: 0, other: 0, unknown: views ? 1 : 0 },
          limited: state === 'limite',
          since: new Date(asOf - days * 86400000).toISOString(),
          as_of: new Date(asOf).toISOString(),
        });
      });
      const tab = page.getByRole('tab', { name: /Divulgar/ });
      const region = page.getByRole('region', { name: 'Atividade do site' });
      await page.goto('/#/configuracoes/meu-site?aba=presenca');
      await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 30000 });
      await expect(page.getByText('Tudo pronto para publicar')).toBeVisible();
      await expect(page.getByText('Tudo pronto para publicar')).toBeInViewport();
      await shot(page, dir + state);
      {
        await expect(region).toHaveCount(0);
        await expect(page.getByRole('link', { name: 'Enviar no WhatsApp' })).toHaveCount(0);
        expect(coreCalls).toBe(0);
        expect(periods).toEqual([]);
      }
      state = 'zero';
      await page.reload();

      for (const scenario of ['zero', 'parcial', 'erro', 'atraso', 'limite', 'falha-core', 'completo', 'presencial']) {
        if (state !== scenario) {
          await page.getByRole('tab', { name: /Textos/ }).click();
          state = scenario;
          await tab.click();
        }
        if (state === 'falha-core') await expect(page.getByText('Atendimentos indisponíveis agora.')).toBeVisible();
        else await expect(page.getByRole('region', { name: 'Resultados do Presença' })).toBeVisible();
        {
          await expect(region).toBeVisible();
          if (state === 'erro') await expect(region).toContainText('Atividade indisponível');
          else if (state === 'atraso') await expect(region).toContainText('Dados atrasados');
          else if (state === 'zero') await expect(region).toContainText('Nenhuma abertura registrada');
          else await expect(region).toContainText(state === 'parcial' ? '2 aberturas' : '14 aberturas');
          if (state === 'limite') await expect(region).toContainText('Contagem parcial');
          if (state === 'presencial') {
            await expect(page.getByText(/2 de 8/).first()).toBeVisible();
            const linked = page.getByText('3 atendimentos concluídos com link identificado.');
            await expect(linked).toBeVisible();
            await page
              .getByRole('region', { name: 'Resultados do Presença' })
              .evaluate((el) => el.scrollIntoView({ block: 'start' }));
            await shot(page, dir + 'historico');
          }
        }
        if (state === 'zero') {
          await expect(region.getByText('Atividade do site', { exact: true })).toBeInViewport();
        } else {
          await region.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        }
        await shot(page, dir + state);
        if (state === 'completo') {
          await region.getByRole('button', { name: '7 dias' }).click();
          await expect(region).toContainText('4 aberturas');
          await expect(page.getByText('Últimos 30 dias', { exact: true })).toBeVisible();
          expect(periods.at(-1)).toBe(7);
          await region.getByText('Origem dos links').click();
          await region.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await shot(page, dir + 'filtro');
          const core = page.getByRole('region', { name: 'Resultados do Presença' });
          await core.evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await shot(page, dir + 'atendimentos');
        }
      }
      const share = page.getByRole('region', { name: 'Divulgação e avaliações' });
      await share.evaluate((el) => el.scrollIntoView({ block: 'start' }));
      const copy = share.getByRole('button').first();
      await copy.click();
      await expect(share.getByText('Link para o campo Site copiado.')).toBeInViewport();
      await expect(page.locator('body')).toHaveAttribute('data-last-copy', /\/s\/mock-house\?origem=google$/);
      await shot(page, dir + 'copiado');
      await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
      await copy.click();
      const manual = page.getByLabel('Endereço para copiar');
      await expect(manual).toBeFocused();
      await expect(manual).toHaveValue(/\/s\/mock-house\?origem=google$/);
      await shot(page, dir + 'manual');
    });
  }
}
