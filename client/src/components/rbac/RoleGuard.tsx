import React from 'react';
import { useRBAC } from '@/hooks/useRBAC';
import { type Role, type Permission } from '@/lib/rbac';

interface RoleGuardProps {
  children: React.ReactNode;
  roles?: Role[];
  permissions?: Permission[];
  resourceType?: string;
  action?: string;
  fallback?: React.ReactNode;
  requireAll?: boolean; // If true, user must have ALL permissions/roles, otherwise ANY
}

/**
 * RoleGuard component that conditionally renders children based on user's role and permissions
 * 
 * @param children - Content to render if user has access
 * @param roles - Array of roles that can access this content
 * @param permissions - Array of permissions required to access this content
 * @param resourceType - Resource type for resource-based access control
 * @param action - Action for resource-based access control
 * @param fallback - Content to render if user doesn't have access (optional)
 * @param requireAll - If true, user must have ALL specified permissions/roles (default: false)
 */
export function RoleGuard({
  children,
  roles = [],
  permissions = [],
  resourceType,
  action,
  fallback = null,
  requireAll = false
}: RoleGuardProps) {
  const { 
    userRole, 
    hasPermission, 
    canAccessResource,
    isAdmin,
    isAgentOrAdmin,
    isCustomerOrHigher
  } = useRBAC();

  // If no user role, deny access
  if (!userRole) {
    return <>{fallback}</>;
  }

  // Check role-based access
  let hasRoleAccess = true;
  if (roles.length > 0) {
    if (requireAll) {
      hasRoleAccess = roles.every(role => {
        switch (role) {
          case 'admin':
            return isAdmin();
          case 'agent':
            return isAgentOrAdmin();
          case 'customer':
            return isCustomerOrHigher();
          default:
            return false;
        }
      });
    } else {
      hasRoleAccess = roles.some(role => {
        switch (role) {
          case 'admin':
            return isAdmin();
          case 'agent':
            return isAgentOrAdmin();
          case 'customer':
            return isCustomerOrHigher();
          default:
            return false;
        }
      });
    }
  }

  // Check permission-based access
  let hasPermissionAccess = true;
  if (permissions.length > 0) {
    if (requireAll) {
      hasPermissionAccess = permissions.every(permission => hasPermission(permission));
    } else {
      hasPermissionAccess = permissions.some(permission => hasPermission(permission));
    }
  }

  // Check resource-based access
  let hasResourceAccess = true;
  if (resourceType && action) {
    hasResourceAccess = canAccessResource(resourceType, action);
  }

  // User has access if they pass all checks
  const hasAccess = hasRoleAccess && hasPermissionAccess && hasResourceAccess;

  return hasAccess ? <>{children}</> : <>{fallback}</>;
}

// Convenience components for common use cases
export function AdminOnly({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return (
    <RoleGuard roles={['admin']} fallback={fallback}>
      {children}
    </RoleGuard>
  );
}

export function AgentOrAdmin({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return (
    <RoleGuard roles={['admin', 'agent']} fallback={fallback}>
      {children}
    </RoleGuard>
  );
}

export function CustomerOrHigher({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  return (
    <RoleGuard roles={['admin', 'agent', 'customer']} fallback={fallback}>
      {children}
    </RoleGuard>
  );
}

// Permission-based components
export function RequirePermission({ 
  permission, 
  children, 
  fallback = null 
}: { 
  permission: Permission; 
  children: React.ReactNode; 
  fallback?: React.ReactNode;
}) {
  return (
    <RoleGuard permissions={[permission]} fallback={fallback}>
      {children}
    </RoleGuard>
  );
}

export function RequirePermissions({ 
  permissions, 
  children, 
  fallback = null,
  requireAll = false
}: { 
  permissions: Permission[]; 
  children: React.ReactNode; 
  fallback?: React.ReactNode;
  requireAll?: boolean;
}) {
  return (
    <RoleGuard permissions={permissions} fallback={fallback} requireAll={requireAll}>
      {children}
    </RoleGuard>
  );
}

// Resource-based component
export function RequireResourceAccess({ 
  resourceType, 
  action, 
  children, 
  fallback = null 
}: { 
  resourceType: string; 
  action: string; 
  children: React.ReactNode; 
  fallback?: React.ReactNode;
}) {
  return (
    <RoleGuard resourceType={resourceType} action={action} fallback={fallback}>
      {children}
    </RoleGuard>
  );
}
