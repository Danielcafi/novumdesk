import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
  pgEnum,
  decimal,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table - Required for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table - Required for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  passwordHash: varchar("password_hash"),
  notificationPreferences: jsonb("notification_preferences").default({
    emailNotifications: true,
    ticketCreated: true,
    ticketUpdated: true,
    ticketUpdates: true,
    ticketAssignments: true,
    ticketResolutions: true,
    chatMessages: true,
    systemAnnouncements: true,
    weeklyDigest: false,
    marketingEmails: false
  }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Organizations table
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  subdomain: varchar("subdomain", { length: 50 }).notNull().unique(),
  organizationKey: varchar("organization_key", { length: 6 }).notNull().unique(),
  logoUrl: varchar("logo_url"),
  primaryColor: varchar("primary_color").default("#3B82F6"),
  emailFrom: varchar("email_from"),
  emailProvider: varchar("email_provider", { length: 50 }).default("novumdesk"),
  novumdeskFromName: varchar("novumdesk_from_name", { length: 255 }),
  googleWorkspaceEmail: varchar("google_workspace_email", { length: 255 }),
  gmailAccessToken: varchar("gmail_access_token"),
  gmailRefreshToken: varchar("gmail_refresh_token"),
  gmailTokenExpiry: timestamp("gmail_token_expiry"),
  gmailConnected: boolean("gmail_connected").default(false),
  smtpSettings: jsonb("smtp_settings"),
  ticketPrefix: varchar("ticket_prefix", { length: 10 }).default("TK"),
  timezone: varchar("timezone", { length: 100 }).default("UTC"),
  businessHours: jsonb("business_hours"),
  autoAssignment: boolean("auto_assignment").default(true),
  // Custom domain fields
  customDomain: varchar("custom_domain", { length: 255 }),
  customDomainVerified: boolean("custom_domain_verified").default(false),
  customDomainVerificationToken: varchar("custom_domain_verification_token"),
  customDomainSettings: jsonb("custom_domain_settings"), // Additional settings like SSL, redirects, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User roles enum
export const userRoleEnum = pgEnum('user_role', ['super_admin', 'admin', 'agent', 'customer']);

// Organization members
export const organizationMembers = pgTable("organization_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  role: userRoleEnum("role").notNull().default('customer'),
  invitedBy: varchar("invited_by").references(() => users.id),
  joinedAt: timestamp("joined_at").defaultNow(),
});

// Ticket status enum
export const ticketStatusEnum = pgEnum('ticket_status', ['open', 'in_progress', 'resolved', 'closed']);
export const ticketPriorityEnum = pgEnum('ticket_priority', ['low', 'normal', 'high', 'urgent']);

// Tickets table
export const tickets = pgTable("tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketNumber: varchar("ticket_number").notNull().unique(),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  customerId: varchar("customer_id").references(() => users.id),
  assignedAgentId: varchar("assigned_agent_id").references(() => users.id),
  subject: varchar("subject", { length: 255 }).notNull(),
  description: text("description").notNull(),
  status: ticketStatusEnum("status").notNull().default('open'),
  priority: ticketPriorityEnum("priority").notNull().default('normal'),
  customerEmail: varchar("customer_email"),
  customerName: varchar("customer_name"),
  tags: text("tags").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

// Ticket messages
export const ticketMessages = pgTable("ticket_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id),
  senderName: varchar("sender_name"),
  senderEmail: varchar("sender_email"),
  message: text("message").notNull(),
  isInternal: boolean("is_internal").default(false),
  attachments: jsonb("attachments"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Live chat sessions
export const chatSessions = pgTable("chat_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  customerId: varchar("customer_id").references(() => users.id),
  agentId: varchar("agent_id").references(() => users.id),
  customerName: varchar("customer_name"),
  customerEmail: varchar("customer_email"),
  status: varchar("status").notNull().default('waiting'), // waiting, active, closed
  startedAt: timestamp("started_at").defaultNow(),
  endedAt: timestamp("ended_at"),
  rating: integer("rating"),
  feedback: text("feedback"),
});

// Chat messages
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull().references(() => chatSessions.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").references(() => users.id),
  senderName: varchar("sender_name"),
  senderType: varchar("sender_type").notNull(), // customer, agent, bot
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Help center articles
export const helpArticles = pgTable("help_articles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  slug: varchar("slug").notNull(),
  categoryId: varchar("category_id").references(() => helpCategories.id),
  authorId: varchar("author_id").notNull().references(() => users.id),
  isPublished: boolean("is_published").default(false),
  viewCount: integer("view_count").default(0),
  tags: text("tags").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Help categories
export const helpCategories = pgTable("help_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  slug: varchar("slug").notNull(),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Contact forms
export const contactForms = pgTable("contact_forms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 255 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  fields: jsonb("fields").notNull(),
  settings: jsonb("settings"),
  embedCode: text("embed_code"),
  submissionCount: integer("submission_count").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Contact form submissions
export const contactFormSubmissions = pgTable("contact_form_submissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  formId: varchar("form_id").notNull().references(() => contactForms.id, { onDelete: 'cascade' }),
  data: jsonb("data").notNull(),
  senderEmail: varchar("sender_email"),
  senderName: varchar("sender_name"),
  ticketId: varchar("ticket_id").references(() => tickets.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Help center view tracking
export const helpCenterViews = pgTable("help_center_views", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  pageType: varchar("page_type").notNull(), // 'help_center', 'article', 'contact_form'
  pageId: varchar("page_id"), // article ID or form ID if applicable
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  referrer: text("referrer"),
  viewedAt: timestamp("viewed_at").defaultNow(),
});

// Chatbot queries and responses
export const chatbotQueries = pgTable("chatbot_queries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  query: text("query").notNull(),
  response: text("response").notNull(),
  keywords: text("keywords").array(),
  category: varchar("category", { length: 255 }),
  priority: varchar("priority", { length: 20 }).default('medium'),
  useCount: integer("use_count").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Email templates
export const emailTemplates = pgTable("email_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 500 }).notNull(),
  htmlContent: text("html_content").notNull(),
  textContent: text("text_content"),
  triggerType: varchar("trigger_type", { length: 100 }).notNull(), // ticket_created, ticket_updated, ticket_closed, etc.
  isActive: boolean("is_active").default(true),
  variables: jsonb("variables"), // Available template variables
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Email triggers configuration
export const emailTriggers = pgTable("email_triggers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  triggerType: varchar("trigger_type", { length: 100 }).notNull(),
  isEnabled: boolean("is_enabled").default(true),
  templateId: varchar("template_id").references(() => emailTemplates.id, { onDelete: 'cascade' }),
  conditions: jsonb("conditions"), // Trigger conditions (e.g., ticket priority, category)
  recipients: jsonb("recipients"), // Who receives the email (customer, agent, admin)
  delayMinutes: integer("delay_minutes").default(0), // Delay before sending
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Ticket performance metrics
export const ticketMetrics = pgTable("ticket_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  ticketId: varchar("ticket_id").notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  agentId: varchar("agent_id").references(() => users.id),

  // Time metrics (in minutes)
  firstResponseTime: integer("first_response_time"), // Time to first agent response
  resolutionTime: integer("resolution_time"), // Time to ticket resolution
  totalHandlingTime: integer("total_handling_time"), // Total time ticket was active

  // Interaction metrics
  messageCount: integer("message_count").default(0), // Total messages in ticket
  agentMessageCount: integer("agent_message_count").default(0), // Messages from agents
  customerMessageCount: integer("customer_message_count").default(0), // Messages from customers

  // Status change tracking
  statusChanges: integer("status_changes").default(0), // Number of status changes
  priorityChanges: integer("priority_changes").default(0), // Number of priority changes
  assignmentChanges: integer("assignment_changes").default(0), // Number of reassignments

  // SLA tracking
  slaTarget: integer("sla_target"), // SLA target in minutes
  slaMet: boolean("sla_met"), // Whether SLA was met
  slaBreachTime: timestamp("sla_breach_time"), // When SLA was breached

  // Quality metrics
  customerSatisfaction: integer("customer_satisfaction"), // Rating 1-5
  escalationCount: integer("escalation_count").default(0), // Number of escalations
  reopenCount: integer("reopen_count").default(0), // Number of times reopened

  // Calculated at
  calculatedAt: timestamp("calculated_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Agent performance summary (aggregated metrics)
export const agentPerformance = pgTable("agent_performance", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  agentId: varchar("agent_id").notNull().references(() => users.id, { onDelete: 'cascade' }),

  // Time period
  periodStart: timestamp("period_start").notNull(), // Start of reporting period
  periodEnd: timestamp("period_end").notNull(), // End of reporting period
  periodType: varchar("period_type", { length: 20 }).notNull(), // 'daily', 'weekly', 'monthly'

  // Ticket counts
  ticketsAssigned: integer("tickets_assigned").default(0),
  ticketsResolved: integer("tickets_resolved").default(0),
  ticketsClosed: integer("tickets_closed").default(0),

  // Time metrics (averages in minutes)
  avgFirstResponseTime: integer("avg_first_response_time"),
  avgResolutionTime: integer("avg_resolution_time"),
  avgHandlingTime: integer("avg_handling_time"),

  // SLA performance
  slaTarget: integer("sla_target"), // SLA target in minutes
  slaMetCount: integer("sla_met_count").default(0),
  slaBreachCount: integer("sla_breach_count").default(0),
  slaComplianceRate: decimal("sla_compliance_rate", { precision: 5, scale: 2 }), // Percentage

  // Quality metrics
  avgCustomerSatisfaction: decimal("avg_customer_satisfaction", { precision: 3, scale: 2 }),
  escalationCount: integer("escalation_count").default(0),
  reopenCount: integer("reopen_count").default(0),

  // Activity metrics
  totalMessages: integer("total_messages").default(0),
  avgMessagesPerTicket: decimal("avg_messages_per_ticket", { precision: 5, scale: 2 }),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// API Keys for external integrations
export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 255 }).notNull(),
  key: varchar("key", { length: 255 }).notNull().unique(),
  permissions: jsonb("permissions").array(), // Array of permission strings
  isActive: boolean("is_active").default(true),
  expiresAt: timestamp("expires_at"),
  lastUsedAt: timestamp("last_used_at"),
  usageCount: integer("usage_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Webhooks for external notifications
export const webhooks = pgTable("webhooks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 255 }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  events: jsonb("events").array(), // Array of event types to listen for
  secret: varchar("secret", { length: 255 }), // Webhook secret for verification
  isActive: boolean("is_active").default(true),
  retryCount: integer("retry_count").default(0),
  lastTriggeredAt: timestamp("last_triggered_at"),
  lastSuccessAt: timestamp("last_success_at"),
  lastFailureAt: timestamp("last_failure_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Notifications table
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  organizationId: varchar("organization_id").notNull().references(() => organizations.id, { onDelete: 'cascade' }),
  type: varchar("type", { length: 50 }).notNull(), // 'info', 'warning', 'success', 'error'
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  actionUrl: varchar("action_url", { length: 500 }),
  actionText: varchar("action_text", { length: 100 }),
  metadata: jsonb("metadata"), // Additional data for the notification
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  organizationMembers: many(organizationMembers),
  assignedTickets: many(tickets, { relationName: "assignedAgent" }),
  customerTickets: many(tickets, { relationName: "customer" }),
  chatSessions: many(chatSessions),
  helpArticles: many(helpArticles),
}));

export const organizationsRelations = relations(organizations, ({ many }) => ({
  members: many(organizationMembers),
  tickets: many(tickets),
  chatSessions: many(chatSessions),
  helpArticles: many(helpArticles),
  helpCategories: many(helpCategories),
  contactForms: many(contactForms),
  chatbotQueries: many(chatbotQueries),
  emailTemplates: many(emailTemplates),
  emailTriggers: many(emailTriggers),
  ticketMetrics: many(ticketMetrics),
  agentPerformance: many(agentPerformance),
  apiKeys: many(apiKeys),
  webhooks: many(webhooks),
}));

export const organizationMembersRelations = relations(organizationMembers, ({ one }) => ({
  user: one(users, {
    fields: [organizationMembers.userId],
    references: [users.id],
  }),
  organization: one(organizations, {
    fields: [organizationMembers.organizationId],
    references: [organizations.id],
  }),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [tickets.organizationId],
    references: [organizations.id],
  }),
  customer: one(users, {
    fields: [tickets.customerId],
    references: [users.id],
    relationName: "customer",
  }),
  assignedAgent: one(users, {
    fields: [tickets.assignedAgentId],
    references: [users.id],
    relationName: "assignedAgent",
  }),
  messages: many(ticketMessages),
}));

export const ticketMessagesRelations = relations(ticketMessages, ({ one }) => ({
  ticket: one(tickets, {
    fields: [ticketMessages.ticketId],
    references: [tickets.id],
  }),
  user: one(users, {
    fields: [ticketMessages.userId],
    references: [users.id],
  }),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [chatSessions.organizationId],
    references: [organizations.id],
  }),
  customer: one(users, {
    fields: [chatSessions.customerId],
    references: [users.id],
  }),
  agent: one(users, {
    fields: [chatSessions.agentId],
    references: [users.id],
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  session: one(chatSessions, {
    fields: [chatMessages.sessionId],
    references: [chatSessions.id],
  }),
  user: one(users, {
    fields: [chatMessages.userId],
    references: [users.id],
  }),
}));

export const helpArticlesRelations = relations(helpArticles, ({ one }) => ({
  organization: one(organizations, {
    fields: [helpArticles.organizationId],
    references: [organizations.id],
  }),
  category: one(helpCategories, {
    fields: [helpArticles.categoryId],
    references: [helpCategories.id],
  }),
  author: one(users, {
    fields: [helpArticles.authorId],
    references: [users.id],
  }),
}));

export const helpCategoriesRelations = relations(helpCategories, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [helpCategories.organizationId],
    references: [organizations.id],
  }),
  articles: many(helpArticles),
}));

export const contactFormsRelations = relations(contactForms, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [contactForms.organizationId],
    references: [organizations.id],
  }),
  submissions: many(contactFormSubmissions),
}));

export const contactFormSubmissionsRelations = relations(contactFormSubmissions, ({ one }) => ({
  form: one(contactForms, {
    fields: [contactFormSubmissions.formId],
    references: [contactForms.id],
  }),
  ticket: one(tickets, {
    fields: [contactFormSubmissions.ticketId],
    references: [tickets.id],
  }),
}));

export const chatbotQueriesRelations = relations(chatbotQueries, ({ one }) => ({
  organization: one(organizations, {
    fields: [chatbotQueries.organizationId],
    references: [organizations.id],
  }),
}));

export const emailTemplatesRelations = relations(emailTemplates, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [emailTemplates.organizationId],
    references: [organizations.id],
  }),
  triggers: many(emailTriggers),
}));

export const emailTriggersRelations = relations(emailTriggers, ({ one }) => ({
  organization: one(organizations, {
    fields: [emailTriggers.organizationId],
    references: [organizations.id],
  }),
  template: one(emailTemplates, {
    fields: [emailTriggers.templateId],
    references: [emailTemplates.id],
  }),
}));

export const ticketMetricsRelations = relations(ticketMetrics, ({ one }) => ({
  organization: one(organizations, {
    fields: [ticketMetrics.organizationId],
    references: [organizations.id],
  }),
  ticket: one(tickets, {
    fields: [ticketMetrics.ticketId],
    references: [tickets.id],
  }),
  agent: one(users, {
    fields: [ticketMetrics.agentId],
    references: [users.id],
  }),
}));

export const agentPerformanceRelations = relations(agentPerformance, ({ one }) => ({
  organization: one(organizations, {
    fields: [agentPerformance.organizationId],
    references: [organizations.id],
  }),
  agent: one(users, {
    fields: [agentPerformance.agentId],
    references: [users.id],
  }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  organization: one(organizations, {
    fields: [apiKeys.organizationId],
    references: [organizations.id],
  }),
}));

export const webhooksRelations = relations(webhooks, ({ one }) => ({
  organization: one(organizations, {
    fields: [webhooks.organizationId],
    references: [organizations.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrganizationSchema = createInsertSchema(organizations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertOrganizationMemberSchema = createInsertSchema(organizationMembers).omit({
  id: true,
  joinedAt: true,
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  ticketNumber: true, // Server-generated
  organizationId: true, // Server-generated from user context
});

export const insertTicketMessageSchema = createInsertSchema(ticketMessages).omit({
  id: true,
  createdAt: true,
  ticketId: true, // Added from URL parameter
  userId: true, // Added from authenticated user
});

export const insertChatSessionSchema = createInsertSchema(chatSessions).omit({
  id: true,
  startedAt: true,
  endedAt: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  id: true,
  createdAt: true,
});

export const insertHelpArticleSchema = createInsertSchema(helpArticles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  organizationId: true, // Server-generated from user context
  authorId: true, // Server-generated from user context
  viewCount: true, // Server-generated
});

export const insertHelpCategorySchema = createInsertSchema(helpCategories).omit({
  id: true,
  createdAt: true,
  organizationId: true, // Server-generated from user context
});

export const insertContactFormSchema = createInsertSchema(contactForms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContactFormSubmissionSchema = createInsertSchema(contactFormSubmissions).omit({
  id: true,
  createdAt: true,
});

export const insertChatbotQuerySchema = createInsertSchema(chatbotQueries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmailTriggerSchema = createInsertSchema(emailTriggers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTicketMetricsSchema = createInsertSchema(ticketMetrics).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAgentPerformanceSchema = createInsertSchema(agentPerformance).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWebhookSchema = createInsertSchema(webhooks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type InsertOrganizationMember = z.infer<typeof insertOrganizationMemberSchema>;
export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type TicketMessage = typeof ticketMessages.$inferSelect;
export type InsertTicketMessage = z.infer<typeof insertTicketMessageSchema>;
export type ChatSession = typeof chatSessions.$inferSelect;
export type InsertChatSession = z.infer<typeof insertChatSessionSchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type HelpArticle = typeof helpArticles.$inferSelect;
export type InsertHelpArticle = z.infer<typeof insertHelpArticleSchema>;
export type HelpCategory = typeof helpCategories.$inferSelect;
export type InsertHelpCategory = z.infer<typeof insertHelpCategorySchema>;
export type ContactForm = typeof contactForms.$inferSelect;
export type InsertContactForm = z.infer<typeof insertContactFormSchema>;
export type ContactFormSubmission = typeof contactFormSubmissions.$inferSelect;
export type InsertContactFormSubmission = z.infer<typeof insertContactFormSubmissionSchema>;
export type ChatbotQuery = typeof chatbotQueries.$inferSelect;
export type InsertChatbotQuery = z.infer<typeof insertChatbotQuerySchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;
export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type EmailTrigger = typeof emailTriggers.$inferSelect;
export type InsertEmailTrigger = z.infer<typeof insertEmailTriggerSchema>;
export type TicketMetrics = typeof ticketMetrics.$inferSelect;
export type InsertTicketMetrics = z.infer<typeof insertTicketMetricsSchema>;
export type AgentPerformance = typeof agentPerformance.$inferSelect;
export type InsertAgentPerformance = z.infer<typeof insertAgentPerformanceSchema>;
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;
export type Webhook = typeof webhooks.$inferSelect;
export type InsertWebhook = z.infer<typeof insertWebhookSchema>;
