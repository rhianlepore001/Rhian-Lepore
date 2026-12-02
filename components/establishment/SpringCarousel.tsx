import React, { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import {
  CAROUSEL_FALLBACK_WIDTH,
  carouselEdges,
  projectCarouselIndex,
  rubberBand,
  snapTranslate,
  usePrefersReducedMotion,
  type CarouselMetrics,
} from './motion';

export interface CarouselNavState {
  index: number;
  atStart: boolean;
  atEnd: boolean;
  count: number;
}

export interface SpringCarouselHandle {
  go: (delta: number) => void;
}

interface SpringCarouselProps {
  label: string;
  count: number;
  resetKey?: string;
  metrics: (viewportWidth: number, count: number) => CarouselMetrics;
  dotLabel: (index: number) => string;
  liveLabel: (index: number, count: number) => string;
  getKey?: (index: number) => string;
  onState?: (state: CarouselNavState) => void;
  className?: string;
  children: (index: number, active: boolean) => React.ReactNode;
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return target instanceof Element && Boolean(target.closest('button, a, input, textarea, select, label'));
}

export const SpringCarousel = React.forwardRef<SpringCarouselHandle, SpringCarouselProps>(function SpringCarousel(
  { label, count, resetKey = '', metrics: metricsFor, dotLabel, liveLabel, getKey, onState, className, children },
  ref,
) {
  const reduced = usePrefersReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const nativeRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const activeRef = useRef(0);
  const countRef = useRef(count);
  const reducedRef = useRef(reduced);
  const onStateRef = useRef(onState);
  const goToRef = useRef<(next: number, source: 'dot' | 'move') => void>(() => {});
  const navKeyRef = useRef('');
  const dragRef = useRef({
    pointerId: null as number | null,
    startX: 0,
    startY: 0,
    startTranslate: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    axis: 'none' as 'none' | 'x' | 'y',
    moved: false,
  });

  const width = viewportWidth > 0 ? viewportWidth : CAROUSEL_FALLBACK_WIDTH;
  const metrics = metricsFor(width, count);
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  countRef.current = count;
  reducedRef.current = reduced;
  onStateRef.current = onState;

  const jumpTo = (x: number) => {
    const node = trackRef.current;
    if (!node) return;
    node.style.transition = 'none';
    node.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  const animateTo = (x: number) => {
    const node = trackRef.current;
    if (!node) return;
    node.style.transition = 'none';
    node.getBoundingClientRect();
    node.style.transition = '';
    node.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  const goTo = (next: number, source: 'dot' | 'move') => {
    if (countRef.current <= 0) return;
    const clamped = Math.max(0, Math.min(countRef.current - 1, next));
    const current = activeRef.current;
    const currentMetrics = metricsRef.current;
    const samePlace =
      Math.abs(snapTranslate(clamped, currentMetrics, countRef.current) - snapTranslate(current, currentMetrics, countRef.current)) < 8;
    if (source === 'move' && samePlace) {
      if (!reducedRef.current) animateTo(snapTranslate(current, currentMetrics, countRef.current));
      return;
    }
    activeRef.current = clamped;
    setActiveIndex(clamped);
    if (reducedRef.current) {
      nativeRef.current?.scrollTo({ left: clamped * currentMetrics.step, behavior: 'auto' });
      return;
    }
    trackRef.current?.removeAttribute('data-dragging');
    animateTo(snapTranslate(clamped, currentMetrics, countRef.current));
  };
  goToRef.current = goTo;

  useImperativeHandle(ref, () => ({
    go(delta: number) {
      goToRef.current(activeRef.current + delta, 'move');
    },
  }), []);

  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node) return;
    const read = () => {
      const next = node.clientWidth || node.getBoundingClientRect().width;
      if (next > 0) setViewportWidth(Math.round(next));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    activeRef.current = 0;
    setActiveIndex(0);
    if (nativeRef.current) nativeRef.current.scrollLeft = 0;
    jumpTo(0);
  }, [resetKey]);

  useEffect(() => {
    if (activeIndex < count) return;
    activeRef.current = 0;
    setActiveIndex(0);
    jumpTo(0);
  }, [activeIndex, count]);

  useEffect(() => {
    const edges = carouselEdges(activeIndex, metricsRef.current, count);
    const key = `${activeIndex}:${count}:${edges.atStart}:${edges.atEnd}`;
    if (navKeyRef.current === key) return;
    navKeyRef.current = key;
    onStateRef.current?.({ index: activeIndex, count, ...edges });
  }, [activeIndex, count, viewportWidth]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goTo(activeRef.current + 1, 'move');
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goTo(activeRef.current - 1, 'move');
    } else if (event.key === 'Home') {
      event.preventDefault();
      goTo(0, 'move');
    } else if (event.key === 'End') {
      event.preventDefault();
      goTo(count - 1, 'move');
    }
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1 || reduced || isInteractiveTarget(event.target)) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTranslate: snapTranslate(activeRef.current, metricsRef.current, count),
      lastX: event.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      axis: 'none',
      moved: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.axis === 'none') {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) + 3) {
        drag.axis = 'x';
        drag.moved = true;
        trackRef.current?.setAttribute('data-dragging', 'true');
        setDragging(true);
        try {
          event.currentTarget.setPointerCapture?.(event.pointerId);
        } catch {
          // o ponteiro pode ter sido cancelado
        }
      } else if (Math.abs(dy) > 6) {
        drag.axis = 'y';
        return;
      } else {
        return;
      }
    }
    if (drag.axis !== 'x') return;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    drag.velocityX = (event.clientX - drag.lastX) / dt;
    drag.lastX = event.clientX;
    drag.lastTime = now;
    const currentMetrics = metricsRef.current;
    jumpTo(rubberBand(drag.startTranslate + dx, currentMetrics.minX));
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;
    const wasHorizontal = drag.axis === 'x';
    const totalDx = event.clientX - drag.startX;
    const velocityX = drag.velocityX;
    drag.pointerId = null;
    drag.axis = 'none';
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // a captura já pode ter sido solta
    }
    if (!wasHorizontal) return;
    trackRef.current?.setAttribute('data-dragging', 'false');
    setDragging(false);
    const currentMetrics = metricsRef.current;
    const translateX = rubberBand(drag.startTranslate + totalDx, currentMetrics.minX);
    const target = projectCarouselIndex({
      translateX,
      velocityX,
      step: currentMetrics.step,
      count,
      activeIndex: activeRef.current,
      totalDx,
    });
    goTo(target, 'move');
  };

  const onNativeScroll = () => {
    const node = nativeRef.current;
    const currentMetrics = metricsRef.current;
    if (!node || currentMetrics.step <= 0) return;
    const next = Math.max(0, Math.min(countRef.current - 1, Math.round(node.scrollLeft / currentMetrics.step)));
    if (next !== activeRef.current) {
      activeRef.current = next;
      setActiveIndex(next);
    }
  };

  if (count <= 0) return null;

  const overflows = metrics.minX < -1;
  const slides = Array.from({ length: count }, (_, index) => {
    const active = !overflows || index === activeIndex;
    return (
      <div
        key={getKey?.(index) ?? String(index)}
        className="es-carousel-slide"
        role="group"
        aria-roledescription="slide"
        aria-label={`${index + 1} de ${count}`}
        data-active={active ? 'true' : 'false'}
        style={{ width: `${metrics.cardWidth}px` }}
        onClick={event => {
          if (dragRef.current.moved) {
            dragRef.current.moved = false;
            return;
          }
          if (isInteractiveTarget(event.target)) return;
          goTo(index, 'dot');
        }}
      >
        {children(index, index === activeIndex)}
      </div>
    );
  });

  const trackStyle: React.CSSProperties = {
    gap: `${metrics.gap}px`,
    paddingLeft: `${metrics.inset}px`,
    paddingRight: `${metrics.inset}px`,
    touchAction: 'pan-y',
  };

  return (
    <div
      className={`es-carousel${className ? ` ${className}` : ''}`}
      data-motion={reduced ? 'native' : 'spring'}
      data-count={count}
      onKeyDown={onKeyDown}
    >
      <div
        ref={viewportRef}
        className="es-carousel-viewport"
        role="group"
        aria-roledescription="carrossel"
        aria-label={label}
        tabIndex={0}
      >
        <span className="es-sr" aria-live="polite">
          {liveLabel(activeIndex, count)}
        </span>
        {reduced ? (
          <div
            ref={nativeRef}
            className="es-carousel-native"
            onScroll={onNativeScroll}
            style={{ ...trackStyle, scrollPaddingLeft: `${metrics.inset}px`, scrollPaddingRight: `${metrics.inset}px` }}
          >
            {slides}
          </div>
        ) : (
          <div
            ref={trackRef}
            className="es-carousel-track"
            data-dragging={dragging ? 'true' : 'false'}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            style={trackStyle}
          >
            {slides}
          </div>
        )}
      </div>
      {count > 1 && (
        <div className="es-carousel-dots" role="tablist" aria-label={label}>
          {Array.from({ length: count }, (_, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={getKey?.(index) ?? index}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                aria-label={dotLabel(index)}
                onClick={() => goTo(index, 'dot')}
              >
                <span className="es-carousel-dot" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
