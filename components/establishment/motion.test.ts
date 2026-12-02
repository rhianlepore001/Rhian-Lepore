import { describe, expect, it } from 'vitest';
import {
  carouselEdges,
  carouselMetrics,
  projectCarouselIndex,
  rubberBand,
  snapTranslate,
} from './motion';

function peek(viewport: number, metrics: ReturnType<typeof carouselMetrics>) {
  return viewport - (metrics.inset + metrics.cardWidth + metrics.gap);
}

describe('carouselMetrics', () => {
  it('deixa a próxima avaliação espiando entre 24 e 80 px em 320 e 390', () => {
    for (const viewport of [320, 390]) {
      const metrics = carouselMetrics('review', viewport, 3);
      expect(metrics.cardWidth / viewport).toBeGreaterThanOrEqual(0.75);
      expect(metrics.cardWidth / viewport).toBeLessThanOrEqual(0.88);
      const visible = peek(viewport, metrics);
      expect(visible).toBeGreaterThanOrEqual(24);
      expect(visible).toBeLessThanOrEqual(80);
    }
  });

  it('mantém o cartão de serviço grande, com a próxima espiando', () => {
    const metrics = carouselMetrics('service', 390, 3);
    expect(metrics.cardWidth).toBeGreaterThanOrEqual(300);
    const visible = peek(390, metrics);
    expect(visible).toBeGreaterThanOrEqual(24);
    expect(visible).toBeLessThanOrEqual(80);
  });

  it('encaixa três avaliações na faixa de 1280 e desativa o avanço', () => {
    const viewport = 1280;
    const metrics = carouselMetrics('review', viewport, 3);
    const used = metrics.inset * 2 + metrics.cardWidth * 3 + metrics.gap * 2;
    expect(used).toBeLessThanOrEqual(viewport);
    expect(carouselEdges(0, metrics, 3)).toEqual({ atStart: true, atEnd: true });
    expect(Math.abs(snapTranslate(1, metrics, 3) - snapTranslate(0, metrics, 3))).toBeLessThan(8);
  });

  it('mantém o serviço largo no desktop com pelo menos 120 px da próxima', () => {
    const viewport = 1280;
    const metrics = carouselMetrics('service', viewport, 4);
    expect(metrics.cardWidth).toBeGreaterThanOrEqual(360);
    expect(metrics.cardWidth).toBeLessThanOrEqual(480);
    expect(peek(viewport, metrics)).toBeGreaterThanOrEqual(120);
  });

  it('um único item ocupa a faixa sem deslizar', () => {
    const metrics = carouselMetrics('review', 390, 1);
    expect(metrics.cardWidth).toBe(350);
    expect(snapTranslate(0, metrics, 1)).toBe(0);
    expect(carouselEdges(0, metrics, 1)).toEqual({ atStart: true, atEnd: true });
  });
});

describe('rubberBand e projeção', () => {
  it('segura o arraste além da borda', () => {
    expect(rubberBand(100, -400)).toBeCloseTo(22);
    expect(rubberBand(-500, -400)).toBeCloseTo(-422);
    expect(rubberBand(-100, -400)).toBe(-100);
  });

  it('avança no flick curto e recua no arraste longo', () => {
    expect(projectCarouselIndex({
      translateX: -10,
      velocityX: -0.4,
      step: 300,
      count: 3,
      activeIndex: 0,
      totalDx: -10,
    })).toBe(1);
    expect(projectCarouselIndex({
      translateX: -20,
      velocityX: 0.5,
      step: 300,
      count: 3,
      activeIndex: 1,
      totalDx: 50,
    })).toBe(0);
  });
});
