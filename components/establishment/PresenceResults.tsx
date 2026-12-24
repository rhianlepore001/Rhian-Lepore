import { useEffect, useState } from 'react';
import { discoveryLabels, loadPresenceResults, loadPresenceTraffic, type TrafficDays } from '@/services/presence';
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

const sources = {
  google: 'Google',
  instagram: 'Instagram',
  qr: 'QR Code',
  other: 'Outro link',
  unknown: 'Sem marca conhecida',
};
const actions = { booking: 'Agendar', whatsapp: 'WhatsApp', directions: 'Abrir rota' };
type Props = {
  region: 'BR' | 'PT';
  slug: string;
  published: boolean;
  linkChanged: boolean;
  reviewConfigured: boolean;
  bookingAvailable: boolean;
  copied?: boolean;
  onCopy: () => void;
  onSetup: () => void;
};

function useReport<T>(request: () => Promise<T>) {
  const [data, setData] = useState<T | null>();
  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      active = false;
      setData(null);
    }, 12000);
    request()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [request]);
  return data;
}

const activityLoaders = { 7: () => loadPresenceTraffic(7), 30: () => loadPresenceTraffic(30) };

function TrafficSnapshot({ days, reload, region }: { days: TrafficDays; reload: () => void; region: Props['region'] }) {
  const report = useReport(activityLoaders[days]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!report) return;
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [report]);
  if (report === undefined) return <p role="status">Conferindo a atividade…</p>;
  if (!report)
    return (
      <>
        <h2>Atividade indisponível</h2>
        <p>Não foi possível conferir as aberturas e os cliques. Você ainda pode testar e divulgar o site.</p>
        <button type="button" className="se-secondary" onClick={reload}>
          Tentar novamente
        </button>
      </>
    );
  const asOf = new Date(report.as_of);
  const delayed = Math.abs(now - asOf.getTime()) > 15 * 60000;
  const format = new Intl.DateTimeFormat(region === 'PT' ? 'pt-PT' : 'pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const stamp = (
    <div className="se-activity-stamp">
      <time dateTime={report.as_of}>Consulta de {format.format(asOf)}</time>
      <button type="button" onClick={reload}>
        Atualizar
      </button>
    </div>
  );
  if (delayed)
    return (
      <>
        <h2>Dados atrasados</h2>
        <p>Atualize para conferir a atividade mais recente.</p>
        {stamp}
      </>
    );
  const clicks = report.booking || report.whatsapp || report.directions;
  return (
    <>
      {report.limited && (
        <p role="status">
          <strong>Contagem parcial</strong> · O limite de eventos foi atingido. Parte da atividade ficou de fora.
        </p>
      )}
      {report.views ? (
        <>
          <h2>
            {report.views} {report.views === 1 ? 'abertura' : 'aberturas'}
          </h2>
          <p className="se-help">Só com permissão. A mesma pessoa pode abrir o site várias vezes.</p>
        </>
      ) : (
        <>
          <h2>Nenhuma abertura registrada</h2>
          <p>
            Contamos apenas com permissão. Pode ter havido acessos sem registro, inclusive antes de ativar a medição.
          </p>
        </>
      )}
      {!!clicks && (
        <div>
          <strong>Cliques nos botões</strong>
          <Breakdown
            labels={actions}
            counts={{ booking: report.booking, whatsapp: report.whatsapp, directions: report.directions }}
          />
          <p className="se-help">Um por botão em cada abertura. Clicar não confirma reserva ou atendimento.</p>
        </div>
      )}
      {!!report.views && !clicks && (
        <p>Ainda sem cliques registrados. Teste se o botão da casa é fácil de encontrar.</p>
      )}
      {(!!report.views || !!clicks) && (
        <details>
          <summary>Origem dos links</summary>
          <div className="se-detail-content">
            <Breakdown labels={sources} counts={report.sources} />
            <p className="se-help">
              A marca do link pode ser editada ou compartilhada. Sem marca conhecida inclui acessos diretos. Os cliques
              usam a data da ação e podem vir de uma abertura anterior ao período.
            </p>
          </div>
        </details>
      )}
      {stamp}
    </>
  );
}

export function PresenceResults(props: Props) {
  const [days, setDays] = useState<TrafficDays>(30);
  const [attempt, setAttempt] = useState(0);
  const [coreAttempt, setCoreAttempt] = useState(0);
  if (!props.published) return null;
  return (
    <>
      <section className="se-publish-card se-activity" aria-label="Atividade do site">
        <div className="se-activity-head">
          <strong>Atividade do site</strong>
          <div role="group" aria-label="Período da atividade do site">
            {([7, 30] as const).map((period) => (
              <button key={period} type="button" aria-pressed={period === days} onClick={() => setDays(period)}>
                {period} dias
              </button>
            ))}
          </div>
        </div>
        <TrafficSnapshot
          key={days + '-' + attempt}
          days={days}
          reload={() => setAttempt((n) => n + 1)}
          region={props.region}
        />
        <a
          className="se-secondary"
          target="_blank"
          rel="noopener noreferrer"
          href={`/#/site/${encodeURIComponent(props.slug)}?teste=1`}
        >
          Testar sem contar
        </a>
      </section>
      <CoreResults
        key={coreAttempt}
        region={props.region}
        bookingAvailable={props.bookingAvailable}
        retry={() => setCoreAttempt((n) => n + 1)}
      />
      <section className="se-publish-card se-results" aria-label="Divulgação e avaliações">
        <strong>Divulgue sua casa</strong>
        <p>
          No Perfil da Empresa no Google, cole o endereço no campo <b>Site</b>. Abra o link no celular para conferir.
        </p>
        <button type="button" className="se-save" onClick={props.onCopy}>
          <span role="status">
            {props.copied ? 'Link para o campo Site copiado.' : 'Copiar link do site para o Google'}
          </span>
        </button>
        {props.linkChanged ? (
          <p>
            O link de avaliação mudou no rascunho. Use <b>Publicar alterações</b> abaixo para atualizar os convites.
          </p>
        ) : props.reviewConfigured ? (
          <p>
            Para enviar um convite, abra um atendimento concluído na Agenda ou uma comanda encerrada no histórico da
            fila.
          </p>
        ) : (
          <button type="button" className="se-secondary" onClick={props.onSetup}>
            Adicionar link de avaliação do Google
          </button>
        )}
      </section>
    </>
  );
}

function CoreResults({
  region,
  bookingAvailable,
  retry,
}: Pick<Props, 'region' | 'bookingAvailable'> & { retry: () => void }) {
  const results = useReport(loadPresenceResults);
  if (results === undefined) return <p role="status">Conferindo atendimentos…</p>;
  if (!results)
    return (
      <div className="se-publish-card">
        <p>Atendimentos indisponíveis agora.</p>
        <button className="se-secondary" type="button" onClick={retry}>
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
      <p className="se-help">O link indica o caminho da reserva. Não comprova vendas adicionais.</p>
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
      <div className="se-activity-head">
        <strong>Atendimentos</strong>
        <span className="se-status-badge">Últimos 30 dias</span>
      </div>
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
          {r.linked > 0 && (
            <p>
              {r.linked} {r.linked === 1 ? 'atendimento concluído' : 'atendimentos concluídos'} com link identificado.
            </p>
          )}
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
      {offline && (
        <p className="se-help">
          Se já souber como a pessoa chegou, use Origem do cliente no atendimento concluído. Reservas em outra agenda
          não são sincronizadas.
        </p>
      )}
    </section>
  );
}
