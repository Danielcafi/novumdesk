import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC } from "@/hooks/useRBAC";
import { RoleGuard } from "@/components/rbac/RoleGuard";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Users, Plus, Mail, Shield, Crown, UserCheck, MoreHorizontal, Trash2, Clock, Send, X } from "lucide-react";

const inviteMemberSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  role: z.enum(["admin", "agent", "customer"]),
});

type InviteMemberData = z.infer<typeof inviteMemberSchema>;

interface OrganizationMember {
  id: string;
  userId: string;
  organizationId: string;
  role: "admin" | "agent" | "customer";
  joinedAt: string;
  user: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    profileImageUrl?: string;
  };
}

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  profileImageUrl?: string;
}

interface TeamInvitation {
  id: string;
  email: string;
  role: "admin" | "agent" | "customer";
  status: "pending";
  createdAt: string;
  expiresAt: string;
  invitedBy?: string;
  message?: string;
  token?: string;
}

export default function TeamMembers() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth() as { isAuthenticated: boolean; isLoading: boolean; user: User | null };
  const { canInviteUsers, canChangeUserRoles, canRemoveUsers, isAdmin } = useRBAC();
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const form = useForm<InviteMemberData>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      email: "",
      role: "agent",
    },
  });

  const { data: teamMembers = [], isLoading: membersLoading, error } = useQuery<OrganizationMember[]>({
    queryKey: ["/api/team/members"],
    retry: false,
    onError: (error) => {
      console.error("Error fetching team members:", error);
    },
    onSuccess: (data) => {
      console.log("Team members fetched successfully:", data);
    },
  });

  const { data: invitationsData, isLoading: invitationsLoading } = useQuery<{ invitations: TeamInvitation[] }>({
    queryKey: ["/api/team/invitations"],
    retry: false,
    enabled: isAuthenticated && canInviteUsers,
    onError: (error) => {
      console.error("Error fetching invitations:", error);
    },
    onSuccess: (data) => {
      console.log("Invitations fetched successfully:", data);
    },
  });
  
  const pendingInvitations = invitationsData?.invitations || [];

  const inviteMemberMutation = useMutation({
    mutationFn: async (data: InviteMemberData) => {
      console.log("Sending invite with data:", data);
      const response = await apiRequest("POST", "/api/team/invite", data);
      console.log("Invite response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Team member invited successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team/members"] });
      queryClient.invalidateQueries({ queryKey: ["/api/team/invitations"] });
      setIsInviteDialogOpen(false);
      form.reset();
    },
    onError: (error) => {
      console.error("Invite error:", error);
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to invite team member",
        variant: "destructive",
      });
    },
  });

  const updateMemberRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: string }) => {
      console.log("Updating member role:", { memberId, role });
      const response = await apiRequest("PATCH", `/api/team/members/${memberId}/role`, { role });
      console.log("Role update response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Member role updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team/members"] });
    },
    onError: (error) => {
      console.error("Role update error:", error);
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to update member role",
        variant: "destructive",
      });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      console.log("Removing member:", memberId);
      const response = await apiRequest("DELETE", `/api/team/members/${memberId}`);
      console.log("Remove member response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Team member removed successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team/members"] });
    },
    onError: (error) => {
      console.error("Remove member error:", error);
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to remove team member",
        variant: "destructive",
      });
    },
  });

  const deleteInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const response = await apiRequest("DELETE", `/api/team/invitations/${invitationId}`);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Invitation deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team/invitations"] });
    },
    onError: (error) => {
      console.error("Delete invitation error:", error);
      toast({
        title: "Error",
        description: "Failed to delete invitation",
        variant: "destructive",
      });
    },
  });

  const resendInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const response = await apiRequest("POST", `/api/team/invitations/${invitationId}/resend`);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Invitation email resent successfully",
      });
    },
    onError: (error) => {
      console.error("Resend invitation error:", error);
      toast({
        title: "Error",
        description: "Failed to resend invitation",
        variant: "destructive",
      });
    },
  });

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Handle API errors
  useEffect(() => {
    if (error && isUnauthorizedError(error as Error)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [error, toast]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading team members...</p>
        </div>
      </div>
    );
  }

  const filteredMembers = teamMembers.filter(member => 
    roleFilter === "all" || member.role === roleFilter
  );

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "admin":
        return <Crown className="w-4 h-4" />;
      case "agent":
        return <UserCheck className="w-4 h-4" />;
      default:
        return <Shield className="w-4 h-4" />;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin":
        return "bg-chart-3/10 text-chart-3";
      case "agent":
        return "bg-chart-1/10 text-chart-1";
      default:
        return "bg-muted-foreground/10 text-muted-foreground";
    }
  };

  const getDisplayName = (member: OrganizationMember) => {
    if (member.user.firstName && member.user.lastName) {
      return `${member.user.firstName} ${member.user.lastName}`;
    }
    return member.user.email;
  };

  const getInitials = (member: OrganizationMember) => {
    if (member.user.firstName && member.user.lastName) {
      return `${member.user.firstName.charAt(0)}${member.user.lastName.charAt(0)}`;
    }
    return member.user.email.charAt(0).toUpperCase();
  };

  const onSubmit = (data: InviteMemberData) => {
    inviteMemberMutation.mutate(data);
  };

  // Use RBAC instead of hardcoded role check
  const isCurrentUserAdmin = isAdmin();

  return (
    <MainLayout title="Team Members" subtitle="Manage your support team">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        {/* Header Actions */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Team Members</h1>
            <p className="text-muted-foreground">Invite and manage your support team</p>
          </div>
          
          <RoleGuard permissions={["invite_users"]}>
            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-invite-member">
                  <Plus className="w-4 h-4 mr-2" />
                  Invite Member
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite Team Member</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address</FormLabel>
                          <FormControl>
                            <Input 
                              type="email"
                              placeholder="colleague@company.com" 
                              {...field}
                              data-testid="input-invite-email"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Role</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-member-role">
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="admin">Admin - Full access</SelectItem>
                              <SelectItem value="agent">Agent - Handle tickets and chat</SelectItem>
                              <SelectItem value="customer">Customer - View only</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex justify-end space-x-4">
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => setIsInviteDialogOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={inviteMemberMutation.isPending}>
                        {inviteMemberMutation.isPending ? "Sending..." : "Send Invitation"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </RoleGuard>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card className={roleFilter === "all" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <Users className="w-4 h-4 mr-2" />
                Total Members
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {teamMembers.length}
              </div>
              <Button
                variant={roleFilter === "all" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setRoleFilter("all")}
                data-testid="filter-all-members"
              >
                View All
              </Button>
            </CardContent>
          </Card>

          <Card className={roleFilter === "admin" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <Crown className="w-4 h-4 mr-2" />
                Admins
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-3">
                {teamMembers.filter(m => m.role === 'admin').length}
              </div>
              <Button
                variant={roleFilter === "admin" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setRoleFilter("admin")}
                data-testid="filter-admin-members"
              >
                View Admins
              </Button>
            </CardContent>
          </Card>

          <Card className={roleFilter === "agent" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <UserCheck className="w-4 h-4 mr-2" />
                Agents
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-1">
                {teamMembers.filter(m => m.role === 'agent').length}
              </div>
              <Button
                variant={roleFilter === "agent" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setRoleFilter("agent")}
                data-testid="filter-agent-members"
              >
                View Agents
              </Button>
            </CardContent>
          </Card>

          <Card className={roleFilter === "customer" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <Shield className="w-4 h-4 mr-2" />
                Customers
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-muted-foreground">
                {teamMembers.filter(m => m.role === 'customer').length}
              </div>
              <Button
                variant={roleFilter === "customer" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setRoleFilter("customer")}
                data-testid="filter-customer-members"
              >
                View Customers
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Pending Invitations */}
        {canInviteUsers && pendingInvitations.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="w-5 h-5 mr-2" />
                Pending Invitations
                <Badge variant="secondary" className="ml-2">
                  {pendingInvitations.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                <div className="space-y-4">
                  {pendingInvitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="flex items-center space-x-4 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10">
                        <Mail className="w-6 h-6 text-primary" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium text-card-foreground">
                            {invitation.email}
                          </h4>
                        </div>
                        <div className="flex items-center space-x-2">
                          {getRoleIcon(invitation.role)}
                          <Badge
                            variant="secondary"
                            className={getRoleColor(invitation.role)}
                          >
                            {invitation.role}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            • Invited {new Date(invitation.createdAt).toLocaleDateString()}
                          </span>
                          {new Date(invitation.expiresAt) > new Date() && (
                            <span className="text-xs text-muted-foreground">
                              • Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                            </span>
                          )}
                          {new Date(invitation.expiresAt) <= new Date() && (
                            <Badge variant="destructive" className="text-xs">
                              Expired
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resendInvitationMutation.mutate(invitation.id)}
                          disabled={resendInvitationMutation.isPending}
                          title="Resend invitation email"
                        >
                          <Send className="w-4 h-4 mr-2" />
                          Resend
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteInvitationMutation.mutate(invitation.id)}
                          disabled={deleteInvitationMutation.isPending}
                          title="Delete invitation"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        {/* Team Members List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="w-5 h-5 mr-2" />
              Team Members
              {filteredMembers.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {filteredMembers.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {membersLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-4 text-muted-foreground">Loading team members...</p>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">
                  {teamMembers.length === 0 ? "No team members yet" : `No ${roleFilter} members`}
                </h3>
                <p className="text-sm mb-4">
                  {teamMembers.length === 0 
                    ? "Invite your first team member to get started"
                    : `No members with ${roleFilter} role found`
                  }
                </p>
                <RoleGuard permissions={["invite_users"]}>
                  {teamMembers.length === 0 && (
                    <Button onClick={() => setIsInviteDialogOpen(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Invite First Member
                    </Button>
                  )}
                </RoleGuard>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {filteredMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center space-x-4 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors"
                      data-testid={`team-member-${member.id}`}
                    >
                      <Avatar className="w-12 h-12">
                        <AvatarImage 
                          src={member.user.profileImageUrl} 
                          alt={getDisplayName(member)}
                        />
                        <AvatarFallback>
                          {getInitials(member)}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium text-card-foreground">
                            {getDisplayName(member)}
                          </h4>
                          {member.userId === user?.id && (
                            <Badge variant="outline" className="text-xs">
                              You
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <Mail className="w-3 h-3 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">
                            {member.user.email}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Joined {new Date(member.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                      
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-1">
                          {getRoleIcon(member.role)}
                          <Badge
                            variant="secondary"
                            className={getRoleColor(member.role)}
                          >
                            {member.role}
                          </Badge>
                        </div>
                        
                        <RoleGuard permissions={["change_user_roles", "remove_users"]}>
                          {member.userId !== user?.id && (
                            <div className="flex space-x-1">
                              <RoleGuard permissions={["change_user_roles"]}>
                                <Select
                                  value={member.role}
                                  onValueChange={(newRole) => 
                                    updateMemberRoleMutation.mutate({
                                      memberId: member.id,
                                      role: newRole
                                    })
                                  }
                                >
                                  <SelectTrigger className="w-24 h-8">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="agent">Agent</SelectItem>
                                    <SelectItem value="customer">Customer</SelectItem>
                                  </SelectContent>
                                </Select>
                              </RoleGuard>
                              
                              <RoleGuard permissions={["remove_users"]}>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive"
                                  onClick={() => removeMemberMutation.mutate(member.id)}
                                  disabled={removeMemberMutation.isPending}
                                  data-testid={`button-remove-member-${member.id}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </RoleGuard>
                            </div>
                          )}
                        </RoleGuard>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
