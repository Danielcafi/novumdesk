import React, { useState, useEffect } from 'react';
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
import { 
  Bot, 
  Lightbulb, 
  Target, 
  MessageSquare, 
  Hash, 
  Zap,
  CheckCircle,
  AlertCircle,
  Info
} from 'lucide-react';

const chatbotQuerySchema = z.object({
  query: z.string().min(1, "Query is required").max(500, "Query too long"),
  response: z.string().min(1, "Response is required").max(2000, "Response too long"),
  keywords: z.string().optional(),
  category: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  isActive: z.boolean().default(true),
});

type ChatbotQueryData = z.infer<typeof chatbotQuerySchema>;

interface ChatbotQuery {
  id: string;
  organizationId: string;
  query: string;
  response: string;
  keywords?: string[];
  category?: string;
  priority: 'low' | 'medium' | 'high';
  useCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ChatbotQueryEditorProps {
  query?: ChatbotQuery;
  isOpen: boolean;
  onClose: () => void;
  mode: 'create' | 'edit';
}

const predefinedCategories = [
  'Account & Login',
  'Billing & Payments',
  'Technical Support',
  'Product Features',
  'Troubleshooting',
  'General Questions',
  'Refunds & Returns',
  'Security',
  'API & Integration',
  'Other'
];

const querySuggestions = [
  {
    category: 'Account & Login',
    queries: [
      'How do I reset my password?',
      'How do I change my email address?',
      'How do I delete my account?',
      'How do I enable two-factor authentication?'
    ]
  },
  {
    category: 'Billing & Payments',
    queries: [
      'How do I update my payment method?',
      'How do I cancel my subscription?',
      'How do I get a refund?',
      'What payment methods do you accept?'
    ]
  },
  {
    category: 'Technical Support',
    queries: [
      'How do I contact technical support?',
      'What are your system requirements?',
      'How do I report a bug?',
      'How do I check server status?'
    ]
  }
];

export function ChatbotQueryEditor({ query, isOpen, onClose, mode }: ChatbotQueryEditorProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState(query?.category || '');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const form = useForm<ChatbotQueryData>({
    resolver: zodResolver(chatbotQuerySchema),
    defaultValues: {
      query: '',
      response: '',
      keywords: '',
      category: '',
      priority: 'medium',
      isActive: true,
    },
  });

  // Reset form when query prop changes or dialog opens
  useEffect(() => {
    if (isOpen) {
      if (query && mode === 'edit') {
        // Populate form with existing query data
        form.reset({
          query: query.query || '',
          response: query.response || '',
          keywords: query.keywords?.join(', ') || '',
          category: query.category || '',
          priority: query.priority || 'medium',
          isActive: query.isActive ?? true,
        });
        setSelectedCategory(query.category || '');
      } else {
        // Reset form for new query
        form.reset({
          query: '',
          response: '',
          keywords: '',
          category: '',
          priority: 'medium',
          isActive: true,
        });
        setSelectedCategory('');
      }
    }
  }, [query, isOpen, mode, form]);

  const createMutation = useMutation({
    mutationFn: async (data: ChatbotQueryData) => {
      const payload = {
        ...data,
        keywords: data.keywords ? data.keywords.split(',').map(k => k.trim()).filter(Boolean) : [],
      };
      return await apiRequest('POST', '/api/chatbot/queries', payload);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Chatbot query created successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/chatbot/queries'] });
      onClose();
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create chatbot query",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: ChatbotQueryData) => {
      const payload = {
        ...data,
        keywords: data.keywords ? data.keywords.split(',').map(k => k.trim()).filter(Boolean) : [],
      };
      return await apiRequest('PATCH', `/api/chatbot/queries/${query?.id}`, payload);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Chatbot query updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/chatbot/queries'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update chatbot query",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ChatbotQueryData) => {
    if (mode === 'create') {
      createMutation.mutate(data);
    } else {
      updateMutation.mutate(data);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    form.setValue('query', suggestion);
    setShowSuggestions(false);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'low': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Bot className="w-5 h-5" />
            <span>{mode === 'create' ? 'Create New' : 'Edit'} Chatbot Query</span>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="basic" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="basic" className="flex items-center">
              <MessageSquare className="w-4 h-4 mr-2" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="advanced" className="flex items-center">
              <Target className="w-4 h-4 mr-2" />
              Advanced
            </TabsTrigger>
            <TabsTrigger value="preview" className="flex items-center">
              <CheckCircle className="w-4 h-4 mr-2" />
              Preview
            </TabsTrigger>
          </TabsList>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <TabsContent value="basic" className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="query"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center space-x-2">
                            <span>Customer Query</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setShowSuggestions(!showSuggestions)}
                            >
                              <Lightbulb className="w-4 h-4" />
                            </Button>
                          </FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="e.g., How do I reset my password?"
                              className="min-h-[100px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            The question or statement a customer might ask
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {showSuggestions && (
                      <div className="p-4 border rounded-lg bg-muted/30">
                        <h4 className="font-medium mb-3">Query Suggestions</h4>
                        <div className="space-y-3">
                          {querySuggestions.map((category) => (
                            <div key={category.category}>
                              <h5 className="text-sm font-medium text-muted-foreground mb-2">
                                {category.category}
                              </h5>
                              <div className="flex flex-wrap gap-2">
                                {category.queries.map((suggestion) => (
                                  <Button
                                    key={suggestion}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleSuggestionClick(suggestion)}
                                    className="text-xs"
                                  >
                                    {suggestion}
                                  </Button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <FormField
                      control={form.control}
                      name="response"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Bot Response</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Provide a helpful response..."
                              className="min-h-[200px]"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            The response the chatbot will give to this query
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category</FormLabel>
                        <Select onValueChange={(value) => {
                          field.onChange(value);
                          setSelectedCategory(value);
                        }} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {predefinedCategories.map((category) => (
                              <SelectItem key={category} value={category}>
                                {category}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Categorize this query for better organization
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="keywords"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Keywords</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="password, reset, login (comma separated)"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Additional keywords to help match this response
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              <TabsContent value="advanced" className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priority</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select priority" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="low">
                              <div className="flex items-center space-x-2">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <span>Low</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="medium">
                              <div className="flex items-center space-x-2">
                                <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                                <span>Medium</span>
                              </div>
                            </SelectItem>
                            <SelectItem value="high">
                              <div className="flex items-center space-x-2">
                                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                                <span>High</span>
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Higher priority queries are matched first when multiple queries could match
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
                          <FormLabel className="text-base">Active Status</FormLabel>
                          <FormDescription>
                            {field.value 
                              ? 'This query is currently active and will be used by the chatbot'
                              : 'This query is inactive and will be ignored by the chatbot'}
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
                </div>

                {/* Query Matching Insights */}
                <div className="p-4 border rounded-lg bg-muted/30">
                  <h4 className="font-medium mb-3 flex items-center">
                    <Target className="w-4 h-4 mr-2" />
                    Query Matching Insights
                  </h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Matching Strategy:</span>
                      <Badge variant="outline">
                        {form.watch('keywords') && form.watch('keywords')!.split(',').filter((k: string) => k.trim()).length > 0
                          ? 'Keyword + Query Match'
                          : 'Query Match Only'}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Query Length:</span>
                      <span className="font-medium">
                        {(form.watch('query') || '').length} characters
                        {(form.watch('query') || '').length > 100 && (
                          <span className="text-muted-foreground ml-2">(Consider shorter, clearer queries)</span>
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Keyword Count:</span>
                      <span className="font-medium">
                        {form.watch('keywords') 
                          ? form.watch('keywords')!.split(',').filter((k: string) => k.trim()).length
                          : 0} keywords
                      </span>
                    </div>
                    {form.watch('keywords') && form.watch('keywords')!.split(',').filter((k: string) => k.trim()).length === 0 && (
                      <Alert variant="default">
                        <Info className="h-4 w-4" />
                        <AlertDescription className="text-xs">
                          Adding keywords will help match variations of this query. For example, if the query is "reset password", add keywords like "forgot", "change", "update".
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </div>

                {/* Best Practices */}
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Advanced Tips:</strong>
                    <ul className="mt-2 space-y-1 text-sm">
                      <li>• Use natural language in queries to match customer intent</li>
                      <li>• Include common variations and synonyms in keywords (e.g., "reset", "change", "forgot" for password)</li>
                      <li>• Set higher priority for frequently asked questions</li>
                      <li>• Keep queries concise (50-100 characters work best)</li>
                      <li>• Test your queries in the Preview tab before saving</li>
                    </ul>
                  </AlertDescription>
                </Alert>

                {/* Query Status Summary */}
                {mode === 'edit' && query && (
                  <div className="p-4 border rounded-lg bg-muted/30">
                    <h4 className="font-medium mb-3 flex items-center">
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Query Statistics
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Times Used:</span>
                        <span className="font-medium ml-2">{query.useCount || 0}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Created:</span>
                        <span className="font-medium ml-2">
                          {new Date(query.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Last Updated:</span>
                        <span className="font-medium ml-2">
                          {new Date(query.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="preview" className="space-y-6">
                <div className="space-y-6">
                  <div>
                    <h4 className="font-medium mb-2">Chatbot Preview</h4>
                    <p className="text-sm text-muted-foreground mb-4">
                      See how your query and response will appear to customers in the chatbot widget
                    </p>
                  </div>

                  {/* Live Chatbot Simulation */}
                  <div className="border rounded-lg overflow-hidden bg-background shadow-sm">
                    <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center space-x-2">
                      <Bot className="w-5 h-5" />
                      <span className="font-medium">Chatbot Assistant</span>
                      {form.watch('isActive') ? (
                        <Badge variant="secondary" className="ml-auto">Active</Badge>
                      ) : (
                        <Badge variant="secondary" className="ml-auto bg-muted text-muted-foreground">Inactive</Badge>
                      )}
                    </div>
                    
                    <div className="p-4 space-y-4 min-h-[300px] max-h-[400px] overflow-y-auto bg-muted/20">
                      {/* Initial bot greeting */}
                      <div className="flex justify-start">
                        <div className="bg-background border rounded-lg p-3 max-w-[80%] shadow-sm">
                          <p className="text-sm">Hi! How can I help you today?</p>
                        </div>
                      </div>

                      {/* Customer query preview */}
                      {form.watch('query') && (
                        <div className="flex justify-end">
                          <div className="bg-primary text-primary-foreground rounded-lg p-3 max-w-[80%] shadow-sm">
                            <p className="text-sm">{form.watch('query')}</p>
                          </div>
                        </div>
                      )}

                      {/* Bot response preview */}
                      {form.watch('response') ? (
                        <div className="flex justify-start">
                          <div className="bg-background border rounded-lg p-3 max-w-[80%] shadow-sm">
                            <p className="text-sm whitespace-pre-wrap">{form.watch('response')}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-start">
                          <div className="bg-muted/50 border border-dashed rounded-lg p-3 max-w-[80%]">
                            <p className="text-sm text-muted-foreground italic">
                              Enter a bot response to see the preview...
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Query Details Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 border rounded-lg bg-muted/30">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm font-medium">Query Information</span>
                        <Badge className={getPriorityColor(form.watch('priority'))}>
                          {form.watch('priority')} Priority
                        </Badge>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Status:</span>
                          <span className="font-medium">
                            {form.watch('isActive') ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        {form.watch('category') && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Category:</span>
                            <Badge variant="outline">{form.watch('category')}</Badge>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Query Length:</span>
                          <span className="font-medium">
                            {(form.watch('query') || '').length} / 500 chars
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Response Length:</span>
                          <span className="font-medium">
                            {(form.watch('response') || '').length} / 2000 chars
                          </span>
                        </div>
                      </div>
                    </div>

                    {form.watch('keywords') && (
                      <div className="p-4 border rounded-lg bg-muted/30">
                        <span className="text-sm font-medium mb-3 block">Matching Keywords</span>
                        <div className="flex flex-wrap gap-2">
                          {form.watch('keywords')
                            ?.split(',')
                            .map((keyword: string, index: number) => {
                              const trimmed = keyword.trim();
                              return trimmed ? (
                                <Badge key={index} variant="outline" className="text-xs">
                                  <Hash className="w-3 h-3 mr-1" />
                                  {trimmed}
                                </Badge>
                              ) : null;
                            })
                            .filter(Boolean)}
                        </div>
                        {form.watch('keywords') && form.watch('keywords')!.split(',').filter((k: string) => k.trim()).length === 0 && (
                          <p className="text-xs text-muted-foreground mt-2">
                            Add keywords to improve query matching
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Validation Warnings */}
                  <div className="space-y-2">
                    {(!form.watch('query') || !form.watch('response')) && (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          {!form.watch('query') && !form.watch('response') && 'Please enter both a query and response'}
                          {!form.watch('query') && form.watch('response') && 'Please enter a customer query'}
                          {form.watch('query') && !form.watch('response') && 'Please enter a bot response'}
                        </AlertDescription>
                      </Alert>
                    )}
                    {form.watch('keywords') && form.watch('keywords')!.split(',').filter((k: string) => k.trim()).length === 0 && (
                      <Alert>
                        <Info className="h-4 w-4" />
                        <AlertDescription>
                          Adding keywords will help the chatbot match this query more accurately
                        </AlertDescription>
                      </Alert>
                    )}
                    {!form.watch('isActive') && (
                      <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                          This query is currently inactive and won't be used by the chatbot until you enable it
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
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
                  {isLoading ? 'Saving...' : mode === 'create' ? 'Create Query' : 'Update Query'}
                </Button>
              </div>
            </form>
          </Form>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
