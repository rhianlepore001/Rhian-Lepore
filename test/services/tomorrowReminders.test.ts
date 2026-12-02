import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }));

import { listTomorrowAppointmentReminders, markAppointmentWhatsAppReminder, markAppointmentWhatsAppReminderKeepalive } from '@/services/tomorrowReminders';

const mark = {
  appointment_id: 'apt-1',
  reminded_at: '2026-12-01T23:00:00.000Z',
  reminded_by: 'owner-1',
  last_sent_at: '2026-12-01T23:00:00.000Z',
  last_sent_by: 'owner-1',
};

describe('serviço de lembretes de amanhã', () => {
  beforeEach(() => rpc.mockReset());

  it('some da agenda se a função ainda não foi publicada', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
    await expect(listTomorrowAppointmentReminders()).resolves.toBeNull();
  });

  it('some da agenda quando a RPC retorna null sem erro', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(listTomorrowAppointmentReminders()).resolves.toBeNull();
  });

  it('propaga falha real da lista', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'XX000', message: 'db down' } });
    await expect(listTomorrowAppointmentReminders()).rejects.toMatchObject({ code: 'XX000' });
  });

  it('lê a marca devolvida como lista ou objeto e recusa resposta vazia', async () => {
    rpc.mockResolvedValueOnce({ data: [mark], error: null });
    await expect(markAppointmentWhatsAppReminder('apt-1')).resolves.toMatchObject({ appointment_id: 'apt-1' });
    rpc.mockResolvedValueOnce({ data: mark, error: null });
    await expect(markAppointmentWhatsAppReminder('apt-1')).resolves.toMatchObject({ reminded_by: 'owner-1' });
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await expect(markAppointmentWhatsAppReminder('apt-1')).rejects.toThrow('reminder_not_saved');
  });

  it('grava o lembrete com keepalive antes de sair da página', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test');
    localStorage.setItem('sb-example-auth-token', JSON.stringify({ access_token: 'session-token' }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(markAppointmentWhatsAppReminderKeepalive('apt-1')).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.supabase.co/rest/v1/rpc/mark_appointment_whatsapp_reminder',
      expect.objectContaining({
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ p_appointment_id: 'apt-1' }),
      }),
    );
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer session-token');
    expect(headers.apikey).toBe('anon-test');
  });

  it('avisa quando o keepalive não grava', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-test');
    localStorage.setItem('sb-example-auth-token', JSON.stringify({ access_token: 'session-token' }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    await expect(markAppointmentWhatsAppReminderKeepalive('apt-1')).resolves.toBe(false);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(markAppointmentWhatsAppReminderKeepalive('apt-1')).resolves.toBe(false);
    localStorage.removeItem('sb-example-auth-token');
    await expect(markAppointmentWhatsAppReminderKeepalive('apt-1')).resolves.toBe(false);
  });
});
