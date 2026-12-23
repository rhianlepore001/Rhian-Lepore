(() => {
  const script = document.currentScript;
  const target = script && script.getAttribute('data-site-target');
  if (!target || !/^\/#\/site\/[a-z0-9][a-z0-9_%-]*(\/servico\/[a-z0-9_%-]+)?$/i.test(target)) return;
  const query = new URLSearchParams(window.location.search);
  const markers = query.getAll('origem');
  const source = markers.length === 1 ? markers[0].trim().toLowerCase() : '';
  const params = new URLSearchParams();
  if (['google', 'instagram', 'qr', 'other'].includes(source)) params.set('origem', source);
  if (query.getAll('teste').includes('1')) params.set('teste', '1');
  const next = new URL(params.toString() ? `${target}?${params}` : target, window.location.origin);
  if (next.origin !== window.location.origin) return;
  window.location.replace(next.href);
})();
