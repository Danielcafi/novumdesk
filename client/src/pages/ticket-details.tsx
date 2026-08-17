import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useOrganization } from "@/contexts/OrganizationContext";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { 
  ArrowLeft, 
  Clock, 
  User, 
  Mail, 
  MessageSquare,
  Calendar,
  Tag,
  UserPlus,
  Send,
  Bot
} from "lucide-react";

interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  description?: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "normal" | "high" | "urgent";
  customerName?: string;
  customerEmail?: string;
  assignedAgent?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profileImageUrl?: string;
  };
  customer?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profileImageUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface TeamMember {
  id: string;
  role: string;
  user: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profileImageUrl?: string;
  };
}

interface TicketMessage {
  id: string;
  ticketId: string;
  userId?: string;
  senderName?: string;
  senderEmail?: string;
  message: string;
  isInternal: boolean;
  attachments?: any[];
  createdAt: string;
  user?: {
    id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    profileImageUrl?: string;
  };
}

const getStatusColor = (status: string) => {
  switch (status) {
    case "open":
      return "bg-chart-3/10 text-chart-3";
    case "in_progress":
      return "bg-chart-1/10 text-chart-1";
    case "resolved":
      return "bg-chart-2/10 text-chart-2";
    case "closed":
      return "bg-muted-foreground/10 text-muted-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
};

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case "urgent":
      return "bg-destructive/10 text-destructive";
    case "high":
      return "bg-chart-3/10 text-chart-3";
    case "normal":
      return "bg-chart-1/10 text-chart-1";
    case "low":
      return "bg-muted-foreground/10 text-muted-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleString();
};

const formatStatus = (status: any) => {
  if (typeof status === 'string') {
    return status.replace('_', ' ');
  }
  return String(status || 'unknown');
};

export default function TicketDetails() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [, setLocation] = useLocation();
  const { getOrganizationUrl } = useOrganization();
  const [, params] = useRoute("/tickets/:id");
  const ticketId = params?.id;
  const queryClient = useQueryClient();
  const [newMessage, setNewMessage] = useState("");
  const [isInternal, setIsInternal] = useState(false);

  const { data: ticket, isLoading: ticketLoading, error } = useQuery({
    queryKey: ["/api/tickets", ticketId],
    queryFn: async () => {
      if (!ticketId) throw new Error("No ticket ID provided");
      const res = await apiRequest("GET", `/api/tickets/${ticketId}`);
      return await res.json();
    },
    enabled: !!ticketId && isAuthenticated,
    retry: false,
  });

  // Fetch assignable agents for assignment
  const { data: teamMembers } = useQuery({
    queryKey: ["/api/team/assignable"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/team/assignable");
      return await res.json();
    },
    enabled: isAuthenticated,
  });

  // Assignment mutation
  const assignTicketMutation = useMutation({
    mutationFn: async (assignedAgentId: string) => {
      console.log("Assigning ticket to agent:", assignedAgentId);
      const res = await apiRequest("PATCH", `/api/tickets/${ticketId}`, {
        assignedAgentId: assignedAgentId || null,
      });
      return await res.json();
    },
    onSuccess: () => {
      console.log("Ticket assignment successful");
      toast({
        title: "Success",
        description: "Ticket assigned successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
    },
    onError: (error) => {
      console.error("Ticket assignment error:", error);
      toast({
        title: "Error",
        description: "Failed to assign ticket",
        variant: "destructive",
      });
    },
  });

  // Status update mutation
  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const res = await apiRequest("PATCH", `/api/tickets/${ticketId}`, {
        status: status,
      });
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Ticket status updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
    },
    onError: (error) => {
      console.error("Ticket status update error:", error);
      toast({
        title: "Error",
        description: "Failed to update ticket status",
        variant: "destructive",
      });
    },
  });

  const handleStatusChange = (status: string) => {
    updateStatusMutation.mutate(status);
  };

  // Add message mutation
  const addMessageMutation = useMutation({
    mutationFn: async (messageData: { message: string; isInternal: boolean }) => {
      const res = await apiRequest("POST", `/api/tickets/${ticketId}/messages`, messageData);
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Message sent successfully",
      });
      setNewMessage("");
      setIsInternal(false);
      queryClient.invalidateQueries({ queryKey: ["/api/tickets", ticketId] });
    },
    onError: (error) => {
      console.error("Message send error:", error);
      toast({
        title: "Error",
        description: "Failed to send message",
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
          <p className="mt-4 text-muted-foreground">Loading ticket details...</p>
        </div>
      </div>
    );
  }

  if (ticketLoading) {
    return (
      <MainLayout>
        <div className="flex-1 p-4 lg:p-6 overflow-auto scrollbar-thin">
          <div className="max-w-4xl mx-auto">
            <div className="animate-pulse space-y-6">
              <div className="h-8 bg-muted rounded w-1/4"></div>
              <div className="h-64 bg-muted rounded"></div>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!ticket) {
    return (
      <MainLayout>
        <div className="flex-1 p-4 lg:p-6 overflow-auto scrollbar-thin">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-card-foreground mb-4">Ticket Not Found</h1>
              <p className="text-muted-foreground mb-6">The ticket you're looking for doesn't exist or you don't have permission to view it.</p>
              <Button onClick={() => setLocation(getOrganizationUrl("/tickets"))}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Tickets
              </Button>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  const getCustomerDisplayName = (ticket: Ticket) => {
    if (ticket.customer?.firstName && ticket.customer?.lastName) {
      return `${ticket.customer.firstName} ${ticket.customer.lastName}`;
    }
    if (ticket.customerName) {
      return ticket.customerName;
    }
    if (ticket.customer?.email) {
      return ticket.customer.email;
    }
    if (ticket.customerEmail) {
      return ticket.customerEmail;
    }
    return "Unknown Customer";
  };

  const getCustomerEmail = (ticket: Ticket) => {
    return ticket.customer?.email || ticket.customerEmail || "No email provided";
  };

  const getAgentDisplayName = (agent?: any) => {
    if (!agent) return "Unassigned";
    if (agent.firstName && agent.lastName) {
      return `${agent.firstName} ${agent.lastName}`;
    }
    return agent.email || "Agent";
  };

  const handleAssignment = (agentId: string) => {
    if (agentId === "unassign") {
      assignTicketMutation.mutate("");
    } else {
      assignTicketMutation.mutate(agentId);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    addMessageMutation.mutate({
      message: newMessage.trim(),
      isInternal,
    });
  };

  const formatMessageTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hour${Math.floor(diffInMinutes / 60) !== 1 ? 's' : ''} ago`;
    return date.toLocaleDateString();
  };

  const getMessageSenderName = (message: TicketMessage) => {
    if (message.user?.firstName && message.user?.lastName) {
      return `${message.user.firstName} ${message.user.lastName}`;
    }
    if (message.senderName) {
      return message.senderName;
    }
    if (message.user?.email) {
      return message.user.email;
    }
    if (message.senderEmail) {
      return message.senderEmail;
    }
    return "Unknown";
  };

  // The assignable agents are already filtered by the API endpoint
  const availableAgents = teamMembers || [];

  return (
    <MainLayout>
      <div className="flex-1 p-4 lg:p-6 overflow-auto scrollbar-thin">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setLocation(getOrganizationUrl("/tickets"))}
                className="flex items-center space-x-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Tickets</span>
              </Button>
            </div>
          </div>

          {/* Ticket Header */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <CardTitle className="text-2xl">{ticket.ticketNumber}</CardTitle>
                  <p className="text-lg text-muted-foreground">{ticket.subject}</p>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge
                    variant="secondary"
                    className={`text-sm font-medium ${getStatusColor(ticket.status)}`}
                  >
                    {formatStatus(ticket.status)}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={`text-sm font-medium ${getPriorityColor(ticket.priority)}`}
                  >
                    {ticket.priority}
                  </Badge>
                </div>
              </div>
            </CardHeader>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Description */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <MessageSquare className="w-5 h-5" />
                    <span>Description</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-card-foreground whitespace-pre-wrap">
                    {ticket.description || "No description provided."}
                  </p>
                </CardContent>
              </Card>

              {/* Messages/Conversation */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <MessageSquare className="w-5 h-5" />
                    <span>Conversation</span>
                    {ticket.messages && ticket.messages.length > 0 && (
                      <Badge variant="secondary" className="ml-2">
                        {ticket.messages.length}
                      </Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Messages List */}
                  {ticket.messages && ticket.messages.length > 0 ? (
                    <div className="space-y-4 max-h-96 overflow-y-auto">
                      {ticket.messages.map((message: TicketMessage) => (
                        <div
                          key={message.id}
                          className={`flex space-x-3 p-3 rounded-lg ${
                            message.isInternal 
                              ? 'bg-muted/50 border border-muted' 
                              : 'bg-card border border-border'
                          }`}
                        >
                          <Avatar className="w-8 h-8">
                            <AvatarImage src={message.user?.profileImageUrl} />
                            <AvatarFallback className="text-xs">
                              {message.isInternal ? (
                                <Bot className="w-4 h-4" />
                              ) : (
                                getMessageSenderName(message).charAt(0).toUpperCase()
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-center space-x-2">
                              <span className="text-sm font-medium text-card-foreground">
                                {message.isInternal ? 'Internal Note' : getMessageSenderName(message)}
                              </span>
                              {message.isInternal && (
                                <Badge variant="outline" className="text-xs">
                                  Internal
                                </Badge>
                              )}
                              <span className="text-xs text-muted-foreground">
                                {formatMessageTime(message.createdAt)}
                              </span>
                            </div>
                            <p className="text-sm text-card-foreground whitespace-pre-wrap">
                              {message.message}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p>No messages yet</p>
                      <p className="text-sm">Start the conversation by sending a message below.</p>
                    </div>
                  )}

                  <Separator />

                  {/* Add Message Form */}
                  <form onSubmit={handleSendMessage} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-card-foreground">
                        Add a message
                      </label>
                      <Textarea
                        placeholder="Type your message here..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        className="min-h-[100px]"
                        disabled={addMessageMutation.isPending}
                      />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <label className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={isInternal}
                          onChange={(e) => setIsInternal(e.target.checked)}
                          className="rounded"
                        />
                        <span className="text-muted-foreground">
                          Internal note (not visible to customer)
                        </span>
                      </label>
                      
                      <Button 
                        type="submit" 
                        disabled={!newMessage.trim() || addMessageMutation.isPending}
                        className="flex items-center space-x-2"
                      >
                        <Send className="w-4 h-4" />
                        <span>
                          {addMessageMutation.isPending ? "Sending..." : "Send Message"}
                        </span>
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Customer Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="w-5 h-5" />
                    <span>Customer</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Avatar className="w-10 h-10">
                      <AvatarImage 
                        src={ticket.customer?.profileImageUrl} 
                        alt={getCustomerDisplayName(ticket)}
                      />
                      <AvatarFallback>
                        {getCustomerDisplayName(ticket).charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-card-foreground">
                        {getCustomerDisplayName(ticket)}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {getCustomerEmail(ticket)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Ticket Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Tag className="w-5 h-5" />
                    <span>Ticket Details</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <Select
                      value={ticket.status}
                      onValueChange={handleStatusChange}
                      disabled={updateStatusMutation.isPending}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          <Badge
                            variant="secondary"
                            className={`text-xs font-medium ${getStatusColor(ticket.status)}`}
                          >
                            {formatStatus(ticket.status)}
                          </Badge>
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">
                          <Badge variant="secondary" className={`text-xs font-medium ${getStatusColor('open')}`}>
                            Open
                          </Badge>
                        </SelectItem>
                        <SelectItem value="in_progress">
                          <Badge variant="secondary" className={`text-xs font-medium ${getStatusColor('in_progress')}`}>
                            In Progress
                          </Badge>
                        </SelectItem>
                        <SelectItem value="resolved">
                          <Badge variant="secondary" className={`text-xs font-medium ${getStatusColor('resolved')}`}>
                            Resolved
                          </Badge>
                        </SelectItem>
                        <SelectItem value="closed">
                          <Badge variant="secondary" className={`text-xs font-medium ${getStatusColor('closed')}`}>
                            Closed
                          </Badge>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Priority</span>
                    <Badge
                      variant="outline"
                      className={`text-xs font-medium ${getPriorityColor(ticket.priority)}`}
                    >
                      {ticket.priority}
                    </Badge>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Assigned Agent</span>
                      <span className="text-sm text-card-foreground">
                        {getAgentDisplayName(ticket.assignedAgent)}
                      </span>
                    </div>
                    
                    {/* Assignment Dropdown - Only show for admins/agents */}
                    <div className="space-y-2">
                      <Select
                        value={ticket.assignedAgent?.id || "unassign"}
                        onValueChange={handleAssignment}
                        disabled={assignTicketMutation.isPending}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Assign to agent" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassign">
                            <div className="flex items-center space-x-2">
                              <UserPlus className="w-4 h-4" />
                              <span>Unassign</span>
                            </div>
                          </SelectItem>
                          {availableAgents.map((member: TeamMember) => (
                            <SelectItem key={member.user.id} value={member.user.id}>
                              <div className="flex items-center space-x-2">
                                <Avatar className="w-4 h-4">
                                  <AvatarImage src={member.user.profileImageUrl} />
                                  <AvatarFallback className="text-xs">
                                    {member.user.firstName?.charAt(0) || member.user.email?.charAt(0)}
                                  </AvatarFallback>
                                </Avatar>
                                <span>
                                  {member.user.firstName && member.user.lastName
                                    ? `${member.user.firstName} ${member.user.lastName}`
                                    : member.user.email}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {member.role}
                                </Badge>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Created</span>
                    <span className="text-sm text-card-foreground">
                      {formatDate(ticket.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Last Updated</span>
                    <span className="text-sm text-card-foreground">
                      {formatDate(ticket.updatedAt)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
