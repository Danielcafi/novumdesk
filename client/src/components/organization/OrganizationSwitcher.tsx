import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/contexts/OrganizationContext';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Building2, 
  ChevronDown, 
  ExternalLink, 
  Globe,
  Users,
  Settings
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface OrganizationSwitcherProps {
  className?: string;
}

export function OrganizationSwitcher({ className }: OrganizationSwitcherProps) {
  const { user } = useAuth();
  const { organization, userRole, getOrganizationUrl, switchToOrganization } = useOrganization();
  const [isOpen, setIsOpen] = useState(false);

  if (!user || !organization) {
    return null;
  }

  const organizations = user.organizations || [];
  const currentOrg = organizations.find(org => org.organization.id === organization.id);

  const handleOrganizationSwitch = (org: any) => {
    setIsOpen(false);
    switchToOrganization(org.organization.subdomain);
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'agent':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
      case 'customer':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin':
        return '👑';
      case 'agent':
        return '🎧';
      case 'customer':
        return '👤';
      default:
        return '👤';
    }
  };

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "flex items-center space-x-3 px-3 py-2 h-auto w-full justify-start",
            className
          )}
        >
          <div className="flex items-center space-x-3 flex-1 min-w-0">
            <Avatar className="w-8 h-8">
              <AvatarImage src={organization.logoUrl} />
              <AvatarFallback className="text-xs">
                <Building2 className="w-4 h-4" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-sm font-medium text-card-foreground truncate">
                {organization.name}
              </p>
              <div className="flex items-center space-x-2">
                <p className="text-xs text-muted-foreground truncate">
                  {organization.subdomain}.novumdesk.com
                </p>
                <Badge
                  variant="secondary"
                  className={cn("text-xs", getRoleColor(currentOrg?.role || userRole || 'customer'))}
                >
                  {getRoleIcon(currentOrg?.role || userRole || 'customer')} {currentOrg?.role || userRole}
                </Badge>
              </div>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <DropdownMenuLabel className="flex items-center space-x-2">
          <Building2 className="w-4 h-4" />
          <span>Switch Organization</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        {organizations.map((org) => {
          const isCurrent = org.organization.id === organization.id;
          
          return (
            <DropdownMenuItem
              key={org.organization.id}
              onClick={() => handleOrganizationSwitch(org)}
              className="flex items-center space-x-3 p-3 cursor-pointer"
              disabled={isCurrent}
            >
              <Avatar className="w-8 h-8">
                <AvatarImage src={org.organization.logoUrl} />
                <AvatarFallback className="text-xs">
                  <Building2 className="w-4 h-4" />
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <p className="text-sm font-medium truncate">
                    {org.organization.name}
                  </p>
                  {isCurrent && (
                    <Badge variant="outline" className="text-xs">
                      Current
                    </Badge>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  <p className="text-xs text-muted-foreground truncate">
                    {org.organization.subdomain}.novumdesk.com
                  </p>
                  <Badge
                    variant="secondary"
                    className={cn("text-xs", getRoleColor(org.role))}
                  >
                    {getRoleIcon(org.role)} {org.role}
                  </Badge>
                </div>
              </div>
              {!isCurrent && (
                <ExternalLink className="w-4 h-4 text-muted-foreground" />
              )}
            </DropdownMenuItem>
          );
        })}
        
        <DropdownMenuSeparator />
        
        <DropdownMenuItem
          onClick={() => window.open(getOrganizationUrl(), '_blank')}
          className="flex items-center space-x-2 p-2"
        >
          <Globe className="w-4 h-4" />
          <span className="text-sm">Open in new tab</span>
        </DropdownMenuItem>
        
        {userRole === 'admin' && (
          <>
            <DropdownMenuItem
              onClick={() => window.open(getOrganizationUrl('/team'), '_blank')}
              className="flex items-center space-x-2 p-2"
            >
              <Users className="w-4 h-4" />
              <span className="text-sm">Manage Team</span>
            </DropdownMenuItem>
            
            <DropdownMenuItem
              onClick={() => window.open(getOrganizationUrl('/settings'), '_blank')}
              className="flex items-center space-x-2 p-2"
            >
              <Settings className="w-4 h-4" />
              <span className="text-sm">Organization Settings</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
