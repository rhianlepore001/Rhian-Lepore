import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
  meta: 'feature_booking' | 'feature_fila' | 'feature_clientes' | 'feature_agenda' | 'feature_financeiro' | 'feature_comissoes' | 'feature_hora';
  eyebrow: string;
  title: string;
  description: string;
  screen: 'booking' | 'fila' | 'clientes' | 'agenda' | 'finance' | 'commissions' | 'performance';
  route: string;
  management?: boolean;
}

const STEPS: Step[] = [
  {
    id: 'booking',
    anchorId: 'site',
    meta: 'feature_booking',
    eyebrow: 'Site',
    title: 'Seu site, com o agendamento incluído.',
    description: 'Serviços, preços, horários, equipe e endereço viram o site da casa. O cliente escolhe o horário sozinho, pelo seu link.',
    screen: 'booking',
    route: 'book/simulacao',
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
    id: 'agenda',
    meta: 'feature_agenda',
    eyebrow: 'Agenda',
    title: 'A equipe inteira, num só lugar.',
    description: 'Aceite ou recuse pedidos feitos pelo link e veja os horários de cada profissional.',
    screen: 'agenda',
    route: 'agenda',
    management: true,
  },
  {
    id: 'financeiro',
    meta: 'feature_financeiro',
    eyebrow: 'Financeiro',
    title: 'O que entra, o que sai e o que sobra.',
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
  {
    id: 'hora',
    meta: 'feature_hora',
    eyebrow: 'Resultados por hora',
    title: 'Quanto rende cada hora de cadeira.',
    description: 'O faturamento do dia, as horas livres e onde ainda cabe mais um horário.',
    screen: 'performance',
    route: 'resultados-por-hora',
    management: true,
  },
];

const screenFile = (niche: Niche, screen: Step['screen']) => `/landing/phone-${niche}-${screen}.webp`;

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
  const [management, setManagement] = useState('agenda');
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const primary = STEPS.filter(step => !step.management);
  const managed = STEPS.filter(step => step.management);
  const current = STEPS.find(step => step.id === active) ?? STEPS[0];
  const currentManaged = managed.find(step => step.id === management) ?? managed[0];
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
      if (id) setActive(id);
    }, { rootMargin: '-32% 0px -42% 0px', threshold: [0.2, 0.45, 0.7] });
    STEPS.forEach(step => {
      const node = refs.current[step.id];
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, []);

  const phone = (step: Step, video = false) => (
    <PhoneStage
      mode={phoneMode}
      src={screenFile(niche, step.screen)}
      alt={`${step.eyebrow} do AgendiX com dados fictícios de ${businessName}`}
      videoSrc={video ? `/landing/demo-book-${niche}.mp4` : undefined}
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
              ref={element => { refs.current[step.id] = element; }}
              className={index === 0 ? 'landing-feature-block' : 'landing-feature-block landing-feature-block-next'}
              tabIndex={-1}
            >
              <a href={productHref(step.route)} onClick={onOpen(step.route)}>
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
            <p>Entre um cliente e outro, você vê a equipe, o que entrou no caixa e quanto a hora rendeu.</p>
            <div className="landing-manage-tabs" role="group" aria-label="Telas de gestão">
              {managed.map(step => (
                <button key={step.id} type="button" aria-pressed={management === step.id} onClick={() => { setManagement(step.id); setActive(step.id); }}>
                  Ver tela de {step.eyebrow}
                </button>
              ))}
            </div>
            {desktop ? null : (
              <div className="landing-step-phone">
                {phone(currentManaged)}
                <p className="landing-fictitious">{currentManaged.eyebrow} · Dados fictícios</p>
              </div>
            )}
            <ul className="landing-product-list">
              {managed.map(step => (
                <li
                  key={step.id}
                  data-meta-section={step.meta}
                  data-step-id={step.id}
                  ref={element => { refs.current[step.id] = element; }}
                >
                  <a href={productHref(step.route)} onClick={event => { setActive(step.id); setManagement(step.id); onOpen(step.route)(event); }}>
                    <span>
                      <h3>{step.eyebrow}</h3>
                      <p>{step.title}</p>
                    </span>
                    <ArrowRight size={20} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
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
            {STEPS.map(step => (
              <button key={step.id} type="button" aria-label={`Mostrar ${step.eyebrow}`} aria-current={step.id === current.id ? 'true' : undefined} onClick={() => setActive(step.id)}>
                {step.eyebrow}
              </button>
            ))}
          </div>
        </div> : null}
      </div>
    </section>
  );
}
