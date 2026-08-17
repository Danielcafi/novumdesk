# Live Chat UX Improvements - Discussion Document

## 🎯 **Current Issues Identified**

### **Issue 1: Multiple Chat Sessions**
**Problem:** Customer can create multiple chat sessions by refreshing the page
- Each refresh creates a new session
- No check for existing active session
- Can spam agents with multiple conversations

### **Issue 2: Chat History Lost on Refresh**
**Problem:** Chat history is not restored after page refresh
- Messages disappear when page refreshes
- Customer has to start over
- No session persistence

### **Issue 3: No Way to View Existing Sessions**
**Problem:** Customer cannot see their active chat sessions
- No way to resume a conversation
- No visibility into ongoing chats
- Can't check if agent responded

### **Issue 4: Widget Size Too Small**
**Problem:** Current widget is 80x96 (w-80 h-96 = 320px x 384px)
- Too cramped for conversations
- Hard to read longer messages
- Limited screen real estate

### **Issue 5: Mode Switching Not Always Visible**
**Problem:** "Talk to Agent" button only appears after several messages
- Users might not know they can switch
- Should always be visible/accessible

---

## 💡 **Proposed Solutions**

### **Solution 1: Prevent Multiple Active Sessions**

**Approach:** Check for existing active session before creating new one

**Implementation:**
1. **Backend Check:**
   - Before creating session, check if customer (by email) has active session
   - Return existing session ID if found
   - Only create new if no active session exists

2. **Frontend Check:**
   - Store session ID in localStorage
   - Check localStorage before creating new session
   - Resume existing session if found

**API Changes:**
- Add `GET /api/public/chat/sessions?email=...` to check for existing sessions
- Modify `POST /api/public/chat/sessions` to check for existing first

**Considerations:**
- What if customer wants to start fresh? → Add "Start New Chat" button
- What if session is old (days/weeks)? → Auto-close old sessions

---

### **Solution 2: Persist Chat History**

**Approach:** Store session ID and restore chat history on page load

**Implementation:**
1. **LocalStorage Strategy:**
   - Store `chatSessionId` in localStorage (keyed by organization)
   - Store `customerName` and `customerEmail` for auto-resume
   - On widget open, check localStorage and restore session

2. **Backend Fetch:**
   - If session ID found in localStorage, fetch session details
   - Load all messages from that session
   - Continue conversation seamlessly

**Storage Keys:**
- `novumdesk_chat_session_{organizationId}` → session ID
- `novumdesk_chat_customer_{organizationId}` → customer info

**Considerations:**
- Privacy: Only store if customer consents
- Cross-device: Session tied to browser, not account
- Expiration: Clear old sessions after X days

---

### **Solution 3: Customer View of Active Sessions**

**Approach:** Add session management UI in the chat widget

**Implementation:**
1. **Session Status Indicator:**
   - Show badge: "Chat #123 - Waiting for agent"
   - Show timestamp: "Started 5 minutes ago"
   - Show agent name when assigned

2. **Session List (Optional):**
   - Collapsible section showing active/closed sessions
   - Click to resume a session
   - Show unread message count

3. **Alternative: Simple Status:**
   - Just show current session info in widget header
   - "Session #123 • Waiting" or "Session #123 • Active with Agent John"

**UI Location:**
- In widget header or footer
- Non-intrusive but visible

---

### **Solution 4: Always Visible Mode Switch**

**Approach:** Add persistent mode toggle button

**Implementation:**
1. **Toggle Button in Header:**
   - Always visible toggle: "Chatbot" ↔ "Live Chat"
   - Shows current mode clearly
   - Easy to switch anytime

2. **Visual Indicator:**
   - Different header colors/styles per mode
   - Clear labeling: "AI Assistant" vs "Live Chat"
   - Icon changes: Bot icon ↔ Users icon

3. **Smart Default:**
   - Start in chatbot mode
   - Show "Switch to Live Chat" button always
   - In live chat, show "Switch to Chatbot" button

**UX Flow:**
- Widget always shows both options
- Customer can switch freely
- Switching doesn't lose chat history (merge or preserve)

---

### **Solution 5: Larger Widget Size**

**Approach:** Increase widget dimensions for better usability

**Current Size:**
- Width: 320px (w-80)
- Height: 384px (h-96)

**Proposed Sizes:**

**Option A: Medium Increase**
- Width: 400px (w-100 or custom)
- Height: 600px (h-[600px] or custom)
- Good balance between size and screen space

**Option B: Large Increase**
- Width: 480px (w-120 or custom)
- Height: 700px (h-[700px] or custom)
- More desktop-friendly, mobile might need responsive

**Option C: Responsive**
- Desktop: 480px x 700px
- Tablet: 400px x 600px
- Mobile: Full screen or 100vw x 80vh

**Recommendation:** Start with Option A (400x600), allow responsive for mobile

---

## 🤔 **Questions for Discussion**

### **Q1: Session Management Strategy**

**Option 1: One Active Session Per Customer**
- ✅ Prevents spam
- ✅ Simpler for agents
- ❌ Can't have multiple conversations

**Option 2: Multiple Sessions Allowed**
- ✅ More flexible
- ✅ Can discuss different topics separately
- ❌ More complex for agents
- ❌ Could be abused

**Recommendation:** Option 1 (one active session) with ability to close and start new

---

### **Q2: Session Restoration**

**How should we identify customers?**

**Option A: Email-Based**
- Use customer email to find active sessions
- Pro: Works across devices (if same email)
- Con: Requires email entry every time

**Option B: Browser-Based (LocalStorage)**
- Store session ID in browser
- Pro: Automatic, no email needed
- Con: Lost if browser cleared, doesn't work across devices

**Option C: Hybrid**
- Try localStorage first (fast, automatic)
- Fallback to email lookup if not found
- Best of both worlds

**Recommendation:** Option C (Hybrid)

---

### **Q3: Widget Size Preference**

**Which size do you prefer?**
- Small: 320x384 (current)
- Medium: 400x600 (recommended)
- Large: 480x700 (desktop-focused)
- Responsive: Adapts to screen size

**Mobile Considerations:**
- Should widget be full-screen on mobile?
- Or stay as floating widget but bigger?

---

### **Q4: Mode Switching Behavior**

**When switching between chatbot and live chat:**

**Option A: Separate Conversations**
- Chatbot messages stay in chatbot mode
- Live chat is separate conversation
- Clear separation

**Option B: Unified Conversation**
- Messages persist when switching
- Can see both chatbot and agent responses
- More seamless experience

**Recommendation:** Option B (Unified) - better context for agents

---

### **Q5: Customer Session Visibility**

**What should customers see?**

**Option A: Minimal (Current)**
- Just current chat
- No session management

**Option B: Basic Status**
- Current session info
- Active/closed status
- Last message time

**Option C: Full Session List**
- All sessions (active + closed)
- Can resume any active session
- View history of closed sessions

**Recommendation:** Start with Option B, can expand to C later

---

## 📋 **Proposed Implementation Plan**

### **Phase 1: Critical Fixes (High Priority)**

1. **Prevent Multiple Sessions**
   - Check for existing active session before creating
   - Return existing session if found
   - Show warning if trying to create duplicate

2. **Persist Chat History**
   - Store session ID in localStorage
   - Restore session on page load
   - Fetch and display messages automatically

3. **Always Show Mode Switch**
   - Add toggle button in header
   - Always visible, not conditional

### **Phase 2: UX Improvements (Medium Priority)**

4. **Larger Widget Size**
   - Increase to 400x600
   - Make responsive for mobile
   - Better message visibility

5. **Session Status Display**
   - Show current session info
   - Display agent name when assigned
   - Show connection status

### **Phase 3: Enhanced Features (Low Priority)**

6. **Customer Session Management**
   - View all sessions
   - Resume active sessions
   - Close sessions

7. **Cross-Device Sync**
   - Email-based session lookup
   - Access sessions from any device

---

## 🎨 **UI/UX Mockup Ideas**

### **Widget Header Enhancement:**
```
┌─────────────────────────────────────┐
│ [Bot/Users Icon] AI Assistant  [X]  │  ← Current mode
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│ [Switch to Live Chat] button        │  ← Always visible
└─────────────────────────────────────┘
```

### **With Session Info:**
```
┌─────────────────────────────────────┐
│ [Users Icon] Live Chat - Session #5 [X] │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│ Connected • Agent: John • 2 min ago │  ← Status
└─────────────────────────────────────┘
```

### **Larger Widget Layout:**
- Width: 400px (vs current 320px)
- Height: 600px (vs current 384px)
- More comfortable reading
- Better for longer conversations

---

## 🚀 **Recommended Approach**

Based on your concerns, here's what I recommend:

1. **Immediate Fixes:**
   - ✅ Prevent multiple sessions (check existing first)
   - ✅ Persist chat history (localStorage + API restore)
   - ✅ Always show mode switch button

2. **Quick Wins:**
   - ✅ Increase widget size to 400x600
   - ✅ Show session status in header
   - ✅ Restore session on page load

3. **Future Enhancements:**
   - Session list/management
   - Cross-device sync
   - Advanced features

---

## 💬 **Your Input Needed**

Please let me know your preferences on:

1. **Session Strategy:** One active session or multiple allowed?
2. **Widget Size:** Medium (400x600) or Large (480x700)?
3. **Mode Switching:** Unified conversation or separate?
4. **Session Visibility:** Basic status or full session list?
5. **Mobile Behavior:** Full-screen or floating widget?

Once you confirm, I'll implement these improvements! 🚀

