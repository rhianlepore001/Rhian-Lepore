import React, { useState, useEffect } from 'react';
import { invalidateAgendaStaticData } from '@/lib/agendaStaticInvalidation';
import { Plus, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { TeamMemberCard } from '../TeamMemberCard';
import { TeamMemberForm } from '../TeamMemberForm';

interface StepTeamProps {
    onNext: () => void;
    onBack: () => void;
    accentColor: string;
}

export const StepTeam: React.FC<StepTeamProps> = ({ onNext, onBack, accentColor }) => {
    const { user } = useAuth();
    const [members, setMembers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isOwnerMode, setIsOwnerMode] = useState(false);
    const [editingMember, setEditingMember] = useState<any>(null);

    useEffect(() => {
        fetchMembers();
    }, [user?.id]);

    const fetchMembers = async () => {
        if (!user) return;
        const { data } = await supabase.from('team_members').select('*').eq('user_id', user.id);
        setMembers(data || []);
        setLoading(false);
    };

    const handleContinue = () => {
        onNext();
    };

    return (
        <div className="space-y-6">
            <div className="bg-[var(--color-card)]/50 rounded-lg p-4 border border-[var(--color-border)]">
                {loading ? (
                    <div className="text-center py-4 text-[var(--color-text-muted)]">Carregando...</div>
                ) : members.length === 0 ? (
                    <div className="rounded-xl bg-[var(--color-card)] p-2 text-center">
                        <Users className="mx-auto mb-3 h-8 w-8 text-[var(--color-text)]" aria-hidden="true" />
                        <p className="mx-auto mb-4 max-w-xs text-sm text-[var(--color-text)]">
                            Se você trabalha só, cadastre seu próprio perfil. Você pode adicionar outras pessoas depois.
                        </p>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={() => {
                                    setIsOwnerMode(true);
                                    setIsModalOpen(true);
                                }}
                                id="wizard-add-team"
                                className="w-full py-3 px-4 font-bold rounded-lg transition-all flex items-center justify-center gap-2 bg-theme-accent text-[var(--color-on-accent)] hover:brightness-110 shadow-[var(--shadow-btn-primary)]"
                            >
                                Sou eu quem atende
                            </button>

                            <button
                                onClick={() => {
                                    setIsOwnerMode(false);
                                    setIsModalOpen(true);
                                }}
                                className="w-full py-3 px-4 bg-transparent border border-[var(--color-border)] text-[var(--color-text)] font-bold rounded-lg hover:bg-[var(--color-card)] hover:text-[var(--color-text)] transition-colors"
                            >
                                Tenho uma equipe
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <ul className="space-y-2">
                        {members.map(member => (
                            <TeamMemberCard
                                key={member.id}
                                member={member}
                                onEdit={(member) => {
                                    setEditingMember(member);
                                    setIsModalOpen(true);
                                }}
                            />
                        ))}
                        </ul>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            id="wizard-add-team"
                            className="w-full py-3 border border-[var(--color-accent-border)] text-theme-accent font-bold rounded-lg hover:bg-[var(--color-accent-dim)] transition-colors flex items-center justify-center gap-2"
                        >
                            <Plus className="w-4 h-4" />
                            Adicionar Outro
                        </button>
                    </div>
                )}
            </div>

            <div className="flex gap-3 pt-4">
                <button
                    onClick={onBack}
                    className="px-5 py-4 text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] font-bold transition-colors text-sm"
                >
                    Voltar
                </button>
                <button
                    onClick={handleContinue}
                    disabled={members.length === 0}
                    className="flex-1 py-4 font-bold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed bg-theme-accent text-[var(--color-on-accent)] hover:brightness-110"
                >
                    Continuar
                </button>
            </div>

            {isModalOpen && (
                <TeamMemberForm
                    onClose={() => {
                        setIsModalOpen(false);
                        setIsOwnerMode(false);
                        setEditingMember(null);
                    }}
                    onSave={fetchMembers}
                    onDelete={async (id) => {
                        await supabase.from('team_members').delete().eq('id', id);
                        void invalidateAgendaStaticData(user?.id, 'team');
                        setIsModalOpen(false);
                        setEditingMember(null);
                        fetchMembers();
                    }}
                    accentColor={accentColor}
                    isOwnerForm={isOwnerMode || (editingMember?.is_owner ?? false)}
                    initialData={editingMember}
                />
            )}
        </div>
    );
};
