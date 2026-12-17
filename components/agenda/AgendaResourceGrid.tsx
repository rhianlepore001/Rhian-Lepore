import { attendeeLabel } from '@/utils/appointmentAttendees';
import React, { useEffect, useRef, useState } from 'react';
import { Check, AlertTriangle, Clock, Ban, X, Edit2, MessageCircle, Users, Plus } from 'lucide-react';
import { AgendaEmptySlotCell } from './AgendaEmptySlotCell';
import { appointmentFreesSlot, getVisualStatus, VISUAL_STATUS_CLASSES, VISUAL_STATUS_LABEL, type VisualStatus } from '../../utils/appointmentStatus';
import { formatCurrency, type Region } from '../../utils/formatters';
import { useBrutalTheme } from '../../hooks/useBrutalTheme';
import { formatTimeInTimeZone } from '../../utils/businessTimezone';
import { blockToSlotRange, blockToSlotRangeOnViewDay } from '../../utils/agendaBlockRange';

const VISUAL_STATUS_ICON: Record<VisualStatus, React.ComponentType<{ className?: string }>> = {
  completed: Check,
  overdue: AlertTriangle,
  normal: Clock,
  noshow: Ban,
  cancelled: X,
};

export interface AgendaGridAppointment {
  id: string;
  clientName: string;
  dependent_id?: string | null;
  attendee_name?: string | null;
  service: string;
  appointment_time: string;
  price: number;
  status: string;
  professional_id: string | null;
  duration_minutes?: number;
  edited_at?: string | null;
  notes?: string;
}

export interface AgendaGridMember {
  id: string;
  name: string;
  photo_url?: string;
}

export interface AgendaGridBlock {
  id: string;
  professional_id: string;
  starts_at: string;
  ends_at: string;
}

export interface AgendaResourceGridProps {
  /** Colunas visíveis (já filtradas pelo pai). */
  members: AgendaGridMember[];
  /** Equipe completa — para o picker “Adicionar”. */
  allMembers: AgendaGridMember[];
  appointments: AgendaGridAppointment[];
  timeSlots: string[];
  showUnassigned: boolean;
  currencyRegion: Region;
  selectedProfessionalIds: string[];
  selfMemberId?: string | null;
  onSelectAll: () => void;
  onToggleProfessional: (id: string) => void;
  onSelectAppointment: (apt: AgendaGridAppointment) => void;
  onEmptySlotClick: (professionalId: string, time: string) => void;
  /** Linhas fora do horário de funcionamento (hachuradas, ainda clicáveis para encaixe). */
  offHoursSlots?: string[];
  /** Horário final da grade (ex.: "18:00"), exibido no pé da régua. */
  endLabel?: string;
  /** Agendamento recém-criado: destaque breve (pulso/contorno, ~2s). */
  highlightAppointmentId?: string | null;
  /** Dia visível (YYYY-MM-DD local) para posicionar bloqueios na grade. */
  dateStr?: string;
  timeZone?: string;
  blocks?: AgendaGridBlock[];
  onSelectBlock?: (block: AgendaGridBlock) => void;
  blockCaption?: (professionalId: string) => string;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

/** Card compacto (celular): "Joana Alves" → "Joana A." */
export function compactClientName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? fullName;
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** Serviço abreviado (celular): 1ª palavra, cortada em 6 letras + "." se longa. */
export function compactServiceName(service: string): string {
  const first = service.trim().split(/\s+/)[0] ?? service;
  return first.length > 7 ? `${first.slice(0, 6)}.` : first;
}

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function appointmentTimeLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

const SLOT_INTERVAL_MINUTES = 30;

function slotSpan(durationMinutes?: number): number {
  const mins = durationMinutes && durationMinutes > 0 ? durationMinutes : SLOT_INTERVAL_MINUTES;
  return Math.max(1, Math.ceil(mins / SLOT_INTERVAL_MINUTES));
}

function slotRange(
  apt: AgendaGridAppointment,
  timeSlots: string[],
  timeZone?: string,
): { startIdx: number; span: number; time: string } | null {
  const time = timeZone ? formatTimeInTimeZone(apt.appointment_time, timeZone) : appointmentTimeLabel(apt.appointment_time);
  const offset = Number(time.slice(-2)) % SLOT_INTERVAL_MINUTES;
  const startIdx = timeSlots.indexOf(time.slice(0, 3) + (time.slice(-2) < '30' ? '00' : '30'));
  if (startIdx < 0) return null;
  return { startIdx, time, span: Math.min(slotSpan((apt.duration_minutes || SLOT_INTERVAL_MINUTES) + offset), timeSlots.length - startIdx) };
}

/**
 * Grade única horário × colaborador. Altura natural (todas as horas);
 * scroll vertical é da página. Scroll horizontal nativo (sem snap JS —
 * o alinhamento no `scroll`/`scrollend` puxava de volta no gesto lento).
 * Filtro real: só as colunas selecionadas; “Adicionar” ao lado para multi-select.
 */
export const AgendaResourceGrid: React.FC<AgendaResourceGridProps> = ({
  members,
  allMembers,
  appointments,
  timeSlots,
  showUnassigned,
  currencyRegion,
  selectedProfessionalIds,
  selfMemberId = null,
  onSelectAll,
  onToggleProfessional,
  onSelectAppointment,
  onEmptySlotClick,
  offHoursSlots = [],
  endLabel,
  highlightAppointmentId = null,
  dateStr,
  timeZone,
  blocks = [],
  onSelectBlock,
  blockCaption = () => 'Bloqueado',
}) => {
  const { colors, accent, density } = useBrutalTheme();
  const offHours = new Set(offHoursSlots);
  // Com o rótulo de fechamento, a última linha mantém a borda (o rótulo fica abaixo dela).
  const lastRowBorder = endLabel ? '' : 'last:border-b-0';
  const [addOpen, setAddOpen] = useState(false);
  const addWrapRef = useRef<HTMLDivElement>(null);

  const appointmentsByProfessional = new Map<string, AgendaGridAppointment[]>();
  for (const apt of appointments) {
    if (!apt.professional_id) continue;
    const list = appointmentsByProfessional.get(apt.professional_id) ?? [];
    list.push(apt);
    appointmentsByProfessional.set(apt.professional_id, list);
  }
  const unassignedAppointments = appointments.filter((a) => !a.professional_id);
  const isAllSelected = selectedProfessionalIds.length === 0;
  const isFiltered = selectedProfessionalIds.length > 0;
  const addableMembers = allMembers.filter((m) => !selectedProfessionalIds.includes(m.id));
  const showAddColumn = isFiltered && addableMembers.length > 0;
  // Cabeçalho compacto (Todos + profissionais), fixo abaixo da barra do app ao rolar a página.
  const headerCell = 'h-[3.25rem]';
  const hasFreedSlots = appointments.some(apt => appointmentFreesSlot(apt.status));
  const memberColumnWidth = `shrink-0 ${hasFreedSlots ? 'min-w-24' : 'min-w-[86px]'} basis-0 md:basis-auto md:min-w-[176px] flex-1 border-l ${colors.divider}`;
  const gutterWidth = 'w-11 md:w-12';
  const slotHeight = 'h-12 md:h-14';
  const headerViewportRef = useRef<HTMLDivElement>(null);
  const syncHeaderScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (headerViewportRef.current) headerViewportRef.current.scrollLeft = e.currentTarget.scrollLeft;
  };

  useEffect(() => {
    if (!addOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (addWrapRef.current && !addWrapRef.current.contains(e.target as Node)) {
        setAddOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [addOpen]);

  useEffect(() => {
    if (!showAddColumn) setAddOpen(false);
  }, [showAddColumn]);

  return (
    <div
      data-testid="agenda-grid-root"
      className={`rounded-2xl border overflow-clip min-w-0 ${density?.agendaGridInsetX ?? ''} ${colors.border} ${colors.surface}`}
    >
      {/* Cabeçalho fixo: fora do scroller horizontal (senão o sticky vertical não pega);
          o scroll lateral da grade é espelhado no viewport do cabeçalho. Fundo sólido. */}
      <div
        ref={addWrapRef}
        data-testid="agenda-grid-header"
        className={`sticky top-[calc(var(--header-top,0px)+3.5rem)] md:top-[calc(var(--header-top,0px)+5rem)] z-30 border-b ${colors.divider} ${colors.card}`}
      >
        {showAddColumn && (
          <div className="md:hidden flex justify-end px-1 pt-1">
            <button
              type="button"
              data-testid="agenda-filter-add-mobile"
              aria-expanded={addOpen}
              aria-haspopup="listbox"
              title="Adicionar colaborador"
              onClick={() => setAddOpen((o) => !o)}
              className={`min-h-[44px] px-3 inline-flex items-center gap-1 rounded-xl border ${colors.border} ${colors.card} text-xs font-bold ${colors.textSecondary}`}
            >
              <Plus className="w-3.5 h-3.5" />
              Mais
            </button>
          </div>
        )}
        <div className="flex">
        <div className={`${gutterWidth} shrink-0 ${headerCell}`}>
          <button
                type="button"
                onClick={onSelectAll}
                aria-pressed={isAllSelected}
                data-testid="agenda-filter-all"
                title="Todos os profissionais"
                className="w-full h-full flex flex-col items-center justify-center gap-0.5 px-0.5"
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-all ${
                    isAllSelected
                      ? `${accent.bg} border-transparent text-[var(--color-on-accent)] shadow-[var(--shadow-card-accent)]`
                      : `${colors.border} ${colors.card} ${colors.textSecondary}`
                  }`}
                >
                  <Users className="w-3 h-3" />
                </span>
                <span
                  className={`sr-only md:not-sr-only text-xs font-bold uppercase leading-none ${
                    isAllSelected ? accent.text : colors.textMuted
                  }`}
                >
                  Todos
                </span>
              </button>
        </div>
        <div
          ref={headerViewportRef}
          data-testid="agenda-grid-header-viewport"
          className="flex-1 min-w-0 overflow-x-hidden"
          aria-hidden={false}
        >
          <div className="flex min-w-full">
            {members.map((member) => {
              const isMemberSelected = selectedProfessionalIds.includes(member.id);
              const isSelf = member.id === selfMemberId;
              return (
                <div key={member.id} data-testid={`agenda-head-${member.id}`} className={`${memberColumnWidth} ${headerCell}`} title={member.name}>
                  <button
                    type="button"
                    onClick={() => onToggleProfessional(member.id)}
                    aria-pressed={isMemberSelected}
                    data-testid={`agenda-filter-${member.id}`}
                    title={member.name}
                    className="w-full h-full flex flex-col items-center justify-center gap-0.5 px-1 md:px-2"
                  >
                    {member.photo_url ? (
                      <img
                        src={member.photo_url}
                        alt=""
                        className={`w-[22px] h-[22px] md:w-7 md:h-7 rounded-full object-cover border-2 transition-all ${
                          isMemberSelected
                            ? `${accent.border} shadow-[var(--shadow-card-accent)]`
                            : colors.border
                        }`}
                      />
                    ) : (
                      <span
                        className={`w-[22px] h-[22px] md:w-7 md:h-7 rounded-full flex items-center justify-center border-2 text-xs font-bold transition-all ${
                          isMemberSelected
                            ? `${accent.bg} border-transparent text-[var(--color-on-accent)] shadow-[var(--shadow-card-accent)]`
                            : `${colors.card} ${colors.border} ${colors.text}`
                        }`}
                      >
                        {initials(member.name)}
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold truncate leading-tight max-w-full px-0.5 ${
                        isMemberSelected ? accent.text : colors.textMuted
                      }`}
                    >
                      {isSelf ? 'Você' : firstName(member.name)}
                    </span>
                  </button>
                </div>
              );
            })}
            {showAddColumn && (
              <div className={`hidden md:block shrink-0 w-[4.5rem] border-l ${colors.divider} ${headerCell}`}>
                <button
                  type="button"
                  data-testid="agenda-filter-add"
                  aria-expanded={addOpen}
                  aria-haspopup="listbox"
                  title="Adicionar colaborador"
                  onClick={() => setAddOpen((o) => !o)}
                  className="w-full h-full flex flex-col items-center justify-center gap-0.5 px-1"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center border-2 border-dashed ${colors.border} ${colors.textSecondary}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                  <span className={`text-xs font-bold uppercase tracking-wider ${colors.textMuted}`}>Mais</span>
                </button>
              </div>
            )}
          </div>
        </div>
        </div>
              {addOpen && (
                <ul
                  role="listbox"
                  data-testid="agenda-add-menu"
                  className={`absolute right-0 top-full mt-1 z-40 min-w-[11rem] max-h-64 overflow-auto rounded-xl border ${colors.border} ${colors.card} shadow-[var(--shadow-modal)] py-1`}
                >
                  {addableMembers.map((m) => (
                    <li key={m.id} role="option">
                      <button
                        type="button"
                        data-testid={`agenda-add-${m.id}`}
                        className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium ${colors.text} hover:brightness-110`}
                        onClick={() => {
                          onToggleProfessional(m.id);
                          setAddOpen(false);
                        }}
                      >
                        {m.id === selfMemberId ? 'Você' : firstName(m.name)}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
      </div>
      <div
        data-testid="agenda-resource-grid"
        onScroll={syncHeaderScroll}
        className={`overflow-x-auto max-w-full scrollbar-hide ${colors.surface}`}
      >
        <div className="inline-flex min-w-full [--agenda-slot-h:3rem] md:[--agenda-slot-h:3.5rem]">
          {/* Gutter de horário */}
          <div
            data-agenda-gutter="true"
            className={`sticky left-0 z-20 ${gutterWidth} shrink-0 flex flex-col ${colors.card}`}
          >
            {timeSlots.map((time, idx) => {
              // Primeira linha sempre rotulada (grade pode começar às 07:30 por um encaixe).
              const isHour = time.endsWith(':00') || idx === 0;
              return (
                <div
                  key={time}
                  className={`${slotHeight} flex items-start justify-center pt-1 md:pt-1.5 border-b ${colors.divider} ${lastRowBorder}`}
                >
                  {isHour && (
                    <span className={`text-xs tracking-tight md:tracking-normal font-bold tabular-nums leading-none ${offHours.has(time) ? colors.textMuted : colors.text}`}>{time}</span>
                  )}
                </div>
              );
            })}
            {endLabel && (
              <div className="h-7 flex items-start justify-center pt-1" data-testid="agenda-grid-end-label">
                <span className={`text-xs font-bold tabular-nums leading-none ${colors.textMuted}`}>{endLabel}</span>
              </div>
            )}
          </div>

          {/* Colunas por colaborador (já filtradas) */}
          {members.map((member, idx) => {
            const includeUnassigned = showUnassigned && idx === 0;
            const memberAppointments = appointmentsByProfessional.get(member.id) ?? [];
            const isMemberSelected = selectedProfessionalIds.includes(member.id);
            const isSelf = member.id === selfMemberId;
            const columnOverlays = [
              ...(includeUnassigned ? unassignedAppointments : []),
              ...memberAppointments,
            ]
              .map((apt) => {
                const range = slotRange(apt, timeSlots, timeZone);
                return range ? { apt, ...range } : null;
              })
              .filter((o): o is { apt: AgendaGridAppointment; startIdx: number; span: number; time: string } => o !== null)
              // Liberados (falta/cancelado) primeiro: os ativos vêm depois no DOM e
              // também têm z-index maior — ficam sempre por cima e recebem o clique.
              .sort((a, b) => Number(appointmentFreesSlot(b.apt.status)) - Number(appointmentFreesSlot(a.apt.status)));
            const overlaps = (a: { startIdx: number; span: number }, b: { startIdx: number; span: number }) =>
              a.startIdx < b.startIdx + b.span && b.startIdx < a.startIdx + a.span;
            const columnBlocks = dateStr
              ? blocks
                .filter((b) => b.professional_id === member.id)
                .map((b) => {
                  const range = timeZone
                    ? blockToSlotRange(b, dateStr, timeSlots, timeZone)
                    : blockToSlotRangeOnViewDay(b, dateStr, timeSlots);
                  return range ? { block: b, ...range } : null;
                })
                .filter((o): o is { block: AgendaGridBlock; startIdx: number; span: number } => o !== null)
              : [];

            return (
              <div
                key={member.id}
                data-testid={`agenda-col-${member.id}`}
                className={`${memberColumnWidth} flex flex-col overflow-hidden`}
              >
                <div className="relative overflow-hidden">
                  {timeSlots.map((time, slotIdx) => {
                    const covering = columnOverlays.filter(
                      (o) => slotIdx >= o.startIdx && slotIdx < o.startIdx + o.span,
                    );
                    // Falta/cancelado não ocupa o horário (mesma regra do banco):
                    // o card continua visível e o "+" aparece ao lado.
                    // Vale também para horário passado: o barbeiro atende e lança depois (encaixe).
                    const blockedHere = columnBlocks.some(
                      (b) => slotIdx >= b.startIdx && slotIdx < b.startIdx + b.span,
                    );
                    const occupied = covering.some((o) => !appointmentFreesSlot(o.apt.status)) || blockedHere;
                    const freedOnly = !occupied && covering.length > 0;
                    const isOffHours = offHours.has(time);
                    return (
                      <div
                        key={time}
                        data-agenda-slot={time}
                        data-off-hours={isOffHours ? 'true' : undefined}
                        className={`relative ${slotHeight} w-full border-b ${colors.divider} ${lastRowBorder} ${isOffHours ? 'agenda-slot-off-hours' : ''}`}
                      >
                        {!occupied && (
                          <AgendaEmptySlotCell
                            time={time}
                            professionalName={member.name}
                            onClick={() => onEmptySlotClick(member.id, time)}
                            compact={freedOnly}
                          />
                        )}
                      </div>
                    );
                  })}

                  {columnBlocks.map(({ block, startIdx, span }) => (
                    <button
                      key={block.id}
                      type="button"
                      data-testid="agenda-block-band"
                      data-block-id={block.id}
                      aria-label={blockCaption(member.id)}
                      onClick={() => onSelectBlock?.(block)}
                      style={{
                        top: `calc(var(--agenda-slot-h) * ${startIdx} + 2px)`,
                        height: `calc(var(--agenda-slot-h) * ${span} - 4px)`,
                      }}
                      className="agenda-block-band absolute left-0.5 right-0.5 z-[1] overflow-hidden rounded-md border border-[color-mix(in_srgb,var(--color-text-muted)_35%,transparent)] px-1.5 py-1 min-h-0 flex items-center justify-center text-left"
                    >
                      <span className={`text-xs font-bold uppercase tracking-wide ${colors.textMuted}`}>
                        {blockCaption(member.id)}
                      </span>
                    </button>
                  ))}
                  {columnOverlays.map((overlay) => {
                    const { apt, startIdx, span } = overlay;
                    const time = overlay.time;
                    const isUnassigned = !apt.professional_id;
                    const visual = getVisualStatus(apt);
                    const vc = VISUAL_STATUS_CLASSES[visual];
                    const StatusIcon = VISUAL_STATUS_ICON[visual];
                    const cardTokens = isUnassigned
                      ? 'border-[var(--color-danger-border)] bg-[var(--color-danger-bg)]'
                      : vc.card;
                    // Horário liberado (falta/cancelado): card estreito à esquerda,
                    // deixando a faixa da direita para o "+" de novo agendamento.
                    const freesSlot = appointmentFreesSlot(apt.status);
                    // Falta/cancelado e agendamento ativo no mesmo horário (ex.: "Usar
                    // este horário"): lado a lado — faixa estreita à esquerda para o
                    // liberado, resto para o ativo (z maior, sempre clicável).
                    const sharesWithOther = columnOverlays.some(
                      (o) => o !== overlay && appointmentFreesSlot(o.apt.status) !== freesSlot && overlaps(o, overlay),
                    );
                    const freedRight = sharesWithOther ? 'right-1/2 md:right-[68%]' : 'right-1/2 md:right-[40%]';
                    const layout = freesSlot
                      ? `left-0.5 ${freedRight} z-[1]`
                      : `${sharesWithOther ? 'left-1/2 md:left-[33%]' : 'left-0.5'} right-0.5 z-[2]`;

                    return (
                      <button
                        key={apt.id}
                        data-appointment-id={apt.id}
                        data-highlight={apt.id === highlightAppointmentId ? 'true' : undefined}
                        type="button"
                        onClick={() => onSelectAppointment(apt)}
                        data-agenda-span={span}
                        data-frees-slot={freesSlot ? 'true' : undefined}
                        data-shares-slot={sharesWithOther ? 'true' : undefined}
                        style={{
                          top: `calc(var(--agenda-slot-h) * ${startIdx} + 2px)`,
                          height: `calc(var(--agenda-slot-h) * ${span} - 4px)`,
                        }}
                        className={`agenda-event-chip absolute ${layout} ${apt.id === highlightAppointmentId ? 'agenda-card-highlight' : ''} overflow-hidden text-left rounded-md border ${cardTokens} px-1 py-0.5 md:px-1.5 md:py-1 min-h-0 flex flex-col justify-center gap-0.5 transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-focus-ring)]`}
                      >
                        {!time.endsWith(':00') && !time.endsWith(':30') && (
                          <span className="text-xs font-semibold tabular-nums">{time}</span>
                        )}
                        <div className="flex items-start justify-between gap-1 min-w-0">
                          <h4 className={`text-xs font-bold truncate leading-tight ${colors.text}`}>
                            <span className="md:hidden" data-testid="agenda-card-client-compact">{compactClientName(apt.attendee_name || apt.clientName)}</span>
                            <span className="hidden md:inline">{attendeeLabel(apt)}</span>
                            {apt.attendee_name && (apt.dependent_id || apt.attendee_name !== apt.clientName) && <span className="md:hidden block text-xs">{apt.dependent_id ? 'dep. de' : 'responsável:'} {apt.clientName}</span>}
                          </h4>
                          <div className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                            {apt.edited_at && (
                              <Edit2 className={`hidden h-2.5 w-2.5 md:block ${colors.textMuted}`} aria-label="Editado" />
                            )}
                            {apt.notes && (
                              <MessageCircle
                                className="w-2.5 h-2.5 text-[var(--color-success)]/80"
                                aria-label="Com observação"
                              />
                            )}
                            <StatusIcon className={`w-3 h-3 ${vc.text}`} aria-label={VISUAL_STATUS_LABEL[visual]} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <span className={`text-xs truncate leading-tight ${isUnassigned ? 'text-[var(--color-danger)]' : colors.textSecondary}`}>
                            <span className="md:hidden" data-testid="agenda-card-service-compact">{compactServiceName(apt.service)}</span>
                            <span className="hidden md:inline">{apt.service}</span>
                          </span>
                          <span className={`hidden md:inline text-xs font-mono font-medium flex-shrink-0 leading-tight ${colors.text}`}>
                            {formatCurrency(apt.price, currencyRegion)}
                          </span>
                        </div>
                        <span className="sr-only">
                          <span className="md:hidden">{attendeeLabel(apt)} — {apt.service} </span>
                          às {time}, {VISUAL_STATUS_LABEL[visual]}{apt.edited_at && ', editado'}{apt.notes && ', com observação'}
                        </span>
                        {isUnassigned && (
                          <span className="text-xs text-[var(--color-danger)] truncate">Não atribuído</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Ação: adicionar mais colaboradores ao filtro */}
          {showAddColumn && (
            <div
              data-testid="agenda-col-add"
              className={`hidden md:flex shrink-0 w-[4.5rem] flex-col border-l ${colors.divider}`}
            >
              {timeSlots.map((time) => (
                <div
                  key={time}
                  className={`${slotHeight} border-b ${colors.divider} ${lastRowBorder} ${colors.surface}`}
                  aria-hidden
                />
              ))}
              {endLabel && <div className="h-7" aria-hidden />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
