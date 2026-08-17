import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Phone, X, Minimize2, Maximize2, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';

interface ChatMessage {
  id: string;
  sessionId: string;
  userId?: string;
  senderName: string;
  senderType: 'customer' | 'agent' | 'bot';
  message: string;
  createdAt: string;
}

interface ChatSession {
  id: string;
  organizationId: string;
  customerId?: string;
  agentId?: string;
  customerName?: string;
  customerEmail?: string;
  status: 'waiting' | 'active' | 'closed';
  startedAt: string;
  endedAt?: string;
  messages?: ChatMessage[];
}

interface ChatWidgetProps {
  session: ChatSession;
  onClose?: () => void;
  onSessionClosed?: () => void;
  isMinimized?: boolean;
  onToggleMinimize?: () => void;
  className?: string;
}

export default function ChatWidget({ 
  session, 
  onClose,
  onSessionClosed,
  isMinimized = false, 
  onToggleMinimize,
  className 
}: ChatWidgetProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>(session.messages || []);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [showEndChatDialog, setShowEndChatDialog] = useState(false);
  const [isClosingSession, setIsClosingSession] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch messages when session changes
  useEffect(() => {
    fetchMessages();
    
    // Poll for new messages every 2 seconds
    pollIntervalRef.current = setInterval(() => {
      fetchMessages();
    }, 2000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [session.id]);

  const fetchMessages = async () => {
    if (isFetching) return;
    
    setIsFetching(true);
    try {
      const response = await apiRequest('GET', `/api/chat/sessions/${session.id}`);
      const data = await response.json();
      if (data && data.messages) {
        setMessages(data.messages);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setIsFetching(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || isLoading) return;

    const messageText = newMessage.trim();
    setNewMessage('');
    setIsLoading(true);

    // Optimistically add message to UI
    const optimisticMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      sessionId: session.id,
      userId: user.id,
      senderName: user.firstName && user.lastName 
        ? `${user.firstName} ${user.lastName}` 
        : user.email || 'Agent',
      senderType: 'agent',
      message: messageText,
      createdAt: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimisticMessage]);

    try {
      const response = await apiRequest('POST', `/api/chat/sessions/${session.id}/messages`, {
        message: messageText,
      });

      const data = await response.json();
      // Replace optimistic message with real one
      if (data) {
        setMessages(prev => prev.map(msg => 
          msg.id === optimisticMessage.id ? data : msg
        ));
      }
    } catch (error) {
      console.error('Error sending message:', error);
      // Remove optimistic message on error
      setMessages(prev => prev.filter(msg => msg.id !== optimisticMessage.id));
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'waiting':
        return 'bg-chart-3 text-white';
      case 'active':
        return 'bg-chart-2 text-white';
      case 'closed':
        return 'bg-muted-foreground text-white';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const handleEndChat = async () => {
    if (!session.id || isClosingSession) return;

    setIsClosingSession(true);
    try {
      const response = await apiRequest('PATCH', `/api/chat/sessions/${session.id}`, {
        status: 'closed',
        endedAt: new Date().toISOString(),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Failed to resolve session' }));
        throw new Error(errorData.message || 'Failed to resolve session');
      }

      // Success - invalidate queries to refresh session list
      queryClient.invalidateQueries({ queryKey: ["/api/chat/sessions"] });
      
      toast({
        title: "Session Resolved",
        description: "The chat session has been successfully resolved.",
      });
      
      // Call callback if provided
      if (onSessionClosed) {
        onSessionClosed();
      }
      
      // Close the widget
      if (onClose) {
        onClose();
      }
    } catch (error) {
      console.error('Error ending chat session:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to resolve session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsClosingSession(false);
      setShowEndChatDialog(false);
    }
  };

  if (isMinimized) {
    return (
      <Card className={cn("w-80 fixed bottom-4 right-4 z-50", className)}>
        <CardHeader className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Avatar className="w-6 h-6">
                <AvatarFallback className="text-xs">
                  {session.customerName?.charAt(0) || 'C'}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-medium">{session.customerName || 'Customer'}</p>
                <Badge 
                  variant="secondary" 
                  className={cn("text-xs", getStatusColor(session.status))}
                >
                  {session.status}
                </Badge>
              </div>
            </div>
            <div className="flex space-x-1">
              <Button variant="ghost" size="sm" onClick={onToggleMinimize}>
                <Maximize2 className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className={cn("w-96 fixed bottom-4 right-4 z-50 h-[500px] flex flex-col", className)}>
      {/* Header */}
      <CardHeader className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Avatar className="w-8 h-8">
              <AvatarFallback>
                {session.customerName?.charAt(0) || 'C'}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium text-sm">{session.customerName || 'Customer'}</p>
              <div className="flex items-center space-x-2">
                <Badge 
                  variant="secondary" 
                  className={cn("text-xs", getStatusColor(session.status))}
                >
                  {session.status}
                </Badge>
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-chart-2 rounded-full"></div>
                  <span className="text-xs text-muted-foreground">Online</span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex space-x-1">
            {session.status !== 'closed' && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setShowEndChatDialog(true)}
                className="text-xs"
                disabled={isClosingSession}
                title="Resolve Session"
              >
                <LogOut className="w-4 h-4 mr-1" />
                Resolve
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onToggleMinimize}>
              <Minimize2 className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      {/* Messages */}
      <CardContent className="flex-1 p-0 overflow-hidden">
        <ScrollArea className="h-full p-4">
          <div className="space-y-4">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <p className="text-sm">No messages yet</p>
                <p className="text-xs">Start the conversation!</p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex",
                    message.senderType === 'agent' ? "justify-end" : "justify-start"
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[70%] rounded-lg px-3 py-2",
                      message.senderType === 'agent'
                        ? "bg-primary text-primary-foreground"
                        : message.senderType === 'bot'
                        ? "bg-muted text-muted-foreground"
                        : "bg-accent text-accent-foreground"
                    )}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.message}</p>
                    <p 
                      className={cn(
                        "text-xs mt-1",
                        message.senderType === 'agent' 
                          ? "text-primary-foreground/70" 
                          : "text-muted-foreground"
                      )}
                    >
                      {formatTime(message.createdAt)} • {message.senderName}
                    </p>
                  </div>
                </div>
              ))
            )}
            {isLoading && (
              <div className="flex justify-end">
                <div className="bg-primary text-primary-foreground rounded-lg px-3 py-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse"></div>
                    <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-primary-foreground rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </CardContent>

      {/* Message Input */}
      <div className="p-4 border-t border-border">
        <form onSubmit={handleSendMessage} className="flex space-x-2">
          <Input
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type a message..."
            disabled={isLoading || session.status === 'closed'}
            className="flex-1"
            data-testid="input-chat-message"
          />
          <Button
            type="submit"
            size="sm"
            disabled={!newMessage.trim() || isLoading || session.status === 'closed'}
            data-testid="button-send-message"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>

      {/* Resolve Session Dialog */}
      <AlertDialog open={showEndChatDialog} onOpenChange={setShowEndChatDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resolve Chat Session?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to resolve this chat session with {session.customerName || 'the customer'}? This will close the conversation. Make sure you've confirmed with the customer that their issue is resolved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClosingSession}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleEndChat} 
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={isClosingSession}
            >
              {isClosingSession ? 'Resolving...' : 'Resolve'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
