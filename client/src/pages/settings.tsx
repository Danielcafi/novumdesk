import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { CustomDomainManager } from "@/components/organization/CustomDomainManager";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Settings as SettingsIcon,
  Mail,
  Key,
  Shield,
  Database,
  Save,
  Copy,
  RefreshCw,
  AlertTriangle,
  Globe,
  Bell,
  Palette
} from "lucide-react";

const generalSettingsSchema = z.object({
  organizationName: z.string().min(1, "Organization name is required"),
  timezone: z.string(),
  businessHours: z.object({
    enabled: z.boolean(),
    start: z.string(),
    end: z.string(),
    days: z.array(z.string()),
  }),
  autoAssignment: z.boolean(),
  ticketPrefix: z.string().min(1, "Ticket prefix is required"),
});

const emailSettingsSchema = z.object({
  provider: z.enum(["novumdesk", "smtp", "google_workspace"]),
  novumdeskFromName: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.number().optional(),
  smtpUsername: z.string().optional(),
  smtpPassword: z.string().optional(),
  smtpSecure: z.boolean().optional(),
  smtpFromName: z.string().optional(),
  googleWorkspaceEmail: z.string().optional(),
  googleWorkspaceFromName: z.string().optional(),
});

const apiSettingsSchema = z.object({
  webhookUrl: z.string().url().optional().or(z.literal("")),
  apiKeyEnabled: z.boolean(),
});

type GeneralSettingsData = z.infer<typeof generalSettingsSchema>;
type EmailSettingsData = z.infer<typeof emailSettingsSchema>;
type ApiSettingsData = z.infer<typeof apiSettingsSchema>;

const timezones = [
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
  "Asia/Shanghai",
  "Australia/Sydney",
];

const weekDays = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
];

export default function Settings() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);

  const generalForm = useForm<GeneralSettingsData>({
    resolver: zodResolver(generalSettingsSchema),
    defaultValues: {
      organizationName: "",
      timezone: "UTC",
      businessHours: {
        enabled: false,
        start: "09:00",
        end: "17:00",
        days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      },
      autoAssignment: true,
      ticketPrefix: "TK",
    },
  });

  const emailForm = useForm<EmailSettingsData>({
    resolver: zodResolver(emailSettingsSchema),
    defaultValues: {
      provider: "novumdesk",
      novumdeskFromName: "",
      smtpHost: "",
      smtpPort: 587,
      smtpUsername: "",
      smtpPassword: "",
      smtpSecure: true,
      smtpFromName: "",
      googleWorkspaceEmail: "",
      googleWorkspaceFromName: "",
    },
  });

  const apiForm = useForm<ApiSettingsData>({
    resolver: zodResolver(apiSettingsSchema),
    defaultValues: {
      webhookUrl: "",
      apiKeyEnabled: false,
    },
  });

  const { data: organizationSettings, isLoading: settingsLoading, error } = useQuery({
    queryKey: ["/api/organization/settings"],
    retry: false,
    onError: (error) => {
      console.error("Error fetching organization settings:", error);
    },
    onSuccess: (data) => {
      console.log("Organization settings fetched successfully:", data);
    },
  });

  const { data: apiKeyData } = useQuery({
    queryKey: ["/api/organization/api-key"],
    retry: false,
    enabled: apiForm.watch("apiKeyEnabled"),
    onError: (error) => {
      console.error("Error fetching API key:", error);
    },
    onSuccess: (data) => {
      console.log("API key fetched successfully:", data);
    },
  });

  const updateGeneralMutation = useMutation({
    mutationFn: async (data: GeneralSettingsData) => {
      console.log("Updating general settings with data:", data);
      const response = await apiRequest("PATCH", "/api/organization/settings/general", data);
      console.log("General settings update response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "General settings updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
    },
    onError: (error) => {
      console.error("General settings update error:", error);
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
        description: "Failed to update general settings",
        variant: "destructive",
      });
    },
  });

  const updateEmailMutation = useMutation({
    mutationFn: async (data: EmailSettingsData) => {
      console.log("Updating email settings with data:", data);
      const response = await apiRequest("PATCH", "/api/organization/settings/email", data);
      console.log("Email settings update response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email settings updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
    },
    onError: (error) => {
      console.error("Email settings update error:", error);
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
        description: "Failed to update email settings",
        variant: "destructive",
      });
    },
  });

  const updateApiMutation = useMutation({
    mutationFn: async (data: ApiSettingsData) => {
      console.log("Updating API settings with data:", data);
      const response = await apiRequest("PATCH", "/api/organization/settings/api", data);
      console.log("API settings update response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "API settings updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/api-key"] });
    },
    onError: (error) => {
      console.error("API settings update error:", error);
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
        description: "Failed to update API settings",
        variant: "destructive",
      });
    },
  });

  const regenerateApiKeyMutation = useMutation({
    mutationFn: async () => {
      console.log("Regenerating API key...");
      const response = await apiRequest("POST", "/api/organization/api-key/regenerate");
      const data = await response.json();
      console.log("API key regeneration response:", data);
      return data;
    },
    onSuccess: (data) => {
      setApiKey(data.apiKey);
      toast({
        title: "Success",
        description: "API key regenerated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/api-key"] });
    },
    onError: (error) => {
      console.error("API key regeneration error:", error);
      toast({
        title: "Error",
        description: "Failed to regenerate API key",
        variant: "destructive",
      });
    },
  });

  // Load settings data into forms
  useEffect(() => {
    if (organizationSettings) {
      generalForm.reset({
        organizationName: organizationSettings.name || "",
        timezone: organizationSettings.timezone || "UTC",
        businessHours: organizationSettings.businessHours || {
          enabled: false,
          start: "09:00",
          end: "17:00",
          days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
        },
        autoAssignment: organizationSettings.autoAssignment ?? true,
        ticketPrefix: organizationSettings.ticketPrefix || "TK",
      });

      emailForm.reset({
        provider: organizationSettings.emailProvider || "novumdesk",
        novumdeskFromName: organizationSettings.novumdeskFromName || "",
        smtpHost: organizationSettings.smtpSettings?.host || "",
        smtpPort: organizationSettings.smtpSettings?.port || 587,
        smtpUsername: organizationSettings.smtpSettings?.username || "",
        smtpPassword: organizationSettings.smtpSettings?.password || "",
        smtpSecure: organizationSettings.smtpSettings?.secure ?? true,
        smtpFromName: organizationSettings.smtpSettings?.fromName || "",
        googleWorkspaceEmail: organizationSettings.googleWorkspaceEmail || "",
        googleWorkspaceFromName: organizationSettings.smtpSettings?.fromName || "",
      });

      apiForm.reset({
        webhookUrl: organizationSettings.webhookUrl || "",
        apiKeyEnabled: organizationSettings.apiKeyEnabled || false,
      });
    }
  }, [organizationSettings, generalForm, emailForm, apiForm]);

  useEffect(() => {
    if (apiKeyData?.apiKey) {
      setApiKey(apiKeyData.apiKey);
    }
  }, [apiKeyData]);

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

  // Handle Gmail connection redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get("success");
    const error = params.get("error");
    const tab = params.get("tab");

    if (tab === "email" && success === "gmail_connected") {
      window.history.replaceState({}, document.title, window.location.pathname);
      toast({
        title: "Connected",
        description: "Successfully connected to Google Workspace",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
    } else if (tab === "email" && error) {
      window.history.replaceState({}, document.title, window.location.pathname);
      toast({
        title: "Connection Failed",
        description: "Failed to connect to Google Workspace. Please try again.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleConnectGmail = async () => {
    try {
      const response = await apiRequest("GET", "/api/auth/google/connect");
      const data = await response.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({
          title: "Error",
          description: "Could not initiate connection. Please check server configuration.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to connect to Google",
        variant: "destructive",
      });
    }
  };

  const disconnectGmailMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/auth/google/disconnect");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
      toast({
        title: "Disconnected",
        description: "Google Workspace has been disconnected",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: "Failed to disconnect: " + error.message,
        variant: "destructive",
      });
    },
  });

  const handleDisconnectGmail = () => {
    if (window.confirm("Are you sure you want to disconnect Google Workspace? This will stop email notifications using the Gmail API.")) {
      disconnectGmailMutation.mutate();
    }
  };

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

  if (isLoading || !isAuthenticated || settingsLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading settings...</p>
        </div>
      </div>
    );
  }



  const copyApiKey = () => {
    navigator.clipboard.writeText(apiKey);
    toast({
      title: "Copied!",
      description: "API key copied to clipboard",
    });
  };

  const isCurrentUserAdmin = user?.organizations?.[0]?.role === 'admin';

  if (!isCurrentUserAdmin) {
    return (
      <MainLayout title="Settings" subtitle="Manage your organization settings">
        <div className="flex-1 p-6 overflow-auto scrollbar-thin">
          <div className="text-center py-12 text-muted-foreground">
            <SettingsIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">Access Denied</h3>
            <p className="text-sm">Only administrators can modify organization settings</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Settings" subtitle="Manage your organization settings">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Settings</h1>
            <p className="text-muted-foreground">Configure your organization preferences and integrations</p>
          </div>
        </div>

        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="general" className="flex items-center">
              <SettingsIcon className="w-4 h-4 mr-2" />
              General
            </TabsTrigger>
            <TabsTrigger value="appearance" className="flex items-center">
              <Palette className="w-4 h-4 mr-2" />
              Appearance
            </TabsTrigger>
            <TabsTrigger value="email" className="flex items-center">
              <Mail className="w-4 h-4 mr-2" />
              Email
            </TabsTrigger>
            {/* Hidden tab - API & Webhooks */}
            {/* <TabsTrigger value="api" className="flex items-center">
              <Key className="w-4 h-4 mr-2" />
              API & Webhooks
            </TabsTrigger> */}
            <TabsTrigger value="domains" className="flex items-center">
              <Globe className="w-4 h-4 mr-2" />
              Domains
            </TabsTrigger>
            <TabsTrigger value="security" className="flex items-center">
              <Shield className="w-4 h-4 mr-2" />
              Security
            </TabsTrigger>
          </TabsList>

          {/* General Settings */}
          <TabsContent value="general" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Organization Settings</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...generalForm}>
                  <form onSubmit={generalForm.handleSubmit((data) => updateGeneralMutation.mutate(data))} className="space-y-6">
                    <FormField
                      control={generalForm.control}
                      name="organizationName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organization Name</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Your Company Name"
                              {...field}
                              data-testid="input-org-name-general"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={generalForm.control}
                      name="timezone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Timezone</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-timezone">
                                <SelectValue placeholder="Select timezone" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {timezones.map((tz) => (
                                <SelectItem key={tz} value={tz}>
                                  {tz}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={generalForm.control}
                      name="ticketPrefix"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ticket Prefix</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="TK"
                              {...field}
                              className="w-32"
                              data-testid="input-ticket-prefix"
                            />
                          </FormControl>
                          <FormDescription>
                            Prefix for ticket numbers (e.g., TK-2024-001)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={generalForm.control}
                      name="autoAssignment"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">Auto-assign Tickets</FormLabel>
                            <FormDescription>
                              Automatically assign new tickets to available agents
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="switch-auto-assignment"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={updateGeneralMutation.isPending}
                        data-testid="button-save-general"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {updateGeneralMutation.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Business Hours</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...generalForm}>
                  <div className="space-y-4">
                    <FormField
                      control={generalForm.control}
                      name="businessHours.enabled"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">Enable Business Hours</FormLabel>
                            <FormDescription>
                              Display business hours on your help center
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="switch-business-hours"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {generalForm.watch("businessHours.enabled") && (
                      <div className="grid grid-cols-2 gap-4 p-4 bg-muted/30 rounded-lg">
                        <div>
                          <Label htmlFor="start-time">Start Time</Label>
                          <Input
                            id="start-time"
                            type="time"
                            {...generalForm.register("businessHours.start")}
                            data-testid="input-start-time"
                          />
                        </div>
                        <div>
                          <Label htmlFor="end-time">End Time</Label>
                          <Input
                            id="end-time"
                            type="time"
                            {...generalForm.register("businessHours.end")}
                            data-testid="input-end-time"
                          />
                        </div>
                        <div className="col-span-2">
                          <Label>Working Days</Label>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {weekDays.map((day) => (
                              <Badge
                                key={day.value}
                                variant={generalForm.watch("businessHours.days").includes(day.value) ? "default" : "outline"}
                                className="cursor-pointer"
                                onClick={() => {
                                  const currentDays = generalForm.getValues("businessHours.days");
                                  const newDays = currentDays.includes(day.value)
                                    ? currentDays.filter(d => d !== day.value)
                                    : [...currentDays, day.value];
                                  generalForm.setValue("businessHours.days", newDays);
                                }}
                              >
                                {day.label}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Appearance Settings */}
          <TabsContent value="appearance" className="space-y-6">
            <ThemeSwitcher />
          </TabsContent>

          {/* Email Settings */}
          <TabsContent value="email" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Email Configuration</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...emailForm}>
                  <form onSubmit={emailForm.handleSubmit((data) => updateEmailMutation.mutate(data))} className="space-y-6">
                    <FormField
                      control={emailForm.control}
                      name="provider"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Provider</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-email-provider">
                                <SelectValue placeholder="Select email provider" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="novumdesk">Novumdesk (helpdesk@novumdesk.com)</SelectItem>
                              <SelectItem value="smtp">Custom SMTP</SelectItem>
                              <SelectItem value="google_workspace">Google Workspace</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {emailForm.watch("provider") === "novumdesk" && (
                      <div className="p-4 bg-muted/30 rounded-lg">
                        <FormField
                          control={emailForm.control}
                          name="novumdeskFromName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>From Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Your Company Name"
                                  {...field}
                                  data-testid="input-novumdesk-from-name"
                                />
                              </FormControl>
                              <FormDescription>
                                Display name shown as the sender (e.g., "Acme Support"). Emails will be sent from helpdesk@novumdesk.com with this display name.
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}

                    {emailForm.watch("provider") === "smtp" && (
                      <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={emailForm.control}
                            name="smtpHost"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>SMTP Host</FormLabel>
                                <FormControl>
                                  <Input
                                    placeholder="smtp.gmail.com"
                                    {...field}
                                    data-testid="input-smtp-host"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={emailForm.control}
                            name="smtpPort"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>SMTP Port</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    placeholder="587"
                                    {...field}
                                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                                    data-testid="input-smtp-port"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={emailForm.control}
                          name="smtpUsername"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>SMTP Username</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="your-email@domain.com"
                                  {...field}
                                  data-testid="input-smtp-username"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={emailForm.control}
                          name="smtpPassword"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>SMTP Password</FormLabel>
                              <FormControl>
                                <Input
                                  type="password"
                                  placeholder="Your SMTP password"
                                  {...field}
                                  data-testid="input-smtp-password"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={emailForm.control}
                          name="smtpFromName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>From Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Your Company Name"
                                  {...field}
                                  data-testid="input-smtp-from-name"
                                />
                              </FormControl>
                              <FormDescription>
                                Display name shown as the sender (e.g., "Acme Support")
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={emailForm.control}
                          name="smtpSecure"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Use TLS/SSL</FormLabel>
                                <FormDescription>
                                  Enable secure connection to SMTP server
                                </FormDescription>
                              </div>
                              <FormControl>
                                <Switch
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                  data-testid="switch-smtp-secure"
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      </div>
                    )}

                    {emailForm.watch("provider") === "google_workspace" && (
                      <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                        <div className="flex items-center justify-between mb-4">
                          <div className="space-y-1">
                            <h4 className="text-sm font-medium">Connect Gmail Account</h4>
                            <p className="text-sm text-muted-foreground">
                              Grant access to read and send emails via your Google Workspace account.
                            </p>
                          </div>
                          {(organizationSettings as any)?.gmailConnected ? (
                            <Badge className="bg-green-600 hover:bg-green-700">Connected</Badge>
                          ) : (
                            <Badge variant="secondary">Not Connected</Badge>
                          )}
                        </div>

                        <FormField
                          control={emailForm.control}
                          name="googleWorkspaceFromName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>From Name</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="Your Company Name"
                                  {...field}
                                  data-testid="input-google-workspace-from-name"
                                />
                              </FormControl>
                              <FormDescription>
                                Display name shown as the sender
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {(organizationSettings as any)?.gmailConnected && (organizationSettings as any)?.googleWorkspaceEmail && (
                          <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md mb-4">
                            <div className="h-2 w-2 rounded-full bg-green-500" />
                            <span className="text-sm text-green-900 dark:text-green-100">
                              Connected as <strong>{(organizationSettings as any).googleWorkspaceEmail}</strong>
                            </span>
                          </div>
                        )}

                        <div className="pt-2 flex flex-wrap gap-3">
                          <Button
                            type="button"
                            variant={(organizationSettings as any)?.gmailConnected ? "outline" : "default"}
                            onClick={handleConnectGmail}
                            className="sm:w-auto"
                          >
                            <img src="https://upload.wikimedia.org/wikipedia/commons/7/7e/Gmail_icon_%282020%29.svg" className="w-4 h-4 mr-2" alt="Gmail" />
                            {(organizationSettings as any)?.gmailConnected ? "Reconnect Google Account" : "Connect to Gmail"}
                          </Button>

                          {(organizationSettings as any)?.gmailConnected && (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={handleDisconnectGmail}
                              className="text-destructive hover:text-destructive hover:bg-destructive/10 sm:w-auto"
                              disabled={disconnectGmailMutation.isPending}
                            >
                              {disconnectGmailMutation.isPending ? "Disconnecting..." : "Disconnect"}
                            </Button>
                          )}
                        </div>

                        <div className="text-xs text-muted-foreground mt-4">
                          <p>Secure connection using OAuth 2.0 (no password storage)</p>
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={updateEmailMutation.isPending}
                        data-testid="button-save-email"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {updateEmailMutation.isPending ? "Saving..." : "Save Email Settings"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Hidden tab content - API & Webhooks */}
          {/* <TabsContent value="api" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>API Configuration</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...apiForm}>
                  <form onSubmit={apiForm.handleSubmit((data) => updateApiMutation.mutate(data))} className="space-y-6">
                    <FormField
                      control={apiForm.control}
                      name="apiKeyEnabled"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                          <div className="space-y-0.5">
                            <FormLabel className="text-base">Enable API Access</FormLabel>
                            <FormDescription>
                              Generate API key for external integrations
                            </FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="switch-api-enabled"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {apiForm.watch("apiKeyEnabled") && (
                      <div className="space-y-4">
                        <div>
                          <Label>API Key</Label>
                          <div className="flex mt-2">
                            <Input
                              type={showApiKey ? "text" : "password"}
                              value={apiKey}
                              readOnly
                              className="font-mono"
                              data-testid="input-api-key"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="ml-2"
                              onClick={copyApiKey}
                              data-testid="button-copy-api-key"
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="ml-2"
                              onClick={() => regenerateApiKeyMutation.mutate()}
                              disabled={regenerateApiKeyMutation.isPending}
                              data-testid="button-regenerate-api-key"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground mt-2">
                            Keep your API key secure. It provides full access to your organization's data.
                          </p>
                        </div>
                      </div>
                    )}

                    <FormField
                      control={apiForm.control}
                      name="webhookUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Webhook URL</FormLabel>
                          <FormControl>
                            <Input 
                              type="url" 
                              placeholder="https://your-app.com/webhook" 
                              {...field}
                              data-testid="input-webhook-url"
                            />
                          </FormControl>
                          <FormDescription>
                            Receive notifications when tickets are created or updated
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={updateApiMutation.isPending}
                        data-testid="button-save-api"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {updateApiMutation.isPending ? "Saving..." : "Save API Settings"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </TabsContent> */}

          {/* Custom Domains */}
          <TabsContent value="domains" className="space-y-6">
            <CustomDomainManager />
          </TabsContent>

          {/* Security */}
          <TabsContent value="security" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <AlertTriangle className="w-5 h-5 mr-2 text-chart-3" />
                  Security Settings
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="p-4 bg-muted/30 rounded-lg">
                    <h4 className="font-medium mb-2">Organization Key</h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      This unique key identifies your organization. Share it with team members to grant access.
                    </p>
                    <div className="flex items-center space-x-2">
                      <Input
                        value={organizationSettings?.organizationKey || ""}
                        readOnly
                        className="font-mono w-32"
                        data-testid="input-org-key"
                      />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(organizationSettings?.organizationKey || "");
                          toast({
                            title: "Copied!",
                            description: "Organization key copied to clipboard",
                          });
                        }}
                        data-testid="button-copy-org-key"
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 bg-muted/30 rounded-lg">
                    <h4 className="font-medium mb-2">Domain Access</h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Your help center and API are accessible via these domains:
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Globe className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-mono">
                          {organizationSettings?.subdomain}.novumdesk.com
                        </span>
                        <Badge variant="outline" className="text-xs">Help Center</Badge>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Database className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-mono">
                          api.novumdesk.com
                        </span>
                        <Badge variant="outline" className="text-xs">API</Badge>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
                    <h4 className="font-medium text-destructive mb-2">Danger Zone</h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      Permanent actions that cannot be undone.
                    </p>
                    <Button variant="destructive" size="sm" disabled>
                      Delete Organization
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
