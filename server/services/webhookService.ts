import crypto from 'crypto';
import { storage } from '../storage';

export interface WebhookEvent {
  id: string;
  type: string;
  organizationId: string;
  data: any;
  timestamp: string;
  retryCount?: number;
}

export interface WebhookPayload {
  event: string;
  data: any;
  timestamp: string;
  organizationId: string;
  signature?: string;
}

export class WebhookService {
  private static instance: WebhookService;
  private retryQueue: Map<string, WebhookEvent> = new Map();
  private maxRetries = 3;
  private retryDelay = 1000; // 1 second

  public static getInstance(): WebhookService {
    if (!WebhookService.instance) {
      WebhookService.instance = new WebhookService();
    }
    return WebhookService.instance;
  }

  /**
   * Trigger webhooks for a specific event
   */
  async triggerWebhooks(eventType: string, organizationId: string, data: any): Promise<void> {
    try {
      const webhooks = await storage.getWebhooks(organizationId);
      const activeWebhooks = webhooks.filter(webhook => 
        webhook.isActive && 
        webhook.events.includes(eventType)
      );

      for (const webhook of activeWebhooks) {
        await this.sendWebhook(webhook, eventType, data, organizationId);
      }
    } catch (error) {
      console.error('Error triggering webhooks:', error);
    }
  }

  /**
   * Send webhook to a specific endpoint
   */
  private async sendWebhook(webhook: any, eventType: string, data: any, organizationId: string): Promise<void> {
    const payload: WebhookPayload = {
      event: eventType,
      data,
      timestamp: new Date().toISOString(),
      organizationId,
    };

    // Add signature if webhook has a secret
    if (webhook.secret) {
      payload.signature = this.generateSignature(JSON.stringify(payload), webhook.secret);
    }

    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Novumdesk-Webhook/1.0',
          'X-Webhook-Event': eventType,
          'X-Webhook-Organization': organizationId,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (response.ok) {
        await this.updateWebhookSuccess(webhook.id);
        console.log(`Webhook sent successfully to ${webhook.url} for event ${eventType}`);
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (error) {
      console.error(`Webhook failed for ${webhook.url}:`, error);
      await this.handleWebhookFailure(webhook, eventType, data, organizationId, error);
    }
  }

  /**
   * Handle webhook failure with retry logic
   */
  private async handleWebhookFailure(
    webhook: any, 
    eventType: string, 
    data: any, 
    organizationId: string, 
    error: any
  ): Promise<void> {
    const eventId = `${webhook.id}-${eventType}-${Date.now()}`;
    const retryCount = this.retryQueue.get(eventId)?.retryCount || 0;

    if (retryCount < this.maxRetries) {
      // Add to retry queue
      this.retryQueue.set(eventId, {
        id: eventId,
        type: eventType,
        organizationId,
        data,
        timestamp: new Date().toISOString(),
        retryCount: retryCount + 1,
      });

      // Schedule retry
      setTimeout(() => {
        this.retryWebhook(eventId);
      }, this.retryDelay * Math.pow(2, retryCount)); // Exponential backoff

      await this.updateWebhookFailure(webhook.id, error.message);
    } else {
      // Max retries reached, remove from queue
      this.retryQueue.delete(eventId);
      await this.updateWebhookFailure(webhook.id, `Max retries reached: ${error.message}`);
    }
  }

  /**
   * Retry a failed webhook
   */
  private async retryWebhook(eventId: string): Promise<void> {
    const event = this.retryQueue.get(eventId);
    if (!event) return;

    try {
      const webhook = await storage.getWebhookById(eventId.split('-')[0]);
      if (!webhook) {
        this.retryQueue.delete(eventId);
        return;
      }

      await this.sendWebhook(webhook, event.type, event.data, event.organizationId);
      this.retryQueue.delete(eventId);
    } catch (error) {
      console.error(`Retry failed for webhook ${eventId}:`, error);
      // The failure will be handled by sendWebhook
    }
  }

  /**
   * Generate HMAC signature for webhook verification
   */
  private generateSignature(payload: string, secret: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  }

  /**
   * Verify webhook signature
   */
  public verifySignature(payload: string, signature: string, secret: string): boolean {
    const expectedSignature = this.generateSignature(payload, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  }

  /**
   * Update webhook success status
   */
  private async updateWebhookSuccess(webhookId: string): Promise<void> {
    try {
      await storage.updateWebhook(webhookId, {
        lastSuccessAt: new Date(),
        lastTriggeredAt: new Date(),
        retryCount: 0,
      });
    } catch (error) {
      console.error('Error updating webhook success:', error);
    }
  }

  /**
   * Update webhook failure status
   */
  private async updateWebhookFailure(webhookId: string, errorMessage: string): Promise<void> {
    try {
      await storage.updateWebhook(webhookId, {
        lastFailureAt: new Date(),
        lastTriggeredAt: new Date(),
        retryCount: (await storage.getWebhookById(webhookId))?.retryCount + 1 || 1,
      });
    } catch (error) {
      console.error('Error updating webhook failure:', error);
    }
  }

  /**
   * Get webhook event types
   */
  public getEventTypes(): string[] {
    return [
      'ticket.created',
      'ticket.updated',
      'ticket.assigned',
      'ticket.resolved',
      'ticket.closed',
      'ticket.message.added',
      'contact_form.submitted',
      'user.created',
      'user.updated',
      'organization.updated',
    ];
  }

  /**
   * Test webhook endpoint
   */
  public async testWebhook(webhookId: string): Promise<boolean> {
    try {
      const webhook = await storage.getWebhookById(webhookId);
      if (!webhook) return false;

      const testData = {
        test: true,
        message: 'This is a test webhook from Novumdesk',
        timestamp: new Date().toISOString(),
      };

      await this.sendWebhook(webhook, 'webhook.test', testData, webhook.organizationId);
      return true;
    } catch (error) {
      console.error('Webhook test failed:', error);
      return false;
    }
  }
}

export const webhookService = WebhookService.getInstance();
