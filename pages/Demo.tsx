import React, { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Moon, Scissors, Sparkles, Sun } from 'lucide-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from '../components/Layout';
import { DemoNavigation } from '../components/DemoNavigation';
import { getDemoColorMode, getDemoNiche, isDemoPreview, setDemoColorMode } from '../lib/demo/mode';
import { demoPathToScreen, postMetaDemoToParent } from '../lib/metaDemoBridge';
import '../styles/demo.css';

const Dashboard = lazy(() => import('./Dashboard').then(m => ({ default: m.Dashboard })));
const Agenda = lazy(() => import('./Agenda').then(m => ({ default: m.Agenda })));
const Finance = lazy(() => import('./Finance').then(m => ({ default: m.Finance })));
const HourlyResults = lazy(() => import('./HourlyResults').then(m => ({ default: m.HourlyResults })));
const Performance = lazy(() => import('./StaffPerformance').then(m => ({ default: m.StaffPerformance })));
const Booking = lazy(() => import('./PublicBooking').then(m => ({ default: m.PublicBooking })));
const Queue = lazy(() => import('./QueueManagement').then(m => ({ default: m.QueueManagement })));
const QueueHistory = lazy(() => import('./QueueHistory').then(m => ({ default: m.QueueHistory })));
const ClientCRM = lazy(() => import('./ClientCRM').then(m => ({ default: m.ClientCRM })));
const Clients = lazy(() => import('./Clients').then(m => ({ default: m.Clients })));
const Products = lazy(() => import('./Products').then(m => ({ default: m.Products })));
const PublicBookingSettings = lazy(() => import('./settings/PublicBookingSettings').then(m => ({ default: m.PublicBookingSettings })));
const Team = lazy(() => import('./settings/TeamSettings').then(m => ({ default: m.TeamSettings })));

export const DEMO_BUSINESS = { barber: 'Barbearia Corte Fino', beauty: 'Studio Aurora' } as const;

const landingViews: Record<string, string> = {
  '/': 'dashboard',
  '/agenda': 'agenda',
  '/clientes': 'clientes',
  '/fila': 'fila',
  '/fila/historico': 'fila',
  '/financeiro': 'finance',
  '/financeiro/performance': 'finance',
  '/resultados-por-hora': 'finance',
};

const Unavailable = () => <section className="demo-unavailable" aria-labelledby="demo-unavailable-title">
  <h2 id="demo-unavailable-title">Esta tela não faz parte da simulação.</h2>
  <p>Na sua conta, ela fica disponível com os dados do seu negócio.</p>
  <div><Link to="/">Voltar ao início</Link><a href={getDemoNiche() === 'beauty' ? '/#/register?type=beauty' : '/#/register'}>Crie sua conta grátis <ArrowRight size={16} aria-hidden="true" /></a></div>
</section>;

const Screens = () => <Routes>
  <Route path="/" element={<Dashboard />} />
  <Route path="/agenda" element={<Agenda />} />
  <Route path="/fila" element={<Queue />} />
  <Route path="/fila/historico" element={<QueueHistory />} />
  <Route path="/clientes" element={<Clients />} />
  <Route path="/clientes/:id" element={<ClientCRM />} />
  <Route path="/financeiro" element={<Finance />} />
  <Route path="/financeiro/performance" element={<Performance />} />
  <Route path="/resultados-por-hora" element={<HourlyResults />} />
  <Route path="/produtos" element={<Products />} />
  <Route path="/configuracoes/agendamento" element={<PublicBookingSettings />} />
  <Route path="/configuracoes/equipe" element={<Team />} />
  <Route path="*" element={<Unavailable />} />
</Routes>;

export const Demo = () => {
  const niche = getDemoNiche();
  const base = `/demo/${niche}`;
  const embedded = isDemoPreview();
  const location = useLocation();
  const inner = location.pathname.startsWith(`${base}/`) ? location.pathname.slice(base.length) : '/';
  const isBooking = inner.startsWith('/book/');
  const isClientProfile = inner.startsWith('/clientes/');
  const otherNichePath = isClientProfile ? '/clientes' : `${inner}${location.search}`;
  const landingSearch = new URLSearchParams({
    tipo: niche,
    tela: isBooking ? 'booking' : (isClientProfile ? 'clientes' : landingViews[inner] ?? 'agenda'),
    origem: 'demo',
  });
  const [colorMode, setColorModeState] = useState<'light' | 'dark'>(() => getDemoColorMode());
  const setColorMode = (next: 'light' | 'dark' | ((prev: 'light' | 'dark') => 'light' | 'dark')) => {
    setColorModeState(prev => {
      const value = typeof next === 'function' ? next(prev) : next;
      setDemoColorMode(value);
      return value;
    });
  };
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previous = { theme: root.getAttribute('data-theme'), mode: root.getAttribute('data-mode') };
    return () => {
      for (const [key, value] of Object.entries(previous)) {
        if (value) root.setAttribute(`data-${key}`, value); else root.removeAttribute(`data-${key}`);
      }
    };
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', niche);
    root.setAttribute('data-mode', colorMode);
  }, [niche, colorMode]);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      const domMode = root.getAttribute('data-mode');
      if (domMode === 'light' || domMode === 'dark') {
        setColorMode(prev => (prev === domMode ? prev : domMode));
      }
    });
    observer.observe(root, { attributes: true, attributeFilter: ['data-mode'] });
    return () => observer.disconnect();
  }, []);
  // Pixel só na landing-pai. DemoStart só na 1ª interação real (pointer/key) ou na 1ª
  // navegação de tela pelo usuário — nunca no mount do iframe.
  const demoStarted = useRef(false);
  const demoPathKey = useRef<string | null>(null);
  const routeRef = useRef({ inner, search: location.search });
  routeRef.current = { inner, search: location.search };
  const emitDemoInteraction = () => {
    if (!demoStarted.current) {
      demoStarted.current = true;
      postMetaDemoToParent({ action: 'start' });
    }
    const screen = demoPathToScreen(routeRef.current.inner, routeRef.current.search);
    if (screen) postMetaDemoToParent({ action: 'screen', screen });
  };
  useEffect(() => {
    if (!embedded) return undefined;
    const onInteract = (event: Event) => {
      if (!event.isTrusted || demoStarted.current) return;
      emitDemoInteraction();
    };
    document.addEventListener('pointerdown', onInteract, true);
    document.addEventListener('keydown', onInteract, true);
    return () => {
      document.removeEventListener('pointerdown', onInteract, true);
      document.removeEventListener('keydown', onInteract, true);
    };
  }, [embedded]);
  useEffect(() => {
    if (!embedded) return;
    const key = `${inner}|${location.search}`;
    if (demoPathKey.current === null) {
      demoPathKey.current = key;
      return;
    }
    if (demoPathKey.current === key) return;
    demoPathKey.current = key;
    emitDemoInteraction();
  }, [embedded, inner, location.search]);
  const fallback = <p className="demo-loading" role="status">Preparando a simulação…</p>;
  return <QueryClientProvider client={client}>
    <div className="demo-shell" data-embedded={embedded || undefined} style={{ '--safe-top': embedded ? '0px' : 'var(--demo-bar-height)' } as React.CSSProperties}>
      {!embedded && <header className="demo-bar">
        <Link className="demo-bar-back" to={{ pathname: '/landing', search: landingSearch.toString() }} aria-label="Voltar ao site do AgendiX"><ArrowLeft size={16} aria-hidden="true" /><span>AgendiX</span></Link>
        <div className="demo-bar-center">
          <span className="demo-badge">Simulação</span>
          <nav className="demo-niches" aria-label="Tipo de negócio">
            <Link aria-current={niche === 'barber' ? 'page' : undefined} to={`/demo/barber${niche === 'barber' ? `${inner}${location.search}` : otherNichePath}`}><Scissors size={14} aria-hidden="true" /> Barbearia</Link>
            <Link aria-current={niche === 'beauty' ? 'page' : undefined} to={`/demo/beauty${niche === 'beauty' ? `${inner}${location.search}` : otherNichePath}`}><Sparkles size={14} aria-hidden="true" /> Salão</Link>
          </nav>
          <span className="demo-bar-note">{DEMO_BUSINESS[niche]} · dados fictícios</span>
        </div>
        <button
          type="button"
          className="demo-mode-toggle"
          onClick={() => setColorMode(mode => (mode === 'light' ? 'dark' : 'light'))}
          aria-pressed={colorMode === 'dark'}
          aria-label={colorMode === 'light' ? 'Alternar para tema escuro' : 'Alternar para tema claro'}
        >
          {colorMode === 'light' ? <Moon size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
          <span>{colorMode === 'light' ? 'Escuro' : 'Claro'}</span>
        </button>
        <a className="demo-signup" href={niche === 'beauty' ? '/#/register?type=beauty' : '/#/register'}>Crie sua conta grátis</a>
      </header>}
      <div className="demo-product" key={niche} onClickCapture={event => {
        const anchor = (event.target as HTMLElement).closest('a');
        if (anchor && /wa\.me|whatsapp|mailto:/.test(anchor.href)) { event.preventDefault(); event.stopPropagation(); }
      }}>
        <DemoNavigation pathname={inner}>
          {isBooking
            ? <main className="demo-booking"><Suspense fallback={fallback}><Routes><Route path="/book/:slug" element={<Booking />} /></Routes></Suspense></main>
            : <Layout><Suspense fallback={fallback}><Screens /></Suspense></Layout>}
        </DemoNavigation>
      </div>
    </div>
  </QueryClientProvider>;
};
