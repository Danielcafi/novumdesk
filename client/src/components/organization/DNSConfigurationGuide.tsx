import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Globe, 
  Server, 
  Shield, 
  CheckCircle, 
  AlertCircle,
  Copy,
  ExternalLink,
  Info
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface DNSConfigurationGuideProps {
  customDomain?: string;
  verificationToken?: string;
  dnsInstructions?: {
    verification?: {
      recordType: string;
      name: string;
      value: string;
    };
    routing?: {
      aRecord?: {
        type: string;
        name: string;
        pointsTo: string;
        note?: string;
      };
      cnameRecord?: {
        type: string;
        name: string;
        pointsTo: string;
        available?: boolean;
        note?: string;
      };
      note?: string;
    };
  };
}

export function DNSConfigurationGuide({ customDomain, verificationToken, dnsInstructions }: DNSConfigurationGuideProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('verification');

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: `${label} copied to clipboard`,
    });
  };

  const dnsProviders = [
    {
      name: 'Cloudflare',
      logo: '☁️',
      steps: [
        'Log in to your Cloudflare dashboard',
        'Select your domain',
        'Go to DNS > Records',
        'Click "Add record"',
        'Set Type to "TXT"',
        'Set Name to "_novumdesk-verification"',
        'Set Content to the verification token',
        'Click "Save"'
      ]
    },
    {
      name: 'GoDaddy',
      logo: '🐐',
      steps: [
        'Log in to your GoDaddy account',
        'Go to My Products > DNS',
        'Find your domain and click "Manage"',
        'Click "Add" in the Records section',
        'Set Type to "TXT"',
        'Set Name to "_novumdesk-verification"',
        'Set Value to the verification token',
        'Click "Save"'
      ]
    },
    {
      name: 'Namecheap',
      logo: '🏷️',
      steps: [
        'Log in to your Namecheap account',
        'Go to Domain List and click "Manage"',
        'Go to Advanced DNS tab',
        'Click "Add New Record"',
        'Set Type to "TXT Record"',
        'Set Host to "_novumdesk-verification"',
        'Set Value to the verification token',
        'Click the checkmark to save'
      ]
    },
    {
      name: 'AWS Route 53',
      logo: '☁️',
      steps: [
        'Log in to AWS Console',
        'Go to Route 53 > Hosted zones',
        'Select your domain',
        'Click "Create record"',
        'Set Record name to "_novumdesk-verification"',
        'Set Record type to "TXT"',
        'Set Value to the verification token',
        'Click "Create records"'
      ]
    }
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Globe className="w-5 h-5" />
          <span>DNS Configuration Guide</span>
        </CardTitle>
        <CardDescription>
          Follow these steps to configure your DNS settings for your custom domain
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="verification">1. Verification</TabsTrigger>
            <TabsTrigger value="routing">2. DNS Routing</TabsTrigger>
            <TabsTrigger value="providers">DNS Providers</TabsTrigger>
            <TabsTrigger value="troubleshooting">Troubleshooting</TabsTrigger>
          </TabsList>

          <TabsContent value="verification" className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <strong>Step 1 - Domain Verification:</strong> Add a TXT record to prove ownership of your domain. This is required before you can use the custom domain.
              </AlertDescription>
            </Alert>

            {customDomain && verificationToken && (
              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg">
                  <h4 className="font-medium mb-3">DNS Record to Add:</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Record Type</label>
                      <div className="flex items-center space-x-2 mt-1">
                        <code className="px-2 py-1 bg-background rounded text-sm">TXT</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard('TXT', 'Record type')}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Name/Host</label>
                      <div className="flex items-center space-x-2 mt-1">
                        <code className="px-2 py-1 bg-background rounded text-sm">_novumdesk-verification</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard('_novumdesk-verification', 'Record name')}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Value/Content</label>
                      <div className="flex items-center space-x-2 mt-1">
                        <code className="px-2 py-1 bg-background rounded text-sm truncate">
                          {verificationToken}
                        </code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(verificationToken, 'Verification token')}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 border rounded-lg">
                  <h4 className="font-medium mb-2">Verification URL</h4>
                  <p className="text-sm text-muted-foreground mb-2">
                    After adding the DNS record, this URL should return your verification token:
                  </p>
                  <div className="flex items-center space-x-2">
                    <code className="px-2 py-1 bg-background rounded text-sm">
                      https://{customDomain}/.well-known/novumdesk-verification.txt
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(`https://${customDomain}/.well-known/novumdesk-verification.txt`, '_blank')}
                    >
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="routing" className="space-y-4">
            <Alert>
              <Server className="h-4 w-4" />
              <AlertDescription>
                <strong>Step 2 - DNS Routing:</strong> After verification, you need to route traffic from your custom domain to our servers. You'll need either an A record (points to IP) or CNAME record (points to hostname).
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Option 1: A Record (Recommended)</CardTitle>
                  <CardDescription>
                    Point your domain directly to our server IP address
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-3">DNS Record to Add:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Record Type</label>
                        <div className="flex items-center space-x-2 mt-1">
                          <code className="px-2 py-1 bg-background rounded text-sm">A</code>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard('A', 'Record type')}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Name/Host</label>
                        <div className="flex items-center space-x-2 mt-1">
                          <code className="px-2 py-1 bg-background rounded text-sm">
                            {customDomain ? customDomain.split('.')[0] : '@ or blank'}
                          </code>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Use @ for root domain (help.com) or subdomain name (help for help.example.com)
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Value/Points To</label>
                        <div className="flex items-center space-x-2 mt-1">
                          <code className="px-2 py-1 bg-background rounded text-sm">
                            {dnsInstructions?.routing?.aRecord?.pointsTo || 'YOUR_SERVER_IP'}
                          </code>
                          {dnsInstructions?.routing?.aRecord?.pointsTo && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => copyToClipboard(dnsInstructions.routing.aRecord.pointsTo, 'Server IP')}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                        {dnsInstructions?.routing?.aRecord?.note && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {dnsInstructions.routing.aRecord.note}
                          </p>
                        )}
                        {!dnsInstructions?.routing?.aRecord?.note && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Get your server IP from your hosting provider or use: <code>dig +short your-domain.com</code>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Note:</strong> For subdomains (e.g., help.example.com), use the subdomain name (help) as the host. For root domains (e.g., example.com), use @ or leave blank.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Option 2: CNAME Record</CardTitle>
                  <CardDescription>
                    Point your domain to our hostname (alternative to A record)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-3">DNS Record to Add:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Record Type</label>
                        <div className="flex items-center space-x-2 mt-1">
                          <code className="px-2 py-1 bg-background rounded text-sm">CNAME</code>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copyToClipboard('CNAME', 'Record type')}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Name/Host</label>
                        <div className="flex items-center space-x-2 mt-1">
                          <code className="px-2 py-1 bg-background rounded text-sm">
                            {customDomain ? customDomain.split('.')[0] : '@ or blank'}
                          </code>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Use @ for root domain or subdomain name
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-muted-foreground">Value/Points To</label>
                        {dnsInstructions?.routing?.cnameRecord?.available ? (
                          <>
                            <div className="flex items-center space-x-2 mt-1">
                              <code className="px-2 py-1 bg-background rounded text-sm">
                                {dnsInstructions.routing.cnameRecord.pointsTo}
                              </code>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(dnsInstructions.routing.cnameRecord.pointsTo, 'CNAME target')}
                              >
                                <Copy className="w-3 h-3" />
                              </Button>
                            </div>
                            {dnsInstructions.routing.cnameRecord.note && (
                              <p className="text-xs text-muted-foreground mt-1">
                                {dnsInstructions.routing.cnameRecord.note}
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="flex items-center space-x-2 mt-1">
                              <code className="px-2 py-1 bg-background rounded text-sm">
                                HOSTNAME.novumdesk.com
                              </code>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Not available. Use A record instead.
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {!dnsInstructions?.routing?.cnameRecord?.available && (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Important:</strong> CNAME records cannot be used on root domains (@). Use A record for root domains, or CNAME for subdomains only.
                      </AlertDescription>
                    </Alert>
                  )}
                  {dnsInstructions?.routing?.cnameRecord?.available && (
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Recommended:</strong> CNAME is available for your setup. Use CNAME pointing to <code>{dnsInstructions.routing.cnameRecord.pointsTo}</code> for easier management.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Step 3: SSL Certificate</CardTitle>
                  <CardDescription>
                    SSL/HTTPS is required for custom domains
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Alert>
                    <Shield className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Automatic SSL:</strong> Once your DNS records are configured correctly, we will automatically provision an SSL certificate for your custom domain. This typically takes 5-15 minutes after DNS propagation.
                    </AlertDescription>
                  </Alert>
                  
                  <div className="space-y-2">
                    <h4 className="font-medium">Manual SSL Setup:</h4>
                    <p className="text-sm text-muted-foreground">
                      If automatic SSL doesn't work, you can manually configure SSL using:
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                      <li>Let's Encrypt with Certbot</li>
                      <li>Cloudflare SSL (if using Cloudflare DNS)</li>
                      <li>Commercial SSL certificate from your provider</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>

              {dnsInstructions?.routing?.note && (
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Setup Note:</strong> {dnsInstructions.routing.note}
                  </AlertDescription>
                </Alert>
              )}
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Summary:</strong> You need <strong>three things</strong> for a working custom domain:
                  <ol className="list-decimal list-inside mt-2 space-y-1">
                    <li><strong>TXT record</strong> - For verification (Step 1)</li>
                    <li><strong>A or CNAME record</strong> - For routing traffic (Step 2)</li>
                    <li><strong>SSL certificate</strong> - For HTTPS (Step 3, usually automatic)</li>
                  </ol>
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>

          <TabsContent value="providers" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dnsProviders.map((provider) => (
                <Card key={provider.name}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center space-x-2">
                      <span className="text-2xl">{provider.logo}</span>
                      <span>{provider.name}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="list-decimal list-inside space-y-2 text-sm">
                      {provider.steps.map((step, index) => (
                        <li key={index} className="text-muted-foreground">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="troubleshooting" className="space-y-4">
            <div className="space-y-4">
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Common Issues:</strong> DNS changes can take up to 48 hours to propagate globally.
                </AlertDescription>
              </Alert>

              <div className="space-y-3">
                <h4 className="font-medium">Troubleshooting Steps:</h4>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>Verify the TXT record is added correctly in your DNS provider</li>
                  <li>Check that the record name is exactly "_novumdesk-verification"</li>
                  <li>Ensure the value matches the verification token exactly</li>
                  <li>Wait 5-10 minutes after adding the record before testing</li>
                  <li>Use online DNS lookup tools to verify the record is visible</li>
                  <li>Clear your browser cache and try again</li>
                </ol>
              </div>

              <div className="p-4 bg-muted rounded-lg">
                <h4 className="font-medium mb-2">DNS Lookup Tools</h4>
                <p className="text-sm text-muted-foreground mb-3">
                  Use these tools to verify your DNS record is working:
                </p>
                <div className="space-y-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open('https://dnschecker.org/', '_blank')}
                  >
                    <ExternalLink className="w-3 h-3 mr-2" />
                    DNS Checker
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => window.open('https://www.whatsmydns.net/', '_blank')}
                  >
                    <ExternalLink className="w-3 h-3 mr-2" />
                    What's My DNS
                  </Button>
                </div>
              </div>

              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Success Indicators:</strong> When working correctly, the verification URL should return your token, and domain verification will complete automatically.
                </AlertDescription>
              </Alert>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
