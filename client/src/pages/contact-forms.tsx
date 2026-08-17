import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useOrganization } from "@/contexts/OrganizationContext";
import MainLayout from "@/components/layout/main-layout";
import ContactFormBuilder from "@/components/forms/contact-form-builder";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, Plus, Settings, Code, BarChart3, ExternalLink, Copy, Eye, Edit, Trash2 } from "lucide-react";

// Remove the old schema definitions since they're now in the builder component

interface ContactForm {
  id: string;
  organizationId: string;
  name: string;
  title: string;
  description?: string;
  fields: any[];
  settings?: any;
  embedCode?: string;
  submissionCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function ContactForms() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const { organization } = useOrganization();

  // Debug: Log user data to see if organization info is available
  console.log('User data:', user);
  console.log('Organization from context:', organization);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedForm, setSelectedForm] = useState<ContactForm | null>(null);
  const [editingForm, setEditingForm] = useState<ContactForm | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [analyticsForm, setAnalyticsForm] = useState<ContactForm | null>(null);
  const [isAnalyticsDialogOpen, setIsAnalyticsDialogOpen] = useState(false);
  const [configForm, setConfigForm] = useState<ContactForm | null>(null);
  const [submissionsForm, setSubmissionsForm] = useState<ContactForm | null>(null);
  const [isSubmissionsDialogOpen, setIsSubmissionsDialogOpen] = useState(false);
  const [isConfigDialogOpen, setIsConfigDialogOpen] = useState(false);

  const { data: contactForms = [], isLoading: formsLoading, error } = useQuery({
    queryKey: ["/api/contact-forms"],
    retry: false,
  });

  // Fetch submissions for the selected form
  const { data: formSubmissions = [], isLoading: submissionsLoading } = useQuery({
    queryKey: [`/api/contact-forms/${submissionsForm?.id}/submissions`],
    enabled: !!submissionsForm?.id,
  });

  // Helper function to get the most recent submission date across all forms
  const getMostRecentSubmission = () => {
    if (contactForms.length === 0) return null;

    const formsWithSubmissions = contactForms.filter(form => form.submissionCount > 0);
    if (formsWithSubmissions.length === 0) return null;

    // Find the form with the most recent update
    const mostRecentForm = formsWithSubmissions.reduce((latest, current) =>
      new Date(current.updatedAt) > new Date(latest.updatedAt) ? current : latest
    );

    return mostRecentForm;
  };

  const mostRecentForm = getMostRecentSubmission();

  const createFormMutation = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/contact-forms", data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Contact form created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/contact-forms"] });
      setIsCreateDialogOpen(false);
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
        description: "Failed to create contact form",
        variant: "destructive",
      });
    },
  });

  const updateFormMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      await apiRequest("PATCH", `/api/contact-forms/${id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Contact form updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/contact-forms"] });
      setIsEditDialogOpen(false);
      setEditingForm(null);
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
        description: "Failed to update contact form",
        variant: "destructive",
      });
    },
  });

  const deleteFormMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/contact-forms/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Contact form deleted successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/contact-forms"] });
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
        description: "Failed to delete contact form",
        variant: "destructive",
      });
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
          <p className="mt-4 text-muted-foreground">Loading contact forms...</p>
        </div>
      </div>
    );
  }

  const handleCreateForm = (data: any) => {
    createFormMutation.mutate(data);
  };

  const handleUpdateForm = (data: any) => {
    if (!editingForm) return;
    updateFormMutation.mutate({ id: editingForm.id, data });
  };

  const handleEditForm = (form: ContactForm) => {
    setEditingForm(form);
    setIsEditDialogOpen(true);
  };

  const handleViewForm = (form: ContactForm) => {
    // For now, we'll just show a toast. In a real app, you might open a preview modal
    toast({
      title: "Form Preview",
      description: `Viewing: ${form.name}`,
    });
  };

  const handleDeleteForm = (formId: string) => {
    deleteFormMutation.mutate(formId);
  };

  const handleAnalyticsForm = (form: ContactForm) => {
    setAnalyticsForm(form);
    setIsAnalyticsDialogOpen(true);
  };

  const handleConfigureForm = (form: ContactForm) => {
    setConfigForm(form);
    setIsConfigDialogOpen(true);
  };

  const copyEmbedCode = (form: ContactForm) => {
    const embedCode = `<iframe src="${window.location.origin}/embed/form/${form.id}" width="100%" height="600" frameborder="0" style="border: none; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);"></iframe>`;
    navigator.clipboard.writeText(embedCode);
    toast({
      title: "Copied!",
      description: "Embed code copied to clipboard",
    });
  };

  const copyWidgetCode = (form: ContactForm) => {
    const widgetCode = `<script src="${window.location.origin}/widget.js" 
  data-form-id="${form.id}" 
  data-org="your-org-subdomain"
  data-position="bottom-right"
  data-theme="light"
  data-auto-open="false">
</script>`;
    navigator.clipboard.writeText(widgetCode);
    toast({
      title: "Copied!",
      description: "Widget code copied to clipboard",
    });
  };

  const getPublicUrl = (form: ContactForm) => {
    // Debug: Log organization data
    console.log('Organization data:', organization);

    // Try to get organization subdomain from context or user data
    let orgSubdomain = organization?.subdomain;

    // Fallback: try to get from user's organizations
    if (!orgSubdomain && user && (user as any).organizations && (user as any).organizations.length > 0) {
      orgSubdomain = (user as any).organizations[0]?.organization?.subdomain;
      console.log('Found subdomain from user data:', orgSubdomain);
    }

    // Use the actual organization subdomain from the context
    if (!orgSubdomain) {
      console.log('No organization subdomain found, using fallback');
      return `${window.location.origin}/public/contact/demo?form=${form.id}`;
    }

    // For localhost development, use localhost with the organization subdomain
    // In production, this would use the actual domain
    const baseUrl = window.location.hostname === 'localhost'
      ? `http://localhost:5000`
      : window.location.origin;

    const url = `${baseUrl}/public/contact/${orgSubdomain}?form=${form.id}`;
    console.log('Generated URL:', url);
    return url;
  };

  return (
    <MainLayout title="Contact Forms" subtitle="Create and manage customer contact forms">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        {/* Header Actions */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Contact Forms</h1>
            <p className="text-muted-foreground">Build custom forms to capture customer inquiries</p>
          </div>

          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-form">
                <Plus className="w-4 h-4 mr-2" />
                New Form
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Contact Form</DialogTitle>
              </DialogHeader>
              <ContactFormBuilder
                onSubmit={handleCreateForm}
                onCancel={() => setIsCreateDialogOpen(false)}
                isLoading={createFormMutation.isPending}
              />
            </DialogContent>
          </Dialog>

          {/* Edit Form Dialog */}
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Edit Contact Form</DialogTitle>
              </DialogHeader>
              <ContactFormBuilder
                onSubmit={handleUpdateForm}
                onCancel={() => setIsEditDialogOpen(false)}
                isLoading={updateFormMutation.isPending}
                initialData={editingForm}
              />
            </DialogContent>
          </Dialog>

          {/* Analytics Dialog */}
          <Dialog open={isAnalyticsDialogOpen} onOpenChange={setIsAnalyticsDialogOpen}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Form Analytics - {analyticsForm?.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-6">
                {/* Analytics Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-2xl font-bold text-card-foreground">
                        {analyticsForm?.submissionCount || 0}
                      </div>
                      <p className="text-sm text-muted-foreground">Total Submissions</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-2xl font-bold text-card-foreground">
                        {analyticsForm?.isActive ? "Active" : "Inactive"}
                      </div>
                      <p className="text-sm text-muted-foreground">Status</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-2xl font-bold text-card-foreground">
                        {analyticsForm?.fields?.length || 0}
                      </div>
                      <p className="text-sm text-muted-foreground">Form Fields</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-2xl font-bold text-card-foreground">
                        {new Date(analyticsForm?.createdAt || '').toLocaleDateString()}
                      </div>
                      <p className="text-sm text-muted-foreground">Created</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Submission Trends */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Submission Trends</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-muted-foreground">
                      <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p className="text-sm">Analytics data will be available once you have submissions</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Form Performance */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Form Performance</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Total Submissions</span>
                        <span className="text-sm font-medium">{analyticsForm?.submissionCount || 0}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Form Status</span>
                        <span className="text-sm font-medium">{analyticsForm?.isActive ? 'Active' : 'Inactive'}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">Last Submission</span>
                        <span className="text-sm font-medium">
                          {analyticsForm?.submissionCount > 0
                            ? new Date(analyticsForm.updatedAt).toLocaleDateString()
                            : 'Never'
                          }
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </DialogContent>
          </Dialog>

          {/* Configuration Dialog */}
          <Dialog open={isConfigDialogOpen} onOpenChange={setIsConfigDialogOpen}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Form Configuration - {configForm?.name}</DialogTitle>
              </DialogHeader>
              <div className="space-y-6">
                {/* Form Settings */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Form Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Form Status</p>
                        <p className="text-xs text-muted-foreground">Enable or disable form submissions</p>
                      </div>
                      <Badge variant={configForm?.isActive ? "default" : "secondary"}>
                        {configForm?.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Auto-create Tickets</p>
                        <p className="text-xs text-muted-foreground">Automatically create tickets from submissions</p>
                      </div>
                      <Badge variant="outline">Enabled</Badge>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Email Notifications</p>
                        <p className="text-xs text-muted-foreground">Send notifications for new submissions</p>
                      </div>
                      <Badge variant="outline">Enabled</Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Integration Settings */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Integration Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-sm font-medium mb-2">Public URL</p>
                      <div className="flex items-center space-x-2">
                        <Input
                          value={configForm ? getPublicUrl(configForm) : ""}
                          readOnly
                          className="text-xs"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (configForm) {
                              navigator.clipboard.writeText(getPublicUrl(configForm));
                              toast({
                                title: "Copied!",
                                description: "Public URL copied to clipboard",
                              });
                            }
                          }}
                          title="Copy URL"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (configForm) {
                              window.open(getPublicUrl(configForm), '_blank');
                            }
                          }}
                          title="Preview form in new tab"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-medium mb-2">Embed Code</p>
                      <div className="flex items-center space-x-2">
                        <Input
                          value={configForm ? `<iframe src="${window.location.origin}/embed/form/${configForm.id}" width="100%" height="600" frameborder="0"></iframe>` : ""}
                          readOnly
                          className="text-xs"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => configForm && copyEmbedCode(configForm)}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Advanced Settings */}
                {/* Advanced Settings - Hidden for now */}
                {/* <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Advanced Settings</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="text-center py-4 text-muted-foreground">
                      <Settings className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">Advanced configuration options coming soon</p>
                    </div>
                  </CardContent>
                </Card> */}
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <FileText className="w-4 h-4 mr-2" />
                Total Forms
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {contactForms.length}
              </div>
              <p className="text-xs text-muted-foreground">
                {contactForms.filter(f => f.isActive).length} active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center">
                <BarChart3 className="w-4 h-4 mr-2" />
                Total Submissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {contactForms.reduce((sum, form) => sum + form.submissionCount, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                All time submissions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Last Submission</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {mostRecentForm
                  ? new Date(mostRecentForm.updatedAt).toLocaleDateString()
                  : 'No submissions'
                }
              </div>
              <p className="text-xs text-muted-foreground">
                {mostRecentForm
                  ? `From "${mostRecentForm.name}" - ${mostRecentForm.submissionCount} submissions`
                  : 'Start receiving submissions to see activity'
                }
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-card-foreground">
                {contactForms.reduce((sum, form) => sum + form.submissionCount, 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                New submissions
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Forms List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="w-5 h-5 mr-2" />
              Contact Forms
              {contactForms.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {contactForms.length}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {formsLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                <p className="mt-4 text-muted-foreground">Loading contact forms...</p>
              </div>
            ) : contactForms.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No contact forms yet</h3>
                <p className="text-sm mb-4">Create your first contact form to start collecting customer inquiries</p>
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create First Form
                </Button>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-4">
                  {contactForms.map((contactForm) => (
                    <div
                      key={contactForm.id}
                      className="flex items-start space-x-4 p-4 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors"
                      data-testid={`contact-form-${contactForm.id}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-medium text-card-foreground">
                            {contactForm.name}
                          </h4>
                          <div className="flex items-center space-x-2">
                            <Badge
                              variant={contactForm.isActive ? "default" : "secondary"}
                              className="text-xs"
                            >
                              {contactForm.isActive ? "Active" : "Inactive"}
                            </Badge>
                            <div className="flex space-x-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyEmbedCode(contactForm)}
                                data-testid={`button-copy-embed-${contactForm.id}`}
                                title="Copy embed code"
                              >
                                <Copy className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleViewForm(contactForm)}
                                title="View form"
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEditForm(contactForm)}
                                title="Edit form"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive"
                                    title="Delete form"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Contact Form</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete "{contactForm.name}"? This action cannot be undone and will remove all form submissions.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteForm(contactForm.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-3">
                          {contactForm.title}
                        </p>
                        {contactForm.description && (
                          <p className="text-sm text-muted-foreground mb-3">
                            {contactForm.description}
                          </p>
                        )}
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <div className="flex items-center space-x-4">
                            <span>Fields: {contactForm.fields?.length || 0}</span>
                            <span>Submissions: {contactForm.submissionCount}</span>
                          </div>
                          <span>
                            Created {new Date(contactForm.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 mt-3">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyWidgetCode(contactForm)}
                            className="text-xs"
                          >
                            <Code className="w-3 h-3 mr-1" />
                            Widget
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyEmbedCode(contactForm)}
                            className="text-xs"
                          >
                            <Code className="w-3 h-3 mr-1" />
                            iframe
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              navigator.clipboard.writeText(getPublicUrl(contactForm));
                              toast({
                                title: "Copied!",
                                description: "Public URL copied to clipboard",
                              });
                            }}
                            className="text-xs"
                          >
                            <ExternalLink className="w-3 h-3 mr-1" />
                            URL
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => handleAnalyticsForm(contactForm)}
                            title="View form analytics"
                          >
                            <BarChart3 className="w-3 h-3 mr-1" />
                            Analytics
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => {
                              setSubmissionsForm(contactForm);
                              setIsSubmissionsDialogOpen(true);
                            }}
                            title="View form submissions"
                          >
                            <FileText className="w-3 h-3 mr-1" />
                            Submissions
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => handleConfigureForm(contactForm)}
                            title="Configure form settings"
                          >
                            <Settings className="w-3 h-3 mr-1" />
                            Configure
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Submissions Dialog */}
        <Dialog open={isSubmissionsDialogOpen} onOpenChange={setIsSubmissionsDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[80vh]">
            <DialogHeader>
              <DialogTitle>Form Submissions - {submissionsForm?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {submissionsLoading ? (
                <div className="text-center py-8">Loading submissions...</div>
              ) : formSubmissions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No submissions yet
                </div>
              ) : (
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {formSubmissions.map((submission: any, index: number) => (
                    <Card key={submission.id || index}>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-start mb-2">
                          <div className="text-sm text-muted-foreground">
                            Submission #{index + 1}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(submission.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div className="space-y-2">
                          {Object.entries(submission.data || {}).map(([key, value]) => (
                            <div key={key} className="flex">
                              <span className="font-medium text-sm w-32 capitalize">
                                {key.replace(/_/g, ' ')}:
                              </span>
                              <span className="text-sm ml-2">
                                {String(value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
