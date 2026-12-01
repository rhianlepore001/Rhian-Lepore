import React, { useMemo } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTomorrowReminders } from '@/hooks/useTomorrowReminders';
import { useBrutalTheme } from '@/hooks/useBrutalTheme';
import { useWhatsAppTemplates } from '@/hooks/useWhatsAppTemplates';
import { useToast } from '@/components/ui/Toast';
import { ErrorState } from '@/components/ui/ErrorState';
import { attendeeLabel } from '@/utils/appointmentAttendees';
import { formatTimeInTimeZone, getDateStringInTimeZone } from '@/utils/businessTimezone';
import { openWhatsApp } from '@/utils/openWhatsApp';
import {
  buildReminderManageLine,
  buildTomorrowReminderMessage,
  hasWhatsAppNumber,
  reminderProgress,
} from '@/utils/tomorrowReminders';
import { markAppointmentWhatsAppReminderKeepalive, type TomorrowReminderRow } from '@/services/tomorrowReminders';
import type { WhatsAppRegion, WhatsAppTheme } from '@/utils/whatsappTemplates';

export interface TomorrowRemindersCardProps {
  timeZone: string;
  businessSlug?: string | null;
  enableSelfRescheduling?: boolean | null;
  cancelCutoffHours?: number | null;
}

function whenLabel(iso: string, timeZone: string): string {
  try {
    const date = getDateStringInTimeZone(iso, timeZone);
    const [, month, day] = date.split('-');
    return `${day}/${month} · ${formatTimeInTimeZone(iso, timeZone)}`;
  } catch {
    return '';
  }
}

/**
 * A lista vem da RPC, que já corta pelo fuso do estabelecimento e pela
 * permissão. A tela não filtra de novo pelo relógio do celular.
 */
export const TomorrowRemindersCard: React.FC<TomorrowRemindersCardProps> = ({
  timeZone,
  businessSlug,
  enableSelfRescheduling = true,
  cancelCutoffHours,
}) => {
  const { companyId, businessName, region, userType } = useAuth();
  const { colors, accent, classes, status } = useBrutalTheme();
  const { templates } = useWhatsAppTemplates();
  const { showToast } = useToast();
  const { data, isError, refetch, mark } = useTomorrowReminders();
  const theme: WhatsAppTheme = userType === 'beauty' ? 'beauty' : 'barber';
  const whatsAppRegion: WhatsAppRegion = region === 'PT' ? 'PT' : 'BR';
  const rows = data ?? [];

  const prepared = useMemo(() => rows.map((row) => {
    const label = attendeeLabel({
      clientName: row.client_name,
      dependent_id: row.dependent_id,
      attendee_name: row.attendee_name,
    });
    const hasWhatsApp = hasWhatsAppNumber(row.client_phone, whatsAppRegion);
    return { row, label, hasWhatsApp, reminded: Boolean(row.reminded_at) };
  }), [rows, whatsAppRegion]);

  const progress = reminderProgress(prepared);
  const showError = isError && data === undefined;
  const waiting = data === undefined && !isError;

  if (!companyId || data === null) return null;

  const messageFor = (row: TomorrowReminderRow) => buildTomorrowReminderMessage({
    theme,
    region: whatsAppRegion,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    dependentId: row.dependent_id,
    attendeeName: row.attendee_name,
    service: row.service,
    professionalName: row.professional_name,
    businessName,
    appointmentTime: row.appointment_time,
    timeZone,
    template: templates.appointment_reminder,
    manageLine: buildReminderManageLine({
      origin: typeof window === 'undefined' ? '' : window.location.origin,
      slug: businessSlug,
      enableSelfRescheduling,
      cutoffHours: cancelCutoffHours,
      appointmentTime: row.appointment_time,
      timeZone,
      status: row.status,
    }),
  });

  const remind = (row: TomorrowReminderRow) => {
    const built = messageFor(row);
    if (!built.hasWhatsApp) return;
    let leaving = false;
    const opened = openWhatsApp(built.url, undefined, {
      beforeLeave: () => {
        leaving = true;
        markAppointmentWhatsAppReminderKeepalive(row.appointment_id);
      },
    });
    if (!opened) {
      showToast('Não consegui abrir o WhatsApp. Tente de novo.', 'warning');
      return;
    }
    if (leaving) return;
    mark.mutate(row.appointment_id, {
      onError: () => {
        showToast('O WhatsApp abriu, mas o lembrete não ficou salvo. Toque de novo para tentar.', 'warning');
      },
    });
  };

  return (
    <section data-testid="tomorrow-reminders" className={`shrink-0 min-w-0 overflow-x-hidden rounded-xl border p-3 ${colors.card} ${colors.border}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent.bgDim} ${accent.text}`}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`text-sm font-semibold leading-snug ${colors.text}`}>Lembretes de amanhã</h2>
          <p className={`text-xs leading-snug ${colors.textSecondary}`}>Avise quem vem amanhã, um por um.</p>
        </div>
        {progress.label && (
          <p data-testid="tomorrow-reminders-progress" className={`text-sm font-semibold ${progress.allReminded ? status.success : colors.text}`}>
            {progress.label}
          </p>
        )}
      </div>

      {waiting && (
        <p data-testid="tomorrow-reminders-loading" className={`mt-3 text-sm ${colors.textSecondary}`} role="status">
          Carregando os lembretes de amanhã…
        </p>
      )}

      {showError && (
        <ErrorState
          title="Não foi possível carregar os lembretes"
          message="Tente de novo em instantes."
          onRetry={() => { void refetch(); }}
        />
      )}

      {!waiting && !showError && rows.length === 0 && (
        <p data-testid="tomorrow-reminders-empty" className={`mt-3 text-sm ${colors.textSecondary}`}>
          Nenhum atendimento amanhã
        </p>
      )}

      {!waiting && !showError && rows.length > 0 && (
        <div className="mt-3 space-y-2">
          {progress.allReminded && (
            <p data-testid="tomorrow-reminders-all-done" className={`text-sm font-semibold ${status.success}`}>
              Todos os lembretes de amanhã já foram enviados.
            </p>
          )}
          {!progress.label && (
            <p className={`text-sm ${colors.textSecondary}`}>Nenhum destes clientes tem WhatsApp.</p>
          )}
          <ul className="space-y-2">
            {prepared.map(({ row, label, hasWhatsApp, reminded }) => (
              <li key={row.appointment_id} className={`min-w-0 rounded-xl border px-3 py-3 ${colors.border} ${colors.surface}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${colors.surface} ${colors.textMuted} ${colors.border}`}>
                    {whenLabel(row.appointment_time, timeZone)}
                  </span>
                  {reminded && (
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${status.success}`}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Lembrado
                    </span>
                  )}
                  {!hasWhatsApp && (
                    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${colors.border} ${colors.textMuted}`}>
                      sem WhatsApp
                    </span>
                  )}
                </div>
                <p className={`mt-1.5 text-sm font-bold leading-snug break-words ${colors.text}`}>{label}</p>
                <p className={`text-sm leading-snug break-words ${colors.textSecondary}`}>
                  {row.service?.trim() || 'Atendimento'}
                  {' · '}
                  {row.professional_name?.trim() || 'A equipe'}
                </p>
                {hasWhatsApp && (
                  <button
                    type="button"
                    onClick={() => remind(row)}
                    className={`mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold sm:w-auto ${reminded ? classes.buttonSecondary : classes.buttonSuccess}`}
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {reminded ? `Reenviar lembrete para ${label}` : `Lembrar ${label} no WhatsApp`}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
