#!/usr/bin/env tsx
/**
 * Script to reset admin user password
 * 
 * Usage:
 *   tsx scripts/reset-admin-password.ts [email] [newPassword]
 * 
 * If email is not provided, it will list all admin users
 * If newPassword is not provided, it will generate a random one
 */

import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import * as dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load environment variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = join(__dirname, '..', '.env');

try {
  const envFile = readFileSync(envPath, 'utf-8');
  const envConfig = dotenv.parse(envFile);
  Object.assign(process.env, envConfig);
} catch (error) {
  console.warn('⚠️  .env file not found, using environment variables');
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('❌ DATABASE_URL is not set in environment variables');
  console.error('   Please set DATABASE_URL in your .env file or environment');
  process.exit(1);
}

// Generate a random password if not provided
function generateRandomPassword(length: number = 12): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

async function resetAdminPassword() {
  const pool = new Pool({ connectionString: databaseUrl });
  
  try {
    // Test connection
    await pool.query('SELECT 1');
    console.log('✅ Connected to database\n');

    // Get command line arguments
    const email = process.argv[2];
    const newPassword = process.argv[3] || generateRandomPassword();

    if (!email) {
      // List all admin users
      console.log('📋 Finding all admin users...\n');
      
      const result = await pool.query(`
        SELECT 
          u.id,
          u.email,
          u."first_name" as "firstName",
          u."last_name" as "lastName",
          o.name as "organizationName",
          o.subdomain
        FROM users u
        INNER JOIN organization_members om ON u.id = om.user_id
        INNER JOIN organizations o ON om.organization_id = o.id
        WHERE om.role = 'admin'
        ORDER BY u.email;
      `);

      if (result.rows.length === 0) {
        console.log('❌ No admin users found in the database');
        process.exit(1);
      }

      console.log(`Found ${result.rows.length} admin user(s):\n`);
      result.rows.forEach((user, index) => {
        console.log(`${index + 1}. ${user.email}`);
        console.log(`   Name: ${user.firstName || ''} ${user.lastName || ''}`.trim());
        console.log(`   Organization: ${user.organizationName} (${user.subdomain})`);
        console.log(`   User ID: ${user.id}\n`);
      });

      console.log('\n💡 To reset a password, run:');
      console.log(`   tsx scripts/reset-admin-password.ts <email> [newPassword]`);
      console.log('\n   Example:');
      console.log(`   tsx scripts/reset-admin-password.ts admin@example.com MyNewPassword123!`);
      console.log(`   tsx scripts/reset-admin-password.ts admin@example.com`);
      console.log('   (If password is omitted, a random one will be generated)');
      
      process.exit(0);
    }

    // Find the specific admin user
    console.log(`🔍 Looking for admin user with email: ${email}\n`);
    
    const userResult = await pool.query(`
      SELECT 
        u.id,
        u.email,
        u."first_name" as "firstName",
        u."last_name" as "lastName",
        o.name as "organizationName",
        o.subdomain,
        om.role
      FROM users u
      INNER JOIN organization_members om ON u.id = om.user_id
      INNER JOIN organizations o ON om.organization_id = o.id
      WHERE u.email = $1 AND om.role = 'admin'
      LIMIT 1;
    `, [email]);

    if (userResult.rows.length === 0) {
      console.error(`❌ No admin user found with email: ${email}`);
      console.error('   Make sure the email is correct and the user has admin role');
      process.exit(1);
    }

    const user = userResult.rows[0];
    console.log('✅ Found admin user:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Name: ${user.firstName || ''} ${user.lastName || ''}`.trim());
    console.log(`   Organization: ${user.organizationName} (${user.subdomain})`);
    console.log(`   User ID: ${user.id}\n`);

    // Hash the new password
    console.log('🔐 Hashing new password...');
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update the password
    console.log('💾 Updating password in database...');
    await pool.query(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
      [passwordHash, user.id]
    );

    console.log('\n✅ Password reset successfully!\n');
    console.log('📝 Login credentials:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Password: ${newPassword}\n`);
    console.log('⚠️  Please save this password securely and change it after logging in!');

  } catch (error) {
    console.error('❌ Error resetting password:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the script
resetAdminPassword();

