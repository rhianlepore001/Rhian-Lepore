import React, { useEffect, useId, useRef, useState } from 'react';
import { CalendarClock, Check, ChevronDown, X } from 'lucide-react';
import { useBrutalTheme } from '../../hooks/useBrutalTheme';
import { attendeeLabel } from '../../utils/appointmentAttendees';
import { formatCurrency, formatPhone, type Region } from '../../utils/formatters';
import {
  formatAgendaAlteracao,
  formatAgendaRequestsBanner,
  isClientEditPending,
} from '../../utils/clientEditRequest';
import { formatTimeInTimeZone, getDateStringInTimeZone, getTodayInTimeZone } from '../../utils/businessTimezone';

export interface AgendaPublicBookingItem {
  id: string;
  customer_name: string;
  customer_phone: string;
  /** Pessoa atendida neste pedido (pedido em grupo). `customer_name` segue sendo quem fez o pedido. */
  attendee_name?: string | null;
  group_id?: string | null;
  appointment_time: string;
  total_price: number;
  professional_id?: string | null;
  service_ids?: string[] | null;
  status?: string | null;
  is_edit?: boolean | null;
  original_appointment_time?: string | null;
  notes?: string | null;
  customer_notes?: string | null;
  observation?: string | null;
}

export interface AgendaPublicBookingMember {
  id: string;
  name: string;
}

export interface AgendaPublicBookingService {
  id: string;
  name: string;
}

export interface AgendaPublicBookingsProps {
  bookings: AgendaPublicBookingItem[];
  teamMembers: AgendaPublicBookingMember[];
  services: AgendaPublicBookingService[];
  currencyRegion: Region;
  timeZone?: string;
  onAccept: (booking: AgendaPublicBookingItem) => void;
  onReject: (bookingId: string) => void;
  canActOnBooking?: (booking: AgendaPublicBookingItem) => boolean;
  acceptError?: { id: string; message: string } | null;
  highlightedBookingId?: string | null;
}

function bookingNote(booking: AgendaPublicBookingItem): string {
  return (booking.notes || booking.customer_notes || booking.observation || '').trim();
}

function bookingServiceLabel(
  booking: AgendaPublicBookingItem,
  services: AgendaPublicBookingService[],
): string {
  const names = (booking.service_ids ?? [])
    .map((id) => services.find((s) => s.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length > 0) return names.join(', ');
  const count = booking.service_ids?.length ?? 0;
  return count === 1 ? '1 serviço' : `${count} serviços`;
}

export const AgendaPublicBookings: React.FC<AgendaPublicBookingsProps> = ({
  bookings,
  teamMembers,
  services,
  currencyRegion,
  timeZone = 'America/Sao_Paulo',
  onAccept,
  onReject,
  canActOnBooking = () => true,
  acceptError = null,
  highlightedBookingId = null,
}) => {
  const { colors, accent, classes } = useBrutalTheme();
  const [expanded, setExpanded] = useState(Boolean(highlightedBookingId || acceptError));
  const listId = useId();
  const highlightedRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (highlightedBookingId || acceptError) setExpanded(true);
  }, [highlightedBookingId, acceptError]);

  useEffect(() => {
    if (expanded && highlightedBookingId) {
      highlightedRef.current?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
    }
  }, [expanded, highlightedBookingId]);


  if (bookings.length === 0) return null;

  const banner = formatAgendaRequestsBanner({
    bookings,
    canActOnBooking,
    teamMembers,
  });

  return (
    <section data-testid="agenda-public-bookings" className="shrink-0 space-y-2">
      <button
        type="button"
        data-testid="agenda-online-requests-toggle"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded((open) => !open)}
        className={`flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-1 text-left transition-colors hover:bg-[var(--color-card-hover)] ${colors.card} ${colors.border}`}
      >
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent.bgDim} ${accent.text}`}>
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-semibold leading-snug ${colors.text}`}>{banner.title}</span>
          {expanded && (
            <span className={`mt-0.5 block text-xs leading-snug ${colors.textSecondary}`}>{banner.summary}</span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 ${accent.text} motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      <ul id={listId} hidden={!expanded} className="space-y-2">
        {bookings.map((booking) => {
          const professional = teamMembers.find((m) => m.id === booking.professional_id);
          const bookingDate = new Date(booking.appointment_time);
          const isToday = getDateStringInTimeZone(booking.appointment_time, timeZone) === getTodayInTimeZone(timeZone);
          const note = bookingNote(booking);
          const pendingEdit = isClientEditPending({ ...booking, status: booking.status ?? 'pending' });
          const when = `${isToday ? 'Hoje' : bookingDate.toLocaleDateString('pt-BR', { timeZone, day: '2-digit', month: '2-digit' })} · ${formatTimeInTimeZone(booking.appointment_time, timeZone)}`;
          const canAct = canActOnBooking(booking);

          return (
            <li
              key={booking.id}
              ref={highlightedBookingId === booking.id ? highlightedRef : undefined}
              data-testid={`agenda-public-booking-${booking.id}`}
              data-highlighted={highlightedBookingId === booking.id ? 'true' : 'false'}
              className={`${colors.card} ${colors.border} border rounded-xl px-3 py-3 scroll-mt-24 ${
                highlightedBookingId === booking.id ? `ring-2 ${accent.border} ${accent.bgDim}` : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                    isToday
                      ? `${accent.bg} text-[var(--color-on-accent)] ${accent.border}`
                      : `${colors.surface} ${colors.textMuted} ${colors.border}`
                  }`}
                >
                  {when}
                </span>
              </div>

              {pendingEdit && (
                <p
                  data-testid="agenda-booking-alteracao"
                  className="mt-1.5 text-xs font-bold text-[var(--color-info)]"
                >
                  {booking.original_appointment_time
                    ? formatAgendaAlteracao(
                      booking.original_appointment_time,
                      booking.appointment_time,
                      timeZone,
                    )
                    : 'Alteração de agendamento'}
                </p>
              )}

              <p className={`${colors.text} font-bold text-sm leading-snug break-words mt-1.5`}>
                {attendeeLabel({ clientName: booking.customer_name, attendee_name: booking.attendee_name })}
              </p>
              <p className={`${colors.textSecondary} text-xs font-mono break-all`}>
                {formatPhone(booking.customer_phone, currencyRegion)}
              </p>
              <p className={`${colors.textSecondary} text-sm leading-snug break-words mt-1`}>
                {bookingServiceLabel(booking, services)}
                {' · '}
                <span className={`${colors.text} font-semibold`}>
                  {formatCurrency(booking.total_price, currencyRegion)}
                </span>
                {' · '}
                {professional?.name || 'Qualquer profissional'}
              </p>
              {note && (
                <p className={`${colors.text} text-xs leading-snug break-words whitespace-pre-wrap mt-1.5`}>
                  {note}
                </p>
              )}
              {acceptError?.id === booking.id && (
                <p
                  className="mt-2 text-sm leading-snug break-words text-[var(--color-danger)]"
                  data-testid="agenda-public-booking-accept-error"
                  role="alert"
                >
                  {acceptError.message}
                </p>
              )}
              {canAct && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--color-divider)] pt-2.5">
                  <button
                    type="button"
                    onClick={() => onAccept(booking)}
                    className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${classes.buttonSuccess}`}
                    title="Aceitar"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden /> Aceitar
                  </button>
                  <button
                    type="button"
                    onClick={() => onReject(booking.id)}
                    className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${classes.buttonSecondary}`}
                    title="Recusar"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden /> Recusar
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
