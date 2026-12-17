import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import FocusTrap from 'focus-trap-react';
import { Ban, Calendar, DollarSign, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useUI } from '../contexts/UIContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import { useBusinessSettings } from '../hooks/useSettings';
import { canCreateAgendaBlock, resolveStaffAgendaBlockScope } from '../utils/agendaBlockPermission';

interface QuickActionsModalProps {
    onClose: () => void;
}

export const QuickActionsModal: React.FC<QuickActionsModalProps> = ({ onClose }) => {
    const navigate = useNavigate();
    const { role, teamMemberId } = useAuth();
    const { setModalOpen } = useUI();
    const { colors, accent, status, radius, shadow } = useBrutalTheme();
    const isStaff = role === 'staff';
    const { data: settings, isLoading: settingsLoading } = useBusinessSettings();
    const blockScope = settingsLoading && isStaff
        ? 'none'
        : resolveStaffAgendaBlockScope(settings);
    const showBlock = canCreateAgendaBlock({ role, scope: blockScope, teamMemberId });

    useEffect(() => {
        setModalOpen(true);
        return () => setModalOpen(false);
    }, [setModalOpen]);

    const handleAction = (path: string) => {
        navigate(path);
        onClose();
    };

    const modalContent = (
        <div className="fixed inset-0 flex items-end justify-center sm:items-center bg-[var(--color-overlay)] backdrop-blur-sm animate-in fade-in duration-200" style={{ zIndex: 'var(--z-modal)' }}>
            <div
                className="absolute inset-0"
                onClick={onClose}
            />
            <FocusTrap focusTrapOptions={{
                escapeDeactivates: false,
                allowOutsideClick: true,
                fallbackFocus: '[aria-labelledby="quick-actions-title"]',
            }}>
                <div
                    className={`relative w-full max-w-sm mx-3 mb-[calc(1rem+var(--safe-bottom))] sm:mb-0 max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-2rem)] ${radius.modal} ${shadow.modal} overflow-y-auto overscroll-contain animate-in slide-in-from-bottom-10 duration-300 bg-[var(--color-modal-bg)] border border-[var(--color-modal-border)] backdrop-blur-2xl`}
                    role="dialog"
                    tabIndex={-1}
                    onKeyDown={event => {
                        if (event.key === 'Escape') onClose();
                    }}
                    aria-modal="true"
                    aria-labelledby="quick-actions-title"
                >
                <div className={`p-4 flex justify-between items-center border-b ${colors.divider} bg-[var(--color-card-hover)]`}>
                    <h3 id="quick-actions-title" className={`font-heading font-bold ${colors.text}`}>Ações rápidas</h3>
                    <button
                        onClick={onClose}
                        className={`inline-flex items-center justify-center min-h-11 min-w-11 -mr-2 rounded-full transition-colors ${colors.textMuted} hover:text-theme-text hover:bg-[var(--color-card-hover)]`}
                        aria-label="Fechar ações rápidas"
                        title="Fechar"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-3 grid gap-2">
                    <button
                        type="button"
                        onClick={() => handleAction('/agenda?new=true')}
                        className={`flex min-h-12 items-center gap-3 px-3 ${radius.button} text-sm font-semibold ${colors.text} ${colors.surfaceHover}`}
                    >
                        <Calendar className={`w-5 h-5 ${accent.text}`} aria-hidden="true" />
                        Novo agendamento
                    </button>
                    {showBlock && (
                        <button
                            type="button"
                            data-testid="quick-action-block-agenda"
                            onClick={() => handleAction('/agenda?block=true')}
                            className={`flex min-h-12 items-center gap-3 px-3 ${radius.button} text-sm font-semibold ${colors.text} ${colors.surfaceHover}`}
                        >
                            <Ban className={`w-5 h-5 ${colors.textMuted}`} aria-hidden="true" />
                            Bloquear agenda
                        </button>
                    )}
                    {!isStaff && (
                        <button
                            type="button"
                            onClick={() => handleAction('/financeiro?new=true')}
                            className={`flex min-h-12 items-center gap-3 px-3 ${radius.button} text-sm font-semibold ${colors.text} ${colors.surfaceHover}`}
                        >
                            <DollarSign className={`w-5 h-5 ${status.success}`} aria-hidden="true" />
                            Nova transação
                        </button>
                    )}
                </div>
                </div>
            </FocusTrap>
        </div>
    );

    return createPortal(modalContent, document.body);
};
