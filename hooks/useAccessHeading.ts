import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export function useAccessHeading() {
  const heading = useRef<HTMLHeadingElement>(null);
  const { key } = useLocation();

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const root = document.scrollingElement ?? document.documentElement;
    root.scrollTop = 0;
  }, [key]);

  return heading;
}
