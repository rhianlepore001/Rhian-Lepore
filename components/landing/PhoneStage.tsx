import React, { useEffect, useRef, useState } from 'react';

export type PhoneMode = 'bare' | 'frame';

interface Shot {
  src: string;
  alt: string;
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function PhoneStage({
  src,
  alt,
  mode = 'bare',
  eager = false,
  videoSrc,
  captureWidth = 330,
}: {
  src: string;
  alt: string;
  mode?: PhoneMode;
  eager?: boolean;
  videoSrc?: string;
  captureWidth?: number;
}) {
  const [shot, setShot] = useState<{ current: Shot; previous: Shot | null; tick: number }>({ current: { src, alt }, previous: null, tick: 0 });
  const timer = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  if (src !== shot.current.src || alt !== shot.current.alt) {
    setShot({
      current: { src, alt },
      previous: src !== shot.current.src && !reducedMotion() ? shot.current : null,
      tick: shot.tick + 1,
    });
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const drop = () => {
      if (!media.matches) return;
      setShot(value => (value.previous ? { ...value, previous: null } : value));
    };
    drop();
    media.addEventListener('change', drop);
    return () => media.removeEventListener('change', drop);
  }, []);

  useEffect(() => {
    if (!shot.previous) return undefined;
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setShot(value => ({ ...value, previous: null }));
      timer.current = null;
    }, 500);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [shot.tick, shot.previous]);

  useEffect(() => {
    const node = videoRef.current;
    if (!node || !videoSrc || reducedMotion()) return undefined;
    const play = () => {
      if (node.getAttribute('src') !== videoSrc) node.src = videoSrc;
      node.play().catch(() => undefined);
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) play();
      else node.pause();
    }, { rootMargin: '280px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [videoSrc]);

  const animating = Boolean(shot.previous) && !videoSrc;
  const allowMotion = !reducedMotion();

  return (
    <div className="landing-phone" data-mode={mode}>
      {mode === 'frame' ? <span className="landing-phone-island" aria-hidden="true" /> : null}
      <div className="landing-phone-screen">
        <div key={animating ? `curr-${shot.tick}` : 'curr'} className={animating ? 'agx-ios-push-in' : 'landing-phone-current'}>
          {videoSrc ? (
            <video
              ref={node => {
                videoRef.current = node;
                node?.setAttribute('muted', '');
              }}
              autoPlay={allowMotion}
              muted
              playsInline
              loop
              poster={src}
              preload="none"
              aria-label={alt}
            />
          ) : (
            <img
              src={shot.current.src}
              alt={shot.current.alt}
              width={990}
              height={2016}
              data-capture-width={captureWidth}
              decoding={eager ? 'sync' : 'async'}
              loading={eager ? 'eager' : 'lazy'}
              fetchPriority={eager ? 'high' : 'auto'}
            />
          )}
        </div>
        {animating ? (
          <div key={`prev-${shot.tick}`} className="agx-ios-push-out" aria-hidden="true">
            <img src={shot.previous?.src} alt="" />
            <span className="agx-ios-push-scrim" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
