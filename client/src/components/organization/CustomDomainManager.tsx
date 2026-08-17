import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Globe,
  CheckCircle,
  XCircle,
  AlertCircle,
  Copy,
  ExternalLink,
  Trash2,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { DNSConfigurationGuide } from './DNSConfigurationGuide';

interface CustomDomainSettings {
  customDomain?: string;
  customDomainVerified?: boolean;
  customDomainVerificationToken?: string;
  sslCertificateInfo?: {
    isValid: boolean;
    issuer?: string;
    validFrom?: string;
    validTo?: string;
    daysUntilExpiry?: number;
    isExpired?: boolean;
    isExpiringSoon?: boolean;
    error?: string;
    hasDomainSpecificCertificate?: boolean;
    certificateDomain?: string;
    isUsingDefaultCertificate?: boolean;
  };
}

export function CustomDomainManager() {
  const { organization } = useOrganization();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [domainInput, setDomainInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [dnsInstructions, setDnsInstructions] = useState<any>(null);
  const [dnsTestResults, setDnsTestResults] = useState<any>(null);

  // Get organization settings (includes custom domain info)
  const { data: orgSettings, isLoading } = useQuery({
    queryKey: ['/api/organization/settings'],
    enabled: !!organization,
  });

  const customDomainSettings: CustomDomainSettings = {
    customDomain: orgSettings?.customDomain,
    customDomainVerified: orgSettings?.customDomainVerified,
    customDomainVerificationToken: orgSettings?.customDomainVerificationToken,
    sslCertificateInfo: orgSettings?.sslCertificateInfo,
  };

  // Use DNS routing instructions from settings if available, otherwise use stored instructions
  const effectiveDnsInstructions = orgSettings?.dnsRoutingInstructions
    ? {
      routing: orgSettings.dnsRoutingInstructions,
      verification: customDomainSettings.customDomainVerificationToken ? {
        recordType: 'TXT',
        name: '_novumdesk-verification',
        value: customDomainSettings.customDomainVerificationToken
      } : undefined
    }
    : dnsInstructions;

  // Set custom domain mutation
  const setDomainMutation = useMutation({
    mutationFn: async (domain: string) => {
      return await apiRequest('POST', `/api/organizations/${organization?.id}/custom-domain`, {
        customDomain: domain
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Custom domain added",
        description: "Please follow the DNS setup instructions to verify your domain.",
      });
      // Store DNS instructions from API response
      if (data.dnsInstructions) {
        setDnsInstructions(data.dnsInstructions);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/organization/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/organization'] });
      setDomainInput('');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to set custom domain",
        variant: "destructive",
      });
    },
  });

  // Verify domain mutation
  const verifyDomainMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', `/api/organizations/${organization?.id}/verify-domain`);
    },
    onSuccess: (data: any) => {
      const message = data.details?.routingVerified
        ? "Your custom domain is now active and routing correctly!"
        : "Domain verified! Note: DNS routing (CNAME/A record) is not yet configured or not pointing to our server.";
      toast({
        title: "Domain verified",
        description: message,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/organization/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/organization'] });
    },
    onError: (error: any) => {
      const errorDetails = error.response?.data?.details || {};
      let errorMessage = error.response?.data?.message || error.message || "Failed to verify domain. Please check your DNS settings.";

      if (errorDetails.error) {
        errorMessage += ` ${errorDetails.error}`;
      }

      toast({
        title: "Verification failed",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  // Test DNS mutation
  const testDnsMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('GET', `/api/organizations/${organization?.id}/test-dns`);
    },
    onSuccess: (data: any) => {
      console.log('DNS Test Results:', data);
      setDnsTestResults(data);

      toast({
        title: "DNS Test Complete",
        description: "DNS configuration status has been updated.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "DNS test failed",
        description: error.message || "Failed to test DNS configuration",
        variant: "destructive",
      });
    },
  });

  // Manual verification mutation (bypasses DNS checks if routing is verified)
  const manualVerifyMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', `/api/organizations/${organization?.id}/manual-verify-domain`);
    },
    onSuccess: () => {
      toast({
        title: "Domain manually verified",
        description: "Domain has been manually verified. SSL certificate setup is recommended for production.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/organization/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/organization'] });
    },
    onError: (error: any) => {
      toast({
        title: "Manual verification failed",
        description: error.response?.data?.message || error.message || "Failed to manually verify domain",
        variant: "destructive",
      });
    },
  });

  // Install SSL certificate mutation
  const installSSLMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', `/api/organizations/${organization?.id}/install-ssl`);
    },
    onSuccess: (data: any) => {
      toast({
        title: "SSL certificate installed",
        description: "SSL certificate has been successfully installed for your domain.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/organization/settings'] });
    },
    onError: (error: any) => {
      toast({
        title: "SSL installation failed",
        description: error.response?.data?.message || error.message || "Failed to install SSL certificate. Please check server configuration.",
        variant: "destructive",
      });
    },
  });

  // Remove domain mutation
  const removeDomainMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('DELETE', `/api/organizations/${organization?.id}/custom-domain`);
    },
    onSuccess: () => {
      toast({
        title: "Custom domain removed",
        description: "Your custom domain has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/organization/settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/organization'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove custom domain",
        variant: "destructive",
      });
    },
  });

  const handleSetDomain = () => {
    if (!domainInput.trim()) return;
    setDomainMutation.mutate(domainInput.trim());
  };

  const handleVerifyDomain = () => {
    setIsVerifying(true);
    verifyDomainMutation.mutate();
    setTimeout(() => setIsVerifying(false), 2000);
  };

  const handleRemoveDomain = () => {
    if (confirm('Are you sure you want to remove this custom domain?')) {
      removeDomainMutation.mutate();
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to clipboard",
      description: "DNS record copied to clipboard",
    });
  };

  const getDomainStatus = () => {
    if (!customDomainSettings.customDomain) return null;

    if (customDomainSettings.customDomainVerified) {
      return {
        status: 'verified',
        icon: <CheckCircle className="w-4 h-4 text-green-600" />,
        label: 'Verified',
        color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      };
    } else {
      return {
        status: 'pending',
        icon: <AlertCircle className="w-4 h-4 text-yellow-600" />,
        label: 'Pending Verification',
        color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      };
    }
  };

  const domainStatus = getDomainStatus();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Globe className="w-5 h-5" />
            <span>Custom Domain</span>
          </CardTitle>
          <CardDescription>
            Set up a custom domain for your help center
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4"></div>
            <div className="h-10 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Globe className="w-5 h-5" />
          <span>Custom Domain</span>
        </CardTitle>
        <CardDescription>
          Set up a custom domain for your help center (e.g., help.yourcompany.com)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {customDomainSettings.customDomain ? (
          <div className="space-y-4">
            {/* Current Domain Status */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                {domainStatus?.icon}
                <div>
                  <p className="font-medium">{customDomainSettings.customDomain}</p>
                  <Badge className={domainStatus?.color}>
                    {domainStatus?.label}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(`https://${customDomainSettings.customDomain}`, '_blank')}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  Visit
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleRemoveDomain}
                  disabled={removeDomainMutation.isPending}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* DNS Setup Instructions */}
            {!customDomainSettings.customDomainVerified && (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>DNS Setup Required:</strong> Add the following DNS record to verify your domain:
                </AlertDescription>
              </Alert>
            )}

            {!customDomainSettings.customDomainVerified && customDomainSettings.customDomainVerificationToken && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-muted rounded-lg">
                  <div>
                    <Label className="text-sm font-medium">Record Type</Label>
                    <div className="flex items-center space-x-2 mt-1">
                      <code className="px-2 py-1 bg-background rounded text-sm">TXT</code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard('TXT')}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Name</Label>
                    <div className="flex items-center space-x-2 mt-1">
                      <code className="px-2 py-1 bg-background rounded text-sm">_novumdesk-verification</code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard('_novumdesk-verification')}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Value</Label>
                    <div className="flex items-center space-x-2 mt-1">
                      <code className="px-2 py-1 bg-background rounded text-sm truncate">
                        {customDomainSettings.customDomainVerificationToken}
                      </code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(customDomainSettings.customDomainVerificationToken || '')}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center space-x-4 flex-wrap gap-2">
                    <Button
                      onClick={handleVerifyDomain}
                      disabled={verifyDomainMutation.isPending || isVerifying}
                      className="w-full sm:w-auto"
                    >
                      {isVerifying || verifyDomainMutation.isPending ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Verify Domain
                        </>
                      )}
                    </Button>
                  </div>

                  {/* DNS Status List */}
                  <div className="mt-6 space-y-4 border rounded-lg p-4 bg-card">
                    <h4 className="font-medium flex items-center">
                      <Globe className="w-4 h-4 mr-2" />
                      DNS Configuration Status
                    </h4>

                    <div className="space-y-4">
                      {/* TXT Record Status */}
                      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-sm">TXT Record</span>
                            <Badge variant="outline" className="text-xs font-normal">
                              _novumdesk-verification
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <span className="text-muted-foreground">Status:</span>
                            {dnsTestResults ? (
                              dnsTestResults.checks?.txtRecord?.verificationTokenMatch ? (
                                <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-300 border-green-200">
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Found & Matched
                                </Badge>
                              ) : dnsTestResults.checks?.txtRecord?.found ? (
                                <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-300 border-yellow-200">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Found (Token Mismatch)
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-muted-foreground">
                                  <XCircle className="w-3 h-3 mr-1" />
                                  Not Found
                                </Badge>
                              )
                            ) : (
                              <span className="text-muted-foreground italic">Not tested yet</span>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => testDnsMutation.mutate()}
                          disabled={testDnsMutation.isPending}
                          className="h-8 w-8 p-0"
                        >
                          <RefreshCw className={`w-4 h-4 ${testDnsMutation.isPending ? 'animate-spin' : ''}`} />
                        </Button>
                      </div>

                      {/* Routing Status */}
                      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-sm">Routing (A / CNAME)</span>
                            <Badge variant="outline" className="text-xs font-normal">
                              Points to Server
                            </Badge>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <span className="text-muted-foreground">Status:</span>
                            {dnsTestResults ? (
                              dnsTestResults.checks?.routingToServer ? (
                                <Badge className="bg-green-100 text-green-800 hover:bg-green-100 dark:bg-green-900 dark:text-green-300 border-green-200">
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Connected
                                </Badge>
                              ) : (dnsTestResults.checks?.aRecord?.found || dnsTestResults.checks?.cnameRecord?.found) ? (
                                <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-300 border-yellow-200">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Found (Incorrect IP)
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-muted-foreground">
                                  <XCircle className="w-3 h-3 mr-1" />
                                  Not Found
                                </Badge>
                              )
                            ) : (
                              <span className="text-muted-foreground italic">Not tested yet</span>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => testDnsMutation.mutate()}
                          disabled={testDnsMutation.isPending}
                          className="h-8 w-8 p-0"
                        >
                          <RefreshCw className={`w-4 h-4 ${testDnsMutation.isPending ? 'animate-spin' : ''}`} />
                        </Button>
                      </div>
                    </div>
                  </div>
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      <strong>Quick Start:</strong> After adding DNS records, click "Test DNS" to check configuration, then "Verify Domain" to activate.
                      If DNS propagation is slow, you can use manual verification below if routing is already working.
                    </AlertDescription>
                  </Alert>
                  <div className="pt-2 border-t">
                    <p className="text-sm font-medium mb-2">Manual Verification (Admin Only)</p>
                    <p className="text-sm text-muted-foreground mb-2">
                      If your domain is already routing to our server correctly, you can manually verify without waiting for DNS TXT record propagation.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => {
                        if (confirm('Are you sure you want to manually verify this domain? This should only be done if DNS routing is already working.')) {
                          manualVerifyMutation.mutate();
                        }
                      }}
                      disabled={manualVerifyMutation.isPending}
                    >
                      {manualVerifyMutation.isPending ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Verifying...
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          Manual Verify (Bypass DNS Check)
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Success Message */}
            {customDomainSettings.customDomainVerified && (
              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Domain Active!</strong> Your custom domain is now live and serving your help center.
                </AlertDescription>
              </Alert>
            )}

            {/* SSL Certificate Status */}
            {customDomainSettings.customDomainVerified && customDomainSettings.customDomain && (
              <div className="space-y-3">
                <Separator />
                <div className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      {customDomainSettings.sslCertificateInfo?.hasDomainSpecificCertificate ? (
                        <ShieldCheck className="w-5 h-5 text-green-600 mt-0.5" />
                      ) : customDomainSettings.sslCertificateInfo?.isUsingDefaultCertificate ? (
                        <ShieldAlert className="w-5 h-5 text-yellow-600 mt-0.5" />
                      ) : customDomainSettings.sslCertificateInfo?.error ? (
                        <ShieldAlert className="w-5 h-5 text-red-600 mt-0.5" />
                      ) : (
                        <Shield className="w-5 h-5 text-gray-400 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <p className="font-medium">HTTPS/SSL Certificate</p>
                        {customDomainSettings.sslCertificateInfo ? (
                          <div className="space-y-2 mt-2">
                            {customDomainSettings.sslCertificateInfo.hasDomainSpecificCertificate ? (
                              <div className="space-y-2">
                                <div className="flex items-center space-x-2">
                                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                                    <ShieldCheck className="w-3 h-3 mr-1" />
                                    Installed & Valid
                                  </Badge>
                                  {customDomainSettings.sslCertificateInfo.issuer && (
                                    <span className="text-xs text-muted-foreground">
                                      Issued by: {customDomainSettings.sslCertificateInfo.issuer}
                                    </span>
                                  )}
                                </div>
                                {customDomainSettings.sslCertificateInfo.validTo && (
                                  <p className="text-xs text-muted-foreground">
                                    Expires: {new Date(customDomainSettings.sslCertificateInfo.validTo).toLocaleDateString()}
                                    {customDomainSettings.sslCertificateInfo.daysUntilExpiry !== undefined && (
                                      <span className={customDomainSettings.sslCertificateInfo.isExpiringSoon ? ' text-yellow-600 font-medium' : ''}>
                                        {' '}({customDomainSettings.sslCertificateInfo.daysUntilExpiry} days remaining)
                                      </span>
                                    )}
                                  </p>
                                )}
                                {customDomainSettings.sslCertificateInfo.isExpiringSoon && !customDomainSettings.sslCertificateInfo.isExpired && (
                                  <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 py-2">
                                    <AlertCircle className="h-3 w-3 text-yellow-600" />
                                    <AlertDescription className="text-xs">
                                      Certificate expires soon. Please renew it.
                                    </AlertDescription>
                                  </Alert>
                                )}
                              </div>
                            ) : customDomainSettings.sslCertificateInfo.isUsingDefaultCertificate ? (
                              <div className="space-y-3">
                                <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300">
                                  <ShieldAlert className="w-3 h-3 mr-1" />
                                  Using Default Certificate
                                </Badge>
                                <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20">
                                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                                  <AlertDescription className="text-sm">
                                    <strong>SSL Certificate Not Installed</strong>
                                    <p className="mt-1">
                                      Your domain is using the default SSL certificate, which will cause browser security warnings.
                                      Install a domain-specific SSL certificate to fix this.
                                    </p>
                                  </AlertDescription>
                                </Alert>
                                <Button
                                  onClick={() => {
                                    if (confirm('This will install an SSL certificate for your domain using Let\'s Encrypt. Continue?')) {
                                      installSSLMutation.mutate();
                                    }
                                  }}
                                  disabled={installSSLMutation.isPending}
                                  className="w-full sm:w-auto"
                                >
                                  {installSSLMutation.isPending ? (
                                    <>
                                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                      Installing SSL Certificate...
                                    </>
                                  ) : (
                                    <>
                                      <Shield className="w-4 h-4 mr-2" />
                                      Install SSL Certificate
                                    </>
                                  )}
                                </Button>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300">
                                  <Shield className="w-3 h-3 mr-1" />
                                  Not Installed
                                </Badge>
                                {customDomainSettings.sslCertificateInfo.error && (
                                  <p className="text-xs text-red-600">
                                    Error: {customDomainSettings.sslCertificateInfo.error}
                                  </p>
                                )}
                                <Alert className="border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20">
                                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                                  <AlertDescription className="text-sm">
                                    <strong>SSL Certificate Required</strong>
                                    <p className="mt-1">
                                      Install an SSL certificate to enable HTTPS for your domain. This is required for production use.
                                    </p>
                                  </AlertDescription>
                                </Alert>
                                <Button
                                  onClick={() => {
                                    if (confirm('This will install an SSL certificate for your domain using Let\'s Encrypt. Continue?')) {
                                      installSSLMutation.mutate();
                                    }
                                  }}
                                  disabled={installSSLMutation.isPending}
                                  className="w-full sm:w-auto"
                                >
                                  {installSSLMutation.isPending ? (
                                    <>
                                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                      Installing SSL Certificate...
                                    </>
                                  ) : (
                                    <>
                                      <Shield className="w-4 h-4 mr-2" />
                                      Install SSL Certificate
                                    </>
                                  )}
                                </Button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground mt-1">
                            Checking certificate status...
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* DNS Configuration Guide */}
            {customDomainSettings.customDomain && !customDomainSettings.customDomainVerified && (
              <DNSConfigurationGuide
                customDomain={customDomainSettings.customDomain}
                verificationToken={customDomainSettings.customDomainVerificationToken}
                dnsInstructions={effectiveDnsInstructions}
              />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="custom-domain">Custom Domain</Label>
              <div className="flex space-x-2">
                <Input
                  id="custom-domain"
                  placeholder="help.yourcompany.com"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSetDomain()}
                />
                <Button
                  onClick={handleSetDomain}
                  disabled={setDomainMutation.isPending || !domainInput.trim()}
                >
                  {setDomainMutation.isPending ? 'Adding...' : 'Add Domain'}
                </Button>
              </div>
            </div>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Before you start:</strong> Make sure you have access to your domain's DNS settings.
                You'll need to add <strong>three DNS records</strong>: TXT (verification), A or CNAME (routing), and SSL will be provisioned automatically.
              </AlertDescription>
            </Alert>

            <Separator />

            <div className="space-y-3">
              <h4 className="font-medium">Setup Process:</h4>
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                <li>Enter your custom domain (e.g., help.yourcompany.com)</li>
                <li><strong>Step 1:</strong> Add the TXT record to verify domain ownership</li>
                <li><strong>Step 2:</strong> Add an A record or CNAME to route traffic to our servers</li>
                <li><strong>Step 3:</strong> SSL certificate will be automatically provisioned</li>
                <li>Click "Verify Domain" once all DNS records are in place</li>
                <li>Your help center will be available at your custom domain</li>
              </ol>
              <p className="text-xs text-muted-foreground mt-3">
                <strong>Note:</strong> DNS changes can take 5-48 hours to propagate. After adding the records, wait a few minutes before verifying.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
