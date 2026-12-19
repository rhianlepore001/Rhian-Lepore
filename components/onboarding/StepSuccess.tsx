import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, Calendar, Zap, Link, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../ui';

interface StepSuccessProps {
    accentColor: string;
    onComplete?: () => Promise<void> | void;
}

export const StepSuccess: React.FC<StepSuccessProps> = ({ onComplete }) => {
    const navigate = useNavigate();
    const { markTutorialCompleted } = useAuth();
    const { showToast } = useToast();
    const [finishing, setFinishing] = useState(false);

    const handleFinish = async (path: string) => {
        if (finishing) return;
        setFinishing(true);
        try {
            const { error } = await markTutorialCompleted();
            if (error) {
                showToast('Não foi possível concluir a configuração. Tente novamente.', 'error');
                return;
            }
            await onComplete?.();
            navigate(path);
        } finally {
            setFinishing(false);
        }
    };

    const nextSteps = [
        {
            icon: <Calendar className="w-5 h-5" />,
            label: 'Agendar Cliente',
            description: 'Crie seu primeiro agendamento',
            path: '/agenda',
        },
        {
            icon: <Zap className="w-5 h-5" />,
            label: 'Ver Insights',
            description: 'Clientes e horários em risco',
            path: '/insights',
        },
        {
            icon: <Link className="w-5 h-5" />,
            label: 'Link Público',
            description: 'Compartilhe seu link de agendamento',
            path: '/configuracoes/agendamento',
        },
        {
            icon: <LayoutDashboard className="w-5 h-5" />,
            label: 'Dashboard',
            description: 'Ver painel principal',
            path: '/',
        },
    ];

    const [primary, ...secondary] = nextSteps;

    return (
        <div className="py-6 space-y-6">
            <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-[var(--color-accent-dim)] flex items-center justify-center mx-auto mb-5 animate-bounce-slow">
                    <CheckCircle className="w-8 h-8 text-theme-accent" />
                </div>
                <h2 className="text-2xl md:text-3xl font-heading text-[var(--color-text)] uppercase mb-2">
                    Tudo Pronto
                </h2>
                <p className="text-[var(--color-text-muted)] text-sm max-w-xs mx-auto">
                    Por onde quer começar?
                </p>
            </div>

            <button
                type="button"
                disabled={finishing}
                onClick={() => void handleFinish(primary.path)}
                className="w-full flex items-center gap-4 p-4 rounded-lg border-2 transition-all text-left group border-[var(--color-accent-border)] bg-[var(--color-accent-dim)] hover:brightness-105 disabled:opacity-60 disabled:cursor-not-allowed"
            >
                <div className="w-10 h-10 rounded-lg bg-[var(--color-accent-dim)] flex items-center justify-center flex-shrink-0 text-theme-accent">
                    {primary.icon}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="font-heading font-bold text-sm text-[var(--color-text)]">{primary.label}</p>
                    <p className="text-[var(--color-text)] text-xs mt-0.5">{primary.description}</p>
                </div>
                <div className="text-theme-accent opacity-60 group-hover:opacity-100 transition-opacity">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
            </button>

            <div className="grid grid-cols-3 gap-2">
                {secondary.map((step) => (
                    <button
                        type="button"
                        key={step.path}
                        disabled={finishing}
                        onClick={() => void handleFinish(step.path)}
                        className="flex flex-col items-center gap-2 p-3 bg-[var(--color-card-hover)] border border-[var(--color-border)] rounded-lg hover:border-[var(--color-border-strong)] hover:bg-[var(--color-divider)] transition-all text-center group disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        <div className="text-theme-accent opacity-70 group-hover:opacity-100 transition-opacity">
                            {step.icon}
                        </div>
                        <p className="text-[var(--color-text-muted)] text-xs font-bold leading-tight group-hover:text-[var(--color-text)] transition-colors">{step.label}</p>
                    </button>
                ))}
            </div>
        </div>
    );
};
