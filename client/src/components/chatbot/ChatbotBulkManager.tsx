import React, { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Upload, 
  Download, 
  FileText, 
  CheckCircle, 
  AlertCircle, 
  Info,
  Copy,
  Trash2,
  Plus
} from 'lucide-react';

interface ChatbotQuery {
  id: string;
  query: string;
  response: string;
  keywords?: string[];
  category?: string;
  priority: 'low' | 'medium' | 'high';
  isActive: boolean;
  useCount: number;
}

interface BulkImportResult {
  success: number;
  failed: number;
  errors: string[];
}

export function ChatbotBulkManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>('json');
  const [isImported, setIsImported] = useState(false);

  const bulkImportMutation = useMutation({
    mutationFn: async (queries: any[]) => {
      const results = await Promise.allSettled(
        queries.map(query => apiRequest('POST', '/api/chatbot/queries', query))
      );
      
      const success = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.filter(r => r.status === 'rejected').length;
      const errors = results
        .filter(r => r.status === 'rejected')
        .map(r => (r as PromiseRejectedResult).reason?.message || 'Unknown error');
      
      return { success, failed, errors };
    },
    onSuccess: (result) => {
      // Complete progress bar to 100%
      setImportProgress(100);
      setImportResult(result);
      setIsImported(true);
      queryClient.invalidateQueries({ queryKey: ['/api/chatbot/queries'] });
      toast({
        title: "Import completed",
        description: `${result.success} queries imported successfully, ${result.failed} failed`,
      });
    },
    onError: (error: any) => {
      setImportProgress(0);
      setIsImported(false);
      toast({
        title: "Import failed",
        description: error.message || "Failed to import queries",
        variant: "destructive",
      });
    },
  });

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setImportText(content);
    };
    reader.readAsText(file);
  };

  // Helper function to parse CSV line properly handling quoted fields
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

  const parseImportText = (text: string): any[] => {
    const trimmedText = text.trim();
    
    // Auto-detect format: JSON starts with '[' or '{', CSV starts with header row
    const isJSON = trimmedText.startsWith('[') || trimmedText.startsWith('{');
    
    try {
      if (isJSON) {
        // Parse JSON format
        return JSON.parse(trimmedText);
      } else {
        // Parse CSV format with proper quoted field handling
        const lines = trimmedText.split('\n').filter(line => line.trim());
        
        if (lines.length < 2) {
          throw new Error('CSV file must have at least a header row and one data row');
        }

        // Parse headers
        const headers = parseCSVLine(lines[0]).map(h => h.replace(/^"|"$/g, '').trim());
        const queries = [];
        
        // Parse data rows
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue; // Skip empty lines
          
          const values = parseCSVLine(line).map(v => v.replace(/^"|"$/g, ''));
          const query: any = {};
          
          headers.forEach((header, index) => {
            const value = (values[index] || '').trim();
            switch (header.toLowerCase()) {
              case 'query':
                query.query = value;
                break;
              case 'response':
                query.response = value;
                break;
              case 'keywords':
                query.keywords = value ? value.split(';').map(k => k.trim()).filter(Boolean) : [];
                break;
              case 'category':
                query.category = value || undefined;
                break;
              case 'priority':
                query.priority = value || 'medium';
                break;
              case 'isactive':
                query.isActive = value.toLowerCase() === 'true';
                break;
            }
          });
          
          if (query.query && query.response) {
            queries.push(query);
          }
        }
        
        if (queries.length === 0) {
          throw new Error('No valid queries found in CSV file. Please check the format.');
        }
        
        return queries;
      }
    } catch (error) {
      console.error('Parse error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`Invalid file format: ${errorMessage}. Please check your file and try again.`);
    }
  };

  const handleImport = () => {
    if (!importText.trim()) {
      toast({
        title: "No data to import",
        description: "Please provide data to import",
        variant: "destructive",
      });
      return;
    }

    try {
      const queries = parseImportText(importText);
      if (queries.length === 0) {
        toast({
          title: "No valid queries found",
          description: "Please check your data format",
          variant: "destructive",
        });
        return;
      }

      setImportProgress(0);
      setImportResult(null);
      setIsImported(false);
      
      // Simulate progress (stops at 90%, completes to 100% on success)
      let progressInterval = setInterval(() => {
        setImportProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 100);

      bulkImportMutation.mutate(queries, {
        onSettled: () => {
          // Clear interval when mutation completes
          clearInterval(progressInterval);
        }
      });
    } catch (error: any) {
      toast({
        title: "Import error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleExport = async () => {
    try {
      // Fetch and parse the queries from the API (include inactive queries for export)
      const response = await apiRequest('GET', '/api/chatbot/queries?includeInactive=true');
      const queries: ChatbotQuery[] = await response.json();
      
      // Ensure queries is an array
      if (!Array.isArray(queries)) {
        throw new Error('Invalid data format: expected an array of queries');
      }

      let exportData: string;
      let filename: string;
      let mimeType: string;

      if (exportFormat === 'json') {
        exportData = JSON.stringify(queries, null, 2);
        filename = 'chatbot-queries.json';
        mimeType = 'application/json';
      } else {
        // CSV format
        const headers = ['query', 'response', 'keywords', 'category', 'priority', 'isActive'];
        const csvContent = [
          headers.join(','),
          ...queries.map((query: ChatbotQuery) => [
            `"${(query.query || '').replace(/"/g, '""')}"`,
            `"${(query.response || '').replace(/"/g, '""')}"`,
            `"${(query.keywords?.join(';') || '').replace(/"/g, '""')}"`,
            `"${(query.category || '').replace(/"/g, '""')}"`,
            `"${query.priority || ''}"`,
            `"${query.isActive}"`
          ].join(','))
        ].join('\n');
        
        exportData = csvContent;
        filename = 'chatbot-queries.csv';
        mimeType = 'text/csv';
      }

      const blob = new Blob([exportData], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Export successful",
        description: `Exported ${queries.length} queries to ${filename}`,
      });
    } catch (error: any) {
      console.error('Export error:', error);
      toast({
        title: "Export failed",
        description: error.message || "Failed to export queries",
        variant: "destructive",
      });
    }
  };

  const sampleData = [
    {
      query: "How do I reset my password?",
      response: "To reset your password, go to the login page and click 'Forgot Password'. Enter your email address and follow the instructions in the email we send you.",
      keywords: ["password", "reset", "forgot", "login"],
      category: "Account & Login",
      priority: "high",
      isActive: true
    },
    {
      query: "What payment methods do you accept?",
      response: "We accept all major credit cards (Visa, MasterCard, American Express), PayPal, and bank transfers.",
      keywords: ["payment", "credit card", "paypal", "billing"],
      category: "Billing & Payments",
      priority: "medium",
      isActive: true
    }
  ];

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "Sample data copied to clipboard",
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-4">
        <Dialog open={isImportDialogOpen} onOpenChange={(open) => {
          setIsImportDialogOpen(open);
          if (!open) {
            // Reset all state when dialog closes
            setImportText('');
            setImportProgress(0);
            setImportResult(null);
            setIsImported(false);
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          }
        }}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Upload className="w-4 h-4 mr-2" />
              Import Queries
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Import Chatbot Queries</DialogTitle>
            </DialogHeader>
            
            <Tabs defaultValue="file" className="space-y-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="file">From File</TabsTrigger>
                <TabsTrigger value="text">From Text</TabsTrigger>
              </TabsList>

              <TabsContent value="file" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Upload File</CardTitle>
                    <CardDescription>
                      Upload a JSON or CSV file containing chatbot queries
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-4">
                      <Input
                        ref={fileInputRef}
                        type="file"
                        accept=".json,.csv"
                        onChange={handleFileImport}
                        className="hidden"
                      />
                      <Button
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Choose File
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Supported formats: JSON, CSV
                      </span>
                    </div>

                    {importText && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">File Content Preview:</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setImportText('')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <Textarea
                          value={importText}
                          onChange={(e) => setImportText(e.target.value)}
                          className="min-h-[200px] font-mono text-xs"
                          placeholder="File content will appear here..."
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="text" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Paste Data</CardTitle>
                    <CardDescription>
                      Paste your chatbot queries in JSON or CSV format
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(JSON.stringify(sampleData, null, 2))}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Sample JSON
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyToClipboard(
                          'query,response,keywords,category,priority,isActive\n' +
                          '"How do I reset my password?","To reset your password, go to the login page and click \'Forgot Password\'.","password;reset;forgot","Account & Login","high","true"'
                        )}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Sample CSV
                      </Button>
                    </div>

                    <Textarea
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      className="min-h-[300px] font-mono text-xs"
                      placeholder="Paste your data here..."
                    />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>

            {(importProgress > 0 || isImported) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>{isImported ? 'Import completed' : 'Importing queries...'}</span>
                  <span>{importProgress}%</span>
                </div>
                <Progress value={importProgress} className="w-full" />
              </div>
            )}

            {importResult && (
              <Alert>
                {importResult.failed === 0 ? (
                  <CheckCircle className="h-4 w-4" />
                ) : (
                  <AlertCircle className="h-4 w-4" />
                )}
                <AlertDescription>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-4">
                      <Badge variant="default">{importResult.success} successful</Badge>
                      {importResult.failed > 0 && (
                        <Badge variant="destructive">{importResult.failed} failed</Badge>
                      )}
                    </div>
                    {importResult.errors.length > 0 && (
                      <div className="text-sm">
                        <strong>Errors:</strong>
                        <ul className="list-disc list-inside mt-1">
                          {importResult.errors.map((error, index) => (
                            <li key={index}>{error}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end space-x-4">
              <Button
                variant="outline"
                onClick={() => setIsImportDialogOpen(false)}
                disabled={bulkImportMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={!importText.trim() || bulkImportMutation.isPending || isImported}
              >
                {isImported ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Imported
                  </>
                ) : bulkImportMutation.isPending ? (
                  'Importing...'
                ) : (
                  'Import Queries'
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export Queries
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Export Chatbot Queries</DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Export Format</label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="json"
                      checked={exportFormat === 'json'}
                      onChange={(e) => setExportFormat(e.target.value as 'json' | 'csv')}
                    />
                    <span className="text-sm">JSON</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="csv"
                      checked={exportFormat === 'csv'}
                      onChange={(e) => setExportFormat(e.target.value as 'json' | 'csv')}
                    />
                    <span className="text-sm">CSV</span>
                  </label>
                </div>
              </div>

              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  <strong>Export includes:</strong> All active chatbot queries with their responses, keywords, categories, and settings.
                </AlertDescription>
              </Alert>

              <div className="flex justify-end space-x-4">
                <Button
                  variant="outline"
                  onClick={() => setIsExportDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleExport}>
                  <Download className="w-4 h-4 mr-2" />
                  Export Queries
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
