import { isDemoMode, getDemoNiche, demoCompanyId } from '../lib/demo/mode';
import { saveSignupAttribution } from '../lib/signupAttribution';
import { metaTracker, normalizeMetaPhone } from '../lib/metaTracking';
import { queryClient } from '@/lib/queryClient';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { clearAllFormDrafts } from '../hooks/useFormDraft';
import { supabase } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';
import { parseDate } from '../utils/date';
import { resolveIsDev } from '../utils/devAccess';
import { applyPublicAuthTheme } from '../utils/publicAuthTheme';
import { normalizeRegion } from '../utils/formatters';
import { isEmailTakenError } from '../utils/mapError';
import { classifySignupError, signupError } from '../utils/signupErrors';
import { splitFullName } from '../lib/metaMatching';
import { changeProfilePassword, type ProfilePasswords, type ProfilePasswordVerification } from '../services/profilePassword';
import { buildEmailConfirmRedirectUrl } from '../utils/authConfirmationLink';

export type UserType = 'barber' | 'beauty';
export type Region = 'BR' | 'PT';

interface AuthContextType {
  isAuthenticated: boolean;
  user: User | null;
  userType: UserType;
  region: Region;
  businessName: string;
  fullName: string;
  avatarUrl: string | null;
  tutorialCompleted: boolean;
  subscriptionStatus: 'trial' | 'active' | 'past_due' | 'canceled' | 'subscriber';
  trialEndsAt: string | null;
  isSubscriptionActive: boolean;
  role: 'owner' | 'staff';
  companyId: string | null;
  teamMemberId: string | null;
  isDev: boolean;
  aiosEnabled: boolean;
  setDevUserType: (type: UserType) => void;
  updateRegion: (region: Region) => void;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ error: any }>;
  logout: () => Promise<void>;
  changePassword: (passwords: ProfilePasswords, secondFactor?: ProfilePasswordVerification) => ReturnType<typeof changeProfilePassword>;
  markTutorialCompleted: () => Promise<{ error: Error | null }>;
  register: (data: {
    email: string;
    password: string;
    fullName: string;
    businessName: string;
    userType: UserType;
    region: Region;
    phone: string;
    companyId?: string;
    teamMemberId?: string;
    inviteToken?: string;
    birthDate?: string;
  }) => Promise<{ error: any; requiresEmailConfirmation?: boolean }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const RealAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const currentUserIdRef = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userType, setUserType] = useState<UserType>('barber');
  const [region, setRegion] = useState<Region>('BR');
  const [businessName, setBusinessName] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [tutorialCompleted, setTutorialCompleted] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<'trial' | 'active' | 'past_due' | 'canceled' | 'subscriber'>('trial');
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [role, setRole] = useState<'owner' | 'staff'>('owner');
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [teamMemberId, setTeamMemberId] = useState<string | null>(null);
  const [aiosEnabled, setAiosEnabled] = useState(false);
  const [isDev, setIsDev] = useState(false);
  const [devUserType, setDevUserTypeState] = useState<UserType | null>(() => {
    const saved = localStorage.getItem('rhian_lepore_dev_type');
    return (saved as UserType) || null;
  });
  const [loading, setLoading] = useState(true);

  const fetchProfileData = async (userId: string, allowEnsure = true, sessionUser?: User | null): Promise<void> => {
    try {
      const meta = sessionUser?.user_metadata as Record<string, unknown> | undefined;
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      // Dono logado sem perfil (conta órfã de um cadastro que falhou no meio): o banco cria o
      // perfil de dono e o business_settings a partir do metadata do cadastro. Para convite de
      // colaborador com token na metadata, conclui o vínculo antes do fallback de dono.
      if (!profile && allowEnsure) {
        if (
          meta?.role === 'staff'
          && typeof meta.company_id === 'string'
          && typeof meta.member_id === 'string'
          && typeof meta.invite_token === 'string'
        ) {
          const validBirthDate = typeof meta.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meta.birth_date)
            ? meta.birth_date
            : null;
          const { error: claimErr } = await supabase.rpc('complete_staff_invite', {
            p_company_id: meta.company_id,
            p_member_id: meta.member_id,
            p_birth_date: validBirthDate,
            p_invite_token: meta.invite_token,
          });
          if (!claimErr) {
            return fetchProfileData(userId, false, sessionUser);
          }
        }
        const ensured = await supabase.rpc('ensure_owner_profile');
        const status = (ensured?.data as { status?: string } | null)?.status;
        if (ensured?.error) {
          console.error('Error ensuring owner profile:', ensured.error);
        } else if (status === 'created' || status === 'exists') {
          return fetchProfileData(userId, false, sessionUser);
        }
      }

      if (currentUserIdRef.current !== userId) return;
      if (profile) {
        // Para staff, userType será definido a partir do perfil do owner (evita flicker de tema)
        const isStaffAccount = profile.role === 'staff';
        if (!isStaffAccount) {
          setUserType(profile.user_type as UserType || 'barber');
        }
        setRegion(normalizeRegion(profile.region));
        setBusinessName(profile.business_name || '');
        setFullName(profile.full_name || '');
        setAvatarUrl(profile.photo_url || null);
        setRole(isStaffAccount ? 'staff' : 'owner');
        setCompanyId(profile.company_id || userId);
        setAiosEnabled(profile.aios_enabled ?? false);

        // Se for staff, vincula primeiro (evita bloqueio pela policy RESTRICTIVE
        // require_bound_staff_to_read_peer_profiles antes do primeiro vínculo) e depois
        // herda o plano de assinatura, tema, nome e região do dono.
        if (isStaffAccount && profile.company_id) {
          setTutorialCompleted(profile.tutorial_completed ?? false);

          // Busca o ID do registro de profissional vinculado ao staff
          const { data: teamMember } = await supabase
            .from('team_members')
            .select('id')
            .eq('staff_user_id', userId)
            .eq('user_id', profile.company_id)
            .maybeSingle();

          if (currentUserIdRef.current !== userId) return;
          let resolvedMemberId = teamMember?.id || null;
          if (!resolvedMemberId && typeof meta?.member_id === 'string' && typeof meta?.invite_token === 'string') {
            const validBirthDate = typeof meta.birth_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meta.birth_date)
              ? meta.birth_date
              : null;
            const { data: claimedId, error: claimError } = await supabase.rpc('complete_staff_invite', {
              p_company_id: profile.company_id,
              p_member_id: meta.member_id,
              p_birth_date: validBirthDate,
              p_invite_token: meta.invite_token,
            });
            if (!claimError && claimedId) {
              resolvedMemberId = claimedId;
            }
          }
          if (currentUserIdRef.current !== userId) return;
          if (!resolvedMemberId) {
            const { data: relinked } = await supabase.rpc('relink_staff_if_unbound');
            resolvedMemberId = relinked || null;
          }
          if (currentUserIdRef.current !== userId) return;
          setTeamMemberId(resolvedMemberId);

          const { data: ownerProfile } = await supabase
            .from('profiles')
            .select('subscription_status, trial_ends_at, user_type, business_name, region')
            .eq('id', profile.company_id)
            .single();

          if (currentUserIdRef.current !== userId) return;
          if (ownerProfile) {
            setSubscriptionStatus((ownerProfile.subscription_status as any) || 'trial');
            setTrialEndsAt(ownerProfile.trial_ends_at || null);
            // Herda o userType, businessName e região/moeda do dono — chamada única, sem flicker
            setUserType(ownerProfile.user_type as UserType || 'barber');
            setBusinessName(ownerProfile.business_name || '');
            setRegion(normalizeRegion(ownerProfile.region));
          } else {
            // Dono não encontrado (conta desativada/excluída): bloquear acesso do staff órfão
            setUserType(profile.user_type as UserType || 'barber');
            setSubscriptionStatus('canceled');
            setTrialEndsAt(null);
          }
        } else {
          const { data: onboardingProgress, error: onboardingError } = await supabase
            .from('onboarding_progress')
            .select('is_completed')
            .eq('company_id', profile.company_id || userId)
            .single();

          if (currentUserIdRef.current !== userId) return;
          if (onboardingError && onboardingError.code !== 'PGRST116') {
            console.error('Error fetching onboarding progress:', onboardingError);
          }

          const isOnboardingCompleted = onboardingProgress?.is_completed ?? profile.tutorial_completed ?? false;
          setTutorialCompleted(isOnboardingCompleted);
          setSubscriptionStatus((profile.subscription_status as any) || 'trial');
          setTrialEndsAt(profile.trial_ends_at || null);
          setTeamMemberId(null);
          if (!isOnboardingCompleted) {
            void saveSignupAttribution(supabase);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching profile data:', error);
    }
  };

  useEffect(() => {
    let handledAuthEvent = false;
    let initializedUserId: string | null | undefined;
    const initSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (handledAuthEvent) return;
        initializedUserId = session?.user.id ?? null;
        currentUserIdRef.current = session?.user.id ?? null;
        setSession(session);
        if (session?.user?.id) {
          // Boot frio: sem isso, isDev fica false até um evento de auth
          // posterior (e as telas devOnly somem após refresh).
          setIsDev(resolveIsDev(session.user.email));
          await fetchProfileData(session.user.id, true, session.user);
        } else {
          setIsDev(false);
        }
      } catch (error) {
        console.error('Error initializing session:', error);
      } finally {
        if (initializedUserId === currentUserIdRef.current || !handledAuthEvent) setLoading(false);
      }
    };

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      handledAuthEvent = true;
      const previousUserId = currentUserIdRef.current;
      const nextUserId = session?.user.id ?? null;
      const sameUser = nextUserId === previousUserId;
      currentUserIdRef.current = nextUserId;
      if (!sameUser || event === 'SIGNED_OUT') queryClient.clear();
      setSession(session);
      if (event === 'SIGNED_OUT' || (previousUserId !== null && !sameUser)) clearAllFormDrafts();
      if (sameUser && session && event !== 'USER_UPDATED' && event !== 'PASSWORD_RECOVERY') return;

      if (event === 'PASSWORD_RECOVERY') {
        setLoading(false);
        return;
      }

      if (session?.user?.id) {
        if (!sameUser) setLoading(true);
        setIsDev(resolveIsDev(session.user.email));
        // supabase-js segura um lock neste callback; queries no mesmo tick travam o signUp.
        setTimeout(() => {
          if (currentUserIdRef.current !== session.user.id) return;
          fetchProfileData(session.user.id, true, session.user).then(() => {
            if (currentUserIdRef.current === session.user.id) setLoading(false);
          });
        }, 0);
      } else {
        setIsDev(false);
        setUserType('barber');
        setRegion('BR');
        setBusinessName('');
        setFullName('');
        setAvatarUrl(null);
        setTutorialCompleted(false);
        setSubscriptionStatus('trial');
        setTrialEndsAt(null);
        setRole('owner');
        setCompanyId(null);
        setTeamMemberId(null);
        setAiosEnabled(false);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    // 1. Check Rate Limit (Anti-brute force)
    try {
      const { data: allowed } = await supabase.rpc('check_login_rate_limit', { p_email: email.trim().toLowerCase() });
      if (allowed === false) {
        return { error: { message: 'Muitas tentativas de login. Por segurança, aguarde 1 minuto.' } };
      }
    } catch (err) {
      console.error('Erro ao verificar rate limit:', err);
      // Fail open to avoid blocking legitimate users on system error
    }

    // 2. Perform Login
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const logout = async () => {
    clearAllFormDrafts();
    currentUserIdRef.current = null;
    await supabase.auth.signOut();
    // Cache de outra sessão (Agenda, CRM...) não pode vazar para o próximo login.
    queryClient.clear();
    applyPublicAuthTheme();
    setSession(null);
    setUserType('barber');
    setRegion('BR');
    setBusinessName('');
    setFullName('');
    setAvatarUrl(null);
    setTutorialCompleted(false);
    setSubscriptionStatus('trial');
    setTrialEndsAt(null);
    setRole('owner');
    setCompanyId(null);
    setTeamMemberId(null);
  };

  const markTutorialCompleted = async (): Promise<{ error: Error | null }> => {
    if (!session?.user) return { error: new Error('Sessão não encontrada.') };
    try {
      if (role === 'staff') {
        const { error } = await supabase
          .from('profiles')
          .update({ tutorial_completed: true })
          .eq('id', session.user.id);
        if (error) throw error;
      } else {
        const tenantId = companyId || session.user.id;
        const { error } = await supabase
          .from('onboarding_progress')
          .upsert(
            {
              company_id: tenantId,
              current_step: 5,
              completed_steps: [1, 2, 3, 4, 5],
              is_completed: true,
              completed_at: new Date().toISOString(),
            },
            { onConflict: 'company_id' }
          );

        if (error) throw error;

        // Mantém profiles.tutorial_completed alinhado ao gate legado / relatórios.
        // O UPDATE "não falha" quando o perfil não existe (0 linhas): confere as linhas gravadas
        // e, se faltar o perfil (cadastro órfão), recria via ensure_owner_profile e grava de novo.
        const writeProfileFlag = () =>
          supabase
            .from('profiles')
            .update({ tutorial_completed: true })
            .eq('id', session.user.id)
            .select('id');
        let { data: updatedRows, error: profileError } = await writeProfileFlag();
        if (profileError) throw profileError;
        if (!updatedRows || updatedRows.length === 0) {
          const { error: ensureError } = await supabase.rpc('ensure_owner_profile');
          if (ensureError) throw ensureError;
          ({ data: updatedRows, error: profileError } = await writeProfileFlag());
          if (profileError) throw profileError;
          if (!updatedRows || updatedRows.length === 0) {
            throw new Error('Não foi possível concluir a configuração: perfil não encontrado.');
          }
        }

        // Sinalizador legado business_settings.onboarding_completed: nenhum código o gravava
        // (ficava false para todos os donos). Melhor esforço: o gate do app usa onboarding_progress.
        const { error: legacyError } = await supabase
          .from('business_settings')
          .update({ onboarding_completed: true, onboarding_step: 5 })
          .eq('user_id', tenantId);
        if (legacyError) console.warn('Não foi possível gravar onboarding_completed em business_settings:', legacyError);
      }

      setTutorialCompleted(true);
      return { error: null };
    } catch (error) {
      console.error('Error marking tutorial as complete:', error);
      return { error: error instanceof Error ? error : new Error('Erro ao concluir o tutorial.') };
    }
  };

  const register = async (data: {
    email: string;
    password: string;
    fullName: string;
    businessName: string;
    userType: UserType;
    region: Region;
    phone: string;
    companyId?: string;
    teamMemberId?: string;
    inviteToken?: string;
    birthDate?: string;
  }) => {
    try {
      if (data.companyId && (!data.teamMemberId || !data.inviteToken)) {
        return { error: { code: 'invalid_invite', message: 'Convite inválido. Peça ao gestor um link atualizado.' } };
      }

      const isStaffInvite = Boolean(data.companyId && data.teamMemberId);
      const trackingContext = isStaffInvite ? null : metaTracker.captureRegistration();

      const signUpPayload = {
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? buildEmailConfirmRedirectUrl(window.location.origin) : undefined,
          data: {
            full_name: data.fullName,
            business_name: data.businessName,
            phone: data.phone,
            type: data.userType,
            region: data.region,
            role: data.companyId ? 'staff' : 'owner',
            company_id: data.companyId || undefined,
            member_id: data.teamMemberId || undefined,
            invite_token: data.inviteToken || undefined,
            ...(data.birthDate ? { birth_date: data.birthDate } : {}),
          }
        }
      };

      const claimInvite = () => supabase.rpc('complete_staff_invite', {
        p_company_id: data.companyId,
        p_member_id: data.teamMemberId,
        p_birth_date: data.birthDate || null,
        p_invite_token: data.inviteToken || null,
      });

      const applyStaffState = (claimedId: string | null) => {
        setCompanyId(data.companyId || null);
        setRole('staff');
        setUserType(data.userType);
        setRegion(normalizeRegion(data.region));
        setBusinessName(data.businessName);
        setFullName(data.fullName);
        setTutorialCompleted(false);
        setTeamMemberId(claimedId || data.teamMemberId || null);
      };

      // Retry após sucesso parcial (conta criada, vínculo falhou): a sessão já é
      // deste e-mail — só conclui o vínculo, sem novo signUp (idempotente).
      if (isStaffInvite) {
        const { data: current } = await supabase.auth.getSession();
        const currentEmail = current?.session?.user?.email?.trim().toLowerCase();
        if (currentEmail && currentEmail === data.email.trim().toLowerCase()) {
          const { data: claimedId, error: claimError } = await claimInvite();
          if (!claimError) {
            applyStaffState(claimedId);
            return { error: null };
          }
          const claimCode = classifySignupError(claimError);
          if (claimCode === 'invite_email_owner_account') {
            await supabase.auth.signOut();
            return { error: signupError('invite_email_owner_account') };
          }
          // Sessão local obsoleta/inválida (ou erro desconhecido): repetir o
          // atalho só devolveria o mesmo erro a cada toque. Sai da sessão e
          // segue o fluxo normal (signUp → e-mail em uso → signIn → vínculo).
          if (claimCode !== 'session_missing' && claimCode !== 'unknown') {
            return { error: claimError };
          }
          await supabase.auth.signOut();
        }
      }

      let { data: authData, error: authError } = await supabase.auth.signUp(signUpPayload);

      // Com confirmação de e-mail ligada, o Auth responde "sucesso" com usuário
      // sem identities para e-mail já existente: trate como e-mail em uso.
      if (!authError && authData?.user && Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
        authError = { code: 'user_already_exists', message: 'User already registered' } as unknown as typeof authError;
      }

      if (authError && isEmailTakenError(authError) && isStaffInvite) {
        const existing = await supabase.auth.signInWithPassword({
          email: data.email,
          password: data.password,
        });

        if (existing?.error || !existing?.data?.user) {
          const signInError = existing?.error as unknown as { code?: string; message?: string } | null;
          if (signInError?.code === 'email_not_confirmed') {
            return { error: signupError('invite_email_not_confirmed') };
          }
          const wrongPassword = !signInError
            || signInError.code === 'invalid_credentials'
            || /invalid login credentials/i.test(signInError.message ?? '');
          // E-mail já tem conta e a senha digitada não é a dela (caso do convite
          // com e-mail de uma conta antiga). Outras falhas (limite, rede, 5xx)
          // seguem com o erro original para a tela mapear/logar.
          return { error: wrongPassword ? signupError('invite_email_wrong_password') : signInError };
        }

        const { data: claimedId, error: claimError } = await claimInvite();
        if (!claimError) {
          applyStaffState(claimedId);
          return { error: null };
        }

        if (classifySignupError(claimError) === 'invite_email_owner_account') {
          // Conta de dono não vira colaborador e nunca é purgada: sem release.
          await supabase.auth.signOut();
          return { error: signupError('invite_email_owner_account') };
        }

        const { data: released } = await supabase.rpc('release_staff_email_for_reinvite', {
          p_company_id: data.companyId,
          p_member_id: data.teamMemberId,
          p_email: existing.data.user.email ?? data.email,
          p_invite_token: data.inviteToken || null,
        });
        await supabase.auth.signOut();
        if (released !== true) {
          return { error: claimError };
        }
        const retry = await supabase.auth.signUp(signUpPayload);
        authData = retry.data;
        authError = retry.error;
      }

      if (authError) return { error: authError };

      if (authData.user) {
        const resolvedCompanyId = data.companyId || authData.user.id;

        if (isStaffInvite) {
          if (!authData.session) {
            // Com confirmação de e-mail ativa, o signUp retorna session: null.
            // Não tenta signInWithPassword nem chama complete_staff_invite sem sessão;
            // o vínculo ocorre após o colaborador confirmar o e-mail e autenticar.
            return { error: null, requiresEmailConfirmation: true };
          }
          const { data: claimedId, error: claimError } = await claimInvite();
          // Sessão fica ativa: o próximo toque em "Criar minha conta" só refaz o vínculo.
          if (claimError) return { error: claimError };

          applyStaffState(claimedId);
          return { error: null };
        }

        // Conta de dono criada no servidor (identidade nova): Lead, uma vez, sem esperar o
        // restante do fluxo. E-mail já existente volta com identities vazio e não conta.
        const metaIdentity = {
          email: data.email,
          phone: normalizeMetaPhone(data.phone, data.region),
          external_id: authData.user.id,
          ...splitFullName(data.fullName),
          country: data.region.toLowerCase(),
        };
        const isConfirmedNewIdentity = Boolean(trackingContext && (authData.user.identities?.length ?? 0) > 0);
        if (isConfirmedNewIdentity && trackingContext) {
          metaTracker.lead(trackingContext, metaIdentity);
        }

        // Sem sessão (confirmação de e-mail ligada): não hidrata estado nem chama RPCs
        // autenticadas (upsert_onboarding_progress exige authenticated — evita 42501).
        if (!authData.session) {
          if (isConfirmedNewIdentity && trackingContext) {
            metaTracker.completeRegistration(trackingContext, metaIdentity);
          }
          return { error: null, requiresEmailConfirmation: true };
        }

        // Perfil de dono: criado pelo banco (trigger handle_new_user no signUp e, se faltar,
        // ensure_owner_profile — idempotente, só para o próprio usuário). O cliente não tem
        // INSERT em profiles (42501): o upsert direto deixava a conta órfã.
        const ensured = await supabase.rpc('ensure_owner_profile');
        if (ensured?.error) return { error: ensured.error };
        const status = (ensured?.data as { status?: string } | null)?.status;
        if (status === 'skipped_staff') {
          return { error: { code: 'owner_profile_skipped', message: 'Não foi possível concluir o cadastro deste e-mail como dono.' } };
        }
        // Origem do cadastro (UTMs, site de origem...). Melhor esforço: nunca bloqueia o cadastro.
        await saveSignupAttribution(supabase);

        setCompanyId(resolvedCompanyId);
        setRole('owner');
        setUserType(data.userType);
        setRegion(normalizeRegion(data.region));
        setBusinessName(data.businessName);
        setFullName(data.fullName);
        setTutorialCompleted(false);

        const { error: onboardingError } = await supabase.rpc('upsert_onboarding_progress', {
          p_company_id: authData.user.id,
          p_current_step: 1,
          p_completed_steps: [],
          p_step_data: {}
        });

        if (onboardingError) return { error: onboardingError };

        if (isConfirmedNewIdentity && trackingContext) {
          metaTracker.completeRegistration(trackingContext, metaIdentity);
        }
      }

      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const setDevUserType = (type: UserType) => {
    setDevUserTypeState(type);
    localStorage.setItem('rhian_lepore_dev_type', type);
  };

  const updateRegion = useCallback((next: Region) => {
    setRegion(normalizeRegion(next));
  }, []);

  const accountId = session?.user.id;
  const changePassword = useCallback(async (passwords: ProfilePasswords, secondFactor?: ProfilePasswordVerification) => {
    if (!accountId || accountId !== currentUserIdRef.current) {
      return { message: 'Sua sessão mudou ou expirou. Entre na sua conta e tente novamente.' };
    }
    return changeProfilePassword(accountId, passwords, secondFactor);
  }, [accountId]);

  const activeUserType = (isDev && devUserType) ? devUserType : userType;

  const stableUserRef = useRef<User | null>(null);
  if (stableUserRef.current?.id !== session?.user?.id) stableUserRef.current = session?.user ?? null;
  const user = stableUserRef.current;

  const value = React.useMemo(() => ({
    isAuthenticated: !!session,
    user,
    userType: activeUserType,
    region,
    businessName,
    fullName,
    avatarUrl,
    tutorialCompleted,
    subscriptionStatus,
    trialEndsAt,
    isSubscriptionActive: subscriptionStatus === 'active' || subscriptionStatus === 'subscriber' || (
      subscriptionStatus === 'trial' &&
      !!trialEndsAt &&
      (() => {
        const end = parseDate(trialEndsAt);
        return end ? new Date() < end : false;
      })()
    ),
    role,
    companyId,
    teamMemberId,
    isDev,
    aiosEnabled,
    setDevUserType,
    updateRegion,
    loading,
    login,
    logout,
    changePassword,
    markTutorialCompleted,
    register
  }), [
    session,
    user,
    activeUserType,
    region,
    businessName,
    fullName,
    avatarUrl,
    tutorialCompleted,
    subscriptionStatus,
    trialEndsAt,
    role,
    companyId,
    teamMemberId,
    isDev,
    aiosEnabled,
    devUserType,
    loading,
    updateRegion,
    changePassword,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const AuthProvider: React.FC<{ children: React.ReactNode; demoRoute?: string }> = ({ children, demoRoute }) => {
  if (!isDemoMode()) return <RealAuthProvider key="real">{children}</RealAuthProvider>;
  const niche = getDemoNiche();
  const unavailable = async (): Promise<never> => { throw new Error('Autenticação indisponível na simulação. Crie sua conta para continuar.'); };
  const value: AuthContextType = {
    isAuthenticated: true,
    user: { id: demoCompanyId(), app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' } as User,
    userType: niche, region: 'BR', businessName: niche === 'beauty' ? 'Studio Aurora' : 'Barbearia Corte Fino',
    fullName: niche === 'beauty' ? 'Marina Costa' : 'Rafael Costa', avatarUrl: null,
    tutorialCompleted: true, subscriptionStatus: 'active', trialEndsAt: null, isSubscriptionActive: true,
    role: 'owner', companyId: demoCompanyId(), teamMemberId: null, isDev: false, aiosEnabled: false,
    setDevUserType: () => undefined, updateRegion: () => undefined, loading: false,
    login: unavailable, logout: unavailable, changePassword: unavailable, register: unavailable, markTutorialCompleted: async () => ({ error: null }),
  };
  return <AuthContext.Provider key={demoRoute?.split('/')[2] || niche} value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
