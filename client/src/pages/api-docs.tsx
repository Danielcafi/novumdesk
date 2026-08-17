import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  BookOpen, 
  Key, 
  Webhook, 
  Code, 
  Copy, 
  ExternalLink,
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle
} from "lucide-react";

const apiEndpoints = [
  {
    method: "GET",
    path: "/api/v1/health",
    description: "Check API health status",
    auth: false,
    example: {
      request: `curl https://your-domain.com/api/v1/health`,
      response: {
        status: "healthy",
        timestamp: "2024-01-15T10:30:00Z",
        version: "1.0.0"
      }
    }
  },
  {
    method: "GET",
    path: "/api/v1/tickets",
    description: "Get all tickets",
    auth: true,
    permissions: ["tickets:read"],
    example: {
      request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  https://your-domain.com/api/v1/tickets`,
      response: {
        data: [
          {
            id: "ticket-123",
            ticketNumber: "TKT-001",
            subject: "Support Request",
            status: "open",
            priority: "normal",
            createdAt: "2024-01-15T10:30:00Z"
          }
        ],
        pagination: {
          limit: 50,
          offset: 0,
          total: 1
        }
      }
    }
  },
  {
    method: "POST",
    path: "/api/v1/tickets",
    description: "Create a new ticket",
    auth: true,
    permissions: ["tickets:create"],
    example: {
      request: `curl -X POST \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "subject": "New Support Request",
    "description": "I need help with...",
    "priority": "normal",
    "customerEmail": "user@example.com",
    "customerName": "John Doe"
  }' \\
  https://your-domain.com/api/v1/tickets`,
      response: {
        data: {
          id: "ticket-123",
          ticketNumber: "TKT-001",
          subject: "New Support Request",
          status: "open",
          priority: "normal",
          createdAt: "2024-01-15T10:30:00Z"
        },
        message: "Ticket created successfully"
      }
    }
  },
  {
    method: "PATCH",
    path: "/api/v1/tickets/:id",
    description: "Update a ticket",
    auth: true,
    permissions: ["tickets:update"],
    example: {
      request: `curl -X PATCH \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "status": "in_progress",
    "priority": "high"
  }' \\
  https://your-domain.com/api/v1/tickets/ticket-123`,
      response: {
        data: {
          id: "ticket-123",
          status: "in_progress",
          priority: "high",
          updatedAt: "2024-01-15T11:00:00Z"
        },
        message: "Ticket updated successfully"
      }
    }
  },
  {
    method: "POST",
    path: "/api/v1/contact-forms/:formId/submit",
    description: "Submit contact form data",
    auth: true,
    permissions: ["contact_forms:create"],
    example: {
      request: `curl -X POST \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "customerName": "Jane Smith",
    "customerEmail": "jane@example.com",
    "message": "I have a question about...",
    "customFields": {
      "department": "Sales",
      "urgency": "Medium"
    }
  }' \\
  https://your-domain.com/api/v1/contact-forms/form-123/submit`,
      response: {
        data: {
          id: "submission-456",
          formId: "form-123",
          customerName: "Jane Smith",
          customerEmail: "jane@example.com",
          message: "I have a question about...",
          createdAt: "2024-01-15T10:30:00Z"
        },
        message: "Form submitted successfully"
      }
    }
  },
  {
    method: "GET",
    path: "/api/v1/analytics/metrics",
    description: "Get organization metrics",
    auth: true,
    permissions: ["analytics:read"],
    example: {
      request: `curl -H "Authorization: Bearer YOUR_API_KEY" \\
  https://your-domain.com/api/v1/analytics/metrics?period=30d`,
      response: {
        data: {
          ticketCounts: [
            { status: "open", count: 15 },
            { status: "resolved", count: 45 }
          ],
          avgResolutionTime: 120,
          slaMetrics: {
            slaMet: 40,
            slaBreach: 5
          }
        }
      }
    }
  }
];

const webhookEvents = [
  {
    event: "ticket.created",
    description: "Triggered when a new ticket is created",
    data: {
      id: "ticket-123",
      ticketNumber: "TKT-001",
      subject: "New Support Request",
      status: "open",
      priority: "normal",
      customerEmail: "user@example.com",
      createdAt: "2024-01-15T10:30:00Z"
    }
  },
  {
    event: "ticket.updated",
    description: "Triggered when a ticket is updated",
    data: {
      id: "ticket-123",
      changes: {
        status: { from: "open", to: "in_progress" },
        priority: { from: "normal", to: "high" }
      },
      updatedAt: "2024-01-15T11:00:00Z"
    }
  },
  {
    event: "ticket.assigned",
    description: "Triggered when a ticket is assigned to an agent",
    data: {
      id: "ticket-123",
      assignedAgentId: "agent-456",
      assignedAgentName: "John Agent",
      assignedAt: "2024-01-15T11:30:00Z"
    }
  },
  {
    event: "ticket.resolved",
    description: "Triggered when a ticket is resolved",
    data: {
      id: "ticket-123",
      resolvedAt: "2024-01-15T12:00:00Z",
      resolutionTime: 90
    }
  },
  {
    event: "contact_form.submitted",
    description: "Triggered when a contact form is submitted",
    data: {
      id: "submission-456",
      formId: "form-123",
      customerName: "Jane Smith",
      customerEmail: "jane@example.com",
      message: "I have a question about...",
      submittedAt: "2024-01-15T10:30:00Z"
    }
  }
];

export default function ApiDocs() {
  const [selectedEndpoint, setSelectedEndpoint] = useState(0);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getMethodColor = (method: string) => {
    switch (method) {
      case "GET": return "bg-green-100 text-green-800";
      case "POST": return "bg-blue-100 text-blue-800";
      case "PATCH": return "bg-yellow-100 text-yellow-800";
      case "DELETE": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-4">API Documentation</h1>
            <p className="text-xl text-muted-foreground">
              Integrate Novumdesk with your applications using our REST API
            </p>
          </div>

          <Tabs defaultValue="overview" className="space-y-8">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
              <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
              <TabsTrigger value="examples">Examples</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Shield className="w-5 h-5 mr-2" />
                      Authentication
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                      All API requests require authentication using API keys
                    </p>
                    <code className="text-xs bg-muted p-2 rounded block">
                      Authorization: Bearer YOUR_API_KEY
                    </code>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Clock className="w-5 h-5 mr-2" />
                      Rate Limits
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-2">
                      API requests are rate limited per API key:
                    </p>
                    <ul className="text-sm space-y-1">
                      <li>• Read operations: 100/min</li>
                      <li>• Write operations: 50/min</li>
                      <li>• Key management: 10/min</li>
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <CheckCircle className="w-5 h-5 mr-2" />
                      Response Format
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                      All responses are in JSON format with consistent structure
                    </p>
                    <code className="text-xs bg-muted p-2 rounded block">
                      {`{
  "data": {...},
  "message": "Success"
}`}
                    </code>
                  </CardContent>
                </Card>
              </div>

              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Base URL:</strong> All API endpoints are prefixed with <code>/api/v1</code>. 
                  Replace <code>your-domain.com</code> with your actual Novumdesk domain.
                </AlertDescription>
              </Alert>
            </TabsContent>

            <TabsContent value="endpoints" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Available Endpoints</h3>
                  <div className="space-y-2">
                    {apiEndpoints.map((endpoint, index) => (
                      <Card 
                        key={index}
                        className={`cursor-pointer transition-colors ${
                          selectedEndpoint === index ? 'ring-2 ring-primary' : 'hover:bg-muted/50'
                        }`}
                        onClick={() => setSelectedEndpoint(index)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center space-x-3">
                            <Badge className={getMethodColor(endpoint.method)}>
                              {endpoint.method}
                            </Badge>
                            <code className="text-sm font-mono">{endpoint.path}</code>
                          </div>
                          <p className="text-sm text-muted-foreground mt-2">
                            {endpoint.description}
                          </p>
                          {endpoint.auth && (
                            <div className="flex items-center mt-2">
                              <Key className="w-3 h-3 mr-1" />
                              <span className="text-xs text-muted-foreground">
                                Requires authentication
                              </span>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Endpoint Details</h3>
                  {apiEndpoints[selectedEndpoint] && (
                    <Card>
                      <CardHeader>
                        <div className="flex items-center space-x-3">
                          <Badge className={getMethodColor(apiEndpoints[selectedEndpoint].method)}>
                            {apiEndpoints[selectedEndpoint].method}
                          </Badge>
                          <code className="text-sm font-mono">
                            {apiEndpoints[selectedEndpoint].path}
                          </code>
                        </div>
                        <CardDescription>
                          {apiEndpoints[selectedEndpoint].description}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {apiEndpoints[selectedEndpoint].permissions && (
                          <div>
                            <h4 className="font-medium mb-2">Required Permissions</h4>
                            <div className="flex flex-wrap gap-1">
                              {apiEndpoints[selectedEndpoint].permissions.map((permission) => (
                                <Badge key={permission} variant="outline" className="text-xs">
                                  {permission}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium">Request Example</h4>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(apiEndpoints[selectedEndpoint].example.request)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                          <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto">
                            <code>{apiEndpoints[selectedEndpoint].example.request}</code>
                          </pre>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium">Response Example</h4>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(JSON.stringify(apiEndpoints[selectedEndpoint].example.response, null, 2))}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                          <pre className="bg-muted p-4 rounded-lg text-xs overflow-x-auto">
                            <code>{JSON.stringify(apiEndpoints[selectedEndpoint].example.response, null, 2)}</code>
                          </pre>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="webhooks" className="space-y-6">
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-4">Webhook Events</h3>
                  <p className="text-muted-foreground mb-6">
                    Webhooks allow you to receive real-time notifications when events occur in your Novumdesk organization.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {webhookEvents.map((webhook, index) => (
                    <Card key={index}>
                      <CardHeader>
                        <CardTitle className="flex items-center">
                          <Webhook className="w-5 h-5 mr-2" />
                          {webhook.event}
                        </CardTitle>
                        <CardDescription>
                          {webhook.description}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <div>
                            <h4 className="font-medium text-sm mb-2">Payload Example</h4>
                            <pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
                              <code>{JSON.stringify(webhook.data, null, 2)}</code>
                            </pre>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Security:</strong> Webhook payloads are signed with HMAC-SHA256. 
                    Verify the signature using your webhook secret to ensure authenticity.
                  </AlertDescription>
                </Alert>
              </div>
            </TabsContent>

            <TabsContent value="examples" className="space-y-6">
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-4">Integration Examples</h3>
                  <p className="text-muted-foreground mb-6">
                    Common integration patterns and code examples for popular programming languages.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Code className="w-5 h-5 mr-2" />
                        JavaScript/Node.js
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
                        <code>{`const response = await fetch('https://your-domain.com/api/v1/tickets', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_API_KEY',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    subject: 'New Support Request',
    description: 'I need help with...',
    priority: 'normal',
    customerEmail: 'user@example.com'
  })
});

const ticket = await response.json();
console.log(ticket.data);`}</code>
                      </pre>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Code className="w-5 h-5 mr-2" />
                        Python
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
                        <code>{`import requests

headers = {
    'Authorization': 'Bearer YOUR_API_KEY',
    'Content-Type': 'application/json'
}

data = {
    'subject': 'New Support Request',
    'description': 'I need help with...',
    'priority': 'normal',
    'customerEmail': 'user@example.com'
}

response = requests.post(
    'https://your-domain.com/api/v1/tickets',
    headers=headers,
    json=data
)

ticket = response.json()
print(ticket['data'])`}</code>
                      </pre>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Code className="w-5 h-5 mr-2" />
                        PHP
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
                        <code>{`<?php
$data = [
    'subject' => 'New Support Request',
    'description' => 'I need help with...',
    'priority' => 'normal',
    'customerEmail' => 'user@example.com'
];

$options = [
    'http' => [
        'header' => [
            'Authorization: Bearer YOUR_API_KEY',
            'Content-Type: application/json'
        ],
        'method' => 'POST',
        'content' => json_encode($data)
    ]
];

$context = stream_context_create($options);
$result = file_get_contents(
    'https://your-domain.com/api/v1/tickets',
    false,
    $context
);

$ticket = json_decode($result, true);
echo $ticket['data']['id'];
?>`}</code>
                      </pre>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Code className="w-5 h-5 mr-2" />
                        cURL
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="bg-muted p-4 rounded text-xs overflow-x-auto">
                        <code>{`# Create a ticket
curl -X POST \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "subject": "New Support Request",
    "description": "I need help with...",
    "priority": "normal",
    "customerEmail": "user@example.com"
  }' \\
  https://your-domain.com/api/v1/tickets

# Get all tickets
curl -H "Authorization: Bearer YOUR_API_KEY" \\
  https://your-domain.com/api/v1/tickets

# Update a ticket
curl -X PATCH \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"status": "in_progress"}' \\
  https://your-domain.com/api/v1/tickets/ticket-123`}</code>
                      </pre>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
