import { exec } from 'child_process';
import { promisify } from 'util';
import https from 'https';
import tls from 'tls';
import { existsSync } from 'fs';

const execAsync = promisify(exec);

export interface SSLCertificateInfo {
  isValid: boolean;
  issuer?: string;
  validFrom?: Date;
  validTo?: Date;
  daysUntilExpiry?: number;
  isExpired?: boolean;
  isExpiringSoon?: boolean; // Expires in less than 30 days
  error?: string;
  hasDomainSpecificCertificate?: boolean; // True if certificate is specifically for this domain
  certificateDomain?: string; // The domain the certificate is issued for
  isUsingDefaultCertificate?: boolean; // True if using default/fallback certificate
}

/**
 * Check if domain-specific SSL certificate file exists
 */
export function hasDomainSpecificCertificateFile(domain: string): boolean {
  const domainCertPath = `/etc/letsencrypt/live/${domain}/fullchain.pem`;
  const domainKeyPath = `/etc/letsencrypt/live/${domain}/privkey.pem`;
  return existsSync(domainCertPath) && existsSync(domainKeyPath);
}

/**
 * Check SSL certificate for a domain using OpenSSL
 */
export async function checkSSLCertificate(domain: string): Promise<SSLCertificateInfo> {
  // First check if domain-specific certificate file exists
  const hasDomainSpecificCert = hasDomainSpecificCertificateFile(domain);
  
  try {
    // Use openssl to check certificate
    const { stdout, stderr } = await execAsync(
      `echo | openssl s_client -servername ${domain} -connect ${domain}:443 2>/dev/null | openssl x509 -noout -dates -issuer -subject 2>/dev/null || echo "ERROR"`
    );

    if (stdout.includes('ERROR') || stderr) {
      // Try HTTPS connection as fallback
      return await checkSSLCertificateViaHTTPS(domain, hasDomainSpecificCert);
    }

    // Parse openssl output
    const lines = stdout.split('\n');
    let validFrom: Date | undefined;
    let validTo: Date | undefined;
    let issuer: string | undefined;
    let certificateDomain: string | undefined;

    for (const line of lines) {
      if (line.startsWith('notBefore=')) {
        validFrom = new Date(line.replace('notBefore=', '').trim());
      } else if (line.startsWith('notAfter=')) {
        validTo = new Date(line.replace('notAfter=', '').trim());
      } else if (line.startsWith('issuer=')) {
        issuer = line.replace('issuer=', '').trim();
      } else if (line.startsWith('subject=')) {
        // Extract domain from subject (CN=domain.com)
        const subjectMatch = line.match(/CN\s*=\s*([^\s,]+)/i);
        if (subjectMatch) {
          certificateDomain = subjectMatch[1];
        }
      }
    }

    if (!validTo) {
      return {
        isValid: false,
        error: 'Could not parse certificate dates',
        hasDomainSpecificCertificate: hasDomainSpecificCert,
        isUsingDefaultCertificate: !hasDomainSpecificCert,
      };
    }

    const now = new Date();
    const isExpired = validTo < now;
    const daysUntilExpiry = Math.ceil((validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const isExpiringSoon = daysUntilExpiry > 0 && daysUntilExpiry < 30;
    
    // Check if certificate matches the domain
    const certificateMatchesDomain = certificateDomain === domain || 
                                     (certificateDomain ? certificateDomain.includes(domain) : false) ||
                                     (certificateDomain ? domain.includes(certificateDomain) : false);

    return {
      isValid: !isExpired && validTo > now && !!certificateMatchesDomain,
      issuer: issuer || 'Unknown',
      validFrom,
      validTo,
      daysUntilExpiry,
      isExpired,
      isExpiringSoon,
      hasDomainSpecificCertificate: hasDomainSpecificCert && certificateMatchesDomain,
      certificateDomain,
      isUsingDefaultCertificate: !hasDomainSpecificCert || !certificateMatchesDomain,
    };
  } catch (error) {
    // Fallback to HTTPS method
    return await checkSSLCertificateViaHTTPS(domain, hasDomainSpecificCert);
  }
}

/**
 * Check SSL certificate via HTTPS connection (Node.js native)
 */
async function checkSSLCertificateViaHTTPS(domain: string, hasDomainSpecificCertFile: boolean): Promise<SSLCertificateInfo> {
  return new Promise((resolve) => {
    const options = {
      hostname: domain,
      port: 443,
      method: 'GET',
      rejectUnauthorized: false, // Accept self-signed or invalid certs for checking
      timeout: 5000,
    };

    const req = https.request(options, (res) => {
      const cert = (res.socket as any).getPeerCertificate(true);
      
      if (!cert || !cert.valid_to) {
        resolve({
          isValid: false,
          error: 'No certificate found or certificate invalid',
          hasDomainSpecificCertificate: hasDomainSpecificCertFile,
          isUsingDefaultCertificate: !hasDomainSpecificCertFile,
        });
        return;
      }

      const validFrom = new Date(cert.valid_from);
      const validTo = new Date(cert.valid_to);
      const now = new Date();
      const isExpired = validTo < now;
      const daysUntilExpiry = Math.ceil((validTo.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const isExpiringSoon = daysUntilExpiry > 0 && daysUntilExpiry < 30;
      
      // Extract domain from certificate subject
      const certSubject = cert.subject || {};
      const certCN = certSubject.CN || cert.subjectaltname?.split(',')[0]?.replace('DNS:', '') || '';
      const certificateMatchesDomain = certCN === domain || 
                                       cert.subjectaltname?.includes(`DNS:${domain}`) ||
                                       certCN.includes(domain);

      resolve({
        isValid: !isExpired && certificateMatchesDomain,
        issuer: cert.issuer?.CN || cert.issuer?.O || 'Unknown',
        validFrom,
        validTo,
        daysUntilExpiry,
        isExpired,
        isExpiringSoon,
        hasDomainSpecificCertificate: hasDomainSpecificCertFile && certificateMatchesDomain,
        certificateDomain: certCN,
        isUsingDefaultCertificate: !hasDomainSpecificCertFile || !certificateMatchesDomain,
      });
    });

    req.on('error', (error) => {
      resolve({
        isValid: false,
        error: `Connection error: ${error.message}`,
        hasDomainSpecificCertificate: hasDomainSpecificCertFile,
        isUsingDefaultCertificate: !hasDomainSpecificCertFile,
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        isValid: false,
        error: 'Connection timeout',
        hasDomainSpecificCertificate: hasDomainSpecificCertFile,
        isUsingDefaultCertificate: !hasDomainSpecificCertFile,
      });
    });

    req.end();
  });
}

/**
 * Check if domain has SSL certificate (simpler check)
 */
export async function hasSSLCertificate(domain: string): Promise<boolean> {
  try {
    const certInfo = await checkSSLCertificate(domain);
    return certInfo.isValid && !certInfo.isExpired && certInfo.hasDomainSpecificCertificate === true;
  } catch {
    return false;
  }
}
