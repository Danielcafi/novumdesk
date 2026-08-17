import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";
import { Building, ArrowRight, UserPlus } from "lucide-react";

export default function Organizations() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  const { data: organizations, isLoading } = useQuery({
    queryKey: ["/api/auth/user"],
    enabled: isAuthenticated,
    select: (data: any) => data?.organizations || [],
  });

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation('/login');
    }
  }, [isAuthenticated, setLocation]);

  if (!isAuthenticated || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!organizations || organizations.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>No Organizations</CardTitle>
            <CardDescription>
              You don't have access to any organizations yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation('/signup')} className="w-full">
              Create Organization
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSelectOrganization = async (organization: any) => {
    // Switch to organization using path-based routing
    const subdomain = organization.organization.subdomain;
    const hostname = window.location.hostname;
    
    // Check if we're on the main app domain (app.novumdesk.com or novumdesk.com)
    const isMainAppDomain = hostname === 'app.novumdesk.com' || 
                           hostname === 'novumdesk.com' ||
                           hostname.includes('localhost') || 
                           hostname.includes('127.0.0.1');
    
    if (isMainAppDomain) {
      // Use path-based routing: /org/{subdomain}/dashboard
      setLocation(`/org/${subdomain}/dashboard`);
    } else {
      // If we're already on a subdomain, switch to the new subdomain
      const parts = hostname.split('.');
      const baseDomain = parts.slice(1).join('.');
      window.location.href = `https://${subdomain}.${baseDomain}/dashboard`;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'agent':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Administrator';
      case 'agent':
        return 'Agent';
      default:
        return 'Member';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Select Organization</h1>
          <p className="text-gray-600">Choose an organization to continue</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {organizations.map((membership: any) => (
            <Card key={membership.organization.id} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Building className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{membership.organization.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {membership.organization.subdomain}
                      </CardDescription>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRoleColor(membership.role)}`}>
                    {getRoleLabel(membership.role)}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => handleSelectOrganization(membership)}
                  className="w-full"
                  variant="default"
                >
                  Enter Organization
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {user && (
          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground mb-2">
              Want to join another organization?
            </p>
            <Button variant="outline" onClick={() => setLocation('/')}>
              <UserPlus className="w-4 h-4 mr-2" />
              Create New Organization
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

