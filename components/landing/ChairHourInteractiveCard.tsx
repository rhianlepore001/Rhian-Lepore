import React, { useEffect, useState } from 'react';
import { ArrowRight } from './icons';

type Niche = 'barber' | 'beauty';

interface ChairHourService {
  id: string;
  label: string;
  durationMin: number;
  price: number;
  fixedCost: number;
  materialCost: number;
  commission: number;
  netProfit: number;
}

const SERVICES_BY_NICHE: Record<Niche, readonly ChairHourService[]> = {
  barber: [
    {
      id: 'corte',
      label: 'Corte masculino',
      durationMin: 40,
      price: 50,
      fixedCost: 15,
      materialCost: 3,
      commission: 20,
      netProfit: 12,
    },
    {
      id: 'combo',
      label: 'Corte + barba',
      durationMin: 60,
      price: 85,
      fixedCost: 22,
      materialCost: 6,
      commission: 34,
      netProfit: 23,
    },
    {
      id: 'selagem',
      label: 'Selagem capilar',
      durationMin: 90,
      price: 140,
      fixedCost: 30,
      materialCost: 18,
      commission: 49,
      netProfit: 43,
    },
  ],
  beauty: [
    {
      id: 'corte-fem',
      label: 'Corte feminino',
      durationMin: 60,
      price: 120,
      fixedCost: 32,
      materialCost: 6,
      commission: 48,
      netProfit: 34,
    },
    {
      id: 'mechas',
      label: 'Mechas e luzes',
      durationMin: 120,
      price: 340,
      fixedCost: 74,
      materialCost: 58,
      commission: 119,
      netProfit: 89,
    },
    {
      id: 'manicure',
      label: 'Manicure em gel',
      durationMin: 60,
      price: 95,
      fixedCost: 24,
      materialCost: 11,
      commission: 38,
      netProfit: 22,
    },
  ],
};

const formatBrl = (value: number) =>
  `R$ ${value.toFixed(2).replace('.', ',')}`;

export interface ChairHourInteractiveCardProps {
  niche: Niche;
  businessName: string;
  simHref: string;
  onOpenSim: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

export const ChairHourInteractiveCard: React.FC<ChairHourInteractiveCardProps> = ({
  niche,
  businessName,
  simHref,
  onOpenSim,
}) => {
  const options = SERVICES_BY_NICHE[niche];
  const [selectedId, setSelectedId] = useState<string>(options[1].id);

  useEffect(() => {
    setSelectedId(SERVICES_BY_NICHE[niche][1].id);
  }, [niche]);

  const active = options.find(item => item.id === selectedId) ?? options[0];
  const hourlyNet = (active.netProfit * 60) / active.durationMin;
  const fixedShare = active.fixedCost / active.price;
  const materialShare = active.materialCost / active.price;
  const commissionShare = active.commission / active.price;
  const profitShare = active.netProfit / active.price;
  const titleLabel = niche === 'barber' ? 'Hora de cadeira' : 'Hora de atendimento';

  return (
    <article
      id="hora"
      className="agx-bento-card agx-bento-chair"
      data-meta-section="feature_hora"
      tabIndex={-1}
    >
      <div className="agx-chair-main">
        <div className="agx-bento-head">
          <div>
            <h3>{titleLabel}</h3>
            <p className="agx-bento-lead">
              Veja quanto cada hora aberta rendeu, quanto paga as contas do espaço e o que realmente sobrou no caixa.
            </p>
          </div>
          <div className="agx-chair-tabs" role="group" aria-label="Simular composição por serviço">
            {options.map(item => (
              <button
                key={item.id}
                type="button"
                className="agx-chair-tab"
                aria-pressed={active.id === item.id}
                onClick={() => setSelectedId(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="agx-chair-meter" aria-live="polite">
          <div className="agx-chair-summary">
            <div>
              <span className="agx-chair-caption">Preço do serviço · {active.durationMin} min</span>
              <strong className="agx-chair-price">{formatBrl(active.price)}</strong>
            </div>
            <div className="agx-chair-net-box">
              <span className="agx-chair-caption">Sobra livre por hora aberta</span>
              <strong className="agx-chair-net">{formatBrl(hourlyNet)} / hora</strong>
            </div>
          </div>

          <div
            key={`${niche}-${active.id}`}
            className="agx-chair-bar"
            role="img"
            aria-label={`Divisão ilustrativa de ${active.label}: custo fixo ${formatBrl(active.fixedCost)}, materiais ${formatBrl(active.materialCost)}, comissão ${formatBrl(active.commission)} e lucro livre ${formatBrl(active.netProfit)}`}
          >
            <div className="agx-chair-seg agx-chair-seg-fixed" style={{ flexGrow: fixedShare }}>
              <span className="agx-chair-seg-fill" />
            </div>
            <div className="agx-chair-seg agx-chair-seg-material" style={{ flexGrow: materialShare }}>
              <span className="agx-chair-seg-fill" />
            </div>
            <div className="agx-chair-seg agx-chair-seg-commission" style={{ flexGrow: commissionShare }}>
              <span className="agx-chair-seg-fill" />
            </div>
            <div className="agx-chair-seg agx-chair-seg-profit" style={{ flexGrow: profitShare }}>
              <span className="agx-chair-seg-fill" />
            </div>
          </div>

          <dl className="agx-chair-legend">
            <div>
              <dt><span className="agx-dot agx-dot-fixed" aria-hidden="true" /> Custo fixo</dt>
              <dd>{formatBrl(active.fixedCost)}</dd>
            </div>
            <div>
              <dt><span className="agx-dot agx-dot-material" aria-hidden="true" /> Materiais</dt>
              <dd>{formatBrl(active.materialCost)}</dd>
            </div>
            <div>
              <dt><span className="agx-dot agx-dot-commission" aria-hidden="true" /> Comissão</dt>
              <dd>{formatBrl(active.commission)}</dd>
            </div>
            <div>
              <dt><span className="agx-dot agx-dot-profit" aria-hidden="true" /> Lucro livre</dt>
              <dd>{formatBrl(active.netProfit)}</dd>
            </div>
          </dl>
        </div>

        <div className="agx-bento-foot">
          <span className="agx-bento-disclaimer">Simulação ilustrativa · Dados fictícios</span>
          <a className="landing-text-link" href={simHref} onClick={onOpenSim}>
            {titleLabel} na simulação <ArrowRight size={16} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="agx-chair-screen">
        <div className="agx-mini-phone">
          <img
            src={`/landing/phone-${niche}-performance.webp`}
            alt={`Tela Resultados por hora do AgendiX com dados fictícios de ${businessName}`}
            width={990}
            height={2016}
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </article>
  );
};
