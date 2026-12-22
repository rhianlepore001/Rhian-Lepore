import { z } from 'zod';
import { supabase } from '@/lib/supabase';

export const discoveryLabels = {
    google: 'Google / Maps',
    instagram: 'Instagram',
    facebook: 'Facebook',
    referral: 'Indicação',
    passing: 'Passei em frente',
    other: 'Outro',
};

export type VisitTarget = { appointmentId: string; token?: never } | { token: string; appointmentId?: never };
export type Discovery = keyof typeof discoveryLabels;

export async function recordVisit(target: VisitTarget, first: boolean, source: Discovery | null) {
    const { data, error } = await supabase.rpc('record_presence_visit', {
        p_token: target.token ?? null,
        p_appointment_id: target.appointmentId ?? null,
        p_kind: first ? 'first' : 'returning',
        p_source: first ? source : null,
    });
    if (error) throw error;
    return z.boolean().parse(data);
}

export async function canRecordVisit(appointmentId: string) {
    const { data, error } = await supabase.rpc('presence_can_record', { p_appointment_id: appointmentId });
    return !error && data === true;
}

const count = z.number().int().nonnegative();
const results = z.object({
    action: z.enum(['booking', 'visit', 'whatsapp']).default('booking'),
    total: count,
    linked: count,
    linked_first: count.optional(),
    bookings: count,
    completed: count,
    first: count,
    returning: count,
    conflicts: count,
    paid: count,
    revenue: z.number().nonnegative().nullable(),
    links: z.record(z.string(), count),
    declared: z.record(z.string(), count),
    review_configured: z.boolean(),
});

export async function loadPresenceResults() {
    const { data, error } = await supabase.rpc('presence_results');
    if (error) throw error;
    return results.parse(data);
}
