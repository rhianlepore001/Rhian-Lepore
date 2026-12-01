import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  listTomorrowAppointmentReminders,
  markAppointmentWhatsAppReminder,
  type TomorrowReminderRow,
} from '@/services/tomorrowReminders';

export function tomorrowRemindersKey(companyId: string | null | undefined) {
  return ['tomorrow-reminders', companyId] as const;
}

export function useTomorrowReminders() {
  const { companyId } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = tomorrowRemindersKey(companyId);
  const query = useQuery({
    queryKey,
    queryFn: listTomorrowAppointmentReminders,
    enabled: !!companyId,
    retry: false,
    staleTime: 30_000,
  });

  const mark = useMutation({
    mutationFn: markAppointmentWhatsAppReminder,
    onMutate: async (appointmentId: string) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TomorrowReminderRow[]>(queryKey);
      const now = new Date().toISOString();
      queryClient.setQueryData<TomorrowReminderRow[]>(queryKey, (rows) =>
        (rows ?? []).map((row) => (
          row.appointment_id === appointmentId && !row.reminded_at
            ? { ...row, reminded_at: now, last_sent_at: now }
            : row
        )),
      );
      return { previous };
    },
    onError: (_error, _appointmentId, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<TomorrowReminderRow[]>(queryKey, (rows) =>
        (rows ?? []).map((row) => (
          row.appointment_id === saved.appointment_id
            ? {
              ...row,
              reminded_at: saved.reminded_at,
              reminded_by: saved.reminded_by,
              last_sent_at: saved.last_sent_at,
            }
            : row
        )),
      );
    },
  });

  return { ...query, mark };
}
