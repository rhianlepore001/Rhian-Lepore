import { expect, test, type Locator } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const { hostname } = new URL(route.request().url());
    return ['localhost', '127.0.0.1'].includes(hostname) ? route.continue() : route.abort();
  });
  await page.routeWebSocket('**/*', socket => socket.close());
});

async function unobstructed(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  expect(await control.evaluate(element => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const cookies = document.querySelector('.access-consent')!.getBoundingClientRect();
    return height >= 44 && y + height <= cookies.top &&
      [10, width / 2, width - 10].every(dx => element.contains(document.elementFromPoint(x + dx, y + height / 2)));
  })).toBe(true);
}

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [1280, 800]]) {
  test(`acesso direto e cadastro sem sobreposição em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/#/login');
    const signup = page.getByRole('link', { name: 'Criar conta grátis', exact: true });
    await expect(page.locator('#access-title')).toBeFocused();
    await expect(signup).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Mostrar senha' })).toHaveCSS('width', '44px');
    await expect(page.getByRole('button', { name: 'Recusar' })).toBeVisible();
    await unobstructed(signup);
    await page.getByRole('button', { name: 'Recusar' }).click();
    await unobstructed(signup);
    await page.getByRole('button', { name: 'Preferências de cookies' }).click();
    await page.getByRole('button', { name: 'Aceitar' }).click();
    await unobstructed(signup);
    await signup.click();
    await expect(page.locator('#register-title')).toBeFocused();
    await expect(page.locator('#reg-name')).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await unobstructed(page.getByRole('button', { name: 'Finalizar cadastro' }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('segmento da landing acompanha o cadastro e a senha não reaparece ao voltar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/landing?tipo=beauty');
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  const enter = page.getByRole('link', { name: 'Entrar', exact: true });
  await expect(enter).toHaveAttribute('href', '/#/login?type=beauty');
  await enter.click();
  const password = page.locator('#login-password');
  await password.fill('Ficticia-para-teste');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('link', { name: 'Criar conta grátis' }).click();
  await expect(page.getByTestId('category-beauty')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('category-barber').click();
  await page.getByRole('link', { name: 'Fazer login' }).click();
  await expect(page).toHaveURL(/#\/login\?type=barber$/);
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('');
  await page.getByRole('link', { name: 'Esqueci minha senha' }).press('Enter');
  await expect(page.locator('#forgot-email')).toBeVisible();
});
