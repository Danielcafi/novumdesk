import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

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

interface TicketTableProps {
  tickets: Ticket[];
  isLoading?: boolean;
  compact?: boolean;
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
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
  
  if (diffInMinutes < 1) return "Just now";
  if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hour${Math.floor(diffInMinutes / 60) !== 1 ? 's' : ''} ago`;
  return date.toLocaleDateString();
};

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

const getAgentDisplayName = (agent?: any) => {
  if (!agent) return "Unassigned";
  if (agent.firstName && agent.lastName) {
    return `${agent.firstName} ${agent.lastName}`;
  }
  return agent.email || "Agent";
};

const formatStatus = (status: any) => {
  if (typeof status === 'string') {
    return status.replace('_', ' ');
  }
  return String(status || 'unknown');
};

const LoadingSkeleton = ({ compact }: { compact?: boolean }) => (
  <div className="space-y-4">
    {Array.from({ length: compact ? 3 : 5 }).map((_, i) => (
      <div key={i} className="flex items-center space-x-4 p-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-16" />
      </div>
    ))}
  </div>
);

export default function TicketTable({ tickets, isLoading = false, compact = false }: TicketTableProps) {
  const [, setLocation] = useLocation();

  const handleViewTicket = (ticketId: string) => {
    setLocation(`/tickets/${ticketId}`);
  };

  if (isLoading) {
    return <LoadingSkeleton compact={compact} />;
  }

  if (tickets.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>No tickets found</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-muted/50">
          <tr>
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Ticket</th>
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Customer</th>
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Status</th>
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Priority</th>
            {!compact && (
              <th className="text-left p-4 text-sm font-medium text-muted-foreground">Agent</th>
            )}
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Updated</th>
            <th className="text-left p-4 text-sm font-medium text-muted-foreground">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr 
              key={ticket.id} 
              className="border-b border-border hover:bg-muted/30 transition-colors"
              data-testid={`ticket-row-${ticket.ticketNumber}`}
            >
              <td className="p-4">
                <div>
                  <p className="font-medium text-card-foreground">
                    {ticket.ticketNumber}
                  </p>
                  <p className="text-sm text-muted-foreground truncate max-w-xs">
                    {ticket.subject}
                  </p>
                </div>
              </td>
              <td className="p-4">
                <div className="flex items-center space-x-2">
                  <Avatar className="w-6 h-6">
                    <AvatarImage 
                      src={ticket.customer?.profileImageUrl} 
                      alt={getCustomerDisplayName(ticket)}
                    />
                    <AvatarFallback className="text-xs">
                      {getCustomerDisplayName(ticket).charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-card-foreground truncate max-w-xs">
                    {getCustomerDisplayName(ticket)}
                  </span>
                </div>
              </td>
              <td className="p-4">
                <Badge
                  variant="secondary"
                  className={cn("text-xs font-medium", getStatusColor(ticket.status))}
                >
                  {formatStatus(ticket.status)}
                </Badge>
              </td>
              <td className="p-4">
                <Badge
                  variant="outline"
                  className={cn("text-xs font-medium", getPriorityColor(ticket.priority))}
                >
                  {ticket.priority}
                </Badge>
              </td>
              {!compact && (
                <td className="p-4">
                  <span className="text-sm text-card-foreground">
                    {getAgentDisplayName(ticket.assignedAgent)}
                  </span>
                </td>
              )}
              <td className="p-4">
                <span className="text-sm text-muted-foreground">
                  {formatDate(ticket.updatedAt)}
                </span>
              </td>
              <td className="p-4">
                <Button 
                  variant="ghost" 
                  size="sm"
                  data-testid={`button-view-ticket-${ticket.ticketNumber}`}
                  onClick={() => handleViewTicket(ticket.id)}
                >
                  <ExternalLink className="w-4 h-4" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
