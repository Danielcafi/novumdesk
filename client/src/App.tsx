import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { OrganizationProvider } from "@/contexts/OrganizationContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import Tickets from "@/pages/tickets";
import TicketDetails from "@/pages/ticket-details";
import LiveChat from "@/pages/live-chat";
import HelpCenter from "@/pages/help-center";
import ContactForms from "@/pages/contact-forms";
import Chatbot from "@/pages/chatbot";
import Metrics from "@/pages/metrics";
import TeamMembers from "@/pages/team-members";
import ApiKeys from "@/pages/api-keys";
import ApiDocs from "@/pages/api-docs";
import Branding from "@/pages/branding";
import Settings from "@/pages/settings";
import Notifications from "@/pages/notifications";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Profile from "@/pages/profile";
import Organizations from "@/pages/organizations";
import InviteAccept from "@/pages/invite-accept";
import SuperAdmin from "@/pages/super-admin";
import PublicHelpCenter from "@/pages/public/help-center";
import PublicContactForm from "@/pages/public/contact-form";
import CustomerTicketPortal from "@/pages/public/customer-ticket";
import EmbedContactForm from "@/pages/embed/contact-form";
import WidgetContactForm from "@/pages/widget/contact-form";

function getOrganizationSubdomainFromHost(): string | null {
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return null;
  const parts = host.split('.');
  if (parts.length >= 3) {
    const sub = parts[0];
    if (sub && sub !== 'www' && sub !== 'app' && sub !== 'api') return sub;
  }
  return null;
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const subdomain = typeof window !== 'undefined' ? getOrganizationSubdomainFromHost() : null;

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      {/* Public routes - accessible without authentication */}
      <Route path="/login" component={Login} />
      <Route path="/signup" component={Signup} />
      
      {/* Invitation acceptance - accessible by authenticated users */}
      <Route path="/invite/accept" component={InviteAccept} />
      
      {/* Public routes with organization subdomain in URL path */}
      <Route path="/public/help/:subdomain" component={PublicHelpCenter} />
      <Route path="/public/help/:subdomain/article/:slug" component={PublicHelpCenter} />
      <Route path="/public/contact/:subdomain" component={PublicContactForm} />
      <Route path="/public/ticket/:subdomain" component={CustomerTicketPortal} />
      <Route path="/public/ticket/:subdomain/:ticketId" component={CustomerTicketPortal} />
      
      {/* Public routes for organization subdomain access (e.g., acme.novumdesk.com/public/help) */}
      <Route path="/public/help" component={PublicHelpCenter} />
      <Route path="/public/help/article/:slug" component={PublicHelpCenter} />
      <Route path="/public/contact" component={PublicContactForm} />
      <Route path="/public/ticket" component={CustomerTicketPortal} />
      <Route path="/public/ticket/:ticketId" component={CustomerTicketPortal} />
      
      <Route path="/api-docs" component={ApiDocs} />
      <Route path="/embed/form/:formId" component={EmbedContactForm} />
      <Route path="/widget/form/:formId" component={WidgetContactForm} />
      
      {/* Protected routes - require authentication */}
      {isAuthenticated ? (
        <>
          {/* Organization selection */}
          <Route path="/organizations" component={Organizations} />
          
          {/* Super Admin route */}
          <Route path="/super-admin" component={SuperAdmin} />
          
          {/* Organization-specific routes */}
          <Route path="/org/:subdomain" component={Dashboard} />
          <Route path="/org/:subdomain/dashboard" component={Dashboard} />
          <Route path="/org/:subdomain/tickets" component={Tickets} />
          <Route path="/org/:subdomain/tickets/:id" component={TicketDetails} />
          <Route path="/org/:subdomain/live-chat" component={LiveChat} />
          <Route path="/org/:subdomain/help-center" component={HelpCenter} />
          <Route path="/org/:subdomain/contact-forms" component={ContactForms} />
          <Route path="/org/:subdomain/chatbot" component={Chatbot} />
          <Route path="/org/:subdomain/metrics" component={Metrics} />
          <Route path="/org/:subdomain/api-keys" component={ApiKeys} />
          <Route path="/org/:subdomain/team" component={TeamMembers} />
          <Route path="/org/:subdomain/branding" component={Branding} />
          <Route path="/org/:subdomain/settings" component={Settings} />
          <Route path="/org/:subdomain/notifications" component={Notifications} />
          <Route path="/org/:subdomain/profile" component={Profile} />
          
          {/* Legacy routes - for backward compatibility */}
          <Route path="/" component={Dashboard} />
          <Route path="/tickets" component={Tickets} />
          <Route path="/tickets/:id" component={TicketDetails} />
          <Route path="/live-chat" component={LiveChat} />
          <Route path="/help-center" component={HelpCenter} />
          <Route path="/contact-forms" component={ContactForms} />
          <Route path="/chatbot" component={Chatbot} />
          <Route path="/metrics" component={Metrics} />
          <Route path="/api-keys" component={ApiKeys} />
          <Route path="/team" component={TeamMembers} />
          <Route path="/branding" component={Branding} />
          <Route path="/settings" component={Settings} />
          <Route path="/notifications" component={Notifications} />
          <Route path="/profile" component={Profile} />
        </>
      ) : (
        <>
          {/* Default root route behavior: on org subdomain/custom domain, show PublicHelpCenter at '/' */}
          {subdomain ? (
            <Route path="/" component={PublicHelpCenter} />
          ) : (
            <Route path="/" component={Landing} />
          )}
        </>
      )}
      
      {/* 404 fallback */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <OrganizationProvider>
            <Toaster />
            <Router />
          </OrganizationProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
