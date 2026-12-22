import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { canRecordVisit, discoveryLabels, recordVisit, type Discovery, type VisitTarget } from '@/services/presence';

const chip =
    'min-h-11 rounded-xl border border-theme-border bg-theme-surface px-3 py-2 text-sm font-medium text-theme-text disabled:opacity-60';

export function VisitQuestion({ target }: { target: VisitTarget }) {
    const staff = Boolean(target.appointmentId);
    const [first, setFirst] = useState(staff);
    const response = useMutation({
        mutationFn: ({ isFirst, source }: { isFirst: boolean; source: Discovery | null }) =>
            recordVisit(target, isFirst, source),
    });
    if (response.isSuccess)
        return (
            <p role="status" className="text-sm text-theme-textSecondary">
                {response.data ? 'Resposta registrada.' : 'Já havia uma resposta. Ela foi mantida.'}
            </p>
        );
    return (
        <fieldset disabled={response.isPending} className="min-w-0 space-y-2">
            <legend className="text-sm font-semibold text-theme-text">
                {staff
                    ? 'Primeira visita? Toque na origem se souber.'
                    : first
                      ? 'Como conheceu a casa?'
                      : 'Foi sua primeira visita?'}
            </legend>
            <div className="flex flex-wrap gap-2">
                {first ? (
                    <>
                        {(Object.keys(discoveryLabels) as Discovery[]).map((source) => (
                            <button
                                key={source}
                                type="button"
                                className={chip}
                                onClick={() => response.mutate({ isFirst: true, source })}
                            >
                                {staff && source === 'passing' ? 'Passou em frente' : discoveryLabels[source]}
                            </button>
                        ))}
                        <button
                            type="button"
                            className={chip}
                            onClick={() => response.mutate({ isFirst: true, source: null })}
                        >
                            {staff ? 'Primeira visita sem origem' : 'Não informado'}
                        </button>
                    </>
                ) : (
                    <button type="button" className={chip} onClick={() => setFirst(true)}>
                        Primeira visita
                    </button>
                )}
                {(!first || staff) && (
                    <button
                        type="button"
                        className={chip}
                        onClick={() => response.mutate({ isFirst: false, source: null })}
                    >
                        {staff ? 'Já é cliente' : 'Já sou cliente'}
                    </button>
                )}
                {first && !staff && (
                    <button type="button" className={chip} onClick={() => setFirst(false)}>
                        Voltar
                    </button>
                )}
            </div>
            <p className="text-xs leading-relaxed text-theme-textSecondary">
                {staff
                    ? 'Se não souber se é a primeira visita, feche sem marcar. O convite funciona mesmo assim.'
                    : 'Opcional. A resposta fica com a casa e ajuda a entender como as pessoas chegam.'}
            </p>
            {response.isError && <p role="alert">Não foi possível registrar. Tente novamente.</p>}
        </fieldset>
    );
}

export function StaffVisitQuestion({ appointmentId }: { appointmentId: string }) {
    const available = useQuery({
        queryKey: ['presence-can-record', appointmentId],
        queryFn: () => canRecordVisit(appointmentId),
        retry: false,
        gcTime: 0,
    });
    if (!available.data) return null;
    return (
        <details>
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-theme-text">
                Origem do cliente (opcional)
            </summary>
            <VisitQuestion target={{ appointmentId }} />
        </details>
    );
}
