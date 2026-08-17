# CSV Import Fix

## 🐛 **Problem**

When importing a CSV file that was exported from the app, the import was failing with "Invalid file format" error. However, JSON imports were working correctly.

**Example CSV that was failing:**
```csv
query,response,keywords,category,priority,isActive
"How do I reset my password?","Go to the password reset page to reset your password","password;reset;login","","medium","true"
```

---

## 🔍 **Root Cause**

The CSV parsing logic was too simplistic and couldn't handle:
1. **Quoted fields**: Fields wrapped in quotes (e.g., `"How do I reset my password?"`)
2. **Commas inside quoted fields**: Fields containing commas need to be quoted
3. **Escaped quotes**: Double quotes inside quoted fields (`""` represents a single `"`)
4. **Empty quoted fields**: Empty strings represented as `""`
5. **Format detection**: The parser used `exportFormat` state (for export dialog) instead of auto-detecting the import format

The original parser used a simple `split(',')` which breaks when fields contain commas:
```typescript
// ❌ Old code - doesn't handle quoted fields properly
const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
```

---

## ✅ **Solution**

### **1. Proper CSV Parser**

Created a robust CSV line parser that handles:
- Quoted fields with commas inside
- Escaped quotes (`""`)
- Empty quoted fields
- Proper field boundary detection

**New parser function:**
```typescript
const parseCSVLine = (line: string): string[] => {
  const values: string[] = [];
  let currentValue = '';
  let insideQuotes = false;
  let i = 0;

  while (i < line.length) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        // Escaped quote (double quote inside quoted field)
        currentValue += '"';
        i += 2;
      } else {
        // Toggle quote state
        insideQuotes = !insideQuotes;
        i++;
      }
    } else if (char === ',' && !insideQuotes) {
      // End of field
      values.push(currentValue.trim());
      currentValue = '';
      i++;
    } else {
      currentValue += char;
      i++;
    }
  }

  // Push the last value
  values.push(currentValue.trim());
  return values;
};
```

### **2. Auto-Format Detection**

Changed the parser to automatically detect whether the content is JSON or CSV:

```typescript
// Auto-detect format: JSON starts with '[' or '{', CSV starts with header row
const isJSON = trimmedText.startsWith('[') || trimmedText.startsWith('{');
```

This removes the dependency on the `exportFormat` state variable which was meant for exports, not imports.

### **3. Improved Error Handling**

Added better error messages and validation:
- Validates CSV has at least header + 1 data row
- Validates that at least one query was parsed
- Provides clearer error messages

---

## 📝 **Changes Made**

**File Modified**: `client/src/components/chatbot/ChatbotBulkManager.tsx`

### **Key Changes:**

1. **Added `parseCSVLine` helper function** (lines 98-132)
   - Properly parses CSV lines with quoted fields
   - Handles escaped quotes and commas inside quotes

2. **Updated `parseImportText` function** (lines 134-193)
   - Auto-detects format (JSON vs CSV) based on content
   - Uses the new `parseCSVLine` function for CSV parsing
   - Better error handling and validation
   - Handles empty lines in CSV

3. **Removed dependency on `exportFormat`** for import parsing
   - Format is now auto-detected from content

---

## ✅ **How It Works Now**

1. **Format Detection**: Automatically detects JSON (starts with `[` or `{`) vs CSV (header row)
2. **CSV Parsing**: Uses a proper parser that handles:
   - Quoted fields: `"How do I reset my password?"`
   - Commas in fields: `"Response with, a comma"`
   - Escaped quotes: `"Quote ""here"" in text"`
   - Empty fields: `""`
3. **Error Handling**: Provides clear error messages if parsing fails

---

## 🧪 **Test Cases Now Supported**

✅ **Simple CSV:**
```csv
query,response
"Question","Answer"
```

✅ **CSV with quoted fields (exported format):**
```csv
query,response,keywords,category,priority,isActive
"How do I reset my password?","Go to the password reset page","password;reset","","medium","true"
```

✅ **CSV with commas in fields:**
```csv
query,response
"Question with, comma?","Answer with, comma too"
```

✅ **CSV with empty fields:**
```csv
query,response,category
"Question","Answer",""
```

✅ **JSON format (still works):**
```json
[
  {
    "query": "Question",
    "response": "Answer"
  }
]
```

---

## 🎯 **Result**

CSV files exported from the app can now be imported back successfully! The parser properly handles:
- ✅ Quoted fields
- ✅ Empty quoted fields
- ✅ Commas inside quoted fields
- ✅ Escaped quotes
- ✅ Auto-format detection
- ✅ Better error messages

---

## 📋 **Notes**

- The CSV export format hasn't changed - it was already correct
- The issue was only with the import parser
- JSON imports continue to work as before
- The parser now handles the exact format that the app exports

