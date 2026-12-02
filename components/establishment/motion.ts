import { useEffect, useState } from 'react';

export const IOS_SPRING_EASING =
  'linear(0, 0.011 1%, 0.044 2.1%, 0.171 4.5%, 0.562 10.6%, 0.802 15.3%, 0.942 19.6%, 1.012 23.7%, 1.036 27.6%, 1.036 32.3%, 1.019 40.5%, 1.004 51.3%, 0.999 63.4%, 1)';

export const CAROUSEL_SPRING_EASING =
  'linear(0, 0.01 1%, 0.04 2.2%, 0.155 4.6%, 0.525 10.9%, 0.772 15.8%, 0.924 20.5%, 1.003 25%, 1.028 29.4%, 1.026 34.8%, 1.012 43.4%, 1.002 55.2%, 0.999 69%, 1)';

export const CAROUSEL_FALLBACK_WIDTH = 360;

export type CarouselKind = 'service' | 'review';

export interface CarouselMetrics {
  cardWidth: number;
  gap: number;
  inset: number;
  step: number;
  minX: number;
}

export function carouselMetrics(kind: CarouselKind, viewportWidth: number, count: number): CarouselMetrics {
  const viewport = Math.max(1, Math.round(viewportWidth));
  const desktop = viewport >= 900;
  const inset = viewport >= 768 ? 40 : 20;
  const gap = desktop ? 20 : 12;
  let cardWidth: number;

  if (count <= 1) {
    cardWidth = Math.max(0, viewport - inset * 2);
  } else if (desktop && kind === 'review') {
    cardWidth = Math.max(220, Math.floor((viewport - inset * 2 - gap * 2) / 3));
  } else if (desktop) {
    const inner = viewport - inset * 2;
    const preferred = Math.round(inner * 0.42);
    const maxByPeek = inner - gap - 120;
    cardWidth = Math.max(300, Math.min(480, preferred, maxByPeek));
  } else {
    const ratio = kind === 'review' ? 0.785 : 0.81;
    const target = Math.round(viewport * ratio);
    const maxForPeek = viewport - inset - gap - 32;
    cardWidth = Math.max(0, Math.min(target, maxForPeek));
  }

  const step = cardWidth + gap;
  const total = count * cardWidth + Math.max(0, count - 1) * gap + inset * 2;
  const minX = Math.min(0, viewport - total);
  return { cardWidth, gap, inset, step, minX };
}

export function snapTranslate(index: number, metrics: CarouselMetrics, count: number): number {
  if (count <= 1) return 0;
  return Math.max(metrics.minX, Math.min(0, -(index * metrics.step)));
}

export function carouselEdges(index: number, metrics: CarouselMetrics, count: number): { atStart: boolean; atEnd: boolean } {
  if (count <= 1) return { atStart: true, atEnd: true };
  const current = snapTranslate(index, metrics, count);
  const prev = snapTranslate(Math.max(0, index - 1), metrics, count);
  const next = snapTranslate(Math.min(count - 1, index + 1), metrics, count);
  return {
    atStart: index <= 0 || Math.abs(current - prev) < 8,
    atEnd: index >= count - 1 || Math.abs(current - next) < 8,
  };
}

export function rubberBand(raw: number, minX: number): number {
  if (raw > 0) return raw * 0.22;
  if (raw < minX) return minX + (raw - minX) * 0.22;
  return raw;
}

export function projectCarouselIndex(input: {
  translateX: number;
  velocityX: number;
  step: number;
  count: number;
  activeIndex: number;
  totalDx: number;
}): number {
  const { translateX, velocityX, step, count, activeIndex, totalDx } = input;
  if (count <= 1 || step <= 0) return 0;
  const projected = translateX + velocityX * 150;
  let target = Math.round(-projected / step);
  if (target === activeIndex) {
    if (totalDx < -40 || velocityX < -0.32) target = activeIndex + 1;
    else if (totalDx > 40 || velocityX > 0.32) target = activeIndex - 1;
  }
  return Math.max(0, Math.min(count - 1, target));
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}
