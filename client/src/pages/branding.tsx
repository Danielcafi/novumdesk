import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import MainLayout from "@/components/layout/main-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Palette, Upload, Eye, Save, RotateCcw, Globe, Image } from "lucide-react";

const brandingFormSchema = z.object({
  name: z.string().min(1, "Organization name is required"),
  subdomain: z.string()
    .min(3, "Subdomain must be at least 3 characters")
    .max(20, "Subdomain must be less than 20 characters")
    .regex(/^[a-z0-9-]+$/, "Subdomain can only contain lowercase letters, numbers, and hyphens"),
  logoUrl: z.string().url().optional().or(z.literal("")),
  primaryColor: z.string().regex(/^#[0-9A-F]{6}$/i, "Must be a valid hex color"),
  emailFrom: z.string().email().optional().or(z.literal("")),
});

type BrandingFormData = z.infer<typeof brandingFormSchema>;

const defaultColors = [
  "#3B82F6", // Blue
  "#10B981", // Green
  "#F59E0B", // Yellow
  "#EF4444", // Red
  "#8B5CF6", // Purple
  "#F97316", // Orange
  "#EC4899", // Pink
  "#6B7280", // Gray
];

export default function Branding() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");

  const form = useForm<BrandingFormData>({
    resolver: zodResolver(brandingFormSchema),
    defaultValues: {
      name: "",
      subdomain: "",
      logoUrl: "",
      primaryColor: "#3B82F6",
      emailFrom: "",
    },
  });

  const { data: organizationData, isLoading: orgLoading, error } = useQuery({
    queryKey: ["/api/organization"],
    retry: false,
    onError: (error) => {
      console.error("Error fetching organization:", error);
    },
    onSuccess: (data) => {
      console.log("Organization data fetched successfully:", data);
    },
  });

  // Extract organization from the wrapped response
  const organization = organizationData?.organization;

  const updateBrandingMutation = useMutation({
    mutationFn: async (data: BrandingFormData) => {
      console.log("Updating branding with data:", data);
      const response = await apiRequest("PATCH", "/api/organization/branding", data);
      console.log("Branding update response:", response);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Branding updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization"] });
    },
    onError: (error) => {
      console.error("Branding update error:", error);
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
        description: "Failed to update branding",
        variant: "destructive",
      });
    },
  });

  const uploadLogoMutation = useMutation({
    mutationFn: async (file: File) => {
      console.log("Uploading logo file:", file.name, file.size);
      const formData = new FormData();
      formData.append('logo', file);
      
      // Get auth token for the request
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch('/api/organization/logo', {
        method: 'POST',
        headers,
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Upload failed');
      }
      const data = await response.json();
      console.log("Logo upload response:", data);
      return data;
    },
    onSuccess: (data) => {
      form.setValue('logoUrl', data.logoUrl);
      setLogoPreview(data.logoUrl);
      toast({
        title: "Success",
        description: "Logo uploaded successfully",
      });
    },
    onError: (error) => {
      console.error("Logo upload error:", error);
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
        description: "Failed to upload logo",
        variant: "destructive",
      });
    },
  });

  // Load organization data into form
  useEffect(() => {
    if (organization) {
      form.reset({
        name: organization.name || "",
        subdomain: organization.subdomain || "",
        logoUrl: organization.logoUrl || "",
        primaryColor: organization.primaryColor || "#3B82F6",
        emailFrom: organization.emailFrom || "",
      });
      setLogoPreview(organization.logoUrl || "");
    }
  }, [organization, form]);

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

  if (isLoading || !isAuthenticated || orgLoading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading branding settings...</p>
        </div>
      </div>
    );
  }

  const onSubmit = (data: BrandingFormData) => {
    updateBrandingMutation.mutate(data);
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: "Error",
          description: "Logo file must be less than 5MB",
          variant: "destructive",
        });
        return;
      }

      if (!file.type.startsWith('image/')) {
        toast({
          title: "Error",
          description: "Please upload a valid image file",
          variant: "destructive",
        });
        return;
      }

      setLogoFile(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);

      // Upload immediately
      uploadLogoMutation.mutate(file);
    }
  };

  const resetLogo = () => {
    setLogoFile(null);
    setLogoPreview("");
    form.setValue('logoUrl', "");
  };

  const previewUrl = `https://${form.watch('subdomain')}.novumdesk.com`;

  const isCurrentUserAdmin = user?.organizations?.[0]?.role === 'admin';

  if (!isCurrentUserAdmin && user) {
    return (
      <MainLayout title="Branding" subtitle="Customize your organization's appearance">
        <div className="flex-1 p-6 overflow-auto scrollbar-thin">
          <div className="text-center py-12 text-muted-foreground">
            <Palette className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">Access Denied</h3>
            <p className="text-sm">Only administrators can modify branding settings</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Branding" subtitle="Customize your organization's appearance">
      <div className="flex-1 p-6 overflow-auto scrollbar-thin">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Branding</h1>
            <p className="text-muted-foreground">Customize your help center and customer-facing content</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Branding Form */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Palette className="w-5 h-5 mr-2" />
                  Brand Identity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Organization Name</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Your Company Name" 
                              {...field}
                              data-testid="input-org-name"
                            />
                          </FormControl>
                          <FormDescription>
                            This will be displayed on your help center and emails
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="subdomain"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Subdomain</FormLabel>
                          <FormControl>
                            <div className="flex">
                              <Input 
                                placeholder="yourcompany" 
                                {...field}
                                className="rounded-r-none"
                                data-testid="input-subdomain"
                              />
                              <div className="inline-flex items-center px-3 rounded-r-lg border border-l-0 border-input bg-muted text-muted-foreground text-sm">
                                .novumdesk.com
                              </div>
                            </div>
                          </FormControl>
                          <FormDescription>
                            Your help center will be available at {previewUrl}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="emailFrom"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email From Address</FormLabel>
                          <FormControl>
                            <Input 
                              type="email"
                              placeholder="support@yourcompany.com" 
                              {...field}
                              data-testid="input-email-from"
                            />
                          </FormControl>
                          <FormDescription>
                            Email address for outgoing notifications (leave empty to use helpdesk@novumdesk.com)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </form>
                </Form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Image className="w-5 h-5 mr-2" />
                  Logo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <Label className="text-sm font-medium">Company Logo</Label>
                  <div className="mt-2">
                    <div className="flex items-center space-x-4">
                      <div className="w-20 h-20 bg-muted rounded-lg flex items-center justify-center overflow-hidden">
                        {logoPreview ? (
                          <img 
                            src={logoPreview} 
                            alt="Logo preview" 
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Image className="w-8 h-8 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="relative"
                          disabled={uploadLogoMutation.isPending}
                          data-testid="button-upload-logo"
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          {uploadLogoMutation.isPending ? "Uploading..." : "Upload Logo"}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleLogoUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                        </Button>
                        {logoPreview && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={resetLogo}
                            data-testid="button-reset-logo"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Upload a PNG or JPG file. Max size: 5MB. Recommended: 200x200px
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Primary Color</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <Form {...form}>
                  <FormField
                    control={form.control}
                    name="primaryColor"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Brand Color</FormLabel>
                        <div className="space-y-4">
                          <div className="flex items-center space-x-4">
                            <FormControl>
                              <Input 
                                type="color" 
                                {...field}
                                className="w-16 h-10 p-1 rounded cursor-pointer"
                                data-testid="input-color-picker"
                              />
                            </FormControl>
                            <FormControl>
                              <Input 
                                placeholder="#3B82F6" 
                                {...field}
                                className="font-mono uppercase"
                                data-testid="input-color-text"
                              />
                            </FormControl>
                          </div>
                          <div>
                            <Label className="text-sm font-medium mb-2 block">Preset Colors</Label>
                            <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
                              {defaultColors.map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  className={`w-10 h-10 rounded-lg border-2 transition-all ${
                                    field.value === color 
                                      ? 'border-foreground scale-110' 
                                      : 'border-border hover:border-muted-foreground'
                                  }`}
                                  style={{ backgroundColor: color }}
                                  onClick={() => field.onChange(color)}
                                  data-testid={`color-preset-${color}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <FormDescription>
                          This color will be used for buttons, links, and accents throughout your help center
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </Form>
              </CardContent>
            </Card>

            <div className="flex justify-end space-x-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => form.reset()}
                data-testid="button-reset-branding"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset Changes
              </Button>
              <Button
                onClick={form.handleSubmit(onSubmit)}
                disabled={updateBrandingMutation.isPending}
                data-testid="button-save-branding"
              >
                <Save className="w-4 h-4 mr-2" />
                {updateBrandingMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>

          {/* Preview Panel */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Eye className="w-5 h-5 mr-2" />
                  Preview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-4 bg-background border rounded-lg">
                    <div className="flex items-center space-x-3 mb-4">
                      <div className="w-8 h-8 bg-muted rounded flex items-center justify-center overflow-hidden">
                        {logoPreview ? (
                          <img 
                            src={logoPreview} 
                            alt="Logo" 
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Image className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                      <h3 className="font-semibold">
                        {form.watch('name') || 'Your Company'}
                      </h3>
                    </div>
                    
                    <div className="space-y-3">
                      <button
                        type="button"
                        className="w-full py-2 px-4 rounded text-white text-sm font-medium"
                        style={{ backgroundColor: form.watch('primaryColor') }}
                      >
                        Contact Support
                      </button>
                      
                      <div className="text-xs text-muted-foreground">
                        <span 
                          className="underline"
                          style={{ color: form.watch('primaryColor') }}
                        >
                          Browse Help Articles
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Help Center URL</Label>
                    <div className="flex items-center space-x-2">
                      <Globe className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground break-all">
                        {previewUrl}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Email From</Label>
                    <div className="text-sm text-muted-foreground">
                      {form.watch('emailFrom') || 'helpdesk@novumdesk.com'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Brand Guidelines</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4 text-sm">
                  <div>
                    <h4 className="font-medium mb-2">Logo Usage</h4>
                    <ul className="text-muted-foreground space-y-1 text-xs">
                      <li>• Use high-resolution images (min 200x200px)</li>
                      <li>• Maintain aspect ratio</li>
                      <li>• Ensure good contrast on backgrounds</li>
                    </ul>
                  </div>
                  
                  <div>
                    <h4 className="font-medium mb-2">Color Guidelines</h4>
                    <ul className="text-muted-foreground space-y-1 text-xs">
                      <li>• Choose colors with good accessibility</li>
                      <li>• Test on different backgrounds</li>
                      <li>• Consider your brand identity</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
