import { Link, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useRBAC } from "@/hooks/useRBAC";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useDashboardCounts } from "@/hooks/useDashboardCounts";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { RoleGuard } from "@/components/rbac/RoleGuard";
import { OrganizationSwitcher } from "@/components/organization/OrganizationSwitcher";
import {
  LayoutDashboard,
  TicketIcon,
  MessageCircle,
  BookOpen,
  FileText,
  Bot,
  BarChart3,
  Users,
  Palette,
  Settings,
  MoreVertical,
  LogOut,
  Key,
  Bell,
  User,
  X,
  Shield
} from "lucide-react";

const getNavigation = (counts: { tickets: number; chatSessions: number; notifications: number }) => [
  {
    name: "Overview",
    items: [
      { 
        name: "Dashboard", 
        href: "/", 
        icon: LayoutDashboard, 
        badge: null,
        permissions: [] // Available to all authenticated users
      },
      { 
        name: "Tickets", 
        href: "/tickets", 
        icon: TicketIcon, 
        badge: counts.tickets > 0 ? counts.tickets.toString() : null,
        permissions: ["view_all_tickets"] // Requires ticket viewing permission
      },
      { 
        name: "Live Chat", 
        href: "/live-chat", 
        icon: MessageCircle, 
        badge: counts.chatSessions > 0 ? "active" : null,
        permissions: ["view_live_chat"] // Requires live chat viewing permission
      },
      { 
        name: "Notifications", 
        href: "/notifications", 
        icon: Bell, 
        badge: counts.notifications > 0 ? counts.notifications.toString() : null,
        permissions: [] // Available to all authenticated users
      }
    ]
  },
  {
    name: "Content",
    items: [
      { 
        name: "Help Center", 
        href: "/help-center", 
        icon: BookOpen, 
        badge: null,
        permissions: ["manage_help_center"] // Requires help center management permission
      },
      { 
        name: "Contact Forms", 
        href: "/contact-forms", 
        icon: FileText, 
        badge: null,
        permissions: ["manage_contact_forms"] // Requires contact form management permission
      },
      { 
        name: "Chatbot", 
        href: "/chatbot", 
        icon: Bot, 
        badge: null,
        permissions: ["manage_chatbot"] // Requires chatbot management permission
      },
        // { 
        //   name: "Metrics", 
        //   href: "/metrics", 
        //   icon: BarChart3, 
        //   badge: null,
        //   permissions: ["view_analytics"] // Requires analytics view permission
        // },
        // { 
        //   name: "API Keys", 
        //   href: "/api-keys", 
        //   icon: Key, 
        //   badge: null,
        //   permissions: ["manage_settings"] // Requires settings management permission
        // }
    ]
  },
  {
    name: "Settings",
    items: [
      { 
        name: "Team Members", 
        href: "/team", 
        icon: Users, 
        badge: null,
        permissions: ["manage_team"] // Requires team management permission
      },
      { 
        name: "Branding", 
        href: "/branding", 
        icon: Palette, 
        badge: null,
        permissions: ["manage_organization"] // Requires organization management permission
      },
      { 
        name: "General Settings", 
        href: "/settings", 
        icon: Settings, 
        badge: null,
        permissions: ["manage_settings"] // Requires settings management permission
      },
      { 
        name: "Profile", 
        href: "/profile", 
        icon: User, 
        badge: null,
        permissions: [] // Available to all authenticated users
      }
    ]
  }
];

interface SidebarProps {
  onClose?: () => void;
}

export default function Sidebar({ onClose }: SidebarProps) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { hasPermission } = useRBAC();
  const { organization, userRole, getOrganizationUrl } = useOrganization();
  // Fetch real dashboard counts
  const { data: counts = { tickets: 0, chatSessions: 0, notifications: 0 } } = useDashboardCounts();

  // Check if user is super admin (has super_admin role in any organization)
  const isSuperAdmin = user && (user as any).organizations?.some((org: any) => org.role === 'super_admin');
  
  // Get navigation with conditional super admin section
  const navigation = [
    ...getNavigation(counts),
    ...(isSuperAdmin ? [{
      name: "System",
      items: [
        { 
          name: "Super Admin", 
          href: "/super-admin", 
          icon: Shield, 
          badge: null,
          permissions: [] // Only visible to super admins
        }
      ]
    }] : [])
  ];

  const handleLogout = async () => {
    try {
      console.log('Logout button clicked');
      await logout();
      console.log('Logout completed');
    } catch (error) {
      console.error('Logout error in sidebar:', error);
    }
  };

  const getUserDisplayName = () => {
    if (!user) return "User";
    const userData = user as any;
    return userData.firstName && userData.lastName 
      ? `${userData.firstName} ${userData.lastName}` 
      : userData.email || "User";
  };

  const getUserInitials = () => {
    if (!user) return "U";
    const userData = user as any;
    if (userData.firstName && userData.lastName) {
      return `${userData.firstName.charAt(0)}${userData.lastName.charAt(0)}`;
    }
    return userData.email?.charAt(0).toUpperCase() || "U";
  };

  return (
    <aside className="w-full h-full bg-card flex flex-col">
      {/* Logo Section */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-card-foreground">Novumdesk</h1>
              <p className="text-xs text-muted-foreground">
                {organization?.name || (user as any)?.organizations?.[0]?.organization?.name || "Organization"}
              </p>
          </div>
          {/* Mobile close button */}
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="lg:hidden p-2"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
        
        {/* Organization Switcher */}
        {user && (user as any).organizations && (user as any).organizations.length > 1 && (
          <div className="mt-4">
            <OrganizationSwitcher />
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-4 space-y-1 overflow-y-auto scrollbar-thin">
        {navigation.map((section) => (
          <div key={section.name} className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {section.name}
              </span>
            </div>
            {section.items.map((item) => {
              // Get the appropriate URL based on organization context
              const getItemUrl = (href: string) => {
                // Super admin page should always use absolute path
                if (href === '/super-admin') {
                  return href;
                }
                if (!organization) {
                  return href;
                }
                
                const hostname = window.location.hostname;
                const isPathBasedRoute = location.startsWith('/org/');
                const isOnSubdomain = hostname.includes(organization.subdomain) && 
                                     !hostname.includes('localhost') && 
                                     !hostname.includes('127.0.0.1');
                const isMainAppDomain = hostname === 'app.novumdesk.com' || 
                                       hostname === 'novumdesk.com' ||
                                       hostname.includes('localhost') ||
                                       hostname.includes('127.0.0.1');
                
                // If we're in an org context (either path-based route or subdomain), use org URLs
                if (isPathBasedRoute || isOnSubdomain) {
                  return getOrganizationUrl(href);
                }
                
                // If on main app domain and we have an organization, use path-based routing
                if (isMainAppDomain && organization) {
                  const orgPath = href === '/' ? '/dashboard' : href;
                  return `/org/${organization.subdomain}${orgPath}`;
                }
                
                return href;
              };
              
              const itemUrl = getItemUrl(item.href);
              const isActive = location === itemUrl || (location.startsWith(itemUrl) && location.length > itemUrl.length && location[itemUrl.length] === '/');
              
              // Check if user has required permissions for this navigation item
              const hasRequiredPermissions = item.permissions.length === 0 || 
                item.permissions.some(permission => hasPermission(permission as any));
              
              // Don't render the item if user doesn't have required permissions
              if (!hasRequiredPermissions) {
                return null;
              }

              return (
                <Link 
                  key={item.name} 
                  href={itemUrl}
                  onClick={() => onClose?.()} // Close sidebar on mobile when link is clicked
                  className={cn(
                    "flex items-center space-x-3 px-3 py-2 rounded-lg transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-card-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                  data-testid={`nav-${item.name.toLowerCase().replace(' ', '-')}`}
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.name}</span>
                  {item.badge && (
                    <Badge
                      variant={item.badge === "active" ? "default" : "secondary"}
                      className={cn(
                        "ml-auto text-xs",
                        item.badge === "active" 
                          ? "bg-chart-2 text-white" 
                          : "bg-primary text-primary-foreground"
                      )}
                    >
                      {item.badge}
                    </Badge>
                  )}
                  {item.badge === "active" && (
                    <span className="ml-auto w-2 h-2 bg-chart-2 rounded-full"></span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3">
          <Avatar className="w-8 h-8">
            <AvatarImage src={(user as any)?.profileImageUrl} />
            <AvatarFallback className="text-xs">
              {getUserInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-card-foreground truncate">
              {getUserDisplayName()}
            </p>
            <p className="text-xs text-muted-foreground">
              {userRole === 'admin' ? 'Admin' : 
               userRole === 'agent' ? 'Agent' : 
               (user as any)?.organizations?.[0]?.role === 'admin' ? 'Admin' : 
               (user as any)?.organizations?.[0]?.role === 'agent' ? 'Agent' : 'User'}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="text-muted-foreground hover:text-card-foreground"
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
