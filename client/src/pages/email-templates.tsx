import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Mail, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Eye,
  Zap,
  Settings,
  CheckCircle,
  AlertCircle,
  Copy,
  Clock
} from "lucide-react";
import { EmailTemplateEditor } from "@/components/email/EmailTemplateEditor";
import { EmailTriggersManager } from "@/components/email/EmailTriggersManager";

interface EmailTemplate {
  id: string;
  organizationId: string;
  name: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  triggerType: string;
  isActive: boolean;
  variables?: any;
  createdAt: string;
  updatedAt: string;
}

const triggerTypeLabels: Record<string, string> = {
  ticket_created: 'Ticket Created',
  ticket_updated: 'Ticket Updated',
  ticket_closed: 'Ticket Closed',
  ticket_assigned: 'Ticket Assigned',
  ticket_escalated: 'Ticket Escalated',
  welcome: 'Welcome Email',
  password_reset: 'Password Reset',
  notification: 'General Notification',
};

export default function EmailTemplates() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);

  const { data: templates = [], isLoading: templatesLoading, error } = useQuery({
    queryKey: ["/api/email/templates"],
    retry: false,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/email/templates/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email template deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/email/templates"] });
    },
    onError: (error: any) => {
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
        description: "Failed to delete email template",
        variant: "destructive",
      });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await apiRequest("PATCH", `/api/email/templates/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email/templates"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: "Failed to update template status",
        variant: "destructive",
      });
    },
  });

  // Redirect to home if not authenticated
  if (!isLoading && !isAuthenticated) {
    toast({
      title: "Unauthorized",
      description: "You are logged out. Logging in again...",
      variant: "destructive",
    });
    setTimeout(() => {
      window.location.href = "/api/login";
    }, 500);
    return null;
  }

  // Handle API errors
  if (error && isUnauthorizedError(error as Error)) {
    toast({
      title: "Unauthorized",
      description: "You are logged out. Logging in again...",
      variant: "destructive",
    });
    setTimeout(() => {
      window.location.href = "/api/login";
    }, 500);
    return null;
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading email templates...</p>
        </div>
      </div>
    );
  }

  const filteredTemplates = templates.filter((template: EmailTemplate) =>
    searchQuery === "" ||
    template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    template.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
    triggerTypeLabels[template.triggerType]?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeTemplates = templates.filter((t: EmailTemplate) => t.isActive).length;
  const totalTemplates = templates.length;

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this email template?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleToggleActive = (id: string, isActive: boolean) => {
    toggleActiveMutation.mutate({ id, isActive });
  };

  return (
    <MainLayout title="Email Templates" subtitle="Manage automated email communications">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        <Tabs defaultValue="templates" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Email Templates</h1>
              <p className="text-muted-foreground">Create and manage automated email communications</p>
            </div>
            
            <TabsList className="grid w-full grid-cols-2 max-w-md">
              <TabsTrigger value="templates" className="flex items-center">
                <Mail className="w-4 h-4 mr-2" />
                Templates
              </TabsTrigger>
              <TabsTrigger value="triggers" className="flex items-center">
                <Zap className="w-4 h-4 mr-2" />
                Triggers
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="templates" className="space-y-6">
            {/* Header Actions */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Email Templates</h2>
                <p className="text-muted-foreground">Create and manage email templates for automated communications</p>
              </div>
              
              <div className="flex items-center space-x-4">
                <EmailTemplateEditor
                  isOpen={isCreateDialogOpen}
                  onClose={() => setIsCreateDialogOpen(false)}
                  mode="create"
                />
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  New Template
                </Button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <Mail className="w-4 h-4 mr-2" />
                    Total Templates
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {totalTemplates}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {activeTemplates} active
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Active Templates
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {activeTemplates}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Ready to send emails
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center">
                    <Settings className="w-4 h-4 mr-2" />
                    Trigger Types
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-card-foreground">
                    {new Set(templates.map((t: EmailTemplate) => t.triggerType)).size}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Different trigger types
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Search */}
            <Card>
              <CardContent className="p-6">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search templates..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Templates List */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Mail className="w-5 h-5 mr-2" />
                  Email Templates
                  {filteredTemplates.length > 0 && (
                    <Badge variant="secondary" className="ml-2">
                      {filteredTemplates.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {templatesLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                    <p className="mt-4 text-muted-foreground">Loading email templates...</p>
                  </div>
                ) : filteredTemplates.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Mail className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <h3 className="text-lg font-medium mb-2">
                      {templates.length === 0 ? "No templates yet" : "No matching templates"}
                    </h3>
                    <p className="text-sm mb-4">
                      {templates.length === 0 
                        ? "Create your first email template to get started"
                        : "Try adjusting your search terms"
                      }
                    </p>
                    {templates.length === 0 && (
                      <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create First Template
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredTemplates.map((template: EmailTemplate) => (
                      <div
                        key={template.id}
                        className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex-1">
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-medium text-card-foreground">
                              {template.name}
                            </h4>
                            <div className="flex items-center space-x-2">
                              <Badge
                                variant={template.isActive ? "default" : "secondary"}
                                className="text-xs"
                              >
                                {template.isActive ? "Active" : "Inactive"}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {triggerTypeLabels[template.triggerType] || template.triggerType}
                              </Badge>
                              <div className="flex space-x-1">
                                <Button 
                                  variant="ghost" 
                                  size="sm"
                                  onClick={() => setEditingTemplate(template)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  className="text-destructive"
                                  onClick={() => handleDelete(template.id)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                          
                          <div className="mb-3">
                            <p className="text-sm text-muted-foreground mb-1">Subject:</p>
                            <p className="text-sm bg-background p-2 rounded border">
                              {template.subject}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <div className="flex items-center space-x-4">
                              <span>Created {new Date(template.createdAt).toLocaleDateString()}</span>
                              <span>Updated {new Date(template.updatedAt).toLocaleDateString()}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleToggleActive(template.id, !template.isActive)}
                              >
                                {template.isActive ? (
                                  <CheckCircle className="w-4 h-4 text-green-600" />
                                ) : (
                                  <AlertCircle className="w-4 h-4 text-gray-400" />
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="triggers" className="space-y-6">
            <EmailTriggersManager />
          </TabsContent>
        </Tabs>

        {editingTemplate && (
          <EmailTemplateEditor
            template={editingTemplate}
            isOpen={!!editingTemplate}
            onClose={() => setEditingTemplate(null)}
            mode="edit"
          />
        )}
      </div>
    </MainLayout>
  );
}
