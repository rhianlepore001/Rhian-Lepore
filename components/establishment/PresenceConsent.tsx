import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { canMeasure, presenceRoute, startPageMeasurement } from '../../lib/establishment/presenceCapture';

type Measurement = ReturnType<typeof startPageMeasurement>;
type Choice = 'hidden' | 'pending' | 'allowed' | 'denied';

export function usePresenceConsent(enabled: boolean, slug: string, onPrivacy: () => void) {
  const [choice, setChoice] = useState<Choice>('hidden');
  const measurement = useRef<Measurement | null>(null);
  const active = useRef<AbortController | null>(null);

  useLayoutEffect(() => {
    if (!enabled || !canMeasure()) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session && (event === 'INITIAL_SESSION' || event === 'SIGNED_OUT')) {
        setChoice('pending');
      } else {
        active.current?.abort();
        setChoice('hidden');
      }
    });
    return () => data.subscription.unsubscribe();
  }, [enabled, slug]);

  useEffect(() => {
    if (!enabled || choice !== 'allowed') return;
    const controller = new AbortController();
    active.current = controller;
    const begin = () => {
      if (document.visibilityState !== 'visible' || controller.signal.aborted || !canMeasure()) return;
      measurement.current ??= startPageMeasurement(slug, presenceRoute().source, controller.signal);
    };
    begin();
    document.addEventListener('visibilitychange', begin);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', begin);
    };
  }, [choice, enabled, slug]);

  const record = (action: Parameters<Measurement>[0]) => {
    const signal = active.current?.signal;
    if (choice === 'allowed' && signal && !signal.aborted && document.visibilityState === 'visible' && canMeasure()) {
      measurement.current?.(action, signal);
    }
  };

  const prompt = enabled && choice !== 'hidden' && (
    <section className="es-measure" aria-label="Estatísticas do site">
      {choice === 'pending' ? (
        <>
          <p>Para melhorar o site, podemos contar esta abertura, o canal do link e os cliques em agendar, WhatsApp e rota? Sem identificar você.</p>
          <div>
            <button type="button" onClick={() => setChoice('allowed')}>Permitir</button>
            <button type="button" onClick={() => setChoice('denied')}>Recusar</button>
            <button type="button" onClick={onPrivacy}>Saiba mais</button>
          </div>
        </>
      ) : (
        <div>
          <span role="status">Estatísticas {choice === 'allowed' ? 'permitidas' : 'desativadas'}</span>
          {choice === 'allowed'
            ? <button type="button" onClick={() => setChoice('denied')}>Revogar</button>
            : <button type="button" onClick={() => setChoice('pending')}>Alterar escolha</button>}
        </div>
      )}
    </section>
  );
  return { prompt, record };
}
