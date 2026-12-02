import React, { useEffect, useMemo, useState } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTomorrowReminders } from '@/hooks/useTomorrowReminders';
import { useBrutalTheme } from '@/hooks/useBrutalTheme';
import { useWhatsAppTemplates } from '@/hooks/useWhatsAppTemplates';
import { useToast } from '@/components/ui/Toast';
import { ErrorState } from '@/components/ui/ErrorState';
import { attendeeLabel } from '@/utils/appointmentAttendees';
import { formatTimeInTimeZone } from '@/utils/businessTimezone';
import { openWhatsApp } from '@/utils/openWhatsApp';
import {
  buildReminderManageLine,
  buildTomorrowReminderMessage,
  hasWhatsAppNumber,
  reminderProgress,
} from '@/utils/tomorrowReminders';
import { markAppointmentWhatsAppReminderKeepalive, type TomorrowReminderRow } from '@/services/tomorrowReminders';
import { isDemoMode } from '@/lib/demo/mode';
import type { WhatsAppRegion, WhatsAppTheme } from '@/utils/whatsappTemplates';

export interface TomorrowRemindersCardProps {
  timeZone: string;
  selectedDate: Date;
  businessSlug?: string | null;
  enableSelfRescheduling?: boolean | null;
  cancelCutoffHours?: number | null;
}

const UNSAVED = 'O WhatsApp abriu, mas o lembrete não ficou salvo. Toque de novo para tentar.';

function clock(iso: string, timeZone: string): string {
  try {
    return formatTimeInTimeZone(iso, timeZone);
  } catch {
    return '';
  }
}

function remindedLabel(iso: string, timeZone: string, name: string | null | undefined): string {
  const time = clock(iso, timeZone);
  const who = name?.trim();
  if (!time) return 'Lembrado';
  return who ? `Lembrado às ${time} · ${who}` : `Lembrado às ${time}`;
}

/**
 * A lista vem da RPC, que já corta pelo fuso do estabelecimento e pela
 * permissão. A tela não filtra de novo pelo relógio do celular.
 * O cartão só aparece com o dia de hoje selecionado e começa recolhido,
 * para a grade da agenda caber na primeira tela.
 */
export const TomorrowRemindersCard: React.FC<TomorrowRemindersCardProps> = ({
  timeZone,
  selectedDate,
  businessSlug,
  enableSelfRescheduling = true,
  cancelCutoffHours,
}) => {
  const { companyId, businessName, region, userType, role } = useAuth();
  const { colors, accent, classes, status } = useBrutalTheme();
  const { templates } = useWhatsAppTemplates();
  const { showToast } = useToast();
  const { data, isError, refetch, mark, rememberLocally, confirmSaved } = useTomorrowReminders();
  const [open, setOpen] = useState(() => isDemoMode());
  const theme: WhatsAppTheme = userType === 'beauty' ? 'beauty' : 'barber';
  const whatsAppRegion: WhatsAppRegion = region === 'PT' ? 'PT' : 'BR';
  const disabled = templates.appointment_reminder?.enabled === false;
  const rows = data ?? [];
  const selectedIsToday = selectedDate.toDateString() === new Date().toDateString();

  useEffect(() => {
    if (!companyId) return undefined;
    const refresh = () => {
      if (document.visibilityState === 'hidden') return;
      void refetch();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [companyId, refetch]);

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

  if (!companyId || data === null || !selectedIsToday) return null;
  if (disabled && role !== 'owner') return null;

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
    if (disabled) return;
    const built = messageFor(row);
    if (!built.hasWhatsApp) return;
    let leaving = false;
    const opened = openWhatsApp(built.url, undefined, {
      beforeLeave: () => {
        leaving = true;
        const rollback = rememberLocally(row.appointment_id);
        void markAppointmentWhatsAppReminderKeepalive(row.appointment_id).then((saved) => {
          if (saved) {
            confirmSaved();
            return;
          }
          rollback();
          showToast(UNSAVED, 'warning');
        });
      },
    });
    if (!opened) {
      showToast('Não consegui abrir o WhatsApp. Tente de novo.', 'warning');
      return;
    }
    if (leaving) return;
    mark.mutate(row.appointment_id, {
      onError: () => showToast(UNSAVED, 'warning'),
    });
  };

  const canToggle = !waiting && !showError && rows.length > 0;

  return (
    <section data-testid="tomorrow-reminders" className={`shrink-0 min-w-0 overflow-x-hidden rounded-xl border px-3 py-2 ${colors.card} ${colors.border}`}>
      <div className="flex min-w-0 items-center gap-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent.bgDim} ${accent.text}`}>
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold leading-snug ${colors.text}`}>Lembretes de amanhã</p>
          {disabled && (
            <p className={`text-xs leading-snug ${colors.textSecondary}`}>Desativado em Ajustes</p>
          )}
          {!disabled && waiting && (
            <p data-testid="tomorrow-reminders-loading" className={`text-xs leading-snug ${colors.textSecondary}`} role="status">
              Carregando os lembretes de amanhã…
            </p>
          )}
          {!disabled && !waiting && !showError && rows.length === 0 && (
            <p data-testid="tomorrow-reminders-empty" className={`text-xs leading-snug ${colors.textSecondary}`}>
              Nenhum atendimento amanhã
            </p>
          )}
          {!disabled && (progress.label || progress.allReminded) && (
            <p className={`text-xs leading-snug ${progress.allReminded ? status.success : colors.textSecondary}`}>
              {progress.label && (
                <span data-testid="tomorrow-reminders-progress" className="text-xs font-semibold">
                  {progress.label}
                </span>
              )}
              {progress.allReminded && (
                <span data-testid="tomorrow-reminders-all-done" className="text-xs font-semibold">
                  {progress.label ? ' · Todos lembrados' : 'Todos lembrados'}
                </span>
              )}
            </p>
          )}
        </div>
        {canToggle && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="tomorrow-reminders-list"
            onClick={() => setOpen((value) => !value)}
            className={`inline-flex min-h-12 shrink-0 items-center rounded-lg px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 ${classes.buttonGhost}`}
          >
            {open ? 'Ocultar lista' : 'Ver lista'}
          </button>
        )}
      </div>

      {disabled && role === 'owner' && (
        <p className={`mt-1 pl-10 text-sm leading-snug ${colors.textSecondary}`}>
          <a href="#/configuracoes/whatsapp" className={`font-semibold underline-offset-2 hover:underline ${accent.text}`}>
            Mensagens do WhatsApp
          </a>
        </p>
      )}

      {showError && (
        <ErrorState
          title="Não foi possível carregar os lembretes"
          message="Tente de novo em instantes."
          onRetry={() => { void refetch(); }}
        />
      )}

      {open && canToggle && (
        <div className="mt-2 space-y-2">
          {!disabled && !progress.label && (
            <p className={`text-sm ${colors.textSecondary}`}>Nenhum destes clientes tem WhatsApp.</p>
          )}
          <ul id="tomorrow-reminders-list" className="space-y-2">
            {prepared.map(({ row, label, hasWhatsApp, reminded }) => (
              <li key={row.appointment_id} className={`min-w-0 rounded-xl border px-3 py-3 ${colors.border} ${colors.surface}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${colors.surface} ${colors.textMuted} ${colors.border}`}>
                    {clock(row.appointment_time, timeZone)}
                  </span>
                  {reminded && row.reminded_at && (
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${status.success}`}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {remindedLabel(row.reminded_at, timeZone, row.reminded_by_name)}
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
                {hasWhatsApp && !disabled && (
                  <button
                    type="button"
                    aria-label={reminded ? `Reenviar lembrete para ${label}` : `Lembrar ${label} no WhatsApp`}
                    onClick={() => remind(row)}
                    className={`mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold sm:w-auto ${reminded ? classes.buttonOutline : classes.buttonPrimary}`}
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {reminded ? 'Reenviar' : 'Lembrar'}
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
