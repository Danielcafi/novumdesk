import { useAuth } from './useAuth';
import { useOrganization } from '@/contexts/OrganizationContext';
import { 
  ROLES, 
  PERMISSIONS, 
  type Role, 
  type Permission,
  hasPermission,
  getUserPermissions,
  canAccessResource,
  isAdmin,
  isAgentOrAdmin,
  isCustomerOrHigher,
  getRoleDisplayName,
  getRoleColor,
  getRoleIcon
} from '@/lib/rbac';

export function useRBAC() {
  const { user } = useAuth();
  const { userRole: orgUserRole } = useOrganization();
  
  // Use the role from the current organization context if available,
  // otherwise fall back to the first organization's role
  const userRole: Role | null = (orgUserRole as Role) || user?.organizations?.[0]?.role || null;
  
  // Helper functions that work with the current user's role
  const hasUserPermission = (permission: Permission): boolean => {
    if (!userRole) return false;
    return hasPermission(userRole, permission);
  };

  const canUserAccessResource = (resourceType: string, action: string): boolean => {
    if (!userRole) return false;
    return canAccessResource(userRole, resourceType, action);
  };

  const getUserRolePermissions = (): Permission[] => {
    if (!userRole) return [];
    return getUserPermissions(userRole);
  };

  // Role checking functions
  const userIsAdmin = (): boolean => {
    if (!userRole) return false;
    return isAdmin(userRole);
  };

  const userIsAgentOrAdmin = (): boolean => {
    if (!userRole) return false;
    return isAgentOrAdmin(userRole);
  };

  const userIsCustomerOrHigher = (): boolean => {
    if (!userRole) return false;
    return isCustomerOrHigher(userRole);
  };

  // UI helper functions
  const getUserRoleDisplayName = (): string => {
    if (!userRole) return 'Unknown';
    return getRoleDisplayName(userRole);
  };

  const getUserRoleColor = (): string => {
    if (!userRole) return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    return getRoleColor(userRole);
  };

  const getUserRoleIcon = (): string => {
    if (!userRole) return '👤';
    return getRoleIcon(userRole);
  };

  // Permission checking for common actions
  const canManageOrganization = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_ORGANIZATION);
  const canManageTeam = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_TEAM);
  const canManageSettings = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_SETTINGS);
  const canViewAllTickets = (): boolean => hasUserPermission(PERMISSIONS.VIEW_ALL_TICKETS);
  const canCreateTickets = (): boolean => hasUserPermission(PERMISSIONS.CREATE_TICKETS);
  const canAssignTickets = (): boolean => hasUserPermission(PERMISSIONS.ASSIGN_TICKETS);
  const canResolveTickets = (): boolean => hasUserPermission(PERMISSIONS.RESOLVE_TICKETS);
  const canDeleteTickets = (): boolean => hasUserPermission(PERMISSIONS.DELETE_TICKETS);
  const canViewLiveChat = (): boolean => hasUserPermission(PERMISSIONS.VIEW_LIVE_CHAT);
  const canManageLiveChat = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_LIVE_CHAT);
  const canManageHelpCenter = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_HELP_CENTER);
  const canManageContactForms = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_CONTACT_FORMS);
  const canManageChatbot = (): boolean => hasUserPermission(PERMISSIONS.MANAGE_CHATBOT);
  const canViewAnalytics = (): boolean => hasUserPermission(PERMISSIONS.VIEW_ANALYTICS);
  const canViewReports = (): boolean => hasUserPermission(PERMISSIONS.VIEW_REPORTS);
  const canInviteUsers = (): boolean => hasUserPermission(PERMISSIONS.INVITE_USERS);
  const canRemoveUsers = (): boolean => hasUserPermission(PERMISSIONS.REMOVE_USERS);
  const canChangeUserRoles = (): boolean => hasUserPermission(PERMISSIONS.CHANGE_USER_ROLES);

  return {
    // User role info
    userRole,
    userRoleDisplayName: getUserRoleDisplayName(),
    userRoleColor: getUserRoleColor(),
    userRoleIcon: getUserRoleIcon(),
    
    // Permission checking
    hasPermission: hasUserPermission,
    canAccessResource: canUserAccessResource,
    getUserPermissions: getUserRolePermissions,
    
    // Role checking
    isAdmin: userIsAdmin,
    isAgentOrAdmin: userIsAgentOrAdmin,
    isCustomerOrHigher: userIsCustomerOrHigher,
    
    // Specific permission checks
    canManageOrganization,
    canManageTeam,
    canManageSettings,
    canViewAllTickets,
    canCreateTickets,
    canAssignTickets,
    canResolveTickets,
    canDeleteTickets,
    canViewLiveChat,
    canManageLiveChat,
    canManageHelpCenter,
    canManageContactForms,
    canManageChatbot,
    canViewAnalytics,
    canViewReports,
    canInviteUsers,
    canRemoveUsers,
    canChangeUserRoles,
    
    // Constants for use in components
    ROLES,
    PERMISSIONS
  };
}
