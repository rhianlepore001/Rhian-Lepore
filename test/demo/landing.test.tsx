import React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Landing } from '../../pages/Landing';
import { trackLandingCta } from '../../hooks/useMetaEngagement';

vi.mock('../../hooks/useMetaEngagement', () => ({
  trackLandingCta: vi.fn(),
  trackLandingDemoScreen: vi.fn(),
  useMetaDemoBridge: vi.fn(),
  useMetaLandingEngagement: vi.fn(),
  useMetaSectionViews: vi.fn(),
}));
vi.mock('../../lib/metaTracking', () => ({
  metaTracker: {
    nichoSwitch: vi.fn(),
    demoStart: vi.fn(),
    whatsAppClick: vi.fn(),
    faqOpen: vi.fn(),
  },
}));

const renderLanding = () => render(<MemoryRouter><Landing /></MemoryRouter>);

describe('site oficial', () => {
  it('entrega a dobra no HTML e separa o chunk da landing do app', () => {
    const html = readFileSync('index.html', 'utf8');
    const entry = readFileSync('index.tsx', 'utf8');
    expect(html).toContain('id="landing-shell"');
    expect(html).toContain('Agenda e caixa');
    expect(html).toContain('da sua barbearia.');
    expect(html).toContain('O cliente agenda no seu site, sem baixar app.');
    expect(html).toContain('Crie sua conta grátis');
    expect(html).toContain('class="landing-button-secondary landing-demo-jump" href="/#/demo/barber"');
    expect(html).toContain('/landing/phone-barber-dashboard-lcp.webp');
    expect(html).toContain('srcset="/landing/phone-barber-dashboard-lcp.webp 600w, /landing/phone-barber-dashboard.webp 990w"');
    expect(html).toContain('width="600" height="1222" data-capture-width="390"');
    expect(html).toContain('João Alves · Corte masculino');
    expect(html).toContain('Hoje às 16h30 · Dados fictícios');
    expect(html).toMatch(/data-shell-niche="barber"[^>]*><svg /);
    expect(html).toMatch(/data-shell-niche="beauty"[^>]*><svg /);
    expect(html).not.toContain('fonts.googleapis');
    expect(html).not.toContain('fonts.gstatic');
    expect(entry).toContain("import('./entries/mountLanding')");
    expect(entry).toContain("import('./entries/mountApp')");
    expect(entry).not.toMatch(/from '\.\/App'/);
    expect(entry).toContain("hash === '#/'");
    expect(entry).toContain('"access_token"');
    expect(html).toContain("hash === '#/'");
    expect(html).toContain('"access_token"');
    const desktop = readFileSync('styles/landing.css', 'utf8').slice(readFileSync('styles/landing.css', 'utf8').indexOf('@media (min-width: 1024px)'));
    expect(desktop).not.toMatch(/\.landing-demo-frame\s*\{[^}]*aspect-ratio:\s*auto/);
    for (const file of ['pages/Landing.tsx', 'components/landing/LandingPresencaShowcase.tsx', 'components/landing/FeaturesShowcase.tsx', 'components/landing/ChairHourInteractiveCard.tsx']) {
      expect(readFileSync(file, 'utf8'), file).not.toMatch(/from 'lucide-react'/);
    }
  });

  beforeEach(() => vi.mocked(trackLandingCta).mockClear());

  it('dispara os seis pontos de cadastro e aponta a demonstração real', async () => {
    const { container } = renderLanding();
    const named = (name: string) => screen.getByRole('link', { name: (_, el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim() === name });
    await userEvent.click(named('Criar conta'));
    await userEvent.click(container.querySelector('.landing-hero .landing-button') as HTMLElement);
    await userEvent.click(screen.getByText('Criar conta para salão'));
    const demoSignup = container.querySelector('.landing-demo-conversion a');
    const finalSignup = container.querySelector('[data-meta-section="cta_final"] a');
    const presencaSignup = container.querySelector('#presenca a[href^="/#/register"]');
    if (!demoSignup || !finalSignup || !presencaSignup) throw new Error('convite de cadastro ausente');
    await userEvent.click(demoSignup);
    await userEvent.click(finalSignup);
    await userEvent.click(presencaSignup);
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_header', 'barber', 'header');
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_hero', 'barber', 'hero');
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_salon', 'beauty', 'header');
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_demo', 'barber', 'demo');
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_final', 'barber', 'final');
    expect(trackLandingCta).toHaveBeenCalledWith('free_trial_presenca', 'barber', 'meio');
    expect(container.querySelector('[data-cta="free_trial_header"]')).toHaveAttribute('href', '/#/register');
    expect(container.querySelector('[data-cta="free_trial_hero"]')).toHaveAttribute('href', '/#/register');
    expect(container.querySelector('[data-cta="free_trial_salon"]')).toHaveAttribute('href', '/#/register?type=beauty');
    expect(container.querySelector('[data-cta="free_trial_demo"]')).toHaveAttribute('href', '/#/register');
    expect(container.querySelector('[data-cta="free_trial_final"]')).toHaveAttribute('href', '/#/register');
    expect(container.querySelector('[data-cta="free_trial_presenca"]')).toHaveAttribute('href', '/#/register');
    expect(screen.getByRole('link', { name: 'Ver demo sem cadastro' })).toHaveAttribute('href', '/#/demo/barber');
    expect(container.textContent).not.toMatch(/5511999999999|HashRoute|login de exemplo/i);
    const siteCard = container.querySelector('#site')!;
    const video = siteCard.querySelector('video');
    expect(video).toHaveAttribute('src', '/landing/demo-site-barber.mp4');
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('preload', 'none');
    expect(video).not.toHaveAttribute('autoplay');
    expect(siteCard.textContent).toContain('Dados e notas fictícios');
    expect(siteCard.textContent).not.toMatch(/4,9|214|15%/);

    const chairTabs = screen.getByRole('group', { name: 'Simular composição por serviço' });
    expect(within(chairTabs).getAllByRole('button').map(b => b.textContent?.trim())).toEqual(['Corte masculino', 'Corte + barba', 'Selagem capilar']);
    expect(container.querySelector('#hora .agx-mini-phone img')).toHaveAttribute('src', expect.stringContaining('performance'));

    const manageTabs = screen.getByRole('group', { name: 'Telas de gestão' });
    expect(within(manageTabs).getAllByRole('button').map(button => button.textContent?.trim())).toEqual(['Financeiro', 'Comissões']);
    expect(within(manageTabs).getByRole('button', { name: 'Financeiro' })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('#gestao')).toHaveTextContent('R$ 2.595,00');
    await userEvent.click(within(manageTabs).getByRole('button', { name: 'Comissões' }));
    expect(within(manageTabs).getByRole('button', { name: 'Comissões' })).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('#gestao')).toHaveTextContent('R$ 1.440,00');
  });

  it('aponta para os fluxos reais de entrada e cadastro', () => {
    renderLanding();
    expect(screen.getByRole('img', { name: 'AgendiX' })).toHaveAttribute('src', '/img/logo-agendix-light-256.webp');
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/#/login');
    expect(screen.getAllByRole('link', { name: /Crie sua conta grátis/ })[0]).toHaveAttribute('href', '/#/register');
    expect(screen.getByText('Criar conta para salão')).toHaveAttribute('href', '/#/register?type=beauty');
    expect(screen.getByRole('link', { name: /suporte no WhatsApp/i })).toHaveAttribute('href', expect.stringContaining('wa.me/351927688674'));
  });
  it('comunica agenda e caixa do negócio escolhido no primeiro olhar e preserva o tracking', async () => {
    const { container } = renderLanding();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Agenda e caixa da sua barbearia.');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const hero = container.querySelector<HTMLElement>('.landing-hero');
    if (!hero) throw new Error('hero ausente');
    expect(hero).toHaveTextContent(/O cliente agenda no seu site/i);
    expect(hero?.querySelector('.landing-button')).toHaveAttribute('href', '/#/register');
    expect(hero?.querySelector('.landing-hero-atmosphere')).toBeNull();
    expect(hero?.querySelector('.landing-phone')).toHaveAttribute('data-mode', 'bare');
    expect(hero?.querySelector('.landing-phone img')).toHaveAttribute('src', '/landing/phone-barber-dashboard.webp');
    expect(hero?.querySelector('.landing-phone-island, .landing-phone-homebar, .landing-phone-btn-power')).toBeNull();
    expect(container.querySelector('#demonstracao .landing-business-selector')).toHaveAttribute('aria-label', 'Negócio da demonstração');
    const produto = container.querySelector('#produto');
    expect(produto).toHaveTextContent('O cliente escolhe o horário sozinho, pelo seu link, sem baixar aplicativo.');
    expect(container.querySelector('.landing-story-frame img')).toHaveAttribute('src', '/landing/agenda-barber-1280.webp');
    await userEvent.click(within(hero).getByRole('button', { name: 'Salão de beleza' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Agenda e caixa do seu salão.');
    expect(hero?.querySelector('.landing-hero-atmosphere')).toBeNull();
    expect(hero?.querySelector('.landing-phone img')).toHaveAttribute('src', '/landing/phone-beauty-dashboard.webp');
    expect(container.querySelector('.landing-story-frame img')).toHaveAttribute('src', '/landing/agenda-beauty-1280.webp');
    expect(hero?.querySelector('.landing-button')).toHaveAttribute('href', '/#/register?type=beauty');
    expect(hero?.querySelector('.landing-phone')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="hero"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="demo"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="presenca"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="offer"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="faq"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="cta_final"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_booking"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_agenda"]')).toBeNull();
    expect(container.querySelector('[data-meta-section="feature_financeiro"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_clientes"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_comissoes"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_fila"]')).not.toBeNull();
    expect(container.querySelector('[data-meta-section="feature_hora"]')).not.toBeNull();
    expect(container.querySelector('#demonstracao')).not.toBeNull();
    expect(container.querySelector('#produto')).not.toBeNull();
    expect(container.querySelector('#presenca')).not.toBeNull();
    expect(container.querySelector('#historia')).not.toBeNull();
    expect(container.textContent).not.toMatch(/Conversions API|Meta Pixel|pixel da Meta/i);
    const marketingCopy = ['.landing-hero', '.landing-demo-section', '.landing-product', '.landing-story', '.landing-onboarding', '.landing-faq', '.landing-close']
      .map(selector => container.querySelector(selector)?.textContent ?? '')
      .join(' ');
    expect(marketingCopy).not.toMatch(/\d+\s*%|\d+\s*clientes reais/i);
  });
  it('opera o Bento Grid sem lista duplicada, calcula Hora de atendimento no salão e liga #site ao site público demo', async () => {
    const { container } = renderLanding();
    expect(container.querySelector('#site a')).toHaveAttribute('href', '/#/site/demo-corte-fino');
    expect(container.querySelector('.landing-toast')).toHaveTextContent('João Alves · Corte masculino');
    expect(container.querySelector('.landing-toast')).toHaveTextContent('Hoje às 16h30 · Dados fictícios');
    expect(container.querySelector('.landing-product-list')).toBeNull();

    const chairCard = container.querySelector('#hora')!;
    expect(chairCard).toHaveTextContent('Hora de cadeira');
    expect(chairCard.querySelector('.agx-bento-foot a')).toHaveAttribute('href', '/#/demo/barber/resultados-por-hora');
    await userEvent.click(within(chairCard as HTMLElement).getByRole('button', { name: 'Selagem capilar' }));
    expect(chairCard).toHaveTextContent('R$ 140,00');

    const manageTabs = screen.getByRole('group', { name: 'Telas de gestão' });
    const manageCta = container.querySelector<HTMLAnchorElement>('#gestao .agx-bento-foot a');
    if (!manageCta) throw new Error('CTA contextual de gestão ausente');
    expect(manageCta).toHaveTextContent('Financeiro na simulação');
    expect(manageCta).toHaveAttribute('href', expect.stringContaining('tela=finance'));

    await userEvent.click(within(manageTabs).getByRole('button', { name: 'Comissões' }));
    expect(manageCta).toHaveTextContent('Comissões na simulação');
    await userEvent.click(within(manageTabs).getByRole('button', { name: 'Financeiro' }));
    await userEvent.click(manageCta);
    const demoTabs = screen.getByRole('group', { name: 'Tela da demonstração' });
    expect(within(demoTabs).getByRole('button', { name: /^Financeiro$/ })).toHaveAttribute('aria-pressed', 'true');

    const choices = screen.getByRole('group', { name: 'Seu tipo de negócio' });
    await userEvent.click(within(choices).getByRole('button', { name: 'Salão de beleza' }));
    expect(container.querySelector('#site a')).toHaveAttribute('href', '/#/site/demo-studio-aurora');
    expect(container.querySelector('#site video')).toHaveAttribute('src', '/landing/demo-site-beauty.mp4');
    expect(container.querySelector('.landing-toast')).toHaveTextContent('Camila Santos · Manicure');
    expect(container.querySelector('.landing-toast')).toHaveTextContent('Hoje às 16h30 · Dados fictícios');
    expect(chairCard).toHaveTextContent('Hora de atendimento');
    expect(chairCard.querySelector('.agx-bento-foot a')).toHaveAttribute('href', '/#/demo/beauty/resultados-por-hora');

    expect(document.querySelector('[data-meta-section="feature_agenda"]')).toBeNull();
    expect(document.querySelector('[data-meta-section="feature_financeiro"]')).not.toBeNull();
    expect(document.querySelector('[data-meta-section="feature_hora"]')).not.toBeNull();
    expect(document.querySelector('[data-meta-section="feature_comissoes"]')).not.toBeNull();
  });
  it('não apresenta a nota do site de exemplo como prova social', () => {
    renderLanding();
    expect(screen.queryByText(/avaliações/)).toBeNull();
    expect(screen.queryByText('4,9')).toBeNull();
    expect(screen.getByText('Nota de exemplo')).toBeInTheDocument();
  });
  it('respeita movimento reduzido na folha da landing', () => {
    const css = readFileSync('styles/landing.css', 'utf8');
    expect(css).toMatch(/@media \(prefers-reduced-motion:\s*reduce\)/);
    expect(css).toMatch(/animation:\s*none\s*!important/);
  });
  it('usa o Cofre AgendiX com Chivo + Inter + Editorial e reserva o aviso de cookies sem esconder o convite', () => {
    const css = `${readFileSync('styles/landing.css', 'utf8')}\n${readFileSync('styles/landing-presenca.css', 'utf8')}`;
    expect(css).not.toMatch(/#(?:d4b07a|14110e|e2c28d)|rgba\(212,\s*176,\s*122/i);
    expect(css).toMatch(/#12100E/i);
    expect(css).toMatch(/#17132A/i);
    expect(css).toMatch(/#F6F4EF/i);
    expect(css).toMatch(/#805B0E/i);
    expect(css).toMatch(/#6B21A8/i);
    expect(css).toMatch(/Agendix Chivo/);
    expect(css).toMatch(/Agendix Inter/);
    expect(css).toMatch(/Agendix Editorial/);
    expect(css).not.toMatch(/Agendix Sora|Agendix Jakarta/);
    expect(css).toMatch(/agx-ios-push-in/);
    expect(css).toMatch(/--cookie-space/);
    expect(css).toMatch(/\.landing-demo-view-tabs\s*\{[^}]*flex-wrap:\s*nowrap/);
  });
  it('preserva Login e Register byte a byte', () => {
    const expected: Record<string, string> = {"pages/Login.tsx": "8df21f38161cbb23dd63d36097e6dc284c98b04e7c10107aff7c7557031b0e13", "pages/Register.tsx": "257c4f002c7d7339f1d0847f9cb818968a9630cb0db577a8db255234a6ff2086"};
    for (const [path, sha] of Object.entries(expected)) {
      expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(sha);
    }
  });
  it('libera o zoom na landing e restaura o viewport ao sair', () => {
    const viewport = document.createElement('meta');
    viewport.name = 'viewport';
    viewport.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
    document.head.append(viewport);
    const previous = viewport.content;
    const { unmount } = renderLanding();
    expect(viewport.content).not.toContain('user-scalable=no');
    expect(viewport.content).not.toContain('maximum-scale=1.0');
    expect(document.documentElement).toHaveAttribute('data-surface', 'marketing');
    unmount();
    expect(viewport.content).toBe(previous);
    expect(document.documentElement).not.toHaveAttribute('data-surface');
    viewport.remove();
  });
  it('mantém o salão escolhido nos convites de cadastro e demonstração', async () => {
    const { container } = renderLanding();
    const choices = screen.getByRole('group', { name: 'Seu tipo de negócio' });
    await userEvent.click(within(choices).getByRole('button', { name: 'Salão de beleza' }));
    expect(within(choices).getByRole('button', { name: 'Salão de beleza' })).toHaveAttribute('aria-pressed', 'true');
    const demoLinks = container.querySelectorAll<HTMLAnchorElement>('a[href^="/#/demo/"]');
    expect(demoLinks.length).toBeGreaterThan(3);
    for (const link of demoLinks) expect(link.getAttribute('href')).toMatch(/^\/#\/demo\/beauty(?:\/|$)/);
    const signupLinks = container.querySelectorAll<HTMLAnchorElement>('a[href^="/#/register"]');
    expect(signupLinks.length).toBeGreaterThan(1);
    for (const link of signupLinks) expect(link.getAttribute('href')).toContain('type=beauty');
    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/#/login?type=beauty');
  });
  it('personaliza a experiência desde o primeiro bloco e preserva o cadastro após a demo', async () => {
    const { container } = renderLanding();
    const heroChoices = screen.getByRole('group', { name: 'Seu tipo de negócio' });
    await userEvent.click(within(heroChoices).getByRole('button', { name: 'Salão de beleza' }));
    expect(container.querySelector('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-beauty-dashboard.webp');
    expect(screen.getByRole('link', { name: 'Ver demo sem cadastro' })).toHaveAttribute('href', '/#/demo/beauty');
    expect(screen.getByRole('link', { name: 'Abrir em tela cheia' })).toHaveAttribute('href', '/#/demo/beauty');
    expect(container.querySelector('.landing-demo-conversion a')).toHaveAttribute('href', '/#/register?type=beauty');
    const views = screen.getByRole('group', { name: 'Tela da demonstração' });
    expect(within(views).getByRole('button', { name: 'Início' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(within(views).getByRole('button', { name: 'Financeiro' }));
    expect(container.querySelector('.landing-demo-task')).toHaveTextContent('movimento ilustrativo do período');
    expect(container.querySelector('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-beauty-finance.webp');
  });
  it('explica o cadastro sem cartão e mantém o prazo da oferta neutro', () => {
    const { container } = renderLanding();
    expect(container).toHaveTextContent(/Teste sem cartão. Depois, você decide se quer assinar./i);
    expect(container.textContent).not.toMatch(/\d+\s*dias\s*(grátis|de teste|de período)|teste grátis/i);
  });
  it('carrega a simulação apenas sob demanda e respeita a tela escolhida', async () => {
    const { container } = renderLanding();
    const business = screen.getByRole('group', { name: 'Seu tipo de negócio' });
    const views = screen.getByRole('group', { name: 'Tela da demonstração' });
    await userEvent.click(within(business).getByRole('button', { name: 'Salão de beleza' }));
    await userEvent.click(within(views).getByRole('button', { name: 'Financeiro' }));
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('link', { name: 'Abrir em tela cheia' })).toHaveAttribute('href', '/#/demo/beauty/financeiro');
    await userEvent.click(screen.getByRole('button', { name: 'Explorar a simulação' }));
    expect(screen.getByTitle('Simulação interativa do salão: Financeiro')).toHaveAttribute('src', '/demo-preview#/demo/beauty/financeiro');
    await userEvent.click(within(views).getByRole('button', { name: 'Agendamento online' }));
    expect(screen.getByTitle('Simulação interativa do salão: Agendamento online')).toHaveAttribute('src', '/demo-preview#/demo/beauty/book/simulacao');
    await userEvent.click(screen.getByRole('button', { name: 'Fechar a simulação' }));
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-beauty-booking.webp');
  });
  it('abre um link direto na tela solicitada, preserva o segmento e dá acesso às condições', async () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/landing?tipo=beauty&tela=finance']}><Landing /></MemoryRouter>,
    );
    expect(container.querySelector('#demonstracao')).toHaveFocus();
    expect(container.querySelector('.landing-demo-mobile-action')).toHaveAttribute('href', '/#/demo/beauty/financeiro');
    await userEvent.click(screen.getByText('Dúvidas', { selector: '#landing-navigation button' }));
    expect(container.querySelector('#duvidas')).toHaveFocus();
    await userEvent.click(screen.getByRole('link', { name: 'AgendiX, voltar ao início' }));
    expect(container.querySelector('#landing-main')).toHaveFocus();
    expect(container.querySelector('[data-cta="free_trial_hero"]')).toHaveAttribute('href', '/#/register?type=beauty');
    expect(container.querySelector('.landing-demo-mobile-action')).toHaveAttribute('href', '/#/demo/beauty/financeiro');
  });

  it('desmonta a simulação ao mudar para o celular e mantém a mesma tela no link', async () => {
    const media = window.matchMedia('(max-width: 959px)');
    const original = window.matchMedia;
    const mock = vi.spyOn(window, 'matchMedia').mockImplementation(query =>
      query === '(max-width: 959px)' ? media : original(query));
    try {
      const { container } = renderLanding();
      const views = screen.getByRole('group', { name: 'Tela da demonstração' });
      await userEvent.click(within(views).getByRole('button', { name: 'Agenda' }));
      await userEvent.click(screen.getByRole('button', { name: 'Explorar a simulação' }));
      expect(container.querySelector('iframe')).toBeInTheDocument();
      Object.defineProperty(media, 'matches', { value: true });
      const listener = vi.mocked(media.addEventListener).mock.calls.find(([event]) => event === 'change')?.[1];
      if (typeof listener !== 'function') throw new Error('Faltou observar a largura da demonstração');
      act(() => listener(new Event('change')));
      expect(container.querySelector('iframe')).toBeNull();
      expect(container.querySelector('.landing-demo-mobile-action')).toHaveAttribute('href', '/#/demo/barber/agenda');
      expect(container.querySelector('.landing-demo-poster img')).toHaveAttribute('src', '/landing/phone-barber-agenda.webp');
    } finally {
      mock.mockRestore();
    }
  });

  it('apresenta o Site Presença com troca de segmento, 4 capítulos interativos e links reais sem iframe', async () => {
    const { container } = renderLanding();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(container.querySelector('iframe')).toBeNull();

    const presenca = container.querySelector<HTMLElement>('#presenca');
    expect(presenca).not.toBeNull();
    expect(within(presenca!).getByRole('link', { name: /Ver site completo/i })).toHaveAttribute('href', '/#/site/demo-corte-fino');
    expect(within(presenca!).getByRole('link', { name: /Testar o editor do site/i })).toHaveAttribute('href', '/#/site-demo/editor/barber');

    expect(within(presenca!).getByText('Corte Fino · Dados fictícios')).toBeVisible();
    const heroSelector = screen.getByRole('group', { name: 'Seu tipo de negócio' });
    await userEvent.click(within(heroSelector).getByRole('button', { name: 'Salão de beleza' }));
    expect(within(presenca!).getByText('Studio Aurora · Dados fictícios')).toBeVisible();
    expect(within(presenca!).getByRole('link', { name: /Ver site completo/i })).toHaveAttribute('href', '/#/site/demo-studio-aurora');
    expect(within(presenca!).getByRole('link', { name: /Testar o editor do site/i })).toHaveAttribute('href', '/#/site-demo/editor/beauty');
    expect(within(presenca!).getByRole('link', { name: /Crie sua conta grátis/i })).toHaveAttribute('href', '/#/register?type=beauty');

    const chapters = within(presenca!).getByRole('group', { name: 'O que o cliente vê no Site Presença' });
    await userEvent.click(within(chapters).getByRole('button', { name: /Serviços/i }));
    await userEvent.click(within(presenca!).getByRole('button', { name: /Mechas e luzes/i }));
    expect(within(presenca!).getByText(/Diagnóstico e teste de mecha/i)).toBeVisible();

    await userEvent.click(within(chapters).getByRole('button', { name: /Antes e depois/i }));
    expect(within(presenca!).getByRole('slider', { name: /Comparar antes e depois/i })).toBeVisible();

    await userEvent.click(within(chapters).getByRole('button', { name: /Google e WhatsApp/i }));
    expect(within(presenca!).getByText(/Studio Aurora — Salão de beleza em Pinheiros, São Paulo/i)).toBeVisible();

    const viewportGroup = within(presenca!).getByRole('group', { name: 'Formato da prévia do site' });
    await userEvent.click(within(viewportGroup).getByRole('button', { name: /Celular/i }));
    expect(presenca!.querySelector('.lp-pr-device')).toHaveAttribute('data-viewport', 'mobile');
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText('Como funciona o site próprio da minha barbearia ou salão?')).toBeVisible();
  });
});

