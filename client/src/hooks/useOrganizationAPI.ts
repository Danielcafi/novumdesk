import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useOrganization } from '@/contexts/OrganizationContext';
import { apiRequest } from '@/lib/queryClient';

/**
 * Hook for making organization-specific API calls
 * Automatically handles organization context and URL routing
 */
export function useOrganizationAPI() {
  const { organization, getOrganizationUrl } = useOrganization();
  const queryClient = useQueryClient();

  // Get the appropriate API endpoint based on organization context
  const getAPIEndpoint = (endpoint: string) => {
    if (!organization) return endpoint;
    
    // Check if we're currently accessing via organization-specific URL
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const isOrgSpecific = currentPath.startsWith('/org/') || 
      (typeof window !== 'undefined' && window.location.hostname.includes(organization.subdomain));
    
    if (isOrgSpecific) {
      // Use organization-specific endpoints
      return `/org/${organization.subdomain}${endpoint}`;
    }
    
    // Otherwise, use regular endpoints
    return endpoint;
  };

  // Organization-specific query hook
  const useOrganizationQuery = <T = any>(
    endpoint: string,
    options?: {
      enabled?: boolean;
      staleTime?: number;
      retry?: boolean | number;
    }
  ) => {
    const apiEndpoint = getAPIEndpoint(endpoint);
    
    return useQuery<T>({
      queryKey: [apiEndpoint],
      enabled: options?.enabled !== false && !!organization,
      staleTime: options?.staleTime,
      retry: options?.retry,
    });
  };

  // Organization-specific mutation hook
  const useOrganizationMutation = <TData = any, TVariables = any>(
    endpoint: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST',
    options?: {
      onSuccess?: (data: TData) => void;
      onError?: (error: Error) => void;
      invalidateQueries?: string[];
    }
  ) => {
    const apiEndpoint = getAPIEndpoint(endpoint);
    
    return useMutation<TData, Error, TVariables>({
      mutationFn: async (variables: TVariables) => {
        return await apiRequest(method, apiEndpoint, variables);
      },
      onSuccess: (data) => {
        // Invalidate related queries
        if (options?.invalidateQueries) {
          options.invalidateQueries.forEach(queryKey => {
            queryClient.invalidateQueries({ queryKey: [queryKey] });
          });
        }
        
        // Call custom success handler
        if (options?.onSuccess) {
          options.onSuccess(data);
        }
      },
      onError: options?.onError,
    });
  };

  return {
    organization,
    getAPIEndpoint,
    useOrganizationQuery,
    useOrganizationMutation,
    isOrganizationSpecific: !!organization && (
      typeof window !== 'undefined' && (
        window.location.pathname.startsWith('/org/') || 
        window.location.hostname.includes(organization.subdomain)
      )
    )
  };
}

// Convenience hooks for common organization operations
export function useOrganizationDashboard() {
  const { useOrganizationQuery } = useOrganizationAPI();
  
  return useOrganizationQuery('/dashboard/stats', {
    staleTime: 30000, // 30 seconds
  });
}

export function useOrganizationTickets() {
  const { useOrganizationQuery } = useOrganizationAPI();
  
  return useOrganizationQuery('/tickets', {
    staleTime: 10000, // 10 seconds
  });
}

export function useOrganizationTeam() {
  const { useOrganizationQuery } = useOrganizationAPI();
  
  return useOrganizationQuery('/team/members', {
    staleTime: 60000, // 1 minute
  });
}

export function useOrganizationContext() {
  const { useOrganizationQuery } = useOrganizationAPI();
  
  return useOrganizationQuery('/api/org/context', {
    staleTime: 300000, // 5 minutes
  });
}
