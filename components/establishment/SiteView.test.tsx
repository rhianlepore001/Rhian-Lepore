import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SiteView } from './SiteView';
import { defaultConfig, type SiteConfig, type SiteData } from '../../lib/establishment/model';
import { getDemoSite } from '../../lib/establishment/demos';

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
    expect(screen.getByText('Agendamento online com confirmação rápida')).toBeInTheDocument();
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

    const mapIframe = screen.getByTitle('Mapa com a localização de Corte Fino');
    expect(mapIframe).toHaveAttribute('src', 'https://www.google.com/maps?q=-23.5649%2C-46.6519&hl=pt-BR&z=16&output=embed');
    expect(mapIframe).toHaveAttribute('loading', 'lazy');
    expect(mapIframe).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');

    const mapBox = container.querySelector('.es-map-embed')!;
    expect(mapBox).not.toHaveAttribute('data-interactive', 'true');
    const toggleBtn = screen.getByRole('button', { name: 'Explorar mapa' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggleBtn);
    expect(mapBox).toHaveAttribute('data-interactive', 'true');
    expect(screen.getByRole('button', { name: 'Bloquear mapa' })).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Av. Paulista, 1000 — Bela Vista, São Paulo')).toBeInTheDocument();
    expect(screen.getByText(/Próximo ao metrô Trianon-Masp/)).toBeInTheDocument();
    const directions = screen.getByRole('link', { name: 'Como chegar' });
    expect(directions).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=-23.5649,-46.6519');
    expect(container.textContent?.toLowerCase()).not.toContain('agendix');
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

    await new Promise(resolve => setTimeout(resolve, 220));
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
});
