import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { AlertCircle, CheckCircle, Send, ArrowLeft, Mail, FileText } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PublicChatbotWidget } from "@/components/chatbot/PublicChatbotWidget";
import { applyBrandingColors, adjustColorBrightness } from "@/lib/colorUtils";

// Helper function to get organization subdomain from URL or context
function getOrganizationSubdomain(): string | null {
  // Check if we're on a subdomain (e.g., acme.novumdesk.com)
  const hostname = window.location.hostname;
  if (hostname.includes('.') && !hostname.includes('localhost') && !hostname.includes('127.0.0.1')) {
    const subdomain = hostname.split('.')[0];
    if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
      return subdomain;
    }
  }
  
  // Fallback to URL parameter (e.g., /public/contact/acme)
  return null;
}

interface ContactFormField {
  name: string;
  label: string;
  type: "text" | "email" | "textarea" | "select" | "checkbox" | "radio";
  required: boolean;
  options?: string[];
  placeholder?: string;
}

interface ContactForm {
  id: string;
  name: string;
  title: string;
  description?: string;
  fields: ContactFormField[];
  isActive: boolean;
}

interface Organization {
  id: string;
  name: string;
  subdomain: string;
  logoUrl?: string;
  primaryColor: string;
}

export default function PublicContactForm() {
  const params = useParams<{ subdomain: string; formId?: string }>();
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  // Get organization subdomain from URL parameter or hostname
  const organizationSubdomain = params.subdomain || getOrganizationSubdomain();

  // Get form ID from URL params or query params
  const urlParams = new URLSearchParams(window.location.search);
  const formId = params.formId || urlParams.get('form');

  // Fetch organization info
  const { data: organization } = useQuery({
    queryKey: [`/api/public/org/${organizationSubdomain}`],
    enabled: !!organizationSubdomain,
  });

  // Fetch contact forms for this organization
  const { data: contactForms = [] } = useQuery({
    queryKey: [`/api/public/contact/${organizationSubdomain}/forms`],
    enabled: !!organizationSubdomain,
  });

  // Apply organization branding - moved before conditional returns
  useEffect(() => {
    if (organization?.primaryColor) {
      applyBrandingColors(organization.primaryColor);
    }
  }, [organization]);

  // Get the specific form or first active form
  const contactForm = formId 
    ? contactForms.find((form: ContactForm) => form.id === formId)
    : contactForms.find((form: ContactForm) => form.isActive);

  // Create dynamic schema based on form fields
  const createFormSchema = (fields: ContactFormField[]) => {
    const schemaObj: Record<string, any> = {};
    
    fields.forEach(field => {
      switch (field.type) {
        case 'email':
          schemaObj[field.name] = field.required 
            ? z.string().email('Please enter a valid email address')
            : z.string().email('Please enter a valid email address').optional();
          break;
        case 'checkbox':
          schemaObj[field.name] = field.required 
            ? z.boolean().refine(val => val === true, 'This field is required')
            : z.boolean().optional();
          break;
        default:
          schemaObj[field.name] = field.required 
            ? z.string().min(1, `${field.label} is required`)
            : z.string().optional();
      }
    });
    
    return z.object(schemaObj);
  };

  // Only initialize form if contactForm is available
  const formSchema = contactForm ? createFormSchema(contactForm.fields) : z.object({});
  
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: contactForm?.fields.reduce((acc, field) => {
      acc[field.name] = field.type === 'checkbox' ? false : '';
      return acc;
    }, {} as Record<string, any>) || {},
  });

  // Submit form mutation - moved before conditional returns
  const submitFormMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch(`/api/public/contact/${params.subdomain}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId: contactForm?.id,
          data: data,
        }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to submit form');
      }
      
      return response.json();
    },
    onMutate: () => {
      setSubmitStatus('submitting');
    },
    onSuccess: () => {
      setSubmitStatus('success');
      setSubmitMessage('Thank you! Your message has been sent successfully.');
      form.reset();
    },
    onError: (error: Error) => {
      setSubmitStatus('error');
      setSubmitMessage(error.message || 'Failed to submit form. Please try again.');
    },
  });

  const handleSubmit = (data: any) => {
    submitFormMutation.mutate(data);
  };

  // Early return guards - must be after all hooks
  if (!organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Organization Not Found</h1>
          <p className="text-gray-600 mt-2">The organization you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  if (!contactForm) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center space-x-4">
                {organization.logoUrl && (
                  <img 
                    src={organization.logoUrl} 
                    alt={organization.name}
                    className="h-8 w-auto"
                    data-testid="organization-logo"
                  />
                )}
                <div>
                  <h1 className="text-lg font-semibold text-gray-900" data-testid="organization-name">
                    {organization.name}
                  </h1>
                  <p className="text-sm text-gray-500">Contact Us</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900">Contact Form Not Available</h1>
            <p className="text-gray-600 mt-2">No active contact forms are available at this time.</p>
          </div>
        </main>
      </div>
    );
  }


  const renderFormField = (field: ContactFormField) => {
    switch (field.type) {
      case 'textarea':
        return (
          <FormField
            key={field.name}
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
              <FormItem>
                <FormLabel>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={field.placeholder}
                    {...formField}
                    data-testid={`field-${field.name}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case 'select':
        return (
          <FormField
            key={field.name}
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
              <FormItem>
                <FormLabel>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </FormLabel>
                <FormControl>
                  <Select onValueChange={formField.onChange} value={formField.value}>
                    <SelectTrigger data-testid={`field-${field.name}`}>
                      <SelectValue placeholder={field.placeholder || `Select ${field.label}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options?.map((option, index) => (
                        <SelectItem key={index} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case 'radio':
        return (
          <FormField
            key={field.name}
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
              <FormItem>
                <FormLabel>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </FormLabel>
                <FormControl>
                  <RadioGroup
                    onValueChange={formField.onChange}
                    value={formField.value}
                    data-testid={`field-${field.name}`}
                  >
                    {field.options?.map((option, index) => (
                      <div key={index} className="flex items-center space-x-2">
                        <RadioGroupItem value={option} id={`${field.name}-${index}`} />
                        <Label htmlFor={`${field.name}-${index}`}>{option}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );

      case 'checkbox':
        return (
          <FormField
            key={field.name}
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
              <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={formField.value}
                    onCheckedChange={formField.onChange}
                    data-testid={`field-${field.name}`}
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel>
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </FormLabel>
                </div>
              </FormItem>
            )}
          />
        );

      default: // text, email
        return (
          <FormField
            key={field.name}
            control={form.control}
            name={field.name}
            render={({ field: formField }) => (
              <FormItem>
                <FormLabel>
                  {field.label}
                  {field.required && <span className="text-red-500 ml-1">*</span>}
                </FormLabel>
                <FormControl>
                  <Input
                    type={field.type}
                    placeholder={field.placeholder}
                    {...formField}
                    data-testid={`field-${field.name}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              {organization.logoUrl && (
                <img 
                  src={organization.logoUrl} 
                  alt={organization.name}
                  className="h-10 w-auto"
                  data-testid="organization-logo"
                />
              )}
              <div>
                <h1 className="text-xl font-bold text-gray-900" data-testid="organization-name">
                  {organization.name}
                </h1>
                <p className="text-sm text-gray-500">Contact Us</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="sm" asChild>
                <a href={`/public/help/${organization.subdomain}`}>
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Help Center
                </a>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Form Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-2">
            <Card className="shadow-xl border-0 bg-white/80 backdrop-blur-sm">
              <CardHeader className="text-center pb-6">
                <CardTitle className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent" data-testid="form-title">
                  {contactForm.title}
                </CardTitle>
                {contactForm.description && (
                  <p className="text-gray-600 mt-2" data-testid="form-description">
                    {contactForm.description}
                  </p>
                )}
              </CardHeader>
              <CardContent className="px-8 pb-8">
                {submitStatus === 'success' ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle className="h-8 w-8 text-green-600" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Message Sent!</h3>
                    <p className="text-gray-600" data-testid="success-message">
                      {submitMessage}
                    </p>
                    <Button 
                      variant="outline" 
                      className="mt-6"
                      onClick={() => {
                        setSubmitStatus('idle');
                        form.reset();
                      }}
                    >
                      Send Another Message
                    </Button>
                  </div>
                ) : (
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                      {submitStatus === 'error' && (
                        <Alert variant="destructive" className="mb-6">
                          <AlertCircle className="h-4 w-4" />
                          <AlertDescription data-testid="error-message">
                            {submitMessage}
                          </AlertDescription>
                        </Alert>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {contactForm.fields.map(renderFormField)}
                      </div>

                      <div className="pt-4">
                        <Button 
                          type="submit" 
                          className="w-full h-12 text-lg font-semibold shadow-lg text-white" 
                          style={{
                            background: organization?.primaryColor 
                              ? `linear-gradient(to right, ${organization.primaryColor}, ${adjustColorBrightness(organization.primaryColor, -10)})`
                              : undefined
                          }}
                          onMouseEnter={(e) => {
                            if (organization?.primaryColor) {
                              e.currentTarget.style.background = `linear-gradient(to right, ${adjustColorBrightness(organization.primaryColor, -10)}, ${adjustColorBrightness(organization.primaryColor, -20)})`;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (organization?.primaryColor) {
                              e.currentTarget.style.background = `linear-gradient(to right, ${organization.primaryColor}, ${adjustColorBrightness(organization.primaryColor, -10)})`;
                            }
                          }}
                          disabled={submitStatus === 'submitting'}
                          data-testid="submit-button"
                        >
                          {submitStatus === 'submitting' ? (
                            <>
                              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                              Sending Message...
                            </>
                          ) : (
                            <>
                              <Send className="h-5 w-5 mr-3" />
                              Send Message
                            </>
                          )}
                        </Button>
                      </div>
                    </form>
                  </Form>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Contact Info */}
            <Card className="bg-white/80 backdrop-blur-sm border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">Get in Touch</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div 
                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{
                      backgroundColor: organization?.primaryColor ? adjustColorBrightness(organization.primaryColor, 80) : undefined
                    }}
                  >
                    <Mail 
                      className="w-4 h-4" 
                      style={{ color: organization?.primaryColor || undefined }}
                    />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">Email Support</p>
                    <p className="text-sm text-gray-600">We'll respond within 24 hours</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">Quick Response</p>
                    <p className="text-sm text-gray-600">Average response time: 2 hours</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <FileText className="w-4 h-4 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">Detailed Support</p>
                    <p className="text-sm text-gray-600">We provide comprehensive help</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Help Center Link */}
            <Card 
              className="border-0 shadow-lg"
              style={{
                background: organization?.primaryColor 
                  ? `linear-gradient(to bottom right, ${adjustColorBrightness(organization.primaryColor, 85)}, ${adjustColorBrightness(organization.primaryColor, 75)})`
                  : undefined
              }}
            >
              <CardContent className="p-6 text-center">
                <div 
                  className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
                  style={{
                    backgroundColor: organization?.primaryColor ? adjustColorBrightness(organization.primaryColor, 80) : undefined
                  }}
                >
                  <FileText 
                    className="w-6 h-6" 
                    style={{ color: organization?.primaryColor || undefined }}
                  />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Need Quick Help?</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Check our help center for instant answers to common questions.
                </p>
                <Button variant="outline" size="sm" asChild>
                  <a href={`/public/help/${organization.subdomain}`}>
                    Visit Help Center
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Chatbot Widget */}
      {organization && (
        <PublicChatbotWidget
          organizationId={organization.id}
          organizationName={organization.name}
          organizationSubdomain={organizationSubdomain || ''}
          isOpen={isChatbotOpen}
          onToggle={() => setIsChatbotOpen(!isChatbotOpen)}
        />
      )}
    </div>
  );
}