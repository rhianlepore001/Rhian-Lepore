import { attendeeLabel } from '../utils/appointmentAttendees';
import { discardFormDraft } from '../hooks/useFormDraft';
import { useDraftFields } from '../hooks/useDraftFields';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useWhatsAppTemplates } from '../hooks/useWhatsAppTemplates';
import { createPortal } from 'react-dom';
import FocusTrap from 'focus-trap-react';
import { supabase } from '../lib/supabase';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { Modal as UiModal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import { Ellipsis, Calendar, Clock, Plus, User, Check, X, ChevronLeft, ChevronRight, History, AlertTriangle, Loader2, Trash2, Edit2, Tag, Scissors, Info, DollarSign, Phone, Ban, MoonStar, CalendarClock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useFocusCreatedAppointment, ensureProfessionalVisible } from '../hooks/useFocusCreatedAppointment';
import { AppointmentEditModal } from '../components/AppointmentEditModal';
import { AppointmentWizard } from '../components/AppointmentWizard';
import { AgendaDayScroller } from '../components/agenda/AgendaDayScroller';
import { AgendaResourceGrid } from '../components/agenda/AgendaResourceGrid';
import { AgendaCreateChoice } from '../components/agenda/AgendaCreateChoice';
import { AgendaBlockForm } from '../components/agenda/AgendaBlockForm';
import { AgendaBlockDetails } from '../components/agenda/AgendaBlockDetails';
import { AgendaStatusLegend } from '../components/agenda/AgendaStatusLegend';
import { AgendaPublicBookings } from '../components/agenda/AgendaPublicBookings';
import { TomorrowRemindersCard } from '../components/agenda/TomorrowRemindersCard';
import { AgendaPublicLinkBar } from '../components/agenda/AgendaPublicLinkBar';
import { AppointmentDetailsActions } from '../components/agenda/AppointmentDetailsActions';
import { AppointmentReviewInvite } from '../components/reviews/AppointmentReviewInvite';
import { RescheduleAppointmentModal } from '../components/agenda/RescheduleAppointmentModal';
import { useStaffAppointmentPermission } from '../hooks/useStaffAppointmentPermission';
import { isStaffEditForbiddenError, STAFF_EDIT_FORBIDDEN_MESSAGE, canActOnPublicBooking } from '../utils/staffAppointmentPermission';
import { AllAppointmentsModal } from '../components/dashboard/modals/AllAppointmentsModal';
import { CheckoutModal } from '../components/CheckoutModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { mapError, formatUserFacingError } from '../utils/mapError';
import { filterBookableServices } from '../utils/filterBookableServices';
import { confirmPublicBooking, createAcceptedAppointmentFromBooking, rejectPublicBooking, acceptCompanyPublicBooking } from '../services/publicBooking';
import { copyBookingProductsToAppointment } from '../services/catalog';
import { cancelAppointment, deleteAppointmentWithFinance, fetchPendingPublicBookings } from '../services/scheduling';
import { usePendingPublicBookingsLive } from '../hooks/usePendingPublicBookingsLive';
import { mergePendingPublicBooking } from '../utils/bookingRealtime';

import { formatCurrency, formatPhone } from '../utils/formatters';
import { buildWhatsAppLink } from '../utils/whatsappTemplates';
import { formatDateForInput, formatLocalDateString, combineDateAndTime } from '../utils/date';
import { buildAgendaDayWindow } from '../utils/agendaDayWindow';
import { addDaysToDateString, zonedDateTimeToIso, getTodayInTimeZone, resolveBusinessTimezone, formatTimeInTimeZone, getDateStringInTimeZone, dateStringToLocalDate } from '../utils/businessTimezone';
import { readCancelCutoffHours } from '../utils/clientCancelCutoff';
import { useBusinessSettings } from '../hooks/useSettings';
import { useAgendaStaticData } from '../hooks/useAgendaStaticData';
import {
    useAgendaBlocks,
    useCreateAgendaBlock,
    useDeleteAgendaBlock,
} from '../hooks/useAgendaBlocks';
import {
    agendaBlockBandLabel,
    canCreateAgendaBlock,
    canManageAgendaBlock,
    messageForAgendaBlockResultCode,
    messageForBookingAcceptError,
    resolveStaffAgendaBlockScope,
    canPickAgendaBlockProfessional,
} from '../utils/agendaBlockPermission';
import { isAgendaBlockConflictResult, type AgendaBlock, type AgendaBlockConflict } from '../types/agendaBlocks';
import { useAppTour } from '../hooks/useAppTour';
import { logger } from '../utils/Logger';
import { getVisualStatus, isNoShowStatus, VISUAL_STATUS_CLASSES, VISUAL_STATUS_LABEL } from '../utils/appointmentStatus';
import { buildNoShowSlotPrefill, findNoShowCoveringSlot, noShowSlotContext } from '../utils/noShowSlotReuse';
import { useTenantLocale } from '../hooks/useTenantLocale';
import { useBusinessCopy } from '../hooks/useBusinessCopy';
import { getOwnerAcceptWhatsAppText } from '../utils/publicBookingCopy';
import { formatRescheduleHistoryLine } from '../utils/rescheduleCopy';
import { openWhatsApp } from '../utils/openWhatsApp';

interface Appointment {
    id: string;
    client_id: string;
    clientName: string;
    dependent_id?: string | null;
    attendee_name?: string | null;
    service: string;
    appointment_time: string;
    price: number;
    status: string;
    professional_id: string | null;
    basePrice?: number; // Base price for discount calculation
    clientPhone?: string;
    notes?: string;
    payment_method?: string | null;
    duration_minutes?: number;
    edited_at?: string | null;
    public_booking_id?: string | null;
}

interface TeamMember {
    id: string;
    name: string;
    photo_url?: string;
    staff_user_id?: string | null;
}

interface Service {
    id: string;
    name: string;
    price: number;
    duration_minutes?: number;
    category_id?: string;
    description?: string | null;
    active?: boolean;
}

interface Category {
    id: string;
    name: string;
}

interface Client {
    id: string;
    name: string;
    phone?: string;
}

// Helper para obter a data inicial (da URL ou hoje)
const getInitialDate = (searchParams: URLSearchParams, timeZone: string): Date => {
    const dateParam = searchParams.get('date');
    if (dateParam) {
        const date = new Date(dateParam);
        // Verifica se a data é válida e não é NaN
        if (!isNaN(date.getTime())) {
            // Ajusta para o fuso horário local para evitar problemas de dia
            const localDate = new Date(date.getTime() + date.getTimezoneOffset() * 60000);
            return localDate;
        }
    }
    return dateStringToLocalDate(getTodayInTimeZone(timeZone));
};

function agendaLoadMessage(error: unknown) {
    const mapped = mapError(error, 'Confira sua conexão e tente novamente.');
    return mapped.code === '#unknown' ? mapped.message : formatUserFacingError(mapped);
}

export const Agenda: React.FC = () => {
    const { user, region, role, companyId, teamMemberId } = useAuth();
    const whatsapp = useWhatsAppTemplates();
    const isStaff = role === 'staff';
    const staffPermission = useStaffAppointmentPermission();
    // Horário de funcionamento + fuso do negócio (dono e colaborador leem via RLS "company read").
    const { data: businessSettings } = useBusinessSettings();
    const shopTimeZone = resolveBusinessTimezone({ timezone: businessSettings?.timezone, region });
    const blockScope = resolveStaffAgendaBlockScope(businessSettings);
    const canOpenBlockFromPlus = canCreateAgendaBlock({ role, scope: blockScope, teamMemberId });
    const effectiveUserId = companyId ?? user?.id;
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    useAppTour(); // Instancia para detectar continuação do tour
    // Dados fixos (não dependem do dia): React Query, cache por empresa (~5 min).
    const staticData = useAgendaStaticData(effectiveUserId);
    const teamMembers = useMemo<TeamMember[]>(() => staticData.team.data ?? [], [staticData.team.data]);
    const hasSchedulingTeam = teamMembers.length > 0 && (!isStaff || Boolean(teamMemberId));
    const clients = useMemo<Client[]>(() => staticData.clients.data ?? [], [staticData.clients.data]);
    const allServices = staticData.services.data;
    const services = useMemo<Service[]>(
        () => filterBookableServices((allServices ?? []).filter(s => s.active === true) as Service[]),
        [allServices],
    );
    const categories = useMemo<Category[]>(() => staticData.categories.data ?? [], [staticData.categories.data]);
    const servicePriceMap = useMemo(
        () => new Map((allServices ?? []).map(s => [s.name, s.price])),
        [allServices],
    );
    // Dados do dia (agendamentos): buscados a cada troca de dia.
    const [dayAppointments, setDayAppointments] = useState<Omit<Appointment, 'basePrice'>[]>([]);
    const appointments = useMemo<Appointment[]>(
        () => dayAppointments.map(apt => ({ ...apt, basePrice: servicePriceMap.get(apt.service) || apt.price }) as Appointment),
        [dayAppointments, servicePriceMap],
    );
    const [publicBookings, setPublicBookings] = useState<any[]>([]);
    const [refreshing, setRefreshing] = useState(true);
    const [dayLoaded, setDayLoaded] = useState(false);
    const initialLoading = !dayLoaded || staticData.isLoading;
    const [loadedDay, setLoadedDay] = useState('');
    const [dayFetchError, setFetchError] = useState<string | null>(null);
    const fetchError = dayFetchError
        ?? (staticData.error ? agendaLoadMessage(staticData.error) : null);
    const dayRequestRef = useRef(0);
    const [selectedDate, setSelectedDate] = useState(getInitialDate(searchParams, shopTimeZone));
    const agendaDateStr = formatLocalDateString(selectedDate);
    const blockQuery = useAgendaBlocks(agendaDateStr);
    const { data: agendaBlocks = [] } = blockQuery;
    const agendaError = fetchError ?? (blockQuery.isError ? 'Não foi possível verificar os bloqueios deste dia.' : null);
    const [crmPrefill, setCrmPrefill] = useState<{ clientId: string; serviceId?: string } | null>(null);
    const createBlock = useCreateAgendaBlock();
    const deleteBlock = useDeleteAgendaBlock();
    const [showNewAppointmentModal, setShowNewAppointmentModal] = useState(false);
    /**
     * Prefill do wizard: célula vazia da grade (profissional + horário) ou
     * horário liberado por falta ("Usar este horário" / "+" ao lado da falta):
     * profissional, dia e horário da falta; cliente e serviço em branco.
     */
    const [wizardPrefill, setWizardPrefill] = useState<{
        professionalId: string;
        time: string;
        date?: Date;
        slotContext?: string;
    } | null>(null);
    const [showCreateChoice, setShowCreateChoice] = useState(false);
    const [choiceFromSlot, setChoiceFromSlot] = useState(false);
    const [showBlockForm, setShowBlockForm] = useState(false);
    const [blockProfessionalId, setBlockProfessionalId] = useState('');
    const [blockInitialTime, setBlockInitialTime] = useState<string | undefined>();
    const [blockConflicts, setBlockConflicts] = useState<AgendaBlockConflict[] | undefined>();
    const [blockFormError, setBlockFormError] = useState<string | null>(null);
    const [blockServerAdjust, setBlockServerAdjust] = useState<{ startsAt: string; endsAt: string; message: string } | null>(null);
    const [acceptBlockError, setAcceptBlockError] = useState<{ id: string; message: string } | null>(null);
    const [highlightedBookingId, setHighlightedBookingId] = useState<string | null>(null);
    const [selectedBlock, setSelectedBlock] = useState<AgendaBlock | null>(null);
    const [showHistoryModal, setShowHistoryModal] = useState(false);
    const [showAllAppointmentsModal, setShowAllAppointmentsModal] = useState(false);
    const [historyAppointments, setHistoryAppointments] = useState<Appointment[]>([]);
    const [historyMonth, setHistoryMonth] = useState(() => dateStringToLocalDate(getTodayInTimeZone(shopTimeZone)));
    // Filtro de profissionais (multi-select). [] = "Todos" (owner e staff).
    const [selectedProfessionalIds, setSelectedProfessionalIds] = useState<string[]>([]);
    // Após criar: rolar até o card novo e destacá-lo
    const { highlightId, focusCreated } = useFocusCreatedAppointment(appointments);
    const [overdueAppointments, setOverdueAppointments] = useState<Appointment[]>([]);
    const [isOverdueLoading, setIsOverdueLoading] = useState(false);
    const businessProfile = staticData.profile.data;
    const businessName = businessProfile ? (businessProfile.business_name || 'Seu Estabelecimento') : '';
    const businessSlug = businessProfile?.business_slug || null;
    const publicBookingEnabled = businessProfile?.public_booking_enabled ?? true;

    // State for editing
    const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
    const [reschedulingAppointment, setReschedulingAppointment] = useState<Appointment | null>(null);
    const [latestReschedule, setLatestReschedule] = useState<{
        created_at: string;
        created_by: string | null;
        old_appointment_time: string;
    } | null>(null);

    // State for checkout (Fase 3)
    const [checkoutAppointment, setCheckoutAppointment] = useState<import('../types').Appointment | null>(null);
    // "Recebido por" no checkout: mesma equipe ativa da grade (sem nova requisição).
    const checkoutTeamMembers = useMemo(
        () => teamMembers.map(m => ({ id: m.id, name: m.name, active: true })),
        [teamMembers],
    );
    // Taxas da maquininha: vêm de useBusinessSettings (business_settings, já em cache).
    const financialSettings = useMemo(() => businessSettings ? {
        machine_fee_enabled: businessSettings.machine_fee_enabled ?? false,
        debit_fee_percent: businessSettings.debit_fee_percent ?? 0,
        credit_fee_percent: businessSettings.credit_fee_percent ?? 0,
    } : null, [businessSettings]);

    // Form state (for new appointment modal)
    const [selectedClient, setSelectedClient] = useState('');
    const [selectedServices, setSelectedServices] = useState<string[]>([]);
    const [selectedProfessional, setSelectedProfessional] = useState('');
    const [selectedTime, setSelectedTime] = useState('');
    const [customTime, setCustomTime] = useState('');
    const [selectedAppointmentDate, setSelectedAppointmentDate] = useState(formatDateForInput(selectedDate));
    const [discountPercentage, setDiscountPercentage] = useState('0'); // NEW STATE FOR DISCOUNT
    const [notes, setNotes] = useState(''); // NEW STATE FOR NOTES
    const [finalPriceInput, setFinalPriceInput] = useState('');


    const { accent, colors, isBeauty, classes, font, radius, shadow, status } = useBrutalTheme();
    const copy = useBusinessCopy();
    const { showToast } = useToast();
    const openFormsDraft = useDraftFields('agenda:open-forms', {
        showNewAppointmentModal: [showNewAppointmentModal, setShowNewAppointmentModal],
        showBlockForm: [showBlockForm, setShowBlockForm],
        blockProfessionalId: [blockProfessionalId, setBlockProfessionalId],
        editingId: [editingAppointment?.id ?? '', id => setEditingAppointment(appointments.find(a => a.id === id) ?? null)],
        checkoutId: [checkoutAppointment?.id ?? '', id => {
            const found = appointments.find(a => a.id === id && (a.status === 'Confirmed' || a.status === 'Pending'));
            setCheckoutAppointment(found ? { ...found,
                time: formatTimeInTimeZone(found.appointment_time, shopTimeZone),
                status: found.status === 'Pending' ? 'Pending' : 'Confirmed',
                professional_id: found.professional_id ?? undefined,
            } : null);
        }]
    }, { enabled: showNewAppointmentModal || showBlockForm || !!editingAppointment || !!checkoutAppointment,
      ready: !initialLoading && !agendaError, notify: false,
      restore: data => ({ ...data,
        blockProfessionalId: teamMembers.some(m => m.id === data.blockProfessionalId) ? data.blockProfessionalId : '',
      }),
    });

    const [confirmDialog, setConfirmDialog] = useState<{
        title: string;
        message: string;
        confirmLabel: string;
        cancelLabel?: string;
        variant?: 'danger' | 'default';
        onConfirm: () => void;
    } | null>(null);
    const { region: currencyRegion, currencySymbol } = useTenantLocale();

    const isOverdueFilter = searchParams.get('filter') === 'overdue';

    // Atualiza selectedDate se o parâmetro de URL mudar. Compara por valor (dia)
    // para não recriar o objeto Date e disparar uma segunda busca ao abrir.
    useEffect(() => {
        const next = getInitialDate(searchParams, shopTimeZone);
        setSelectedDate(prev => formatLocalDateString(prev) === formatLocalDateString(next) ? prev : next);
    }, [searchParams, shopTimeZone]);

    usePendingPublicBookingsLive(
        user && effectiveUserId ? effectiveUserId : null,
        () => {
            void fetchPublicBookings();
        },
        Boolean(user && effectiveUserId),
        (row) => {
            setPublicBookings((prev) => mergePendingPublicBooking(prev, row as typeof prev[number]));
        },
    );

    const focusBookingId = searchParams.get('booking');
    useEffect(() => {
        if (!focusBookingId) {
            setHighlightedBookingId(null);
            return;
        }
        const found = publicBookings.find((booking) => booking.id === focusBookingId);
        if (!found?.appointment_time) return;
        const dateStr = getDateStringInTimeZone(found.appointment_time, shopTimeZone);
        if (formatLocalDateString(selectedDate) !== dateStr) {
            navigate(`/agenda?date=${dateStr}&booking=${focusBookingId}`, { replace: true });
            return;
        }
        setHighlightedBookingId(focusBookingId);
        const clearTimer = window.setTimeout(() => setHighlightedBookingId(null), 2500);
        return () => {
            window.clearTimeout(clearTimer);
        };
    }, [focusBookingId, publicBookings, selectedDate, shopTimeZone, navigate]);

    // Dados do dia: só agendamentos (bloqueios vêm de useAgendaBlocks, chave por dia).
    useEffect(() => {
        if (user && effectiveUserId) {
            void fetchDayData();
        }
    }, [user?.id, agendaDateStr, effectiveUserId, shopTimeZone]);

    // Solicitações públicas pendentes não dependem do dia: uma vez + realtime.
    useEffect(() => {
        if (user && effectiveUserId) {
            void fetchPublicBookings().catch(error => logger.error('Error fetching public bookings', error));
        }
    }, [user?.id, effectiveUserId]);

    // State for viewing appointment details
    const [showingDetailsAppointment, setShowingDetailsAppointment] = useState<Appointment | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    // Deep link /agenda?date=YYYY-MM-DD&appointment=<id> (ex.: "Ver atendimento" ao tentar
    // excluir profissional): quando o dia carrega, mostra a coluna, rola/destaca o card e
    // abre o detalhe. Uma vez por id (o ref evita reabrir a cada refetch).
    const focusAppointmentId = searchParams.get('appointment');
    const handledFocusAppointmentRef = React.useRef<string | null>(null);
    useEffect(() => {
        if (!focusAppointmentId) {
            handledFocusAppointmentRef.current = null;
            return;
        }
        if (refreshing || handledFocusAppointmentRef.current === focusAppointmentId) return;
        const found = appointments.find((apt) => apt.id === focusAppointmentId);
        if (!found) return;
        handledFocusAppointmentRef.current = focusAppointmentId;
        if (found.professional_id) {
            setSelectedProfessionalIds((ids) => ensureProfessionalVisible(ids, found.professional_id));
        }
        focusCreated({
            id: found.id,
            professionalId: found.professional_id ?? null,
            time: formatTimeInTimeZone(found.appointment_time, shopTimeZone),
        });
        setShowingDetailsAppointment(found);
    }, [focusAppointmentId, appointments, refreshing, focusCreated, shopTimeZone]);

    useEffect(() => {
        if (isOverdueFilter) {
            fetchOverdueAppointments();
        }
    }, [user?.id, isOverdueFilter]);

    // Effect to fetch history appointments when historyMonth changes and modal is open
    useEffect(() => {
        if (showHistoryModal) {
            fetchHistoryAppointments();
        }
    }, [historyMonth, showHistoryModal]);

    const fetchAllFutureAppointments = useCallback(async () => {
        if (!user) return [];
        const now = new Date().toISOString();

        const { data, error } = await supabase
            .from('appointments')
            .select('*, clients(name)')
            .eq('user_id', effectiveUserId)
            .neq('origin', 'queue')
            .gte('appointment_time', now)
            .in('status', ['Confirmed', 'Pending'])
            .order('appointment_time', { ascending: true });

        if (error) {
            logger.error('Erro ao buscar todos os agendamentos futuros:', error);
            return [];
        }

        if (!data) return [];

        // Formatar dados igual ao AllAppointmentsModal espera
        return data.map((apt: any) => ({
            id: apt.id,
            clientName: attendeeLabel({ ...apt, clientName: apt.clients?.name || 'Cliente Desconhecido' }),
            dependent_id: apt.dependent_id,
            attendee_name: apt.attendee_name,
            service: apt.service,
            time: formatTimeInTimeZone(apt.appointment_time, shopTimeZone),
            date: new Date(apt.appointment_time).toLocaleDateString('pt-BR', { timeZone: shopTimeZone, day: '2-digit', month: '2-digit' }),
            rawDate: getDateStringInTimeZone(apt.appointment_time, shopTimeZone),
            status: apt.status,
            price: apt.price,
            appointment_time: apt.appointment_time
        }));
    }, [user?.id, effectiveUserId, shopTimeZone]);


    // Price Calculation & Sync Effect
    const selectedServicesDetails = services.filter(s => selectedServices.includes(s.id));
    const basePriceNew = selectedServicesDetails.reduce((sum, s) => sum + s.price, 0);
    const discountRateNew = parseFloat(discountPercentage) / 100;
    const finalPriceNew = basePriceNew * (1 - (isNaN(discountRateNew) ? 0 : discountRateNew));

    useEffect(() => {
        setFinalPriceInput(finalPriceNew.toFixed(2));
    }, [basePriceNew, discountPercentage]);



    // Update selectedAppointmentDate when modal opens or selectedDate changes
    useEffect(() => {
        if (showNewAppointmentModal) {
            setSelectedAppointmentDate(formatDateForInput(selectedDate));

            // Auto-select professional: 1 selecionado → ele; staff em "Todos" → o próprio; senão único do time
            if (selectedProfessionalIds.length === 1) {
                setSelectedProfessional(selectedProfessionalIds[0]);
            } else if (isStaff && teamMemberId) {
                setSelectedProfessional(teamMemberId);
            } else if (teamMembers.length === 1) {
                setSelectedProfessional(teamMembers[0].id);
            }
        }
    }, [showNewAppointmentModal, selectedDate, selectedProfessionalIds, teamMembers, isStaff, teamMemberId]);

    // Deep-link: ?new=true (QuickActions etc.), ?block=true e clientId/service do CRM
    useEffect(() => {
        const clientIdParam = searchParams.get('clientId');
        const serviceNameParam = searchParams.get('service');
        const isNewQuery = searchParams.get('new') === 'true';
        const isBlockQuery = searchParams.get('block') === 'true';

        if (clientIdParam || isNewQuery) {
            if (staticData.isLoading || staticData.error) return;
            if (!hasSchedulingTeam) {
                const next = new URLSearchParams(searchParams);
                next.delete('clientId');
                next.delete('service');
                next.delete('new');
                navigate({ search: next.toString() }, { replace: true });
                return;
            }
        }

        if (clientIdParam) {
            const client = clients.find(c => c.id === clientIdParam);
            const service = services.find(s => s.name === serviceNameParam);
            setCrmPrefill(client ? { clientId: client.id, serviceId: service?.id } : null);
            setWizardPrefill(null);
            setShowNewAppointmentModal(true);
            const next = new URLSearchParams(searchParams);
            next.delete('clientId');
            next.delete('service');
            next.delete('new');
            navigate({ search: next.toString() }, { replace: true });
            return;
        }
        if (isNewQuery) {
            setCrmPrefill(null);
            setWizardPrefill(null);
            setShowNewAppointmentModal(true);
            const next = new URLSearchParams(searchParams);
            next.delete('new');
            navigate({ search: next.toString() }, { replace: true });
        }

        if (isBlockQuery) {
            if (!canOpenBlockFromPlus) {
                const next = new URLSearchParams(searchParams);
                next.delete('block');
                navigate({ search: next.toString() }, { replace: true });
            } else {
                const proId = isStaff && teamMemberId
                    ? teamMemberId
                    : selectedProfessionalIds.length === 1
                        ? selectedProfessionalIds[0]
                        : teamMembers[0]?.id ?? '';
                if (proId) {
                    setBlockConflicts(undefined);
                    setBlockInitialTime(undefined);
                    setBlockProfessionalId(proId);
                    setShowBlockForm(true);
                    const next = new URLSearchParams(searchParams);
                    next.delete('block');
                    navigate({ search: next.toString() }, { replace: true });
                }
            }
        }

    }, [searchParams, clients, services, staticData.isLoading, staticData.error, hasSchedulingTeam, canOpenBlockFromPlus, isStaff, teamMemberId, selectedProfessionalIds, teamMembers]);

    /** Busca os dados do dia (agendamentos). Ignora respostas de dias anteriores. */
    const fetchDayData = async (dateOverride?: Date, withPublicBookings = false) => {
        const requestId = ++dayRequestRef.current;
        setRefreshing(true);
        setFetchError(null);
        try {
            await Promise.all([
                fetchAppointments(dateOverride, requestId),
                withPublicBookings ? fetchPublicBookings() : Promise.resolve(),
            ]);
            if (requestId === dayRequestRef.current) {
                setLoadedDay(formatLocalDateString(dateOverride ?? selectedDate));
                setDayLoaded(true);
            }
        } catch (error) {
            logger.error('Error fetching agenda data', error);
            if (requestId === dayRequestRef.current) {
                // Não deixa os agendamentos de outro dia visíveis após falha.
                setDayAppointments([]);
                setFetchError(agendaLoadMessage(error));
            }
        } finally {
            if (requestId === dayRequestRef.current) setRefreshing(false);
        }
    };

    /** Após criar/editar/cancelar/aceitar: atualiza o dia e as solicitações pendentes. */
    const fetchData = (dateOverride?: Date) => fetchDayData(dateOverride, true);

    const retryFetch = () => {
        if (blockQuery.isError) void blockQuery.refetch();
        if (staticData.error) void staticData.refetchAll();
        void fetchData();
    };

    const fetchAppointments = async (dateOverride?: Date, requestId?: number) => {
        if (!user) return;
        const day = dateOverride ?? selectedDate;
        const dayKey = formatLocalDateString(day);
        const startOfDay = zonedDateTimeToIso(dayKey, '00:00', shopTimeZone);
        const nextDay = zonedDateTimeToIso(addDaysToDateString(dayKey, 1), '00:00', shopTimeZone);

        // Agendamentos do dia (o preço base vem do cache de serviços, sem busca em série)
        const { data, error } = await supabase
            .from('appointments')
            .select('*, clients(name, id, phone)')
            .eq('user_id', effectiveUserId)
            .neq('origin', 'queue')
            .gte('appointment_time', startOfDay)
            .lt('appointment_time', nextDay)
            .in('status', ['Confirmed', 'Pending', 'Completed', 'Cancelled', 'NoShow']) // Agenda v2: todos os status visíveis na grade com cores
            .order('appointment_time');

        if (error) throw error;
        if (requestId !== undefined && requestId !== dayRequestRef.current) return;
        if (data) {
            setDayAppointments(data.map((apt: any) => ({
                id: apt.id,
                client_id: apt.client_id,
                clientName: apt.clients?.name || 'Cliente Desconhecido',
                dependent_id: apt.dependent_id,
                attendee_name: apt.attendee_name,
                clientPhone: apt.clients?.phone || '',
                service: apt.service,
                appointment_time: apt.appointment_time,
                price: apt.price,
                status: apt.status,
                professional_id: apt.professional_id,
                notes: apt.notes,
                payment_method: apt.payment_method,
                duration_minutes: apt.duration_minutes,
                edited_at: apt.edited_at,
                public_booking_id: apt.public_booking_id ?? null,
            })));
        }
    };

    const fetchOverdueAppointments = async () => {
        if (!user) return;
        setIsOverdueLoading(true);
        const now = new Date().toISOString();

        // 1. Fetch all services to map names to prices later
        const { data: allServices } = await supabase
            .from('services')
            .select('name, price')
            .eq('user_id', effectiveUserId);

        const servicePriceMap = new Map(allServices?.map(s => [s.name, s.price]));

        const { data } = await supabase
            .from('appointments')
            .select('*, clients(name, phone)')
            .eq('user_id', effectiveUserId)
            .neq('origin', 'queue')
            .in('status', ['Confirmed', 'Pending'])
            .lt('appointment_time', now) // Agendamentos no passado
            .order('appointment_time', { ascending: false });

        if (data) {
            setOverdueAppointments(data.map((apt: any) => {
                const basePrice = servicePriceMap.get(apt.service) || apt.price;
                return {
                    id: apt.id,
                    client_id: apt.client_id,
                    clientName: apt.clients?.name || 'Cliente Desconhecido',
                    dependent_id: apt.dependent_id,
                    attendee_name: apt.attendee_name,
                    clientPhone: apt.clients?.phone || '',
                    service: apt.service,
                    appointment_time: apt.appointment_time,
                    price: apt.price,
                    status: apt.status,
                    professional_id: apt.professional_id,
                    duration_minutes: apt.duration_minutes ?? undefined,
                    basePrice: basePrice,
                    notes: apt.notes,
                    public_booking_id: apt.public_booking_id ?? null,
                };
            }));
        }
        setIsOverdueLoading(false);
    };

    const fetchPublicBookings = async () => {
        if (!user || !effectiveUserId) return;
        const data = await fetchPendingPublicBookings(effectiveUserId);
        setPublicBookings(data ?? []);
    };

    const fetchHistoryAppointments = async () => {
        if (!user) return;
        const startOfMonth = new Date(historyMonth.getFullYear(), historyMonth.getMonth(), 1);
        const nextMonth = new Date(historyMonth.getFullYear(), historyMonth.getMonth() + 1, 1);

        // 1. Fetch all services to map names to prices later
        const { data: allServices } = await supabase
            .from('services')
            .select('name, price')
            .eq('user_id', effectiveUserId);

        const servicePriceMap = new Map(allServices?.map(s => [s.name, s.price]));

        const { data } = await supabase
            .from('appointments')
            .select('*, clients(name)')
            .eq('user_id', effectiveUserId)
            .neq('origin', 'queue')
            .gte('appointment_time', zonedDateTimeToIso(formatLocalDateString(startOfMonth), '00:00', shopTimeZone))
            .lt('appointment_time', zonedDateTimeToIso(formatLocalDateString(nextMonth), '00:00', shopTimeZone))
            .in('status', ['Completed', 'Cancelled', 'NoShow']) // faltas ficam no histórico
            .order('appointment_time', { ascending: false });

        if (data) {
            setHistoryAppointments(data.map((apt: any) => {
                const basePrice = servicePriceMap.get(apt.service) || apt.price;
                return {
                    id: apt.id,
                    client_id: apt.client_id,
                    clientName: apt.clients?.name || 'Cliente Desconhecido',
                    dependent_id: apt.dependent_id,
                    attendee_name: apt.attendee_name,
                    service: apt.service,
                    appointment_time: apt.appointment_time,
                    price: apt.price,
                    status: apt.status,
                    professional_id: apt.professional_id,
                    basePrice: basePrice,
                    notes: apt.notes
                };
            }));
        }
    };

    const handleDeleteHistoryAppointment = (appointmentId: string) => {
        if (isStaff) {
            showToast('Apenas o dono pode excluir agendamentos do histórico.', 'warning');
            return;
        }
        setConfirmDialog({
            title: 'Excluir do histórico',
            message: 'Esta ação é irreversível e remove também o registro financeiro associado. Excluir mesmo assim?',
            confirmLabel: 'Excluir',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmDialog(null);
                try {
                    // Exclusão atômica (agendamento + registro financeiro) via RPC transacional, com escopo de tenant no banco.
                    await deleteAppointmentWithFinance({ appointmentId });
                    showToast('Agendamento e registro financeiro excluídos.', 'success');
                    fetchHistoryAppointments();
                    fetchData();
                } catch (error) {
                    logger.error('Error deleting history appointment', error);
                    showToast('Erro ao excluir agendamento do histórico.', 'error');
                }
            },
        });
    };

    const handleAcceptBooking = async (booking: any) => {
        if (!user || !effectiveUserId || isProcessing) return;
        setIsProcessing(true);
        setAcceptBlockError(null);

        try {
            let serviceNames = '';
            const accepted = await acceptCompanyPublicBooking(booking.id);
            if (accepted) {
                serviceNames = accepted.serviceNames;
            } else {
                let clientId = null;
                const rawPhone = booking.customer_phone;
                const formattedPhoneBR = formatPhone(rawPhone, 'BR');
                const formattedPhonePT = formatPhone(rawPhone, 'PT');
                const orFilter = `phone.eq.${rawPhone},phone.eq.${formattedPhoneBR},phone.eq.${formattedPhonePT}`;

                const { data: existingClient } = await supabase
                    .from('clients')
                    .select('id, photo_url')
                    .eq('user_id', effectiveUserId)
                    .or(orFilter)
                    .maybeSingle();

                if (existingClient) {
                    clientId = existingClient.id;
                    if (booking.customer_photo_url && (!existingClient.photo_url || existingClient.photo_url !== booking.customer_photo_url)) {
                        const { data: publicClient } = await supabase
                            .from('public_clients')
                            .select('photo_url')
                            .eq('phone', booking.customer_phone)
                            .eq('business_id', effectiveUserId)
                            .order('created_at', { ascending: false })
                            .limit(1)
                            .single();

                        if (publicClient && publicClient.photo_url) {
                            await supabase
                                .from('clients')
                                .update({ photo_url: publicClient.photo_url })
                                .eq('id', clientId)
                                .eq('user_id', effectiveUserId);
                        }
                    }
                } else {
                    const { data: publicClient } = await supabase
                        .from('public_clients')
                        .select('photo_url')
                        .eq('phone', booking.customer_phone)
                        .eq('business_id', effectiveUserId)
                        .order('created_at', { ascending: false })
                        .limit(1)
                        .maybeSingle();

                    const { data: newClient, error: clientError } = await supabase
                        .from('clients')
                        .insert({
                            user_id: effectiveUserId,
                            name: booking.customer_name,
                            phone: booking.customer_phone,
                            email: booking.customer_email,
                            photo_url: publicClient?.photo_url || null
                        })
                        .select()
                        .single();

                    if (clientError) throw clientError;
                    clientId = newClient.id;
                    void staticData.invalidateClients();
                }

                const { data: serviceDetails } = await supabase
                    .from('services')
                    .select('name')
                    .in('id', booking.service_ids)
                    .eq('user_id', effectiveUserId);

                serviceNames = (serviceDetails || []).map(s => s.name).join(', ');

                let finalProfessionalId = booking.professional_id;
                if (!finalProfessionalId && teamMembers.length > 0) {
                    finalProfessionalId = teamMembers[0].id;
                }

                const appointmentId = await createAcceptedAppointmentFromBooking({
                    businessId: effectiveUserId,
                    clientId,
                    professionalId: finalProfessionalId,
                    serviceNames,
                    bookingId: booking.id,
                    appointmentTime: booking.appointment_time,
                    totalPrice: booking.total_price,
                    durationMinutes: booking.duration_minutes || 30,
                    // Igual ao accept_public_booking: vínculo sempre gravado (item 5b).
                    preservePublicBookingLink: true,
                });

                if (appointmentId) {
                    try {
                        await copyBookingProductsToAppointment(booking.id, appointmentId);
                    } catch (productCopyError) {
                        console.error('Failed to copy booking products:', productCopyError);
                    }
                }

                await confirmPublicBooking(booking.id, effectiveUserId);
            }

            const phone = booking.customer_phone;
            const formattedPrice = booking.total_price.toFixed(2).replace('.', ',');
            const message = getOwnerAcceptWhatsAppText({
                isBeauty,
                customerName: booking.customer_name,
                attendeeName: booking.attendee_name,
                businessName: businessName,
                appointmentTime: booking.appointment_time,
                timeZone: shopTimeZone,
                serviceNames,
                priceLabel: formattedPrice,
                currencySymbol,
                establishmentFallback: copy.establishmentFallback,
                template: whatsapp.templates.booking_accepted,
            });

            fetchData();

            if (phone && whatsapp.isEnabled('booking_accepted')) {
                setConfirmDialog({
                    title: 'Agendamento aceito',
                    message: 'Deseja enviar a confirmação para o cliente via WhatsApp?',
                    confirmLabel: 'Enviar no WhatsApp',
                    cancelLabel: 'Agora não',
                    onConfirm: () => {
                        setConfirmDialog(null);
                        openWhatsApp(buildWhatsAppLink(phone, currencyRegion, message));
                    },
                });
            } else {
                showToast('Agendamento aceito com sucesso!', 'success');
            }
        } catch (error) {
            logger.error('Error accepting booking', error);
            const blocked = messageForBookingAcceptError(error, booking.professional_name);
            if (blocked) {
                setAcceptBlockError({ id: booking.id, message: blocked });
            } else {
                showToast(mapError(error, 'Erro ao aceitar agendamento.').message, 'error');
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleRejectBooking = async (bookingId: string) => {
        if (!effectiveUserId) return;
        try {
            await rejectPublicBooking(bookingId, effectiveUserId);
            showToast('Solicitação recusada.', 'info');
            fetchData();
        } catch (error) {
            logger.error('Error rejecting booking', error);
            showToast(mapError(error, 'Erro ao recusar a solicitação.').message, 'error');
        }
    };

    const handleCancelAppointment = (appointmentId: string, isOverdue: boolean = false, professionalId?: string | null) => {
        // Dono sempre; colaborador conforme "Permissões da equipe" (o banco aplica a mesma regra).
        if (!staffPermission.canEdit(professionalId)) {
            showToast(staffPermission.blockedMessage, 'warning');
            return;
        }
        setConfirmDialog({
            title: 'Cancelar agendamento',
            message: 'O agendamento será movido para o histórico. Cancelar mesmo assim?',
            confirmLabel: 'Cancelar agendamento',
            cancelLabel: 'Voltar',
            variant: 'danger',
            onConfirm: async () => {
                setConfirmDialog(null);
                try {
                    // Lança erro também se 0 linhas mudarem (sem toast de sucesso falso).
                    await cancelAppointment({ appointmentId, companyId: effectiveUserId ?? '' });
                    setShowingDetailsAppointment(null);
                    showToast('Agendamento cancelado e movido para o histórico.', 'success');
                    if (isOverdue) {
                        fetchOverdueAppointments();
                    } else {
                        fetchData();
                    }
                } catch (error) {
                    logger.error('Error cancelling appointment', error);
                    showToast(
                        isStaffEditForbiddenError(error) ? STAFF_EDIT_FORBIDDEN_MESSAGE : 'Erro ao cancelar agendamento.',
                        'error',
                    );
                }
            },
        });
    };

    const handleNoShowAppointment = (appointmentId: string) => {
        setConfirmDialog({
            title: 'Cliente faltou',
            message: 'Marcar como "Não compareceu"? O agendamento permanece no histórico.',
            confirmLabel: 'Marcar falta',
            onConfirm: async () => {
                setConfirmDialog(null);
                try {
                    const { error } = await supabase
                        .from('appointments')
                        .update({ status: 'NoShow' })
                        .eq('id', appointmentId)
                        .eq('user_id', effectiveUserId);
                    if (error) throw error;
                    setShowingDetailsAppointment(null);
                    fetchData();
                } catch (error) {
                    logger.error('Error marking appointment as no-show', error);
                    showToast('Erro ao marcar como não compareceu.', 'error');
                }
            },
        });
    };

    const handleAssignToProfessional = async (appointmentId: string, professionalId: string) => {
        try {
            const { error } = await supabase
                .from('appointments')
                .update({ professional_id: professionalId })
                .eq('id', appointmentId);
            if (error) throw error;
            fetchData();
        } catch (error) {
            logger.error('Error assigning professional', error);
            showToast('Erro ao atribuir profissional.', 'error');
        }
    };

    const resetForm = () => {
        setSelectedClient('');
        setSelectedServices([]);
        setSelectedProfessional('');
        setSelectedTime('');
        setCustomTime('');
        setSelectedAppointmentDate(formatDateForInput(selectedDate));
        setDiscountPercentage('0'); // Reset discount
        setNotes('');
        setFinalPriceInput('');
    };


    const handleCreateAppointment = async () => {
        if (!user || !selectedClient || selectedServices.length === 0 || !selectedProfessional || !selectedTime || !selectedAppointmentDate) {
            showToast('Preencha todos os campos!', 'warning');
            return;
        }

        try {
            const selectedServicesDetails = services.filter(s => selectedServices.includes(s.id));
            if (selectedServicesDetails.length === 0) {
                showToast('Serviço inválido.', 'warning');
                return;
            }

            const basePrice = selectedServicesDetails.reduce((sum, s) => sum + s.price, 0);

            // Use manually edited price
            const finalPrice = parseFloat(finalPriceInput);
            if (isNaN(finalPrice)) {
                showToast('Preço inválido!', 'warning');
                return;
            }

            const serviceNames = selectedServicesDetails.map(s => s.name).join(', ');

            const timeToUse = selectedTime === 'custom' ? customTime : selectedTime;

            const dateTime = combineDateAndTime(selectedAppointmentDate, timeToUse);


            const { error } = await supabase
                .from('appointments')
                .insert({
                    user_id: user.id,
                    client_id: selectedClient,
                    professional_id: selectedProfessional,
                    service: serviceNames,
                    appointment_time: dateTime.toISOString(),
                    price: finalPrice, // Use final price after discount
                    status: 'Confirmed',
                    notes: notes
                });

            if (error) throw error;

            // Prompt for WhatsApp confirmation
            const client = clients.find(c => c.id === selectedClient);
            if (client?.phone && whatsapp.isEnabled('booking_confirmed')) {
                const clientPhone = client.phone;
                const formattedDate = dateTime.toLocaleDateString('pt-BR');
                const formattedTime = dateTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                const formattedPrice = finalPrice.toFixed(2).replace('.', ',');

                const message = whatsapp.render('booking_confirmed', isBeauty ? 'beauty' : 'barber', {
                    data: formattedDate,
                    hora: formattedTime,
                    servico: serviceNames,
                    valor: `${currencySymbol} ${formattedPrice}`,
                    estabelecimento: businessName,
                });

                setConfirmDialog({
                    title: 'Agendamento criado',
                    message: 'Deseja enviar a confirmação para o cliente via WhatsApp?',
                    confirmLabel: 'Enviar no WhatsApp',
                    cancelLabel: 'Agora não',
                    onConfirm: () => {
                        setConfirmDialog(null);
                        openWhatsApp(buildWhatsAppLink(clientPhone, currencyRegion, message));
                    },
                });
            } else {
                showToast('Agendamento criado com sucesso!', 'success');
            }

            openFormsDraft.clear();
            setShowNewAppointmentModal(false);
            const newDate = new Date(selectedAppointmentDate);
            const userTimezoneOffset = newDate.getTimezoneOffset() * 60000;
            const adjustedDate = new Date(newDate.getTime() + userTimezoneOffset);
            setSelectedDate(adjustedDate);

            resetForm();


            // 1. Redirecionar para a data do novo agendamento
            const newDateStr = selectedAppointmentDate;
            navigate(`/agenda?date=${newDateStr}`);


        } catch (error) {
            logger.error('Error creating appointment', error);
            showToast('Erro ao criar agendamento.', 'error');
        }
    };

    const changeHistoryMonth = (months: number) => {
        const newMonth = new Date(historyMonth);
        newMonth.setMonth(newMonth.getMonth() + months);
        setHistoryMonth(newMonth);
    };

    const getPendingBookingsForProfessional = (professionalId: string) => {
        return publicBookings.filter(booking => booking.professional_id === professionalId);
    };

    const defaultBlockProfessionalId = () => {
        if (isStaff && teamMemberId) return teamMemberId;
        if (selectedProfessionalIds.length === 1) return selectedProfessionalIds[0];
        return teamMembers[0]?.id ?? '';
    };

    const openEmptySlot = (professionalId: string, time: string) => {
        const noShow = findNoShowCoveringSlot(appointments, professionalId, selectedDate, time, shopTimeZone);
        setWizardPrefill({
            professionalId,
            time,
            slotContext: noShow ? noShowSlotContext(noShow, shopTimeZone) : undefined,
        });
        setChoiceFromSlot(true);
        setCrmPrefill(null);
        setShowNewAppointmentModal(true);
    };

    const openBlockFormFromChoice = (fromSlot = false) => {
        setChoiceFromSlot(fromSlot);
        setShowCreateChoice(false);
        setBlockConflicts(undefined);
        setBlockFormError(null);
        setBlockServerAdjust(null);
        if (fromSlot && wizardPrefill) {
            setBlockInitialTime(wizardPrefill.time);
            setBlockProfessionalId(wizardPrefill.professionalId);
            setShowNewAppointmentModal(false);
            setWizardPrefill(null);
        } else {
            setBlockInitialTime(undefined);
            setBlockProfessionalId(defaultBlockProfessionalId());
        }
        setShowBlockForm(true);
    };

    const handleCreateAgendaBlock = async (input: {
        professionalId: string;
        startsAt: string;
        endsAt: string;
        acknowledgeConflicts: boolean;
        confirmedConflictIds?: string[];
    }) => {
        try {
            const result = await createBlock.mutateAsync(input);
            if (isAgendaBlockConflictResult(result)) {
                setBlockConflicts(result.items);
                if (result.code === 'block_conflicts_changed') {
                    showToast(result.message ?? messageForAgendaBlockResultCode(result.code), 'error');
                }
                return;
            }
            if (result.success === false) {
                const message = result.message ?? messageForAgendaBlockResultCode(result.code);
                if (result.code === 'block_start_adjusted' && result.starts_at) {
                    setBlockFormError(null);
                    setBlockServerAdjust({
                        startsAt: result.starts_at,
                        endsAt: result.ends_at ?? input.endsAt,
                        message,
                    });
                    return;
                }
                if (result.code === 'block_start_adjusted' || result.code === 'block_starts_in_past' || result.code === 'invalid_interval' || result.code === 'block_too_long') {
                    setBlockServerAdjust(null);
                    setBlockFormError(message);
                    return;
                }
                showToast(message, 'error');
                return;
            }
            openFormsDraft.clear();
            discardFormDraft(companyId, user?.id, 'agenda:block');
            setShowBlockForm(false);
            setBlockConflicts(undefined);
            setBlockFormError(null);
            setBlockServerAdjust(null);
            showToast('Agenda bloqueada.', 'success');
        } catch (error) {
            showToast(formatUserFacingError(mapError(error, 'Não foi possível bloquear a agenda.')), 'error');
        }
    };

    const handleUnlockBlock = async () => {
        if (!selectedBlock) return;
        try {
            await deleteBlock.mutateAsync(selectedBlock.id);
            setSelectedBlock(null);
            showToast('Agenda desbloqueada.', 'success');
        } catch (error) {
            showToast(formatUserFacingError(mapError(error, 'Não foi possível desbloquear.')), 'error');
        }
    };

    /**
     * Falta (NoShow) -> "Usar este horário": abre o wizard de NOVO agendamento
     * no mesmo profissional/dia/horário, com cliente e serviço em branco
     * (qualquer cliente). A falta não é alterada; criar é liberado para toda a equipe.
     */
    const handleUseNoShowSlot = (apt: { clientName?: string | null; professional_id?: string | null; appointment_time: string; status?: string | null; duration_minutes?: number | null }) => {
        setChoiceFromSlot(false);
        setCrmPrefill(null);
        const prefill = buildNoShowSlotPrefill(apt, teamMembers, shopTimeZone);
        setShowingDetailsAppointment(null);
        setShowHistoryModal(false);
        setWizardPrefill({
            professionalId: prefill.professionalId,
            time: prefill.time,
            date: prefill.date,
            slotContext: prefill.slotContext,
        });
        setShowNewAppointmentModal(true);
    };

    // Grade pelo horário de funcionamento do dia; estende para cobrir encaixes fora dele.
    const dayWindow = buildAgendaDayWindow({
        dateStr: formatLocalDateString(selectedDate),
        businessHours: businessSettings?.business_hours,
        shopTimeZone,
        viewTimeZone: shopTimeZone,
        appointments,
    });
    const timeSlots = dayWindow.slots;

    // Filtrar profissionais exibidos — [] = "Todos" (owner e staff).
    const displayedMembers = selectedProfessionalIds.length > 0
        ? teamMembers.filter(m => selectedProfessionalIds.includes(m.id))
        : teamMembers;

    // Coluna de "não atribuídos" só no modo "Todos".
    const showUnassigned = selectedProfessionalIds.length === 0;

    const toggleProfessional = (id: string) => {
        setSelectedProfessionalIds(prev => {
            // De "Todos" → isola só este colaborador.
            if (prev.length === 0) return [id];
            const has = prev.includes(id);
            // Remover o último selecionado volta a "Todos".
            if (has) return prev.filter(p => p !== id);
            // "Adicionar" / multi-select.
            return [...prev, id];
        });
    };

    // Modal de detalhes: re-deriva do state por id para não exibir dado stale (realtime/refetch).
    const detailsApt = showingDetailsAppointment
        ? (appointments.find(a => a.id === showingDetailsAppointment.id) ?? showingDetailsAppointment)
        : null;

    useEffect(() => {
        if (!detailsApt?.id || !effectiveUserId) {
            setLatestReschedule(null);
            return;
        }
        let cancelled = false;
        (async () => {
            const { data } = await supabase
                .from('appointment_reschedules')
                .select('created_at, created_by, old_appointment_time')
                .eq('appointment_id', detailsApt.id)
                .eq('user_id', effectiveUserId)
                .order('created_at', { ascending: false })
                .limit(1);
            if (!cancelled) {
                setLatestReschedule(data && data.length > 0 ? data[0] : null);
            }
        })();
        return () => { cancelled = true; };
    }, [detailsApt?.id, effectiveUserId]);

    // Prepare options for SearchableSelect
    const clientOptions = clients.map(c => ({
        id: c.id,
        name: c.name,
        subtext: (c as any).phone // Assuming phone is available on client object
    }));

    const serviceOptions = services.map(s => ({
        id: s.id,
        name: s.name,
        subtext: `${formatCurrency(s.price, currencyRegion)} | ${s.duration_minutes} min` // Using generic currency formatting
    }));

    // Calculate price preview for the modal
    // Values are now calculated at the top level for the useEffect sync
    // const selectedServicesDetails... (moved up)
    // const basePriceNew... (moved up)
    // const discountRateNew... (moved up)
    // const finalPriceNew... (moved up)

    // Helper to calculate discount info for display
    const getDiscountInfo = (apt: Appointment) => {
        // Check if the saved price is lower than the base price of the service
        const hasDiscount = apt.basePrice && apt.price < apt.basePrice;

        // Check if the saved price is higher than the base price (custom price)
        const isCustomPriceHigher = apt.basePrice && apt.price > apt.basePrice;

        if (hasDiscount) {
            const discountAmount = apt.basePrice! - apt.price;
            const discountPercentage = Math.round((discountAmount / apt.basePrice!) * 100);
            return {
                hasDiscount: true,
                basePrice: apt.basePrice,
                discountAmount: discountAmount,
                discountPercentage: discountPercentage,
                isCustomPriceHigher: false
            };
        } else if (isCustomPriceHigher) {
            // If price is higher, treat it as a custom price without discount
            return {
                hasDiscount: false,
                basePrice: apt.basePrice,
                discountAmount: 0,
                discountPercentage: 0,
                isCustomPriceHigher: true
            };
        }

        return { hasDiscount: false, basePrice: apt.basePrice, discountAmount: 0, discountPercentage: 0, isCustomPriceHigher: false };
    };

    const formOpen = showNewAppointmentModal || !!editingAppointment || !!checkoutAppointment || showBlockForm || !!reschedulingAppointment;
    const modalActive = formOpen || !!detailsApt || showCreateChoice || !!selectedBlock;
    useEffect(() => {
        if (!modalActive) return;
        const panel = document.querySelector<HTMLElement>('[data-panel]');
        if (!panel || panel.inert) return;
        panel.inert = true;
        return () => { panel.inert = false; };
    }, [modalActive]);
    if (initialLoading && !agendaError && !formOpen) {
        return (
            <div className={`flex items-center justify-center min-h-[40dvh] ${colors.bg}`} role="status" aria-busy="true">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className={`w-8 h-8 animate-spin ${accent.text}`} aria-hidden="true" />
                    <div className={`${colors.textSecondary} text-xl`}>Carregando agenda...</div>
                </div>
            </div>
        );
    }

    if (agendaError && !dayLoaded && !formOpen) {
        return (
            <div className={`${colors.bg} min-h-[40dvh] flex items-center justify-center px-4`}>
                <ErrorState
                    title="Não foi possível carregar a agenda"
                    message={agendaError}
                    onRetry={retryFetch}
                />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2 min-w-0 w-full md:gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <h1 className={`mr-auto font-heading text-xl font-bold md:text-3xl ${colors.text}`}>Agenda</h1>
                {hasSchedulingTeam && (
                    <Button
                        id="btn-new-appointment"
                        variant="primary"
                        icon={<Plus />}
                        className="max-md:!px-3"
                        aria-label="Novo Agendamento"
                        onClick={() => {
                            setChoiceFromSlot(false);
                            setCrmPrefill(null);
                            setWizardPrefill(null);
                            setShowNewAppointmentModal(true);
                        }}
                    >
                        Novo agendamento
                    </Button>
                )}
                <button
                    type="button"
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border ${colors.card} ${colors.border} ${colors.text}`}
                    aria-label="Mais opções da agenda"
                    aria-haspopup="dialog"
                    onClick={() => { setChoiceFromSlot(false); setShowCreateChoice(true); }}
                >
                    <Ellipsis aria-hidden="true" />
                </button>
            </div>

            {/* --- Agendamentos Atrasados (Overdue) --- */}
            {isOverdueFilter && (
                <div className="shrink-0">
                    <Card variant="outlined" className="border-[var(--color-danger)]/35 bg-[var(--color-danger-bg)]">
                        <div className="flex items-start gap-4">
                            <AlertTriangle className="w-6 h-6 text-[var(--color-danger)] flex-shrink-0 mt-1" />
                            <div className="flex-1">
                                <h3 className={`${colors.text} font-heading text-lg uppercase mb-2`}>
                                    Agendamentos Atrasados ({overdueAppointments.length})
                                </h3>
                                <p className={`${colors.textSecondary} text-sm mb-4`}>
                                    Estes agendamentos estão no passado e precisam ser marcados como Concluídos (para faturamento) ou Cancelados.
                                </p>

                                {isOverdueLoading ? (
                                    <div className={`flex items-center gap-2 ${colors.textMuted}`}>
                                        <Loader2 className="w-4 h-4 animate-spin" /> Carregando...
                                    </div>
                                ) : overdueAppointments.length === 0 ? (
                                    <EmptyState icon={Check} message="Nenhum agendamento atrasado encontrado." className="py-6" />
                                ) : (
                                    <div className="space-y-3 max-h-64 overflow-y-auto pr-2">
                                        {overdueAppointments.map(apt => {
                                            const professional = teamMembers.find(m => m.id === apt.professional_id);
                                            return (
                                                <div key={apt.id} className={`${colors.card} ${colors.border} p-4 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`}>
                                                    <div className="min-w-0">
                                                        <p className={`${colors.text} font-bold text-sm truncate`}>{attendeeLabel(apt)}</p>
                                                        <p className={`${colors.textSecondary} text-xs truncate`}>{apt.service}</p>
                                                        <p className={`${colors.textMuted} text-xs`}>
                                                            {new Date(apt.appointment_time).toLocaleDateString('pt-BR', { timeZone: shopTimeZone })} às {formatTimeInTimeZone(apt.appointment_time, shopTimeZone)}
                                                            {professional && ` | Profissional: ${professional.name}`}
                                                        </p>
                                                    </div>
                                                    <div className="flex flex-wrap gap-2 shrink-0">
                                                        <button
                                                            onClick={() => setShowingDetailsAppointment(apt)}
                                                            className="px-3 py-2 min-h-[44px] items-center bg-[var(--color-info-bg)] hover:bg-[var(--color-info-bg)] border border-[var(--color-info-border)] text-[var(--color-info)] font-bold rounded-lg transition-all flex items-center gap-2 text-xs"
                                                            title="Informações"
                                                        >
                                                            <Info className="w-4 h-4" /> Info
                                                        </button>
                                                        {!isStaff && (
                                                            <button
                                                                onClick={() => setCheckoutAppointment({ ...apt, time: formatTimeInTimeZone(apt.appointment_time, shopTimeZone), status: apt.status as import('../types').Appointment['status'], professional_id: apt.professional_id ?? undefined })}
                                                                className={`px-3 py-2 min-h-[44px] items-center font-bold rounded-lg transition-all flex items-center gap-2 text-xs ${classes.buttonSuccess}`}
                                                                title="Concluir e Faturar"
                                                            >
                                                                <Check className="w-4 h-4" /> Faturar
                                                            </button>
                                                        )}
                                                        {staffPermission.canEdit(apt.professional_id) && (
                                                            <button
                                                                onClick={() => handleCancelAppointment(apt.id, true, apt.professional_id)}
                                                                className={`px-3 py-2 min-h-[44px] items-center font-bold rounded-lg transition-all flex items-center gap-2 text-xs ${classes.buttonDanger}`}
                                                                title="Cancelar"
                                                            >
                                                                <X className="w-4 h-4" /> Cancelar
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </Card>
                </div>
            )}
            {/* --- FIM: Agendamentos Atrasados --- */}


            {/* Date Navigator — scroll/arraste horizontal (sem setas) */}
            <div className="shrink-0">
            <AgendaDayScroller
                selectedDate={selectedDate}
                today={dateStringToLocalDate(getTodayInTimeZone(shopTimeZone))}
                onSelectDate={(d) => navigate(`/agenda?date=${formatLocalDateString(d)}`)}
                colors={colors}
                accent={accent}
            />
            </div>

            <AgendaPublicBookings
                bookings={publicBookings}
                teamMembers={teamMembers}
                services={services}
                currencyRegion={currencyRegion}
                timeZone={shopTimeZone}
                onAccept={handleAcceptBooking}
                onReject={handleRejectBooking}
                highlightedBookingId={highlightedBookingId}
                canActOnBooking={(booking) => canActOnPublicBooking({
                    role,
                    scope: staffPermission.scope,
                    teamMemberId,
                    professionalId: booking.professional_id,
                })}
                acceptError={acceptBlockError}
            />

            <TomorrowRemindersCard
                timeZone={shopTimeZone}
                selectedDate={selectedDate}
                businessSlug={businessSlug}
                enableSelfRescheduling={businessSettings?.enable_self_rescheduling ?? true}
                cancelCutoffHours={readCancelCutoffHours(businessSettings?.client_cancel_cutoff_hours)}
            />

            {/* Grid Time View */}
            <div data-testid="agenda-day-grid" className="min-w-0 w-full">
            {agendaError ? (
                <ErrorState title="Não foi possível atualizar a agenda" message={agendaError} onRetry={retryFetch} />
            ) : refreshing || loadedDay !== agendaDateStr || blockQuery.isLoading ? (
                <div role="status" className={`flex items-center justify-center gap-2 py-12 ${colors.textSecondary}`}>
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    Atualizando horários…
                </div>
            ) : teamMembers.length === 0 ? (
                <div>
                    <Card variant="outlined">
                        <EmptyState
                            icon={User}
                            message={isStaff ? 'Nenhum profissional disponível. Consulte o responsável pela agenda.' : 'Cadastre quem vai atender. Se você trabalha só, escolha “Sou eu quem atende” no seu perfil profissional.'}
                            ctaLabel={isStaff ? undefined : 'Adicionar profissional'}
                            onCta={() => navigate('/configuracoes/equipe')}
                        />
                    </Card>
                </div>
            ) : isStaff && !teamMemberId ? (
                <div>
                    <Card variant="outlined">
                        <EmptyState
                            icon={User}
                            message={copy.staffLinkAccountMessage}
                        />
                    </Card>
                </div>
            ) : (
                <div className="min-w-0 w-full">
                    {dayWindow.closed && (
                        <div
                            data-testid="agenda-closed-day"
                            className={`mb-2 flex items-center gap-2.5 rounded-xl border px-3 py-2 ${colors.border} ${colors.card}`}
                        >
                            <MoonStar className={`w-4 h-4 shrink-0 ${colors.textMuted}`} aria-hidden="true" />
                            <p className={`text-sm leading-snug ${colors.textSecondary}`}>
                                <span className={`font-semibold ${colors.text}`}>Fechado neste dia.</span>{' '}
                                A agenda continua aberta para encaixes.
                            </p>
                        </div>
                    )}
                    {!appointments.some(apt => apt.professional_id
                        ? displayedMembers.some(member => member.id === apt.professional_id)
                        : showUnassigned) && (
                        <p role="status" className={`mb-2 text-sm ${colors.textSecondary}`}>
                            {showUnassigned ? 'Nenhum agendamento neste dia.' : 'Nenhum agendamento para a seleção.'} Escolha um horário livre para agendar.
                        </p>
                    )}
                    <AgendaResourceGrid
                        timeZone={shopTimeZone}
                        members={displayedMembers}
                        allMembers={teamMembers}
                        appointments={appointments}
                        timeSlots={timeSlots}
                        showUnassigned={showUnassigned}
                        currencyRegion={currencyRegion}
                        selectedProfessionalIds={selectedProfessionalIds}
                        selfMemberId={teamMemberId}
                        onSelectAll={() => setSelectedProfessionalIds([])}
                        onToggleProfessional={toggleProfessional}
                        onSelectAppointment={(apt) => {
                            const full = appointments.find((a) => a.id === apt.id);
                            if (full) setShowingDetailsAppointment(full);
                        }}
                        onEmptySlotClick={openEmptySlot}
                        offHoursSlots={dayWindow.offHours}
                        endLabel={dayWindow.endLabel}
                        highlightAppointmentId={highlightId}
                        dateStr={agendaDateStr}
                        blocks={agendaBlocks}
                        onSelectBlock={(block) => setSelectedBlock(block as AgendaBlock)}
                        blockCaption={(professionalId) => agendaBlockBandLabel({
                            role,
                            scope: blockScope,
                            teamMemberId,
                            professionalId,
                        })}
                    />
                    <AgendaStatusLegend />
                </div>
            )}
            </div>

            {/* Appointment Details Modal */}
            {detailsApt && createPortal(
                <div
                    style={{ zIndex: 'var(--z-modal)' }}
                    className={`fixed inset-0 flex items-center justify-center p-4 ${colors.overlay} md:left-64`}
                    onClick={() => setShowingDetailsAppointment(null)}
                >
                    {/* onDeactivate não pode fechar o modal: sob StrictMode o cleanup do effect do
                        FocusTrap desativa o trap logo após montar, fechando o modal no mesmo clique
                        que o abriu. Esc fecha via onKeyDown abaixo; fundo escuro fecha via onClick acima. */}
                    <FocusTrap active focusTrapOptions={{ escapeDeactivates: false, allowOutsideClick: true, initialFocus: '[aria-labelledby="appointment-details-title"]', fallbackFocus: '[aria-labelledby="appointment-details-title"]' }}>
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="appointment-details-title"
                        tabIndex={-1}
                        onKeyDown={(e) => { if (e.key === 'Escape') setShowingDetailsAppointment(null); }}
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain p-0 relative transition-all animate-in fade-in zoom-in duration-300 ${colors.card} ${colors.border} ${radius.modal} ${shadow.modal}`}>
                        {/* Header */}
                        <div className={`p-6 border-b ${colors.divider} ${colors.surface}`}>
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 id="appointment-details-title" className={`font-heading text-xl uppercase mb-1 ${colors.text}`}>
                                        Detalhes do Agendamento
                                    </h3>
                                    {(() => {
                                        const v = getVisualStatus(detailsApt);
                                        return (
                                            <span className={`text-xs font-mono font-bold px-3 py-0.5 rounded-full inline-block border ${VISUAL_STATUS_CLASSES[v].card} ${VISUAL_STATUS_CLASSES[v].text}`}>
                                                {VISUAL_STATUS_LABEL[v]}
                                            </span>
                                        );
                                    })()}
                                </div>
                                <button
                                    onClick={() => setShowingDetailsAppointment(null)}
                                    aria-label="Fechar detalhes"
                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${colors.textMuted} hover:text-theme-text hover:bg-theme-surface`}
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-6">
                            {/* Client Info */}
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${accent.bgDim} ${accent.text} ${accent.borderDim}`}>
                                    {detailsApt.clientName.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <p className={`text-xs font-mono uppercase tracking-widest ${colors.textMuted} mb-0.5`}>Cliente</p>
                                    <h4 className={`text-lg font-bold ${colors.text} leading-tight`}>{attendeeLabel(detailsApt)}</h4>
                                    {detailsApt.clientPhone && (
                                        <div className="flex items-center gap-1 mt-1">
                                            <Phone className={`w-3 h-3 ${colors.textMuted}`} />
                                            <span className={`text-xs ${colors.textMuted} font-mono`}>
                                                {formatPhone(detailsApt.clientPhone, currencyRegion)}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className={`w-full h-px ${colors.divider}`}></div>

                            {/* Service & Professional */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <div className={`flex items-center gap-2 mb-2 ${colors.textMuted}`}>
                                        <Scissors className="w-4 h-4 shrink-0" />
                                        <span className={`text-xs font-mono uppercase tracking-widest font-bold`}>Serviço</span>
                                    </div>
                                    <p className={`${colors.text} font-medium text-sm break-words`}>{detailsApt.service}</p>
                                </div>
                                <div>
                                    <div className={`flex items-center gap-2 mb-2 ${colors.textMuted}`}>
                                        <User className="w-4 h-4" />
                                        <span className={`text-xs font-mono uppercase tracking-widest font-bold`}>Profissional</span>
                                    </div>
                                    <p className={`${colors.text} font-medium text-sm`}>
                                        {teamMembers.find(m => m.id === detailsApt.professional_id)?.name || 'N/A'}
                                    </p>
                                </div>
                            </div>

                            {/* Time & Price */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <div className={`flex items-center gap-2 mb-2 ${colors.textMuted}`}>
                                        <Clock className="w-4 h-4" />
                                        <span className={`text-xs font-mono uppercase tracking-widest font-bold`}>Data e Hora</span>
                                    </div>
                                    <p className={`${colors.text} font-medium text-sm`}>
                                        {new Date(detailsApt.appointment_time).toLocaleDateString('pt-BR', { timeZone: shopTimeZone })}
                                    </p>
                                    <p className={`font-mono font-bold mt-0.5 ${accent.text}`}>
                                        {formatTimeInTimeZone(detailsApt.appointment_time, shopTimeZone)}
                                    </p>
                                </div>
                                <div>
                                    <div className={`flex items-center gap-2 mb-2 ${colors.textMuted}`}>
                                        <DollarSign className="w-4 h-4" />
                                        <span className={`text-xs font-mono uppercase tracking-widest font-bold`}>Valor</span>
                                    </div>
                                    <div className="flex flex-col">
                                        {(() => {
                                            const { hasDiscount, basePrice } = getDiscountInfo(detailsApt);
                                            return (
                                                <>
                                                    {hasDiscount && basePrice && (
                                                        <span className={`text-xs text-[var(--color-danger)] line-through font-mono`}>
                                                            {formatCurrency(basePrice, currencyRegion)}
                                                        </span>
                                                    )}
                                                    <span className={`text-xl font-bold font-mono ${isBeauty ? colors.text : accent.text}`}>
                                                        {formatCurrency(detailsApt.price, currencyRegion)}
                                                    </span>
                                                </>
                                            );
                                        })()}
                                    </div>
                                </div>
                            </div>

                            {/* Notes Section - Prominent */}
                            {detailsApt.notes && (
                                <div className={`px-3 py-2 rounded-lg border ${accent.bgDim} ${accent.borderDim}`}>
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <Info className={`w-3.5 h-3.5 shrink-0 ${accent.text}`} />
                                        <span className={`text-xs font-bold ${accent.text}`}>Observações</span>
                                    </div>
                                    <p className={`${colors.text} text-sm leading-snug break-words whitespace-pre-wrap`}>
                                        {detailsApt.notes}
                                    </p>
                                </div>
                            )}

                            {latestReschedule && (
                                <p
                                    data-testid="appointment-rescheduled-by"
                                    className={`flex items-start gap-2 text-xs ${colors.textMuted}`}
                                >
                                    <CalendarClock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-theme-accent" aria-hidden="true" />
                                    <span>
                                        {formatRescheduleHistoryLine({
                                            actorName: (
                                                teamMembers.find((m) => m.staff_user_id === latestReschedule.created_by)?.name
                                                || ((latestReschedule.created_by === user?.id || latestReschedule.created_by === companyId)
                                                    ? 'Dono'
                                                    : 'Equipe')
                                            ),
                                            createdAtIso: latestReschedule.created_at,
                                            oldTimeIso: latestReschedule.old_appointment_time,
                                            timeZone: shopTimeZone,
                                        })}
                                    </span>
                                </p>
                            )}
                            {detailsApt.status === 'Completed' && (
                                role === 'owner' || (isStaff && teamMemberId && detailsApt.professional_id === teamMemberId)
                            ) && (
                                <AppointmentReviewInvite
                                    key={detailsApt.id}
                                    appointmentId={detailsApt.id}
                                    clientPhone={detailsApt.clientPhone}
                                    region={currencyRegion}
                                />
                            )}
                        </div>

                        {/* Footer Actions */}
                        <div className={`p-5 border-t ${colors.divider} ${colors.surface} flex flex-col gap-3 rounded-b-2xl`}>
                            <AppointmentDetailsActions
                                status={detailsApt.status}
                                canEdit={staffPermission.canEdit(detailsApt.professional_id)}
                                isStaff={isStaff}
                                blockedMessage={staffPermission.blockedMessage}
                                onCheckout={() => {
                                    setCheckoutAppointment(detailsApt as unknown as import('../types').Appointment);
                                    setShowingDetailsAppointment(null);
                                }}
                                onNoShow={() => handleNoShowAppointment(detailsApt.id)}
                                onEdit={() => {
                                    setEditingAppointment(detailsApt);
                                    setShowingDetailsAppointment(null);
                                }}
                                onReschedule={() => {
                                    setReschedulingAppointment(detailsApt);
                                    setShowingDetailsAppointment(null);
                                }}
                                onCancel={() => handleCancelAppointment(detailsApt.id, false, detailsApt.professional_id)}
                                onClose={() => setShowingDetailsAppointment(null)}
                                onUseSlot={() => handleUseNoShowSlot(detailsApt)}
                            />
                        </div>
                    </div>
                    </FocusTrap>
                </div>, document.body
            )}

            {/* Confirmações (substitui os dialogs nativos) */}
            <ConfirmModal
                open={!!confirmDialog}
                title={confirmDialog?.title || 'Confirmar'}
                message={confirmDialog?.message || ''}
                confirmLabel={confirmDialog?.confirmLabel || 'Confirmar'}
                cancelLabel={confirmDialog?.cancelLabel || 'Cancelar'}
                variant={confirmDialog?.variant || 'default'}
                onConfirm={() => confirmDialog?.onConfirm()}
                onCancel={() => setConfirmDialog(null)}
            />

            {/* All Future Appointments Modal */}
            <AllAppointmentsModal
                isOpen={showAllAppointmentsModal}
                onClose={() => setShowAllAppointmentsModal(false)}
                fetchAllAppointments={fetchAllFutureAppointments}
                isBeauty={isBeauty}
            />

            {/* History Modal */}
            <UiModal
                open={showHistoryModal}
                onClose={() => setShowHistoryModal(false)}
                title="Histórico de Agendamentos"
                size="xl"
                className="md:max-w-4xl"
                footer={
                    <Button
                        variant="secondary"
                        className="w-full"
                        onClick={() => setShowHistoryModal(false)}
                    >
                        Fechar
                    </Button>
                }
            >
                        {/* Month Navigator */}
                        <div className={`flex items-center justify-between mb-6 ${colors.surface} p-4 rounded-xl ${colors.border}`}>
                            <button
                                onClick={() => {
                                    changeHistoryMonth(-1);
                                }}
                                className={`p-2 rounded-lg transition-colors hover:bg-theme-surface`}
                            >
                                <ChevronLeft className={`w-5 h-5 ${colors.text}`} />
                            </button>
                            <div className="text-center">
                                <p className={`text-xl font-heading ${accent.text} uppercase`}>
                                    {historyMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                                </p>
                            </div>
                            <button
                                onClick={() => {
                                    changeHistoryMonth(1);
                                }}
                                className={`p-2 rounded-lg transition-colors hover:bg-theme-surface`}
                            >
                                <ChevronRight className={`w-5 h-5 ${colors.text}`} />
                            </button>
                        </div>

                        {/* History List */}
                        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2">
                            {historyAppointments.length === 0 ? (
                                <EmptyState icon={History} message="Nenhum agendamento concluído, cancelado ou com falta neste mês" />
                            ) : (
                                historyAppointments.map(apt => {
                                    const professional = teamMembers.find(m => m.id === apt.professional_id);
                                    const { hasDiscount, discountPercentage, isCustomPriceHigher } = getDiscountInfo(apt);
                                    const isNoShow = isNoShowStatus(apt.status);
                                    const historyBorder = apt.status === 'Completed'
                                        ? 'border-[var(--color-success-border)]'
                                        : isNoShow ? VISUAL_STATUS_CLASSES.noshow.card : 'border-[var(--color-danger-border)]';
                                    const historyBadge = apt.status === 'Completed'
                                        ? status.successBg + ' ' + status.success
                                        : isNoShow ? 'bg-stone-500/15 ' + VISUAL_STATUS_CLASSES.noshow.text : status.dangerBg + ' ' + status.danger;

                                    return (
                                        <div
                                            key={apt.id}
                                            className={`${colors.surface} rounded-xl p-5 border-2 ${historyBorder}`}
                                            data-history-status={apt.status}
                                        >
                                            <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <span className={`text-xs font-mono font-bold px-2 py-1 rounded ${historyBadge}`}>
                                                            {apt.status === 'Completed' ? 'CONCLUÍDO' : isNoShow ? 'FALTOU' : 'CANCELADO'}
                                                        </span>
                                                        <span className={`${colors.textMuted} text-xs`}>
                                                            {new Date(apt.appointment_time).toLocaleDateString('pt-BR', { timeZone: shopTimeZone, day: '2-digit', month: '2-digit' })} às {formatTimeInTimeZone(apt.appointment_time, shopTimeZone)}
                                                        </span>
                                                    </div>
                                                    <p className={`${colors.text} font-bold text-base mb-1`}>{attendeeLabel(apt)}</p>
                                                    <p className={`${colors.textSecondary} text-sm mb-1`}>{apt.service}</p>
                                                    {professional && (
                                                        <p className={`${colors.textMuted} text-xs`}>
                                                            Profissional: {professional.name}
                                                        </p>
                                                    )}
                                                    <button
                                                        onClick={() => setShowingDetailsAppointment(apt)}
                                                        className={`${colors.textMuted} hover:text-theme-text transition-colors mt-1 flex items-center gap-1 text-xs`}
                                                        title="Ver detalhes"
                                                    >
                                                        <Info className="w-3 h-3" />
                                                        Detalhes
                                                    </button>
                                                </div>
                                                <div className="text-right flex flex-col items-end gap-2">
                                                    {hasDiscount && apt.basePrice && (
                                                        <span className={`text-xs font-mono text-[var(--color-danger)] line-through`}>
                                                            {formatCurrency(apt.basePrice, currencyRegion)}
                                                        </span>
                                                    )}
                                                    <p className={`text-lg font-mono font-bold ${accent.text}`}>
                                                        {formatCurrency(apt.price, currencyRegion)}
                                                    </p>
                                                    {hasDiscount && (
                                                        <span className={`text-xs font-bold px-2 py-0.5 rounded bg-[var(--color-danger-bg)] text-[var(--color-danger)] flex items-center gap-1`}>
                                                            {discountPercentage}% OFF
                                                        </span>
                                                    )}
                                                    {isCustomPriceHigher && (
                                                        <span className={`text-xs font-bold px-2 py-0.5 rounded bg-[var(--color-info-bg)] text-[var(--color-info)] flex items-center gap-1`}>
                                                            Preço Customizado
                                                        </span>
                                                    )}
                                                    {/* Excluir: só concluído/cancelado (regra da RPC delete_appointment_with_finance) */}
                                                    {!isStaff && !isNoShow && (
                                                        <button
                                                            onClick={() => handleDeleteHistoryAppointment(apt.id)}
                                                            className={`p-2 text-[var(--color-danger)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] rounded-lg transition-colors`}
                                                            title="Excluir agendamento"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

            </UiModal>

            <AgendaCreateChoice
                open={showCreateChoice}
                onClose={() => setShowCreateChoice(false)}
                canBlock={canOpenBlockFromPlus}
                onBlockAgenda={() => openBlockFormFromChoice()}
            >
                <Button variant="secondary" icon={<Calendar />} onClick={() => {
                    setShowCreateChoice(false);
                    setShowAllAppointmentsModal(true);
                }}>Todos os agendamentos</Button>
                <Button variant="secondary" icon={<History />} onClick={() => {
                    setShowCreateChoice(false);
                    setShowHistoryModal(true);
                }}>Histórico</Button>
                <AgendaPublicLinkBar businessSlug={businessSlug} publicBookingEnabled={publicBookingEnabled} isStaff={isStaff} />
            </AgendaCreateChoice>

            <AgendaBlockForm
                open={showBlockForm}
                onClose={() => {
                    openFormsDraft.clear();
                    discardFormDraft(companyId, user?.id, 'agenda:block');
                    setShowBlockForm(false);
                    setBlockConflicts(undefined);
                    setBlockFormError(null);
                    setBlockServerAdjust(null);
                }}
                members={teamMembers}
                showProfessionalSelect={canPickAgendaBlockProfessional({ role, scope: blockScope }) && !choiceFromSlot}
                professionalId={blockProfessionalId}
                onProfessionalIdChange={setBlockProfessionalId}
                initialDate={agendaDateStr}
                initialTime={blockInitialTime}
                timeZone={shopTimeZone}
                submitting={createBlock.isPending}
                conflicts={blockConflicts}
                fieldError={blockFormError}
                serverAdjustment={blockServerAdjust}
                onSubmit={handleCreateAgendaBlock}
            />

            <AgendaBlockDetails
                open={!!selectedBlock}
                block={selectedBlock}
                professionalName={teamMembers.find((m) => m.id === selectedBlock?.professional_id)?.name}
                timeZone={shopTimeZone}
                canUnlock={!!selectedBlock && canManageAgendaBlock({
                    role,
                    scope: blockScope,
                    teamMemberId,
                    professionalId: selectedBlock.professional_id,
                })}
                unlocking={deleteBlock.isPending}
                onClose={() => setSelectedBlock(null)}
                onUnlock={() => { void handleUnlockBlock(); }}
            />

            {/* New Appointment Wizard */}
            {showNewAppointmentModal && (
                <AppointmentWizard
                    onClose={() => {
                        openFormsDraft.clear();
                        setShowNewAppointmentModal(false);
                        setCrmPrefill(null);
                        setWizardPrefill(null);
                    }}
                    onSuccess={async (date, created) => {
                        const newDateStr = getDateStringInTimeZone(date, shopTimeZone);
                        openFormsDraft.clear();
                        setShowNewAppointmentModal(false);
                        setCrmPrefill(null);
                        setWizardPrefill(null);
                        const nextDate = dateStringToLocalDate(newDateStr);
                        setSelectedDate(nextDate);
                        // Vai até o agendamento criado: dia certo, coluna visível
                        // (filtro de profissional), rola até o card e destaca ~2s.
                        if (created?.professionalId) {
                            setSelectedProfessionalIds((ids) => ensureProfessionalVisible(ids, created.professionalId));
                        }
                        focusCreated({
                            id: created?.id,
                            professionalId: created?.professionalId,
                            time: formatTimeInTimeZone(date, shopTimeZone),
                        });
                        navigate(`/agenda?date=${newDateStr}`, { replace: true });
                        // Refetch com a data do agendamento (evita closure stale de selectedDate)
                        const usedNoShowSlot = !!wizardPrefill?.slotContext;
                        await fetchData(nextDate);
                        showToast(
                            usedNoShowSlot
                                ? 'Agendamento criado no horário liberado. A falta continua no histórico.'
                                : 'Agendamento criado com sucesso!',
                            'success',
                        );
                    }}
                    initialClientId={crmPrefill?.clientId}
                    initialServiceId={crmPrefill?.serviceId}
                    onBlockSlot={choiceFromSlot && wizardPrefill && canCreateAgendaBlock({
                        role, scope: blockScope, teamMemberId, professionalId: wizardPrefill.professionalId,
                    }) ? () => openBlockFormFromChoice(true) : undefined}
                    initialDate={wizardPrefill?.date ?? selectedDate}
                    initialProfessionalId={wizardPrefill?.professionalId}
                    initialTime={wizardPrefill?.time}
                    slotContext={wizardPrefill?.slotContext}
                    teamMembers={teamMembers}
                    services={services}
                    categories={categories}
                    clients={clients}
                    onRefreshClients={() => { void staticData.invalidateClients(); }}
                    businessHours={businessSettings?.business_hours ?? null}
                    shopTimeZone={shopTimeZone}
                />
            )}

            {/* Edit Appointment Modal */}
            {editingAppointment && (
                <AppointmentEditModal
                    appointment={editingAppointment}
                    teamMembers={teamMembers}
                    services={services}
                    clients={clients}
                    onClose={() => { openFormsDraft.clear(); setEditingAppointment(null); }}
                    onSave={fetchData}
                    onReschedule={() => {
                        const apt = editingAppointment;
                        setEditingAppointment(null);
                        setReschedulingAppointment(apt);
                    }}
                    accentColor={isBeauty ? 'beauty-neon' : 'accent-gold'}
                    currencySymbol={currencySymbol}
                    lockProfessional={staffPermission.lockProfessionalToSelf}
                    shopTimeZone={shopTimeZone}
                />
            )}

            {reschedulingAppointment && (
                <RescheduleAppointmentModal
                    open
                    appointment={reschedulingAppointment}
                    teamMembers={teamMembers}
                    shopTimeZone={shopTimeZone}
                    businessHours={businessSettings?.business_hours ?? null}
                    lockProfessional={staffPermission.lockProfessionalToSelf}
                    onClose={() => setReschedulingAppointment(null)}
                    onSuccess={({ id, time, professionalId }) => {
                        const dateStr = getDateStringInTimeZone(time, shopTimeZone);
                        const nextDate = dateStringToLocalDate(dateStr);
                        setSelectedDate(nextDate);
                        if (professionalId) {
                            setSelectedProfessionalIds((ids) => ensureProfessionalVisible(ids, professionalId));
                        }
                        focusCreated({
                            id,
                            professionalId: professionalId,
                            time: formatTimeInTimeZone(time, shopTimeZone),
                        });
                        navigate(`/agenda?date=${dateStr}`, { replace: true });
                        void fetchData(nextDate);
                    }}
                />
            )}

            {/* CheckoutModal â Fase 3 */}
            <CheckoutModal
                appointment={checkoutAppointment}
                teamMembers={checkoutTeamMembers}
                financialSettings={financialSettings}
                onClose={() => { openFormsDraft.clear(); setCheckoutAppointment(null); }}
                onConfirm={() => {
                    openFormsDraft.clear();
                    setCheckoutAppointment(null);
                    fetchData();
                    if (isOverdueFilter) void fetchOverdueAppointments();
                }}
            />
        </div>
    );
};
