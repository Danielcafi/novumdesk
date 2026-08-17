import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Mail, 
  Eye, 
  Code, 
  Palette, 
  Settings,
  CheckCircle,
  AlertCircle,
  Info,
  Copy,
  Zap,
  Target
} from 'lucide-react';

const emailTemplateSchema = z.object({
  name: z.string().min(1, "Template name is required").max(255, "Name too long"),
  subject: z.string().min(1, "Subject is required").max(500, "Subject too long"),
  htmlContent: z.string().min(1, "HTML content is required"),
  textContent: z.string().optional(),
  triggerType: z.string().min(1, "Trigger type is required"),
  isActive: z.boolean().default(true),
});

type EmailTemplateData = z.infer<typeof emailTemplateSchema>;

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

interface EmailTemplateEditorProps {
  template?: EmailTemplate;
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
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

const templateVariables = {
  ticket_created: [
    { name: '{{ticketNumber}}', description: 'Ticket number' },
    { name: '{{ticketSubject}}', description: 'Ticket subject' },
    { name: '{{ticketMessage}}', description: 'Ticket message' },
    { name: '{{customerName}}', description: 'Customer name' },
    { name: '{{customerEmail}}', description: 'Customer email' },
    { name: '{{organizationName}}', description: 'Organization name' },
    { name: '{{organizationLogo}}', description: 'Organization logo URL' },
    { name: '{{ticketUrl}}', description: 'Direct link to ticket' },
  ],
  ticket_updated: [
    { name: '{{ticketNumber}}', description: 'Ticket number' },
    { name: '{{ticketSubject}}', description: 'Ticket subject' },
    { name: '{{updateMessage}}', description: 'Update message' },
    { name: '{{agentName}}', description: 'Agent name' },
    { name: '{{customerName}}', description: 'Customer name' },
    { name: '{{organizationName}}', description: 'Organization name' },
    { name: '{{ticketUrl}}', description: 'Direct link to ticket' },
  ],
  ticket_closed: [
    { name: '{{ticketNumber}}', description: 'Ticket number' },
    { name: '{{ticketSubject}}', description: 'Ticket subject' },
    { name: '{{resolutionMessage}}', description: 'Resolution message' },
    { name: '{{agentName}}', description: 'Agent name' },
    { name: '{{customerName}}', description: 'Customer name' },
    { name: '{{organizationName}}', description: 'Organization name' },
  ],
  default: [
    { name: '{{organizationName}}', description: 'Organization name' },
    { name: '{{organizationLogo}}', description: 'Organization logo URL' },
    { name: '{{userName}}', description: 'User name' },
    { name: '{{userEmail}}', description: 'User email' },
  ]
};

const defaultTemplates = {
  ticket_created: {
    subject: '[{{ticketNumber}}] Your support ticket has been created',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h2 style="color: #333; margin-top: 0;">New Ticket Created</h2>
          <p>Hello {{customerName}},</p>
          <p>A new support ticket has been created for {{organizationName}}:</p>
          
          <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Ticket #:</strong> {{ticketNumber}}</p>
            <p><strong>Subject:</strong> {{ticketSubject}}</p>
            <p><strong>Message:</strong></p>
            <div style="border-left: 3px solid #007bff; padding-left: 15px; margin: 10px 0;">
              {{ticketMessage}}
            </div>
          </div>
          
          <p>We'll get back to you as soon as possible.</p>
          <p>Best regards,<br>The {{organizationName}} Support Team</p>
        </div>
      </div>
    `
  },
  ticket_updated: {
    subject: '[{{ticketNumber}}] Your ticket has been updated',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px;">
          <h2 style="color: #333; margin-top: 0;">Ticket Update</h2>
          <p>Hello {{customerName}},</p>
          <p>Your ticket #{{ticketNumber}} has been updated:</p>
          
          <div style="background-color: white; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Subject:</strong> {{ticketSubject}}</p>
            <p><strong>Update from {{agentName}}:</strong></p>
            <div style="border-left: 3px solid #28a745; padding-left: 15px; margin: 10px 0;">
              {{updateMessage}}
            </div>
          </div>
          
          <p>Best regards,<br>The {{organizationName}} Support Team</p>
        </div>
      </div>
    `
  }
};

export function EmailTemplateEditor({ template, isOpen, onClose, mode }: EmailTemplateEditorProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTriggerType, setSelectedTriggerType] = useState(template?.triggerType || '');
  const [previewData, setPreviewData] = useState<any>({});

  const form = useForm<EmailTemplateData>({
    resolver: zodResolver(emailTemplateSchema),
    defaultValues: {
      name: template?.name || '',
      subject: template?.subject || '',
      htmlContent: template?.htmlContent || '',
      textContent: template?.textContent || '',
      triggerType: template?.triggerType || '',
      isActive: template?.isActive ?? true,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: EmailTemplateData) => {
      return await apiRequest('POST', '/api/email/templates', data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email template created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/email/templates'] });
      onClose();
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create email template",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: EmailTemplateData) => {
      return await apiRequest('PATCH', `/api/email/templates/${template?.id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email template updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/email/templates'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update email template",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EmailTemplateData) => {
    if (mode === 'create') {
      createMutation.mutate(data);
    } else {
      updateMutation.mutate(data);
    }
  };

  const handleTriggerTypeChange = (triggerType: string) => {
    setSelectedTriggerType(triggerType);
    form.setValue('triggerType', triggerType);
    
    // Load default template if creating new
    if (mode === 'create' && defaultTemplates[triggerType as keyof typeof defaultTemplates]) {
      const defaultTemplate = defaultTemplates[triggerType as keyof typeof defaultTemplates];
      form.setValue('subject', defaultTemplate.subject);
      form.setValue('htmlContent', defaultTemplate.htmlContent);
    }
  };

  const insertVariable = (variable: string) => {
    const currentContent = form.getValues('htmlContent');
    const newContent = currentContent + variable;
    form.setValue('htmlContent', newContent);
  };

  const generatePreview = () => {
    const htmlContent = form.getValues('htmlContent');
    const subject = form.getValues('subject');
    
    // Replace variables with sample data
    let previewHtml = htmlContent;
    let previewSubject = subject;
    
    const sampleData = {
      ticketNumber: 'TKT-12345',
      ticketSubject: 'Sample ticket subject',
      ticketMessage: 'This is a sample ticket message that demonstrates how the template will look.',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      organizationName: 'Your Organization',
      organizationLogo: 'https://via.placeholder.com/150x50',
      ticketUrl: 'https://yourorg.novumdesk.com/tickets/TKT-12345',
      agentName: 'Jane Smith',
      updateMessage: 'This is a sample update message from the support agent.',
      resolutionMessage: 'Your issue has been resolved. Thank you for contacting us.',
    };

    Object.entries(sampleData).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      previewHtml = previewHtml.replace(regex, value);
      previewSubject = previewSubject.replace(regex, value);
    });

    setPreviewData({ html: previewHtml, subject: previewSubject });
  };

  const getAvailableVariables = () => {
    return templateVariables[selectedTriggerType as keyof typeof templateVariables] || templateVariables.default;
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Mail className="w-5 h-5" />
            <span>{mode === 'create' ? 'Create New' : 'Edit'} Email Template</span>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="basic" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="basic" className="flex items-center">
              <Settings className="w-4 h-4 mr-2" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="content" className="flex items-center">
              <Code className="w-4 h-4 mr-2" />
              Content
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex items-center">
              <Eye className="w-4 h-4 mr-2" />
              Preview
            </TabsTrigger>
            <TabsTrigger value="variables" className="flex items-center">
              <Target className="w-4 h-4 mr-2" />
              Variables
            </TabsTrigger>
          </TabsList>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <TabsContent value="basic" className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Template Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Ticket Created Notification"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          A descriptive name for this template
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="triggerType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Trigger Type</FormLabel>
                        <Select onValueChange={handleTriggerTypeChange} defaultValue={field.value}>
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
                        <FormDescription>
                          When this email template should be sent
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Subject</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., [{{ticketNumber}}] Your support ticket has been created"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Use variables like {{ticketNumber}} to personalize the subject
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Active</FormLabel>
                        <FormDescription>
                          Enable this template for sending emails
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

              <TabsContent value="content" className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="htmlContent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>HTML Content</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter HTML content for the email..."
                              className="min-h-[400px] font-mono text-sm"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            HTML content for the email body
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="textContent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Text Content (Optional)</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter plain text content for the email..."
                              className="min-h-[200px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Plain text version for email clients that don't support HTML
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        <strong>HTML Tips:</strong>
                        <ul className="mt-2 space-y-1 text-sm">
                          <li>• Use inline CSS for better email client compatibility</li>
                          <li>• Test your template in different email clients</li>
                          <li>• Keep images under 1MB and use absolute URLs</li>
                          <li>• Use tables for layout instead of divs</li>
                        </ul>
                      </AlertDescription>
                    </Alert>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="preview" className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">Email Preview</h4>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={generatePreview}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Generate Preview
                    </Button>
                  </div>

                  {previewData.subject && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Subject Line</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="font-medium">{previewData.subject}</p>
                      </CardContent>
                    </Card>
                  )}

                  {previewData.html && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm">Email Body</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div 
                          className="border rounded-lg p-4 bg-white"
                          dangerouslySetInnerHTML={{ __html: previewData.html }}
                        />
                      </CardContent>
                    </Card>
                  )}

                  {!previewData.html && (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">
                        <Eye className="w-12 h-12 mx-auto mb-4 opacity-50" />
                        <p>Click "Generate Preview" to see how your email will look</p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="variables" className="space-y-6">
                <div className="space-y-4">
                  <h4 className="font-medium">Available Variables</h4>
                  <p className="text-sm text-muted-foreground">
                    Click on a variable to insert it into your HTML content
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {getAvailableVariables().map((variable) => (
                      <Card key={variable.name} className="cursor-pointer hover:bg-muted/50 transition-colors">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                                {variable.name}
                              </code>
                              <p className="text-sm text-muted-foreground mt-1">
                                {variable.description}
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => insertVariable(variable.name)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Variable Usage:</strong> Variables are replaced with actual data when the email is sent. 
                      Make sure to use the exact variable names shown above.
                    </AlertDescription>
                  </Alert>
                </div>
              </TabsContent>

              <div className="flex justify-end space-x-4 pt-6 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? 'Saving...' : mode === 'create' ? 'Create Template' : 'Update Template'}
                </Button>
              </div>
            </form>
          </Form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
