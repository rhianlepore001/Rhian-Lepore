import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import * as dashboardService from '../services/dashboard';

export function useStaffEarnings() {
    const { teamMemberId } = useAuth();

    const isEnabled = !!teamMemberId;

    const query = useQuery({
        queryKey: ['staff', 'earnings', 'unpaidCommissions', teamMemberId],
        queryFn: async (): Promise<number> => {
            if (!teamMemberId) return 0;
            return dashboardService.fetchStaffUnpaidCommissions(teamMemberId);
        },
        enabled: isEnabled,
        staleTime: 30 * 1000, // 30s
    });

    return {
        earnings: query.data ?? 0,
        loading: query.isLoading,
        query,
    };
}
