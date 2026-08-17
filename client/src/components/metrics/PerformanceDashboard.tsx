import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  BarChart3, 
  Clock, 
  Users, 
  TrendingUp, 
  TrendingDown,
  CheckCircle,
  AlertTriangle,
  Target,
  Award,
  MessageSquare,
  Calendar,
  Filter,
  Download,
  RefreshCw
} from 'lucide-react';

interface TicketMetrics {
  ticketCounts: Array<{ status: string; count: number }>;
  priorityCounts: Array<{ priority: string; count: number }>;
  avgResolutionTime: number;
  slaMetrics: { slaMet: number; slaBreach: number };
}

interface AgentPerformance {
  agentId: string;
  agentName: string;
  agentEmail: string;
  ticketsResolved: number;
  avgResolutionTime: number;
  slaComplianceRate: number;
  avgCustomerSatisfaction: number;
}

interface PerformanceDashboardProps {
  organizationId: string;
}

const timePeriods = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '1y', label: 'Last year' },
];

const statusColors = {
  open: 'bg-blue-500',
  in_progress: 'bg-yellow-500',
  resolved: 'bg-green-500',
  closed: 'bg-gray-500',
};

const priorityColors = {
  low: 'bg-gray-400',
  normal: 'bg-blue-400',
  high: 'bg-orange-400',
  urgent: 'bg-red-400',
};

export function PerformanceDashboard({ organizationId }: PerformanceDashboardProps) {
  const [selectedPeriod, setSelectedPeriod] = useState('30d');
  const [selectedAgent, setSelectedAgent] = useState<string>('all');

  const { data: metrics, isLoading: metricsLoading, refetch: refetchMetrics } = useQuery({
    queryKey: ['/api/metrics/organization', organizationId, selectedPeriod],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/metrics/organization?period=${selectedPeriod}`);
      return response as TicketMetrics;
    },
    retry: false,
  });

  const { data: topAgents, isLoading: agentsLoading } = useQuery({
    queryKey: ['/api/metrics/agents/top', organizationId, selectedPeriod],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/metrics/agents/top?period=${selectedPeriod}&limit=10`);
      return response as AgentPerformance[];
    },
    retry: false,
  });

  const { data: agentDetails, isLoading: agentDetailsLoading } = useQuery({
    queryKey: ['/api/metrics/agent', selectedAgent, selectedPeriod],
    queryFn: async () => {
      if (selectedAgent === 'all') return null;
      const response = await apiRequest('GET', `/api/metrics/agent/${selectedAgent}?period=${selectedPeriod}`);
      return response;
    },
    enabled: selectedAgent !== 'all',
    retry: false,
  });

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${Math.round(minutes)}m`;
    if (minutes < 1440) return `${Math.round(minutes / 60)}h`;
    return `${Math.round(minutes / 1440)}d`;
  };

  const formatPercentage = (value: number) => {
    return `${Math.round(value)}%`;
  };

  const getSLAComplianceRate = () => {
    if (!metrics?.slaMetrics) return 0;
    const total = metrics.slaMetrics.slaMet + metrics.slaMetrics.slaBreach;
    return total > 0 ? (metrics.slaMetrics.slaMet / total) * 100 : 0;
  };

  const getTotalTickets = () => {
    return metrics?.ticketCounts.reduce((sum, item) => sum + item.count, 0) || 0;
  };

  const getResolvedTickets = () => {
    return metrics?.ticketCounts.find(item => item.status === 'resolved')?.count || 0;
  };

  const getResolutionRate = () => {
    const total = getTotalTickets();
    const resolved = getResolvedTickets();
    return total > 0 ? (resolved / total) * 100 : 0;
  };

  if (metricsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-8 bg-muted rounded w-1/2"></div>
                  <div className="h-3 bg-muted rounded w-2/3"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Performance Dashboard</h2>
          <p className="text-muted-foreground">Track ticket performance and agent metrics</p>
        </div>
        
        <div className="flex items-center space-x-4">
          <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {timePeriods.map((period) => (
                <SelectItem key={period.value} value={period.value}>
                  {period.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="sm" onClick={() => refetchMetrics()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <BarChart3 className="w-4 h-4 mr-2" />
              Total Tickets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-card-foreground">
              {getTotalTickets()}
            </div>
            <p className="text-xs text-muted-foreground">
              {getResolvedTickets()} resolved
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <Clock className="w-4 h-4 mr-2" />
              Avg Resolution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-card-foreground">
              {formatTime(metrics?.avgResolutionTime || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatPercentage(getResolutionRate())} resolution rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <Target className="w-4 h-4 mr-2" />
              SLA Compliance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-card-foreground">
              {formatPercentage(getSLAComplianceRate())}
            </div>
            <p className="text-xs text-muted-foreground">
              {metrics?.slaMetrics.slaMet || 0} met, {metrics?.slaMetrics.slaBreach || 0} breached
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center">
              <Users className="w-4 h-4 mr-2" />
              Active Agents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-card-foreground">
              {topAgents?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              {topAgents?.reduce((sum, agent) => sum + agent.ticketsResolved, 0) || 0} tickets resolved
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Metrics */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="agents">Agents</TabsTrigger>
          <TabsTrigger value="tickets">Tickets</TabsTrigger>
          <TabsTrigger value="sla">SLA</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Ticket Status Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Ticket Status Distribution</CardTitle>
                <CardDescription>Current status of all tickets</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {metrics?.ticketCounts.map((item) => (
                    <div key={item.status} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-3 h-3 rounded-full ${statusColors[item.status as keyof typeof statusColors] || 'bg-gray-400'}`} />
                        <span className="capitalize">{item.status.replace('_', ' ')}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{item.count}</span>
                        <Badge variant="secondary">
                          {formatPercentage((item.count / getTotalTickets()) * 100)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Priority Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Priority Distribution</CardTitle>
                <CardDescription>Distribution of ticket priorities</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {metrics?.priorityCounts.map((item) => (
                    <div key={item.priority} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-3 h-3 rounded-full ${priorityColors[item.priority as keyof typeof priorityColors] || 'bg-gray-400'}`} />
                        <span className="capitalize">{item.priority}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{item.count}</span>
                        <Badge variant="secondary">
                          {formatPercentage((item.count / getTotalTickets()) * 100)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* SLA Performance Alert */}
          {getSLAComplianceRate() < 80 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>SLA Compliance Warning:</strong> Your SLA compliance rate is {formatPercentage(getSLAComplianceRate())}, 
                which is below the recommended 80%. Consider reviewing your support processes.
              </AlertDescription>
            </Alert>
          )}
        </TabsContent>

        <TabsContent value="agents" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Agent Performance</h3>
              <p className="text-sm text-muted-foreground">Top performing agents by tickets resolved</p>
            </div>
            
            <Select value={selectedAgent} onValueChange={setSelectedAgent}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select agent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Agents</SelectItem>
                {topAgents?.map((agent) => (
                  <SelectItem key={agent.agentId} value={agent.agentId}>
                    {agent.agentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {agentsLoading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-6">
                    <div className="animate-pulse space-y-3">
                      <div className="h-4 bg-muted rounded w-3/4"></div>
                      <div className="h-3 bg-muted rounded w-1/2"></div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {topAgents?.map((agent, index) => (
                <Card key={agent.agentId} className={selectedAgent === agent.agentId ? 'ring-2 ring-primary' : ''}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center justify-center w-8 h-8 bg-primary/10 rounded-full">
                          <span className="text-sm font-medium text-primary">#{index + 1}</span>
                        </div>
                        <div>
                          <h4 className="font-medium">{agent.agentName}</h4>
                          <p className="text-sm text-muted-foreground">{agent.agentEmail}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-6">
                        <div className="text-center">
                          <div className="text-lg font-semibold">{agent.ticketsResolved}</div>
                          <div className="text-xs text-muted-foreground">Resolved</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold">{formatTime(agent.avgResolutionTime)}</div>
                          <div className="text-xs text-muted-foreground">Avg Time</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold">{formatPercentage(agent.slaComplianceRate)}</div>
                          <div className="text-xs text-muted-foreground">SLA Rate</div>
                        </div>
                        <div className="text-center">
                          <div className="text-lg font-semibold">{agent.avgCustomerSatisfaction.toFixed(1)}</div>
                          <div className="text-xs text-muted-foreground">Satisfaction</div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="tickets" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Ticket Performance Trends</CardTitle>
              <CardDescription>Key metrics over the selected period</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-3xl font-bold text-primary">{getTotalTickets()}</div>
                  <div className="text-sm text-muted-foreground">Total Tickets</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-green-600">{formatTime(metrics?.avgResolutionTime || 0)}</div>
                  <div className="text-sm text-muted-foreground">Avg Resolution Time</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl font-bold text-blue-600">{formatPercentage(getResolutionRate())}</div>
                  <div className="text-sm text-muted-foreground">Resolution Rate</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sla" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">SLA Performance</CardTitle>
                <CardDescription>Service Level Agreement compliance</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span>SLA Met</span>
                    <div className="flex items-center space-x-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span className="font-medium">{metrics?.slaMetrics.slaMet || 0}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>SLA Breached</span>
                    <div className="flex items-center space-x-2">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      <span className="font-medium">{metrics?.slaMetrics.slaBreach || 0}</span>
                    </div>
                  </div>
                  <div className="pt-4 border-t">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">Compliance Rate</span>
                      <Badge variant={getSLAComplianceRate() >= 80 ? "default" : "destructive"}>
                        {formatPercentage(getSLAComplianceRate())}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">SLA Targets</CardTitle>
                <CardDescription>Standard SLA targets by priority</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-red-400" />
                      <span>Urgent</span>
                    </span>
                    <span className="font-medium">1 hour</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-orange-400" />
                      <span>High</span>
                    </span>
                    <span className="font-medium">4 hours</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-blue-400" />
                      <span>Normal</span>
                    </span>
                    <span className="font-medium">24 hours</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-gray-400" />
                      <span>Low</span>
                    </span>
                    <span className="font-medium">48 hours</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
