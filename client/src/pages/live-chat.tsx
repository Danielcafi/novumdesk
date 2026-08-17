import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import MainLayout from "@/components/layout/main-layout";
import ChatWidget from "@/components/chat/chat-widget";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageCircle, Users, Clock, ExternalLink, Filter } from "lucide-react";

interface ChatSession {
  id: string;
  organizationId: string;
  customerId?: string;
  agentId?: string;
  customerName?: string;
  customerEmail?: string;
  status: 'waiting' | 'active' | 'closed';
  startedAt: string;
  endedAt?: string;
  rating?: number;
  feedback?: string;
  messages?: any[];
}

export default function LiveChat() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading } = useAuth();
  const [selectedSession, setSelectedSession] = useState<ChatSession | null>(null);
  const [isChatMinimized, setIsChatMinimized] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: chatSessions = [], isLoading: sessionsLoading, error } = useQuery({
    queryKey: ["/api/chat/sessions"],
    retry: false,
  });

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

  // Handle API errors
  useEffect(() => {
    if (error && isUnauthorizedError(error as Error)) {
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
  }, [error, toast]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading live chat...</p>
        </div>
      </div>
    );
  }

  // Filter sessions by status
  const filteredSessions = chatSessions.filter(session => 
    statusFilter === "all" || session.status === statusFilter
  );

  // Get session counts by status
  const sessionCounts = chatSessions.reduce((acc, session) => {
    acc[session.status] = (acc[session.status] || 0) + 1;
    acc.total = (acc.total || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'waiting':
        return 'bg-chart-3/10 text-chart-3';
      case 'active':
        return 'bg-chart-2/10 text-chart-2';
      case 'closed':
        return 'bg-muted-foreground/10 text-muted-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const formatTime = (dateString: string) => {
    if (!dateString) return "Unknown";
    
    // Parse the date string - handle ISO strings and ensure proper parsing
    const date = new Date(dateString);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      console.error('Invalid date string:', dateString);
      return "Invalid date";
    }
    
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffMs / (1000 * 60));
    
    // Handle negative differences (future dates) - should not happen but just in case
    if (diffInMinutes < 0) {
      return "Just now";
    }
    
    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours !== 1 ? 's' : ''} ago`;
    }
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) {
      return `${diffInDays} day${diffInDays !== 1 ? 's' : ''} ago`;
    }
    
    return date.toLocaleDateString();
  };

  const handleSessionClick = (session: ChatSession) => {
    setSelectedSession(session);
    setIsChatMinimized(false);
  };

  return (
    <MainLayout title="Live Chat" subtitle="Manage real-time customer conversations">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <MessageCircle className="w-4 h-4 mr-2" />
                Total Sessions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {sessionCounts.total || 0}
              </div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card className={statusFilter === "waiting" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Waiting</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-3">
                {sessionCounts.waiting || 0}
              </div>
              <Button
                variant={statusFilter === "waiting" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setStatusFilter("waiting")}
                data-testid="filter-waiting-chats"
              >
                View Waiting
              </Button>
            </CardContent>
          </Card>

          <Card className={statusFilter === "active" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-chart-2">
                {sessionCounts.active || 0}
              </div>
              <Button
                variant={statusFilter === "active" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setStatusFilter("active")}
                data-testid="filter-active-chats"
              >
                View Active
              </Button>
            </CardContent>
          </Card>

          <Card className={statusFilter === "closed" ? "border-primary" : ""}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Closed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-muted-foreground">
                {sessionCounts.closed || 0}
              </div>
              <Button
                variant={statusFilter === "closed" ? "default" : "ghost"}
                size="sm"
                className="mt-2 w-full"
                onClick={() => setStatusFilter("closed")}
                data-testid="filter-closed-chats"
              >
                View Closed
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sessions</SelectItem>
                    <SelectItem value="waiting">Waiting</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Badge variant="outline">
                  {filteredSessions.length} session{filteredSessions.length !== 1 ? 's' : ''}
                </Badge>
                {filteredSessions.length !== chatSessions.length && (
                  <Badge variant="secondary">
                    of {chatSessions.length} total
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Chat Sessions List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <MessageCircle className="w-5 h-5 mr-2" />
              Chat Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {sessionsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-4 text-muted-foreground">Loading chat sessions...</p>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <MessageCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">
                  {statusFilter === "all" ? "No chat sessions" : `No ${statusFilter} chat sessions`}
                </h3>
                <p className="text-sm">
                  {statusFilter === "all" 
                    ? "Chat sessions will appear here when customers start conversations"
                    : `No chat sessions with status "${statusFilter}" found`
                  }
                </p>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {filteredSessions.map((session) => (
                    <div
                      key={session.id}
                      className="flex items-start space-x-3 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => handleSessionClick(session)}
                      data-testid={`chat-session-${session.id}`}
                    >
                      <Avatar className="w-10 h-10">
                        <AvatarFallback>
                          {session.customerName?.charAt(0) || 'C'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-medium text-card-foreground">
                            {session.customerName || 'Anonymous Customer'}
                          </h4>
                          <div className="flex items-center space-x-2">
                            <Badge
                              variant="secondary"
                              className={getStatusColor(session.status)}
                            >
                              {session.status}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSessionClick(session);
                              }}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {session.customerEmail || 'No email provided'}
                        </p>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>Started {formatTime(session.startedAt)}</span>
                          </div>
                          {session.agentId && (
                            <div className="flex items-center space-x-1">
                              <Users className="w-3 h-3" />
                              <span>Assigned</span>
                            </div>
                          )}
                        </div>
                        {session.rating && (
                          <div className="mt-2 flex items-center space-x-1">
                            <span className="text-xs text-muted-foreground">Rating:</span>
                            <div className="flex">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <span
                                  key={i}
                                  className={`text-xs ${
                                    i < session.rating! ? 'text-chart-3' : 'text-muted-foreground'
                                  }`}
                                >
                                  ★
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Chat Widget */}
      {selectedSession && (
        <ChatWidget
          session={selectedSession}
          onClose={() => setSelectedSession(null)}
          onSessionClosed={() => {
            setSelectedSession(null);
            setIsChatMinimized(false);
          }}
          isMinimized={isChatMinimized}
          onToggleMinimize={() => setIsChatMinimized(!isChatMinimized)}
        />
      )}
    </MainLayout>
  );
}
