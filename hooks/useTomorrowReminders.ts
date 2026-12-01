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
  const { companyId, fullName } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = tomorrowRemindersKey(companyId);
  const query = useQuery({
    queryKey,
    queryFn: listTomorrowAppointmentReminders,
    enabled: !!companyId,
    retry: false,
    staleTime: 30_000,
  });

  const rememberLocally = (appointmentId: string) => {
    const previous = queryClient.getQueryData<TomorrowReminderRow[] | null>(queryKey);
    const now = new Date().toISOString();
    queryClient.setQueryData<TomorrowReminderRow[] | null>(queryKey, (rows) => {
      if (!Array.isArray(rows)) return rows;
      return rows.map((row) => {
        if (row.appointment_id !== appointmentId) return row;
        if (row.reminded_at) return { ...row, last_sent_at: now };
        return {
          ...row,
          reminded_at: now,
          last_sent_at: now,
          reminded_by_name: fullName?.trim() || row.reminded_by_name || null,
        };
      });
    });
    return () => {
      queryClient.setQueryData(queryKey, previous);
    };
  };

  const mark = useMutation({
    mutationFn: markAppointmentWhatsAppReminder,
    onMutate: async (appointmentId: string) => {
      await queryClient.cancelQueries({ queryKey });
      return { rollback: rememberLocally(appointmentId) };
    },
    onError: (_error, _appointmentId, context) => {
      context?.rollback();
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
              reminded_by_name: row.reminded_by_name,
            }
            : row
        )),
      );
    },
  });

  const confirmSaved = () => {
    void queryClient.invalidateQueries({ queryKey });
  };

  return { ...query, mark, rememberLocally, confirmSaved };
}
