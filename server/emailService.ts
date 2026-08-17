import 'dotenv/config';
import { MailService } from '@sendgrid/mail';
import { google } from 'googleapis';
import { storage } from './storage';

const isProduction = process.env.NODE_ENV === 'production';
const sendgridApiKey = process.env.SENDGRID_API_KEY;

// Lazy initialization of mail service
let mailService: MailService | null = null;

function getMailService(): MailService | null {
  if (mailService === null) {
    if (!sendgridApiKey && isProduction) {
      throw new Error("SENDGRID_API_KEY environment variable must be set");
    }

    if (sendgridApiKey) {
      mailService = new MailService();
      mailService.setApiKey(sendgridApiKey);
    }
  }
  return mailService;
}

interface EmailParams {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface SmtpSettings {
  host: string;
  port: number;
  secure?: boolean;
  username?: string;
  password?: string;
  fromName?: string;
}

export interface GmailOAuthCredentials {
  accessToken?: string;
  refreshToken?: string;
  tokenExpiry?: Date;
  email?: string;
  fromName?: string;
  organizationId?: string;
}

interface EmailOptions {
  smtp?: SmtpSettings | null;
  gmail?: GmailOAuthCredentials | null;
  fromName?: string;
}

export async function sendEmail(params: EmailParams, options?: EmailOptions): Promise<void> {

  // If Gmail options are provided, use Gmail API
  if (options?.gmail?.accessToken) {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      throw new Error("Missing Google OAuth credentials");
    }

    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );

    oauth2Client.setCredentials({
      access_token: options.gmail.accessToken,
      refresh_token: options.gmail.refreshToken,
      expiry_date: options.gmail.tokenExpiry ? new Date(options.gmail.tokenExpiry).getTime() : undefined,
    });

    // Handle token refresh and persist it to the database
    oauth2Client.on('tokens', async (tokens) => {
      if (tokens.access_token && options.gmail?.organizationId) {
        try {
          await storage.updateOrganization(options.gmail.organizationId, {
            gmailAccessToken: tokens.access_token,
            gmailRefreshToken: tokens.refresh_token || options.gmail.refreshToken,
            gmailTokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
          });
          console.log(`[EmailService] Persisted refreshed tokens for org: ${options.gmail.organizationId}`);
        } catch (error) {
          console.error(`[EmailService] Failed to persist refreshed tokens for org ${options.gmail.organizationId}:`, error);
        }
      }
    });

    // Ensure we have a valid token (refreshes if needed)
    if (options.gmail.refreshToken) {
      try {
        await oauth2Client.getAccessToken();
      } catch (refreshError) {
        console.error("[EmailService] Token refresh failed:", refreshError);
        // If refresh fails, we'll let the subsequent send call fail naturally and throw
      }
    }

    const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

    // Create email content in MIME format
    const fromField = options.gmail.fromName
      ? `"${options.gmail.fromName}" <${options.gmail.email || params.from}>`
      : options.gmail.email || params.from;

    const utf8Subject = `=?utf-8?B?${Buffer.from(params.subject).toString('base64')}?=`;
    const messageParts = [
      `From: ${fromField}`,
      `To: ${params.to}`,
      `Subject: ${utf8Subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=utf-8',
      '',
      params.html || params.text || ''
    ];
    const message = messageParts.join('\n');

    // The key is to encode the message using base64url encoding (not standard base64)
    const encodedMessage = Buffer.from(message)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedMessage,
      },
    });
    return;
  }

  // If SMTP settings are provided, use SMTP (supports Google Workspace)
  if (options?.smtp) {
    const nodemailer = await import('nodemailer').catch(() => null);
    if (!nodemailer) {
      console.warn("Nodemailer not installed; cannot send SMTP emails. Falling back to mock in non-production.");
      if (!isProduction) {
        console.log({ mockedEmailSMTP: { params, smtp: options.smtp } });
        return;
      }
      throw new Error("Nodemailer not installed");
    }

    const transporter = nodemailer.createTransport({
      host: options.smtp.host,
      port: options.smtp.port,
      secure: options.smtp.secure ?? (options.smtp.port === 465),
      auth: options.smtp.username && options.smtp.password ? {
        user: options.smtp.username,
        pass: options.smtp.password,
      } : undefined,
    } as any);

    // Format the from field with name if provided
    let fromField = params.from;
    if (options.smtp?.fromName) {
      fromField = `"${options.smtp.fromName}" <${params.from}>`;
    }

    await transporter.sendMail({
      to: params.to,
      from: fromField,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return;
  }

  // Otherwise, use SendGrid if configured; mock in dev if not
  const service = getMailService();
  if (!service) {
    console.warn("SENDGRID_API_KEY not set; mocking email send in non-production environment.");
    console.log({ mockedEmail: params });
    return;
  }

  // Format the from field with name if provided (from SMTP settings or direct fromName option)
  let fromField = params.from;
  if (options?.fromName) {
    fromField = `"${options.fromName}" <${params.from}>`;
  } else if (options?.smtp?.fromName) {
    fromField = `"${options.smtp.fromName}" <${params.from}>`;
  }

  await service.send({
    to: params.to,
    from: fromField,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
}

export async function sendTicketNotification(
  customerEmail: string,
  ticketNumber: string,
  subject: string,
  message: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">New Ticket Created</h2>
        <p>Hello,</p>
        <p>A new support ticket has been created for ${organizationName}:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Ticket #:</strong> ${ticketNumber}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p><strong>Message:</strong></p>
          <div style="border-left: 3px solid #007bff; padding-left: 15px; margin: 10px 0;">
            ${message}
          </div>
        </div>
        
        <p>We'll get back to you as soon as possible.</p>
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: customerEmail,
    from: fromEmail,
    subject: `[${ticketNumber}] ${subject}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendTicketUpdate(
  customerEmail: string,
  ticketNumber: string,
  subject: string,
  message: string,
  agentName: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">Ticket Update</h2>
        <p>Hello,</p>
        <p>There's an update on your support ticket:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Ticket #:</strong> ${ticketNumber}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p><strong>From:</strong> ${agentName}</p>
          <div style="border-left: 3px solid #28a745; padding-left: 15px; margin: 10px 0;">
            ${message}
          </div>
        </div>
        
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: customerEmail,
    from: fromEmail,
    subject: `[${ticketNumber}] Update: ${subject}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendAssignmentNotification(
  agentEmail: string,
  ticketNumber: string,
  subject: string,
  assignedBy: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">Ticket Assigned</h2>
        <p>Hello,</p>
        <p>A ticket has been assigned to you:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Ticket #:</strong> ${ticketNumber}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p><strong>Assigned by:</strong> ${assignedBy}</p>
        </div>
        
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: agentEmail,
    from: fromEmail,
    subject: `[${ticketNumber}] Assigned: ${subject}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendChatSessionResolvedNotification(
  customerEmail: string,
  customerName: string,
  agentName: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">Chat Session Resolved</h2>
        <p>Hello ${customerName},</p>
        <p>Your chat session with ${organizationName} has been resolved by ${agentName}.</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #28a745;">
          <p style="margin: 0;">We hope we were able to assist you with your inquiry. If you have any further questions, please don't hesitate to reach out to us again.</p>
        </div>
        
        <p>Thank you for contacting ${organizationName}.</p>
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  const text = `
Chat Session Resolved

Hello ${customerName},

Your chat session with ${organizationName} has been resolved by ${agentName}.

We hope we were able to assist you with your inquiry. If you have any further questions, please don't hesitate to reach out to us again.

Thank you for contacting ${organizationName}.

Best regards,
The ${organizationName} Support Team
  `;

  return sendEmail({
    to: customerEmail,
    from: fromEmail,
    subject: `Your chat session with ${organizationName} has been resolved`,
    html,
    text,
  }, { smtp, gmail, fromName });
}

export async function sendRoleChangedNotification(
  userEmail: string,
  userName: string,
  organizationName: string,
  newRole: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const roleDisplayName = newRole === 'admin' ? 'Administrator' : newRole === 'agent' ? 'Agent' : 'Member';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">Role Updated</h2>
        <p>Hello ${userName},</p>
        <p>Your role in <strong>${organizationName}</strong> has been updated to <strong>${roleDisplayName}</strong>.</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #007bff;">
          <p style="margin: 0;">You can now access features and permissions associated with your new role.</p>
        </div>
        
        <p>Best regards,<br>The ${organizationName} Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: userEmail,
    from: fromEmail,
    subject: `Your role in ${organizationName} has been updated`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendTicketPriorityChangeNotification(
  agentEmail: string,
  ticketNumber: string,
  subject: string,
  priority: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const isHighPriority = priority === 'urgent' || priority === 'high';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">Ticket Priority Changed</h2>
        <p>Hello,</p>
        <p>The priority of a ticket assigned to you has been changed:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid ${isHighPriority ? '#dc3545' : '#ffc107'};">
          <p><strong>Ticket #:</strong> ${ticketNumber}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p><strong>New Priority:</strong> <span style="color: ${isHighPriority ? '#dc3545' : '#ffc107'}; font-weight: bold;">${priority.toUpperCase()}</span></p>
        </div>
        
        ${isHighPriority ? '<p style="color: #dc3545; font-weight: bold;">⚠️ This ticket requires immediate attention.</p>' : ''}
        
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: agentEmail,
    from: fromEmail,
    subject: `[${ticketNumber}] Priority Changed to ${priority.toUpperCase()}: ${subject}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendTicketMessageNotification(
  agentEmail: string,
  ticketNumber: string,
  subject: string,
  customerName: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">New Message on Ticket</h2>
        <p>Hello,</p>
        <p>You have received a new message on a ticket assigned to you:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <p><strong>Ticket #:</strong> ${ticketNumber}</p>
          <p><strong>Subject:</strong> ${subject}</p>
          <p><strong>From:</strong> ${customerName}</p>
        </div>
        
        <p>Please review and respond to the customer's message.</p>
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: agentEmail,
    from: fromEmail,
    subject: `[${ticketNumber}] New Message: ${subject}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendNewChatSessionNotification(
  agentEmail: string,
  agentName: string,
  customerName: string,
  customerEmail: string,
  organizationName: string,
  sessionId: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const customerDisplay = customerName || customerEmail || 'a customer';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">New Chat Session</h2>
        <p>Hello ${agentName},</p>
        <p>A new chat session has been started:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #007bff;">
          <p><strong>Customer:</strong> ${customerDisplay}</p>
          <p style="margin-top: 10px; color: #666;">Please respond to assist the customer.</p>
        </div>
        
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: agentEmail,
    from: fromEmail,
    subject: `New Chat Session from ${customerDisplay}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendChatMessageNotification(
  agentEmail: string,
  agentName: string,
  customerName: string,
  organizationName: string,
  fromEmail = 'helpdesk@novumdesk.com',
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">New Chat Message</h2>
        <p>Hello ${agentName},</p>
        <p>You have received a new message in an active chat session:</p>
        
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #007bff;">
          <p><strong>From:</strong> ${customerName}</p>
          <p style="margin-top: 10px; color: #666;">Please respond to continue assisting the customer.</p>
        </div>
        
        <p>Best regards,<br>The ${organizationName} Support Team</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: agentEmail,
    from: fromEmail,
    subject: `New Chat Message from ${customerName}`,
    html,
  }, { smtp, gmail, fromName });
}

export async function sendTeamInvitation(
  email: string,
  organizationName: string,
  inviterName: string,
  role: string,
  invitationToken: string,
  invitationMessage: string | undefined,
  invitationLink: string,
  fromEmail: string,
  smtp?: SmtpSettings | null,
  gmail?: GmailOAuthCredentials | null,
  fromName?: string
): Promise<void> {
  const roleDisplayName = role === 'admin' ? 'Administrator' : role === 'agent' ? 'Agent' : 'Member';

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background-color: #f8f9fa; padding: 30px; border-radius: 8px;">
        <h2 style="color: #333; margin-top: 0;">You've been invited to join ${organizationName}</h2>
        <p>Hello,</p>
        <p><strong>${inviterName}</strong> has invited you to join <strong>${organizationName}</strong> as a <strong>${roleDisplayName}</strong>.</p>
        
        ${invitationMessage ? `
        <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 3px solid #007bff;">
          <p style="margin: 0; color: #666; font-style: italic;">"${invitationMessage}"</p>
        </div>
        ` : ''}
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${invitationLink}" 
             style="display: inline-block; background-color: #007bff; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
            Accept Invitation
          </a>
        </div>
        
        <p style="color: #666; font-size: 14px;">Or copy and paste this link into your browser:</p>
        <p style="color: #666; font-size: 12px; word-break: break-all; background-color: white; padding: 10px; border-radius: 4px;">${invitationLink}</p>
        
        <p style="color: #666; font-size: 13px; margin-top: 20px; padding-top: 20px; border-top: 1px solid #dee2e6;">
          <strong>Already have an account?</strong><br>
          If you already have a NovumDesk account, you can accept this invitation directly by logging in and visiting the invitation link.
        </p>
        
        <p style="color: #999; font-size: 12px; margin-top: 30px;">This invitation will expire in 7 days.</p>
        <p style="color: #999; font-size: 12px;">If you didn't expect this invitation, you can safely ignore this email.</p>
        
        <p style="margin-top: 30px;">Best regards,<br>The ${organizationName} Team</p>
      </div>
    </div>
  `;

  const text = `
You've been invited to join ${organizationName}

${inviterName} has invited you to join ${organizationName} as a ${roleDisplayName}.

${invitationMessage ? `Message from ${inviterName}: "${invitationMessage}"\n` : ''}

Accept your invitation by clicking this link:
${invitationLink}

This invitation will expire in 7 days.

If you didn't expect this invitation, you can safely ignore this email.

Best regards,
The ${organizationName} Team
  `;

  return sendEmail({
    to: email,
    from: fromEmail,
    subject: `You've been invited to join ${organizationName}`,
    html,
    text,
  }, { smtp, gmail, fromName });
}
