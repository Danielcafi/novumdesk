import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MessageCircle, Search, Send, Clock, User, Mail, Ticket, ArrowLeft } from "lucide-react";
import { format } from "date-fns";

interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  customerName: string;
  customerEmail: string;
  createdAt: string;
  updatedAt: string;
  messages: Array<{
    id: string;
    message: string;
    isInternal: boolean;
    customerName?: string;
    customerEmail?: string;
    user?: {
      name: string;
      email: string;
    };
    createdAt: string;
  }>;
  assignedAgent?: {
    name: string;
    email: string;
  };
}

export default function CustomerTicketPortal() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [isLookupMode, setIsLookupMode] = useState(true);
  const [lookupData, setLookupData] = useState({
    email: "",
    ticketNumber: "",
  });
  const [newMessage, setNewMessage] = useState("");
  const [customerInfo, setCustomerInfo] = useState({
    name: "",
    email: "",
  });

  // Extract organization subdomain from URL parameter or hostname
  const organizationSubdomain = params.subdomain || window.location.hostname.split('.')[0];
  const ticketId = params.ticketId;

  // Lookup ticket mutation
  const lookupTicketMutation = useMutation({
    mutationFn: async (data: { email: string; ticketNumber: string }) => {
      const response = await fetch(`/api/public/tickets/${organizationSubdomain}/lookup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to lookup ticket');
      }

      return response.json();
    },
    onSuccess: (data) => {
      setTicket(data);
      setIsLookupMode(false);
      setCustomerInfo({
        name: data.customerName,
        email: data.customerEmail,
      });
      // Set the ticket ID for message sending
      if (data.id) {
        setLocation(`/public/ticket/${organizationSubdomain}/${data.id}`);
      }
    },
  });

  // Fetch ticket details
  const { data: ticketData, isLoading: ticketLoading } = useQuery({
    queryKey: [`/api/public/tickets/${organizationSubdomain}/${ticketId}`],
    queryFn: () => fetch(`/api/public/tickets/${organizationSubdomain}/${ticketId}`).then(res => res.json()),
    enabled: !!ticketId && !isLookupMode,
  });

  // Add message mutation
  const addMessageMutation = useMutation({
    mutationFn: async (messageText: string) => {
      const currentTicketId = ticketId || ticket?.id;
      if (!currentTicketId) {
        throw new Error('Ticket ID not found');
      }

      const response = await fetch(`/api/public/tickets/${organizationSubdomain}/${currentTicketId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: messageText,
          customerName: customerInfo.name,
          customerEmail: customerInfo.email,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to send message');
      }

      return response.json();
    },
    onSuccess: (newMessageData, messageText) => {
      setNewMessage("");
      // Invalidate and refetch ticket data
      if (ticketId) {
        queryClient.invalidateQueries({ queryKey: [`/api/public/tickets/${organizationSubdomain}/${ticketId}`] });
      }
      // Also update the local ticket state with the new message
      if (ticket) {
        // Add the new message to the local state
        const newMessageObj = {
          id: newMessageData.id || Date.now().toString(),
          message: messageText,
          isInternal: false,
          customerName: customerInfo.name,
          customerEmail: customerInfo.email,
          createdAt: newMessageData.createdAt || new Date().toISOString(),
        };
        setTicket(prev => prev ? {
          ...prev,
          messages: [...(prev.messages || []), newMessageObj]
        } : null);
      }
    },
  });

  useEffect(() => {
    if (ticketData) {
      setTicket(ticketData);
      setCustomerInfo({
        name: ticketData.customerName,
        email: ticketData.customerEmail,
      });
    }
  }, [ticketData]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    lookupTicketMutation.mutate(lookupData);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.trim()) {
      addMessageMutation.mutate(newMessage.trim());
    }
  };

  const getStatusColor = (status: string) => {
    if (!status) return 'bg-gray-100 text-gray-800';
    switch (status) {
      case 'open': return 'bg-green-100 text-green-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'resolved': return 'bg-gray-100 text-gray-800';
      case 'closed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    if (!priority) return 'bg-gray-100 text-gray-800';
    switch (priority) {
      case 'urgent': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'normal': return 'bg-blue-100 text-blue-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLookupMode) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-md mx-auto px-4">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                <Ticket className="w-6 h-6 text-blue-600" />
              </div>
              <CardTitle className="text-xl">Access Your Ticket</CardTitle>
              <p className="text-gray-600">Enter your email and ticket number to view your support ticket</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLookup} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    value={lookupData.email}
                    onChange={(e) => setLookupData({ ...lookupData, email: e.target.value })}
                    placeholder="your@email.com"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ticket Number
                  </label>
                  <Input
                    type="text"
                    value={lookupData.ticketNumber}
                    onChange={(e) => setLookupData({ ...lookupData, ticketNumber: e.target.value })}
                    placeholder="TK-2024-123456"
                    required
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={lookupTicketMutation.isPending}
                >
                  {lookupTicketMutation.isPending ? "Looking up..." : "Access Ticket"}
                </Button>
              </form>

              {lookupTicketMutation.error && (
                <Alert className="mt-4">
                  <AlertDescription>
                    {lookupTicketMutation.error.message}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Loading ticket...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsLookupMode(true)}
                className="flex items-center"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Lookup
              </Button>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  Ticket #{ticket.ticketNumber}
                </h1>
                <p className="text-sm text-gray-600">{ticket.subject}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge className={getStatusColor(ticket.status)}>
                {ticket.status ? ticket.status.replace('_', ' ').toUpperCase() : 'UNKNOWN'}
              </Badge>
              <Badge className={getPriorityColor(ticket.priority)}>
                {ticket.priority ? ticket.priority.toUpperCase() : 'UNKNOWN'}
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Ticket Details */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Ticket Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Customer</label>
                  <p className="text-sm text-gray-900">{ticket.customerName}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Email</label>
                  <p className="text-sm text-gray-900">{ticket.customerEmail}</p>
                </div>
                {ticket.assignedAgent && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Assigned Agent</label>
                    <p className="text-sm text-gray-900">{ticket.assignedAgent.name}</p>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium text-gray-500">Created</label>
                  <p className="text-sm text-gray-900">
                    {ticket.createdAt ? format(new Date(ticket.createdAt), 'MMM d, yyyy h:mm a') : 'Unknown'}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Last Updated</label>
                  <p className="text-sm text-gray-900">
                    {ticket.updatedAt ? format(new Date(ticket.updatedAt), 'MMM d, yyyy h:mm a') : 'Unknown'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Messages */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <MessageCircle className="w-5 h-5 mr-2" />
                  Conversation
                </CardTitle>
              </CardHeader>
              <CardContent>
                {/* Initial ticket description */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4 text-gray-500" />
                      <span className="text-sm font-medium">{ticket.customerName}</span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {ticket.createdAt ? format(new Date(ticket.createdAt), 'MMM d, h:mm a') : 'Unknown'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700">{ticket.description}</p>
                </div>

                {/* Messages */}
                <div className="space-y-4 mb-6">
                  {ticket.messages?.map((message) => (
                    <div
                      key={message.id}
                      className={`p-4 rounded-lg ${
                        message.isInternal
                          ? 'bg-blue-50 border-l-4 border-blue-400'
                          : 'bg-gray-50 border-l-4 border-gray-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          {message.isInternal ? (
                            <User className="w-4 h-4 text-blue-600" />
                          ) : (
                            <User className="w-4 h-4 text-gray-500" />
                          )}
                          <span className="text-sm font-medium">
                            {message.isInternal
                              ? message.user?.firstName + ' ' + message.user?.lastName || 'Support Agent'
                              : message.customerName || ticket.customerName}
                          </span>
                          {message.isInternal && (
                            <Badge variant="secondary" className="text-xs">
                              Support
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-gray-500">
                          {message.createdAt ? format(new Date(message.createdAt), 'MMM d, h:mm a') : 'Unknown'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700">{message.message}</p>
                    </div>
                  ))}
                </div>

                {/* Add new message */}
                <form onSubmit={handleSendMessage} className="space-y-4">
                  <div>
                    <Textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type your message here..."
                      rows={3}
                      required
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={addMessageMutation.isPending || !newMessage.trim()}
                    className="flex items-center"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {addMessageMutation.isPending ? "Sending..." : "Send Message"}
                  </Button>
                </form>

                {addMessageMutation.error && (
                  <Alert className="mt-4">
                    <AlertDescription>
                      {addMessageMutation.error.message}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
