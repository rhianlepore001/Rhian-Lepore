import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from './icons';
import { PhoneStage, type PhoneMode } from './PhoneStage';

type Niche = 'barber' | 'beauty';

interface ScenePhoto {
  productSrc: string;
  productSet: string;
  productAlt: string;
}

interface Step {
  id: string;
  anchorId?: string;
  meta: 'feature_booking' | 'feature_fila' | 'feature_clientes' | 'feature_financeiro' | 'feature_comissoes' | 'feature_hora';
  eyebrow: string;
  title: string;
  description: string;
  screen: 'site' | 'booking' | 'fila' | 'clientes' | 'finance' | 'commissions' | 'performance';
  route: string;
  href?: string;
  management?: boolean;
}

const STEP_IDS = ['booking', 'fila', 'clientes', 'hora', 'financeiro', 'comissoes'] as const;
const MANAGEMENT_IDS = new Set(['hora', 'financeiro', 'comissoes']);

const stepsFor = (niche: Niche): Step[] => {
  const siteSlug = niche === 'barber' ? 'demo-corte-fino' : 'demo-studio-aurora';
  return [
    {
      id: 'booking',
      anchorId: 'site',
      meta: 'feature_booking',
      eyebrow: 'Site',
      title: 'Seu site, com o agendamento incluído.',
      description: 'Serviços, preços, horários, equipe e endereço viram o site da casa. O cliente escolhe o horário sozinho, pelo seu link.',
      screen: 'site',
      route: `/site/${siteSlug}`,
      href: `/#/site/${siteSlug}`,
    },
    {
      id: 'fila',
      anchorId: 'fila',
      meta: 'feature_fila',
      eyebrow: 'Fila',
      title: 'Quem é o próximo.',
      description: 'Quem chega sem marcar entra pelo celular. Você vê a ordem, quem está na cadeira e quem vem em seguida.',
      screen: 'fila',
      route: 'fila',
    },
    {
      id: 'clientes',
      anchorId: 'clientes',
      meta: 'feature_clientes',
      eyebrow: 'Clientes',
      title: 'Quem sumiu, você chama de volta.',
      description: 'Cada visita fica no cadastro. Quem sumiu há mais de 35 dias, para chamar de volta.',
      screen: 'clientes',
      route: 'clientes?filter=Inativo',
    },
    {
      id: 'hora',
      meta: 'feature_hora',
      eyebrow: niche === 'barber' ? 'Hora de cadeira' : 'Hora de atendimento',
      title: niche === 'barber' ? 'Quanto rende cada hora de cadeira.' : 'Quanto rende cada hora de atendimento.',
      description: 'Quanto cada hora aberta rendeu, quanto precisa para pagar as contas e o que sobrou por hora.',
      screen: 'performance',
      route: 'resultados-por-hora',
      management: true,
    },
    {
      id: 'financeiro',
      meta: 'feature_financeiro',
      eyebrow: 'Financeiro',
      title: 'O que entra no caixa, o que sai e o que sobra.',
      description: 'Receita, despesas e o lucro do período, no movimento ilustrativo.',
      screen: 'finance',
      route: 'financeiro',
      management: true,
    },
    {
      id: 'comissoes',
      meta: 'feature_comissoes',
      eyebrow: 'Comissões',
      title: 'O que pagar a cada profissional.',
      description: 'O desempenho da equipe no mês e o que cada um tem a receber.',
      screen: 'commissions',
      route: 'financeiro?tab=commissions',
      management: true,
    },
  ];
};

const screenFile = (niche: Niche, screen: Step['screen']) => `/landing/phone-${niche}-${screen}.webp`;

const screenAlt = (step: Step, businessName: string) => {
  if (step.screen === 'site') return `Site de exemplo de ${businessName} no AgendiX, com dados fictícios`;
  if (step.screen === 'clientes') return `Clientes inativos no AgendiX com dados fictícios de ${businessName}`;
  return `${step.eyebrow} do AgendiX com dados fictícios de ${businessName}`;
};

export function FeaturesShowcase({
  niche,
  phoneMode,
  businessName,
  scene,
  productHref,
  onOpen,
}: {
  niche: Niche;
  phoneMode: PhoneMode;
  businessName: string;
  scene: ScenePhoto;
  productHref: (route: string) => string;
  onOpen: (route: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [active, setActive] = useState('booking');
  const [management, setManagement] = useState('hora');
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const steps = useMemo(() => stepsFor(niche), [niche]);
  const primary = steps.filter(step => !step.management);
  const managed = steps.filter(step => step.management);
  const current = steps.find(step => step.id === active) ?? steps[0];
  const currentManaged = managed.find(step => step.id === management) ?? managed[0];
  const selectStep = (step: Step) => {
    setActive(step.id);
    if (step.management) setManagement(step.id);
  };
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const apply = () => setDesktop(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      const id = visible[0]?.target.getAttribute('data-step-id');
      if (id) {
        setActive(id);
        if (MANAGEMENT_IDS.has(id)) setManagement(id);
      }
    }, { rootMargin: '-20% 0px -48% 0px', threshold: [0.15, 0.4, 0.7] });
    STEP_IDS.forEach(id => {
      const node = refs.current[id];
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [desktop]);

  const phone = (step: Step, video = false) => (
    <PhoneStage
      mode={phoneMode}
      src={screenFile(niche, step.screen)}
      alt={screenAlt(step, businessName)}
      videoSrc={video ? `/landing/demo-site-${niche}.mp4` : undefined}
    />
  );

  return (
    <section id="produto" className="landing-product" aria-labelledby="landing-product-title" tabIndex={-1}>
      <div className="landing-wrap landing-feature-grid">
        <div className="landing-feature-copy">
          {primary.map((step, index) => (
            <article
              key={step.id}
              id={step.anchorId}
              data-meta-section={step.meta}
              data-step-id={step.id}
              data-active={active === step.id ? 'true' : undefined}
              ref={element => { refs.current[step.id] = element; }}
              className={index === 0 ? 'landing-feature-block' : 'landing-feature-block landing-feature-block-next'}
              tabIndex={-1}
              onMouseEnter={() => { if (desktop) selectStep(step); }}
              onFocus={() => selectStep(step)}
            >
              <a href={step.href ?? productHref(step.route)} onClick={onOpen(step.route)}>
                <p className="landing-kicker">{step.eyebrow}</p>
                <h2 id={step.id === 'booking' ? 'landing-product-title' : undefined}>{step.title}</h2>
                <p>{step.description}</p>
              </a>
              {desktop ? null : (
                <div className="landing-step-phone">
                  {phone(step, step.id === 'booking')}
                  <p className="landing-fictitious">{businessName} · Dados fictícios</p>
                </div>
              )}
            </article>
          ))}

          <div id="gestao" className="landing-feature-manage" tabIndex={-1}>
            <p className="landing-kicker">Gestão</p>
            <h2>A cadeira, o caixa e a equipe.</h2>
            <p>Entre um cliente e outro, você vê quanto a hora rendeu, o que entrou no caixa e o que pagar à equipe.</p>
            {desktop ? (
              <ul className="landing-product-list">
                {managed.map(step => (
                  <li
                    key={step.id}
                    data-meta-section={step.meta}
                    data-step-id={step.id}
                    data-active={active === step.id ? 'true' : undefined}
                    ref={element => { refs.current[step.id] = element; }}
                    onMouseEnter={() => selectStep(step)}
                  >
                    <a
                      href={productHref(step.route)}
                      onFocus={() => selectStep(step)}
                      onClick={event => { selectStep(step); onOpen(step.route)(event); }}
                    >
                      <span>
                        <h3>{step.eyebrow}</h3>
                        <p>{step.title}</p>
                      </span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <div className="landing-manage-tabs" role="group" aria-label="Telas de gestão">
                  {managed.map(step => (
                    <button
                      key={step.id}
                      type="button"
                      data-meta-section={step.meta}
                      aria-pressed={management === step.id}
                      onClick={() => selectStep(step)}
                    >
                      {step.eyebrow}
                    </button>
                  ))}
                </div>
                <div className="landing-step-phone">
                  {phone(currentManaged)}
                  <p className="landing-fictitious">{currentManaged.eyebrow} · Dados fictícios</p>
                  <a
                    className="landing-text-link landing-manage-mobile-cta"
                    href={productHref(currentManaged.route)}
                    onClick={onOpen(currentManaged.route)}
                  >
                    {currentManaged.eyebrow} na simulação <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </>
            )}
          </div>

          <figure className="landing-atmosphere">
            <img
              className="landing-team-photo"
              src={scene.productSrc}
              srcSet={scene.productSet}
              sizes="(max-width: 760px) 100vw, 42vw"
              width="1536"
              height="1024"
              loading="lazy"
              alt={scene.productAlt}
            />
            <figcaption>Imagem de ambiente gerada. Para barbearias e salões no Brasil e em Portugal.</figcaption>
          </figure>
        </div>

        {desktop ? <div className="landing-sticky-phone">
          <p className="landing-sticky-label"><span>{current.eyebrow}</span><span>{businessName}</span></p>
          {phone(current, current.id === 'booking')}
          <p className="landing-fictitious">Dados fictícios</p>
          <div className="landing-sticky-index">
            {steps.map(step => (
              <button
                key={step.id}
                type="button"
                aria-label={`Mostrar ${step.eyebrow}`}
                aria-current={step.id === current.id ? 'true' : undefined}
                onClick={() => selectStep(step)}
                onFocus={() => selectStep(step)}
              >
                {step.eyebrow}
              </button>
            ))}
          </div>
        </div> : null}
      </div>
    </section>
  );
}
