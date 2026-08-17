const { drizzle } = require('drizzle-orm/postgres-js');
const postgres = require('postgres');
const { helpArticles, helpCategories, organizations, users } = require('../shared/schema.ts');

// Database connection
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/novumdesk';
const client = postgres(connectionString);
const db = drizzle(client);

async function addSampleHelpData() {
  try {
    console.log('Adding sample help data...');

    // Get the first organization and user
    const orgs = await db.select().from(organizations).limit(1);
    const usersList = await db.select().from(users).limit(1);

    if (orgs.length === 0) {
      console.log('No organizations found. Please create an organization first.');
      return;
    }

    if (usersList.length === 0) {
      console.log('No users found. Please create a user first.');
      return;
    }

    const org = orgs[0];
    const user = usersList[0];

    console.log(`Adding data for organization: ${org.name} (${org.id})`);
    console.log(`Using user: ${user.email} (${user.id})`);

    // Create sample categories
    const categories = [
      {
        id: `cat-${Date.now()}-1`,
        organizationId: org.id,
        name: 'Getting Started',
        description: 'Basic setup and getting started guides',
        slug: 'getting-started',
        sortOrder: 1
      },
      {
        id: `cat-${Date.now()}-2`,
        organizationId: org.id,
        name: 'Account Management',
        description: 'Managing your account and settings',
        slug: 'account-management',
        sortOrder: 2
      },
      {
        id: `cat-${Date.now()}-3`,
        organizationId: org.id,
        name: 'Troubleshooting',
        description: 'Common issues and solutions',
        slug: 'troubleshooting',
        sortOrder: 3
      }
    ];

    // Insert categories
    for (const category of categories) {
      await db.insert(helpCategories).values(category);
      console.log(`Created category: ${category.name}`);
    }

    // Create sample articles
    const articles = [
      {
        id: `art-${Date.now()}-1`,
        organizationId: org.id,
        title: 'Welcome to Our Help Center',
        content: '<h1>Welcome!</h1><p>This is your help center where you can find answers to common questions.</p><h2>Getting Started</h2><p>To get started, please follow these steps:</p><ol><li>Create your account</li><li>Complete your profile</li><li>Explore the features</li></ol>',
        slug: 'welcome-to-help-center',
        categoryId: categories[0].id,
        authorId: user.id,
        isPublished: true,
        tags: ['welcome', 'getting-started']
      },
      {
        id: `art-${Date.now()}-2`,
        organizationId: org.id,
        title: 'How to Update Your Profile',
        content: '<h1>Updating Your Profile</h1><p>To update your profile information:</p><ol><li>Go to Settings</li><li>Click on Profile</li><li>Update your information</li><li>Click Save</li></ol><p>Your changes will be saved automatically.</p>',
        slug: 'how-to-update-profile',
        categoryId: categories[1].id,
        authorId: user.id,
        isPublished: true,
        tags: ['profile', 'settings']
      },
      {
        id: `art-${Date.now()}-3`,
        organizationId: org.id,
        title: 'Password Reset Guide',
        content: '<h1>Resetting Your Password</h1><p>If you forgot your password, follow these steps:</p><ol><li>Go to the login page</li><li>Click "Forgot Password"</li><li>Enter your email address</li><li>Check your email for reset instructions</li><li>Follow the link to create a new password</li></ol>',
        slug: 'password-reset-guide',
        categoryId: categories[2].id,
        authorId: user.id,
        isPublished: true,
        tags: ['password', 'security', 'troubleshooting']
      },
      {
        id: `art-${Date.now()}-4`,
        organizationId: org.id,
        title: 'Contact Support',
        content: '<h1>Contacting Support</h1><p>If you need additional help, you can contact our support team:</p><ul><li>Email: support@example.com</li><li>Phone: 1-800-SUPPORT</li><li>Live Chat: Available 24/7</li></ul><p>We typically respond within 24 hours.</p>',
        slug: 'contact-support',
        categoryId: categories[2].id,
        authorId: user.id,
        isPublished: true,
        tags: ['support', 'contact', 'help']
      }
    ];

    // Insert articles
    for (const article of articles) {
      await db.insert(helpArticles).values(article);
      console.log(`Created article: ${article.title}`);
    }

    console.log('Sample help data added successfully!');
    console.log(`Created ${categories.length} categories and ${articles.length} articles`);

  } catch (error) {
    console.error('Error adding sample help data:', error);
  } finally {
    await client.end();
  }
}

addSampleHelpData();
