import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../routes";

// Define role hierarchy and permissions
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

// Helper function to check if user has permission
export function userHasPermission(userRole: Role, permission: Permission): boolean {
  return hasPermission(userRole, permission);
}

// Middleware factory to require specific permissions
export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    console.log(`RBAC Check - Permission: ${permission}, UserRole: ${req.userRole}, Organization: ${req.organization?.name}`);
    
    if (!req.userRole) {
      console.log(`RBAC Error - No userRole found for user: ${req.user?.claims?.sub}`);
      return res.status(401).json({ message: "User role not found" });
    }

    if (!userHasPermission(req.userRole as Role, permission)) {
      console.log(`RBAC Error - Insufficient permissions. Required: ${permission}, UserRole: ${req.userRole}`);
      return res.status(403).json({ 
        message: "Insufficient permissions",
        required: permission,
        userRole: req.userRole
      });
    }

    console.log(`RBAC Success - User has permission: ${permission}`);
    next();
  };
}

// Middleware factory to require specific roles
export function requireRole(...roles: Role[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.userRole) {
      return res.status(401).json({ message: "User role not found" });
    }

    if (!roles.includes(req.userRole as Role)) {
      return res.status(403).json({ 
        message: "Insufficient role",
        required: roles,
        userRole: req.userRole
      });
    }

    next();
  };
}

// Middleware to require super admin role
// Super admin can be determined by:
// 1. Having super_admin role in any organization
// 2. Email in SUPER_ADMIN_EMAILS environment variable
export function requireSuperAdmin() {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user?.claims?.sub) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const userId = req.user.claims.sub;
    const userEmail = req.user.claims.email;

    // Check if user email is in super admin list
    const superAdminEmails = process.env.SUPER_ADMIN_EMAILS?.split(',').map(e => e.trim()) || [];
    if (userEmail && superAdminEmails.includes(userEmail)) {
      return next();
    }

    // Check if user has super_admin role in any organization
    try {
      const { storage } = await import("../storage");
      const userOrgs = await storage.getUserOrganizations(userId);
      const hasSuperAdminRole = userOrgs.some(org => org.role === ROLES.SUPER_ADMIN);
      
      if (hasSuperAdminRole) {
        return next();
      }
    } catch (error) {
      console.error("Error checking super admin role:", error);
    }

    return res.status(403).json({ 
      message: "Super admin access required",
      userRole: req.userRole
    });
  };
}

// Middleware to require admin role
export const requireAdmin = requireRole(ROLES.ADMIN);

// Middleware to require agent or admin role
export const requireAgentOrAdmin = requireRole(ROLES.ADMIN, ROLES.AGENT);

// Middleware to require customer or higher role
export const requireCustomerOrHigher = requireRole(ROLES.ADMIN, ROLES.AGENT, ROLES.CUSTOMER);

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
