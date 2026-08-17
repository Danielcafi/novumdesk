import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  Key, 
  Plus, 
  Copy, 
  Eye, 
  EyeOff,
  Trash2,
  Edit,
  CheckCircle,
  AlertCircle,
  Clock,
  Activity,
  Shield,
  ExternalLink
} from 'lucide-react';

const apiKeySchema = z.object({
  name: z.string().min(1, "Name is required").max(255, "Name too long"),
  permissions: z.array(z.string()).optional(),
  expiresAt: z.string().optional(),
});

type ApiKeyData = z.infer<typeof apiKeySchema>;

interface ApiKey {
  id: string;
  name: string;
  key?: string; // Only shown on creation
  permissions: string[];
  isActive: boolean;
  expiresAt?: string;
  lastUsedAt?: string;
  usageCount: number;
  createdAt: string;
}

const availablePermissions = [
  { value: 'tickets:read', label: 'Read Tickets', description: 'View tickets and ticket details' },
  { value: 'tickets:create', label: 'Create Tickets', description: 'Create new tickets' },
  { value: 'tickets:update', label: 'Update Tickets', description: 'Update ticket status and details' },
  { value: 'tickets:delete', label: 'Delete Tickets', description: 'Delete tickets' },
  { value: 'contact_forms:read', label: 'Read Contact Forms', description: 'View contact forms' },
  { value: 'contact_forms:create', label: 'Submit Contact Forms', description: 'Submit contact form data' },
  { value: 'contact_forms:update', label: 'Update Contact Forms', description: 'Update contact forms' },
  { value: 'contact_forms:delete', label: 'Delete Contact Forms', description: 'Delete contact forms' },
  { value: 'webhooks:read', label: 'Read Webhooks', description: 'View webhook configurations' },
  { value: 'webhooks:create', label: 'Create Webhooks', description: 'Create new webhooks' },
  { value: 'webhooks:update', label: 'Update Webhooks', description: 'Update webhook settings' },
  { value: 'webhooks:delete', label: 'Delete Webhooks', description: 'Delete webhooks' },
  { value: 'analytics:read', label: 'Read Analytics', description: 'View analytics and metrics' },
  { value: 'organization:read', label: 'Read Organization', description: 'View organization information' },
  { value: 'organization:update', label: 'Update Organization', description: 'Update organization settings' },
];

export function ApiKeyManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [createdApiKey, setCreatedApiKey] = useState<ApiKey | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);

  const { data: apiKeys = [], isLoading } = useQuery({
    queryKey: ['/api/v1/api-keys'],
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: async (data: ApiKeyData) => {
      return await apiRequest('POST', '/api/v1/api-keys', data);
    },
    onSuccess: (response) => {
      toast({
        title: "Success",
        description: "API key created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/v1/api-keys'] });
      setCreatedApiKey(response.data);
      setIsCreateDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create API key",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/v1/api-keys/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "API key deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/v1/api-keys'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete API key",
        variant: "destructive",
      });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return await apiRequest('PATCH', `/api/v1/api-keys/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/v1/api-keys'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update API key",
        variant: "destructive",
      });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "API key copied to clipboard",
    });
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString();
  };

  const isExpired = (expiresAt?: string) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  const getPermissionLabel = (permission: string) => {
    return availablePermissions.find(p => p.value === permission)?.label || permission;
  };

  if (isLoading) {
    return (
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
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">API Keys</h3>
          <p className="text-sm text-muted-foreground">
            Manage API keys for external integrations
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Create API Key
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New API Key</DialogTitle>
            </DialogHeader>
            <ApiKeyForm
              onSubmit={(data) => createMutation.mutate(data)}
              isLoading={createMutation.isPending}
              onCancel={() => setIsCreateDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {apiKeys.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Key className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">No API keys created</h3>
            <p className="text-muted-foreground mb-4">
              Create your first API key to start integrating with external services
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create First API Key
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {apiKeys.map((apiKey: ApiKey) => (
            <Card key={apiKey.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h4 className="font-medium">{apiKey.name}</h4>
                      <Badge variant={apiKey.isActive ? "default" : "secondary"}>
                        {apiKey.isActive ? "Active" : "Inactive"}
                      </Badge>
                      {isExpired(apiKey.expiresAt) && (
                        <Badge variant="destructive">
                          <AlertCircle className="w-3 h-3 mr-1" />
                          Expired
                        </Badge>
                      )}
                      {apiKey.expiresAt && !isExpired(apiKey.expiresAt) && (
                        <Badge variant="outline">
                          <Clock className="w-3 h-3 mr-1" />
                          Expires {formatDate(apiKey.expiresAt)}
                        </Badge>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-4">
                      <div>
                        <span className="font-medium text-muted-foreground">Permissions:</span>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {apiKey.permissions.slice(0, 3).map((permission) => (
                            <Badge key={permission} variant="outline" className="text-xs">
                              {getPermissionLabel(permission)}
                            </Badge>
                          ))}
                          {apiKey.permissions.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{apiKey.permissions.length - 3} more
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">Last Used:</span>
                        <p className="mt-1">{formatDate(apiKey.lastUsedAt)}</p>
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">Usage Count:</span>
                        <p className="mt-1">{apiKey.usageCount} requests</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Created {formatDate(apiKey.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={apiKey.isActive}
                      onCheckedChange={(checked) => 
                        toggleMutation.mutate({ id: apiKey.id, isActive: checked })
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this API key?')) {
                          deleteMutation.mutate(apiKey.id);
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* API Key Creation Success Dialog */}
      {createdApiKey && (
        <Dialog open={!!createdApiKey} onOpenChange={() => setCreatedApiKey(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center">
                <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
                API Key Created Successfully
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Important:</strong> This is the only time you'll see the API key. 
                  Make sure to copy it and store it securely.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <FormLabel>Your API Key</FormLabel>
                <div className="flex items-center space-x-2">
                  <Input
                    value={createdApiKey.key || ''}
                    type={showApiKey ? 'text' : 'password'}
                    readOnly
                    className="font-mono"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowApiKey(!showApiKey)}
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => copyToClipboard(createdApiKey.key || '')}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <FormLabel>Usage Example</FormLabel>
                <div className="bg-muted p-4 rounded-lg">
                  <code className="text-sm">
                    curl -H "Authorization: Bearer {createdApiKey.key}" \<br />
                    &nbsp;&nbsp;&nbsp;&nbsp;-H "Content-Type: application/json" \<br />
                    &nbsp;&nbsp;&nbsp;&nbsp;https://your-domain.com/api/v1/tickets
                  </code>
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => setCreatedApiKey(null)}>
                  I've Saved My API Key
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

interface ApiKeyFormProps {
  onSubmit: (data: ApiKeyData) => void;
  isLoading: boolean;
  onCancel: () => void;
}

function ApiKeyForm({ onSubmit, isLoading, onCancel }: ApiKeyFormProps) {
  const form = useForm<ApiKeyData>({
    resolver: zodResolver(apiKeySchema),
    defaultValues: {
      name: '',
      permissions: [],
      expiresAt: '',
    },
  });

  const selectedPermissions = form.watch('permissions') || [];

  const togglePermission = (permission: string) => {
    const current = selectedPermissions;
    const updated = current.includes(permission)
      ? current.filter(p => p !== permission)
      : [...current, permission];
    form.setValue('permissions', updated);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>API Key Name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., My Integration API Key"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                A descriptive name to identify this API key
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-4">
          <FormLabel>Permissions</FormLabel>
          <FormDescription>
            Select the permissions this API key should have
          </FormDescription>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availablePermissions.map((permission) => (
              <Card 
                key={permission.value} 
                className={`cursor-pointer transition-colors ${
                  selectedPermissions.includes(permission.value) 
                    ? 'ring-2 ring-primary bg-primary/5' 
                    : 'hover:bg-muted/50'
                }`}
                onClick={() => togglePermission(permission.value)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start space-x-3">
                    <input
                      type="checkbox"
                      checked={selectedPermissions.includes(permission.value)}
                      onChange={() => togglePermission(permission.value)}
                      className="mt-1"
                    />
                    <div>
                      <h4 className="font-medium text-sm">{permission.label}</h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {permission.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <FormField
          control={form.control}
          name="expiresAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Expiration Date (Optional)</FormLabel>
              <FormControl>
                <Input
                  type="datetime-local"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Leave empty for no expiration
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Alert>
          <Shield className="h-4 w-4" />
          <AlertDescription>
            <strong>Security Note:</strong> API keys provide access to your organization's data. 
            Only grant the minimum permissions necessary for your integration.
          </AlertDescription>
        </Alert>

        <div className="flex justify-end space-x-4">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Creating...' : 'Create API Key'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
