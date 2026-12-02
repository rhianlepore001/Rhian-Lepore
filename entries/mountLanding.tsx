import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { AuthProvider } from '../contexts/AuthContext';
import { HashRouterSync } from '../components/HashRouterSync';
import { MarketingConsent } from '../components/MarketingConsent';
import { Landing } from '../pages/Landing';
import { captureFirstTouch } from '../lib/signupAttribution';

export function mountLanding(element: HTMLElement) {
  captureFirstTouch();
  const root = createRoot(element);
  root.render(
    <React.StrictMode>
      <HashRouter unstable_useTransitions={false}>
        <HashRouterSync />
        <AuthProvider>
          <Landing />
          <MarketingConsent />
        </AuthProvider>
      </HashRouter>
    </React.StrictMode>,
  );
  return () => root.unmount();
}
