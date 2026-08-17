#!/usr/bin/env tsx
"use strict";
/**
 * Script to reset admin user password
 *
 * Usage:
 *   tsx scripts/reset-admin-password.ts [email] [newPassword]
 *
 * If email is not provided, it will list all admin users
 * If newPassword is not provided, it will generate a random one
 */
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var pg_1 = require("pg");
var bcryptjs_1 = require("bcryptjs");
var dotenv = require("dotenv");
var fs_1 = require("fs");
var url_1 = require("url");
var path_1 = require("path");
// Load environment variables
var __filename = (0, url_1.fileURLToPath)(import.meta.url);
var __dirname = (0, path_1.dirname)(__filename);
var envPath = (0, path_1.join)(__dirname, '..', '.env');
try {
    var envFile = (0, fs_1.readFileSync)(envPath, 'utf-8');
    var envConfig = dotenv.parse(envFile);
    Object.assign(process.env, envConfig);
}
catch (error) {
    console.warn('⚠️  .env file not found, using environment variables');
}
var databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
    console.error('❌ DATABASE_URL is not set in environment variables');
    console.error('   Please set DATABASE_URL in your .env file or environment');
    process.exit(1);
}
// Generate a random password if not provided
function generateRandomPassword(length) {
    if (length === void 0) { length = 12; }
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    var password = '';
    for (var i = 0; i < length; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
}
function resetAdminPassword() {
    return __awaiter(this, void 0, void 0, function () {
        var pool, email, newPassword, result, userResult, user, passwordHash, error_1;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    pool = new pg_1.Pool({ connectionString: databaseUrl });
                    _a.label = 1;
                case 1:
                    _a.trys.push([1, 8, 9, 11]);
                    // Test connection
                    return [4 /*yield*/, pool.query('SELECT 1')];
                case 2:
                    // Test connection
                    _a.sent();
                    console.log('✅ Connected to database\n');
                    email = process.argv[2];
                    newPassword = process.argv[3] || generateRandomPassword();
                    if (!!email) return [3 /*break*/, 4];
                    // List all admin users
                    console.log('📋 Finding all admin users...\n');
                    return [4 /*yield*/, pool.query("\n        SELECT \n          u.id,\n          u.email,\n          u.\"first_name\" as \"firstName\",\n          u.\"last_name\" as \"lastName\",\n          o.name as \"organizationName\",\n          o.subdomain\n        FROM users u\n        INNER JOIN organization_members om ON u.id = om.user_id\n        INNER JOIN organizations o ON om.organization_id = o.id\n        WHERE om.role = 'admin'\n        ORDER BY u.email;\n      ")];
                case 3:
                    result = _a.sent();
                    if (result.rows.length === 0) {
                        console.log('❌ No admin users found in the database');
                        process.exit(1);
                    }
                    console.log("Found ".concat(result.rows.length, " admin user(s):\n"));
                    result.rows.forEach(function (user, index) {
                        console.log("".concat(index + 1, ". ").concat(user.email));
                        console.log("   Name: ".concat(user.firstName || '', " ").concat(user.lastName || '').trim());
                        console.log("   Organization: ".concat(user.organizationName, " (").concat(user.subdomain, ")"));
                        console.log("   User ID: ".concat(user.id, "\n"));
                    });
                    console.log('\n💡 To reset a password, run:');
                    console.log("   tsx scripts/reset-admin-password.ts <email> [newPassword]");
                    console.log('\n   Example:');
                    console.log("   tsx scripts/reset-admin-password.ts admin@example.com MyNewPassword123!");
                    console.log("   tsx scripts/reset-admin-password.ts admin@example.com");
                    console.log('   (If password is omitted, a random one will be generated)');
                    process.exit(0);
                    _a.label = 4;
                case 4:
                    // Find the specific admin user
                    console.log("\uD83D\uDD0D Looking for admin user with email: ".concat(email, "\n"));
                    return [4 /*yield*/, pool.query("\n      SELECT \n        u.id,\n        u.email,\n        u.\"first_name\" as \"firstName\",\n        u.\"last_name\" as \"lastName\",\n        o.name as \"organizationName\",\n        o.subdomain,\n        om.role\n      FROM users u\n      INNER JOIN organization_members om ON u.id = om.user_id\n      INNER JOIN organizations o ON om.organization_id = o.id\n      WHERE u.email = $1 AND om.role = 'admin'\n      LIMIT 1;\n    ", [email])];
                case 5:
                    userResult = _a.sent();
                    if (userResult.rows.length === 0) {
                        console.error("\u274C No admin user found with email: ".concat(email));
                        console.error('   Make sure the email is correct and the user has admin role');
                        process.exit(1);
                    }
                    user = userResult.rows[0];
                    console.log('✅ Found admin user:');
                    console.log("   Email: ".concat(user.email));
                    console.log("   Name: ".concat(user.firstName || '', " ").concat(user.lastName || '').trim());
                    console.log("   Organization: ".concat(user.organizationName, " (").concat(user.subdomain, ")"));
                    console.log("   User ID: ".concat(user.id, "\n"));
                    // Hash the new password
                    console.log('🔐 Hashing new password...');
                    return [4 /*yield*/, bcryptjs_1.default.hash(newPassword, 10)];
                case 6:
                    passwordHash = _a.sent();
                    // Update the password
                    console.log('💾 Updating password in database...');
                    return [4 /*yield*/, pool.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [passwordHash, user.id])];
                case 7:
                    _a.sent();
                    console.log('\n✅ Password reset successfully!\n');
                    console.log('📝 Login credentials:');
                    console.log("   Email: ".concat(user.email));
                    console.log("   Password: ".concat(newPassword, "\n"));
                    console.log('⚠️  Please save this password securely and change it after logging in!');
                    return [3 /*break*/, 11];
                case 8:
                    error_1 = _a.sent();
                    console.error('❌ Error resetting password:', error_1);
                    process.exit(1);
                    return [3 /*break*/, 11];
                case 9: return [4 /*yield*/, pool.end()];
                case 10:
                    _a.sent();
                    return [7 /*endfinally*/];
                case 11: return [2 /*return*/];
            }
        });
    });
}
// Run the script
resetAdminPassword();
