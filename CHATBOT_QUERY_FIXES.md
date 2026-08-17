# Chatbot Query Editor Fixes

## 🐛 **Issues Reported**

1. Export queries should include category and priority attributes
2. Category and priority should be properly saved on query creation/edit
3. When clicking edit icon, existing data was not showing in the dialog

---

## ✅ **Fixes Applied**

### **1. Export Includes Category and Priority**

**Status**: ✅ Already working for CSV, JSON includes all fields

- **CSV Export**: Already includes `category` and `priority` in the headers and data rows (lines 213, 220-221 in `ChatbotBulkManager.tsx`)
- **JSON Export**: Uses `JSON.stringify(queries, null, 2)` which includes all query fields including `category` and `priority`

**No changes needed** - Export was already working correctly!

---

### **2. Database Schema - Added Missing Fields**

**Problem**: The database schema for `chatbot_queries` table was missing `category` and `priority` fields, so they couldn't be saved.

**Fix**: Added the fields to the schema in `shared/schema.ts`:

```typescript
export const chatbotQueries = pgTable("chatbot_queries", {
  // ... existing fields ...
  category: varchar("category", { length: 255 }),
  priority: varchar("priority", { length: 20 }).default('medium'),
  // ... rest of fields ...
});
```

**⚠️ Database Migration Required**: You'll need to run a database migration to add these columns to your existing `chatbot_queries` table:

```sql
ALTER TABLE chatbot_queries 
ADD COLUMN IF NOT EXISTS category VARCHAR(255),
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';
```

---

### **3. Edit Dialog - Populate Existing Data**

**Problem**: When clicking the edit icon, the dialog was not showing existing query data because the form's `defaultValues` were only set on component mount, not when the `query` prop changed.

**Fix**: Added a `useEffect` hook in `ChatbotQueryEditor.tsx` to reset the form when:
- The dialog opens
- The `query` prop changes (editing different queries)
- Switching between create and edit modes

**Code Added**:
```typescript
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
```

---

## 📝 **Summary of Changes**

### **Files Modified:**

1. **`shared/schema.ts`**
   - Added `category` field to `chatbotQueries` table schema
   - Added `priority` field to `chatbotQueries` table schema

2. **`client/src/components/chatbot/ChatbotQueryEditor.tsx`**
   - Added `useEffect` import
   - Added `useEffect` hook to reset form when query prop changes
   - Form now properly populates with existing data when editing

3. **`client/src/components/chatbot/ChatbotBulkManager.tsx`**
   - ✅ No changes needed - export already includes category and priority

---

## 🔧 **Database Migration Required**

Since we added new columns to the database schema, you need to run a migration:

### **SQL Migration:**

```sql
-- Add category and priority columns to chatbot_queries table
ALTER TABLE chatbot_queries 
ADD COLUMN IF NOT EXISTS category VARCHAR(255),
ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium';
```

### **Or using a migration tool:**

If you're using a migration tool (like Drizzle migrations), create a new migration file:

```typescript
import { sql } from "drizzle-orm";

export async function up(db: any) {
  await db.execute(sql`
    ALTER TABLE chatbot_queries 
    ADD COLUMN IF NOT EXISTS category VARCHAR(255),
    ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'medium'
  `);
}

export async function down(db: any) {
  await db.execute(sql`
    ALTER TABLE chatbot_queries 
    DROP COLUMN IF EXISTS category,
    DROP COLUMN IF EXISTS priority
  `);
}
```

---

## ✅ **Verification Checklist**

After applying the migration, verify:

- [ ] **Export**: CSV and JSON exports include `category` and `priority` fields
- [ ] **Create**: Can create queries with category and priority selected
- [ ] **Edit**: Clicking edit icon shows all existing data including category and priority
- [ ] **Update**: Changes to category and priority are saved correctly
- [ ] **Database**: `chatbot_queries` table has `category` and `priority` columns

---

## 🎯 **Expected Behavior After Fixes**

1. ✅ **Export** includes category and priority in both JSON and CSV formats
2. ✅ **Create/Edit** dialog properly saves category and priority to database
3. ✅ **Edit Dialog** populates all existing fields including category and priority when editing

---

## 📋 **Notes**

- The form now properly resets when opening/closing the dialog
- Category and priority are optional fields (can be empty/null)
- Priority defaults to 'medium' if not specified
- Export functionality was already correct - no changes needed

