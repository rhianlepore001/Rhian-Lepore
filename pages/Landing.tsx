import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowRight, CalendarDays, Check, ChevronDown, Clock, LayoutDashboard, Menu, Scissors, Smartphone, Sparkles, Users, Wallet, X } from 'lucide-react';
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
import '../styles/landing.css';
import '../styles/landing-presenca.css';

const questions = [
  { id: 'faq_card', question: 'Preciso colocar cartão para testar?', answer: 'Não. Você cria sua conta sem cadastrar cartão. O prazo e as condições do teste aparecem dentro da conta, conforme a oferta vigente. Depois, você decide se quer assinar um plano.' },
  { id: 'faq_solo_team', question: 'Funciona para quem trabalha sozinho ou só para quem tem equipe?', answer: 'Para os dois. Você pode começar usando só a sua agenda e o seu financeiro, ou cadastrar sua equipe com controle de horários e comissões por profissional.' },
  { id: 'faq_presenca', question: 'Como funciona o site próprio da minha barbearia ou salão?', answer: 'O Site Presença é montado com o que você já cadastrou no AgendiX — serviços, preços, horários, equipe e endereço. Você personaliza cores, textos e fotos direto pelo celular em Ajustes → Meu site e publica quando estiver pronto, conforme o plano ativo na sua conta. Sempre que atualizar um serviço ou horário no sistema, o site acompanha automaticamente.' },
  { id: 'faq_app', question: 'Meu cliente precisa baixar algum aplicativo?', answer: 'Não. Ele abre o seu link direto no navegador do celular, escolhe o serviço, o profissional e o horário. A confirmação segue as regras que você definir.' },
  { id: 'faq_mobile', question: 'Consigo usar tudo pelo celular na correria do dia?', answer: 'Sim. O AgendiX funciona direto no navegador do celular ou do computador, sem precisar instalar nada — feito para consultar entre um atendimento e outro.' },
  { id: 'faq_demo_data', question: 'Os dados que eu testar na demonstração ficam salvos?', answer: 'Não. Tudo o que você mexer na simulação fica apenas na memória do seu navegador e some ao recarregar. Nenhuma mensagem real é enviada.' },
] as const;

const demoViews = [
  { id: 'booking', label: 'Agendamento online', icon: Smartphone, route: 'book/simulacao', section: 'feature_booking', task: 'Veja como seu cliente escolhe o serviço, o profissional e pede um horário pelo link.', benefit: 'O cliente escolhe o horário sozinho, pelo seu link.' },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays, route: 'agenda', section: 'feature_agenda', task: 'Veja a agenda da equipe lado a lado, ache um horário livre e teste um encaixe.', benefit: 'A equipe inteira, num só lugar.' },
  { id: 'dashboard', label: 'Início', icon: LayoutDashboard, route: '', section: null, task: 'Bata o olho no próximo atendimento, no faturamento do dia e na fila em andamento.', benefit: null },
  { id: 'finance', label: 'Financeiro', icon: Wallet, route: 'financeiro', section: 'feature_financeiro', task: 'Acompanhe receitas, despesas e o lucro real no movimento ilustrativo do período.', benefit: 'O que entra, o que sai e o que sobra.' },
  { id: 'clientes', label: 'Clientes', icon: Users, route: 'clientes?filter=Inativo', section: 'feature_clientes', task: 'Descubra quem não volta há mais de 35 dias e abra o histórico para puxar conversa.', benefit: 'Quem sumiu há mais de 35 dias, para chamar de volta.' },
  { id: 'fila', label: 'Fila', icon: Clock, route: 'fila', section: null, task: 'Organize quem chega sem hora marcada e acompanhe os atendimentos em andamento.', benefit: null },
] as const;

const productViews = demoViews.filter(item => item.benefit);

const teamViews = [
  { label: 'Comissões', route: 'financeiro?tab=commissions', section: 'feature_comissoes', benefit: 'O que pagar a cada profissional.' },
  { label: 'Fila de espera', route: 'fila', section: 'feature_fila', benefit: 'Quem chega sem marcar, no celular.' },
  { label: 'Resultados por hora', route: 'resultados-por-hora', section: 'feature_hora', benefit: 'Quanto rende cada hora de cadeira.' },
] as const;

const setupSteps = [
  { title: 'Crie sua conta em minutos' },
  { title: 'Monte o site, a agenda e a fila' },
  { title: 'Acompanhe os clientes e o dia' },
] as const;

const supportHref = buildWhatsAppLink('+351 927 688 674', 'PT');
const trialTerms = 'Teste sem cartão. Depois, você decide se quer assinar.';
const heroLede = 'Agenda online no seu site. O cliente marca pelo link.';

const nicheScenes = {
  barber: {
    title: 'Faça a sua barbearia crescer.',
    photo: '/landing/barber-1600.webp',
    productSrc: '/landing/story-barbershop-1536.webp',
    productSet: '/landing/story-barbershop-800.webp 800w, /landing/story-barbershop-1536.webp 1536w',
    productAlt: 'Barbeiro confere os horários no tablet, com um cliente na cadeira ao fundo.',
    storySrc: '/landing/craft-1600.webp',
    storySet: '/landing/craft-800.webp 800w, /landing/craft-1600.webp 1600w',
    storyAlt: 'Cabeleireira finaliza um corte com secador no salão.',
  },
  beauty: {
    title: 'Faça o seu salão crescer.',
    photo: '/landing/team-salon-1448.webp',
    productSrc: '/landing/craft-1600.webp',
    productSet: '/landing/craft-800.webp 800w, /landing/craft-1600.webp 1600w',
    productAlt: 'Cabeleireira finaliza um corte com secador no salão.',
    storySrc: '/landing/story-barbershop-1536.webp',
    storySet: '/landing/story-barbershop-800.webp 800w, /landing/story-barbershop-1536.webp 1536w',
    storyAlt: 'Barbeiro confere os horários no tablet, com um cliente na cadeira ao fundo.',
  },
} as const;

type Niche = 'barber' | 'beauty';
type ProductView = (typeof demoViews)[number]['id'];

const businesses = { barber: 'Barbearia Corte Fino', beauty: 'Studio Aurora' } as const;

const demoLink = (niche: Niche, route = '') => route ? `/#/demo/${niche}/${route}` : `/#/demo/${niche}`;
const demoTabFor = (route: string) => demoViews.find(item => item.route === route)?.id;

const BusinessSelector = ({ niche, label, onChange }: { niche: Niche; label: string; onChange: (niche: Niche) => void }) => (
  <div className="landing-business-selector" role="group" aria-label={label}>
    <button type="button" aria-pressed={niche === 'barber'} onClick={() => onChange('barber')}><Scissors size={16} aria-hidden="true" /> Barbearia</button>
    <button type="button" aria-pressed={niche === 'beauty'} onClick={() => onChange('beauty')}><Sparkles size={16} aria-hidden="true" /> Salão de beleza</button>
  </div>
);

const PhoneFrame = ({ niche, children }: { niche: Niche; children: React.ReactNode }) => (
  <div className="landing-phone" data-niche={niche}>
    <span className="landing-phone-btn-mute" aria-hidden="true" />
    <span className="landing-phone-btn-vol-up" aria-hidden="true" />
    <span className="landing-phone-btn-vol-down" aria-hidden="true" />
    <span className="landing-phone-btn-power" aria-hidden="true" />
    <div className="landing-phone-screen">
      <div className="landing-phone-statusbar" aria-hidden="true">
        <span className="landing-phone-time">9:41</span>
        <span className="landing-phone-island"><span className="landing-phone-lens" /></span>
        <span className="landing-phone-indicators">
          <span className="landing-phone-signal"><i /><i /><i /><i /></span>
          <span className="landing-phone-battery"><i /></span>
        </span>
      </div>
      <div className="landing-phone-viewport">{children}</div>
      <div className="landing-phone-homebar" aria-hidden="true" />
    </div>
  </div>
);

const PhoneImage = ({ niche, view, alt, eager }: { niche: Niche; view: ProductView; alt: string; eager?: boolean }) => (
  <img src={`/landing/phone-${niche}-${view}.webp`} alt={alt} width="780" height="1588"
    decoding="async" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} />
);

export const Landing = () => {
  const [menu, setMenu] = useState(false);
  const [params, setParams] = useSearchParams();
  const selectedNiche = params.get('tipo');
  const niche: Niche = selectedNiche === 'beauty' ? 'beauty' : 'barber';
  const nicheChosen = selectedNiche === 'barber' || selectedNiche === 'beauty';
  // Nicho sempre barber|beauty (default visual); ViewContent/engajamento usam o valor exibido.
  const trackingNiche = niche;
  const returningFromDemo = params.get('origem') === 'demo';
  const [interactive, setInteractive] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const activeView = demoViews.find(item => item.id === params.get('tela')) ?? demoViews[0];
  const view = activeView.id;
  const signupHref = nicheChosen ? `/#/register?type=${niche}` : '/#/register';
  const demoHref = demoLink(niche, activeView.route);
  const productHref = (route: string) => {
    const tab = demoTabFor(route);
    if (!tab) return demoLink(niche, route);
    const query = new URLSearchParams();
    if (nicheChosen) query.set('tipo', niche);
    query.set('tela', tab);
    return `/#/landing?${query.toString()}`;
  };
  const scene = nicheScenes[niche];

  useMetaLandingEngagement(trackingNiche);
  useMetaSectionViews(trackingNiche);
  useMetaDemoBridge(trackingNiche, interactive);

  useEffect(() => {
    const root = document.documentElement;
    const previousSurface = root.dataset.surface;
    const previousTitle = document.title;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const previousColor = themeColor?.getAttribute('content');
    themeColor?.setAttribute('content', '#202833');
    root.dataset.surface = 'marketing';
    const viewport = document.querySelector('meta[name="viewport"]');
    const previous = viewport?.getAttribute('content');
    viewport?.setAttribute('content', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
    document.title = `AgendiX — ${nicheScenes[niche].title.replace(/\.$/, '')}`;
    return () => {
      if (previousSurface) root.dataset.surface = previousSurface;
      else delete root.dataset.surface;
      if (viewport && previous !== null && previous !== undefined) viewport.setAttribute('content', previous);
      else viewport?.removeAttribute('content');
      if (previousColor != null) themeColor?.setAttribute('content', previousColor);
      document.title = previousTitle;
    };
  }, [niche]);

  useEffect(() => {
    if (!menu) return;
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
  }, [menu]);

  const scrollTo = (id: string) => {
    setMenu(false);
    const target = document.getElementById(id);
    target?.scrollIntoView?.({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    target?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!returningFromDemo) return;
    const target = document.getElementById('demonstracao');
    target?.scrollIntoView({ behavior: 'instant' });
    target?.focus({ preventScroll: true });
  }, [returningFromDemo]);

  const updateChoice = (key: 'tipo' | 'tela', value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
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
  // Só abre o iframe: DemoStart/ScreenView vêm da 1ª interação real dentro da demo.
  const startEmbeddedDemo = () => { setInteractive(true); };
  const onDemoTab = (id: (typeof demoViews)[number]['id']) => {
    metaTracker.demoStart(trackingNiche);
    trackLandingDemoScreen(id, trackingNiche);
    updateChoice('tela', id);
  };
  const onWhatsApp = () => { metaTracker.whatsAppClick(trackingNiche); };
  return (
    <div className="landing">
      <a className="landing-skip" href="#landing-main" onClick={event => { event.preventDefault(); scrollTo('landing-main'); }}>Pular para o conteúdo</a>
      <header className="landing-nav" ref={header}>
        <div className="landing-wrap wrap landing-nav-row">
          <a href="/#/landing" className="landing-brand" aria-label="AgendiX, início" onClick={() => window.scrollTo(0, 0)}>
            <img src="/landing/agendix-logo-header.webp" width="640" height="215" alt="AgendiX" decoding="async" />
          </a>
          <nav id="landing-navigation" ref={navigation} className={menu ? 'landing-links is-open' : 'landing-links'} aria-label="Navegação principal">
            <button type="button" onClick={() => scrollTo('produto')}>Site</button>
            <button type="button" onClick={() => scrollTo('fila')}>Fila</button>
            <button type="button" onClick={() => scrollTo('clientes')}>Clientes</button>
            <button type="button" onClick={() => scrollTo('gestao')}>Gestão</button>
            <button type="button" className="landing-links-more" onClick={() => scrollTo('demonstracao')}>Demonstração</button>
            <button type="button" className="landing-links-more" onClick={() => scrollTo('historia')}>Nossa história</button>
            <a className="landing-salon-link" href="/#/register?type=beauty" onClick={() => trackLandingCta('free_trial_salon', 'beauty', 'header')}>Criar conta para salão</a>
          </nav>
          <div className="landing-nav-actions">
            <a href="/#/login">Entrar</a>
            <a className="landing-button" href={signupHref} onClick={() => trackLandingCta('free_trial_header', trackingNiche, 'header')}>Criar conta <ArrowRight size={15} aria-hidden="true" /></a>
          </div>
          <button type="button" ref={menuTrigger} className="landing-menu" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-controls="landing-navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            {menu ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main id="landing-main" tabIndex={-1}>
        <section className="landing-hero" data-meta-section="hero" data-niche={niche} aria-labelledby="landing-title">
          <div className="landing-wrap wrap landing-hero-layout">
            <div className="landing-hero-copy">
              <h1 id="landing-title">{scene.title}</h1>
              <p className="landing-offer-line">Site com agenda. Fila. Clientes. A gestão do dia.</p>
              <p>{heroLede}</p>
              <BusinessSelector niche={niche} label="Seu tipo de negócio" onChange={chooseNiche} />
              <div className="landing-hero-actions">
                <a href={signupHref} className="landing-button" aria-describedby="landing-trial-terms" onClick={() => trackLandingCta('free_trial_hero', trackingNiche, 'hero')}>Crie sua conta grátis <ArrowRight size={18} aria-hidden="true" /></a>
                <button type="button" className="landing-text-link landing-demo-jump" onClick={() => scrollTo('demonstracao')}>Testar demonstração <ArrowDown size={16} aria-hidden="true" /></button>
                <span className="landing-no-card" id="landing-trial-terms"><Check size={15} aria-hidden="true" /> {trialTerms}</span>
              </div>
            </div>
            <div className="landing-hero-product" data-niche={niche}>
              <a href={demoLink(niche, 'book/simulacao')} className="landing-product-stage" aria-label="Abre o agendamento online na demonstração do AgendiX." onClick={() => { metaTracker.demoStart(trackingNiche); trackLandingDemoScreen('booking', trackingNiche); }}>
                <div className="landing-hero-atmosphere" aria-hidden="true">
                  <img src={scene.photo} alt="" width="1600" height="1067" decoding="async" fetchPriority="high" />
                </div>
                <div className="landing-hero-device">
                  <PhoneFrame niche={niche}><PhoneImage niche={niche} view="booking" eager alt="" /></PhoneFrame>
                </div>
              </a>
              <p className="landing-hero-screen-label">{businesses[niche]} · Dados fictícios</p>
            </div>
          </div>
        </section>

        <section id="produto" className="landing-product" aria-labelledby="landing-product-title" tabIndex={-1}>
          <article className="landing-room landing-room-site" data-meta-section="feature_booking">
            <div className="landing-wrap wrap landing-room-copy">
              <h2 id="landing-product-title">Seu site, com o agendamento incluído.</h2>
              <p>Serviços, preços, horários, equipe e endereço viram o site da casa. O cliente escolhe o horário sozinho, pelo seu link.</p>
            </div>
          </article>

          <article id="fila" className="landing-room landing-room-fila" data-meta-section="feature_fila" tabIndex={-1}>
            <div className="landing-wrap wrap landing-room-stack">
              <div className="landing-room-copy">
                <h2>Quem é o próximo.</h2>
                <p>Quem chega sem marcar entra pelo celular. Você vê a ordem, quem está na cadeira e quem vem em seguida.</p>
              </div>
              <a className="landing-room-device" href={productHref('fila')} onClick={openProduct('fila')}>
                <PhoneFrame niche={niche}>
                  <PhoneImage niche={niche} view="fila" alt={`Fila de espera do AgendiX com dados fictícios de ${businesses[niche]}`} />
                </PhoneFrame>
              </a>
            </div>
          </article>

          <article id="clientes" className="landing-room landing-room-clientes" data-meta-section="feature_clientes" tabIndex={-1}>
            <div className="landing-wrap wrap landing-room-grid landing-room-grid-flip">
              <div className="landing-room-copy">
                <h2>Quem sumiu, você chama de volta.</h2>
                <p>Cada visita fica no cadastro. Quem sumiu há mais de 35 dias, para chamar de volta.</p>
              </div>
              <a className="landing-room-device" href={productHref('clientes?filter=Inativo')} onClick={openProduct('clientes?filter=Inativo')}>
                <PhoneFrame niche={niche}>
                  <PhoneImage niche={niche} view="clientes" alt={`Clientes do AgendiX com dados fictícios de ${businesses[niche]}`} />
                </PhoneFrame>
              </a>
            </div>
          </article>

          <article id="gestao" className="landing-room landing-room-gestao" tabIndex={-1}>
            <div className="landing-wrap wrap">
              <div className="landing-room-grid">
                <div className="landing-room-copy">
                  <h2>A cadeira, o caixa e a equipe.</h2>
                  <p>Entre um cliente e outro, você vê a equipe, o que entrou no caixa e quanto a hora rendeu.</p>
                </div>
                <img className="landing-team-photo" src={scene.productSrc} srcSet={scene.productSet} sizes="(max-width: 760px) 100vw, 42vw" loading="lazy" width="1536" height="1024" alt={scene.productAlt} />
              </div>
              <ul className="landing-product-list landing-gestao-links">
                {productViews.filter(item => item.id !== 'booking' && item.id !== 'clientes').map(({ id, label, route, section, benefit }) => (
                  <li key={id} data-meta-section={section ?? undefined}>
                    <a href={productHref(route)} onClick={openProduct(route)}>
                      <span>
                        <h3>{label}</h3>
                        <p>{benefit}</p>
                      </span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </a>
                  </li>
                ))}
                {teamViews.filter(item => item.route !== 'fila').map(({ label, route, section, benefit }) => (
                  <li key={route} data-meta-section={section}>
                    <a href={productHref(route)} onClick={openProduct(route)}>
                      <span>
                        <h3>{label}</h3>
                        <p>{benefit}</p>
                      </span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </section>

        <LandingPresencaShowcase
          niche={niche}
          onNicheChange={chooseNiche}
          signupHref={signupHref}
          trackingNiche={trackingNiche}
        />

        <section id="demonstracao" className="landing-demo-section" data-meta-section="demo" aria-labelledby="landing-demo-title" tabIndex={-1}>
          <div className="landing-wrap wrap">
            <div className="landing-demo-intro">
              <h2 id="landing-demo-title">Teste sem criar conta.</h2>
              <p>As mesmas telas, com dados de exemplo.</p>
            </div>
            <div className="landing-demo-view-tabs" role="group" aria-label="Tela da demonstração">
              {demoViews.map(({ id, label, icon: Icon }) => (
                <button type="button" key={id} aria-pressed={view === id} onClick={() => onDemoTab(id)}>
                  <Icon size={17} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            <div className="landing-demo-stage">
              <div className="landing-demo-controls">
                <p className="landing-demo-task" aria-live="polite">{activeView.task}</p>
                <div className="landing-demo-start">
                  <button type="button" className="landing-button landing-demo-embed-action" aria-expanded={interactive} aria-controls="landing-demo-screen" onClick={() => (interactive ? setInteractive(false) : startEmbeddedDemo())}>
                    {interactive ? 'Fechar a simulação' : 'Explorar a simulação'} {interactive ? <X size={18} aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                  <a className="landing-button landing-demo-mobile-action" href={demoHref} onClick={() => { metaTracker.demoStart(trackingNiche); trackLandingDemoScreen(view, trackingNiche); }}>Explorar a simulação <ArrowRight size={18} aria-hidden="true" /></a>
                  <a className="landing-text-link landing-demo-fullscreen" href={demoHref} onClick={() => { metaTracker.demoStart(trackingNiche); trackLandingDemoScreen(view, trackingNiche); }}>Abrir em tela cheia <ArrowRight size={16} aria-hidden="true" /></a>
                </div>
              </div>
              <figure className="landing-demo-preview" id="landing-demo-screen">
                <div className="landing-demo-frame" data-view={view} data-interactive={interactive}>
                  <div className="landing-demo-poster">
                    <PhoneImage niche={niche} view={view} alt={`${activeView.label} do AgendiX com dados fictícios de ${businesses[niche]}`} />
                  </div>
                  {interactive && (
                    <iframe key={demoHref} title={`Simulação interativa ${niche === 'barber' ? 'da barbearia' : 'do salão'}: ${activeView.label}`} src={`/demo-preview${demoHref.slice(1)}`} sandbox="allow-scripts allow-same-origin allow-forms" />
                  )}
                </div>
                <figcaption>{activeView.label} · {businesses[niche]}</figcaption>
              </figure>
            </div>
            <div className="landing-demo-conversion">
              <p>Curtiu? Coloque seus serviços, horários e números reais em poucos minutos.</p>
              <a className="landing-text-link" href={signupHref} onClick={() => trackLandingCta('free_trial_demo', trackingNiche, 'demo')}>Crie sua conta grátis <ArrowRight size={18} aria-hidden="true" /></a>
            </div>
          </div>
        </section>

        <section id="historia" className="landing-story" aria-labelledby="landing-story-title" tabIndex={-1}>
          <div className="landing-wrap wrap landing-story-grid">
            <figure className="landing-story-photo">
              <img src={scene.storySrc} srcSet={scene.storySet} sizes="(max-width: 760px) 100vw, 46vw" width="1600" height="1067" loading="lazy" alt={scene.storyAlt} />
            </figure>
            <div className="landing-story-copy">
              <h2 id="landing-story-title">Por que o AgendiX nasceu</h2>
              <p>Rhian Lepore cresceu entre barbearias e salões. Viu de perto o que acontece quando o dono passa o dia inteiro atendendo: a agenda gira, o dinheiro entra, mas falta tempo — e clareza — para olhar os números.</p>
              <blockquote className="landing-story-quote">
                <p>“Vi meus pais trabalhando para o negócio, sem que o negócio trabalhasse para eles. Ter clientes e dinheiro entrando não bastava. Era preciso entender os custos, organizar as contas e saber o que realmente sobrava. Foi por isso que criei o AgendiX.”</p>
                <footer>Rhian Lepore, criador do AgendiX</footer>
              </blockquote>
              <p className="landing-story-slogan">Você cresce. O AgendiX acompanha você e ajuda seu negócio a ir além.</p>
            </div>
          </div>
        </section>

        <section className="landing-onboarding" data-meta-section="offer" aria-labelledby="landing-setup-title">
          <div className="landing-wrap wrap landing-onboarding-grid">
            <h2 id="landing-setup-title">Comece sem travar o seu dia</h2>
            <ol className="landing-steps">
              {setupSteps.map(({ title }) => (
                <li key={title}>
                  <h3>{title}</h3>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-faq" data-meta-section="faq" aria-labelledby="landing-faq-title">
          <div className="landing-wrap wrap landing-faq-grid">
            <div>
              <h2 id="landing-faq-title">Perguntas frequentes</h2>
              <a className="landing-text-link" href={supportHref} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp}>Tirar dúvida no WhatsApp <ArrowRight size={16} aria-hidden="true" /></a>
            </div>
            <div className="landing-questions">
              {questions.map(({ id, question, answer }) => (
                <details key={id} onToggle={event => {
                  if ((event.currentTarget as HTMLDetailsElement).open) metaTracker.faqOpen(id, trackingNiche);
                }}>
                  <summary>{question}<ChevronDown size={20} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-close" data-meta-section="cta_final" aria-labelledby="landing-close-title">
          <div className="landing-wrap wrap">
            <h2 id="landing-close-title">Comece hoje, sem cartão.</h2>
            <div className="landing-close-action">
              <a className="landing-button" href={signupHref} onClick={() => trackLandingCta('free_trial_final', trackingNiche, 'final')}>Crie sua conta grátis <ArrowRight size={18} aria-hidden="true" /></a>
              <span className="landing-no-card"><Check size={15} aria-hidden="true" /> {trialTerms}</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap wrap landing-footer-row">
          <a className="landing-brand" href="/#/landing" aria-label="AgendiX, voltar ao início" onClick={() => window.scrollTo(0, 0)}><img src="/landing/agendix-logo-header.webp" width="640" height="215" alt="" loading="lazy" decoding="async" /></a>
          <nav aria-label="Links legais">
            <button type="button" onClick={() => scrollTo('historia')}>Nossa história</button>
            <a href="/#/termos">Termos de uso</a>
            <a href="/#/privacidade">Privacidade</a>
          </nav>
          <a href={supportHref} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp}>Suporte no WhatsApp <ArrowRight size={16} aria-hidden="true" /></a>
          <small>© {new Date().getFullYear()} AgendiX</small>
          <small>Fotos da demonstração · Pexels</small>
        </div>
      </footer>
    </div>
  );
};
