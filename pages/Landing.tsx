import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  LayoutDashboard,
  Menu,
  Scissors,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  X,
} from '@/components/landing/icons';
import { buildWhatsAppLink } from '../utils/whatsappTemplates';
import { metaTracker } from '../lib/metaTracking';
import {
  trackLandingCta,
  trackLandingDemoScreen,
  useMetaDemoBridge,
  useMetaLandingEngagement,
  useMetaSectionViews,
} from '../hooks/useMetaEngagement';
import { LandingPresencaShowcase } from '../components/landing/LandingPresencaShowcase';
import { LandingShellBridge } from '../components/landing/LandingShellBridge';
import { FeaturesShowcase } from '../components/landing/FeaturesShowcase';
import { PhoneStage, type PhoneMode } from '../components/landing/PhoneStage';
import { useInViewReveal } from '../components/landing/useInViewReveal';
import '../styles/landing.css';
import '../styles/landing-presenca.css';

const questions = [
  {
    id: 'faq_card',
    question: 'Preciso colocar cartão para testar?',
    answer:
      'Não. Você cria sua conta sem cadastrar cartão. O prazo e as condições do teste aparecem dentro da conta, conforme a oferta vigente. Depois, você decide se quer assinar um plano.',
  },
  {
    id: 'faq_solo_team',
    question: 'Funciona para quem trabalha sozinho ou só para quem tem equipe?',
    answer:
      'Para os dois. Você pode começar usando só a sua agenda e o seu financeiro, ou cadastrar sua equipe com controle de horários e comissões por profissional.',
  },
  {
    id: 'faq_presenca',
    question: 'Como funciona o site próprio da minha barbearia ou salão?',
    answer:
      'O Site Presença é montado com o que você já cadastrou no AgendiX — serviços, preços, horários, equipe e endereço. Você personaliza cores, textos e fotos direto pelo celular em Ajustes → Meu site e publica quando estiver pronto, conforme o plano ativo na sua conta. Sempre que atualizar um serviço ou horário no sistema, o site acompanha automaticamente.',
  },
  {
    id: 'faq_app',
    question: 'Meu cliente precisa baixar algum aplicativo?',
    answer:
      'Não. Ele abre o seu link direto no navegador do celular, escolhe o serviço, o profissional e o horário. A confirmação segue as regras que você definir.',
  },
  {
    id: 'faq_mobile',
    question: 'Consigo usar tudo pelo celular na correria do dia?',
    answer:
      'Sim. O AgendiX funciona direto no navegador do celular ou do computador, sem precisar instalar nada — feito para consultar entre um atendimento e outro.',
  },
  {
    id: 'faq_demo_data',
    question: 'Os dados que eu testar na demonstração ficam salvos?',
    answer:
      'Não. Tudo o que você mexer na simulação fica apenas na memória do seu navegador e some ao recarregar. Nenhuma mensagem real é enviada.',
  },
] as const;

const demoViews = [
  {
    id: 'dashboard',
    label: 'Início',
    icon: LayoutDashboard,
    route: '',
    task: 'Bata o olho no próximo atendimento, no faturamento do dia e na fila em andamento.',
  },
  {
    id: 'agenda',
    label: 'Agenda',
    icon: CalendarDays,
    route: 'agenda',
    task: 'Veja a agenda da equipe lado a lado, ache um horário livre e teste um encaixe.',
  },
  {
    id: 'finance',
    label: 'Financeiro',
    icon: Wallet,
    route: 'financeiro',
    task: 'Acompanhe receitas, despesas e o lucro real no movimento ilustrativo do período.',
  },
  {
    id: 'clientes',
    label: 'Clientes',
    icon: Users,
    route: 'clientes?filter=Inativo',
    task: 'Descubra quem não volta há mais de 35 dias e abra o histórico para puxar conversa.',
  },
  {
    id: 'fila',
    label: 'Fila',
    icon: Clock,
    route: 'fila',
    task: 'Organize quem chega sem hora marcada e acompanhe os atendimentos em andamento.',
  },
  {
    id: 'booking',
    label: 'Agendamento online',
    icon: Smartphone,
    route: 'book/simulacao',
    task: 'Veja como seu cliente escolhe o serviço, o profissional e pede um horário pelo link.',
  },
] as const;

const setupSteps = [
  {
    title: 'Crie sua conta em minutos',
    text: 'Escolha barbearia ou salão, coloque o nome do espaço e comece sem cadastrar cartão.',
  },
  {
    title: 'Monte o site, a agenda e a fila',
    text: 'Cadastre serviços, horários e equipe. O link de agendamento fica pronto para a bio e o WhatsApp.',
  },
  {
    title: 'Acompanhe os clientes e o dia',
    text: 'Veja quem está marcado, quem entrou na fila, quem sumiu há mais de 35 dias e quanto entrou no caixa.',
  },
] as const;

const supportHref = buildWhatsAppLink('+351 927 688 674', 'PT');
const trialTerms = 'Teste sem cartão. Depois, você decide se quer assinar.';
const offerHeadline = 'Site com agenda em 15s, fila digital, clientes sumidos e hora de cadeira.';
const heroSub = 'Tudo no celular, sem aplicativo para o cliente e sem cara de planilha.';

const nicheScenes = {
  barber: {
    title: 'Sua barbearia cheia. O lucro na sua mão.',
    line1: 'Sua barbearia cheia.',
    line2: 'O lucro na sua mão.',
    editorialSrc: '/landing/editorial-barber-1600.webp',
    editorialSet: '/landing/editorial-barber-800.webp 800w, /landing/editorial-barber-1600.webp 1600w',
    editorialAlt: 'Barbeiro dobrando toalha limpa sobre bancada de madeira escura com tesoura e pente organizados.',
    notice: ['Novo agendamento · exemplo', 'João Alves · Corte masculino', 'Hoje às 16h30 · Dados fictícios'],
    pulseNotice: ['Hora de cadeira · exemplo', 'Custos, comissão e lucro livre', 'Simulação ilustrativa'],
  },
  beauty: {
    title: 'Seu salão em movimento. O lucro na sua mão.',
    line1: 'Seu salão em movimento.',
    line2: 'O lucro na sua mão.',
    editorialSrc: '/landing/editorial-beauty-1600.webp',
    editorialSet: '/landing/editorial-beauty-800.webp 800w, /landing/editorial-beauty-1600.webp 1600w',
    editorialAlt: 'Cabeleireira finalizando ondas naturais no salão com pente de madeira junto à janela iluminada.',
    notice: ['Novo agendamento · exemplo', 'Camila Santos · Manicure', 'Hoje às 16h30 · Dados fictícios'],
    pulseNotice: ['Hora de atendimento · exemplo', 'Custos, comissão e lucro livre', 'Simulação ilustrativa'],
  },
} as const;

type Niche = 'barber' | 'beauty';
type ProductView = (typeof demoViews)[number]['id'];

const businesses = { barber: 'Barbearia Corte Fino', beauty: 'Studio Aurora' } as const;
const demoLink = (niche: Niche, route = '') => (route ? `/#/demo/${niche}/${route}` : `/#/demo/${niche}`);
const demoTabFor = (route: string) => demoViews.find(item => item.route === route)?.id;
const screenSrc = (niche: Niche, view: ProductView) => `/landing/phone-${niche}-${view}.webp`;

const BusinessSelector = ({
  niche,
  label,
  onChange,
}: {
  niche: Niche;
  label: string;
  onChange: (niche: Niche) => void;
}) => (
  <div className="landing-business-selector" role="group" aria-label={label}>
    <span className="landing-selector-thumb" aria-hidden="true" />
    <button type="button" aria-pressed={niche === 'barber'} onClick={() => onChange('barber')}>
      <Scissors size={16} aria-hidden="true" /> Barbearia
    </button>
    <button type="button" aria-pressed={niche === 'beauty'} onClick={() => onChange('beauty')}>
      <Sparkles size={16} aria-hidden="true" /> Salão de beleza
    </button>
  </div>
);

function Fold({ shell, children }: { shell: HTMLElement | null; children: React.ReactNode }) {
  if (shell) return <div style={{ display: 'contents' }}>{children}</div>;
  return (
    <main id="landing-main" tabIndex={-1}>
      {children}
    </main>
  );
}

export const Landing = () => {
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [params, setParams] = useSearchParams();
  const selectedNiche = params.get('tipo');
  const niche: Niche = selectedNiche === 'beauty' ? 'beauty' : 'barber';
  const nicheChosen = selectedNiche === 'barber' || selectedNiche === 'beauty';
  const trackingNiche = niche;
  const phoneMode: PhoneMode = params.get('phone') === 'frame' ? 'frame' : 'bare';
  const returningFromDemo = params.get('origem') === 'demo';
  const [interactive, setInteractive] = useState(false);
  const [noticeOn, setNoticeOn] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const activeView = demoViews.find(item => item.id === params.get('tela')) ?? demoViews[0];
  const view = activeView.id;
  const signupHref = nicheChosen ? `/#/register?type=${niche}` : '/#/register';
  const demoHref = demoLink(niche, activeView.route);
  const demoStartHref = demoLink(niche);
  const productHref = (route: string) => {
    const tab = demoTabFor(route);
    if (!tab) return demoLink(niche, route);
    const query = new URLSearchParams();
    if (nicheChosen) query.set('tipo', niche);
    query.set('tela', tab);
    return `/#/landing?${query.toString()}`;
  };
  const scene = nicheScenes[niche];
  const demoReveal = useInViewReveal<HTMLElement>(0.1);
  const storyReveal = useInViewReveal<HTMLElement>(0.12);
  const offerReveal = useInViewReveal<HTMLElement>(0.12);

  useMetaLandingEngagement(trackingNiche);
  useMetaSectionViews(trackingNiche);
  useMetaDemoBridge(trackingNiche, interactive);

  useEffect(() => {
    const root = document.documentElement;
    const bootstrapped = root.hasAttribute('data-surface-boot');
    root.removeAttribute('data-surface-boot');
    const previousSurface = bootstrapped ? undefined : root.dataset.surface;
    const previousTitle = document.title;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const darkBg = niche === 'beauty' ? '#17132A' : '#12100E';
    const darkText = niche === 'beauty' ? '#EEE8FF' : '#F0EBE0';
    themeColor?.setAttribute('content', darkBg);
    root.dataset.surface = 'marketing';
    root.style.backgroundColor = darkBg;
    root.style.color = darkText;
    const viewport = document.querySelector('meta[name="viewport"]');
    const previous = viewport?.getAttribute('content');
    viewport?.setAttribute('content', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
    document.title = `AgendiX — ${nicheScenes[niche].title}`;
    return () => {
      if (previousSurface) root.dataset.surface = previousSurface;
      else delete root.dataset.surface;
      if (viewport && previous !== null && previous !== undefined) viewport.setAttribute('content', previous);
      else viewport?.removeAttribute('content');
      const stillLanding = !window.location.hash || window.location.hash === '#' || window.location.hash.startsWith('#/landing');
      if (!stillLanding) {
        root.style.removeProperty('background-color');
        root.style.removeProperty('color');
        delete root.dataset.surface;
        themeColor?.setAttribute('content', '#121212');
      }
      document.title = previousTitle;
    };
  }, [niche]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const shell = typeof document !== 'undefined' ? document.getElementById('landing-shell') : null;

  useEffect(() => {
    if (shell || !menu) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenu(false);
        menuTrigger.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setMenu(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    navigation.current?.querySelector('button')?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menu, shell]);

  const mountedNiche = useRef(niche);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setNoticeOn(true);
      return undefined;
    }
    const isInitialShellPaint = Boolean(shell) && mountedNiche.current === niche;
    mountedNiche.current = niche;
    if (isInitialShellPaint) {
      const revealQuick = window.setTimeout(() => setNoticeOn(true), 220);
      return () => window.clearTimeout(revealQuick);
    }
    setNoticeOn(false);
    const delay = shell ? 80 : 650;
    const show = window.setTimeout(() => setNoticeOn(true), delay);
    return () => {
      window.clearTimeout(show);
    };
  }, [niche, shell]);

  const scrollTo = (id: string) => {
    setMenu(false);
    const target = document.getElementById(id);
    target?.scrollIntoView?.({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
    target?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!returningFromDemo) return;
    const target = document.getElementById('demonstracao');
    target?.scrollIntoView({ behavior: 'instant' });
    target?.focus({ preventScroll: true });
  }, [returningFromDemo]);

  const choiceRef = useRef(params);
  choiceRef.current = params;
  const updateChoice = (key: 'tipo' | 'tela', value: string) => {
    const hash = window.location.hash;
    const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
    const next = new URLSearchParams(choiceRef.current);
    new URLSearchParams(query).forEach((entry, name) => {
      if (!next.has(name)) next.set(name, entry);
    });
    next.set(key, value);
    choiceRef.current = next;
    setParams(next, { replace: true });
  };
  const chooseNiche = (next: Niche) => {
    if (next !== niche || !nicheChosen) metaTracker.nichoSwitch(next);
    updateChoice('tipo', next);
  };
  const openProduct = (route: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    metaTracker.demoStart(trackingNiche);
    const path = route.split('?')[0];
    const query = route.includes('?') ? route.slice(route.indexOf('?')) : '';
    trackLandingDemoScreen(route.startsWith('/') ? route : `/${path}`, trackingNiche, query);
    const tab = demoTabFor(route);
    if (!tab) return;
    event.preventDefault();
    updateChoice('tela', tab);
    scrollTo('demonstracao');
  };
  const startEmbeddedDemo = () => {
    setInteractive(true);
  };
  const onDemoTab = (id: (typeof demoViews)[number]['id']) => {
    metaTracker.demoStart(trackingNiche);
    trackLandingDemoScreen(id, trackingNiche);
    updateChoice('tela', id);
  };
  const onWhatsApp = () => {
    metaTracker.whatsAppClick(trackingNiche);
  };

  return (
    <div className="landing" data-phone={phoneMode} data-niche={niche} style={shell ? { display: 'contents' } : undefined}>
      {shell ? (
        <LandingShellBridge
          shell={shell}
          niche={niche}
          line1={scene.line1}
          line2={scene.line2}
          signupHref={signupHref}
          demoStartHref={demoStartHref}
          phoneMode={phoneMode}
          menu={menu}
          scrolled={scrolled}
          setMenu={setMenu}
          notice={scene.notice}
          pulseNotice={scene.pulseNotice}
          noticeOn={noticeOn}
          businessName={businesses[niche]}
          onNiche={chooseNiche}
          onCta={(id, position) => trackLandingCta(id, id === 'free_trial_salon' ? 'beauty' : trackingNiche, position)}
          onDemo={() => {
            metaTracker.demoStart(trackingNiche);
            trackLandingDemoScreen('dashboard', trackingNiche);
          }}
          onWhatsApp={onWhatsApp}
          onScroll={scrollTo}
        />
      ) : null}

      {!shell && (
        <a
          className="landing-skip"
          href="#landing-main"
          onClick={event => {
            event.preventDefault();
            scrollTo('landing-main');
          }}
        >
          Pular para o conteúdo
        </a>
      )}

      {!shell && (
        <header className="landing-nav" data-scrolled={String(scrolled)} ref={header}>
          <div className="landing-wrap landing-nav-row">
            <a href="/#/landing" className="landing-brand" aria-label="AgendiX, início" onClick={() => window.scrollTo(0, 0)}>
              <img src="/img/logo-agendix-light-256.webp" width="256" height="256" alt="AgendiX" decoding="async" />
              <span className="landing-brand-word" aria-hidden="true">
                AgendiX
              </span>
            </a>

            <nav id="landing-navigation" ref={navigation} className={menu ? 'landing-links is-open' : 'landing-links'} aria-label="Navegação principal">
              <button type="button" onClick={() => scrollTo('produto')}>
                Sistema
              </button>
              <button type="button" onClick={() => scrollTo('presenca')}>
                Seu site
              </button>
              <button type="button" onClick={() => scrollTo('demonstracao')}>
                Simulação
              </button>
              <button type="button" onClick={() => scrollTo('historia')}>
                História
              </button>
              <a
                className="landing-salon-link"
                data-cta="free_trial_salon"
                href="/#/register?type=beauty"
                onClick={() => trackLandingCta('free_trial_salon', 'beauty', 'header')}
              >
                Criar conta para salão
              </a>
            </nav>

            <div className="landing-nav-niche" role="group" aria-label="Alternar universo">
              <button type="button" aria-pressed={niche === 'barber'} onClick={() => chooseNiche('barber')}>
                Barbearia
              </button>
              <button type="button" aria-pressed={niche === 'beauty'} onClick={() => chooseNiche('beauty')}>
                Salão
              </button>
            </div>

            <div className="landing-nav-actions">
              <a href="/#/login">Entrar</a>
              <a
                className="landing-button"
                data-cta="free_trial_header"
                href={signupHref}
                onClick={() => trackLandingCta('free_trial_header', trackingNiche, 'header')}
              >
                Criar conta
              </a>
            </div>

            <button
              type="button"
              ref={menuTrigger}
              className="landing-menu"
              aria-label={menu ? 'Fechar menu' : 'Abrir menu'}
              aria-controls="landing-navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </header>
      )}

      <Fold shell={shell}>
        {!shell && (
          <section className="landing-hero" data-meta-section="hero" data-niche={niche} aria-labelledby="landing-title">
            <div className="landing-wrap landing-hero-layout">
              <div className="landing-hero-copy">
                <BusinessSelector niche={niche} label="Seu tipo de negócio" onChange={chooseNiche} />
                <h1 id="landing-title">
                  <span>{scene.line1}</span> <span>{scene.line2}</span>
                </h1>
                <p className="landing-offer-line">{offerHeadline}</p>
                <p className="landing-hero-sub">{heroSub}</p>
                <div className="landing-hero-actions">
                  <a
                    href={signupHref}
                    className="landing-button"
                    data-cta="free_trial_hero"
                    aria-describedby="landing-trial-terms"
                    onClick={() => trackLandingCta('free_trial_hero', trackingNiche, 'hero')}
                  >
                    Crie sua conta grátis <ArrowRight size={17} aria-hidden="true" />
                  </a>
                  <a
                    className="landing-button-secondary landing-demo-jump"
                    href={demoStartHref}
                    onClick={() => {
                      metaTracker.demoStart(trackingNiche);
                      trackLandingDemoScreen('dashboard', trackingNiche);
                    }}
                  >
                    Testar demonstração <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
                <p className="landing-no-card" id="landing-trial-terms">
                  <Check size={14} aria-hidden="true" /> {trialTerms}
                </p>
              </div>

              <div className="landing-hero-product">
                <div className="landing-hero-stage">
                  <div className="landing-hero-glow" aria-hidden="true" />
                  <div className="landing-phone-slot">
                    <div className={noticeOn ? 'landing-toast agx-ios-notif-in' : 'landing-toast'} role="status">
                      <p>{scene.notice[0]}</p>
                      <p>{scene.notice[1]}</p>
                      <p>{scene.notice[2]}</p>
                    </div>
                    <div className={noticeOn ? 'landing-pulse-card agx-ios-pulse-in' : 'landing-pulse-card'} aria-hidden="true">
                      <p>{scene.pulseNotice[0]}</p>
                      <p>{scene.pulseNotice[1]}</p>
                      <p>{scene.pulseNotice[2]}</p>
                    </div>
                    <PhoneStage
                      mode={phoneMode}
                      eager
                      src={screenSrc(niche, 'dashboard')}
                      alt={`Início do AgendiX com dados fictícios de ${businesses[niche]}`}
                    />
                  </div>
                  <p className="landing-fictitious">Início de exemplo · Dados fictícios</p>
                </div>
              </div>
            </div>
          </section>
        )}

        <FeaturesShowcase
          niche={niche}
          phoneMode={phoneMode}
          businessName={businesses[niche]}
          productHref={productHref}
          onOpen={openProduct}
        />

        <LandingPresencaShowcase
          niche={niche}
          signupHref={signupHref}
          trackingNiche={trackingNiche}
        />

        <section
          id="demonstracao"
          ref={demoReveal.ref}
          className="landing-demo-section agx-reveal"
          data-revealed={demoReveal.revealed}
          data-meta-section="demo"
          aria-labelledby="landing-demo-title"
          tabIndex={-1}
        >
          <div className="landing-wrap">
            <div className="landing-demo-copy">
              <div className="landing-demo-sticky">
                <div className="landing-demo-intro">
                  <h2 id="landing-demo-title">
                    Teste <em className="agx-editorial-accent">sem criar conta.</em>
                  </h2>
                  <p>As mesmas telas do dia a dia, com dados de exemplo para você clicar à vontade.</p>
                  <BusinessSelector niche={niche} label="Negócio da demonstração" onChange={chooseNiche} />
                </div>

                <div className="landing-demo-view-tabs" role="group" aria-label="Tela da demonstração">
                  {demoViews.map(({ id, label, icon: Icon }) => (
                    <button type="button" key={id} aria-pressed={view === id} onClick={() => onDemoTab(id)}>
                      <Icon size={16} aria-hidden="true" /> {label}
                    </button>
                  ))}
                </div>

                <div className="landing-demo-controls">
                  <p className="landing-demo-task" aria-live="polite">
                    {activeView.task}
                  </p>
                  <div className="landing-demo-start">
                    <button
                      type="button"
                      className="landing-button landing-demo-embed-action"
                      aria-expanded={interactive}
                      aria-controls="landing-demo-screen"
                      onClick={() => (interactive ? setInteractive(false) : startEmbeddedDemo())}
                    >
                      {interactive ? 'Fechar a simulação' : 'Explorar a simulação'}{' '}
                      {interactive ? <X size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
                    </button>
                    <a
                      className="landing-button landing-demo-mobile-action"
                      href={demoHref}
                      onClick={() => {
                        metaTracker.demoStart(trackingNiche);
                        trackLandingDemoScreen(view, trackingNiche);
                      }}
                    >
                      Explorar a simulação <ArrowRight size={17} aria-hidden="true" />
                    </a>
                    <a
                      className="landing-button-secondary landing-demo-fullscreen"
                      href={demoHref}
                      onClick={() => {
                        metaTracker.demoStart(trackingNiche);
                        trackLandingDemoScreen(view, trackingNiche);
                      }}
                    >
                      Abrir em tela cheia <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="landing-demo-conversion">
                  <p>Curtiu? Coloque seus serviços, horários e números reais em poucos minutos.</p>
                  <a
                    className="landing-text-link"
                    data-cta="free_trial_demo"
                    href={signupHref}
                    onClick={() => trackLandingCta('free_trial_demo', trackingNiche, 'demo')}
                  >
                    Crie sua conta grátis <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            <figure className="landing-demo-preview" id="landing-demo-screen">
              <div className="landing-demo-frame" data-view={view} data-interactive={interactive}>
                <div className="landing-demo-poster">
                  <img
                    src={screenSrc(niche, view)}
                    alt={`${activeView.label} do AgendiX com dados fictícios de ${businesses[niche]}`}
                    width={990}
                    height={2016}
                    decoding="async"
                  />
                </div>
                {interactive && (
                  <iframe
                    key={demoHref}
                    title={`Simulação interativa ${niche === 'barber' ? 'da barbearia' : 'do salão'}: ${activeView.label}`}
                    src={`/demo-preview${demoHref.slice(1)}`}
                    sandbox="allow-scripts allow-same-origin allow-forms"
                  />
                )}
              </div>
              <figcaption>
                {activeView.label} · {businesses[niche]} · Dados fictícios
              </figcaption>
            </figure>
          </div>
        </section>

        <section
          id="historia"
          className="landing-story"
          ref={storyReveal.ref}
          data-revealed={storyReveal.revealed}
          aria-labelledby="landing-story-title"
          tabIndex={-1}
        >
          <div className="landing-wrap landing-story-grid agx-reveal" data-revealed={storyReveal.revealed}>
            <div className="landing-story-intro">
              <p className="landing-kicker">Nossa história</p>
              <h2 id="landing-story-title">Por que o AgendiX nasceu</h2>
              <p className="landing-story-body">
                Rhian Lepore cresceu entre barbearias e salões. Viu de perto o que acontece quando o dono passa o dia
                inteiro atendendo: a agenda gira, o dinheiro entra, mas falta tempo — e clareza — para olhar os números.
              </p>
              <blockquote className="landing-story-quote">
                <p>
                  “Vi meus pais trabalhando para o negócio, sem que o negócio trabalhasse para eles. Ter clientes e
                  dinheiro entrando não bastava. Era preciso entender os custos, organizar as contas e saber o que
                  realmente sobrava. Foi por isso que criei o AgendiX.”
                </p>
                <footer>Rhian Lepore, criador do AgendiX</footer>
              </blockquote>
              <p className="landing-story-slogan">Você cresce. O AgendiX acompanha você e ajuda seu negócio a ir além.</p>
            </div>

            <figure className="landing-story-media">
              <div className="landing-story-frame">
                <img
                  key={scene.editorialSrc}
                  src={scene.editorialSrc}
                  srcSet={scene.editorialSet}
                  sizes="(max-width: 1023px) 100vw, 46vw"
                  width="1600"
                  height="1067"
                  loading="lazy"
                  decoding="async"
                  alt={scene.editorialAlt}
                />
              </div>
              <figcaption>Imagem de ambiente gerada. Para barbearias e salões no Brasil e em Portugal.</figcaption>
            </figure>
          </div>
        </section>

        <section
          className="landing-onboarding"
          ref={offerReveal.ref}
          data-revealed={offerReveal.revealed}
          data-meta-section="offer"
          aria-labelledby="landing-setup-title"
        >
          <div className="landing-wrap">
            <h2 id="landing-setup-title">Comece sem travar o seu dia</h2>
            <ol className="landing-steps" data-revealed={offerReveal.revealed}>
              {setupSteps.map(({ title, text }, index) => (
                <li
                  key={title}
                  className="agx-reveal"
                  data-revealed={offerReveal.revealed}
                  style={{ transitionDelay: `${index * 80}ms` }}
                >
                  <span>0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-faq" data-meta-section="faq" aria-labelledby="landing-faq-title">
          <div className="landing-wrap landing-faq-grid">
            <div className="landing-faq-aside">
              <h2 id="landing-faq-title">Perguntas frequentes</h2>
              <p className="landing-faq-sub">Ficou alguma dúvida sobre o seu espaço? Fale direto com a gente.</p>
              <a className="landing-text-link" href={supportHref} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp}>
                Tirar dúvida no WhatsApp <ArrowRight size={15} aria-hidden="true" />
              </a>
            </div>
            <div className="landing-questions">
              {questions.map(({ id, question, answer }) => (
                <details
                  key={id}
                  onToggle={event => {
                    if ((event.currentTarget as HTMLDetailsElement).open) metaTracker.faqOpen(id, trackingNiche);
                  }}
                >
                  <summary>
                    {question}
                    <ChevronDown size={19} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <div className="landing-finale">
          <section className="landing-close" data-meta-section="cta_final" aria-labelledby="landing-close-title">
            <div className="landing-wrap landing-close-row">
              <div>
                <h2 id="landing-close-title">
                  Comece hoje, <em className="agx-editorial-accent">sem cartão.</em>
                </h2>
                <p>{trialTerms}</p>
              </div>
              <a
                className="landing-button"
                data-cta="free_trial_final"
                href={signupHref}
                onClick={() => trackLandingCta('free_trial_final', trackingNiche, 'final')}
              >
                Crie sua conta grátis <ArrowRight size={17} aria-hidden="true" />
              </a>
            </div>
          </section>

          <footer className="landing-footer">
            <div className="landing-wrap landing-footer-row">
              <a
                className="landing-brand landing-brand-dark"
                href="/#/landing"
                aria-label="AgendiX, voltar ao início"
                onClick={() => window.scrollTo(0, 0)}
              >
                <img src="/img/logo-agendix-light-256.webp" width="256" height="256" alt="" loading="lazy" decoding="async" />
                <span className="landing-brand-word" aria-hidden="true">
                  AgendiX
                </span>
              </a>
              <nav aria-label="Links legais">
                <button type="button" onClick={() => scrollTo('historia')}>
                  Nossa história
                </button>
                <a href="/#/termos">Termos de uso</a>
                <a href="/#/privacidade">Privacidade</a>
              </nav>
              <a
                className="landing-footer-support"
                href={supportHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onWhatsApp}
              >
                Suporte no{' '}
                <span className="landing-keep">
                  WhatsApp <ArrowRight size={15} aria-hidden="true" />
                </span>
              </a>
              <div className="landing-footer-meta">
                <small>© {new Date().getFullYear()} AgendiX</small>
                <small>Imagens de ambiente geradas. Telas reais do AgendiX, com dados fictícios.</small>
              </div>
            </div>
          </footer>
        </div>
      </Fold>
    </div>
  );
};
