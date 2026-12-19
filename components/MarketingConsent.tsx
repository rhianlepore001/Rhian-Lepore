import React, { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { isMetaRoute, metaTracker, setMetaScope } from '../lib/metaTracking';
import { readConsent, saveConsent, subscribeConsent, type ConsentChoice } from '../lib/marketingConsent';
import { useMetaRegistrationStart } from '../hooks/useMetaEngagement';
import '../styles/cookie-compact.css';

export const MarketingConsent: React.FC = () => {
  const { pathname, search } = useLocation();
  const { isAuthenticated, loading } = useAuth();
  const consent = useSyncExternalStore(subscribeConsent, readConsent, () => null);
  const [editing, setEditing] = useState(false);
  const eligible = !loading && isMetaRoute(pathname, search, isAuthenticated);
  const legal = pathname === '/privacidade' || pathname === '/termos';
  const [box, setBox] = useState<HTMLElement | null>(null);
  const visible = eligible || legal;
  const compact = !!consent && !editing;

  const inline = pathname === '/login' || pathname === '/register';
  const restoreFocus = React.useRef(false);

  useLayoutEffect(() => {
    if (!inline || !restoreFocus.current || !box) return;
    if (compact && box.tagName === 'BUTTON') {
      box.focus();
      restoreFocus.current = false;
    } else if (editing && box.tagName === 'SECTION') {
      box.querySelector('button')?.focus();
      restoreFocus.current = false;
    }
  }, [inline, box, compact, editing]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!box || !visible || inline) {
      root.style.removeProperty('--cookie-space');
      return;
    }
    const extra = compact ? 24 : 0;
    const apply = () => root.style.setProperty('--cookie-space', `${Math.ceil(box.getBoundingClientRect().height) + extra}px`);
    apply();
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--cookie-space');
    const observer = new ResizeObserver(apply);
    observer.observe(box);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--cookie-space');
    };
  }, [box, visible, compact, inline]);

  useLayoutEffect(() => {
    setMetaScope(eligible && consent === 'accepted');
    metaTracker.pageView(pathname, search, isAuthenticated || loading);
  }, [pathname, search, isAuthenticated, loading, consent, eligible]);

  useMetaRegistrationStart(pathname);

  useEffect(() => {
    const timer = window.setInterval(() => {
      window.dispatchEvent(new Event('storage'));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const choose = (choice: ConsentChoice) => {
    restoreFocus.current = inline;
    saveConsent(choice);
    if (choice === 'rejected') setMetaScope(false);
    setEditing(false);
  };

  if (!eligible && !legal) return null;

  if (!compact && pathname === '/landing') {
    return (
      <section
        ref={setBox}
        aria-labelledby="cookie-consent-title"
        aria-describedby="cookie-consent-description"
        aria-label="Preferências de cookies"
        className="cookie-banner-compact"
      >
        <h2 id="cookie-consent-title" className="sr-only">Cookies e privacidade</h2>
        <p id="cookie-consent-description">
          Cookies de medição só se você permitir.{' '}
          <Link to="/privacidade">Política de Privacidade</Link>
        </p>
        <div className="cookie-actions">
          <button type="button" onClick={() => choose('rejected')}>Recusar</button>
          <button type="button" onClick={() => choose('accepted')}>Aceitar</button>
        </div>
      </section>
    );
  }

  if (compact && inline) {
    return (
      <div className="access-consent">
        <button ref={setBox} type="button" onClick={() => {
          restoreFocus.current = true;
          setEditing(true);
        }}>
          Preferências de cookies
        </button>
      </div>
    );
  }

  if (compact) {
    return (
      <button
        ref={setBox}
        type="button"
        onClick={() => setEditing(true)}
        className="cookie-preferences-pill absolute bottom-3 left-3 md:fixed z-[var(--z-toast)] min-h-11 rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-4 text-xs text-[var(--color-text-secondary)] shadow-[var(--elevation-1)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
      >
        Preferências de cookies
      </button>
    );
  }

  const banner = (
    <section
      ref={setBox}
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-description"
      aria-label="Preferências de cookies"
      className={inline ? undefined : "fixed bottom-0 left-0 right-0 z-[var(--z-toast)] max-h-[85dvh] overflow-y-auto border-t border-[var(--color-border)] bg-[var(--color-card)] px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5 sm:pt-5 sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[var(--color-text)] shadow-[var(--elevation-3)] md:bottom-5 md:left-5 md:right-5 md:mx-auto md:max-w-5xl md:rounded-2xl md:border md:p-6"}
    >
      <div className={inline ? "grid gap-3" : "flex flex-col gap-3 sm:gap-5 md:flex-row md:items-center md:gap-8"}>
        <div className="min-w-0 flex-1">
          <h2 id="cookie-consent-title" className="font-heading text-base font-bold tracking-tight sm:text-lg">
            Cookies e privacidade
          </h2>
          <p id="cookie-consent-description" className="mt-1 text-[13px] leading-snug text-[var(--color-text-secondary)] sm:mt-2 sm:text-sm sm:leading-relaxed">
            Usamos cookies para o site funcionar e, com a sua permissão, para entender como você chegou até nós e melhorar nossa comunicação. Você pode recusar sem perder nenhuma função.
          </p>
          <p className="mt-1 text-xs leading-snug text-[var(--color-text-muted)] sm:mt-2 sm:leading-relaxed">
            Altere quando quiser em Preferências de cookies.{' '}
            <Link to="/privacidade" className="inline-flex min-h-11 items-center underline underline-offset-4">Política de Privacidade</Link>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:min-w-64">
          <button type="button" onClick={() => choose('rejected')} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-card-hover)] px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
            Recusar
          </button>
          <button type="button" onClick={() => choose('accepted')} className="min-h-11 rounded-xl border border-[var(--color-accent-border)] bg-[var(--color-accent-dim)] px-4 py-3 text-sm font-semibold text-[var(--color-accent)] focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]">
            Aceitar
          </button>
        </div>
      </div>
    </section>
  );
  return inline ? <div className="access-consent">{banner}</div> : banner;
};
