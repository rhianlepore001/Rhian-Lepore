import { acceptsBrowserHost } from './supabase/functions/_shared/presenceOrigins';
import { isAuthCallbackLocation } from './utils/authBootGuard';
import { isDemoMode } from './lib/demo/mode';
import { captureRecoveryCallback } from './utils/authRecoveryLink';
import { captureEmailConfirmationCallback } from './utils/authConfirmationLink';

if (!acceptsBrowserHost(window.location.hostname, import.meta.env.VITE_SUPABASE_URL)) {
  document.getElementById('root')?.replaceChildren('Ambiente indisponível.');
  throw new Error('Ambiente incompatível.');
}

if (!isDemoMode()) {
  const recovery = captureRecoveryCallback();
  if (recovery.kind === 'none') captureEmailConfirmationCallback();
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const isSiteEntry = () => /^#\/site(?:\/|-demo\/|-preview(?:$|\?))/.test(window.location.hash) || (window.location.pathname.startsWith('/s/') && !window.location.hash);

const hasSavedSession = () => {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
      const raw = localStorage.getItem(key);
      if (raw?.includes('"access_token"')) return true;
    }
  } catch {
    return false;
  }
  return false;
};

const isGuestRoot = () => {
  if (hasSavedSession() || isAuthCallbackLocation(window.location)) return false;
  const hash = window.location.hash;
  return !hash || hash === '#' || hash === '#/' || hash.startsWith('#/?');
};

const isLandingEntry = () => {
  if (isSiteEntry() || isAuthCallbackLocation(window.location)) return false;
  return isGuestRoot() || window.location.hash.startsWith('#/landing');
};

const nativeReplaceState = history.replaceState.bind(history);
const rewriteGuestRoot = () => {
  if (isSiteEntry() || !isGuestRoot()) return;
  const hash = location.hash;
  const query = hash.startsWith('#/?') ? hash.slice(2) : '';
  const next = `${location.pathname}${location.search}#/landing${query}`;
  if (`${location.pathname}${location.search}${hash}` === next) return;
  nativeReplaceState(history.state, '', next);
};

rewriteGuestRoot();

const clearMarketingBoot = () => {
  const root = document.documentElement;
  root.style.removeProperty('background-color');
  root.style.removeProperty('color');
  root.removeAttribute('data-surface');
  root.removeAttribute('data-surface-boot');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#121212');
};

const ensureAppFonts = () => {
  if (isLandingEntry() || isSiteEntry() || document.getElementById('agendix-app-fonts')) return;
  ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'].forEach(href => {
    const hint = document.createElement('link');
    hint.rel = 'preconnect';
    hint.href = href;
    if (href.includes('gstatic')) hint.crossOrigin = 'anonymous';
    document.head.appendChild(hint);
  });
  const link = document.createElement('link');
  link.id = 'agendix-app-fonts';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Chivo:wght@700;900&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap';
  document.head.appendChild(link);
};

const placeRoot = (mode: 'landing' | 'app') => {
  const shell = document.getElementById('landing-shell');
  const root = document.getElementById('root');
  if (!root) return;
  if (mode === 'app') {
    clearMarketingBoot();
    document.documentElement.setAttribute('data-app', '');
    if (root.parentElement !== document.body) document.body.appendChild(root);
    if (shell) {
      shell.hidden = true;
      if (shell.parentElement === document.body) document.body.appendChild(shell);
    }
    return;
  }
  document.documentElement.removeAttribute('data-app');
  if (!shell) return;
  shell.hidden = false;
  const main = shell.querySelector('main');
  if (main && root.parentElement !== main) main.appendChild(root);
};

let stop: (() => void) | null = null;
let current: 'landing' | 'app' | null = null;
let token = 0;

const boot = async () => {
  rewriteGuestRoot();
  const next = isLandingEntry() ? 'landing' : 'app';
  if (next === current) return;
  const mine = ++token;
  stop?.();
  stop = null;
  placeRoot(next);
  if (next === 'app') ensureAppFonts();
  const element = document.getElementById('root');
  if (!element) return;
  if (next === 'landing') {
    const { mountLanding } = await import('./entries/mountLanding');
    if (mine !== token) return;
    stop = mountLanding(element);
  } else {
    const { mountApp } = await import('./entries/mountApp');
    if (mine !== token) return;
    stop = mountApp(element);
  }
  current = next;
};

let scheduled = false;
const scheduleBoot = () => {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    void boot();
  });
};

for (const method of ['pushState', 'replaceState'] as const) {
  const original = history[method].bind(history);
  history[method] = (...args: Parameters<History[typeof method]>) => {
    const result = original(...args);
    scheduleBoot();
    return result;
  };
}

if (isLandingEntry()) requestAnimationFrame(() => requestAnimationFrame(() => { void boot(); }));
else void boot();
window.addEventListener('hashchange', () => {
  rewriteGuestRoot();
  scheduleBoot();
});
window.addEventListener('popstate', () => {
  rewriteGuestRoot();
  scheduleBoot();
});
