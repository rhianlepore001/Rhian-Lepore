import { demoPath, isDemoMode } from '../lib/demo/mode';

export function publicBookingHref(path: string): string {
  return `/#${isDemoMode() ? demoPath(path) : path}`;
}

export function buildPublicBookingLink(slug: string, origin: string = window.location.origin): string {
  return `${origin}${publicBookingHref(`/book/${slug}`)}`;
}
