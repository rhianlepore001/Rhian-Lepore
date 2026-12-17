import { discardFormDraft } from '../../hooks/useFormDraft';
import { useDraftFields } from '../../hooks/useDraftFields';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, ConfirmModal, useToast } from '../../components/ui';
import { ErrorState } from '../../components/ui/ErrorState';
import { SettingsLayout } from '../../components/SettingsLayout';
import { SettingsSwitch } from '../../components/SettingsSwitch';
import {
    Plus, Users, ShieldCheck, UserCheck, Calendar, CreditCard, Check, Loader2, AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useBrutalTheme } from '../../hooks/useBrutalTheme';
import { useBusinessCopy } from '../../hooks/useBusinessCopy';
import { useTeamMembers, useDeleteTeamMember } from '../../hooks/useTeam';
import { useBusinessSettings } from '../../hooks/useSettings';
import { useQueryClient } from '@tanstack/react-query';
import { TeamMemberCard } from '../../components/TeamMemberCard';
import { SettingsSectionHeader } from '../../components/settings/SettingsSectionHeader';
import { TeamMemberForm } from '../../components/TeamMemberForm';
import { StaffClientPermissionSection } from '../../components/settings/StaffClientPermissionSection';
import { StaffAppointmentPermissionSection } from '../../components/settings/StaffAppointmentPermissionSection';
import { TeamMemberBlocksSection } from '../../components/agenda/TeamMemberBlocksSection';
import { AgendaBlockForm } from '../../components/agenda/AgendaBlockForm';
import { CommissionScheduleEditor } from '../../components/settings/CommissionScheduleEditor';
import { StaffOpenAppointmentsModal } from '../../components/settings/StaffOpenAppointmentsModal';
import { fetchOpenAppointmentsForMember } from '../../services/team';
import {
    STAFF_LEGACY_LINKED_MESSAGE,
    StaffHasOpenAppointmentsError,
    StaffLegacyLinkedRecordsError,
    agendaAppointmentLink,
    type OpenAppointment,
} from '../../utils/staffDelete';
import {
    useUpcomingAgendaBlocks,
    useCreateAgendaBlock,
    useDeleteAgendaBlock,
} from '../../hooks/useAgendaBlocks';
import { supabase } from '../../lib/supabase';
import { mapError, formatUserFacingError } from '../../utils/mapError';
import { resolveBusinessTimezone, getTodayInTimeZone } from '../../utils/businessTimezone';
import { isAgendaBlockConflictResult, type AgendaBlock, type AgendaBlockConflict } from '../../types/agendaBlocks';
import { messageForAgendaBlockResultCode } from '../../utils/agendaBlockPermission';
import {
    defaultScheduleDraft,
    formatLegacyFrequencyResetNotice,
    scheduleDraftSummary,
    scheduleRowToDraft,
    type CommissionScheduleDraft,
    validateScheduleDraft,
} from '../../utils/commissionSchedule';
import {
    dismissCommissionScheduleNotice,
    fetchCommissionSchedules,
    saveCommissionSchedule,
    type CommissionSchedulesPayload,
} from '../../services/commissionSchedule';

export const TeamSettings: React.FC = () => {
    const { companyId, region, user } = useAuth();
    const { remainder } = useBusinessCopy();
    const { accent, colors, classes } = useBrutalTheme();
    const queryClient = useQueryClient();
    const { data: members = [], isLoading: loading, isError: teamError, refetch: retryTeam } = useTeamMembers();
    const { data: settingsData } = useBusinessSettings();
    const deleteMemberMutation = useDeleteTeamMember();
    const { data: upcomingBlocks = [] } = useUpcomingAgendaBlocks();
    const createBlock = useCreateAgendaBlock();
    const deleteBlock = useDeleteAgendaBlock();
    const shopTimeZone = resolveBusinessTimezone({ timezone: settingsData?.timezone, region });
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMember, setEditingMember] = useState<any>(null);
    const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
    const [blockFormMemberId, setBlockFormMemberId] = useState<string | null>(null);
    const [blockConflicts, setBlockConflicts] = useState<AgendaBlockConflict[] | undefined>();
    const [unlockTarget, setUnlockTarget] = useState<AgendaBlock | null>(null);
    const { showToast } = useToast();
    const navigate = useNavigate();
    const [openAppointments, setOpenAppointments] = useState<{
        memberName: string;
        total: number;
        items: OpenAppointment[];
        status: 'loading' | 'ready' | 'error';
    } | null>(null);

    const [scheduleDraft, setScheduleDraft] = useState<CommissionScheduleDraft>(defaultScheduleDraft);
    const [schedulePayload, setSchedulePayload] = useState<CommissionSchedulesPayload | null>(null);
    const [savingSchedule, setSavingSchedule] = useState(false);
    const [scheduleNotice, setScheduleNotice] = useState(false);
    const [machineFeeEnabled, setMachineFeeEnabled] = useState(false);
    const [debitFeePercent, setDebitFeePercent] = useState('0');
    const [creditFeePercent, setCreditFeePercent] = useState('0');
    const [savingMachineFee, setSavingMachineFee] = useState(false);

    useEffect(() => {
        if (!settingsData) return;
        setMachineFeeEnabled(settingsData.machine_fee_enabled ?? false);
        setDebitFeePercent(String(settingsData.debit_fee_percent ?? 0));
        setCreditFeePercent(String(settingsData.credit_fee_percent ?? 0));
    }, [settingsData]);

    useEffect(() => {
        if (!companyId) return;
        void fetchCommissionSchedules()
            .then((payload) => {
                setSchedulePayload(payload);
                setScheduleDraft(scheduleRowToDraft(payload.business));
                setScheduleNotice(payload.notice);
            })
            .catch(() => {
                setScheduleDraft(defaultScheduleDraft());
            });
    }, [companyId]);

    const cardMembers = members.map(m => ({
        ...m,
        photo_url: m.photo_url ?? null,
        commission_rate: m.commission_rate ?? m.commission_percent ?? 0,
    }));

    const openFormDraft = useDraftFields('team:open', {
        isModalOpen: [isModalOpen, setIsModalOpen],
        blockFormMemberId: [blockFormMemberId ?? '', id => setBlockFormMemberId(members.some(m => m.id === id) ? id : null)],
        editingId: [editingMember?.id ?? '', id => setEditingMember(members.find(item => item.id === id) ?? null)],
    }, { enabled: isModalOpen || !!blockFormMemberId, ready: !loading, notify: false,
        restore: data => ({ ...data, isModalOpen: data.isModalOpen && (!data.editingId || members.some(item => item.id === data.editingId)) }),
    });

    const handleDelete = (id: string) => {
        const member = cardMembers.find((item) => item.id === id);
        if (member?.is_owner) {
            showToast('O perfil do dono não pode ser excluído.', 'warning');
            return;
        }
        setPendingDeleteId(id);
    };

    const showOpenAppointments = (memberId: string, serverCount: number | null) => {
        const memberName = cardMembers.find((item) => item.id === memberId)?.name ?? '';
        const fallbackTotal = serverCount ?? 1;
        setOpenAppointments({ memberName, total: fallbackTotal, items: [], status: 'loading' });
        if (!companyId) {
            setOpenAppointments({ memberName, total: fallbackTotal, items: [], status: 'error' });
            return;
        }
        void fetchOpenAppointmentsForMember(companyId, memberId)
            .then(({ items, total }) => {
                setOpenAppointments((prev) => prev && {
                    ...prev,
                    items,
                    total: items.length > 0 ? total : fallbackTotal,
                    status: items.length > 0 ? 'ready' : 'error',
                });
            })
            .catch(() => {
                setOpenAppointments((prev) => prev && { ...prev, status: 'error' });
            });
    };

    const goToAgenda = (path: string) => {
        setOpenAppointments(null);
        openFormDraft.clear();
        setIsModalOpen(false);
        setEditingMember(null);
        navigate(path);
    };

    const confirmDelete = async () => {
        if (!pendingDeleteId) return;
        const memberId = pendingDeleteId;
        try {
            await deleteMemberMutation.mutateAsync(memberId);
            showToast('Profissional excluído.', 'success');
            openFormDraft.clear();
            setIsModalOpen(false);
            setEditingMember(null);
        } catch (error) {
            if (error instanceof StaffHasOpenAppointmentsError) {
                showOpenAppointments(memberId, error.openCount);
                return;
            }
            if (error instanceof StaffLegacyLinkedRecordsError) {
                showToast(STAFF_LEGACY_LINKED_MESSAGE, 'error');
                return;
            }
            const message = error instanceof Error && error.message === 'OWNER_OR_MISSING_TEAM_MEMBER'
                ? 'Não foi possível excluir este profissional. O dono não pode ser removido.'
                : formatUserFacingError(mapError(error, 'Não foi possível excluir o profissional. Tente de novo.'));
            showToast(message, 'error');
        } finally {
            setPendingDeleteId(null);
        }
    };

    const blocksForMember = (memberId: string) =>
        upcomingBlocks.filter((b) => b.professional_id === memberId);

    const todayStr = () => {
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };

    const handleCreateBlock = async (input: {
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
                showToast(result.message ?? messageForAgendaBlockResultCode(result.code), 'error');
                return;
            }
            openFormDraft.clear();
            discardFormDraft(companyId, user?.id, 'agenda:block');
            setBlockFormMemberId(null);
            setBlockConflicts(undefined);
            showToast('Agenda bloqueada.', 'success');
        } catch (error) {
            showToast(formatUserFacingError(mapError(error, 'Não foi possível bloquear a agenda.')), 'error');
        }
    };

    const confirmUnlock = async () => {
        if (!unlockTarget) return;
        try {
            await deleteBlock.mutateAsync(unlockTarget.id);
            showToast('Agenda desbloqueada.', 'success');
        } catch (error) {
            showToast(formatUserFacingError(mapError(error, 'Não foi possível desbloquear.')), 'error');
        } finally {
            setUnlockTarget(null);
        }
    };

    const handleSaveSchedule = async () => {
        const invalid = validateScheduleDraft(scheduleDraft);
        if (invalid) {
            showToast(invalid, 'warning');
            return;
        }
        setSavingSchedule(true);
        try {
            await saveCommissionSchedule({
                frequency: scheduleDraft.frequency,
                closeDays: scheduleDraft.closeDays,
                payOffsetDays: scheduleDraft.payOffsetDays,
                reminderOffsets: scheduleDraft.reminderOffsets,
            });
            const payload = await fetchCommissionSchedules();
            setSchedulePayload(payload);
            setScheduleDraft(scheduleRowToDraft(payload.business));
            showToast('Pagamento da comissão salvo.', 'success');
            queryClient.invalidateQueries({ queryKey: ['settings', companyId, 'business'] });
        } catch (error) {
            showToast(formatUserFacingError(mapError(error, 'Não foi possível salvar o pagamento da comissão.')), 'error');
        } finally {
            setSavingSchedule(false);
        }
    };

    const handleDismissScheduleNotice = async () => {
        try {
            await dismissCommissionScheduleNotice();
            setScheduleNotice(false);
        } catch {
            setScheduleNotice(false);
        }
    };

    const handleSaveMachineFee = async () => {
        if (!companyId) return;
        const debit = parseFloat(debitFeePercent);
        const credit = parseFloat(creditFeePercent);
        if (Number.isNaN(debit) || debit < 0 || debit > 100) {
            showToast('A taxa de débito deve ser entre 0% e 100%.', 'warning');
            return;
        }
        if (Number.isNaN(credit) || credit < 0 || credit > 100) {
            showToast('A taxa de crédito deve ser entre 0% e 100%.', 'warning');
            return;
        }
        setSavingMachineFee(true);
        try {
            const { error } = await supabase
                .from('business_settings')
                .upsert({
                    user_id: companyId,
                    machine_fee_enabled: machineFeeEnabled,
                    debit_fee_percent: debit,
                    credit_fee_percent: credit,
                    updated_at: new Date().toISOString(),
                }, { onConflict: 'user_id' });
            if (error) throw error;
            showToast('Taxas da maquininha salvas!', 'success');
            queryClient.invalidateQueries({ queryKey: ['settings', companyId, 'business'] });
        } catch (error) {
            console.error('Erro ao salvar taxa maquininha:', error);
            showToast('Não foi possível salvar as taxas da maquininha. Tente de novo.', 'error');
        } finally {
            setSavingMachineFee(false);
        }
    };

    const owners = cardMembers.filter(m => m.is_owner);
    const staff = cardMembers.filter(m => !m.is_owner);
    const exceptionByPro = new Map(
        (schedulePayload?.exceptions ?? []).map((row) => [row.professional_id, row.schedule]),
    );
    const ruleOfBusiness = remainder.article === 'a' ? `da ${remainder.noun}` : `do ${remainder.noun}`;
    const scheduleFromIso = schedulePayload?.today ?? getTodayInTimeZone(shopTimeZone);

    const hasOwnCycle = (memberId: string) => {
        const exception = exceptionByPro.get(memberId);
        return Boolean(exception && (exception.close_days?.length ?? 0) > 0);
    };

    return (
        <SettingsLayout>
            <div className="w-full space-y-8 pb-20">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div className="min-w-0">
                        {/* No celular o título já está no topo de Ajustes (SettingsLayout); aqui só no computador. */}
                        <h2 className={`hidden md:block text-xl md:text-2xl font-heading font-bold ${colors.text} tracking-tight`}>
                            Equipe e comissões
                        </h2>
                        <p className={`text-sm md:mt-1 ${colors.textSecondary} max-w-lg`}>
                            Defina quem atende e configure as comissões da equipe.
                        </p>
                    </div>
                    <Button
                        id="btn-add-team-member"
                        className="shrink-0 self-start sm:self-auto min-h-[44px]"
                        icon={<Plus className="w-5 h-5" />}
                        onClick={() => {
                            setEditingMember(null);
                            setIsModalOpen(true);
                        }}
                    >
                        Adicionar profissional
                    </Button>
                </div>

                <section className="space-y-4" data-testid="team-section-members" aria-labelledby="team-members-title">
                    <SettingsSectionHeader
                        id="team-members-title"
                        title="Equipe"
                        description={staff.length > 0
                            ? `${staff.length} ${staff.length === 1 ? 'colaborador' : 'colaboradores'}. Toque em Editar para mudar dados, comissão e bloqueios.`
                            : 'Toque em Editar para mudar dados, comissão e bloqueios.'}
                    />
                    {teamError ? (
                        <ErrorState title="Não foi possível carregar os profissionais" onRetry={() => void retryTeam()} />
                    ) : loading ? (
                        <div role="status" className="flex items-center justify-center py-16">
                            <span className="sr-only">Carregando profissionais</span>
                            <div className={`animate-spin h-8 w-8 border-4 border-t-transparent ${accent.border} rounded-full`} />
                        </div>
                    ) : cardMembers.length === 0 ? (
                        <Card className="p-10 text-center border-dashed">
                            <div className={`w-14 h-14 ${colors.inputBg} rounded-2xl flex items-center justify-center mx-auto mb-4 border ${colors.border}`}>
                                <UserCheck className="w-7 h-7 text-[var(--color-text-muted)]" />
                            </div>
                            <h3 className={`text-lg font-semibold ${colors.text} mb-1`}>
                                Quem atende seus clientes?
                            </h3>
                            <p className={`${colors.textSecondary} text-sm mb-6 max-w-sm mx-auto`}>
                                Se só você atende, cadastre seu perfil com a opção “Sou eu quem atende”. Não é preciso convidar outra pessoa.
                            </p>
                            <Button variant="secondary" onClick={() => { setEditingMember(null); setIsModalOpen(true); }}>
                                Cadastrar primeiro perfil
                            </Button>
                        </Card>
                    ) : (
                        <ul className="space-y-2" aria-label="Equipe">
                            {[...owners, ...staff].map(member => (
                                <TeamMemberCard
                                    key={member.id}
                                    member={member}
                                    hasOwnCycle={!member.is_owner && hasOwnCycle(member.id)}
                                    onEdit={(m) => {
                                        setEditingMember(m);
                                        setIsModalOpen(true);
                                    }}
                                    onResendInvite={(m) => {
                                        setEditingMember(m);
                                        setIsModalOpen(true);
                                    }}
                                />
                            ))}
                        </ul>
                    )}
                </section>

                <section className="space-y-4 border-t border-[var(--color-divider)] pt-8" data-testid="team-section-schedule">
                    <SettingsSectionHeader
                        title="Pagamento da comissão"
                        description="Quando o ciclo fecha e quando você paga. Vale para toda a equipe."
                    />

                    {scheduleNotice && (
                        <div
                            data-testid="commission-schedule-notice"
                            role="status"
                            className={`p-4 rounded-xl border ${accent.borderDim} ${accent.bgDim}`}
                        >
                            <div className="flex items-start gap-3">
                                <AlertCircle className={`w-5 h-5 ${accent.text} flex-shrink-0 mt-0.5`} aria-hidden="true" />
                                <p className={`text-sm leading-relaxed ${colors.text} flex-1 min-w-0`}>
                                    {formatLegacyFrequencyResetNotice(ruleOfBusiness)}
                                </p>
                            </div>
                            <div className="mt-3 sm:pl-8">
                                <Button
                                    variant="secondary"
                                    onClick={() => void handleDismissScheduleNotice()}
                                    className="w-full sm:w-auto min-h-[44px]"
                                >
                                    Entendi
                                </Button>
                            </div>
                        </div>
                    )}

                    <Card title="Regra do negócio">
                        <div className="space-y-6">
                            <p className={`${colors.textMuted} text-sm leading-relaxed`}>
                                Uma regra para {remainder.withArticle}. Se alguém precisar de outra, crie uma exceção em Editar › Comissão.
                            </p>
                            <CommissionScheduleEditor
                                draft={scheduleDraft}
                                onChange={setScheduleDraft}
                                fromIso={scheduleFromIso}
                                currentEnd={schedulePayload?.current_end}
                                saved={schedulePayload ? scheduleRowToDraft(schedulePayload.business) : undefined}
                            />
                            <Button
                                variant="primary"
                                data-testid="commission-schedule-save"
                                onClick={() => void handleSaveSchedule()}
                                disabled={savingSchedule}
                                className="w-full sm:w-auto min-h-[44px]"
                                icon={savingSchedule ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            >
                                {savingSchedule ? 'Salvando...' : 'Salvar pagamento'}
                            </Button>
                        </div>
                    </Card>
                </section>

                <section className="space-y-4 border-t border-[var(--color-divider)] pt-8" data-testid="team-section-machine-fee">
                    <SettingsSectionHeader
                        title="Taxa da maquininha"
                        description="Se ligada, a comissão é calculada sobre o valor líquido, depois da taxa."
                    />

                    <Card>
                        <div className="space-y-4">
                            <div className={`
                                flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all border
                                ${machineFeeEnabled
                                    ? `${accent.bgDim} ${accent.borderDim}`
                                    : `${colors.inputBg} ${colors.border}`
                                }
                            `}>
                                <SettingsSwitch
                                    checked={machineFeeEnabled}
                                    onChange={setMachineFeeEnabled}
                                    ariaLabel="Repassar taxa ao colaborador?"
                                />
                                <div>
                                    <span className={`${colors.text} font-bold block`}>Repassar taxa ao colaborador?</span>
                                    <span className={`${colors.textMuted} text-xs`}>
                                        {machineFeeEnabled
                                            ? 'Ativado — comissão sobre valor líquido'
                                            : 'Desativado — comissão sobre valor bruto'}
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="machine-debit-fee" className={classes.label}>Taxa débito (%)</label>
                                    <div className="relative">
                                        <CreditCard className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${colors.textMuted}`} />
                                        <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.01"
                                            id="machine-debit-fee"
                                            value={debitFeePercent}
                                            onChange={e => setDebitFeePercent(e.target.value)}
                                            disabled={!machineFeeEnabled}
                                            className={`${classes.input} pl-10 min-h-[44px]`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="machine-credit-fee" className={classes.label}>Taxa crédito (%)</label>
                                    <div className="relative">
                                        <CreditCard className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${colors.textMuted}`} />
                                        <input
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.01"
                                            id="machine-credit-fee"
                                            value={creditFeePercent}
                                            onChange={e => setCreditFeePercent(e.target.value)}
                                            disabled={!machineFeeEnabled}
                                            className={`${classes.input} pl-10 min-h-[44px]`}
                                        />
                                    </div>
                                </div>
                            </div>
                            <Button
                                variant="primary"
                                onClick={() => void handleSaveMachineFee()}
                                disabled={savingMachineFee}
                                className="min-h-[44px]"
                                icon={savingMachineFee ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            >
                                {savingMachineFee ? 'Salvando...' : 'Salvar taxas'}
                            </Button>
                        </div>
                    </Card>

                </section>

                <StaffAppointmentPermissionSection />
                <StaffClientPermissionSection />

                <ConfirmModal
                    open={!!pendingDeleteId}
                    title="Excluir profissional"
                    message="Excluir este profissional também remove o acesso dele ao sistema. O e-mail fica livre para um novo convite."
                    confirmLabel="Excluir"
                    variant="danger"
                    loading={deleteMemberMutation.isPending}
                    onCancel={() => setPendingDeleteId(null)}
                    onConfirm={() => void confirmDelete()}
                />

                <StaffOpenAppointmentsModal
                    open={!!openAppointments}
                    memberName={openAppointments?.memberName ?? ''}
                    total={openAppointments?.total ?? 1}
                    items={openAppointments?.items ?? []}
                    status={openAppointments?.status ?? 'loading'}
                    timeZone={shopTimeZone}
                    remainder={remainder}
                    onClose={() => setOpenAppointments(null)}
                    onOpenAppointment={(apt) => goToAgenda(agendaAppointmentLink(apt, shopTimeZone))}
                    onOpenAgenda={() => goToAgenda('/agenda')}
                />

                <ConfirmModal
                    open={!!unlockTarget}
                    title="Desbloquear agenda"
                    message="Quem tiver permissão volta a poder marcar neste período."
                    confirmLabel="Desbloquear"
                    variant="danger"
                    loading={deleteBlock.isPending}
                    onCancel={() => setUnlockTarget(null)}
                    onConfirm={() => void confirmUnlock()}
                />

                <AgendaBlockForm
                    open={!!blockFormMemberId}
                    onClose={() => {
                        openFormDraft.clear();
                        setBlockFormMemberId(null);
                        setBlockConflicts(undefined);
                    }}
                    members={cardMembers.map((m) => ({ id: m.id, name: m.name }))}
                    showProfessionalSelect={false}
                    professionalId={blockFormMemberId ?? ''}
                    initialDate={todayStr()}
                    timeZone={shopTimeZone}
                    submitting={createBlock.isPending}
                    conflicts={blockConflicts}
                    onSubmit={handleCreateBlock}
                />

                {isModalOpen && (
                    <TeamMemberForm
                        initialData={editingMember}
                        onClose={() => { openFormDraft.clear(); setIsModalOpen(false); }}
                        onDelete={handleDelete}
                        blocksSlot={editingMember?.id ? (
                            <TeamMemberBlocksSection
                                bare
                                memberName={editingMember.name}
                                blocks={blocksForMember(editingMember.id)}
                                timeZone={shopTimeZone}
                                onCreate={() => {
                                    setBlockConflicts(undefined);
                                    setBlockFormMemberId(editingMember.id);
                                }}
                                onUnlock={setUnlockTarget}
                            />
                        ) : undefined}
                        onSave={() => {
                            openFormDraft.clear();
                            queryClient.invalidateQueries({ queryKey: ['team', companyId, 'members'] });
                            void fetchCommissionSchedules()
                                .then((payload) => {
                                    setSchedulePayload(payload);
                                    setScheduleDraft(scheduleRowToDraft(payload.business));
                                    setScheduleNotice(payload.notice);
                                })
                                .catch(() => undefined);
                        }}
                    />
                )}
            </div>
        </SettingsLayout>
    );
};
