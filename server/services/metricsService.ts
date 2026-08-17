import { storage } from '../storage';
import { db } from '../db';
import {
  ticketMetrics,
  agentPerformance,
  tickets,
  ticketMessages,
  users,
  organizations,
  contactForms,
  contactFormSubmissions,
  chatbotQueries
} from '@shared/schema';
import { eq, and, gte, lte, desc, count, avg, sql } from 'drizzle-orm';

export interface OrganizationMetrics {
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  avgResponseTime: number;
  avgResolutionTime: number;
  customerSatisfaction: number;
  activeAgents: number;
  totalMessages: number;
  ticketTrends: Array<{
    date: string;
    created: number;
    resolved: number;
  }>;
}

export interface AgentPerformanceMetrics {
  agentId: string;
  agentName: string;
  ticketsAssigned: number;
  ticketsResolved: number;
  avgResponseTime: number;
  avgResolutionTime: number;
  customerSatisfaction: number;
  slaCompliance: number;
}

export class MetricsService {
  private static instance: MetricsService;

  public static getInstance(): MetricsService {
    if (!MetricsService.instance) {
      MetricsService.instance = new MetricsService();
    }
    return MetricsService.instance;
  }

  /**
   * Get organization-wide metrics for a date range
   */
  async getOrganizationMetrics(
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<OrganizationMetrics> {
    try {
      // Get basic ticket counts
      const [totalTicketsResult] = await db
        .select({ count: count() })
        .from(tickets)
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(tickets.createdAt, startDate),
            lte(tickets.createdAt, endDate)
          )
        );

      const [openTicketsResult] = await db
        .select({ count: count() })
        .from(tickets)
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            eq(tickets.status, 'open')
          )
        );

      const [resolvedTicketsResult] = await db
        .select({ count: count() })
        .from(tickets)
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            eq(tickets.status, 'resolved'),
            gte(tickets.resolvedAt, startDate),
            lte(tickets.resolvedAt, endDate)
          )
        );

      // Get average response and resolution times from metrics
      const [avgResponseTimeResult] = await db
        .select({ avg: avg(ticketMetrics.firstResponseTime) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      const [avgResolutionTimeResult] = await db
        .select({ avg: avg(ticketMetrics.resolutionTime) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      // Get customer satisfaction
      const [satisfactionResult] = await db
        .select({ avg: avg(ticketMetrics.customerSatisfaction) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      // Get active agents count
      const [activeAgentsResult] = await db
        .select({ count: sql<number>`COUNT(DISTINCT ${tickets.assignedAgentId})` })
        .from(tickets)
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(tickets.createdAt, startDate),
            lte(tickets.createdAt, endDate)
          )
        );

      // Get total messages
      const [totalMessagesResult] = await db
        .select({ count: count() })
        .from(ticketMessages)
        .innerJoin(tickets, eq(ticketMessages.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.organizationId, organizationId),
            gte(ticketMessages.createdAt, startDate),
            lte(ticketMessages.createdAt, endDate)
          )
        );

      // Get ticket trends (daily breakdown)
      const ticketTrends = await this.getTicketTrends(organizationId, startDate, endDate);

      return {
        totalTickets: totalTicketsResult?.count || 0,
        openTickets: openTicketsResult?.count || 0,
        resolvedTickets: resolvedTicketsResult?.count || 0,
        avgResponseTime: avgResponseTimeResult?.avg || 0,
        avgResolutionTime: avgResolutionTimeResult?.avg || 0,
        customerSatisfaction: satisfactionResult?.avg || 0,
        activeAgents: activeAgentsResult?.count || 0,
        totalMessages: totalMessagesResult?.count || 0,
        ticketTrends
      };
    } catch (error) {
      console.error('Error getting organization metrics:', error);
      throw error;
    }
  }

  /**
   * Get automation metrics (Contact Forms & Chatbot)
   */
  async getAutomationMetrics(organizationId: string) {
    try {
      // Contact Forms Stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get today's submissions
      const [todaySubmissionsResult] = await db
        .select({ count: count() })
        .from(contactFormSubmissions)
        .innerJoin(contactForms, eq(contactFormSubmissions.formId, contactForms.id))
        .where(
          and(
            eq(contactForms.organizationId, organizationId),
            gte(contactFormSubmissions.createdAt, today)
          )
        );

      // Get total submissions
      const [totalSubmissionsResult] = await db
        .select({ sum: sql<number>`sum(${contactForms.submissionCount})` })
        .from(contactForms)
        .where(eq(contactForms.organizationId, organizationId));

      // Chatbot Stats
      // Get total responses (sum of useCount)
      const [totalResponsesResult] = await db
        .select({ sum: sql<number>`sum(${chatbotQueries.useCount})` })
        .from(chatbotQueries)
        .where(eq(chatbotQueries.organizationId, organizationId));

      return {
        contactForms: {
          today: todaySubmissionsResult?.count || 0,
          total: Number(totalSubmissionsResult?.sum || 0)
        },
        chatbot: {
          totalResponses: Number(totalResponsesResult?.sum || 0)
        }
      };
    } catch (error) {
      console.error('Error getting automation metrics:', error);
      // Return zeros on error
      return {
        contactForms: { today: 0, total: 0 },
        chatbot: { totalResponses: 0 }
      };
    }
  }

  /**
   * Get top performing agents
   */
  async getTopPerformingAgents(organizationId: string, limit: number = 10): Promise<AgentPerformanceMetrics[]> {
    try {
      const results = await db
        .select({
          agentId: users.id,
          agentName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
          ticketsAssigned: count(tickets.id),
          ticketsResolved: count(sql`CASE WHEN ${tickets.status} = 'resolved' THEN 1 END`),
          avgResponseTime: avg(ticketMetrics.firstResponseTime),
          avgResolutionTime: avg(ticketMetrics.resolutionTime),
          customerSatisfaction: avg(ticketMetrics.customerSatisfaction),
          slaCompliance: avg(sql`CASE WHEN ${ticketMetrics.slaMet} = true THEN 1 ELSE 0 END`)
        })
        .from(users)
        .innerJoin(tickets, eq(users.id, tickets.assignedAgentId))
        .leftJoin(ticketMetrics, eq(tickets.id, ticketMetrics.ticketId))
        .where(eq(tickets.organizationId, organizationId))
        .groupBy(users.id, users.firstName, users.lastName)
        .orderBy(desc(count(tickets.id)))
        .limit(limit);

      return results.map(result => ({
        agentId: result.agentId,
        agentName: result.agentName || 'Unknown',
        ticketsAssigned: result.ticketsAssigned,
        ticketsResolved: result.ticketsResolved,
        avgResponseTime: typeof result.avgResponseTime === 'number' ? result.avgResponseTime : 0,
        avgResolutionTime: typeof result.avgResolutionTime === 'number' ? result.avgResolutionTime : 0,
        customerSatisfaction: typeof result.customerSatisfaction === 'number' ? result.customerSatisfaction : 0,
        slaCompliance: typeof result.slaCompliance === 'number' ? result.slaCompliance * 100 : 0 // Convert to percentage
      }));
    } catch (error) {
      console.error('Error getting top performing agents:', error);
      throw error;
    }
  }

  /**
   * Calculate metrics for a specific ticket
   */
  async calculateTicketMetrics(ticketId: string): Promise<void> {
    try {
      const ticket = await storage.getTicketById(ticketId);
      if (!ticket) return;

      // Get ticket messages to calculate response times
      const messages = await db
        .select()
        .from(ticketMessages)
        .where(eq(ticketMessages.ticketId, ticketId))
        .orderBy(ticketMessages.createdAt);

      // Calculate first response time
      let firstResponseTime: number | null = null;
      const firstAgentMessage = messages.find(msg => msg.userId && !msg.isInternal);
      if (firstAgentMessage && firstAgentMessage.createdAt && ticket.createdAt) {
        firstResponseTime = Math.floor(
          (firstAgentMessage.createdAt.getTime() - ticket.createdAt.getTime()) / (1000 * 60)
        );
      }

      // Calculate resolution time
      let resolutionTime: number | null = null;
      if (ticket.resolvedAt && ticket.createdAt) {
        resolutionTime = Math.floor(
          (ticket.resolvedAt.getTime() - ticket.createdAt.getTime()) / (1000 * 60)
        );
      }

      // Calculate total handling time
      let totalHandlingTime: number | null = null;
      if (ticket.updatedAt && ticket.createdAt) {
        totalHandlingTime = Math.floor(
          (ticket.updatedAt.getTime() - ticket.createdAt.getTime()) / (1000 * 60)
        );
      }

      // Count messages
      const messageCount = messages.length;
      const agentMessageCount = messages.filter(msg => msg.userId && !msg.isInternal).length;
      const customerMessageCount = messages.filter(msg => !msg.userId || msg.isInternal).length;

      // Check if metrics already exist
      const [existingMetrics] = await db
        .select()
        .from(ticketMetrics)
        .where(eq(ticketMetrics.ticketId, ticketId));

      const metricsData = {
        organizationId: ticket.organizationId,
        ticketId,
        agentId: ticket.assignedAgentId,
        firstResponseTime,
        resolutionTime,
        totalHandlingTime,
        messageCount,
        agentMessageCount,
        customerMessageCount,
        statusChanges: 0, // TODO: Track status changes
        priorityChanges: 0, // TODO: Track priority changes
        assignmentChanges: 0, // TODO: Track assignment changes
        slaTarget: 480, // 8 hours default SLA
        slaMet: resolutionTime ? resolutionTime <= 480 : null,
        slaBreachTime: resolutionTime && resolutionTime > 480 ? ticket.resolvedAt : null,
        customerSatisfaction: null, // TODO: Get from feedback
        escalationCount: 0,
        reopenCount: 0,
        calculatedAt: new Date()
      };

      if (existingMetrics) {
        await db
          .update(ticketMetrics)
          .set(metricsData)
          .where(eq(ticketMetrics.ticketId, ticketId));
      } else {
        await db.insert(ticketMetrics).values(metricsData);
      }
    } catch (error) {
      console.error('Error calculating ticket metrics:', error);
      throw error;
    }
  }

  /**
   * Calculate agent performance for a specific period
   */
  async calculateAgentPerformance(
    agentId: string,
    organizationId: string,
    startDate: Date,
    endDate: Date,
    periodType: 'daily' | 'weekly' | 'monthly'
  ): Promise<void> {
    try {
      // Get agent's tickets for the period
      const agentTickets = await db
        .select()
        .from(tickets)
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(tickets.createdAt, startDate),
            lte(tickets.createdAt, endDate)
          )
        );

      const ticketsAssigned = agentTickets.length;
      const ticketsResolved = agentTickets.filter(t => t.status === 'resolved').length;
      const ticketsClosed = agentTickets.filter(t => t.status === 'closed').length;

      // Calculate average times from ticket metrics
      const [avgResponseTimeResult] = await db
        .select({ avg: avg(ticketMetrics.firstResponseTime) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      const [avgResolutionTimeResult] = await db
        .select({ avg: avg(ticketMetrics.resolutionTime) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      const [avgHandlingTimeResult] = await db
        .select({ avg: avg(ticketMetrics.totalHandlingTime) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      // Calculate SLA compliance
      const [slaMetCountResult] = await db
        .select({ count: count() })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            eq(ticketMetrics.slaMet, true),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      const [slaBreachCountResult] = await db
        .select({ count: count() })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            eq(ticketMetrics.slaMet, false),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      const slaMetCount = slaMetCountResult?.count || 0;
      const slaBreachCount = slaBreachCountResult?.count || 0;
      const totalSlaTickets = slaMetCount + slaBreachCount;
      const slaComplianceRate = totalSlaTickets > 0 ? (slaMetCount / totalSlaTickets) * 100 : 0;

      // Calculate customer satisfaction
      const [satisfactionResult] = await db
        .select({ avg: avg(ticketMetrics.customerSatisfaction) })
        .from(ticketMetrics)
        .innerJoin(tickets, eq(ticketMetrics.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(ticketMetrics.calculatedAt, startDate),
            lte(ticketMetrics.calculatedAt, endDate)
          )
        );

      // Calculate total messages
      const [totalMessagesResult] = await db
        .select({ count: count() })
        .from(ticketMessages)
        .innerJoin(tickets, eq(ticketMessages.ticketId, tickets.id))
        .where(
          and(
            eq(tickets.assignedAgentId, agentId),
            eq(tickets.organizationId, organizationId),
            gte(ticketMessages.createdAt, startDate),
            lte(ticketMessages.createdAt, endDate)
          )
        );

      const totalMessages = totalMessagesResult?.count || 0;
      const avgMessagesPerTicket = ticketsAssigned > 0 ? totalMessages / ticketsAssigned : 0;

      // Check if performance record already exists
      const [existingPerformance] = await db
        .select()
        .from(agentPerformance)
        .where(
          and(
            eq(agentPerformance.agentId, agentId),
            eq(agentPerformance.organizationId, organizationId),
            eq(agentPerformance.periodStart, startDate),
            eq(agentPerformance.periodEnd, endDate),
            eq(agentPerformance.periodType, periodType)
          )
        );

      const performanceData = {
        organizationId,
        agentId,
        periodStart: startDate,
        periodEnd: endDate,
        periodType,
        ticketsAssigned,
        ticketsResolved,
        ticketsClosed,
        avgFirstResponseTime: typeof avgResponseTimeResult?.avg === 'number' ? avgResponseTimeResult.avg : null,
        avgResolutionTime: typeof avgResolutionTimeResult?.avg === 'number' ? avgResolutionTimeResult.avg : null,
        avgHandlingTime: typeof avgHandlingTimeResult?.avg === 'number' ? avgHandlingTimeResult.avg : null,
        slaTarget: 480, // 8 hours default
        slaMetCount,
        slaBreachCount,
        slaComplianceRate,
        avgCustomerSatisfaction: typeof satisfactionResult?.avg === 'number' ? satisfactionResult.avg : null,
        escalationCount: 0, // TODO: Track escalations
        reopenCount: 0, // TODO: Track reopens
        totalMessages,
        avgMessagesPerTicket
      };

      if (existingPerformance) {
        await db
          .update(agentPerformance)
          .set(performanceData)
          .where(eq(agentPerformance.id, existingPerformance.id));
      } else {
        await db.insert(agentPerformance).values(performanceData);
      }
    } catch (error) {
      console.error('Error calculating agent performance:', error);
      throw error;
    }
  }

  /**
   * Get ticket trends for a date range
   */
  private async getTicketTrends(
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Array<{ date: string; created: number; resolved: number }>> {
    try {
      // This is a simplified version - in production you'd want to group by day/week/month
      const trends = [];
      const currentDate = new Date(startDate);

      while (currentDate <= endDate) {
        const nextDate = new Date(currentDate);
        nextDate.setDate(nextDate.getDate() + 1);

        const [createdResult] = await db
          .select({ count: count() })
          .from(tickets)
          .where(
            and(
              eq(tickets.organizationId, organizationId),
              gte(tickets.createdAt, currentDate),
              lte(tickets.createdAt, nextDate)
            )
          );

        const [resolvedResult] = await db
          .select({ count: count() })
          .from(tickets)
          .where(
            and(
              eq(tickets.organizationId, organizationId),
              eq(tickets.status, 'resolved'),
              gte(tickets.resolvedAt, currentDate),
              lte(tickets.resolvedAt, nextDate)
            )
          );

        trends.push({
          date: currentDate.toISOString().split('T')[0],
          created: createdResult?.count || 0,
          resolved: resolvedResult?.count || 0
        });

        currentDate.setDate(currentDate.getDate() + 1);
      }

      return trends;
    } catch (error) {
      console.error('Error getting ticket trends:', error);
      return [];
    }
  }

  /**
   * Trigger ticket metrics calculation
   */
  async triggerTicketMetricsCalculation(ticketId: string): Promise<void> {
    await this.calculateTicketMetrics(ticketId);
  }

  /**
   * Trigger agent performance calculation
   */
  async triggerAgentPerformanceCalculation(
    agentId: string,
    organizationId: string,
    startDate: Date,
    endDate: Date,
    periodType: 'daily' | 'weekly' | 'monthly'
  ): Promise<void> {
    await this.calculateAgentPerformance(agentId, organizationId, startDate, endDate, periodType);
  }
}

export const metricsService = MetricsService.getInstance();
