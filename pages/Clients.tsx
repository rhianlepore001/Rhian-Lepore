import { useDraftFields } from '../hooks/useDraftFields';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Cake, ChevronRight, ContactRound, MessageCircle, Plus, Search, User, Users } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { logger } from '../utils/Logger';
import { buildOwnerClientPhotoPath } from '../utils/clientPhotoPath';
import { TabNav } from '../components/TabNav';
import { PhoneInput } from '../components/PhoneInput';
import { useAuth } from '../contexts/AuthContext';
import { useBrutalTheme } from '../hooks/useBrutalTheme';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  PageHeader,
  SkeletonCard,
} from '../components/ui';
import { useToast } from '../components/ui/Toast';
import { formatPhone } from '../utils/formatters';
import { buildWhatsAppLink } from '../utils/whatsappTemplates';
import {
  createClient,
  enrichClients,
  fetchClientAppointmentStats,
  filterEnrichedClients,
  formatVisitAgo,
  syncPublicClientsToCrm,
} from '../services/crm';
import type { ClientFilter, ClientRecord, EnrichedClient } from '../types/crm';
import { openWhatsApp } from '../utils/openWhatsApp';

const FILTERS: ClientFilter[] = ['Todos', 'VIP', 'Novos', 'Inativo'];

function ClientStatusChips({ client }: { client: EnrichedClient }) {
  const { accent, status, colors, radius } = useBrutalTheme();
  const chips: { key: string; label: string; className: string }[] = [];

  if (client.isVip) {
    chips.push({
      key: 'vip',
      label: 'VIP',
      className: `${accent.bg} text-[var(--color-on-accent)]`,
    });
  }
  if (client.isInactive) {
    chips.push({
      key: 'inactive',
      label: 'Inativo',
      className: `${status.warningBg} ${status.warning}`,
    });
  } else if (client.isNew) {
    chips.push({
      key: 'new',
      label: 'Novo',
      className: `${colors.surface} ${colors.textSecondary} border ${colors.border}`,
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-nowrap items-center gap-1 shrink-0">
      {chips.map((chip) => (
        <span
          key={chip.key}
          className={`whitespace-nowrap text-xs font-bold px-2 py-0.5 ${radius.button} ${chip.className}`}
        >
          {chip.label}
        </span>
      ))}
    </div>
  );
}

export const Clients: React.FC = () => {
  const { user, region, companyId, role } = useAuth();
  const isStaff = role === 'staff';
  const { showToast } = useToast();
  const { colors, accent, radius } = useBrutalTheme();
  const effectiveUserId = companyId ?? user?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInput = useRef<HTMLInputElement>(null);
  const [clients, setClients] = useState<EnrichedClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [showModal, setShowModal] = useState(false);
  const queryFilter = FILTERS.find(type => !isStaff && type === searchParams.get('filter')) ?? 'Todos';
  const [filterType, setFilterType] = useState<ClientFilter>(queryFilter);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const formDraft = useDraftFields('clients:new', {
    showModal: [showModal, setShowModal],
    name: [name, setName],
    email: [email, setEmail],
    phone: [phone, setPhone],
    birthDate: [birthDate, setBirthDate],
    hadPhoto: [!!photo, () => {}]
  }, { enabled: showModal });

  const fetchClients = async () => {
    setLoading(true);
    setFetchError(false);
    try {
      if (!effectiveUserId) return;
      if (!isStaff) {
        await syncPublicClientsToCrm(effectiveUserId);
      }

      const columns: string = isStaff ? 'id, user_id, name, phone, email, photo_url, birth_date, total_visits, last_visit' : '*';
      const { data, error } = await supabase
        .from('clients')
        .select(columns)
        .eq('user_id', effectiveUserId)
        .neq('is_active', false)
        .order('name', { ascending: true })
        .overrideTypes<ClientRecord[], { merge: false }>();

      if (error) throw error;

      const rows = data || [];
      const stats = isStaff ? [] : await fetchClientAppointmentStats(
        effectiveUserId || '',
        rows.map((c) => c.id),
      );
      setClients(enrichClients(rows, stats));
    } catch (error) {
      logger.error('Error fetching clients', error);
      setFetchError(true);
      setClients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchClients();
  }, []);

  useEffect(() => {
    setSearchTerm(searchParams.get('search') ?? '');
    setFilterType(queryFilter);
  }, [searchParams, queryFilter]);

  const clearFilters = () => {
    setSearchTerm('');
    setFilterType('Todos');
    if (searchParams.has('search') || searchParams.has('filter')) {
      const next = new URLSearchParams(searchParams);
      next.delete('search');
      next.delete('filter');
      setSearchParams(next, { replace: true });
    }
    searchInput.current?.focus();
  };

  const filteredClients = useMemo(
    () => filterEnrichedClients(clients, filterType, searchTerm),
    [clients, filterType, searchTerm],
  );

  const resetForm = () => {
    formDraft.clear();
    setName('');
    setEmail('');
    setPhone('');
    setBirthDate('');
    setPhoto(null);
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phone && !email) {
      showToast('Informe pelo menos um contato (telefone ou e-mail).', 'info');
      return;
    }

    setUploading(true);
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (!authUser) throw new Error('Usuário não autenticado');

      let photoUrl: string | null = null;

      if (photo) {
        try {
          const fileExt = photo.name.split('.').pop();
          const fileName = buildOwnerClientPhotoPath(authUser.id, fileExt || 'jpg');
          const { error: uploadError } = await supabase.storage
            .from('client_photos')
            .upload(fileName, photo);

          if (uploadError) {
            logger.error('Photo upload error', uploadError);
            showToast('Não foi possível enviar a foto. O cliente será criado sem foto.', 'info');
          } else {
            const {
              data: { publicUrl },
            } = supabase.storage.from('client_photos').getPublicUrl(fileName);
            photoUrl = publicUrl;
          }
        } catch (photoError) {
          logger.error('Photo upload exception', photoError);
          showToast('Não foi possível enviar a foto. O cliente será criado sem foto.', 'info');
        }
      }

      await createClient({
        companyId: effectiveUserId || authUser.id,
        name,
        email,
        phone,
        photoUrl,
        birthDate: birthDate || null,
      });

      setShowModal(false);
      resetForm();
      await fetchClients();
      showToast('Cliente cadastrado.', 'success');
    } catch (error: unknown) {
      logger.error('Error creating client', error);
      const message = error instanceof Error ? error.message : 'Não foi possível criar o cliente.';
      showToast(message, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5 relative pb-28">
      <PageHeader
        title="Clientes"
        action={!isStaff &&
          <Button variant="primary" icon={<Plus />} onClick={() => setShowModal(true)}>
            Adicionar cliente
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="relative flex-1">
          <Search className={`absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 ${colors.textMuted}`} aria-hidden="true" />
          <input
            ref={searchInput}
            type="search"
            placeholder="Buscar por nome ou telefone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Buscar clientes"
            className={[
              'w-full p-4 pl-12 text-sm outline-none transition-colors duration-200',
              radius.input,
              colors.text,
              colors.inputBg,
              `border ${colors.inputBorder}`,
              'focus:border-[var(--color-input-focus)] focus:ring-1 focus:ring-[var(--color-input-focus)]',
            ].join(' ')}
          />
        </div>
        {!isStaff && (
          <TabNav
            tabs={FILTERS.map(type => ({ id: type, label: type }))}
            activeTab={filterType}
            onChange={type => setFilterType(type as ClientFilter)}
            ariaLabel="Filtrar clientes"
            panelId="client-results"
            className="[&>button]:min-h-11"
          />
        )}
        <span className="sr-only" role="status">
          {loading ? 'Carregando clientes' : !fetchError && `${filteredClients.length} ${filteredClients.length === 1 ? 'cliente' : 'clientes'}`}
        </span>
      </div>

      <div
        id="client-results"
        role={isStaff ? undefined : 'tabpanel'}
        aria-labelledby={isStaff ? undefined : `tab-${filterType}`}
        aria-busy={loading}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
      >
        {loading && clients.length === 0 && !showModal ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : fetchError ? (
          <div className="col-span-full">
            <ErrorState
              title="Não foi possível carregar os clientes"
              onRetry={() => {
                void fetchClients();
              }}
            />
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={Users}
              title={searchTerm || filterType !== 'Todos' ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
              description={searchTerm || filterType !== 'Todos'
                ? 'Altere a busca ou limpe os filtros para ver todos os clientes.'
                : isStaff
                  ? 'Os clientes cadastrados pelo negócio aparecem aqui.'
                  : 'Use Adicionar cliente para cadastrar uma pessoa ou importar contatos.'}
              action={searchTerm || filterType !== 'Todos' ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              ) : undefined}
            />
          </div>
        ) : (
          filteredClients.map((client) => {
            const totalVisits = client.visitCount;
            const lastLabel = formatVisitAgo(client.lastVisitAt);

            return (
              <Card
                key={client.id}
                variant="outlined"
                className="relative group hover:bg-[var(--color-card-hover)] transition-colors cursor-pointer h-full focus-within:ring-2 focus-within:ring-[var(--color-accent)]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={[
                      'w-12 h-12 rounded-full border flex items-center justify-center overflow-hidden shrink-0',
                      accent.border,
                      colors.inputBg,
                    ].join(' ')}
                  >
                    {client.photo_url ? (
                      <img src={client.photo_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className={accent.text} aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5 mb-1">
                      <h3 className={`min-w-0 text-base font-heading leading-snug break-words ${colors.text} group-hover:text-theme-accent transition-colors`}>
                        <Link to={`/clientes/${client.id}`} className="after:absolute after:inset-0">
                          {client.name}
                        </Link>
                      </h3>
                      {!isStaff && <ClientStatusChips client={client} />}
                    </div>

                    <p className={`text-sm ${colors.textSecondary} font-mono flex items-center gap-2 mb-2`}>
                      <span className="truncate">
                        {client.phone ? formatPhone(client.phone, region as 'BR' | 'PT') : 'Sem telefone'}
                      </span>
                      {client.phone && (
                        <button
                          type="button"
                          onClick={() => openWhatsApp(buildWhatsAppLink(client.phone!, region === 'PT' ? 'PT' : 'BR'))}
                          className="relative z-10 p-1 rounded-full hover:bg-[var(--color-success-bg)] transition-colors text-[var(--color-success)] min-h-[44px] min-w-[44px] inline-flex items-center justify-center -my-2"
                          title="WhatsApp"
                          aria-label={`WhatsApp de ${client.name}`}
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                      )}
                    </p>

                    <div className={`flex items-center justify-between gap-2 text-xs font-mono ${colors.textMuted}`}>
                      {!isStaff && <span>
                        {totalVisits} visita{totalVisits !== 1 ? 's' : ''}
                        <span className="mx-1.5 opacity-40">·</span>
                        {lastLabel === 'Nunca' ? 'Ainda não veio' : `Última: ${lastLabel}`}
                      </span>}
                      <span className="inline-flex items-center gap-2 shrink-0">
                        {client.birthdaySoon && (
                          <span
                            className={`${accent.text} inline-flex items-center gap-1`}
                            title="Aniversário nos próximos 7 dias"
                          >
                            <Cake className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="sr-only">Aniversário próximo</span>
                          </span>
                        )}
                        <ChevronRight
                          className={`w-4 h-4 ${colors.textMuted} group-hover:text-theme-accent group-hover:translate-x-0.5 transition-all`}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Modal
        open={!isStaff && showModal}
        onClose={() => {
          setShowModal(false);
          resetForm();
        }}
        title="Novo cliente"
        size="md"
      >
        <Link
          to="/configuracoes/importar?origem=contatos"
          className={`mb-4 flex min-h-[44px] items-center gap-3 border p-3 transition-colors hover:bg-[var(--color-card-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] ${radius.card} ${colors.border} ${colors.card}`}
        >
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center ${radius.input} bg-[var(--color-accent-dim)] ${accent.text}`}>
            <ContactRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-semibold ${colors.text}`}>Importar dos contatos</span>
            <span className={`block text-xs ${colors.textMuted}`}>Trazer clientes da agenda do celular</span>
          </span>
          <ChevronRight className={`h-4 w-4 shrink-0 ${colors.textMuted}`} aria-hidden="true" />
        </Link>
        <form onSubmit={handleCreateClient} className="space-y-4">
          <Input label="Nome completo" value={name} onChange={(e) => setName(e.target.value)} required />
          <div>
            <label className={`block text-sm font-medium mb-1.5 ${colors.text}`} htmlFor="client-phone">
              Telefone
            </label>
            <PhoneInput
              id="client-phone"
              value={phone}
              onChange={setPhone}
              defaultRegion={region as 'BR' | 'PT'}
              className="w-full"
            />
          </div>
          <Input
            label="E-mail (opcional)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Data de aniversário (opcional)"
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
          />
          <div>
            <label className={`block text-sm font-medium mb-1.5 ${colors.text}`} htmlFor="client-photo">
              Foto (opcional)
            </label>
            <label
              htmlFor="client-photo"
              className={[
                'flex items-center justify-between gap-3 w-full p-3 text-sm cursor-pointer min-h-[44px]',
                radius.input,
                colors.text,
                colors.inputBg,
                `border ${colors.inputBorder}`,
              ].join(' ')}
            >
              <span className={photo ? colors.text : colors.textMuted}>
                {photo ? photo.name : 'Escolher foto'}
              </span>
              <span className={`text-xs font-semibold ${accent.text}`}>Selecionar</span>
            </label>
            <input
              id="client-photo"
              type="file"
              accept="image/*"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </div>
          <Button type="submit" variant="primary" fullWidth loading={uploading}>
            {uploading ? 'Cadastrando...' : 'Cadastrar'}
          </Button>
        </form>
      </Modal>
    </div>
  );
};
