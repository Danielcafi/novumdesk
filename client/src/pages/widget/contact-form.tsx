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
import { AlertCircle, CheckCircle, Send, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ContactFormField {
  name: string;
  label: string;
  type: "text" | "email" | "textarea" | "select" | "checkbox" | "radio" | "number" | "phone" | "url" | "date";
  required: boolean;
  options?: string[];
  placeholder?: string;
  helpText?: string;
}

interface ContactForm {
  id: string;
  name: string;
  title: string;
  description?: string;
  fields: ContactFormField[];
  isActive: boolean;
  settings?: {
    submitButtonText?: string;
    successMessage?: string;
  };
}

interface Organization {
  id: string;
  name: string;
  logoUrl?: string;
  primaryColor: string;
}

export default function WidgetContactForm() {
  const params = useParams<{ formId: string }>();
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [submitMessage, setSubmitMessage] = useState('');
  const [formData, setFormData] = useState<ContactForm | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);

  // Get organization from URL params
  const urlParams = new URLSearchParams(window.location.search);
  const org = urlParams.get('org');
  const theme = urlParams.get('theme') || 'light';
  const language = urlParams.get('lang') || 'en';

  // Fetch form data
  useEffect(() => {
    if (!params.formId || !org) return;

    const fetchFormData = async () => {
      try {
        const response = await fetch(`/api/widget/form/${params.formId}?org=${org}`);
        if (!response.ok) {
          throw new Error('Failed to fetch form data');
        }
        const data = await response.json();
        setFormData(data);
        setOrganization(data.organization);
      } catch (error) {
        console.error('Error fetching form data:', error);
        setSubmitStatus('error');
        setSubmitMessage('Failed to load form. Please try again.');
      }
    };

    fetchFormData();
  }, [params.formId, org]);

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
        case 'number':
          schemaObj[field.name] = field.required 
            ? z.number().min(0, 'Please enter a valid number')
            : z.number().min(0, 'Please enter a valid number').optional();
          break;
        default:
          schemaObj[field.name] = field.required 
            ? z.string().min(1, `${field.label} is required`)
            : z.string().optional();
      }
    });
    
    return z.object(schemaObj);
  };

  const formSchema = formData ? createFormSchema(formData.fields) : z.object({});
  
  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: formData?.fields.reduce((acc, field) => {
      acc[field.name] = field.type === 'checkbox' ? false : field.type === 'number' ? 0 : '';
      return acc;
    }, {} as Record<string, any>) || {},
  });

  // Submit form mutation
  const submitFormMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/widget/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formId: params.formId,
          org: org,
          data: data,
          source: 'widget'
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
    onSuccess: (result) => {
      setSubmitStatus('success');
      setSubmitMessage(result.message);
      form.reset();
      
      // Notify parent window
      if (window.parent !== window) {
        window.parent.postMessage({
          type: 'widget:success',
          data: result
        }, '*');
      }
    },
    onError: (error: Error) => {
      setSubmitStatus('error');
      setSubmitMessage(error.message || 'Failed to submit form. Please try again.');
      
      // Notify parent window
      if (window.parent !== window) {
        window.parent.postMessage({
          type: 'widget:error',
          data: { message: error.message }
        }, '*');
      }
    },
  });

  const handleSubmit = (data: any) => {
    // Notify parent window of submission
    if (window.parent !== window) {
      window.parent.postMessage({
        type: 'widget:submit',
        data: data
      }, '*');
    }
    
    submitFormMutation.mutate(data);
  };

  // Apply organization branding
  useEffect(() => {
    if (organization?.primaryColor) {
      document.documentElement.style.setProperty('--primary-color', organization.primaryColor);
    }
  }, [organization]);

  // Notify parent when loaded
  useEffect(() => {
    if (formData && window.parent !== window) {
      window.parent.postMessage({
        type: 'widget:loaded',
        data: { formId: params.formId }
      }, '*');
    }
  }, [formData, params.formId]);

  if (!formData || !organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading form...</p>
        </div>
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
                {field.helpText && (
                  <p className="text-xs text-muted-foreground">{field.helpText}</p>
                )}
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
                {field.helpText && (
                  <p className="text-xs text-muted-foreground">{field.helpText}</p>
                )}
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
                {field.helpText && (
                  <p className="text-xs text-muted-foreground">{field.helpText}</p>
                )}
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
                  {field.helpText && (
                    <p className="text-xs text-muted-foreground">{field.helpText}</p>
                  )}
                </div>
              </FormItem>
            )}
          />
        );

      default: // text, email, number, phone, url, date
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
                {field.helpText && (
                  <p className="text-xs text-muted-foreground">{field.helpText}</p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="p-6">
        <Card className="border-0 shadow-none">
          <CardHeader className="text-center pb-4">
            {organization.logoUrl && (
              <img 
                src={organization.logoUrl} 
                alt={organization.name}
                className="h-8 w-auto mx-auto mb-3"
              />
            )}
            <CardTitle className="text-xl" data-testid="form-title">
              {formData.title}
            </CardTitle>
            {formData.description && (
              <p className="text-sm text-gray-600 mt-2" data-testid="form-description">
                {formData.description}
              </p>
            )}
          </CardHeader>
          <CardContent>
            {submitStatus === 'success' ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Message Sent!</h3>
                <p className="text-gray-600" data-testid="success-message">
                  {submitMessage}
                </p>
              </div>
            ) : (
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  {submitStatus === 'error' && (
                    <Alert variant="destructive" className="mb-4">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription data-testid="error-message">
                        {submitMessage}
                      </AlertDescription>
                    </Alert>
                  )}

                  {formData.fields.map(renderFormField)}

                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={submitStatus === 'submitting'}
                    data-testid="submit-button"
                  >
                    {submitStatus === 'submitting' ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        {formData.settings?.submitButtonText || "Send Message"}
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
