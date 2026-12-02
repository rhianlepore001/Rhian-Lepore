import { supabase } from '@/lib/supabase';
import { isMissingRpcError } from '@/utils/supabaseRpc';

export interface TomorrowReminderRow {
  appointment_id: string;
  appointment_time: string;
  status: string;
  client_name: string;
  client_phone: string | null;
  dependent_id: string | null;
  attendee_name: string | null;
  service: string | null;
  professional_id: string | null;
  professional_name: string | null;
  reminded_at: string | null;
  reminded_by: string | null;
  reminded_by_name?: string | null;
  last_sent_at: string | null;
}

export interface TomorrowReminderMark {
  appointment_id: string;
  reminded_at: string;
  reminded_by: string;
  last_sent_at: string;
  last_sent_by: string;
}

function rowsFrom(data: unknown): TomorrowReminderRow[] {
  return Array.isArray(data) ? data as TomorrowReminderRow[] : [];
}

function markFrom(data: unknown): TomorrowReminderMark | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') return null;
  const mark = row as Partial<TomorrowReminderMark>;
  if (!mark.appointment_id || !mark.reminded_at) return null;
  return mark as TomorrowReminderMark;
}

export async function listTomorrowAppointmentReminders(): Promise<TomorrowReminderRow[] | null> {
  const { data, error } = await supabase.rpc('list_tomorrow_appointment_reminders');
  if (error) {
    if (isMissingRpcError(error)) return null;
    throw error;
  }
  if (data === null) return null;
  return rowsFrom(data);
}

function storedAccessToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) return null;
  let ref = '';
  try {
    ref = new URL(supabaseUrl).hostname.split('.')[0] ?? '';
  } catch {
    return null;
  }
  if (!ref) return null;
  const raw = localStorage.getItem(`sb-${ref}-auth-token`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { access_token?: string };
    return parsed.access_token || null;
  } catch {
    return null;
  }
}

/** Disparo que sobrevive à troca de página no iPhone. Devolve false se não gravou. */
export async function markAppointmentWhatsAppReminderKeepalive(appointmentId: string): Promise<boolean> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const token = storedAccessToken();
  if (!supabaseUrl || !anonKey || !token) return false;
  try {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/mark_appointment_whatsapp_reminder`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_appointment_id: appointmentId }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function markAppointmentWhatsAppReminder(appointmentId: string): Promise<TomorrowReminderMark> {
  const { data, error } = await supabase.rpc('mark_appointment_whatsapp_reminder', {
    p_appointment_id: appointmentId,
  });
  if (error) throw error;
  const mark = markFrom(data);
  if (!mark) throw new Error('reminder_not_saved');
  return mark;
}
