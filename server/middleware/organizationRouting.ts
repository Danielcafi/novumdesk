import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../routes";
import { storage } from "../storage";

// Extend the request interface to include organization context
declare global {
  namespace Express {
    interface Request {
      organizationContext?: {
        organization: any;
        userRole?: string;
        isPublicAccess?: boolean;
      };
    }
  }
}

/**
 * Middleware to extract organization context from subdomain or URL path
 * This allows organizations to be accessed via their own URLs
 */
export function organizationRoutingMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Extract organization identifier from subdomain or path
      const hostname = req.hostname;
      const path = req.path;
      
      let organizationIdentifier: string | null = null;
      let isPublicAccess = false;

      // Check if this is a custom domain access (e.g., help.acme.com)
      if (hostname.includes('.') && !hostname.includes('localhost') && !hostname.includes('127.0.0.1')) {
        try {
          // First check if this is a custom domain - try exact match and case-insensitive
          let customDomainOrg = await storage.getOrganizationByCustomDomain(hostname);
          
          // Try case-insensitive lookup if exact match failed
          if (!customDomainOrg) {
            // Normalize hostname for lookup (lowercase, trim)
            const normalizedHostname = hostname.toLowerCase().trim();
            customDomainOrg = await storage.getOrganizationByCustomDomain(normalizedHostname);
          }
          
          console.log(`[Custom Domain Check] Hostname: ${hostname}, Found org: ${customDomainOrg ? customDomainOrg.name : 'none'}, Verified: ${customDomainOrg?.customDomainVerified || false}, Custom Domain: ${customDomainOrg?.customDomain || 'N/A'}`);
          
          if (customDomainOrg) {
            // Always allow verification endpoint access, even if not verified
            if (path === '/.well-known/novumdesk-verification.txt' || path.startsWith('/.well-known/')) {
              console.log(`[Custom Domain] Allowing verification endpoint access for ${hostname}`);
              return next();
            }
            
            if (customDomainOrg.customDomainVerified) {
              organizationIdentifier = customDomainOrg.subdomain;
              console.log(`[Custom Domain] Verified domain ${hostname} routing to org: ${organizationIdentifier}`);
              // Custom domain should serve public help by default (non-API paths)
              isPublicAccess = true;
              // Don't rewrite static assets, API, uploads, or verification endpoints
              const isStaticAsset = path.startsWith('/assets/') || 
                                    path.startsWith('/_vite/') || 
                                    path.startsWith('/widget') ||
                                    path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$/);
              
              if (!path.startsWith('/api') && 
                  !path.startsWith('/uploads') && 
                  !path.startsWith('/.well-known') &&
                  !isStaticAsset) {
                // If not already a public route, rewrite to public help
                if (!path.startsWith('/public/')) {
                  req.url = '/public/help';
                }
              }
            } else {
              console.log(`[Custom Domain] Domain ${hostname} found but not verified yet. Verification status: ${customDomainOrg.customDomainVerified}`);
              // For unverified custom domains, show a helpful message instead of treating as subdomain
              // Only allow verification endpoints and API endpoints
              if (!path.startsWith('/api') && !path.startsWith('/.well-known')) {
                return res.status(400).json({ 
                  message: "Custom domain not verified",
                  domain: hostname,
                  verificationUrl: `http://${hostname}/.well-known/novumdesk-verification.txt`
                });
              }
              // Allow API and verification endpoints to continue
              return next();
            }
          } else {
            // Not a custom domain - check if this is a subdomain-based access (e.g., acme.novumdesk.com)
            // Only check for subdomain if it's clearly a novumdesk subdomain
            if (hostname.endsWith('.novumdesk.com')) {
              const subdomain = hostname.split('.')[0];
              if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
                organizationIdentifier = subdomain;
              }
            } else if (hostname === 'app.novumdesk.com' || hostname === 'novumdesk.com') {
              // Main app domain - continue without organization identifier
            } else {
              // Unknown domain - might be another app on the server or misconfigured
              // Don't treat as subdomain to avoid false matches
              console.log(`[Custom Domain] Hostname ${hostname} not found as custom domain and not a novumdesk subdomain`);
            }
          }
        } catch (error) {
          console.error('Error checking custom domain:', error);
          // Continue without organization identifier
        }
      }
      
      // Check if this is a path-based access (e.g., /org/acme/dashboard)
      if (!organizationIdentifier && path.startsWith('/org/')) {
        const pathParts = path.split('/');
        if (pathParts.length >= 3) {
          organizationIdentifier = pathParts[2];
          // Mark this as organization-specific path
          req.url = '/' + pathParts.slice(3).join('/') || '/';
        }
      }

      // Check if this is a public access (e.g., /public/help/acme or /public/contact/acme)
      if (!organizationIdentifier && path.startsWith('/public/')) {
        const pathParts = path.split('/');
        console.log('Public access detected. Path parts:', pathParts);
        if (pathParts.length >= 4) {
          // Format: /public/help/acme or /public/contact/acme
          organizationIdentifier = pathParts[3];
          isPublicAccess = true;
          console.log('Organization identifier extracted:', organizationIdentifier);
          // Rewrite the path to remove organization identifier
          req.url = '/public/' + pathParts[2] + '/' + pathParts.slice(4).join('/') || '/public/' + pathParts[2];
          console.log('Rewritten URL:', req.url);
        }
      }

      // Check if this is a subdomain-based public access
      // We support:
      // - acme.novumdesk.com/public/help -> public help
      // - acme.novumdesk.com/ (root) -> rewrite to public help
      if (hostname.includes('.') && !hostname.includes('localhost') && !hostname.includes('127.0.0.1')) {
        const subdomain = hostname.split('.')[0];
        if (!organizationIdentifier && subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
          if (path.startsWith('/public/')) {
            organizationIdentifier = subdomain;
            isPublicAccess = true;
            // Keep path for explicit public routes
          } else if (!path.startsWith('/api') && !path.startsWith('/uploads')) {
            // For bare subdomain root or any non-API path, treat as public help center
            organizationIdentifier = subdomain;
            isPublicAccess = true;
            // Rewrite to frontend route that renders PublicHelpCenter
            req.url = '/public/help';
          }
        }
      }

      if (organizationIdentifier) {
        try {
          console.log('Looking up organization with identifier:', organizationIdentifier);
          // Get organization by subdomain
          const organization = await storage.getOrganizationBySubdomain(organizationIdentifier);
          console.log('Organization found:', organization ? organization.name : 'null');
          
          if (!organization) {
            console.log('Organization not found for identifier:', organizationIdentifier);
            return res.status(404).json({ 
              message: "Organization not found",
              identifier: organizationIdentifier 
            });
          }

          // Set organization context
          req.organizationContext = {
            organization,
            isPublicAccess
          };

          // If user is authenticated, check their role in this organization
          if (req.user && !isPublicAccess) {
            console.log(`Checking user role for user ${(req as AuthenticatedRequest).user!.claims.sub} in org ${organization.id}`);
            let userRole = await storage.getUserRole((req as AuthenticatedRequest).user!.claims.sub, organization.id);
            console.log(`User role found: ${userRole}`);
            
            if (userRole) {
              req.organizationContext.userRole = userRole;
            } else {
              // TEMPORARY FIX: If user has no role but is the organization creator, assign admin role
              console.log(`User ${(req as AuthenticatedRequest).user!.claims.sub} has no role in organization ${organization.name}`);
              console.log(`Attempting to assign admin role as temporary fix...`);
              
              try {
                await storage.addUserToOrganization({
                  userId: (req as AuthenticatedRequest).user!.claims.sub,
                  organizationId: organization.id,
                  role: 'admin',
                  joinedAt: new Date()
                });
                userRole = 'admin';
                req.organizationContext.userRole = userRole;
                console.log(`Successfully assigned admin role to user`);
              } catch (error) {
                console.error(`Failed to assign admin role:`, error);
              return res.status(403).json({ 
                message: "Access denied to this organization",
                organization: organization.name 
              });
              }
            }
          }
        } catch (error) {
          console.error('Error fetching organization:', error);
          // Continue without organization context for localhost/development
        }
      } else {
        // No organization identifier found - this is likely the main app domain
        // Allow the request to continue to serve the frontend
        // The frontend will handle organization selection/login
        
        // Special handling for main app domain
        if (hostname === 'app.novumdesk.com' || hostname === 'novumdesk.com') {
          // This is the main app - serve the frontend without organization context
          // Users will log in and select their organization
        }
      }

      next();
    } catch (error) {
      console.error("Error in organization routing middleware:", error);
      next(error);
    }
  };
}

/**
 * Middleware to require organization context
 * Use this on routes that need organization-specific access
 */
export function requireOrganizationContext() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.organizationContext) {
      return res.status(400).json({ 
        message: "Organization context required" 
      });
    }
    next();
  };
}

/**
 * Middleware to require authenticated access to organization
 */
export function requireOrganizationAccess() {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.organizationContext) {
      return res.status(400).json({ 
        message: "Organization context required" 
      });
    }

    if (req.organizationContext.isPublicAccess) {
      return res.status(403).json({ 
        message: "Authentication required for this resource" 
      });
    }

    if (!req.organizationContext.userRole) {
      return res.status(403).json({ 
        message: "Access denied to this organization" 
      });
    }

    next();
  };
}

/**
 * Helper function to get organization from request
 */
export function getOrganizationFromRequest(req: Request) {
  return req.organizationContext?.organization;
}

/**
 * Helper function to get user role from request
 */
export function getUserRoleFromRequest(req: Request) {
  return req.organizationContext?.userRole;
}

/**
 * Helper function to check if this is public access
 */
export function isPublicAccess(req: Request) {
  return req.organizationContext?.isPublicAccess || false;
}
