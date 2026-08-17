import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  MessageCircle, 
  Target, 
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Filter
} from 'lucide-react';

interface ChatbotAnalytics {
  totalQueries: number;
  activeQueries: number;
  totalInteractions: number;
  successRate: number;
  averageResponseTime: number;
  topQueries: Array<{
    id: string;
    query: string;
    useCount: number;
    successRate: number;
  }>;
  categoryStats: Array<{
    category: string;
    count: number;
    interactions: number;
    successRate: number;
  }>;
  recentActivity: Array<{
    id: string;
    query: string;
    timestamp: string;
    success: boolean;
  }>;
  performanceMetrics: {
    dailyInteractions: Array<{
      date: string;
      interactions: number;
      successful: number;
    }>;
    weeklyTrends: Array<{
      week: string;
      interactions: number;
      successRate: number;
    }>;
  };
}

interface ChatbotAnalyticsProps {
  timeRange?: '7d' | '30d' | '90d' | '1y';
}

export function ChatbotAnalytics({ timeRange: initialTimeRange = '30d' }: ChatbotAnalyticsProps) {
  const [timeRange, setTimeRange] = useState(initialTimeRange);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Mock data - in a real app, this would come from an API
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['/api/chatbot/analytics', timeRange],
    queryFn: async () => {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      return {
        totalQueries: 45,
        activeQueries: 42,
        totalInteractions: 1247,
        successRate: 78.5,
        averageResponseTime: 1.2,
        topQueries: [
          { id: '1', query: 'How do I reset my password?', useCount: 156, successRate: 92 },
          { id: '2', query: 'What payment methods do you accept?', useCount: 134, successRate: 88 },
          { id: '3', query: 'How do I cancel my subscription?', useCount: 98, successRate: 85 },
          { id: '4', query: 'How do I contact support?', useCount: 87, successRate: 95 },
          { id: '5', query: 'How do I update my profile?', useCount: 76, successRate: 82 },
        ],
        categoryStats: [
          { category: 'Account & Login', count: 12, interactions: 456, successRate: 89 },
          { category: 'Billing & Payments', count: 8, interactions: 234, successRate: 85 },
          { category: 'Technical Support', count: 10, interactions: 198, successRate: 76 },
          { category: 'Product Features', count: 15, interactions: 359, successRate: 82 },
        ],
        recentActivity: [
          { id: '1', query: 'How do I reset my password?', timestamp: '2024-01-15T10:30:00Z', success: true },
          { id: '2', query: 'What are your business hours?', timestamp: '2024-01-15T10:25:00Z', success: false },
          { id: '3', query: 'How do I update my payment method?', timestamp: '2024-01-15T10:20:00Z', success: true },
          { id: '4', query: 'How do I delete my account?', timestamp: '2024-01-15T10:15:00Z', success: true },
          { id: '5', query: 'What is your refund policy?', timestamp: '2024-01-15T10:10:00Z', success: true },
        ],
        performanceMetrics: {
          dailyInteractions: [
            { date: '2024-01-09', interactions: 45, successful: 38 },
            { date: '2024-01-10', interactions: 52, successful: 41 },
            { date: '2024-01-11', interactions: 48, successful: 39 },
            { date: '2024-01-12', interactions: 61, successful: 48 },
            { date: '2024-01-13', interactions: 38, successful: 30 },
            { date: '2024-01-14', interactions: 55, successful: 44 },
            { date: '2024-01-15', interactions: 42, successful: 35 },
          ],
          weeklyTrends: [
            { week: 'Week 1', interactions: 320, successRate: 82 },
            { week: 'Week 2', interactions: 345, successRate: 85 },
            { week: 'Week 3', interactions: 298, successRate: 78 },
            { week: 'Week 4', interactions: 284, successRate: 80 },
          ],
        },
      } as ChatbotAnalytics;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-8 bg-muted rounded w-1/2"></div>
                  <div className="h-3 bg-muted rounded w-full"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!analytics) return null;

  const filteredCategoryStats = selectedCategory === 'all' 
    ? analytics.categoryStats 
    : analytics.categoryStats.filter(stat => stat.category === selectedCategory);

  const getSuccessRateColor = (rate: number) => {
    if (rate >= 90) return 'text-green-600';
    if (rate >= 75) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getSuccessRateIcon = (rate: number) => {
    if (rate >= 90) return <CheckCircle className="w-4 h-4 text-green-600" />;
    if (rate >= 75) return <AlertTriangle className="w-4 h-4 text-yellow-600" />;
    return <XCircle className="w-4 h-4 text-red-600" />;
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Chatbot Analytics</h3>
          <p className="text-sm text-muted-foreground">
            Performance insights and usage statistics
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <MessageCircle className="w-4 h-4 mr-2" />
              Total Queries
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalQueries}</div>
            <p className="text-xs text-muted-foreground">
              {analytics.activeQueries} active
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <BarChart3 className="w-4 h-4 mr-2" />
              Total Interactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalInteractions.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              <TrendingUp className="w-3 h-3 inline mr-1" />
              +12% from last period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <Target className="w-4 h-4 mr-2" />
              Success Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getSuccessRateColor(analytics.successRate)}`}>
              {analytics.successRate}%
            </div>
            <p className="text-xs text-muted-foreground">
              <TrendingUp className="w-3 h-3 inline mr-1" />
              +3.2% from last period
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <Clock className="w-4 h-4 mr-2" />
              Avg Response Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.averageResponseTime}s</div>
            <p className="text-xs text-muted-foreground">
              <TrendingDown className="w-3 h-3 inline mr-1" />
              -0.3s from last period
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="performance" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="queries">Top Queries</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="activity">Recent Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Daily Interactions</CardTitle>
                <CardDescription>
                  Chatbot usage over the last 7 days
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.performanceMetrics.dailyInteractions.map((day, index) => (
                    <div key={index} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>{new Date(day.date).toLocaleDateString()}</span>
                        <span>{day.interactions} interactions</span>
                      </div>
                      <div className="space-y-1">
                        <Progress 
                          value={(day.successful / day.interactions) * 100} 
                          className="h-2"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{day.successful} successful</span>
                          <span>{Math.round((day.successful / day.interactions) * 100)}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Weekly Trends</CardTitle>
                <CardDescription>
                  Performance trends over the last 4 weeks
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.performanceMetrics.weeklyTrends.map((week, index) => (
                    <div key={index} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span>{week.week}</span>
                        <span>{week.interactions} interactions</span>
                      </div>
                      <div className="space-y-1">
                        <Progress value={week.successRate} className="h-2" />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>Success Rate</span>
                          <span>{week.successRate}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="queries" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Most Used Queries</CardTitle>
              <CardDescription>
                Top performing chatbot queries by usage
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analytics.topQueries.map((query, index) => (
                  <div key={query.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <Badge variant="outline">#{index + 1}</Badge>
                        <span className="font-medium">{query.query}</span>
                      </div>
                      <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                        <span>{query.useCount} uses</span>
                        <div className="flex items-center space-x-1">
                          {getSuccessRateIcon(query.successRate)}
                          <span>{query.successRate}% success</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold">{query.useCount}</div>
                      <div className="text-xs text-muted-foreground">interactions</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories" className="space-y-6">
          <div className="flex items-center space-x-4 mb-4">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {analytics.categoryStats.map((category) => (
                  <SelectItem key={category.category} value={category.category}>
                    {category.category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCategoryStats.map((category) => (
              <Card key={category.category}>
                <CardHeader>
                  <CardTitle className="text-lg">{category.category}</CardTitle>
                  <CardDescription>
                    {category.count} queries, {category.interactions} interactions
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Success Rate</span>
                      <div className="flex items-center space-x-2">
                        {getSuccessRateIcon(category.successRate)}
                        <span className="font-semibold">{category.successRate}%</span>
                      </div>
                    </div>
                    <Progress value={category.successRate} className="h-2" />
                    
                    <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                      <div className="text-center">
                        <div className="text-2xl font-bold">{category.count}</div>
                        <div className="text-xs text-muted-foreground">Queries</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold">{category.interactions}</div>
                        <div className="text-xs text-muted-foreground">Interactions</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Recent Activity</CardTitle>
              <CardDescription>
                Latest chatbot interactions and their outcomes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {analytics.recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">{activity.query}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(activity.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {activity.success ? (
                        <Badge variant="default" className="bg-green-100 text-green-800">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Success
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <XCircle className="w-3 h-3 mr-1" />
                          Failed
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
