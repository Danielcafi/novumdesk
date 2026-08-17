import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";
import { Building, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function InviteAccept() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get('token');
    setToken(urlToken);
  }, []);

  // Fetch invitation details
  const { data: invitation, isLoading: isLoadingInvitation, error: invitationError } = useQuery({
    queryKey: ['/api/public/invitations', token],
    queryFn: async () => {
      if (!token) throw new Error('No token provided');
      const response = await apiRequest('GET', `/api/public/invitations/${token}`);
      return response.json();
    },
    enabled: !!token,
  });

  // Accept invitation mutation
  const acceptMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/team/invitations/accept', {
        token,
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Invitation Accepted",
        description: `You've successfully joined ${data.organization.name}`,
      });
      // Invalidate user data to refresh organizations list
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      // Redirect to organizations page
      setTimeout(() => {
        setLocation('/organizations');
      }, 1500);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to accept invitation",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (!isAuthenticated && token) {
      // If not authenticated, redirect to login with return URL
      setLocation(`/login?redirect=/invite/accept?token=${token}`);
    }
  }, [isAuthenticated, token, setLocation]);

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Invalid Invitation</CardTitle>
            <CardDescription>No invitation token provided.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation('/login')} className="w-full">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoadingInvitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
              <p className="text-muted-foreground">Loading invitation details...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invitationError || !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center space-x-2 text-destructive mb-2">
              <XCircle className="w-5 h-5" />
              <CardTitle>Invalid Invitation</CardTitle>
            </div>
            <CardDescription>
              {invitationError instanceof Error 
                ? invitationError.message 
                : "This invitation is invalid or has expired."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation('/login')} className="w-full">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect to login
  }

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
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <Building className="w-6 h-6 text-primary" />
            </div>
            <div>
              <CardTitle>You've Been Invited!</CardTitle>
              <CardDescription>Accept invitation to join</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <span className="text-sm font-medium">Organization</span>
              <span className="text-sm font-semibold">{invitation.organizationName}</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <span className="text-sm font-medium">Role</span>
              <span className="text-sm font-semibold">{getRoleLabel(invitation.role)}</span>
            </div>
            {invitation.email && (
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <span className="text-sm font-medium">Email</span>
                <span className="text-sm font-semibold">{invitation.email}</span>
              </div>
            )}
          </div>

          {invitation.message && (
            <Alert>
              <AlertDescription>{invitation.message}</AlertDescription>
            </Alert>
          )}

          <Button
            onClick={() => acceptMutation.mutate()}
            disabled={acceptMutation.isPending}
            className="w-full"
            size="lg"
          >
            {acceptMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Accepting...
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 h-4 w-4" />
                Accept Invitation
              </>
            )}
          </Button>

          <Button
            onClick={() => setLocation('/organizations')}
            variant="outline"
            className="w-full"
            disabled={acceptMutation.isPending}
          >
            Cancel
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

