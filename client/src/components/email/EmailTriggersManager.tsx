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
  Zap, 
  Plus, 
  Settings, 
  Clock, 
  Users, 
  Target,
  CheckCircle,
  AlertCircle,
  Info,
  Edit,
  Trash2,
  Mail
} from 'lucide-react';

const emailTriggerSchema = z.object({
  triggerType: z.string().min(1, "Trigger type is required"),
  isEnabled: z.boolean().default(true),
  templateId: z.string().min(1, "Template is required"),
  conditions: z.object({
    ticketPriority: z.array(z.string()).optional(),
    ticketCategory: z.array(z.string()).optional(),
    ticketStatus: z.array(z.string()).optional(),
  }).optional(),
  recipients: z.object({
    customer: z.boolean().default(true),
    agent: z.boolean().default(false),
    admin: z.boolean().default(false),
    customEmails: z.array(z.string()).optional(),
  }).optional(),
  delayMinutes: z.number().min(0).default(0),
});

type EmailTriggerData = z.infer<typeof emailTriggerSchema>;

interface EmailTrigger {
  id: string;
  organizationId: string;
  triggerType: string;
  isEnabled: boolean;
  templateId: string;
  conditions?: any;
  recipients?: any;
  delayMinutes: number;
  createdAt: string;
  updatedAt: string;
  template?: {
    id: string;
    name: string;
    subject: string;
  };
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  triggerType: string;
  isActive: boolean;
}

const triggerTypes = [
  { value: 'ticket_created', label: 'Ticket Created', description: 'When a new ticket is created' },
  { value: 'ticket_updated', label: 'Ticket Updated', description: 'When a ticket is updated' },
  { value: 'ticket_closed', label: 'Ticket Closed', description: 'When a ticket is closed' },
  { value: 'ticket_assigned', label: 'Ticket Assigned', description: 'When a ticket is assigned to an agent' },
  { value: 'ticket_escalated', label: 'Ticket Escalated', description: 'When a ticket is escalated' },
  { value: 'welcome', label: 'Welcome Email', description: 'Welcome email for new users' },
  { value: 'password_reset', label: 'Password Reset', description: 'Password reset instructions' },
  { value: 'notification', label: 'General Notification', description: 'General notifications' },
];

const priorityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

const statusOptions = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'pending', label: 'Pending' },
  { value: 'closed', label: 'Closed' },
];

export function EmailTriggersManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingTrigger, setEditingTrigger] = useState<EmailTrigger | null>(null);

  const { data: triggers = [], isLoading: triggersLoading } = useQuery({
    queryKey: ['/api/email/triggers'],
    retry: false,
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['/api/email/templates'],
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: async (data: EmailTriggerData) => {
      return await apiRequest('POST', '/api/email/triggers', data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email trigger created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/email/triggers'] });
      setIsCreateDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create email trigger",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EmailTriggerData> }) => {
      return await apiRequest('PATCH', `/api/email/triggers/${id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email trigger updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/email/triggers'] });
      setEditingTrigger(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update email trigger",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/email/triggers/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email trigger deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/email/triggers'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete email trigger",
        variant: "destructive",
      });
    },
  });

  const toggleTriggerMutation = useMutation({
    mutationFn: async ({ id, isEnabled }: { id: string; isEnabled: boolean }) => {
      return await apiRequest('PATCH', `/api/email/triggers/${id}`, { isEnabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email/triggers'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update trigger",
        variant: "destructive",
      });
    },
  });

  const getTriggerTypeLabel = (triggerType: string) => {
    return triggerTypes.find(t => t.value === triggerType)?.label || triggerType;
  };

  const getTriggerTypeDescription = (triggerType: string) => {
    return triggerTypes.find(t => t.value === triggerType)?.description || '';
  };

  const getTemplatesForTrigger = (triggerType: string) => {
    return templates.filter((template: EmailTemplate) => 
      template.triggerType === triggerType && template.isActive
    );
  };

  const getRecipientsText = (recipients: any) => {
    if (!recipients) return 'Customer';
    
    const recipientTypes = [];
    if (recipients.customer) recipientTypes.push('Customer');
    if (recipients.agent) recipientTypes.push('Agent');
    if (recipients.admin) recipientTypes.push('Admin');
    if (recipients.customEmails?.length > 0) {
      recipientTypes.push(`${recipients.customEmails.length} custom email(s)`);
    }
    
    return recipientTypes.join(', ') || 'None';
  };

  const getConditionsText = (conditions: any) => {
    if (!conditions) return 'No conditions';
    
    const conditionParts = [];
    if (conditions.ticketPriority?.length > 0) {
      conditionParts.push(`Priority: ${conditions.ticketPriority.join(', ')}`);
    }
    if (conditions.ticketCategory?.length > 0) {
      conditionParts.push(`Category: ${conditions.ticketCategory.join(', ')}`);
    }
    if (conditions.ticketStatus?.length > 0) {
      conditionParts.push(`Status: ${conditions.ticketStatus.join(', ')}`);
    }
    
    return conditionParts.length > 0 ? conditionParts.join(' | ') : 'No conditions';
  };

  if (triggersLoading) {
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
          <h3 className="text-lg font-semibold">Email Triggers</h3>
          <p className="text-sm text-muted-foreground">
            Configure when and how emails are sent automatically
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Create Trigger
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Email Trigger</DialogTitle>
            </DialogHeader>
            <EmailTriggerForm
              templates={templates}
              onSubmit={(data) => createMutation.mutate(data)}
              isLoading={createMutation.isPending}
              onCancel={() => setIsCreateDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      {triggers.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Zap className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">No email triggers configured</h3>
            <p className="text-muted-foreground mb-4">
              Create your first email trigger to start sending automated emails
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create First Trigger
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {triggers.map((trigger: EmailTrigger) => (
            <Card key={trigger.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h4 className="font-medium">{getTriggerTypeLabel(trigger.triggerType)}</h4>
                      <Badge variant={trigger.isEnabled ? "default" : "secondary"}>
                        {trigger.isEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                      {trigger.delayMinutes > 0 && (
                        <Badge variant="outline">
                          <Clock className="w-3 h-3 mr-1" />
                          {trigger.delayMinutes}m delay
                        </Badge>
                      )}
                    </div>
                    
                    <p className="text-sm text-muted-foreground mb-3">
                      {getTriggerTypeDescription(trigger.triggerType)}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-muted-foreground">Template:</span>
                        <p className="mt-1">{trigger.template?.name || 'No template'}</p>
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">Recipients:</span>
                        <p className="mt-1">{getRecipientsText(trigger.recipients)}</p>
                      </div>
                      <div>
                        <span className="font-medium text-muted-foreground">Conditions:</span>
                        <p className="mt-1">{getConditionsText(trigger.conditions)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      checked={trigger.isEnabled}
                      onCheckedChange={(checked) => 
                        toggleTriggerMutation.mutate({ id: trigger.id, isEnabled: checked })
                      }
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingTrigger(trigger)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this trigger?')) {
                          deleteMutation.mutate(trigger.id);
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

      {editingTrigger && (
        <Dialog open={!!editingTrigger} onOpenChange={() => setEditingTrigger(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Edit Email Trigger</DialogTitle>
            </DialogHeader>
            <EmailTriggerForm
              templates={templates}
              trigger={editingTrigger}
              onSubmit={(data) => updateMutation.mutate({ id: editingTrigger.id, data })}
              isLoading={updateMutation.isPending}
              onCancel={() => setEditingTrigger(null)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

interface EmailTriggerFormProps {
  templates: EmailTemplate[];
  trigger?: EmailTrigger;
  onSubmit: (data: EmailTriggerData) => void;
  isLoading: boolean;
  onCancel: () => void;
}

function EmailTriggerForm({ templates, trigger, onSubmit, isLoading, onCancel }: EmailTriggerFormProps) {
  const form = useForm<EmailTriggerData>({
    resolver: zodResolver(emailTriggerSchema),
    defaultValues: {
      triggerType: trigger?.triggerType || '',
      isEnabled: trigger?.isEnabled ?? true,
      templateId: trigger?.templateId || '',
      conditions: trigger?.conditions || {},
      recipients: trigger?.recipients || { customer: true, agent: false, admin: false },
      delayMinutes: trigger?.delayMinutes || 0,
    },
  });

  const selectedTriggerType = form.watch('triggerType');
  const availableTemplates = getTemplatesForTrigger(selectedTriggerType);

  function getTemplatesForTrigger(triggerType: string) {
    return templates.filter(template => 
      template.triggerType === triggerType && template.isActive
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Tabs defaultValue="basic" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="basic">Basic</TabsTrigger>
            <TabsTrigger value="conditions">Conditions</TabsTrigger>
            <TabsTrigger value="recipients">Recipients</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4">
            <FormField
              control={form.control}
              name="triggerType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Trigger Type</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select trigger type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {triggerTypes.map((trigger) => (
                        <SelectItem key={trigger.value} value={trigger.value}>
                          <div>
                            <div className="font-medium">{trigger.label}</div>
                            <div className="text-sm text-muted-foreground">{trigger.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="templateId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Template</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select template" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          <div>
                            <div className="font-medium">{template.name}</div>
                            <div className="text-sm text-muted-foreground">{template.subject}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {availableTemplates.length === 0 && selectedTriggerType && 
                      "No templates available for this trigger type. Create a template first."
                    }
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="delayMinutes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delay (minutes)</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      {...field}
                      onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                    />
                  </FormControl>
                  <FormDescription>
                    Delay before sending the email (0 = immediate)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="isEnabled"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Enabled</FormLabel>
                    <FormDescription>
                      Enable this email trigger
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </TabsContent>

          <TabsContent value="conditions" className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                Configure conditions for when this trigger should fire. Leave empty to trigger for all events.
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div>
                <FormLabel>Ticket Priority</FormLabel>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {priorityOptions.map((priority) => (
                    <label key={priority.value} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={form.watch('conditions.ticketPriority')?.includes(priority.value) || false}
                        onChange={(e) => {
                          const current = form.getValues('conditions.ticketPriority') || [];
                          const updated = e.target.checked
                            ? [...current, priority.value]
                            : current.filter((p: string) => p !== priority.value);
                          form.setValue('conditions.ticketPriority', updated);
                        }}
                      />
                      <span className="text-sm">{priority.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <FormLabel>Ticket Status</FormLabel>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {statusOptions.map((status) => (
                    <label key={status.value} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={form.watch('conditions.ticketStatus')?.includes(status.value) || false}
                        onChange={(e) => {
                          const current = form.getValues('conditions.ticketStatus') || [];
                          const updated = e.target.checked
                            ? [...current, status.value]
                            : current.filter((s: string) => s !== status.value);
                          form.setValue('conditions.ticketStatus', updated);
                        }}
                      />
                      <span className="text-sm">{status.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="recipients" className="space-y-4">
            <div className="space-y-4">
              <FormLabel>Who should receive this email?</FormLabel>
              
              <div className="space-y-3">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={form.watch('recipients.customer') || false}
                    onChange={(e) => form.setValue('recipients.customer', e.target.checked)}
                  />
                  <Users className="w-4 h-4" />
                  <span>Customer (ticket creator)</span>
                </label>

                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={form.watch('recipients.agent') || false}
                    onChange={(e) => form.setValue('recipients.agent', e.target.checked)}
                  />
                  <Users className="w-4 h-4" />
                  <span>Assigned Agent</span>
                </label>

                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={form.watch('recipients.admin') || false}
                    onChange={(e) => form.setValue('recipients.admin', e.target.checked)}
                  />
                  <Users className="w-4 h-4" />
                  <span>Organization Admins</span>
                </label>
              </div>

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  At least one recipient type must be selected for the trigger to work.
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>
        </Tabs>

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
            {isLoading ? 'Saving...' : trigger ? 'Update Trigger' : 'Create Trigger'}
          </Button>
        </div>
      </form>
    </Form>
  );
}
