// Role-based access control utilities for the client

export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  AGENT: 'agent', 
  CUSTOMER: 'customer'
} as const;

export type Role = typeof ROLES[keyof typeof ROLES];

// Define permissions for each role
export const PERMISSIONS = {
  // Organization management
  MANAGE_ORGANIZATION: 'manage_organization',
  MANAGE_TEAM: 'manage_team',
  MANAGE_SETTINGS: 'manage_settings',
  
  // Ticket management
  VIEW_ALL_TICKETS: 'view_all_tickets',
  CREATE_TICKETS: 'create_tickets',
  ASSIGN_TICKETS: 'assign_tickets',
  RESOLVE_TICKETS: 'resolve_tickets',
  DELETE_TICKETS: 'delete_tickets',
  
  // Live chat
  VIEW_LIVE_CHAT: 'view_live_chat',
  MANAGE_LIVE_CHAT: 'manage_live_chat',
  
  // Content management
  MANAGE_HELP_CENTER: 'manage_help_center',
  MANAGE_CONTACT_FORMS: 'manage_contact_forms',
  MANAGE_CHATBOT: 'manage_chatbot',
  
  // Analytics and reporting
  VIEW_ANALYTICS: 'view_analytics',
  VIEW_REPORTS: 'view_reports',
  
  // User management
  INVITE_USERS: 'invite_users',
  REMOVE_USERS: 'remove_users',
  CHANGE_USER_ROLES: 'change_user_roles'
} as const;

export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];

// Role-based permissions mapping
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [ROLES.SUPER_ADMIN]: [
    // Super admin has all permissions plus system-wide access
    PERMISSIONS.MANAGE_ORGANIZATION,
    PERMISSIONS.MANAGE_TEAM,
    PERMISSIONS.MANAGE_SETTINGS,
    PERMISSIONS.VIEW_ALL_TICKETS,
    PERMISSIONS.CREATE_TICKETS,
    PERMISSIONS.ASSIGN_TICKETS,
    PERMISSIONS.RESOLVE_TICKETS,
    PERMISSIONS.DELETE_TICKETS,
    PERMISSIONS.VIEW_LIVE_CHAT,
    PERMISSIONS.MANAGE_LIVE_CHAT,
    PERMISSIONS.MANAGE_HELP_CENTER,
    PERMISSIONS.MANAGE_CONTACT_FORMS,
    PERMISSIONS.MANAGE_CHATBOT,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.INVITE_USERS,
    PERMISSIONS.REMOVE_USERS,
    PERMISSIONS.CHANGE_USER_ROLES
  ],
  [ROLES.ADMIN]: [
    // Full access to everything
    PERMISSIONS.MANAGE_ORGANIZATION,
    PERMISSIONS.MANAGE_TEAM,
    PERMISSIONS.MANAGE_SETTINGS,
    PERMISSIONS.VIEW_ALL_TICKETS,
    PERMISSIONS.CREATE_TICKETS,
    PERMISSIONS.ASSIGN_TICKETS,
    PERMISSIONS.RESOLVE_TICKETS,
    PERMISSIONS.DELETE_TICKETS,
    PERMISSIONS.VIEW_LIVE_CHAT,
    PERMISSIONS.MANAGE_LIVE_CHAT,
    PERMISSIONS.MANAGE_HELP_CENTER,
    PERMISSIONS.MANAGE_CONTACT_FORMS,
    PERMISSIONS.MANAGE_CHATBOT,
    PERMISSIONS.VIEW_ANALYTICS,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.INVITE_USERS,
    PERMISSIONS.REMOVE_USERS,
    PERMISSIONS.CHANGE_USER_ROLES
  ],
  [ROLES.AGENT]: [
    // Can manage tickets and content, but not organization settings
    PERMISSIONS.VIEW_ALL_TICKETS,
    PERMISSIONS.CREATE_TICKETS,
    PERMISSIONS.ASSIGN_TICKETS,
    PERMISSIONS.RESOLVE_TICKETS,
    PERMISSIONS.VIEW_LIVE_CHAT,
    PERMISSIONS.MANAGE_LIVE_CHAT,
    PERMISSIONS.MANAGE_HELP_CENTER,
    PERMISSIONS.MANAGE_CONTACT_FORMS,
    PERMISSIONS.MANAGE_CHATBOT,
    PERMISSIONS.VIEW_ANALYTICS
  ],
  [ROLES.CUSTOMER]: [
    // Limited access - can only create tickets and view their own
    PERMISSIONS.CREATE_TICKETS
  ]
};

// Helper function to check if a role has a specific permission
export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) || false;
}

// Helper function to get user permissions
export function getUserPermissions(userRole: Role): Permission[] {
  return ROLE_PERMISSIONS[userRole] || [];
}

// Helper function to check if user can access resource
export function canAccessResource(userRole: Role, resourceType: string, action: string): boolean {
  const permissionMap: Record<string, Record<string, Permission>> = {
    organization: {
      view: PERMISSIONS.MANAGE_ORGANIZATION,
      edit: PERMISSIONS.MANAGE_ORGANIZATION,
      delete: PERMISSIONS.MANAGE_ORGANIZATION
    },
    team: {
      view: PERMISSIONS.MANAGE_TEAM,
      invite: PERMISSIONS.INVITE_USERS,
      remove: PERMISSIONS.REMOVE_USERS,
      changeRole: PERMISSIONS.CHANGE_USER_ROLES
    },
    tickets: {
      view: PERMISSIONS.VIEW_ALL_TICKETS,
      create: PERMISSIONS.CREATE_TICKETS,
      assign: PERMISSIONS.ASSIGN_TICKETS,
      resolve: PERMISSIONS.RESOLVE_TICKETS,
      delete: PERMISSIONS.DELETE_TICKETS
    },
    chat: {
      view: PERMISSIONS.VIEW_LIVE_CHAT,
      manage: PERMISSIONS.MANAGE_LIVE_CHAT
    },
    helpCenter: {
      view: PERMISSIONS.MANAGE_HELP_CENTER,
      create: PERMISSIONS.MANAGE_HELP_CENTER,
      edit: PERMISSIONS.MANAGE_HELP_CENTER,
      delete: PERMISSIONS.MANAGE_HELP_CENTER
    },
    contactForms: {
      view: PERMISSIONS.MANAGE_CONTACT_FORMS,
      create: PERMISSIONS.MANAGE_CONTACT_FORMS,
      edit: PERMISSIONS.MANAGE_CONTACT_FORMS,
      delete: PERMISSIONS.MANAGE_CONTACT_FORMS
    },
    chatbot: {
      view: PERMISSIONS.MANAGE_CHATBOT,
      create: PERMISSIONS.MANAGE_CHATBOT,
      edit: PERMISSIONS.MANAGE_CHATBOT,
      delete: PERMISSIONS.MANAGE_CHATBOT
    },
    analytics: {
      view: PERMISSIONS.VIEW_ANALYTICS
    },
    reports: {
      view: PERMISSIONS.VIEW_REPORTS
    }
  };

  const resource = permissionMap[resourceType];
  if (!resource) return false;

  const permission = resource[action];
  if (!permission) return false;

  return hasPermission(userRole, permission);
}

// Helper function to get role display name
export function getRoleDisplayName(role: Role): string {
  const roleNames: Record<Role, string> = {
    [ROLES.SUPER_ADMIN]: 'Super Administrator',
    [ROLES.ADMIN]: 'Administrator',
    [ROLES.AGENT]: 'Agent',
    [ROLES.CUSTOMER]: 'Customer'
  };
  return roleNames[role] || role;
}

// Helper function to get role color for UI
export function getRoleColor(role: Role): string {
  const roleColors: Record<Role, string> = {
    [ROLES.SUPER_ADMIN]: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
    [ROLES.ADMIN]: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
    [ROLES.AGENT]: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
    [ROLES.CUSTOMER]: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
  };
  return roleColors[role] || 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
}

// Helper function to get role icon
export function getRoleIcon(role: Role): string {
  const roleIcons: Record<Role, string> = {
    [ROLES.SUPER_ADMIN]: '⭐',
    [ROLES.ADMIN]: '👑',
    [ROLES.AGENT]: '🎧',
    [ROLES.CUSTOMER]: '👤'
  };
  return roleIcons[role] || '👤';
}

// Helper function to check if user is admin
export function isAdmin(userRole: Role): boolean {
  return userRole === ROLES.ADMIN;
}

// Helper function to check if user is agent or admin
export function isAgentOrAdmin(userRole: Role): boolean {
  return userRole === ROLES.ADMIN || userRole === ROLES.AGENT;
}

// Helper function to check if user is customer or higher
export function isCustomerOrHigher(userRole: Role): boolean {
  return Object.values(ROLES).includes(userRole);
}
