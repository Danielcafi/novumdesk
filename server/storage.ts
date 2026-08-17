import {
  users,
  organizations,
  organizationMembers,
  tickets,
  ticketMessages,
  chatSessions,
  chatMessages,
  helpArticles,
  helpCategories,
  contactForms,
  contactFormSubmissions,
  helpCenterViews,
  chatbotQueries,
  emailTemplates,
  emailTriggers,
  apiKeys,
  webhooks,
  notifications,
  type User,
  type UpsertUser,
  type Organization,
  type InsertOrganization,
  type OrganizationMember,
  type InsertOrganizationMember,
  type Ticket,
  type InsertTicket,
  type TicketMessage,
  type InsertTicketMessage,
  type ChatSession,
  type InsertChatSession,
  type ChatMessage,
  type InsertChatMessage,
  type HelpArticle,
  type InsertHelpArticle,
  type HelpCategory,
  type InsertHelpCategory,
  type ContactForm,
  type InsertContactForm,
  type ContactFormSubmission,
  type InsertContactFormSubmission,
  type ChatbotQuery,
  type InsertChatbotQuery,
  type EmailTemplate,
  type InsertEmailTemplate,
  type EmailTrigger,
  type InsertEmailTrigger,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, like, count, or, isNull, gte, lte, inArray } from "drizzle-orm";
import crypto from "crypto";

// Global type declarations for development storage
declare global {
  var devUsers: Map<string, any> | undefined;
  var devOrganizations: Map<string, any> | undefined;
  var devUserOrgs: Map<string, any> | undefined;
  var devInvitations: Map<string, any> | undefined;
  var devMemberships: Map<string, any> | undefined;
}

export interface IStorage {
  // User operations (Required for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createTeamInvitation(data: {
    organizationId: string;
    email: string;
    role: string;
    invitedBy: string;
    message?: string;
  }): Promise<any>;
  getTeamInvitations(organizationId: string): Promise<any[]>;
  deleteTeamInvitation(invitationId: string): Promise<void>;
  getTeamInvitationById(invitationId: string): Promise<any | undefined>;
  validateInvitationToken(token: string): Promise<any>;
  acceptInvitation(token: string, userId: string): Promise<any>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Organization operations
  createOrganization(org: InsertOrganization): Promise<Organization>;
  getOrganizationBySubdomain(subdomain: string): Promise<Organization | undefined>;
  getOrganizationByKey(key: string): Promise<Organization | undefined>;
  getOrganizationByCustomDomain(customDomain: string): Promise<Organization | undefined>;
  getUserOrganizations(userId: string): Promise<(OrganizationMember & { organization: Organization })[]>;
  addUserToOrganization(data: InsertOrganizationMember): Promise<OrganizationMember>;
  getUserRole(userId: string, organizationId: string): Promise<string | undefined>;
  getOrganizationMembers(organizationId: string): Promise<(OrganizationMember & { user: User })[]>;
  updateOrganizationMemberRole(memberId: string, role: string): Promise<OrganizationMember>;
  removeUserFromOrganization(memberId: string): Promise<void>;
  updateOrganizationCustomDomain(organizationId: string, customDomain: string, verificationToken: string): Promise<Organization>;
  verifyCustomDomain(organizationId: string): Promise<Organization>;
  getAllOrganizations(limit?: number, offset?: number): Promise<Organization[]>;
  getOrganizationById(id: string): Promise<Organization | undefined>;
  updateOrganization(id: string, updates: Partial<InsertOrganization>): Promise<Organization>;
  deleteOrganization(id: string): Promise<void>;
  getAllUsers(limit?: number, offset?: number): Promise<User[]>;
  getSystemStats(): Promise<{
    totalOrganizations: number;
    totalUsers: number;
    totalTickets: number;
    totalChatSessions: number;
    activeOrganizations: number;
  }>;

  // Ticket operations
  createTicket(ticket: InsertTicket): Promise<Ticket>;
  getTickets(organizationId: string, limit?: number): Promise<(Ticket & { assignedAgent?: User; customer?: User })[]>;
  getTicketById(id: string): Promise<(Ticket & { messages: (TicketMessage & { user?: User })[]; assignedAgent?: User }) | undefined>;
  updateTicket(id: string, updates: Partial<InsertTicket>): Promise<Ticket>;
  addTicketMessage(message: InsertTicketMessage): Promise<TicketMessage>;
  getTicketStats(organizationId: string): Promise<{
    open: number;
    inProgress: number;
    resolved: number;
    closed: number;
  }>;

  // Chat operations
  createChatSession(session: InsertChatSession): Promise<ChatSession>;
  getChatSessions(organizationId: string, status?: string): Promise<(ChatSession & { customer?: User; agent?: User })[]>;
  getChatSessionById(id: string): Promise<(ChatSession & { messages: (ChatMessage & { user?: User })[] }) | undefined>;
  updateChatSession(id: string, updates: Partial<InsertChatSession>): Promise<ChatSession>;
  addChatMessage(message: InsertChatMessage): Promise<ChatMessage>;

  // Help Center operations
  createHelpCategory(category: InsertHelpCategory): Promise<HelpCategory>;
  getHelpCategories(organizationId: string): Promise<HelpCategory[]>;
  deleteHelpCategory(id: string): Promise<void>;
  createHelpArticle(article: InsertHelpArticle): Promise<HelpArticle>;
  getHelpArticles(organizationId: string, limit?: number): Promise<(HelpArticle & { author: User; category?: HelpCategory })[]>;
  getHelpArticleById(id: string): Promise<(HelpArticle & { author: User; category?: HelpCategory }) | undefined>;
  updateHelpArticle(id: string, updates: Partial<InsertHelpArticle>): Promise<HelpArticle>;
  incrementArticleViews(id: string): Promise<void>;
  deleteHelpArticle(id: string): Promise<void>;

  // Contact Form operations
  createContactForm(form: InsertContactForm): Promise<ContactForm>;
  getContactForms(organizationId: string): Promise<ContactForm[]>;
  getContactFormById(id: string): Promise<ContactForm | undefined>;
  updateContactForm(id: string, updates: Partial<InsertContactForm>): Promise<ContactForm>;
  submitContactForm(submission: InsertContactFormSubmission): Promise<ContactFormSubmission>;
  getFormSubmissions(formId: string, limit?: number): Promise<ContactFormSubmission[]>;

  // Chatbot operations
  createChatbotQuery(query: InsertChatbotQuery): Promise<ChatbotQuery>;
  getChatbotQueries(organizationId: string): Promise<ChatbotQuery[]>;
  findChatbotResponse(organizationId: string, query: string): Promise<ChatbotQuery | undefined>;
  updateChatbotQuery(id: string, updates: Partial<InsertChatbotQuery>): Promise<ChatbotQuery>;
  deleteChatbotQuery(id: string): Promise<void>;

  // Help center view tracking
  trackHelpCenterView(organizationId: string, pageType: string, pageId?: string, ipAddress?: string, userAgent?: string, referrer?: string): Promise<void>;
  getHelpCenterViewCount(organizationId: string, pageType?: string): Promise<number>;

  // Customer ticket portal
  getTicketByNumberAndEmail(ticketNumber: string, email: string, organizationId: string): Promise<Ticket | undefined>;
  addTicketMessage(message: InsertTicketMessage): Promise<TicketMessage>;
  incrementQueryUse(id: string): Promise<void>;

  // Email template operations
  createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate>;
  getEmailTemplates(organizationId: string): Promise<EmailTemplate[]>;
  getEmailTemplateById(id: string): Promise<EmailTemplate | undefined>;
  updateEmailTemplate(id: string, updates: Partial<InsertEmailTemplate>): Promise<EmailTemplate>;
  deleteEmailTemplate(id: string): Promise<void>;
  getEmailTemplateByTrigger(organizationId: string, triggerType: string): Promise<EmailTemplate | undefined>;

  // Email trigger operations
  createEmailTrigger(trigger: InsertEmailTrigger): Promise<EmailTrigger>;
  getEmailTriggers(organizationId: string): Promise<EmailTrigger[]>;
  getEmailTriggerById(id: string): Promise<EmailTrigger | undefined>;
  updateEmailTrigger(id: string, updates: Partial<InsertEmailTrigger>): Promise<EmailTrigger>;
  deleteEmailTrigger(id: string): Promise<void>;

  // API Key operations
  createApiKey(apiKey: any): Promise<any>;
  getApiKey(key: string): Promise<any>;
  getApiKeys(organizationId: string): Promise<any[]>;
  updateApiKey(key: string, updates: any): Promise<any>;
  updateApiKeyUsage(key: string): Promise<void>;
  deleteApiKey(id: string): Promise<void>;

  // Webhook operations
  createWebhook(webhook: any): Promise<any>;
  getWebhooks(organizationId: string): Promise<any[]>;
  getWebhookById(id: string): Promise<any>;
  updateWebhook(id: string, updates: any): Promise<any>;
  deleteWebhook(id: string): Promise<void>;

  // Organization operations (missing)
  getOrganizationById(id: string): Promise<Organization | undefined>;
  updateOrganization(id: string, updates: Partial<InsertOrganization>): Promise<Organization>;

  // Analytics operations (missing)
  getOrganizationMetrics(organizationId: string, startDate: Date, endDate: Date): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // Check if database is available
  private isDbAvailable(): boolean {
    return db !== null;
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    if (!this.isDbAvailable()) {
      // Return mock user for development
      if (id === 'dev-user-1') {
        return {
          id: 'dev-user-1',
          email: 'dev@example.com',
          firstName: 'Dev',
          lastName: 'User',
          profileImageUrl: null,
          createdAt: new Date(),
          updatedAt: new Date()
        };
      }
      return undefined;
    }
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    if (!this.isDbAvailable()) {
      // Check in-memory storage for development
      if (global.devUsers) {
        for (const user of Array.from(global.devUsers.values())) {
          if (user.email === email) {
            return user;
          }
        }
      }
      return undefined;
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email));

    return user;
  }

  async createTeamInvitation(data: {
    organizationId: string;
    email: string;
    role: string;
    invitedBy: string;
    message?: string;
  }): Promise<any> {
    // Generate a secure invitation token
    const token = crypto.randomBytes(32).toString('hex');

    // Create invitation object
    const invitation = {
      id: `invite-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      ...data,
      status: 'pending',
      token: token,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    };

    // Store invitation in global dev storage (works for both dev and production until DB table is created)
    if (!global.devInvitations) global.devInvitations = new Map();
    global.devInvitations.set(token, invitation);

    return invitation;
  }

  async getTeamInvitations(organizationId: string): Promise<any[]> {
    // Use global dev storage for now (works for both dev and production until DB table is created)
    if (!global.devInvitations) {
      return [];
    }

    const invitations: any[] = [];
    for (const [token, invitation] of Array.from(global.devInvitations.entries())) {
      if (invitation.organizationId === organizationId && invitation.status === 'pending') {
        invitations.push({
          ...invitation,
          token // Include token for resending
        });
      }
    }

    return invitations;
  }

  async getTeamInvitationById(invitationId: string): Promise<any | undefined> {
    // Use global dev storage for now (works for both dev and production until DB table is created)
    if (!global.devInvitations) {
      return undefined;
    }

    // Search by invitation ID
    for (const [token, invitation] of Array.from(global.devInvitations.entries())) {
      if (invitation.id === invitationId) {
        return {
          ...invitation,
          token // Include token for resending
        };
      }
    }

    return undefined;
  }

  async deleteTeamInvitation(invitationId: string): Promise<void> {
    // Use global dev storage for now (works for both dev and production until DB table is created)
    if (!global.devInvitations) {
      throw new Error('Invitation not found');
    }

    // Find and delete invitation by ID
    for (const [token, invitation] of Array.from(global.devInvitations.entries())) {
      if (invitation.id === invitationId) {
        global.devInvitations.delete(token);
        return;
      }
    }

    throw new Error('Invitation not found');
  }

  async validateInvitationToken(token: string): Promise<any> {
    // Invitations are currently stored in memory (global.devInvitations)
    // Check in-memory storage regardless of database availability
    if (!global.devInvitations) {
      throw new Error('Invitation not found');
    }

    const invitation = global.devInvitations.get(token);
    if (!invitation) {
      throw new Error('Invitation not found');
    }

    // Check if invitation is expired
    if (new Date() > invitation.expiresAt) {
      throw new Error('Invitation has expired');
    }

    // Check if invitation is already accepted
    if (invitation.status !== 'pending') {
      throw new Error('Invitation has already been used');
    }

    // Get organization details
    const organization = await this.getOrganizationById(invitation.organizationId);
    if (!organization) {
      throw new Error('Organization not found');
    }

    return {
      ...invitation,
      organization: {
        id: organization.id,
        name: organization.name,
        subdomain: organization.subdomain
      }
    };
  }

  async acceptInvitation(token: string, userId: string): Promise<any> {
    // Validate invitation (will throw if invalid)
    const invitation = await this.validateInvitationToken(token);

    // Mark invitation as accepted in memory storage
    if (global.devInvitations) {
      const storedInvitation = global.devInvitations.get(token);
      if (storedInvitation) {
        storedInvitation.status = 'accepted';
        storedInvitation.acceptedBy = userId;
        storedInvitation.acceptedAt = new Date();
      }
    }

    // Create organization membership (in database if available, otherwise in memory)
    if (this.isDbAvailable()) {
      // Use database for membership
      const member = await this.addUserToOrganization({
        userId,
        organizationId: invitation.organizationId,
        role: invitation.role as 'admin' | 'agent' | 'customer',
        invitedBy: invitation.invitedBy,
        joinedAt: new Date(),
      });

      return {
        membership: member,
        organization: invitation.organization
      };
    } else {
      // Use memory storage for membership
      const membership = {
        id: `member-${Date.now()}`,
        userId,
        organizationId: invitation.organizationId,
        role: invitation.role,
        invitedBy: invitation.invitedBy,
        joinedAt: new Date()
      };

      if (!global.devMemberships) global.devMemberships = new Map();
      global.devMemberships.set(membership.id, membership);

      return {
        membership,
        organization: invitation.organization
      };
    }
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!this.isDbAvailable()) {
      // Return mock user for development
      return {
        id: userData.id || 'dev-user-1',
        email: userData.email || 'dev@example.com',
        firstName: userData.firstName || 'Dev',
        lastName: userData.lastName || 'User',
        profileImageUrl: userData.profileImageUrl || null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    }
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Organization operations
  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [organization] = await db.insert(organizations).values(org).returning();
    return organization;
  }

  async getOrganizationBySubdomain(subdomain: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.subdomain, subdomain));
    return org;
  }

  async getOrganizationByKey(key: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.organizationKey, key));
    return org;
  }

  async getUserOrganizations(userId: string): Promise<(OrganizationMember & { organization: Organization })[]> {
    if (!this.isDbAvailable()) {
      if (!global.devOrganizations) global.devOrganizations = new Map();
      if (!global.devUserOrgs) global.devUserOrgs = new Map();

      const hasMembership = Array.from(global.devUserOrgs.values()).some((m: any) => m.userId === userId);
      if (!hasMembership) {
        const orgId = `org-${Date.now().toString(36)}`;
        const organization: Organization = {
          id: orgId as any,
          name: "Dev User's Helpdesk" as any,
          subdomain: `dev-${Math.random().toString(36).slice(2, 6)}` as any,
          organizationKey: 'DEV001' as any,
          logoUrl: null as any,
          primaryColor: '#3B82F6' as any,
          emailFrom: 'dev@example.com' as any,
          smtpSettings: null as any,
          customDomain: null as any,
          customDomainVerified: false as any,
          customDomainVerificationToken: null as any,
          customDomainSettings: null as any,
          createdAt: new Date() as any,
          updatedAt: new Date() as any,
        };
        global.devOrganizations.set(orgId, organization);

        const userOrg: OrganizationMember = {
          id: `m-${Date.now().toString(36)}` as any,
          userId: userId,
          organizationId: orgId,
          role: 'admin' as any,
          invitedBy: null as any,
          joinedAt: new Date() as any,
        };
        global.devUserOrgs.set(`${userId}-${orgId}`, userOrg);
      }

      const memberships: (OrganizationMember & { organization: Organization })[] = [];
      for (const [, m] of Array.from(global.devUserOrgs.entries())) {
        if (m.userId === userId) {
          const org = global.devOrganizations.get(m.organizationId);
          if (org) {
            memberships.push({ ...(m as any), organization: org });
          }
        }
      }
      return memberships;
    }

    const results = await db
      .select()
      .from(organizationMembers)
      .leftJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
      .where(eq(organizationMembers.userId, userId));

    return results.map((result: any) => ({
      ...result.organization_members,
      organization: result.organizations!,
    }));
  }

  async addUserToOrganization(data: InsertOrganizationMember): Promise<OrganizationMember> {
    console.log(`addUserToOrganization: Adding user to organization:`, data);

    if (!this.isDbAvailable()) {
      console.log('Database not available, cannot add user to organization');
      throw new Error('Database not available');
    }

    const [member] = await db.insert(organizationMembers).values(data).returning();
    console.log(`addUserToOrganization: Created member:`, member);
    return member;
  }

  async getUserRole(userId: string, organizationId: string): Promise<string | undefined> {
    console.log(`getUserRole: Looking for userId=${userId}, organizationId=${organizationId}`);

    if (!this.isDbAvailable()) {
      console.log('Database not available, returning undefined');
      return undefined;
    }

    // First, let's see all members for this organization
    const allMembers = await db
      .select()
      .from(organizationMembers)
      .where(eq(organizationMembers.organizationId, organizationId));
    console.log(`getUserRole: All members for organization:`, allMembers);

    // Now get the specific member
    const [member] = await db
      .select({ role: organizationMembers.role })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.userId, userId),
          eq(organizationMembers.organizationId, organizationId)
        )
      );

    console.log(`getUserRole: Found member:`, member);
    return member?.role;
  }

  async getOrganizationMembers(organizationId: string): Promise<(OrganizationMember & { user: User })[]> {

    const results = await db
      .select()
      .from(organizationMembers)
      .leftJoin(users, eq(organizationMembers.userId, users.id))
      .where(eq(organizationMembers.organizationId, organizationId))
      .orderBy(desc(organizationMembers.joinedAt));

    return results.map((result: any) => ({
      ...result.organization_members,
      user: result.users!,
    }));
  }

  async updateOrganizationMemberRole(memberId: string, role: string): Promise<OrganizationMember> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }

    const [member] = await db
      .update(organizationMembers)
      .set({ role: role as any })
      .where(eq(organizationMembers.id, memberId))
      .returning();
    return member;
  }

  async removeUserFromOrganization(memberId: string): Promise<void> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }

    await db.delete(organizationMembers).where(eq(organizationMembers.id, memberId));
  }

  async getOrganizationByCustomDomain(customDomain: string): Promise<Organization | undefined> {
    if (!customDomain) return undefined;

    // Normalize domain for lookup (lowercase, trim)
    const normalizedDomain = customDomain.toLowerCase().trim();

    try {
      // Try exact match first
      let [org] = await db.select().from(organizations)
        .where(eq(organizations.customDomain, normalizedDomain));

      // If not found, try case-insensitive search (in case domain was stored with different casing)
      if (!org && this.isDbAvailable()) {
        const allOrgs = await db.select().from(organizations)
          .where(sql`${organizations.customDomain} IS NOT NULL`);

        // Find case-insensitive match
        org = allOrgs.find(o =>
          o.customDomain &&
          o.customDomain.toLowerCase().trim() === normalizedDomain
        );
      }

      return org;
    } catch (error) {
      console.error(`Error looking up custom domain "${normalizedDomain}":`, error);
      return undefined;
    }
  }

  async updateOrganizationCustomDomain(organizationId: string, customDomain: string, verificationToken: string): Promise<Organization> {
    const [org] = await db
      .update(organizations)
      .set({
        customDomain,
        customDomainVerified: false,
        customDomainVerificationToken: verificationToken,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, organizationId))
      .returning();
    return org;
  }

  async verifyCustomDomain(organizationId: string): Promise<Organization> {
    const [org] = await db
      .update(organizations)
      .set({
        customDomainVerified: true,
        customDomainVerificationToken: null,
        updatedAt: new Date()
      })
      .where(eq(organizations.id, organizationId))
      .returning();
    return org;
  }

  // Ticket operations
  async createTicket(ticket: InsertTicket): Promise<Ticket> {
    const [newTicket] = await db.insert(tickets).values(ticket).returning();
    return newTicket;
  }

  async getTickets(organizationId: string, limit = 50): Promise<(Ticket & { assignedAgent?: User; customer?: User })[]> {
    const results = await db
      .select()
      .from(tickets)
      .where(eq(tickets.organizationId, organizationId))
      .orderBy(desc(tickets.updatedAt))
      .limit(limit);

    // Get assigned agent and customer information for each ticket
    const ticketsWithDetails = await Promise.all(
      results.map(async (ticket: any) => {
        let assignedAgent: User | undefined;
        let customer: User | undefined;

        // Get assigned agent if ticket is assigned
        if (ticket.assignedAgentId) {
          const [agent] = await db.select().from(users).where(eq(users.id, ticket.assignedAgentId));
          assignedAgent = agent;
        }

        // Get customer information if available
        if (ticket.customerId) {
          const [customerUser] = await db.select().from(users).where(eq(users.id, ticket.customerId));
          customer = customerUser;
        }

        return {
          ...ticket,
          assignedAgent,
          customer,
        };
      })
    );

    return ticketsWithDetails;
  }

  async getTicketById(id: string): Promise<(Ticket & { messages: (TicketMessage & { user?: User })[]; assignedAgent?: User }) | undefined> {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id));
    if (!ticket) return undefined;

    // Get assigned agent information if ticket is assigned
    let assignedAgent: User | undefined;
    if (ticket.assignedAgentId) {
      const [agent] = await db.select().from(users).where(eq(users.id, ticket.assignedAgentId));
      assignedAgent = agent;
    }

    const messages = await db
      .select()
      .from(ticketMessages)
      .leftJoin(users, eq(ticketMessages.userId, users.id))
      .where(eq(ticketMessages.ticketId, id))
      .orderBy(ticketMessages.createdAt);

    return {
      ...ticket,
      assignedAgent,
      messages: messages.map((msg: any) => ({
        ...msg.ticket_messages,
        user: msg.users || undefined,
      })),
    };
  }

  async updateTicket(id: string, updates: Partial<InsertTicket>): Promise<Ticket> {
    const [ticket] = await db
      .update(tickets)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(tickets.id, id))
      .returning();
    return ticket;
  }



  async getTicketStats(organizationId: string) {
    const results = await db
      .select({
        status: tickets.status,
        count: count(),
      })
      .from(tickets)
      .where(eq(tickets.organizationId, organizationId))
      .groupBy(tickets.status);

    const stats = { open: 0, inProgress: 0, resolved: 0, closed: 0 };
    for (const result of results) {
      if (result.status === 'open') stats.open = result.count;
      else if (result.status === 'in_progress') stats.inProgress = result.count;
      else if (result.status === 'resolved') stats.resolved = result.count;
      else if (result.status === 'closed') stats.closed = result.count;
    }
    return stats;
  }

  // Chat operations
  async createChatSession(session: InsertChatSession): Promise<ChatSession> {
    const [newSession] = await db.insert(chatSessions).values(session).returning();
    return newSession;
  }

  async getChatSessions(organizationId: string, status?: string): Promise<(ChatSession & { customer?: User; agent?: User })[]> {
    const whereConditions = status
      ? and(eq(chatSessions.organizationId, organizationId), eq(chatSessions.status, status))
      : eq(chatSessions.organizationId, organizationId);

    const results = await db
      .select()
      .from(chatSessions)
      .where(whereConditions)
      .orderBy(desc(chatSessions.startedAt));

    // Get customer and agent information for each session
    const sessionsWithDetails = await Promise.all(
      results.map(async (session: any) => {
        let customer: User | undefined;
        let agent: User | undefined;

        // Get customer information if available
        if (session.customerId) {
          const [customerUser] = await db.select().from(users).where(eq(users.id, session.customerId));
          customer = customerUser;
        }

        // Get agent information if available
        if (session.agentId) {
          const [agentUser] = await db.select().from(users).where(eq(users.id, session.agentId));
          agent = agentUser;
        }

        // If customerName/Email are missing in session but we have a customer user, use their details
        if (customer) {
          if (!session.customerName) session.customerName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
          if (!session.customerEmail) session.customerEmail = customer.email;
        }

        return {
          ...session,
          customer,
          agent,
        };
      })
    );

    return sessionsWithDetails;
  }

  async getChatSessionById(id: string): Promise<(ChatSession & { messages: (ChatMessage & { user?: User })[] }) | undefined> {
    const [session] = await db.select().from(chatSessions).where(eq(chatSessions.id, id));
    if (!session) return undefined;

    const messages = await db
      .select()
      .from(chatMessages)
      .leftJoin(users, eq(chatMessages.userId, users.id))
      .where(eq(chatMessages.sessionId, id))
      .orderBy(chatMessages.createdAt);

    return {
      ...session,
      messages: messages.map((msg: any) => ({
        ...msg.chat_messages,
        user: msg.users || undefined,
      })),
    };
  }

  async updateChatSession(id: string, updates: Partial<InsertChatSession>): Promise<ChatSession> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }

    const [session] = await db
      .update(chatSessions)
      .set(updates)
      .where(eq(chatSessions.id, id))
      .returning();

    if (!session) {
      throw new Error("Chat session not found");
    }

    return session;
  }

  async addChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [newMessage] = await db.insert(chatMessages).values(message).returning();
    return newMessage;
  }

  // Help Center operations
  async createHelpCategory(category: InsertHelpCategory): Promise<HelpCategory> {
    const [newCategory] = await db.insert(helpCategories).values(category).returning();
    return newCategory;
  }

  async getHelpCategories(organizationId: string): Promise<HelpCategory[]> {
    return await db
      .select()
      .from(helpCategories)
      .where(eq(helpCategories.organizationId, organizationId))
      .orderBy(helpCategories.sortOrder);
  }

  async deleteHelpCategory(id: string): Promise<void> {
    await db
      .delete(helpCategories)
      .where(eq(helpCategories.id, id));
  }

  async createHelpArticle(article: InsertHelpArticle): Promise<HelpArticle> {
    const [newArticle] = await db.insert(helpArticles).values(article).returning();
    return newArticle;
  }

  async getHelpArticles(organizationId: string, limit = 50): Promise<(HelpArticle & { author: User; category?: HelpCategory })[]> {
    const results = await db
      .select()
      .from(helpArticles)
      .leftJoin(users, eq(helpArticles.authorId, users.id))
      .leftJoin(helpCategories, eq(helpArticles.categoryId, helpCategories.id))
      .where(eq(helpArticles.organizationId, organizationId))
      .orderBy(desc(helpArticles.viewCount))
      .limit(limit);

    return results.map((result: any) => ({
      ...result.help_articles,
      author: result.users!,
      category: result.help_categories || undefined,
    }));
  }

  async getHelpArticleById(id: string): Promise<(HelpArticle & { author: User; category?: HelpCategory }) | undefined> {
    const [result] = await db
      .select()
      .from(helpArticles)
      .leftJoin(users, eq(helpArticles.authorId, users.id))
      .leftJoin(helpCategories, eq(helpArticles.categoryId, helpCategories.id))
      .where(eq(helpArticles.id, id));

    if (!result) return undefined;

    return {
      ...result.help_articles,
      author: result.users!,
      category: result.help_categories || undefined,
    };
  }

  async updateHelpArticle(id: string, updates: Partial<InsertHelpArticle>): Promise<HelpArticle> {
    const [article] = await db
      .update(helpArticles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(helpArticles.id, id))
      .returning();
    return article;
  }

  async incrementArticleViews(id: string): Promise<void> {
    await db
      .update(helpArticles)
      .set({ viewCount: sql`${helpArticles.viewCount} + 1` })
      .where(eq(helpArticles.id, id));
  }

  async deleteHelpArticle(id: string): Promise<void> {
    await db
      .delete(helpArticles)
      .where(eq(helpArticles.id, id));
  }

  // Contact Form operations
  async createContactForm(form: InsertContactForm): Promise<ContactForm> {
    const [newForm] = await db.insert(contactForms).values(form).returning();
    return newForm;
  }

  async getContactForms(organizationId: string): Promise<ContactForm[]> {
    return await db
      .select()
      .from(contactForms)
      .where(eq(contactForms.organizationId, organizationId))
      .orderBy(desc(contactForms.createdAt));
  }

  async getContactFormById(id: string): Promise<ContactForm | undefined> {
    const [form] = await db.select().from(contactForms).where(eq(contactForms.id, id));
    return form;
  }

  async updateContactForm(id: string, updates: Partial<InsertContactForm>): Promise<ContactForm> {
    const [form] = await db
      .update(contactForms)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(contactForms.id, id))
      .returning();
    return form;
  }

  async submitContactForm(submission: InsertContactFormSubmission): Promise<ContactFormSubmission> {
    const [newSubmission] = await db.insert(contactFormSubmissions).values(submission).returning();

    // Increment form submission count
    await db
      .update(contactForms)
      .set({ submissionCount: sql`${contactForms.submissionCount} + 1` })
      .where(eq(contactForms.id, submission.formId));

    return newSubmission;
  }

  async getFormSubmissions(formId: string, limit = 50): Promise<ContactFormSubmission[]> {
    return await db
      .select()
      .from(contactFormSubmissions)
      .where(eq(contactFormSubmissions.formId, formId))
      .orderBy(desc(contactFormSubmissions.createdAt))
      .limit(limit);
  }

  // Chatbot operations
  async createChatbotQuery(query: InsertChatbotQuery): Promise<ChatbotQuery> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }
    const [newQuery] = await db.insert(chatbotQueries).values(query).returning();
    return newQuery;
  }

  async getChatbotQueries(organizationId: string, includeInactive: boolean = false): Promise<ChatbotQuery[]> {
    if (!this.isDbAvailable()) {
      return []; // Return empty array for development
    }

    const whereConditions = includeInactive
      ? [eq(chatbotQueries.organizationId, organizationId)]
      : [eq(chatbotQueries.organizationId, organizationId), eq(chatbotQueries.isActive, true)];

    return await db
      .select()
      .from(chatbotQueries)
      .where(and(...whereConditions))
      .orderBy(desc(chatbotQueries.useCount));
  }

  async findChatbotResponse(organizationId: string, query: string): Promise<ChatbotQuery | undefined> {
    if (!this.isDbAvailable()) {
      return undefined; // Return undefined for development
    }
    const searchQuery = query.toLowerCase().trim();
    const allSearchWords = searchQuery.split(/\s+/).filter(w => w.length > 0);

    // Common stop words to ignore for matching (remove common English words)
    const stopWords = new Set(['how', 'do', 'can', 'i', 'my', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having', 'to', 'for', 'of', 'in', 'on', 'at', 'by', 'with', 'from', 'as', 'this', 'that', 'these', 'those', 'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'will', 'would', 'should', 'could', 'may', 'might', 'must', 'shall']);

    // Extract meaningful words (remove stop words, keep words 2+ chars)
    const meaningfulWords = allSearchWords.filter(w => !stopWords.has(w) && w.length >= 2);

    console.log('Searching for chatbot response:', { organizationId, query, searchQuery, meaningfulWords });

    // Fetch all active queries for this organization
    const allQueries = await db
      .select()
      .from(chatbotQueries)
      .where(
        and(
          eq(chatbotQueries.organizationId, organizationId),
          eq(chatbotQueries.isActive, true)
        )
      );

    console.log('All active queries for organization:', allQueries.map(q => ({ query: q.query, keywords: q.keywords })));

    if (allQueries.length === 0) {
      return undefined;
    }

    // Step 1: Try case-insensitive exact match first
    let result = allQueries.find(q =>
      q.query.toLowerCase().trim() === searchQuery
    );

    if (result) {
      console.log('Found exact match:', result.query);
      return result;
    }

    // Step 2: Try partial text match (stored query contains search or vice versa)
    result = allQueries.find(q => {
      const qText = q.query.toLowerCase();
      return qText.includes(searchQuery) || searchQuery.includes(qText);
    });

    if (result) {
      console.log('Found partial match:', result.query);
      return result;
    }

    // Step 3: Score-based matching using keywords and meaningful words
    let bestMatch: any = null;
    let bestScore = 0;

    for (const dbQuery of allQueries) {
      let score = 0;
      const queryText = (dbQuery.query || '').toLowerCase();
      const queryKeywords = (dbQuery.keywords || []).map((k: string) => k.toLowerCase().trim());
      const queryWords = queryText.split(/\s+/).filter((w: string) => !stopWords.has(w) && w.length > 2);

      // Score based on keyword matches (highest priority)
      for (const keyword of queryKeywords) {
        const keywordLower = keyword.toLowerCase().trim();
        // Check if keyword is in search query
        if (searchQuery.includes(keywordLower) || meaningfulWords.includes(keywordLower)) {
          score += 10; // Keywords are very important
        }
        // Check if keyword appears as a word in search
        if (allSearchWords.includes(keywordLower)) {
          score += 15; // Exact word match is even better
        }
        // Check if keyword is a substring of any search word or vice versa
        if (allSearchWords.some(w => w.includes(keywordLower) || keywordLower.includes(w))) {
          score += 8; // Partial match
        }
      }

      // Score based on meaningful word matches in query text
      for (const word of meaningfulWords) {
        if (queryText.includes(word)) {
          score += 5; // Word appears in query text
        }
        if (queryWords.includes(word)) {
          score += 8; // Word is a meaningful word in query
        }
        if (queryKeywords.includes(word)) {
          score += 12; // Word is also a keyword
        }
      }

      // Score based on query words appearing in search
      for (const word of queryWords) {
        if (meaningfulWords.includes(word)) {
          score += 6; // Query's meaningful word appears in search
        }
        if (searchQuery.includes(word)) {
          score += 4; // Query word appears in search
        }
      }

      // Bonus: multiple keyword matches
      const matchedKeywords = queryKeywords.filter(k =>
        searchQuery.includes(k.toLowerCase()) || meaningfulWords.includes(k.toLowerCase())
      ).length;
      if (matchedKeywords >= 2) {
        score += 10; // Multiple keyword matches is very strong
      }

      // Bonus: multiple meaningful word matches
      const matchedWords = meaningfulWords.filter(w =>
        queryText.includes(w) || queryKeywords.includes(w)
      ).length;
      if (matchedWords >= 2) {
        score += 8; // Multiple word matches is strong
      }

      // Priority bonus (higher priority queries get slight boost)
      if (dbQuery.priority === 'high') {
        score += 2;
      } else if (dbQuery.priority === 'medium') {
        score += 1;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = dbQuery;
      }
    }

    // Sort matches by score and use count, return the best one
    // Lower threshold (3 points) to catch more natural language variations
    if (bestScore >= 3) {
      console.log('Found keyword/word match:', bestMatch.query, 'Score:', bestScore);
      return bestMatch;
    }

    console.log('No match found. Best score was:', bestScore, 'All queries:', allQueries.map(q => ({ query: q.query, keywords: q.keywords })));
    return undefined;
  }

  async updateChatbotQuery(id: string, updates: Partial<InsertChatbotQuery>): Promise<ChatbotQuery> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }
    const [query] = await db
      .update(chatbotQueries)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(chatbotQueries.id, id))
      .returning();
    return query;
  }

  async deleteChatbotQuery(id: string): Promise<void> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }
    await db
      .delete(chatbotQueries)
      .where(eq(chatbotQueries.id, id));
  }

  async incrementQueryUse(id: string): Promise<void> {
    if (!this.isDbAvailable()) {
      return; // Skip for development
    }
    await db
      .update(chatbotQueries)
      .set({ useCount: sql`${chatbotQueries.useCount} + 1` })
      .where(eq(chatbotQueries.id, id));
  }

  // Email template operations
  async createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate> {
    const [newTemplate] = await db.insert(emailTemplates).values(template).returning();
    return newTemplate;
  }

  async getEmailTemplates(organizationId: string): Promise<EmailTemplate[]> {
    return await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.organizationId, organizationId))
      .orderBy(desc(emailTemplates.createdAt));
  }

  async getEmailTemplateById(id: string): Promise<EmailTemplate | undefined> {
    const [template] = await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.id, id));
    return template;
  }

  async updateEmailTemplate(id: string, updates: Partial<InsertEmailTemplate>): Promise<EmailTemplate> {
    const [template] = await db
      .update(emailTemplates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(emailTemplates.id, id))
      .returning();
    return template;
  }

  async deleteEmailTemplate(id: string): Promise<void> {
    await db.delete(emailTemplates).where(eq(emailTemplates.id, id));
  }

  async getEmailTemplateByTrigger(organizationId: string, triggerType: string): Promise<EmailTemplate | undefined> {
    const [template] = await db
      .select()
      .from(emailTemplates)
      .where(
        and(
          eq(emailTemplates.organizationId, organizationId),
          eq(emailTemplates.triggerType, triggerType),
          eq(emailTemplates.isActive, true)
        )
      );
    return template;
  }

  // Email trigger operations
  async createEmailTrigger(trigger: InsertEmailTrigger): Promise<EmailTrigger> {
    const [newTrigger] = await db.insert(emailTriggers).values(trigger).returning();
    return newTrigger;
  }

  async getEmailTriggers(organizationId: string): Promise<EmailTrigger[]> {
    return await db
      .select()
      .from(emailTriggers)
      .where(eq(emailTriggers.organizationId, organizationId))
      .orderBy(desc(emailTriggers.createdAt));
  }

  async getEmailTriggerById(id: string): Promise<EmailTrigger | undefined> {
    const [trigger] = await db
      .select()
      .from(emailTriggers)
      .where(eq(emailTriggers.id, id));
    return trigger;
  }

  async updateEmailTrigger(id: string, updates: Partial<InsertEmailTrigger>): Promise<EmailTrigger> {
    const [trigger] = await db
      .update(emailTriggers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(emailTriggers.id, id))
      .returning();
    return trigger;
  }

  async deleteEmailTrigger(id: string): Promise<void> {
    await db.delete(emailTriggers).where(eq(emailTriggers.id, id));
  }

  // API Key operations
  async createApiKey(apiKey: any): Promise<any> {
    const [newApiKey] = await db.insert(apiKeys).values(apiKey).returning();
    return newApiKey;
  }

  async getApiKey(key: string): Promise<any> {
    const [apiKey] = await db.select().from(apiKeys).where(eq(apiKeys.key, key));
    return apiKey;
  }

  async getApiKeys(organizationId: string): Promise<any[]> {
    return await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.organizationId, organizationId))
      .orderBy(desc(apiKeys.createdAt));
  }

  async updateApiKey(key: string, updates: any): Promise<any> {
    const [apiKey] = await db
      .update(apiKeys)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(apiKeys.key, key))
      .returning();
    return apiKey;
  }

  async updateApiKeyUsage(key: string): Promise<void> {
    await db
      .update(apiKeys)
      .set({
        lastUsedAt: new Date(),
        usageCount: sql`${apiKeys.usageCount} + 1`
      })
      .where(eq(apiKeys.key, key));
  }

  async deleteApiKey(id: string): Promise<void> {
    await db.delete(apiKeys).where(eq(apiKeys.id, id));
  }

  // Webhook operations
  async createWebhook(webhook: any): Promise<any> {
    const [newWebhook] = await db.insert(webhooks).values(webhook).returning();
    return newWebhook;
  }

  async getWebhooks(organizationId: string): Promise<any[]> {
    return await db
      .select()
      .from(webhooks)
      .where(eq(webhooks.organizationId, organizationId))
      .orderBy(desc(webhooks.createdAt));
  }

  async getWebhookById(id: string): Promise<any> {
    const [webhook] = await db.select().from(webhooks).where(eq(webhooks.id, id));
    return webhook;
  }

  async updateWebhook(id: string, updates: any): Promise<any> {
    const [webhook] = await db
      .update(webhooks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(webhooks.id, id))
      .returning();
    return webhook;
  }

  async deleteWebhook(id: string): Promise<void> {
    await db.delete(webhooks).where(eq(webhooks.id, id));
  }

  // Organization operations
  async getOrganizationById(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async updateOrganization(id: string, updates: Partial<InsertOrganization>): Promise<Organization> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }

    const [org] = await db
      .update(organizations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();
    return org;
  }

  async getAllOrganizations(limit = 100, offset = 0): Promise<Organization[]> {
    if (!this.isDbAvailable()) {
      if (!global.devOrganizations) return [];
      return Array.from(global.devOrganizations.values()).slice(offset, offset + limit);
    }
    return await db
      .select()
      .from(organizations)
      .orderBy(desc(organizations.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async deleteOrganization(id: string): Promise<void> {
    if (!this.isDbAvailable()) {
      if (!global.devOrganizations) return;
      global.devOrganizations.delete(id);
      return;
    }
    await db.delete(organizations).where(eq(organizations.id, id));
  }

  async getAllUsers(limit = 100, offset = 0): Promise<User[]> {
    if (!this.isDbAvailable()) {
      if (!global.devUsers) return [];
      return Array.from(global.devUsers.values()).slice(offset, offset + limit);
    }
    return await db
      .select()
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);
  }

  async getSystemStats(): Promise<{
    totalOrganizations: number;
    totalUsers: number;
    totalTickets: number;
    totalChatSessions: number;
    activeOrganizations: number;
  }> {
    if (!this.isDbAvailable()) {
      return {
        totalOrganizations: global.devOrganizations?.size || 0,
        totalUsers: global.devUsers?.size || 0,
        totalTickets: 0,
        totalChatSessions: 0,
        activeOrganizations: global.devOrganizations?.size || 0
      };
    }

    try {
      const [orgCount] = await db.select({ count: count() }).from(organizations);
      const [userCount] = await db.select({ count: count() }).from(users);
      const [ticketCount] = await db.select({ count: count() }).from(tickets);
      const [chatCount] = await db.select({ count: count() }).from(chatSessions);

      console.log('System stats query results:', {
        orgCount,
        userCount,
        ticketCount,
        chatCount
      });

      // Active organizations (have tickets or chat sessions in last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      // Get distinct organization IDs from tickets
      let activeTicketOrgs: { organizationId: string }[] = [];
      try {
        activeTicketOrgs = await db
          .select({ organizationId: tickets.organizationId })
          .from(tickets)
          .where(gte(tickets.createdAt, thirtyDaysAgo));
      } catch (error) {
        console.error('Error fetching active ticket orgs:', error);
        // Continue with empty array
      }

      // Get distinct organization IDs from chat sessions
      let activeChatOrgs: { organizationId: string }[] = [];
      try {
        activeChatOrgs = await db
          .select({ organizationId: chatSessions.organizationId })
          .from(chatSessions)
          .where(gte(chatSessions.startedAt, thirtyDaysAgo));
      } catch (error) {
        console.error('Error fetching active chat orgs:', error);
        // Continue with empty array
      }

      // Create a Set to get unique organization IDs
      const activeOrgIds = new Set([
        ...activeTicketOrgs.map(o => o.organizationId),
        ...activeChatOrgs.map(o => o.organizationId)
      ]);

      // Convert count to number (it might be a string or BigInt)
      const toNumber = (value: any): number => {
        if (value === null || value === undefined) return 0;
        if (typeof value === 'number') return value;
        if (typeof value === 'string') return parseInt(value, 10) || 0;
        if (typeof value === 'bigint') return Number(value);
        return 0;
      };

      const stats = {
        totalOrganizations: toNumber(orgCount?.count),
        totalUsers: toNumber(userCount?.count),
        totalTickets: toNumber(ticketCount?.count),
        totalChatSessions: toNumber(chatCount?.count),
        activeOrganizations: activeOrgIds.size
      };

      console.log('System stats final:', stats);
      return stats;
    } catch (error) {
      console.error('Error fetching system stats:', error);
      // Return zeros if query fails
      return {
        totalOrganizations: 0,
        totalUsers: 0,
        totalTickets: 0,
        totalChatSessions: 0,
        activeOrganizations: 0
      };
    }
  }

  // Analytics operations
  async getOrganizationMetrics(organizationId: string, startDate: Date, endDate: Date): Promise<any> {
    // This is a placeholder - the actual implementation would be in metricsService
    // For now, return basic stats
    const [totalTickets] = await db
      .select({ count: count() })
      .from(tickets)
      .where(
        and(
          eq(tickets.organizationId, organizationId),
          gte(tickets.createdAt, startDate),
          lte(tickets.createdAt, endDate)
        )
      );

    return {
      totalTickets: totalTickets?.count || 0,
      startDate,
      endDate
    };
  }

  // ==================== NOTIFICATIONS ====================

  async createNotification(data: {
    userId: string;
    organizationId: string;
    type: 'info' | 'warning' | 'success' | 'error';
    title: string;
    message: string;
    actionUrl?: string;
    actionText?: string;
    metadata?: any;
  }) {
    if (!this.isDbAvailable()) {
      // Skip in development mode if DB not available
      return null;
    }

    const [notification] = await db
      .insert(notifications)
      .values({
        userId: data.userId,
        organizationId: data.organizationId,
        type: data.type,
        title: data.title,
        message: data.message,
        actionUrl: data.actionUrl || null,
        actionText: data.actionText || null,
        metadata: data.metadata || null,
        isRead: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    return notification;
  }

  async getNotifications(userId: string, organizationId: string) {
    if (!this.isDbAvailable()) {
      // Return empty array for development
      return [];
    }

    const result = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.organizationId, organizationId)
        )
      )
      .orderBy(desc(notifications.createdAt));

    return result;
  }

  async markNotificationAsRead(notificationId: string, userId: string) {
    if (!this.isDbAvailable()) {
      return;
    }

    await db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, userId)
        )
      );
  }

  async markAllNotificationsAsRead(userId: string, organizationId: string) {
    if (!this.isDbAvailable()) {
      return;
    }

    await db
      .update(notifications)
      .set({ isRead: true, updatedAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.organizationId, organizationId),
          eq(notifications.isRead, false)
        )
      );
  }

  async deleteNotification(notificationId: string, userId: string) {
    if (!this.isDbAvailable()) {
      return;
    }

    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, userId)
        )
      );
  }

  async getUnreadNotificationsCount(userId: string, organizationId: string) {
    if (!this.isDbAvailable()) {
      return 0;
    }

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.organizationId, organizationId),
          eq(notifications.isRead, false)
        )
      );

    return result[0]?.count || 0;
  }

  async getOpenTicketsCount(organizationId: string) {
    if (!this.isDbAvailable()) {
      return 0;
    }

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(tickets)
      .where(
        and(
          eq(tickets.organizationId, organizationId),
          inArray(tickets.status, ['open', 'in_progress'])
        )
      );

    return result[0]?.count || 0;
  }

  async getActiveChatSessionsCount(organizationId: string) {
    if (!this.isDbAvailable()) {
      return 0;
    }

    const result = await db
      .select({ count: count() })
      .from(chatSessions)
      .where(
        and(
          eq(chatSessions.organizationId, organizationId),
          sql`${chatSessions.status} IN ('active', 'waiting')`
        )
      );

    // Convert to number since PostgreSQL count returns bigint/string
    return Number(result[0]?.count) || 0;
  }

  // Help center view tracking
  async trackHelpCenterView(organizationId: string, pageType: string, pageId?: string, ipAddress?: string, userAgent?: string, referrer?: string): Promise<void> {
    if (!this.isDbAvailable()) {
      return;
    }

    await db.insert(helpCenterViews).values({
      organizationId,
      pageType,
      pageId,
      ipAddress,
      userAgent,
      referrer,
    });
  }

  async getHelpCenterViewCount(organizationId: string, pageType?: string): Promise<number> {
    if (!this.isDbAvailable()) {
      return 0;
    }

    const conditions = [eq(helpCenterViews.organizationId, organizationId)];
    if (pageType) {
      conditions.push(eq(helpCenterViews.pageType, pageType));
    }

    const result = await db
      .select({ count: count() })
      .from(helpCenterViews)
      .where(and(...conditions));

    // Convert to number since PostgreSQL count returns bigint/string
    return Number(result[0]?.count) || 0;
  }

  // Customer ticket portal
  async getTicketByNumberAndEmail(ticketNumber: string, email: string, organizationId: string): Promise<Ticket | undefined> {
    if (!this.isDbAvailable()) {
      return undefined;
    }

    const [ticket] = await db
      .select()
      .from(tickets)
      .where(
        and(
          eq(tickets.ticketNumber, ticketNumber),
          eq(tickets.customerEmail, email),
          eq(tickets.organizationId, organizationId)
        )
      );

    return ticket;
  }

  async addTicketMessage(message: InsertTicketMessage): Promise<TicketMessage> {
    if (!this.isDbAvailable()) {
      throw new Error("Database not available");
    }

    const [newMessage] = await db
      .insert(ticketMessages)
      .values({
        ticketId: message.ticketId,
        userId: message.userId || null,
        senderName: message.customerName || null,
        senderEmail: message.customerEmail || null,
        message: message.message,
        isInternal: message.isInternal || false,
        attachments: message.attachments || null,
        createdAt: new Date(),
      })
      .returning();

    return newMessage;
  }
}

export const storage = new DatabaseStorage();
