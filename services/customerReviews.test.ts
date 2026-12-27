import { expect, it, vi } from 'vitest';
import { fetchCustomerReviewInvite } from './customerReviews';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { rpc } }));

it.each(['ready', 'pending', 'reviewed', 'unavailable'])(
    'preserva convite do Core sem Google em %s',
    async (status) => {
        rpc.mockResolvedValueOnce({ data: { status } });
        await expect(fetchCustomerReviewInvite('synthetic')).resolves.toEqual({ status });
    },
);
it('descarta um destino não aprovado sem bloquear o AgendiX', async () => {
    rpc.mockResolvedValueOnce({
        data: { status: 'ready', presence: true, google_review_url: 'https://other.invalid/' },
    });
    expect((await fetchCustomerReviewInvite('synthetic')).google_review_url).toBeUndefined();
});

it('continua aceitando convites antigos se a nova leitura não estiver instalada', async () => {
    rpc.mockClear();
    rpc.mockResolvedValueOnce({ error: { code: 'PGRST202' } }).mockResolvedValueOnce({ data: { status: 'ready' } });
    await expect(fetchCustomerReviewInvite('synthetic')).resolves.toEqual({ status: 'ready' });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(['get_presence_invite', 'get_customer_review_invite']);
});

it('não repete a consulta de convite em erro de permissão', async () => {
    rpc.mockClear();
    rpc.mockResolvedValueOnce({ error: { code: '42501' } });
    await expect(fetchCustomerReviewInvite('synthetic')).rejects.toMatchObject({ code: '42501' });
    expect(rpc).toHaveBeenCalledOnce();
});
