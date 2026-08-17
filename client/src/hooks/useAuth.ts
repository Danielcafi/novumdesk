import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export function useAuth() {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const { data: user, isLoading, error } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
    staleTime: 0, // Always refetch to get fresh auth state
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      const response = await fetch('/api/auth/user', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      
      if (response.status === 401) {
        // Return null for unauthenticated users instead of throwing
        return null;
      }
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return response.json();
    },
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password, redirectTo }: { email: string; password: string; redirectTo?: string }) => {
      const response = await apiRequest('POST', '/api/auth/login', { email, password });
      const body = await response.json();
      if (body?.token) {
        localStorage.setItem('auth_token', body.token);
      }
      return { ...body, redirectTo };
    },
    onSuccess: async (data) => {
      // Invalidate and refetch user data
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      // If there's a redirect path, use it (e.g., for invite acceptance)
      if (data.redirectTo) {
        setLocation(data.redirectTo);
        return;
      }
      
      // Otherwise, fetch user to check number of organizations
      try {
        const userResponse = await apiRequest('GET', '/api/auth/user');
        const userData = await userResponse.json();
        const orgs = userData?.organizations || [];
        
        // If user has multiple organizations or none, redirect to organizations page
        if (orgs.length !== 1) {
          setLocation('/organizations');
        } else {
          // Single organization - redirect to dashboard
          setLocation('/');
        }
      } catch (error) {
        // Fallback to dashboard if user fetch fails
        setLocation('/');
      }
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (signupData: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      organizationName?: string;
      invitationToken?: string;
    }) => {
      const response = await apiRequest('POST', '/api/auth/signup', signupData);
      const body = await response.json();
      if (body?.token) {
        localStorage.setItem('auth_token', body.token);
      }
      return body;
    },
    onSuccess: () => {
      // Invalidate and refetch user data
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      // Redirect to organizations page to select which org to enter
      setLocation('/organizations');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', '/api/auth/logout');
    },
    onSuccess: () => {
      // Clear all cached data and redirect to login
      queryClient.clear();
      localStorage.removeItem('auth_token');
      // Invalidate auth query to ensure fresh state
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Logged out successfully",
        description: "You have been logged out of your account.",
      });
      // Force redirect to login page
      setTimeout(() => {
        setLocation('/login');
      }, 100);
    },
    onError: (error) => {
      console.error('Logout error:', error);
      // Even if logout fails on server, clear local data and redirect
      queryClient.clear();
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      toast({
        title: "Logged out",
        description: "You have been logged out locally.",
        variant: "destructive",
      });
      setLocation('/login');
    },
  });

  const login = async (email: string, password: string) => {
    try {
      await loginMutation.mutateAsync({ email, password });
    } catch (error) {
      throw error;
    }
  };

  const signup = async (signupData: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    organizationName: string;
  }) => {
    try {
      await signupMutation.mutateAsync(signupData);
    } catch (error) {
      throw error;
    }
  };

  const logout = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch (error) {
      console.error('Logout failed:', error);
      // Force logout even if server request fails
      queryClient.clear();
      setLocation('/login');
    }
  };

  return {
    user,
    isLoading: isLoading || loginMutation.isPending || signupMutation.isPending || logoutMutation.isPending,
    isAuthenticated: !!user,
    error: error || loginMutation.error || signupMutation.error,
    login,
    signup,
    logout,
  };
}
