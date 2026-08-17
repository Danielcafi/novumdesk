# Live Chat Session Flow - Current State & Implementation Guide

## 📋 **Current State Analysis**

### ✅ **What Already Exists:**

1. **Backend Infrastructure:**
   - Database schema for chat sessions and messages (`chatSessions`, `chatMessages`)
   - API endpoint to create chat sessions: `POST /api/chat/sessions` (public, no auth required)
   - API endpoint to get chat sessions: `GET /api/chat/sessions` (agent-only, authenticated)
   - Storage methods: `createChatSession`, `getChatSessions`, `getChatSessionById`, `addChatMessage`

2. **Agent Interface:**
   - Live Chat page at `/live-chat` route
   - Agents can see all chat sessions (waiting, active, closed)
   - Agents can click on a session to open a chat widget
   - Chat widget shows messages and allows agents to respond
   - WebSocket support exists but is **currently disabled** (commented out)

3. **Session Status:**
   - Sessions have status: `waiting`, `active`, or `closed`
   - Sessions include: `customerName`, `customerEmail`, `organizationId`, `startedAt`

### ❌ **What's Missing:**

1. **Customer-Facing Components:**
   - ❌ No public live chat widget for customers to start a session
   - ❌ No customer interface to send/receive messages
   - ❌ No integration into public pages (help center, etc.)

2. **Public API Endpoints:**
   - ❌ No public endpoint to send messages in a chat session (customers need this)
   - ❌ No public endpoint to get session messages (customers need this)
   - ⚠️ WebSocket server is disabled (commented out in `server/routes.ts`)

3. **Organization Resolution:**
   - ❌ Public chat creation doesn't resolve organization from subdomain/hostname

---

## 🔄 **How It Should Work (Complete Flow)**

### **Unified Chat Widget Approach**

**One widget handles both chatbot and live chat:**

1. **Customer opens widget** → Starts with chatbot mode (AI responses)
2. **If chatbot can't help** → Customer clicks "Talk to Agent" button
3. **Widget switches to live chat mode** → Creates session, connects to agent
4. **Agent responds** → Real-time conversation begins

### **Step 1: Customer Starts in Chatbot Mode**

**Customer visits:** `acme.novumdesk.com/public/help` (or custom domain)

**Customer clicks:** Chat widget button (same as current chatbot)

**What happens:**
1. Widget opens in chatbot mode (current behavior)
2. Customer can ask questions and get AI responses
3. If customer needs human help, they click "Talk to Agent" button

### **Step 2: Customer Escalates to Live Chat**

**Customer clicks:** "Talk to Agent" or "Chat with Human" button

**What happens:**
1. Widget prompts for name/email (if not already provided)
2. System creates a chat session via `POST /api/public/chat/sessions`
   ```json
   {
     "organizationId": "org-123",
     "customerName": "John Doe",
     "customerEmail": "john@example.com",
     "status": "waiting"
   }
   ```
3. Widget switches to live chat mode (shows "Connecting to agent...")
4. Session appears immediately on the agent's Live Chat page with status "waiting"
5. Chat history from chatbot mode can optionally be included

### **Step 2: Customer Sends a Message**

**Customer types:** "Hello, I need help with my account"

**What happens:**
1. Customer sends message via `POST /api/public/chat/sessions/:id/messages` (needs to be created)
   ```json
   {
     "message": "Hello, I need help with my account",
     "senderName": "John Doe",
     "senderType": "customer"
   }
   ```
2. Message is saved to database
3. Session status changes from "waiting" to "active" (if first message)
4. Message appears in agent's chat widget (via WebSocket or polling)

### **Step 3: Agent Responds**

**Agent sees:**
- New session in "Waiting" list on Live Chat page
- Badge showing "1 waiting" session
- Can click session to open chat widget

**Agent clicks:** Session → Chat widget opens

**Agent types:** "Hi John! How can I help you today?"

**What happens:**
1. Agent sends message via WebSocket (or API endpoint)
2. Message is saved to database with `senderType: "agent"`
3. Message appears in customer's chat widget (via WebSocket or polling)
4. Session status is "active"

### **Step 4: Real-time Communication**

**Both customer and agent:**
- Connected via WebSocket (needs to be enabled)
- Messages appear in real-time
- Typing indicators can be shown
- Connection status visible

---

## 🚀 **Implementation Plan**

### **Phase 1: Enhance Existing Chatbot Widget**

**Modify:** `client/src/components/chatbot/PublicChatbotWidget.tsx`

**New Features:**
- Add "Talk to Agent" button when chatbot can't help
- Switch between chatbot mode and live chat mode
- Show "Connecting to agent..." state
- Display agent response in same interface
- Optionally include chatbot conversation history in live chat session

**Integration:**
- Already integrated in `PublicHelpCenter` page
- No additional integration needed - same widget, enhanced functionality

### **Phase 2: Public API Endpoints for Customers**

**Create public endpoints:**

1. **Create Chat Session:**
   ```
   POST /api/public/chat/sessions
   Body: {
     organizationSubdomain: string,
     customerName: string,
     customerEmail?: string
   }
   ```
   - Resolves organization from subdomain/hostname
   - Creates session with status "waiting"
   - Returns session ID

2. **Send Message (Customer):**
   ```
   POST /api/public/chat/sessions/:id/messages
   Body: {
     message: string,
     senderName: string,
     senderType: "customer"
   }
   ```
   - No authentication required (uses session ID)
   - Saves message to database
   - Updates session status to "active" if first message

3. **Get Messages:**
   ```
   GET /api/public/chat/sessions/:id/messages
   ```
   - Returns all messages for the session
   - No authentication required (uses session ID)

### **Phase 3: Enable WebSocket Server**

**Enable WebSocket in `server/routes.ts`:**

1. Uncomment WebSocket server code (lines 3458-3532)
2. Ensure WebSocket handles customer connections (not just authenticated users)
3. Broadcast messages to all connections in the session

### **Phase 4: Session Management**

**Auto-assignment (optional):**
- Automatically assign sessions to available agents
- Or show in "waiting" queue for agents to pick up

**Session Status Updates:**
- "waiting" → When created, no agent assigned yet
- "active" → When first message sent or agent joins
- "closed" → When customer or agent closes the chat

---

## 📝 **Quick Start: Minimal Implementation**

To make live chat work with minimal changes:

1. **Create Public Chat Widget Component** (similar to chatbot widget)
2. **Add Public API Endpoint** for creating sessions with organization resolution
3. **Add Public API Endpoint** for sending messages
4. **Enable WebSocket** or use polling for real-time updates

The agent interface already exists and works - it just needs customers to create sessions!

---

## 🎯 **Summary**

**Current State:**
- ✅ Backend infrastructure ready
- ✅ Agent interface ready
- ❌ Customer widget missing
- ❌ Public API endpoints missing
- ⚠️ WebSocket disabled

**What Customers Need:**
1. A widget to start a chat session
2. A way to send messages
3. Real-time message updates

**What Agents Already Have:**
1. Live Chat page showing all sessions
2. Ability to open and respond to sessions
3. Chat widget for conversations

**Next Steps:**
Create the customer-facing widget and public API endpoints to complete the flow!

