import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { StaffVisitQuestion, VisitQuestion } from './VisitQuestion';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }));

function mount(appointmentId?: string) {
    rpc.mockReset().mockResolvedValue({ data: true });
    render(
        <QueryClientProvider client={new QueryClient()}>
            {appointmentId ? (
                <StaffVisitQuestion appointmentId={appointmentId} />
            ) : (
                <VisitQuestion target={{ token: 'test-token' }} />
            )}
        </QueryClientProvider>,
    );
}

it('registra a origem em um toque sem criar convite ou pedir dados de contato', async () => {
    mount('test-visit');
    await screen.findByText('Origem do cliente (opcional)');
    fireEvent.click(screen.getByText('Origem do cliente (opcional)'));
    fireEvent.click(screen.getByText('Indicação'));
    expect(await screen.findByText('Resposta registrada.')).toBeInTheDocument();
    expect(rpc.mock.calls).toEqual([
        ['presence_can_record', { p_appointment_id: 'test-visit' }],
        [
            'record_presence_visit',
            { p_appointment_id: 'test-visit', p_token: null, p_kind: 'first', p_source: 'referral' },
        ],
    ]);
});

it('não grava ao abrir e mantém a resposta anterior de quem já é cliente', async () => {
    mount();
    expect(screen.queryByText('Indicação')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: false });
    fireEvent.click(screen.getByText('Já sou cliente'));
    await waitFor(() =>
        expect(rpc).toHaveBeenCalledWith('record_presence_visit', {
            p_appointment_id: null,
            p_token: 'test-token',
            p_kind: 'returning',
            p_source: null,
        }),
    );
    expect(await screen.findByText(/foi mantida/)).toBeInTheDocument();
});
