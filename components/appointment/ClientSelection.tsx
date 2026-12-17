import { useDraftFields } from '../../hooks/useDraftFields';
import { invalidateAgendaStaticData } from '@/lib/agendaStaticInvalidation';
import React, { useState } from 'react';
import { Plus, User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../ui/Button';
import { SearchableSelect } from '../SearchableSelect';
import { formatPhone, Region } from '../../utils/formatters';
import { PhoneInput } from '../PhoneInput';
import { logger } from '../../utils/Logger';
import { useToast } from '../ui/Toast';
import { mapError } from '../../utils/mapError';
import { StepHeading } from './StepHeading';

interface ClientSelectionProps {
    clients: any[];
    selectedClientId: string;
    setSelectedClientId: (id: string) => void;
    onRefreshClients: () => void;
    onClientCreated: (id: string) => void;
    isBeauty: boolean;
    currencyRegion: Region;
    cardBg: string;
}

export const ClientSelection: React.FC<ClientSelectionProps> = ({
    clients,
    selectedClientId,
    setSelectedClientId,
    onRefreshClients,
    onClientCreated,
    isBeauty,
    currencyRegion,
    cardBg
}) => {
    const { user, companyId } = useAuth();
    const tenantId = companyId ?? user?.id;
    const [isCreatingClient, setIsCreatingClient] = useState(false);
    const [newClientName, setNewClientName] = useState('');
    const [newClientPhone, setNewClientPhone] = useState('');
    const [loading, setLoading] = useState(false);
    const { showToast } = useToast();

    const formDraft = useDraftFields('appointment:new-client', {
        isCreatingClient: [isCreatingClient, setIsCreatingClient],
        newClientName: [newClientName, setNewClientName],
        newClientPhone: [newClientPhone, setNewClientPhone]
    }, { enabled: isCreatingClient });

    const handleCreateClient = async () => {
        if (!newClientName || !newClientPhone || !tenantId) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('clients')
                .insert({
                    user_id: tenantId,
                    name: newClientName,
                    phone: newClientPhone,
                    source: 'manual',
                })
                .select()
                .single();

            if (error) throw error;
            void invalidateAgendaStaticData(tenantId, 'clients');
            if (data) {
                formDraft.clear();
                onRefreshClients();
                onClientCreated(data.id);
                setIsCreatingClient(false);
                setNewClientName('');
                setNewClientPhone('');
                showToast('Cliente cadastrado com sucesso!', 'success');
            }
        } catch (error) {
            logger.error('Erro ao criar cliente:', error);
            showToast(mapError(error, 'Erro ao criar cliente.').message, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-xl mx-auto space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
            <StepHeading title="Escolha o cliente" hint="Busque pelo nome ou telefone, ou cadastre um novo." className="!mb-0" />

            {!isCreatingClient ? (
                <div className="space-y-4">
                    <SearchableSelect
                        label=""
                        placeholder="Buscar cliente por nome ou telefone"
                        options={clients.map(c => ({
                            id: c.id,
                            name: c.name,
                            subtext: formatPhone(c.phone || '', currencyRegion)
                        }))}
                        value={selectedClientId}
                        onChange={(val) => setSelectedClientId(val)}
                        accentColor="text-theme-accent"
                    />

                    <div className="flex items-center gap-4 my-6">
                        <div className="h-px bg-[var(--color-divider)] flex-1"></div>
                        <span className="text-[var(--color-text-muted)] text-sm">OU</span>
                        <div className="h-px bg-[var(--color-divider)] flex-1"></div>
                    </div>

                    <Button
                        onClick={() => setIsCreatingClient(true)}
                        variant="secondary"
                        size="lg"
                        fullWidth
                        className="border-dashed"
                        icon={<Plus />}
                    >
                        Cadastrar Novo Cliente
                    </Button>
                </div>
            ) : (
                <div className={`p-6 rounded-xl border ${cardBg} space-y-4`}>
                    <h4 className="text-theme-text font-bold flex items-center gap-2">
                        <User className="w-5 h-5" /> Novo Cadastro
                    </h4>
                    <div>
                        <label htmlFor="wizard-client-name" className="text-sm text-theme-textSecondary block mb-1">Nome completo</label>
                        <input
                            id="wizard-client-name"
                            autoFocus
                            value={newClientName}
                            onChange={e => setNewClientName(e.target.value)}
                            className="w-full bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-lg p-3 text-theme-text focus:outline-none focus:border-theme-accent"
                            placeholder="Ex: Maria Silva"
                        />
                    </div>
                    <div>
                        <label className="text-sm text-theme-textSecondary block mb-1">Telefone / WhatsApp</label>
                        <PhoneInput
                            value={newClientPhone}
                            onChange={setNewClientPhone}
                            placeholder="Telefone"
                            defaultRegion={currencyRegion === 'PT' ? 'PT' : 'BR'}
                            forceTheme={isBeauty ? 'beauty' : 'barber'}
                        />
                    </div>
                    <div className="flex gap-3 pt-2">
                        <Button variant="secondary" onClick={() => { formDraft.clear(); setIsCreatingClient(false); }} className="flex-1">Cancelar</Button>
                        <Button
                            variant="primary"
                            onClick={handleCreateClient}
                            className="flex-1"
                            disabled={!newClientName || !newClientPhone}
                            loading={loading}
                        >
                            Cadastrar e Continuar
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
};
