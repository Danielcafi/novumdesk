import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { BookOpen, Search, ArrowLeft, Clock, User, Tag } from "lucide-react";
import { format } from "date-fns";
import { PublicChatbotWidget } from "@/components/chatbot/PublicChatbotWidget";
import { applyBrandingColors } from "@/lib/colorUtils";

// Helper function to get organization subdomain from URL or context
function getOrganizationSubdomain(): string | null {
  // Check if we're on a subdomain (e.g., acme.novumdesk.com)
  const hostname = window.location.hostname;
  
  // If it's a novumdesk.com subdomain, extract subdomain
  if (hostname.endsWith('.novumdesk.com')) {
    const subdomain = hostname.split('.')[0];
    if (subdomain && subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'app') {
      return subdomain;
    }
  }
  
  // For custom domains or other hostnames, return null - will use API to detect
  return null;
}


interface HelpArticle {
  id: string;
  title: string;
  content: string;
  slug: string;
  categoryId?: string;
  isPublished: boolean;
  tags?: string[];
  viewCount: number;
  createdAt: string;
  updatedAt: string;
  category?: {
    id: string;
    name: string;
    slug: string;
  };
}

interface HelpCategory {
  id: string;
  name: string;
  description?: string;
  slug: string;
  articleCount: number;
}

interface Organization {
  id: string;
  name: string;
  subdomain: string;
  logoUrl?: string;
  primaryColor: string;
}

export default function PublicHelpCenter() {
  const params = useParams<{ subdomain?: string; slug?: string }>();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);

  // Get organization subdomain from URL parameter or hostname
  const hostnameBasedSubdomain = getOrganizationSubdomain();
  const organizationSubdomainFromParams = params.subdomain;
  
  // Helper function to generate article URL
  // Use useCallback to memoize based on route pattern
  const getArticleUrl = (slug: string): string => {
    // If we have a subdomain in the hostname, use subdomain-based routing
    if (hostnameBasedSubdomain) {
      // Subdomain-based: /public/help/article/:slug
      return `/public/help/article/${slug}`;
    } else if (organizationSubdomainFromParams) {
      // Path-based with subdomain: /public/help/:subdomain/article/:slug
      return `/public/help/${organizationSubdomainFromParams}/article/${slug}`;
    } else {
      // Default: /public/help/article/:slug (for custom domains or fallback)
      return `/public/help/article/${slug}`;
    }
  };
  
  // Helper function to generate help center home URL
  const getHelpCenterUrl = (): string => {
    // If we have a subdomain in the hostname, use subdomain-based routing
    if (hostnameBasedSubdomain) {
      // Subdomain-based: /public/help
      return '/public/help';
    } else if (organizationSubdomainFromParams) {
      // Path-based with subdomain: /public/help/:subdomain
      return `/public/help/${organizationSubdomainFromParams}`;
    } else {
      // Default: /public/help (for custom domains or fallback)
      return '/public/help';
    }
  };
  
  // For custom domains, we need to detect the organization first
  const { data: hostnameOrg } = useQuery({
    queryKey: ['/api/public/org/by-hostname'],
    enabled: !organizationSubdomainFromParams && !hostnameBasedSubdomain,
  });

  // Use subdomain from params, hostname detection, or detected org
  const organizationSubdomain = organizationSubdomainFromParams || 
                                 hostnameBasedSubdomain || 
                                 hostnameOrg?.subdomain || 
                                 null;

  // Fetch organization info (use by-hostname endpoint for custom domains, otherwise by subdomain)
  const { data: organization, isLoading: organizationLoading } = useQuery({
    queryKey: organizationSubdomain 
      ? [`/api/public/org/${organizationSubdomain}`]
      : ['/api/public/org/by-hostname'],
    enabled: !!(organizationSubdomain || !hostnameBasedSubdomain),
  });

  // Fetch help articles
  const { data: articles = [], isLoading: articlesLoading } = useQuery({
    queryKey: [`/api/public/help/${organizationSubdomain}/articles`],
    enabled: !!organizationSubdomain,
  });

  // Fetch help categories
  const { data: categories = [] } = useQuery({
    queryKey: [`/api/public/help/${organizationSubdomain}/categories`],
    enabled: !!organizationSubdomain,
  });

  // Debug logging
  console.log('Help Center Debug:', {
    organizationSubdomain,
    articles: articles?.length || 0,
    categories: categories?.length || 0,
    articlesLoading
  });

  // Apply organization branding - moved before conditional returns
  useEffect(() => {
    if (organization?.primaryColor) {
      applyBrandingColors(organization.primaryColor);
    }
  }, [organization]);


  // Debug API responses
  useEffect(() => {
    console.log('Articles API Response:', articles);
    console.log('Categories API Response:', categories);
  }, [articles, categories]);

  // If we have a slug parameter, we're viewing a specific article
  // Handle both route patterns: /public/help/article/:slug and /public/help/:subdomain/article/:slug
  const articleSlug = params.slug;
  const viewingArticle = !!articleSlug;
  
  // Find the article by slug from all articles (not just filtered ones)
  // This ensures we can find it even if it's filtered out by search/category
  const currentArticle = articles.find((article: HelpArticle) => article.slug === articleSlug);

  // Track article view when viewing a specific article
  useEffect(() => {
    if (viewingArticle && currentArticle && organizationSubdomain) {
      // Track the article view
      fetch(`/api/public/help/${organizationSubdomain}/view`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pageType: 'article',
          pageId: currentArticle.id
        })
      }).catch(error => {
        console.error('Failed to track article view:', error);
      });
    }
  }, [viewingArticle, currentArticle, organizationSubdomain]);

  // Filter articles based on search and category
  const filteredArticles = articles.filter((article: HelpArticle) => {
    if (!article.isPublished) return false;
    
    const matchesSearch = !searchQuery || 
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === "all" || 
      article.categoryId === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });

  // Group articles by category for display
  const articlesByCategory = categories.map((category: HelpCategory) => ({
    ...category,
    articles: filteredArticles.filter((article: HelpArticle) => article.categoryId === category.id)
  }));

  // Articles without category
  const uncategorizedArticles = filteredArticles.filter((article: HelpArticle) => !article.categoryId);

  // Debug logging for filtered data
  console.log('Filtered Data Debug:', {
    totalArticles: articles.length,
    filteredArticles: filteredArticles.length,
    articlesByCategory: articlesByCategory.length,
    uncategorizedArticles: uncategorizedArticles.length,
    searchQuery,
    selectedCategory
  });

  // Show loading state while fetching organization data
  if (organizationLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading help center...</p>
        </div>
      </div>
    );
  }

  // Show not found if no subdomain or organization not found after loading
  if (!organizationSubdomain || !organization) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Help Center Not Found</h1>
          <p className="text-gray-600 mt-2">The help center you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }


  // Show article not found if we have a slug but can't find the article
  if (viewingArticle && !articlesLoading && !currentArticle) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Article Not Found</h1>
          <p className="text-gray-600 mb-6">The article you're looking for doesn't exist or is no longer available.</p>
          <Button
            onClick={() => setLocation(getHelpCenterUrl())}
            data-testid="back-to-help-center"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Help Center
          </Button>
        </div>
      </div>
    );
  }

  // Single article view
  if (viewingArticle && currentArticle) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center space-x-4">
                {organization.logoUrl && (
                  <img 
                    src={organization.logoUrl} 
                    alt={organization.name}
                    className="h-8 w-auto"
                  />
                )}
                <div>
                  <h1 className="text-lg font-semibold text-gray-900">{organization.name}</h1>
                  <p className="text-sm text-gray-500">Help Center</p>
                </div>
              </div>
              <Button
                variant="ghost"
                onClick={() => setLocation(getHelpCenterUrl())}
                data-testid="back-to-help-center"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Help Center
              </Button>
            </div>
          </div>
        </header>

        {/* Article Content */}
        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="bg-white rounded-lg shadow-sm border">
            <div className="p-8">
              <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 mb-4" data-testid="article-title">
                  {currentArticle.title}
                </h1>
                
                <div className="flex items-center space-x-4 text-sm text-gray-500 mb-4">
                  <div className="flex items-center">
                    <Clock className="h-4 w-4 mr-1" />
                    {format(new Date(currentArticle.updatedAt), 'MMM d, yyyy')}
                  </div>
                  {currentArticle.category && (
                    <Badge variant="secondary" data-testid="article-category">
                      {currentArticle.category.name}
                    </Badge>
                  )}
                </div>

                {currentArticle.tags && currentArticle.tags.length > 0 && (
                  <div className="flex items-center space-x-2 mb-4">
                    <Tag className="h-4 w-4 text-gray-400" />
                    <div className="flex flex-wrap gap-2">
                      {currentArticle.tags.map((tag, index) => (
                        <Badge key={index} variant="outline" data-testid={`tag-${tag}`}>
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Separator className="mb-8" />

              <div 
                className="prose prose-gray max-w-none whitespace-pre-wrap"
                data-testid="article-content"
                style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {currentArticle.content}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Help center home view
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              {organization.logoUrl && (
                <img 
                  src={organization.logoUrl} 
                  alt={organization.name}
                  className="h-8 w-auto"
                  data-testid="organization-logo"
                />
              )}
              <div>
                <h1 className="text-lg font-semibold text-gray-900" data-testid="organization-name">
                  {organization.name}
                </h1>
                <p className="text-sm text-gray-500">Help Center</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4" data-testid="help-center-title">
              How can we help?
            </h1>
            <p className="text-lg text-gray-600 mb-8">
              Search our knowledge base for answers to common questions
            </p>
            
            <div className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                <Input
                  type="text"
                  placeholder="Search articles..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-3 text-lg"
                  data-testid="search-input"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories and Articles */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {articlesLoading ? (
          <div className="text-center py-12">
            <div className="animate-pulse">Loading articles...</div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Category filter */}
            {categories.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedCategory === "all" ? "default" : "outline"}
                  onClick={() => setSelectedCategory("all")}
                  data-testid="filter-all"
                >
                  All Articles
                </Button>
                {categories.map((category: HelpCategory) => (
                  <Button
                    key={category.id}
                    variant={selectedCategory === category.id ? "default" : "outline"}
                    onClick={() => setSelectedCategory(category.id)}
                    data-testid={`filter-${category.slug}`}
                  >
                    {category.name}
                  </Button>
                ))}
              </div>
            )}

            {/* Articles by category */}
            {articlesByCategory.map((category: HelpCategory & { articles: HelpArticle[] }) => (
              category.articles.length > 0 && (
                <Card key={category.id} data-testid={`category-${category.slug}`}>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <BookOpen className="h-5 w-5 mr-2" />
                      {category.name}
                    </CardTitle>
                    {category.description && (
                      <p className="text-sm text-gray-600">{category.description}</p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-4 md:grid-cols-2">
                      {category.articles.map((article: HelpArticle) => (
                        <button
                          key={article.id}
                          onClick={() => setLocation(getArticleUrl(article.slug))}
                          className="text-left p-4 border border-gray-200 rounded-lg hover:border-gray-300 hover:bg-gray-50 transition-colors"
                          data-testid={`article-${article.slug}`}
                        >
                          <h3 className="font-medium text-gray-900 mb-2">{article.title}</h3>
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {article.content.replace(/<[^>]*>/g, '').substring(0, 150)}...
                          </p>
                          <div className="flex items-center justify-between mt-3">
                            <span className="text-xs text-gray-500">
                              {format(new Date(article.updatedAt), 'MMM d, yyyy')}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            ))}

            {/* Uncategorized articles */}
            {uncategorizedArticles.length > 0 && (
              <Card data-testid="category-uncategorized">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <BookOpen className="h-5 w-5 mr-2" />
                    Articles
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-2">
                    {uncategorizedArticles.map((article: HelpArticle) => (
                      <button
                        key={article.id}
                        onClick={() => setLocation(getArticleUrl(article.slug))}
                        className="text-left p-4 border border-gray-200 rounded-lg hover:border-gray-300 hover:bg-gray-50 transition-colors"
                        data-testid={`article-${article.slug}`}
                      >
                        <h3 className="font-medium text-gray-900 mb-2">{article.title}</h3>
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {article.content.replace(/<[^>]*>/g, '').substring(0, 150)}...
                        </p>
                        <div className="flex items-center justify-between mt-3">
                          <span className="text-xs text-gray-500">
                            {format(new Date(article.updatedAt), 'MMM d, yyyy')}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No results */}
            {filteredArticles.length === 0 && !articlesLoading && (
              <div className="text-center py-12" data-testid="no-articles">
                <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No articles found</h3>
                <p className="text-gray-600">
                  {searchQuery ? "Try adjusting your search terms." : "No help articles are available yet."}
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Chatbot Widget */}
      {organization && (
        <PublicChatbotWidget
          organizationId={organization.id}
          organizationName={organization.name}
          organizationSubdomain={organizationSubdomain || ''}
          isOpen={isChatbotOpen}
          onToggle={() => setIsChatbotOpen(!isChatbotOpen)}
        />
      )}
    </div>
  );
}