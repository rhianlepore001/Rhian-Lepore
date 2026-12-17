import { useEffect, useMemo, useState } from 'react';
import { fetchRescheduleOccupancy } from '../utils/rescheduleOccupancy';
import type { OccupyingAppointment } from '../utils/agendaBlockRange';

type Request = Parameters<typeof fetchRescheduleOccupancy>[0];

export function useSlotOccupancy(enabled: boolean, {
  companyId, professionalId, dateStr, timeZone, ignorePublicBookingId,
}: Request) {
  const [revision, setRevision] = useState(0);
  const request = useMemo(() => enabled && companyId && professionalId
    ? { input: { companyId, professionalId, dateStr, timeZone, ignorePublicBookingId }, revision }
    : null, [enabled, companyId, professionalId, dateStr, timeZone, ignorePublicBookingId, revision]);
  const [result, setResult] = useState<{ request: typeof request; rows: OccupyingAppointment[] | null }>();

  useEffect(() => {
    if (!request) return;
    let active = true;
    fetchRescheduleOccupancy(request.input).then(
      rows => { if (active) setResult({ request, rows }); },
      () => { if (active) setResult({ request, rows: null }); },
    );
    return () => { active = false; };
  }, [request]);

  const rows = result?.request === request ? result?.rows : undefined;
  return {
    appointments: rows ?? [],
    loading: !!request && rows === undefined,
    failed: rows === null,
    retry: () => setRevision(value => value + 1),
  };
}
