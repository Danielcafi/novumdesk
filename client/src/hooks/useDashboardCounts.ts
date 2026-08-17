import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function useDashboardCounts() {
  return useQuery({
    queryKey: ['dashboard-counts'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/dashboard/counts');
      const data = await response.json();
      return data;
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}
