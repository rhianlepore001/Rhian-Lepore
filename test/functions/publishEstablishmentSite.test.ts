import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({
  auth: { getUser: async () => ({ data: { user: { id: 'owner' } }, error: null }) },
  from: vi.fn(),
  rpc: vi.fn(),
  storage: { from: vi.fn() },
}));
vi.mock('https://esm.sh/@supabase/supabase-js@2', () => ({ createClient: () => client }));

let handler: (request: Request) => Promise<Response>;
async function loadHandler(project: string, origin?: string) {
  vi.resetModules();
  const settings: Record<string, string | undefined> = {
    SUPABASE_URL: project, PUBLIC_SITE_ORIGIN: origin, SUPABASE_SERVICE_ROLE_KEY: 'synthetic',
  };
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => settings[name] },
    serve: (callback: typeof handler) => { handler = callback; },
  });
  const entries = import.meta.glob('../../supabase/functions/publish-establishment-site/index.ts');
  await Object.values(entries)[0]();
}
beforeAll(() => loadHandler('https://lcqwrngscsziysyfhpfj.supabase.co'));
afterAll(() => vi.unstubAllGlobals());

function setup(fault?: string) {
  const success = (data: unknown) => ({ data, error: null });
  const failure = { data: null, error: { message: 'private diagnostic' } };
  const rows: Record<string, unknown> = {
    profiles: { id: 'owner', role: 'owner', business_slug: 'casa' },
    establishment_sites: fault === 'missing' ? null : {
      published: !['unpublished', 'listing'].includes(fault), presence_enabled: true, published_config: fault === 'config' ? null : {},
    },
    services: [],
    team_members: [],
  };
  client.from.mockImplementation((table: string) => {
    const result = table === fault ? failure : success(rows[table]);
    return {
      ...result, select() { return this; }, eq() { return this; }, is() { return this; },
      limit() { return this; }, maybeSingle() { return this; },
    };
  });
  client.rpc.mockResolvedValue(fault === 'sitemap' ? failure : success([]));
  const remove = vi.fn().mockResolvedValue(success([]));
  const upload = vi.fn().mockResolvedValue(success({}));
  const list = vi.fn().mockResolvedValue(fault === 'listing' ? failure : success([{ name: 'corte.html' }]));
  client.storage.from.mockReturnValue({ remove, upload, list });
  const request = (action: string) => handler(new Request('https://example.invalid', {
    method: 'POST', headers: { Authorization: 'Bearer synthetic' }, body: JSON.stringify({ action }),
  }));
  return { remove, upload, request };
}

describe('publish-establishment-site with synthetic Supabase responses', () => {
  it.each(['profiles', 'establishment_sites', 'missing', 'config', 'services', 'team_members', 'sitemap', 'listing'])(
    'preserves the previous HTML and sitemap on an unconfirmed read of %s',
    async fault => {
      const { request, remove, upload } = setup(fault);
      const response = await request('publish');
      expect(remove).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain('private diagnostic');
    },
  );

  it.each(['establishment_sites', 'services', 'team_members'])(
    'honors explicit owner unpublish without requiring %s',
    async fault => {
      const { request, remove, upload } = setup(fault);
      const response = await request('unpublish');
      expect(response.status).toBe(200);
      expect(remove.mock.calls.flat(2)).toEqual(['sites/casa.html', 'sites/casa/servico/corte.html']);
      expect(upload.mock.calls.map(([name]) => name)).toEqual(['sitemap.xml']);
    },
  );

  it('publishes a confirmed site even when no services or team members are active', async () => {
    const { request, remove, upload } = setup();
    expect((await request('publish')).status).toBe(200);
    expect(remove).not.toHaveBeenCalled();
    expect(upload.mock.calls.map(([name]) => name)).toEqual(['sites/casa.html', 'sitemap.xml']);
  });

  it('rejects explicit removal if the owner profile cannot be read', async () => {
    const { request, remove, upload } = setup('profiles');
    expect((await request('unpublish')).status).toBe(503);
    expect(remove).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('removes the homepage on explicit unpublish even if listing services fails', async () => {
    const { request, remove, upload } = setup('listing');
    expect((await request('unpublish')).status).toBe(503);
    expect(remove).toHaveBeenCalledWith(['sites/casa.html']);
    expect(upload).not.toHaveBeenCalled();
  });

  it('keeps cleanup on a confirmed unpublished site', async () => {
    const { request, remove } = setup('unpublished');
    expect((await request('publish')).status).toBe(200);
    expect(remove).toHaveBeenCalled();
  });

  it('does not replace the sitemap with empty data when the owner explicitly unpublishes', async () => {
    const { request, remove, upload } = setup('sitemap');
    expect((await request('unpublish')).status).toBe(503);
    expect(remove).toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });
});

describe('isolamento da publicação Edge', () => {
  it.each([
    ['https://uiprvnhhkpacqvtofstq.supabase.co', undefined],
    ['https://uiprvnhhkpacqvtofstq.supabase.co', 'https://www.agendixstudio.com'],
    ['https://lcqwrngscsziysyfhpfj.supabase.co', 'https://preview.vercel.app'],
    ['https://example.invalid', undefined],
  ])('recusa upload e remoção fora do par oficial %#', async (project, origin) => {
    await loadHandler(project, origin);
    vi.clearAllMocks();
    const { request, remove, upload } = setup();
    for (const action of ['publish', 'unpublish']) {
      expect((await request(action)).status).toBe(503);
    }
    expect(client.from).not.toHaveBeenCalled();
    expect(client.rpc).not.toHaveBeenCalled();
    expect(client.storage.from).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });
});
