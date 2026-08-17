# Novumdesk - Multi-Tenant Helpdesk Platform

## Overview

Novumdesk is a modern, multi-tenant helpdesk platform that enables businesses to create help centers, manage support tickets, deploy live chat widgets, and automate customer responses. The platform follows a Software-as-a-Service (SaaS) model where organizations can create branded help centers and contact pages, manage customer support through tickets and live chat, and deploy chatbots for automated responses.

**Current Status**: ✅ **FULLY OPERATIONAL** - All core functionality is working including authentication, organization management, and ticket creation.

## Recent Changes (September 11, 2025)

### Critical Bug Fixes Applied
1. **Authentication Strategy Registration** - Fixed dynamic Passport.js strategy registration to handle any hostname (Replit deployment environments)
2. **Automatic Organization Assignment** - Implemented automatic organization creation for new users during first login, eliminating "No organization access" errors
3. **Database Query Optimization** - Resolved SQL alias conflicts in storage layer that were causing 500 errors when fetching tickets and dashboard data
4. **Zod Schema Validation** - Fixed `insertTicketSchema` to properly omit server-generated fields (`ticketNumber`, `organizationId`) that were causing validation failures

### Test Results
- ✅ User authentication via OIDC working perfectly
- ✅ Automatic organization creation and assignment functional
- ✅ Ticket creation returning 200 responses with proper UI feedback
- ✅ Dashboard and tickets pages loading without 500 errors
- ✅ Database operations functioning correctly
- ⚠️ SendGrid email delivery requires API key configuration (non-blocking)
- ⚠️ Minor WebSocket handshake warnings (cosmetic dev issues)

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built using React with TypeScript and follows a component-based architecture:
- **Framework**: React 18 with TypeScript for type safety
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **UI Components**: Radix UI primitives with custom styling using Tailwind CSS
- **Build Tool**: Vite for fast development and optimized production builds
- **Styling**: Tailwind CSS with CSS variables for theming support

The application uses a layout-based structure with a main sidebar navigation and dynamic content areas. Authentication is handled through Replit's OIDC provider with session-based authentication.

### Backend Architecture
The backend follows a RESTful API design with Express.js:
- **Framework**: Express.js with TypeScript for type-safe server development
- **Database ORM**: Drizzle ORM for type-safe database interactions
- **WebSocket Support**: Native WebSocket integration for real-time chat functionality
- **Authentication**: Passport.js with OpenID Connect strategy for Replit authentication
- **Session Management**: Express sessions with PostgreSQL storage

### Database Design
PostgreSQL database with a multi-tenant architecture:
- **Multi-tenancy**: Organization-based isolation with organization keys
- **Core Entities**: Users, Organizations, Tickets, Chat Sessions, Help Articles, Contact Forms
- **Relationships**: Proper foreign key relationships between entities
- **Schema Management**: Drizzle Kit for migrations and schema evolution

### Multi-Tenant Strategy
- Each organization has a unique subdomain and organization key
- Data isolation through organization-scoped queries
- CNAME support for custom domains mapping to organizations
- Role-based access control (Admin, Agent, Customer)

### Real-Time Features
- WebSocket connections for live chat functionality
- Connection tracking per chat session
- Real-time message delivery between customers and agents
- Chat session state management (waiting, active, closed)

### Email Integration
- SendGrid integration for transactional emails
- Ticket notification system
- Support for custom SMTP configurations per organization
- Email templates for various notification types

## External Dependencies

### Core Services
- **Neon Database**: PostgreSQL hosting with serverless capabilities
- **SendGrid**: Email delivery service for notifications and communications
- **Replit Authentication**: OIDC-based authentication system

### Frontend Libraries
- **Radix UI**: Unstyled, accessible UI primitives
- **TanStack Query**: Server state management and caching
- **Tailwind CSS**: Utility-first CSS framework
- **React Hook Form**: Form state management with validation
- **Zod**: Runtime type validation for forms and API responses

### Backend Libraries
- **Drizzle ORM**: Type-safe database toolkit
- **Passport.js**: Authentication middleware
- **ws**: WebSocket library for real-time communication
- **express-session**: Session management
- **connect-pg-simple**: PostgreSQL session store

### Development Tools
- **TypeScript**: Static type checking
- **Vite**: Build tool and development server
- **ESBuild**: Fast JavaScript bundler for production
- **PostCSS**: CSS processing with Tailwind CSS

### Infrastructure
- **Replit**: Development and hosting platform
- **PostgreSQL**: Primary database for all application data
- **WebSocket Protocol**: Real-time bidirectional communication