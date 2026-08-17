import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useDashboardCounts } from "@/hooks/useDashboardCounts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Bell, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TopbarProps {
  title?: string;
  subtitle?: string;
  onCreateTicket?: () => void;
}

export default function Topbar({ 
  title = "Dashboard Overview", 
  subtitle,
  onCreateTicket 
}: TopbarProps) {
  const { user } = useAuth();
  const { organization, getOrganizationUrl } = useOrganization();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  
  // Fetch real dashboard counts
  const { data: counts = { tickets: 0, chatSessions: 0, notifications: 0 } } = useDashboardCounts();

  const getOrganizationSubdomain = () => {
    if (organization) {
      return `${organization.subdomain}.novumdesk.com`;
    }
    const org = user?.organizations?.[0]?.organization;
    return org?.subdomain ? `${org.subdomain}.novumdesk.com` : "novumdesk.com";
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // TODO: Implement search functionality
    console.log("Searching for:", searchQuery);
  };

  const handleNotificationClick = () => {
    // Navigate to notifications page using organization-aware routing
    setLocation(getOrganizationUrl('/notifications'));
  };

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center space-x-4">
        <div className="hidden lg:block">
          <h2 className="text-xl font-semibold text-card-foreground">{title}</h2>
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
        <div className="hidden md:flex items-center space-x-2 bg-muted px-3 py-1 rounded-lg">
          <div className="w-2 h-2 bg-chart-2 rounded-full"></div>
          <span className="text-sm text-muted-foreground">
            {getOrganizationSubdomain()}
          </span>
        </div>
      </div>
      
      <div className="flex items-center space-x-2 lg:space-x-4">
        {/* Search - hidden on mobile */}
        <form onSubmit={handleSearch} className="relative hidden lg:block">
          <Input
            type="text"
            placeholder="Search tickets, articles..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border border-border rounded-lg pl-10 pr-4 py-2 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring w-80"
            data-testid="input-global-search"
          />
          <Search className="absolute left-3 top-2.5 text-muted-foreground text-sm w-4 h-4" />
        </form>
        
        {/* Notifications */}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleNotificationClick}
          className="relative p-2 text-muted-foreground hover:text-card-foreground hover:bg-accent rounded-lg transition-colors cursor-pointer"
          data-testid="button-notifications"
        >
          <Bell className="w-5 h-5" />
          {counts.notifications > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-1 -right-1 min-w-[1.25rem] h-5 text-xs rounded-full flex items-center justify-center p-0 px-1"
            >
              {counts.notifications > 99 ? '99+' : counts.notifications}
            </Badge>
          )}
        </Button>
        
        {/* Quick Actions */}
        {onCreateTicket && (
          <Button
            onClick={onCreateTicket}
            className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            data-testid="button-quick-new-ticket"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Ticket
          </Button>
        )}
      </div>
    </header>
  );
}
