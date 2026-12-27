import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '../../contexts/AuthContext';
import { useBrutalTheme } from '../../hooks/useBrutalTheme';
import { isDemoMode } from '../../lib/demo/mode';
import { supabase } from '../../lib/supabase';

const count = z.number().int().nonnegative();
const summary = z.object({
  views: count, linked: count, booking: count, whatsapp: count, directions: count, limited: z.boolean(),
});

async function loadSummary() {
  const { data, error } = await supabase.rpc('presence_summary');
  if (error) throw error;
  return summary.nullable().parse(data);
}

export function PresencePreview() {
  const { user, companyId, role, isAuthenticated, loading } = useAuth();
  if (loading || !isAuthenticated || !user?.id || !companyId || role !== 'owner' || isDemoMode()) return null;
  const preference = `agendix:presence:collapsed:${user.id}:${companyId}`;
  return <OwnerPreview key={preference} preference={preference} />;
}

function OwnerPreview({ preference }: { preference: string }) {
  const { colors, accent, radius, classes } = useBrutalTheme();
  const panel = useId();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(preference) === '1';
    } catch {
      return false;
    }
  });
  const { data, isSuccess, fetchStatus } = useQuery({
    queryKey: ['dashboard', 'presence', preference],
    queryFn: loadSummary,
    retry: false,
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
  if (!isSuccess || fetchStatus !== 'idle' || !data) return null;

  const highlights = [
    { value: data.views, label: data.views === 1 ? 'abertura com consentimento' : 'aberturas com consentimento' },
    { value: data.linked, label: data.linked === 1 ? 'atendimento concluído com link identificado' : 'atendimentos concluídos com link identificado' },
    { value: data.booking, label: data.booking === 1 ? 'clique em Agendar' : 'cliques em Agendar' },
    { value: data.whatsapp, label: data.whatsapp === 1 ? 'clique no WhatsApp' : 'cliques no WhatsApp' },
    { value: data.directions, label: data.directions === 1 ? 'clique em Como chegar' : 'cliques em Como chegar' },
  ].filter(item => item.value > 0).slice(0, 2);
  if (!highlights.length) return null;

  const toggle = () => {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(preference, collapsed ? '0' : '1');
    } catch {
      return;
    }
  };
  const Chevron = collapsed ? ChevronDown : ChevronUp;
  return (
    <section aria-label="Presença" className={`border pl-3 pr-1 ${radius.card} ${colors.border} ${colors.card}`}>
      <div className="flex items-center gap-1">
        <h2 className={`flex flex-1 flex-wrap items-baseline gap-x-2 text-sm font-bold ${colors.text}`}>
          Presença
          <span className={`text-xs font-medium ${colors.textSecondary}`}>Últimos 30 dias</span>
        </h2>
        <Link
          to="/configuracoes/meu-site?aba=presenca"
          aria-label="Detalhes do Presença"
          className={`flex min-h-11 items-center rounded px-2 text-xs font-semibold hover:underline ${accent.text} ${classes.focusRing}`}
        >
          Detalhes
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-controls={panel}
          aria-label={collapsed ? 'Mostrar resumo do Presença' : 'Recolher resumo do Presença'}
          className={`flex h-11 w-11 items-center justify-center ${radius.button} ${colors.text} ${classes.focusRing}`}
        >
          <Chevron className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div id={panel} hidden={collapsed} className={`pr-2 pb-2 text-xs ${colors.textSecondary}`}>
        <ul className="flex flex-col gap-x-6 gap-y-1 sm:flex-row sm:flex-wrap">
          {highlights.map(({ label, value }) => (
            <li key={label} className="[overflow-wrap:anywhere]">
              <strong className={`mr-1 text-sm tabular-nums ${colors.text}`}>{value.toLocaleString('pt-BR')}</strong> {label}
            </li>
          ))}
        </ul>
        {data.limited && <p className="mt-1 font-semibold">Dados parciais</p>}
      </div>
    </section>
  );
}
