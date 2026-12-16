import React, { useState } from 'react';
import { ArrowRight, MessageCircle, QrCode, Users, Wallet } from './icons';
import { ChairHourInteractiveCard } from './ChairHourInteractiveCard';
import { PhoneStage, type PhoneMode } from './PhoneStage';
import { useInViewReveal } from './useInViewReveal';

type Niche = 'barber' | 'beauty';
type ManageTab = 'financeiro' | 'comissoes';

interface QueueRow {
  pos: string;
  name: string;
  service: string;
  status: string;
  tone: 'active' | 'next' | 'waiting';
}

interface InactiveRow {
  name: string;
  meta: string;
  vip?: boolean;
}

const QUEUE_BY_NICHE: Record<Niche, readonly QueueRow[]> = {
  barber: [
    { pos: '01', name: 'Caio Martins', service: 'Corte masculino', status: 'Na cadeira', tone: 'active' },
    { pos: '02', name: 'Leonardo Dias', service: 'Corte + barba', status: 'Próximo · 14 min', tone: 'next' },
    { pos: '03', name: 'Rafael Nogueira', service: 'Barba', status: 'QR Code · 22 min', tone: 'waiting' },
  ],
  beauty: [
    { pos: '01', name: 'Patrícia Martins', service: 'Escova modelada', status: 'Em atendimento', tone: 'active' },
    { pos: '02', name: 'Sofia Dias', service: 'Hidratação', status: 'Próxima · 14 min', tone: 'next' },
    { pos: '03', name: 'Helena Rocha', service: 'Manicure', status: 'QR Code · 25 min', tone: 'waiting' },
  ],
};

const INACTIVE_BY_NICHE: Record<Niche, readonly InactiveRow[]> = {
  barber: [
    { name: 'Matheus Oliveira', meta: '4 visitas · há 40 dias' },
    { name: 'Thiago Carvalho', meta: '5 visitas · há 52 dias', vip: true },
  ],
  beauty: [
    { name: 'Larissa Oliveira', meta: '4 visitas · há 40 dias' },
    { name: 'Fernanda Carvalho', meta: '5 visitas · há 52 dias', vip: true },
  ],
};

export interface FeaturesShowcaseProps {
  niche: Niche;
  phoneMode: PhoneMode;
  businessName: string;
  productHref: (route: string) => string;
  onOpen: (route: string) => (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

export function FeaturesShowcase({
  niche,
  phoneMode,
  businessName,
  productHref,
  onOpen,
}: FeaturesShowcaseProps) {
  const [manageTab, setManageTab] = useState<ManageTab>('financeiro');
  const [queueOffset, setQueueOffset] = useState(0);
  const bentoReveal = useInViewReveal<HTMLElement>(0.08);
  const siteSlug = niche === 'barber' ? 'demo-corte-fino' : 'demo-studio-aurora';
  const siteHref = `/#/site/${siteSlug}`;
  const resultsHref = `/#/demo/${niche}/resultados-por-hora`;
  const baseQueueRows = QUEUE_BY_NICHE[niche];
  const queueRows = baseQueueRows.map((_, i) => {
    const client = baseQueueRows[(i + queueOffset) % baseQueueRows.length];
    return {
      ...client,
      pos: baseQueueRows[i].pos,
      status: baseQueueRows[i].status,
      tone: baseQueueRows[i].tone,
    };
  });
  const inactiveRows = INACTIVE_BY_NICHE[niche];
  const isFinance = manageTab === 'financeiro';

  return (
    <section
      id="produto"
      ref={bentoReveal.ref}
      className="landing-product agx-reveal"
      data-revealed={bentoReveal.revealed}
      aria-labelledby="landing-product-title"
      tabIndex={-1}
    >
      <div className="landing-wrap">
        <div className="agx-section-head">
          <div>
            <h2 id="landing-product-title">
              Da porta ao <em className="agx-editorial-accent">fechamento do caixa.</em>
            </h2>
            <p className="agx-section-sub">
              Cada ferramenta do dia a dia na mesma bancada: agendamento sem app, fila organizada, clientes inativos e lucro por hora.
            </p>
          </div>
          <span className="agx-head-pill">
            {businessName} · Simulação ilustrativa
          </span>
        </div>

        <div className="agx-bento-grid">
          <ChairHourInteractiveCard
            niche={niche}
            businessName={businessName}
            simHref={resultsHref}
            onOpenSim={onOpen('resultados-por-hora')}
          />

          <article
            id="site"
            className="agx-bento-card agx-bento-site"
            data-meta-section="feature_booking"
            tabIndex={-1}
          >
            <div className="agx-bento-head">
              <h3>Seu site, com o agendamento incluído.</h3>
              <p className="agx-bento-lead">
                Serviços, preços e equipe na bio ou no WhatsApp. O cliente escolhe o horário sozinho, pelo seu link, sem baixar aplicativo.
              </p>
            </div>

            <figure className="agx-site-stage landing-step-phone">
              <figcaption className="agx-bento-disclaimer">
                Site Presença · 12 s · Sem áudio
                <br />
                Dados e notas fictícios
              </figcaption>
              <PhoneStage
                key={niche}
                mode={phoneMode}
                src={`/landing/phone-${niche}-site.webp`}
                videoSrc={`/landing/demo-site-${niche}.mp4`}
                alt={`Site Presença de ${businessName}. A gravação percorre a capa, os serviços com preços, o antes e depois, a equipe e as notas de exemplo.`}
              />
            </figure>

            <div className="agx-bento-foot">
              <a className="landing-text-link" href={siteHref} onClick={onOpen(`/site/${siteSlug}`)}>
                Abrir site de exemplo <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </article>

          <article
            id="fila"
            className="agx-bento-card agx-bento-compact"
            data-meta-section="feature_fila"
            tabIndex={-1}
          >
            <div className="agx-bento-card-top">
              <div className="agx-bento-icon" aria-hidden="true">
                <QrCode size={18} />
              </div>
              <button
                type="button"
                className="agx-queue-advance"
                onClick={() => setQueueOffset(prev => (prev + 1) % baseQueueRows.length)}
              >
                <span className="agx-live-dot" aria-hidden="true" /> Chamar próximo
              </button>
            </div>

            <h3>Quem é o próximo?</h3>
            <p className="agx-bento-lead">
              Quem chega sem hora marcada entra pelo QR Code e acompanha a vez no celular sem perguntar no balcão.
            </p>

            <ul className="agx-queue-mini" aria-label="Exemplo de fila digital" aria-live="polite">
              {queueRows.map(row => (
                <li key={row.pos} data-tone={row.tone}>
                  <span className="agx-queue-pos">{row.pos}</span>
                  <div className="agx-queue-copy">
                    <strong>{row.name}</strong>
                    <span>{row.service}</span>
                  </div>
                  <span className="agx-queue-badge">{row.status}</span>
                </li>
              ))}
            </ul>

            <div className="agx-bento-foot">
              <span className="agx-bento-disclaimer">Exemplo ilustrativo · Dados fictícios</span>
              <a className="landing-text-link" href={productHref('fila')} onClick={onOpen('fila')}>
                Fila na simulação <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </article>

          <article
            id="clientes"
            className="agx-bento-card agx-bento-compact"
            data-meta-section="feature_clientes"
            tabIndex={-1}
          >
            <div className="agx-bento-card-top">
              <div className="agx-bento-icon" aria-hidden="true">
                <Users size={18} />
              </div>
              <span className="agx-neutral-tag">Filtro +35 dias</span>
            </div>

            <h3>Quem sumiu, você chama de volta.</h3>
            <p className="agx-bento-lead">
              Cada visita fica no histórico. Veja quem não volta há mais de 35 dias e puxe conversa no WhatsApp antes de perder o cliente.
            </p>

            <ul className="agx-inactive-mini" aria-label="Exemplo de clientes inativos">
              {inactiveRows.map(client => (
                <li key={client.name}>
                  <div>
                    <strong>
                      {client.name}
                      {client.vip ? <em className="agx-vip-chip">VIP</em> : null}
                    </strong>
                    <span>{client.meta}</span>
                  </div>
                  <span className="agx-whatsapp-chip" aria-hidden="true">
                    <MessageCircle size={14} /> WhatsApp
                  </span>
                </li>
              ))}
            </ul>

            <div className="agx-bento-foot">
              <span className="agx-bento-disclaimer">Exemplo ilustrativo · Dados fictícios</span>
              <a
                className="landing-text-link"
                href={productHref('clientes?filter=Inativo')}
                onClick={onOpen('clientes?filter=Inativo')}
              >
                Clientes inativos na simulação <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </article>

          <article id="gestao" className="agx-bento-card agx-bento-compact agx-bento-manage" tabIndex={-1}>
            <div className="agx-bento-card-top">
              <div className="agx-bento-icon" aria-hidden="true">
                <Wallet size={18} />
              </div>
              <div className="agx-manage-switch" role="group" aria-label="Telas de gestão">
                <button
                  type="button"
                  data-meta-section="feature_financeiro"
                  aria-pressed={isFinance}
                  onClick={() => setManageTab('financeiro')}
                >
                  Financeiro
                </button>
                <button
                  type="button"
                  data-meta-section="feature_comissoes"
                  aria-pressed={!isFinance}
                  onClick={() => setManageTab('comissoes')}
                >
                  Comissões
                </button>
              </div>
            </div>

            <h3>{isFinance ? 'O que entra, o que sai e o que sobra.' : 'O que pagar a cada profissional.'}</h3>
            <p className="agx-bento-lead">
              {isFinance
                ? 'Entradas, despesas e saldo do período sem parecer planilha — com conferência rápida entre atendimentos.'
                : 'Comissões calculadas automaticamente por profissional e ciclo, sem conta errada no fechamento.'}
            </p>

            <div className="agx-manage-panel" aria-live="polite">
              {isFinance ? (
                <div key={`fin-${niche}`} className="agx-split-summary">
                  <div className="agx-split-nums">
                    <div>
                      <span>Entradas</span>
                      <strong>{niche === 'barber' ? 'R$ 5.445,00' : 'R$ 8.920,00'}</strong>
                    </div>
                    <div>
                      <span>Despesas</span>
                      <strong>{niche === 'barber' ? 'R$ 2.850,00' : 'R$ 4.110,00'}</strong>
                    </div>
                    <div>
                      <span>Saldo líquido</span>
                      <strong className="agx-accent-num">{niche === 'barber' ? 'R$ 2.595,00' : 'R$ 4.810,00'}</strong>
                    </div>
                  </div>
                  <div className="agx-split-bar" aria-hidden="true">
                    <span className="agx-split-bar-a" />
                    <span className="agx-split-bar-b" />
                  </div>
                  <p className="agx-split-note">Dados ilustrativos do movimento no período.</p>
                </div>
              ) : (
                <div key={`com-${niche}`} className="agx-split-summary">
                  <div className="agx-split-nums">
                    <div>
                      <span>A pagar no ciclo</span>
                      <strong>{niche === 'barber' ? 'R$ 1.440,00' : 'R$ 2.180,00'}</strong>
                    </div>
                    <div>
                      <span>Repasse equipe</span>
                      <strong>{niche === 'barber' ? 'Lucas · R$ 764,00' : 'Luiza · R$ 1.240,00'}</strong>
                    </div>
                  </div>
                  <div className="agx-split-bar" aria-hidden="true">
                    <span className="agx-split-bar-a" />
                    <span className="agx-split-bar-b" />
                  </div>
                  <p className="agx-split-note">Simulação ilustrativa de fechamento de equipe.</p>
                </div>
              )}
            </div>

            <div className="agx-bento-foot">
              <a
                className="landing-text-link"
                href={productHref(isFinance ? 'financeiro' : 'financeiro?tab=commissions')}
                onClick={onOpen(isFinance ? 'financeiro' : 'financeiro?tab=commissions')}
              >
                {isFinance ? 'Financeiro na simulação' : 'Comissões na simulação'} <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
