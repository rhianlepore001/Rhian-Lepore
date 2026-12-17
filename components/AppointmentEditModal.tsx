import { useDraftFields } from '../hooks/useDraftFields';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import FocusTrap from 'focus-trap-react';
import { X, Loader2, Tag, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../contexts/UIContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import { Button } from './ui/Button';
import { useToast } from './ui';
import { isStaffEditForbiddenError, STAFF_EDIT_FORBIDDEN_MESSAGE } from '../utils/staffAppointmentPermission';
import { agendaBlockedMessage, isAgendaBlockedError } from '../utils/agendaBlockPermission';
import {
    formatTimeInTimeZone,
    resolveBusinessTimezone,
} from '../utils/businessTimezone';

import { AttendeePicker } from './appointment/AttendeePicker';
import { SearchableSelect } from './SearchableSelect';
import { useProducts } from '@/hooks/useCatalog';
import { listAppointmentProductLines, setAppointmentProductLines } from '@/services/catalog';
import {
    ProductLinesPicker,
    type ProductLineSelection,
} from './appointment/ProductLinesPicker';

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
    notes?: string;
    duration_minutes?: number;
}

interface TeamMember {
    id: string;
    name: string;
}

interface Service {
    id: string;
    name: string;
    price: number;
    duration_minutes?: number;
}

interface Client {
    id: string;
    name: string;
}

interface AppointmentEditModalProps {
    appointment: Appointment;
    teamMembers: TeamMember[];
    services: Service[];
    clients: Client[];
    onClose: () => void;
    onSave: () => void;
    accentColor: string;
    currencySymbol: string;
    /**
     * Permissão "só os próprios": o colaborador reagenda/edita o próprio
     * agendamento, mas não passa para outro profissional (o banco bloqueia).
     */
    lockProfessional?: boolean;
    onReschedule?: () => void;
    shopTimeZone?: string;
}

export const AppointmentEditModal: React.FC<AppointmentEditModalProps> = ({
    appointment,
    teamMembers,
    services,
    clients,
    onClose: closeForm,
    onSave,
    accentColor,
    currencySymbol,
    lockProfessional = false,
    onReschedule,
    shopTimeZone,
}) => {
    const { user, companyId, region } = useAuth();
    const { setModalOpen } = useUI();
    const { colors, accent, classes, status, radius } = useBrutalTheme();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [productLines, setProductLines] = useState<ProductLineSelection[]>([]);
    const tenantId = companyId ?? user?.id ?? '';
    const { data: catalogProducts = [], isLoading: productsLoading } = useProducts({
        companyId: tenantId,
        includeInactive: false,
    });
    const currencyRegion = region === 'PT' ? 'PT' : 'BR';

    useEffect(() => {
        if (!tenantId || !appointment.id) return;
        let cancelled = false;
        (async () => {
            try {
                const lines = await listAppointmentProductLines(tenantId, appointment.id);
                if (!cancelled && !formDraft.restored) {
                    setProductLines(lines.map(l => ({
                        productId: l.product_id,
                        quantity: l.quantity,
                    })));
                }
            } catch {
                // silent — edição de serviços continua
            }
        })();
        return () => { cancelled = true; };
    }, [tenantId, appointment.id]);

    useEffect(() => {
        setModalOpen(true);
        return () => setModalOpen(false);
    }, [setModalOpen]);

    // Theme Styles
    const modalStyles = classes.modalContainer;

    const headerStyles = `${classes.modalHeader} bg-[var(--color-card-hover)]`;

    const inputStyles = `w-full px-4 py-3 ${radius.input} text-sm ${colors.text} ${colors.inputBg} border ${colors.inputBorder} focus:outline-none focus:border-theme-accent transition-all font-sans placeholder:text-[var(--color-text-muted)]`;

    const labelStyles = `${classes.label} uppercase tracking-wider mb-1 block`;

    const closeButtonStyles = `${colors.textMuted} hover:text-theme-text hover:bg-[var(--color-card-hover)] rounded-full p-1.5 transition-all`;

    const tz = shopTimeZone || resolveBusinessTimezone({ region });
    const displayDate = new Date(appointment.appointment_time).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: tz,
    });
    const displayTime = formatTimeInTimeZone(appointment.appointment_time, tz);
    const displayPro = teamMembers.find((m) => m.id === (appointment.professional_id || ''))?.name || '—';

    // Parse initial services ONLY ONCE using useMemo
    const { initialServiceIds, initialCustomPart } = useMemo(() => {
        const names = appointment.service.split(',').map(s => s.trim()).filter(Boolean);
        const ids: string[] = [];
        const unmatchedNames: string[] = [];
        
        names.forEach(name => {
            // Case insensitive match
            const matchedService = services.find(s => s.name.toLowerCase() === name.toLowerCase());
            if (matchedService) {
                ids.push(matchedService.id);
            } else {
                unmatchedNames.push(name);
            }
        });
        
        return {
            initialServiceIds: ids,
            initialCustomPart: unmatchedNames.join(', ')
        };
    }, [appointment.service, services]);

    // Calculate initial base price from current service prices
    const calculatedBasePrice = services
        .filter(s => initialServiceIds.includes(s.id))
        .reduce((sum, s) => sum + s.price, 0);

    const initialBasePrice = calculatedBasePrice || appointment.price;

    // Calculate initial discount percentage based on stored price vs base price
    const initialDiscountRate = initialBasePrice > 0 ? ((initialBasePrice - appointment.price) / initialBasePrice) * 100 : 0;
    const initialDiscountPercentage = Math.max(0, Math.round(initialDiscountRate)).toString();

    const initialPriceBeforeDiscount = appointment.price > initialBasePrice ? appointment.price : initialBasePrice;

    // State for form fields
    const [selectedClient, setSelectedClient] = useState(appointment.client_id || '');
    const [dependentId, setDependentId] = useState(appointment.dependent_id || '');
    const [attendeeName, setAttendeeName] = useState(appointment.attendee_name || '');
    const [attendeeChanged, setAttendeeChanged] = useState(false);
    const [selectedServices, setSelectedServices] = useState<string[]>(initialServiceIds);
    const [notes, setNotes] = useState(appointment.notes || '');

    // Custom Service State
    const [isCustomService, setIsCustomService] = useState(appointment.price > initialBasePrice || initialCustomPart.length > 0 || (appointment.service && initialServiceIds.length === 0));
    const [customServiceName, setCustomServiceName] = useState(initialCustomPart);

    // Price states
    const [basePrice, setBasePrice] = useState(initialBasePrice);
    const [priceBeforeDiscount, setPriceBeforeDiscount] = useState(initialPriceBeforeDiscount);
    const [finalPriceInput, setFinalPriceInput] = useState(appointment.price.toFixed(2));
    const [discountPercentage, setDiscountPercentage] = useState(initialDiscountPercentage);

    const onClose = () => { formDraft.clear(); closeForm(); };
    const formDraft = useDraftFields(`appointment:edit:${appointment.id}`, {
        selectedClient: [selectedClient, setSelectedClient],
        selectedServices: [selectedServices, setSelectedServices],
        dependentId: [dependentId, setDependentId],
        attendeeName: [attendeeName, setAttendeeName],
        attendeeChanged: [attendeeChanged, setAttendeeChanged],
        notes: [notes, setNotes],
        isCustomService: [isCustomService, setIsCustomService],
        customServiceName: [customServiceName, setCustomServiceName],
        priceBeforeDiscount: [priceBeforeDiscount, setPriceBeforeDiscount],
        finalPriceInput: [finalPriceInput, setFinalPriceInput],
        discountPercentage: [discountPercentage, setDiscountPercentage],
        productLines: [productLines, setProductLines]
    }, { onDiscard: onClose, ready: !productsLoading, restore: data => ({ ...data,
        selectedClient: clients.some(c => c.id === data.selectedClient) ? data.selectedClient : '',
        selectedServices: data.selectedServices?.filter(id => services.some(s => s.id === id)) ?? [],
        productLines: data.productLines?.filter(line => line && catalogProducts.some(p => p.id === line.productId)) ?? [],
    }) });

    const pricingInitialized = useRef(false);

    // 1. Update Base Price and Reference Price when services change
    useEffect(() => {
        if (!formDraft.hydrated) return;
        if (!pricingInitialized.current) {
            pricingInitialized.current = true;
            if (formDraft.restored) return;
        }
        const currentServices = services.filter(s => selectedServices.includes(s.id));
        const currentBasePrice = currentServices.reduce((sum, s) => sum + s.price, 0);

        setBasePrice(currentBasePrice);
        setPriceBeforeDiscount(currentBasePrice);

        if (!isCustomService) {
            const discountRate = parseFloat(discountPercentage) / 100;
            const calculatedFinalPrice = currentBasePrice * (1 - (isNaN(discountRate) ? 0 : discountRate));
            setFinalPriceInput(calculatedFinalPrice.toFixed(2));
        }

    }, [formDraft.hydrated, selectedServices, services, isCustomService]);

    // 2. Recalculate Price when Discount changes
    const handleDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newDiscount = e.target.value;
        setDiscountPercentage(newDiscount);

        const discountRate = parseFloat(newDiscount) / 100;
        const calculatedFinalPrice = priceBeforeDiscount * (1 - (isNaN(discountRate) ? 0 : discountRate));
        setFinalPriceInput(calculatedFinalPrice.toFixed(2));
    };

    // 3. Recalculate Discount and update Reference Price when Final Price changes
    const handleFinalPriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newPriceStr = e.target.value;
        setFinalPriceInput(newPriceStr);
        const newPrice = parseFloat(newPriceStr) || 0;

        if (newPrice > basePrice) {
            setPriceBeforeDiscount(newPrice);
            setDiscountPercentage('0');
        } else {
            setPriceBeforeDiscount(basePrice);

            if (basePrice > 0) {
                const discountAmount = basePrice - newPrice;
                const calculatedDiscount = (discountAmount / basePrice) * 100;
                setDiscountPercentage(Math.max(0, Math.round(calculatedDiscount)).toString());
            } else {
                setDiscountPercentage('0');
            }
        }
    };

    const handleSave = async () => {
        const finalPriceValue = parseFloat(finalPriceInput);

        if (!user || !selectedClient || selectedServices.length === 0 || isNaN(finalPriceValue)) {
            showToast('Por favor, preencha todos os campos obrigatórios e verifique o preço final.', 'warning');
            return;
        }

        setLoading(true);

        try {
            const selectedServicesDetails = services.filter(s => selectedServices.includes(s.id));
            const serviceNames = selectedServicesDetails.map(s => s.name).join(', ');
            const customNameTrimmed = customServiceName.trim();
            const finalServiceString = isCustomService && customNameTrimmed
                ? (serviceNames ? serviceNames + ', ' + customNameTrimmed : customNameTrimmed)
                : serviceNames;

            const { data: updated, error } = await supabase
                .from('appointments')
                .update({
                    client_id: selectedClient,
                    ...(attendeeChanged ? { dependent_id: dependentId || null, attendee_name: null } : {}),
                    service: finalServiceString,
                    price: finalPriceValue,
                    notes: notes,
                    edited_at: new Date().toISOString()
                })
                .eq('id', appointment.id)
                // Tenant da empresa (para colaborador, user.id é o próprio login e
                // não o dono: o filtro antigo não casava nenhuma linha em silêncio).
                .eq('user_id', tenantId)
                .select('id');

            if (error) throw error;
            if (!updated || updated.length === 0) {
                throw new Error('appointment_update_no_rows');
            }

            if (tenantId) {
                await setAppointmentProductLines({
                    companyId: tenantId,
                    appointmentId: appointment.id,
                    lines: productLines,
                });
            }

            showToast('Agendamento atualizado com sucesso!', 'success');
            onSave();
            onClose();
        } catch (error: any) {
            console.error('Error updating appointment:', error);
            showToast(
                isStaffEditForbiddenError(error)
                    ? STAFF_EDIT_FORBIDDEN_MESSAGE
                    : isAgendaBlockedError(error)
                        ? agendaBlockedMessage(teamMembers.find(m => m.id === appointment.professional_id)?.name || 'profissional')
                        : 'Não foi possível salvar as alterações. Tente novamente.',
                'error',
            );
        } finally {
            setLoading(false);
        }
    };

    const currentDiscount = parseFloat(discountPercentage) || 0;
    const discountAmount = priceBeforeDiscount - (parseFloat(finalPriceInput) || 0);

    return createPortal(
        <div className={`fixed inset-0 ${colors.overlay} flex items-center justify-center md:left-64 p-4`} style={{ zIndex: 'var(--z-modal)' }}>
            <FocusTrap active focusTrapOptions={{ escapeDeactivates: false, fallbackFocus: '[aria-labelledby="appointment-modal-title"]' }}>
                <div
                    className={`${modalStyles} w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain`}
                    role="dialog"
                    tabIndex={-1}
                    onKeyDown={event => {
                        if (event.key === 'Escape' && !event.defaultPrevented && !loading) onClose();
                    }}
                    aria-modal="true"
                    aria-labelledby="appointment-modal-title"
                >
                <div className={`flex items-center justify-between p-6 ${headerStyles}`}>
                    <h3 id="appointment-modal-title" className={`font-heading text-xl uppercase ${colors.text}`}>Editar Agendamento</h3>
                    <button
                        onClick={onClose}
                        className={`${closeButtonStyles} min-h-11 min-w-11 shrink-0`}
                        aria-label="Fechar janela de edição"
                        title="Fechar"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    <AttendeePicker companyId={tenantId} clientId={selectedClient} clientName={clients.find(client => client.id === selectedClient)?.name || appointment.clientName} value={dependentId} snapshot={attendeeName} onChange={(id, name) => { setDependentId(id); setAttendeeName(name); setAttendeeChanged(true); }} />
                    <div>
                        <label className={labelStyles} htmlFor="appt-client">Cliente</label>
                        <select
                            id="appt-client"
                            value={selectedClient}
                            onChange={(e) => { setSelectedClient(e.target.value); setDependentId(''); setAttendeeName(''); setAttendeeChanged(true); }}
                            className={inputStyles}
                            disabled={loading}
                        >
                            <option value="">Selecione um cliente</option>
                            {clients.map(client => (
                                <option key={client.id} value={client.id}>{client.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* Profissional · Data · Horário — só leitura no fuso da loja */}
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs font-medium ${colors.textMuted} mb-0 inline-flex items-center gap-1.5 whitespace-nowrap min-w-0`} id="appt-schedule-label">
                                Profissional · Data · Horário
                                <Lock className="h-3.5 w-3.5 text-theme-accent shrink-0" aria-hidden="true" />
                            </p>
                            {onReschedule && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    data-testid="edit-reschedule-link"
                                    onClick={onReschedule}
                                    className="min-h-[44px] shrink-0 px-3"
                                >
                                    Remarcar
                                </Button>
                            )}
                        </div>
                        <p
                            id="appt-schedule-readonly-values"
                            aria-labelledby="appt-schedule-label"
                            className={`text-sm ${colors.text} mt-1.5`}
                        >
                            <span data-testid="edit-readonly-professional">{displayPro}</span>
                            {' · '}
                            <span data-testid="edit-readonly-date">{displayDate}</span>
                            {' · '}
                            <span data-testid="edit-readonly-time">{displayTime}</span>
                        </p>
                        <p id="appt-schedule-readonly" className={`text-xs ${colors.textMuted} mt-2`}>
                            Para mudar data, horário ou profissional, use Remarcar.
                            {lockProfessional ? ' Você pode remarcar os seus agendamentos, mas não passá-los para outro profissional.' : ''}
                        </p>
                    </div>

                    {/* Seção: Serviços */}
                    <div className={`pt-4 border-t ${colors.divider}`}>
                        <p className={`text-xs font-mono uppercase tracking-widest ${colors.textMuted} mb-3`}>Serviços</p>
                    </div>
                    {/* Service */}
                    <SearchableSelect
                        label="Serviços"
                        placeholder="Selecione um ou mais serviços"
                        options={services.map(s => ({
                            id: s.id,
                            name: s.name,
                            subtext: `${currencySymbol} ${s.price.toFixed(2)}`
                        }))}
                        value={selectedServices}
                        onChange={setSelectedServices}
                        accentColor={accentColor}
                        multiple={true}
                        disabled={loading}
                    />

                    <ProductLinesPicker
                        products={catalogProducts}
                        value={productLines}
                        onChange={setProductLines}
                        currencyRegion={currencyRegion}
                        compact
                    />

                    {/* Custom Service Edit */}
                    <div className={`p-4 rounded-xl border transition-all ${isCustomService ? `border-[var(--color-accent-border)] bg-[var(--color-surface)]` : `${colors.border} bg-transparent`}`}>
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 mb-2">
                            <input
                                type="checkbox"
                                checked={isCustomService}
                                onChange={e => setIsCustomService(e.target.checked)}
                                className={`w-4 h-4 rounded ${colors.inputBorder} ${accent.text} focus:ring-theme-accent`}
                            />
                            <span className={`text-xs uppercase font-bold ${accent.text}`}>Serviço personalizado</span>
                        </label>
                        {isCustomService && (
                            <input
                                value={customServiceName}
                                onChange={e => setCustomServiceName(e.target.value)}
                                className={inputStyles}
                                aria-label="Nome do serviço extra"
                                placeholder="Nome do serviço extra..."
                                disabled={loading}
                            />
                        )}
                    </div>

                    {/* Notes / Observation */}
                    <div>
                        <label className={labelStyles} htmlFor="appt-notes">Observação</label>
                        <textarea
                            id="appt-notes"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className={`${inputStyles} min-h-[80px] resize-y`}
                            placeholder="Adicione observações sobre o agendamento..."
                            disabled={loading}
                        />
                    </div>

                    {/* Seção: Preço */}
                    <div className={`pt-4 border-t ${colors.divider}`}>
                        <p className={`text-xs font-mono uppercase tracking-widest ${colors.textMuted} mb-3`}>Preço</p>
                    </div>
                    {/* Price and Discount */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelStyles} htmlFor="appt-final-price">Preço Final ({currencySymbol})</label>
                            <div className="relative">
                                <input
                                    id="appt-final-price"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={finalPriceInput}
                                    onChange={handleFinalPriceChange}
                                    className={`${inputStyles} pr-8`}
                                    placeholder="0.00"
                                    disabled={loading}
                                />
                                <span className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textMuted}`}>{currencySymbol}</span>
                            </div>
                            <p className={`text-xs ${colors.textMuted} mt-1`}>
                                Preço base: {currencySymbol} {basePrice.toFixed(2)}
                            </p>
                        </div>
                        <div>
                            <label className={labelStyles} htmlFor="appt-discount">Desconto (%)</label>
                            <div className="relative">
                                <input
                                    id="appt-discount"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="1"
                                    value={discountPercentage}
                                    onChange={handleDiscountChange}
                                    className={`${inputStyles} pr-8`}
                                    placeholder="0"
                                    disabled={loading}
                                />
                                <span className={`absolute right-3 top-1/2 -translate-y-1/2 ${colors.textMuted}`}>%</span>
                            </div>
                            {discountAmount > 0 && (
                                <p className={`text-xs ${status.success} mt-1 font-mono`}>
                                    -{currencySymbol} {discountAmount.toFixed(2)} · Final: {currencySymbol} {(parseFloat(finalPriceInput) || 0).toFixed(2)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4">
                        <Button
                            variant="secondary"
                            className="flex-1"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancelar
                        </Button>
                        <Button
                            variant="primary"
                            className="flex-1"
                            onClick={handleSave}
                            disabled={loading}
                            loading={loading}
                        >
                            Salvar
                        </Button>
                    </div>
                </div>
                </div>
            </FocusTrap>
        </div>,
        document.body
    );
};