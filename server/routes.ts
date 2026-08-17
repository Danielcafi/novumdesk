import 'dotenv/config';
import express, { type Express, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { google } from "googleapis";

// Global type declarations for development storage
declare global {
  var devUsers: Map<string, any> | undefined;
  var devOrganizations: Map<string, any> | undefined;
  var devUserOrgs: Map<string, any> | undefined;
  var devInvitations: Map<string, any> | undefined;
  var devMemberships: Map<string, any> | undefined;
}
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { sendTicketNotification, sendTicketUpdate, sendAssignmentNotification, sendTeamInvitation, sendChatSessionResolvedNotification, sendRoleChangedNotification, sendTicketPriorityChangeNotification, sendTicketMessageNotification, sendNewChatSessionNotification, sendChatMessageNotification, type SmtpSettings } from "./emailService";

async function notifyAdminsOfEmailFailure(organizationId: string, error: any, context: string) {
  console.warn(`Failed to send email (${context}):`, error);
  try {
    const members = await storage.getOrganizationMembers(organizationId);
    const admins = members.filter(m => m.role === 'admin');

    for (const admin of admins) {
      await storage.createNotification({
        userId: admin.userId,
        organizationId,
        type: 'error',
        title: 'Email Delivery Failed',
        message: `Failed to send email notification for: ${context}. Please check your email settings.`,
        actionUrl: '/settings?tab=email',
        actionText: 'Check Settings',
        metadata: { error: error instanceof Error ? error.message : String(error) }
      });
    }
  } catch (e) {
    console.warn('Failed to notify admins of email failure:', e);
  }
}

function getEmailSettings(organization: any) {
  const fromEmail = (organization?.emailFrom || (organization as any)?.googleWorkspaceEmail || 'helpdesk@novumdesk.com') as string;
  const smtp = (organization?.emailProvider === 'smtp') ? (organization?.smtpSettings as any) : null;
  const gmail = (organization?.emailProvider === 'google_workspace' && (organization as any)?.gmailConnected) ? {
    accessToken: (organization as any).gmailAccessToken,
    refreshToken: (organization as any).gmailRefreshToken,
    tokenExpiry: (organization as any).gmailTokenExpiry,
    email: (organization as any).googleWorkspaceEmail,
    fromName: (organization as any).googleWorkspaceFromName || (organization as any).smtpSettings?.fromName,
    organizationId: organization.id
  } : null;
  const fromName = organization?.emailProvider === 'novumdesk'
    ? ((organization as any)?.novumdeskFromName || undefined)
    : (gmail?.fromName || smtp?.fromName || undefined);

  return { fromEmail, smtp, gmail, fromName };
}
import { metricsService } from "./services/metricsService";
import { registerApiRoutes } from "./routes/api";
import {
  insertTicketSchema,
  insertTicketMessageSchema,
  insertChatSessionSchema,
  insertChatMessageSchema,
  insertHelpArticleSchema,
  insertHelpCategorySchema,
  insertContactFormSchema,
  insertChatbotQuerySchema,
  insertOrganizationSchema,
  insertOrganizationMemberSchema,
  insertEmailTemplateSchema,
  insertEmailTriggerSchema,
  organizations,
  users,
  type Organization
} from "@shared/schema";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "./db";
import {
  requirePermission,
  requireRole,
  requireAdmin,
  requireAgentOrAdmin,
  requireSuperAdmin,
  PERMISSIONS,
  ROLES
} from "./middleware/rbac";
import { generateApiKey } from "./middleware/apiAuth";
import {
  organizationRoutingMiddleware,
  requireOrganizationContext,
  requireOrganizationAccess,
  getOrganizationFromRequest,
  getUserRoleFromRequest,
  isPublicAccess
} from "./middleware/organizationRouting";

export interface AuthenticatedRequest extends Request {
  user?: any;
  organization?: Organization;
  userRole?: string;
  file?: Express.Multer.File;
}

// WebSocket connection tracking
const chatConnections = new Map<string, WebSocket>();
const sessionConnections = new Map<string, Set<string>>();

// Helper function to generate description from form data
function generateDescriptionFromFormData(data: Record<string, any>, fields: any[]): string {
  let description = '';

  fields.forEach(field => {
    if (data[field.name] !== undefined && data[field.name] !== '') {
      description += `**${field.label}:** ${data[field.name]}\n\n`;
    }
  });

  return description.trim() || 'No details provided.';
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize global development storage
  if (!global.devUsers) global.devUsers = new Map();
  if (!global.devOrganizations) global.devOrganizations = new Map();
  if (!global.devUserOrgs) global.devUserOrgs = new Map();
  if (!global.devInvitations) global.devInvitations = new Map();
  if (!global.devMemberships) global.devMemberships = new Map();

  // Create uploads directory if it doesn't exist
  const uploadsDir = path.join(process.cwd(), 'uploads', 'profiles');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  // Configure multer for file uploads
  const storage_config = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, `profile-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
  });

  const upload = multer({
    storage: storage_config,
    limits: {
      fileSize: 5 * 1024 * 1024, // 5MB limit
    },
    fileFilter: (req, file, cb) => {
      if (file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files are allowed'));
      }
    }
  });

  // Auth middleware
  await setupAuth(app);

  // Serve uploaded files
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // Organization routing middleware - must come after auth
  app.use(organizationRoutingMiddleware());

  // External API routes
  registerApiRoutes(app);

  // Legacy middleware to get user's organization (for backward compatibility)
  const withOrganization = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user?.claims?.sub) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const userId = req.user.claims.sub;

    // If organization context is already set by routing middleware, use it
    if (req.organizationContext) {
      req.organization = req.organizationContext.organization;

      // If userRole wasn't set by routing middleware (because req.user wasn't available yet),
      // look it up now that we have authentication
      if (!req.organizationContext.userRole && req.organization) {
        console.log(`Looking up user role for user ${userId} in org ${req.organization.id}`);
        const userRole = await storage.getUserRole(userId, req.organization.id);
        req.userRole = userRole || undefined;
        req.organizationContext.userRole = req.userRole;
        console.log(`User role found: ${req.userRole}`);
      } else {
        req.userRole = req.organizationContext.userRole;
      }

      console.log(`Organization context found: org=${req.organization?.name}, role=${req.userRole}`);
      return next();
    }

    // Fallback to legacy behavior - get user's first organization
    console.log(`Getting organizations for user: ${userId}`);
    const organizations = await storage.getUserOrganizations(userId);
    console.log(`Found ${organizations.length} organizations for user`);

    if (organizations.length === 0) {
      return res.status(403).json({ message: "No organization access" });
    }

    // For now, use the first organization
    req.organization = organizations[0].organization;
    req.userRole = organizations[0].role;
    console.log(`Using organization: ${req.organization?.name}, role: ${req.userRole}`);
    next();
  };

  // ==================== ORGANIZATION SETTINGS ROUTES ====================

  // Get basic organization info
  app.get('/api/organization', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
    try {
      const organization = req.organization!;
      res.json({
        organization: {
          id: organization.id,
          name: organization.name,
          subdomain: organization.subdomain,
          organizationKey: organization.organizationKey,
          logoUrl: organization.logoUrl,
          primaryColor: organization.primaryColor,
          emailFrom: organization.emailFrom,
          customDomain: organization.customDomain,
          customDomainVerified: organization.customDomainVerified,
          createdAt: organization.createdAt,
          updatedAt: organization.updatedAt,
          // Add default values for missing properties
          timezone: 'UTC',
          businessHours: {
            monday: { start: '09:00', end: '17:00', enabled: true },
            tuesday: { start: '09:00', end: '17:00', enabled: true },
            wednesday: { start: '09:00', end: '17:00', enabled: true },
            thursday: { start: '09:00', end: '17:00', enabled: true },
            friday: { start: '09:00', end: '17:00', enabled: true },
            saturday: { start: '09:00', end: '17:00', enabled: false },
            sunday: { start: '09:00', end: '17:00', enabled: false },
          },
          autoAssignment: true,
          ticketPrefix: 'TK',
          emailProvider: 'novumdesk',
          googleWorkspaceEmail: '',
          webhookUrl: '',
          apiKeyEnabled: false,
        },
        userRole: req.userRole || 'admin',
        isPublicAccess: false,
        accessMethod: 'legacy'
      });
    } catch (error) {
      console.error('Error fetching organization:', error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Helper function to get DNS routing instructions
  async function getDnsRoutingInstructions(req: AuthenticatedRequest, customDomain?: string | null) {
    const baseUrl = process.env.BASE_URL || req.protocol + '://' + req.get('host');
    let serverHostname: string | null = null;
    let serverIp: string | null = null;

    // First, check if SERVER_IP is explicitly set in environment
    if (process.env.SERVER_IP) {
      serverIp = process.env.SERVER_IP;
      console.log('Using SERVER_IP from environment:', serverIp);
    }

    try {
      if (baseUrl) {
        const url = new URL(baseUrl);
        serverHostname = url.hostname;
      }
    } catch (e) {
      // If BASE_URL is not a valid URL, use request hostname
      serverHostname = req.get('host')?.split(':')[0] || null;
    }

    console.log('Detected server hostname:', serverHostname);
    console.log('BASE_URL:', process.env.BASE_URL);

    // Try to resolve hostname to IP address using DNS (only if not already set)
    if (!serverIp && serverHostname &&
      !serverHostname.includes('localhost') &&
      !serverHostname.includes('127.0.0.1')) {
      try {
        const dns = await import('dns/promises');
        const addresses = await dns.resolve4(serverHostname);
        if (addresses && addresses.length > 0) {
          serverIp = addresses[0];
          console.log('Resolved IP from DNS:', serverIp, 'for hostname:', serverHostname);
        }
      } catch (dnsError) {
        // DNS lookup failed, will use hostname for CNAME instead
        console.log('DNS lookup failed for', serverHostname, dnsError);
      }
    }

    // If hostname is a main domain (not localhost/127.0.0.1), we can use it for CNAME
    const canUseCname = serverHostname &&
      !serverHostname.includes('localhost') &&
      !serverHostname.includes('127.0.0.1') &&
      !serverHostname.includes('vercel.app') &&
      !serverHostname.includes('railway.app') &&
      !serverHostname.includes('render.com');

    console.log('Final server IP:', serverIp);
    console.log('Can use CNAME:', canUseCname, 'with hostname:', serverHostname);

    return {
      aRecord: {
        type: 'A',
        name: customDomain && customDomain.includes('.') ? customDomain.split('.')[0] : '@',
        pointsTo: serverIp || 'YOUR_SERVER_IP',
        note: serverIp
          ? `Your server IP address: ${serverIp}`
          : serverHostname
            ? `Resolve IP for ${serverHostname} using: dig +short ${serverHostname} or nslookup ${serverHostname}`
            : 'Get your server IP from your hosting provider'
      },
      cnameRecord: {
        type: 'CNAME',
        name: customDomain && customDomain.includes('.') ? customDomain.split('.')[0] : '@',
        pointsTo: canUseCname ? serverHostname! : 'YOUR_SERVER_HOSTNAME',
        available: canUseCname,
        note: canUseCname
          ? `Point to ${serverHostname}`
          : 'Not available. Use A record instead.'
      },
      note: canUseCname
        ? `Recommended: Use CNAME pointing to ${serverHostname} for easier management.`
        : serverIp
          ? `Use A record pointing to ${serverIp}`
          : 'You will need to configure an A record pointing to your server IP address. Contact your hosting provider if you need the IP address.'
    };
  }

  // Get organization settings
  app.get('/api/organization/settings', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
    try {
      const organization = req.organization!;
      const customDomain = organization.customDomain;

      // Get DNS routing instructions if custom domain is set
      let dnsRoutingInstructions = null;
      if (customDomain) {
        dnsRoutingInstructions = await getDnsRoutingInstructions(req, customDomain);
      }

      // Check SSL certificate status if custom domain is verified
      let sslCertificateInfo = null;
      if (customDomain && organization.customDomainVerified) {
        try {
          const { checkSSLCertificate } = await import('./services/sslCertificateChecker');
          const certInfo = await checkSSLCertificate(customDomain);
          // Serialize dates to strings for JSON response
          sslCertificateInfo = {
            ...certInfo,
            validFrom: certInfo.validFrom?.toISOString(),
            validTo: certInfo.validTo?.toISOString(),
          };
        } catch (error) {
          console.error('Error checking SSL certificate:', error);
          // Don't fail the request if SSL check fails
        }
      }

      res.json({
        name: organization.name,
        timezone: (organization as any).timezone || 'UTC',
        businessHours: (organization as any).businessHours || {
          enabled: false,
          start: '09:00',
          end: '17:00',
          days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
        },
        autoAssignment: (organization as any).autoAssignment ?? true,
        ticketPrefix: (organization as any).ticketPrefix || 'TK',
        emailProvider: (organization as any).emailProvider || 'novumdesk',
        smtpSettings: organization.smtpSettings || null,
        googleWorkspaceEmail: (organization as any).googleWorkspaceEmail || '',
        gmailConnected: (organization as any).gmailConnected || false,
        webhookUrl: '',
        apiKeyEnabled: false,
        organizationKey: organization.organizationKey,
        subdomain: organization.subdomain,
        customDomain: organization.customDomain || null,
        customDomainVerified: organization.customDomainVerified || false,
        customDomainVerificationToken: organization.customDomainVerificationToken || null,
        dnsRoutingInstructions: dnsRoutingInstructions,
        sslCertificateInfo: sslCertificateInfo,
      });
    } catch (error) {
      console.error('Error fetching organization settings:', error);
      res.status(500).json({ message: 'Failed to fetch settings' });
    }
  });

  // Update general settings
  app.patch('/api/organization/settings/general', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { organizationName, timezone, businessHours, autoAssignment, ticketPrefix } = req.body;

      const updates = {
        name: organizationName,
        ticketPrefix: ticketPrefix,
        timezone: timezone,
        businessHours: businessHours,
        autoAssignment: autoAssignment,
        updatedAt: new Date()
      };

      const updatedOrg = await storage.updateOrganization(req.organization!.id, updates);
      res.json({ message: 'General settings updated successfully', organization: updatedOrg });
    } catch (error) {
      console.error('Error updating general settings:', error);
      res.status(500).json({ message: 'Failed to update general settings' });
    }
  });


  // Google OAuth Client Setup
  const getOAuth2Client = () => {
    return new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      `${process.env.BASE_URL || 'https://api.novumdesk.com'}/api/auth/google/callback`
    );
  };

  // Google OAuth Connect Route
  app.get('/api/auth/google/connect', isAuthenticated, withOrganization, requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        console.error('Google OAuth credentials missing');
        return res.status(500).json({ message: 'Google OAuth not configured' });
      }

      const oauth2Client = getOAuth2Client();

      const scopes = [
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile'
      ];

      const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: scopes,
        state: req.organization!.id, // Pass organizationId in state
        prompt: 'consent' // Force consent to ensure refresh token is returned
      });

      res.json({ url });
    } catch (error) {
      console.error('Error generating Google Auth URL:', error);
      res.status(500).json({ message: 'Failed to generate auth URL' });
    }
  });

  // Google OAuth Callback Route
  app.get('/api/auth/google/callback', async (req, res) => {
    const { code, state, error } = req.query;

    if (error) {
      console.error('Google OAuth error:', error);
      return res.redirect('/settings?tab=email&error=gmail_connection_failed');
    }

    if (!code || typeof code !== 'string') {
      return res.redirect('/settings?tab=email&error=invalid_code');
    }

    try {
      const oauth2Client = getOAuth2Client();
      const { tokens } = await oauth2Client.getToken(code);
      oauth2Client.setCredentials(tokens);

      const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
      const userInfo = await oauth2.userinfo.get();
      const email = userInfo.data.email;
      const organizationId = state as string;

      if (!organizationId) {
        throw new Error('No organization ID in state');
      }

      // Update organization
      await storage.updateOrganization(organizationId, {
        emailProvider: 'google_workspace',
        googleWorkspaceEmail: email || undefined,
        gmailAccessToken: tokens.access_token || undefined,
        gmailRefreshToken: tokens.refresh_token || undefined,
        gmailTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
        gmailConnected: true,
        updatedAt: new Date()
      });

      res.redirect('/settings?tab=email&success=gmail_connected');
    } catch (error) {
      console.error('Error in Google OAuth callback:', error);
      res.redirect('/settings?tab=email&error=gmail_connection_failed');
    }
  });

  app.post('/api/auth/google/disconnect', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.organization) {
        return res.status(400).json({ message: "Organization context required" });
      }

      await storage.updateOrganization(req.organization.id, {
        gmailAccessToken: null,
        gmailRefreshToken: null,
        gmailTokenExpiry: null,
        gmailConnected: false,
        emailProvider: 'novumdesk' // Fallback to novumdesk
      });

      res.json({ message: "Google Workspace disconnected successfully" });
    } catch (error) {
      console.error('Error disconnecting Google Workspace:', error);
      res.status(500).json({ message: "Failed to disconnect Google Workspace" });
    }
  });

  // Update email settings
  app.patch('/api/organization/settings/email', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { provider, novumdeskFromName, smtpHost, smtpPort, smtpUsername, smtpPassword, smtpSecure, smtpFromName, googleWorkspaceEmail, googleWorkspaceFromName } = req.body;

      // Determine From Name based on provider
      const fromName = provider === 'google_workspace'
        ? (googleWorkspaceFromName || undefined)
        : provider === 'smtp'
          ? (smtpFromName || undefined)
          : undefined;

      const updates: any = {
        emailProvider: provider,
        googleWorkspaceEmail: provider === 'google_workspace' ? googleWorkspaceEmail : null,
        // Store SMTP settings for both 'smtp' and 'google_workspace' providers
        smtpSettings: provider === 'smtp' ? {
          host: smtpHost,
          port: smtpPort,
          username: smtpUsername,
          password: smtpPassword,
          secure: smtpSecure,
          fromName: fromName
        } : (provider === 'google_workspace' ? (req.organization!.smtpSettings || null) : null),
        updatedAt: new Date()
      };

      // Store Novumdesk From Name separately (we'll use a JSONB field or add a new column)
      // For now, we'll store it in a metadata field or reuse existing structure
      if (provider === 'novumdesk' && novumdeskFromName) {
        updates.novumdeskFromName = novumdeskFromName;
      } else if (provider !== 'novumdesk') {
        updates.novumdeskFromName = null;
      }

      const updatedOrg = await storage.updateOrganization(req.organization!.id, updates);
      res.json({ message: 'Email settings updated successfully', organization: updatedOrg });
    } catch (error) {
      console.error('Error updating email settings:', error);
      res.status(500).json({ message: 'Failed to update email settings' });
    }
  });

  // Update API settings
  app.patch('/api/organization/settings/api', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { webhookUrl, apiKeyEnabled } = req.body;

      const updates = {
        name: req.organization!.name, // Keep existing name
        updatedAt: new Date()
      };

      const updatedOrg = await storage.updateOrganization(req.organization!.id, updates);
      res.json({ message: 'API settings updated successfully', organization: updatedOrg });
    } catch (error) {
      console.error('Error updating API settings:', error);
      res.status(500).json({ message: 'Failed to update API settings' });
    }
  });

  // Update branding settings
  app.patch('/api/organization/branding', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { name, subdomain, logoUrl, primaryColor, emailFrom } = req.body;

      // Build updates object - only include fields that are explicitly provided
      const updates: any = {
        updatedAt: new Date()
      };

      // Only update fields that are explicitly provided in the request
      if (name !== undefined) {
        updates.name = name;
      }
      if (subdomain !== undefined) {
        updates.subdomain = subdomain;
      }
      if (logoUrl !== undefined) {
        updates.logoUrl = logoUrl;
      }
      if (primaryColor !== undefined) {
        updates.primaryColor = primaryColor;
      }
      if (emailFrom !== undefined) {
        updates.emailFrom = emailFrom;
      }

      const updatedOrg = await storage.updateOrganization(req.organization!.id, updates);
      res.json({ message: 'Branding updated successfully', organization: updatedOrg });
    } catch (error) {
      console.error('Error updating branding:', error);
      res.status(500).json({ message: 'Failed to update branding' });
    }
  });

  // Upload organization logo
  app.post('/api/organization/logo', isAuthenticated, withOrganization, requireAdmin, upload.single('logo'), async (req: AuthenticatedRequest, res) => {
    try {
      console.log('Organization logo upload request received');
      console.log('Request file:', req.file);
      console.log('Organization:', req.organization?.name);

      if (!req.file) {
        console.log('No logo file provided');
        return res.status(400).json({ message: 'No logo file provided' });
      }

      // Generate logo URL (in production, this would be uploaded to a CDN)
      const logoUrl = `/uploads/profiles/${req.file.filename}`;
      console.log('Generated logo URL:', logoUrl);

      // Update organization with new logo URL
      const updates = {
        logoUrl,
        updatedAt: new Date()
      };

      console.log('Updating organization with logo URL...');
      const updatedOrg = await storage.updateOrganization(req.organization!.id, updates);
      console.log('Organization update successful:', updatedOrg);

      res.json({
        message: 'Logo uploaded successfully',
        logoUrl,
        organization: updatedOrg
      });
    } catch (error) {
      console.error('Error uploading logo:', error);
      res.status(500).json({ message: 'Failed to upload logo' });
    }
  });

  // Get API key
  app.get('/api/organization/api-key', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const apiKeys = await storage.getApiKeys(req.organization!.id);
      const activeApiKey = apiKeys.find(key => key.isActive);

      if (!activeApiKey) {
        return res.json({ apiKey: null });
      }

      res.json({ apiKey: activeApiKey.key });
    } catch (error) {
      console.error('Error fetching API key:', error);
      res.status(500).json({ message: 'Failed to fetch API key' });
    }
  });

  // Regenerate API key
  app.post('/api/organization/api-key/regenerate', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      // Deactivate existing API keys
      const existingKeys = await storage.getApiKeys(req.organization!.id);
      for (const key of existingKeys) {
        if (key.isActive) {
          await storage.updateApiKey(key.id, { isActive: false });
        }
      }

      // Create new API key
      const newApiKey = await storage.createApiKey({
        organizationId: req.organization!.id,
        name: 'Main API Key',
        key: generateApiKey(),
        permissions: ['tickets:read', 'tickets:write', 'organization:read'],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      res.json({ apiKey: newApiKey.key });
    } catch (error) {
      console.error('Error regenerating API key:', error);
      res.status(500).json({ message: 'Failed to regenerate API key' });
    }
  });

  // Note: Custom domain routes are defined later in the file (see line ~585)

  // Organization-specific routes (accessible via /org/{subdomain}/...)
  app.get('/org/:subdomain/dashboard', isAuthenticated, requireOrganizationAccess, async (req: AuthenticatedRequest, res) => {
    try {
      const organization = getOrganizationFromRequest(req);
      const userRole = getUserRoleFromRequest(req);

      if (!organization) {
        return res.status(404).json({ message: "Organization not found" });
      }

      // Get dashboard stats for this organization
      const [ticketStats, activeChatSessions] = await Promise.all([
        storage.getTicketStats(organization.id),
        storage.getChatSessions(organization.id, 'active'),
      ]);

      // Pull real metrics for the last 30 days
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - 30);
      const orgMetrics = await metricsService.getOrganizationMetrics(organization.id, startDate, endDate);

      const formatMinutes = (mins: number) => {
        if (!mins || mins <= 0) return '0m';
        if (mins < 60) return `${Math.round(mins)}m`;
        const hours = mins / 60;
        return `${hours.toFixed(1)}h`;
      };
      const responseTime = formatMinutes(orgMetrics.avgResponseTime || 0);
      const satisfaction = typeof orgMetrics.customerSatisfaction === 'number' ? Number(orgMetrics.customerSatisfaction.toFixed(1)) : 0;

      res.json({
        organization,
        userRole,
        stats: {
          openTickets: ticketStats.open,
          responseTime,
          activeChats: activeChatSessions.length,
          satisfaction,
          ticketStats,
        }
      });
    } catch (error) {
      console.error("Error fetching organization dashboard:", error);
      res.status(500).json({ message: "Failed to fetch dashboard" });
    }
  });

  app.get('/org/:subdomain/tickets', isAuthenticated, requireOrganizationAccess, requirePermission(PERMISSIONS.VIEW_ALL_TICKETS), async (req: AuthenticatedRequest, res) => {
    try {
      const organization = getOrganizationFromRequest(req);
      const limit = parseInt(req.query.limit as string) || 50;
      const tickets = await storage.getTickets(organization!.id, limit);
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching organization tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  app.get('/org/:subdomain/team', isAuthenticated, requireOrganizationAccess, requirePermission(PERMISSIONS.MANAGE_TEAM), async (req: AuthenticatedRequest, res) => {
    try {
      const organization = getOrganizationFromRequest(req);
      const members = await storage.getOrganizationMembers(organization!.id);
      res.json(members);
    } catch (error) {
      console.error("Error fetching organization team:", error);
      res.status(500).json({ message: "Failed to fetch team members" });
    }
  });

  // Organization context endpoint
  app.get('/api/org/context', isAuthenticated, requireOrganizationContext, async (req: AuthenticatedRequest, res) => {
    try {
      const organization = getOrganizationFromRequest(req);
      const userRole = getUserRoleFromRequest(req);
      const isPublic = isPublicAccess(req);

      res.json({
        organization,
        userRole,
        isPublicAccess: isPublic,
        accessMethod: req.organizationContext ? 'organization-specific' : 'legacy'
      });
    } catch (error) {
      console.error("Error fetching organization context:", error);
      res.status(500).json({ message: "Failed to fetch organization context" });
    }
  });

  // Custom domain management routes
  app.post('/api/organizations/:id/custom-domain', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.params.id;
      const { customDomain } = req.body;

      if (!customDomain || typeof customDomain !== 'string') {
        return res.status(400).json({ message: "Custom domain is required" });
      }

      // Validate domain format
      const domainRegex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?(\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?)*$/;
      if (!domainRegex.test(customDomain)) {
        return res.status(400).json({ message: "Invalid domain format" });
      }

      // Check if domain is already in use
      const existingOrg = await storage.getOrganizationByCustomDomain(customDomain);
      if (existingOrg && existingOrg.id !== organizationId) {
        return res.status(409).json({ message: "Domain is already in use by another organization" });
      }

      // Generate verification token
      const verificationToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

      const organization = await storage.updateOrganizationCustomDomain(organizationId, customDomain, verificationToken);

      // Get DNS routing instructions
      const dnsRouting = await getDnsRoutingInstructions(req, customDomain);

      res.json({
        organization,
        verificationToken,
        verificationUrl: `https://${customDomain}/.well-known/novumdesk-verification.txt`,
        dnsInstructions: {
          verification: {
            recordType: 'TXT',
            name: '_novumdesk-verification',
            value: verificationToken
          },
          routing: dnsRouting
        }
      });
    } catch (error) {
      console.error("Error setting custom domain:", error);
      res.status(500).json({ message: "Failed to set custom domain" });
    }
  });

  app.delete('/api/organizations/:id/custom-domain', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.params.id;

      // Get the organization to retrieve the custom domain before deletion
      const org = await storage.getOrganizationById(organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      const customDomain = org.customDomain;

      const [organization] = await db
        .update(organizations)
        .set({
          customDomain: null,
          customDomainVerified: false,
          customDomainVerificationToken: null,
          updatedAt: new Date()
        })
        .where(eq(organizations.id, organizationId))
        .returning();

      // Remove nginx configuration if auto-configure is enabled
      if (customDomain && process.env.AUTO_CONFIGURE_NGINX === 'true') {
        try {
          const { removeDomainFromNginx } = await import('./services/nginxManager');
          console.log(`Auto-removing nginx config for domain: ${customDomain}`);
          const nginxResult = await removeDomainFromNginx(customDomain);
          if (nginxResult.success) {
            console.log(`Nginx config removed successfully for ${customDomain}`);
          } else {
            console.warn(`Nginx removal warning for ${customDomain}:`, nginxResult.message);
          }
        } catch (nginxError: any) {
          console.error(`Failed to auto-remove nginx config for ${customDomain}:`, nginxError);
          // Don't fail the deletion if nginx removal fails
        }
      }

      res.json({ organization });
    } catch (error) {
      console.error("Error removing custom domain:", error);
      res.status(500).json({ message: "Failed to remove custom domain" });
    }
  });

  // Install SSL certificate for custom domain
  app.post('/api/organizations/:id/install-ssl', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.params.id || req.organization!.id;
      const organization = req.organization!;

      if (!organization || !organization.customDomain || !organization.customDomainVerified) {
        return res.status(400).json({
          message: "Custom domain must be verified before installing SSL certificate"
        });
      }

      const customDomain = organization.customDomain;

      console.log(`Installing SSL certificate for domain: ${customDomain}`);

      // Provision SSL certificate using certbot
      const { provisionSSLCertificate } = await import('./services/nginxManager');
      const sslProvisioned = await provisionSSLCertificate(customDomain);

      if (!sslProvisioned) {
        return res.status(500).json({
          message: "Failed to install SSL certificate. Please check server logs for details.",
          details: "Make sure certbot is installed and configured. See documentation for setup instructions."
        });
      }

      // Update nginx config to use the new certificate
      const { configureDomainInNginx } = await import('./services/nginxManager');
      const nginxResult = await configureDomainInNginx(customDomain, {
        port: parseInt(process.env.PORT || '5000', 10),
        sslCertificatePath: `/etc/letsencrypt/live/${customDomain}/fullchain.pem`,
        sslCertificateKeyPath: `/etc/letsencrypt/live/${customDomain}/privkey.pem`,
      });

      if (!nginxResult.success) {
        console.warn(`SSL certificate installed but nginx config update failed: ${nginxResult.message}`);
      }

      // Re-check SSL certificate status
      const { checkSSLCertificate } = await import('./services/sslCertificateChecker');
      const certInfo = await checkSSLCertificate(customDomain);

      // Serialize dates to strings for JSON response
      const sslInfo = {
        ...certInfo,
        validFrom: certInfo.validFrom?.toISOString(),
        validTo: certInfo.validTo?.toISOString(),
      };

      res.json({
        message: "SSL certificate installed successfully",
        success: true,
        sslCertificateInfo: sslInfo,
        nginxConfigured: nginxResult.success,
      });
    } catch (error) {
      console.error("Error installing SSL certificate:", error);
      res.status(500).json({
        message: "Failed to install SSL certificate",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Manual verification endpoint (admin only, bypasses DNS checks if routing is verified)
  app.post('/api/organizations/:id/manual-verify-domain', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.params.id || req.organization!.id;
      const organization = req.organization!;

      if (!organization || !organization.customDomain) {
        return res.status(400).json({ message: "No custom domain configured" });
      }

      const customDomain = organization.customDomain;

      // Check if routing is verified
      const dns = await import('dns/promises');
      let routingVerified = false;

      try {
        const customDomainIps = await dns.resolve4(customDomain);
        if (process.env.SERVER_IP && customDomainIps.includes(process.env.SERVER_IP)) {
          routingVerified = true;
        }
      } catch (error) {
        // Routing not verified
      }

      if (!routingVerified) {
        return res.status(400).json({
          message: "Cannot manually verify: Domain is not routing to our server. Please set up DNS first."
        });
      }

      // Manually verify the domain
      const updatedOrganization = await storage.verifyCustomDomain(organizationId);
      console.log(`Domain ${customDomain} manually verified by admin`);

      // Automatically configure nginx for the verified domain
      let nginxConfigResult = null;
      if (process.env.AUTO_CONFIGURE_NGINX === 'true') {
        try {
          const { configureDomainInNginx } = await import('./services/nginxManager');
          console.log(`Auto-configuring nginx for domain: ${customDomain}`);
          nginxConfigResult = await configureDomainInNginx(customDomain, {
            port: parseInt(process.env.PORT || '5000', 10),
          });

          if (nginxConfigResult.success) {
            console.log(`Nginx configured successfully for ${customDomain}`);
          } else {
            console.warn(`Nginx configuration warning for ${customDomain}:`, nginxConfigResult.message);
          }
        } catch (nginxError: any) {
          console.error(`Failed to auto-configure nginx for ${customDomain}:`, nginxError);
        }
      }

      res.json({
        message: "Domain manually verified successfully",
        organization: updatedOrganization,
        note: "Domain was manually verified. SSL certificate setup is recommended for production use.",
        nginxConfigured: nginxConfigResult?.success || false,
        nginxMessage: nginxConfigResult?.message
      });
    } catch (error) {
      console.error("Error manually verifying custom domain:", error);
      res.status(500).json({ message: "Failed to manually verify domain", error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  app.post('/api/organizations/:id/verify-domain', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.params.id || req.organization!.id;
      const organization = req.organization!;

      if (!organization || !organization.customDomain || !organization.customDomainVerificationToken) {
        return res.status(400).json({ message: "No custom domain to verify" });
      }

      const customDomain = organization.customDomain;
      const verificationToken = organization.customDomainVerificationToken;

      console.log(`Verifying domain: ${customDomain} with token: ${verificationToken}`);

      // Check TXT record for verification
      const dns = await import('dns/promises');
      let txtRecordsFound = false;
      let verificationRecordFound = false;
      let allTxtRecords: string[] = [];

      // First, check routing to determine if HTTP verification is possible
      let routingVerified = false;
      const baseUrl = process.env.BASE_URL || req.protocol + '://' + req.get('host');
      let serverHostname: string | null = null;

      try {
        if (baseUrl) {
          const url = new URL(baseUrl);
          serverHostname = url.hostname;
        }
      } catch (e) {
        serverHostname = req.get('host')?.split(':')[0] || null;
      }

      try {
        // Check if custom domain resolves
        const customDomainIps = await dns.resolve4(customDomain);
        console.log(`Custom domain ${customDomain} resolves to IPs:`, customDomainIps);

        // If we have a server IP, check if it matches
        if (process.env.SERVER_IP) {
          routingVerified = customDomainIps.includes(process.env.SERVER_IP);
          console.log(`Routing verified (A record): ${routingVerified}, Expected IP: ${process.env.SERVER_IP}`);
        } else if (serverHostname && !serverHostname.includes('localhost') && !serverHostname.includes('127.0.0.1')) {
          // Check if custom domain points to our server hostname (CNAME)
          try {
            const serverIps = await dns.resolve4(serverHostname);
            const hasMatchingIp = customDomainIps.some(ip => serverIps.includes(ip));
            if (hasMatchingIp) {
              routingVerified = true;
              console.log(`Routing verified (CNAME/A record): Domain points to server hostname ${serverHostname}`);
            }

            // Also check CNAME record directly
            try {
              const cnameRecords = await dns.resolveCname(customDomain);
              console.log(`CNAME records for ${customDomain}:`, cnameRecords);
              if (cnameRecords.some(cname => cname.includes(serverHostname!))) {
                routingVerified = true;
                console.log(`Routing verified (CNAME record): Points to ${serverHostname}`);
              }
            } catch (cnameError) {
              // CNAME not found, that's okay - might be using A record
              console.log(`No CNAME record found (using A record likely)`);
            }
          } catch (serverResolveError) {
            console.log(`Could not resolve server hostname ${serverHostname}:`, serverResolveError);
          }
        }
      } catch (routingError: any) {
        console.log(`DNS resolution check failed for ${customDomain}:`, routingError.message);
      }

      // Try multiple TXT record lookup patterns
      const txtLookupPatterns = [
        `_novumdesk-verification.${customDomain}`, // Standard format for subdomains
        `_novumdesk-verification`, // Alternative for some DNS providers
        customDomain, // Root domain TXT records
      ];

      for (const pattern of txtLookupPatterns) {
        try {
          const txtRecords = await dns.resolveTxt(pattern);
          console.log(`TXT records found for ${pattern}:`, txtRecords);

          txtRecordsFound = true;

          // TXT records are returned as arrays of string arrays
          for (const record of txtRecords) {
            const recordValue = Array.isArray(record) ? record.join('') : record;
            allTxtRecords.push(recordValue);

            // Check for exact match or contains token
            if (recordValue === verificationToken || recordValue.trim() === verificationToken) {
              verificationRecordFound = true;
              console.log(`Verification token found in DNS record at ${pattern}: ${recordValue}`);
              break;
            }
          }

          if (verificationRecordFound) break;
        } catch (txtError: any) {
          console.log(`DNS TXT lookup failed for ${pattern}: ${txtError.code} - ${txtError.message}`);
        }
      }

      // If TXT record not found, try HTTP verification as alternative
      // Note: HTTP verification is now independent of routing status to avoid circular dependency
      let httpVerificationPassed = false;
      if (!verificationRecordFound) {
        // Try HTTPS first, then HTTP as fallback
        const http = await import('http');
        const https = await import('https');
        const protocols = [
          { module: https, url: `https://${customDomain}/.well-known/novumdesk-verification.txt`, name: 'HTTPS' },
          { module: http, url: `http://${customDomain}/.well-known/novumdesk-verification.txt`, name: 'HTTP' }
        ];

        for (const protocol of protocols) {
          try {
            console.log(`Attempting ${protocol.name} verification at: ${protocol.url}`);

            const response = await new Promise<string>((resolve, reject) => {
              const options: any = {
                timeout: 5000,
              };

              if (protocol.module === https) {
                options.rejectUnauthorized = false; // Allow self-signed certs during setup
              }

              const req = protocol.module.get(protocol.url, options, (res) => {
                let data = '';
                res.on('data', (chunk) => data += chunk);
                res.on('end', () => {
                  if (res.statusCode === 200) {
                    resolve(data.trim());
                  } else {
                    reject(new Error(`HTTP ${res.statusCode}`));
                  }
                });
              });
              req.on('error', reject);
              req.on('timeout', () => {
                req.destroy();
                reject(new Error('Request timeout'));
              });
            });

            if (response === verificationToken || response.trim() === verificationToken) {
              httpVerificationPassed = true;
              verificationRecordFound = true; // Consider HTTP verification as valid
              console.log(`${protocol.name} verification passed: Token matches via ${protocol.name} endpoint`);
              break;
            } else {
              console.log(`${protocol.name} verification failed: Token mismatch. Got: "${response}", Expected: "${verificationToken}"`);
            }
          } catch (httpError: any) {
            console.log(`${protocol.name} verification failed: ${httpError.message}`);
            // Continue to next protocol
          }
        }
      }


      // Require either TXT record or HTTP verification (if routing is already verified)
      if (!verificationRecordFound) {
        const errorDetails: any = {
          txtRecordFound: txtRecordsFound,
          verificationTokenMatch: false,
          routingVerified: routingVerified,
          httpVerificationPassed: httpVerificationPassed,
          allTxtRecordsFound: allTxtRecords,
          verificationUrl: `https://${customDomain}/.well-known/novumdesk-verification.txt`
        };

        let errorMessage = "Domain verification failed. We couldn't verify ownership of your domain.\n\n";
        errorMessage += `🔍 Verification Methods Attempted:\n`;
        errorMessage += `1. TXT Record Lookup: ${txtRecordsFound ? '✅ Found records' : '❌ Not found'}${txtRecordsFound && !verificationRecordFound ? ' (but token mismatch)' : ''}\n`;
        errorMessage += `2. HTTP Verification: ${httpVerificationPassed ? '✅ Passed' : '❌ Failed'}\n\n`;

        errorMessage += `📋 Required TXT Record:\n`;
        errorMessage += `  Type: TXT\n`;
        errorMessage += `  Name/Host: _novumdesk-verification\n`;
        errorMessage += `  Value: ${verificationToken}\n\n`;

        errorMessage += `💡 DNS Provider Notes:\n`;
        errorMessage += `  - Some providers require: _novumdesk-verification.${customDomain}\n`;
        errorMessage += `  - Others accept just: _novumdesk-verification\n`;
        errorMessage += `  - The value must match EXACTLY (no extra spaces)\n\n`;

        if (allTxtRecords.length > 0) {
          errorMessage += `📝 TXT Records Found (but didn't match):\n`;
          errorMessage += allTxtRecords.map(r => `  - "${r}"\n`).join('');
          errorMessage += `  Expected: "${verificationToken}"\n\n`;
        }

        errorMessage += `🌐 DNS Routing Status:\n`;
        errorMessage += `  Domain: ${customDomain}\n`;
        errorMessage += `  A Record: ${routingVerified ? '✅ Points to our server' : '❌ Not pointing to our server'}\n`;
        if (routingVerified && process.env.SERVER_IP) {
          errorMessage += `  Server IP: ${process.env.SERVER_IP}\n`;
        }
        errorMessage += `\n`;

        errorMessage += `💡 Next Steps:\n`;
        if (!txtRecordsFound && !routingVerified) {
          errorMessage += `1. Add the TXT record above to your DNS provider\n`;
          errorMessage += `2. Add an A record: ${customDomain.split('.')[0]} → ${process.env.SERVER_IP || 'YOUR_SERVER_IP'}\n`;
          errorMessage += `3. Wait 5-10 minutes for DNS propagation\n`;
          errorMessage += `4. Click "Verify Domain" again\n`;
        } else if (!txtRecordsFound && routingVerified) {
          errorMessage += `1. Add the TXT record above to your DNS provider\n`;
          errorMessage += `2. Wait 5-10 minutes for DNS propagation\n`;
          errorMessage += `3. Click "Verify Domain" again\n`;
          errorMessage += `\n`;
          errorMessage += `✅ Good news: Your A record is already working!\n`;
        } else if (txtRecordsFound && !verificationRecordFound) {
          errorMessage += `1. Check that the TXT record value matches EXACTLY: ${verificationToken}\n`;
          errorMessage += `2. Remove any extra spaces or quotes from the value\n`;
          errorMessage += `3. Try using the full domain format: _novumdesk-verification.${customDomain}\n`;
          errorMessage += `4. Wait a few more minutes for DNS propagation\n`;
          errorMessage += `5. Click "Verify Domain" again\n`;
        }

        if (!routingVerified) {
          errorMessage += `\n⚠️  Warning: Your domain is not routing to our server yet.\n`;
          errorMessage += `   Add an A record: ${customDomain.split('.')[0]} → ${process.env.SERVER_IP || 'YOUR_SERVER_IP'}\n`;
        }

        errorMessage += `\n🔗 Verification Endpoint:\n`;
        errorMessage += `   ${errorDetails.verificationUrl}\n`;
        errorMessage += `   This should return: ${verificationToken}\n`;

        return res.status(400).json({
          message: "Domain verification failed",
          details: errorDetails,
          error: errorMessage
        });
      }

      // Domain is verified
      const updatedOrganization = await storage.verifyCustomDomain(organizationId);
      console.log(`Domain ${customDomain} verified successfully`);

      // Automatically configure nginx for the verified domain
      let nginxConfigResult = null;
      if (process.env.AUTO_CONFIGURE_NGINX === 'true') {
        try {
          const { configureDomainInNginx } = await import('./services/nginxManager');
          console.log(`Auto-configuring nginx for domain: ${customDomain}`);
          nginxConfigResult = await configureDomainInNginx(customDomain, {
            port: parseInt(process.env.PORT || '5000', 10),
          });

          if (nginxConfigResult.success) {
            console.log(`Nginx configured successfully for ${customDomain}`);
          } else {
            console.warn(`Nginx configuration warning for ${customDomain}:`, nginxConfigResult.message);
          }
        } catch (nginxError: any) {
          console.error(`Failed to auto-configure nginx for ${customDomain}:`, nginxError);
          // Don't fail the verification if nginx config fails - it can be done manually
        }
      }

      const verificationMethod = httpVerificationPassed ? 'HTTP endpoint' : 'DNS TXT record';
      res.json({
        message: `Domain verified successfully via ${verificationMethod}`,
        organization: updatedOrganization,
        details: {
          txtRecordFound: txtRecordsFound,
          verificationTokenMatch: verificationRecordFound,
          routingVerified: routingVerified,
          httpVerificationPassed: httpVerificationPassed,
          verificationMethod: verificationMethod,
          nginxConfigured: nginxConfigResult?.success || false,
          nginxMessage: nginxConfigResult?.message
        }
      });
    } catch (error) {
      console.error("Error verifying custom domain:", error);
      res.status(500).json({ message: "Failed to verify custom domain", error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Domain verification endpoint (public)
  app.get('/.well-known/novumdesk-verification.txt', async (req: Request, res: Response) => {
    try {
      const hostname = req.hostname;
      console.log(`[Verification Endpoint] Request for hostname: ${hostname}`);
      const organization = await storage.getOrganizationByCustomDomain(hostname);

      if (organization && organization.customDomainVerificationToken) {
        console.log(`[Verification Endpoint] Serving token for ${hostname}: ${organization.customDomainVerificationToken}`);
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.send(organization.customDomainVerificationToken);
      } else {
        console.log(`[Verification Endpoint] No organization found for hostname: ${hostname}`);
        res.status(404).send('Not found');
      }
    } catch (error) {
      console.error("Error serving verification file:", error);
      res.status(500).send('Internal server error');
    }
  });

  // DNS test endpoint (for debugging)
  app.get('/api/organizations/:id/test-dns', isAuthenticated, withOrganization, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const organization = req.organization!;

      if (!organization || !organization.customDomain) {
        return res.status(400).json({ message: "No custom domain configured" });
      }

      const customDomain = organization.customDomain;
      const verificationToken = organization.customDomainVerificationToken;

      const dns = await import('dns/promises');
      const results: any = {
        customDomain,
        checks: {}
      };

      // Check TXT record
      try {
        const txtRecords = await dns.resolveTxt(`_novumdesk-verification.${customDomain}`);
        results.checks.txtRecord = {
          found: true,
          records: txtRecords.map(r => Array.isArray(r) ? r.join('') : r),
          verificationTokenMatch: false
        };

        for (const record of txtRecords) {
          const recordValue = Array.isArray(record) ? record.join('') : record;
          if (recordValue === verificationToken || recordValue.includes(verificationToken)) {
            results.checks.txtRecord.verificationTokenMatch = true;
            break;
          }
        }
      } catch (txtError: any) {
        results.checks.txtRecord = {
          found: false,
          error: txtError.message
        };
      }

      // Check A record (IP resolution)
      try {
        const aRecords = await dns.resolve4(customDomain);
        results.checks.aRecord = {
          found: true,
          ips: aRecords
        };
      } catch (aError: any) {
        results.checks.aRecord = {
          found: false,
          error: aError.message
        };
      }

      // Check CNAME record
      try {
        const cnameRecords = await dns.resolveCname(customDomain);
        results.checks.cnameRecord = {
          found: true,
          records: cnameRecords
        };
      } catch (cnameError: any) {
        results.checks.cnameRecord = {
          found: false,
          error: cnameError.message
        };
      }

      // Check if domain resolves to our server
      const baseUrl = process.env.BASE_URL || req.protocol + '://' + req.get('host');
      let serverHostname: string | null = null;

      try {
        if (baseUrl) {
          const url = new URL(baseUrl);
          serverHostname = url.hostname;
        }
      } catch (e) {
        serverHostname = req.get('host')?.split(':')[0] || null;
      }

      if (serverHostname && !serverHostname.includes('localhost') && !serverHostname.includes('127.0.0.1')) {
        try {
          const serverIps = await dns.resolve4(serverHostname);
          results.serverInfo = {
            hostname: serverHostname,
            ips: serverIps
          };

          if (results.checks.aRecord && results.checks.aRecord.found) {
            const hasMatchingIp = results.checks.aRecord.ips.some((ip: string) => serverIps.includes(ip));
            results.checks.routingToServer = hasMatchingIp;
          }
        } catch (serverError: any) {
          results.serverInfo = {
            hostname: serverHostname,
            error: serverError.message
          };
        }
      }

      res.json(results);
    } catch (error) {
      console.error("Error testing DNS:", error);
      res.status(500).json({ message: "Failed to test DNS", error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = (req as any).user!.claims.sub;
      console.log('Fetching user for ID:', userId);

      // For development, check in-memory storage first
      if (global.devUsers && global.devUsers.has(userId)) {
        const user = global.devUsers.get(userId);
        const organizations = [];

        // Get user's organizations from in-memory storage
        if (global.devUserOrgs) {
          for (const [key, userOrg] of Array.from(global.devUserOrgs.entries())) {
            if (userOrg.userId === userId && global.devOrganizations) {
              const org = global.devOrganizations.get(userOrg.organizationId);
              if (org) {
                organizations.push({
                  ...userOrg,
                  organization: org
                });
              }
            }
          }
        }

        console.log('Returning dev user:', { ...user, organizations });
        return res.json({ ...user, organizations });
      }

      // Fallback to database storage
      const user = await storage.getUser(userId);
      if (!user) {
        console.log('User not found in database for ID:', userId);
        return res.status(404).json({ message: "User not found" });
      }

      const organizations = await storage.getUserOrganizations(userId);
      console.log('Returning database user:', { ...user, organizations });
      res.json({ ...user, organizations });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || !(user as any).passwordHash) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      const ok = await bcrypt.compare(password, (user as any).passwordHash);
      if (!ok) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = jwt.sign(
        {
          sub: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        process.env.JWT_SECRET || process.env.SESSION_SECRET || 'dev-secret',
        { expiresIn: '7d' }
      );

      return res.json({
        message: "Login successful",
        token,
        user
      });
    } catch (error) {
      console.error("Error during login:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    try {
      // Clear the session cookie
      res.clearCookie('dev-auth');
      res.json({ message: "Logout successful" });
    } catch (error) {
      console.error("Error during logout:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Profile photo upload route
  app.post('/api/profile/upload-photo', isAuthenticated, upload.single('profileImage'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      console.log('Profile photo upload request received');
      console.log('Request body:', req.body);
      console.log('Request file:', req.file);
      console.log('User:', req.user);

      if (!req.file) {
        console.log('No file uploaded');
        return res.status(400).json({ message: "No file uploaded" });
      }

      const userId = req.user!.claims.sub;
      const profileImageUrl = `/uploads/profiles/${req.file.filename}`;

      console.log('Processing upload for user:', userId);
      console.log('File details:', {
        originalname: req.file.originalname,
        filename: req.file.filename,
        mimetype: req.file.mimetype,
        size: req.file.size
      });

      // Update user profile image in database
      if (db) {
        console.log('Updating user profile image in database...');
        const [updatedUser] = await db
          .update(users)
          .set({
            profileImageUrl,
            updatedAt: new Date()
          })
          .where(eq(users.id, userId))
          .returning();
        console.log('Database update successful:', updatedUser);
      } else {
        console.log('Using development storage fallback...');
        // Fallback to development storage
        if (global.devUsers && global.devUsers.has(userId)) {
          const user = global.devUsers.get(userId);
          user.profileImageUrl = profileImageUrl;
          user.updatedAt = new Date();
          global.devUsers.set(userId, user);
          console.log('Development storage update successful');
        } else {
          console.log('User not found in development storage');
        }
      }

      res.json({
        message: "Profile photo uploaded successfully",
        profileImageUrl
      });
    } catch (error) {
      console.error("Error uploading profile photo:", error);
      res.status(500).json({ message: "Failed to upload profile photo" });
    }
  });

  // Update user profile
  app.patch('/api/profile', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { firstName, lastName, email } = req.body;
      const userId = req.user!.claims.sub;

      console.log('Profile update request for user:', userId);
      console.log('Update data:', { firstName, lastName, email });
      console.log('Request body:', req.body);

      const updates: any = {
        updatedAt: new Date()
      };

      if (firstName !== undefined) updates.firstName = firstName;
      if (lastName !== undefined) updates.lastName = lastName;
      if (email !== undefined) updates.email = email;

      console.log('Updates to apply:', updates);

      if (db) {
        const [updatedUser] = await db
          .update(users)
          .set(updates)
          .where(eq(users.id, userId))
          .returning();

        res.json({
          message: "Profile updated successfully",
          user: updatedUser
        });
      } else {
        // Fallback to development storage
        if (global.devUsers && global.devUsers.has(userId)) {
          const user = global.devUsers.get(userId);
          Object.assign(user, updates);
          global.devUsers.set(userId, user);

          res.json({
            message: "Profile updated successfully",
            user: user
          });
        } else {
          res.status(404).json({ message: "User not found" });
        }
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Change user password
  app.patch('/api/profile/password', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.claims.sub;
      const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: 'Current and new password are required' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters' });
      }

      let userRecord: any | null = null;
      if (db) {
        const found = await db.select().from(users).where(eq(users.id, userId));
        userRecord = found?.[0] || null;
      } else if (global.devUsers && global.devUsers.has(userId)) {
        userRecord = global.devUsers.get(userId);
      }

      if (!userRecord || !userRecord.passwordHash) {
        return res.status(400).json({ message: 'Password change not available for this account' });
      }

      const matches = await bcrypt.compare(currentPassword, userRecord.passwordHash);
      if (!matches) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }

      const newHash = await bcrypt.hash(newPassword, 10);

      if (db) {
        await db
          .update(users)
          .set({ passwordHash: newHash, updatedAt: new Date() })
          .where(eq(users.id, userId));
      } else if (global.devUsers && global.devUsers.has(userId)) {
        const u = global.devUsers.get(userId);
        u.passwordHash = newHash;
        u.updatedAt = new Date();
        global.devUsers.set(userId, u);
      }

      res.json({ message: 'Password updated successfully' });
    } catch (error) {
      console.error('Error changing password:', error);
      res.status(500).json({ message: 'Failed to change password' });
    }
  });

  // Update notification preferences
  app.patch('/api/profile/notifications', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user!.claims.sub;
      const { notificationPreferences } = req.body as { notificationPreferences?: any };

      if (!notificationPreferences) {
        return res.status(400).json({ message: 'Notification preferences are required' });
      }

      if (db) {
        const [updatedUser] = await db
          .update(users)
          .set({
            notificationPreferences,
            updatedAt: new Date()
          })
          .where(eq(users.id, userId))
          .returning();

        res.json({
          message: "Notification preferences updated successfully",
          user: updatedUser
        });
      } else {
        // Fallback to development storage
        if (global.devUsers && global.devUsers.has(userId)) {
          const user = global.devUsers.get(userId);
          user.notificationPreferences = notificationPreferences;
          user.updatedAt = new Date();
          global.devUsers.set(userId, user);

          res.json({
            message: "Notification preferences updated successfully",
            user: user
          });
        } else {
          res.status(404).json({ message: "User not found" });
        }
      }
    } catch (error) {
      console.error("Error updating notification preferences:", error);
      res.status(500).json({ message: "Failed to update notification preferences" });
    }
  });

  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const { firstName, lastName, email, password, organizationName, invitationToken } = req.body;

      // Validate required fields
      if (!firstName || !lastName || !email || !password) {
        return res.status(400).json({ message: "All fields are required" });
      }

      // For regular signup, organizationName is required
      if (!invitationToken && !organizationName) {
        return res.status(400).json({ message: "Organization name is required" });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: "Please enter a valid email address" });
      }

      // Validate password length
      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters long" });
      }

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ message: "User with this email already exists" });
      }

      // Generate unique user ID
      const userId = `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      // Hash password and create user in DB
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await storage.upsertUser({
        id: userId,
        email,
        firstName,
        lastName,
        profileImageUrl: null as any,
        passwordHash,
      } as any);

      let createdOrg;
      let userRole = 'admin';

      if (invitationToken) {
        // Handle invitation-based signup
        try {
          console.log('Processing invitation signup for token:', invitationToken);

          // Validate invitation token
          const invitation = await storage.validateInvitationToken(invitationToken);
          if (!invitation) {
            return res.status(400).json({ message: "Invalid or expired invitation" });
          }

          // Check if email matches invitation
          if (invitation.email && invitation.email !== email) {
            return res.status(400).json({
              message: `This invitation is for ${invitation.email}. Please use the correct email address.`
            });
          }

          // Accept invitation and create organization membership
          const invitationResult = await storage.acceptInvitation(invitationToken, userId);
          if (!invitationResult) {
            return res.status(500).json({ message: "Failed to process invitation" });
          }

          createdOrg = invitationResult.organization;
          userRole = invitationResult.membership.role;

          console.log('Invitation accepted successfully:', {
            userId,
            organizationId: invitationResult.membership.organizationId,
            role: invitationResult.membership.role
          });

        } catch (error) {
          console.error('Error processing invitation:', error);
          return res.status(400).json({
            message: error instanceof Error ? error.message : "Invalid invitation"
          });
        }
      } else {
        // Handle regular signup (create new organization)
        // Generate unique organization ID and subdomain
        const orgId = `org-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const subdomain = organizationName.toLowerCase()
          .replace(/[^a-z0-9]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '') + `-${Math.random().toString(36).substr(2, 4)}`;

        // Create organization (requires organizationKey)
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const numbers = '0123456789';
        let organizationKey = '';
        for (let i = 0; i < 3; i++) {
          organizationKey += letters.charAt(Math.floor(Math.random() * letters.length));
        }
        for (let i = 0; i < 3; i++) {
          organizationKey += numbers.charAt(Math.floor(Math.random() * numbers.length));
        }

        const organization = {
          id: orgId,
          name: organizationName,
          subdomain,
          organizationKey,
          emailFrom: email,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        // Create user-organization relationship
        const userOrg = {
          userId,
          organizationId: orgId,
          role: userRole, // First user becomes admin
          joinedAt: new Date()
        };

        // Persist org and membership
        createdOrg = await storage.createOrganization(organization as any);
        await storage.addUserToOrganization(userOrg as any);
      }

      const token = jwt.sign(
        { sub: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
        process.env.JWT_SECRET || process.env.SESSION_SECRET || 'dev-secret',
        { expiresIn: '7d' }
      );

      res.status(201).json({
        message: invitationToken
          ? "Account created and invitation accepted successfully"
          : "Account created successfully",
        token,
        user: {
          ...user,
          role: userRole
        },
        organization: createdOrg
      });
    } catch (error) {
      console.error("Error during signup:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Team invitation endpoints
  app.post('/api/team/invite', isAuthenticated, withOrganization, requireAgentOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const { email, role, message } = req.body;
      const organizationId = req.organization!.id;
      const organization = req.organization!;
      const invitedBy = req.user!.claims.sub;

      if (!email || !role) {
        return res.status(400).json({ message: "Email and role are required" });
      }

      // Check if user is already a member
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        // Check if user is already in this organization
        const userOrgs = await storage.getUserOrganizations(existingUser.id);
        const isAlreadyMember = userOrgs.some((userOrg: any) => userOrg.organizationId === organizationId);

        if (isAlreadyMember) {
          return res.status(400).json({ message: "User is already a member of this organization" });
        }
      }

      // Create invitation
      const invitation = await storage.createTeamInvitation({
        organizationId,
        email,
        role,
        invitedBy,
        message,
      });

      // Get inviter's name
      const inviter = await storage.getUser(invitedBy);
      const inviterName = inviter
        ? `${inviter.firstName || ''} ${inviter.lastName || ''}`.trim() || inviter.email
        : req.user!.claims.email || 'Someone';

      const { fromEmail, smtp, gmail, fromName } = getEmailSettings(organization);

      // Construct invitation link
      const baseUrl = process.env.BASE_URL || req.protocol + '://' + req.get('host');
      const invitationLink = `${baseUrl}/signup?token=${invitation.token}`;

      // Send invitation email
      try {
        await sendTeamInvitation(
          email,
          organization.name,
          inviterName,
          role,
          invitation.token,
          message,
          invitationLink,
          fromEmail,
          smtp || undefined,
          gmail,
          fromName
        );
        console.log(`Invitation email sent to ${email} for role ${role} in organization ${organization.name}`);
      } catch (emailError) {
      await notifyAdminsOfEmailFailure(req.organization!.id, emailError, "Team Invitation");
      // Continue even if email fails - invitation is still created
    }

    res.status(201).json({
      message: "Invitation sent successfully",
      invitation: {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        expiresAt: invitation.expiresAt,
      }
    });
  } catch (error) {
    console.error("Error creating team invitation:", error);
    res.status(500).json({ message: "Failed to send invitation" });
  }
});

app.get('/api/team/invitations', isAuthenticated, withOrganization, requireAgentOrAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const invitations = await storage.getTeamInvitations(organizationId);

    res.json({ invitations });
  } catch (error) {
    console.error("Error fetching team invitations:", error);
    res.status(500).json({ message: "Failed to fetch invitations" });
  }
});

// Get invitation details by token (public endpoint for signup page)
app.get('/api/public/invitations/:token', async (req: Request, res: Response) => {
  try {
    const token = req.params.token;
    const invitation = await storage.validateInvitationToken(token);

    // Return invitation details without sensitive info
    res.json({
      email: invitation.email,
      role: invitation.role,
      organizationName: invitation.organization?.name,
      organizationId: invitation.organization?.id,
      invitedBy: invitation.invitedBy,
      message: invitation.message,
    });
  } catch (error) {
    console.error("Error fetching invitation:", error);
    const errorMessage = error instanceof Error ? error.message : "Invalid invitation token";

    // Return 404 for "not found" errors, 400 for other errors
    const statusCode = errorMessage.includes('not found') || errorMessage.includes('expired') || errorMessage.includes('already been used')
      ? 404
      : 400;

    res.status(statusCode).json({
      message: errorMessage
    });
  }
});

// Accept invitation for existing authenticated users
app.post('/api/team/invitations/accept', isAuthenticated, async (req: AuthenticatedRequest, res) => {
  try {
    const { token } = req.body;
    const userId = req.user!.claims.sub;

    if (!token) {
      return res.status(400).json({ message: "Invitation token is required" });
    }

    // Validate invitation token
    const invitation = await storage.validateInvitationToken(token);
    if (!invitation) {
      return res.status(400).json({ message: "Invalid or expired invitation" });
    }

    // Check if email matches invitation
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (invitation.email && invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      return res.status(400).json({
        message: `This invitation is for ${invitation.email}. Please log in with the correct email address.`
      });
    }

    // Check if user is already a member of this organization
    const existingRole = await storage.getUserRole(userId, invitation.organizationId);
    if (existingRole) {
      return res.status(400).json({
        message: "You are already a member of this organization"
      });
    }

    // Accept invitation and create organization membership
    const invitationResult = await storage.acceptInvitation(token, userId);
    if (!invitationResult) {
      return res.status(500).json({ message: "Failed to process invitation" });
    }

    // Notify admins when someone accepts a team invitation
    try {
      const members = await storage.getOrganizationMembers(invitationResult.organization.id);
      const admins = members.filter(m => m.role === 'admin');
      const acceptedUser = await storage.getUser(userId);
      const acceptedUserName = acceptedUser ? `${acceptedUser.firstName || ''} ${acceptedUser.lastName || ''}`.trim() || acceptedUser.email : 'A new team member';

      Promise.all(admins.map(admin =>
        storage.createNotification({
          userId: admin.userId,
          organizationId: invitationResult.organization.id,
          type: 'success',
          title: 'Team Member Joined',
          message: `${acceptedUserName} accepted the invitation and joined as ${invitationResult.membership.role}.`,
          actionUrl: '/team',
          actionText: 'View Team',
          metadata: { userId, role: invitationResult.membership.role }
        }).catch(e => console.warn(`Failed to notify admin ${admin.userId}:`, e))
      )).catch(e => console.warn('Failed to create invitation acceptance notifications:', e));
    } catch (e) {
      console.warn('Failed to notify admins about invitation acceptance:', e);
    }

    res.json({
      message: "Invitation accepted successfully",
      organization: invitationResult.organization,
      membership: invitationResult.membership,
    });
  } catch (error) {
    console.error("Error accepting invitation:", error);
    res.status(400).json({
      message: error instanceof Error ? error.message : "Failed to accept invitation"
    });
  }
});

app.delete('/api/team/invitations/:id', isAuthenticated, withOrganization, requireAgentOrAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const invitationId = req.params.id;

    // Verify invitation belongs to this organization
    const invitation = await storage.getTeamInvitationById(invitationId);
    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found" });
    }

    if (invitation.organizationId !== req.organization!.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    await storage.deleteTeamInvitation(invitationId);

    res.json({ message: "Invitation deleted successfully" });
  } catch (error) {
    console.error("Error deleting invitation:", error);
    res.status(500).json({ message: "Failed to delete invitation" });
  }
});

app.post('/api/team/invitations/:id/resend', isAuthenticated, withOrganization, requireAgentOrAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const invitationId = req.params.id;
    const organization = req.organization!;

    // Get invitation
    const invitation = await storage.getTeamInvitationById(invitationId);
    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found" });
    }

    if (invitation.organizationId !== organization.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (invitation.status !== 'pending') {
      return res.status(400).json({ message: "Invitation is not pending" });
    }

    // Get inviter's name
    const inviter = await storage.getUser(invitation.invitedBy);
    const inviterName = inviter
      ? `${inviter.firstName || ''} ${inviter.lastName || ''}`.trim() || inviter.email
      : 'Someone';

    const { fromEmail, smtp, gmail, fromName } = getEmailSettings(organization);

    // Construct invitation link
    const baseUrl = process.env.BASE_URL || req.protocol + '://' + req.get('host');
    const invitationLink = `${baseUrl}/signup?token=${invitation.token}`;

    // Send invitation email
    try {
      await sendTeamInvitation(
        invitation.email,
        organization.name,
        inviterName,
        invitation.role,
        invitation.token,
        invitation.message || undefined,
        invitationLink,
        fromEmail,
        smtp || undefined,
        gmail,
        fromName
      );
      console.log(`Invitation email resent to ${invitation.email} for role ${invitation.role} in organization ${organization.name}`);
    } catch (emailError) {
      await notifyAdminsOfEmailFailure(req.organization!.id, emailError, "Team Invitation Resend");
      return res.status(500).json({ message: "Failed to resend invitation email" });
    }

    res.json({ message: "Invitation resent successfully" });
  } catch (error) {
    console.error("Error resending invitation:", error);
    res.status(500).json({ message: "Failed to resend invitation" });
  }
});

// Organization routes
app.post('/api/organizations', isAuthenticated, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.claims.sub;
    const data = insertOrganizationSchema.parse(req.body);

    // Generate organization key (3 letters + 3 numbers)
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    let organizationKey = '';
    for (let i = 0; i < 3; i++) {
      organizationKey += letters.charAt(Math.floor(Math.random() * letters.length));
    }
    for (let i = 0; i < 3; i++) {
      organizationKey += numbers.charAt(Math.floor(Math.random() * numbers.length));
    }

    const organization = await storage.createOrganization({
      ...data,
      organizationKey,
    });

    // Add user as admin
    await storage.addUserToOrganization({
      userId,
      organizationId: organization.id,
      role: 'admin',
    });

    res.json(organization);
  } catch (error) {
    console.error("Error creating organization:", error);
    res.status(500).json({ message: "Failed to create organization" });
  }
});

// Team management routes
app.get('/api/team/members', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_TEAM), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const members = await storage.getOrganizationMembers(organizationId);
    res.json(members);
  } catch (error) {
    console.error("Error fetching team members:", error);
    res.status(500).json({ message: "Failed to fetch team members" });
  }
});

// Get assignable agents (for ticket assignment)
app.get('/api/team/assignable', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.ASSIGN_TICKETS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const currentUserId = req.user!.claims.sub;
    console.log('Fetching assignable agents for org:', organizationId, 'user:', currentUserId);

    const members = await storage.getOrganizationMembers(organizationId);
    console.log('Found organization members:', members.length);

    // Filter to only agents and admins who can be assigned tickets
    let assignableMembers = members.filter(member =>
      member.role === 'agent' || member.role === 'admin'
    );
    console.log('Filtered assignable members:', assignableMembers.length);

    // Check if current user is already in the list
    const currentUserInList = assignableMembers.find(member => member.userId === currentUserId);
    console.log('Current user in list:', !!currentUserInList);

    // If current user is not in the list, add them
    if (!currentUserInList) {
      const currentUser = await storage.getUser(currentUserId);
      console.log('Current user data:', currentUser);
      if (currentUser) {
        assignableMembers.unshift({
          id: `current-user-${currentUserId}`,
          userId: currentUserId,
          organizationId: organizationId,
          role: (req.userRole || 'admin') as 'admin' | 'agent' | 'customer',
          invitedBy: null,
          joinedAt: new Date(),
          user: currentUser
        });
        console.log('Added current user to assignable list');
      }
    }

    console.log('Final assignable members:', assignableMembers.length);
    res.json(assignableMembers);
  } catch (error) {
    console.error("Error fetching assignable agents:", error);
    res.status(500).json({ message: "Failed to fetch assignable agents" });
  }
});

app.post('/api/team/members', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.INVITE_USERS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const data = insertOrganizationMemberSchema.parse(req.body);

    // Ensure the member is added to the current organization
    const memberData = {
      ...data,
      organizationId,
      invitedBy: req.user!.claims.sub
    };

    const member = await storage.addUserToOrganization(memberData);
    res.json(member);
  } catch (error) {
    console.error("Error adding team member:", error);
    res.status(500).json({ message: "Failed to add team member" });
  }
});

app.patch('/api/team/members/:id/role', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.CHANGE_USER_ROLES), async (req: AuthenticatedRequest, res) => {
  try {
    const memberId = req.params.id;
    const { role } = req.body;

    if (!['admin', 'agent', 'customer'].includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    const member = await storage.updateOrganizationMemberRole(memberId, role);

    // Notify the user whose role was changed
    try {
      await storage.createNotification({
        userId: member.userId,
        organizationId: req.organization!.id,
        type: 'info',
        title: 'Role Updated',
        message: `Your role in ${req.organization!.name} has been updated to ${role}.`,
        actionUrl: '/profile',
        actionText: 'View Profile',
        metadata: { role, organizationId: req.organization!.id }
      });

      // Send email notification
      const userForEmail = await storage.getUser(member.userId);
      if (userForEmail?.email) {
        const userName = userForEmail.firstName && userForEmail.lastName
          ? `${userForEmail.firstName} ${userForEmail.lastName}`.trim()
          : userForEmail.email;
        const organization = req.organization!;
        const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);

        await sendRoleChangedNotification(
          userForEmail.email,
          userName,
          organization.name,
          role,
          fromEmail,
          smtp,
          gmail,
          fromName
        ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "Role Change Notification"));
      }

      // Also notify all admins (except the one making the change)
      const members = await storage.getOrganizationMembers(req.organization!.id);
      const admins = members.filter(m => m.role === 'admin' && m.userId !== req.user!.claims.sub);
      const updatedUserName = userForEmail ? `${userForEmail.firstName || ''} ${userForEmail.lastName || ''}`.trim() || userForEmail.email : 'A team member';

      Promise.all(admins.map(admin =>
        storage.createNotification({
          userId: admin.userId,
          organizationId: req.organization!.id,
          type: 'info',
          title: 'Team Member Role Changed',
          message: `${updatedUserName}'s role has been changed to ${role}.`,
          actionUrl: '/team',
          actionText: 'View Team',
          metadata: { userId: member.userId, role }
        }).catch(e => console.warn(`Failed to notify admin ${admin.userId}:`, e))
      )).catch(e => console.warn('Failed to create role change notifications:', e));
    } catch (e) {
      console.warn('Failed to create role change notifications:', e);
    }

    res.json(member);
  } catch (error) {
    console.error("Error updating member role:", error);
    res.status(500).json({ message: "Failed to update member role" });
  }
});

app.delete('/api/team/members/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.REMOVE_USERS), async (req: AuthenticatedRequest, res) => {
  try {
    const memberId = req.params.id;
    await storage.removeUserFromOrganization(memberId);
    res.json({ message: "Member removed successfully" });
  } catch (error) {
    console.error("Error removing team member:", error);
    res.status(500).json({ message: "Failed to remove team member" });
  }
});

// Dashboard stats
app.get('/api/dashboard/stats', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const [ticketStats, activeChatSessions, automationStats] = await Promise.all([
      storage.getTicketStats(organizationId),
      storage.getChatSessions(organizationId, 'active'),
      metricsService.getAutomationMetrics(organizationId),
    ]);

    // Real metrics for the last 30 days
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 30);
    const orgMetrics = await metricsService.getOrganizationMetrics(organizationId, startDate, endDate);

    // Previous period metrics for comparison (30-60 days ago)
    const prevEndDate = new Date(startDate);
    prevEndDate.setDate(prevEndDate.getDate() - 1); // Ensure no overlap
    const prevStartDate = new Date();
    prevStartDate.setDate(endDate.getDate() - 60);
    const prevOrgMetrics = await metricsService.getOrganizationMetrics(organizationId, prevStartDate, prevEndDate);

    const formatMinutes = (mins: number) => {
      if (!mins || mins <= 0) return '0m';
      if (mins < 60) return `${Math.round(mins)}m`;
      const hours = mins / 60;
      return `${hours.toFixed(1)}h`;
    };

    // Calculate percentage changes
    const calculateChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    const openTicketsChange = calculateChange(ticketStats.open, prevOrgMetrics.openTickets || 0);
    const responseTimeChange = calculateChange(orgMetrics.avgResponseTime || 0, prevOrgMetrics.avgResponseTime || 0);
    const satisfactionChange = calculateChange(orgMetrics.customerSatisfaction || 0, prevOrgMetrics.customerSatisfaction || 0);

    res.json({
      openTickets: ticketStats.open,
      responseTime: formatMinutes(orgMetrics.avgResponseTime || 0),
      activeChats: activeChatSessions.length,
      satisfaction: typeof orgMetrics.customerSatisfaction === 'number' ? Number(orgMetrics.customerSatisfaction.toFixed(1)) : 0,
      // Only include changes if there's meaningful data
      openTicketsChange: ticketStats.open > 0 || prevOrgMetrics.openTickets > 0 ? openTicketsChange : undefined,
      responseTimeChange: (orgMetrics.avgResponseTime || 0) > 0 || (prevOrgMetrics.avgResponseTime || 0) > 0 ? responseTimeChange : undefined,
      satisfactionChange: (orgMetrics.customerSatisfaction || 0) > 0 || (prevOrgMetrics.customerSatisfaction || 0) > 0 ? satisfactionChange : undefined,
      ticketStats,
      automationStats,
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({ message: "Failed to fetch dashboard stats" });
  }
});

// Ticket routes
app.get('/api/tickets', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_ALL_TICKETS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const limit = parseInt(req.query.limit as string) || 50;
    console.log('Fetching tickets for organization:', organizationId, 'limit:', limit);

    const tickets = await storage.getTickets(organizationId, limit);
    console.log('Found tickets:', tickets.length, 'with assigned agents:', tickets.filter(t => t.assignedAgent).length);

    res.json(tickets);
  } catch (error) {
    console.error("Error fetching tickets:", error);
    res.status(500).json({ message: "Failed to fetch tickets" });
  }
});

app.post('/api/tickets', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.CREATE_TICKETS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const validatedData = insertTicketSchema.parse(req.body);

    // Get organization settings to use the correct ticket prefix
    const organization = await storage.getOrganizationById(organizationId);
    const ticketPrefix = organization?.ticketPrefix || 'TK';

    // Generate ticket number using organization's prefix
    const ticketCount = Date.now().toString().slice(-6);
    const ticketNumber = `${ticketPrefix}-${new Date().getFullYear()}-${ticketCount}`;

    const ticket = await storage.createTicket({
      ...validatedData,
      organizationId,
      ticketNumber,
    } as any);

    // Notify all agents/admins about new ticket (especially high priority/urgent)
    try {
      const members = await storage.getOrganizationMembers(organizationId);
      const agentsAndAdmins = members.filter(m => m.role === 'admin' || m.role === 'agent');

      // Determine notification type based on priority
      const notificationType = validatedData.priority === 'urgent' ? 'warning' :
        validatedData.priority === 'high' ? 'warning' : 'info';

      // Create notifications for all agents/admins (in background)
      Promise.all(agentsAndAdmins.map(member =>
        storage.createNotification({
          userId: member.userId,
          organizationId: organizationId,
          type: notificationType,
          title: validatedData.priority === 'urgent' || validatedData.priority === 'high'
            ? `New ${validatedData.priority.toUpperCase()} Priority Ticket`
            : 'New Ticket Created',
          message: `Ticket ${ticketNumber} "${validatedData.subject}" has been created${validatedData.priority === 'urgent' || validatedData.priority === 'high' ? ` with ${validatedData.priority} priority` : ''}.`,
          actionUrl: `/tickets/${ticket.id}`,
          actionText: 'View Ticket',
          metadata: { ticketId: ticket.id, ticketNumber, priority: validatedData.priority }
        }).catch(e => console.warn(`Failed to notify agent ${member.userId}:`, e))
      )).catch(e => console.warn('Failed to create ticket notifications:', e));
    } catch (e) {
      console.warn('Failed to notify agents about new ticket:', e);
    }

    // Send email notification to customer (respect user notification preferences if available)
    if (validatedData.customerEmail) {
      let allowSend = true;
      if ((ticket as any)?.customerId || validatedData.customerId) {
        const customerId = (ticket as any)?.customerId || validatedData.customerId;
        try {
          const customerUser = await storage.getUser(customerId);
          const prefs = (customerUser as any)?.notificationPreferences;
          if (prefs) {
            // Require master email flag and ticketCreated flag (fallback to ticketUpdates if undefined)
            const wantsCreated = prefs.ticketCreated !== false;
            const wantsGeneric = prefs.ticketUpdates !== false; // legacy fallback
            allowSend = Boolean(prefs.emailNotifications !== false && (wantsCreated || wantsGeneric));
          }
        } catch (e) {
          // If we cannot load preferences, default to sending
          allowSend = true;
        }
      }

      if (allowSend) {
        const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);
        await sendTicketNotification(
          validatedData.customerEmail,
          ticketNumber,
          validatedData.subject,
          validatedData.description,
          req.organization!.name,
          fromEmail,
          smtp,
          gmail,
          fromName
        ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "New Ticket Notification"));
      }
    }

    res.json(ticket);
  } catch (error) {
    console.error("Error creating ticket:", error);
    res.status(500).json({ message: "Failed to create ticket" });
  }
});

app.get('/api/tickets/:id', isAuthenticated, async (req: AuthenticatedRequest, res) => {
  try {
    const ticket = await storage.getTicketById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }
    res.json(ticket);
  } catch (error) {
    console.error("Error fetching ticket:", error);
    res.status(500).json({ message: "Failed to fetch ticket" });
  }
});

app.patch('/api/tickets/:id', isAuthenticated, withOrganization, requireAgentOrAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const updates = req.body;
    console.log('Updating ticket:', req.params.id, 'with updates:', updates);
    // For notifications, we need previous ticket snapshot to detect assignment change
    const beforeUpdate = await storage.getTicketById(req.params.id);

    const ticket = await storage.updateTicket(req.params.id, updates);
    console.log('Ticket updated successfully:', ticket);

    // Get the full ticket with assigned agent information
    const fullTicket = await storage.getTicketById(req.params.id);
    console.log('Full ticket with assigned agent:', fullTicket?.assignedAgent);

    // Notify assigned agent if assignment changed and preferences allow
    try {
      const prevAssigned = (beforeUpdate as any)?.assignedAgentId || null;
      const nextAssigned = (fullTicket as any)?.assignedAgentId || null;
      if (nextAssigned && nextAssigned !== prevAssigned) {
        const agentUser = await storage.getUser(nextAssigned);
        const prefs = (agentUser as any)?.notificationPreferences;
        const allow = !prefs || (prefs.emailNotifications !== false && prefs.ticketAssignments !== false);
        if (allow && agentUser?.email) {
          const organization = req.organization!;
          const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);
          const assigner = req.user ? `${(req.user as any).claims?.name || ''}`.trim() || (await storage.getUser(req.user!.claims.sub))?.email || 'System' : 'System';
          await sendAssignmentNotification(
            agentUser.email,
            fullTicket!.ticketNumber!,
            fullTicket!.subject,
            assigner,
            organization.name,
            fromEmail,
            smtp,
            gmail,
            fromName
          ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "Ticket Assignment Notification"));
        }

        // Create in-app notification for assigned agent
        try {
          await storage.createNotification({
            userId: nextAssigned,
            organizationId: req.organization!.id,
            type: 'info',
            title: 'Ticket Assigned',
            message: `Ticket ${fullTicket!.ticketNumber} "${fullTicket!.subject}" has been assigned to you.`,
            actionUrl: `/tickets/${fullTicket!.id}`,
            actionText: 'View Ticket',
            metadata: { ticketId: fullTicket!.id, ticketNumber: fullTicket!.ticketNumber }
          });
        } catch (e) {
          console.warn('Failed to create assignment notification:', e);
        }
      }

      // Create notification for status change
      const prevStatus = beforeUpdate?.status;
      const nextStatus = updates.status || prevStatus;
      if (nextStatus && nextStatus !== prevStatus && nextAssigned) {
        try {
          await storage.createNotification({
            userId: nextAssigned,
            organizationId: req.organization!.id,
            type: nextStatus === 'resolved' || nextStatus === 'closed' ? 'success' : 'info',
            title: 'Ticket Status Updated',
            message: `Ticket ${fullTicket!.ticketNumber} status changed to ${nextStatus.replace('_', ' ')}.`,
            actionUrl: `/tickets/${fullTicket!.id}`,
            actionText: 'View Ticket',
            metadata: { ticketId: fullTicket!.id, ticketNumber: fullTicket!.ticketNumber, status: nextStatus }
          });
        } catch (e) {
          console.warn('Failed to create status change notification:', e);
        }
      }

      // Create notification for priority change
      const prevPriority = beforeUpdate?.priority;
      const nextPriority = updates.priority || prevPriority;
      if (nextPriority && nextPriority !== prevPriority) {
        try {
          // If ticket is assigned, notify assigned agent
          if (nextAssigned) {
            await storage.createNotification({
              userId: nextAssigned,
              organizationId: req.organization!.id,
              type: nextPriority === 'urgent' || nextPriority === 'high' ? 'warning' : 'info',
              title: 'Ticket Priority Changed',
              message: `Ticket ${fullTicket!.ticketNumber} priority changed to ${nextPriority.toUpperCase()}.`,
              actionUrl: `/tickets/${fullTicket!.id}`,
              actionText: 'View Ticket',
              metadata: { ticketId: fullTicket!.id, ticketNumber: fullTicket!.ticketNumber, priority: nextPriority }
            });

            // Send email notification for priority changes (especially high/urgent)
            if (nextPriority === 'urgent' || nextPriority === 'high') {
              try {
                const agentUser = await storage.getUser(nextAssigned);
                if (agentUser?.email) {
                  const organization = req.organization!;
                  const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);

                  await sendTicketPriorityChangeNotification(
                    agentUser.email,
                    fullTicket!.ticketNumber!,
                    fullTicket!.subject,
                    nextPriority,
                    organization.name,
                    fromEmail,
                    smtp,
                    gmail,
                    fromName
                  ).catch(e => notifyAdminsOfEmailFailure(organization.id, e, "Ticket Priority Change Notification"));
                }
              } catch (e) {
                console.warn('Failed to send priority change email:', e);
              }
            }
          } else {
            // If unassigned and high/urgent, notify all agents/admins
            if (nextPriority === 'urgent' || nextPriority === 'high') {
              const members = await storage.getOrganizationMembers(req.organization!.id);
              const agentsAndAdmins = members.filter(m => m.role === 'admin' || m.role === 'agent');

              Promise.all(agentsAndAdmins.map(member =>
                storage.createNotification({
                  userId: member.userId,
                  organizationId: req.organization!.id,
                  type: 'warning',
                  title: `Unassigned ${nextPriority.toUpperCase()} Priority Ticket`,
                  message: `Ticket ${fullTicket!.ticketNumber} priority changed to ${nextPriority.toUpperCase()} and needs assignment.`,
                  actionUrl: `/tickets/${fullTicket!.id}`,
                  actionText: 'View Ticket',
                  metadata: { ticketId: fullTicket!.id, ticketNumber: fullTicket!.ticketNumber, priority: nextPriority }
                }).catch(e => console.warn(`Failed to notify agent ${member.userId}:`, e))
              )).catch(e => console.warn('Failed to create priority change notifications:', e));
            }
          }
        } catch (e) {
          console.warn('Failed to create priority change notification:', e);
        }
      }
    } catch (e) {
      console.warn('Assignment notification skipped:', e);
    }

    res.json(fullTicket);
  } catch (error) {
    console.error("Error updating ticket:", error);
    res.status(500).json({ message: "Failed to update ticket" });
  }
});

app.post('/api/tickets/:id/messages', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const ticketId = req.params.id;
    const userId = req.user!.claims.sub;
    const data = insertTicketMessageSchema.parse(req.body);

    const message = await storage.addTicketMessage({
      ...data,
      ticketId,
      userId,
    });

    // Get ticket for email notification
    const ticket = await storage.getTicketById(ticketId);

    // Create in-app notification for assigned agent when customer replies
    if (ticket && (ticket as any)?.assignedAgentId && !data.isInternal) {
      try {
        await storage.createNotification({
          userId: (ticket as any).assignedAgentId,
          organizationId: req.organization!.id,
          type: 'info',
          title: 'New Message on Ticket',
          message: `Ticket ${ticket.ticketNumber} "${ticket.subject}" has a new message from the customer.`,
          actionUrl: `/tickets/${ticketId}`,
          actionText: 'View Ticket',
          metadata: { ticketId, ticketNumber: ticket.ticketNumber }
        });

        // Send email notification to assigned agent
        try {
          const agentUser = await storage.getUser((ticket as any).assignedAgentId);
          if (agentUser?.email && ticket.customerName) {
            const organization = req.organization!;
            const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);

            await sendTicketMessageNotification(
              agentUser.email,
              ticket.ticketNumber!,
              ticket.subject,
              ticket.customerName,
              organization.name,
              fromEmail,
              smtp,
              gmail,
              fromName
            ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "Ticket Message Notification"));
          }
        } catch (e) {
          console.warn('Failed to send ticket message email:', e);
        }
      } catch (e) {
        console.warn('Failed to create message notification:', e);
      }
    }

    if (ticket && ticket.customerEmail && !data.isInternal) {
      const user = await storage.getUser(userId);
      const agentName = user ? `${user.firstName} ${user.lastName}`.trim() || user.email : 'Support Agent';
      // Use organization email settings if configured
      const organization = req.organization!;
      const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);

      // Respect customer notification preferences if available
      let allowSend = true;
      if ((ticket as any)?.customerId) {
        try {
          const customerUser = await storage.getUser((ticket as any).customerId);
          const prefs = (customerUser as any)?.notificationPreferences;
          if (prefs) {
            // Require master email flag and ticketUpdated flag (fallback to ticketUpdates if undefined)
            const wantsUpdated = prefs.ticketUpdated !== false;
            const wantsGeneric = prefs.ticketUpdates !== false; // legacy fallback
            allowSend = Boolean(prefs.emailNotifications !== false && (wantsUpdated || wantsGeneric));
          }
        } catch { }
      }

      if (allowSend) {
        await sendTicketUpdate(
          ticket.customerEmail!,
          ticket.ticketNumber!,
          ticket.subject,
          (data.message as string) || '',
          agentName || 'Support Agent',
          req.organization!.name,
          fromEmail,
          smtp,
          gmail,
          fromName
        ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "Ticket Update Notification"));
      }
    }

    res.json(message);
  } catch (error) {
    console.error("Error adding ticket message:", error);
    res.status(500).json({ message: "Failed to add ticket message" });
  }
});

// Chat routes
app.get('/api/chat/sessions', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_LIVE_CHAT), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const status = req.query.status as string;
    const sessions = await storage.getChatSessions(organizationId, status);

    // Ensure dates are properly serialized as ISO strings
    const serializedSessions = sessions.map((session: any) => ({
      ...session,
      startedAt: session.startedAt ? new Date(session.startedAt).toISOString() : session.startedAt,
      endedAt: session.endedAt ? new Date(session.endedAt).toISOString() : session.endedAt,
    }));

    res.json(serializedSessions);
  } catch (error) {
    console.error("Error fetching chat sessions:", error);
    res.status(500).json({ message: "Failed to fetch chat sessions" });
  }
});

app.post('/api/chat/sessions', async (req: Request, res: Response) => {
  try {
    const data = insertChatSessionSchema.parse(req.body);
    const session = await storage.createChatSession(data);
    res.json(session);
  } catch (error) {
    console.error("Error creating chat session:", error);
    res.status(500).json({ message: "Failed to create chat session" });
  }
});

app.get('/api/chat/sessions/:id', isAuthenticated, async (req: AuthenticatedRequest, res) => {
  try {
    const session = await storage.getChatSessionById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }
    res.json(session);
  } catch (error) {
    console.error("Error fetching chat session:", error);
    res.status(500).json({ message: "Failed to fetch chat session" });
  }
});

app.patch('/api/chat/sessions/:id', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const sessionId = req.params.id;
    const updates = req.body;

    // Verify session exists and belongs to organization
    const existingSession = await storage.getChatSessionById(sessionId);
    if (!existingSession) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    if (existingSession.organizationId !== req.organization!.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    // Convert date strings to Date objects for Drizzle ORM
    // Only allow specific fields that can be updated
    const allowedFields = ['status', 'agentId', 'customerId', 'customerName', 'customerEmail', 'endedAt', 'startedAt', 'rating', 'feedback'];
    const processedUpdates: any = {};

    // Only process allowed fields
    for (const key of allowedFields) {
      if (key in updates) {
        const value = updates[key];

        // Handle date fields
        if (key === 'endedAt' || key === 'startedAt') {
          if (value === null || value === undefined) {
            processedUpdates[key] = null;
          } else if (typeof value === 'string') {
            const date = new Date(value);
            if (isNaN(date.getTime())) {
              console.error(`Invalid ${key} date string:`, value);
              return res.status(400).json({ message: `Invalid ${key} date format` });
            }
            processedUpdates[key] = date;
          } else if (value instanceof Date) {
            // Ensure it's a valid Date
            if (isNaN(value.getTime())) {
              console.error(`Invalid ${key} Date object`);
              return res.status(400).json({ message: `Invalid ${key} date` });
            }
            processedUpdates[key] = value;
          } else {
            // Skip invalid date values
            console.warn(`Skipping invalid ${key} value:`, value, typeof value);
          }
        } else {
          // For non-date fields, copy as-is
          processedUpdates[key] = value;
        }
      }
    }

    console.log('Updating chat session with processed updates:', {
      ...processedUpdates,
      endedAt: processedUpdates.endedAt instanceof Date ? processedUpdates.endedAt.toISOString() : processedUpdates.endedAt,
      startedAt: processedUpdates.startedAt instanceof Date ? processedUpdates.startedAt.toISOString() : processedUpdates.startedAt,
    });

    // Update session
    const session = await storage.updateChatSession(sessionId, processedUpdates);

    // If session is being closed/resolved and customer has email, send notification
    if (updates.status === 'closed' && session.customerEmail) {
      try {
        const user = await storage.getUser(req.user!.claims.sub);
        const agentName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email : 'Support Agent';
        const organization = req.organization!;
        const { fromEmail, smtp, gmail, fromName } = getEmailSettings(req.organization);

        await sendChatSessionResolvedNotification(
          session.customerEmail,
          session.customerName || 'Customer',
          agentName,
          organization.name,
          fromEmail,
          smtp,
          gmail,
          fromName
        ).catch(e => notifyAdminsOfEmailFailure(req.organization!.id, e, "Chat Session Resolved Notification"));

        // Create in-app notification for customer if they have an account
        if (session.customerId) {
          try {
            await storage.createNotification({
              userId: session.customerId,
              organizationId: req.organization!.id,
              type: 'success',
              title: 'Chat Session Resolved',
              message: `Your chat session has been resolved by ${agentName}.`,
              actionUrl: null,
              actionText: null,
              metadata: { sessionId: session.id }
            });
          } catch (e) {
            console.warn('Failed to create chat resolution notification:', e);
          }
        }
      } catch (emailError) {
        console.error("Failed to send chat resolution notification:", emailError);
        // Don't fail the request if email fails
      }
    }

    res.json(session);
  } catch (error) {
    console.error("Error updating chat session:", error);
    res.status(500).json({ message: "Failed to update chat session" });
  }
});

// Agent endpoint to send messages in a chat session
app.post('/api/chat/sessions/:id/messages', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const sessionId = req.params.id;
    const { message } = req.body;
    const user = req.user!;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    // Verify session exists and belongs to organization
    const session = await storage.getChatSessionById(sessionId);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    if (session.organizationId !== req.organization!.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    // Assign agent to session if not already assigned
    if (!session.agentId) {
      await storage.updateChatSession(sessionId, {
        agentId: user.claims.sub,
        status: 'active'
      });
    }

    // Get sender name
    const senderName = user.firstName && user.lastName
      ? `${user.firstName} ${user.lastName}`
      : user.claims.email || 'Agent';

    // Add message
    const chatMessage = await storage.addChatMessage({
      sessionId,
      userId: user.claims.sub,
      senderName,
      senderType: 'agent',
      message: message.trim(),
    });

    res.json(chatMessage);
  } catch (error) {
    console.error("Error adding chat message:", error);
    res.status(500).json({ message: "Failed to send message" });
  }
});

// Help Center routes
app.get('/api/help/categories', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const organizationId = req.organization!.id;
    const categories = await storage.getHelpCategories(organizationId);
    res.json(categories);
  } catch (error) {
    console.error("Error fetching help categories:", error);
    res.status(500).json({ message: "Failed to fetch help categories" });
  }
});

app.post('/api/help/categories', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const validatedData = insertHelpCategorySchema.parse(req.body);
    const category = await storage.createHelpCategory({
      ...validatedData,
      organizationId,
    } as any);
    res.json(category);
  } catch (error) {
    console.error("Error creating help category:", error);
    res.status(500).json({ message: "Failed to create help category" });
  }
});

app.delete('/api/help/categories/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_HELP_CENTER), async (req: AuthenticatedRequest, res) => {
  try {
    const categoryId = req.params.id;

    // Verify the category belongs to the organization
    const categories = await storage.getHelpCategories(req.organization!.id);
    const category = categories.find(cat => cat.id === categoryId);

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    // Check if category has articles
    const articles = await storage.getHelpArticles(req.organization!.id);
    const articlesInCategory = articles.filter(article => article.categoryId === categoryId);

    if (articlesInCategory.length > 0) {
      return res.status(400).json({
        message: `Cannot delete category. It contains ${articlesInCategory.length} article(s). Please move or delete the articles first.`
      });
    }

    await storage.deleteHelpCategory(categoryId);
    res.json({ message: "Category deleted successfully" });
  } catch (error) {
    console.error("Error deleting help category:", error);
    res.status(500).json({ message: "Failed to delete help category" });
  }
});

app.get('/api/help/articles', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_HELP_CENTER), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const organizationId = req.organization!.id;
    const limit = parseInt(req.query.limit as string) || 50;
    const articles = await storage.getHelpArticles(organizationId, limit);
    res.json(articles);
  } catch (error) {
    console.error("Error fetching help articles:", error);
    res.status(500).json({ message: "Failed to fetch help articles" });
  }
});

app.post('/api/help/articles', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_HELP_CENTER), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const userId = req.user!.claims.sub;
    const validatedData = insertHelpArticleSchema.parse(req.body);

    const article = await storage.createHelpArticle({
      ...validatedData,
      organizationId,
      authorId: userId,
    } as any);
    res.json(article);
  } catch (error) {
    console.error("Error creating help article:", error);
    res.status(500).json({ message: "Failed to create help article" });
  }
});

app.get('/api/help/articles/:id', async (req: Request, res: Response) => {
  try {
    const article = await storage.getHelpArticleById(req.params.id);
    if (!article) {
      return res.status(404).json({ message: "Article not found" });
    }

    // Increment view count
    await storage.incrementArticleViews(req.params.id);

    res.json(article);
  } catch (error) {
    console.error("Error fetching help article:", error);
    res.status(500).json({ message: "Failed to fetch help article" });
  }
});

app.patch('/api/help/articles/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_HELP_CENTER), async (req: AuthenticatedRequest, res) => {
  try {
    const articleId = req.params.id;
    const validatedData = insertHelpArticleSchema.partial().parse(req.body);

    const updatedArticle = await storage.updateHelpArticle(articleId, validatedData);
    if (!updatedArticle) {
      return res.status(404).json({ message: "Article not found" });
    }

    res.json(updatedArticle);
  } catch (error) {
    console.error("Error updating help article:", error);
    res.status(500).json({ message: "Failed to update help article" });
  }
});

app.delete('/api/help/articles/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_HELP_CENTER), async (req: AuthenticatedRequest, res) => {
  try {
    const articleId = req.params.id;
    await storage.deleteHelpArticle(articleId);
    res.json({ message: "Article deleted successfully" });
  } catch (error) {
    console.error("Error deleting help article:", error);
    res.status(500).json({ message: "Failed to delete help article" });
  }
});

// Contact Form routes
app.get('/api/contact-forms', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CONTACT_FORMS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const forms = await storage.getContactForms(organizationId);
    res.json(forms);
  } catch (error) {
    console.error("Error fetching contact forms:", error);
    res.status(500).json({ message: "Failed to fetch contact forms" });
  }
});

app.post('/api/contact-forms', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CONTACT_FORMS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    // Merge org ID before validation so schema requirements are satisfied
    const bodyWithOrg = { ...req.body, organizationId };
    const data = insertContactFormSchema.parse(bodyWithOrg);

    const form = await storage.createContactForm(data as any);
    res.json(form);
  } catch (error) {
    console.error("Error creating contact form:", error);
    res.status(500).json({ message: "Failed to create contact form" });
  }
});

// Contact form submissions
app.get('/api/contact-forms/:formId/submissions', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CONTACT_FORMS), async (req: AuthenticatedRequest, res) => {
  try {
    const formId = req.params.formId;
    const limit = parseInt(req.query.limit as string) || 50;

    const submissions = await storage.getFormSubmissions(formId, limit);
    res.json(submissions);
  } catch (error) {
    console.error("Error fetching form submissions:", error);
    res.status(500).json({ message: "Failed to fetch form submissions" });
  }
});

// Email template routes
app.get('/api/email/templates', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const templates = await storage.getEmailTemplates(organizationId);
    res.json(templates);
  } catch (error) {
    console.error("Error fetching email templates:", error);
    res.status(500).json({ message: "Failed to fetch email templates" });
  }
});

app.post('/api/email/templates', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const data = insertEmailTemplateSchema.parse(req.body);

    const template = await storage.createEmailTemplate({
      ...data,
      organizationId,
    });
    res.json(template);
  } catch (error) {
    console.error("Error creating email template:", error);
    res.status(500).json({ message: "Failed to create email template" });
  }
});

app.patch('/api/email/templates/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const templateId = req.params.id;
    const updates = req.body;

    const template = await storage.updateEmailTemplate(templateId, updates);
    res.json(template);
  } catch (error) {
    console.error("Error updating email template:", error);
    res.status(500).json({ message: "Failed to update email template" });
  }
});

app.delete('/api/email/templates/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const templateId = req.params.id;
    await storage.deleteEmailTemplate(templateId);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting email template:", error);
    res.status(500).json({ message: "Failed to delete email template" });
  }
});

// Email trigger routes
app.get('/api/email/triggers', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const triggers = await storage.getEmailTriggers(organizationId);

    // Fetch template information for each trigger
    const triggersWithTemplates = await Promise.all(
      triggers.map(async (trigger) => {
        if (trigger.templateId) {
          const template = await storage.getEmailTemplateById(trigger.templateId);
          return { ...trigger, template };
        }
        return trigger;
      })
    );

    res.json(triggersWithTemplates);
  } catch (error) {
    console.error("Error fetching email triggers:", error);
    res.status(500).json({ message: "Failed to fetch email triggers" });
  }
});

app.post('/api/email/triggers', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const data = insertEmailTriggerSchema.parse(req.body);

    const trigger = await storage.createEmailTrigger({
      ...data,
      organizationId,
    });
    res.json(trigger);
  } catch (error) {
    console.error("Error creating email trigger:", error);
    res.status(500).json({ message: "Failed to create email trigger" });
  }
});

app.patch('/api/email/triggers/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const triggerId = req.params.id;
    const updates = req.body;

    const trigger = await storage.updateEmailTrigger(triggerId, updates);
    res.json(trigger);
  } catch (error) {
    console.error("Error updating email trigger:", error);
    res.status(500).json({ message: "Failed to update email trigger" });
  }
});

app.delete('/api/email/triggers/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req: AuthenticatedRequest, res) => {
  try {
    const triggerId = req.params.id;
    await storage.deleteEmailTrigger(triggerId);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting email trigger:", error);
    res.status(500).json({ message: "Failed to delete email trigger" });
  }
});

// Metrics routes
app.get('/api/metrics/organization', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_ANALYTICS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const period = req.query.period as string || '30d';

    // Calculate date range based on period
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case '7d':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(endDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(endDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(endDate.getDate() - 30);
    }

    const metrics = await metricsService.getOrganizationMetrics(organizationId, startDate, endDate);
    res.json(metrics);
  } catch (error) {
    console.error("Error fetching organization metrics:", error);
    res.status(500).json({ message: "Failed to fetch organization metrics" });
  }
});

app.get('/api/metrics/agents/top', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_ANALYTICS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const limit = parseInt(req.query.limit as string) || 10;
    const period = req.query.period as string || '30d';

    const topAgents = await metricsService.getTopPerformingAgents(organizationId, limit);
    res.json(topAgents);
  } catch (error) {
    console.error("Error fetching top agents:", error);
    res.status(500).json({ message: "Failed to fetch top agents" });
  }
});

app.get('/api/metrics/agent/:agentId', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_ANALYTICS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const agentId = req.params.agentId;
    const period = req.query.period as string || '30d';

    // Calculate date range based on period
    const endDate = new Date();
    const startDate = new Date();

    switch (period) {
      case '7d':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(endDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(endDate.getDate() - 90);
        break;
      case '1y':
        startDate.setFullYear(endDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(endDate.getDate() - 30);
    }

    const performance = await metricsService.calculateAgentPerformance(
      agentId,
      organizationId,
      startDate,
      endDate,
      'monthly'
    );

    res.json(performance);
  } catch (error) {
    console.error("Error fetching agent metrics:", error);
    res.status(500).json({ message: "Failed to fetch agent metrics" });
  }
});

app.post('/api/metrics/calculate/ticket/:ticketId', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.CREATE_TICKETS), async (req: AuthenticatedRequest, res) => {
  try {
    const ticketId = req.params.ticketId;
    await metricsService.triggerTicketMetricsCalculation(ticketId);
    res.json({ success: true, message: "Ticket metrics calculated successfully" });
  } catch (error) {
    console.error("Error calculating ticket metrics:", error);
    res.status(500).json({ message: "Failed to calculate ticket metrics" });
  }
});

app.post('/api/metrics/calculate/agent/:agentId', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_TEAM), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const agentId = req.params.agentId;
    const { periodStart, periodEnd, periodType = 'monthly' } = req.body;

    if (!periodStart || !periodEnd) {
      return res.status(400).json({ message: "periodStart and periodEnd are required" });
    }

    await metricsService.triggerAgentPerformanceCalculation(
      agentId,
      organizationId,
      new Date(periodStart),
      new Date(periodEnd),
      periodType
    );

    res.json({ success: true, message: "Agent performance calculated successfully" });
  } catch (error) {
    console.error("Error calculating agent performance:", error);
    res.status(500).json({ message: "Failed to calculate agent performance" });
  }
});

// Chatbot routes
app.get('/api/chatbot/queries', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CHATBOT), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const includeInactive = req.query.includeInactive === 'true';

    // For export, we want all queries (active and inactive)
    const queries = await storage.getChatbotQueries(organizationId, includeInactive);

    res.json(queries);
  } catch (error) {
    console.error("Error fetching chatbot queries:", error);
    res.status(500).json({ message: "Failed to fetch chatbot queries" });
  }
});

app.post('/api/chatbot/queries', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CHATBOT), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;

    // Handle keywords conversion from string to array
    const body = { ...req.body };
    if (body.keywords && typeof body.keywords === 'string') {
      body.keywords = body.keywords.split(',').map((k: string) => k.trim()).filter(Boolean);
    } else if (!body.keywords) {
      body.keywords = [];
    }

    // Add organizationId to the body before validation
    body.organizationId = organizationId;

    const data = insertChatbotQuerySchema.parse(body);

    const query = await storage.createChatbotQuery(data);
    res.json(query);
  } catch (error) {
    console.error("Error creating chatbot query:", error);
    res.status(500).json({ message: "Failed to create chatbot query" });
  }
});

// Update chatbot query
app.patch('/api/chatbot/queries/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CHATBOT), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const queryId = req.params.id;

    // Handle keywords conversion from string to array
    const body = { ...req.body };
    if (body.keywords && typeof body.keywords === 'string') {
      body.keywords = body.keywords.split(',').map((k: string) => k.trim()).filter(Boolean);
    }

    const query = await storage.updateChatbotQuery(queryId, body);
    res.json(query);
  } catch (error) {
    console.error("Error updating chatbot query:", error);
    res.status(500).json({ message: "Failed to update chatbot query" });
  }
});

// Delete chatbot query
app.delete('/api/chatbot/queries/:id', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.MANAGE_CHATBOT), async (req: AuthenticatedRequest, res) => {
  try {
    const queryId = req.params.id;
    await storage.deleteChatbotQuery(queryId);
    res.json({ message: "Chatbot query deleted successfully" });
  } catch (error) {
    console.error("Error deleting chatbot query:", error);
    res.status(500).json({ message: "Failed to delete chatbot query" });
  }
});

app.post('/api/chatbot/query', async (req: Request, res: Response) => {
  try {
    const { query, organizationId } = req.body;
    if (!query || !organizationId) {
      return res.status(400).json({ message: "Query and organization ID required" });
    }

    const response = await storage.findChatbotResponse(organizationId, query);
    if (response) {
      // Increment use count
      await storage.incrementQueryUse(response.id);
      res.json({ response: response.response, found: true });
    } else {
      res.json({ response: "I'm sorry, I don't have an answer for that question. Please contact our support team for assistance.", found: false });
    }
  } catch (error) {
    console.error("Error processing chatbot query:", error);
    res.status(500).json({ message: "Failed to process query" });
  }
});

// Public chatbot query endpoint (no authentication required)
app.post('/api/public/chatbot/:subdomain/query', async (req: Request, res: Response) => {
  try {
    const { query } = req.body;
    const subdomain = req.params.subdomain;

    console.log('Public chatbot query received:', { subdomain, query });

    if (!query) {
      return res.status(400).json({ message: "Query is required" });
    }

    // Get organization by subdomain
    let organization = await storage.getOrganizationBySubdomain(subdomain);
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(subdomain);
    }

    console.log('Organization found:', organization ? organization.name : 'null');

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const response = await storage.findChatbotResponse(organization.id, query);
    console.log('Chatbot response found:', response ? 'yes' : 'no');

    if (response) {
      // Increment use count
      await storage.incrementQueryUse(response.id);
      console.log('Returning chatbot response:', response.response);
      res.json({ response: response.response, found: true });
    } else {
      console.log('No chatbot response found, returning fallback');
      res.json({
        response: "I'm sorry, I don't have an answer for that question. Please contact our support team for assistance.",
        found: false
      });
    }
  } catch (error) {
    console.error("Error processing public chatbot query:", error);
    res.status(500).json({ message: "Failed to process query" });
  }
});

// Public endpoint to check for existing active sessions
app.get('/api/public/chat/sessions', async (req: Request, res: Response) => {
  try {
    const { email, organizationSubdomain } = req.query;
    const hostname = req.get('host') || req.hostname;

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Resolve organization
    let organization = null;
    if (organizationSubdomain) {
      organization = await storage.getOrganizationBySubdomain(organizationSubdomain as string);
      if (!organization) {
        organization = await storage.getOrganizationByCustomDomain(organizationSubdomain as string);
      }
    }

    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(hostname);
      if (!organization && hostname.includes('.')) {
        const subdomain = hostname.split('.')[0];
        if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
          organization = await storage.getOrganizationBySubdomain(subdomain);
        }
      }
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Find active sessions for this email
    const sessions = await storage.getChatSessions(organization.id);
    const activeSession = sessions.find(
      (s: any) =>
        s.customerEmail?.toLowerCase() === (email as string).toLowerCase() &&
        (s.status === 'waiting' || s.status === 'active')
    );

    if (activeSession) {
      return res.json({
        hasActiveSession: true,
        session: activeSession
      });
    }

    res.json({ hasActiveSession: false });
  } catch (error) {
    console.error("Error checking for active sessions:", error);
    res.status(500).json({ message: "Failed to check for active sessions" });
  }
});

// Public chat session endpoints (for customers)
app.post('/api/public/chat/sessions', async (req: Request, res: Response) => {
  try {
    const { customerName, customerEmail, organizationSubdomain, chatbotHistory, existingSessionId } = req.body;
    const hostname = req.get('host') || req.hostname;

    if (!customerName) {
      return res.status(400).json({ message: "Customer name is required" });
    }

    // Resolve organization from subdomain or hostname
    let organization = null;

    // Try subdomain parameter first
    if (organizationSubdomain) {
      organization = await storage.getOrganizationBySubdomain(organizationSubdomain);
      if (!organization) {
        organization = await storage.getOrganizationByCustomDomain(organizationSubdomain);
      }
    }

    // If not found, try hostname
    if (!organization) {
      // Check if hostname is a custom domain
      organization = await storage.getOrganizationByCustomDomain(hostname);

      // If not custom domain, try subdomain from hostname
      if (!organization && hostname.includes('.')) {
        const subdomain = hostname.split('.')[0];
        if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
          organization = await storage.getOrganizationBySubdomain(subdomain);
        }
      }
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Check for existing active session if email provided
    if (customerEmail) {
      const sessions = await storage.getChatSessions(organization.id);
      const existingSession = sessions.find(
        (s: any) =>
          s.customerEmail?.toLowerCase() === customerEmail.toLowerCase() &&
          (s.status === 'waiting' || s.status === 'active')
      );

      if (existingSession && !existingSessionId) {
        return res.status(409).json({
          message: "Active session already exists",
          session: existingSession,
          hasExistingSession: true
        });
      }
    }

    // Resume existing session if provided
    if (existingSessionId) {
      const existingSession = await storage.getChatSessionById(existingSessionId);
      if (existingSession && existingSession.organizationId === organization.id) {
        // Save chatbot history to database if provided
        if (chatbotHistory && Array.isArray(chatbotHistory)) {
          for (const msg of chatbotHistory) {
            // Only save if not already in database
            const existingMessages = existingSession.messages || [];
            const messageExists = existingMessages.some((m: any) =>
              m.message === msg.message &&
              m.senderType === msg.senderType &&
              Math.abs(new Date(m.createdAt).getTime() - new Date(msg.timestamp).getTime()) < 1000
            );

            if (!messageExists) {
              await storage.addChatMessage({
                sessionId: existingSessionId,
                senderName: msg.senderType === 'bot' ? 'AI Assistant' : customerName,
                senderType: msg.type === 'bot' ? 'bot' : 'customer',
                message: msg.message,
              });
            }
          }
        }

        // Fetch updated session with all messages
        const updatedSession = await storage.getChatSessionById(existingSessionId);
        return res.json(updatedSession);
      }
    }

    // Create new chat session
    const session = await storage.createChatSession({
      organizationId: organization.id,
      customerName,
      customerEmail: customerEmail || null,
      status: 'waiting',
    });

    // Notify all agents/admins about new chat session (in background)
    try {
      const members = await storage.getOrganizationMembers(organization.id);
      const agentsAndAdmins = members.filter(m => m.role === 'admin' || m.role === 'agent');

      const { fromEmail, smtp, gmail, fromName } = getEmailSettings(organization);

      // Create notifications and send emails for all agents/admins (in background, don't block response)
      Promise.all(agentsAndAdmins.map(async member => {
        try {
          await storage.createNotification({
            userId: member.userId,
            organizationId: organization.id,
            type: 'info',
            title: 'New Chat Session',
            message: `New chat session started by ${customerName || customerEmail || 'a customer'}.`,
            actionUrl: `/live-chat?session=${session.id}`,
            actionText: 'View Chat',
            metadata: { sessionId: session.id }
          });

          // Send email notification
          const agentUser = await storage.getUser(member.userId);
          if (agentUser?.email) {
            const agentName = agentUser.firstName && agentUser.lastName
              ? `${agentUser.firstName} ${agentUser.lastName}`.trim()
              : agentUser.email;

            await sendNewChatSessionNotification(
              agentUser.email,
              agentName,
              customerName || '',
              customerEmail || '',
              organization.name,
              session.id,
              fromEmail,
              smtp,
              gmail,
              fromName
            ).catch(e => notifyAdminsOfEmailFailure(organization.id, e, "New Chat Session Notification"));
          }
        } catch (e) {
          console.warn(`Failed to notify agent ${member.userId}:`, e);
        }
      })).catch(e => console.warn('Failed to create chat notifications:', e));
    } catch (e) {
      console.warn('Failed to notify agents about new chat session:', e);
    }

    // Save chatbot history to database if provided
    if (chatbotHistory && Array.isArray(chatbotHistory)) {
      for (const msg of chatbotHistory) {
        await storage.addChatMessage({
          sessionId: session.id,
          senderName: msg.type === 'bot' ? 'AI Assistant' : customerName,
          senderType: msg.type === 'bot' ? 'bot' : 'customer',
          message: msg.message,
        });
      }
    }

    // Fetch session with messages
    const sessionWithMessages = await storage.getChatSessionById(session.id);
    res.json(sessionWithMessages);
  } catch (error) {
    console.error("Error creating public chat session:", error);
    res.status(500).json({ message: "Failed to create chat session" });
  }
});

// Public endpoint to close a session
app.patch('/api/public/chat/sessions/:id/close', async (req: Request, res: Response) => {
  try {
    const sessionId = req.params.id;
    const session = await storage.getChatSessionById(sessionId);

    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    await storage.updateChatSession(sessionId, {
      status: 'closed',
      endedAt: new Date(),
    });

    res.json({ message: "Session closed successfully" });
  } catch (error) {
    console.error("Error closing chat session:", error);
    res.status(500).json({ message: "Failed to close session" });
  }
});

// Public endpoint to send messages (customer)
app.post('/api/public/chat/sessions/:id/messages', async (req: Request, res: Response) => {
  try {
    const sessionId = req.params.id;
    const { message, senderName } = req.body;

    if (!message || !senderName) {
      return res.status(400).json({ message: "Message and sender name are required" });
    }

    // Verify session exists
    const session = await storage.getChatSessionById(sessionId);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    // Add message
    const chatMessage = await storage.addChatMessage({
      sessionId,
      senderName,
      senderType: 'customer',
      message: message.trim(),
    });

    // Update session status to active if it's waiting
    if (session.status === 'waiting') {
      await storage.updateChatSession(sessionId, { status: 'active' });
    }

    // Create notification for assigned agent when customer sends message
    if (session.agentId) {
      try {
        await storage.createNotification({
          userId: session.agentId,
          organizationId: session.organizationId,
          type: 'info',
          title: 'New Chat Message',
          message: `New message from ${senderName} in chat session.`,
          actionUrl: `/live-chat?session=${sessionId}`,
          actionText: 'View Chat',
          metadata: { sessionId, senderName }
        });

        // Send email notification to assigned agent
        try {
          const agentUser = await storage.getUser(session.agentId);
          if (agentUser?.email) {
            const organization = await storage.getOrganizationById(session.organizationId);
            if (organization) {
              const agentName = agentUser.firstName && agentUser.lastName
                ? `${agentUser.firstName} ${agentUser.lastName}`.trim()
                : agentUser.email;
              const { fromEmail, smtp, gmail, fromName } = getEmailSettings(organization);

              await sendChatMessageNotification(
                agentUser.email,
                agentName,
                senderName,
                organization.name,
                fromEmail,
                smtp,
                gmail,
                fromName
              ).catch(e => notifyAdminsOfEmailFailure(organization.id, e, "Chat Message Notification"));
            }
          }
        } catch (e) {
          console.warn('Failed to send chat message email:', e);
        }
      } catch (e) {
        console.warn('Failed to create chat message notification:', e);
      }
    }

    res.json(chatMessage);
  } catch (error) {
    console.error("Error adding chat message:", error);
    res.status(500).json({ message: "Failed to send message" });
  }
});

// Public endpoint to get session messages (for polling)
app.get('/api/public/chat/sessions/:id/messages', async (req: Request, res: Response) => {
  try {
    const sessionId = req.params.id;

    const session = await storage.getChatSessionById(sessionId);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    res.json(session.messages || []);
  } catch (error) {
    console.error("Error fetching chat messages:", error);
    res.status(500).json({ message: "Failed to fetch messages" });
  }
});

// Public endpoint to get session info
app.get('/api/public/chat/sessions/:id', async (req: Request, res: Response) => {
  try {
    const session = await storage.getChatSessionById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: "Chat session not found" });
    }

    // Only return essential info, not full user objects
    res.json({
      id: session.id,
      organizationId: session.organizationId,
      customerName: session.customerName,
      customerEmail: session.customerEmail,
      status: session.status,
      startedAt: session.startedAt,
      messages: session.messages || [],
    });
  } catch (error) {
    console.error("Error fetching chat session:", error);
    res.status(500).json({ message: "Failed to fetch chat session" });
  }
});

// Public organization lookup by hostname (for custom domains)
app.get('/api/public/org/by-hostname', async (req: Request, res: Response) => {
  try {
    const hostname = req.hostname;

    // Try custom domain first
    let organization = await storage.getOrganizationByCustomDomain(hostname);

    // If not found, try subdomain
    if (!organization) {
      const subdomain = hostname.split('.')[0];
      if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
        organization = await storage.getOrganizationBySubdomain(subdomain);
      }
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Only return public information
    res.json({
      id: organization.id,
      name: organization.name,
      subdomain: organization.subdomain,
      logoUrl: organization.logoUrl,
      primaryColor: organization.primaryColor,
    });
  } catch (error) {
    console.error("Error fetching organization by hostname:", error);
    res.status(500).json({ message: "Failed to fetch organization" });
  }
});

// Public organization lookup by subdomain
app.get('/api/public/org/:subdomain', async (req: Request, res: Response) => {
  try {
    const organization = await storage.getOrganizationBySubdomain(req.params.subdomain);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Only return public information
    res.json({
      id: organization.id,
      name: organization.name,
      subdomain: organization.subdomain,
      logoUrl: organization.logoUrl,
      primaryColor: organization.primaryColor,
    });
  } catch (error) {
    console.error("Error fetching organization:", error);
    res.status(500).json({ message: "Failed to fetch organization" });
  }
});

// Public help center articles (supports both subdomain and custom domain)
app.get('/api/public/help/:subdomain/articles', async (req: Request, res: Response) => {
  try {
    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const articles = await storage.getHelpArticles(organization.id);
    // Only return published articles for public access
    const publishedArticles = articles.filter(article => article.isPublished);
    res.json(publishedArticles);
  } catch (error) {
    console.error("Error fetching public articles:", error);
    res.status(500).json({ message: "Failed to fetch articles" });
  }
});

// Public help center categories (supports both subdomain and custom domain)
app.get('/api/public/help/:subdomain/categories', async (req: Request, res: Response) => {
  try {
    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const categories = await storage.getHelpCategories(organization.id);
    res.json(categories);
  } catch (error) {
    console.error("Error fetching public categories:", error);
    res.status(500).json({ message: "Failed to fetch categories" });
  }
});

// Public help center articles by hostname (for custom domains)
app.get('/api/public/help/by-hostname/articles', async (req: Request, res: Response) => {
  try {
    const hostname = req.get('host') || req.hostname;
    let organization = await storage.getOrganizationByCustomDomain(hostname);

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const articles = await storage.getHelpArticles(organization.id);
    // Only return published articles for public access
    const publishedArticles = articles.filter(article => article.isPublished);
    res.json(publishedArticles);
  } catch (error) {
    console.error("Error fetching public articles by hostname:", error);
    res.status(500).json({ message: "Failed to fetch articles" });
  }
});

// Public help center categories by hostname (for custom domains)
app.get('/api/public/help/by-hostname/categories', async (req: Request, res: Response) => {
  try {
    const hostname = req.get('host') || req.hostname;
    let organization = await storage.getOrganizationByCustomDomain(hostname);

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const categories = await storage.getHelpCategories(organization.id);
    res.json(categories);
  } catch (error) {
    console.error("Error fetching public categories by hostname:", error);
    res.status(500).json({ message: "Failed to fetch categories" });
  }
});

// Track help center page view
app.post('/api/public/help/:subdomain/view', async (req: Request, res: Response) => {
  try {
    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    // Get page type and page ID from request body
    const { pageType = 'help_center', pageId } = req.body;

    console.log('View tracking request body:', req.body);
    console.log('Parsed pageType:', pageType, 'pageId:', pageId);

    // Track the view
    await storage.trackHelpCenterView(
      organization.id,
      pageType,
      pageId,
      req.ip,
      req.get('User-Agent'),
      req.get('Referer')
    );

    // If viewing an article, also increment the article's view count
    if (pageType === 'article' && pageId) {
      await storage.incrementArticleViews(pageId);
    }

    console.log(`Help center view tracked for organization: ${organization.name}, pageType: ${pageType}, pageId: ${pageId}`);
    res.json({ success: true });
  } catch (error) {
    console.error("Error tracking help center view:", error);
    res.status(500).json({ message: "Failed to track view" });
  }
});

// Get help center view count for dashboard
app.get('/api/help/views', isAuthenticated, withOrganization, requirePermission(PERMISSIONS.VIEW_ANALYTICS), async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const pageType = req.query.pageType as string; // Optional filter by page type

    const viewCount = await storage.getHelpCenterViewCount(organizationId, pageType);
    res.json({ viewCount });
  } catch (error) {
    console.error("Error fetching help center view count:", error);
    res.status(500).json({ message: "Failed to fetch view count" });
  }
});

// Customer ticket portal - lookup ticket by email and ticket number
app.post('/api/public/tickets/:subdomain/lookup', async (req: Request, res: Response) => {
  try {
    console.log('Customer ticket lookup - subdomain:', req.params.subdomain);

    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);
    console.log('Organization found by subdomain:', organization ? 'yes' : 'no');

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
      console.log('Organization found by custom domain:', organization ? 'yes' : 'no');
    }

    if (!organization) {
      console.log('No organization found for subdomain:', req.params.subdomain);
      return res.status(404).json({ message: "Organization not found" });
    }

    const { email, ticketNumber } = req.body;

    if (!email || !ticketNumber) {
      return res.status(400).json({ message: "Email and ticket number are required" });
    }

    // Find ticket by number and customer email
    const ticket = await storage.getTicketByNumberAndEmail(ticketNumber, email, organization.id);

    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found. Please check your email and ticket number." });
    }

    res.json(ticket);
  } catch (error) {
    console.error("Error looking up customer ticket:", error);
    res.status(500).json({ message: "Failed to lookup ticket" });
  }
});

// Get customer ticket details with messages
app.get('/api/public/tickets/:subdomain/:ticketId', async (req: Request, res: Response) => {
  try {
    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const ticketId = req.params.ticketId;
    const ticket = await storage.getTicketById(ticketId);

    if (!ticket || ticket.organizationId !== organization.id) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    res.json(ticket);
  } catch (error) {
    console.error("Error fetching customer ticket:", error);
    res.status(500).json({ message: "Failed to fetch ticket" });
  }
});

// Customer add message to ticket
app.post('/api/public/tickets/:subdomain/:ticketId/messages', async (req: Request, res: Response) => {
  try {
    console.log('Customer message request:', { subdomain: req.params.subdomain, ticketId: req.params.ticketId, body: req.body });

    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);
    console.log('Organization found by subdomain:', organization ? 'yes' : 'no');

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
      console.log('Organization found by custom domain:', organization ? 'yes' : 'no');
    }

    if (!organization) {
      console.log('No organization found for subdomain:', req.params.subdomain);
      return res.status(404).json({ message: "Organization not found" });
    }

    const ticketId = req.params.ticketId;
    const { message, customerName, customerEmail } = req.body;

    if (!message || !customerName || !customerEmail) {
      return res.status(400).json({ message: "Message, customer name, and email are required" });
    }

    // Verify ticket exists and belongs to organization
    console.log('Looking up ticket:', ticketId);
    const ticket = await storage.getTicketById(ticketId);
    console.log('Ticket found:', ticket ? 'yes' : 'no');
    if (ticket) {
      console.log('Ticket organization ID:', ticket.organizationId);
      console.log('Expected organization ID:', organization.id);
    }

    if (!ticket || ticket.organizationId !== organization.id) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    // Add customer message
    console.log('Adding customer message:', { ticketId, message, customerName, customerEmail });
    const newMessage = await storage.addTicketMessage({
      ticketId,
      message,
      isInternal: false,
      customerName,
      customerEmail,
    } as any);
    console.log('Message added successfully:', newMessage);

    // Send notification to assigned agent (commented out for now)
    // if (ticket.assignedAgentId) {
    //   const agent = await storage.getUserById(ticket.assignedAgentId);
    //   if (agent) {
    //     await sendTicketMessageNotification(
    //       agent.email,
    //       ticket.ticketNumber,
    //       customerName,
    //       message,
    //       organization.name
    //     );
    //   }
    // }

    res.json(newMessage);
  } catch (error) {
    console.error("Error adding customer message:", error);
    res.status(500).json({ message: "Failed to add message" });
  }
});

// Public contact forms (supports both subdomain and custom domain)
app.get('/api/public/contact/:subdomain/forms', async (req: Request, res: Response) => {
  try {
    let organization = await storage.getOrganizationBySubdomain(req.params.subdomain);

    // If not found by subdomain, try custom domain
    if (!organization) {
      organization = await storage.getOrganizationByCustomDomain(req.params.subdomain);
    }

    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const contactForms = await storage.getContactForms(organization.id);
    // Only return active forms for public access
    const activeForms = contactForms.filter(form => form.isActive);
    res.json(activeForms);
  } catch (error) {
    console.error("Error fetching public contact forms:", error);
    res.status(500).json({ message: "Failed to fetch contact forms" });
  }
});

// Widget API - Get form data for embedding
app.get('/api/widget/form/:formId', async (req: Request, res: Response) => {
  try {
    const { formId } = req.params;
    const { org } = req.query;

    if (!org) {
      return res.status(400).json({ message: "Organization parameter is required" });
    }

    const organization = await storage.getOrganizationBySubdomain(org as string);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const contactForms = await storage.getContactForms(organization.id);
    const contactForm = contactForms.find(form => form.id === formId && form.isActive);

    if (!contactForm) {
      return res.status(404).json({ message: "Contact form not found" });
    }

    // Return form data optimized for widgets
    res.json({
      id: contactForm.id,
      name: contactForm.name,
      title: contactForm.title,
      description: contactForm.description,
      fields: contactForm.fields,
      settings: contactForm.settings,
      organization: {
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
        primaryColor: organization.primaryColor,
      }
    });
  } catch (error) {
    console.error("Error fetching widget form data:", error);
    res.status(500).json({ message: "Failed to fetch form data" });
  }
});

// Widget API - Submit form data
app.post('/api/widget/submit', async (req: Request, res: Response) => {
  try {
    const { formId, org, data, source = 'widget' } = req.body;

    if (!formId || !org || !data) {
      return res.status(400).json({ message: "Form ID, organization, and data are required" });
    }

    const organization = await storage.getOrganizationBySubdomain(org);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const contactForms = await storage.getContactForms(organization.id);
    const contactForm = contactForms.find(form => form.id === formId && form.isActive);

    if (!contactForm) {
      return res.status(404).json({ message: "Contact form not found" });
    }

    // Create ticket from form submission
    const ticketData = {
      customerName: data.name || data.customer_name || 'Anonymous',
      customerEmail: data.email || data.customer_email,
      subject: `Contact Form: ${contactForm.title}`,
      description: generateDescriptionFromFormData(data, contactForm.fields as any),
      priority: 'normal' as const,
      status: 'open' as const,
    };

    const ticket = await storage.createTicket({
      ...ticketData,
      organizationId: organization.id,
      ticketNumber: `TK-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`,
    } as any);

    // Notify all agents/admins about new ticket from contact form
    try {
      const members = await storage.getOrganizationMembers(organization.id);
      const agentsAndAdmins = members.filter(m => m.role === 'admin' || m.role === 'agent');

      Promise.all(agentsAndAdmins.map(member =>
        storage.createNotification({
          userId: member.userId,
          organizationId: organization.id,
          type: 'info',
          title: 'New Ticket from Contact Form',
          message: `New ticket ${ticket.ticketNumber} created from contact form "${contactForm.title}".`,
          actionUrl: `/tickets/${ticket.id}`,
          actionText: 'View Ticket',
          metadata: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, source: 'contact_form', formId: contactForm.id }
        }).catch(e => console.warn(`Failed to notify agent ${member.userId}:`, e))
      )).catch(e => console.warn('Failed to create contact form ticket notifications:', e));
    } catch (e) {
      console.warn('Failed to notify agents about contact form ticket:', e);
    }

    // Send notification email if configured
    if (ticketData.customerEmail) {
      try {
        const fromEmail = (organization?.emailFrom || (organization as any)?.googleWorkspaceEmail || 'helpdesk@novumdesk.com') as string;
        const smtp = (organization?.emailProvider === 'smtp') ? (organization?.smtpSettings as any) : null;
        const gmail = (organization?.emailProvider === 'google_workspace' && (organization as any)?.gmailConnected) ? {
          accessToken: (organization as any).gmailAccessToken,
          refreshToken: (organization as any).gmailRefreshToken,
          tokenExpiry: (organization as any).gmailTokenExpiry,
          email: (organization as any).googleWorkspaceEmail,
          fromName: (organization as any).googleWorkspaceFromName || (organization as any).smtpSettings?.fromName
        } : null;
        const fromName = organization?.emailProvider === 'novumdesk'
          ? ((organization as any)?.novumdeskFromName || undefined)
          : (gmail?.fromName || smtp?.fromName || undefined);

        await sendTicketNotification(
          ticketData.customerEmail!,
          ticket.ticketNumber,
          ticket.subject,
          ticket.description,
          organization.name,
          fromEmail,
          smtp,
          gmail,
          fromName
        );
      } catch (emailError) {
        await notifyAdminsOfEmailFailure(organization.id, emailError, "Contact Form Ticket Notification");
      }
    }

    res.json({
      success: true,
      message: (contactForm.settings as any)?.successMessage || "Thank you! Your message has been sent successfully.",
      ticketNumber: ticket.ticketNumber,
      ticketId: ticket.id
    });
  } catch (error) {
    console.error("Error submitting widget form:", error);
    res.status(500).json({ message: "Failed to submit form" });
  }
});

// Public contact form submission
app.post('/api/public/contact/:subdomain/submit', async (req: Request, res: Response) => {
  try {
    const organization = await storage.getOrganizationBySubdomain(req.params.subdomain);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }

    const { formId, data } = req.body;
    if (!formId || !data) {
      return res.status(400).json({ message: "Form ID and data are required" });
    }

    // Get the contact form to validate
    const contactForms = await storage.getContactForms(organization.id);
    const contactForm = contactForms.find(form => form.id === formId && form.isActive);

    if (!contactForm) {
      return res.status(404).json({ message: "Contact form not found" });
    }

    // Store the contact form submission
    const submission = await storage.submitContactForm({
      formId: contactForm.id,
      data: data,
      submittedAt: new Date(),
    });

    // Create ticket from form submission
    const ticketData = {
      customerName: data.name || data.customer_name || 'Anonymous',
      customerEmail: data.email || data.customer_email,
      subject: `Contact Form: ${contactForm.title}`,
      description: generateDescriptionFromFormData(data, contactForm.fields as any),
      priority: 'normal' as const,
      status: 'open' as const,
    };

    const ticket = await storage.createTicket({
      ...ticketData,
      organizationId: organization.id,
      ticketNumber: `TK-${new Date().getFullYear()}-${Date.now().toString().slice(-6)}`,
    } as any);

    // Notify all agents/admins about new ticket from contact form
    try {
      const members = await storage.getOrganizationMembers(organization.id);
      const agentsAndAdmins = members.filter(m => m.role === 'admin' || m.role === 'agent');

      Promise.all(agentsAndAdmins.map(member =>
        storage.createNotification({
          userId: member.userId,
          organizationId: organization.id,
          type: 'info',
          title: 'New Ticket from Contact Form',
          message: `New ticket ${ticket.ticketNumber} created from contact form "${contactForm.title}".`,
          actionUrl: `/tickets/${ticket.id}`,
          actionText: 'View Ticket',
          metadata: { ticketId: ticket.id, ticketNumber: ticket.ticketNumber, source: 'contact_form', formId: contactForm.id }
        }).catch(e => console.warn(`Failed to notify agent ${member.userId}:`, e))
      )).catch(e => console.warn('Failed to create contact form ticket notifications:', e));
    } catch (e) {
      console.warn('Failed to notify agents about contact form ticket:', e);
    }

    // Send notification email if configured
    if (ticketData.customerEmail) {
      try {
        const fromEmail = (organization?.emailFrom || (organization as any)?.googleWorkspaceEmail || 'helpdesk@novumdesk.com') as string;
        const smtp = (organization?.emailProvider === 'smtp') ? (organization?.smtpSettings as any) : null;
        const gmail = (organization?.emailProvider === 'google_workspace' && (organization as any)?.gmailConnected) ? {
          accessToken: (organization as any).gmailAccessToken,
          refreshToken: (organization as any).gmailRefreshToken,
          tokenExpiry: (organization as any).gmailTokenExpiry,
          email: (organization as any).googleWorkspaceEmail,
          fromName: (organization as any).googleWorkspaceFromName || (organization as any).smtpSettings?.fromName
        } : null;
        const fromName = organization?.emailProvider === 'novumdesk'
          ? ((organization as any)?.novumdeskFromName || undefined)
          : (gmail?.fromName || smtp?.fromName || undefined);

        await sendTicketNotification(
          ticketData.customerEmail!,
          ticket.ticketNumber,
          ticket.subject,
          ticket.description,
          organization.name,
          fromEmail,
          smtp,
          gmail,
          fromName
        );
      } catch (emailError) {
        await notifyAdminsOfEmailFailure(organization.id, emailError, "Contact Form Ticket Notification");
      }
    }

    res.json({
      success: true,
      message: "Your message has been received. We'll get back to you soon!",
      ticketNumber: ticket.ticketNumber
    });
  } catch (error) {
    console.error("Error submitting contact form:", error);
    res.status(500).json({ message: "Failed to submit form" });
  }
});

const httpServer = createServer(app);

// WebSocket server for real-time chat - DISABLED to prevent refresh loop
// const wss = new WebSocketServer({ 
//   server: httpServer, 
//   path: '/ws' 
// });

// WebSocket connection handling - DISABLED to prevent refresh loop
/*
wss.on('connection', (ws: WebSocket, req) => {
  const url = new URL(req.url!, `http://${req.headers.host}`);
  const sessionId = url.searchParams.get('sessionId');
  const userId = url.searchParams.get('userId');
  
  if (!sessionId || !userId) {
    ws.close(1008, 'Missing sessionId or userId');
    return;
  }

  // Store connection
  const connectionId = `${userId}-${Date.now()}`;
  chatConnections.set(connectionId, ws);
  
  if (!sessionConnections.has(sessionId)) {
    sessionConnections.set(sessionId, new Set());
  }
  sessionConnections.get(sessionId)!.add(connectionId);

  console.log(`WebSocket connected: ${connectionId} for session ${sessionId}`);

  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      
      if (message.type === 'chat_message') {
        // Save message to database
        const chatMessage = await storage.addChatMessage({
          sessionId: message.sessionId,
          userId: message.userId,
          senderName: message.senderName,
          senderType: message.senderType,
          message: message.message,
        });

        // Broadcast to all connections in this session
        const sessionConnIds = sessionConnections.get(sessionId);
        if (sessionConnIds) {
          sessionConnIds.forEach(connId => {
            const conn = chatConnections.get(connId);
            if (conn && conn.readyState === WebSocket.OPEN) {
              conn.send(JSON.stringify({
                type: 'chat_message',
                data: chatMessage,
              }));
            }
          });
        }
      }
    } catch (error) {
      console.error('WebSocket message error:', error);
    }
  });

  ws.on('close', () => {
    // Clean up connection
    chatConnections.delete(connectionId);
    if (sessionConnections.has(sessionId)) {
      sessionConnections.get(sessionId)!.delete(connectionId);
      if (sessionConnections.get(sessionId)!.size === 0) {
        sessionConnections.delete(sessionId);
      }
    }
    console.log(`WebSocket disconnected: ${connectionId}`);
  });
});
*/

// ==================== NOTIFICATIONS ====================

// Get notifications for the current user
app.get('/api/notifications', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const userId = req.user!.claims.sub;

    // Get notifications for this user in this organization
    const notifications = await storage.getNotifications(userId, organizationId);
    res.json(notifications);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ message: "Failed to fetch notifications" });
  }
});

// Mark notification as read
app.patch('/api/notifications/:id/read', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const notificationId = req.params.id;
    const userId = req.user!.claims.sub;

    await storage.markNotificationAsRead(notificationId, userId);
    res.json({ message: "Notification marked as read" });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({ message: "Failed to mark notification as read" });
  }
});

// Mark all notifications as read
app.patch('/api/notifications/read-all', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const userId = req.user!.claims.sub;
    const organizationId = req.organization!.id;

    await storage.markAllNotificationsAsRead(userId, organizationId);
    res.json({ message: "All notifications marked as read" });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    res.status(500).json({ message: "Failed to mark all notifications as read" });
  }
});

// Delete notification
app.delete('/api/notifications/:id', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const notificationId = req.params.id;
    const userId = req.user!.claims.sub;

    await storage.deleteNotification(notificationId, userId);
    res.json({ message: "Notification deleted" });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({ message: "Failed to delete notification" });
  }
});

// Get dashboard counts for sidebar badges
app.get('/api/dashboard/counts', isAuthenticated, withOrganization, async (req: AuthenticatedRequest, res) => {
  try {
    const organizationId = req.organization!.id;
    const userId = req.user!.claims.sub;

    // Get real counts
    const [ticketCount, chatSessionCount, notificationCount] = await Promise.all([
      storage.getOpenTicketsCount(organizationId),
      storage.getActiveChatSessionsCount(organizationId),
      storage.getUnreadNotificationsCount(userId, organizationId)
    ]);

    res.json({
      tickets: ticketCount,
      chatSessions: chatSessionCount,
      notifications: notificationCount
    });
  } catch (error) {
    console.error("Error fetching dashboard counts:", error);
    res.status(500).json({ message: "Failed to fetch dashboard counts" });
  }
});

// Super Admin Routes
// Get system statistics
app.get('/api/super-admin/stats', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    const stats = await storage.getSystemStats();
    res.json(stats);
  } catch (error) {
    console.error("Error fetching system stats:", error);
    res.status(500).json({ message: "Failed to fetch system stats" });
  }
});

// Get all organizations
app.get('/api/super-admin/organizations', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;
    const organizations = await storage.getAllOrganizations(limit, offset);
    res.json(organizations);
  } catch (error) {
    console.error("Error fetching organizations:", error);
    res.status(500).json({ message: "Failed to fetch organizations" });
  }
});

// Get organization by ID
app.get('/api/super-admin/organizations/:id', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    const organization = await storage.getOrganizationById(req.params.id);
    if (!organization) {
      return res.status(404).json({ message: "Organization not found" });
    }
    res.json(organization);
  } catch (error) {
    console.error("Error fetching organization:", error);
    res.status(500).json({ message: "Failed to fetch organization" });
  }
});

// Update organization
app.patch('/api/super-admin/organizations/:id', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    const updates = insertOrganizationSchema.partial().parse(req.body);
    const organization = await storage.updateOrganization(req.params.id, updates);
    res.json(organization);
  } catch (error) {
    console.error("Error updating organization:", error);
    res.status(500).json({ message: "Failed to update organization" });
  }
});

// Delete organization
app.delete('/api/super-admin/organizations/:id', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    await storage.deleteOrganization(req.params.id);
    res.json({ message: "Organization deleted successfully" });
  } catch (error) {
    console.error("Error deleting organization:", error);
    res.status(500).json({ message: "Failed to delete organization" });
  }
});

// Get all users
app.get('/api/super-admin/users', isAuthenticated, requireSuperAdmin(), async (req: AuthenticatedRequest, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const offset = parseInt(req.query.offset as string) || 0;
    const users = await storage.getAllUsers(limit, offset);
    // Remove sensitive information
    const sanitizedUsers = users.map(user => {
      const firstName = user.firstName || '';
      const lastName = user.lastName || '';
      const name = [firstName, lastName].filter(Boolean).join(' ') || null;
      return {
        id: user.id,
        email: user.email,
        name: name,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      };
    });
    res.json(sanitizedUsers);
  } catch (error) {
    console.error("Error fetching users:", error);
    res.status(500).json({ message: "Failed to fetch users" });
  }
});

return httpServer;
}
