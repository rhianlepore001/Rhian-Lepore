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
