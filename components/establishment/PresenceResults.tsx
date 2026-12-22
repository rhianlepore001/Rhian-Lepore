import { useEffect, useState } from 'react';
import { discoveryLabels, loadPresenceResults } from '@/services/presence';
import { formatPrice } from '@/lib/establishment/model';

type Results = Awaited<ReturnType<typeof loadPresenceResults>>;
const channels = { google: 'Google', instagram: 'Instagram', qr: 'QR Code', site: 'Site sem canal' };

function Breakdown({ labels, counts }: { labels: Record<string, string>; counts: Record<string, number> }) {
  return (
    <dl className="se-breakdown">
      {Object.entries(labels).map(
        ([id, name]) =>
          counts[id] > 0 && (
            <div key={id}>
              <dt>{name}</dt>
              <dd>{counts[id]}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

export function PresenceResults({
  region,
  published,
  linkChanged,
  bookingAvailable,
  onCopy,
  onSetup,
}: {
  region: 'BR' | 'PT';
  published: boolean;
  linkChanged: boolean;
  bookingAvailable: boolean;
  onCopy: () => void;
  onSetup: () => void;
}) {
  const [results, setResults] = useState<Results | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setResults(undefined);
    void loadPresenceResults()
      .then((data) => {
        if (active) setResults(data);
      })
      .catch(() => {
        if (active) setResults(null);
      });
    return () => {
      active = false;
    };
  }, [attempt, published]);
  if (results === undefined) return <p role="status">Conferindo atendimentos…</p>;
  if (!results)
    return (
      <div className="se-publish-card">
        <p>Resultados indisponíveis agora.</p>
        <button className="se-secondary" type="button" onClick={() => setAttempt((n) => n + 1)}>
          Tentar novamente
        </button>
      </div>
    );
  const r = results;
  const responses = Object.values(r.declared).reduce((sum, n) => sum + n, 0);
  const offline = r.action !== 'booking' || !bookingAvailable;
  const byLink = (
    <>
      <h2>
        {r.total ? (
          <>
            <b>
              {r.linked} de {r.total}
            </b>{' '}
            atendimentos concluídos tiveram reserva com link identificado
          </>
        ) : (
          'Nenhum atendimento concluído no período'
        )}
      </h2>
      <Breakdown labels={channels} counts={r.links} />
      {r.linked > 0 && (
        <p>
          {r.paid && r.revenue !== null ? (
            <>
              <strong>{formatPrice(r.revenue, region)}</strong> em serviços com pagamento registrado em {r.paid} de{' '}
              {r.linked} atendimentos via link.
            </>
          ) : (
            'Sem pagamento confirmado no registro dos atendimentos via link.'
          )}
        </p>
      )}
      <p className="se-help">O link indica o caminho da reserva. Não mede acessos nem prova vendas adicionais.</p>
    </>
  );
  const declarations = (
    <>
      <p>
        {r.first
          ? `Origem informada em ${responses} de ${r.first} primeiras visitas.`
          : 'Nenhuma primeira visita informada.'}
      </p>
      <Breakdown labels={discoveryLabels} counts={r.declared} />
    </>
  );
  return (
    <section className="se-publish-card se-results" aria-label="Resultados do Presença">
      <span className="se-status-badge">Últimos 30 dias</span>
      {offline ? (
        <>
          <h2>
            {r.total ? (
              <>
                <b>
                  {r.first} de {r.total}
                </b>{' '}
                atendimentos foram informados como primeira visita
              </>
            ) : (
              'Nenhum atendimento concluído no período'
            )}
          </h2>
          {declarations}
        </>
      ) : (
        byLink
      )}
      <details>
        <summary>Reservas e origem dos clientes</summary>
        <div className="se-detail-content">
          <strong>Reservas por link</strong>
          <p>
            {r.bookings
              ? `${r.completed} de ${r.bookings} reservas com horário já passado tiveram atendimento.`
              : 'Nenhuma reserva identificada com horário já passado.'}{' '}
            Cada grupo conta uma vez, mesmo com atendimento parcial. Acima, cada pessoa atendida no grupo conta uma vez.
          </p>
          <p className="se-help">
            A reserva usa a data marcada. O atendimento usa a conclusão ou, em registros antigos, a data marcada. O
            valor exige lançamento pago e meio de pagamento em todos os serviços, sem produtos.
          </p>
          {r.linked > 0 && r.linked_first !== undefined && (
            <p>
              Dos {r.linked} atendimentos via link, {r.linked_first} foram informados como primeira visita.
            </p>
          )}
          <strong>Nos {r.total} atendimentos concluídos</strong>
          <p>
            {r.first} de primeira visita informada · {r.returning} de retorno · {r.total - r.first - r.returning} sem
            informação
          </p>
          {!offline && declarations}
          {offline && byLink}
          <p className="se-help">
            Equipe ou cliente podem informar a origem. Ela pode coincidir com um link. Não some os dois. Um atendimento
            anterior no histórico conta como retorno, mesmo se a resposta for diferente.
            {r.conflicts > 0 && ` Divergências no período: ${r.conflicts}.`}
          </p>
        </div>
      </details>
      {published &&
        (linkChanged ? (
          <p>
            O link de avaliação mudou no rascunho. Use <b>Publicar alterações</b> abaixo para atualizar os convites.
          </p>
        ) : !offline && !r.links.google ? (
          <>
            <p>
              Confira o campo <b>Site</b> do Perfil da Empresa no Google. Cole o link abaixo e teste no celular.
            </p>
            <button type="button" className="se-save" onClick={onCopy}>
              Copiar link do site para o Google
            </button>
          </>
        ) : !r.review_configured ? (
          <button type="button" className="se-save" onClick={onSetup}>
            Adicionar link de avaliação do Google
          </button>
        ) : (
          <p>Na Agenda, abra um atendimento concluído e toque em Solicitar avaliação para compartilhar o convite.</p>
        ))}
      {published &&
        !linkChanged &&
        !offline &&
        !r.links.google &&
        (!r.review_configured ? (
          <button type="button" className="se-secondary" onClick={onSetup}>
            Adicionar link de avaliação do Google
          </button>
        ) : (
          <p className="se-help">
            Para compartilhar o convite, abra um atendimento concluído na Agenda e toque em Solicitar avaliação.
          </p>
        ))}
      {offline && published && (
        <p className="se-help">Para divulgar, use o link do campo Site no Perfil da Empresa no Google.</p>
      )}
      {offline && (
        <p className="se-help">
          Na Agenda, abra um atendimento concluído e toque em Origem do cliente se já souber como chegou.
        </p>
      )}
    </section>
  );
}
