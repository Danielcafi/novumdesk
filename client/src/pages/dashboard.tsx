import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useOrganization } from "@/contexts/OrganizationContext";
import { isUnauthorizedError } from "@/lib/authUtils";
import MainLayout from "@/components/layout/main-layout";
import StatsCard from "@/components/stats/stats-card";
import TicketTable from "@/components/tickets/ticket-table";
import InviteTeamModal from "@/components/team/InviteTeamModal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  TicketIcon,
  Clock,
  MessageCircle,
  Star,
  BookOpen,
  TrendingUp,
  Users,
  Bot,
  ExternalLink,
  BarChart3
} from "lucide-react";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [, setLocation] = useLocation();
  const { getOrganizationUrl, userRole } = useOrganization();
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["/api/dashboard/stats"],
    retry: false,
  });

  const { data: tickets, isLoading: ticketsLoading } = useQuery({
    queryKey: ["/api/tickets"],
    retry: false,
  });

  const { data: chatSessions } = useQuery({
    queryKey: ["/api/chat/sessions"],
    retry: false,
  });

  const { data: helpArticles } = useQuery({
    queryKey: ["/api/help/articles"],
    retry: false,
  });

  const isAdminOrSuperAdmin = userRole === 'admin' || userRole === 'super_admin';

  const { data: teamMembers, isLoading: teamLoading } = useQuery({
    queryKey: ["/api/team/members"],
    retry: false,
    enabled: isAdminOrSuperAdmin,
  });

  const { data: topAgents, isLoading: agentsLoading } = useQuery({
    queryKey: ["/api/metrics/agents/top?limit=5"],
    retry: false,
    enabled: isAdminOrSuperAdmin,
  });

  const agents = teamMembers?.filter((m: any) => m.role === 'agent' || m.role === 'admin') || [];

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const recentTickets = tickets?.slice(0, 5) || [];
  const activeChatSessions = chatSessions?.filter(session => session.status === 'active') || [];
  const popularArticles = helpArticles?.slice(0, 3) || [];

  const handleViewAllTickets = () => {
    setLocation(getOrganizationUrl('/tickets'));
  };

  const handleCreateArticle = () => {
    setLocation(getOrganizationUrl('/help-center'));
  };

  const handleOpenChatManager = () => {
    setLocation(getOrganizationUrl('/live-chat'));
  };

  const handleConfigureAutomation = () => {
    setLocation(getOrganizationUrl('/contact-forms'));
  };

  return (
    <MainLayout>
      <div className="flex-1 p-4 lg:p-6 overflow-auto scrollbar-thin">
        {/* Welcome Message */}
        <div className="mb-6">
          <h1 className="text-2xl lg:text-3xl font-bold text-foreground mb-2">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ''}!
          </h1>
          <p className="text-muted-foreground text-sm lg:text-base">
            Here's what's happening with your helpdesk today.
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-6 lg:mb-8">
          <StatsCard
            title="Open Tickets"
            value={stats?.openTickets?.toString() || "0"}
            change={stats?.openTicketsChange ? `${stats.openTicketsChange > 0 ? '+' : ''}${stats.openTicketsChange}%` : undefined}
            changeType={stats?.openTicketsChange && stats.openTicketsChange > 0 ? "positive" : stats?.openTicketsChange && stats.openTicketsChange < 0 ? "negative" : "neutral"}
            icon={<TicketIcon className="w-5 h-5" />}
            isLoading={statsLoading}
          />
          <StatsCard
            title="Response Time"
            value={stats?.responseTime || "0m"}
            change={stats?.responseTimeChange ? `${stats.responseTimeChange > 0 ? '+' : ''}${stats.responseTimeChange}%` : undefined}
            changeType={stats?.responseTimeChange && stats.responseTimeChange < 0 ? "positive" : stats?.responseTimeChange && stats.responseTimeChange > 0 ? "negative" : "neutral"}
            icon={<Clock className="w-5 h-5" />}
            isLoading={statsLoading}
          />
          <StatsCard
            title="Active Chats"
            value={stats?.activeChats?.toString() || "0"}
            change={stats?.activeChats && stats.activeChats > 0 ? "Live" : undefined}
            changeType="neutral"
            icon={<MessageCircle className="w-5 h-5" />}
            isLoading={statsLoading}
          />
          <StatsCard
            title="Satisfaction"
            value={stats?.satisfaction?.toString() || "0"}
            change={stats?.satisfactionChange ? `${stats.satisfactionChange > 0 ? '+' : ''}${stats.satisfactionChange}` : undefined}
            changeType={stats?.satisfactionChange && stats.satisfactionChange > 0 ? "positive" : stats?.satisfactionChange && stats.satisfactionChange < 0 ? "negative" : "neutral"}
            icon={<Star className="w-5 h-5" />}
            isLoading={statsLoading}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 mb-6 lg:mb-8">
          {/* Recent Tickets */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-lg">Recent Tickets</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="button-view-all-tickets"
                  className="hidden sm:flex"
                  onClick={handleViewAllTickets}
                >
                  View All
                </Button>
              </CardHeader>
              <CardContent className="p-4 lg:p-6">
                <TicketTable
                  tickets={recentTickets}
                  isLoading={ticketsLoading}
                  compact={true}
                />
              </CardContent>
            </Card>
          </div>

          {/* Live Chat Panel */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Live Chat</CardTitle>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-chart-2 rounded-full"></div>
                <span className="text-sm text-muted-foreground">
                  {activeChatSessions.length} active
                </span>
              </div>
            </CardHeader>
            <CardContent className="p-4 lg:p-6">
              <div className="h-64 lg:h-96 flex flex-col">
                <div className="flex-1 overflow-y-auto scrollbar-thin space-y-4">
                  {activeChatSessions.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      <div className="text-center">
                        <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">No active chats</p>
                      </div>
                    </div>
                  ) : (
                    activeChatSessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-start space-x-3 p-3 hover:bg-muted/30 rounded-lg cursor-pointer transition-colors"
                        data-testid={`chat-session-${session.id}`}
                      >
                        <Avatar className="w-8 h-8">
                          <AvatarFallback>
                            {session.customerName?.charAt(0) || 'C'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm font-medium text-card-foreground">
                              {session.customerName || 'Anonymous'}
                            </p>
                            <span className="text-xs text-muted-foreground">
                              {new Date(session.startedAt).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground truncate">
                            {session.customerEmail}
                          </p>
                          <div className="flex items-center justify-between mt-1">
                            <Badge
                              variant={session.status === 'waiting' ? 'secondary' : 'default'}
                              className="text-xs"
                            >
                              {session.status}
                            </Badge>
                            <span className="w-2 h-2 bg-chart-2 rounded-full"></span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="pt-4 border-t border-border">
                  <Button
                    className="w-full"
                    size="sm"
                    data-testid="button-open-chat-manager"
                    onClick={handleOpenChatManager}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open Chat Manager
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Help Center & Contact Forms Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 mb-6 lg:mb-8">
          {/* Help Center Management */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Help Center</CardTitle>
              <Button
                size="sm"
                data-testid="button-create-article"
                className="hidden sm:flex"
                onClick={handleCreateArticle}
              >
                <BookOpen className="w-4 h-4 mr-2" />
                New Article
              </Button>
            </CardHeader>
            <CardContent className="p-4 lg:p-6">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-card-foreground">
                    {helpArticles?.length || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">Articles</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-card-foreground">
                    {helpArticles?.reduce((sum, article) => sum + (article.viewCount || 0), 0) || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">Views</div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground">Popular Articles</h4>
                {popularArticles.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No articles yet</p>
                  </div>
                ) : (
                  popularArticles.map((article) => (
                    <div
                      key={article.id}
                      className="flex items-center justify-between p-3 bg-muted/30 rounded-lg"
                      data-testid={`article-${article.id}`}
                    >
                      <div className="flex-1">
                        <p className="text-sm font-medium text-card-foreground">
                          {article.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {article.viewCount || 0} views • Last updated{' '}
                          {new Date(article.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <Button variant="ghost" size="sm">
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contact Forms & Chatbot */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Automation</CardTitle>
              <Button
                size="sm"
                data-testid="button-configure-automation"
                className="hidden sm:flex"
                onClick={handleConfigureAutomation}
              >
                <BarChart3 className="w-4 h-4 mr-2" />
                Configure
              </Button>
            </CardHeader>
            <CardContent className="p-4 lg:p-6">
              {/* Contact Forms Stats */}
              <div className="mb-6">
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Contact Forms</h4>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-card-foreground">
                      {stats?.automationStats?.contactForms?.today || 0}
                    </div>
                    <div className="text-sm text-muted-foreground">Today</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-card-foreground">
                      {stats?.automationStats?.contactForms?.total || 0}
                    </div>
                    <div className="text-sm text-muted-foreground">Total</div>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-card-foreground">Main Contact Form</p>
                    <p className="text-xs text-muted-foreground">
                      {stats?.automationStats?.contactForms?.total
                        ? `${stats.automationStats.contactForms.total} total submissions`
                        : 'Not active yet'}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm">
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Chatbot Stats */}
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-3">Chatbot Performance</h4>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-card-foreground">0</div>
                    <div className="text-sm text-muted-foreground">Auto-resolved</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-card-foreground">0%</div>
                    <div className="text-sm text-muted-foreground">Accuracy</div>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Total Responses</span>
                    <span className="text-card-foreground font-medium">
                      {stats?.automationStats?.chatbot?.totalResponses || 0}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Last Updated</span>
                    <span className="text-card-foreground font-medium">
                      {new Date().toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Team Performance */}
        {(userRole === 'admin' || userRole === 'super_admin') && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Team Performance</CardTitle>
              <div className="hidden sm:flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLocation(getOrganizationUrl('/team-members'))}
                >
                  View Details
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 lg:p-6">
              {teamLoading || agentsLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-4 text-muted-foreground text-sm">Loading team data...</p>
                </div>
              ) : agents.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-medium mb-2">No team members yet</h3>
                  <p className="text-sm mb-4">Add team members to see performance metrics</p>
                  <Button
                    data-testid="button-invite-team"
                    onClick={() => setIsInviteModalOpen(true)}
                  >
                    <Users className="w-4 h-4 mr-2" />
                    Invite Team Members
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-card-foreground">{agents.length}</div>
                      <div className="text-sm text-muted-foreground">Team Members</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-card-foreground">
                        {topAgents?.reduce((sum: number, agent: any) => sum + (agent.ticketsResolved || 0), 0) || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">Tickets Resolved</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-card-foreground">
                        {topAgents?.length > 0
                          ? Math.round(topAgents.reduce((sum: number, agent: any) => sum + (agent.avgResponseTime || 0), 0) / topAgents.length)
                          : 0}m
                      </div>
                      <div className="text-sm text-muted-foreground">Avg Response</div>
                    </div>
                  </div>

                  {topAgents && topAgents.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-muted-foreground mb-3">Top Performers</h4>
                      <div className="space-y-2">
                        {topAgents.slice(0, 5).map((agent: any, index: number) => (
                          <div
                            key={agent.agentId}
                            className="flex items-center justify-between p-2 bg-muted/30 rounded-lg"
                          >
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium">
                                #{index + 1}
                              </div>
                              <div>
                                <p className="text-sm font-medium text-card-foreground">
                                  {agent.agentName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {agent.ticketsResolved} resolved
                                </p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-medium text-card-foreground">
                                {Math.round(agent.avgResponseTime || 0)}m
                              </p>
                              <p className="text-xs text-muted-foreground">avg response</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    className="w-full mt-4"
                    onClick={() => setLocation(getOrganizationUrl('/team-members'))}
                  >
                    View All Team Members
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <InviteTeamModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
      />
    </MainLayout>
  );
}
