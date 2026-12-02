import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SpringCarousel } from './SpringCarousel';
import { carouselMetrics } from './motion';

function renderCarousel(count = 3) {
  return render(
    <SpringCarousel
      label="Avaliações de clientes"
      count={count}
      metrics={(viewport, total) => carouselMetrics('review', viewport, total)}
      dotLabel={index => `Avaliação ${index + 1} de ${count}`}
      liveLabel={(index, total) => `Avaliação ${index + 1} de ${total}`}
    >
      {index => <p>Depoimento {index + 1}</p>}
    </SpringCarousel>,
  );
}

const originalMatchMedia = window.matchMedia;

afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('SpringCarousel', () => {
  it('expõe carrossel, slides e pontinhos, e troca o ativo no clique', () => {
    renderCarousel(3);
    const root = document.querySelector('.es-carousel');
    expect(root).toHaveAttribute('data-motion', 'spring');
    expect(screen.getByRole('group', { name: 'Avaliações de clientes' })).toHaveAttribute('aria-roledescription', 'carrossel');
    expect(screen.getByRole('group', { name: '2 de 3' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Avaliação 1 de 3' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('tab', { name: 'Avaliação 2 de 3' }));
    expect(screen.getByRole('tab', { name: 'Avaliação 2 de 3' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('group', { name: '2 de 3' })).toHaveAttribute('data-active', 'true');
  });

  it('avança com a seta direita a partir do grupo', () => {
    renderCarousel(3);
    fireEvent.keyDown(document.querySelector('.es-carousel')!, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Avaliação 2 de 3' })).toHaveAttribute('aria-selected', 'true');
  });

  it('um único item não mostra pontinhos', () => {
    renderCarousel(1);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('Depoimento 1')).toBeInTheDocument();
  });

  it('com movimento reduzido usa rolagem nativa e o pontinho ainda troca o slide', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: String(query).includes('reduce'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    renderCarousel(3);
    const root = document.querySelector('.es-carousel');
    expect(root).toHaveAttribute('data-motion', 'native');
    const scroller = document.querySelector('.es-carousel-native') as HTMLElement;
    expect(scroller).not.toBeNull();
    expect(document.querySelector('.es-carousel-track')).toBeNull();
    const scrollTo = vi.fn();
    scroller.scrollTo = scrollTo;

    fireEvent.click(screen.getByRole('tab', { name: 'Avaliação 3 de 3' }));
    expect(screen.getByRole('tab', { name: 'Avaliação 3 de 3' })).toHaveAttribute('aria-selected', 'true');
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
    expect(scrollTo.mock.calls[0][0].left).toBeGreaterThan(0);
  });
});
