import { expect, test } from '@playwright/test';
import { installMocks, type MockReminder } from './whatsapp-mocks';
import { addDaysToDateString, getTodayInTimeZone, zonedDateTimeToIso } from '../utils/businessTimezone';

test.skip(process.env.AGENDIX_WHATSAPP_E2E !== '1', 'Use e2e/whatsapp-templates.config.ts para executar esta suíte isolada.');

const TZ = 'America/Sao_Paulo';

function at(time: string): string {
  return zonedDateTimeToIso(addDaysToDateString(getTodayInTimeZone(TZ), 1), time, TZ);
}

function reminder(partial: Partial<MockReminder> = {}): MockReminder {
  return {
    appointment_id: '00000000-0000-4000-8000-0000000000aa',
    appointment_time: at('15:00'),
    status: 'Confirmed',
    client_name: 'Marina Silva',
    client_phone: '(11) 98888-0001',
    service: 'Corte e barba',
    professional_id: '00000000-0000-4000-8000-0000000000d1',
    professional_name: 'Dani',
    ...partial,
  };
}

for (const theme of ['barber', 'beauty'] as const) {
  test(`${theme}: lembra amanhã, separa quem não tem WhatsApp e o reenvio não conta de novo`, async ({ page }) => {
    const mock = await installMocks(page, theme, 'owner', false, {
      reminders: [
        reminder(),
        reminder({
          appointment_id: '00000000-0000-4000-8000-0000000000ab',
          appointment_time: at('16:00'),
          client_name: 'Bruno Semzap',
          client_phone: null,
          service: 'Barba',
        }),
        reminder({
          appointment_id: '00000000-0000-4000-8000-0000000000ac',
          appointment_time: at('17:00'),
          client_name: 'Marina Silva',
          attendee_name: 'Lucas Silva',
          dependent_id: '00000000-0000-4000-8000-0000000000f9',
          service: 'Corte infantil',
        }),
      ],
    });
    await page.goto('/#/agenda');
    const card = page.getByTestId('tomorrow-reminders');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('agenda-day-grid')).toBeInViewport();
    const progress = page.getByTestId('tomorrow-reminders-progress');
    await expect(progress).toHaveText('0 de 2 lembrados');
    const progressClipped = await progress.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.width < 1 || el.scrollWidth - el.clientWidth > 1;
    });
    expect(progressClipped).toBe(false);
    const toggle = card.getByRole('button', { name: 'Ver lista' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    const titleBox = await card.getByText('Lembretes de amanhã', { exact: true }).boundingBox();
    const progressBox = await progress.boundingBox();
    expect(titleBox && progressBox && progressBox.y >= titleBox.y + titleBox.height - 1).toBe(true);
    await expect(page.getByTestId('tomorrow-reminders-progress')).toHaveText('0 de 2 lembrados');
    await expect(card.getByText('sem WhatsApp')).toBeVisible();
    await expect(card.getByRole('button', { name: /Bruno/ })).toHaveCount(0);

    const remindMarina = card.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' });
    await expect(remindMarina).toHaveText('Lembrar');
    await remindMarina.click();
    await expect.poll(() => mock.opens.length).toBe(1);
    const first = new URL(mock.opens[0]);
    expect(first.pathname).toBe('/5511988880001');
    const firstText = first.searchParams.get('text') ?? '';
    expect(firstText).toContain('Marina Silva');
    expect(firstText).toContain('Corte e barba');
    expect(firstText).toContain('Dani');
    expect(firstText).toContain('Negócio Exemplo');
    expect(firstText).toContain('15:00');
    expect(firstText).toContain('/#/minha-area/negocio-exemplo');
    expect(firstText).not.toContain('{');
    expect(theme === 'beauty' ? firstText.startsWith('Olá') : firstText.startsWith('Fala')).toBe(true);
    await expect(page.getByTestId('tomorrow-reminders-progress')).toHaveText('1 de 2 lembrados');

    await card.getByRole('button', { name: 'Lembrar Lucas Silva (dep. de Marina Silva) no WhatsApp' }).click();
    await expect.poll(() => mock.opens.length).toBe(2);
    const second = new URL(mock.opens[1]);
    expect(second.pathname).toBe('/5511988880001');
    const secondText = second.searchParams.get('text') ?? '';
    expect(secondText).toContain('Lucas Silva');
    expect(secondText).toContain('Atendimento para Lucas Silva.');
    await expect(page.getByTestId('tomorrow-reminders-all-done')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('tomorrow-reminders-progress')).toHaveText('2 de 2 lembrados');
    await page.getByRole('button', { name: 'Ver lista' }).click();
    const resend = page.getByRole('button', { name: 'Reenviar lembrete para Marina Silva' });
    await expect(resend).toHaveText('Reenviar');
    await resend.click();
    await expect.poll(() => mock.opens.length).toBe(3);
    await expect(page.getByTestId('tomorrow-reminders-progress')).toHaveText('2 de 2 lembrados');
    await expect.poll(() => mock.marks.length).toBe(3);

    const overflow = await page.getByTestId('tomorrow-reminders').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(card.getByText(/Lembrado às \d{2}:\d{2} · Dani/).first()).toBeVisible();
    await page.getByRole('listbox', { name: 'Calendário de dias' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('tomorrow-reminders')).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('html')).toHaveAttribute('data-mode', theme === 'beauty' ? 'light' : 'dark');
  });
}

for (const [theme, colorMode] of [['barber', 'light'], ['beauty', 'dark']] as const) {
  test(`${theme} com modo ${colorMode} mostra o cartão`, async ({ page }) => {
    await installMocks(page, theme, 'owner', false, { colorMode, reminders: [reminder()] });
    await page.goto('/#/agenda');
    await page.getByRole('button', { name: 'Ver lista' }).click();
    const remind = page.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' });
    await expect(remind).toBeVisible();
    await expect(remind).toHaveText('Lembrar');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect(page.locator('html')).toHaveAttribute('data-mode', colorMode);
    const overflow = await page.getByTestId('tomorrow-reminders').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('nenhum atendimento amanhã', async ({ page }) => {
  await installMocks(page, 'barber');
  await page.goto('/#/agenda');
  await expect(page.getByTestId('tomorrow-reminders-empty')).toHaveText('Nenhum atendimento amanhã');
});

test('erro ao carregar os lembretes oferece tentar de novo', async ({ page }) => {
  await installMocks(page, 'beauty', 'owner', false, { remindersFailOnce: true, reminders: [reminder()] });
  await page.goto('/#/agenda');
  const card = page.getByTestId('tomorrow-reminders');
  await expect(card.getByRole('alert')).toContainText('Não foi possível carregar os lembretes');
  await expect(card.getByText('db down')).toHaveCount(0);
  await card.getByRole('button', { name: 'Tentar novamente' }).click();
  await card.getByRole('button', { name: 'Ver lista' }).click();
  await expect(card.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' })).toBeVisible();
});

test('profissional não vê o cartão quando o lembrete está desativado', async ({ page }) => {
  await installMocks(page, 'beauty', 'staff', false, { reminderDisabled: true, reminders: [reminder()] });
  const templates = page.waitForResponse((response) => response.url().includes('/whatsapp_message_templates') && response.ok());
  await page.goto('/#/agenda');
  await templates;
  await expect(page.getByRole('heading', { name: 'Agenda' })).toBeVisible();
  await expect(page.getByTestId('tomorrow-reminders')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Mensagens do WhatsApp' })).toHaveCount(0);
});

test('dono vê o atalho curto quando o lembrete está desativado', async ({ page }) => {
  await installMocks(page, 'beauty', 'owner', false, { reminderDisabled: true, reminders: [reminder()] });
  await page.goto('/#/agenda');
  const card = page.getByTestId('tomorrow-reminders');
  await expect(card.getByText('Desativado em Ajustes')).toBeVisible();
  await expect(card.getByRole('link', { name: 'Mensagens do WhatsApp' })).toHaveAttribute('href', '#/configuracoes/whatsapp');
  await expect(card.getByRole('button', { name: /Lembrar|Reenviar/ })).toHaveCount(0);
});

test('mostra o carregamento até a lista chegar', async ({ page }) => {
  const mock = await installMocks(page, 'barber', 'owner', false, { delayReminders: true, reminders: [reminder()] });
  await page.goto('/#/agenda');
  await expect(page.getByTestId('tomorrow-reminders-loading')).toBeVisible();
  mock.releaseReminders();
  await page.getByRole('button', { name: 'Ver lista' }).click();
  await expect(page.getByRole('button', { name: 'Lembrar Marina Silva no WhatsApp' })).toBeVisible();
});
