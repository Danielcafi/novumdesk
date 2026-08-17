import React, { createContext, useContext, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';

interface Organization {
  id: string;
  name: string;
  subdomain: string;
  organizationKey: string;
  logoUrl?: string;
  primaryColor: string;
  emailFrom?: string;
  createdAt: string;
  updatedAt: string;
}

interface OrganizationContextData {
  organization: Organization;
  userRole: string;
  isPublicAccess: boolean;
  accessMethod: 'organization-specific' | 'legacy';
}

interface OrganizationContextType {
  organization: Organization | null;
  userRole: string | null;
  isPublicAccess: boolean;
  accessMethod: 'organization-specific' | 'legacy' | null;
  isLoading: boolean;
  error: Error | null;
  switchToOrganization: (subdomain: string) => void;
  getOrganizationUrl: (path?: string) => string;
}

const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

interface OrganizationProviderProps {
  children: React.ReactNode;
}

export function OrganizationProvider({ children }: OrganizationProviderProps) {
  const { isAuthenticated } = useAuth();
  const [location] = useLocation();
  const [currentSubdomain, setCurrentSubdomain] = useState<string | null>(null);

  // Extract organization info from URL or context
  const getCurrentSubdomain = () => {
    if (typeof window === 'undefined') return null;
    
    const hostname = window.location.hostname;
    const pathname = location; // Use wouter's location instead of window.location.pathname
    
    // Check for subdomain access (e.g., acme.novumdesk.com)
    if (hostname.includes('.') && !hostname.includes('localhost') && !hostname.includes('127.0.0.1')) {
      const subdomain = hostname.split('.')[0];
      if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
        return subdomain;
      }
    }
    
    // Check for path-based access (e.g., /org/acme/dashboard)
    if (pathname.startsWith('/org/')) {
      const pathParts = pathname.split('/');
      if (pathParts.length >= 3) {
        return pathParts[2];
      }
    }
    
    return null;
  };

  // Update subdomain when URL changes
  useEffect(() => {
    const subdomain = getCurrentSubdomain();
    setCurrentSubdomain(subdomain);
  }, [location, typeof window !== 'undefined' ? window.location.hostname : null]);

  // Get organization context from the server
  // Include subdomain in query key so it refetches when subdomain changes
  const { 
    data: orgContext, 
    isLoading, 
    error,
    refetch 
  } = useQuery<OrganizationContextData>({
    queryKey: ['organization-context', currentSubdomain],
    queryFn: async () => {
      // Construct the proper API URL based on subdomain
      let apiUrl = '/api/organization';
      
      // If we have a subdomain from the URL path, use path-based API routing
      if (currentSubdomain) {
        apiUrl = `/org/${currentSubdomain}/api/organization`;
      }
      
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const res = await fetch(apiUrl, {
        credentials: 'include',
        headers,
      });
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`${res.status}: ${text}`);
      }
      
      return res.json();
    },
    enabled: isAuthenticated,
    retry: false,
    staleTime: 0, // Always refetch when query key changes
    refetchOnWindowFocus: false,
    refetchOnMount: true, // Refetch when component mounts with new subdomain
    refetchOnReconnect: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
  });

  // Switch to a different organization
  const switchToOrganization = (subdomain: string) => {
    if (typeof window === 'undefined') return;
    
    const currentHost = window.location.hostname;
    let currentPath = window.location.pathname;
    
    // Determine if we're on the main app domain
    const isMainAppDomain = currentHost === 'app.novumdesk.com' || 
                           currentHost === 'novumdesk.com' ||
                           currentHost.includes('localhost') ||
                           currentHost.includes('127.0.0.1');
    
    // If we're on a path-based route, extract the actual page path
    // e.g., /org/old-subdomain/contact-forms -> /contact-forms
    if (currentPath.startsWith('/org/')) {
      const pathParts = currentPath.split('/');
      // Remove '/org' and the subdomain part
      if (pathParts.length >= 3) {
        currentPath = '/' + pathParts.slice(3).join('/');
        // If currentPath is empty, default to dashboard
        if (currentPath === '/') {
          currentPath = '/dashboard';
        }
      }
    }
    
    // If we're on a subdomain (not main app domain), switch to the new subdomain
    if (!isMainAppDomain && currentHost.includes('.')) {
      const parts = currentHost.split('.');
      if (parts.length >= 2) {
        const baseDomain = parts.slice(1).join('.');
        const newHost = `${subdomain}.${baseDomain}`;
        window.location.href = `https://${newHost}${currentPath}`;
        return;
      }
    }
    
    // If we're on the main app domain, use path-based routing
    window.location.href = `/org/${subdomain}${currentPath}`;
  };

  // Get the full URL for the current organization
  const getOrganizationUrl = (path: string = '') => {
    if (typeof window === 'undefined') return '';
    
    const organization = orgContext?.organization;
    if (!organization) return '';
    
    const hostname = window.location.hostname;
    const isMainAppDomain = hostname === 'app.novumdesk.com' || 
                           hostname === 'novumdesk.com' ||
                           hostname.includes('localhost') ||
                           hostname.includes('127.0.0.1');
    
    // If we're on the main app domain or localhost, use path-based URL
    if (isMainAppDomain) {
      return `/org/${organization.subdomain}${path}`;
    }
    
    // Check if we're on a subdomain (and not the main app domain)
    // A subdomain would be like: {subdomain}.novumdesk.com or {subdomain}.example.com
    const parts = hostname.split('.');
    if (parts.length >= 3) {
      const firstPart = parts[0];
      // If the first part matches our organization subdomain, we're on a subdomain
      if (firstPart === organization.subdomain && firstPart !== 'app' && firstPart !== 'www') {
        const baseHost = parts.slice(1).join('.');
        return `https://${organization.subdomain}.${baseHost}${path}`;
      }
    }
    
    // If we're already on a path-based route, continue using path-based routing
    if (window.location.pathname.startsWith('/org/')) {
      return `/org/${organization.subdomain}${path}`;
    }
    
    // Default to path-based URL
    return `/org/${organization.subdomain}${path}`;
  };

  const contextValue: OrganizationContextType = {
    organization: orgContext?.organization || null,
    userRole: orgContext?.userRole || null,
    isPublicAccess: orgContext?.isPublicAccess || false,
    accessMethod: orgContext?.accessMethod || null,
    isLoading,
    error: error as Error | null,
    switchToOrganization,
    getOrganizationUrl,
  };

  return (
    <OrganizationContext.Provider value={contextValue}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const context = useContext(OrganizationContext);
  if (context === undefined) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return context;
}

// Hook to get organization-specific API endpoints
export function useOrganizationAPI() {
  const { organization, getOrganizationUrl } = useOrganization();
  
  const getAPIEndpoint = (endpoint: string) => {
    if (!organization) return endpoint;
    
    // If we're accessing via organization-specific URL, use org-specific endpoints
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    if (currentPath.startsWith('/org/') || window.location.hostname.includes(organization.subdomain)) {
      return `/org/${organization.subdomain}${endpoint}`;
    }
    
    // Otherwise, use regular endpoints
    return endpoint;
  };

  return {
    getAPIEndpoint,
    organization,
    isOrganizationSpecific: !!organization && (
      typeof window !== 'undefined' && (
        window.location.pathname.startsWith('/org/') || 
        window.location.hostname.includes(organization.subdomain)
      )
    )
  };
}
