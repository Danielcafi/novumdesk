import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Lightbulb, 
  TrendingUp, 
  MessageSquare, 
  Target, 
  Plus,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Brain,
  Zap
} from 'lucide-react';

interface Suggestion {
  id: string;
  type: 'missing_query' | 'improve_response' | 'add_keywords' | 'category_suggestion';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  confidence: number;
  data: any;
  action?: string;
}

interface ChatbotSuggestionsProps {
  onApplySuggestion?: (suggestion: Suggestion) => void;
}

export function ChatbotSuggestions({ onApplySuggestion }: ChatbotSuggestionsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [appliedSuggestions, setAppliedSuggestions] = useState<Set<string>>(new Set());

  // Mock data - in a real app, this would come from an AI analysis API
  const { data: suggestions, isLoading } = useQuery({
    queryKey: ['/api/chatbot/suggestions'],
    queryFn: async () => {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      return [
        {
          id: '1',
          type: 'missing_query',
          title: 'Add password reset query',
          description: 'Users frequently ask about password resets but you don\'t have a specific query for it.',
          priority: 'high',
          confidence: 95,
          data: {
            suggestedQuery: 'How do I reset my password?',
            suggestedResponse: 'To reset your password, go to the login page and click "Forgot Password". Enter your email address and follow the instructions in the email we send you.',
            suggestedKeywords: ['password', 'reset', 'forgot', 'login'],
            suggestedCategory: 'Account & Login'
          },
          action: 'create_query'
        },
        {
          id: '2',
          type: 'improve_response',
          title: 'Improve billing response',
          description: 'Your billing response could be more helpful with specific payment methods and contact information.',
          priority: 'medium',
          confidence: 87,
          data: {
            currentResponse: 'We accept various payment methods.',
            suggestedResponse: 'We accept all major credit cards (Visa, MasterCard, American Express), PayPal, and bank transfers. For questions about billing, contact us at billing@company.com or call 1-800-123-4567.',
            queryId: 'billing-query-1'
          },
          action: 'update_response'
        },
        {
          id: '3',
          type: 'add_keywords',
          title: 'Add more keywords to support query',
          description: 'Your support contact query could benefit from additional keywords to catch more variations.',
          priority: 'low',
          confidence: 78,
          data: {
            currentKeywords: ['support', 'help'],
            suggestedKeywords: ['support', 'help', 'contact', 'assistance', 'ticket', 'issue'],
            queryId: 'support-query-1'
          },
          action: 'update_keywords'
        },
        {
          id: '4',
          type: 'category_suggestion',
          title: 'Create API category',
          description: 'You have several API-related queries that could be better organized under a dedicated category.',
          priority: 'medium',
          confidence: 82,
          data: {
            suggestedCategory: 'API & Integration',
            affectedQueries: ['How do I get an API key?', 'What are the API rate limits?', 'How do I authenticate with the API?']
          },
          action: 'create_category'
        },
        {
          id: '5',
          type: 'missing_query',
          title: 'Add refund policy query',
          description: 'Based on customer support tickets, users frequently ask about refund policies.',
          priority: 'high',
          confidence: 91,
          data: {
            suggestedQuery: 'What is your refund policy?',
            suggestedResponse: 'We offer a 30-day money-back guarantee for all subscriptions. Refunds are processed within 5-7 business days. To request a refund, contact our support team with your order number.',
            suggestedKeywords: ['refund', 'money back', 'guarantee', 'cancel'],
            suggestedCategory: 'Billing & Payments'
          },
          action: 'create_query'
        }
      ] as Suggestion[];
    },
  });

  const applySuggestionMutation = useMutation({
    mutationFn: async (suggestion: Suggestion) => {
      switch (suggestion.action) {
        case 'create_query':
          return await apiRequest('POST', '/api/chatbot/queries', {
            query: suggestion.data.suggestedQuery,
            response: suggestion.data.suggestedResponse,
            keywords: suggestion.data.suggestedKeywords,
            category: suggestion.data.suggestedCategory,
            priority: suggestion.priority,
            isActive: true
          });
        case 'update_response':
          return await apiRequest('PATCH', `/api/chatbot/queries/${suggestion.data.queryId}`, {
            response: suggestion.data.suggestedResponse
          });
        case 'update_keywords':
          return await apiRequest('PATCH', `/api/chatbot/queries/${suggestion.data.queryId}`, {
            keywords: suggestion.data.suggestedKeywords
          });
        default:
          throw new Error('Unknown action');
      }
    },
    onSuccess: (data, suggestion) => {
      setAppliedSuggestions(prev => new Set([...prev, suggestion.id]));
      queryClient.invalidateQueries({ queryKey: ['/api/chatbot/queries'] });
      toast({
        title: "Suggestion applied",
        description: `${suggestion.title} has been applied successfully`,
      });
      onApplySuggestion?.(suggestion);
    },
    onError: (error: any, suggestion) => {
      toast({
        title: "Failed to apply suggestion",
        description: error.message || "Could not apply suggestion",
        variant: "destructive",
      });
    },
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300';
      case 'low': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
    }
  };

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'missing_query': return <Plus className="w-4 h-4" />;
      case 'improve_response': return <MessageSquare className="w-4 h-4" />;
      case 'add_keywords': return <Target className="w-4 h-4" />;
      case 'category_suggestion': return <TrendingUp className="w-4 h-4" />;
      default: return <Lightbulb className="w-4 h-4" />;
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return 'text-green-600';
    if (confidence >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Brain className="w-5 h-5 mr-2" />
            AI Suggestions
          </CardTitle>
          <CardDescription>
            Analyzing your chatbot to provide intelligent recommendations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-muted rounded w-full mb-1"></div>
                <div className="h-3 bg-muted rounded w-2/3"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!suggestions || suggestions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Brain className="w-5 h-5 mr-2" />
            AI Suggestions
          </CardTitle>
          <CardDescription>
            No suggestions available at the moment
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              Your chatbot is performing well! We'll continue monitoring and provide suggestions as needed.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const highPrioritySuggestions = suggestions.filter(s => s.priority === 'high');
  const mediumPrioritySuggestions = suggestions.filter(s => s.priority === 'medium');
  const lowPrioritySuggestions = suggestions.filter(s => s.priority === 'low');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Brain className="w-5 h-5 mr-2" />
          AI-Powered Suggestions
        </CardTitle>
        <CardDescription>
          Intelligent recommendations to improve your chatbot's performance
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="all">All ({suggestions.length})</TabsTrigger>
            <TabsTrigger value="high">High ({highPrioritySuggestions.length})</TabsTrigger>
            <TabsTrigger value="medium">Medium ({mediumPrioritySuggestions.length})</TabsTrigger>
            <TabsTrigger value="low">Low ({lowPrioritySuggestions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {suggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isApplied={appliedSuggestions.has(suggestion.id)}
                onApply={() => applySuggestionMutation.mutate(suggestion)}
                isLoading={applySuggestionMutation.isPending}
                getPriorityColor={getPriorityColor}
                getSuggestionIcon={getSuggestionIcon}
                getConfidenceColor={getConfidenceColor}
              />
            ))}
          </TabsContent>

          <TabsContent value="high" className="space-y-4">
            {highPrioritySuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isApplied={appliedSuggestions.has(suggestion.id)}
                onApply={() => applySuggestionMutation.mutate(suggestion)}
                isLoading={applySuggestionMutation.isPending}
                getPriorityColor={getPriorityColor}
                getSuggestionIcon={getSuggestionIcon}
                getConfidenceColor={getConfidenceColor}
              />
            ))}
          </TabsContent>

          <TabsContent value="medium" className="space-y-4">
            {mediumPrioritySuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isApplied={appliedSuggestions.has(suggestion.id)}
                onApply={() => applySuggestionMutation.mutate(suggestion)}
                isLoading={applySuggestionMutation.isPending}
                getPriorityColor={getPriorityColor}
                getSuggestionIcon={getSuggestionIcon}
                getConfidenceColor={getConfidenceColor}
              />
            ))}
          </TabsContent>

          <TabsContent value="low" className="space-y-4">
            {lowPrioritySuggestions.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                isApplied={appliedSuggestions.has(suggestion.id)}
                onApply={() => applySuggestionMutation.mutate(suggestion)}
                isLoading={applySuggestionMutation.isPending}
                getPriorityColor={getPriorityColor}
                getSuggestionIcon={getSuggestionIcon}
                getConfidenceColor={getConfidenceColor}
              />
            ))}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

interface SuggestionCardProps {
  suggestion: Suggestion;
  isApplied: boolean;
  onApply: () => void;
  isLoading: boolean;
  getPriorityColor: (priority: string) => string;
  getSuggestionIcon: (type: string) => React.ReactNode;
  getConfidenceColor: (confidence: number) => string;
}

function SuggestionCard({ 
  suggestion, 
  isApplied, 
  onApply, 
  isLoading, 
  getPriorityColor, 
  getSuggestionIcon, 
  getConfidenceColor 
}: SuggestionCardProps) {
  return (
    <div className="p-4 border rounded-lg space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          <div className="p-2 bg-primary/10 rounded-lg">
            {getSuggestionIcon(suggestion.type)}
          </div>
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-1">
              <h4 className="font-medium">{suggestion.title}</h4>
              <Badge className={getPriorityColor(suggestion.priority)}>
                {suggestion.priority}
              </Badge>
              <Badge variant="outline" className={getConfidenceColor(suggestion.confidence)}>
                <Sparkles className="w-3 h-3 mr-1" />
                {suggestion.confidence}% confidence
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              {suggestion.description}
            </p>
            
            {/* Show suggestion details based on type */}
            {suggestion.type === 'missing_query' && (
              <div className="space-y-2 p-3 bg-muted/30 rounded-lg">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Suggested Query:</span>
                  <p className="text-sm font-mono bg-background p-2 rounded border mt-1">
                    {suggestion.data.suggestedQuery}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Suggested Response:</span>
                  <p className="text-sm bg-background p-2 rounded border mt-1">
                    {suggestion.data.suggestedResponse}
                  </p>
                </div>
                <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                  <span>Keywords: {suggestion.data.suggestedKeywords?.join(', ')}</span>
                  <span>Category: {suggestion.data.suggestedCategory}</span>
                </div>
              </div>
            )}
            
            {suggestion.type === 'improve_response' && (
              <div className="space-y-2 p-3 bg-muted/30 rounded-lg">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Current Response:</span>
                  <p className="text-sm bg-background p-2 rounded border mt-1">
                    {suggestion.data.currentResponse}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Suggested Improvement:</span>
                  <p className="text-sm bg-background p-2 rounded border mt-1">
                    {suggestion.data.suggestedResponse}
                  </p>
                </div>
              </div>
            )}
            
            {suggestion.type === 'add_keywords' && (
              <div className="space-y-2 p-3 bg-muted/30 rounded-lg">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Current Keywords:</span>
                  <p className="text-sm bg-background p-2 rounded border mt-1">
                    {suggestion.data.currentKeywords?.join(', ')}
                  </p>
                </div>
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Suggested Keywords:</span>
                  <p className="text-sm bg-background p-2 rounded border mt-1">
                    {suggestion.data.suggestedKeywords?.join(', ')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {isApplied ? (
            <Badge variant="default" className="bg-green-100 text-green-800">
              <CheckCircle className="w-3 h-3 mr-1" />
              Applied
            </Badge>
          ) : (
            <Button
              size="sm"
              onClick={onApply}
              disabled={isLoading}
            >
              <Zap className="w-3 h-3 mr-1" />
              Apply
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
