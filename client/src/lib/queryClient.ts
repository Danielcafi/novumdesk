import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

function getAuthHeader() {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

// Get the current organization subdomain from URL path
function getOrgSubdomainFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  
  const pathname = window.location.pathname;
  if (pathname.startsWith('/org/')) {
    const pathParts = pathname.split('/');
    if (pathParts.length >= 3) {
      return pathParts[2];
    }
  }
  return null;
}

// Prefix API URL with organization path if we're in an org context
function getOrgPrefixedUrl(url: string): string {
  // Only prefix /api/* routes, not public routes or external URLs
  if (!url.startsWith('/api/')) return url;
  
  // Don't prefix public API routes
  if (url.startsWith('/api/public/') || url.startsWith('/api/auth/')) return url;
  
  const subdomain = getOrgSubdomainFromPath();
  if (subdomain) {
    return `/org/${subdomain}${url}`;
  }
  
  return url;
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const prefixedUrl = getOrgPrefixedUrl(url);
  
  const res = await fetch(prefixedUrl, {
    method,
    headers: {
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...getAuthHeader(),
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Build URL from query key parts (e.g., ["/api/tickets", "123"] -> "/api/tickets/123")
    const baseUrl = queryKey.filter(k => typeof k === 'string').join('/');
    const prefixedUrl = getOrgPrefixedUrl(baseUrl);
    
    const res = await fetch(prefixedUrl, {
      credentials: "include",
      headers: {
        ...getAuthHeader(),
      },
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      refetchOnMount: false, // Don't refetch when component mounts
      refetchOnReconnect: false, // Don't refetch on network reconnect
      refetchIntervalInBackground: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
