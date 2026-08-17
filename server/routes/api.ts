import type { Express, Request, Response } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { 
  authenticateApiKey, 
  requireApiPermission, 
  validateApiRequest, 
  rateLimitApi, 
  apiCors,
  API_PERMISSIONS,
  generateApiKey 
} from "../middleware/apiAuth";
import { insertTicketSchema, insertContactFormSubmissionSchema } from "@shared/schema";

// Request/Response schemas for API validation
const createTicketSchema = insertTicketSchema.omit({
  id: true,
  organizationId: true,
  createdAt: true,
  updatedAt: true,
});

const updateTicketSchema = z.object({
  subject: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  assignedAgentId: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const createContactSubmissionSchema = insertContactFormSubmissionSchema.omit({
  id: true,
  createdAt: true,
});

const createApiKeySchema = z.object({
  name: z.string().min(1).max(255),
  permissions: z.array(z.string()).optional(),
  expiresAt: z.string().datetime().optional(),
});

const createWebhookSchema = z.object({
  name: z.string().min(1).max(255),
  url: z.string().url(),
  events: z.array(z.string()),
  secret: z.string().optional(),
});

export function registerApiRoutes(app: Express) {
  // Apply CORS to all API routes
  app.use('/api/v1', apiCors());

  // API Health Check
  app.get('/api/v1/health', (req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0'
    });
  });

  // ==================== TICKET ENDPOINTS ====================

  // Get all tickets
  app.get('/api/v1/tickets', 
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.TICKETS_READ),
    rateLimitApi(100),
    async (req: Request, res: Response) => {
      try {
        const { status, priority, assignedAgentId, limit = 50, offset = 0 } = req.query;
        
        const tickets = await storage.getTickets(req.organizationId!, parseInt(limit as string));

        res.json({
          data: tickets,
          pagination: {
            limit: parseInt(limit as string),
            offset: parseInt(offset as string),
            total: tickets.length
          }
        });
      } catch (error) {
        console.error('Error fetching tickets:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch tickets'
        });
      }
    }
  );

  // Get specific ticket
  app.get('/api/v1/tickets/:id',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.TICKETS_READ),
    rateLimitApi(100),
    async (req: Request, res: Response) => {
      try {
        const ticket = await storage.getTicketById(req.params.id);
        
        if (!ticket || ticket.organizationId !== req.organizationId) {
          return res.status(404).json({
            error: 'Not Found',
            message: 'Ticket not found'
          });
        }

        res.json({ data: ticket });
      } catch (error) {
        console.error('Error fetching ticket:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch ticket'
        });
      }
    }
  );

  // Create new ticket
  app.post('/api/v1/tickets',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.TICKETS_CREATE),
    rateLimitApi(50),
    validateApiRequest(createTicketSchema),
    async (req: Request, res: Response) => {
      try {
        const ticketData = {
          ...req.body,
          organizationId: req.organizationId!,
        };

        const ticket = await storage.createTicket(ticketData);

        res.status(201).json({
          data: ticket,
          message: 'Ticket created successfully'
        });
      } catch (error) {
        console.error('Error creating ticket:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to create ticket'
        });
      }
    }
  );

  // Update ticket
  app.patch('/api/v1/tickets/:id',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.TICKETS_UPDATE),
    rateLimitApi(100),
    validateApiRequest(updateTicketSchema),
    async (req: Request, res: Response) => {
      try {
        const ticket = await storage.getTicketById(req.params.id);
        
        if (!ticket || ticket.organizationId !== req.organizationId) {
          return res.status(404).json({
            error: 'Not Found',
            message: 'Ticket not found'
          });
        }

        const updatedTicket = await storage.updateTicket(req.params.id, req.body);

        res.json({
          data: updatedTicket,
          message: 'Ticket updated successfully'
        });
      } catch (error) {
        console.error('Error updating ticket:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to update ticket'
        });
      }
    }
  );

  // Add message to ticket
  app.post('/api/v1/tickets/:id/messages',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.TICKETS_UPDATE),
    rateLimitApi(100),
    validateApiRequest(z.object({
      message: z.string().min(1),
      senderId: z.string().optional(),
      senderName: z.string().optional(),
    })),
    async (req: Request, res: Response) => {
      try {
        const ticket = await storage.getTicketById(req.params.id);
        
        if (!ticket || ticket.organizationId !== req.organizationId) {
          return res.status(404).json({
            error: 'Not Found',
            message: 'Ticket not found'
          });
        }

        const messageData = {
          ticketId: req.params.id,
          message: req.body.message,
          senderId: req.body.senderId,
          senderName: req.body.senderName,
        };

        const message = await storage.addTicketMessage(messageData);

        res.status(201).json({
          data: message,
          message: 'Message added successfully'
        });
      } catch (error) {
        console.error('Error adding message:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to add message'
        });
      }
    }
  );

  // ==================== CONTACT FORM ENDPOINTS ====================

  // Get contact forms
  app.get('/api/v1/contact-forms',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.CONTACT_FORMS_READ),
    rateLimitApi(100),
    async (req: Request, res: Response) => {
      try {
        const forms = await storage.getContactForms(req.organizationId!);
        res.json({ data: forms });
      } catch (error) {
        console.error('Error fetching contact forms:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch contact forms'
        });
      }
    }
  );

  // Submit contact form
  app.post('/api/v1/contact-forms/:formId/submit',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.CONTACT_FORMS_CREATE),
    rateLimitApi(50),
    validateApiRequest(createContactSubmissionSchema),
    async (req: Request, res: Response) => {
      try {
        const form = await storage.getContactFormById(req.params.formId);
        
        if (!form || form.organizationId !== req.organizationId) {
          return res.status(404).json({
            error: 'Not Found',
            message: 'Contact form not found'
          });
        }

        const submissionData = {
          ...req.body,
          formId: req.params.formId,
        };

        const submission = await storage.submitContactForm(submissionData);

        res.status(201).json({
          data: submission,
          message: 'Form submitted successfully'
        });
      } catch (error) {
        console.error('Error submitting form:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to submit form'
        });
      }
    }
  );

  // ==================== ANALYTICS ENDPOINTS ====================

  // Get organization metrics
  app.get('/api/v1/analytics/metrics',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.ANALYTICS_READ),
    rateLimitApi(50),
    async (req: Request, res: Response) => {
      try {
        const { period = '30d' } = req.query;
        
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

        const metrics = await storage.getOrganizationMetrics(req.organizationId!, startDate, endDate);
        res.json({ data: metrics });
      } catch (error) {
        console.error('Error fetching analytics:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch analytics'
        });
      }
    }
  );

  // ==================== API KEY MANAGEMENT ====================

  // Get API keys
  app.get('/api/v1/api-keys',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.ORGANIZATION_READ),
    rateLimitApi(50),
    async (req: Request, res: Response) => {
      try {
        const apiKeys = await storage.getApiKeys(req.organizationId!);
        // Don't return the actual key values for security
        const safeApiKeys = apiKeys.map(key => ({
          id: key.id,
          name: key.name,
          permissions: key.permissions,
          isActive: key.isActive,
          expiresAt: key.expiresAt,
          lastUsedAt: key.lastUsedAt,
          usageCount: key.usageCount,
          createdAt: key.createdAt,
        }));
        
        res.json({ data: safeApiKeys });
      } catch (error) {
        console.error('Error fetching API keys:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch API keys'
        });
      }
    }
  );

  // Create API key
  app.post('/api/v1/api-keys',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.ORGANIZATION_UPDATE),
    rateLimitApi(10),
    validateApiRequest(createApiKeySchema),
    async (req: Request, res: Response) => {
      try {
        const apiKey = generateApiKey();
        const keyData = {
          organizationId: req.organizationId!,
          name: req.body.name,
          key: apiKey,
          permissions: req.body.permissions || [],
          expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
        };

        const createdKey = await storage.createApiKey(keyData);

        res.status(201).json({
          data: {
            id: createdKey.id,
            name: createdKey.name,
            key: createdKey.key, // Only return the key on creation
            permissions: createdKey.permissions,
            expiresAt: createdKey.expiresAt,
            createdAt: createdKey.createdAt,
          },
          message: 'API key created successfully'
        });
      } catch (error) {
        console.error('Error creating API key:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to create API key'
        });
      }
    }
  );

  // ==================== WEBHOOK MANAGEMENT ====================

  // Get webhooks
  app.get('/api/v1/webhooks',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.WEBHOOKS_READ),
    rateLimitApi(50),
    async (req: Request, res: Response) => {
      try {
        const webhooks = await storage.getWebhooks(req.organizationId!);
        res.json({ data: webhooks });
      } catch (error) {
        console.error('Error fetching webhooks:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch webhooks'
        });
      }
    }
  );

  // Create webhook
  app.post('/api/v1/webhooks',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.WEBHOOKS_CREATE),
    rateLimitApi(10),
    validateApiRequest(createWebhookSchema),
    async (req: Request, res: Response) => {
      try {
        const webhookData = {
          organizationId: req.organizationId!,
          name: req.body.name,
          url: req.body.url,
          events: req.body.events,
          secret: req.body.secret || generateApiKey(),
        };

        const webhook = await storage.createWebhook(webhookData);

        res.status(201).json({
          data: webhook,
          message: 'Webhook created successfully'
        });
      } catch (error) {
        console.error('Error creating webhook:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to create webhook'
        });
      }
    }
  );

  // ==================== ORGANIZATION INFO ====================

  // Get organization info
  app.get('/api/v1/organization',
    authenticateApiKey(),
    requireApiPermission(API_PERMISSIONS.ORGANIZATION_READ),
    rateLimitApi(50),
    async (req: Request, res: Response) => {
      try {
        const organization = await storage.getOrganizationById(req.organizationId!);
        
        if (!organization) {
          return res.status(404).json({
            error: 'Not Found',
            message: 'Organization not found'
          });
        }

        res.json({ data: organization });
      } catch (error) {
        console.error('Error fetching organization:', error);
        res.status(500).json({
          error: 'Internal Server Error',
          message: 'Failed to fetch organization'
        });
      }
    }
  );
}
