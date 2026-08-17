import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Headset, Users, MessageCircle, BookOpen, Zap, Shield } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  const handleLogin = () => {
    setLocation('/login');
  };

  const handleSignup = () => {
    setLocation('/signup');
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Headset className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold text-foreground">Novumdesk</h1>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleLogin} data-testid="button-login">
                Login
              </Button>
              <Button variant="outline" onClick={handleSignup} data-testid="button-signup">
                Sign Up
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="container mx-auto px-6 text-center">
          <h1 className="text-5xl font-bold text-foreground mb-6">
            Modern Helpdesk for
            <span className="text-primary"> Growing Teams</span>
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-3xl mx-auto">
            Transform your customer support with Novumdesk. Create help centers, manage tickets, 
            deploy live chat widgets, and automate responses with our powerful multi-tenant platform.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={handleSignup} data-testid="button-start-free">
              Start Free Trial
            </Button>
            <Button variant="outline" size="lg" onClick={handleLogin}>
              Login
            </Button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 bg-muted/50">
        <div className="container mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              Everything you need to deliver exceptional support
            </h2>
            <p className="text-lg text-muted-foreground">
              Powerful features designed to scale with your business
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <MessageCircle className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Live Chat Widget</h3>
                <p className="text-muted-foreground">
                  Embed customizable chat widgets on any website. Real-time messaging with your customers.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <BookOpen className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Help Center Builder</h3>
                <p className="text-muted-foreground">
                  Create beautiful, searchable help centers with articles, FAQs, and documentation.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Team Management</h3>
                <p className="text-muted-foreground">
                  Organize your support team with roles, permissions, and workload distribution.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Zap className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Smart Chatbot</h3>
                <p className="text-muted-foreground">
                  Database-driven chatbot that learns from your FAQ and provides instant responses.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Multi-Tenant</h3>
                <p className="text-muted-foreground">
                  Secure isolated workspaces for each organization with custom branding and domains.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Headset className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold text-card-foreground mb-2">Unified Inbox</h3>
                <p className="text-muted-foreground">
                  Manage all customer communications from tickets, chat, and email in one place.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-foreground mb-6">
            Ready to transform your customer support?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Join thousands of companies already using Novumdesk to deliver exceptional customer experiences.
          </p>
          <div className="flex gap-4 justify-center">
            <Button size="lg" onClick={handleSignup} data-testid="button-get-started">
              Get Started Now
            </Button>
            <Button variant="outline" size="lg" onClick={handleLogin}>
              Login
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 bg-primary rounded flex items-center justify-center">
                <Headset className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-foreground">Novumdesk</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2025 Novumdesk. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
