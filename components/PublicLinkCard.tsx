import React, { useState, useEffect, useRef } from 'react';
import { isReservedSiteSlug } from '../lib/establishment/model';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { useToast } from './ui/Toast';
import { mapError } from '../utils/mapError';
import { Link as LinkIcon, Copy, Share2, ExternalLink, Check, AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import { useBusinessCopy } from '../hooks/useBusinessCopy';
import { buildPublicBookingLink } from '../utils/publicBookingLink';
import { copyTextToClipboard } from '../utils/clipboard';
import { supabase } from '../lib/supabase';

interface PublicLinkCardProps {
    businessSlug: string | null;
    publicBookingEnabled?: boolean;
    onSlugCreated?: () => void;
}

export const PublicLinkCard: React.FC<PublicLinkCardProps> = ({ businessSlug, publicBookingEnabled = true, onSlugCreated }) => {
    const { user } = useAuth();
    const [copied, setCopied] = useState(false);
    const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => {
        if (resetTimer.current) clearTimeout(resetTimer.current);
    }, []);

    const [slugInput, setSlugInput] = useState('');
    const [slugError, setSlugError] = useState<string | null>(null);
    const [slugAvailable, setSlugAvailable] = useState(false);
    const [checkingAvailability, setCheckingAvailability] = useState(false);
    const [saving, setSaving] = useState(false);

    const { colors, accent, font, status } = useBrutalTheme();
    const copy = useBusinessCopy();
    const { showToast } = useToast();

    useEffect(() => {
        if (!slugInput || slugError) {
            setSlugAvailable(false);
            return;
        }

        const timer = setTimeout(() => {
            checkSlugAvailability(slugInput);
        }, 500);

        return () => clearTimeout(timer);
    }, [slugInput, slugError]);

    const validateSlug = (slug: string): string | null => {
        if (slug.length < 3) return "Mínimo 3 caracteres";
        if (slug.length > 50) return "Máximo 50 caracteres";
        if (!/^[a-z0-9-]+$/.test(slug)) return "Apenas letras minúsculas, números e hífens";
        if (slug.startsWith('-') || slug.endsWith('-')) return "Não pode começar ou terminar com hífen";
        if (slug.includes('--')) return "Não pode ter hífens consecutivos";
        if (isReservedSiteSlug(slug)) return "Este endereço é reservado do sistema";
        return null;
    };

    const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value.toLowerCase();
        value = value.replace(/[^a-z0-9-]/g, '');
        setSlugInput(value);
        setSlugError(validateSlug(value));
    };

    const checkSlugAvailability = async (slug: string) => {
        setCheckingAvailability(true);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id')
                .eq('business_slug', slug)
                .single();

            if (error && error.code === 'PGRST116') {
                setSlugAvailable(true);
            } else if (data) {
                setSlugError('Este link já está em uso');
                setSlugAvailable(false);
            }
        } catch (error) {
            console.error('Error checking slug availability:', error);
            showToast(mapError(error, 'Não foi possível verificar a disponibilidade do link.').message, 'error');
        } finally {
            setCheckingAvailability(false);
        }
    };

    const markBookingStepDone = () => {
        if (user?.id) {
            localStorage.setItem(`booking_visited_${user.id}`, 'true');
        }
        window.dispatchEvent(new CustomEvent('setup-step-completed', { detail: { stepId: 'booking' } }));
    };

    const handleSaveSlug = async () => {
        if (!user || !slugAvailable || !slugInput) return;

        setSaving(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ business_slug: slugInput })
                .eq('id', user.id);

            if (error) throw error;

            markBookingStepDone();
            if (onSlugCreated) onSlugCreated();
            showToast('Link de agendamento criado com sucesso!', 'success');
            window.location.reload();
        } catch (error) {
            console.error('Error saving slug:', error);
            showToast(mapError(error, 'Não foi possível salvar o link. Tente novamente.').message, 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!businessSlug) {
        return (
            <Card variant="outlined" className="mb-6">
                <div className="space-y-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className={`w-6 h-6 ${accent.text} flex-shrink-0 mt-1`} />
                        <div className="flex-1">
                            <h3 className={`${colors.text} ${font.heading} text-lg uppercase mb-1`}>
                                Crie seu link de agendamento
                            </h3>
                            <p className={`${colors.textSecondary} text-sm`}>
                                Crie um link personalizado para seus clientes agendarem online
                            </p>
                        </div>
                    </div>

                    <div className={`space-y-3 ${colors.surface} p-4 rounded-lg ${colors.border} border`}>
                        <label htmlFor="booking-slug" className={`${colors.text} ${font.mono} text-sm block`}>
                            Escolha seu identificador único
                        </label>

                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                            <span className={`${colors.textMuted} text-sm ${font.mono} break-all`}>
                                {buildPublicBookingLink('')}
                            </span>
                            <input
                                id="booking-slug"
                                type="text"
                                value={slugInput}
                                onChange={handleSlugChange}
                                placeholder={copy.slugPlaceholder}
                                className={`flex-1 w-full sm:w-auto p-3 ${colors.inputBg} ${colors.inputBorder} border rounded-lg ${colors.text} focus:outline-none focus:border-[var(--color-input-focus)] ${font.mono} text-sm`}
                                disabled={saving}
                            />
                        </div>

                        {slugInput && !slugError && (
                            <div className={`${colors.card} p-3 rounded ${colors.border} border`}>
                                <p className={`text-xs ${colors.textMuted} mb-1`}>Prévia do link</p>
                                <code className={`text-sm ${accent.text} ${font.mono} break-all`}>
                                    {buildPublicBookingLink(slugInput)}
                                </code>
                            </div>
                        )}

                        {checkingAvailability && (
                            <div className={`flex items-center gap-2 ${colors.textSecondary} text-sm`}>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Verificando disponibilidade...
                            </div>
                        )}

                        {slugError && !checkingAvailability && (
                            <p role="alert" className={`${status.danger} text-sm flex items-center gap-2`}>
                                {slugError}
                            </p>
                        )}

                        {slugAvailable && !checkingAvailability && slugInput && (
                            <p className={`${status.success} text-sm flex items-center gap-2`}>
                                <Check className="w-4 h-4" />
                                Disponível! Este link pode ser usado.
                            </p>
                        )}

                        <Button
                            variant="primary"
                            fullWidth
                            onClick={handleSaveSlug}
                            disabled={!slugAvailable || saving || checkingAvailability}
                            loading={saving}
                            icon={!saving ? <LinkIcon className="w-4 h-4" /> : undefined}
                        >
                            {saving ? 'Salvando...' : 'Criar link'}
                        </Button>

                        <p className={`text-xs ${colors.textMuted} text-center`}>
                            Dica: {copy.slugTip}
                        </p>
                    </div>
                </div>
            </Card>
        );
    }

    const publicLink = buildPublicBookingLink(businessSlug);

    const handleCopy = async () => {
        if (!await copyTextToClipboard(publicLink)) {
            showToast('Não foi possível copiar. Selecione o endereço e copie manualmente.', 'error');
            return;
        }
        setCopied(true);
        if (resetTimer.current) clearTimeout(resetTimer.current);
        resetTimer.current = setTimeout(() => setCopied(false), 2000);
        markBookingStepDone();
        showToast('Link copiado.', 'success');
    };

    const handleShare = async () => {
        try {
            await navigator.share({ title: 'Agende seu horário', url: publicLink });
        } catch (error) {
            if ((error as Error)?.name !== 'AbortError') {
                showToast('Não foi possível compartilhar. Use Copiar link.', 'error');
            }
            return;
        }
        markBookingStepDone();
    };

    if (!publicBookingEnabled) {
        return (
            <Card variant="outlined" className="mb-6">
                <div className="flex items-start gap-4">
                    <div className={`p-3 ${accent.bgDim} rounded-lg`}>
                        <AlertTriangle className={`w-6 h-6 ${accent.text}`} />
                    </div>
                    <div>
                        <h3 className={`${colors.text} ${font.heading} text-lg uppercase mb-1`}>Reservas online desativadas</h3>
                        <p className={`${colors.textSecondary} text-sm`}>
                            Ative as reservas online abaixo e salve as alterações para compartilhar o link.
                        </p>
                    </div>
                </div>
            </Card>
        );
    }

    return (
        <Card variant="outlined" className="mb-6">
            <div className="space-y-3">
                <h3 className={`flex items-center gap-2 ${colors.text} ${font.heading} text-lg`}>
                    <LinkIcon className={`w-5 h-5 shrink-0 ${accent.text}`} aria-hidden="true" />
                    Link de agendamento
                </h3>
                <code className={`block select-all ${colors.surface} ${colors.border} border rounded-lg px-3 py-2 ${colors.text} text-sm ${font.mono} break-all`}>
                    {publicLink}
                </code>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="primary"
                        onClick={handleCopy}
                        icon={copied ? <Check /> : <Copy />}
                    >
                        {copied ? 'Link copiado' : 'Copiar link'}
                    </Button>
                    {typeof navigator.share === 'function' && (
                        <Button variant="secondary" onClick={handleShare} icon={<Share2 />}>
                            Compartilhar
                        </Button>
                    )}
                    <a
                        href={publicLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-center gap-2 min-h-12 md:min-h-11 px-3 py-2 ${colors.surfaceHover} ${colors.border} border ${colors.text} text-sm font-semibold rounded-lg`}
                    >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                        Visualizar<span className="sr-only"> em nova aba</span>
                    </a>
                </div>
            </div>
        </Card>
    );
};
