import type { Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { z } from "zod";

// API Key schema for validation
const apiKeySchema = z.object({
  name: z.string().min(1).max(255),
  organizationId: z.string(),
  permissions: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
  expiresAt: z.date().optional(),
  lastUsedAt: z.date().optional(),
  usageCount: z.number().default(0),
});

export type ApiKey = z.infer<typeof apiKeySchema> & {
  id: string;
  key: string;
  createdAt: Date;
  updatedAt: Date;
};

// Extend Express Request type to include API key info
declare module 'express-serve-static-core' {
  interface Request {
    apiKey?: ApiKey;
    organizationId?: string;
  }
}

// API Key permissions
export const API_PERMISSIONS = {
  // Ticket permissions
  TICKETS_READ: 'tickets:read',
  TICKETS_CREATE: 'tickets:create',
  TICKETS_UPDATE: 'tickets:update',
  TICKETS_DELETE: 'tickets:delete',
  
  // Contact form permissions
  CONTACT_FORMS_READ: 'contact_forms:read',
  CONTACT_FORMS_CREATE: 'contact_forms:create',
  CONTACT_FORMS_UPDATE: 'contact_forms:update',
  CONTACT_FORMS_DELETE: 'contact_forms:delete',
  
  // Webhook permissions
  WEBHOOKS_READ: 'webhooks:read',
  WEBHOOKS_CREATE: 'webhooks:create',
  WEBHOOKS_UPDATE: 'webhooks:update',
  WEBHOOKS_DELETE: 'webhooks:delete',
  
  // Analytics permissions
  ANALYTICS_READ: 'analytics:read',
  
  // Organization permissions
  ORGANIZATION_READ: 'organization:read',
  ORGANIZATION_UPDATE: 'organization:update',
} as const;

export type ApiPermission = typeof API_PERMISSIONS[keyof typeof API_PERMISSIONS];

// Generate a secure API key
export function generateApiKey(): string {
  const prefix = 'nd_';
  const randomPart = Math.random().toString(36).substring(2, 15) + 
                    Math.random().toString(36).substring(2, 15);
  return prefix + randomPart;
}

// Middleware to authenticate API requests
export function authenticateApiKey() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'API key required. Use Bearer token format.',
          code: 'MISSING_API_KEY'
        });
      }

      const apiKey = authHeader.substring(7); // Remove 'Bearer ' prefix
      
      // Validate API key format
      if (!apiKey.startsWith('nd_') || apiKey.length < 20) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid API key format.',
          code: 'INVALID_API_KEY_FORMAT'
        });
      }

      // Get API key from database
      const keyData = await storage.getApiKey(apiKey);
      
      if (!keyData) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Invalid API key.',
          code: 'INVALID_API_KEY'
        });
      }

      // Check if API key is active
      if (!keyData.isActive) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'API key is disabled.',
          code: 'API_KEY_DISABLED'
        });
      }

      // Check if API key has expired
      if (keyData.expiresAt && new Date() > keyData.expiresAt) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'API key has expired.',
          code: 'API_KEY_EXPIRED'
        });
      }

      // Update usage statistics
      await storage.updateApiKeyUsage(apiKey);

      // Attach API key info to request
      req.apiKey = keyData;
      req.organizationId = keyData.organizationId;

      next();
    } catch (error) {
      console.error('API authentication error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Authentication failed.',
        code: 'AUTH_ERROR'
      });
    }
  };
}

// Middleware to check API permissions
export function requireApiPermission(permission: ApiPermission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'API key required.',
        code: 'MISSING_API_KEY'
      });
    }

    if (!req.apiKey.permissions || !req.apiKey.permissions.includes(permission)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Permission '${permission}' required.`,
        code: 'INSUFFICIENT_PERMISSIONS',
        required: permission,
        available: req.apiKey.permissions || []
      });
    }

    next();
  };
}

// Middleware to validate request body
export function validateApiRequest(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Bad Request',
          message: 'Invalid request data.',
          code: 'VALIDATION_ERROR',
          details: error.errors
        });
      }
      next(error);
    }
  };
}

// Rate limiting middleware
export function rateLimitApi(requestsPerMinute: number = 100) {
  const requests = new Map<string, { count: number; resetTime: number }>();
  
  return (req: Request, res: Response, next: NextFunction) => {
    const apiKey = req.apiKey?.key || req.ip;
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute
    
    const keyData = requests.get(apiKey);
    
    if (!keyData || now > keyData.resetTime) {
      requests.set(apiKey, { count: 1, resetTime: now + windowMs });
      return next();
    }
    
    if (keyData.count >= requestsPerMinute) {
      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Maximum ${requestsPerMinute} requests per minute.`,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: Math.ceil((keyData.resetTime - now) / 1000)
      });
    }
    
    keyData.count++;
    next();
  };
}

// CORS middleware for API endpoints
export function apiCors() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Max-Age', '86400'); // 24 hours
    
    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
    } else {
      next();
    }
  };
}
