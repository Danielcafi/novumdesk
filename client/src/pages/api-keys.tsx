import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ApiKeyManager } from '@/components/api/ApiKeyManager';
import { 
  Key, 
  Webhook, 
  BookOpen, 
  ExternalLink,
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle,
  Code,
  Zap
} from "lucide-react";

interface Webhook {
  id: string;
  name: string;
  url: string;
  events: string[];
  isActive: boolean;
  lastTriggeredAt?: string;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  retryCount: number;
  createdAt: string;
}

export default function ApiKeys() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("api-keys");

  const { data: webhooks = [], isLoading: webhooksLoading } = useQuery({
    queryKey: ['/api/v1/webhooks'],
    retry: false,
  });

  const deleteWebhookMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/v1/webhooks/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Webhook deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/v1/webhooks'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete webhook",
        variant: "destructive",
      });
    },
  });

  const toggleWebhookMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return await apiRequest('PATCH', `/api/v1/webhooks/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/v1/webhooks'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update webhook",
        variant: "destructive",
      });
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('POST', `/api/v1/webhooks/${id}/test`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Test webhook sent successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to test webhook",
        variant: "destructive",
      });
    },
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString();
  };

  const getWebhookStatus = (webhook: Webhook) => {
    if (!webhook.isActive) return { status: 'inactive', color: 'secondary' };
    if (webhook.lastFailureAt && (!webhook.lastSuccessAt || new Date(webhook.lastFailureAt) > new Date(webhook.lastSuccessAt))) {
      return { status: 'error', color: 'destructive' };
    }
    if (webhook.lastSuccessAt) return { status: 'active', color: 'default' };
    return { status: 'pending', color: 'outline' };
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-4">API & Integrations</h1>
            <p className="text-xl text-muted-foreground">
              Manage API keys and webhooks for external integrations
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="api-keys" className="flex items-center">
                <Key className="w-4 h-4 mr-2" />
                API Keys
              </TabsTrigger>
              <TabsTrigger value="webhooks" className="flex items-center">
                <Webhook className="w-4 h-4 mr-2" />
                Webhooks
              </TabsTrigger>
              <TabsTrigger value="docs" className="flex items-center">
                <BookOpen className="w-4 h-4 mr-2" />
                Documentation
              </TabsTrigger>
            </TabsList>

            <TabsContent value="api-keys" className="space-y-6">
              <ApiKeyManager />
            </TabsContent>

            <TabsContent value="webhooks" className="space-y-6">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">Webhooks</h3>
                    <p className="text-sm text-muted-foreground">
                      Configure webhooks to receive real-time notifications
                    </p>
                  </div>
                  <Button>
                    <Webhook className="w-4 h-4 mr-2" />
                    Create Webhook
                  </Button>
                </div>

                {webhooksLoading ? (
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <Card key={i}>
                        <CardContent className="p-6">
                          <div className="animate-pulse space-y-3">
                            <div className="h-4 bg-muted rounded w-3/4"></div>
                            <div className="h-3 bg-muted rounded w-1/2"></div>
                            <div className="h-3 bg-muted rounded w-2/3"></div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : webhooks.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center">
                      <Webhook className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-medium mb-2">No webhooks configured</h3>
                      <p className="text-muted-foreground mb-4">
                        Create webhooks to receive real-time notifications when events occur
                      </p>
                      <Button>
                        <Webhook className="w-4 h-4 mr-2" />
                        Create First Webhook
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-4">
                    {webhooks.map((webhook: Webhook) => {
                      const status = getWebhookStatus(webhook);
                      return (
                        <Card key={webhook.id}>
                          <CardContent className="p-6">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center space-x-3 mb-2">
                                  <h4 className="font-medium">{webhook.name}</h4>
                                  <Badge variant={status.color as any}>
                                    {status.status}
                                  </Badge>
                                  {webhook.retryCount > 0 && (
                                    <Badge variant="outline">
                                      <AlertTriangle className="w-3 h-3 mr-1" />
                                      {webhook.retryCount} retries
                                    </Badge>
                                  )}
                                </div>
                                
                                <div className="space-y-2 text-sm mb-4">
                                  <div>
                                    <span className="font-medium text-muted-foreground">URL:</span>
                                    <code className="ml-2 text-xs bg-muted px-2 py-1 rounded">
                                      {webhook.url}
                                    </code>
                                  </div>
                                  <div>
                                    <span className="font-medium text-muted-foreground">Events:</span>
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {webhook.events.slice(0, 3).map((event) => (
                                        <Badge key={event} variant="outline" className="text-xs">
                                          {event}
                                        </Badge>
                                      ))}
                                      {webhook.events.length > 3 && (
                                        <Badge variant="outline" className="text-xs">
                                          +{webhook.events.length - 3} more
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                      <span className="font-medium text-muted-foreground">Last Triggered:</span>
                                      <p className="mt-1">{formatDate(webhook.lastTriggeredAt)}</p>
                                    </div>
                                    <div>
                                      <span className="font-medium text-muted-foreground">Last Success:</span>
                                      <p className="mt-1">{formatDate(webhook.lastSuccessAt)}</p>
                                    </div>
                                    <div>
                                      <span className="font-medium text-muted-foreground">Last Failure:</span>
                                      <p className="mt-1">{formatDate(webhook.lastFailureAt)}</p>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                  <span>Created {formatDate(webhook.createdAt)}</span>
                                </div>
                              </div>

                              <div className="flex items-center space-x-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => testWebhookMutation.mutate(webhook.id)}
                                  disabled={testWebhookMutation.isPending}
                                >
                                  <Zap className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    if (confirm('Are you sure you want to delete this webhook?')) {
                                      deleteWebhookMutation.mutate(webhook.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}

                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Security:</strong> Webhook payloads are signed with HMAC-SHA256. 
                    Always verify the signature using your webhook secret to ensure authenticity.
                  </AlertDescription>
                </Alert>
              </div>
            </TabsContent>

            <TabsContent value="docs" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <BookOpen className="w-5 h-5 mr-2" />
                      API Documentation
                    </CardTitle>
                    <CardDescription>
                      Complete API reference with examples
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => window.open('/api-docs', '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View Docs
                    </Button>
                  </CardContent>
                </Card>

                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Code className="w-5 h-5 mr-2" />
                      Code Examples
                    </CardTitle>
                    <CardDescription>
                      Integration examples for popular languages
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => window.open('/api-docs#examples', '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View Examples
                    </Button>
                  </CardContent>
                </Card>

                <Card className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Webhook className="w-5 h-5 mr-2" />
                      Webhook Guide
                    </CardTitle>
                    <CardDescription>
                      Learn how to set up and verify webhooks
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button 
                      variant="outline" 
                      className="w-full"
                      onClick={() => window.open('/api-docs#webhooks', '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      View Guide
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Quick Start:</strong> Create an API key with the necessary permissions, 
                  then use it to make requests to our REST API. Check the documentation for 
                  detailed examples and best practices.
                </AlertDescription>
              </Alert>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
