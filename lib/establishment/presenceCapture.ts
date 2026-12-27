import { isDemoMode } from '../demo/mode';

type Action = 'booking' | 'whatsapp' | 'directions';
type Source = 'google' | 'instagram' | 'qr' | 'other' | 'unknown';

export function presenceRoute() {
  const { hash, search } = window.location;
  const query = new URLSearchParams(hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '');
  const clean = new URLSearchParams(search);
  const markers = [...query.getAll('origem'), ...clean.getAll('origem')];
  const marker = markers.length === 1 ? markers[0].trim().toLowerCase() : '';
  const source: Source = marker === 'google' || marker === 'instagram' || marker === 'qr' || marker === 'other'
    ? marker : 'unknown';
  const testing = [...query.getAll('teste'), ...clean.getAll('teste')].includes('1');
  const params = new URLSearchParams();
  if (source !== 'unknown') params.set('origem', source);
  if (testing) params.set('teste', '1');
  return { source, testing, suffix: params.toString() ? '?' + params : '' };
}

export function canMeasure() {
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !isDemoMode() && !presenceRoute().testing && !privacy.globalPrivacyControl &&
    privacy.doNotTrack !== '1' && privacy.doNotTrack !== 'yes' &&
    typeof globalThis.crypto?.randomUUID === 'function' &&
    Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

async function postEvent(body: string, signal: AbortSignal): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/record_presence_event';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal.aborted || !canMeasure()) return false;
    try {
      const response = await fetch(url, {
        method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        keepalive: true, signal, body,
        headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
      });
      if (response.status >= 500) continue;
      return response.ok && await response.json() === true;
    } catch {
      if (signal.aborted) return false;
    }
  }
  return false;
}

export function startPageMeasurement(slug: string, source: Source, signal: AbortSignal) {
  const view = crypto.randomUUID();
  const started = Date.now();
  const actions = new Set<Action>();
  const submit = (kind: Action | 'view', active: AbortSignal) =>
    postEvent(JSON.stringify({ p_slug: slug, p_view: view, p_kind: kind, p_source: source }), active);
  const ready = submit('view', signal);
  return (action: Action, active: AbortSignal) => {
    if (actions.has(action) || Date.now() - started >= 3_600_000) return;
    actions.add(action);
    void ready.then(accepted => {
      if (accepted) return submit(action, active);
    });
  };
}
