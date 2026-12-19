import { syncSupabaseMode } from './lib/supabase';
import { DemoPublicClientProvider } from './contexts/DemoPublicClientContext';
import { isDemoMode, isDemoPreview } from './lib/demo/mode';
import { MarketingConsent } from './components/MarketingConsent';
import { UpdatePrompt } from './components/UpdatePrompt';
import React, { Suspense } from 'react';
import { HashRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AlertsProvider } from './contexts/AlertsContext';
import { PublicClientProvider } from './contexts/PublicClientContext';
import { DesignSystemProvider } from './contexts/DesignSystemProvider';
import { ToastProvider } from './components/ui';
import { WhatsAppHandoffHost } from './components/whatsapp/WhatsAppHandoff';

import { ActivationBanner } from './components/onboarding/ActivationBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DynamicBranding } from './components/DynamicBranding';
import { DevBugButton } from './components/DevBugButton';
import { HashRouterSync } from './components/HashRouterSync';
import { PerformanceAccessGuard } from './components/performance/PerformanceAccessGuard';
import { PerformancePageSkeleton } from './components/performance/PerformancePageSkeleton';
import { getBusinessCopy, resolveBusinessTheme } from './utils/businessCopy';


const Landing = React.lazy(() => import('./pages/Landing').then(m => ({ default: m.Landing })));
const Demo = React.lazy(() => import('./pages/Demo').then(m => ({ default: m.Demo })));

// Lazy Load Pages
const Dashboard = React.lazy(() => import('./pages/Dashboard').then(module => ({ default: module.Dashboard })));
const ClientCRM = React.lazy(() => import('./pages/ClientCRM').then(module => ({ default: module.ClientCRM })));
const Finance = React.lazy(() => import('./pages/Finance').then(module => ({ default: module.Finance })));
const Register = React.lazy(() => import('./pages/Register').then(module => ({ default: module.Register })));
const Login = React.lazy(() => import('./pages/Login').then(module => ({ default: module.Login })));
const Legal = React.lazy(() => import('./pages/Legal').then(module => ({ default: module.Legal })));
const Agenda = React.lazy(() => import('./pages/Agenda').then(module => ({ default: module.Agenda })));
const Clients = React.lazy(() => import('./pages/Clients').then(module => ({ default: module.Clients })));
const PublicReview = React.lazy(() => import('./pages/PublicReview').then(module => ({ default: module.PublicReview })));
const PublicBooking = React.lazy(() => import('./pages/PublicBooking').then(module => ({ default: module.PublicBooking })));
const EstablishmentSite = React.lazy(() => import('./pages/EstablishmentSite').then(module => ({ default: module.EstablishmentSite })));
const SiteSettings = React.lazy(() => import('./pages/settings/SiteSettings').then(module => ({ default: module.SiteSettings })));
const ImportDataSettings = React.lazy(() => import('./pages/settings/ImportDataSettings').then(module => ({ default: module.ImportDataSettings })));
const FinancialSettings = React.lazy(() => import('./pages/settings/FinancialSettings').then(module => ({ default: module.FinancialSettings })));
const GeneralSettings = React.lazy(() => import('./pages/settings/GeneralSettings').then(module => ({ default: module.GeneralSettings })));
const WhatsAppMessagesSettings = React.lazy(() => import('./pages/settings/WhatsAppMessagesSettings').then(module => ({ default: module.WhatsAppMessagesSettings })));
const PublicBookingSettings = React.lazy(() => import('./pages/settings/PublicBookingSettings').then(module => ({ default: module.PublicBookingSettings })));
const TeamSettings = React.lazy(() => import('./pages/settings/TeamSettings').then(module => ({ default: module.TeamSettings })));
const ServiceSettings = React.lazy(() => import('./pages/settings/ServiceSettings').then(module => ({ default: module.ServiceSettings })));
const SubscriptionSettings = React.lazy(() => import('./pages/settings/SubscriptionSettings').then(module => ({ default: module.SubscriptionSettings })));
const MembershipSettings = React.lazy(() => import('./pages/settings/MembershipSettings').then(module => ({ default: module.MembershipSettings })));
const MembershipPlansSettings = React.lazy(() => import('./pages/settings/MembershipPlansSettings').then(module => ({ default: module.MembershipPlansSettings })));
const MembersList = React.lazy(() => import('./pages/MembersList').then(module => ({ default: module.MembersList })));
const AuditLogs = React.lazy(() => import('./pages/settings/AuditLogs').then(module => ({ default: module.AuditLogs })));
const RecycleBin = React.lazy(() => import('./pages/settings/RecycleBin').then(module => ({ default: module.RecycleBin })));
const SecuritySettings = React.lazy(() => import('./pages/settings/SecuritySettings').then(module => ({ default: module.SecuritySettings })));
const UiPreview = React.lazy(() => import('./pages/settings/UiPreview').then(module => ({ default: module.UiPreview })));
const OnboardingWizard = React.lazy(() => import('./pages/OnboardingWizard').then(module => ({ default: module.OnboardingWizard })));
const StaffOnboarding = React.lazy(() => import('./pages/StaffOnboarding').then(module => ({ default: module.StaffOnboarding })));
const Reports = React.lazy(() => import('./pages/Reports').then(module => ({ default: module.Reports })));
const ProfessionalPortfolio = React.lazy(() => import('./pages/ProfessionalPortfolio').then(module => ({ default: module.ProfessionalPortfolio })));
const QueueJoin = React.lazy(() => import('./pages/QueueJoin').then(module => ({ default: module.QueueJoin })));
const QueueStatus = React.lazy(() => import('./pages/QueueStatus').then(module => ({ default: module.QueueStatus })));
const QueueManagement = React.lazy(() => import('./pages/QueueManagement').then(module => ({ default: module.QueueManagement })));
const QueueHistory = React.lazy(() => import('./pages/QueueHistory').then(module => ({ default: module.QueueHistory })));
const ClientArea = React.lazy(() => import('./pages/ClientArea').then(module => ({ default: module.ClientArea })));
const ForgotPassword = React.lazy(() => import('./pages/ForgotPassword').then(module => ({ default: module.ForgotPassword })));
const UpdatePassword = React.lazy(() => import('./pages/UpdatePassword').then(module => ({ default: module.UpdatePassword })));
const AuthCallback = React.lazy(() => import('./pages/AuthCallback').then(module => ({ default: module.AuthCallback })));
const PlaywrightBugReporterDemo = React.lazy(() => import('./pages/PlaywrightBugReporterDemo').then(module => ({ default: module.PlaywrightBugReporterDemo })));
const PlaywrightQueueManualAddDemo = React.lazy(() => import('./pages/PlaywrightQueueManualAddDemo').then(module => ({ default: module.PlaywrightQueueManualAddDemo })));
const DesignReviewDemo = React.lazy(() => import('./pages/DesignReviewDemo').then(module => ({ default: module.DesignReviewDemo })));
const JoinClub = React.lazy(() => import('./pages/JoinClub').then(module => ({ default: module.JoinClub })));
const ClubDemo = React.lazy(() => import('./pages/ClubDemo').then(module => ({ default: module.ClubDemo })));
const DashboardCockpitDemo = React.lazy(() => import('./pages/DashboardCockpitDemo').then(module => ({ default: module.DashboardCockpitDemo })));
const FinanceChartDemo = React.lazy(() => import('./pages/FinanceChartDemo').then(module => ({ default: module.FinanceChartDemo })));
const Placeholder = React.lazy(() => import('./pages/Placeholder').then(module => ({ default: module.Placeholder })));
const StaffInsights = React.lazy(() => import('./pages/StaffInsights').then(module => ({ default: module.StaffInsights })));
const HourlyResults = React.lazy(() => import('./pages/HourlyResults').then(module => ({ default: module.HourlyResults })));
const StaffPerformance = React.lazy(() => {
  void import('./hooks/useStaffPerformance').then((m) => m.prefetchStaffPerformanceFromLocation());
  return import('./pages/StaffPerformance').then((module) => ({ default: module.StaffPerformance }));
});

if (typeof window !== 'undefined' && window.location.hash.includes('/financeiro/performance')) {
  void import('./hooks/useStaffPerformance').then((m) => m.prefetchStaffPerformanceFromLocation());
  void import('./pages/StaffPerformance');
}

const Products = React.lazy(() => import('./pages/Products').then(module => ({ default: module.Products })));

const LoadingFull = () => (
  <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--color-accent)]"></div>
  </div>
);

/**
 * Força remount do conteúdo da rota a cada pathname.
 * Evita regressão em que o hash/URL muda (ex.: /agenda → /financeiro)
 * mas o Outlet continua exibindo a página anterior até um F5.
 */
const RoutedOutlet = () => {
  const location = useLocation();

  // Expõe pathname atual p/ debug E2E / diagnóstico de desync hash↔router
  React.useEffect(() => {
    document.body.dataset.rrPath = location.pathname;
    document.body.dataset.rrSearch = location.search;
  }, [location.pathname, location.search]);

  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense fallback={<LoadingFull />} key={location.pathname}>
        <Outlet key={location.pathname} />
      </Suspense>
    </ErrorBoundary>
  );
};

// Wrapper for authenticated routes that need the Sidebar/Header
const ProtectedLayout = () => {
  const { isAuthenticated, loading, tutorialCompleted, role } = useAuth();
  const { pathname } = useLocation();

  if (loading) {
    if (typeof window !== 'undefined' && window.location.hash.includes('/financeiro/performance')) {
      return (
        <div className="min-h-screen bg-[var(--color-bg)] p-4 md:p-8">
          <PerformancePageSkeleton />
        </div>
      );
    }
    return <LoadingFull />;
  }

  if (!isAuthenticated) {
    if (window.location.hash.includes('update-password')) {
      return <Outlet />;
    }
    return <Navigate to={pathname === '/' ? '/landing' : '/login'} replace />;
  }

  // Redireciona para onboarding se não completou o setup inicial
  if (!tutorialCompleted) {
    if (role === 'staff') {
      return <Navigate to="/staff-onboarding" replace />;
    }
    return <Navigate to="/onboarding-wizard" replace />;
  }

  return (
    <Layout>
      <RoutedOutlet />
    </Layout>
  );
};

// Wrapper for authenticated routes that DO NOT need the Sidebar (like Onboarding)
const RequireAuth = ({ children }: { children: React.ReactElement }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <LoadingFull />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

// Guard para rotas exclusivas do dev
const DevRouteGuard = ({ children }: { children: React.ReactElement }) => {
  const { isDev, isAuthenticated, loading } = useAuth();
  if (loading) return <LoadingFull />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isDev) return <Navigate to="/configuracoes" replace />;
  return children;
};

// Guard para rotas exclusivas do dono: redireciona staff para / com toast
const OwnerRouteGuard = ({ children }: { children: React.ReactElement }) => {
  const { isAuthenticated, loading, role, userType } = useAuth();

  if (loading) return <LoadingFull />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (role === 'staff') {
    const ownerToast = getBusinessCopy(resolveBusinessTheme(userType)).ownerAccessRestricted;
    sessionStorage.setItem('ownerRouteToast', ownerToast);
    return <Navigate to="/" replace />;
  }

  return children;
};

const ClientsRouteGuard = ({ children }: { children: React.ReactElement }) => {
  const { loading, isAuthenticated, role } = useAuth();
  if (loading) return <LoadingFull />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (role !== 'owner' && role !== 'staff') return <Navigate to="/" replace />;
  return children;
};

const AppRoutes: React.FC = () => {
  // Retorno do e-mail de redefinição de senha: capturado em lib/supabase.ts
  // (captureRecoveryCallback) antes do client ler a URL.
  const { pathname, key } = useLocation();
  if (isDemoPreview() && !/^\/demo(?:\/|$)/.test(pathname)) return <Navigate to="/demo/barber/agenda" replace />;

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingFull />}>
      <Routes>
        {/* Public / Standalone Routes */}
        <Route path="/landing" element={<Landing />} />
        <Route path="/demo/*" element={<Demo />} />
        <Route path="/register" element={<Register key={key} />} />
        <Route path="/login" element={<Login key={key} />} />
        <Route path="/termos" element={<Legal />} />
        <Route path="/privacidade" element={<Legal />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/update-password" element={<UpdatePassword />} />
        <Route path="/auth-callback" element={<AuthCallback />} />
        <Route
          path="/playwright-bug-reporter-demo"
          element={
            import.meta.env.DEV ? (
              <PlaywrightBugReporterDemo />
            ) : (
              <DevRouteGuard>
                <PlaywrightBugReporterDemo />
              </DevRouteGuard>
            )
          }
        />
        <Route
          path="/playwright-queue-manual-add"
          element={
            import.meta.env.DEV ? (
              <PlaywrightQueueManualAddDemo />
            ) : (
              <DevRouteGuard>
                <PlaywrightQueueManualAddDemo />
              </DevRouteGuard>
            )
          }
        />
        <Route path="/design-review-demo" element={<DevRouteGuard><DesignReviewDemo /></DevRouteGuard>} />
        <Route path="/club-demo" element={<ClubDemo />} />
        <Route path="/dashboard-cockpit-demo" element={<DashboardCockpitDemo />} />
        <Route path="/finance-chart-demo" element={<FinanceChartDemo />} />
        <Route path="/book/:slug" element={<PublicBooking />} />
        <Route path="/site/:slug" element={<EstablishmentSite />} />
        <Route path="/site/:slug/servico/:serviceId" element={<EstablishmentSite />} />
        <Route path="/s/:slug" element={<EstablishmentSite />} />
        <Route path="/s/:slug/servico/:serviceId" element={<EstablishmentSite />} />
        <Route path="/avaliar/:token" element={<PublicReview />} />
        <Route path="/queue/:slug" element={<QueueJoin />} />
        <Route path="/queue-status/:id" element={<QueueStatus />} />
        <Route path="/pro/:slug" element={<ProfessionalPortfolio />} />
        <Route path="/minha-area/:slug" element={<ClientArea />} />
        <Route path="/clube/:slug" element={<JoinClub />} />
        <Route path="/clube" element={<JoinClub />} />
        <Route path="/onboarding-wizard" element={
          <RequireAuth>
            <OnboardingWizard />
          </RequireAuth>
        } />
        <Route path="/onboarding" element={<Navigate to="/onboarding-wizard" replace />} />
        <Route path="/staff-onboarding" element={
          <RequireAuth>
            <Suspense fallback={<LoadingFull />}>
              <StaffOnboarding />
            </Suspense>
          </RequireAuth>
        } />

        {/* Authenticated Routes */}
        <Route element={<ProtectedLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/fila" element={<QueueManagement />} />
          <Route path="/fila/historico" element={<QueueHistory />} />
          <Route path="/clientes" element={<ClientsRouteGuard><Clients /></ClientsRouteGuard>} />
          <Route path="/clientes/:id" element={<ClientsRouteGuard><ClientCRM /></ClientsRouteGuard>} />
          <Route path="/produtos" element={<Products />} />
          <Route path="/financeiro" element={<OwnerRouteGuard><Finance /></OwnerRouteGuard>} />
          <Route path="/financeiro/performance" element={<PerformanceAccessGuard><OwnerRouteGuard><Suspense fallback={<PerformancePageSkeleton />}><StaffPerformance /></Suspense></OwnerRouteGuard></PerformanceAccessGuard>} />
          <Route path="/insights" element={<OwnerRouteGuard><Reports /></OwnerRouteGuard>} />
          <Route path="/meus-insights" element={<StaffInsights />} />
          <Route path="/resultados-por-hora" element={<HourlyResults />} />

          {/* Settings Routes */}
          <Route path="/configuracoes" element={<OwnerRouteGuard><Navigate to="/configuracoes/geral" replace /></OwnerRouteGuard>} />
          <Route path="/configuracoes/importar" element={<OwnerRouteGuard><ImportDataSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/geral" element={<OwnerRouteGuard><GeneralSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/whatsapp" element={<OwnerRouteGuard><WhatsAppMessagesSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/agendamento" element={<OwnerRouteGuard><PublicBookingSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/meu-site" element={<OwnerRouteGuard><SiteSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/equipe" element={<OwnerRouteGuard><TeamSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/servicos" element={<OwnerRouteGuard><ServiceSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/comissoes" element={<Navigate to="/configuracoes/equipe" replace />} />
          <Route path="/configuracoes/financeiro" element={<OwnerRouteGuard><FinancialSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/assinatura" element={<OwnerRouteGuard><SubscriptionSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/clube" element={<OwnerRouteGuard><MembershipPlansSettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/clube/pix" element={<OwnerRouteGuard><MembershipSettings /></OwnerRouteGuard>} />
          <Route path="/clube/assinantes" element={<OwnerRouteGuard><MembersList /></OwnerRouteGuard>} />
          <Route path="/configuracoes/auditoria" element={<DevRouteGuard><AuditLogs /></DevRouteGuard>} />
          <Route path="/configuracoes/lixeira" element={<DevRouteGuard><RecycleBin /></DevRouteGuard>} />
          <Route path="/configuracoes/seguranca" element={<OwnerRouteGuard><SecuritySettings /></OwnerRouteGuard>} />
          <Route path="/configuracoes/erros" element={<Navigate to="/configuracoes/auditoria" replace />} />
          <Route path="/configuracoes/ui-preview" element={<DevRouteGuard><UiPreview /></DevRouteGuard>} />
          <Route path="/configuracoes/notificacoes" element={<OwnerRouteGuard><Placeholder title="Notificações" /></OwnerRouteGuard>} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

const RouteAuthProvider = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  React.useEffect(syncSupabaseMode, [location.pathname]);
  return <AuthProvider demoRoute={location.pathname}>{children}</AuthProvider>;
};

const RoutePublicClientProvider = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  if (isDemoMode()) return <DemoPublicClientProvider key={location.pathname.split('/')[2] || 'barber'}>{children}</DemoPublicClientProvider>;
  return <PublicClientProvider>{children}</PublicClientProvider>;
};

const ProductionExtras = () => {
  useLocation();
  if (isDemoMode()) return null;
  return <><DynamicBranding /><MarketingConsent /><UpdatePrompt /><ActivationBanner /><WhatsAppHandoffHost /><DevBugButton /></>;
};

const App: React.FC = () => {
  React.useEffect(() => {
    // Detectar hardware limitado e desativar animações infinitas
    const isLowEndDevice = navigator.hardwareConcurrency <= 4;
    // Aplicar classe no root para override de animações
    if (isLowEndDevice) {
      document.documentElement.classList.add('low-end-device');
    }
  }, []);

  // useTransitions={false}: no RR7 o HashRouter aplica startTransition
  // nas mudanças de location. Em rotas pesadas (Agenda) a transição fica “starved”
  // — o hash muda, mas o Outlet continua na página anterior até F5.
  return (
    <HashRouter useTransitions={false}>
      <HashRouterSync />
      <DesignSystemProvider>
        <RouteAuthProvider>
          <ToastProvider>

            <RoutePublicClientProvider>
              <AlertsProvider>
                  <AppRoutes />
                  <ProductionExtras />
              </AlertsProvider>
            </RoutePublicClientProvider>
          </ToastProvider>
        </RouteAuthProvider>
      </DesignSystemProvider>
    </HashRouter>
  );
};

export default App;
