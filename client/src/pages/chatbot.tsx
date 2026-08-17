import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bot, Plus, Search, MessageCircle, TrendingUp, Edit, Trash2, BarChart3, Brain, Upload, Download, Settings } from "lucide-react";
import { ChatbotQueryEditor } from "@/components/chatbot/ChatbotQueryEditor";
import { ChatbotBulkManager } from "@/components/chatbot/ChatbotBulkManager";
import { ChatbotAnalytics } from "@/components/chatbot/ChatbotAnalytics";
import { ChatbotSuggestions } from "@/components/chatbot/ChatbotSuggestions";

const chatbotQuerySchema = z.object({
  query: z.string().min(1, "Query is required"),
  response: z.string().min(1, "Response is required"),
  keywords: z.string().optional(),
  isActive: z.boolean().default(true),
});

type ChatbotQueryData = z.infer<typeof chatbotQuerySchema>;

interface ChatbotQuery {
  id: string;
  organizationId: string;
  query: string;
  response: string;
  keywords?: string[];
  useCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function Chatbot() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [testQuery, setTestQuery] = useState("");
  const [testResponse, setTestResponse] = useState("");
  const [isTestingBot, setIsTestingBot] = useState(false);
  const [editingQuery, setEditingQuery] = useState<ChatbotQuery | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [deletingQuery, setDeletingQuery] = useState<ChatbotQuery | null>(null);

  const form = useForm<ChatbotQueryData>({
    resolver: zodResolver(chatbotQuerySchema),
    defaultValues: {
      query: "",
      response: "",
      keywords: "",
      isActive: true,
    },
  });

  const { data: chatbotQueries = [], isLoading: queriesLoading, error } = useQuery({
    queryKey: ["/api/chatbot/queries"],
    retry: false,
  });

  const createQueryMutation = useMutation({
    mutationFn: async (data: ChatbotQueryData) => {
      const payload = {
        ...data,
        keywords: data.keywords ? data.keywords.split(',').map(k => k.trim()) : [],
      };
      await apiRequest("POST", "/api/chatbot/queries", payload);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Chatbot query created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/queries"] });
      setIsCreateDialogOpen(false);
      form.reset();
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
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
      toast({
        title: "Error",
        description: "Failed to create chatbot query",
        variant: "destructive",
      });
    },
  });

  const updateQueryMutation = useMutation({
    mutationFn: async (data: ChatbotQueryData & { id: string }) => {
      const payload = {
        ...data,
        keywords: data.keywords ? data.keywords.split(',').map(k => k.trim()) : [],
      };
      await apiRequest("PATCH", `/api/chatbot/queries/${data.id}`, payload);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Chatbot query updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/queries"] });
      setIsEditDialogOpen(false);
      setEditingQuery(null);
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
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
      toast({
        title: "Error",
        description: "Failed to update chatbot query",
        variant: "destructive",
      });
    },
  });

  const deleteQueryMutation = useMutation({
    mutationFn: async (queryId: string) => {
      await apiRequest("DELETE", `/api/chatbot/queries/${queryId}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Chatbot query deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/queries"] });
      setDeletingQuery(null);
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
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
      toast({
        title: "Error",
        description: "Failed to delete chatbot query",
        variant: "destructive",
      });
    },
  });

  const testBotMutation = useMutation({
    mutationFn: async (query: string) => {
      // Get organization ID from user data
      const organizationId = user?.organizations?.[0]?.organizationId || 'demo';
      const response = await apiRequest("POST", "/api/chatbot/query", {
        query,
        organizationId,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setTestResponse(data.response);
    },
    onError: (error) => {
      setTestResponse("Error occurred while testing the chatbot.");
      console.error("Chatbot test error:", error);
    },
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
          <p className="mt-4 text-muted-foreground">Loading chatbot...</p>
        </div>
      </div>
    );
  }

  const filteredQueries = chatbotQueries.filter(query =>
    searchQuery === "" ||
    query.query.toLowerCase().includes(searchQuery.toLowerCase()) ||
    query.response.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (query.keywords && query.keywords.some(keyword => 
      keyword.toLowerCase().includes(searchQuery.toLowerCase())
    ))
  );

  const onSubmit = (data: ChatbotQueryData) => {
    createQueryMutation.mutate(data);
  };

  const handleTestBot = () => {
    if (!testQuery.trim()) return;
    setIsTestingBot(true);
    testBotMutation.mutate(testQuery.trim());
    setTimeout(() => setIsTestingBot(false), 1000);
  };

  const handleEditQuery = (query: ChatbotQuery) => {
    setEditingQuery(query);
    setIsEditDialogOpen(true);
  };

  const handleDeleteQuery = (query: ChatbotQuery) => {
    setDeletingQuery(query);
  };

  const confirmDeleteQuery = () => {
    if (deletingQuery) {
      deleteQueryMutation.mutate(deletingQuery.id);
    }
  };

  const totalUseCount = chatbotQueries.reduce((sum, query) => sum + query.useCount, 0);
  const activeQueries = chatbotQueries.filter(q => q.isActive).length;

  return (
    <MainLayout title="Chatbot" subtitle="Manage automated responses and queries">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        <Tabs defaultValue="queries" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Chatbot Training</h1>
              <p className="text-muted-foreground">Train and optimize your AI chatbot</p>
            </div>
            
            <TabsList className="grid w-full grid-cols-2 max-w-md">
              <TabsTrigger value="queries" className="flex items-center">
                <MessageCircle className="w-4 h-4 mr-2" />
                Queries
              </TabsTrigger>
              <TabsTrigger value="bulk" className="flex items-center">
                <Upload className="w-4 h-4 mr-2" />
                Bulk
              </TabsTrigger>
              {/* Hidden tabs - Analytics, AI Tips, Settings */}
              {/* <TabsTrigger value="analytics" className="flex items-center">
                <BarChart3 className="w-4 h-4 mr-2" />
                Analytics
              </TabsTrigger>
              <TabsTrigger value="suggestions" className="flex items-center">
                <Brain className="w-4 h-4 mr-2" />
                AI Tips
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex items-center">
                <Settings className="w-4 h-4 mr-2" />
                Settings
              </TabsTrigger> */}
            </TabsList>
          </div>

          <TabsContent value="queries" className="space-y-6">
            {/* Header Actions */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Query Management</h2>
                <p className="text-muted-foreground">Create and manage chatbot responses</p>
              </div>
              
              <div className="flex items-center space-x-4">
                <ChatbotBulkManager />
                <ChatbotQueryEditor
                  isOpen={isCreateDialogOpen}
                  onClose={() => setIsCreateDialogOpen(false)}
                  mode="create"
                />
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Query
                </Button>
              </div>
            </div>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <Bot className="w-4 h-4 mr-2" />
                    Total Queries
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {chatbotQueries.length}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {activeQueries} active
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Total Interactions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {totalUseCount}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Chatbot interactions
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <BarChart3 className="w-4 h-4 mr-2" />
                    Success Rate
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {totalUseCount > 0 ? Math.round((activeQueries / chatbotQueries.length) * 100) : 0}%
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Query match rate
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <Bot className="w-4 h-4 mr-2" />
                    Test Chatbot
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Input
                    placeholder="Ask the chatbot a question..."
                    value={testQuery}
                    onChange={(e) => setTestQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTestBot()}
                    className="text-sm"
                  />
                  <Button
                    onClick={handleTestBot}
                    disabled={!testQuery.trim() || isTestingBot}
                    size="sm"
                    className="w-full"
                  >
                    {isTestingBot ? "Testing..." : "Test Response"}
                  </Button>
                  {testResponse && (
                    <div className="p-2 bg-muted/30 rounded text-xs">
                      <strong>Response:</strong> {testResponse}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Search */}
            <Card>
              <CardContent className="p-6">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search queries and responses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Queries List */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Bot className="w-5 h-5 mr-2" />
                  Chatbot Queries
                  {filteredQueries.length > 0 && (
                    <Badge variant="secondary" className="ml-2">
                      {filteredQueries.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {queriesLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                    <p className="mt-4 text-muted-foreground">Loading chatbot queries...</p>
                  </div>
                ) : filteredQueries.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Bot className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-medium mb-2">
                      {chatbotQueries.length === 0 ? "No queries yet" : "No matching queries"}
                    </h3>
                    <p className="text-sm mb-4">
                      {chatbotQueries.length === 0 
                        ? "Add your first chatbot query to get started"
                        : "Try adjusting your search terms"
                      }
                    </p>
                    {chatbotQueries.length === 0 && (
                      <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create First Query
                      </Button>
                    )}
                  </div>
                ) : (
                  <ScrollArea className="h-96">
                    <div className="space-y-4">
                      {filteredQueries
                        .sort((a, b) => b.useCount - a.useCount)
                        .map((query) => (
                        <div
                          key={query.id}
                          className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          <div className="flex-1">
                            <div className="flex items-start justify-between mb-2">
                              <h4 className="font-medium text-card-foreground">
                                {query.query}
                              </h4>
                              <div className="flex items-center space-x-2">
                                <Badge
                                  variant={query.isActive ? "default" : "secondary"}
                                  className="text-xs"
                                >
                                  {query.isActive ? "Active" : "Inactive"}
                                </Badge>
                                {query.useCount > 0 && (
                                  <Badge variant="outline" className="text-xs">
                                    <TrendingUp className="w-3 h-3 mr-1" />
                                    {query.useCount} uses
                                  </Badge>
                                )}
                                <div className="flex space-x-1">
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => handleEditQuery(query)}
                                  >
                                    <Edit className="w-4 h-4" />
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    className="text-destructive"
                                    onClick={() => handleDeleteQuery(query)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                            <div className="mb-3">
                              <p className="text-sm text-muted-foreground mb-1">Response:</p>
                              <p className="text-sm bg-background p-2 rounded border">
                                {query.response}
                              </p>
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <div className="flex items-center space-x-4">
                                {query.keywords && query.keywords.length > 0 && (
                                  <div className="flex items-center space-x-1">
                                    <span>Keywords:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {query.keywords.slice(0, 3).map((keyword, index) => (
                                        <Badge key={index} variant="outline" className="text-xs">
                                          {keyword}
                                        </Badge>
                                      ))}
                                      {query.keywords.length > 3 && (
                                        <Badge variant="outline" className="text-xs">
                                          +{query.keywords.length - 3}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                              <span>
                                Updated {new Date(query.updatedAt).toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Hidden tabs content - Analytics, AI Tips */}
          {/* <TabsContent value="analytics" className="space-y-6">
            <ChatbotAnalytics />
          </TabsContent>

          <TabsContent value="suggestions" className="space-y-6">
            <ChatbotSuggestions />
          </TabsContent> */}

          <TabsContent value="bulk" className="space-y-6">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold">Bulk Operations</h2>
                <p className="text-muted-foreground">Import and export chatbot queries in bulk</p>
              </div>
              <ChatbotBulkManager />
            </div>
          </TabsContent>

          {/* Hidden tab content - Settings */}
          {/* <TabsContent value="settings" className="space-y-6">
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold">Chatbot Settings</h2>
                <p className="text-muted-foreground">Configure your chatbot behavior and preferences</p>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>General Settings</CardTitle>
                  <CardDescription>
                    Configure how your chatbot behaves and responds
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center py-8 text-muted-foreground">
                    <Settings className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-medium mb-2">Settings Coming Soon</h3>
                    <p className="text-sm">
                      Advanced chatbot configuration options will be available here
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent> */}
        </Tabs>

        {/* Edit Query Dialog */}
        <ChatbotQueryEditor
          query={editingQuery || undefined}
          isOpen={isEditDialogOpen}
          onClose={() => {
            setIsEditDialogOpen(false);
            setEditingQuery(null);
          }}
          mode="edit"
        />

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deletingQuery} onOpenChange={() => setDeletingQuery(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Chatbot Query</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this chatbot query? This action cannot be undone.
                {deletingQuery && (
                  <div className="mt-2 p-3 bg-muted/30 rounded-lg">
                    <p className="font-medium">{deletingQuery.query}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {deletingQuery.useCount} uses
                    </p>
                  </div>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDeleteQuery}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleteQueryMutation.isPending}
              >
                {deleteQueryMutation.isPending ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </MainLayout>
  );
}
