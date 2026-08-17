# NovumDesk Portal

A comprehensive helpdesk and customer support platform built with React, Express, and PostgreSQL.

## Features

- **Multi-tenant Architecture**: Support for multiple organizations with custom domains
- **Ticket Management**: Create, assign, and track support tickets
- **Live Chat**: Real-time chat support with WebSocket integration
- **Help Center**: Knowledge base with articles and categories
- **Contact Forms**: Customizable contact forms with embeddable widgets
- **Chatbot**: AI-powered chatbot for automated responses
- **Analytics**: Performance metrics and reporting
- **API Access**: RESTful API with authentication and rate limiting
- **Webhooks**: Event-driven notifications
- **Email Integration**: SendGrid integration for email notifications
- **Role-based Access Control**: Admin, Agent, and Customer roles

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Radix UI
- **Backend**: Express.js, TypeScript, Node.js
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Replit Auth (OIDC) with fallback dev auth
- **Email**: SendGrid
- **Real-time**: WebSocket for live chat
- **Build Tools**: Vite, ESBuild

## Quick Start

### Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd novumdesk-portal
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` with your configuration:
   ```env
   DATABASE_URL=postgresql://username:password@localhost:5432/novumdesk
   SESSION_SECRET=your-super-secret-session-key-here
   NODE_ENV=development
   USE_DEV_AUTH=true
   PORT=5000
   ```

4. **Set up the database**
   ```bash
   # Create the database
   createdb novumdesk
   
   # Push the schema
   npm run db:push
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The application will be available at `http://localhost:5000`.

## Development

### Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run check` - Type check the codebase
- `npm run db:push` - Push database schema changes

### Project Structure

```
novumdesk-portal/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── contexts/      # React contexts
│   │   └── lib/           # Utility functions
│   └── public/            # Static assets
├── server/                # Express backend
│   ├── middleware/        # Express middleware
│   ├── routes/           # API routes
│   ├── services/         # Business logic services
│   └── storage.ts        # Database operations
├── shared/               # Shared types and schemas
│   └── schema.ts         # Database schema
└── migrations/           # Database migrations
```

### Database Schema

The application uses a comprehensive database schema with the following main entities:

- **Organizations**: Multi-tenant organizations with custom domains
- **Users**: System users with role-based access
- **Tickets**: Support tickets with messages and metrics
- **Chat Sessions**: Live chat sessions and messages
- **Help Articles**: Knowledge base articles and categories
- **Contact Forms**: Customizable contact forms
- **API Keys**: API authentication and permissions
- **Webhooks**: Event-driven notifications
- **Metrics**: Performance tracking and analytics

### API Documentation

The API is available at `/api/v1/` with the following endpoints:

#### Authentication
- All API requests require a Bearer token in the Authorization header
- API keys can be generated in the dashboard under Settings > API Keys

#### Endpoints
- `GET /api/v1/health` - Health check
- `GET /api/v1/tickets` - List tickets
- `POST /api/v1/tickets` - Create ticket
- `GET /api/v1/tickets/:id` - Get ticket details
- `PATCH /api/v1/tickets/:id` - Update ticket
- `POST /api/v1/tickets/:id/messages` - Add message to ticket
- `GET /api/v1/contact-forms` - List contact forms
- `POST /api/v1/contact-forms/:id/submit` - Submit contact form
- `GET /api/v1/analytics/metrics` - Get organization metrics
- `GET /api/v1/api-keys` - List API keys
- `POST /api/v1/api-keys` - Create API key
- `GET /api/v1/webhooks` - List webhooks
- `POST /api/v1/webhooks` - Create webhook
- `GET /api/v1/organization` - Get organization info

### Widget Integration

Contact forms can be embedded on external websites using the widget system:

```html
<!-- Widget Script -->
<script src="https://your-domain.com/widget.js"></script>

<!-- Widget Container -->
<div id="novumdesk-widget" 
     data-form-id="your-form-id" 
     data-org="your-org-subdomain">
</div>
```

### Custom Domains

Organizations can use custom domains for their help centers and contact forms:

1. Set up DNS records as instructed in the dashboard
2. Verify domain ownership
3. Configure SSL certificates (handled automatically)

### Webhooks

Webhooks can be configured to receive real-time notifications for events:

- `ticket.created` - New ticket created
- `ticket.updated` - Ticket updated
- `ticket.assigned` - Ticket assigned to agent
- `ticket.resolved` - Ticket resolved
- `ticket.closed` - Ticket closed
- `ticket.message.added` - New message added
- `contact_form.submitted` - Contact form submitted
- `user.created` - New user created
- `user.updated` - User updated
- `organization.updated` - Organization updated

## Production Deployment

### Environment Variables

For production, set the following environment variables:

```env
NODE_ENV=production
DATABASE_URL=postgresql://username:password@host:port/database
SESSION_SECRET=your-production-session-secret
REPL_ID=your-replit-id
REPLIT_DOMAINS=your-domain.com,subdomain.your-domain.com
SENDGRID_API_KEY=your-sendgrid-api-key
PORT=5000
```

### Database Setup

1. Create a PostgreSQL database
2. Set the `DATABASE_URL` environment variable
3. Run `npm run db:push` to create tables

### Build and Deploy

```bash
# Build the application
npm run build

# Start the production server
npm run start
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support, please contact the development team or create an issue in the repository.
# novumdesk
