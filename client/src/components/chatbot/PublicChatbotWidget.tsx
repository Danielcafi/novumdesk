import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { MessageCircle, Send, X, Bot, User, Users, AlertCircle } from "lucide-react";

interface ChatMessage {
  id: string;
  type: 'user' | 'bot' | 'agent';
  message: string;
  timestamp: Date;
}

type ChatMode = 'chatbot' | 'live-chat' | 'connecting';

interface SessionInfo {
  id: string;
  status: 'waiting' | 'active' | 'closed';
  customerName?: string;
  customerEmail?: string;
  agentName?: string;
  startedAt: string;
}

interface PublicChatbotWidgetProps {
  organizationId: string;
  organizationName: string;
  organizationSubdomain: string;
  isOpen: boolean;
  onToggle: () => void;
}

const STORAGE_KEYS = {
  sessionId: (orgId: string) => `novumdesk_chat_session_${orgId}`,
  customerInfo: (orgId: string) => `novumdesk_chat_customer_${orgId}`,
  chatbotMessages: (orgId: string) => `novumdesk_chatbot_messages_${orgId}`,
};

export function PublicChatbotWidget({ 
  organizationId, 
  organizationName, 
  organizationSubdomain,
  isOpen, 
  onToggle 
}: PublicChatbotWidgetProps) {
  const [mode, setMode] = useState<ChatMode>('chatbot');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [showNameForm, setShowNameForm] = useState(false);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [existingSession, setExistingSession] = useState<any | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      type: 'bot',
      message: `Hi! I'm ${organizationName}'s AI assistant. How can I help you today?`,
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Restore session on mount
  useEffect(() => {
    if (isOpen) {
      restoreSession();
    }
  }, [isOpen, organizationId]);

  // Save session to localStorage
  const saveSessionToStorage = (sessionId: string, customerName: string, customerEmail: string) => {
    localStorage.setItem(STORAGE_KEYS.sessionId(organizationId), sessionId);
    localStorage.setItem(STORAGE_KEYS.customerInfo(organizationId), JSON.stringify({ customerName, customerEmail }));
  };

  // Clear session from localStorage
  const clearSessionFromStorage = () => {
    localStorage.removeItem(STORAGE_KEYS.sessionId(organizationId));
    localStorage.removeItem(STORAGE_KEYS.customerInfo(organizationId));
    localStorage.removeItem(STORAGE_KEYS.chatbotMessages(organizationId));
  };

  // Restore session from localStorage
  const restoreSession = async () => {
    try {
      const storedSessionId = localStorage.getItem(STORAGE_KEYS.sessionId(organizationId));
      const storedCustomerInfo = localStorage.getItem(STORAGE_KEYS.customerInfo(organizationId));
      const storedChatbotMessages = localStorage.getItem(STORAGE_KEYS.chatbotMessages(organizationId));

      if (storedSessionId && storedCustomerInfo) {
        const customerInfo = JSON.parse(storedCustomerInfo);
        setCustomerName(customerInfo.customerName || '');
        setCustomerEmail(customerInfo.customerEmail || '');

        // Check if session still exists and is active
        try {
          const response = await fetch(`/api/public/chat/sessions/${storedSessionId}`);
          if (response.ok) {
            const session = await response.json();
            if (session.status !== 'closed') {
              // Session exists and is active
              setSessionId(session.id);
              setSessionInfo({
                id: session.id,
                status: session.status,
                customerName: session.customerName,
                customerEmail: session.customerEmail,
                startedAt: session.startedAt,
              });

              // Restore messages from database
              const messagesResponse = await fetch(`/api/public/chat/sessions/${storedSessionId}/messages`);
              if (messagesResponse.ok) {
                const allMessages = await messagesResponse.json();
                const formattedMessages: ChatMessage[] = allMessages.map((msg: any) => ({
                  id: msg.id,
                  type: msg.senderType === 'agent' ? 'agent' : msg.senderType === 'bot' ? 'bot' : 'user',
                  message: msg.message,
                  timestamp: new Date(msg.createdAt),
                }));
                setMessages(formattedMessages);
                setMode('live-chat');
                return;
              }
            } else {
              // Session is closed, clear storage
              clearSessionFromStorage();
            }
          }
        } catch (error) {
          console.error('Error checking session:', error);
          clearSessionFromStorage();
        }
      }

      // Restore chatbot messages if in chatbot mode
      if (storedChatbotMessages) {
        try {
          const chatbotMessages = JSON.parse(storedChatbotMessages);
          if (Array.isArray(chatbotMessages) && chatbotMessages.length > 0) {
            setMessages(chatbotMessages.map((msg: any) => ({
              ...msg,
              timestamp: new Date(msg.timestamp),
            })));
          }
        } catch (error) {
          console.error('Error restoring chatbot messages:', error);
        }
      }
    } catch (error) {
      console.error('Error restoring session:', error);
    }
  };

  // Save chatbot messages to localStorage
  const saveChatbotMessages = () => {
    if (mode === 'chatbot' && messages.length > 1) {
      localStorage.setItem(STORAGE_KEYS.chatbotMessages(organizationId), JSON.stringify(messages));
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Save chatbot messages when they change
  useEffect(() => {
    if (mode === 'chatbot') {
      saveChatbotMessages();
    }
  }, [messages, mode]);

  // Poll for new messages when in live chat mode
  useEffect(() => {
    if (mode === 'live-chat' && sessionId) {
      // Poll every 2 seconds for new messages
      pollIntervalRef.current = setInterval(async () => {
        try {
          const response = await fetch(`/api/public/chat/sessions/${sessionId}/messages`);
          if (response.ok) {
            const allMessages = await response.json();
            
            // Convert API messages to ChatMessage format
            const formattedMessages: ChatMessage[] = allMessages.map((msg: any) => ({
              id: msg.id,
              type: msg.senderType === 'agent' ? 'agent' : msg.senderType === 'bot' ? 'bot' : 'user',
              message: msg.message,
              timestamp: new Date(msg.createdAt),
            }));

            // Update messages using functional update
            setMessages(currentMessages => {
              const currentIds = new Set(currentMessages.map(m => m.id));
              const hasNewMessages = formattedMessages.some(m => !currentIds.has(m.id));
              if (hasNewMessages) {
                return formattedMessages;
              }
              return currentMessages;
            });

            // Update session info
            const sessionResponse = await fetch(`/api/public/chat/sessions/${sessionId}`);
            if (sessionResponse.ok) {
              const session = await sessionResponse.json();
              setSessionInfo({
                id: session.id,
                status: session.status,
                customerName: session.customerName,
                customerEmail: session.customerEmail,
                agentName: session.agent?.firstName && session.agent?.lastName
                  ? `${session.agent.firstName} ${session.agent.lastName}`
                  : session.agent?.email,
                startedAt: session.startedAt,
              });
            }
          }
        } catch (error) {
          console.error('Error polling messages:', error);
        }
      }, 2000);
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [mode, sessionId]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isLoading) return;

    if (mode === 'chatbot') {
      await handleChatbotMessage();
    } else if (mode === 'live-chat') {
      await handleLiveChatMessage();
    }
  };

  const handleChatbotMessage = async () => {
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      message: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const queryText = inputMessage.trim();
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch(`/api/public/chatbot/${organizationSubdomain}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: queryText
        })
      });

      const data = await response.json();
      
      const botMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: 'bot',
        message: data.response || "I'm sorry, I don't have an answer for that. Please contact our support team for assistance.",
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (error) {
      console.error('Chatbot error:', error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: 'bot',
        message: "I'm having trouble connecting right now. Please try again or contact our support team.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLiveChatMessage = async () => {
    if (!sessionId || !customerName) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      type: 'user',
      message: inputMessage.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    const messageText = inputMessage.trim();
    setInputMessage('');
    setIsLoading(true);

    try {
      const response = await fetch(`/api/public/chat/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: messageText,
          senderName: customerName,
        })
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        type: 'bot',
        message: "Failed to send message. Please try again.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const checkForExistingSession = async (email: string) => {
    try {
      const response = await fetch(`/api/public/chat/sessions?email=${encodeURIComponent(email)}&organizationSubdomain=${organizationSubdomain}`);
      if (response.ok) {
        const data = await response.json();
        if (data.hasActiveSession) {
          setExistingSession(data.session);
          setShowResumeDialog(true);
          return true;
        }
      }
    } catch (error) {
      console.error('Error checking for existing session:', error);
    }
    return false;
  };

  const handleTalkToAgent = async () => {
    // Check if we have email from previous session
    if (customerEmail) {
      const hasExisting = await checkForExistingSession(customerEmail);
      if (hasExisting) {
        return; // Resume dialog will show
      }
    }
    setShowNameForm(true);
  };

  const handleStartLiveChat = async () => {
    if (!customerName.trim()) return;

    setIsConnecting(true);
    setMode('connecting');

    try {
      // Check for existing session if email provided
      if (customerEmail) {
        const hasExisting = await checkForExistingSession(customerEmail);
        if (hasExisting) {
          setIsConnecting(false);
          return; // Resume dialog will show
        }
      }

      // Prepare chatbot history (exclude initial greeting)
      const chatbotHistory = messages
        .filter(msg => msg.id !== '1') // Exclude initial greeting
        .map(msg => ({
          type: msg.type,
          message: msg.message,
          timestamp: msg.timestamp,
        }));

      // Create or resume chat session
      const response = await fetch('/api/public/chat/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim() || undefined,
          organizationSubdomain,
          chatbotHistory: chatbotHistory.length > 0 ? chatbotHistory : undefined,
        })
      });

      if (response.status === 409) {
        // Active session exists
        const data = await response.json();
        setExistingSession(data.session);
        setShowResumeDialog(true);
        setIsConnecting(false);
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to create chat session');
      }

      const session = await response.json();
      setSessionId(session.id);
      setSessionInfo({
        id: session.id,
        status: session.status || 'waiting',
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim() || undefined,
        startedAt: session.startedAt || new Date().toISOString(),
      });
      
      // Save session to localStorage
      saveSessionToStorage(session.id, customerName.trim(), customerEmail.trim() || '');

      // Update messages from session (includes chatbot history now in DB)
      if (session.messages && session.messages.length > 0) {
        const formattedMessages: ChatMessage[] = session.messages.map((msg: any) => ({
          id: msg.id,
          type: msg.senderType === 'agent' ? 'agent' : msg.senderType === 'bot' ? 'bot' : 'user',
          message: msg.message,
          timestamp: new Date(msg.createdAt),
        }));
        setMessages(formattedMessages);
      }

      setMode('live-chat');
      setShowNameForm(false);

      // Clear chatbot messages from localStorage
      localStorage.removeItem(STORAGE_KEYS.chatbotMessages(organizationId));

      // Add connecting message if no messages yet
      if (messages.length === 0) {
        const connectingMessage: ChatMessage = {
          id: Date.now().toString(),
          type: 'bot',
          message: `Connecting you to an agent... Please wait, we'll be with you shortly!`,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, connectingMessage]);
      }
    } catch (error) {
      console.error('Error starting live chat:', error);
      setMode('chatbot');
      const errorMessage: ChatMessage = {
        id: Date.now().toString(),
        type: 'bot',
        message: "Sorry, we're unable to connect you to an agent right now. Please try again later or contact support via email.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleResumeSession = async () => {
    if (!existingSession) return;

    setIsConnecting(true);
    setShowResumeDialog(false);

    try {
      // Get chatbot history
      const chatbotHistory = messages
        .filter(msg => msg.id !== '1')
        .map(msg => ({
          type: msg.type,
          message: msg.message,
          timestamp: msg.timestamp,
        }));

      // Resume session with chatbot history
      const response = await fetch('/api/public/chat/sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerName: customerName.trim() || existingSession.customerName,
          customerEmail: customerEmail.trim() || existingSession.customerEmail,
          organizationSubdomain,
          existingSessionId: existingSession.id,
          chatbotHistory: chatbotHistory.length > 0 ? chatbotHistory : undefined,
        })
      });

      if (!response.ok) {
        throw new Error('Failed to resume session');
      }

      const session = await response.json();
      setSessionId(session.id);
      setSessionInfo({
        id: session.id,
        status: session.status || 'active',
        customerName: customerName.trim() || existingSession.customerName,
        customerEmail: customerEmail.trim() || existingSession.customerEmail,
        startedAt: session.startedAt || existingSession.startedAt,
      });

      // Save session to localStorage
      saveSessionToStorage(session.id, customerName.trim() || existingSession.customerName, customerEmail.trim() || existingSession.customerEmail || '');

      // Update messages from session
      if (session.messages && session.messages.length > 0) {
        const formattedMessages: ChatMessage[] = session.messages.map((msg: any) => ({
          id: msg.id,
          type: msg.senderType === 'agent' ? 'agent' : msg.senderType === 'bot' ? 'bot' : 'user',
          message: msg.message,
          timestamp: new Date(msg.createdAt),
        }));
        setMessages(formattedMessages);
      }

      setMode('live-chat');
      setShowNameForm(false);
      localStorage.removeItem(STORAGE_KEYS.chatbotMessages(organizationId));
    } catch (error) {
      console.error('Error resuming session:', error);
      setIsConnecting(false);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleStartNewSession = async () => {
    setShowResumeDialog(false);
    setExistingSession(null);
    // Continue with normal flow
    await handleStartLiveChat();
  };


  const handleSwitchMode = () => {
    if (mode === 'chatbot') {
      handleTalkToAgent();
    } else if (mode === 'live-chat') {
      // Switch back to chatbot
      setMode('chatbot');
      // Restore chatbot messages from localStorage if available
      const storedMessages = localStorage.getItem(STORAGE_KEYS.chatbotMessages(organizationId));
      if (storedMessages) {
        try {
          const chatbotMessages = JSON.parse(storedMessages);
          if (Array.isArray(chatbotMessages) && chatbotMessages.length > 0) {
            setMessages(chatbotMessages.map((msg: any) => ({
              ...msg,
              timestamp: new Date(msg.timestamp),
            })));
          }
        } catch (error) {
          console.error('Error restoring chatbot messages:', error);
        }
      } else {
        // Reset to initial state
        setMessages([{
          id: '1',
          type: 'bot',
          message: `Hi! I'm ${organizationName}'s AI assistant. How can I help you today?`,
          timestamp: new Date()
        }]);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (showNameForm) {
        handleStartLiveChat();
      } else {
        handleSendMessage();
      }
    }
  };

  if (!isOpen) {
    return (
      <Button
        onClick={onToggle}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 z-50"
        size="lg"
      >
        <MessageCircle className="h-6 w-6" />
      </Button>
    );
  }

  const getHeaderTitle = () => {
    if (mode === 'live-chat') return 'Live Chat';
    if (mode === 'connecting') return 'Connecting...';
    return 'AI Assistant';
  };

  const getHeaderIcon = () => {
    if (mode === 'live-chat') return <Users className="h-5 w-5" />;
    return <Bot className="h-5 w-5" />;
  };

  const getStatusColor = (status?: string) => {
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

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  };

  return (
    <>
      <Card className="fixed bottom-6 right-6 w-[400px] h-[600px] shadow-xl border-0 z-50 flex flex-col">
        <div className="flex items-center justify-between p-4 border-b bg-primary text-primary-foreground rounded-t-lg">
          <div className="flex items-center space-x-2 flex-1 min-w-0">
            {getHeaderIcon()}
            <span className="font-medium truncate">{getHeaderTitle()}</span>
            {sessionInfo && mode === 'live-chat' && (
              <Badge className={getStatusColor(sessionInfo.status) + ' ml-2 text-xs'}>
                {sessionInfo.status}
              </Badge>
            )}
          </div>
          <div className="flex items-center space-x-2">
            {/* Mode Switch Button - Always Visible */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSwitchMode}
              className="h-7 px-2 text-primary-foreground hover:bg-primary-foreground/20 text-xs"
              disabled={isConnecting}
            >
              {mode === 'chatbot' ? (
                <>
                  <Users className="h-3 w-3 mr-1" />
                  Live Chat
                </>
              ) : (
                <>
                  <Bot className="h-3 w-3 mr-1" />
                  Chatbot
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggle}
              className="h-6 w-6 p-0 text-primary-foreground hover:bg-primary-foreground/20"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Session Status Info */}
        {sessionInfo && mode === 'live-chat' && (
          <div className="px-4 py-2 border-b bg-muted/30 text-xs text-muted-foreground">
            {sessionInfo.agentName ? (
              <span>Chatting with {sessionInfo.agentName} • {formatTimeAgo(sessionInfo.startedAt)}</span>
            ) : (
              <span>Waiting for agent • Started {formatTimeAgo(sessionInfo.startedAt)}</span>
            )}
          </div>
        )}

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`flex items-start space-x-2 max-w-[80%] ${
                    message.type === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                      message.type === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : message.type === 'agent'
                        ? 'bg-chart-2 text-white'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {message.type === 'user' ? (
                      <User className="h-4 w-4" />
                    ) : message.type === 'agent' ? (
                      <Users className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className={`px-3 py-2 rounded-lg ${
                      message.type === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : message.type === 'agent'
                        ? 'bg-chart-2/10 text-foreground border border-chart-2/20'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.message}</p>
                    <p className="text-xs opacity-70 mt-1">
                      {message.timestamp.toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="flex items-start space-x-2">
                  <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center">
                    {mode === 'live-chat' ? <Users className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-muted">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="p-4 border-t">
          {showNameForm ? (
            <div className="space-y-3">
              <Input
                placeholder="Your name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isConnecting}
                className="w-full"
              />
              <Input
                placeholder="Your email (optional)"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isConnecting}
                className="w-full"
              />
              <div className="flex space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowNameForm(false);
                    setCustomerName('');
                    setCustomerEmail('');
                  }}
                  disabled={isConnecting}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleStartLiveChat}
                  disabled={!customerName.trim() || isConnecting}
                  className="flex-1"
                >
                  {isConnecting ? 'Connecting...' : 'Start Chat'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex space-x-2">
              <Input
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                disabled={isLoading || mode === 'connecting'}
                className="flex-1"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputMessage.trim() || isLoading || mode === 'connecting'}
                size="sm"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Resume Session Dialog */}
      <AlertDialog open={showResumeDialog} onOpenChange={setShowResumeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Active Chat Found</AlertDialogTitle>
            <AlertDialogDescription>
              You have an active chat session. Would you like to resume it or start a new one?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleStartNewSession} className="bg-secondary">
              Start New
            </AlertDialogAction>
            <AlertDialogAction onClick={handleResumeSession}>
              Resume Chat
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </>
  );
}
