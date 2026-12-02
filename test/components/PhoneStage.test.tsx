import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PhoneStage } from '../../components/landing/PhoneStage';

const media = (matches: boolean) => (query: string) => ({
  matches,
  media: query,
  onchange: null,
  addListener: vi.fn(),
  removeListener: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
}) as unknown as MediaQueryList;

describe('vídeo do site na landing', () => {
  afterEach(() => {
    vi.mocked(window.matchMedia).mockImplementation(media(false));
  });

  it('mostra o pôster e não carrega o vídeo quando o movimento é reduzido', () => {
    vi.mocked(window.matchMedia).mockImplementation((query: string) => media(String(query).includes('prefers-reduced-motion'))(query));
    const { container } = render(
      <PhoneStage
        src="/landing/phone-barber-site.webp"
        alt="Site do AgendiX com dados fictícios de Barbearia Corte Fino"
        videoSrc="/landing/demo-site-barber.mp4"
      />,
    );
    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('poster', '/landing/phone-barber-site.webp');
    expect(video).toHaveAttribute('muted');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('loop');
    expect(video?.hasAttribute('autoplay')).toBe(false);
    expect(video?.getAttribute('src')).toBeNull();
  });

  it('marca autoplay mudo em loop quando o movimento é permitido', () => {
    vi.mocked(window.matchMedia).mockImplementation(media(false));
    const { container } = render(
      <PhoneStage
        src="/landing/phone-beauty-site.webp"
        alt="Site do AgendiX com dados fictícios de Studio Aurora"
        videoSrc="/landing/demo-site-beauty.mp4"
      />,
    );
    const video = container.querySelector('video');
    expect(video).toHaveAttribute('autoplay');
    expect(video).toHaveAttribute('muted');
    expect(video).toHaveAttribute('loop');
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('poster', '/landing/phone-beauty-site.webp');
  });
});
