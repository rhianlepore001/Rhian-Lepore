import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SiteView } from './SiteView';
import { contrastRatio, defaultConfig, type SiteConfig, type SiteData } from '../../lib/establishment/model';
import { getDemoSite } from '../../lib/establishment/demos';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { EstablishmentSite } from '../../pages/EstablishmentSite';

const baseData: SiteData = {
  id: 'est-1',
  slug: 'corte-fino',
  name: 'Corte Fino',
  kind: 'barber',
  region: 'BR',
  demo: false,
  logo: '/presenca/demo-logo-barber.svg',
  cover: '/presenca/rhian/barber-hero.webp',
  address: 'Rua das Flores, 50 — Centro',
  phone: '11999998888',
  instagram: 'cortefino',
  hours: [
    { day: 'Segunda a sexta', hours: '09h às 20h' },
    { day: 'Sábado', hours: '09h às 18h' },
    { day: 'Domingo', hours: 'Fechado' },
  ],
  services: [
    {
      id: 'srv-1',
      name: 'Corte masculino',
      category: 'Cabelo',
      description: 'Corte com tesoura e máquina.',
      includes: ['Consulta', 'Lavagem'],
      duration: 45,
      price: 65,
      image: '/demo/barbearia/servico-corte-masculino.webp',
    },
    {
      id: 'srv-2',
      name: 'Barba completa',
      category: 'Barba',
      description: 'Toalha quente e navalha.',
      includes: ['Toalha quente'],
      duration: 30,
      price: 45,
    },
  ],
  clubPlans: [
    {
      id: 'plan-1',
      name: 'Clube Corte em Dia',
      description: 'Cortes semanais com horário reservado.',
      priceCents: 13900,
      usageLimitPerMonth: 4,
    },
  ],
  team: [
    { id: 'pro-1', name: 'Rafael Costa', bio: 'Degradê', image: '/presenca/rhian/barber-portrait.webp' },
    { id: 'pro-2', name: 'Lucas Mendes', bio: 'Tesoura', image: '/presenca/rhian/barber-fade.webp' },
  ],
  gallery: [
    { src: '/presenca/rhian/barber-hero.webp', alt: 'Bancada iluminada' },
    { src: '/presenca/rhian/barber-fade.webp', alt: 'Acabamento na navalha' },
  ],
  reviews: [{ id: 'rev-1', name: 'Bruno M.', rating: 5, comment: 'Pontual e ótimo acabamento.' }],
  rating: 4.9,
  reviewCount: 42,
};

afterEach(() => {
  window.location.hash = '';
});

describe('SiteView public site', () => {
  it('não exibe nenhuma menção ao AgendiX nem inventa cidade fora do endereço', () => {
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      headline: 'Barbearia no Centro com hora marcada',
    };
    const { container } = render(<SiteView data={baseData} config={config} />);

    expect(container.textContent?.toLowerCase()).not.toContain('agendix');
    const kicker = container.querySelector('.es-hero .es-kicker');
    expect(kicker).toHaveTextContent('Centro');
    expect(kicker?.textContent).not.toContain('Barbearia');
    expect(kicker?.textContent).not.toContain('São Paulo');

    expect(screen.queryByRole('link', { name: 'Privacidade' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Termos' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Privacidade' }));
    expect(screen.getByText('Política de Privacidade')).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('agendix');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    fireEvent.click(screen.getByRole('button', { name: 'Termos' }));
    expect(screen.getByText('Termos de Uso')).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('agendix');
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(screen.getByText('Agendamento online')).toBeInTheDocument();
  });

  it('renderiza logo nos modos both e logo, com fallback quando a imagem falha', () => {
    const { container, rerender } = render(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), logoDisplay: 'both' }} />,
    );
    const wordmark = container.querySelector('.es-wordmark')!;
    expect(wordmark).toHaveAttribute('data-logo-mode', 'both');
    expect(wordmark.querySelector('img.es-brand-logo')).toHaveAttribute('src', '/presenca/demo-logo-barber.svg');
    expect(wordmark.querySelector('.es-wordmark-text b')).toHaveTextContent('Corte Fino');

    rerender(<SiteView data={baseData} config={{ ...defaultConfig(baseData), logoDisplay: 'logo' }} />);
    expect(wordmark).toHaveAttribute('data-logo-mode', 'logo');
    expect(wordmark.querySelector('span.es-sr')).toHaveTextContent('Corte Fino');

    const img = wordmark.querySelector('img.es-brand-logo')!;
    fireEvent.error(img);
    expect(wordmark.querySelector('img.es-brand-logo')).toBeNull();
    expect(wordmark.querySelector('.es-wordmark-text b')).toHaveTextContent('Corte Fino');
  });

  it('respeita presets independentes do kind, coverRemoved, ctaLabel e oferta com validade', () => {
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      preset: 'salon',
      style: 'light',
      coverRemoved: true,
      ctaLabel: 'Reservar meu horário',
      offer: {
        enabled: true,
        kind: 'combo',
        title: 'Combo corte + barba',
        condition: 'Para reservas às quartas-feiras.',
        expires: '2099-12-31',
      },
    };
    const { container } = render(<SiteView data={baseData} config={config} />);

    expect(container.querySelector('.establishment')).toHaveAttribute('data-preset', 'salon');
    expect(container.querySelector('.es-hero')).toHaveClass('es-no-cover');
    expect(container.querySelector('.es-hero-media')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Reservar meu horário' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Combo especial')).toBeInTheDocument();
    expect(screen.getByText('Válido até 31/12/2099')).toBeInTheDocument();
  });

  it('filtra serviços por categoria quando há 2 ou mais categorias', async () => {
    const user = userEvent.setup();
    render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    expect(screen.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Corte masculino')).toBeInTheDocument();
    expect(screen.getByText('Barba completa')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Barba' }));
    expect(screen.getByRole('button', { name: 'Barba' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Corte masculino')).not.toBeInTheDocument();
    expect(screen.getByText('Barba completa')).toBeInTheDocument();
  });

  it('abre lightbox acessível na galeria com navegação entre fotos', async () => {
    const user = userEvent.setup();
    render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    await user.click(screen.getByRole('button', { name: 'Ampliar foto: Bancada iluminada' }));
    const lightbox = document.querySelector('dialog.es-lightbox')!;
    expect(lightbox).toHaveAttribute('open');
    expect(within(lightbox as HTMLElement).getByText('1 / 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Próxima foto' }));
    expect(within(lightbox as HTMLElement).getByText('2 / 2')).toBeInTheDocument();
    expect(within(lightbox as HTMLElement).getByText('Acabamento na navalha')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar imagem' }));
    expect(lightbox).not.toHaveAttribute('open');
  });

  it('exibe clube, avaliações verificadas e ponto de referência na localização', () => {
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      contact: { addressNote: 'Ao lado do metrô Centro' },
    };
    const { container } = render(<SiteView data={baseData} config={config} />);

    expect(screen.getByRole('heading', { name: 'Clube e planos mensais' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quero assinar' })).toHaveAttribute('href', '/#/clube/corte-fino');
    expect(screen.getByText('Avaliações verificadas')).toBeInTheDocument();
    expect(screen.queryByText('Avaliações do Google')).not.toBeInTheDocument();
    expect(screen.getByText(/Ao lado do metrô Centro/)).toBeInTheDocument();
    expect(container.querySelector('.es-hours-today')).not.toBeNull();
  });

  it('exibe página de serviço com antes/depois, WhatsApp e barra fixa com preço', () => {
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      beforeAfter: [
        {
          before: '/presenca/rhian/barber-hero.webp',
          after: '/presenca/rhian/barber-fade.webp',
          caption: 'Corte e acabamento',
        },
      ],
    };
    const { container } = render(<SiteView data={baseData} config={config} serviceId="srv-1" />);

    expect(screen.getByRole('heading', { name: 'Antes e depois' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Tirar dúvida no WhatsApp' }).length).toBeGreaterThanOrEqual(1);
    const sticky = container.querySelector('.es-sticky')!;
    expect(sticky).toHaveAttribute('data-has-price', 'true');
    expect(sticky).toHaveTextContent('R$ 65');
    expect(within(sticky as HTMLElement).getByRole('button', { name: 'Agendar este serviço' })).toBeInTheDocument();
  });

  it('repassa origem válida e mostra saída para WhatsApp no diálogo de agendamento', async () => {
    const user = userEvent.setup();
    window.location.hash = '#/site/corte-fino?origem=instagram';
    render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    const cta = document.querySelector('.es-sticky .es-button') as HTMLButtonElement;
    await user.click(cta);

    const dialog = document.querySelector('dialog.es-booking-dialog')!;
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog as HTMLElement).getByRole('link', { name: 'Prefere falar no WhatsApp?' })).toBeInTheDocument();
    const iframe = screen.getByTitle('Agendamento do estabelecimento');
    expect(iframe).toHaveAttribute('src', expect.stringContaining('origem=instagram'));
  });

  it('exibe mini mapa interativo seguro para site real, inicia travado contra scroll trap e limpa link malicioso', async () => {
    const user = userEvent.setup();
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      contact: {
        address: 'Av. Paulista, 1000 — Bela Vista, São Paulo',
        addressNote: 'Próximo ao metrô Trianon-Masp',
        lat: -23.5649,
        lng: -46.6519,
        mapsUrl: 'javascript:alert(1)',
      },
    };
    const { container } = render(<SiteView data={baseData} config={config} />);

    expect(screen.queryByTitle(/Mapa com a localização/)).not.toBeInTheDocument();
    const mapBox = container.querySelector('.es-map-embed')!;
    expect(mapBox).not.toHaveAttribute('data-interactive', 'true');
    const toggleBtn = screen.getByRole('button', { name: 'Explorar mapa' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggleBtn);
    expect(mapBox).toHaveAttribute('data-interactive', 'true');
    expect(screen.getByRole('button', { name: 'Bloquear mapa' })).toHaveAttribute('aria-pressed', 'true');

    const mapIframe = screen.getByTitle('Mapa com a localização de Corte Fino');
    expect(mapIframe).toHaveAttribute('src', 'https://www.google.com/maps?q=-23.5649%2C-46.6519&hl=pt-BR&z=16&output=embed');
    expect(mapIframe).toHaveAttribute('loading', 'lazy');
    expect(mapIframe).toHaveAttribute('referrerpolicy', 'no-referrer');

    await user.click(toggleBtn);
    expect(screen.queryByTitle(/Mapa com a localização/)).not.toBeInTheDocument();

    expect(screen.getByText('Av. Paulista, 1000 — Bela Vista, São Paulo')).toBeInTheDocument();
    expect(screen.getByText(/Próximo ao metrô Trianon-Masp/)).toBeInTheDocument();
    const directions = screen.getByRole('link', { name: 'Como chegar' });
    expect(directions).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=-23.5649,-46.6519');
    expect(container.textContent?.toLowerCase()).not.toContain('agendix');
  });

  it('preserva a prévia de localização no editor sem referenciador', () => {
    render(<SiteView data={baseData} config={defaultConfig(baseData)} preview />);
    expect(screen.getByTitle(/Mapa com a localização/)).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('mantém mapa ilustrativo sem iframe externo no modo demonstração', () => {
    render(<SiteView data={{ ...baseData, demo: true }} config={defaultConfig(baseData)} />);
    expect(screen.queryByTitle(/Mapa com a localização/i)).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Mapa ilustrativo/i })).toBeInTheDocument();
  });

  it('oferece comparador interativo Antes e Depois acessível por teclado na sua própria seção', () => {
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      beforeAfter: [
        {
          before: '/presenca/rhian/barber-before.webp',
          after: '/presenca/rhian/barber-after.webp',
          caption: 'Degradê e acabamento',
        },
      ],
    };
    const { container } = render(<SiteView data={baseData} config={config} />);

    const section = container.querySelector('#beforeAfter');
    expect(section).not.toBeNull();
    expect(section?.querySelectorAll('.es-before figure img')).toHaveLength(2);

    const slider = screen.getByRole('slider', { name: /comparar antes e depois/i });
    expect(slider).toHaveAttribute('aria-valuemin', '5');
    expect(slider).toHaveAttribute('aria-valuemax', '95');
    expect(slider).toHaveAttribute('aria-valuenow', '50');

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(slider).toHaveAttribute('aria-valuenow', '55');
    fireEvent.keyDown(slider, { key: 'ArrowUp' });
    expect(slider).toHaveAttribute('aria-valuenow', '60');
    fireEvent.keyDown(slider, { key: 'PageDown' });
    expect(slider).toHaveAttribute('aria-valuenow', '45');
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(slider).toHaveAttribute('aria-valuenow', '40');
    fireEvent.keyDown(slider, { key: 'ArrowDown' });
    expect(slider).toHaveAttribute('aria-valuenow', '35');
    fireEvent.keyDown(slider, { key: 'PageUp' });
    expect(slider).toHaveAttribute('aria-valuenow', '50');
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(slider).toHaveAttribute('aria-valuenow', '5');
    fireEvent.keyDown(slider, { key: 'End' });
    expect(slider).toHaveAttribute('aria-valuenow', '95');
    expect(slider).toHaveAttribute('aria-valuetext', '95% antes, 5% depois');
  });

  it('renderiza FAQ como acordeão acessível com aria-expanded, aria-controls e aria-hidden', async () => {
    const user = userEvent.setup();
    const config: SiteConfig = {
      ...defaultConfig(baseData),
      faq: [
        { question: 'Preciso agendar antes?', answer: 'Sim, reserve seu horário online.' },
        { question: 'Aceitam cartão?', answer: 'Sim, crédito, débito e Pix.' },
      ],
    };
    render(<SiteView data={baseData} config={config} />);

    const trigger = screen.getByRole('button', { name: 'Preciso agendar antes?' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    const panelId = trigger.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId!);
    expect(panel).not.toHaveAttribute('data-open', 'true');
    expect(panel).toHaveAttribute('aria-hidden', 'true');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toHaveAttribute('data-open', 'true');
    expect(panel).toHaveAttribute('aria-hidden', 'false');

    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(panel).not.toHaveAttribute('data-open', 'true');
    expect(panel).toHaveAttribute('aria-hidden', 'true');
  });

  it('exibe nome completo na equipe sem duplicar especialidade e expõe data-count na galeria', () => {
    const { container } = render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    const teamHeadings = Array.from(container.querySelectorAll('#team article h3')).map(el => el.textContent);
    expect(teamHeadings).toEqual(['Rafael Costa', 'Lucas Mendes']);
    expect(container.querySelector('.es-gallery')).toHaveAttribute('data-count', '2');
  });

  it('sincroniza theme-color no modo público e mantém prévia imediata sem estados ocultos', () => {
    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = '#121212';
      document.head.appendChild(meta);
    }

    const { unmount } = render(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), preset: 'salon', style: 'light', background: '#FFFFFF' }} />,
    );
    expect(meta.content.toLowerCase()).toBe('#ffffff');
    unmount();
    expect(meta.content.toLowerCase()).toBe('#121212');

    const { container } = render(<SiteView data={baseData} config={defaultConfig(baseData)} preview />);
    expect(container.querySelector('[data-reveal="pending"]')).toBeNull();
  });

  it('marca data-dark-surface pela luminosidade real, omite barra de confiança vazia e esconde capa quebrada no fechamento', () => {
    const emptyTrustData: SiteData = {
      ...baseData,
      rating: undefined,
      reviewCount: 0,
      hours: [],
    };
    const { container } = render(
      <SiteView
        data={emptyTrustData}
        config={{ ...defaultConfig(emptyTrustData), style: 'dark', background: '#F5EFE6' }}
      />,
    );
    expect(container.querySelector('.establishment')).toHaveAttribute('data-dark-surface', 'false');
    expect(container.querySelector('.es-trust')).toBeNull();

    const heroImg = container.querySelector('.es-hero-photo img')!;
    expect(container.querySelector('.es-close-photo')).not.toBeNull();
    fireEvent.error(heroImg);
    expect(container.querySelector('.es-close-photo')).toBeNull();
  });

  it('mantém fallback textual de imagem quebrada no lightbox mesmo após término da transição', async () => {
    const user = userEvent.setup();
    render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    await user.click(screen.getByRole('button', { name: 'Ampliar foto: Bancada iluminada' }));
    await user.click(screen.getByRole('button', { name: 'Próxima foto' }));
    const lightboxImg = document.querySelector('dialog.es-lightbox img')!;
    fireEvent.error(lightboxImg);
    expect(screen.getByText('Não foi possível carregar esta imagem.')).toBeInTheDocument();

    await act(async () => { await new Promise(resolve => setTimeout(resolve, 220)); });
    expect(screen.getByText('Não foi possível carregar esta imagem.')).toBeInTheDocument();
  });

  it('serviço sem foto começa pelo nome, e um ou muitos serviços não ganham faixa vazia', () => {
    const { container, rerender } = render(<SiteView data={baseData} config={defaultConfig(baseData)} />);
    const cards = () => [...container.querySelectorAll('.es-section-services article')];

    const withoutPhoto = cards().find(card => card.textContent?.includes('Barba completa'));
    expect(withoutPhoto?.querySelector('.es-service-shot')).toBeNull();
    expect(withoutPhoto).toHaveAttribute('data-photo', 'false');
    expect(within(withoutPhoto as HTMLElement).getByRole('heading', { name: 'Barba completa' })).toBeInTheDocument();
    expect(withoutPhoto).toHaveTextContent('30 min');
    expect(within(withoutPhoto as HTMLElement).getByRole('button', { name: 'Agendar barba completa' })).toBeInTheDocument();
    expect(container.querySelectorAll('.es-section-services .es-service-shot')).toHaveLength(1);

    const bare = {
      ...baseData,
      services: baseData.services.map(service => ({ ...service, image: undefined })),
    };
    rerender(<SiteView data={bare} config={defaultConfig(bare)} />);
    expect(cards()).toHaveLength(2);
    expect(container.querySelectorAll('.es-section-services .es-service-shot')).toHaveLength(0);
    expect(screen.getByRole('heading', { name: 'Corte masculino' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Barba completa' })).toBeInTheDocument();

    rerender(<SiteView data={{ ...bare, services: [bare.services[1]] }} config={defaultConfig(bare)} />);
    expect(cards()).toHaveLength(1);
    expect(container.querySelector('.es-section-services .es-service-shot')).toBeNull();
    expect(screen.queryByRole('tablist', { name: 'Serviços disponíveis' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agendar barba completa' })).toBeInTheDocument();

    const many = {
      ...baseData,
      services: [
        ...baseData.services,
        { id: 'srv-3', name: 'Sobrancelha', category: 'Barba', description: 'Alinhamento.', includes: [], duration: 15, price: 20 },
      ],
    };
    rerender(<SiteView data={many} config={defaultConfig(many)} />);
    expect(cards()).toHaveLength(3);
    expect(container.querySelectorAll('.es-section-services .es-service-shot')).toHaveLength(1);
    expect(screen.getByRole('tablist', { name: 'Serviços disponíveis' })).toBeInTheDocument();

    const demo = getDemoSite('demo-corte-fino');
    const barba = demo?.data.services.find(service => service.name === 'Barba');
    const andre = demo?.data.team.find(member => member.name === 'André Lima');
    expect(barba?.image).toBe('/demo/barbearia/galeria-05.webp');
    expect(andre?.image).toBe('/demo/barbearia/servico-barba.webp');
    expect(barba?.image).not.toBe(andre?.image);
  });

  it('abre o agendamento com o serviço do cartão já escolhido', async () => {
    const user = userEvent.setup();
    render(<SiteView data={baseData} config={defaultConfig(baseData)} />);

    await user.click(screen.getByRole('button', { name: 'Agendar corte masculino' }));
    const frame = document.querySelector('iframe[title="Agendamento do estabelecimento"]');
    expect(frame).toHaveAttribute('src', expect.stringContaining('rebook=srv-1'));
    expect(screen.getAllByRole('link', { name: /Ver página do serviço/ }).length).toBeGreaterThan(0);
  });

  it('mostra o selo de depoimento fictício só na demonstração e omite pontinhos quando há uma avaliação', () => {
    const { rerender } = render(<SiteView data={baseData} config={defaultConfig(baseData)} />);
    expect(screen.queryByText('Depoimento fictício')).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Avaliações de clientes' })).not.toBeInTheDocument();

    rerender(<SiteView data={{ ...baseData, demo: true }} config={defaultConfig(baseData)} />);
    expect(screen.getByText('Depoimento fictício')).toBeInTheDocument();
  });

  it('monta o mosaico com a contagem total e devolve o foco ao fechar o lightbox', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteView data={baseData} config={defaultConfig(baseData)} />);
    const gallery = container.querySelector('.es-gallery');
    expect(gallery).toHaveAttribute('data-count', '2');
    expect(gallery).toHaveAttribute('data-mosaic', '2');

    const trigger = screen.getByRole('button', { name: 'Ampliar foto: Bancada iluminada' });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Fechar imagem' }));
    expect(document.querySelector('dialog.es-lightbox')).not.toHaveAttribute('open');
    expect(trigger).toHaveFocus();
  });

  it('mostra o selo em cada cartão quando a demonstração tem várias avaliações', () => {
    render(
      <SiteView
        data={{
          ...baseData,
          demo: true,
          reviews: [
            { id: 'rev-1', name: 'Bruno M.', rating: 5, comment: 'Pontual.' },
            { id: 'rev-2', name: 'André R.', rating: 5, comment: 'Navalha de verdade.' },
          ],
        }}
        config={defaultConfig(baseData)}
      />,
    );
    expect(screen.getAllByText('Depoimento fictício')).toHaveLength(2);
    expect(screen.getByRole('tablist', { name: 'Avaliações de clientes' })).toBeInTheDocument();
  });

  it('aplica data-font no elemento raiz conforme fontPairing ou padrão do estilo', () => {
    const { container, rerender } = render(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), preset: 'urban' }} />,
    );
    expect(container.querySelector('.establishment')).toHaveAttribute('data-font', 'modern');

    rerender(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), preset: 'salon', style: 'light' }} />,
    );
    expect(container.querySelector('.establishment')).toHaveAttribute('data-font', 'elegant');

    rerender(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), preset: 'salon', style: 'light', fontPairing: 'classic' }} />,
    );
    expect(container.querySelector('.establishment')).toHaveAttribute('data-font', 'classic');

    rerender(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), preset: 'urban', fontPairing: 'soft' }} />,
    );
    expect(container.querySelector('.establishment')).toHaveAttribute('data-font', 'soft');
  });

  it('aplica textColor personalizado em --es-ink e ajusta automaticamente contraste abaixo de 4.5:1', () => {
    const { container, rerender } = render(
      <SiteView
        data={baseData}
        config={{ ...defaultConfig(baseData), style: 'light', background: '#FFFFFF', textColor: '#2A1E17' }}
      />,
    );
    const root = () => container.querySelector('.establishment') as HTMLElement;
    expect(root().style.getPropertyValue('--es-ink').trim().toLowerCase()).toBe('#2a1e17');
    expect(contrastRatio('#FFFFFF', root().style.getPropertyValue('--es-ink').trim())).toBeGreaterThanOrEqual(4.5);

    rerender(
      <SiteView
        data={baseData}
        config={{ ...defaultConfig(baseData), style: 'dark', background: '#09090B', textColor: '#1F1F23' }}
      />,
    );
    const adjustedDarkInk = root().style.getPropertyValue('--es-ink').trim();
    expect(adjustedDarkInk.toLowerCase()).not.toBe('#1f1f23');
    expect(contrastRatio('#09090B', adjustedDarkInk)).toBeGreaterThanOrEqual(4.5);

    rerender(
      <SiteView
        data={baseData}
        config={{ ...defaultConfig(baseData), style: 'light', background: '#FBF7F0', textColor: '#EDE6DB' }}
      />,
    );
    const adjustedLightInk = root().style.getPropertyValue('--es-ink').trim();
    expect(adjustedLightInk.toLowerCase()).not.toBe('#ede6db');
    expect(contrastRatio('#FBF7F0', adjustedLightInk)).toBeGreaterThanOrEqual(4.5);
  });

  it('separa buttonColor e buttonTextColor de accent e preserva contraste em .es-close', () => {
    const { container, rerender } = render(
      <SiteView
        data={baseData}
        config={{
          ...defaultConfig(baseData),
          preset: 'salon',
          style: 'light',
          background: '#FFFFFF',
          accent: '#3F4E41',
          buttonColor: '#1E3A5F',
          buttonTextColor: '#FAF7F2',
        }}
      />,
    );
    const root = container.querySelector('.establishment') as HTMLElement;
    const accentBg = root.style.getPropertyValue('--es-accent').trim();
    const buttonBg = root.style.getPropertyValue('--es-button-bg').trim();
    const buttonFg = root.style.getPropertyValue('--es-button-fg').trim();

    expect(accentBg.toLowerCase()).toBe('#3f4e41');
    expect(buttonBg.toLowerCase()).toBe('#1e3a5f');
    expect(buttonFg.toLowerCase()).toBe('#faf7f2');
    expect(buttonBg.toLowerCase()).not.toBe(accentBg.toLowerCase());
    expect(contrastRatio(buttonBg, buttonFg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', buttonBg)).toBeGreaterThanOrEqual(4.5);

    const closeSection = container.querySelector('.es-close') as HTMLElement;
    expect(closeSection).not.toBeNull();
    expect(closeSection.style.getPropertyValue('--es-accent')).toBe('');
    expect(closeSection.style.getPropertyValue('--es-on-accent')).toBe('');

    rerender(
      <SiteView
        data={baseData}
        config={{
          ...defaultConfig(baseData),
          preset: 'editorial',
          style: 'light',
          background: '#FBF7F0',
          accent: '#3F4E41',
          buttonColor: '#F3D2B3',
          buttonTextColor: '#FFFFFF',
        }}
      />,
    );
    const headerAccent = root.style.getPropertyValue('--es-header-accent').trim();
    const headerFg = root.style.getPropertyValue('--es-on-header-accent').trim();
    const adjustedButtonBg = root.style.getPropertyValue('--es-button-bg').trim();
    const adjustedButtonFg = root.style.getPropertyValue('--es-button-fg').trim();
    expect(contrastRatio(adjustedButtonBg, adjustedButtonFg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#1C1714', headerAccent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(headerAccent, headerFg)).toBeGreaterThanOrEqual(4.5);
  });

  it('repassa query string completa (brand, brandFg, bg, ink, font e appearance) para o iframe de agendamento', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <SiteView
        data={baseData}
        config={{
          ...defaultConfig(baseData),
          preset: 'salon',
          style: 'light',
          fontPairing: 'classic',
          background: '#FBF7F0',
          textColor: '#241C18',
          accent: '#7A4B2A',
          buttonColor: '#1E3A5F',
          buttonTextColor: '#FFFFFF',
        }}
      />,
    );

    const stickyCta = document.querySelector('.es-sticky .es-button') as HTMLButtonElement;
    await user.click(stickyCta);

    const iframe = screen.getByTitle('Agendamento do estabelecimento');
    const src = iframe.getAttribute('src') || '';
    const query = new URLSearchParams(src.split('?')[1] || '');
    expect(query.get('embed')).toBe('site');
    expect(query.get('appearance')).toBe('light');
    expect(query.get('preset')).toBe('salon');
    expect(query.get('font')).toBe('classic');
    expect(query.get('bg')?.toLowerCase()).toBe('#fbf7f0');
    expect(query.get('ink')?.toLowerCase()).toBe('#241c18');
    expect(query.get('brand')?.toLowerCase()).toBe('#1e3a5f');
    expect(query.get('brandFg')?.toLowerCase()).toBe('#ffffff');

    rerender(
      <SiteView
        data={baseData}
        config={{
          ...defaultConfig(baseData),
          preset: 'urban',
          style: 'dark',
          fontPairing: 'soft',
          background: '#FAF6F0',
          accent: '#9A5628',
          buttonColor: '#2A4D3E',
          buttonTextColor: '#FFFFFF',
        }}
      />,
    );
    const updatedSrc = screen.getByTitle('Agendamento do estabelecimento').getAttribute('src') || '';
    const updatedQuery = new URLSearchParams(updatedSrc.split('?')[1] || '');
    expect(updatedQuery.get('appearance')).toBe('light');
    expect(updatedQuery.get('font')).toBe('soft');
    expect(updatedQuery.get('bg')?.toLowerCase()).toBe('#faf6f0');
    expect(updatedQuery.get('brand')?.toLowerCase()).toBe('#2a4d3e');
  });
});

describe('Presença orientada à visita', () => {
  it.each([undefined, 'srv-1'])('não oferece agendamento em modo presencial (%s)', (serviceId) => {
    const { container } = render(
      <SiteView
        data={baseData}
        serviceId={serviceId}
        config={{ ...defaultConfig(baseData), primaryAction: 'visit', ctaLabel: 'Reserve agora' }}
      />,
    );
    expect(container.querySelector('.es-header-cta')?.textContent).toContain('Como chegar');
    expect(container.querySelectorAll('button.es-button')).toSatisfy(
      (nodes: NodeListOf<Element>) =>
        !Array.from(nodes).some((node) => /Agendar|Reserve agora/.test(node.textContent || '')),
    );
    expect(container.querySelector('.es-footer-note')?.textContent ?? '').not.toMatch(/Agendamento/);
  });
  it('usa apenas WhatsApp válido como ação principal', () => {
    const { container } = render(
      <SiteView data={baseData} config={{ ...defaultConfig(baseData), primaryAction: 'whatsapp' }} />,
    );
    expect(container.querySelector('.es-header-cta a')?.getAttribute('href')).toMatch(/^https:\/\/wa.me\//);
  });
});

it('respeita o bloqueio de reservas mesmo com catálogo ativo', () => {
  const { container } = render(
    <SiteView data={{ ...baseData, bookingEnabled: false }} config={defaultConfig(baseData)} />,
  );
  expect(container.querySelector('.es-header-cta')?.textContent).toContain('Como chegar');
  expect(container.querySelector('.es-team-book')).toBeNull();
});

it.each([{ team: [] }, { services: [{ ...baseData.services[0], price: 0 }] }])(
  'evita agenda sem condições para reservar',
  (override) => {
    const { container } = render(<SiteView data={{ ...baseData, ...override }} config={defaultConfig(baseData)} />);
    expect(container.querySelector('.es-header-cta')?.textContent).toContain('Como chegar');
  },
);
it.each(['999999999', '00000000000'])('descarta telefone BR sem DDD ou inválido %s', (phone) => {
  const { container } = render(
    <SiteView data={{ ...baseData, phone }} config={{ ...defaultConfig(baseData), primaryAction: 'whatsapp' }} />,
  );
  expect(container.querySelector('a[href^="https://wa.me/"]')).toBeNull();
});

it('oferta sem serviço válido mantém acesso ao catálogo sem pré-seleção', () => {
  const { container } = render(
    <SiteView
      data={baseData}
      config={{
        ...defaultConfig(baseData),
        offer: { enabled: true, title: 'Corte', condition: 'Teste', serviceId: 'removed' },
      }}
    />,
  );
  expect(container.querySelector('.es-header-cta button')).toBeInTheDocument();
});

it('não exibe rota sem alvo quando o serviço saiu do catálogo', () => {
  const { container } = render(
    <SiteView data={baseData} serviceId="removed" config={{ ...defaultConfig(baseData), primaryAction: 'visit' }} />,
  );
  expect(container.querySelector('.es-header-cta button')).toBeNull();
});

const publicSite = vi.hoisted(() => ({
  rpc: vi.fn(),
  subscribe: vi.fn(),
}));
vi.mock('../../lib/supabase', () => ({ supabase: { rpc: publicSite.rpc, auth: { onAuthStateChange: publicSite.subscribe } } }));

describe('Presença • entrada pública e estatísticas opcionais', () => {
  const send = vi.fn<typeof fetch>();
  const payloads = () => send.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
  const choose = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  const click = (selector: string) => fireEvent.click(document.querySelector(selector)!);
  async function open(path = '/site/corte-fino', data: SiteData | null = baseData) {
    const responses: Record<string, unknown> = data ? {
      get_public_establishment_site: { config: data.config, booking_enabled: data.bookingEnabled },
      get_public_profile_by_slug: {
        id: data.id, business_slug: data.slug, business_name: data.name, address_street: data.address,
        phone: data.phone, instagram_handle: data.instagram,
      },
      get_public_services_catalog: data.services.map(item => ({ ...item, duration_minutes: item.duration })),
      get_public_team_catalog: data.team.map(item => ({ ...item, active: true })),
      get_public_membership_plans: data.clubPlans?.map(item => ({ ...item, price_cents: item.priceCents })),
    } : {};
    publicSite.rpc.mockImplementation(async (name: string) => ({ data: responses[name] || null, error: null }));
    window.history.replaceState(null, '', '/#' + path);
    const view = render(
      <React.StrictMode>
        <HashRouter>
          <Routes>
            <Route path="/site/:slug" element={<EstablishmentSite />} />
            <Route path="/site/:slug/servico/:serviceId" element={<EstablishmentSite />} />
          </Routes>
        </HashRouter>
      </React.StrictMode>,
    );
    if (data) await screen.findByRole('main');
    else await screen.findByText('Este site ainda não está disponível.');
    return view;
  }

  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    vi.stubGlobal('fetch', send.mockReset().mockImplementation(async () => new Response('true')));
    publicSite.subscribe.mockImplementation(listener => {
      listener('INITIAL_SESSION', null);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('não mede antes da escolha ou na recusa, mantém a reserva e leva apenas a marca válida entre páginas', async () => {
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    await open('/site/corte-fino?origem=instagram&nome=teste');
    expect(document.querySelector('a[href*="/servico/srv-1"]')).toHaveAttribute('href', '/#/site/corte-fino/servico/srv-1?origem=instagram');
    choose('Recusar');
    click('.es-sticky button');
    expect(screen.getByTitle('Agendamento do estabelecimento')).toHaveAttribute('src', expect.stringContaining('origem=instagram'));
    expect(storage).not.toHaveBeenCalled();
    storage.mockRestore();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ['?origem=google', 'google'], ['?origem=qr', 'qr'], ['?origem=other', 'other'],
    ['?origem=InStAgRaM', 'instagram'], ['?origem=teste%40example.invalid', 'unknown'],
    ['?origem=qr&origem=google', 'unknown'], ['', 'unknown'],
  ])('limita a marca %s e envia só os quatro campos sem sessão nem referenciador', async (query, source) => {
    sessionStorage.setItem('agendix:presence:origin:corte-fino', 'qr');
    await open('/site/corte-fino/servico/srv-1' + query);
    expect(send).not.toHaveBeenCalled();
    choose('Permitir');
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    const [url, options] = send.mock.calls[0];
    expect(url).toBe(import.meta.env.VITE_SUPABASE_URL + '/rest/v1/rpc/record_presence_event');
    expect(options).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', keepalive: true });
    const headers = new Headers(options?.headers);
    expect(headers.get('apikey')).toBe(import.meta.env.VITE_SUPABASE_ANON_KEY);
    expect(headers.has('authorization')).toBe(false);
    expect(payloads()).toEqual([{
      p_kind: 'view', p_slug: 'corte-fino', p_source: source,
      p_view: expect.stringMatching(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/),
    }]);
    click('.es-sticky button');
    const sourceInCore = ['other', 'unknown'].includes(source) ? 'site' : source;
    expect(screen.getByTitle('Agendamento do estabelecimento')).toHaveAttribute('src', expect.stringContaining('origem=' + sourceInCore));
  });

  it('não bloqueia o botão enquanto aguarda a abertura e deduplica o clique entre CTAs', async () => {
    let acknowledge!: (value: Response) => void;
    send.mockImplementationOnce(() => new Promise(resolve => { acknowledge = resolve; }));
    await open();
    choose('Permitir');
    click('.es-hero-actions button');
    expect(screen.getByTitle('Agendamento do estabelecimento')).toBeInTheDocument();
    click('.es-booking-dialog .es-dialog-close');
    click('.es-sticky button');
    expect(send).toHaveBeenCalledOnce();
    acknowledge(new Response('true'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(payloads()[1]).toEqual({ ...payloads()[0], p_kind: 'booking' });
  });

  it('separa a saída para a rota do deslocamento na página e deduplica WhatsApp', async () => {
    const scroll = vi.fn();
    await open('/site/corte-fino', { ...baseData, bookingEnabled: false });
    document.querySelector<HTMLElement>('#location')!.scrollIntoView = scroll;
    choose('Permitir');
    click('.es-sticky button');
    expect(scroll).toHaveBeenCalled();
    click('.es-location-actions a.es-button');
    click('.es-hero-actions a.es-ghost');
    click('.es-location-actions a.es-ghost');
    await waitFor(() => expect(payloads().map(p => p.p_kind)).toEqual(['view', 'directions', 'whatsapp']));
  });

  it('uma falha transitória repete o mesmo nonce uma vez, sem repetir recusas do servidor', async () => {
    send.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(new Response('false'));
    await open();
    choose('Permitir');
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    click('.es-sticky button');
    await act(async () => {});
    expect(payloads()).toEqual([payloads()[0], payloads()[0]]);
  });

  it('a revogação cancela o envio pendente e os cliques seguintes, sem recriar a abertura', async () => {
    let acknowledge!: (value: Response) => void;
    send.mockImplementationOnce(() => new Promise(resolve => { acknowledge = resolve; }));
    await open();
    choose('Recusar');
    choose('Alterar escolha');
    choose('Permitir');
    click('.es-hero-actions a.es-ghost');
    choose('Revogar');
    expect(send.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => acknowledge(new Response('true')));
    click('.es-sticky button');
    expect(send).toHaveBeenCalledOnce();
  });

  it('aguarda visibilidade e cria outro nonce só quando a nova página é autorizada', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await open('/site/corte-fino?origem=google');
    choose('Permitir');
    expect(send).not.toHaveBeenCalled();
    visibility.mockReturnValue('visible');
    visibility.mockRestore();
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(document, new Event('visibilitychange'));
    expect(send).toHaveBeenCalledOnce();
    window.location.hash = '#/site/corte-fino/servico/srv-2?origem=google';
    await screen.findByRole('heading', { name: 'Barba completa', level: 1 });
    expect(send).toHaveBeenCalledOnce();
    expect(document.querySelector('.es-breadcrumb a')).toHaveAttribute('href', '/#/site/corte-fino?origem=google');
    choose('Permitir');
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(payloads()[1].p_view).not.toBe(payloads()[0].p_view);
  });

  it('bloqueia sessão desconhecida ou autenticada, inclusive se o login acontecer depois', async () => {
    publicSite.subscribe.mockImplementation(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }));
    await open();
    expect(screen.queryByText('Permitir')).toBeNull();
    const auth = publicSite.subscribe.mock.calls.at(-1)![0];
    act(() => auth('INITIAL_SESSION', {}));
    expect(screen.queryByText('Permitir')).toBeNull();
    act(() => auth('SIGNED_OUT', null));
    choose('Permitir');
    act(() => auth('SIGNED_IN', {}));
    click('.es-sticky button');
    await act(async () => {});
    expect(screen.queryByText('Revogar')).toBeNull();
    expect(send).toHaveBeenCalledOnce();
  });

  it.each([{ globalPrivacyControl: true }, { doNotTrack: '1' }])('respeita sinal do navegador %j', async preference => {
    vi.stubGlobal('navigator', { ...navigator, ...preference });
    await open();
    expect(screen.queryByText('Permitir')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('não mede prévia, demo ou serviço inexistente', async () => {
    const preview = render(<SiteView data={baseData} config={defaultConfig(baseData)} preview />);
    expect(screen.queryByText('Permitir')).toBeNull();
    preview.unmount();
    const demo = await open('/site/demo-corte-fino');
    expect(screen.queryByText('Permitir')).toBeNull();
    demo.unmount();
    await open('/site/corte-fino/servico/ausente');
    expect(screen.queryByText('Permitir')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('preserva o teste do dono sem reserva, contato, mapa externo ou captura', async () => {
    const { container } = await open('/site/corte-fino?teste=1');
    expect(screen.getByText('Modo de teste')).toBeInTheDocument();
    expect(screen.queryByText('Permitir')).toBeNull();
    expect(container.querySelector('a[href*="/servico/srv-1"]')).toHaveAttribute('href', '/#/site/corte-fino/servico/srv-1?teste=1');
    expect(container.querySelector('a[href^="http"], a[href^="tel:"], a[href*="/clube/"]')).toBeNull();
    click('.es-sticky button');
    expect(screen.getByText(/Teste sem reserva/)).toBeInTheDocument();
    click('.es-location-actions .es-button');
    expect(screen.getByText(/Teste sem abrir a rota/)).toBeInTheDocument();
    click('.es-hero-actions .es-ghost');
    expect(screen.getByText(/Teste sem abrir o WhatsApp/)).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });

  it('no teste de site despublicado não encaminha à agenda real', async () => {
    await open('/site/corte-fino?teste=1', null);
    expect(screen.queryByRole('link', { name: 'Ir para o agendamento' })).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
