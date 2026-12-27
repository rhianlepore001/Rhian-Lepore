export const productionOrigin = 'https://lcqwrngscsziysyfhpfj.supabase.co';
export const stagingOrigin = 'https://uiprvnhhkpacqvtofstq.supabase.co';
export const officialHosts = ['www.agendixstudio.com', 'agendixstudio.com'];

export function resolveSupabaseOrigin(url?: string) {
  const origin = url?.replace(/\/$/, '');
  return origin === productionOrigin || origin === stagingOrigin ? origin : null;
}

export function isManagedProject(url?: string) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.replace(/\.+$/, '');
    return resolveSupabaseOrigin('https://' + host) !== null;
  } catch {
    return false;
  }
}

export function publicationOrigin(project: string, configured?: string) {
  if (resolveSupabaseOrigin(project) !== productionOrigin) return null;
  const origin = configured === undefined ? 'https://www.agendixstudio.com' : configured.replace(/\/$/, '');
  return officialHosts.some(host => origin === 'https://' + host) ? origin : null;
}

export function acceptsBrowserHost(host: string, url?: string) {
  const project = resolveSupabaseOrigin(url);
  if (officialHosts.includes(host)) return project === productionOrigin;
  if (host.endsWith('.vercel.app')) return project === stagingOrigin;
  return !isManagedProject(url) || project === stagingOrigin;
}
