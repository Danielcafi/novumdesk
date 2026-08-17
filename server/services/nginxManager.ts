import fs from 'fs/promises';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { existsSync } from 'fs';

const execAsync = promisify(exec);

export interface NginxConfigOptions {
  domain: string;
  port?: number;
  sslCertificatePath?: string;
  sslCertificateKeyPath?: string;
}

/**
 * Get SSL certificate paths for a domain
 * Checks if domain-specific certificate exists, otherwise uses default
 */
async function getSSLCertificatePaths(domain: string): Promise<{ cert: string; key: string }> {
  // Try domain-specific certificate first
  const domainCertPath = `/etc/letsencrypt/live/${domain}/fullchain.pem`;
  const domainKeyPath = `/etc/letsencrypt/live/${domain}/privkey.pem`;
  
  // Check if domain-specific certificate exists
  if (existsSync(domainCertPath) && existsSync(domainKeyPath)) {
    // Domain-specific certificate exists
    return { cert: domainCertPath, key: domainKeyPath };
  }
  
  // Domain-specific certificate doesn't exist, use default (will show warning)
  console.warn(`No SSL certificate found for ${domain}, using default certificate. SSL provisioning recommended.`);
  return {
    cert: '/etc/letsencrypt/live/novumdesk.com/fullchain.pem',
    key: '/etc/letsencrypt/live/novumdesk.com/privkey.pem',
  };
}

/**
 * Generate nginx server block configuration for a custom domain
 */
export async function generateNginxServerBlock(options: NginxConfigOptions): Promise<string> {
  const {
    domain,
    port = 5000,
    sslCertificatePath,
    sslCertificateKeyPath,
  } = options;

  // Get SSL certificate paths (domain-specific if available, otherwise default)
  const sslPaths = sslCertificatePath && sslCertificateKeyPath
    ? { cert: sslCertificatePath, key: sslCertificateKeyPath }
    : await getSSLCertificatePaths(domain);

  return `# Auto-generated nginx config for custom domain: ${domain}
# Generated at: ${new Date().toISOString()}
# DO NOT EDIT MANUALLY - This file is auto-generated

server {
  listen 80;
  listen [::]:80;
  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  ssl_certificate ${sslPaths.cert};
  ssl_certificate_key ${sslPaths.key};
  server_name ${domain};
  root /var/www/novumdesk;

  access_log /var/log/nginx/${domain}-access.log;
  error_log /var/log/nginx/${domain}-error.log;

  # Allow HTTP for verification endpoint - MUST proxy to backend
  location ~ ^/.well-known {
    auth_basic off;
    allow all;
    proxy_pass http://127.0.0.1:${port};
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  # Redirect HTTP to HTTPS for all other paths (does NOT affect .well-known above)
  if ($scheme != "https") {
    rewrite ^ https://$host$uri permanent;
  }

  # Security headers
  add_header X-Frame-Options "SAMEORIGIN" always;
  add_header X-XSS-Protection "1; mode=block" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "no-referrer-when-downgrade" always;
  add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

  # Static uploads
  location /uploads {
    alias /var/www/novumdesk/uploads;
    expires 1y;
    add_header Cache-Control "public, immutable";
    try_files $uri =404;
  }

  # API routes
  location /api {
    proxy_pass http://127.0.0.1:${port};
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  # Main application
  location / {
    proxy_pass http://127.0.0.1:${port};
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache_bypass $http_upgrade;
  }
}
`;
}

/**
 * Get the path for nginx custom domain config files
 */
function getNginxConfigDir(): string {
  // Use environment variable for config directory, default to a safe location
  return process.env.NGINX_CUSTOM_DOMAINS_DIR || '/tmp/nginx-custom-domains';
}

/**
 * Get the path for a specific domain's nginx config file
 */
function getDomainConfigPath(domain: string): string {
  // Sanitize domain name for filename
  const sanitizedDomain = domain.replace(/[^a-zA-Z0-9.-]/g, '_');
  return path.join(getNginxConfigDir(), `${sanitizedDomain}.conf`);
}

/**
 * Ensure the nginx config directory exists
 */
export async function ensureNginxConfigDir(): Promise<void> {
  const configDir = getNginxConfigDir();
  try {
    await fs.mkdir(configDir, { recursive: true });
  } catch (error) {
    console.error(`Failed to create nginx config directory ${configDir}:`, error);
    throw error;
  }
}

/**
 * Add or update nginx configuration for a custom domain
 */
export async function addNginxConfig(domain: string, options?: Partial<NginxConfigOptions>): Promise<void> {
  try {
    await ensureNginxConfigDir();
    
    const configPath = getDomainConfigPath(domain);
    const configContent = await generateNginxServerBlock({
      domain,
      ...options,
    });

    await fs.writeFile(configPath, configContent, 'utf8');
    console.log(`Nginx config generated for domain: ${domain} at ${configPath}`);

    // If nginx config directory is in the actual nginx sites-available, symlink it
    if (process.env.NGINX_SITES_AVAILABLE) {
      const sitesAvailablePath = path.join(process.env.NGINX_SITES_AVAILABLE, `${domain.replace(/[^a-zA-Z0-9.-]/g, '_')}.conf`);
      try {
        // Create symlink if it doesn't exist
        await fs.symlink(configPath, sitesAvailablePath).catch(() => {
          // Symlink already exists, that's fine
        });
      } catch (error) {
        console.warn(`Could not create symlink for ${domain}:`, error);
      }
    }
  } catch (error) {
    console.error(`Failed to add nginx config for ${domain}:`, error);
    throw error;
  }
}

/**
 * Remove nginx configuration for a custom domain
 */
export async function removeNginxConfig(domain: string): Promise<void> {
  try {
    const configPath = getDomainConfigPath(domain);
    
    // Remove config file
    try {
      await fs.unlink(configPath);
      console.log(`Removed nginx config for domain: ${domain}`);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
      // File doesn't exist, that's fine
    }

    // Remove symlink if it exists
    if (process.env.NGINX_SITES_AVAILABLE) {
      const sitesAvailablePath = path.join(process.env.NGINX_SITES_AVAILABLE, `${domain.replace(/[^a-zA-Z0-9.-]/g, '_')}.conf`);
      try {
        await fs.unlink(sitesAvailablePath);
      } catch (error: any) {
        if (error.code !== 'ENOENT') {
          console.warn(`Could not remove symlink for ${domain}:`, error);
        }
      }
    }
  } catch (error) {
    console.error(`Failed to remove nginx config for ${domain}:`, error);
    throw error;
  }
}

/**
 * Test nginx configuration
 */
export async function testNginxConfig(): Promise<boolean> {
  try {
    const { stdout, stderr } = await execAsync('sudo nginx -t');
    console.log('Nginx config test output:', stdout);
    if (stderr) {
      console.warn('Nginx config test warnings:', stderr);
    }
    return true;
  } catch (error: any) {
    console.error('Nginx config test failed:', error.message);
    if (error.stdout) console.error('Stdout:', error.stdout);
    if (error.stderr) console.error('Stderr:', error.stderr);
    return false;
  }
}

/**
 * Reload nginx configuration
 */
export async function reloadNginx(): Promise<boolean> {
  try {
    // First test the configuration
    const configValid = await testNginxConfig();
    if (!configValid) {
      console.error('Nginx configuration test failed, not reloading');
      return false;
    }

    // Reload nginx
    const { stdout, stderr } = await execAsync('sudo systemctl reload nginx');
    console.log('Nginx reloaded successfully:', stdout);
    if (stderr) {
      console.warn('Nginx reload warnings:', stderr);
    }
    return true;
  } catch (error: any) {
    console.error('Failed to reload nginx:', error.message);
    if (error.stdout) console.error('Stdout:', error.stdout);
    if (error.stderr) console.error('Stderr:', error.stderr);
    return false;
  }
}

/**
 * Provision SSL certificate for a domain using certbot
 */
export async function provisionSSLCertificate(domain: string): Promise<boolean> {
  if (!process.env.CERTBOT_ENABLED || process.env.CERTBOT_ENABLED !== 'true') {
    console.log(`SSL certificate provisioning is disabled for ${domain}`);
    return false;
  }

  try {
    const email = process.env.CERTBOT_EMAIL || 'admin@novumdesk.com';
    const { stdout, stderr } = await execAsync(
      `sudo certbot --nginx -d ${domain} --non-interactive --agree-tos --email ${email} --redirect`
    );
    console.log(`SSL certificate provisioned for ${domain}:`, stdout);
    if (stderr) {
      console.warn(`SSL certificate warnings for ${domain}:`, stderr);
    }
    return true;
  } catch (error: any) {
    console.error(`Failed to provision SSL certificate for ${domain}:`, error.message);
    if (error.stdout) console.error('Stdout:', error.stdout);
    if (error.stderr) console.error('Stderr:', error.stderr);
    return false;
  }
}

/**
 * Update nginx configuration and reload for a verified custom domain
 */
export async function configureDomainInNginx(domain: string, options?: Partial<NginxConfigOptions>): Promise<{
  success: boolean;
  message: string;
  configPath?: string;
  sslProvisioned?: boolean;
}> {
  try {
    // First, provision SSL certificate if enabled (before generating config)
    let sslProvisioned = false;
    let sslCertPath: string | undefined;
    let sslKeyPath: string | undefined;
    
    if (process.env.AUTO_PROVISION_SSL === 'true') {
      // Wait a bit for DNS to propagate before provisioning SSL
      await new Promise(resolve => setTimeout(resolve, 5000));
      sslProvisioned = await provisionSSLCertificate(domain);
      
      if (sslProvisioned) {
        // Use domain-specific certificate paths after provisioning
        sslCertPath = `/etc/letsencrypt/live/${domain}/fullchain.pem`;
        sslKeyPath = `/etc/letsencrypt/live/${domain}/privkey.pem`;
      }
    }

    // Generate and save nginx config with correct SSL paths
    await addNginxConfig(domain, {
      ...options,
      sslCertificatePath: sslCertPath,
      sslCertificateKeyPath: sslKeyPath,
    });
    const configPath = getDomainConfigPath(domain);

    // Test nginx configuration
    const configValid = await testNginxConfig();
    if (!configValid) {
      return {
        success: false,
        message: 'Nginx configuration test failed. Please check the config file.',
        configPath,
        sslProvisioned,
      };
    }

    // Reload nginx
    const reloaded = await reloadNginx();
    if (!reloaded) {
      return {
        success: false,
        message: 'Nginx configuration was created but reload failed. Please reload manually.',
        configPath,
        sslProvisioned,
      };
    }

    // If SSL was provisioned, regenerate config to use the new certificate paths
    if (sslProvisioned) {
      await addNginxConfig(domain, {
        ...options,
        sslCertificatePath: sslCertPath,
        sslCertificateKeyPath: sslKeyPath,
      });
      await reloadNginx();
    }

    return {
      success: true,
      message: `Nginx configuration updated successfully for ${domain}${sslProvisioned ? ' with SSL certificate' : ''}`,
      configPath,
      sslProvisioned,
    };
  } catch (error: any) {
    console.error(`Failed to configure nginx for ${domain}:`, error);
    return {
      success: false,
      message: error.message || 'Failed to configure nginx',
    };
  }
}

/**
 * Remove domain from nginx configuration
 */
export async function removeDomainFromNginx(domain: string): Promise<{
  success: boolean;
  message: string;
}> {
  try {
    await removeNginxConfig(domain);
    
    const configValid = await testNginxConfig();
    if (!configValid) {
      return {
        success: false,
        message: 'Nginx configuration test failed after removal.',
      };
    }

    const reloaded = await reloadNginx();
    if (!reloaded) {
      return {
        success: false,
        message: 'Domain config removed but nginx reload failed.',
      };
    }

    return {
      success: true,
      message: `Domain ${domain} removed from nginx configuration`,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || 'Failed to remove domain from nginx',
    };
  }
}

